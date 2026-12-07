// Devir paketi (F10): projenin güncel durumunu yeni bir yapay zekâ sohbetine ya da başka birine
// devretmek için tek ZIP. İçinde okunur Markdown belgeleri, yeni sohbet promptu, seçilen proje
// dosyaları (kaynaklar/) ve her girişin SHA-256'sı ile boyutunu tutan manifest.json vardır.
// Yedekten farkı: geri yüklenmek için değil, okunmak içindir; çöpteki kayıtlar ve geçmiş girmez,
// gizli olabilecek dosyalar varsayılan olarak dışarıda kalır (F10-T03). Paket şifresizdir.
import { dosyaBaytlari, listele, oku, sha256Hesapla, sonSurumler } from '../cekirdek/komutlar';
import { DepoHatasi } from '../cekirdek/hatalar';
import type { Dosya, Gorev, Karar, Not, Pano, Prompt, Proje, Surum, Yontem } from '../cekirdek/sema';
import { DURUM_ADI as KARAR_DURUMU } from '../kararlar/liste';
import { DURUM_ADI as PROJE_DURUMU } from '../projeler/liste';
import { DURUM_ADI as SURUM_DURUMU, sonYayin, surumKarsilastir } from '../surumler/liste';
import { ASAMASIZ, asamaOzeti, DURUM_ADI as GOREV_DURUMU } from '../gorevler/liste';
import { YEDEK_SINIRI } from '../cekirdek/yedek';
import { zipYaz } from '../yedek/zip';
import { dosyaTuru } from '../dosyalar/liste';

export const DEVIR_BICIMI = 'pafta-devir';
export const DEVIR_SURUMU = 1;

export type DevirVerisi = {
  proje: Proje;
  panolar: Pano[];
  notlar: Not[];
  kararlar: Karar[];
  gorevler: Gorev[];
  promptlar: Prompt[];
  /** Eski çağrılar için isteğe bağlı. */
  yontemler?: Yontem[];
  surumler: Surum[];
  dosyalar: Dosya[];
};

export type DevirManifesti = {
  format: typeof DEVIR_BICIMI;
  surum: number;
  createdAt: string;
  uygulama: 'Pafta';
  proje: { id: string; ad: string };
  /** Pakete alınmayan proje dosyası sayısı (adları yazılmaz). */
  haricDosya: number;
  girisler: { ad: string; sha256: string; boyut: number }[];
};

// ---- Gizli olabilecek dosyalar (F10-T03) ------------------------------------

const GIZLI_KALIP =
  /(^|[\\/])(\.env(\..*)?|\.npmrc|\.netrc|\.pgpass|id_(rsa|dsa|ecdsa|ed25519)(\.pub)?|known_hosts|credentials?(\..*)?|secrets?(\..*)?|.*\.(pem|key|p12|pfx|jks|keystore|kdbx|ovpn|ppk|gpg|asc))$|gizli|parola|sifre|şifre|password|token|apikey|api[-_]key|service[-_]?account/i;

/** Adı gizli bilgi taşıyabilecek bir dosyaya benziyor mu (.env, anahtar, parola, token…). */
export const gizliOlabilir = (ad: string) => GIZLI_KALIP.test(ad.trim());

/** Ayarda saklanan dosya seçimi: kimlik → pakete girsin mi. Kayıtsız dosyada ada bakılır. */
export type DosyaSecimi = Record<string, boolean>;
export const secimAnahtari = (projeId: string) => `devirSecimi:${projeId}`;

export function dahilMi(d: Pick<Dosya, 'id' | 'ad'>, secim: DosyaSecimi): boolean {
  return Object.hasOwn(secim, d.id) ? secim[d.id] === true : !gizliOlabilir(d.ad);
}

export function kayitliSecim(deger: unknown): DosyaSecimi {
  if (typeof deger !== 'object' || deger === null || Array.isArray(deger)) return {};
  return Object.fromEntries(Object.entries(deger).filter(([, v]) => typeof v === 'boolean')) as DosyaSecimi;
}

// ---- Hassas içerik taraması (rapor T02) --------------------------------------
// Dosya adı süzgeci yetmez: normal adlı bir not ya da metin dosyası da sır taşıyabilir.
// Pakete girecek metinler bilinen anahtar biçimlerine ve "parola: …" atamalarına karşı taranır.
// Bulunan değer gösterilmez, yalnız yeri ve türü söylenir. Uyarıdır, paketi engellemez;
// her sırrı yakaladığı garanti edilmez.

