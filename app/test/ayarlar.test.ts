// Ayarlar: yedek hatırlatması hesabı, kayıtlı değerlerin doğrulanması ve kayıt sayıları.
import { describe, expect, it } from 'vitest';
import { ekle, guncelle, kayitSayilari } from '../src/cekirdek/komutlar';
import { acilisTercihi, gecikmeMetni, hatirlatmaGunu, yedekGecikmesi } from '../src/ayarlar/liste';

const simdi = new Date('2026-12-20T12:00:00.000Z');

describe('yedek hatırlatması', () => {
  it('süre dolmadıysa hatırlatmaz', () => {
    expect(yedekGecikmesi('2026-12-15T12:00:00.000Z', undefined, 7, simdi)).toBeNull();
  });
  it('süre dolunca geçen gün sayısını verir', () => {
    expect(yedekGecikmesi('2026-12-13T12:00:00.000Z', undefined, 7, simdi)).toBe(7);
    expect(yedekGecikmesi('2026-12-01T00:00:00.000Z', undefined, 14, simdi)).toBe(19);
  });
  it('hiç yedek yoksa ilk açılıştan sayar', () => {
    expect(yedekGecikmesi(undefined, '2026-12-10T12:00:00.000Z', 7, simdi)).toBe(10);
    expect(yedekGecikmesi(undefined, '2026-12-18T12:00:00.000Z', 7, simdi)).toBeNull();
  });
  it('kapalıysa ya da zaman bilinmiyorsa hatırlatmaz', () => {
    expect(yedekGecikmesi('2026-01-01T00:00:00.000Z', undefined, 0, simdi)).toBeNull();
    expect(yedekGecikmesi(undefined, undefined, 7, simdi)).toBeNull();
    expect(yedekGecikmesi('bozuk', undefined, 7, simdi)).toBeNull();
  });
  it('rozet metni', () => {
    expect(gecikmeMetni(9, false)).toBe('Son yedek 9 gün önce');
    expect(gecikmeMetni(9, true)).toBe('Henüz yedek alınmadı (9 gün)');
  });
});

describe('kayıtlı ayar değerleri', () => {
  it('tanınmayan değer varsayılana döner', () => {
    expect(hatirlatmaGunu(undefined)).toBe(7);
    expect(hatirlatmaGunu(3)).toBe(7);
    expect(hatirlatmaGunu('14')).toBe(7);
    expect(hatirlatmaGunu(0)).toBe(0);
    expect(hatirlatmaGunu(30)).toBe(30);
    expect(acilisTercihi(undefined)).toBe('son');
    expect(acilisTercihi('liste')).toBe('liste');
    expect(acilisTercihi('baska')).toBe('son');
  });
});

describe('kayıt sayıları', () => {
  it('türe göre sayar, çöptekiler dahil', async () => {
    const once = await kayitSayilari();
    const p = await ekle('projeler', { ad: 'Sayım', aciklama: '', durum: 'aktif', etiketler: [] });
    await ekle('panolar', { projeId: p.id, ad: 'Tahta', motor: 'drawnix', icerik: { children: [] } });
    const n = await ekle('notlar', { projeId: p.id, tur: 'not', baslik: 'a', govde: '', etiketler: [] });
    await guncelle('notlar', n.id, n.rev, { copte: true });
    const sonra = await kayitSayilari();
    expect(sonra.projeler - once.projeler).toBe(1);
    expect(sonra.panolar - once.panolar).toBe(1);
    expect(sonra.notlar - once.notlar).toBe(1);
    expect(sonra.bloblar).toBe(once.bloblar);
  });
});
