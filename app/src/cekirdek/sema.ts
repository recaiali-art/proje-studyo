// Çekirdek veri şeması (F2). Tüm defter kayıtları burada tanımlanır;
// bölümlerin ekranları (F3, F5–F9) bu türleri kullanır.
// Kaynak öneri: docs/baslangic/07_Teknik_Mimari.md "Veri modeli".

/** Tüm kayıtlarda ortak alanlar. Tarihler UTC ISO, rev 1'den başlar. */
export type Ortak = {
  id: string;
  olusturma: string;
  guncelleme: string;
  rev: number;
};

/** Projeye bağlı kayıtların ortak alanları. copte: çöp kutusunda (silme önce çöpe). */
export type Bagli = Ortak & {
  projeId: string;
  copte?: boolean;
};

export type ProjeDurumu = 'aktif' | 'beklemede' | 'tamam' | 'arsiv';

export type Proje = Ortak & {
  ad: string;
  aciklama: string;
  durum: ProjeDurumu;
  etiketler: string[];
  /** Kod deposunun adresi (yalnız https). Uygulama bu adrese kendiliğinden gitmez (K-007). */
  repo?: string;
};

/** Görsel tahta. icerik Drawnix'in kendi verisidir; çekirdek içine bakmaz. */
export type Pano = Bagli & {
  ad: string;
  motor: 'drawnix';
  icerik: { children: unknown[]; viewport?: unknown; theme?: unknown };
};

export type NotTuru = 'fikir' | 'not';
export type Not = Bagli & {
  tur: NotTuru;
  baslik: string;
  govde: string;
  etiketler: string[];
};

export type KararDurumu = 'onerildi' | 'kabul' | 'red' | 'yerine-gecti';
export type Karar = Bagli & {
  /** Projede sıra numarası (K-1, K-2…); oluşturulurken verilir, değişmez. */
  no: number;
  baslik: string;
  baglam: string;
  karar: string;
  etkiler: string;
  durum: KararDurumu;
};

export type SurumDurumu = 'plan' | 'gelistirme' | 'yayinda' | 'geri-cekildi';
export type Surum = Bagli & {
  surum: string;
  durum: SurumDurumu;
  ozet: string;
  /** Yerel referans: commit/etiket metni. Ağ isteği yapılmaz (K-007). */
  commit: string;
};

/** Prompt geçmişi değiştirilmez: düzenleme yeni kayıt açar, oncekiId eskisine bağlanır. */
export type Prompt = Bagli & {
  baslik: string;
  govde: string;
  notlar: string;
  surumNo: number;
  oncekiId: string | null;
};

/**
 * Yeniden kullanılabilir yöntem kartı (F7-T04). Prompt gibi sürümlüdür: düzenleme yeni
 * kayıt açar, oncekiId eskisine bağlanır. Başka projeye kopyayla taşınır (v1 olarak).
 */
export type Yontem = Bagli & {
  baslik: string;
  /** Adımlar; Markdown olarak gösterilir. */
  adimlar: string;
  /** Nereden geldiği: bağlantı, kitap, kişi ya da proje adı. */
  kaynak: string;
  /** Kullanım notu: ne zaman işe yarar, nerede denendi. */
  notlar: string;
  etiketler: string[];
  surumNo: number;
  oncekiId: string | null;
};

export type GorevDurumu = 'yapilacak' | 'suruyor' | 'bitti';
/** İş takibi (F9). asama serbest addır (ör. "F4", "Yayın"); kanıt metni ve bağlı dosyalar kabulü izlenebilir kılar. */
export type Gorev = Bagli & {
  baslik: string;
  aciklama: string;
  durum: GorevDurumu;
  asama: string;
  kanit: string;
  /** Kanıt olarak bağlanan proje dosyaları; dosya sonradan silinirse kimlik kalır, ekranda gösterilmez. */
  dosyaIdler: string[];
  /** Bitti'ye geçtiği an (UTC ISO); bitmemişse null. */
  bitis: string | null;
};

/** Dosyanın künyesi; baytlar 'bloblar' deposunda ayrı durur. */
export type Dosya = Bagli & {
  ad: string;
  mime: string;
  boyut: number;
  sha256: string;
};

export type Olay = {
  id: string;
  zaman: string;
  projeId: string | null;
  komut: 'ekle' | 'guncelle' | 'sil' | 'gec';
  kayitTuru: KayitTuru;
  kayitId: string;
  ozet: string;
};

export type Kayitlar = {
  projeler: Proje;
  panolar: Pano;
  notlar: Not;
  kararlar: Karar;
  surumler: Surum;
  promptlar: Prompt;
  dosyalar: Dosya;
  gorevler: Gorev;
  yontemler: Yontem;
};
export type KayitTuru = keyof Kayitlar;

