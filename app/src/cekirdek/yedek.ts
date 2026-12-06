// Yedek al ve geri yükle (F11, K-005). Biçim: docs/cekirdek.md "Yedek (F11)".
// ZIP içinde: manifest.json (biçim, sürüm, kapsam, her girişin SHA-256'sı),
// kayitlar.json (tüm kayıt türleri + geçmiş) ve bloblar/<sha256> (dosya baytları).
// Geri yükleme sırası: ZIP yolları ve boyutlar → manifest → özetler → şema →
// ilişkiler → çakışma planı → (ekranda onay) → tek işlemde yazma. Hata olursa
// işlem geri alınır, mevcut veri değişmez.
import { DepoHatasi, hataCevir } from './hatalar';
import { gecerliMi, islem, istek, olayYaz, sahipsizBloblariSil, sha256Hesapla } from './komutlar';
import { dogrula, KAYIT_TURLERI, type KayitTuru, type Kayitlar, type Olay, type Proje } from './sema';
import { notBaglariniYenile } from '../tahta/liste';
import { OLAYLAR, SURUM } from './vt';
import { ZipHatasi, zipOku, zipYaz } from '../yedek/zip';

export const YEDEK_BICIMI = 'project-studio-backup';
export const YEDEK_SURUMU = 3;
/** Açılabilen eski biçimler: 1'de görevler (F9), 1–2'de yöntemler (F7) yoktu; boş sayılır. */
const OKUNAN_SURUMLER = [1, 2, 3];

const MiB = 1024 * 1024;
/** K-010: açılmış yedek en çok 250 MiB, tek dosya 25 MiB. */
export const YEDEK_SINIRI = { toplam: 250 * MiB, dosya: 25 * MiB, manifest: 1 * MiB } as const;

const GIRIS_ADI = /^(manifest\.json|kayitlar\.json|bloblar\/[0-9a-f]{64})$/;

export type YedekKapsami = { tur: 'tumu' } | { tur: 'secili'; projeIdler: string[] };

export type YedekManifesti = {
  format: typeof YEDEK_BICIMI;
  schemaVersion: number;
  createdAt: string;
  uygulama: 'Pafta';
  vtSurumu: number;
  kapsam: YedekKapsami;
  sayilar: Record<string, number>;
  girisler: { ad: string; sha256: string; boyut: number }[];
};

export type YedekKayitlari = { [T in KayitTuru]: Kayitlar[T][] } & { olaylar: Olay[] };

const bagliTurler = KAYIT_TURLERI.filter((t): t is Exclude<KayitTuru, 'projeler'> => t !== 'projeler');
const TUM_DEPOLAR = [...KAYIT_TURLERI, OLAYLAR, 'bloblar'];

const bugun = () => new Date().toISOString();
const kodla = (d: unknown) => new TextEncoder().encode(JSON.stringify(d));
const bufferOf = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;

// ---- Yedek al ---------------------------------------------------------------

/**
 * Yedek ZIP'ini üretir. Seçili kapsamda yalnız o projeler, onlara bağlı kayıtlar,
 * geçmişleri ve kullandıkları dosya baytları alınır (F11-T02).
 */
