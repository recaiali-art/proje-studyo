// F6 dosya arşivi testleri (çekirdek + saf yardımcılar). Ekran: scripts/dosyalar_test.py.
import { describe, expect, it } from 'vitest';
import {
  DOSYA_SINIRI,
  ayniIcerikSayisi,
  dosyaBaytlari,
  dosyaEkle,
  dosyaKaliciSil,
  ekle,
  gecmis,
  guncelle,
  kaliciSil,
  listele,
  projeyiKaliciSil,
  sha256Hesapla,
} from '../src/cekirdek/komutlar';
import { DepoHatasi } from '../src/cekirdek/hatalar';
import { vtAc } from '../src/cekirdek/vt';
import type { Dosya } from '../src/cekirdek/sema';
import { boyutMetni, dosyaSayilari, dosyaSuz, dosyaTuru, onizlemeMetni } from '../src/dosyalar/liste';

const proje = () => ekle('projeler', { ad: 'P', aciklama: '', durum: 'aktif', etiketler: [] });
const bayt = (metin: string) => new TextEncoder().encode(metin).buffer as ArrayBuffer;

async function blobSayisi(): Promise<number> {
  const db = await vtAc();
  return new Promise((coz, reddet) => {
    const r = db.transaction('bloblar').objectStore('bloblar').count();
    r.onsuccess = () => coz(r.result);
    r.onerror = () => reddet(r.error);
  });
}

