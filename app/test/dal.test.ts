// Zihin haritası dal biçimi ve düzeni: saf yardımcılar. Ekran: scripts/dal_test.py.
import { describe, expect, it } from 'vitest';
import { altAgacYollari, dalBilgisi, duzenGecerli, DUZENLER, plaitAlanlari } from '../src/tahta/dal';

describe('dal biçimi', () => {
  it('alt ağacın bütün yollarını derinlemesine verir', () => {
    const dal = { children: [{ children: [{ children: [] }] }, { children: [] }] };
    expect(altAgacYollari(dal, [0, 2])).toEqual([[0, 2], [0, 2, 0], [0, 2, 0, 0], [0, 2, 1]]);
    expect(altAgacYollari({}, [1])).toEqual([[1]]);
  });

  it('panel ayarını Plait alanlarına çevirir; verilmeyen alana dokunmaz, null siler', () => {
    expect(plaitAlanlari({ renk: '#e0244a', kalinlik: 4 })).toEqual({ branchColor: '#e0244a', branchWidth: 4 });
    expect(plaitAlanlari({ renk: null })).toEqual({ branchColor: null });
    expect(plaitAlanlari({ sekil: 'polyline', cizgi: 'dashed' })).toEqual({ branchShape: 'polyline', strokeStyle: 'dashed' });
    expect(plaitAlanlari({})).toEqual({});
  });

  it('düğümden dal bilgisini okur; eksik alanlar Plait varsayılanıdır', () => {
    expect(dalBilgisi({}, true, undefined)).toEqual({
      kok: true,
      renk: null,
      kalinlik: null,
      sekil: 'bight',
      cizgi: 'solid',
      duzen: 'standard',
    });
    expect(
      dalBilgisi({ branchColor: '#1559a0', branchWidth: 6, branchShape: 'polyline', strokeStyle: 'dotted' }, false, 'downward')
    ).toEqual({ kok: false, renk: '#1559a0', kalinlik: 6, sekil: 'polyline', cizgi: 'dotted', duzen: 'downward' });
  });

  it('düzen listesi Plait değerleriyle sınırlıdır', () => {
    expect(DUZENLER.every((d) => duzenGecerli(d.deger))).toBe(true);
    expect(duzenGecerli('fishbone')).toBe(false);
    expect(duzenGecerli(undefined)).toBe(false);
  });
});
