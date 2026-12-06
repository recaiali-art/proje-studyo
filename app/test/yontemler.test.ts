// F7-T04 yöntem kartları: sürüm zinciri, ortak liste, kopyalama, yedek ve şablon.
// Ekran: scripts/yontemler_test.py.
import { describe, expect, it } from 'vitest';
import {
  ekle,
  gecmis,
  guncelle,
  listele,
  oku,
  promptZinciri,
  sha256Hesapla,
  sonSurumler,
  tumYontemler,
  yontemEkle,
  yontemSurumuEkle,
  yontemZinciriniSil,
} from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import { dogrula } from '../src/cekirdek/sema';
import { yedekCoz, yedekOlustur, yedekUygula } from '../src/cekirdek/yedek';
import { sablonKayitlari } from '../src/cekirdek/sablon';
import { devirBelgeleri } from '../src/devir/paket';
import { zipOku, zipYaz } from '../src/yedek/zip';
import { kopyaAlanlari, ortakYontemler, yontemMetni, yontemSuz } from '../src/yontemler/liste';

const proje = (ad = 'P') => ekle('projeler', { ad, aciklama: '', durum: 'aktif', etiketler: [] });
const alanlar = (adimlar: string, baslik = 'Küçük adımlarla PR', ek: Partial<{ kaynak: string; notlar: string; etiketler: string[] }> = {}) => ({
  baslik,
  adimlar,
  kaynak: ek.kaynak ?? '',
  notlar: ek.notlar ?? '',
  etiketler: ek.etiketler ?? [],
});
const hataAl = (is: Promise<unknown>) => is.then(() => null, (h: DepoHatasi) => h);

describe('F7-T04 yöntem sürüm zinciri', () => {
  it('yeni sürüm eskisini değiştirmez; kaynak ve not saklanır', async () => {
    const p = await proje();
    const v1 = await yontemEkle(p.id, alanlar('1. Dal aç', undefined, { kaynak: 'https://ornek.test/yontem', notlar: 'Her işte' }));
    const v2 = await yontemSurumuEkle(v1, alanlar('1. Dal aç\n2. PR aç', undefined, { kaynak: 'Kitap', notlar: 'Her işte' }));
    expect(v2.surumNo).toBe(2);
    expect(v2.oncekiId).toBe(v1.id);
    expect((await oku('yontemler', v1.id))?.kaynak).toBe('https://ornek.test/yontem');
    const hepsi = await listele('yontemler', p.id);
    expect(sonSurumler(hepsi).map((y) => y.id)).toEqual([v2.id]);
    expect(promptZinciri(hepsi, v2).map((y) => y.surumNo)).toEqual([2, 1]);
    expect((await gecmis(p.id)).map((o) => o.ozet)).toContain('Yöntem yeni sürüm: Küçük adımlarla PR v2');
  });

  it('sürüm doğrudan düzenlenemez; çöpteki karta sürüm eklenmez; eski sürümden sürüm çakışır', async () => {
    const p = await proje();
    const v1 = await yontemEkle(p.id, alanlar('A'));
    expect((await hataAl(guncelle('yontemler', v1.id, v1.rev, { adimlar: 'B' })))?.message).toMatch(/Yöntem sürümleri değiştirilmez/);
    await yontemSurumuEkle(v1, alanlar('B'));
    expect((await hataAl(yontemSurumuEkle(v1, alanlar('C'))))?.tur).toBe('cakisma');
    const tek = await yontemEkle(p.id, alanlar('X', 'Tek'));
    const cop = await guncelle('yontemler', tek.id, tek.rev, { copte: true });
    expect((await hataAl(yontemSurumuEkle(cop, alanlar('Y', 'Tek'))))?.message).toMatch(/Çöpteki yöntem/);
  });

  it('kalıcı silme yalnız çöpte ve tüm zinciri siler', async () => {
    const p = await proje();
    const v1 = await yontemEkle(p.id, alanlar('A'));
    const v2 = await yontemSurumuEkle(v1, alanlar('B'));
    expect((await hataAl(yontemZinciriniSil(v2)))?.message).toMatch(/Önce çöpe at/);
    const cop = await guncelle('yontemler', v2.id, v2.rev, { copte: true });
    expect(await yontemZinciriniSil(cop)).toBe(2);
    expect(await listele('yontemler', p.id)).toEqual([]);
  });

  it('şema bilinmeyen alanı ve fazla uzun kaynağı reddeder', () => {
    const temel = { id: crypto.randomUUID(), olusturma: '2026-12-06T00:00:00.000Z', guncelleme: '2026-12-06T00:00:00.000Z', rev: 1, projeId: crypto.randomUUID(), ...alanlar('A'), surumNo: 1, oncekiId: null };
    expect(dogrula('yontemler', temel)).toEqual([]);
    expect(dogrula('yontemler', { ...temel, kaynak: 'x'.repeat(2001) })[0]).toMatch(/^Kaynak/);
    expect(dogrula('yontemler', { ...temel, url: 'x' })).toContain('Bilinmeyen alan: url');
  });
});