export async function yedekOlustur(
  kapsam: YedekKapsami = { tur: 'tumu' }
): Promise<{ veri: Uint8Array; manifest: YedekManifesti }> {
  const { kayitlar, bloblar } = await islem(TUM_DEPOLAR, 'readonly', async (tx) => {
    const hepsi = {} as Record<string, unknown[]>;
    for (const depo of [...KAYIT_TURLERI, OLAYLAR]) hepsi[depo] = await istek(tx.objectStore(depo).getAll());
    const k = hepsi as unknown as YedekKayitlari;
    if (kapsam.tur === 'secili') {
      const secili = new Set(kapsam.projeIdler);
      k.projeler = k.projeler.filter((p) => secili.has(p.id));
      for (const t of bagliTurler) (k[t] as { projeId: string }[]) = (k[t] as { projeId: string }[]).filter((r) => secili.has(r.projeId));
      k.olaylar = k.olaylar.filter((o) => o.projeId !== null && secili.has(o.projeId));
    }
    const projeler = new Set(k.projeler.map((p) => p.id));
    // Proje silinmiş ama geçmişi kalmışsa (olmamalı) yedeğe girmez; ilişkiler kapsam içinde çözülür.
    k.olaylar = k.olaylar.filter((o) => o.projeId !== null && projeler.has(o.projeId));
    const ozetler = new Set(k.dosyalar.map((d) => d.sha256));
    const b: { sha256: string; veri: ArrayBuffer }[] = [];
    for (const s of ozetler) {
      const kayit = (await istek(tx.objectStore('bloblar').get(s))) as { sha256: string; veri: ArrayBuffer } | undefined;
      if (!kayit) throw new DepoHatasi('bulunamadi', 'Bir dosyanın içeriği bulunamadı; yedek alınamadı.');
      b.push(kayit);
    }
    return { kayitlar: k, bloblar: b };
  });

  const govde = kodla(kayitlar);
  const girisler = [
    { ad: 'kayitlar.json', veri: govde },
    ...bloblar.map((b) => ({ ad: `bloblar/${b.sha256}`, veri: new Uint8Array(b.veri) })),
  ];
  const toplam = girisler.reduce((t, g) => t + g.veri.length, 0);
  if (toplam > YEDEK_SINIRI.toplam - YEDEK_SINIRI.manifest) {
    throw new DepoHatasi(
      'dogrulama',
      'Yedek 250 MiB sınırını aşıyor. Projeleri ayrı ayrı yedekle ya da büyük dosyaları çöpe atıp kalıcı sil.'
    );
  }
  const sayilar: Record<string, number> = {};
  for (const t of [...KAYIT_TURLERI, OLAYLAR] as const) sayilar[t] = (kayitlar as Record<string, unknown[]>)[t].length;
  sayilar.bloblar = bloblar.length;
  const manifest: YedekManifesti = {
    format: YEDEK_BICIMI,
    schemaVersion: YEDEK_SURUMU,
    createdAt: bugun(),
    uygulama: 'Pafta',
    vtSurumu: SURUM,
    kapsam,
    sayilar,
    girisler: await Promise.all(
      girisler.map(async (g) => ({ ad: g.ad, sha256: await sha256Hesapla(bufferOf(g.veri)), boyut: g.veri.length }))
    ),
  };
  const veri = zipYaz([{ ad: 'manifest.json', veri: kodla(manifest) }, ...girisler], new Date(manifest.createdAt));
  return { veri, manifest };
}

/** "pafta-yedek-2026-12-04.zip" */
export const yedekDosyaAdi = (manifest: YedekManifesti, on = 'pafta-yedek') => `${on}-${manifest.createdAt.slice(0, 10)}.zip`;

// ---- Geri yükle: çözümleme ----------------------------------------------------

export type ProjePlani = {
  proje: Proje;
  sayilar: Record<Exclude<KayitTuru, 'projeler'>, number>;
  /** Aynı kimlikli proje bu cihazda varsa onun güncel hâli. */
  mevcut: Proje | null;
};

export type YedekPlani = {
  manifest: YedekManifesti;
  projeler: ProjePlani[];
  kayitlar: YedekKayitlari;
  bloblar: Map<string, ArrayBuffer>;
};

const red = (mesaj: string, ayrintilar: string[] = []) => new DepoHatasi('dogrulama', mesaj, ayrintilar);

function jsonOku(veri: Uint8Array | undefined, ad: string): unknown {
  if (!veri) throw red(`Yedekte ${ad} yok; yedek eksik ya da bozuk.`);
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(veri));
  } catch {
    throw red(`Yedekteki ${ad} okunamadı (bozuk JSON); hiçbir şey değişmedi.`);
  }
}

function olayGecerli(o: unknown): o is Olay {
  if (typeof o !== 'object' || o === null) return false;
  const x = o as Record<string, unknown>;
  return (
    typeof x.id === 'string' &&
    typeof x.zaman === 'string' &&
    (typeof x.projeId === 'string' || x.projeId === null) &&
    ['ekle', 'guncelle', 'sil', 'gec'].includes(x.komut as string) &&
    KAYIT_TURLERI.includes(x.kayitTuru as KayitTuru) &&
    typeof x.kayitId === 'string' &&
    typeof x.ozet === 'string'
  );
}

/**
 * Yedeği okur ve denetler; hiçbir şey yazmaz. Sorun varsa Türkçe DepoHatasi atar.
 * Dönen plan ekranda önizlenir; kullanıcı onaylayınca yedekUygula çağrılır.
 */
