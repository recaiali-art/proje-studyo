// Prompt listesinin saf yardımcıları (birim testli).
import type { Prompt } from '../cekirdek/sema';
import { sonSurumler } from '../cekirdek/komutlar';
import { kucult } from '../projeler/liste';

export type PromptFiltresi = 'etkin' | 'cop';

/** Yalnız her prompt'un son sürümü; başlık, metin ve notlarda arar; en son güncellenen başta. */
export function promptSuz(hepsi: Prompt[], arama: string, filtre: PromptFiltresi): Prompt[] {
  const kelimeler = kucult(arama).split(/\s+/).filter(Boolean);
  return sonSurumler(hepsi)
    .filter((p) => (filtre === 'cop' ? p.copte === true : p.copte !== true))
    .filter((p) => {
      if (!kelimeler.length) return true;
      const metin = kucult([p.baslik, p.govde, p.notlar].join(' '));
      return kelimeler.every((k) => metin.includes(k));
    })
    .sort((a, b) => b.olusturma.localeCompare(a.olusturma));
}

const DEGISKEN = /\{\{\s*([^{}\n]{1,40}?)\s*\}\}/g;

/** Metindeki {{değişken}} adları, ilk görülme sırasıyla ve tekrarsız. */
export function degiskenler(govde: string): string[] {
  const adlar: string[] = [];
  for (const m of govde.matchAll(DEGISKEN)) {
    if (!adlar.includes(m[1])) adlar.push(m[1]);
  }
  return adlar;
}

// Değişken adı "constructor" gibi olabilir: yalnız nesnenin kendi alanı okunur.
const degerOku = (d: Record<string, string>, ad: string) => (Object.hasOwn(d, ad) && typeof d[ad] === 'string' ? d[ad] : '');

/** {{değişken}} yerlerine değerleri koyar; değeri boş olan değişken olduğu gibi kalır. */
export function doldur(govde: string, degerler: Record<string, string>): string {
  return govde.replace(DEGISKEN, (tum, ad: string) => (degerOku(degerler, ad).trim() ? degerOku(degerler, ad) : tum));
}

/** Değeri boş kalan değişkenler (F7-T02: eksik değişken uyarılır). */
export function eksikDegiskenler(govde: string, degerler: Record<string, string>): string[] {
  return degiskenler(govde).filter((a) => !degerOku(degerler, a).trim());
}

/** Projede son girilen değişken değerleri (ayarlar deposunda; yedeğe girmez). */
export const degerAnahtari = (projeId: string) => `promptDegerleri:${projeId}`;

/** Kayıtlı değeri güvenli biçime çevirir: yalnız metin değerli düz nesne. */
export function kayitliDegerler(deger: unknown): Record<string, string> {
  if (typeof deger !== 'object' || deger === null || Array.isArray(deger)) return {};
  return Object.fromEntries(Object.entries(deger).filter((g): g is [string, string] => typeof g[1] === 'string'));
}
