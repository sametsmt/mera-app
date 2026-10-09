// MERA uygulama ikonu, Android adaptive icon katmanları ve açılış (splash) görseli üretici.
// Çalıştırma (proje kökünden, macOS):  swift scripts/generate-icons.swift
// Çıktı: assets/images/ altında icon.png, android-icon-{foreground,background,monochrome}.png, splash-icon.png
// Yazı: uygulamadaki MERA ile aynı sistem fontu (SF, heavy), geniş harf aralığı. Yeni paket gerekmez (CoreText).
// Renk: src/theme/index.ts içindeki colors.primary ile aynı olmalı (#2E7D32).
import AppKit
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let green = (r: CGFloat(0x2E) / 255, g: CGFloat(0x7D) / 255, b: CGFloat(0x32) / 255)
let text = "MERA"
// Harf aralığı (kern), yazı boyutunun katı olarak.
let trackingEm: CGFloat = 0.22
let size = 1024

let outDir = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent().deletingLastPathComponent()
    .appendingPathComponent("assets/images")

func makeLine(fontSize: CGFloat) -> CTLine {
    let font = NSFont.systemFont(ofSize: fontSize, weight: .heavy) as CTFont
    let attrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .kern: trackingEm * fontSize,
        .foregroundColor: NSColor.white.cgColor,
    ]
    return CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attrs))
}

// Mürekkep (glif yolu) sınırları; sondaki kern dahil değildir.
func inkBounds(_ line: CTLine) -> CGRect {
    CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
}

// Yazının mürekkep genişliği hedefe eşit olacak yazı boyutu (genişlik yazı boyutuyla doğrusal artar).
func fontSize(forInkWidth target: CGFloat) -> CGFloat {
    let probe: CGFloat = 100
    let width = inkBounds(makeLine(fontSize: probe)).width
    return probe * target / width
}

enum Background { case solid, clear }

func render(width: Int, height: Int, background: Background, opaque: Bool, inkWidth: CGFloat, to name: String) {
    let space = CGColorSpace(name: CGColorSpace.sRGB)!
    let info = opaque ? CGImageAlphaInfo.noneSkipLast.rawValue : CGImageAlphaInfo.premultipliedLast.rawValue
    guard let ctx = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: info
    ) else { fatalError("bağlam oluşturulamadı") }

    if background == .solid {
        ctx.setFillColor(CGColor(srgbRed: green.r, green: green.g, blue: green.b, alpha: 1))
        ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
    } else {
        ctx.clear(CGRect(x: 0, y: 0, width: width, height: height))
    }

    if inkWidth > 0 {
        let line = makeLine(fontSize: fontSize(forInkWidth: inkWidth))
        let b = inkBounds(line)
        ctx.setShouldSmoothFonts(false) // LCD kenar boyası yok
        ctx.setShouldAntialias(true)
        ctx.textPosition = CGPoint(
            x: (CGFloat(width) - b.width) / 2 - b.minX,
            y: (CGFloat(height) - b.height) / 2 - b.minY
        )
        CTLineDraw(line, ctx)
    }

    guard let image = ctx.makeImage() else { fatalError("görüntü oluşturulamadı") }
    let url = outDir.appendingPathComponent(name)
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
        fatalError("hedef oluşturulamadı: \(url.path)")
    }
    CGImageDestinationAddImage(dest, image, nil)
    guard CGImageDestinationFinalize(dest) else { fatalError("PNG yazılamadı: \(name)") }
    print("yazıldı: \(name) \(width)x\(height)")
}

let full = CGFloat(size)
// iOS ikonu: düz yeşil, alfasız, yazı genişliği ~%70. Köşe yuvarlamayı iOS yapar.
render(width: size, height: size, background: .solid, opaque: true, inkWidth: full * 0.70, to: "icon.png")
// Android adaptive: ön plan beyaz MERA, güvenli bölge içinde (~%55); arka plan düz yeşil, alfasız.
render(width: size, height: size, background: .clear, opaque: false, inkWidth: full * 0.55, to: "android-icon-foreground.png")
render(width: size, height: size, background: .solid, opaque: true, inkWidth: 0, to: "android-icon-background.png")
// Monokrom (Android 13 temalı ikon): alfa maskesi olarak kullanılır.
render(width: size, height: size, background: .clear, opaque: false, inkWidth: full * 0.55, to: "android-icon-monochrome.png")

// Splash: 1024 genişliğinde, metne sıkı şeffaf tuval (beyaz MERA). Ekranda app.json'daki imageWidth ile ölçeklenir.
let splashInk = full * 0.94
let splashLine = makeLine(fontSize: fontSize(forInkWidth: splashInk))
let splashHeight = Int(ceil(inkBounds(splashLine).height + 80))
render(width: size, height: splashHeight, background: .clear, opaque: false, inkWidth: splashInk, to: "splash-icon.png")
