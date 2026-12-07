// Zihin haritasında + ile hızlı ekleme: şerit yeri. Ekran: scripts/hizli_ekle_test.py.
import { describe, expect, it } from 'vitest';
import { ARALIK, cocukYonu, icinde, seritKonumu } from '../src/tahta/hizli';

describe('hızlı ekleme', () => {
  it('kökte alt dal yönü haritanın düzeninden gelir', () => {
    expect(cocukYonu('standard', null)).toBe('sag');
    expect(cocukYonu('right', null)).toBe('sag');
    expect(cocukYonu('left', null)).toBe('sol');
    expect(cocukYonu('left-bottom-indented', null)).toBe('sol');
    expect(cocukYonu('downward', null)).toBe('asagi');
    expect(cocukYonu('upward', null)).toBe('yukari');
  });

  it('dalda yön üst düğüme göre konumdan gelir', () => {
    expect(cocukYonu('standard', { x: -120, y: 30 })).toBe('sol');
    expect(cocukYonu('standard', { x: 120, y: -30 })).toBe('sag');
    expect(cocukYonu('downward', { x: -80, y: 90 })).toBe('asagi');
    expect(cocukYonu('upward', { x: 80, y: -90 })).toBe('yukari');
  });

  it('şerit yatay haritada düğümün altında ve sağa hizalı, aşağı haritada üstünde ve ortalı', () => {
    const kutu = { x: 100, y: 50, w: 80, h: 30 };
    expect(seritKonumu(kutu, 'sag')).toEqual({ x: 180, y: 80 + ARALIK, ust: false, sagaHizali: true });
    expect(seritKonumu(kutu, 'sol')).toEqual({ x: 180, y: 80 + ARALIK, ust: false, sagaHizali: true });
    expect(seritKonumu(kutu, 'asagi')).toEqual({ x: 140, y: 50 - ARALIK, ust: true, sagaHizali: false });
  });

  it('kabın dışındaki nokta gösterilmez', () => {
    expect(icinde({ x: 50, y: 50 }, { w: 400, h: 300 }, 24)).toBe(true);
    expect(icinde({ x: 10, y: 50 }, { w: 400, h: 300 }, 24)).toBe(false);
    expect(icinde({ x: 50, y: 290 }, { w: 400, h: 300 }, 24)).toBe(false);
  });
});
