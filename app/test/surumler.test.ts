// F8 sürüm kaydı testleri (şema + saf yardımcılar). Ekran: scripts/surumler_test.py.
import { describe, expect, it } from 'vitest';
import { ekle, guncelle, oku } from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import type { Surum } from '../src/cekirdek/sema';
import {
  ayniSurum,
  depoKisaAd,
  referansBaglantisi,
  sonYayin,
  surumKarsilastir,
  surumSayilari,
  surumSuz,
} from '../src/surumler/liste';

const proje = () => ekle('projeler', { ad: 'P', aciklama: '', durum: 'aktif', etiketler: [] });

let sayac = 0;
const s = (surum: string, durum: Surum['durum'] = 'yayinda', ek: Partial<Surum> = {}): Surum => ({
  id: `id-${++sayac}`,
  projeId: 'p',
  olusturma: `2026-12-0${(sayac % 9) + 1}T00:00:00.000Z`,
  guncelleme: '2026-12-01T00:00:00.000Z',
  rev: 1,
  surum,
  durum,
  ozet: '',
  commit: '',
  ...ek,
});

describe('F8-T01/T02 depo adresi', () => {
  it('https adresi kaydedilir ve yeniden açılınca okunur', async () => {
    const p = await proje();
    await guncelle('projeler', p.id, p.rev, { repo: 'https://github.com/ali/minik' });
    expect((await oku('projeler', p.id))?.repo).toBe('https://github.com/ali/minik');
  });

  it.each([
    ['http://github.com/ali/minik', /yalnız https/],
    ['javascript:alert(1)', /yalnız https/],
    ['github.com/ali/minik', /geçerli bir adres/],
    ['https://kisi:parola@github.com/ali/minik', /kullanıcı adı veya parola/],
  ])('%s reddedilir, kayıt değişmez', async (adres, beklenen) => {
    const p = await proje();
    const hata = await guncelle('projeler', p.id, p.rev, { repo: adres }).catch((h: DepoHatasi) => h);
    expect(hata).toBeInstanceOf(DepoHatasi);
    expect((hata as DepoHatasi).message).toMatch(beklenen);
    expect((await oku('projeler', p.id))?.rev).toBe(1);
  });

  it('boş adres adresi kaldırır', async () => {
    const p = await proje();
    const a = await guncelle('projeler', p.id, p.rev, { repo: 'https://github.com/ali/minik' });
    expect((await guncelle('projeler', p.id, a.rev, { repo: '' })).repo).toBe('');
  });
});

describe('F8-T03 sürüm kaydı', () => {
  it('sürüm commit ile kaydedilir', async () => {
    const p = await proje();
    const k = await ekle('surumler', { projeId: p.id, surum: '1.0.0', durum: 'yayinda', ozet: 'İlk', commit: 'a1b2c3d' });
    expect((await oku('surumler', k.id))?.commit).toBe('a1b2c3d');
  });

  it('sürümler sayısal sıralanır; v öneki yok sayılır', () => {
    expect(surumKarsilastir('1.10.0', '1.9.2')).toBeGreaterThan(0);
    expect(surumKarsilastir('v2.0', '2.0')).toBe(0);
    expect(surumKarsilastir('1.0.0', '1.0.0-beta')).toBeGreaterThan(0);
    const liste = surumSuz([s('1.2.0'), s('1.10.0'), s('v1.9')], '', 'tumu').map((x) => x.surum);
    expect(liste).toEqual(['1.10.0', 'v1.9', '1.2.0']);
  });

  it('aynı sürüm (çöpteki dahil) bulunur; kendisi hariç tutulur', () => {
    const a = s('1.0.0', 'plan', { copte: true });
    expect(ayniSurum([a], 'v1.0.0')?.id).toBe(a.id);
    expect(ayniSurum([a], '1.0.0', a.id)).toBeUndefined();
  });

  it('filtre, arama, sayılar ve son yayın', () => {
    const hepsi = [
      s('1.0.0', 'yayinda', { ozet: 'İlk sürüm' }),
      s('1.1.0', 'yayinda', { commit: 'abc1234' }),
      s('2.0.0', 'plan'),
      s('0.9.0', 'yayinda', { copte: true }),
    ];
    expect(surumSuz(hepsi, '', 'plan').map((x) => x.surum)).toEqual(['2.0.0']);
    expect(surumSuz(hepsi, 'İLK', 'tumu').map((x) => x.surum)).toEqual(['1.0.0']);
    expect(surumSuz(hepsi, 'abc12', 'tumu').map((x) => x.surum)).toEqual(['1.1.0']);
    expect(surumSuz(hepsi, '', 'cop').map((x) => x.surum)).toEqual(['0.9.0']);
    expect(surumSayilari(hepsi)).toMatchObject({ tumu: 3, yayinda: 2, plan: 1, cop: 1 });
    expect(sonYayin(hepsi)?.surum).toBe('1.1.0');
  });
});

describe('F8 referans bağlantısı', () => {
  const repo = 'https://github.com/ali/minik.git';
  it('GitHub commit ve etiket bağlantısı', () => {
    expect(referansBaglantisi(repo, 'a1b2c3d')).toBe('https://github.com/ali/minik/commit/a1b2c3d');
    expect(referansBaglantisi(repo, 'v1.2.0')).toBe('https://github.com/ali/minik/tree/v1.2.0');
    expect(depoKisaAd(repo)).toBe('github.com/ali/minik');
  });
  it('GitHub dışı, güvensiz ya da tuhaf referansta bağlantı yok', () => {
    expect(referansBaglantisi('https://gitlab.com/ali/minik', 'v1')).toBeNull();
    expect(referansBaglantisi('http://github.com/ali/minik', 'v1')).toBeNull();
    expect(referansBaglantisi(repo, '../../evil')).toBeNull();
    expect(referansBaglantisi(repo, 'a b')).toBeNull();
    expect(referansBaglantisi(undefined, 'v1')).toBeNull();
    expect(referansBaglantisi('https://github.com/ali', 'v1')).toBeNull();
  });
});
