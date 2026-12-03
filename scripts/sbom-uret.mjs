#!/usr/bin/env node
// Üretim SBOM'u ve üçüncü taraf lisans dosyasını üretir.
//
// Yöntem: uygulamayı geçici bir klasöre gerçekten derler ve derlenen paketlere
// giren her modülü kaydeder. Yalnız tarayıcıya giden kod sayılır; geliştirme
// araçları (vite, sass, typescript...) ve ağaçtan atılan kod sayılmaz.
//
// Kullanım (depo kökünde, önce `node scripts/drawnix-hazirla.mjs` ve `cd app && npm ci`):
//   node scripts/sbom-uret.mjs            # dosyaları yazar
//   node scripts/sbom-uret.mjs --denetle  # dosyalar güncel değilse 1 ile çıkar
//   node scripts/sbom-uret.mjs --liste    # yalnız bileşen listesini yazar, dosya üretmez
//
// Çıktılar:
//   docs/lisans/sbom.cdx.json                 CycloneDX 1.6 SBOM
//   docs/lisans/bilesenler.csv                okunabilir özet
//   app/public/ucuncu-taraf-lisanslari.txt    tüm lisans metinleri; dağıtımla birlikte gider
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KOK = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(KOK, 'app');
const DRAWNIX = join(KOK, 'vendor', 'drawnix');
const LISANS_KLASORU = join(KOK, 'docs', 'lisans');
const EK_LISANSLAR = join(LISANS_KLASORU, 'ek-lisanslar');
const CIKTI_SBOM = join(LISANS_KLASORU, 'sbom.cdx.json');
const CIKTI_CSV = join(LISANS_KLASORU, 'bilesenler.csv');
const CIKTI_METIN = join(APP, 'public', 'ucuncu-taraf-lisanslari.txt');
const DRAWNIX_COMMIT = 'b138ff867943ddff6c4c79560e10ab6ee3b5600e';
const denetle = process.argv.includes('--denetle');

// Dağıtıma uygun bulunan lisanslar. Listede olmayan bir lisans çıkarsa betik durur
// ve inceleme ister (docs/lisans/README.md).
const IZINLI = new Set([
  'MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', '0BSD', 'Unlicense',
  'OFL-1.1', 'Zlib', 'BlueOak-1.0.0', 'CC0-1.0', 'Python-2.0',
]);
// Koşullu kabul: dağıtılabilir ama ek yükümlülüğü var. Yükümlülük lisans dosyasına not olarak yazılır.
const KOSULLU = {
  'EPL-2.0':
    'Eclipse Public License 2.0 (zayıf copyleft). Pafta bu bileşeni değiştirmeden, nesne kodu ' +
    '(küçültülmüş JavaScript) olarak dağıtır. EPL-2.0 madde 3.2 gereği kaynak kodu EPL-2.0 ' +
    'altında şu adreslerden edinilebilir:',
};
const KAYNAK_ADRESI = {
  'elkjs@0.9.3': [
    'https://github.com/kieler/elkjs/tree/0.9.3',
    'https://registry.npmjs.org/elkjs/-/elkjs-0.9.3.tgz',
    'https://github.com/eclipse/elk (elkjs\'in derlendiği Eclipse Layout Kernel Java kaynağı)',
  ],
};
const ESLEME = JSON.parse(readFileSync(join(EK_LISANSLAR, 'esleme.json'), 'utf8'));
// Paket kendi lisans beyanında birden çok seçenek sunuyorsa (OR) seçtiğimiz lisans.
const SECIM = {
  '(MPL-2.0 OR Apache-2.0)': 'Apache-2.0',
  '(MIT OR GPL-3.0-or-later)': 'MIT',
  '(MIT OR Apache-2.0)': 'MIT',
  '(AFL-2.1 OR BSD-3-Clause)': 'BSD-3-Clause',
};

if (!existsSync(join(DRAWNIX, '.proje-studyo-hazir'))) {
  console.error('Drawnix hazır değil. Önce: node scripts/drawnix-hazirla.mjs');
  process.exit(2);
}
if (!existsSync(join(APP, 'node_modules'))) {
  console.error('Uygulama bağımlılıkları kurulu değil. Önce: cd app && npm ci --ignore-scripts');
  process.exit(2);
}

