#!/usr/bin/env node
// Drawnix'i K-004'e göre hazırlar: sabit commit, değiştirilmemiş kaynak,
// numaralı yamalar (0001 npm overrides, 0002 Türkçe arayüz) ve depoda tutulan kilit dosyası.
// Çıktı: vendor/drawnix (git'e girmez). Windows, macOS ve Linux'ta çalışır.
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const KOK = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COMMIT = 'b138ff867943ddff6c4c79560e10ab6ee3b5600e';
const DEPO = 'https://github.com/plait-board/drawnix';
const HEDEF = join(KOK, 'vendor', 'drawnix');
// Sırayla uygulanır. Yeni yama eklenince bu listeye yazılır.
const YAMALAR = ['0001-guvenlik-overrides.patch', '0002-turkce-arayuz.patch'].map((ad) =>
  join(KOK, 'docs', 'yamalar', ad)
);
const KILIT = join(KOK, 'docs', 'yamalar', 'kilit', 'package-lock.json');
const ISARET = join(HEDEF, '.proje-studyo-hazir');
const windows = process.platform === 'win32';

function calistir(komut, argumanlar, cwd = HEDEF) {
  console.log(`> ${komut} ${argumanlar.join(' ')}`);
  execFileSync(komut, argumanlar, { cwd, stdio: 'inherit', shell: windows });
}

// İşaret, commit + her yamanın + kilidin içeriğine bağlıdır; biri değişirse kurulum yenilenir.
const ozet = createHash('sha256');
for (const yol of [...YAMALAR, KILIT]) ozet.update(readFileSync(yol));
const beklenen = `${COMMIT}\n${ozet.digest('hex')}\n`;
if (existsSync(ISARET) && readFileSync(ISARET, 'utf8') === beklenen) {
  console.log('Drawnix zaten hazır:', HEDEF);
  process.exit(0);
}

rmSync(HEDEF, { recursive: true, force: true });
mkdirSync(HEDEF, { recursive: true });
calistir('git', ['init', '-q']);
// Windows'ta core.autocrlf açıksa kaynak CRLF olur ve LF yamalar uymaz.
calistir('git', ['config', 'core.autocrlf', 'false']);
calistir('git', ['remote', 'add', 'origin', DEPO]);
calistir('git', ['fetch', '-q', '--depth', '1', 'origin', COMMIT]);
calistir('git', ['-c', 'advice.detachedHead=false', 'checkout', '-q', 'FETCH_HEAD']);

const gercek = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: HEDEF, shell: windows }).toString().trim();
if (gercek !== COMMIT) {
  throw new Error(`Beklenmeyen commit: ${gercek}`);
}

for (const yama of YAMALAR) {
  calistir('git', ['apply', '--whitespace=nowarn', yama]);
}
// Kilit, upstream kilidinin npmmirror adresleri npmjs.org'a çevrilmiş ve
// yama 0001 ile yeniden çözülmüş hâlidir. npm ci her paketi integrity ile doğrular.
copyFileSync(KILIT, join(HEDEF, 'package-lock.json'));
calistir('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund']);

writeFileSync(ISARET, beklenen);
console.log('Drawnix hazır:', HEDEF);
