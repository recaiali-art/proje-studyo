// F3 proje listesi testleri (çekirdek + saf yardımcılar). Ekran davranışı
// gerçek tarayıcıda scripts/projeler_test.py ile denenir.
import { describe, expect, it } from 'vitest';
import {
  ayarOku,
  ayarYaz,
  ekle,
  gecmis,
  guncelle,
  listele,
  oku,
  projeEtkisi,
  projeyiKaliciSil,
  topluEkle,
} from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import type { Proje } from '../src/cekirdek/sema';
import { baslikBol, etiketCoz, projeSuz } from '../src/projeler/liste';

async function projeVeTahta(ad: string) {
  const projeId = crypto.randomUUID();
  await topluEkle([
    { tur: 'projeler', id: projeId, alanlar: { ad, aciklama: '', durum: 'aktif', etiketler: [] } },
    { tur: 'panolar', alanlar: { projeId, ad: 'Tahta', motor: 'drawnix', icerik: { children: [{ id: ad }] } } },
  ]);
  return (await oku('projeler', projeId))!;
}

describe('F3-T01 iki proje, ayrı kayıtlar', () => {
  it('her projenin tahtası ve notları yalnız kendinde', async () => {
    const a = await projeVeTahta('Minik deneme');
    const b = await projeVeTahta('Kese deneme');
    await ekle('notlar', { projeId: a.id, tur: 'fikir', baslik: 'A', govde: '', etiketler: [] });
    expect((await listele('panolar', a.id)).map((p) => p.icerik.children)).toEqual([[{ id: 'Minik deneme' }]]);
    expect((await listele('panolar', b.id)).map((p) => p.icerik.children)).toEqual([[{ id: 'Kese deneme' }]]);
    expect(await projeEtkisi(a.id)).toMatchObject({ panolar: 1, notlar: 1, kararlar: 0 });
    expect(await projeEtkisi(b.id)).toMatchObject({ panolar: 1, notlar: 0 });
  });
});

describe('F3-T02 başlık değiştir ve filtrele', () => {
  const p = (ad: string, ek: Partial<Proje> = {}): Proje => ({
    id: crypto.randomUUID(),
    olusturma: '2026-12-01T00:00:00.000Z',
    guncelleme: '2026-12-01T00:00:00.000Z',
    rev: 1,
    ad,
    aciklama: '',
    durum: 'aktif',
    etiketler: [],
    ...ek,
  });

  it('yeni başlık aranabilir; Türkçe büyük/küçük harf duyarsız', async () => {
    const proje = await projeVeTahta('Eski ad');
    const yeni = await guncelle('projeler', proje.id, proje.rev, { ad: 'İnce Ayar' });
    const hepsi = await listele('projeler');
    expect(projeSuz(hepsi, 'ince', 'etkin').map((x) => x.id)).toEqual([yeni.id]);
    expect(projeSuz(hepsi, 'İNCE AYAR', 'etkin')).toHaveLength(1);
    expect(projeSuz(hepsi, 'eski', 'etkin')).toHaveLength(0);
  });

  it('açıklama ve etiket de aranır; görünüm arşivi ayırır; en yeni başta', () => {
    const liste = [
      p('Bir', { aciklama: 'yemek tarifleri', guncelleme: '2026-12-02T00:00:00.000Z' }),
      p('İki', { etiketler: ['Mobil'], guncelleme: '2026-12-03T00:00:00.000Z' }),
      p('Üç', { durum: 'arsiv' }),
    ];
    expect(projeSuz(liste, 'tarif', 'etkin').map((x) => x.ad)).toEqual(['Bir']);
    expect(projeSuz(liste, 'mobil', 'etkin').map((x) => x.ad)).toEqual(['İki']);
    expect(projeSuz(liste, '', 'etkin').map((x) => x.ad)).toEqual(['İki', 'Bir']);
    expect(projeSuz(liste, '', 'arsiv').map((x) => x.ad)).toEqual(['Üç']);
    expect(projeSuz(liste, '', 'tumu')).toHaveLength(3);
  });

  it('etiket metni ayrıştırılır, başlık iki kalınlığa bölünür', () => {
    expect(etiketCoz(' web, Mobil ,WEB,, ')).toEqual(['web', 'Mobil']);
    expect(baslikBol('Minik Sofra uygulaması')).toEqual(['Minik', 'Sofra uygulaması']);
    expect(baslikBol('Kese')).toEqual(['Kese', '']);
  });
});

describe('F3-T03 arşivle ve geri al', () => {
  it('veri ve ilişkiler korunur', async () => {
    const proje = await projeVeTahta('Arşivlik');
    await ekle('kararlar', { projeId: proje.id, no: 1, baslik: 'K', baglam: '', karar: '', etkiler: '', durum: 'kabul' });
    const arsiv = await guncelle('projeler', proje.id, proje.rev, { durum: 'arsiv' });
    const geri = await guncelle('projeler', proje.id, arsiv.rev, { durum: 'aktif' });
    expect(geri.rev).toBe(proje.rev + 2);
    expect(await projeEtkisi(proje.id)).toMatchObject({ panolar: 1, kararlar: 1 });
    expect((await listele('panolar', proje.id))[0].icerik.children).toEqual([{ id: 'Arşivlik' }]);
  });
});

describe('F3-T04 kalıcı silme', () => {
  it('arşivde olmayan proje silinmez', async () => {
    const proje = await projeVeTahta('Etkin');
    await expect(projeyiKaliciSil(proje.id, proje.rev)).rejects.toBeInstanceOf(DepoHatasi);
    expect(await oku('projeler', proje.id)).toBeDefined();
  });

  it('eski rev ile silinmez (başka sekmede değişmiş)', async () => {
    const proje = await projeVeTahta('Sekmeli');
    const arsiv = await guncelle('projeler', proje.id, proje.rev, { durum: 'arsiv' });
    await guncelle('projeler', proje.id, arsiv.rev, { aciklama: 'değişti' });
    const hata = await projeyiKaliciSil(proje.id, arsiv.rev).catch((h: DepoHatasi) => h);
    expect((hata as DepoHatasi).tur).toBe('cakisma');
    expect(await projeEtkisi(proje.id)).toMatchObject({ panolar: 1 });
  });

  it('arşivdeki proje bağlı her şeyle silinir; diğer proje etkilenmez', async () => {
    const sil = await projeVeTahta('Silinecek');
    const kal = await projeVeTahta('Kalacak');
    await ekle('notlar', { projeId: sil.id, tur: 'not', baslik: 'N', govde: '', etiketler: [] });
    const arsiv = await guncelle('projeler', sil.id, sil.rev, { durum: 'arsiv' });
    await projeyiKaliciSil(sil.id, arsiv.rev);
    expect(await oku('projeler', sil.id)).toBeUndefined();
    expect(Object.values(await projeEtkisi(sil.id)).every((n) => n === 0)).toBe(true);
    expect(await gecmis(sil.id)).toEqual([]);
    expect(await projeEtkisi(kal.id)).toMatchObject({ panolar: 1 });
    expect((await gecmis(kal.id)).length).toBeGreaterThan(0);
  });
});

describe('ayarlar', () => {
  it('son açılan proje saklanır', async () => {
    expect(await ayarOku('sonProje')).toBeUndefined();
    await ayarYaz('sonProje', 'abc');
    expect(await ayarOku<string>('sonProje')).toBe('abc');
  });
});
