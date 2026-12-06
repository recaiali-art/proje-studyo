// Görev listesinin saf yardımcıları (F9, birim testli).
import { kucult } from '../projeler/liste';
import type { Gorev, GorevDurumu, Surum } from '../cekirdek/sema';
import { sonYayin } from '../surumler/liste';

export const DURUMLAR: GorevDurumu[] = ['yapilacak', 'suruyor', 'bitti'];

export const DURUM_ADI: Record<GorevDurumu, string> = {
  yapilacak: 'Yapılacak',
  suruyor: 'Sürüyor',
  bitti: 'Bitti',
};

/** Aşaması boş görevlerin ekrandaki adı. */
export const ASAMASIZ = 'Aşamasız';

/** Aşama süzgeci: null tümü, '' aşamasız görevler. */
export type AsamaSecimi = string | null;

/**
 * Durumu değiştirir: Bitti'ye geçince bitiş zamanı yazılır, başka duruma dönünce silinir.
 * Zaten bitmiş görevin bitiş zamanı korunur.
 */
export function durumAlanlari(g: Pick<Gorev, 'durum' | 'bitis'> | null, durum: GorevDurumu, simdi: Date): Pick<Gorev, 'durum' | 'bitis'> {
  if (durum !== 'bitti') return { durum, bitis: null };
  return { durum, bitis: g?.durum === 'bitti' && g.bitis ? g.bitis : simdi.toISOString() };
}

/** Başlık, açıklama, aşama ve kanıtta arar; çöp ayrı. Bitenler son bitene, diğerleri son güncellenene göre. */
export function gorevSuz(gorevler: Gorev[], arama: string, asama: AsamaSecimi, cop: boolean): Gorev[] {
  const kelimeler = kucult(arama).split(/\s+/).filter(Boolean);
  return gorevler
    .filter((g) => (cop ? g.copte === true : g.copte !== true))
    .filter((g) => asama === null || g.asama.trim() === asama)
    .filter((g) => {
      if (!kelimeler.length) return true;
      const metin = kucult([g.baslik, g.aciklama, g.asama, g.kanit].join(' '));
      return kelimeler.every((k) => metin.includes(k));
    })
    .sort((a, b) => (b.bitis ?? b.guncelleme).localeCompare(a.bitis ?? a.guncelleme));
}

/** Çöpte olmayan görevlerin aşama adları (Türkçe sırayla; aşamasız en sonda ''). */
export function asamalar(gorevler: Gorev[]): string[] {
  const adlar = new Set(gorevler.filter((g) => !g.copte).map((g) => g.asama.trim()));
  const dolu = [...adlar].filter(Boolean).sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
  return adlar.has('') ? [...dolu, ''] : dolu;
}

export type AsamaSatiri = { ad: string; yapilacak: number; suruyor: number; bitti: number };

export type AsamaOzeti = {
  yapilacak: number;
  suruyor: number;
  bitti: number;
  satirlar: AsamaSatiri[];
  sonYayin: Surum | undefined;
};

/** F9-T04 aşama özeti: açık işler aşama aşama ve projenin son yayındaki sürümü. Çöptekiler sayılmaz. */
export function asamaOzeti(gorevler: Gorev[], surumler: Surum[]): AsamaOzeti {
  const etkin = gorevler.filter((g) => !g.copte);
  const satirlar = asamalar(etkin).map((ad) => {
    const s: AsamaSatiri = { ad, yapilacak: 0, suruyor: 0, bitti: 0 };
    for (const g of etkin) if (g.asama.trim() === ad) s[g.durum]++;
    return s;
  });
  const say = (d: GorevDurumu) => etkin.filter((g) => g.durum === d).length;
  return { yapilacak: say('yapilacak'), suruyor: say('suruyor'), bitti: say('bitti'), satirlar, sonYayin: sonYayin(surumler) };
}
