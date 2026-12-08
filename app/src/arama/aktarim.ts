// Ortak aramadan bir bölüme geçerken sorgu o bölümün arama kutusuna taşınır.
// Yalnız tıklanan adres açıkken geçerlidir; adres başka yere değişince unutulur,
// böylece menüden aynı bölüme sonradan gelince kutu boş açılır.

let bekleyen: { adres: string; metin: string } | null = null;
let dinleniyor = false;

export function aramayiAktar(adres: string, metin: string) {
  bekleyen = { adres, metin: metin.trim() };
  if (dinleniyor) return;
  dinleniyor = true;
  window.addEventListener('hashchange', () => {
    if (bekleyen && window.location.hash !== bekleyen.adres) bekleyen = null;
  });
}

/** Bölüm açılırken arama kutusunun ilk değeri. */
export function aktarilanArama(): string {
  return bekleyen && window.location.hash === bekleyen.adres ? bekleyen.metin : '';
}
