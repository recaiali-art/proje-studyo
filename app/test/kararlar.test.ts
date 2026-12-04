// F9 karar kaydı testleri (çekirdek + saf yardımcılar). Ekran: scripts/kararlar_test.py.
import { describe, expect, it } from 'vitest';
import { ekle, gecmis, guncelle, kaliciSil, kararEkle, listele } from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import type { Karar } from '../src/cekirdek/sema';
import { kararSayilari, kararSuz } from '../src/kararlar/liste';

const proje = () => ekle('projeler', { ad: 'P', aciklama: '', durum: 'aktif', etiketler: [] });
const karar = (projeId: string, baslik: string, durum: Karar['durum'] = 'onerildi') =>
  kararEkle({ projeId, baslik, baglam: '', karar: '', etkiler: '', durum });

describe('F9 karar numarası', () => {
  it('her projede K-1den başlar ve artar; geçmişe numarasıyla yazılır', async () => {
    const a = await proje();
    const b = await proje();
    expect((await karar(a.id, 'Bir')).no).toBe(1);
    expect((await karar(a.id, 'İki')).no).toBe(2);
    expect((await karar(b.id, 'Başka')).no).toBe(1);
    expect((await gecmis(a.id)).map((o) => o.ozet)).toContain('Karar eklendi: K-2 İki');
  });

  it('çöpteki karar numarasını korur; yeni karar onu atlar', async () => {
    const p = await proje();
    const k1 = await karar(p.id, 'Bir');
    await guncelle('kararlar', k1.id, k1.rev, { copte: true });
    expect((await karar(p.id, 'İki')).no).toBe(2);
  });

  it('kalıcı silme yalnız çöpten; olmayan projeye karar eklenmez', async () => {
    const p = await proje();
    const k = await karar(p.id, 'Bir');
    await expect(kaliciSil('kararlar', k.id, k.rev)).rejects.toBeInstanceOf(DepoHatasi);
    const cop = await guncelle('kararlar', k.id, k.rev, { copte: true });
    await kaliciSil('kararlar', k.id, cop.rev);
    expect(await listele('kararlar', p.id)).toEqual([]);
    const hata = await karar(crypto.randomUUID(), 'Sahipsiz').catch((h: DepoHatasi) => h);
    expect((hata as DepoHatasi).tur).toBe('bulunamadi');
  });

  it('boş başlık reddedilir, hiçbir şey yazılmaz', async () => {
    const p = await proje();
    const hata = await karar(p.id, ' ').catch((h: DepoHatasi) => h);
    expect((hata as DepoHatasi).message).toBe('Karar kaydedilemedi: Başlık: boş olamaz');
    expect(await listele('kararlar', p.id)).toEqual([]);
  });
});

describe('F9 arama ve filtre', () => {
  const k = (no: number, baslik: string, ek: Partial<Karar> = {}): Karar => ({
    id: crypto.randomUUID(),
    olusturma: '2026-12-01T00:00:00.000Z',
    guncelleme: '2026-12-01T00:00:00.000Z',
    rev: 1,
    projeId: crypto.randomUUID(),
    no,
    baslik,
    baglam: '',
    karar: '',
    etkiler: '',
    durum: 'onerildi',
    ...ek,
  });
  const liste = [
    k(1, 'Veritabanı', { durum: 'kabul', karar: 'IndexedDB kullanılır' }),
    k(2, 'Renk', { durum: 'red' }),
    k(12, 'Yazı tipi', { etkiler: 'Uzak FONT yok' }),
    k(3, 'Eski', { copte: true }),
  ];

  it('numara tam eşleşir; metin Türkçe harf duyarsız; en yeni numara başta', () => {
    expect(kararSuz(liste, 'K-1', 'tumu').map((x) => x.no)).toEqual([1]);
    expect(kararSuz(liste, 'k-12', 'tumu').map((x) => x.no)).toEqual([12]);
    expect(kararSuz(liste, 'indexeddb', 'tumu').map((x) => x.no)).toEqual([1]);
    expect(kararSuz(liste, 'font', 'tumu').map((x) => x.no)).toEqual([12]);
    expect(kararSuz(liste, '', 'tumu').map((x) => x.no)).toEqual([12, 2, 1]);
    expect(kararSuz(liste, '', 'kabul').map((x) => x.no)).toEqual([1]);
    expect(kararSuz(liste, '', 'cop').map((x) => x.no)).toEqual([3]);
  });

  it('filtre sayıları', () => {
    expect(kararSayilari(liste)).toEqual({ tumu: 3, onerildi: 1, kabul: 1, red: 1, 'yerine-gecti': 0, cop: 1 });
  });
});
