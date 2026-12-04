// F2 çekirdek kabul testleri (docs/baslangic/10_Kabul_Testleri_Matrisi.csv, F2-T01–T06).
// Gerçek tarayıcı yerine bellekte çalışan IndexedDB (fake-indexeddb) kullanılır.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ekle, gecmis, guncelle, listele, oku, topluEkle } from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import { dogrula } from '../src/cekirdek/sema';
import { KARANTINA, VERITABANI, vtAc, vtKapat } from '../src/cekirdek/vt';

afterEach(() => {
  vi.restoreAllMocks();
});

const yeniProje = (ad = 'Deneme projesi') =>
  ekle('projeler', { ad, aciklama: '', durum: 'aktif', etiketler: ['deneme'] });

async function hataYakala(is: Promise<unknown>): Promise<DepoHatasi> {
  try {
    await is;
  } catch (h) {
    expect(h).toBeInstanceOf(DepoHatasi);
    return h as DepoHatasi;
  }
  throw new Error('Hata bekleniyordu');
}

function hamOku(depo: string): Promise<unknown[]> {
  return vtAc().then(
    (db) =>
      new Promise((coz, reddet) => {
        const r = db.transaction(depo).objectStore(depo).getAll();
        r.onsuccess = () => coz(r.result);
        r.onerror = () => reddet(r.error);
      })
  );
}

describe('F2-T01 kayıt oluştur ve yeniden yükle', () => {
  it('veri ve rev bağlantı kapatılıp açıldıktan sonra korunur', async () => {
    const p = await yeniProje();
    expect(p.rev).toBe(1);
    const t = await ekle('panolar', {
      projeId: p.id,
      ad: 'Tahta',
      motor: 'drawnix',
      icerik: { children: [{ id: 'x', type: 'mindmap' }] },
    });
    await guncelle('panolar', t.id, 1, { icerik: { children: [{ id: 'y' }] } });

    await vtKapat();

    expect(await oku('projeler', p.id)).toEqual(p);
    const okunan = await oku('panolar', t.id);
    expect(okunan?.rev).toBe(2);
    expect(okunan?.icerik.children).toEqual([{ id: 'y' }]);
    expect(okunan?.olusturma).toBe(t.olusturma);
  });

  it('projeye bağlı kayıtlar yalnız kendi projesinde listelenir', async () => {
    const a = await yeniProje('A');
    const b = await yeniProje('B');
    await ekle('notlar', { projeId: a.id, tur: 'fikir', baslik: 'A fikri', govde: '', etiketler: [] });
    await ekle('notlar', { projeId: b.id, tur: 'not', baslik: 'B notu', govde: '', etiketler: [] });
    expect((await listele('notlar', a.id)).map((n) => n.baslik)).toEqual(['A fikri']);
    expect((await listele('projeler')).length).toBe(2);
  });

  it('her yazma işlem geçmişine düşer; tahta içeriği istenirse düşmez', async () => {
    const p = await yeniProje();
    await guncelle('projeler', p.id, 1, { ad: 'Yeni ad' });
    const t = await ekle('panolar', { projeId: p.id, ad: 'T', motor: 'drawnix', icerik: { children: [] } });
    await guncelle('panolar', t.id, 1, { icerik: { children: [1] } }, { gecmis: false });
    const olaylar = await gecmis(p.id);
    expect(olaylar.map((o) => `${o.komut}:${o.kayitTuru}`).sort()).toEqual([
      'ekle:panolar',
      'ekle:projeler',
      'guncelle:projeler',
    ]);
  });
});

