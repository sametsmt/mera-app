import {
  POLICY_DATE,
  POLICY_VERSION,
  SUPPORT_EMAIL,
  VERI_SAKLAMA_ULKESI,
  VERI_SORUMLUSU,
  VERI_SORUMLUSU_ADRES,
  legalValue,
} from '@/constants/legal';

export type LegalSection = { title: string; paragraphs: string[] };

export function policyMeta(): string {
  return `Sürüm: ${legalValue(POLICY_VERSION)} · Yürürlük tarihi: ${legalValue(POLICY_DATE)}`;
}

// İçerik uygulamanın kodundan ve veritabanı şemasından çıkarıldı. Yeni bir veri türü, hizmet sağlayıcı ya da SDK
// eklendiğinde bu metin de güncellenmelidir.
export function privacySections(): LegalSection[] {
  const email = legalValue(SUPPORT_EMAIL);
  return [
    {
      title: 'Veri sorumlusu',
      paragraphs: [
        `MERA'nın kişisel verilerinizin işlenmesinden sorumlu veri sorumlusu ${legalValue(VERI_SORUMLUSU)}'dur.`,
        `Adres: ${legalValue(VERI_SORUMLUSU_ADRES)}`,
        `İletişim: ${email}`,
      ],
    },
    {
      title: 'Hangi verileri topluyoruz?',
      paragraphs: [
        'Giriş bilgileri: Google ya da Apple ile giriş yaptığınızda bu sağlayıcılardan adınız, e-posta adresiniz ve (varsa) profil fotoğrafınızın adresi alınır. Apple adınızı yalnızca ilk girişte paylaşır. E-posta adresiniz yalnızca kimlik doğrulama hizmetinde tutulur, profilinize kopyalanmaz.',
        'Profil bilgileri: adınız, profil fotoğrafı adresiniz, isteğe bağlı olarak il ve ilçeniz ve hesap türünüz.',
        'İlan bilgileri: ilan başlığı, açıklaması, fiyatı, hayvana ait bilgiler (kategori, sınıf, ırk, cinsiyet, yaş, kilo, adet), il ve ilçe, isteğe bağlı iletişim telefonunuz ve ilan fotoğraflarınız.',
        'Kullanım bilgileri: favori ilanlarınız, engellediğiniz kullanıcılar ve gönderdiğiniz şikayetler (seçtiğiniz sebep ve yazdığınız not).',
        'Fotoğraflar: yalnızca ilana eklemek için galerinizden seçtikleriniz alınır. Uygulama kameraya, mikrofona ve konumunuza erişmez.',
      ],
    },
    {
      title: 'Verileriniz kimlere görünür?',
      paragraphs: [
        'İlanlarınız, ilanda paylaştığınız iletişim telefonu, adınız, profil fotoğrafınız, hesap türünüz ve üyelik tarihiniz uygulamaya giriş yapmış diğer kullanıcılara görünür.',
        'İlan fotoğrafları herkese açık bir adreste depolanır; adresi bilen herkes fotoğrafı görüntüleyebilir.',
        'Favorileriniz ve engellediğiniz kullanıcılar yalnızca size görünür. Gönderdiğiniz şikayetleri diğer kullanıcılar ve siz okuyamazsınız; yalnızca hizmetin yönetimi okuyabilir.',
      ],
    },
    {
      title: 'Cihazınızda saklanan veriler',
      paragraphs: [
        'Oturum bilgileriniz uygulamanın cihaz depolamasında tutulur. Çıkış yaptığınızda ya da hesabınızı sildiğinizde cihazdan kaldırılır.',
      ],
    },
    {
      title: 'Hizmet sağlayıcılar',
      paragraphs: [
        'Kimlik doğrulama, veritabanı ve fotoğraf depolama için Supabase hizmetini kullanıyoruz. Giriş için Google ve Apple hizmetlerini kullanıyoruz.',
        `Verileriniz Supabase altyapısında saklanır; sunucuların bulunduğu ülke: ${legalValue(VERI_SAKLAMA_ULKESI)}.`,
        "İlandaki 'Ara' ya da 'WhatsApp' düğmelerine dokunduğunuzda telefon uygulaması ya da WhatsApp açılır; bu uygulamalarla yaptığınız paylaşım onların kendi koşullarına tabidir.",
        'Uygulamada reklam, analitik ya da çökme raporlama hizmeti kullanılmamaktadır.',
      ],
    },
    {
      title: 'Saklama ve silme',
      paragraphs: [
        'Verileriniz hesabınız duruncaya kadar saklanır. Süresi dolan ilanlar silinmez, yalnızca diğer kullanıcılara görünmez olur; ilanınızı istediğiniz zaman fotoğraflarıyla birlikte silebilirsiniz.',
        'Hesabınızı Profil > Hesabı sil bölümünden silerseniz hesabınız, profiliniz, ilanlarınız ve fotoğraflarınız, favorileriniz ve engelleriniz kalıcı olarak silinir.',
        'Şikayet kayıtları güvenlik amacıyla saklanır. Şikayeti siz yaptıysanız kimliğiniz kayıttan çıkarılır; şikayet notu ve ilan başlığı saklanır. Hakkınızda yapılan şikayetlerde ilan başlığı ve satıcı kimlik numarası saklanır.',
      ],
    },
    {
      title: 'Haklarınız',
      paragraphs: [
        '6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında verilerinize erişme, düzeltilmesini ve silinmesini isteme haklarına sahipsiniz.',
        'Adınızı, ilinizi ve ilçenizi Profil sekmesinden düzeltebilir, ilanlarınızı düzenleyip silebilir, hesabınızı uygulama içinden silebilirsiniz.',
        `Diğer başvurularınız için ${email} adresine yazabilirsiniz.`,
      ],
    },
    {
      title: 'Değişiklikler',
      paragraphs: ['Bu politika güncellenebilir. Güncel sürüm her zaman uygulamada yer alır.'],
    },
  ];
}

