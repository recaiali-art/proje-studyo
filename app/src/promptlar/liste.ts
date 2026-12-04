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

/** Metindeki {{değişken}} adları, ilk görülme sırasıyla ve tekrarsız. */
export function degiskenler(govde: string): string[] {
  const adlar: string[] = [];
  for (const m of govde.matchAll(/\{\{\s*([^{}\n]{1,40}?)\s*\}\}/g)) {
    if (!adlar.includes(m[1])) adlar.push(m[1]);
  }
  return adlar;
}
