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

// ---- Düğümü nota bağlama (F4-T06) -----------------------------------------
// Bağ, tahta öğesinin kendisinde `paftaNot` alanında durur (Drawnix'e yama yok).
// Böylece silme / geri alma, kopyala-yapıştır, .drawnix dışa aktarma ve yedek
// bağla birlikte taşınır; silinen öğenin bağı kendiliğinden yok olur, geri alınınca döner.

export const NOT_ALANI = 'paftaNot';

export type Oge = { id?: unknown; children?: unknown; [anahtar: string]: unknown };

const ogeMi = (x: unknown): x is Oge => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Tahtadaki her öğeyi (zihin haritası alt düğümleri dahil) gezer. */
export function gez(ogeler: unknown, ziyaret: (o: Oge) => void) {
  if (!Array.isArray(ogeler)) return;
  for (const o of ogeler) {
    if (!ogeMi(o)) continue;
    ziyaret(o);
    gez(o.children, ziyaret);
  }
}

/** Öğedeki görünen metin (geometri metni, zihin haritası düğümü). Alt düğümlerin metni katılmaz. */
export function ogeMetni(oge: unknown): string {
  if (!ogeMi(oge)) return '';
  const parcalar: string[] = [];
  const topla = (x: unknown) => {
    if (Array.isArray(x)) x.forEach(topla);
    else if (ogeMi(x)) {
      if (typeof x.text === 'string') parcalar.push(x.text);
      for (const [k, v] of Object.entries(x)) if (k !== 'text' || typeof v !== 'string') topla(v);
    }
  };
  topla(oge.text);
  topla(oge.data);
  return parcalar.join('').replace(/\s+/g, ' ').trim();
}

/** Tahtada nota bağlı öğelerin kimlikleri (zihin haritası alt düğümleri dahil). */
export function notluOgeIdleri(ogeler: unknown): string[] {
  const idler: string[] = [];
  gez(ogeler, (o) => {
    if (typeof o[NOT_ALANI] === 'string' && typeof o.id === 'string') idler.push(o.id);
  });
  return idler;
}

export type NotBagi = { panoId: string; panoAd: string; ogeId: string; ogeMetni: string };

/** Projenin (çöpte olmayan) tahtalarındaki not bağları: not kimliği → bağlar. */
export function notBaglari(panolar: Pano[]): Map<string, NotBagi[]> {
  const sonuc = new Map<string, NotBagi[]>();
  for (const p of panolar) {
    if (p.copte) continue;
    gez((p.icerik as { children?: unknown }).children, (o) => {
      const notId = o[NOT_ALANI];
      if (typeof notId !== 'string' || typeof o.id !== 'string') return;
      const liste = sonuc.get(notId) ?? [];
      liste.push({ panoId: p.id, panoAd: p.ad, ogeId: o.id, ogeMetni: ogeMetni(o) });
      sonuc.set(notId, liste);
    });
  }
  return sonuc;
}

/**
 * Kopya geri yüklemede not kimlikleri yenilenince tahta içeriğindeki bağları da yeniler.
 * eslesmeyeniSil: haritada olmayan nota bağ kaldırılır (şablondan projede notlar kopyalanmadıysa).
 */
export function notBaglariniYenile<T>(icerik: T, harita: Map<string, string>, eslesmeyeniSil = false): T {
  const kopya = structuredClone(icerik);
  gez((kopya as { children?: unknown }).children, (o) => {
    const notId = o[NOT_ALANI];
    if (typeof notId !== 'string') return;
    if (harita.has(notId)) o[NOT_ALANI] = harita.get(notId);
    else if (eslesmeyeniSil) delete o[NOT_ALANI];
  });
  return kopya;
}