describe('F6-T01 dosya ekle ve geri oku', () => {
  it('künye ve baytlar yazılır; SHA-256 aynı', async () => {
    const p = await proje();
    const veri = bayt('Merhaba Pafta\n');
    const d = await dosyaEkle(p.id, { ad: 'not.txt', mime: 'text/plain', veri });
    expect(d.boyut).toBe(14);
    expect(d.sha256).toBe(await sha256Hesapla(veri));
    const geri = await dosyaBaytlari(d.sha256);
    expect(await sha256Hesapla(geri)).toBe(d.sha256);
    expect(new TextDecoder().decode(geri)).toBe('Merhaba Pafta\n');
    expect((await gecmis(p.id)).map((o) => o.ozet)).toContain('Dosya eklendi: not.txt');
  });

  it('SHA-256 bilinen değeri verir', async () => {
    expect(await sha256Hesapla(bayt('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('F6-T02 aynı içerik', () => {
  it('baytlar bir kez durur; iki künye olur; son künye silinince baytlar silinir', async () => {
    const a = await proje();
    const b = await proje();
    const d1 = await dosyaEkle(a.id, { ad: 'logo.png', mime: 'image/png', veri: bayt('PNG') });
    const d2 = await dosyaEkle(b.id, { ad: 'logo-kopya.png', mime: 'image/png', veri: bayt('PNG') });
    expect(d1.sha256).toBe(d2.sha256);
    expect(await blobSayisi()).toBe(1);
    expect(await ayniIcerikSayisi(d1)).toBe(1);

    const c1 = await guncelle('dosyalar', d1.id, d1.rev, { copte: true });
    expect(await dosyaKaliciSil(d1.id, c1.rev)).toBe(false);
    expect(await blobSayisi()).toBe(1);
    const c2 = await guncelle('dosyalar', d2.id, d2.rev, { copte: true });
    expect(await dosyaKaliciSil(d2.id, c2.rev)).toBe(true);
    expect(await blobSayisi()).toBe(0);
  });

  it('proje kalıcı silinince yalnız sahipsiz baytlar silinir', async () => {
    const a = await proje();
    const b = await proje();
    await dosyaEkle(a.id, { ad: 'ortak.txt', mime: 'text/plain', veri: bayt('ortak') });
    await dosyaEkle(a.id, { ad: 'yalniz.txt', mime: 'text/plain', veri: bayt('yalnız A') });
    await dosyaEkle(b.id, { ad: 'ortak.txt', mime: 'text/plain', veri: bayt('ortak') });
    const arsiv = await guncelle('projeler', a.id, a.rev, { durum: 'arsiv' });
    await projeyiKaliciSil(a.id, arsiv.rev);
    expect(await blobSayisi()).toBe(1);
    expect(await dosyaBaytlari(await sha256Hesapla(bayt('ortak')))).toBeTruthy();
  });
});

describe('F6-T03 sınır ve geçersiz işlemler', () => {
  it('25 MiB üstü Türkçe uyarıyla reddedilir; hiçbir şey yazılmaz', async () => {
    const p = await proje();
    const hata = await dosyaEkle(p.id, { ad: 'buyuk.bin', mime: '', veri: new ArrayBuffer(DOSYA_SINIRI + 1) }).catch(
      (h: DepoHatasi) => h
    );
    expect(hata).toBeInstanceOf(DepoHatasi);
    expect((hata as DepoHatasi).message).toMatch(/çok büyük.*25 MiB.*eklenmedi/);
    expect(await listele('dosyalar', p.id)).toEqual([]);
    expect(await blobSayisi()).toBe(0);
  });

  it('olmayan projeye dosya eklenmez, baytlar da yazılmaz', async () => {
    const hata = await dosyaEkle(crypto.randomUUID(), { ad: 'a.txt', mime: 'text/plain', veri: bayt('x') }).catch(
      (h: DepoHatasi) => h
    );
    expect((hata as DepoHatasi).tur).toBe('bulunamadi');
    expect(await blobSayisi()).toBe(0);
  });

  it('içerik alanları değiştirilemez; ad değişir; çöpte olmayan silinmez', async () => {
    const p = await proje();
    const d = await dosyaEkle(p.id, { ad: 'a.txt', mime: 'text/plain', veri: bayt('x') });
    await expect(guncelle('dosyalar', d.id, d.rev, { sha256: 'b'.repeat(64) })).rejects.toThrow(/içeriği değiştirilmez/);
    const yeni = await guncelle('dosyalar', d.id, d.rev, { ad: 'b.txt' });
    expect(yeni.ad).toBe('b.txt');
    await expect(dosyaKaliciSil(d.id, yeni.rev)).rejects.toThrow(/Önce çöpe at/);
    // Genel kaliciSil de baytları temizler.
    const cop = await guncelle('dosyalar', d.id, yeni.rev, { copte: true });
    await kaliciSil('dosyalar', d.id, cop.rev);
    expect(await blobSayisi()).toBe(0);
  });
});

const k = (ad: string, mime: string, ek: Partial<Dosya> = {}): Dosya => ({
  id: crypto.randomUUID(),
  projeId: 'p',
  olusturma: '2026-12-04T00:00:00.000Z',
  guncelleme: '2026-12-04T00:00:00.000Z',
  rev: 1,
  ad,
  mime,
  boyut: 1,
  sha256: 'a'.repeat(64),
  ...ek,
});

describe('F6-T04 önizleme türü ve yardımcılar', () => {
  it('görsel, metin/kod ve diğer ayrılır; SVG ve HTML metin olarak gösterilir', () => {
    expect(dosyaTuru(k('a.png', 'image/png'))).toBe('gorsel');
    expect(dosyaTuru(k('a.svg', 'image/svg+xml'))).toBe('metin');
    expect(dosyaTuru(k('index.html', 'text/html'))).toBe('metin');
    expect(dosyaTuru(k('App.kt', ''))).toBe('metin');
    expect(dosyaTuru(k('rapor.pdf', 'application/pdf'))).toBe('diger');
  });

  it('önizleme düz metindir ve uzun dosyada kesilir', () => {
    const { metin, kesildi } = onizlemeMetni(bayt('<script>alert(1)</script>'));
    expect(metin).toBe('<script>alert(1)</script>');
    expect(kesildi).toBe(false);
    expect(onizlemeMetni(new ArrayBuffer(300 * 1024)).kesildi).toBe(true);
  });

  it('arama, filtre, sayılar ve boyut metni', () => {
    const hepsi = [k('Ekran.png', 'image/png'), k('main.kt', ''), k('Eski.pdf', 'application/pdf', { copte: true })];
    expect(dosyaSuz(hepsi, 'ekran', 'tumu').map((d) => d.ad)).toEqual(['Ekran.png']);
    expect(dosyaSuz(hepsi, '', 'metin').map((d) => d.ad)).toEqual(['main.kt']);
    expect(dosyaSuz(hepsi, '', 'cop').map((d) => d.ad)).toEqual(['Eski.pdf']);
    expect(dosyaSayilari(hepsi)).toMatchObject({ tumu: 2, gorsel: 1, metin: 1, diger: 0, cop: 1 });
    expect(boyutMetni(512)).toBe('512 B');
    expect(boyutMetni(1536)).toBe('1,5 KB');
    expect(boyutMetni(25 * 1024 * 1024)).toBe('25 MB');
  });
});
