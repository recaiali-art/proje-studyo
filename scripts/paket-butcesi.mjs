#!/usr/bin/env node
// K-011 performans bütçesi: derlenmiş uygulama (dist) en çok 6 MB.
// Kullanım: node scripts/paket-butcesi.mjs app/dist
// Ayrıca ilk açılışta indirilen dosyaların (index.html'in doğrudan istediği
// betik ve stiller) ham ve gzip boyutunu raporlar; bu, tablette ilk açılış
// süresinin vekilidir ve şimdilik yalnız bilgi amaçlıdır.
// Bütçe aşılırsa çıkış kodu 1 olur. Ek paket kullanmaz.
import { readFileSync, readdirSync, statSync, appendFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUTCE = 6_000_000; // bayt (6 MB, ondalık; MiB'dan daha sıkı)

const kok = resolve(process.argv[2] ?? 'app/dist');

function dosyalar(klasor) {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    return statSync(yol).isDirectory() ? dosyalar(yol) : [yol];
  });
}

const mb = (b) => `${(b / 1e6).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MB`;
const kb = (b) => `${Math.round(b / 1e3).toLocaleString('tr-TR')} kB`;

const liste = dosyalar(kok)
  .filter((y) => !y.endsWith('.map'))
  .map((y) => ({ yol: relative(kok, y).replaceAll('\\', '/'), bayt: statSync(y).size }))
  .sort((a, b) => b.bayt - a.bayt);
const toplam = liste.reduce((t, d) => t + d.bayt, 0);

// İlk açılış: index.html'in doğrudan yüklediği dosyalar.
const html = readFileSync(join(kok, 'index.html'), 'utf8');
const ilk = [...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="\.?\/?([^"]+\.(?:js|css))"/g)].map((e) => e[1]);
let ilkHam = Buffer.byteLength(html);
let ilkGzip = gzipSync(html).length;
for (const yol of new Set(ilk)) {
  const icerik = readFileSync(join(kok, yol));
  ilkHam += icerik.length;
  ilkGzip += gzipSync(icerik).length;
}

const gecti = toplam <= BUTCE;
const satirlar = [
  `## Paket bütçesi (K-011)`,
  ``,
  `| Ölçü | Değer | Bütçe |`,
  `| --- | --- | --- |`,
  `| dist toplamı (${liste.length} dosya, .map hariç) | ${mb(toplam)} | ${mb(BUTCE)} ${gecti ? '✅' : '❌'} |`,
  `| İlk açılış yükü (index.html + ${new Set(ilk).size} dosya), ham | ${kb(ilkHam)} | bilgi |`,
  `| İlk açılış yükü, gzip | ${kb(ilkGzip)} | bilgi |`,
  ``,
  `En büyük 5 dosya: ${liste
    .slice(0, 5)
    .map((d) => `${d.yol} (${kb(d.bayt)})`)
    .join(', ')}`,
];
console.log(satirlar.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, satirlar.join('\n') + '\n');

if (!gecti) {
  console.error(`\nHATA: dist ${mb(toplam)}; bütçe ${mb(BUTCE)} (K-011). Aşım sürüm engelidir.`);
  process.exit(1);
}
console.log('\nSONUÇ: bütçe içinde');
