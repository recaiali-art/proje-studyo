// Fikir ve not listesinin saf yardımcıları (birim testli).
import type { Not } from '../cekirdek/sema';

export type NotFiltresi = 'tumu' | 'fikir' | 'not' | 'cop';

const kucult = (s: string) => s.toLocaleLowerCase('tr-TR');

/** Başlık, metin ve etiketlerde arama; çöp yalnız 'cop' filtresinde görünür; en son güncellenen başta. */
export function notSuz(notlar: Not[], arama: string, filtre: NotFiltresi): Not[] {
  const kelimeler = kucult(arama).split(/\s+/).filter(Boolean);
  return notlar
    .filter((n) => (filtre === 'cop' ? n.copte === true : n.copte !== true))
    .filter((n) => (filtre === 'fikir' || filtre === 'not' ? n.tur === filtre : true))
    .filter((n) => {
      if (!kelimeler.length) return true;
      const metin = kucult([n.baslik, n.govde, ...n.etiketler].join(' '));
      return kelimeler.every((k) => metin.includes(k));
    })
    .sort((a, b) => b.guncelleme.localeCompare(a.guncelleme));
}

/** Filtre düğmelerindeki sayılar. */
export function notSayilari(notlar: Not[]): Record<NotFiltresi, number> {
  const s = { tumu: 0, fikir: 0, not: 0, cop: 0 };
  for (const n of notlar) {
    if (n.copte) {
      s.cop++;
      continue;
    }
    s.tumu++;
    s[n.tur]++;
  }
  return s;
}