export const KAYIT_TURLERI: KayitTuru[] = [
  'projeler',
  'panolar',
  'notlar',
  'kararlar',
  'surumler',
  'promptlar',
  'dosyalar',
  'gorevler',
  'yontemler',
];

/** Kullanıcıya gösterilen tekil ad (hata ve geçmiş metinleri için). */
export const TUR_ADI: Record<KayitTuru, string> = {
  projeler: 'Proje',
  panolar: 'Tahta',
  notlar: 'Not',
  kararlar: 'Karar',
  surumler: 'Sürüm',
  promptlar: 'Prompt',
  dosyalar: 'Dosya',
  gorevler: 'Görev',
  yontemler: 'Yöntem',
};

// ---- Doğrulama ----------------------------------------------------------
// Ek paket kullanılmaz; her tür için alan kuralları elle yazılır.
// Dönen dizi boşsa kayıt geçerlidir; değilse Türkçe hata satırlarıdır.

type Kural = (deger: unknown) => string | null;

const metin =
  (enCok: number, zorunlu = false): Kural =>
  (d) => {
    if (typeof d !== 'string') return 'metin olmalı';
    if (zorunlu && d.trim() === '') return 'boş olamaz';
    if (d.length > enCok) return `en çok ${enCok.toLocaleString('tr-TR')} karakter olabilir`;
    return null;
  };

const secenek =
  (izinli: readonly string[]): Kural =>
  (d) =>
    typeof d === 'string' && izinli.includes(d) ? null : `şunlardan biri olmalı: ${izinli.join(', ')}`;

const etiketler: Kural = (d) => {
  if (!Array.isArray(d)) return 'liste olmalı';
  if (d.length > 50) return 'en çok 50 etiket olabilir';
  return d.every((e) => typeof e === 'string' && e.trim() !== '' && e.length <= 40)
    ? null
    : 'her etiket 1–40 karakterlik metin olmalı';
};

const tamSayi =
  (enAz: number): Kural =>
  (d) =>
    Number.isInteger(d) && (d as number) >= enAz ? null : `${enAz} veya daha büyük tam sayı olmalı`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kimlik: Kural = (d) => (typeof d === 'string' && UUID.test(d) ? null : 'geçerli bir kimlik (UUID) olmalı');
const kimlikYaDaBos: Kural = (d) => (d === null ? null : kimlik(d));

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const tarih: Kural = (d) =>
  typeof d === 'string' && ISO.test(d) && !Number.isNaN(Date.parse(d)) ? null : 'UTC ISO tarih olmalı';

const panoIcerigi: Kural = (d) => {
  if (typeof d !== 'object' || d === null) return 'nesne olmalı';
  return Array.isArray((d as { children?: unknown }).children) ? null : 'children listesi olmalı';
};

/** Boş ya da kullanıcı adı/parola içermeyen https adresi. */
const depoAdresi: Kural = (d) => {
  if (d === undefined || d === '') return null;
  if (typeof d !== 'string') return 'metin olmalı';
  if (d.length > 300) return 'en çok 300 karakter olabilir';
  let u: URL;
  try {
    u = new URL(d);
  } catch {
    return 'geçerli bir adres olmalı (https://…)';
  }
  if (u.protocol !== 'https:') return 'yalnız https:// ile başlayan adres kabul edilir';
  if (u.username || u.password) return 'adreste kullanıcı adı veya parola olamaz';
  return null;
};

const kimlikListesi =
  (enCok: number): Kural =>
  (d) => {
    if (!Array.isArray(d)) return 'liste olmalı';
    if (d.length > enCok) return `en çok ${enCok} öğe olabilir`;
    if (new Set(d).size !== d.length) return 'aynı öğe iki kez olamaz';
    return d.every((x) => kimlik(x) === null) ? null : 'her öğe geçerli bir kimlik (UUID) olmalı';
  };
const tarihYaDaBos: Kural = (d) => (d === null ? null : tarih(d));

const sha256: Kural = (d) => (typeof d === 'string' && /^[0-9a-f]{64}$/.test(d) ? null : '64 haneli SHA-256 olmalı');

const ORTAK: Record<string, Kural> = {
  id: kimlik,
  olusturma: tarih,
  guncelleme: tarih,
  rev: tamSayi(1),
};
const istegeBagliMantik: Kural = (d) => (d === undefined || typeof d === 'boolean' ? null : 'evet/hayır olmalı');
const PROJEYE_BAGLI: Record<string, Kural> = { ...ORTAK, projeId: kimlik, copte: istegeBagliMantik };

