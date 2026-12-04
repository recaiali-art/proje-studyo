// Çekirdek komutları (F2): ekle, güncelle, oku, listele, geçmiş.
// Kurallar:
//  - Her yazma tek IndexedDB işlemidir; kayıt ve geçmiş satırı birlikte yazılır
//    ya da hiçbiri yazılmaz (F2-T02).
//  - Güncelleme beklenen rev ile yapılır; başka sekme kaydı değiştirdiyse
//    'cakisma' hatası döner, sessiz ezme yok (F2-T04).
//  - Yazılan her kayıt şemadan geçer (F2-T06).
//  - Projeye bağlı kayıt yalnız var olan projeye yazılır ve projesi değiştirilemez.
import { DepoHatasi, hataCevir } from './hatalar';
import { dogrula, KAYIT_TURLERI, TUR_ADI, type KayitTuru, type Kayitlar, type Olay, type Ortak } from './sema';
import { OLAYLAR, vtAc } from './vt';

type Alanlar<T extends KayitTuru> = Omit<Kayitlar[T], keyof Ortak>;

function istek<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((coz, reddet) => {
    r.onsuccess = () => coz(r.result);
    r.onerror = () => reddet(r.error);
  });
}

/** Birden çok depoda tek işlem. `is` hata atarsa işlem geri alınır. */
async function islem<R>(depolar: string[], kip: IDBTransactionMode, is: (tx: IDBTransaction) => Promise<R>): Promise<R> {
  const db = await vtAc();
  let tx: IDBTransaction;
  try {
    tx = db.transaction(depolar, kip);
  } catch (hata) {
    throw hataCevir(hata);
  }
  const bitti = new Promise<void>((coz, reddet) => {
    tx.oncomplete = () => coz();
    tx.onabort = () => reddet(tx.error);
    tx.onerror = (o) => o.preventDefault(); // Ayrıntı onabort'ta tx.error ile gelir.
  });
  let sonuc: R;
  try {
    sonuc = await is(tx);
  } catch (hata) {
    try {
      tx.abort();
    } catch {
      // İşlem zaten bitmiş/iptal olmuş olabilir.
    }
    await bitti.catch(() => undefined);
    throw hataCevir(hata);
  }
  try {
    await bitti;
  } catch (hata) {
    throw hataCevir(hata);
  }
  return sonuc;
}

const simdi = () => new Date().toISOString();

function gecerliMi(tur: KayitTuru, kayit: unknown) {
  const hatalar = dogrula(tur, kayit);
  if (hatalar.length) {
    throw new DepoHatasi('dogrulama', `${TUR_ADI[tur]} kaydedilemedi: ${hatalar[0]}`, hatalar);
  }
}

function projeIdOf(kayit: object): string | null {
  return 'projeId' in kayit ? (kayit as { projeId: string }).projeId : null;
}

function olayYaz(tx: IDBTransaction, o: Omit<Olay, 'id' | 'zaman'>) {
  return istek(tx.objectStore(OLAYLAR).add({ id: crypto.randomUUID(), zaman: simdi(), ...o }));
}

async function projeVarMi(tx: IDBTransaction, projeId: string | null) {
  if (projeId === null) return;
  const p = await istek(tx.objectStore('projeler').get(projeId));
  if (!p) throw new DepoHatasi('bulunamadi', 'Bağlı olduğu proje bulunamadı; kayıt yazılmadı.');
}

function ozetMetni(kayit: Record<string, unknown>): string {
  const ad = kayit.ad ?? kayit.baslik ?? kayit.surum ?? '';
  return String(ad).slice(0, 80);
}

/** `id` verilmezse üretilir; aynı işlemde birbirine bağlı kayıtlar için önceden verilebilir. */
function eylemAdi(d: { copte?: boolean }): string {
  if (d.copte === true) return 'çöpe atıldı';
  if (d.copte === false) return 'çöpten çıkarıldı';
  return 'güncellendi';
}

export type YeniKayit = { [T in KayitTuru]: { tur: T; alanlar: Alanlar<T>; id?: string } }[KayitTuru];

