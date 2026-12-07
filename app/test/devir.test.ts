// F10 devir paketi: içerik (T02), gizli dosya hariç (T03), manifest ve özetler (T04).
// Ekran: scripts/devir_test.py.
import { describe, expect, it } from 'vitest';
import { dosyaEkle, ekle, guncelle, kararEkle, promptEkle, promptSurumuEkle, sha256Hesapla } from '../src/cekirdek/komutlar';
import { zipOku } from '../src/yedek/zip';
import {
  dahilMi,
  devirDosyaAdi,
  devirOlustur,
  devirVerisiOku,
  gizliOlabilir,
  guvenliAd,
  hassasIcerikTara,
  hassasTurler,
  kayitliSecim,
  tekilAdlar,
  type DevirManifesti,
} from '../src/devir/paket';

const kodla = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;
const coz = (u: Uint8Array) => new TextDecoder().decode(u);
const ac = (veri: Uint8Array) => zipOku(veri, { toplam: 1e9, giris: () => 1e9, ad: /.*/, enCokGiris: 1000 });

describe('F10 devir yardımcıları', () => {
  it('gizli olabilecek adları tanır, sıradan adları tanımaz', () => {
    for (const ad of ['.env', '.env.local', 'id_rsa', 'sunucu.pem', 'imza.key', 'credentials.json', 'parolalar.txt', 'api-key.txt', 'Şifreler.xlsx', 'secrets.yaml'])
      expect(gizliOlabilir(ad), ad).toBe(true);
    for (const ad of ['tahta.png', 'notlar.txt', 'keyboard.png', 'env-plani.md', 'README.md', 'monkey.jpg'])
      expect(gizliOlabilir(ad), ad).toBe(false);
  });

  it('kayıtlı seçim ad tahmininden önce gelir', () => {
    expect(dahilMi({ id: 'a', ad: '.env' }, {})).toBe(false);
    expect(dahilMi({ id: 'a', ad: '.env' }, { a: true })).toBe(true);
    expect(dahilMi({ id: 'b', ad: 'tahta.png' }, { b: false })).toBe(false);
    expect(kayitliSecim({ a: true, b: 'evet', c: false })).toEqual({ a: true, c: false });
    expect(kayitliSecim(null)).toEqual({});
  });

  it('ZIP adları güvenli ve tekil olur', () => {
    expect(guvenliAd('../../etc/passwd')).toBe('.._.._etc_passwd');
    expect(guvenliAd('a:b?.txt')).toBe('a_b_.txt');
    expect(guvenliAd('CON.txt')).toBe('_CON.txt');
    expect(guvenliAd('...')).toBe('dosya');
    expect(tekilAdlar(['Rapor.pdf', 'rapor.pdf', 'Rapor.pdf'])).toEqual(['Rapor.pdf', 'rapor (2).pdf', 'Rapor (3).pdf']);
    expect(devirDosyaAdi({ ad: 'Işık Çizim Ağacı!' }, '2026-12-06T10:00:00.000Z')).toBe('pafta-devir-isik-cizim-agaci-2026-12-06.zip');
  });
});

