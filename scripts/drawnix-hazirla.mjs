#!/usr/bin/env node
// Drawnix'i K-004'e göre hazırlar: sabit commit, değiştirilmemiş kaynak,
// yama 0001 (npm overrides) ve depoda tutulan kilit dosyası.
// Çıktı: vendor/drawnix (git'e girmez). Windows, macOS ve Linux'ta çalışır.
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COMMIT = 'b138ff867943ddff6c4c79560e10ab6ee3b5600e';
const DEPO = 'https://github.com/plait-board/drawnix';
const HEDEF = join(KOK, 'vendor', 'drawnix');
const YAMA = join(KOK, 'docs', 'yamalar', '0001-guvenlik-overrides.patch');
const KILIT = join(KOK, 'docs', 'yamalar', 'kilit', 'package-lock.json');
const ISARET = join(HEDEF, '.proje-studyo-hazir');
const windows = process.platform === 'win32';

function calistir(komut, argumanlar, cwd = HEDEF) {
  console.log(`> ${komut} ${argumanlar.join(' ')}`);
  execFileSync(komut, argumanlar, { cwd, stdio: 'inherit', shell: windows });
}

const beklenen = `${COMMIT}\n${readFileSync(YAMA, 'utf8').length}\n${readFileSync(KILIT, 'utf8').length}\n`;
if (existsSync(ISARET) && readFileSync(ISARET, 'utf8') === beklenen) {
  console.log('Drawnix zaten hazır:', HEDEF);
  process.exit(0);
}

rmSync(HEDEF, { recursive: true, force: true });
mkdirSync(HEDEF, { recursive: true });
calistir('git', ['init', '-q']);
calistir('git', ['remote', 'add', 'origin', DEPO]);
calistir('git', ['fetch', '-q', '--depth', '1', 'origin', COMMIT]);
calistir('git', ['-c', 'advice.detachedHead=false', 'checkout', '-q', 'FETCH_HEAD']);

const gercek = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: HEDEF, shell: windows }).toString().trim();
if (gercek !== COMMIT) {
  throw new Error(`Beklenmeyen commit: ${gercek}`);
}

calistir('git', ['apply', YAMA]);
// Kilit, upstream kilidinin npmmirror adresleri npmjs.org'a çevrilmiş ve
// yama 0001 ile yeniden çözülmüş hâlidir. npm ci her paketi integrity ile doğrular.
copyFileSync(KILIT, join(HEDEF, 'package-lock.json'));
calistir('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund']);

writeFileSync(ISARET, beklenen);
console.log('Drawnix hazır:', HEDEF);