export async function yedekCoz(dosya: Uint8Array): Promise<YedekPlani> {
  if (dosya.length > YEDEK_SINIRI.toplam + 16 * MiB) throw red('Yedek dosyası 250 MiB sınırını aşıyor; açılmadı.');
  let girisler: Map<string, Uint8Array>;
  try {
    girisler = await zipOku(dosya, {
      toplam: YEDEK_SINIRI.toplam,
      giris: (ad) => (ad === 'manifest.json' ? YEDEK_SINIRI.manifest : ad === 'kayitlar.json' ? YEDEK_SINIRI.toplam : YEDEK_SINIRI.dosya),
      ad: GIRIS_ADI,
      enCokGiris: 100_000,
    });
  } catch (h) {
    if (h instanceof ZipHatasi) throw red(h.message);
    throw red('Bu dosya bir Pafta yedeği (ZIP) değil ya da bozuk; hiçbir şey değişmedi.');
  }

  // Manifest
  const m = jsonOku(girisler.get('manifest.json'), 'manifest.json') as Partial<YedekManifesti> | null;
  if (!m || typeof m !== 'object' || m.format !== YEDEK_BICIMI) throw red('Bu dosya bir Pafta yedeği değil.');
  if (!OKUNAN_SURUMLER.includes(m.schemaVersion as number)) {
    throw red(
      typeof m.schemaVersion === 'number' && m.schemaVersion > YEDEK_SURUMU
        ? `Bu yedek Pafta'nın daha yeni bir sürümüyle alınmış (yedek biçimi ${m.schemaVersion}). Bu sürüm en çok biçim ${YEDEK_SURUMU}'yi açabilir; önce uygulamayı güncelle.`
        : `Bu yedeğin biçim sürümü tanınmıyor (${String(m.schemaVersion)}); açılmadı.`
    );
  }
  if (!Array.isArray(m.girisler)) throw red('Yedeğin içerik listesi eksik; yedek bozuk.');

  // Özetler: manifest ile ZIP birebir aynı girişleri içermeli.
  const bildirilen = new Map(m.girisler.map((g) => [g.ad, g]));
  const gercek = [...girisler.keys()].filter((a) => a !== 'manifest.json');
  if (gercek.length !== bildirilen.size || gercek.some((a) => !bildirilen.has(a))) {
    throw red('Yedekteki dosyalar içerik listesiyle uyuşmuyor; yedek bozuk ya da değiştirilmiş.');
  }
  for (const ad of gercek) {
    const veri = girisler.get(ad)!;
    const ozet = await sha256Hesapla(bufferOf(veri));
    if (ozet !== bildirilen.get(ad)!.sha256) throw red(`“${ad}” bozuk (SHA-256 uyuşmuyor); hiçbir şey değişmedi.`);
    if (ad.startsWith('bloblar/') && ad !== `bloblar/${ozet}`) throw red(`“${ad}” adı içeriğiyle uyuşmuyor; yedek reddedildi.`);
  }

  // Şema
  const k = jsonOku(girisler.get('kayitlar.json'), 'kayitlar.json') as Record<string, unknown> | null;
  if (!k || typeof k !== 'object') throw red('Yedekteki kayıtlar okunamadı.');
  if (m.schemaVersion === 1 && !('gorevler' in k)) k.gorevler = [];
  if ((m.schemaVersion as number) < 3 && !('yontemler' in k)) k.yontemler = [];
  const hatalar: string[] = [];
  for (const tur of KAYIT_TURLERI) {
    const liste = k[tur];
    if (!Array.isArray(liste)) {
      hatalar.push(`${tur}: liste yok`);
      continue;
    }
    const kimlikler = new Set<string>();
    for (const r of liste) {
      const h = dogrula(tur, r);
      if (h.length) hatalar.push(`${tur}: ${h[0]}`);
      const id = (r as { id?: string })?.id;
      if (id && kimlikler.has(id)) hatalar.push(`${tur}: aynı kimlik iki kez (${id})`);
      if (id) kimlikler.add(id);
    }
  }
  if (!Array.isArray(k.olaylar) || !k.olaylar.every(olayGecerli)) hatalar.push('olaylar: geçersiz geçmiş satırı');
  if (hatalar.length) throw red(`Yedekte geçersiz kayıt var: ${hatalar[0]}. Hiçbir şey değişmedi.`, hatalar);
  const kayitlar = k as unknown as YedekKayitlari;

  // İlişkiler
  const projeIdler = new Set(kayitlar.projeler.map((p) => p.id));
  for (const t of bagliTurler) {
    for (const r of kayitlar[t] as { projeId: string }[]) {
      if (!projeIdler.has(r.projeId)) hatalar.push(`${t}: projesi yedekte yok`);
    }
  }
  for (const o of kayitlar.olaylar) if (o.projeId === null || !projeIdler.has(o.projeId)) hatalar.push('olaylar: projesi yedekte yok');
  const promptIdler = new Set(kayitlar.promptlar.map((p) => p.id));
  for (const p of kayitlar.promptlar) if (p.oncekiId !== null && !promptIdler.has(p.oncekiId)) hatalar.push('promptlar: önceki sürüm yedekte yok');
  const yontemIdler = new Set(kayitlar.yontemler.map((y) => y.id));
  for (const y of kayitlar.yontemler) if (y.oncekiId !== null && !yontemIdler.has(y.oncekiId)) hatalar.push('yontemler: önceki sürüm yedekte yok');
  const bloblar = new Map<string, ArrayBuffer>();
  for (const [ad, veri] of girisler) if (ad.startsWith('bloblar/')) bloblar.set(ad.slice(8), bufferOf(veri));
  for (const d of kayitlar.dosyalar) {
    if (!bloblar.has(d.sha256)) hatalar.push(`dosyalar: “${d.ad}” içeriği yedekte yok`);
    else if (bloblar.get(d.sha256)!.byteLength !== d.boyut) hatalar.push(`dosyalar: “${d.ad}” boyutu uyuşmuyor`);
  }
  if (hatalar.length) throw red(`Yedekteki kayıtlar birbirini tutmuyor: ${hatalar[0]}. Hiçbir şey değişmedi.`, hatalar);

  // Çakışma planı
  const mevcutlar = await islem(['projeler'], 'readonly', async (tx) => {
    const sonuc = new Map<string, Proje>();
    for (const p of kayitlar.projeler) {
      const v = (await istek(tx.objectStore('projeler').get(p.id))) as Proje | undefined;
      if (v) sonuc.set(p.id, v);
    }
    return sonuc;
  });
  const projeler: ProjePlani[] = kayitlar.projeler.map((proje) => {
    const sayilar = {} as ProjePlani['sayilar'];
    for (const t of bagliTurler) sayilar[t] = (kayitlar[t] as { projeId: string }[]).filter((r) => r.projeId === proje.id).length;
    return { proje, sayilar, mevcut: mevcutlar.get(proje.id) ?? null };
  });
  return { manifest: m as YedekManifesti, projeler, kayitlar, bloblar };
}