/**
 * Birden çok kaydı tek işlemde ekler (ör. yeni proje + ilk tahtası).
 * Sıra önemlidir: proje, ona bağlı kayıtlardan önce gelmeli.
 * Herhangi biri geçersizse ya da yazılamazsa hiçbiri yazılmaz.
 */
export async function topluEkle(yeniler: YeniKayit[]): Promise<Ortak[]> {
  const zaman = simdi();
  const kayitlar = yeniler.map(({ tur, alanlar, id }) => {
    const kayit = { id: id ?? crypto.randomUUID(), olusturma: zaman, guncelleme: zaman, rev: 1, ...alanlar };
    gecerliMi(tur, kayit);
    return { tur, kayit };
  });
  const depolar = [...new Set(['projeler', OLAYLAR, ...kayitlar.map((k) => k.tur)])];
  return islem(depolar, 'readwrite', async (tx) => {
    for (const { tur, kayit } of kayitlar) {
      await projeVarMi(tx, projeIdOf(kayit));
      await istek(tx.objectStore(tur).add(kayit));
      await olayYaz(tx, {
        projeId: tur === 'projeler' ? kayit.id : projeIdOf(kayit),
        komut: 'ekle',
        kayitTuru: tur,
        kayitId: kayit.id,
        ozet: `${TUR_ADI[tur]} eklendi: ${ozetMetni(kayit)}`,
      });
    }
    return kayitlar.map((k) => k.kayit as Ortak);
  });
}

export async function ekle<T extends KayitTuru>(tur: T, alanlar: Alanlar<T>): Promise<Kayitlar[T]> {
  const [kayit] = await topluEkle([{ tur, alanlar } as YeniKayit]);
  return kayit as Kayitlar[T];
}

export type GuncelleSecenek = {
  /** Geçmişe satır yazılsın mı? Tahta içeriği gibi sık kayıtlarda kapatılır. */
  gecmis?: boolean;
};

/**
 * Kaydı yalnız `beklenenRev` hâlâ güncelse değiştirir ve rev'i bir artırır.
 * Kimlik, oluşturma tarihi ve proje bağı değiştirilemez.
 */
export async function guncelle<T extends KayitTuru>(
  tur: T,
  id: string,
  beklenenRev: number,
  degisiklik: Partial<Alanlar<T>>,
  secenek: GuncelleSecenek = {}
): Promise<Kayitlar[T]> {
  if (tur === 'promptlar' && Object.keys(degisiklik).some((a) => a !== 'copte')) {
    throw new DepoHatasi('dogrulama', 'Prompt sürümleri değiştirilmez; düzenleme yeni sürüm olarak kaydedilir.');
  }
  return islem([tur, OLAYLAR], 'readwrite', async (tx) => {
    const depo = tx.objectStore(tur);
    const eski = (await istek(depo.get(id))) as Kayitlar[T] | undefined;
    if (!eski) throw new DepoHatasi('bulunamadi', `${TUR_ADI[tur]} bulunamadı; silinmiş olabilir.`);
    if (eski.rev !== beklenenRev) {
      throw new DepoHatasi(
        'cakisma',
        `${TUR_ADI[tur]} başka bir sekmede ya da pencerede değişti. Senin değişikliğin yazılmadı; yeniden yükleyip tekrar dene.`
      );
    }
    const yeni = {
      ...eski,
      ...degisiklik,
      id: eski.id,
      olusturma: eski.olusturma,
      guncelleme: simdi(),
      rev: eski.rev + 1,
    } as Kayitlar[T];
    if (projeIdOf(eski) !== projeIdOf(yeni)) {
      throw new DepoHatasi('dogrulama', 'Bir kaydın projesi değiştirilemez.');
    }
    gecerliMi(tur, yeni);
    await istek(depo.put(yeni));
    if (secenek.gecmis !== false) {
      await olayYaz(tx, {
        projeId: tur === 'projeler' ? id : projeIdOf(yeni),
        komut: 'guncelle',
        kayitTuru: tur,
        kayitId: id,
        ozet: `${TUR_ADI[tur]} ${eylemAdi(degisiklik as { copte?: boolean })}: ${ozetMetni(yeni as Record<string, unknown>)}`,
      });
    }
    return yeni;
  });
}

