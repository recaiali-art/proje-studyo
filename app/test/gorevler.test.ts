// F9 görevler: yardımcılar, şema, v2 → v3 yükseltme ve yedek uyumu (F9-T02, F9-T04).
// Ekran: scripts/gorevler_test.py.
import { describe, expect, it } from 'vitest';
import { dosyaEkle, ekle, guncelle, listele, sha256Hesapla } from '../src/cekirdek/komutlar';
import { dogrula, type Gorev, type Surum } from '../src/cekirdek/sema';
import { SURUM, VERITABANI, vtAc, vtKapat } from '../src/cekirdek/vt';
import { yedekCoz, yedekOlustur, yedekUygula, YEDEK_SURUMU } from '../src/cekirdek/yedek';
import { zipOku, zipYaz } from '../src/yedek/zip';
import { asamaOzeti, asamalar, durumAlanlari, gorevSuz } from '../src/gorevler/liste';

let sayac = 0;
const gorev = (alan: Partial<Gorev>): Gorev => ({
  id: `00000000-0000-4000-8000-${String(++sayac).padStart(12, '0')}`,
  projeId: '00000000-0000-4000-8000-000000000000',
  olusturma: '2026-12-01T00:00:00.000Z',
  guncelleme: '2026-12-01T00:00:00.000Z',
  rev: 1,
  baslik: 'İş',
  aciklama: '',
  durum: 'yapilacak',
  asama: '',
  kanit: '',
  dosyaIdler: [],
  bitis: null,
  ...alan,
});
const surum = (s: string, durum: Surum['durum'], copte = false) =>
  ({ id: s, projeId: 'p', olusturma: '', guncelleme: '', rev: 1, surum: s, durum, ozet: '', commit: '', ...(copte ? { copte } : {}) }) as Surum;

describe('F9 görev yardımcıları', () => {
  it('Bitti bitiş zamanı yazar, korunur, başka duruma dönünce silinir', () => {
    const simdi = new Date('2026-12-06T10:00:00.000Z');
    expect(durumAlanlari(null, 'bitti', simdi)).toEqual({ durum: 'bitti', bitis: '2026-12-06T10:00:00.000Z' });
    expect(durumAlanlari({ durum: 'bitti', bitis: '2026-12-01T00:00:00.000Z' }, 'bitti', simdi).bitis).toBe('2026-12-01T00:00:00.000Z');
    expect(durumAlanlari({ durum: 'bitti', bitis: '2026-12-01T00:00:00.000Z' }, 'suruyor', simdi)).toEqual({ durum: 'suruyor', bitis: null });
  });

  it('aşama ve arama süzgeci; çöp ayrı', () => {
    const l = [
      gorev({ baslik: 'Çizim', asama: 'F4' }),
      gorev({ baslik: 'Yedek', asama: 'F11', kanit: 'Windows denemesi' }),
      gorev({ baslik: 'Serbest' }),
      gorev({ baslik: 'Eski', asama: 'F4', copte: true }),
    ];
    expect(gorevSuz(l, '', 'F4', false).map((g) => g.baslik)).toEqual(['Çizim']);
    expect(gorevSuz(l, '', '', false).map((g) => g.baslik)).toEqual(['Serbest']);
    expect(gorevSuz(l, 'windows', null, false).map((g) => g.baslik)).toEqual(['Yedek']);
    expect(gorevSuz(l, '', null, true).map((g) => g.baslik)).toEqual(['Eski']);
    expect(asamalar(l)).toEqual(['F4', 'F11', '']);
  });

  it('F9-T04 aşama özeti: açık işler ve son yayın doğru', () => {
    const l = [
      gorev({ asama: 'F4', durum: 'bitti' }),
      gorev({ asama: 'F4', durum: 'suruyor' }),
      gorev({ asama: 'F9', durum: 'yapilacak' }),
      gorev({ asama: 'F9', durum: 'yapilacak', copte: true }),
    ];
    const o = asamaOzeti(l, [surum('1.9.0', 'yayinda'), surum('1.10.0', 'yayinda'), surum('2.0.0', 'plan'), surum('3.0.0', 'yayinda', true)]);
    expect([o.yapilacak, o.suruyor, o.bitti]).toEqual([1, 1, 1]);
    expect(o.satirlar).toEqual([
      { ad: 'F4', yapilacak: 0, suruyor: 1, bitti: 1 },
      { ad: 'F9', yapilacak: 1, suruyor: 0, bitti: 0 },
    ]);
    expect(o.sonYayin?.surum).toBe('1.10.0');
    expect(asamaOzeti([], []).sonYayin).toBeUndefined();
  });

  it('şema: durum, kanıt dosyaları ve bitiş denetlenir', () => {
    expect(dogrula('gorevler', gorev({}))).toEqual([]);
    expect(dogrula('gorevler', gorev({ durum: 'iptal' as Gorev['durum'] }))[0]).toMatch(/^Durum/);
    expect(dogrula('gorevler', gorev({ dosyaIdler: ['x'] }))[0]).toMatch(/^Bağlı dosyalar/);
    const id = gorev({}).id;
    expect(dogrula('gorevler', gorev({ dosyaIdler: [id, id] }))[0]).toMatch(/iki kez/);
    expect(dogrula('gorevler', gorev({ bitis: 'dün' }))[0]).toMatch(/^Bitiş/);
    expect(dogrula('gorevler', gorev({ asama: 'x'.repeat(61) }))[0]).toMatch(/^Aşama/);
  });
});