describe('F2-T02 işlem ortasında hata', () => {
  it('aynı kimlikli ikinci kayıt hata verirse ilk kayıt da yazılmaz', async () => {
    const id = crypto.randomUUID();
    const alanlar = { ad: 'X', aciklama: '', durum: 'aktif' as const, etiketler: [] };
    const hata = await hataYakala(
      topluEkle([
        { tur: 'projeler', id, alanlar },
        { tur: 'projeler', id, alanlar },
      ])
    );
    expect(hata.message).toMatch(/hiçbir değişiklik yazılmadı/);
    expect(await listele('projeler')).toEqual([]);
    expect(await hamOku('olaylar')).toEqual([]);
  });

  it('proje yazıldıktan sonra tahtanın projesi bulunamazsa proje de geri alınır', async () => {
    const hata = await hataYakala(
      topluEkle([
        { tur: 'projeler', alanlar: { ad: 'Y', aciklama: '', durum: 'aktif', etiketler: [] } },
        {
          tur: 'panolar',
          alanlar: { projeId: crypto.randomUUID(), ad: 'T', motor: 'drawnix', icerik: { children: [] } },
        },
      ])
    );
    expect(hata.tur).toBe('bulunamadi');
    expect(await listele('projeler')).toEqual([]);
  });
});

describe('F2-T03 kota hatası', () => {
  it('Türkçe uyarı verir ve eski kayıt bozulmaz', async () => {
    const p = await yeniProje('Eski');
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    const hata = await hataYakala(guncelle('projeler', p.id, 1, { ad: 'Yeni' }));
    expect(hata.tur).toBe('kota');
    expect(hata.message).toMatch(/yer kalmadı/);
    vi.restoreAllMocks();
    expect((await oku('projeler', p.id))?.ad).toBe('Eski');
    // Yer açılınca aynı rev ile yeniden denenebilir.
    expect((await guncelle('projeler', p.id, 1, { ad: 'Yeni' })).rev).toBe(2);
  });
});

describe('F2-T04 iki sekmede aynı kayıt', () => {
  it('eski rev ile yazan ikinci sekme çakışma alır; ilk yazılan ezilmez', async () => {
    const p = await yeniProje('Ortak');
    const sekme1 = await oku('projeler', p.id);
    const sekme2 = await oku('projeler', p.id);
    await guncelle('projeler', p.id, sekme1!.rev, { ad: 'Sekme 1' });
    const hata = await hataYakala(guncelle('projeler', p.id, sekme2!.rev, { ad: 'Sekme 2' }));
    expect(hata.tur).toBe('cakisma');
    expect(hata.message).toMatch(/başka bir sekmede/);
    const son = await oku('projeler', p.id);
    expect(son?.ad).toBe('Sekme 1');
    expect(son?.rev).toBe(2);
  });
});

/** v1 (F0/F1) veritabanını elle kurar: 'tahtalar' deposu, dışarıdan anahtar. */
function v1Kur(kayitlar: Record<string, unknown>): Promise<void> {
  return new Promise((coz, reddet) => {
    const r = indexedDB.open(VERITABANI, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('tahtalar');
    r.onsuccess = () => {
      const db = r.result;
      const tx = db.transaction('tahtalar', 'readwrite');
      for (const [anahtar, deger] of Object.entries(kayitlar)) tx.objectStore('tahtalar').put(deger, anahtar);
      tx.oncomplete = () => {
        db.close();
        coz();
      };
      tx.onerror = () => reddet(tx.error);
    };
    r.onerror = () => reddet(r.error);
  });
}

describe('F2-T05 eski şemayı taşı', () => {
  it("v1 tahtası 'İlk proje'ye bağlı panoya taşınır; bozuk kayıt karantinaya alınır", async () => {
    const tahta = { children: [{ id: 'k1', type: 'mindmap' }], viewport: { zoom: 1 } };
    await v1Kur({ 'f0-deneme': tahta, bozuk: 'metin' });

    const projeler = await listele('projeler');
    expect(projeler.map((p) => p.ad)).toEqual(['İlk proje']);
    const panolar = await listele('panolar', projeler[0].id);
    expect(panolar).toHaveLength(1);
    expect(panolar[0].icerik).toEqual(tahta);
    expect(dogrula('panolar', panolar[0])).toEqual([]);
    expect(dogrula('projeler', projeler[0])).toEqual([]);

    const karantina = (await hamOku(KARANTINA)) as { kaynak: string; veri: unknown }[];
    expect(karantina.map((k) => [k.kaynak, k.veri])).toEqual([['v1:bozuk', 'metin']]);
    expect((await gecmis(projeler[0].id)).some((o) => o.komut === 'gec')).toBe(true);

    const db = await vtAc();
    expect(db.objectStoreNames.contains('tahtalar')).toBe(false);
  });

  it('taşıma yarıda hata verirse v1 verisi olduğu gibi kalır', async () => {
    await v1Kur({ 'f0-deneme': { children: [{ id: 'k1' }] } });
    vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      throw new Error('yapay hata');
    });
    await expect(vtAc()).rejects.toBeTruthy();
    vi.restoreAllMocks();
    await vtKapat();

    const surum = await new Promise<number>((coz) => {
      const r = indexedDB.open(VERITABANI);
      r.onsuccess = () => {
        const v = r.result.version;
        const g = r.result.transaction('tahtalar').objectStore('tahtalar').get('f0-deneme');
        g.onsuccess = () => {
          expect(g.result).toEqual({ children: [{ id: 'k1' }] });
          r.result.close();
          coz(v);
        };
      };
    });
    expect(surum).toBe(1);
  });

  it('boş v1 veritabanında proje oluşturulmaz', async () => {
    await v1Kur({});
    expect(await listele('projeler')).toEqual([]);
  });
});