export async function oku<T extends KayitTuru>(tur: T, id: string): Promise<Kayitlar[T] | undefined> {
  return islem([tur], 'readonly', (tx) => istek(tx.objectStore(tur).get(id)));
}

/** Projeler için tüm projeler; diğer türler için yalnız verilen projenin kayıtları. */
export async function listele<T extends KayitTuru>(tur: T, projeId?: string): Promise<Kayitlar[T][]> {
  return islem([tur], 'readonly', (tx) => {
    const depo = tx.objectStore(tur);
    if (tur === 'projeler' || projeId === undefined) {
      if (tur !== 'projeler') throw new DepoHatasi('dogrulama', 'Proje seçilmeden liste alınamaz.');
      return istek(depo.getAll());
    }
    return istek(depo.index('projeId').getAll(projeId));
  });
}

/** Projenin işlem geçmişi, en yeni başta. */
export async function gecmis(projeId: string, enCok = 100): Promise<Olay[]> {
  const hepsi = await islem([OLAYLAR], 'readonly', (tx) =>
    istek(tx.objectStore(OLAYLAR).index('projeId').getAll(projeId) as IDBRequest<Olay[]>)
  );
  return hepsi.sort((a, b) => b.zaman.localeCompare(a.zaman)).slice(0, enCok);
}

/** Projeye bağlı kayıtların türe göre sayısı (kalıcı silme öncesi etkiyi göstermek için). */
export async function projeEtkisi(projeId: string): Promise<Record<Exclude<KayitTuru, 'projeler'>, number>> {
  const turler = KAYIT_TURLERI.filter((t): t is Exclude<KayitTuru, 'projeler'> => t !== 'projeler');
  return islem(turler, 'readonly', async (tx) => {
    const sayilar = {} as Record<Exclude<KayitTuru, 'projeler'>, number>;
    for (const tur of turler) sayilar[tur] = await istek(tx.objectStore(tur).index('projeId').count(projeId));
    return sayilar;
  });
}

/**
 * Arşivdeki projeyi ve ona bağlı tüm kayıtları (geçmiş dahil) tek işlemde siler.
 * Geri alınamaz; ekran önce projeEtkisi ile ne silineceğini gösterip onay almalıdır.
 * Dosya baytları ('bloblar') projeler arasında paylaşılabildiği için burada silinmez (F6).
 */
export async function projeyiKaliciSil(projeId: string, beklenenRev: number): Promise<void> {
  await islem([...KAYIT_TURLERI, OLAYLAR], 'readwrite', async (tx) => {
    const proje = (await istek(tx.objectStore('projeler').get(projeId))) as Kayitlar['projeler'] | undefined;
    if (!proje) throw new DepoHatasi('bulunamadi', 'Proje bulunamadı; zaten silinmiş olabilir.');
    if (proje.rev !== beklenenRev) {
      throw new DepoHatasi('cakisma', 'Proje başka bir sekmede değişti; silinmedi. Yeniden yükleyip tekrar dene.');
    }
    if (proje.durum !== 'arsiv') {
      throw new DepoHatasi('dogrulama', 'Yalnız arşivdeki proje kalıcı olarak silinebilir.');
    }
    for (const depo of [...KAYIT_TURLERI.filter((t) => t !== 'projeler'), OLAYLAR]) {
      const anahtarlar = await istek(tx.objectStore(depo).index('projeId').getAllKeys(projeId));
      for (const a of anahtarlar) await istek(tx.objectStore(depo).delete(a));
    }
    await istek(tx.objectStore('projeler').delete(projeId));
  });
}

/** Küçük uygulama ayarları (ör. son açılan proje). */
export async function ayarOku<T>(anahtar: string): Promise<T | undefined> {
  const kayit = await islem(['ayarlar'], 'readonly', (tx) =>
    istek(tx.objectStore('ayarlar').get(anahtar) as IDBRequest<{ anahtar: string; deger: T } | undefined>)
  );
  return kayit?.deger;
}

