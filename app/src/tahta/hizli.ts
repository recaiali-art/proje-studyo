// Zihin haritasında + ile hızlı ekleme: düğme şeridinin yeri (saf yardımcılar, birim testli).
// Drawnix'in araç penceresi düğümün sağında, üst kenarından başlayarak açılır; Plait'in kendi küçük
// + simgesi de sağdadır. Bu yüzden "+ Alt dal / + Kardeş" şeridi düğümün altına, sağ kenarı düğümün
// sağ kenarıyla hizalı konur (araç penceresinin soluna taşmaz). Harita aşağı büyüyorsa alttaki dallarla
// çakışmasın diye şerit düğümün üstüne, ortalanarak konur.

export type Yon = 'sag' | 'sol' | 'asagi' | 'yukari';
export type Kutu = { x: number; y: number; w: number; h: number };

const DIKEY = new Set(['downward', 'upward']);

/**
 * Seçili düğümün alt dallarının açıldığı yön.
 * `fark`: düğüm merkezi eksi üst düğüm merkezi (kökte yok).
 */
export function cocukYonu(kokDuzeni: string, fark: { x: number; y: number } | null): Yon {
  if (!fark) {
    if (kokDuzeni === 'downward') return 'asagi';
    if (kokDuzeni === 'upward') return 'yukari';
    if (kokDuzeni === 'left' || kokDuzeni.startsWith('left-')) return 'sol';
    return 'sag';
  }
  if (DIKEY.has(kokDuzeni)) return fark.y < 0 ? 'yukari' : 'asagi';
  return fark.x < 0 ? 'sol' : 'sag';
}

/** Şerit ile düğüm arasındaki boşluk. */
export const ARALIK = 10;

/**
 * Şeridin bağlandığı nokta. `ust`: şerit noktanın üstüne (değilse altına) yerleşir.
 * `sagaHizali`: noktada şeridin sağ kenarı durur (değilse şerit noktada ortalanır).
 */
export function seritKonumu(kutu: Kutu, yon: Yon): { x: number; y: number; ust: boolean; sagaHizali: boolean } {
  if (yon === 'asagi') return { x: kutu.x + kutu.w / 2, y: kutu.y - ARALIK, ust: true, sagaHizali: false };
  return { x: kutu.x + kutu.w, y: kutu.y + kutu.h + ARALIK, ust: false, sagaHizali: true };
}

/** Şerit kabın içinde mi? Ekran dışındaki düğüm için şerit gösterilmez. */
export function icinde(n: { x: number; y: number }, kap: { w: number; h: number }, pay: number): boolean {
  return n.x >= pay && n.y >= pay && n.x <= kap.w - pay && n.y <= kap.h - pay;
}