// ---- Geri yükle: uygulama -----------------------------------------------------

/** Çakışmayan proje her zaman eklenir; çakışan projede seçim yapılır (varsayılan: atla). */
export type CakismaSecimi = 'atla' | 'kopya' | 'uzerine';

export type GeriYuklemeSonucu = { eklenen: number; kopyalanan: number; uzerineYazilan: number; atlanan: number };

/** Kopya için tüm kimlikleri yeniler; iç referanslar (projeId, oncekiId, geçmiş) yeni kimliklere bağlanır. */
function kopyala(kayitlar: YedekKayitlari, projeId: string) {
  const harita = new Map<string, string>();
  const yeni = (id: string) => {
    if (!harita.has(id)) harita.set(id, crypto.randomUUID());
    return harita.get(id)!;
  };
  const proje = kayitlar.projeler.find((p) => p.id === projeId)!;
  const ad = `${proje.ad} (kopya)`.slice(0, 120);
  const sonuc = { projeler: [{ ...proje, id: yeni(proje.id), ad }] } as unknown as YedekKayitlari;
  for (const t of bagliTurler) {
    (sonuc as Record<string, unknown[]>)[t] = (kayitlar[t] as ({ id: string; projeId: string } & Record<string, unknown>)[])
      .filter((r) => r.projeId === projeId)
      .map((r) => ({ ...r, id: yeni(r.id), projeId: yeni(r.projeId) }));
  }
  sonuc.promptlar = sonuc.promptlar.map((p) => ({ ...p, oncekiId: p.oncekiId === null ? null : yeni(p.oncekiId) }));
  sonuc.yontemler = sonuc.yontemler.map((y) => ({ ...y, oncekiId: y.oncekiId === null ? null : yeni(y.oncekiId) }));
  // Görevlerin kanıt dosyaları kopyadaki dosyalara bağlanır; projede olmayan (silinmiş) dosya kimliği olduğu gibi kalır.
  sonuc.gorevler = sonuc.gorevler.map((g) => ({ ...g, dosyaIdler: g.dosyaIdler.map((d) => harita.get(d) ?? d) }));
  // Tahta öğelerindeki not bağları kopyadaki yeni not kimliklerine bağlanır (F4-T06).
  sonuc.panolar = sonuc.panolar.map((p) => ({ ...p, icerik: notBaglariniYenile(p.icerik, harita) }));
  sonuc.olaylar = kayitlar.olaylar
    .filter((o) => o.projeId === projeId)
    .map((o) => ({ ...o, id: crypto.randomUUID(), projeId: yeni(projeId), kayitId: harita.get(o.kayitId) ?? o.kayitId }));
  return sonuc;
}

