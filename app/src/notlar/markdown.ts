// Not metni için küçük, güvenli Markdown çözücü (ek paket yok, birim testli).
// Çıktı bir ağaçtır; React öğelerine Markdown.tsx çevirir. HTML hiçbir zaman yorumlanmaz:
// <script> gibi etiketler düz metin olarak görünür (F5-T03). Bağlantı yalnız http(s) ve mailto olur.
//
// Desteklenen: # / ## / ### başlık, paragraf (satır sonları korunur), - * + ve 1. listeler,
// - [ ] / - [x] yapılacaklar, > alıntı, ``` kod bloğu, --- çizgi, `kod`, **kalın**, __kalın__,
// *italik*, [metin](adres), çıplak https:// adresleri, \ ile kaçış.

export type Satirici =
  | { t: 'metin'; m: string }
  | { t: 'kalin'; ic: Satirici[] }
  | { t: 'italik'; ic: Satirici[] }
  | { t: 'kod'; m: string }
  | { t: 'baglanti'; adres: string; ic: Satirici[] }
  | { t: 'satir' };

export type ListeOgesi = { ic: Satirici[]; isaret: boolean | null };

export type Blok =
  | { t: 'baslik'; d: 1 | 2 | 3; ic: Satirici[] }
  | { t: 'paragraf'; ic: Satirici[] }
  | { t: 'liste'; sirali: boolean; baslangic: number; ogeler: ListeOgesi[] }
  | { t: 'kod'; metin: string }
  | { t: 'alinti'; bloklar: Blok[] }
  | { t: 'cizgi' };

/** Bağlantı adresi güvenli mi: yalnız http, https ve mailto (javascript:, data: vb. reddedilir). */
export function guvenliAdres(adres: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(adres.trim());
}

const SATIRICI =
  /`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|__(.+?)__|\*([^*\s](?:[^*\n]*[^*\s])?)\*|(https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])|\\([\\`*_[\]()#>+\-.!])|\n/g;

/** Satır içi biçimleri çözer. */
export function satirici(metin: string): Satirici[] {
  const sonuc: Satirici[] = [];
  const ekle = (m: string) => {
    if (!m) return;
    const son = sonuc[sonuc.length - 1];
    if (son?.t === 'metin') son.m += m;
    else sonuc.push({ t: 'metin', m });
  };
  let i = 0;
  for (const e of metin.matchAll(SATIRICI)) {
    ekle(metin.slice(i, e.index));
    i = e.index + e[0].length;
    const [tum, kod, bMetin, bAdres, kalin1, kalin2, italik, ciplak, kacis] = e;
    if (kod !== undefined) sonuc.push({ t: 'kod', m: kod });
    else if (bMetin !== undefined) {
      if (guvenliAdres(bAdres)) sonuc.push({ t: 'baglanti', adres: bAdres, ic: satirici(bMetin) });
      else ekle(tum);
    } else if (kalin1 !== undefined || kalin2 !== undefined) sonuc.push({ t: 'kalin', ic: satirici(kalin1 ?? kalin2) });
    else if (italik !== undefined) sonuc.push({ t: 'italik', ic: satirici(italik) });
    else if (ciplak !== undefined) sonuc.push({ t: 'baglanti', adres: ciplak, ic: [{ t: 'metin', m: ciplak }] });
    else if (kacis !== undefined) ekle(kacis);
    else sonuc.push({ t: 'satir' });
  }
  ekle(metin.slice(i));
  return sonuc;
}

const BASLIK = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const SIRASIZ = /^\s{0,3}[-*+]\s+(.*)$/;
const SIRALI = /^\s{0,3}(\d{1,9})[.)]\s+(.*)$/;
const CIZGI = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const CIT = /^\s{0,3}(```|~~~)/;
const ALINTI = /^\s{0,3}>\s?(.*)$/;
const ISARET = /^\[([ xX])\]\s+(.*)$/;

const ozelMi = (s: string) =>
  BASLIK.test(s) || SIRASIZ.test(s) || SIRALI.test(s) || CIZGI.test(s) || CIT.test(s) || ALINTI.test(s);

/** Not metnini bloklara ayırır. */
export function markdownCoz(metin: string): Blok[] {
  const satirlar = metin.replace(/\r\n?/g, '\n').split('\n');
  const bloklar: Blok[] = [];
  let i = 0;
  while (i < satirlar.length) {
    const s = satirlar[i];
    if (!s.trim()) {
      i++;
      continue;
    }
    const cit = CIT.exec(s);
    if (cit) {
      const kod: string[] = [];
      i++;
      while (i < satirlar.length && !satirlar[i].trimStart().startsWith(cit[1])) kod.push(satirlar[i++]);
      i++; // kapanış (yoksa metnin sonu)
      bloklar.push({ t: 'kod', metin: kod.join('\n') });
      continue;
    }
    const b = BASLIK.exec(s);
    if (b) {
      bloklar.push({ t: 'baslik', d: Math.min(b[1].length, 3) as 1 | 2 | 3, ic: satirici(b[2]) });
      i++;
      continue;
    }
    if (CIZGI.test(s)) {
      bloklar.push({ t: 'cizgi' });
      i++;
      continue;
    }
    if (ALINTI.test(s)) {
      const ic: string[] = [];
      for (let a; i < satirlar.length && (a = ALINTI.exec(satirlar[i])); i++) ic.push(a[1]);
      bloklar.push({ t: 'alinti', bloklar: markdownCoz(ic.join('\n')) });
      continue;
    }
    const sirali = SIRALI.exec(s);
    if (sirali || SIRASIZ.test(s)) {
      const desen = sirali ? SIRALI : SIRASIZ;
      const hamlar: { ham: string; isaret: boolean | null }[] = [];
      while (i < satirlar.length) {
        const o = desen.exec(satirlar[i]);
        if (o) {
          const govde = o[o.length - 1];
          const isaret = ISARET.exec(govde);
          hamlar.push({ ham: isaret ? isaret[2] : govde, isaret: isaret ? isaret[1] !== ' ' : null });
          i++;
        } else if (satirlar[i].trim() && /^\s+/.test(satirlar[i]) && !ozelMi(satirlar[i])) {
          // Girintili devam satırı önceki öğeye eklenir.
          hamlar[hamlar.length - 1].ham += '\n' + satirlar[i].trim();
          i++;
        } else break;
      }
      const ogeler: ListeOgesi[] = hamlar.map((h) => ({ ic: satirici(h.ham), isaret: h.isaret }));
      bloklar.push({ t: 'liste', sirali: !!sirali, baslangic: sirali ? Number(sirali[1]) : 1, ogeler });
      continue;
    }
    const paragraf: string[] = [];
    while (i < satirlar.length && satirlar[i].trim() && (paragraf.length === 0 || !ozelMi(satirlar[i]))) {
      paragraf.push(satirlar[i++].trim());
    }
    bloklar.push({ t: 'paragraf', ic: satirici(paragraf.join('\n')) });
  }
  return bloklar;
}
