// F7 sürümlü prompt testleri (çekirdek + saf yardımcılar). Ekran: scripts/promptlar_test.py.
import { describe, expect, it } from 'vitest';
import {
  ekle,
  gecmis,
  guncelle,
  listele,
  oku,
  promptEkle,
  promptSurumuEkle,
  promptZinciri,
  promptZinciriniSil,
  sonSurumler,
} from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import { degerAnahtari, degiskenler, doldur, eksikDegiskenler, kayitliDegerler, promptSuz } from '../src/promptlar/liste';

const proje = () => ekle('projeler', { ad: 'P', aciklama: '', durum: 'aktif', etiketler: [] });
const metin = (govde: string, baslik = 'Tarif') => ({ baslik, govde, notlar: '' });
const hataAl = (is: Promise<unknown>) => is.then(() => null, (h: DepoHatasi) => h);

describe('F7 sürüm zinciri', () => {
  it('yeni sürüm eskisini değiştirmez; zincir ve son sürüm doğru', async () => {
    const p = await proje();
    const v1 = await promptEkle(p.id, metin('Bir tarif yaz.'));
    const v2 = await promptSurumuEkle(v1, metin('Kısa bir tarif yaz.'));
    const v3 = await promptSurumuEkle(v2, metin('Kısa, çocuklara uygun bir tarif yaz.'));
    expect([v1.surumNo, v2.surumNo, v3.surumNo]).toEqual([1, 2, 3]);
    expect(v3.oncekiId).toBe(v2.id);
    expect((await oku('promptlar', v1.id))?.govde).toBe('Bir tarif yaz.');
    const hepsi = await listele('promptlar', p.id);
    expect(sonSurumler(hepsi).map((x) => x.id)).toEqual([v3.id]);
    expect(promptZinciri(hepsi, v3).map((x) => x.surumNo)).toEqual([3, 2, 1]);
    expect((await gecmis(p.id)).map((o) => o.ozet)).toContain('Prompt yeni sürüm: Tarif v3');
  });

  it('eski sürüm doğrudan düzenlenemez; yalnız çöp alanı değişir', async () => {
    const p = await proje();
    const v1 = await promptEkle(p.id, metin('A'));
    const hata = await hataAl(guncelle('promptlar', v1.id, v1.rev, { govde: 'B' }));
    expect(hata?.message).toMatch(/değiştirilmez/);
    expect((await guncelle('promptlar', v1.id, v1.rev, { copte: true })).copte).toBe(true);
  });

  it('iki sekme aynı sürümden yeni sürüm açarsa ikincisi çakışma alır (dal yok)', async () => {
    const p = await proje();
    const v1 = await promptEkle(p.id, metin('A'));
    await promptSurumuEkle(v1, metin('B'));
    const hata = await hataAl(promptSurumuEkle(v1, metin('C')));
    expect(hata?.tur).toBe('cakisma');
    expect(sonSurumler(await listele('promptlar', p.id))).toHaveLength(1);
  });

  it('çöpteki prompta sürüm eklenmez; zincir hepsiyle kalıcı silinir, diğer prompt kalır', async () => {
    const p = await proje();
    const v1 = await promptEkle(p.id, metin('A'));
    const v2 = await promptSurumuEkle(v1, metin('B'));
    const baska = await promptEkle(p.id, metin('Başka', 'Diğer'));
    expect((await hataAl(promptZinciriniSil(v2)))?.tur).toBe('dogrulama');
    const cop = await guncelle('promptlar', v2.id, v2.rev, { copte: true });
    expect((await hataAl(promptSurumuEkle(cop, metin('C'))))?.tur).toBe('dogrulama');
    expect(await promptZinciriniSil(cop)).toBe(2);
    expect((await listele('promptlar', p.id)).map((x) => x.id)).toEqual([baska.id]);
  });

  it('boş başlık reddedilir', async () => {
    const p = await proje();
    const hata = await hataAl(promptEkle(p.id, metin('A', ' ')));
    expect(hata?.message).toBe('Prompt kaydedilemedi: Başlık: boş olamaz');
  });
});

describe('F7 arama ve değişkenler', () => {
  it('yalnız son sürümler; çöp ayrı; arama metin ve notta', async () => {
    const p = await proje();
    const v1 = await promptEkle(p.id, metin('Eski metin', 'Menü'));
    await promptSurumuEkle(v1, { baslik: 'Menü', govde: 'Yeni METİN', notlar: 'Kese için denendi' });
    const ikinci = await promptEkle(p.id, metin('Logo çiz', 'Logo'));
    await guncelle('promptlar', ikinci.id, ikinci.rev, { copte: true });
    const hepsi = await listele('promptlar', p.id);
    expect(promptSuz(hepsi, '', 'etkin').map((x) => [x.baslik, x.surumNo])).toEqual([['Menü', 2]]);
    expect(promptSuz(hepsi, 'eski', 'etkin')).toEqual([]);
    expect(promptSuz(hepsi, 'yeni metin', 'etkin')).toHaveLength(1);
    expect(promptSuz(hepsi, 'kese', 'etkin')).toHaveLength(1);
    expect(promptSuz(hepsi, '', 'cop').map((x) => x.baslik)).toEqual(['Logo']);
  });

  it('{{değişken}} adları sırayla ve tekrarsız', () => {
    expect(degiskenler('{{yemek}} için {{ kişi sayısı }} kişilik, {{yemek}} tarifi. {tek}')).toEqual([
      'yemek',
      'kişi sayısı',
    ]);
    expect(degiskenler('değişken yok')).toEqual([]);
  });
});

describe('F7-T02 değişken doldurma', () => {
  const sablon = '{{yemek}} için {{ kişi }} kişilik {{yemek}} tarifi. {{constructor}}';
  it('değerleri koyar, boş değişkeni bırakır', () => {
    expect(doldur(sablon, { yemek: 'Çorba', kişi: '4', constructor: 'x' })).toBe('Çorba için 4 kişilik Çorba tarifi. x');
    expect(doldur(sablon, { yemek: 'Çorba', kişi: '  ' })).toBe('Çorba için {{ kişi }} kişilik Çorba tarifi. {{constructor}}');
    expect(doldur('{{a}}', { a: '$& $1 $$' })).toBe('$& $1 $$');
  });
  it('eksik değişkenleri sırasıyla verir; nesnenin kendi olmayan alanını değer saymaz', () => {
    expect(eksikDegiskenler(sablon, { yemek: 'Çorba' })).toEqual(['kişi', 'constructor']);
    expect(eksikDegiskenler(sablon, { yemek: 'a', kişi: 'b', constructor: 'c' })).toEqual([]);
    expect(eksikDegiskenler('değişken yok', {})).toEqual([]);
  });
  it('kayıtlı değerler yalnız metin alanlarını alır', () => {
    expect(kayitliDegerler({ a: 'x', b: 3, c: null })).toEqual({ a: 'x' });
    expect(kayitliDegerler(['a'])).toEqual({});
    expect(kayitliDegerler(undefined)).toEqual({});
    expect(degerAnahtari('p1')).toBe('promptDegerleri:p1');
  });
});
