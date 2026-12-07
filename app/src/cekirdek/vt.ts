// IndexedDB bağlantısı ve şema yükseltmeleri (K-005). Ek paket yok.
// Yükseltme tek bir versionchange işleminde çalışır: herhangi bir adım
// hata verirse işlem geri alınır ve eski veri olduğu gibi kalır (F2-T05).
import { hataCevir } from './hatalar';
import { KAYIT_TURLERI } from './sema';

export const VERITABANI = 'proje-studyo';
export const SURUM = 4;
export const OLAYLAR = 'olaylar';
export const KARANTINA = 'karantina';
/** v1'deki tek tahta deposu; v2'de 'panolar'a taşınır. */
const ESKI_TAHTALAR = 'tahtalar';

let baglanti: Promise<IDBDatabase> | null = null;

/**
 * Sekmeler arası sürüm durumu (rapor T01):
 * - 'bekliyor': bu sekme şemayı yükseltmek istiyor, eski sürümle açık başka bir sekme engelliyor.
 * - 'eskidi': başka bir sekme şemayı yükseltti; bu sekme yenilenmeden kaydedemez.
 */
export type VtDurumu = 'bekliyor' | 'eskidi' | null;
let durum: VtDurumu = null;
const dinleyiciler = new Set<(d: VtDurumu) => void>();

function durumYaz(yeni: VtDurumu) {
  if (durum === yeni) return;
  durum = yeni;
  for (const f of dinleyiciler) f(yeni);
}

/** Durum değişince çağrılır; hemen bir kez de güncel durumla çağrılır. Dinlemeyi bırakan işlev döner. */
export function vtDurumunuDinle(f: (d: VtDurumu) => void): () => void {
  dinleyiciler.add(f);
  f(durum);
  return () => {
    dinleyiciler.delete(f);
  };
}

/** Paylaşılan bağlantı. Başka sekme şemayı yükseltirse bağlantı kapanır ve yeniden açılır. */
export function vtAc(): Promise<IDBDatabase> {
  if (!baglanti) {
    baglanti = new Promise<IDBDatabase>((coz, reddet) => {
      const istek = indexedDB.open(VERITABANI, SURUM);
      istek.onupgradeneeded = (olay) => yukselt(istek.result, istek.transaction!, olay.oldVersion);
      istek.onsuccess = () => {
        const db = istek.result;
        if (durum === 'bekliyor') durumYaz(null);
        db.onversionchange = (olay) => {
          db.close();
          baglanti = null;
          // newVersion null ise veritabanı siliniyor (testler); sürüm yükseltmesi değil.
          if (olay.newVersion !== null) durumYaz('eskidi');
        };
        db.onclose = () => {
          baglanti = null;
        };
        coz(db);
      };
      istek.onerror = () => reddet(hataCevir(istek.error));
      // Eski sekme bağlantısını kapatınca istek kendiliğinden sürer; o zamana kadar kullanıcıya söylenir.
      istek.onblocked = () => durumYaz('bekliyor');
    }).catch((hata) => {
      baglanti = null;
      throw hata;
    });
  }
  return baglanti;
}

/** Testler ve sayfa kapanışı için. */
export async function vtKapat(): Promise<void> {
  const b = baglanti;
  baglanti = null;
  durumYaz(null);
  if (b) (await b.catch(() => null))?.close();
}

function yukselt(db: IDBDatabase, tx: IDBTransaction, eski: number) {
  if (eski < 2) {
    for (const tur of KAYIT_TURLERI) {
      const depo = db.createObjectStore(tur, { keyPath: 'id' });
      if (tur !== 'projeler') depo.createIndex('projeId', 'projeId');
    }
    const olaylar = db.createObjectStore(OLAYLAR, { keyPath: 'id' });
    olaylar.createIndex('projeId', 'projeId');
    olaylar.createIndex('zaman', 'zaman');
    db.createObjectStore(KARANTINA, { keyPath: 'id' });
    db.createObjectStore('bloblar', { keyPath: 'sha256' });
    db.createObjectStore('ayarlar', { keyPath: 'anahtar' });

    if (db.objectStoreNames.contains(ESKI_TAHTALAR)) v1Tasi(db, tx);
  }
  // v3 (F9): görevler. Yeni kurulumda yukarıdaki döngü zaten açar; v2'den gelende eklenir, veri değişmez.
  if (eski < 3 && !db.objectStoreNames.contains('gorevler')) {
    db.createObjectStore('gorevler', { keyPath: 'id' }).createIndex('projeId', 'projeId');
  }
  // v4 (F7): yöntem kartları. Aynı yol: eski veri değişmez, yalnız depo eklenir.
  if (eski < 4 && !db.objectStoreNames.contains('yontemler')) {
    db.createObjectStore('yontemler', { keyPath: 'id' }).createIndex('projeId', 'projeId');
  }
}

/**
 * v1: 'tahtalar' deposunda anahtarı dışarıda tutulan çıplak Drawnix verisi.
 * Her tahta "İlk proje" adlı yeni projeye bağlı bir pano olur. Biçimi bozuk
 * kayıt silinmez, karantinaya alınır (sessiz veri kaybı yok).
 */
function v1Tasi(db: IDBDatabase, tx: IDBTransaction) {
  const eski = tx.objectStore(ESKI_TAHTALAR);
  const anahtarlar = eski.getAllKeys();
  const degerler = eski.getAll();
  degerler.onsuccess = () => {
    const simdi = new Date().toISOString();
    const projeId = crypto.randomUUID();
    let projeGerekli = false;
    degerler.result.forEach((deger, i) => {
      const ad = String(anahtarlar.result[i]);
      const gecerli =
        typeof deger === 'object' && deger !== null && Array.isArray((deger as { children?: unknown }).children);
      if (!gecerli) {
        tx.objectStore(KARANTINA).add({ id: crypto.randomUUID(), zaman: simdi, kaynak: `v1:${ad}`, veri: deger });
        return;
      }
      projeGerekli = true;
      const { children, viewport, theme } = deger as { children: unknown[]; viewport?: unknown; theme?: unknown };
      const icerik: Record<string, unknown> = { children };
      if (viewport !== undefined) icerik.viewport = viewport;
      if (theme !== undefined) icerik.theme = theme;
      const panoId = crypto.randomUUID();
      tx.objectStore('panolar').add({
        id: panoId,
        olusturma: simdi,
        guncelleme: simdi,
        rev: 1,
        projeId,
        ad: 'Tahta',
        motor: 'drawnix',
        icerik,
      });
      tx.objectStore(OLAYLAR).add({
        id: crypto.randomUUID(),
        zaman: simdi,
        projeId,
        komut: 'gec',
        kayitTuru: 'panolar',
        kayitId: panoId,
        ozet: `Eski tahta (${ad}) yeni kayıt yapısına taşındı`,
      });
    });
    if (projeGerekli) {
      tx.objectStore('projeler').add({
        id: projeId,
        olusturma: simdi,
        guncelleme: simdi,
        rev: 1,
        ad: 'İlk proje',
        aciklama: 'F0/F1 deneme tahtası buraya taşındı.',
        durum: 'aktif',
        etiketler: [],
      });
    }
    db.deleteObjectStore(ESKI_TAHTALAR);
  };
}

/** Tarayıcıdan, depolama alanı daralınca verileri silmemesini ister. */
export async function kaliciDepolamaIste(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
