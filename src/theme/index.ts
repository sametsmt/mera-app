export const colors = {
  primary: '#2E7D32',
  primaryDark: '#1B5E20',
  accent: '#E0A526',
  background: '#FFFFFF',
  surface: '#F6F6F3',
  border: '#E3E3DD',
  text: '#1C1C1A',
  textMuted: '#6B6B66',
  danger: '#C62828',
  white: '#FFFFFF',
  black: '#000000',
  // Giriş akışı (tanıtım ve hoş geldin) renkleri. Mevcut ekranlar kullanmaz.
  warmWhite: '#FAF8F3',
  mustard: '#E2A72E',
  forestDeep: '#12301A',
  scrim: 'rgba(10, 25, 12, 0.28)',
  softGreen: '#D5E8CE',
  surfaceGreen: '#EAF3E6', // yakın ilanlar bandı: görsel yüklenene kadar zemin
  inkSoft: '#4B5563', // görsel zemin üstünde küçük metin (inkMuted'dan koyu)
  // TAHMİN: referans görselden gözle alınmış değerler; piksel örneklemesi yapılmadı. Değiştirmek için tek yer burası.
  limeOnDark: '#C5E063', // koyu zeminde başlık vurgusu
  headlineOnLight: '#1B5E20', // açık zeminde başlık vurgusu
  // Tasarım (Stitch) renk sistemi. Mevcut ekranlar henüz kullanmaz; eski karşılıkları: ink~text, inkMuted~textMuted, line~border.
  ink: '#1F2937',
  inkMuted: '#6B7280',
  line: '#E5E7EB',
  card: '#FFFFFF',
  dangerSoft: '#FBEAEA', // uyarı kartı zemini
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const fontSize = {
  sm: 13,
  md: 16,
  lg: 20,
  xl: 28,
} as const;

// Tasarımın yazı boyutu ölçeği (13/16/18/24). Mevcut fontSize (20/28) ekranları etkilediği için yerinde değiştirilmedi.
export const typeScale = {
  caption: 13,
  body: 16,
  title: 18,
  heading: 24,
  // Ana Sayfa bölüm başlıkları (Sana en yakın ilanlar, İlanlar).
  section: 20,
} as const;

export const theme = { colors, spacing, radius, fontSize, typeScale };
