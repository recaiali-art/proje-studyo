// F5 fikir ve not testleri (çekirdek + saf yardımcılar). Ekran: scripts/notlar_test.py.
import { describe, expect, it } from 'vitest';
import { ekle, gecmis, guncelle, kaliciSil, listele, oku } from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import type { Not } from '../src/cekirdek/sema';
import { notSayilari, notSuz } from '../src/notlar/liste';

const proje = () => ekle('projeler', { ad: 'P', aciklama: '', durum: 'aktif', etiketler: [] });
const not = (projeId: string, baslik: string, tur: 'fikir' | 'not' = 'fikir', govde = '') =>
  ekle('notlar', { projeId, tur, baslik, govde, etiketler: [] });

describe('F5 fikir ve notlar — çekirdek', () => {
  it('not çöpe atılır, geri alınır; geçmiş Türkçe yazılır', async () => {
    const p = await proje();
    const n = await not(p.id, 'Menü fikri');
    const cop = await guncelle('notlar', n.id, n.rev, { copte: true });
    expect(cop.copte).toBe(true);
    const geri = await guncelle('notlar', n.id, cop.rev, { copte: false });
    expect(geri.copte).toBe(false);
    const ozetler = (await gecmis(p.id)).map((o) => o.ozet);
    expect(ozetler).toContain('Not çöpe atıldı: Menü fikri');
    expect(ozetler).toContain('Not çöpten çıkarıldı: Menü fikri');
  });

  it('çöpte olmayan not kalıcı silinmez', async () => {
    const p = await proje();
    const n = await not(p.id, 'Kalacak');
    const hata = await kaliciSil('notlar', n.id, n.rev).catch((h: DepoHatasi) => h);
    expect((hata as DepoHatasi).tur).toBe('dogrulama');
    expect(await oku('notlar', n.id)).toBeDefined();
  });

  it('çöpteki not kalıcı silinir, eski rev ile silinmez', async () => {
    const p = await proje();
    const n = await not(p.id, 'Gidecek');
    const cop = await guncelle('notlar', n.id, n.rev, { copte: true });
    const eski = await kaliciSil('notlar', n.id, n.rev).catch((h: DepoHatasi) => h);
    expect((eski as DepoHatasi).tur).toBe('cakisma');
    await kaliciSil('notlar', n.id, cop.rev);
    expect(await oku('notlar', n.id)).toBeUndefined();
    // Aynı milisaniyedeki olayların sırası belirsiz; sıraya değil varlığa bakılır.
    expect((await gecmis(p.id)).find((o) => o.komut === 'sil')).toMatchObject({
      ozet: 'Not kalıcı olarak silindi: Gidecek',
      kayitId: n.id,
    });
  });

  it('fikir nota çevrilir; çöp alanı yalnız evet/hayır olabilir', async () => {
    const p = await proje();
    const n = await not(p.id, 'Çevrilecek');
    expect((await guncelle('notlar', n.id, n.rev, { tur: 'not' })).tur).toBe('not');
    const hata = await guncelle('notlar', n.id, n.rev + 1, { copte: 'evet' as never }).catch((h: DepoHatasi) => h);
    expect((hata as DepoHatasi).message).toMatch(/Çöp kutusunda: evet\/hayır olmalı/);
  });

  it('notlar proje bazında ayrılır', async () => {
    const a = await proje();
    const b = await proje();
    await not(a.id, 'A notu');
    await not(b.id, 'B notu');
    expect((await listele('notlar', b.id)).map((n) => n.baslik)).toEqual(['B notu']);
  });
});

describe('F5 arama ve filtre', () => {
  const n = (baslik: string, ek: Partial<Not> = {}): Not => ({
    id: crypto.randomUUID(),
    olusturma: '2026-12-01T00:00:00.000Z',
    guncelleme: '2026-12-01T00:00:00.000Z',
    rev: 1,
    projeId: crypto.randomUUID(),
    tur: 'fikir',
    baslik,
    govde: '',
    etiketler: [],
    ...ek,
  });
  const liste = [
    n('Çorba tarifi', { govde: 'Mercimek ÇORBASI', guncelleme: '2026-12-03T00:00:00.000Z' }),
    n('Renk paleti', { tur: 'not', etiketler: ['Tasarım'], guncelleme: '2026-12-02T00:00:00.000Z' }),
    n('Eski fikir', { copte: true }),
  ];

  it('metin ve etikette Türkçe harf duyarsız arar; çöp ayrı', () => {
    expect(notSuz(liste, 'çorbası', 'tumu').map((x) => x.baslik)).toEqual(['Çorba tarifi']);
    expect(notSuz(liste, 'TASARIM', 'tumu').map((x) => x.baslik)).toEqual(['Renk paleti']);
    expect(notSuz(liste, '', 'tumu').map((x) => x.baslik)).toEqual(['Çorba tarifi', 'Renk paleti']);
    expect(notSuz(liste, '', 'not').map((x) => x.baslik)).toEqual(['Renk paleti']);
    expect(notSuz(liste, '', 'cop').map((x) => x.baslik)).toEqual(['Eski fikir']);
    expect(notSuz(liste, 'eski', 'tumu')).toEqual([]);
  });

  it('filtre sayıları', () => {
    expect(notSayilari(liste)).toEqual({ tumu: 2, fikir: 1, not: 1, cop: 1 });
  });
});