export function termsSections(): LegalSection[] {
  const email = legalValue(SUPPORT_EMAIL);
  return [
    {
      title: 'Kapsam',
      paragraphs: [
        'MERA, büyükbaş, küçükbaş ve kanatlı hayvan ilanlarının yayınlandığı bir ilan uygulamasıdır. Uygulamayı kullanarak bu koşulları kabul etmiş olursunuz.',
      ],
    },
    {
      title: 'Hesap',
      paragraphs: [
        'Google ya da Apple hesabınızla giriş yaparsınız. Hesabınızın kullanımından siz sorumlusunuz.',
        'Hesabınızı istediğiniz zaman Profil > Hesabı sil bölümünden silebilirsiniz.',
      ],
    },
    {
      title: 'İlan kuralları',
      paragraphs: [
        'İlanlarınızda doğru ve güncel bilgi vermeniz, fotoğrafların ilan ettiğiniz hayvana ait olması gerekir.',
        'Yasa dışı ya da yasaklı ürün ve hayvanların ilanı verilemez. Yanıltıcı, sahte ya da dolandırıcılık amaçlı ilan verilemez.',
        'İlanlar yayınlandıktan sonra belirli bir süre görünür; süre dolduğunda ilanınızı yenileyebilirsiniz.',
      ],
    },
    {
      title: 'Ödeme ve anlaşma',
      paragraphs: [
        'Uygulama içinde ödeme yapılmaz. Fiyat, ödeme ve teslimat konusunda alıcı ve satıcı kendi aralarında anlaşır.',
        'MERA, alıcı ile satıcı arasındaki işlemin tarafı değildir.',
      ],
    },
    {
      title: 'Hayvan sağlığı, nakliye ve mevzuat',
      paragraphs: [
        'Hayvanların sağlığı, gerekli belgeleri, nakliyesi ve satışıyla ilgili tüm yasal düzenlemelere uyum, ilgili kullanıcıların sorumluluğundadır. MERA bu uyumu denetlemez.',
      ],
    },
    {
      title: 'Şikayet, engelleme ve moderasyon',
      paragraphs: [
        'Kurallara aykırı bulduğunuz ilanları şikayet edebilir, satıcıları engelleyebilirsiniz.',
        'MERA, bildirilen içerikleri inceleyebilir ve kurallara aykırı gördüğü ilanları kaldırma, hesapları kısıtlama ya da kapatma hakkını saklı tutar. İnceleme süresi ya da sonucu konusunda taahhütte bulunmaz.',
      ],
    },
    {
      title: 'Hesabın kapatılması',
      paragraphs: [
        'Hesabınızı istediğiniz zaman kendiniz silebilirsiniz. Koşulların ihlali halinde MERA hesabınızı kapatabilir.',
      ],
    },
    {
      title: 'Sorumluluk sınırı',
      paragraphs: [
        'İlanlar kullanıcılar tarafından hazırlanır. MERA ilanların doğruluğunu, hayvanların durumunu ya da kullanıcıların davranışını garanti etmez. Yasaların izin verdiği ölçüde, kullanıcılar arasındaki anlaşmazlıklardan sorumlu değildir.',
      ],
    },
    {
      title: 'Değişiklikler',
      paragraphs: ['Bu koşullar güncellenebilir. Güncel sürüm her zaman uygulamada yer alır.'],
    },
    {
      title: 'İletişim',
      paragraphs: [`Sorularınız için ${email} adresine yazabilirsiniz.`],
    },
  ];
}