const HASSAS_KALIPLAR: { tur: string; kalip: RegExp }[] = [
  { tur: 'özel anahtar', kalip: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  {
    tur: 'API anahtarı',
    kalip: /(^|[^A-Za-z0-9])(sk-(ant-|proj-)?[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[abprs]-[A-Za-z0-9-]{10,})/,
  },
  { tur: 'GitHub token', kalip: /(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/ },
  { tur: 'oturum belirteci (JWT)', kalip: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  {
    tur: 'parola ya da anahtar ataması',
    kalip: /(password|passwd|parola|şifre|sifre|secret|token|api[_-]?key)["']?\s*[:=]\s*["']?[^\s"']{6,}/i,
  },
];

/** Metinde bulunan hassas içerik türleri (yoksa boş). */
export function hassasTurler(metin: string): string[] {
  return HASSAS_KALIPLAR.filter((k) => k.kalip.test(metin)).map((k) => k.tur);
}

export type HassasBulgu = { yer: string; turler: string[] };

/**
 * Pakete girecek kayıtları ve seçilen metin dosyalarını tarar. dosyaMetinleri: dosya kimliği → metin
 * (yalnız okunabilen metin dosyaları; görseller ve ikili dosyalar taranmaz).
 */
export function hassasIcerikBul(v: DevirVerisi, dosyaMetinleri: Map<string, string>): HassasBulgu[] {
  const e = etkinler(v);
  const yerler: [string, string][] = [
    [`Proje açıklaması`, v.proje.aciklama],
    ...e.notlar.map((n): [string, string] => [`Not “${n.baslik}”`, `${n.baslik}\n${n.govde}`]),
    ...e.kararlar.map((k): [string, string] => [`Karar ${kararAdi(k)}`, `${k.baglam}\n${k.karar}\n${k.etkiler}`]),
    ...e.gorevler.map((g): [string, string] => [`Görev “${g.baslik}”`, `${g.aciklama}\n${g.kanit}`]),
    ...e.promptlar.map((p): [string, string] => [`Prompt “${p.baslik}”`, `${p.govde}\n${p.notlar}`]),
    ...e.yontemler.map((y): [string, string] => [`Yöntem “${y.baslik}”`, `${y.adimlar}\n${y.kaynak}\n${y.notlar}`]),
    ...e.surumler.map((s): [string, string] => [`Sürüm ${s.surum}`, `${s.ozet}\n${s.commit}`]),
    ...e.dosyalar
      .filter((d) => dosyaMetinleri.has(d.id))
      .map((d): [string, string] => [`Dosya “${d.ad}”`, dosyaMetinleri.get(d.id)!]),
  ];
  return yerler.flatMap(([yer, metin]) => {
    const turler = hassasTurler(metin);
    return turler.length ? [{ yer, turler }] : [];
  });
}

/** Taranan metin dosyası sınırı; daha büyükleri yalnız ad süzgecinden geçer. */
export const TARAMA_SINIRI = 1024 * 1024;

/** Seçilen metin dosyalarını okuyup hassasIcerikBul'u çalıştırır. */
export async function hassasIcerikTara(v: DevirVerisi, dahil: Set<string>): Promise<HassasBulgu[]> {
  const metinler = new Map<string, string>();
  const cozucu = new TextDecoder('utf-8');
  for (const d of v.dosyalar) {
    if (d.copte || !dahil.has(d.id) || d.boyut > TARAMA_SINIRI || dosyaTuru(d) !== 'metin') continue;
    metinler.set(d.id, cozucu.decode(await dosyaBaytlari(d.sha256)));
  }
  return hassasIcerikBul(v, metinler);
}

// ---- Adlar ---------------------------------------------------------------

/** ZIP içinde güvenli dosya adı: yol ayırıcı, denetim karakteri ve Windows'ta yasak işaretler "_" olur. */
export function guvenliAd(ad: string): string {
  let s = ad
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_')
    .replace(/^\s+|[.\s]+$/g, '')
    .slice(0, 120);
  if (!s || /^\.+$/.test(s)) s = 'dosya';
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(s)) s = `_${s}`;
  return s;
}

/** Aynı ad iki kez çıkarsa "ad (2).uzantı" yapar. */
export function tekilAdlar(adlar: string[]): string[] {
  const kullanilan = new Set<string>();
  return adlar.map((ham) => {
    const ad = guvenliAd(ham);
    let aday = ad;
    const nokta = ad.lastIndexOf('.');
    const [govde, uzanti] = nokta > 0 ? [ad.slice(0, nokta), ad.slice(nokta)] : [ad, ''];
    for (let n = 2; kullanilan.has(aday.toLocaleLowerCase('tr-TR')); n++) aday = `${govde} (${n})${uzanti}`;
    kullanilan.add(aday.toLocaleLowerCase('tr-TR'));
    return aday;
  });
}

/** "pafta-devir-minik-sofra-2026-12-06.zip" */
export function devirDosyaAdi(proje: Pick<Proje, 'ad'>, tarih: string): string {
  const kisa =
    proje.ad
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'proje';
  return `pafta-devir-${kisa}-${tarih.slice(0, 10)}.zip`;
}

// ---- Belgeler ---------------------------------------------------------------

const gun = (iso: string) => iso.slice(0, 10);
const tekSatir = (s: string) => s.replace(/\s+/g, ' ').trim();
const blok = (baslik: string, metin: string) => (metin.trim() ? `**${baslik}:**\n\n${metin.trim()}\n` : null);
const kararAdi = (k: Karar) => `K-${k.no} ${k.baslik}`;

function etkinler(v: DevirVerisi) {
  const cop = <T extends { copte?: boolean }>(l: T[]) => l.filter((x) => !x.copte);
  return {
    notlar: cop(v.notlar).sort((a, b) => b.guncelleme.localeCompare(a.guncelleme)),
    kararlar: cop(v.kararlar).sort((a, b) => a.no - b.no),
    gorevler: cop(v.gorevler),
    promptlar: sonSurumler(v.promptlar).filter((p) => !p.copte),
    yontemler: sonSurumler(v.yontemler ?? []).filter((y) => !y.copte),
    surumler: cop(v.surumler).sort((a, b) => surumKarsilastir(b.surum, a.surum)),
    dosyalar: cop(v.dosyalar),
    panolar: cop(v.panolar),
  };
}

export type DevirBelgeleri = { ad: string; metin: string }[];

/**
 * Paketin Markdown belgelerini üretir. dosyaAdlari: pakete giren dosyanın kimliği → paketteki adı
 * (kaynaklar/…); listede olmayan dosya "pakette yok" diye anılır, adı yazılmaz.
 */
export function devirBelgeleri(v: DevirVerisi, dosyaAdlari: Map<string, string>, tarih: string): DevirBelgeleri {
  const e = etkinler(v);
  const p = v.proje;
  const ozet = asamaOzeti(e.gorevler, e.surumler);
  const yayin = sonYayin(e.surumler);
  const acikKararlar = e.kararlar.filter((k) => k.durum === 'onerildi');
  const kabul = e.kararlar.filter((k) => k.durum === 'kabul');
  const suruyor = e.gorevler.filter((g) => g.durum === 'suruyor');
  const yapilacak = e.gorevler.filter((g) => g.durum === 'yapilacak');
  const dosyaAdi = (id: string) => dosyaAdlari.get(id);

  // proje.md
  const projeMd = [
    `# ${p.ad}`,
    '',
    `- Devir tarihi: ${gun(tarih)} · Durum: ${PROJE_DURUMU[p.durum]}`,
    p.etiketler.length ? `- Etiketler: ${p.etiketler.join(', ')}` : null,
    p.repo ? `- Depo: ${p.repo}` : null,
    yayin ? `- Son yayımlanan sürüm: ${yayin.surum}${yayin.commit ? ` (${yayin.commit})` : ''}` : '- Henüz yayımlanmış sürüm yok.',
    '',
    p.aciklama.trim() ? `${p.aciklama.trim()}\n` : null,
    '## Durum özeti',
    '',
    `- Görevler: ${ozet.yapilacak} yapılacak, ${ozet.suruyor} sürüyor, ${ozet.bitti} bitti.`,
    ...ozet.satirlar.map((s) => `  - ${s.ad || ASAMASIZ}: ${s.bitti}/${s.yapilacak + s.suruyor + s.bitti} bitti`),
    `- Kararlar: ${e.kararlar.length} (${kabul.length} kabul, ${acikKararlar.length} açık).`,
    `- Promptlar: ${e.promptlar.length} · Notlar ve fikirler: ${e.notlar.length} · Sürümler: ${e.surumler.length}`,
    `- Dosyalar: ${dosyaAdlari.size} pakette${e.dosyalar.length > dosyaAdlari.size ? `, ${e.dosyalar.length - dosyaAdlari.size} dışarıda bırakıldı` : ''}.`,
    e.panolar.length ? `- Görsel tahtalar (pakete girmez, Pafta'da açılır): ${e.panolar.map((t) => t.ad).join(', ')}` : null,
  ]
    .filter((s) => s !== null)
    .join('\n');

  // kararlar.md
  const kararMd = [
    `# ${p.ad} — kararlar`,
    '',
    e.kararlar.length ? '' : 'Kayıtlı karar yok.',
    ...e.kararlar.map((k) =>
      [
        `## ${kararAdi(k)}`,
        '',
        `Durum: ${KARAR_DURUMU[k.durum]} · Tarih: ${gun(k.olusturma)}`,
        '',
        blok('Bağlam', k.baglam),
        blok('Karar', k.karar),
        blok('Etkiler', k.etkiler),
      ]
        .filter((s) => s !== null)
        .join('\n')
    ),
  ].join('\n');

  // gorevler.md (açık işler ve kabul kanıtları)
  const gorevSatiri = (g: Gorev) => {
    const dosyalar = g.dosyaIdler
      .map((id) => v.dosyalar.find((d) => d.id === id && !d.copte))
      .filter((d): d is Dosya => !!d)
      .map((d) => (dosyaAdi(d.id) ? `[${dosyaAdi(d.id)}](${encodeURI(dosyaAdi(d.id)!)})` : '(bir dosya pakette yok)'));
    return [
      `### ${g.baslik}`,
      '',
      `Durum: ${GOREV_DURUMU[g.durum]}${g.asama ? ` · Aşama: ${g.asama}` : ''}${g.bitis ? ` · Bitiş: ${gun(g.bitis)}` : ''}`,
      '',
      blok('Açıklama', g.aciklama),
      blok('Kanıt', g.kanit),
      dosyalar.length ? `Kanıt dosyaları: ${dosyalar.join(', ')}\n` : null,
    ]
      .filter((s) => s !== null)
      .join('\n');
  };
  const gorevBolumu = (baslik: string, l: Gorev[]) => (l.length ? [`## ${baslik} (${l.length})`, '', ...l.map(gorevSatiri)] : []);
  const gorevMd = [
    `# ${p.ad} — görevler ve kabul kanıtları`,
    '',
    e.gorevler.length ? '' : 'Kayıtlı görev yok.',
    ...gorevBolumu('Sürüyor', suruyor),
    ...gorevBolumu('Yapılacak', yapilacak),
    ...gorevBolumu(
      'Bitti',
      e.gorevler.filter((g) => g.durum === 'bitti').sort((a, b) => (b.bitis ?? '').localeCompare(a.bitis ?? ''))
    ),
  ].join('\n');

  // promptlar.md (yalnız son sürümler)
  const promptMd = [
    `# ${p.ad} — promptlar`,
    '',
    e.promptlar.length ? "Her prompt'un yalnız son sürümü.\n" : 'Kayıtlı prompt yok.',
    ...e.promptlar.map((pr) =>
      [`## ${pr.baslik} (sürüm ${pr.surumNo})`, '', '````text', pr.govde, '````', '', blok('Kullanım notu', pr.notlar)].join('\n')
    ),
  ].join('\n');

  // yontemler.md (yalnız son sürümler)
  const yontemMd = [
    `# ${p.ad} — yöntemler`,
    '',
    e.yontemler.length ? 'Her yöntem kartının yalnız son sürümü.\n' : 'Kayıtlı yöntem yok.',
    ...e.yontemler.map((y) =>
      [
        `## ${y.baslik} (sürüm ${y.surumNo})`,
        '',
        y.etiketler.length ? `Etiketler: ${y.etiketler.join(', ')}\n` : '',
        blok('Kaynak', y.kaynak),
        y.adimlar.trim(),
        '',
        blok('Kullanım notu', y.notlar),
      ].join('\n')
    ),
  ].join('\n');

  // notlar.md
  const notMd = [
    `# ${p.ad} — notlar ve fikirler`,
    '',
    e.notlar.length ? '' : 'Kayıtlı not yok.',
    ...e.notlar.map((n) => [`## ${n.tur === 'fikir' ? 'Fikir' : 'Not'}: ${n.baslik}`, '', n.govde.trim(), ''].join('\n')),
  ].join('\n');

  // surumler.md
  const surumMd = [
    `# ${p.ad} — sürümler`,
    '',
    e.surumler.length ? '' : 'Kayıtlı sürüm yok.',
    ...e.surumler.map((s) =>
      [`## ${s.surum} — ${SURUM_DURUMU[s.durum]}`, '', s.commit ? `Commit/etiket: ${s.commit}\n` : '', s.ozet.trim(), ''].join('\n')
    ),
  ].join('\n');

  // yeni-sohbet-promptu.md
  const sohbet = yeniSohbetPromptu(v, tarih);

  const kaynaklar = [...dosyaAdlari.values()];
  const benioku = [
    `# ${p.ad} — devir paketi`,
    '',
    `Pafta'dan ${gun(tarih)} tarihinde alındı. Yeni bir yapay zekâ sohbetinde önce **yeni-sohbet-promptu.md** içeriğini yapıştır, sonra bu paketteki dosyaları ekle.`,
    '',
    '| Dosya | İçerik |',
    '|---|---|',
    '| yeni-sohbet-promptu.md | Yeni sohbete yapıştırılacak başlangıç promptu |',
    '| proje.md | Proje özeti ve durum |',
    '| kararlar.md | Kararlar (açık olanlar dahil) |',
    '| gorevler.md | Açık görevler ve kabul kanıtları |',
    '| promptlar.md | Promptların son sürümleri |',
    '| yontemler.md | Yöntem kartlarının son sürümleri |',
    '| notlar.md | Notlar ve fikirler |',
    '| surumler.md | Sürüm kaydı |',
    kaynaklar.length ? `| kaynaklar/ | ${kaynaklar.length} proje dosyası |` : null,
    '| manifest.json | Her dosyanın SHA-256 özeti ve boyutu |',
    '',
    'Paket şifreli değildir. Çöpteki kayıtlar, işlem geçmişi ve dışarıda bırakılan dosyalar pakete girmez.',
  ]
    .filter((s) => s !== null)
    .join('\n');

  return [
    { ad: 'BENIOKU.md', metin: benioku },
    { ad: 'yeni-sohbet-promptu.md', metin: sohbet },
    { ad: 'proje.md', metin: projeMd },
    { ad: 'kararlar.md', metin: kararMd },
    { ad: 'gorevler.md', metin: gorevMd },
    { ad: 'promptlar.md', metin: promptMd },
    { ad: 'yontemler.md', metin: yontemMd },
    { ad: 'notlar.md', metin: notMd },
    { ad: 'surumler.md', metin: surumMd },
  ].map((b) => ({ ad: b.ad, metin: b.metin.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n' }));
}

/** Yeni sohbetin ilk mesajı: proje, açık kararlar, sürmekte ve sıradaki işler, çalışma kuralı. */
export function yeniSohbetPromptu(v: DevirVerisi, tarih: string): string {
  const e = etkinler(v);
  const p = v.proje;
  const yayin = sonYayin(e.surumler);
  const kabul = e.kararlar.filter((k) => k.durum === 'kabul');
  const acik = e.kararlar.filter((k) => k.durum === 'onerildi');
  const suruyor = e.gorevler.filter((g) => g.durum === 'suruyor');
  const yapilacak = e.gorevler.filter((g) => g.durum === 'yapilacak');
  const liste = (l: string[], enCok: number) =>
    l.length ? [...l.slice(0, enCok).map((s) => `- ${s}`), ...(l.length > enCok ? [`- … ve ${l.length - enCok} tane daha`] : [])] : ['- Yok'];
  const gorevAdi = (g: Gorev) => `${g.baslik}${g.asama ? ` (${g.asama})` : ''}`;

  return [
    `"${p.ad}" projesinde birlikte çalışacağız. Ekteki devir paketi projenin ${gun(tarih)} tarihli durumunu içeriyor.`,
    '',
    `Proje: ${p.aciklama.trim() ? tekSatir(p.aciklama).slice(0, 600) : '(açıklama yok)'}`,
    `Durum: ${PROJE_DURUMU[p.durum]}${p.repo ? ` · Depo: ${p.repo}` : ''}${yayin ? ` · Son yayımlanan sürüm: ${yayin.surum}` : ''}`,
    '',
    'Uyulacak kararlar (kabul edilmiş):',
    ...liste(kabul.map(kararAdi), 15),
    '',
    'Açık kararlar (henüz verilmedi):',
    ...liste(acik.map(kararAdi), 10),
    '',
    'Süren işler:',
    ...liste(suruyor.map(gorevAdi), 10),
    '',
    'Sıradaki işler:',
    ...liste(yapilacak.map(gorevAdi), 10),
    '',
    'Çalışma kuralı: kabul edilmiş kararlara uy; birini değiştirmek gerekirse önce sor. Açık bir karar işi etkiliyorsa seçenekleri ve önerini yaz, ben seçeyim.',
    '',
    'İlk iş: paketteki dosyaları (proje.md, kararlar.md, gorevler.md, promptlar.md, yontemler.md, notlar.md, surumler.md ve kaynaklar/) oku, durumu üç cümleyle özetle ve sıradaki adım için öneri ver.',
  ].join('\n');
}

// ---- Okuma ve paketleme ----------------------------------------------------

/** Projenin devir için gereken tüm kayıtlarını okur. */
export async function devirVerisiOku(projeId: string): Promise<DevirVerisi> {
  const proje = await oku('projeler', projeId);
  if (!proje) throw new DepoHatasi('bulunamadi', 'Proje bulunamadı; silinmiş olabilir.');
  const [panolar, notlar, kararlar, gorevler, promptlar, yontemler, surumler, dosyalar] = await Promise.all([
    listele('panolar', projeId),
    listele('notlar', projeId),
    listele('kararlar', projeId),
    listele('gorevler', projeId),
    listele('promptlar', projeId),
    listele('yontemler', projeId),
    listele('surumler', projeId),
    listele('dosyalar', projeId),
  ]);
  return { proje, panolar, notlar, kararlar, gorevler, promptlar, yontemler, surumler, dosyalar };
}

const kodla = (s: string) => new TextEncoder().encode(s);
const bufferOf = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;

/**
 * Devir ZIP'ini üretir. dahil: pakete girecek dosya kimlikleri (çöpteki dosya hiçbir zaman girmez).
 * Toplam 250 MiB'ı aşarsa (K-010) hata verir.
 */
export async function devirOlustur(
  v: DevirVerisi,
  dahil: Set<string>,
  simdi = new Date()
): Promise<{ veri: Uint8Array; manifest: DevirManifesti; ad: string }> {
  const tarih = simdi.toISOString();
  const etkinDosyalar = v.dosyalar.filter((d) => !d.copte);
  const secilen = etkinDosyalar.filter((d) => dahil.has(d.id));
  const toplamDosya = secilen.reduce((t, d) => t + d.boyut, 0);
  if (toplamDosya > YEDEK_SINIRI.toplam - YEDEK_SINIRI.manifest) {
    throw new DepoHatasi('dogrulama', 'Seçilen dosyalar 250 MiB sınırını aşıyor. Bazı dosyaları dışarıda bırak.');
  }
  const adlar = tekilAdlar(secilen.map((d) => d.ad)).map((a) => `kaynaklar/${a}`);
  const dosyaAdlari = new Map(secilen.map((d, i) => [d.id, adlar[i]]));

  const girisler: { ad: string; veri: Uint8Array }[] = devirBelgeleri(v, dosyaAdlari, tarih).map((b) => ({
    ad: b.ad,
    veri: kodla(b.metin),
  }));
  for (const [i, d] of secilen.entries()) {
    girisler.push({ ad: adlar[i], veri: new Uint8Array(await dosyaBaytlari(d.sha256)) });
  }
  const manifest: DevirManifesti = {
    format: DEVIR_BICIMI,
    surum: DEVIR_SURUMU,
    createdAt: tarih,
    uygulama: 'Pafta',
    proje: { id: v.proje.id, ad: v.proje.ad },
    haricDosya: etkinDosyalar.length - secilen.length,
    girisler: await Promise.all(
      girisler.map(async (g) => ({ ad: g.ad, sha256: await sha256Hesapla(bufferOf(g.veri)), boyut: g.veri.length }))
    ),
  };
  const veri = zipYaz([{ ad: 'manifest.json', veri: kodla(JSON.stringify(manifest, null, 2)) }, ...girisler], simdi);
  return { veri, manifest, ad: devirDosyaAdi(v.proje, tarih) };
}
