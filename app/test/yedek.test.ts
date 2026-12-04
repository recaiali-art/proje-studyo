// F11 yedek testleri (docs/baslangic/10_Kabul_Testleri_Matrisi.csv, F11-T01–T08).
// Ekran: scripts/yedek_test.py.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  dosyaBaytlari,
  dosyaEkle,
  ekle,
  gecmis,
  guncelle,
  kararEkle,
  listele,
  oku,
  promptEkle,
  promptSurumuEkle,
  sha256Hesapla,
} from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import { yedekCoz, yedekOlustur, yedekUygula, YEDEK_SURUMU } from '../src/cekirdek/yedek';
import { vtKapat } from '../src/cekirdek/vt';
import { crc32, zipOku, zipYaz } from '../src/yedek/zip';

afterEach(() => vi.restoreAllMocks());

const bayt = (metin: string) => new TextEncoder().encode(metin).buffer as ArrayBuffer;
const TAHTA = {
  children: [{ id: 'k1', type: 'mindmap', data: { topic: 'Kök' }, points: [[10, 20]] }],
  viewport: { zoom: 1.5, offsetX: 40 },
  theme: { themeColorMode: 'colorful' },
};

/** Her türden kayıt içeren örnek proje. */
async function ornekProje(ad: string) {
  const p = await ekle('projeler', { ad, aciklama: 'Açıklama', durum: 'aktif', etiketler: ['a'], repo: 'https://github.com/o/r' });
  await ekle('panolar', { projeId: p.id, ad: 'Tahta', motor: 'drawnix', icerik: TAHTA });
  await ekle('notlar', { projeId: p.id, tur: 'fikir', baslik: `${ad} fikri`, govde: 'metin', etiketler: [] });
  await kararEkle({ projeId: p.id, baslik: 'K', baglam: '', karar: '', etkiler: '', durum: 'kabul' });
  await ekle('surumler', { projeId: p.id, surum: '1.0.0', durum: 'yayinda', ozet: '', commit: 'abc1234' });
  const v1 = await promptEkle(p.id, { baslik: 'P', govde: 'v1', notlar: '' });
  await promptSurumuEkle(v1, { baslik: 'P', govde: 'v2', notlar: '' });
  await dosyaEkle(p.id, { ad: `${ad}.txt`, mime: 'text/plain', veri: bayt(`${ad} içeriği`) });
  await dosyaEkle(p.id, { ad: 'ortak.png', mime: 'image/png', veri: bayt('ortak') });
  return p;
}

/** Temiz profil: yeni, boş IndexedDB. */
async function temizProfil() {
  await vtKapat();
  globalThis.indexedDB = new IDBFactory();
}

const BAGLI = ['panolar', 'notlar', 'kararlar', 'surumler', 'promptlar', 'dosyalar'] as const;

/** Tüm projeleri ve bağlı kayıtları kimliğe göre sıralı döndürür. */
async function hepsi() {
  const projeler = (await listele('projeler')).sort((a, b) => a.id.localeCompare(b.id));
  const s: Record<string, unknown[]> = { projeler };
  for (const t of BAGLI) {
    const liste: { id: string }[] = [];
    for (const p of projeler) liste.push(...(await listele(t, p.id)));
    s[t] = liste.sort((a, b) => a.id.localeCompare(b.id));
  }
  return s;
}

async function hataYakala(is: Promise<unknown>): Promise<DepoHatasi> {
  try {
    await is;
  } catch (h) {
    expect(h).toBeInstanceOf(DepoHatasi);
    return h as DepoHatasi;
  }
  throw new Error('Hata bekleniyordu');
}

describe('F11-T01 tam yedek ve temiz profilde yükleme', () => {
  it('tüm kayıtlar ve dosya özetleri birebir eşleşir', async () => {
    await ornekProje('Alfa');
    await ornekProje('Beta');
    const once = await hepsi();
    const { veri, manifest } = await yedekOlustur();
    expect(manifest.sayilar).toMatchObject({ projeler: 2, dosyalar: 4, bloblar: 3, promptlar: 4 });

    await temizProfil();
    const plan = await yedekCoz(veri);
    expect(plan.projeler.map((p) => p.mevcut)).toEqual([null, null]);
    expect(await yedekUygula(plan)).toEqual({ eklenen: 2, kopyalanan: 0, uzerineYazilan: 0, atlanan: 0 });
    expect(await hepsi()).toEqual(once);
    for (const d of (await hepsi()).dosyalar as { sha256: string }[]) {
      expect(await sha256Hesapla(await dosyaBaytlari(d.sha256))).toBe(d.sha256);
    }
    const p = (await listele('projeler'))[0];
    expect((await gecmis(p.id)).some((o) => o.ozet.startsWith('Yedekten geri yüklendi'))).toBe(true);
  });
});