// 1) Derle ve derlemeye giren modülleri topla.
const require = createRequire(join(APP, 'package.json'));
const vite = await import(pathToFileURL(require.resolve('vite')).href);
const gecici = mkdtempSync(join(tmpdir(), 'pafta-sbom-'));
const moduller = new Set();
try {
  await vite.build({
    root: APP,
    configFile: join(APP, 'vite.config.ts'),
    logLevel: 'error',
    build: { outDir: gecici, emptyOutDir: true, sourcemap: false },
    plugins: [
      {
        name: 'pafta-sbom-toplayici',
        apply: 'build',
        generateBundle(_s, paket) {
          for (const parca of Object.values(paket)) {
            if (parca.type !== 'chunk') continue;
            for (const [id, bilgi] of Object.entries(parca.modules)) {
              // Ağaçtan tamamen atılan modül dağıtıma girmez; CSS ise ayrı dosyaya gider.
              if (bilgi.renderedLength > 0 || /\.(s?css)(\?|$)/.test(id)) moduller.add(id);
            }
          }
          // CSS içinden gelen yazı tipi gibi dosyalar.
          for (const id of this.getModuleIds()) {
            if (/\.(woff2?|ttf|otf|png|svg|jpe?g|gif)(\?|$)/.test(id)) moduller.add(id);
          }
        },
      },
    ],
  });
} finally {
  rmSync(gecici, { recursive: true, force: true });
}

// 2) Modülleri paketlere eşle.
function paketKoku(dosya) {
  const nm = dosya.lastIndexOf(`${sep}node_modules${sep}`);
  if (nm < 0) return null;
  const parcalar = dosya.slice(nm + 14).split(sep);
  const ad = parcalar[0].startsWith('@') ? `${parcalar[0]}/${parcalar[1]}` : parcalar[0];
  return join(dosya.slice(0, nm + 14), ad);
}

const paketler = new Map(); // kök klasör -> { ad, surum, ... }
let drawnixKaynak = 0;
let uygulamaKaynak = 0;
for (const hamId of moduller) {
  const id = hamId.replace(/^\0/, '').split('?')[0];
  if (!id.startsWith('/') && !/^[A-Za-z]:[\\/]/.test(id)) continue; // sanal modüller
  const dosya = resolve(id);
  const kok = paketKoku(dosya);
  if (kok) {
    if (!paketler.has(kok)) paketler.set(kok, { kok });
  } else if (dosya.startsWith(DRAWNIX + sep)) drawnixKaynak++;
  else if (dosya.startsWith(APP + sep)) uygulamaKaynak++;
}

const kilitler = [
  { klasor: DRAWNIX, kilit: JSON.parse(readFileSync(join(DRAWNIX, 'package-lock.json'), 'utf8')) },
  { klasor: APP, kilit: JSON.parse(readFileSync(join(APP, 'package-lock.json'), 'utf8')) },
];

function lisansDosyalari(kok) {
  return readdirSync(kok)
    .filter((d) => /^(licen[sc]e|copying|notice)([.-].*)?$/i.test(d) && statSync(join(kok, d)).isFile())
    .sort();
}

