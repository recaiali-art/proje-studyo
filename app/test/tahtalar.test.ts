// F4 çoklu tahta: saf yardımcılar ve tahtaların ayrı saklanması (F4-T05).
import { describe, expect, it } from 'vitest';
import { ekle, guncelle, listele, oku } from '../src/cekirdek/komutlar';
import type { Pano } from '../src/cekirdek/sema';
import { acilacakPano, yeniTahtaAdi } from '../src/tahta/liste';

const pano = (id: string): Pano => ({
  id,
  projeId: 'p',
  olusturma: '2026-12-04T00:00:00.000Z',
  guncelleme: '2026-12-04T00:00:00.000Z',
  rev: 1,
  ad: id,
  motor: 'drawnix',
  icerik: { children: [] },
});

describe('F4 tahta seçimi', () => {
  it('yeni tahta adı boştaki ilk numarayı alır', () => {
    expect(yeniTahtaAdi([])).toBe('Tahta');
    expect(yeniTahtaAdi(['Tahta'])).toBe('Tahta 2');
    expect(yeniTahtaAdi(['tahta', 'Tahta 2', 'Akış'])).toBe('Tahta 3');
  });

  it('adresteki, yoksa son açılan, yoksa ilk tahta açılır', () => {
    const [a, b, c] = [pano('a'), pano('b'), pano('c')];
    expect(acilacakPano([a, b, c], 'c', 'b')?.id).toBe('c');
    expect(acilacakPano([a, b, c], 'yok', 'b')?.id).toBe('b');
    expect(acilacakPano([a, b, c], null, 'silinmis')?.id).toBe('a');
  });
});

describe('F4-T05 iki tahta', () => {
  it('içerik ve görünüm ayrı saklanır; ad değişince içerik değişmez', async () => {
    const p = await ekle('projeler', { ad: 'P', aciklama: '', durum: 'aktif', etiketler: [] });
    const a = await ekle('panolar', { projeId: p.id, ad: 'Tahta', motor: 'drawnix', icerik: { children: [{ id: 'a1' }], viewport: { zoom: 1 } } });
    const b = await ekle('panolar', { projeId: p.id, ad: 'Tahta 2', motor: 'drawnix', icerik: { children: [{ id: 'b1' }, { id: 'b2' }], viewport: { zoom: 2 } } });
    await guncelle('panolar', b.id, b.rev, { ad: 'Akış' });
    expect((await oku('panolar', a.id))?.icerik).toEqual({ children: [{ id: 'a1' }], viewport: { zoom: 1 } });
    const b2 = await oku('panolar', b.id);
    expect(b2?.ad).toBe('Akış');
    expect(b2?.icerik.viewport).toEqual({ zoom: 2 });
    expect((await listele('panolar', p.id)).length).toBe(2);
  });
});