describe('F10 devir paketi', () => {
  async function ornekProje() {
    const p = await ekle('projeler', { ad: 'Örnek', aciklama: 'Kişisel defter.', durum: 'aktif', etiketler: ['pwa'] });
    const kanit = await dosyaEkle(p.id, { ad: 'kabul.png', mime: 'image/png', veri: kodla('PNG') });
    const gizli = await dosyaEkle(p.id, { ad: '.env', mime: 'text/plain', veri: kodla('TOKEN=cok-gizli') });
    const cop = await dosyaEkle(p.id, { ad: 'eski.txt', mime: 'text/plain', veri: kodla('eski') });
    await guncelle('dosyalar', cop.id, cop.rev, { copte: true });
    await kararEkle({ projeId: p.id, baslik: 'İnternetsiz çalış', baglam: '', karar: 'Ağ yok.', etkiler: '', durum: 'kabul' });
    await kararEkle({ projeId: p.id, baslik: 'Koyu tema', baglam: 'İstek var.', karar: '', etkiler: '', durum: 'onerildi' });
    await ekle('gorevler', {
      projeId: p.id, baslik: 'Kabul testi', aciklama: '', durum: 'bitti', asama: 'F4', kanit: 'Tablette geçti.',
      dosyaIdler: [kanit.id, gizli.id], bitis: '2026-12-05T10:00:00.000Z',
    });
    await ekle('gorevler', { projeId: p.id, baslik: 'Devir paketi', aciklama: '', durum: 'suruyor', asama: 'F10', kanit: '', dosyaIdler: [], bitis: null });
    const pr = await promptEkle(p.id, { baslik: 'Kod incele', govde: 'eski metin', notlar: '' });
    await promptSurumuEkle(pr, { baslik: 'Kod incele', govde: 'Şu kodu {{dil}} ile incele.', notlar: 'Kısa yaz.' });
    await ekle('notlar', { projeId: p.id, tur: 'fikir', baslik: 'Şablon', govde: '- [ ] dene', etiketler: [] });
    await ekle('surumler', { projeId: p.id, surum: '1.0.0', durum: 'yayinda', ozet: 'İlk sürüm', commit: 'v1.0.0' });
    return { p, kanit, gizli };
  }

  it('T02: özet, kararlar, görev/kanıt, prompt ve yeni sohbet promptu pakette', async () => {
    const { p, kanit } = await ornekProje();
    const v = await devirVerisiOku(p.id);
    const { veri, ad } = await devirOlustur(v, new Set([kanit.id]), new Date('2026-12-06T10:00:00.000Z'));
    expect(ad).toBe('pafta-devir-ornek-2026-12-06.zip');
    const g = await ac(veri);
    expect([...g.keys()].sort()).toEqual(
      ['BENIOKU.md', 'gorevler.md', 'kararlar.md', 'kaynaklar/kabul.png', 'manifest.json', 'notlar.md', 'promptlar.md', 'proje.md', 'surumler.md', 'yeni-sohbet-promptu.md', 'yontemler.md'].sort()
    );
    const proje = coz(g.get('proje.md')!);
    expect(proje).toContain('# Örnek');
    expect(proje).toContain('Son yayımlanan sürüm: 1.0.0 (v1.0.0)');
    expect(proje).toContain('1 sürüyor, 1 bitti');
    const kararlar = coz(g.get('kararlar.md')!);
    expect(kararlar).toContain('## K-1 İnternetsiz çalış');
    expect(kararlar).toContain('Durum: Önerildi');
    const gorevler = coz(g.get('gorevler.md')!);
    expect(gorevler).toContain('**Kanıt:**\n\nTablette geçti.');
    expect(gorevler).toContain('[kaynaklar/kabul.png](kaynaklar/kabul.png)');
    expect(gorevler).toContain('(bir dosya pakette yok)');
    const promptlar = coz(g.get('promptlar.md')!);
    expect(promptlar).toContain('Şu kodu {{dil}} ile incele.');
    expect(promptlar).not.toContain('eski metin');
    const sohbet = coz(g.get('yeni-sohbet-promptu.md')!);
    expect(sohbet).toContain('"Örnek" projesinde');
    expect(sohbet).toContain('- K-1 İnternetsiz çalış');
    expect(sohbet).toContain('Açık kararlar (henüz verilmedi):\n- K-2 Koyu tema');
    expect(sohbet).toContain('Süren işler:\n- Devir paketi (F10)');
    expect(coz(g.get('notlar.md')!)).toContain('## Fikir: Şablon');
  });

  it('T03: gizli ve çöpteki dosya pakette yer almaz, içeriği hiçbir girişte geçmez', async () => {
    const { p, kanit, gizli } = await ornekProje();
    const v = await devirVerisiOku(p.id);
    // Ekranın varsayılanı: gizli olabilecek ad dışarıda.
    const dahil = new Set(v.dosyalar.filter((d) => !d.copte && dahilMi(d, {})).map((d) => d.id));
    expect(dahil).toEqual(new Set([kanit.id]));
    const { veri, manifest } = await devirOlustur(v, dahil);
    const g = await ac(veri);
    expect([...g.keys()].filter((a) => a.startsWith('kaynaklar/'))).toEqual(['kaynaklar/kabul.png']);
    for (const [ad, icerik] of g) {
      expect(coz(icerik), ad).not.toContain('cok-gizli');
      expect(coz(icerik), ad).not.toContain('.env');
      expect(coz(icerik), ad).not.toContain('eski.txt');
    }
    expect(manifest.haricDosya).toBe(1);
    // Çöpteki dosya seçilse bile girmez.
    const cop = v.dosyalar.find((d) => d.copte)!;
    const ikinci = await ac((await devirOlustur(v, new Set([cop.id, gizli.id]))).veri);
    expect([...ikinci.keys()].filter((a) => a.startsWith('kaynaklar/'))).toEqual(['kaynaklar/.env']);
  });

  it('T04: manifest her girişi doğru yol, boyut ve SHA-256 ile listeler', async () => {
    const { p, kanit } = await ornekProje();
    const { veri } = await devirOlustur(await devirVerisiOku(p.id), new Set([kanit.id]));
    const g = await ac(veri);
    const m = JSON.parse(coz(g.get('manifest.json')!)) as DevirManifesti;
    expect(m.format).toBe('pafta-devir');
    expect(m.surum).toBe(1);
    expect(m.proje).toEqual({ id: p.id, ad: 'Örnek' });
    expect(m.girisler.map((x) => x.ad).sort()).toEqual([...g.keys()].filter((a) => a !== 'manifest.json').sort());
    for (const x of m.girisler) {
      const icerik = g.get(x.ad)!;
      expect(x.boyut, x.ad).toBe(icerik.length);
      expect(x.sha256, x.ad).toBe(await sha256Hesapla(icerik.buffer.slice(icerik.byteOffset, icerik.byteOffset + icerik.byteLength) as ArrayBuffer));
    }
    expect(m.girisler.find((x) => x.ad === 'kaynaklar/kabul.png')!.sha256).toBe(kanit.sha256);
  });

  it('boş proje de paketlenir', async () => {
    const p = await ekle('projeler', { ad: 'Boş', aciklama: '', durum: 'aktif', etiketler: [] });
    const g = await ac((await devirOlustur(await devirVerisiOku(p.id), new Set())).veri);
    expect(coz(g.get('kararlar.md')!)).toContain('Kayıtlı karar yok.');
    expect(coz(g.get('yeni-sohbet-promptu.md')!)).toContain('Sıradaki işler:\n- Yok');
  });
});