function projeninKayitlari(kayitlar: YedekKayitlari, projeId: string): YedekKayitlari {
  const sonuc = { projeler: kayitlar.projeler.filter((p) => p.id === projeId) } as unknown as YedekKayitlari;
  for (const t of bagliTurler) {
    (sonuc as Record<string, unknown[]>)[t] = (kayitlar[t] as { projeId: string }[]).filter((r) => r.projeId === projeId);
  }
  sonuc.olaylar = kayitlar.olaylar.filter((o) => o.projeId === projeId);
  return sonuc;
}

/**
 * Planı tek işlemde yazar. Üzerine yazmada önce ekranın ön yedek alması gerekir
 * (veri sözleşmesi); bu fonksiyon yalnız yazar. Herhangi bir hata işlemi geri alır.
 */
export async function yedekUygula(
  plan: YedekPlani,
  secimler: Record<string, CakismaSecimi> = {}
): Promise<GeriYuklemeSonucu> {
  const sonuc: GeriYuklemeSonucu = { eklenen: 0, kopyalanan: 0, uzerineYazilan: 0, atlanan: 0 };
  const yazilacak: { kayitlar: YedekKayitlari; tur: 'ekle' | 'kopya' | 'uzerine'; projeId: string }[] = [];
  for (const p of plan.projeler) {
    const secim = p.mevcut ? (secimler[p.proje.id] ?? 'atla') : 'ekle';
    if (secim === 'atla') {
      sonuc.atlanan++;
      continue;
    }
    const kayitlar = secim === 'kopya' ? kopyala(plan.kayitlar, p.proje.id) : projeninKayitlari(plan.kayitlar, p.proje.id);
    for (const t of KAYIT_TURLERI) for (const r of (kayitlar as Record<string, unknown[]>)[t]) gecerliMi(t, r);
    yazilacak.push({ kayitlar, tur: secim === 'uzerine' ? 'uzerine' : secim === 'kopya' ? 'kopya' : 'ekle', projeId: kayitlar.projeler[0].id });
  }
  if (!yazilacak.length) return sonuc;

  try {
    await islem(TUM_DEPOLAR, 'readwrite', async (tx) => {
      const eskiOzetler: string[] = [];
      for (const y of yazilacak) {
        if (y.tur === 'uzerine') {
          const eski = (await istek(tx.objectStore('dosyalar').index('projeId').getAll(y.projeId))) as Kayitlar['dosyalar'][];
          eskiOzetler.push(...eski.map((d) => d.sha256));
          for (const depo of [...bagliTurler, OLAYLAR]) {
            const anahtarlar = await istek(tx.objectStore(depo).index('projeId').getAllKeys(y.projeId));
            for (const a of anahtarlar) await istek(tx.objectStore(depo).delete(a));
          }
          await istek(tx.objectStore('projeler').delete(y.projeId));
        }
        for (const t of KAYIT_TURLERI) {
          for (const r of (y.kayitlar as Record<string, unknown[]>)[t]) await istek(tx.objectStore(t).add(r));
        }
        for (const o of y.kayitlar.olaylar) await istek(tx.objectStore(OLAYLAR).add(o));
        for (const d of y.kayitlar.dosyalar) {
          if ((await istek(tx.objectStore('bloblar').getKey(d.sha256))) === undefined) {
            const veri = plan.bloblar.get(d.sha256)!;
            await istek(tx.objectStore('bloblar').add({ sha256: d.sha256, veri, boyut: veri.byteLength }));
          }
        }
        const nasil = { ekle: 'eklendi', kopya: 'kopya olarak eklendi', uzerine: 'üzerine yazıldı' }[y.tur];
        await olayYaz(tx, {
          projeId: y.projeId,
          komut: 'gec',
          kayitTuru: 'projeler',
          kayitId: y.projeId,
          ozet: `Yedekten geri yüklendi (${plan.manifest.createdAt.slice(0, 10)}): proje ${nasil}`,
        });
        sonuc[y.tur === 'ekle' ? 'eklenen' : y.tur === 'kopya' ? 'kopyalanan' : 'uzerineYazilan']++;
      }
      if (eskiOzetler.length) await sahipsizBloblariSil(tx, eskiOzetler);
    });
  } catch (h) {
    const d = hataCevir(h);
    if (d.tur === 'dogrulama' && /Aynı kimlikte/.test(d.message)) {
      throw red('Yedekteki bazı kayıtlar bu cihazda başka bir projede duruyor; geri yükleme yapılmadı. "Kopya olarak ekle"yi dene.');
    }
    throw new DepoHatasi(d.tur, `Geri yükleme yapılamadı; mevcut veri değişmedi. ${d.message}`, d.ayrintilar);
  }
  return sonuc;
}
