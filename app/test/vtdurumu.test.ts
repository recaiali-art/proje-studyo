// Rapor T01: sekmeler arası şema yükseltmesinde kullanıcıya söylenen durum.
// İkinci sekme, aynı fake-indexeddb üzerinde açılan ham bağlantıyla taklit edilir.
import { describe, expect, it } from 'vitest';
import { SURUM, VERITABANI, vtAc, vtDurumunuDinle, type VtDurumu } from '../src/cekirdek/vt';

function hamAc(surum: number): Promise<IDBDatabase> {
  return new Promise((coz, reddet) => {
    const r = indexedDB.open(VERITABANI, surum);
    r.onsuccess = () => coz(r.result);
    r.onerror = () => reddet(r.error);
  });
}

function izle() {
  const gorulen: VtDurumu[] = [];
  const birak = vtDurumunuDinle((d) => gorulen.push(d));
  return { gorulen, birak };
}

describe('T01 sekmeler arası sürüm durumu', () => {
  it('başka sekme yükseltince bu sekme "eskidi" olur', async () => {
    await vtAc();
    const { gorulen, birak } = izle();
    const yeni = await hamAc(SURUM + 1); // yeni sürümlü sekme
    expect(gorulen.at(-1)).toBe('eskidi');
    yeni.close();
    birak();
  });

  it('eski sekme açıkken yükseltme "bekliyor" der, sekme kapanınca sürer', async () => {
    const eski = await hamAc(SURUM - 1); // versionchange'i dinlemeyen eski sekme
    const { gorulen, birak } = izle();
    const acilis = vtAc();
    await new Promise((r) => setTimeout(r, 20));
    expect(gorulen.at(-1)).toBe('bekliyor');
    eski.close();
    const db = await acilis;
    expect(db.version).toBe(SURUM);
    expect(gorulen.at(-1)).toBe(null);
    birak();
  });
});