describe('F9 veritabanı ve yedek', () => {
  it('v2 veritabanı yükselince görevler ve yöntemler depoları eklenir, eski veri durur', async () => {
    // v2'yi elle kur: görevler deposu yok.
    await new Promise<void>((coz, reddet) => {
      const r = indexedDB.open(VERITABANI, 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const t of ['projeler', 'panolar', 'notlar', 'kararlar', 'surumler', 'promptlar', 'dosyalar']) {
          const d = db.createObjectStore(t, { keyPath: 'id' });
          if (t !== 'projeler') d.createIndex('projeId', 'projeId');
        }
        const o = db.createObjectStore('olaylar', { keyPath: 'id' });
        o.createIndex('projeId', 'projeId');
        o.createIndex('zaman', 'zaman');
        db.createObjectStore('karantina', { keyPath: 'id' });
        db.createObjectStore('bloblar', { keyPath: 'sha256' });
        db.createObjectStore('ayarlar', { keyPath: 'anahtar' });
      };
      r.onsuccess = () => {
        r.result.close();
        coz();
      };
      r.onerror = () => reddet(r.error);
    });
    await vtKapat();
    const p = await ekle('projeler', { ad: 'Eski', aciklama: '', durum: 'aktif', etiketler: [] });
    const db = await vtAc();
    expect(db.version).toBe(SURUM);
    expect(db.objectStoreNames.contains('gorevler')).toBe(true);
    expect(db.objectStoreNames.contains('yontemler')).toBe(true);
    const g = await ekle('gorevler', { projeId: p.id, baslik: 'Yeni iş', aciklama: '', durum: 'yapilacak', asama: 'F9', kanit: '', dosyaIdler: [], bitis: null });
    expect((await listele('gorevler', p.id)).map((x) => x.id)).toEqual([g.id]);
  });

  it('F9-T02 kanıt dosyası yedekte kalır; kopya geri yüklemede kopyadaki dosyaya bağlanır', async () => {
    const p = await ekle('projeler', { ad: 'Kanıtlı', aciklama: '', durum: 'aktif', etiketler: [] });
    const veri = new TextEncoder().encode('test çıktısı').buffer as ArrayBuffer;
    const d = await dosyaEkle(p.id, { ad: 'sonuc.txt', mime: 'text/plain', veri });
    const g = await ekle('gorevler', { projeId: p.id, baslik: 'Test', aciklama: '', durum: 'suruyor', asama: 'F9', kanit: '', dosyaIdler: [], bitis: null });
    await guncelle('gorevler', g.id, g.rev, { durum: 'bitti', bitis: '2026-12-06T10:00:00.000Z', kanit: 'CI yeşil', dosyaIdler: [d.id] });

    const { veri: zip, manifest } = await yedekOlustur();
    expect(manifest.schemaVersion).toBe(YEDEK_SURUMU);
    expect(manifest.sayilar.gorevler).toBe(1);
    await yedekUygula(await yedekCoz(zip), { [p.id]: 'kopya' });
    const kopya = (await listele('projeler')).find((x) => x.ad === 'Kanıtlı (kopya)')!;
    const [kg] = await listele('gorevler', kopya.id);
    const [kd] = await listele('dosyalar', kopya.id);
    expect(kg.kanit).toBe('CI yeşil');
    expect(kg.dosyaIdler).toEqual([kd.id]);
    expect(kd.id).not.toBe(d.id);
    expect((await listele('gorevler', p.id))[0].dosyaIdler).toEqual([d.id]);
  });

  it('görev öncesi (biçim 1) yedek açılır, görevler boş sayılır', async () => {
    const p = await ekle('projeler', { ad: 'Eski yedek', aciklama: '', durum: 'aktif', etiketler: [] });
    await ekle('notlar', { projeId: p.id, tur: 'not', baslik: 'n', govde: '', etiketler: [] });
    const { veri } = await yedekOlustur();
    const girisler = await zipOku(veri, { toplam: 1e9, giris: () => 1e9, ad: /.*/, enCokGiris: 1000 });
    const kayit = JSON.parse(new TextDecoder().decode(girisler.get('kayitlar.json')));
    delete kayit.gorevler;
    const yeniKayit = new TextEncoder().encode(JSON.stringify(kayit));
    const manifest = JSON.parse(new TextDecoder().decode(girisler.get('manifest.json')));
    manifest.schemaVersion = 1;
    delete manifest.sayilar.gorevler;
    const g = manifest.girisler.find((x: { ad: string }) => x.ad === 'kayitlar.json');
    g.sha256 = await sha256Hesapla(yeniKayit.buffer as ArrayBuffer);
    g.boyut = yeniKayit.length;
    const eski = zipYaz([
      { ad: 'manifest.json', veri: new TextEncoder().encode(JSON.stringify(manifest)) },
      ...[...girisler].filter(([ad]) => ad !== 'manifest.json').map(([ad, v]) => ({ ad, veri: ad === 'kayitlar.json' ? yeniKayit : v })),
    ]);
    const plan = await yedekCoz(eski);
    expect(plan.projeler[0].sayilar.gorevler).toBe(0);
    expect(plan.projeler[0].sayilar.notlar).toBe(1);
  });
});