const KURALLAR: Record<KayitTuru, Record<string, Kural>> = {
  projeler: {
    ...ORTAK,
    ad: metin(120, true),
    aciklama: metin(2000),
    durum: secenek(['aktif', 'beklemede', 'tamam', 'arsiv']),
    etiketler,
    repo: depoAdresi,
  },
  panolar: {
    ...PROJEYE_BAGLI,
    ad: metin(120, true),
    motor: secenek(['drawnix']),
    icerik: panoIcerigi,
  },
  notlar: {
    ...PROJEYE_BAGLI,
    tur: secenek(['fikir', 'not']),
    baslik: metin(200, true),
    govde: metin(200_000),
    etiketler,
  },
  kararlar: {
    ...PROJEYE_BAGLI,
    no: tamSayi(1),
    baslik: metin(200, true),
    baglam: metin(20_000),
    karar: metin(20_000),
    etkiler: metin(20_000),
    durum: secenek(['onerildi', 'kabul', 'red', 'yerine-gecti']),
  },
  surumler: {
    ...PROJEYE_BAGLI,
    surum: metin(40, true),
    durum: secenek(['plan', 'gelistirme', 'yayinda', 'geri-cekildi']),
    ozet: metin(20_000),
    commit: metin(200),
  },
  promptlar: {
    ...PROJEYE_BAGLI,
    baslik: metin(200, true),
    govde: metin(200_000),
    notlar: metin(20_000),
    surumNo: tamSayi(1),
    oncekiId: kimlikYaDaBos,
  },
  dosyalar: {
    ...PROJEYE_BAGLI,
    ad: metin(255, true),
    mime: metin(200),
    boyut: tamSayi(0),
    sha256,
  },
  gorevler: {
    ...PROJEYE_BAGLI,
    baslik: metin(200, true),
    aciklama: metin(20_000),
    durum: secenek(['yapilacak', 'suruyor', 'bitti']),
    asama: metin(60),
    kanit: metin(20_000),
    dosyaIdler: kimlikListesi(20),
    bitis: tarihYaDaBos,
  },
  yontemler: {
    ...PROJEYE_BAGLI,
    baslik: metin(200, true),
    adimlar: metin(200_000),
    kaynak: metin(2_000),
    notlar: metin(20_000),
    etiketler,
    surumNo: tamSayi(1),
    oncekiId: kimlikYaDaBos,
  },
};

/** Alan adlarının ekranda görünen karşılığı. */
const ALAN_ADI: Record<string, string> = {
  id: 'Kimlik',
  olusturma: 'Oluşturma',
  guncelleme: 'Güncelleme',
  rev: 'Sürüm sayacı',
  projeId: 'Proje',
  ad: 'Ad',
  aciklama: 'Açıklama',
  durum: 'Durum',
  etiketler: 'Etiketler',
  motor: 'Tahta motoru',
  icerik: 'Tahta içeriği',
  tur: 'Tür',
  baslik: 'Başlık',
  govde: 'Metin',
  baglam: 'Bağlam',
  karar: 'Karar',
  etkiler: 'Etkiler',
  surum: 'Sürüm',
  ozet: 'Özet',
  repo: 'Depo adresi',
  commit: 'Commit',
  notlar: 'Notlar',
  surumNo: 'Sürüm no',
  no: 'Numara',
  oncekiId: 'Önceki sürüm',
  mime: 'Dosya türü',
  boyut: 'Boyut',
  sha256: 'Özet (SHA-256)',
  copte: 'Çöp kutusunda',
  asama: 'Aşama',
  kanit: 'Kanıt',
  dosyaIdler: 'Bağlı dosyalar',
  bitis: 'Bitiş',
  adimlar: 'Adımlar',
  kaynak: 'Kaynak',
};

export function dogrula(tur: KayitTuru, kayit: unknown): string[] {
  if (typeof kayit !== 'object' || kayit === null || Array.isArray(kayit)) {
    return [`${TUR_ADI[tur]} kaydı bir nesne olmalı`];
  }
  const kurallar = KURALLAR[tur];
  const hatalar: string[] = [];
  for (const [alan, kural] of Object.entries(kurallar)) {
    const hata = kural((kayit as Record<string, unknown>)[alan]);
    if (hata) hatalar.push(`${ALAN_ADI[alan] ?? alan}: ${hata}`);
  }
  for (const alan of Object.keys(kayit)) {
    if (!(alan in kurallar)) hatalar.push(`Bilinmeyen alan: ${alan}`);
  }
  return hatalar;
}
