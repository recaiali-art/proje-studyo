// Proje listesinin saf yardımcıları (ekrandan bağımsız, birim testli).
import type { Proje } from '../cekirdek/sema';

export type Gorunum = 'etkin' | 'arsiv' | 'tumu';

/**
 * Arama için harf katlama: Türkçe küçük harfe çevirir ve ı/i farkını kaldırır.
 * Böylece "İNCE" → "ince" bulunur, İngilizce "IndexedDB" de "indexeddb" ile bulunur.
 */
export const kucult = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i');

/** Ad, açıklama ve etiketlerde Türkçe büyük/küçük harf duyarsız arama; en son güncellenen başta. */
export function projeSuz(projeler: Proje[], arama: string, gorunum: Gorunum): Proje[] {
  const kelimeler = kucult(arama).split(/\s+/).filter(Boolean);
  return projeler
    .filter((p) => (gorunum === 'tumu' ? true : gorunum === 'arsiv' ? p.durum === 'arsiv' : p.durum !== 'arsiv'))
    .filter((p) => {
      if (!kelimeler.length) return true;
      const metin = kucult([p.ad, p.aciklama, ...p.etiketler].join(' '));
      return kelimeler.every((k) => metin.includes(k));
    })
    .sort((a, b) => b.guncelleme.localeCompare(a.guncelleme));
}

/** "web, Mobil ,web" → ["web", "Mobil"]: virgülle ayrılır, boşluk kırpılır, tekrarlar atılır. */
export function etiketCoz(metin: string): string[] {
  const gorulen = new Set<string>();
  const sonuc: string[] = [];
  for (const ham of metin.split(',')) {
    const e = ham.trim().slice(0, 40);
    if (!e || gorulen.has(kucult(e))) continue;
    gorulen.add(kucult(e));
    sonuc.push(e);
  }
  return sonuc;
}

/** Başlık için: ilk kelime kalın, kalanı ince (K-008). */
export function baslikBol(ad: string): [string, string] {
  const i = ad.trim().indexOf(' ');
  return i === -1 ? [ad.trim(), ''] : [ad.trim().slice(0, i), ad.trim().slice(i + 1)];
}

export const DURUM_ADI: Record<Proje['durum'], string> = {
  aktif: 'Aktif',
  beklemede: 'Beklemede',
  tamam: 'Tamamlandı',
  arsiv: 'Arşivde',
};