describe('F2-T06 geçersiz kayıt', () => {
  it('boş ad reddedilir, hiçbir şey yazılmaz', async () => {
    const hata = await hataYakala(ekle('projeler', { ad: '  ', aciklama: '', durum: 'aktif', etiketler: [] }));
    expect(hata.tur).toBe('dogrulama');
    expect(hata.message).toBe('Proje kaydedilemedi: Ad: boş olamaz');
    expect(await listele('projeler')).toEqual([]);
    expect(await hamOku('olaylar')).toEqual([]);
  });

  it('bilinmeyen alan, yanlış durum ve bozuk tahta reddedilir', async () => {
    const p = await yeniProje();
    const bilinmeyen = await hataYakala(guncelle('projeler', p.id, 1, { gizli: 1 } as never));
    expect(bilinmeyen.ayrintilar).toContain('Bilinmeyen alan: gizli');
    const durum = await hataYakala(guncelle('projeler', p.id, 1, { durum: 'silindi' } as never));
    expect(durum.message).toMatch(/^Proje kaydedilemedi: Durum/);
    const tahta = await hataYakala(
      ekle('panolar', { projeId: p.id, ad: 'T', motor: 'drawnix', icerik: { elements: [] } as never })
    );
    expect(tahta.message).toMatch(/Tahta içeriği/);
    expect((await oku('projeler', p.id))?.rev).toBe(1);
  });

  it('kaydın projesi sonradan değiştirilemez', async () => {
    const a = await yeniProje('A');
    const b = await yeniProje('B');
    const n = await ekle('kararlar', {
      projeId: a.id,
      no: 1,
      baslik: 'K',
      baglam: '',
      karar: '',
      etkiler: '',
      durum: 'onerildi',
    });
    const hata = await hataYakala(guncelle('kararlar', n.id, 1, { projeId: b.id }));
    expect(hata.tur).toBe('dogrulama');
  });

  it('tüm kayıt türlerinin geçerli örneği şemadan geçer', async () => {
    const p = await yeniProje();
    const projeId = p.id;
    await ekle('surumler', { projeId, surum: '1.0.0', durum: 'plan', ozet: '', commit: '' });
    await ekle('promptlar', { projeId, baslik: 'P', govde: 'metin', notlar: '', surumNo: 1, oncekiId: null });
    await ekle('dosyalar', { projeId, ad: 'a.txt', mime: 'text/plain', boyut: 3, sha256: 'a'.repeat(64) });
    expect((await gecmis(projeId)).length).toBe(4);
  });
});
