// Tüm projelerde ortak arama (U02). Saf yardımcılar; birim testli (app/test/arama.test.ts).
// Her bölümün kendi aramasıyla aynı alanlara bakar; böylece sonuçtan bölüme geçince aynı
// sorgu orada da aynı kaydı bulur. Çöptekiler ve arşivdeki projeler aranmaz.
import type { Dosya, Gorev, Karar, Not, Pano, Prompt, Proje, Surum, Yontem } from '../cekirdek/sema';
import { sonSurumler } from '../cekirdek/komutlar';
import { kucult } from '../projeler/liste';
import { gez, ogeMetni } from '../tahta/liste';

export type AramaTuru =
  | 'projeler'
  | 'panolar'
  | 'notlar'
  | 'kararlar'
  | 'gorevler'
  | 'promptlar'
  | 'yontemler'
  | 'surumler'
  | 'dosyalar';

export const TUR_SIRASI: AramaTuru[] = [
  'projeler',
  'panolar',
  'notlar',
  'kararlar',
  'gorevler',
  'promptlar',
  'yontemler',
  'surumler',
  'dosyalar',
];

/** Sonuç kartındaki rozet ve filtre düğmesi adı. */
export const TUR_ETIKETI: Record<AramaTuru, string> = {
  projeler: 'Proje',
  panolar: 'Tahta',
  notlar: 'Not',
  kararlar: 'Karar',
  gorevler: 'Görev',
  promptlar: 'Prompt',
  yontemler: 'Yöntem',
  surumler: 'Sürüm',
  dosyalar: 'Dosya',
};

export const FILTRE_ADI: Record<AramaTuru, string> = {
  projeler: 'Projeler',
  panolar: 'Tahtalar',
  notlar: 'Notlar',
  kararlar: 'Kararlar',
  gorevler: 'Görevler',
  promptlar: 'Promptlar',
  yontemler: 'Yöntemler',
  surumler: 'Sürümler',
  dosyalar: 'Dosyalar',
};

export type AramaVerisi = {
  projeler: Proje[];
  panolar: Pano[];
  notlar: Not[];
  kararlar: Karar[];
  gorevler: Gorev[];
  promptlar: Prompt[];
  yontemler: Yontem[];
  surumler: Surum[];
  dosyalar: Dosya[];
};

export type Girdi = {
  tur: AramaTuru;
  /** Kaydın kimliği; tahta öğesinde "panoId/ogeId". */
  id: string;
  projeId: string;
  projeAdi: string;
  baslik: string;
  /** Parça (snippet) bunun içinden alınır. */
  govde: string;
  /** Ek konum bilgisi: tahta adı, prompt sürümü… */
  yer: string;
  adres: string;
  /** Sonuçtan bölüme geçince sorgu bölümün arama kutusuna taşınır mı? */
  aktar: boolean;
  zaman: string;
  /** Başında ve sonunda boşluk olan katlanmış metin. */
  aranan: string;
  baslikAranan: string;
};

const tek = (s: string) => s.replace(/\s+/g, ' ').trim();
const katla = (...parcalar: string[]) => ` ${kucult(tek(parcalar.join(' ')))} `;
const OGE_KIMLIGI = /^[\w-]{1,64}$/;

/** Sorgudaki kelimeler (Türkçe küçük harf, ı/i farkı yok). */
export const kelimeler = (sorgu: string) => kucult(sorgu).split(/\s+/).filter(Boolean);

/** Sonuç göstermek için sorgu yeterli mi? (en az iki harf) */
export const yeterliMi = (sorgu: string) => sorgu.trim().length >= 2;

