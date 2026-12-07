// F4-T06 düğümü nota bağlama: bağın tahta içeriğinde okunması ve yedek kopyasında yenilenmesi.
// Ekran: scripts/notbagi_test.py.
import { describe, expect, it } from 'vitest';
import { ekle, listele } from '../src/cekirdek/komutlar';
import type { Pano } from '../src/cekirdek/sema';
import { yedekCoz, yedekOlustur, yedekUygula } from '../src/cekirdek/yedek';
import { NOT_ALANI, notBaglari, notBaglariniYenile, notluOgeIdleri, ogeMetni } from '../src/tahta/liste';

const pano = (id: string, children: unknown[], copte = false): Pano => ({
  id,
  projeId: 'p',
  olusturma: '2026-12-06T00:00:00.000Z',
  guncelleme: '2026-12-06T00:00:00.000Z',
  rev: 1,
  ad: `Tahta ${id}`,
  motor: 'drawnix',
  icerik: { children },
  ...(copte ? { copte: true } : {}),
});

// Drawnix'in sakladığı biçime yakın: geometri metni Slate düğümü, zihin haritası data.topic.
const KUTU = { id: 'kutu', type: 'geometry', text: { children: [{ text: 'Giriş ' }, { text: 'ekranı' }] }, [NOT_ALANI]: 'n1' };
const ZIHIN = {
  id: 'kok',
  type: 'mind',
  data: { topic: { children: [{ text: 'Ana konu' }] } },
  children: [
    { id: 'dal1', data: { topic: { children: [{ text: 'Dal  bir' }] } }, children: [], [NOT_ALANI]: 'n2' },
    { id: 'dal2', data: { topic: { children: [{ text: 'Dal iki' }] } }, children: [], [NOT_ALANI]: 'n1' },
  ],
};

describe('F4-T06 öğe metni', () => {
  it('geometri ve zihin haritası düğümünün metnini verir, alt düğümleri katmaz', () => {
    expect(ogeMetni(KUTU)).toBe('Giriş ekranı');
    expect(ogeMetni(ZIHIN)).toBe('Ana konu');
    expect(ogeMetni(ZIHIN.children[0])).toBe('Dal bir');
    expect(ogeMetni({ id: 'ok', type: 'arrow-line' })).toBe('');
    expect(ogeMetni(null)).toBe('');
  });
});

describe('F4-T06 not bağları', () => {
  it('alt düğümler dahil bağları nota göre toplar, çöpteki tahtayı atlar', () => {
    const baglar = notBaglari([pano('a', [KUTU, ZIHIN]), pano('b', [{ ...KUTU, id: 'cop' }], true)]);
    expect(baglar.get('n1')).toEqual([
      { panoId: 'a', panoAd: 'Tahta a', ogeId: 'kutu', ogeMetni: 'Giriş ekranı' },
      { panoId: 'a', panoAd: 'Tahta a', ogeId: 'dal2', ogeMetni: 'Dal iki' },
    ]);
    expect(baglar.get('n2')?.map((b) => b.ogeId)).toEqual(['dal1']);
    expect(baglar.size).toBe(2);
  });

  it('kimlik yenilemede yalnız haritadaki bağları değiştirir, aslını bozmaz', () => {
    const icerik = { children: [KUTU, ZIHIN], viewport: { zoom: 1 } };
    const yeni = notBaglariniYenile(icerik, new Map([['n1', 'x1']]));
    expect(yeni).not.toBe(icerik);
    expect(KUTU[NOT_ALANI]).toBe('n1');
    const baglar = notBaglari([{ ...pano('a', []), icerik: yeni }]);
    expect(baglar.get('x1')?.map((b) => b.ogeId)).toEqual(['kutu', 'dal2']);
    expect(baglar.get('n2')?.map((b) => b.ogeId)).toEqual(['dal1']);
    expect(yeni.viewport).toEqual({ zoom: 1 });
  });
});

describe('F4-T06 yedek', () => {
  it('kopya olarak geri yüklenen projede bağ kopyadaki nota gider', async () => {
    const p = await ekle('projeler', { ad: 'Bağlı', aciklama: '', durum: 'aktif', etiketler: [] });
    const n = await ekle('notlar', { projeId: p.id, tur: 'not', baslik: 'Giriş notu', govde: '', etiketler: [] });
    await ekle('panolar', { projeId: p.id, ad: 'Tahta', motor: 'drawnix', icerik: { children: [{ ...KUTU, [NOT_ALANI]: n.id }] } });
    const { veri } = await yedekOlustur();

    await yedekUygula(await yedekCoz(veri), { [p.id]: 'kopya' });
    const kopya = (await listele('projeler')).find((k) => k.ad === 'Bağlı (kopya)')!;
    const [kopyaNot] = await listele('notlar', kopya.id);
    expect(kopyaNot.id).not.toBe(n.id);
    const baglar = notBaglari(await listele('panolar', kopya.id));
    expect([...baglar.keys()]).toEqual([kopyaNot.id]);
    // Asıl proje kendi notuna bağlı kalır.
    expect([...notBaglari(await listele('panolar', p.id)).keys()]).toEqual([n.id]);
  });

  it('nota bağlı öğelerin kimliklerini zihin haritası alt düğümleriyle birlikte bulur (not simgeleri)', () => {
    expect(notluOgeIdleri([KUTU, ZIHIN])).toEqual(['kutu', 'dal1', 'dal2']);
    expect(notluOgeIdleri([{ id: 'x', type: 'geometry' }])).toEqual([]);
    expect(notluOgeIdleri(undefined)).toEqual([]);
  });
});