describe('F11-T02 seçimli proje yedeği', () => {
  it('yalnız seçilen proje, bağlı kayıtları ve kullandığı dosyalar alınır', async () => {
    const a = await ornekProje('Alfa');
    await ornekProje('Beta');
    const { veri, manifest } = await yedekOlustur({ tur: 'secili', projeIdler: [a.id] });
    expect(manifest.kapsam).toEqual({ tur: 'secili', projeIdler: [a.id] });
    const plan = await yedekCoz(veri);
    expect(plan.kayitlar.projeler.map((p) => p.ad)).toEqual(['Alfa']);
    expect(plan.kayitlar.notlar.map((n) => n.baslik)).toEqual(['Alfa fikri']);
    expect(plan.kayitlar.olaylar.every((o) => o.projeId === a.id)).toBe(true);
    expect(plan.bloblar.size).toBe(2); // Alfa.txt + ortak.png; Beta.txt yok
  });
});

describe('F11-T03 bozuk yedek', () => {
  it('bozuk JSON reddedilir, mevcut veri değişmez', async () => {
    await ornekProje('Alfa');
    const once = await hepsi();
    const bozukJson = new TextEncoder().encode('{ bozuk');
    const ozet = await sha256Hesapla(bozukJson.buffer as ArrayBuffer);
    const manifest = { format: 'project-studio-backup', schemaVersion: 1, girisler: [{ ad: 'kayitlar.json', sha256: ozet, boyut: bozukJson.length }] };
    const zip = zipYaz([
      { ad: 'manifest.json', veri: new TextEncoder().encode(JSON.stringify(manifest)) },
      { ad: 'kayitlar.json', veri: bozukJson },
    ]);
    expect((await hataYakala(yedekCoz(zip))).message).toMatch(/bozuk JSON/);
    expect((await hataYakala(yedekCoz(new Uint8Array([1, 2, 3])))).message).toMatch(/yedeği \(ZIP\) değil/);
    expect(await hepsi()).toEqual(once);
  });

  it('değiştirilmiş içerik özet denetiminde yakalanır', async () => {
    await ornekProje('Alfa');
    const { veri } = await yedekOlustur();
    const girisler = await zipOku(veri, { toplam: 1e9, giris: () => 1e9, ad: /.*/, enCokGiris: 1000 });
    const kayit = JSON.parse(new TextDecoder().decode(girisler.get('kayitlar.json')));
    kayit.projeler[0].ad = 'Değişti';
    const sahte = zipYaz([...girisler].map(([ad, v]) => ({ ad, veri: ad === 'kayitlar.json' ? new TextEncoder().encode(JSON.stringify(kayit)) : v })));
    expect((await hataYakala(yedekCoz(sahte))).message).toMatch(/SHA-256 uyuşmuyor/);
  });
});

describe('F11-T04 bilinmeyen sürüm', () => {
  it('daha yeni biçim açıklayıcı mesajla reddedilir', async () => {
    const manifest = { format: 'project-studio-backup', schemaVersion: YEDEK_SURUMU + 1, girisler: [] };
    const zip = zipYaz([{ ad: 'manifest.json', veri: new TextEncoder().encode(JSON.stringify(manifest)) }]);
    expect((await hataYakala(yedekCoz(zip))).message).toMatch(/daha yeni bir sürümüyle alınmış.*güncelle/);
    const yabanci = zipYaz([{ ad: 'manifest.json', veri: new TextEncoder().encode('{"format":"baska"}') }]);
    expect((await hataYakala(yedekCoz(yabanci))).message).toBe('Bu dosya bir Pafta yedeği değil.');
  });
});

describe('F11-T05 çakışan proje', () => {
  it('atla, kopya ve üzerine yaz', async () => {
    const a = await ornekProje('Alfa');
    const { veri } = await yedekOlustur();
    // Yedekten sonra cihazdaki proje değişir.
    const yeni = await guncelle('projeler', a.id, a.rev, { ad: 'Alfa yeni' });
    await ekle('notlar', { projeId: a.id, tur: 'not', baslik: 'Sonradan', govde: '', etiketler: [] });

    const plan = await yedekCoz(veri);
    expect(plan.projeler[0].mevcut?.ad).toBe('Alfa yeni');
    expect(plan.projeler[0].sayilar.notlar).toBe(1);

    expect(await yedekUygula(plan)).toMatchObject({ atlanan: 1 });
    expect((await oku('projeler', a.id))?.ad).toBe('Alfa yeni');

    expect(await yedekUygula(await yedekCoz(veri), { [a.id]: 'kopya' })).toMatchObject({ kopyalanan: 1 });
    const projeler = await listele('projeler');
    const kopya = projeler.find((p) => p.ad === 'Alfa (kopya)')!;
    expect(kopya.id).not.toBe(a.id);
    const kopyaPromptlar = await listele('promptlar', kopya.id);
    expect(kopyaPromptlar).toHaveLength(2);
    const v2 = kopyaPromptlar.find((p) => p.surumNo === 2)!;
    expect(kopyaPromptlar.find((p) => p.id === v2.oncekiId)?.govde).toBe('v1');
    expect((await listele('notlar', a.id)).map((n) => n.baslik).sort()).toEqual(['Alfa fikri', 'Sonradan']);

    expect(await yedekUygula(await yedekCoz(veri), { [a.id]: 'uzerine' })).toMatchObject({ uzerineYazilan: 1 });
    expect((await oku('projeler', a.id))?.ad).toBe('Alfa');
    expect((await listele('notlar', a.id)).map((n) => n.baslik)).toEqual(['Alfa fikri']);
    expect((await listele('notlar', kopya.id))).toHaveLength(1); // kopya yerinde kalır
  });
});