/** Bütün kayıtlardan arama dizini kurar. Arşivdeki projeler ve çöptekiler dışarıda kalır. */
export function dizinKur(v: AramaVerisi): Girdi[] {
  const projeler = new Map(v.projeler.filter((p) => p.durum !== 'arsiv').map((p) => [p.id, p]));
  const dizin: Girdi[] = [];
  const ekle = (g: Omit<Girdi, 'projeAdi' | 'aranan' | 'baslikAranan'>, aranacak: string[]) => {
    const p = projeler.get(g.projeId);
    if (!p) return;
    dizin.push({ ...g, projeAdi: p.ad, aranan: katla(...aranacak), baslikAranan: katla(g.baslik) });
  };
  const etkin = <K extends { copte?: boolean }>(liste: K[]) => liste.filter((k) => k.copte !== true);

  for (const p of projeler.values()) {
    ekle(
      { tur: 'projeler', id: p.id, projeId: p.id, baslik: p.ad, govde: p.aciklama, yer: p.etiketler.join(', '), adres: `#/p/${p.id}`, aktar: false, zaman: p.guncelleme },
      [p.ad, p.aciklama, ...p.etiketler],
    );
  }
  for (const t of etkin(v.panolar)) {
    const tahtaAdresi = `#/p/${t.projeId}/t/${t.id}`;
    ekle({ tur: 'panolar', id: t.id, projeId: t.projeId, baslik: t.ad, govde: '', yer: '', adres: tahtaAdresi, aktar: false, zaman: t.guncelleme }, [t.ad]);
    gez((t.icerik as { children?: unknown }).children, (o) => {
      const metin = ogeMetni(o);
      if (!metin || typeof o.id !== 'string') return;
      const adres = OGE_KIMLIGI.test(o.id) ? `${tahtaAdresi}/o/${o.id}` : tahtaAdresi;
      ekle({ tur: 'panolar', id: `${t.id}/${o.id}`, projeId: t.projeId, baslik: metin, govde: '', yer: t.ad, adres, aktar: false, zaman: t.guncelleme }, [metin]);
    });
  }
  for (const n of etkin(v.notlar)) {
    ekle(
      { tur: 'notlar', id: n.id, projeId: n.projeId, baslik: n.baslik, govde: n.govde, yer: n.tur === 'fikir' ? 'Fikir' : '', adres: `#/p/${n.projeId}/notlar/${n.id}`, aktar: false, zaman: n.guncelleme },
      [n.baslik, n.govde, ...n.etiketler],
    );
  }
  for (const k of etkin(v.kararlar)) {
    ekle(
      { tur: 'kararlar', id: k.id, projeId: k.projeId, baslik: `K-${k.no} · ${k.baslik}`, govde: [k.baglam, k.karar, k.etkiler].filter((s) => s.trim()).join(' · '), yer: '', adres: `#/p/${k.projeId}/kararlar`, aktar: true, zaman: k.guncelleme },
      [`k-${k.no}`, k.baslik, k.baglam, k.karar, k.etkiler],
    );
  }
  for (const g of etkin(v.gorevler)) {
    ekle(
      { tur: 'gorevler', id: g.id, projeId: g.projeId, baslik: g.baslik, govde: [g.aciklama, g.kanit].filter((s) => s.trim()).join(' · '), yer: g.asama.trim(), adres: `#/p/${g.projeId}/gorevler`, aktar: true, zaman: g.guncelleme },
      [g.baslik, g.aciklama, g.asama, g.kanit],
    );
  }
  for (const p of etkin(sonSurumler(v.promptlar))) {
    ekle(
      { tur: 'promptlar', id: p.id, projeId: p.projeId, baslik: p.baslik, govde: [p.govde, p.notlar].filter((s) => s.trim()).join(' · '), yer: `v${p.surumNo}`, adres: `#/p/${p.projeId}/promptlar`, aktar: true, zaman: p.olusturma },
      [p.baslik, p.govde, p.notlar],
    );
  }
  for (const y of etkin(sonSurumler(v.yontemler))) {
    ekle(
      { tur: 'yontemler', id: y.id, projeId: y.projeId, baslik: y.baslik, govde: [y.adimlar, y.kaynak, y.notlar].filter((s) => s.trim()).join(' · '), yer: `v${y.surumNo}`, adres: `#/p/${y.projeId}/yontemler`, aktar: true, zaman: y.olusturma },
      [y.baslik, y.adimlar, y.kaynak, y.notlar, ...y.etiketler],
    );
  }
  for (const s of etkin(v.surumler)) {
    ekle(
      { tur: 'surumler', id: s.id, projeId: s.projeId, baslik: s.surum, govde: [s.ozet, s.commit].filter((x) => x.trim()).join(' · '), yer: '', adres: `#/p/${s.projeId}/surumler`, aktar: true, zaman: s.guncelleme },
      [s.surum, s.ozet, s.commit],
    );
  }
  for (const d of etkin(v.dosyalar)) {
    ekle(
      { tur: 'dosyalar', id: d.id, projeId: d.projeId, baslik: d.ad, govde: '', yer: d.mime, adres: `#/p/${d.projeId}/dosyalar`, aktar: true, zaman: d.olusturma },
      [d.ad, d.mime],
    );
  }
  return dizin;
}