const bilesenler = [];
const sorunlar = [];
const gorulen = new Set();
for (const { kok } of paketler.values()) {
  const pj = JSON.parse(readFileSync(join(kok, 'package.json'), 'utf8'));
  const anahtar = `${pj.name}@${pj.version}`;
  // Aynı sürüm iki ayrı klasöre kurulmuş olabilir; bir kez sayılır.
  if (gorulen.has(anahtar)) continue;
  gorulen.add(anahtar);
  let kilitKaydi;
  for (const { klasor, kilit } of kilitler) {
    if (kok.startsWith(klasor + sep)) kilitKaydi = kilit.packages[relative(klasor, kok).split(sep).join('/')];
  }
  const beyan =
    (typeof pj.license === 'string' ? pj.license : pj.license?.type) ?? kilitKaydi?.license ?? ESLEME.lisans[anahtar] ?? null;
  const secilen = SECIM[beyan] ?? beyan;
  const dosyalar = lisansDosyalari(kok);
  const metinler = dosyalar.map((d) => ({ kaynak: d, metin: readFileSync(join(kok, d), 'utf8') }));
  const ek = ESLEME.metin[anahtar];
  if (ek) metinler.push({ kaynak: `docs/lisans/ek-lisanslar/${ek}`, metin: readFileSync(join(EK_LISANSLAR, ek), 'utf8') });
  if (!IZINLI.has(secilen) && !KOSULLU[secilen]) sorunlar.push(`${anahtar}: lisans "${beyan}" izinli listede değil`);
  if (KOSULLU[secilen] && !KAYNAK_ADRESI[anahtar]) sorunlar.push(`${anahtar}: ${secilen} için kaynak adresi yazılmamış`);
  if (metinler.length === 0) sorunlar.push(`${pj.name}@${pj.version}: pakette lisans metni yok; docs/lisans/ek-lisanslar/ altına ekleyin`);
  bilesenler.push({
    ad: pj.name,
    surum: pj.version,
    beyan,
    secilen,
    integrity: kilitKaydi?.integrity ?? null,
    kaynak: kilitKaydi?.resolved ?? null,
    depo: typeof pj.repository === 'string' ? pj.repository : pj.repository?.url ?? null,
    not: KOSULLU[secilen] ? `${KOSULLU[secilen]}\n${KAYNAK_ADRESI[anahtar].map((a) => `  - ${a}`).join('\n')}` : null,
    metinler,
  });
}
bilesenler.sort((a, b) => (a.ad === b.ad ? a.surum.localeCompare(b.surum) : a.ad.localeCompare(b.ad)));

// Drawnix kaynağı node_modules dışından, doğrudan derlenir.
const drawnixLisans = readFileSync(join(DRAWNIX, 'LICENSE'), 'utf8');
const outfit = bilesenler.find((b) => b.ad === '@fontsource/outfit');

// 3) Çıktıları üret.
const purl = (b) => `pkg:npm/${b.ad.startsWith('@') ? '%40' + b.ad.slice(1) : b.ad}@${b.surum}`;
const sha512 = (i) => (i?.startsWith('sha512-') ? Buffer.from(i.slice(7), 'base64').toString('hex') : null);
const appPj = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8'));

const sbom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.6',
  version: 1,
  metadata: {
    tools: { components: [{ type: 'application', name: 'scripts/sbom-uret.mjs' }] },
    component: {
      type: 'application',
      'bom-ref': 'pafta',
      name: 'Pafta',
      version: appPj.version,
      licenses: [{ license: { id: 'MIT' } }],
      externalReferences: [{ type: 'vcs', url: 'https://github.com/recaiali-art/proje-studyo' }],
    },
    properties: [
      { name: 'pafta:kapsam', value: 'Yalnız üretim derlemesine (app/dist) giren kod; geliştirme araçları hariç.' },
      { name: 'pafta:uygulama-kaynak-modul', value: String(uygulamaKaynak) },
    ],
  },
  components: [
    {
      type: 'library',
      'bom-ref': 'drawnix',
      name: 'drawnix',
      version: DRAWNIX_COMMIT,
      description: `Kaynaktan derlenir (${drawnixKaynak} modül), yamalar 0001 ve 0002 uygulanmış.`,
      licenses: [{ license: { id: 'MIT' } }],
      pedigree: { patches: [
        { type: 'unofficial', diff: { url: 'https://github.com/recaiali-art/proje-studyo/blob/main/docs/yamalar/0001-guvenlik-overrides.patch' } },
        { type: 'unofficial', diff: { url: 'https://github.com/recaiali-art/proje-studyo/blob/main/docs/yamalar/0002-turkce-arayuz.patch' } },
      ] },
      externalReferences: [{ type: 'vcs', url: `https://github.com/plait-board/drawnix/tree/${DRAWNIX_COMMIT}` }],
    },
    ...bilesenler.map((b) => {
      const ozet = sha512(b.integrity);
      const c = {
        type: 'library',
        'bom-ref': purl(b),
        name: b.ad,
        version: b.surum,
        purl: purl(b),
        licenses: b.beyan?.includes(' OR ') ? [{ expression: b.beyan }] : [{ license: { id: b.beyan } }],
      };
      if (ozet) c.hashes = [{ alg: 'SHA-512', content: ozet }];
      const ref = [];
      if (b.kaynak) ref.push({ type: 'distribution', url: b.kaynak });
      if (b.depo) ref.push({ type: 'vcs', url: b.depo.replace(/^git\+/, '') });
      if (ref.length) c.externalReferences = ref;
      if (b.secilen !== b.beyan) c.properties = [{ name: 'pafta:secilen-lisans', value: b.secilen }];
      return c;
    }),
  ],
};
const sbomMetni = JSON.stringify(sbom, null, 2) + '\n';

