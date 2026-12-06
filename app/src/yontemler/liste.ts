// Yöntem kartlarının saf yardımcıları (birim testli). F7-T04: yöntem projede durur;
// tüm projelerin yöntemleri ortak listede görünür ve "Bu projeye ekle" ile kopyalanır.
import type { Proje, Yontem } from '../cekirdek/sema';
import { sonSurumler, type YontemAlanlari } from '../cekirdek/komutlar';
import { kucult } from '../projeler/liste';

export type YontemFiltresi = 'etkin' | 'cop';

const aranan = (y: Yontem) => kucult([y.baslik, y.adimlar, y.kaynak, y.notlar, y.etiketler.join(' ')].join(' '));
const eslesir = (y: Yontem, kelimeler: string[]) => kelimeler.every((k) => aranan(y).includes(k));
const kelimeler = (arama: string) => kucult(arama).split(/\s+/).filter(Boolean);

/** Yalnız her kartın son sürümü; başlık, adımlar, kaynak, not ve etikette arar; en yeni başta. */
export function yontemSuz(hepsi: Yontem[], arama: string, filtre: YontemFiltresi): Yontem[] {
  const k = kelimeler(arama);
  return sonSurumler(hepsi)
    .filter((y) => (filtre === 'cop' ? y.copte === true : y.copte !== true))
    .filter((y) => eslesir(y, k))
    .sort((a, b) => b.olusturma.localeCompare(a.olusturma));
}

/** Aynı yöntem sayılır: başlık ve adımlar (boşluk/büyük harf farkı gözetmeden) aynı. */
const imza = (y: Pick<Yontem, 'baslik' | 'adimlar'>) => `${kucult(y.baslik.trim())}\n${y.adimlar.replace(/\s+/g, ' ').trim()}`;

export type OrtakYontem = { yontem: Yontem; projeAdi: string; buProjedeVar: boolean };

/**
 * Ortak liste: başka projelerdeki yöntemlerin son sürümleri (çöptekiler ve silinmiş
 * projeninkiler hariç). Bu projede aynısı varsa işaretlenir. Aynı yöntem birden çok
 * projedeyse bir kez, en yeni sürümüyle gösterilir.
 */
export function ortakYontemler(hepsi: Yontem[], projeler: Proje[], buProjeId: string, arama: string): OrtakYontem[] {
  const adlar = new Map(projeler.map((p) => [p.id, p.ad]));
  const son = sonSurumler(hepsi).filter((y) => !y.copte && adlar.has(y.projeId));
  const buradakiler = new Set(son.filter((y) => y.projeId === buProjeId).map(imza));
  const k = kelimeler(arama);
  const tekil = new Map<string, Yontem>();
  for (const y of son) {
    if (y.projeId === buProjeId || !eslesir(y, k)) continue;
    const i = imza(y);
    const onceki = tekil.get(i);
    if (!onceki || y.olusturma > onceki.olusturma) tekil.set(i, y);
  }
  return [...tekil.values()]
    .sort((a, b) => a.baslik.localeCompare(b.baslik, 'tr'))
    .map((y) => ({ yontem: y, projeAdi: adlar.get(y.projeId)!, buProjedeVar: buradakiler.has(imza(y)) }));
}

/** Başka projeye kopyanın alanları (v1). Kaynak boşsa geldiği proje yazılır. */
export function kopyaAlanlari(y: Yontem, projeAdi: string): YontemAlanlari {
  return {
    baslik: y.baslik,
    adimlar: y.adimlar,
    kaynak: y.kaynak.trim() ? y.kaynak : `“${projeAdi}” projesinden`.slice(0, 2000),
    notlar: y.notlar,
    etiketler: [...y.etiketler],
  };
}

/** Panoya kopyalanan metin: başlık, kaynak, adımlar ve kullanım notu (Markdown). */
export function yontemMetni(y: Yontem): string {
  return [
    `# ${y.baslik}`,
    y.kaynak.trim() ? `Kaynak: ${y.kaynak.trim()}` : '',
    y.adimlar.trim(),
    y.notlar.trim() ? `Kullanım notu: ${y.notlar.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}
