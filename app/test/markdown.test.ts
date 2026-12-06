// F5 Markdown not görünümü: çözücü ve güvenlik (F5-T03). Ekran: scripts/markdown_test.py.
import { describe, expect, it } from 'vitest';
import { guvenliAdres, markdownCoz, satirici } from '../src/notlar/markdown';

describe('satır içi biçimler', () => {
  it('kalın, italik, kod ve satır sonu', () => {
    expect(satirici('a **kalın** ve *eğik* `kod`\nalt')).toEqual([
      { t: 'metin', m: 'a ' },
      { t: 'kalin', ic: [{ t: 'metin', m: 'kalın' }] },
      { t: 'metin', m: ' ve ' },
      { t: 'italik', ic: [{ t: 'metin', m: 'eğik' }] },
      { t: 'metin', m: ' ' },
      { t: 'kod', m: 'kod' },
      { t: 'satir' },
      { t: 'metin', m: 'alt' },
    ]);
    expect(satirici('__kalın__')).toEqual([{ t: 'kalin', ic: [{ t: 'metin', m: 'kalın' }] }]);
  });

  it('kod içinde biçim çözülmez, kaçış düz metin verir', () => {
    expect(satirici('`**x**`')).toEqual([{ t: 'kod', m: '**x**' }]);
    expect(satirici('\\*yıldız\\*')).toEqual([{ t: 'metin', m: '*yıldız*' }]);
    expect(satirici('2 * 3 * 4')).toEqual([{ t: 'metin', m: '2 * 3 * 4' }]);
    expect(satirici('dosya_adi_uzun')).toEqual([{ t: 'metin', m: 'dosya_adi_uzun' }]);
  });

  it('bağlantılar: yalnız http(s) ve mailto', () => {
    expect(satirici('[Depo](https://github.com/o/r)')).toEqual([
      { t: 'baglanti', adres: 'https://github.com/o/r', ic: [{ t: 'metin', m: 'Depo' }] },
    ]);
    expect(satirici('bak https://ornek.com/a, sonra')).toEqual([
      { t: 'metin', m: 'bak ' },
      { t: 'baglanti', adres: 'https://ornek.com/a', ic: [{ t: 'metin', m: 'https://ornek.com/a' }] },
      { t: 'metin', m: ', sonra' },
    ]);
    expect(satirici('[tıkla](javascript:alert(1))')).toEqual([{ t: 'metin', m: '[tıkla](javascript:alert(1))' }]);
    expect(satirici('[x](data:text/html,hi)')).toEqual([{ t: 'metin', m: '[x](data:text/html,hi)' }]);
    expect(guvenliAdres('mailto:a@b.c')).toBe(true);
    expect(guvenliAdres(' JavaScript:alert(1)')).toBe(false);
    expect(guvenliAdres('vbscript:x')).toBe(false);
  });
});

describe('bloklar', () => {
  it('başlık, paragraf, çizgi', () => {
    expect(markdownCoz('# Bir\n## İki ##\n#### Dört\n\nmetin\nikinci\n\n---')).toEqual([
      { t: 'baslik', d: 1, ic: [{ t: 'metin', m: 'Bir' }] },
      { t: 'baslik', d: 2, ic: [{ t: 'metin', m: 'İki' }] },
      { t: 'baslik', d: 3, ic: [{ t: 'metin', m: 'Dört' }] },
      { t: 'paragraf', ic: [{ t: 'metin', m: 'metin' }, { t: 'satir' }, { t: 'metin', m: 'ikinci' }] },
      { t: 'cizgi' },
    ]);
    expect(markdownCoz('#etiket')).toEqual([{ t: 'paragraf', ic: [{ t: 'metin', m: '#etiket' }] }]);
  });

  it('listeler, yapılacaklar ve devam satırı', () => {
    const [l1, l2] = markdownCoz('- [ ] süt\n- [x] ekmek\n  taze\n* düz\n\n3. üç\n4) dört');
    expect(l1).toEqual({
      t: 'liste',
      sirali: false,
      baslangic: 1,
      ogeler: [
        { ic: [{ t: 'metin', m: 'süt' }], isaret: false },
        { ic: [{ t: 'metin', m: 'ekmek' }, { t: 'satir' }, { t: 'metin', m: 'taze' }], isaret: true },
        { ic: [{ t: 'metin', m: 'düz' }], isaret: null },
      ],
    });
    expect(l2).toMatchObject({ t: 'liste', sirali: true, baslangic: 3, ogeler: [{ isaret: null }, { isaret: null }] });
  });

  it('kod bloğu olduğu gibi, alıntı içinde biçim', () => {
    expect(markdownCoz('```js\nconst a = **1**;\n\n# değil\n```\nsonra')).toEqual([
      { t: 'kod', metin: 'const a = **1**;\n\n# değil' },
      { t: 'paragraf', ic: [{ t: 'metin', m: 'sonra' }] },
    ]);
    expect(markdownCoz('```\nkapanmadı')).toEqual([{ t: 'kod', metin: 'kapanmadı' }]);
    expect(markdownCoz('> **not**\n> - a')).toEqual([
      {
        t: 'alinti',
        bloklar: [
          { t: 'paragraf', ic: [{ t: 'kalin', ic: [{ t: 'metin', m: 'not' }] }] },
          { t: 'liste', sirali: false, baslangic: 1, ogeler: [{ ic: [{ t: 'metin', m: 'a' }], isaret: null }] },
        ],
      },
    ]);
  });

  it('F5-T03: HTML ve script düz metin kalır', () => {
    const metin = '<script>alert(1)</script>\n<img src=x onerror=alert(2)>';
    expect(markdownCoz(metin)).toEqual([
      { t: 'paragraf', ic: [{ t: 'metin', m: '<script>alert(1)</script>' }, { t: 'satir' }, { t: 'metin', m: '<img src=x onerror=alert(2)>' }] },
    ]);
  });

  it('Windows satır sonları ve boş metin', () => {
    expect(markdownCoz('a\r\nb')).toEqual([{ t: 'paragraf', ic: [{ t: 'metin', m: 'a' }, { t: 'satir' }, { t: 'metin', m: 'b' }] }]);
    expect(markdownCoz('')).toEqual([]);
    expect(markdownCoz('\n  \n')).toEqual([]);
  });
});