export async function ayarYaz<T>(anahtar: string, deger: T): Promise<void> {
  await islem(['ayarlar'], 'readwrite', (tx) => istek(tx.objectStore('ayarlar').put({ anahtar, deger })));
}

/**
 * Çöpteki bir kaydı kalıcı olarak siler (projeler için projeyiKaliciSil kullanılır).
 * Silme önce çöpe: çöpte olmayan kayıt silinmez. Geçmişe bir satır yazılır.
 */
export async function kaliciSil(tur: Exclude<KayitTuru, 'projeler'>, id: string, beklenenRev: number): Promise<void> {
  await islem([tur, OLAYLAR], 'readwrite', async (tx) => {
    const kayit = (await istek(tx.objectStore(tur).get(id))) as (Kayitlar[typeof tur] & { copte?: boolean }) | undefined;
    if (!kayit) throw new DepoHatasi('bulunamadi', `${TUR_ADI[tur]} bulunamadı; zaten silinmiş olabilir.`);
    if (kayit.rev !== beklenenRev) {
      throw new DepoHatasi('cakisma', `${TUR_ADI[tur]} başka bir sekmede değişti; silinmedi. Yeniden yükleyip tekrar dene.`);
    }
    if (!kayit.copte) throw new DepoHatasi('dogrulama', 'Önce çöpe at; yalnız çöpteki kayıt kalıcı olarak silinir.');
    await istek(tx.objectStore(tur).delete(id));
    await olayYaz(tx, {
      projeId: kayit.projeId,
      komut: 'sil',
      kayitTuru: tur,
      kayitId: id,
      ozet: `${TUR_ADI[tur]} kalıcı olarak silindi: ${ozetMetni(kayit as Record<string, unknown>)}`,
    });
  });
}

/**
 * Kararı projedeki bir sonraki numarayla (K-n) ekler. Numara, projenin çöptekiler
 * dahil tüm kararlarının en büyüğünden bir fazladır ve aynı işlemde verilir.
 */
export async function kararEkle(alanlar: Omit<Alanlar<'kararlar'>, 'no'>): Promise<Kayitlar['kararlar']> {
  const zaman = simdi();
  return islem(['projeler', 'kararlar', OLAYLAR], 'readwrite', async (tx) => {
    await projeVarMi(tx, alanlar.projeId);
    const mevcut = (await istek(tx.objectStore('kararlar').index('projeId').getAll(alanlar.projeId))) as Kayitlar['kararlar'][];
    const no = mevcut.reduce((m, k) => Math.max(m, k.no), 0) + 1;
    const kayit = { id: crypto.randomUUID(), olusturma: zaman, guncelleme: zaman, rev: 1, ...alanlar, no };
    gecerliMi('kararlar', kayit);
    await istek(tx.objectStore('kararlar').add(kayit));
    await olayYaz(tx, {
      projeId: alanlar.projeId,
      komut: 'ekle',
      kayitTuru: 'kararlar',
      kayitId: kayit.id,
      ozet: `Karar eklendi: K-${no} ${ozetMetni(kayit)}`,
    });
    return kayit;
  });
}

type PromptAlanlari = Pick<Kayitlar['promptlar'], 'baslik' | 'govde' | 'notlar'>;

/** İlk sürüm (v1). */
export function promptEkle(projeId: string, alanlar: PromptAlanlari): Promise<Kayitlar['promptlar']> {
  return ekle('promptlar', { projeId, ...alanlar, surumNo: 1, oncekiId: null });
}

/**
 * Prompt'un yeni sürümünü ekler (F7: geçmiş değiştirilmez). `onceki` hâlâ zincirin
 * son sürümü olmalı; başka sekmede yeni sürüm eklendiyse çakışma döner.
 * Çöpteki prompt'a sürüm eklenmez.
 */