describe('F7-T04 ortak liste ve kopyalama', () => {
  it('başka projelerin son sürümleri görünür; bu projede olan işaretlenir; kopya bağımsızdır', async () => {
    const a = await proje('Kese');
    const b = await proje('Sofra');
    const v1 = await yontemEkle(a.id, alanlar('1. Dal aç', 'Küçük PR', { etiketler: ['git'] }));
    await yontemSurumuEkle(v1, alanlar('1. Dal aç\n2. Test', 'Küçük PR', { etiketler: ['git'] }));
    const cop = await yontemEkle(a.id, alanlar('Z', 'Çöpteki'));
    await guncelle('yontemler', cop.id, cop.rev, { copte: true });

    const projeler = await listele('projeler');
    let liste = ortakYontemler(await tumYontemler(), projeler, b.id, '');
    expect(liste.map((o) => [o.yontem.baslik, o.yontem.surumNo, o.projeAdi, o.buProjedeVar])).toEqual([['Küçük PR', 2, 'Kese', false]]);
    expect(ortakYontemler(await tumYontemler(), projeler, b.id, 'GİT')).toHaveLength(1);
    expect(ortakYontemler(await tumYontemler(), projeler, b.id, 'yok-boyle')).toHaveLength(0);

    const kopya = await yontemEkle(b.id, kopyaAlanlari(liste[0].yontem, liste[0].projeAdi));
    expect(kopya).toMatchObject({ projeId: b.id, surumNo: 1, oncekiId: null, kaynak: '“Kese” projesinden', etiketler: ['git'] });
    liste = ortakYontemler(await tumYontemler(), projeler, b.id, '');
    expect(liste[0].buProjedeVar).toBe(true);

    await yontemSurumuEkle(kopya, alanlar('değişti', 'Küçük PR'));
    expect(sonSurumler(await listele('yontemler', a.id)).find((y) => !y.copte)?.adimlar).toBe('1. Dal aç\n2. Test');
  });

  it('kaynak doluysa korunur; arama, filtre ve kopyalanan metin', async () => {
    const p = await proje();
    const y = await yontemEkle(p.id, alanlar('- Ölç', 'Ölçüm', { kaynak: 'Ali', notlar: 'Yayından önce' }));
    expect(kopyaAlanlari(y, 'Başka').kaynak).toBe('Ali');
    const hepsi = await listele('yontemler', p.id);
    expect(yontemSuz(hepsi, 'yayından', 'etkin')).toHaveLength(1);
    expect(yontemSuz(hepsi, '', 'cop')).toHaveLength(0);
    expect(yontemMetni(y)).toBe('# Ölçüm\n\nKaynak: Ali\n\n- Ölç\n\nKullanım notu: Yayından önce');
  });
});

describe('F7-T04 yedek, şablon ve devir', () => {
  it('yedekte yöntemler ve zinciri korunur; kopyada önceki sürüm yeni kimliğe bağlanır', async () => {
    const a = await proje('Alfa');
    const v1 = await yontemEkle(a.id, alanlar('v1'));
    await yontemSurumuEkle(v1, alanlar('v2'));
    const { veri, manifest } = await yedekOlustur();
    expect(manifest.sayilar.yontemler).toBe(2);
    expect(await yedekUygula(await yedekCoz(veri), { [a.id]: 'kopya' })).toMatchObject({ kopyalanan: 1 });
    const kopya = (await listele('projeler')).find((p) => p.ad === 'Alfa (kopya)')!;
    const ky = await listele('yontemler', kopya.id);
    const k2 = ky.find((y) => y.surumNo === 2)!;
    expect(ky.find((y) => y.id === k2.oncekiId)?.adimlar).toBe('v1');
  });

  it('yöntemsiz eski yedek (biçim 2) açılır', async () => {
    const a = await proje('Eski');
    await yontemEkle(a.id, alanlar('A'));
    const { veri } = await yedekOlustur();
    const girisler = await zipOku(veri, { toplam: 1e8, giris: () => 1e8, ad: /.*/, enCokGiris: 1000 });
    const k = JSON.parse(new TextDecoder().decode(girisler.get('kayitlar.json')));
    delete k.yontemler;
    const kb = new TextEncoder().encode(JSON.stringify(k));
    const m = JSON.parse(new TextDecoder().decode(girisler.get('manifest.json')));
    m.schemaVersion = 2;
    m.girisler = [{ ad: 'kayitlar.json', sha256: await sha256Hesapla(kb.buffer as ArrayBuffer), boyut: kb.length }];
    const eski = zipYaz([
      { ad: 'manifest.json', veri: new TextEncoder().encode(JSON.stringify(m)) },
      { ad: 'kayitlar.json', veri: kb },
    ]);
    const plan = await yedekCoz(eski);
    expect(plan.kayitlar.yontemler).toEqual([]);
  });

  it('şablondan projede yöntemler son sürüm v1 olarak gelir; devir paketinde yontemler.md var', async () => {
    const p = await proje('Şablon');
    const v1 = await yontemEkle(p.id, alanlar('v1', 'Akış', { kaynak: 'Kitap', notlar: 'Not' }));
    const v2 = await yontemSurumuEkle(v1, alanlar('v2', 'Akış', { kaynak: 'Kitap', notlar: 'Not' }));
    const kaynak = { panolar: [], kararlar: [], promptlar: [], yontemler: [v1, v2], gorevler: [], notlar: [], dosyalar: [] };
    const kayitlar = sablonKayitlari(kaynak, { ad: 'Yeni', aciklama: '', etiketler: [] }, ['yontemler']);
    const y = kayitlar.filter((k) => k.tur === 'yontemler');
    expect(y).toHaveLength(1);
    expect(y[0].alanlar).toMatchObject({ adimlar: 'v2', surumNo: 1, oncekiId: null, kaynak: 'Kitap' });

    const belgeler = devirBelgeleri(
      { proje: p, panolar: [], notlar: [], kararlar: [], gorevler: [], promptlar: [], yontemler: [v1, v2], surumler: [], dosyalar: [] },
      new Map(),
      '2026-12-06T00:00:00.000Z'
    );
    const md = belgeler.find((b) => b.ad === 'yontemler.md')!.metin;
    expect(md).toContain('## Akış (sürüm 2)');
    expect(md).toContain('**Kaynak:**\n\nKitap');
    expect(md).toContain('**Kullanım notu:**\n\nNot');
    expect(md).not.toContain('v1');
  });
});
