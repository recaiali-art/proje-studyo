// Karar listesinin saf yardımcıları (birim testli).
import { kucult } from '../projeler/liste';
import type { Karar, KararDurumu } from '../cekirdek/sema';

export type KararFiltresi = 'tumu' | KararDurumu | 'cop';

export const DURUM_ADI: Record<KararDurumu, string> = {
  onerildi: 'Önerildi',
  kabul: 'Kabul',
  red: 'Red',
  'yerine-gecti': 'Yerine geçti',
};


/** "K-3" gibi numara, başlık, bağlam, karar ve etkilerde arar; en yeni numara başta. */
export function kararSuz(kararlar: Karar[], arama: string, filtre: KararFiltresi): Karar[] {
  const kelimeler = kucult(arama).split(/\s+/).filter(Boolean);
  return kararlar
    .filter((k) => (filtre === 'cop' ? k.copte === true : k.copte !== true))
    .filter((k) => (filtre === 'tumu' || filtre === 'cop' ? true : k.durum === filtre))
    .filter((k) => {
      if (!kelimeler.length) return true;
      const metin = kucult([`k-${k.no}`, k.baslik, k.baglam, k.karar, k.etkiler].join(' '));
      return kelimeler.every((s) => (/^k-\d+$/.test(s) ? metin.split(' ')[0] === s : metin.includes(s)));
    })
    .sort((a, b) => b.no - a.no);
}

export function kararSayilari(kararlar: Karar[]): Record<KararFiltresi, number> {
  const s: Record<KararFiltresi, number> = { tumu: 0, onerildi: 0, kabul: 0, red: 0, 'yerine-gecti': 0, cop: 0 };
  for (const k of kararlar) {
    if (k.copte) s.cop++;
    else {
      s.tumu++;
      s[k.durum]++;
    }
  }
  return s;
}
