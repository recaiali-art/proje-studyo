// Ek paketsiz, küçük ZIP okuyucu/yazıcı (F11). Yazarken sıkıştırmasız (STORE)
// yazar; okurken STORE ve DEFLATE (tarayıcının DecompressionStream'i ile) okur.
// ZIP64, şifreli giriş ve çok parçalı arşiv desteklenmez; bunlar açık mesajla reddedilir.
// Sınırlar açmadan önce, merkez dizindeki bildirilen boyutlarla denetlenir; açtıktan
// sonra gerçek boyut ve CRC-32 yeniden denetlenir (zip bombası ve bozulmaya karşı).

export class ZipHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj);
    this.name = 'ZipHatasi';
  }
}

const CRC_TABLO = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(veri: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < veri.length; i++) c = CRC_TABLO[(c ^ veri[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export type ZipGirisi = { ad: string; veri: Uint8Array };

function dosZamani(tarih: Date): [number, number] {
  const yil = Math.max(1980, tarih.getUTCFullYear());
  const zaman = (tarih.getUTCHours() << 11) | (tarih.getUTCMinutes() << 5) | (tarih.getUTCSeconds() >> 1);
  const gun = ((yil - 1980) << 9) | ((tarih.getUTCMonth() + 1) << 5) | tarih.getUTCDate();
  return [zaman, gun];
}

/** Sıkıştırmasız ZIP üretir. Adlar UTF-8 olarak işaretlenir. */
export function zipYaz(girisler: ZipGirisi[], tarih = new Date()): Uint8Array {
  const kodla = new TextEncoder();
  const [zaman, gun] = dosZamani(tarih);
  const yerel: Uint8Array[] = [];
  const merkez: Uint8Array[] = [];
  let konum = 0;
  for (const g of girisler) {
    const ad = kodla.encode(g.ad);
    const crc = crc32(g.veri);
    const b = new Uint8Array(30 + ad.length);
    const v = new DataView(b.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x0800, true); // UTF-8 ad
    v.setUint16(8, 0, true); // STORE
    v.setUint16(10, zaman, true);
    v.setUint16(12, gun, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, g.veri.length, true);
    v.setUint32(22, g.veri.length, true);
    v.setUint16(26, ad.length, true);
    b.set(ad, 30);
    yerel.push(b, g.veri);

    const m = new Uint8Array(46 + ad.length);
    const mv = new DataView(m.buffer);
    mv.setUint32(0, 0x02014b50, true);
    mv.setUint16(4, 20, true);
    mv.setUint16(6, 20, true);
    mv.setUint16(8, 0x0800, true);
    mv.setUint16(10, 0, true);
    mv.setUint16(12, zaman, true);
    mv.setUint16(14, gun, true);
    mv.setUint32(16, crc, true);
    mv.setUint32(20, g.veri.length, true);
    mv.setUint32(24, g.veri.length, true);
    mv.setUint16(28, ad.length, true);
    mv.setUint32(42, konum, true);
    m.set(ad, 46);
    merkez.push(m);
    konum += b.length + g.veri.length;
  }
  const merkezBoyu = merkez.reduce((t, m) => t + m.length, 0);
  const son = new Uint8Array(22);
  const sv = new DataView(son.buffer);
  sv.setUint32(0, 0x06054b50, true);
  sv.setUint16(8, girisler.length, true);
  sv.setUint16(10, girisler.length, true);
  sv.setUint32(12, merkezBoyu, true);
  sv.setUint32(16, konum, true);

  const toplam = konum + merkezBoyu + son.length;
  const cikti = new Uint8Array(toplam);
  let i = 0;
  for (const parca of [...yerel, ...merkez, son]) {
    cikti.set(parca, i);
    i += parca.length;
  }
  return cikti;
}

export type ZipSinirlari = {
  /** Açılmış içeriğin toplamı. */
  toplam: number;
  /** Ada göre tek girişin en büyük açılmış boyutu. */
  giris: (ad: string) => number;
  /** Kabul edilen ad kalıbı (yol geçişine karşı). */
  ad: RegExp;
  /** En çok giriş sayısı. */
  enCokGiris: number;
};

type MerkezGirisi = { ad: string; yontem: number; crc: number; sikisik: number; acik: number; yerelKonum: number };

async function ac(veri: Uint8Array, beklenen: number): Promise<Uint8Array> {
  const akis = new Blob([veri as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const okuyucu = akis.getReader();
  const parcalar: Uint8Array[] = [];
  let boy = 0;
  for (;;) {
    const { done, value } = await okuyucu.read();
    if (done) break;
    boy += value.length;
    if (boy > beklenen) {
      await okuyucu.cancel();
      throw new ZipHatasi('Yedekteki bir girişin açılmış boyutu bildirilenden büyük; yedek reddedildi.');
    }
    parcalar.push(value);
  }
  const sonuc = new Uint8Array(boy);
  let i = 0;
  for (const p of parcalar) {
    sonuc.set(p, i);
    i += p.length;
  }
  return sonuc;
}

/** ZIP'i denetleyerek açar. Herhangi bir kural çiğnenirse ZipHatasi atar; kısmi sonuç dönmez. */
export async function zipOku(veri: Uint8Array, sinir: ZipSinirlari): Promise<Map<string, Uint8Array>> {
  const v = new DataView(veri.buffer, veri.byteOffset, veri.byteLength);
  let son = -1;
  for (let i = veri.length - 22; i >= Math.max(0, veri.length - 22 - 0xffff); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      son = i;
      break;
    }
  }
  if (son < 0) throw new ZipHatasi('Bu dosya bir Pafta yedeği (ZIP) değil ya da bozuk.');
  if (v.getUint16(son + 4, true) !== 0 || v.getUint16(son + 6, true) !== 0) {
    throw new ZipHatasi('Çok parçalı ZIP desteklenmiyor.');
  }
  const sayi = v.getUint16(son + 10, true);
  const merkezBoyu = v.getUint32(son + 12, true);
  const merkezKonum = v.getUint32(son + 16, true);
  if (sayi === 0xffff || merkezKonum === 0xffffffff) throw new ZipHatasi('ZIP64 yedekler desteklenmiyor.');
  if (sayi > sinir.enCokGiris) throw new ZipHatasi(`Yedekte çok fazla giriş var (${sayi}); yedek reddedildi.`);
  if (merkezKonum + merkezBoyu > son) throw new ZipHatasi('ZIP dizini bozuk; yedek reddedildi.');

  const coz = new TextDecoder('utf-8', { fatal: true });
  const girisler: MerkezGirisi[] = [];
  let i = merkezKonum;
  let toplam = 0;
  const adlar = new Set<string>();
  for (let n = 0; n < sayi; n++) {
    if (i + 46 > son || v.getUint32(i, true) !== 0x02014b50) throw new ZipHatasi('ZIP dizini bozuk; yedek reddedildi.');
    const bayrak = v.getUint16(i + 8, true);
    const yontem = v.getUint16(i + 10, true);
    const adBoyu = v.getUint16(i + 28, true);
    const ekBoyu = v.getUint16(i + 30, true);
    const yorumBoyu = v.getUint16(i + 32, true);
    let ad: string;
    try {
      ad = coz.decode(veri.subarray(i + 46, i + 46 + adBoyu));
    } catch {
      throw new ZipHatasi('Yedekte okunamayan bir dosya adı var; yedek reddedildi.');
    }
    const g: MerkezGirisi = {
      ad,
      yontem,
      crc: v.getUint32(i + 16, true),
      sikisik: v.getUint32(i + 20, true),
      acik: v.getUint32(i + 24, true),
      yerelKonum: v.getUint32(i + 42, true),
    };
    if (bayrak & 1) throw new ZipHatasi('Şifreli ZIP desteklenmiyor.');
    if (!sinir.ad.test(ad)) throw new ZipHatasi(`Yedekte beklenmeyen dosya yolu var (“${ad.slice(0, 80)}”); yedek reddedildi.`);
    if (adlar.has(ad)) throw new ZipHatasi(`Yedekte aynı ad iki kez geçiyor (“${ad}”); yedek reddedildi.`);
    if (yontem !== 0 && yontem !== 8) throw new ZipHatasi('Yedekte desteklenmeyen sıkıştırma yöntemi var.');
    if (g.acik > sinir.giris(ad)) throw new ZipHatasi(`“${ad}” izin verilenden büyük; yedek reddedildi.`);
    toplam += g.acik;
    if (toplam > sinir.toplam) throw new ZipHatasi('Yedeğin açılmış boyutu 250 MiB sınırını aşıyor; yedek reddedildi.');
    adlar.add(ad);
    girisler.push(g);
    i += 46 + adBoyu + ekBoyu + yorumBoyu;
  }

  const sonuc = new Map<string, Uint8Array>();
  for (const g of girisler) {
    const y = g.yerelKonum;
    if (y + 30 > merkezKonum || v.getUint32(y, true) !== 0x04034b50) throw new ZipHatasi('ZIP girişi bozuk; yedek reddedildi.');
    const bas = y + 30 + v.getUint16(y + 26, true) + v.getUint16(y + 28, true);
    if (bas + g.sikisik > merkezKonum) throw new ZipHatasi('ZIP girişi bozuk; yedek reddedildi.');
    const ham = veri.subarray(bas, bas + g.sikisik);
    const acik = g.yontem === 0 ? ham.slice() : await ac(ham, g.acik);
    if (acik.length !== g.acik || crc32(acik) !== g.crc) {
      throw new ZipHatasi(`“${g.ad}” bozuk (CRC uyuşmuyor); yedek reddedildi.`);
    }
    sonuc.set(g.ad, acik);
  }
  return sonuc;
}
