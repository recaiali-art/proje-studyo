// Yerel saklama (K-005): tarayıcı IndexedDB'si, ek paket yok.
const VERITABANI = 'proje-studyo';
const SURUM = 1;
const TAHTALAR = 'tahtalar';

function ac(): Promise<IDBDatabase> {
  return new Promise((coz, reddet) => {
    const istek = indexedDB.open(VERITABANI, SURUM);
    istek.onupgradeneeded = () => {
      const db = istek.result;
      if (!db.objectStoreNames.contains(TAHTALAR)) {
        db.createObjectStore(TAHTALAR);
      }
    };
    istek.onsuccess = () => coz(istek.result);
    istek.onerror = () => reddet(istek.error);
  });
}

async function islem<T>(kip: IDBTransactionMode, is: (depo: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await ac();
  try {
    return await new Promise<T>((coz, reddet) => {
      const tx = db.transaction(TAHTALAR, kip);
      const istek = is(tx.objectStore(TAHTALAR));
      tx.oncomplete = () => coz(istek.result);
      tx.onerror = () => reddet(tx.error);
      tx.onabort = () => reddet(tx.error);
    });
  } finally {
    db.close();
  }
}

export function tahtaOku<T>(kimlik: string): Promise<T | undefined> {
  return islem('readonly', (d) => d.get(kimlik) as IDBRequest<T | undefined>);
}

export function tahtaYaz<T>(kimlik: string, deger: T): Promise<IDBValidKey> {
  return islem('readwrite', (d) => d.put(deger, kimlik));
}

// Tarayıcıdan, depolama alanı daralınca verileri silmemesini ister.
export async function kaliciDepolamaIste(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
