// Tahta listesinin saf yardımcıları (birim testli; Drawnix'e bağlı değil).
import type { Pano } from '../cekirdek/sema';

/** "Tahta", "Tahta 2" … içinde kullanılmayan ilk ad. */
export function yeniTahtaAdi(adlar: string[]): string {
  const kume = new Set(adlar.map((a) => a.trim().toLocaleLowerCase('tr-TR')));
  if (!kume.has('tahta')) return 'Tahta';
  for (let n = 2; ; n++) if (!kume.has(`tahta ${n}`)) return `Tahta ${n}`;
}

/** Açılacak tahta: adresteki (geçerliyse), son açılan, yoksa ilk etkin tahta. */
export function acilacakPano(etkin: Pano[], adres: string | null, son: string | undefined): Pano | undefined {
  return etkin.find((p) => p.id === adres) ?? etkin.find((p) => p.id === son) ?? etkin[0];
}