// Rapor T02: ad süzgecinin kaçırdığı, normal adlı kayıt ve dosyalardaki sırlar.
// Örnek sırlar belge kontrolüne takılmasın diye çalışırken birleştirilir; hiçbiri gerçek değildir.
const sahte = {
  anthropic: 'sk-' + 'ant-' + 'x'.repeat(32),
  github: 'gh' + 'p_' + 'A'.repeat(36),
  ozel: '-----BEGIN ' + 'OPENSSH PRIVATE' + ' KEY-----',
};

describe('T02 hassas içerik taraması', () => {
  it('bilinen anahtar biçimlerini ve parola atamalarını tanır', () => {
    expect(hassasTurler(`anahtar ${sahte.anthropic} burada`)).toEqual(['API anahtarı']);
    expect(hassasTurler(`push için ${sahte.github}`)).toEqual(['GitHub token']);
    expect(hassasTurler(sahte.ozel)).toEqual(['özel anahtar']);
    expect(hassasTurler('DB_PASSWORD=Gizli1234')).toEqual(['parola ya da anahtar ataması']);
    expect(hassasTurler('şifre: kedi2024!')).toEqual(['parola ya da anahtar ataması']);
  });

  it('sıradan metinde uyarmaz', () => {
    for (const metin of [
      'Parola alanı en az 8 karakter olmalı.',
      'Token sınırı için bkz. ayarlar',
      'task-manager ve desk-lamp adları',
      'Şifre sıfırlama ekranı tasarlanacak',
    ])
      expect(hassasTurler(metin), metin).toEqual([]);
  });

  it('pakete girecek kayıtları ve seçilen metin dosyalarını tarar, değeri değil yeri söyler', async () => {
    const p = await ekle('projeler', { ad: 'Tarama', aciklama: '', durum: 'aktif', etiketler: [] });
    await ekle('notlar', { projeId: p.id, tur: 'not', baslik: 'Kurulum', govde: `API: ${sahte.anthropic}`, etiketler: [] });
    await ekle('notlar', { projeId: p.id, tur: 'not', baslik: 'Temiz', govde: 'Bugün tahtayı düzenledim.', etiketler: [] });
    const cop = await ekle('notlar', { projeId: p.id, tur: 'not', baslik: 'Çöpte', govde: sahte.github, etiketler: [] });
    await guncelle('notlar', cop.id, cop.rev, { copte: true });
    const dosya = await dosyaEkle(p.id, { ad: 'ayarlar.txt', mime: 'text/plain', veri: kodla(`token = ${sahte.github}`) });
    const gorsel = await dosyaEkle(p.id, { ad: 'ekran.png', mime: 'image/png', veri: kodla(sahte.ozel) });

    const v = await devirVerisiOku(p.id);
    const hepsi = await hassasIcerikTara(v, new Set([dosya.id, gorsel.id]));
    expect(hepsi.map((b) => b.yer)).toEqual(['Not “Kurulum”', 'Dosya “ayarlar.txt”']);
    expect(JSON.stringify(hepsi)).not.toContain(sahte.anthropic);
    expect(hepsi[1].turler).toContain('GitHub token');

    // Dışarıda bırakılan dosya taranmaz.
    const secimsiz = await hassasIcerikTara(v, new Set());
    expect(secimsiz.map((b) => b.yer)).toEqual(['Not “Kurulum”']);
  });
});
