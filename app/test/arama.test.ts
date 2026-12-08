// Tüm projelerde ortak arama (U02) — saf yardımcılar. Ekran: scripts/arama_test.py.
import { describe, expect, it } from 'vitest';
import type { AramaVerisi } from '../src/arama/liste';
import { ara, dizinKur, parcaAl, turSayilari, vurgula, yeterliMi } from '../src/arama/liste';

const ortak = (id: string, zaman = '2026-12-01T00:00:00.000Z') => ({ id, olusturma: zaman, guncelleme: zaman, rev: 1 });

function veri(): AramaVerisi {
  return {
    projeler: [
      { ...ortak('pa'), ad: 'Minik Sofra', aciklama: 'Çocuk yemek uygulaması', durum: 'aktif', etiketler: ['mobil'] },
      { ...ortak('pb'), ad: 'Kese', aciklama: 'Bütçe defteri', durum: 'aktif', etiketler: [] },
      { ...ortak('pc'), ad: 'Eski iş', aciklama: 'Islak zemin', durum: 'arsiv', etiketler: [] },
    ],
    panolar: [
      {
        ...ortak('ta'),
        projeId: 'pa',
        ad: 'Akış',
        motor: 'drawnix',
        icerik: {
          children: [
            { id: 'kok1', type: 'mindmap', data: { topic: { children: [{ text: 'Giriş ekranı' }] } }, children: [{ id: 'alt1', data: { topic: { children: [{ text: 'Islak mendil' }] } }, children: [] }] },
          ],
        },
      },
    ],
    notlar: [
      { ...ortak('n1', '2026-12-03T00:00:00.000Z'), projeId: 'pa', tur: 'fikir', baslik: 'Renkler', govde: 'IŞIK tema için sarı', etiketler: [] },
      { ...ortak('n2'), projeId: 'pb', tur: 'not', baslik: 'Çöpteki', govde: 'ışık', etiketler: [], copte: true },
      { ...ortak('n3'), projeId: 'pc', tur: 'not', baslik: 'Arşivdeki ışık', govde: '', etiketler: [] },
    ],
    kararlar: [
      { ...ortak('k3'), projeId: 'pb', no: 3, baslik: 'Veri yerelde', baglam: '', karar: 'IndexedDB', etkiler: '', durum: 'kabul' },
      { ...ortak('k31'), projeId: 'pb', no: 31, baslik: 'Başka', baglam: '', karar: '', etkiler: '', durum: 'onerildi' },
    ],
    gorevler: [
      { ...ortak('g1'), projeId: 'pb', baslik: 'Yedek testi', aciklama: '', durum: 'yapilacak', asama: 'F11', kanit: 'ışık kanıtı', dosyaIdler: [], bitis: null },
    ],
    promptlar: [
      { ...ortak('pr1'), projeId: 'pa', baslik: 'Tarif', govde: 'eski ışık', notlar: '', surumNo: 1, oncekiId: null },
      { ...ortak('pr2'), projeId: 'pa', baslik: 'Tarif', govde: 'yeni metin', notlar: '', surumNo: 2, oncekiId: 'pr1' },
    ],
    yontemler: [],
    surumler: [{ ...ortak('s1'), projeId: 'pb', surum: '1.0.0', durum: 'yayinda', ozet: 'İlk yayın', commit: 'abc123' }],
    dosyalar: [{ ...ortak('d1'), projeId: 'pa', ad: 'logo-ışık.png', mime: 'image/png', boyut: 10, sha256: 'x' }],
  };
}

const dizin = dizinKur(veri());
const idler = (sorgu: string) => ara(dizin, sorgu).map((g) => `${g.tur}:${g.id}`);

