// Dosya listesinin saf yardımcıları (birim testli).
import { kucult } from '../projeler/liste';
import type { Dosya } from '../cekirdek/sema';

export type DosyaTuru = 'gorsel' | 'metin' | 'diger';
export type DosyaFiltresi = 'tumu' | DosyaTuru | 'cop';

/** <img> ile güvenle gösterilebilen görseller. SVG bilerek yok: metin olarak gösterilir. */
const GORSEL_MIME = /^image\/(png|jpeg|gif|webp|avif|bmp)$/i;
const GORSEL_UZANTI = /\.(png|jpe?g|gif|webp|avif|bmp)$/i;
const METIN_MIME = /^(text\/|application\/(json|xml|javascript|x-javascript|x-sh|x-yaml|yaml|sql|ld\+json)|image\/svg\+xml)/i;
const METIN_UZANTI =
  /\.(txt|md|markdown|json|jsonl|csv|tsv|xml|html?|css|scss|js|mjs|cjs|jsx|ts|tsx|py|kt|kts|java|swift|dart|go|rs|c|h|cpp|cs|php|rb|sh|bat|ps1|ya?ml|toml|ini|env|sql|svg|log|gradle|properties)$/i;

export function dosyaTuru(d: Pick<Dosya, 'ad' | 'mime'>): DosyaTuru {
  if (GORSEL_MIME.test(d.mime) || (!d.mime && GORSEL_UZANTI.test(d.ad))) return 'gorsel';
  if (METIN_MIME.test(d.mime) || METIN_UZANTI.test(d.ad)) return 'metin';
  return 'diger';
}

export const TUR_ADI: Record<DosyaTuru, string> = { gorsel: 'Görsel', metin: 'Metin / kod', diger: 'Diğer' };

/** Ad ve türde arar; en yeni başta. */
export function dosyaSuz(hepsi: Dosya[], arama: string, filtre: DosyaFiltresi): Dosya[] {
  const kelimeler = kucult(arama).split(/\s+/).filter(Boolean);
  return hepsi
    .filter((d) => (filtre === 'cop' ? d.copte === true : d.copte !== true))
    .filter((d) => (filtre === 'tumu' || filtre === 'cop' ? true : dosyaTuru(d) === filtre))
    .filter((d) => {
      if (!kelimeler.length) return true;
      const metin = kucult([d.ad, d.mime].join(' '));
      return kelimeler.every((k) => metin.includes(k));
    })
    .sort((a, b) => b.olusturma.localeCompare(a.olusturma));
}

export function dosyaSayilari(hepsi: Dosya[]): Record<DosyaFiltresi, number> {
  const s: Record<DosyaFiltresi, number> = { tumu: 0, gorsel: 0, metin: 0, diger: 0, cop: 0 };
  for (const d of hepsi) {
    if (d.copte) s.cop++;
    else {
      s.tumu++;
      s[dosyaTuru(d)]++;
    }
  }
  return s;
}

/** 512 → "512 B", 1536 → "1,5 KB", 3 MiB → "3 MB" (Türkçe ondalık virgül, 1024 tabanlı). */
export function boyutMetni(bayt: number): string {
  if (bayt < 1024) return `${bayt} B`;
  const birimler = ['KB', 'MB', 'GB'];
  let deger = bayt / 1024;
  let i = 0;
  while (deger >= 1024 && i < birimler.length - 1) {
    deger /= 1024;
    i++;
  }
  return `${deger.toLocaleString('tr-TR', { maximumFractionDigits: deger < 10 ? 1 : 0 })} ${birimler[i]}`;
}

/** Metin önizlemesinde gösterilen en çok bayt. */
export const ONIZLEME_SINIRI = 256 * 1024;

/** Baytları önizleme metnine çevirir; kod çalıştırılmaz, yalnız düz metin döner. */
export function onizlemeMetni(veri: ArrayBuffer): { metin: string; kesildi: boolean } {
  const kesildi = veri.byteLength > ONIZLEME_SINIRI;
  const metin = new TextDecoder('utf-8', { fatal: false }).decode(kesildi ? veri.slice(0, ONIZLEME_SINIRI) : veri);
  return { metin, kesildi };
}