/** "k-3" gibi karar numarası tam eşleşmeli ("k-31" bulunmasın); diğer kelimeler metnin içinde geçmeli. */
const gecer = (metin: string, k: string) => (/^k-\d+$/.test(k) ? metin.includes(` ${k} `) : metin.includes(k));

/** Bütün kelimeleri içeren girdiler: başlığında geçenler önce, sonra en yeni. */
export function ara(dizin: Girdi[], sorgu: string): Girdi[] {
  const k = kelimeler(sorgu);
  if (!k.length) return [];
  return dizin
    .filter((g) => k.every((s) => gecer(g.aranan, s)))
    .map((g) => ({ g, baslikta: k.every((s) => gecer(g.baslikAranan, s)) }))
    .sort((a, b) => Number(b.baslikta) - Number(a.baslikta) || b.g.zaman.localeCompare(a.g.zaman))
    .map((x) => x.g);
}

export function turSayilari(sonuclar: Girdi[]): Record<AramaTuru, number> {
  const s = Object.fromEntries(TUR_SIRASI.map((t) => [t, 0])) as Record<AramaTuru, number>;
  for (const g of sonuclar) s[g.tur]++;
  return s;
}

/**
 * Gövdeden kısa parça: ilk eşleşen kelimenin çevresi. Eşleşme yoksa (kelime başlıkta ya da
 * etikette geçiyorsa) baştan alınır. Uzunluk aşılırsa "…" ile kesilir.
 */
export function parcaAl(govde: string, k: string[], uzunluk = 160): string {
  const metin = tek(govde);
  if (metin.length <= uzunluk) return metin;
  const kucuk = kucult(metin);
  const yerler = k.map((s) => kucuk.indexOf(s)).filter((i) => i >= 0);
  const ilk = yerler.length && kucuk.length === metin.length ? Math.min(...yerler) : 0;
  const bas = Math.max(0, Math.min(ilk - Math.floor(uzunluk / 3), metin.length - uzunluk));
  const son = Math.min(metin.length, bas + uzunluk);
  return `${bas > 0 ? '…' : ''}${metin.slice(bas, son).trim()}${son < metin.length ? '…' : ''}`;
}

export type Dilim = { metin: string; vurgu: boolean };

/** Metni sorgu kelimelerinin geçtiği yerlerden böler (vurgulamak için). Katlama boyu değiştirirse vurgu yapılmaz. */
export function vurgula(metin: string, k: string[]): Dilim[] {
  const kucuk = kucult(metin);
  if (!metin || !k.length || kucuk.length !== metin.length) return metin ? [{ metin, vurgu: false }] : [];
  const isaret = new Array<boolean>(metin.length).fill(false);
  for (const s of k) {
    if (!s) continue;
    for (let i = kucuk.indexOf(s); i >= 0; i = kucuk.indexOf(s, i + s.length)) isaret.fill(true, i, i + s.length);
  }
  const dilimler: Dilim[] = [];
  for (let i = 0; i < metin.length; ) {
    let j = i;
    while (j < metin.length && isaret[j] === isaret[i]) j++;
    dilimler.push({ metin: metin.slice(i, j), vurgu: isaret[i] });
    i = j;
  }
  return dilimler;
}