describe('ortak arama dizini', () => {
  it('tüm bölümlerde, Türkçe katlamayla arar; çöp ve arşiv dışarıda', () => {
    expect(idler('ışık').sort()).toEqual(['dosyalar:d1', 'gorevler:g1', 'notlar:n1'].sort());
    expect(idler('IŞIK')).toEqual(idler('ışık'));
    expect(idler('işik')).toEqual(idler('ışık'));
  });

  it('prompt ve yöntemde yalnız son sürüm aranır', () => {
    expect(idler('eski')).toEqual([]);
    expect(idler('yeni metin')).toEqual(['promptlar:pr2']);
  });

  it('tahta adı ve zihin haritası düğümleri (alt düğüm dahil) bulunur, öğe adresi verilir', () => {
    expect(idler('akış')).toEqual(['panolar:ta']);
    const alt = ara(dizin, 'mendil');
    expect(alt.map((g) => g.adres)).toEqual(['#/p/pa/t/ta/o/alt1']);
    expect(alt[0].yer).toBe('Akış');
    expect(alt[0].baslik).toBe('Islak mendil');
  });

  it('karar numarası tam eşleşir; kelimeler farklı alanlarda olabilir', () => {
    expect(idler('K-3')).toEqual(['kararlar:k3']);
    expect(idler('veri indexeddb')).toEqual(['kararlar:k3']);
  });

  it('proje adı ve etiketiyle proje bulunur; projesi arşivdeki kayıt gelmez', () => {
    expect(idler('mobil')).toEqual(['projeler:pa']);
    expect(idler('ıslak')).toEqual(['panolar:ta/alt1']);
  });

  it('başlığında geçenler önce gelir; sayılar türe göre', () => {
    const d = dizinKur({ ...veri(), notlar: [
      { ...ortak('x1', '2026-12-05T00:00:00.000Z'), projeId: 'pa', tur: 'not', baslik: 'Başka', govde: 'tema', etiketler: [] },
      { ...ortak('x2', '2026-12-01T00:00:00.000Z'), projeId: 'pa', tur: 'not', baslik: 'Tema', govde: '', etiketler: [] },
    ] });
    const s = ara(d, 'tema');
    expect(s.map((g) => g.id)).toEqual(['x2', 'x1']);
    expect(turSayilari(s).notlar).toBe(2);
  });

  it('sonuçtan bölüme geçişte aktarım ve adresler', () => {
    const [k] = ara(dizin, 'k-3');
    expect(k.adres).toBe('#/p/pb/kararlar');
    expect(k.aktar).toBe(true);
    const [n] = ara(dizin, 'renkler');
    expect(n.adres).toBe('#/p/pa/notlar/n1');
    expect(n.aktar).toBe(false);
  });
});

describe('parça ve vurgu', () => {
  it('en az iki harf', () => {
    expect(yeterliMi(' a ')).toBe(false);
    expect(yeterliMi('ab')).toBe(true);
  });

  it('uzun metinde eşleşmenin çevresini keser', () => {
    const uzun = `${'a '.repeat(150)}hedef kelime ${'b '.repeat(150)}`;
    const p = parcaAl(uzun, ['hedef']);
    expect(p).toContain('hedef');
    expect(p.startsWith('…')).toBe(true);
    expect(p.endsWith('…')).toBe(true);
    expect(parcaAl('kısa metin', ['x'])).toBe('kısa metin');
  });

  it('büyük/küçük ve ı/i farkı gözetmeden vurgular', () => {
    expect(vurgula('IŞIK ve ışık', ['işik'])).toEqual([
      { metin: 'IŞIK', vurgu: true },
      { metin: ' ve ', vurgu: false },
      { metin: 'ışık', vurgu: true },
    ]);
    expect(vurgula('düz', [])).toEqual([{ metin: 'düz', vurgu: false }]);
  });
});

describe('tumKayitlar', () => {
  it('bütün projelerin kayıtlarını tek işlemde okur', async () => {
    const { ekle, tumKayitlar } = await import('../src/cekirdek/komutlar');
    const a = await ekle('projeler', { ad: 'A', aciklama: '', durum: 'aktif', etiketler: [] });
    const b = await ekle('projeler', { ad: 'B', aciklama: '', durum: 'aktif', etiketler: [] });
    await ekle('notlar', { projeId: a.id, tur: 'not', baslik: 'Bir', govde: '', etiketler: [] });
    await ekle('notlar', { projeId: b.id, tur: 'fikir', baslik: 'İki', govde: '', etiketler: [] });
    const v = await tumKayitlar(['notlar', 'kararlar']);
    expect(v.notlar.map((n) => n.baslik).sort()).toEqual(['Bir', 'İki']);
    expect(v.kararlar).toEqual([]);
  });
});
