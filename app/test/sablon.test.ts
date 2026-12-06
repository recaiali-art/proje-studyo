// F10-T01: şablondan proje — yeni kimlikler, bağımsız kayıtlar, seçilen parçalar.
// Ekran: scripts/sablon_test.py.
import { describe, expect, it } from 'vitest';
import { dosyaEkle, ekle, guncelle, kararEkle, listele, promptEkle, promptSurumuEkle } from '../src/cekirdek/komutlar';
import { sablonAdaylari, sablondanProje } from '../src/cekirdek/sablon';
import type { Proje } from '../src/cekirdek/sema';

const kodla = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

async function sablon() {
  const p = await ekle('projeler', { ad: 'Uygulama şablonu', aciklama: '', durum: 'aktif', etiketler: ['Şablon'] });
  const not = await ekle('notlar', { projeId: p.id, tur: 'not', baslik: 'Kontrol listesi', govde: '- [ ] lisans', etiketler: [] });
  await ekle('panolar', {
    projeId: p.id, ad: 'Akış', motor: 'drawnix',
    icerik: { children: [{ id: 'a', type: 'geometry', paftaNot: not.id, children: [{ id: 'b', paftaNot: '00000000-0000-4000-8000-000000000999' }] }] },
  });
  const cop = await kararEkle({ projeId: p.id, baslik: 'Silinen', baglam: '', karar: '', etkiler: '', durum: 'red' });
  await guncelle('kararlar', cop.id, cop.rev, { copte: true });
  await kararEkle({ projeId: p.id, baslik: 'İnternetsiz', baglam: 'b', karar: 'k', etkiler: 'e', durum: 'kabul' });
  const pr = await promptEkle(p.id, { baslik: 'İncele', govde: 'v1', notlar: '' });
  await promptSurumuEkle(pr, { baslik: 'İncele', govde: 'v2 {{dil}}', notlar: 'n' });
  const dosya = await dosyaEkle(p.id, { ad: 'logo.png', mime: 'image/png', veri: kodla('PNG') });
  await ekle('gorevler', {
    projeId: p.id, baslik: 'Kabul testi', aciklama: 'a', durum: 'bitti', asama: 'F1', kanit: 'geçti',
    dosyaIdler: [dosya.id], bitis: '2026-12-01T00:00:00.000Z',
  });
  await ekle('surumler', { projeId: p.id, surum: '1.0.0', durum: 'yayinda', ozet: '', commit: '' });
  return { p, not, dosya };
}

const alanlar = { ad: 'Yeni uygulama', aciklama: 'açıklama', etiketler: [] };

describe('F10-T01 şablondan proje', () => {
  it('varsayılan parçalar yeni kimliklerle kopyalanır; not, dosya, sürüm, çöp kopyalanmaz', async () => {
    const { p } = await sablon();
    const y = await sablondanProje(p.id, alanlar, ['panolar', 'kararlar', 'promptlar', 'gorevler']);
    expect(y.id).not.toBe(p.id);
    expect(y).toMatchObject({ ad: 'Yeni uygulama', durum: 'aktif', etiketler: [] });

    const [panolar, kararlar, promptlar, gorevler, notlar, dosyalar, surumler] = await Promise.all([
      listele('panolar', y.id), listele('kararlar', y.id), listele('promptlar', y.id), listele('gorevler', y.id),
      listele('notlar', y.id), listele('dosyalar', y.id), listele('surumler', y.id),
    ]);
    expect(panolar.map((x) => x.ad)).toEqual(['Akış']);
    // Not kopyalanmadı: tahtadaki not bağları kaldırıldı, şekil kaldı.
    expect(JSON.stringify(panolar[0].icerik)).not.toContain('paftaNot');
    expect(JSON.stringify(panolar[0].icerik)).toContain('"geometry"');
    expect(kararlar.map((k) => [k.no, k.baslik, k.durum])).toEqual([[1, 'İnternetsiz', 'kabul']]);
    expect(promptlar.map((x) => [x.govde, x.surumNo, x.oncekiId])).toEqual([['v2 {{dil}}', 1, null]]);
    expect(gorevler.map((g) => [g.baslik, g.durum, g.asama, g.kanit, g.dosyaIdler, g.bitis])).toEqual([['Kabul testi', 'yapilacak', 'F1', '', [], null]]);
    expect([notlar.length, dosyalar.length, surumler.length]).toEqual([0, 0, 0]);

    const kaynakIdler = new Set(
      (await Promise.all((['panolar', 'kararlar', 'promptlar', 'gorevler'] as const).map((t) => listele(t, p.id)))).flat().map((r) => r.id)
    );
    for (const r of [...panolar, ...kararlar, ...promptlar, ...gorevler]) {
      expect(kaynakIdler.has(r.id)).toBe(false);
      expect(r.projeId).toBe(y.id);
    }
  });

  it('kayıtlar bağımsızdır: yenide değişiklik şablonu değiştirmez', async () => {
    const { p } = await sablon();
    const y = await sablondanProje(p.id, alanlar, ['kararlar']);
    const [k] = await listele('kararlar', y.id);
    await guncelle('kararlar', k.id, k.rev, { baslik: 'Değişti' });
    expect((await listele('kararlar', p.id)).find((x) => !x.copte)!.baslik).toBe('İnternetsiz');
  });

  it('not ve dosya seçilince kopyalanır; tahtadaki not bağı yeni nota gider, içerik bir kez saklanır', async () => {
    const { p, not, dosya } = await sablon();
    const y = await sablondanProje(p.id, alanlar, ['panolar', 'notlar', 'dosyalar']);
    const [n] = await listele('notlar', y.id);
    const [d] = await listele('dosyalar', y.id);
    const [t] = await listele('panolar', y.id);
    expect(n.id).not.toBe(not.id);
    expect(n.govde).toBe('- [ ] lisans');
    const ic = t.icerik.children[0] as { paftaNot?: string; children: { paftaNot?: string }[] };
    expect(ic.paftaNot).toBe(n.id);
    expect(ic.children[0].paftaNot).toBeUndefined();
    expect(d.id).not.toBe(dosya.id);
    expect(d.sha256).toBe(dosya.sha256);
  });

  it('tahta seçilmezse boş "Tahta" açılır; olmayan şablon hata verir', async () => {
    const { p } = await sablon();
    const y = await sablondanProje(p.id, alanlar, []);
    expect((await listele('panolar', y.id)).map((x) => [x.ad, x.icerik.children.length])).toEqual([['Tahta', 0]]);
    await expect(sablondanProje('00000000-0000-4000-8000-000000000000', alanlar, [])).rejects.toThrow('Şablon proje bulunamadı');
  });

  it('"şablon" etiketli projeler seçicide önce gelir', () => {
    const p = (ad: string, etiketler: string[]) => ({ ad, etiketler }) as Proje;
    expect(sablonAdaylari([p('Kese', []), p('Temel', ['ŞABLON']), p('Atlas', [])]).map((x) => x.ad)).toEqual(['Temel', 'Atlas', 'Kese']);
  });
});
