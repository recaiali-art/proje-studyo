// Uygulama ayarları: anahtarlar ve saf yardımcılar.
// Ayarlar IndexedDB'nin `ayarlar` deposunda durur; yedeğe girmez.

export const AYAR = {
  /** Son tam yedeğin zamanı (ISO), yedek ekranı yazar. */
  sonYedek: 'sonYedek',
  /** Yedek hatırlatma aralığı (gün); 0 kapalı. */
  hatirlatma: 'yedekHatirlatma',
  /** Uygulamanın bu tarayıcıda ilk açıldığı zaman (ISO); hiç yedek yoksa hatırlatma buradan sayılır. */
  ilkAcilis: 'ilkAcilis',
  /** Adres boşken ne açılır: son açılan proje ya da proje listesi. */
  acilis: 'acilis',
} as const;

/** Ayar değiştiğinde kabuğa haber vermek için pencere olayı. */
export const AYAR_OLAYI = 'pafta-ayar';
export const ayarDegisti = () => window.dispatchEvent(new Event(AYAR_OLAYI));

export const HATIRLATMA_SECENEKLERI = [0, 7, 14, 30] as const;
export const VARSAYILAN_HATIRLATMA = 7;

export type Acilis = 'son' | 'liste';
export const VARSAYILAN_ACILIS: Acilis = 'son';

export const hatirlatmaAdi = (gun: number) => (gun === 0 ? 'Kapalı' : `${gun} gün`);

/** Kayıtlı değeri geçerli seçeneğe çevirir; tanınmayan değer varsayılana döner. */
export function hatirlatmaGunu(deger: unknown): number {
  return (HATIRLATMA_SECENEKLERI as readonly unknown[]).includes(deger) ? (deger as number) : VARSAYILAN_HATIRLATMA;
}

export function acilisTercihi(deger: unknown): Acilis {
  return deger === 'liste' ? 'liste' : VARSAYILAN_ACILIS;
}

const GUN_MS = 24 * 60 * 60 * 1000;

/**
 * Yedek gecikti mi? Gecikmişse son yedekten (hiç yoksa ilk açılıştan) bu yana geçen tam gün sayısı,
 * değilse null. Hatırlatma kapalıysa ya da başlangıç zamanı bilinmiyorsa null.
 */
export function yedekGecikmesi(sonYedek: string | undefined, ilkAcilis: string | undefined, gun: number, simdi: Date): number | null {
  if (gun <= 0) return null;
  const baslangic = Date.parse(sonYedek ?? ilkAcilis ?? '');
  if (Number.isNaN(baslangic)) return null;
  const gecen = Math.floor((simdi.getTime() - baslangic) / GUN_MS);
  return gecen >= gun ? gecen : null;
}

/** Üst çubuktaki hatırlatma rozeti metni. */
export function gecikmeMetni(gecen: number, hicYedekYok: boolean): string {
  return hicYedekYok ? `Henüz yedek alınmadı (${gecen} gün)` : `Son yedek ${gecen} gün önce`;
}