export async function promptSurumuEkle(
  onceki: Kayitlar['promptlar'],
  alanlar: PromptAlanlari
): Promise<Kayitlar['promptlar']> {
  const zaman = simdi();
  return islem(['promptlar', OLAYLAR], 'readwrite', async (tx) => {
    const depo = tx.objectStore('promptlar');
    const guncel = (await istek(depo.get(onceki.id))) as Kayitlar['promptlar'] | undefined;
    if (!guncel) throw new DepoHatasi('bulunamadi', 'Prompt bulunamadı; silinmiş olabilir.');
    const kardesler = (await istek(depo.index('projeId').getAll(guncel.projeId))) as Kayitlar['promptlar'][];
    if (guncel.rev !== onceki.rev || kardesler.some((p) => p.oncekiId === guncel.id)) {
      throw new DepoHatasi(
        'cakisma',
        'Bu prompt başka bir sekmede değişti. Senin sürümün yazılmadı; yeniden yükleyip tekrar dene.'
      );
    }
    if (guncel.copte) throw new DepoHatasi('dogrulama', 'Çöpteki prompt düzenlenemez; önce geri al.');
    const kayit = {
      id: crypto.randomUUID(),
      olusturma: zaman,
      guncelleme: zaman,
      rev: 1,
      projeId: guncel.projeId,
      ...alanlar,
      surumNo: guncel.surumNo + 1,
      oncekiId: guncel.id,
    };
    gecerliMi('promptlar', kayit);
    await istek(depo.add(kayit));
    await olayYaz(tx, {
      projeId: guncel.projeId,
      komut: 'ekle',
      kayitTuru: 'promptlar',
      kayitId: kayit.id,
      ozet: `Prompt yeni sürüm: ${ozetMetni(kayit)} v${kayit.surumNo}`,
    });
    return kayit;
  });
}

/**
 * Çöpteki prompt'u tüm eski sürümleriyle birlikte kalıcı olarak siler.
 * `son` zincirin son sürümü olmalı ve çöpte durmalı.
 */
export async function promptZinciriniSil(son: Kayitlar['promptlar']): Promise<number> {
  return islem(['promptlar', OLAYLAR], 'readwrite', async (tx) => {
    const depo = tx.objectStore('promptlar');
    const guncel = (await istek(depo.get(son.id))) as Kayitlar['promptlar'] | undefined;
    if (!guncel) throw new DepoHatasi('bulunamadi', 'Prompt bulunamadı; zaten silinmiş olabilir.');
    if (guncel.rev !== son.rev) {
      throw new DepoHatasi('cakisma', 'Prompt başka bir sekmede değişti; silinmedi. Yeniden yükleyip tekrar dene.');
    }
    if (!guncel.copte) throw new DepoHatasi('dogrulama', 'Önce çöpe at; yalnız çöpteki prompt kalıcı olarak silinir.');
    const hepsi = (await istek(depo.index('projeId').getAll(guncel.projeId))) as Kayitlar['promptlar'][];
    const zincir = promptZinciri(hepsi, guncel);
    for (const p of zincir) await istek(depo.delete(p.id));
    await olayYaz(tx, {
      projeId: guncel.projeId,
      komut: 'sil',
      kayitTuru: 'promptlar',
      kayitId: guncel.id,
      ozet: `Prompt kalıcı olarak silindi: ${ozetMetni(guncel)} (${zincir.length} sürüm)`,
    });
    return zincir.length;
  });
}

/** Bir sürümden geriye doğru zincir: [son, …, v1]. Döngüye karşı korumalı. */
export function promptZinciri(
  hepsi: Kayitlar['promptlar'][],
  son: Kayitlar['promptlar']
): Kayitlar['promptlar'][] {
  const kimlikle = new Map(hepsi.map((p) => [p.id, p]));
  const zincir: Kayitlar['promptlar'][] = [];
  const gorulen = new Set<string>();
  let p: Kayitlar['promptlar'] | undefined = son;
  while (p && !gorulen.has(p.id)) {
    gorulen.add(p.id);
    zincir.push(p);
    p = p.oncekiId ? kimlikle.get(p.oncekiId) : undefined;
  }
  return zincir;
}

/** Her zincirin son sürümü (kendisinden sonra sürüm gelmemiş olanlar). */
export function sonSurumler(hepsi: Kayitlar['promptlar'][]): Kayitlar['promptlar'][] {
  const onceller = new Set(hepsi.map((p) => p.oncekiId).filter(Boolean));
  return hepsi.filter((p) => !onceller.has(p.id));
}
