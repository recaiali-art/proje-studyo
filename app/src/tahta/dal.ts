// Zihin haritası dal biçimi ve düzeni: seçenekler ve saf yardımcılar (birim testli; Drawnix'e bağlı değil).
// Plait (@plait/mind) bu alanları düğümün kendisinde tutar; Drawnix'te düğmesi yoktur, panel bizde.
// Bir düğüme gelen çizginin rengi, kalınlığı ve deseni o düğümden; kavisli/kırık biçimi ise
// üst düğümden okunur. Bu yüzden ayar seçili düğüme ve altındaki bütün düğümlere birlikte yazılır.

export type DalSekli = 'bight' | 'polyline';
export type CizgiDeseni = 'solid' | 'dashed' | 'dotted';

/** Plait MindLayoutType değerleri. */
export type Duzen =
  | 'standard'
  | 'right'
  | 'left'
  | 'downward'
  | 'upward'
  | 'right-bottom-indented'
  | 'left-bottom-indented';

/** Seçili zihin haritası düğümünün dal ayarları (yoksa Plait varsayılanı geçerlidir). */
export type DalBilgisi = {
  kok: boolean;
  renk: string | null;
  kalinlik: number | null;
  sekil: DalSekli;
  cizgi: CizgiDeseni;
  duzen: Duzen;
};

/** Düğüme yazılacak alanlar; null alanı siler (Plait varsayılanına döner). */
export type DalAyari = {
  renk?: string | null;
  kalinlik?: number | null;
  sekil?: DalSekli;
  cizgi?: CizgiDeseni;
};

// K-008: renkler belirtecler.css'teki değişkenlerden okunur; burada yalnız adları var.
export const DAL_RENKLERI: { ad: string; degisken: string }[] = [
  { ad: 'Kırmızı', degisken: '--vurgu' },
  { ad: 'Mavi', degisken: '--yumusak-mavi-metin' },
  { ad: 'Yeşil', degisken: '--yumusak-yesil-metin' },
  { ad: 'Hardal', degisken: '--yumusak-sari-metin' },
  { ad: 'Gri', degisken: '--metin-ikincil' },
  { ad: 'Koyu', degisken: '--metin' },
];

export const DAL_KALINLIKLARI: { ad: string; deger: number }[] = [
  { ad: 'İnce', deger: 2 },
  { ad: 'Orta', deger: 4 },
  { ad: 'Kalın', deger: 6 },
];

export const DAL_SEKILLERI: { ad: string; deger: DalSekli }[] = [
  { ad: 'Kavisli', deger: 'bight' },
  { ad: 'Kırık', deger: 'polyline' },
];

export const CIZGI_DESENLERI: { ad: string; deger: CizgiDeseni }[] = [
  { ad: 'Düz', deger: 'solid' },
  { ad: 'Kesikli', deger: 'dashed' },
  { ad: 'Noktalı', deger: 'dotted' },
];

export const DUZENLER: { ad: string; deger: Duzen }[] = [
  { ad: 'İki yana', deger: 'standard' },
  { ad: 'Sağa', deger: 'right' },
  { ad: 'Sola', deger: 'left' },
  { ad: 'Aşağı (şema)', deger: 'downward' },
  { ad: 'Yukarı', deger: 'upward' },
  { ad: 'Girintili sağ', deger: 'right-bottom-indented' },
  { ad: 'Girintili sol', deger: 'left-bottom-indented' },
];

const DUZEN_DEGERLERI = new Set<string>(DUZENLER.map((d) => d.deger));
export const duzenGecerli = (x: unknown): x is Duzen => typeof x === 'string' && DUZEN_DEGERLERI.has(x);

/** Panelin ayarı Plait alan adlarına çevrilir; tanımsız alanlar dokunulmadan kalır. */
export function plaitAlanlari(ayar: DalAyari): Record<string, unknown> {
  const alanlar: Record<string, unknown> = {};
  if (ayar.renk !== undefined) alanlar.branchColor = ayar.renk;
  if (ayar.kalinlik !== undefined) alanlar.branchWidth = ayar.kalinlik;
  if (ayar.sekil !== undefined) alanlar.branchShape = ayar.sekil;
  if (ayar.cizgi !== undefined) alanlar.strokeStyle = ayar.cizgi;
  return alanlar;
}

/** Düğümün ve altındaki bütün düğümlerin yolları (önce düğüm, sonra derinlemesine alt düğümler). */
export function altAgacYollari(dugum: object, yol: number[]): number[][] {
  const yollar = [yol];
  const alt = (dugum as { children?: unknown }).children;
  const cocuklar: object[] = Array.isArray(alt) ? alt.filter((c) => typeof c === 'object' && c !== null) : [];
  cocuklar.forEach((c, i) => yollar.push(...altAgacYollari(c, [...yol, i])));
  return yollar;
}

/** Düğümün kendi alanlarından dal bilgisi (kökün düzeni ayrıca verilir). */
export function dalBilgisi(dugum: Record<string, unknown>, kok: boolean, kokDuzeni: unknown): DalBilgisi {
  const renk = typeof dugum.branchColor === 'string' ? dugum.branchColor : null;
  const kalinlik = typeof dugum.branchWidth === 'number' ? dugum.branchWidth : null;
  const cizgi = dugum.strokeStyle === 'dashed' || dugum.strokeStyle === 'dotted' ? dugum.strokeStyle : 'solid';
  return {
    kok,
    renk,
    kalinlik,
    sekil: dugum.branchShape === 'polyline' ? 'polyline' : 'bight',
    cizgi,
    duzen: duzenGecerli(kokDuzeni) ? kokDuzeni : 'standard',
  };
}

/** CSS değişkeninin değeri (#rrggbb); okunamazsa null. */
export function belirtecRengi(degisken: string, kaynak: Element = document.documentElement): string | null {
  const deger = getComputedStyle(kaynak).getPropertyValue(degisken).trim();
  return /^#[0-9a-f]{3,8}$/i.test(deger) ? deger.toLowerCase() : null;
}