const csvAlan = (v) => (/[",\n]/.test(v ?? '') ? `"${String(v).replace(/"/g, '""')}"` : v ?? '');
const csvMetni =
  ['ad,surum,beyan_edilen_lisans,secilen_lisans,lisans_metni_kaynagi',
    `drawnix,${DRAWNIX_COMMIT},MIT,MIT,vendor/drawnix/LICENSE`,
    ...bilesenler.map((b) => [b.ad, b.surum, b.beyan, b.secilen, b.metinler.map((m) => m.kaynak).join(' + ')].map(csvAlan).join(','))]
    .join('\n') + '\n';

const cizgi = '='.repeat(78);
const bolumler = [
  `Pafta — üçüncü taraf bileşenler ve lisansları
Bu dosya scripts/sbom-uret.mjs ile otomatik üretilir; elle düzenlemeyin.
Pafta'nın özgün kodu MIT lisanslıdır: https://github.com/recaiali-art/proje-studyo/blob/main/LICENSE
Aşağıdaki ${bilesenler.length + 1} bileşen uygulamanın içinde dağıtılır.`,
  `drawnix (${DRAWNIX_COMMIT})
https://github.com/plait-board/drawnix
Lisans: MIT. Kaynaktan derlenir; Pafta yamaları: docs/yamalar/.

${drawnixLisans.trim()}

--- Drawnix içindeki Excalidraw kaynaklı bölümler ---
Drawnix'in island, stack, tool-button bileşenleri ve tahta olay kodunun bir kısmı
"Credits to excalidraw" notuyla Excalidraw'dan uyarlanmıştır.

${readFileSync(join(EK_LISANSLAR, 'excalidraw.txt'), 'utf8').trim()}`,
  ...bilesenler.map((b) => {
    let baslik = `${b.ad} ${b.surum}\nLisans: ${b.beyan}${b.secilen !== b.beyan ? ` (Pafta için seçilen: ${b.secilen})` : ''}${b.depo ? `\n${b.depo.replace(/^git\+/, '')}` : ''}`;
    if (b.not) baslik += `\n\n${b.not}`;
    return [baslik, ...b.metinler.map((m) => `--- ${m.kaynak} ---\n${m.metin.trim()}`)].join('\n\n');
  }),
];
if (!outfit) sorunlar.push('@fontsource/outfit derlemede bulunamadı');
const lisansMetni = bolumler.join(`\n\n${cizgi}\n\n`) + '\n';

if (process.argv.includes('--liste')) {
  process.stdout.write(csvMetni);
  if (sorunlar.length) console.error('Sorunlar:\n- ' + sorunlar.join('\n- '));
  process.exit(0);
}
if (sorunlar.length) {
  console.error('Lisans incelemesi gereken bileşenler:\n- ' + sorunlar.join('\n- '));
  process.exit(1);
}

const ciktilar = [
  [CIKTI_SBOM, sbomMetni],
  [CIKTI_CSV, csvMetni],
  [CIKTI_METIN, lisansMetni],
];
if (denetle) {
  const eski = ciktilar.filter(([yol, metin]) => !existsSync(yol) || readFileSync(yol, 'utf8') !== metin);
  if (eski.length) {
    console.error('Güncel değil: ' + eski.map(([y]) => relative(KOK, y)).join(', '));
    console.error('Çalıştırın: node scripts/sbom-uret.mjs');
    process.exit(1);
  }
  console.log(`SBOM güncel: ${bilesenler.length + 1} bileşen.`);
} else {
  for (const [yol, metin] of ciktilar) writeFileSync(yol, metin);
  const h = createHash('sha256').update(sbomMetni).digest('hex').slice(0, 12);
  console.log(`${bilesenler.length + 1} bileşen yazıldı (SBOM sha256 ${h}…).`);
}