describe('F11-T06 geri yükleme sırasında hata', () => {
  it('işlem geri alınır; hiçbir kayıt yazılmaz', async () => {
    await ornekProje('Alfa');
    const { veri } = await yedekOlustur();
    await temizProfil();
    const plan = await yedekCoz(veri);
    const asil = IDBObjectStore.prototype.add;
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (this: IDBObjectStore, ...a) {
      if (this.name === 'promptlar') throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return asil.apply(this, a as Parameters<typeof asil>);
    });
    const hata = await hataYakala(yedekUygula(plan));
    expect(hata.message).toMatch(/mevcut veri değişmedi/);
    vi.restoreAllMocks();
    expect(await listele('projeler')).toEqual([]);
    
  });
});

describe('F11-T07 ZIP güvenliği', () => {
  const manifestli = (ad: string) =>
    zipYaz([
      { ad: 'manifest.json', veri: new TextEncoder().encode('{}') },
      { ad, veri: new TextEncoder().encode('x') },
    ]);

  it.each(['../evil.txt', '/etc/passwd', 'bloblar/../../x', 'C:\\x', 'bloblar/abc'])('“%s” yolu reddedilir', async (ad) => {
    expect((await hataYakala(yedekCoz(manifestli(ad)))).message).toMatch(/beklenmeyen dosya yolu/);
  });

  it('bildirilen açılmış boyut sınırı aşarsa açılmadan reddedilir', async () => {
    const zip = zipYaz([{ ad: 'kayitlar.json', veri: new TextEncoder().encode('{}') }]);
    const v = new DataView(zip.buffer);
    const merkez = v.getUint32(zip.length - 22 + 16, true);
    v.setUint32(merkez + 24, 300 * 1024 * 1024, true);
    expect((await hataYakala(yedekCoz(zip))).message).toMatch(/250 MiB|izin verilenden büyük/);
  });

  it('CRC uyuşmazlığı yakalanır', async () => {
    const zip = zipYaz([{ ad: 'manifest.json', veri: new TextEncoder().encode('{}') }]);
    zip[30 + 'manifest.json'.length] = '['.charCodeAt(0);
    expect((await hataYakala(yedekCoz(zip))).message).toMatch(/CRC/);
  });

  it('zip yazıcı/okuyucu ve CRC-32 doğru', async () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const zip = zipYaz([{ ad: 'ğüşİ.txt', veri: new TextEncoder().encode('içerik') }]);
    const g = await zipOku(zip, { toplam: 100, giris: () => 100, ad: /.*/, enCokGiris: 5 });
    expect(new TextDecoder().decode(g.get('ğüşİ.txt'))).toBe('içerik');
  });

  it('DEFLATE ile sıkıştırılmış giriş de okunur', async () => {
    const metin = new TextEncoder().encode('tekrar '.repeat(200));
    const sikisik = new Uint8Array(
      await new Response(new Blob([metin]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()
    );
    const duz = zipYaz([{ ad: 'a.txt', veri: sikisik }]);
    const v = new DataView(duz.buffer);
    const merkez = v.getUint32(duz.length - 22 + 16, true);
    const crc = crc32(metin);
    for (const [k, y] of [[0, 8], [merkez, 10]] as const) v.setUint16(k + y, 8, true);
    v.setUint32(14, crc, true);
    v.setUint32(merkez + 16, crc, true);
    v.setUint32(22, metin.length, true);
    v.setUint32(merkez + 24, metin.length, true);
    const g = await zipOku(duz, { toplam: 1e6, giris: () => 1e6, ad: /.*/, enCokGiris: 5 });
    expect(new TextDecoder().decode(g.get('a.txt'))).toBe('tekrar '.repeat(200));
  });
});

describe('F11-T08 Drawnix round-trip', () => {
  it('nesne, tema ve görünüm korunur', async () => {
    const p = await ekle('projeler', { ad: 'T', aciklama: '', durum: 'aktif', etiketler: [] });
    await ekle('panolar', { projeId: p.id, ad: 'Tahta', motor: 'drawnix', icerik: TAHTA });
    const { veri } = await yedekOlustur();
    await temizProfil();
    await yedekUygula(await yedekCoz(veri));
    expect(((await hepsi()).panolar[0] as { icerik: unknown }).icerik).toEqual(TAHTA);
  });
});
