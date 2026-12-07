import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = dirname(fileURLToPath(import.meta.url));
const drawnix = resolve(kok, '../vendor/drawnix');

if (!existsSync(join(drawnix, '.proje-studyo-hazir'))) {
  throw new Error('Drawnix hazır değil. Önce: npm run hazirla');
}

// Derlenen tüm dosyaları önbelleğe alan küçük service worker.
// Ek paket kullanılmaz; liste ve sürüm derleme anında üretilir.
function servisCalisani(): Plugin {
  return {
    name: 'proje-studyo-servis-calisani',
    apply: 'build',
    generateBundle(_secenekler, paket) {
      const genel = readdirSync(join(kok, 'public'));
      const dosyalar = ['./', ...Object.keys(paket), ...genel]
        .filter((d) => !d.endsWith('.map'))
        .map((d) => (d === './' ? d : `./${d}`));
      const surum = createHash('sha256').update(dosyalar.sort().join('\n')).digest('hex').slice(0, 12);
      const kod = `// Otomatik üretildi: proje-studyo servis çalışanı
const SURUM = 'proje-studyo-${surum}';
const DOSYALAR = ${JSON.stringify(dosyalar)};
// cache: 'reload' tarayıcının HTTP önbelleğini atlar. Pages HTML'i 10 dk önbellekte tutar;
// atlanmazsa art arda yayında eski index.html yeni önbelleğe girer, artık olmayan JS'i ister
// ve uygulama beyaz ekranda kalır. Ayrıca index.html'in istediği her dosya listede olmalı;
// değilse kurulum başarısız sayılır ve çalışan eski sürüm yerinde kalır.
self.addEventListener('install', (o) => {
  o.waitUntil(
    caches.open(SURUM)
      .then((c) =>
        c.addAll(DOSYALAR.map((d) => new Request(d, { cache: 'reload' })))
          .then(() => c.match('./'))
          .then((y) => y.text())
          .then((html) => {
            const eksik = [...html.matchAll(/(?:src|href)="\\.\\/(assets\\/[^"]+)"/g)]
              .map((e) => './' + e[1])
              .filter((d) => !DOSYALAR.includes(d));
            if (eksik.length) throw new Error('index.html bu sürüme ait değil: ' + eksik.join(', '));
          })
          .catch((h) => caches.delete(SURUM).then(() => { throw h; }))
      )
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', (o) => {
  o.waitUntil(
    caches.keys()
      .then((adlar) => Promise.all(adlar.filter((a) => a !== SURUM).map((a) => caches.delete(a))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (o) => {
  const istek = o.request;
  if (istek.method !== 'GET' || new URL(istek.url).origin !== self.location.origin) return;
  if (istek.mode === 'navigate') {
    o.respondWith(caches.match('./', { ignoreSearch: true }).then((y) => y || fetch(istek)));
    return;
  }
  o.respondWith(caches.match(istek, { ignoreSearch: true }).then((y) => y || fetch(istek)));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: kod });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), servisCalisani()],
  // Ayarlar ekranındaki sürüm (package.json) ve derleme bilgisi: CI'da commit'in kısa kodu, yerelde 'yerel'.
  define: {
    __SURUM__: JSON.stringify(JSON.parse(readFileSync(join(kok, 'package.json'), 'utf8')).version),
    __DERLEME__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? 'yerel'),
  },
  resolve: {
    alias: {
      '@drawnix/drawnix': join(drawnix, 'packages/drawnix/src/index.ts'),
      '@plait-board/react-board': join(drawnix, 'packages/react-board/src/index.ts'),
      '@plait-board/react-text': join(drawnix, 'packages/react-text/src/index.ts'),
      // Adapter (DrawnixTahta.tsx) seçim ve not bağı için Drawnix'in kullandığı aynı @plait/core kopyasını kullanır.
      '@plait/core': join(drawnix, 'node_modules/@plait/core/fesm2022/plait-core.mjs'),
      // Zihin haritası dalını çoğaltma düzeltmesi (DrawnixTahta.tsx) için aynı @plait/mind kopyası.
      '@plait/mind': join(drawnix, 'node_modules/@plait/mind/fesm2022/plait-mind.mjs'),
    },
    dedupe: ['react', 'react-dom'],
  },
  server: {
    host: '127.0.0.1',
    fs: { allow: [kok, drawnix] },
  },
  preview: { host: '127.0.0.1' },
  build: {
    target: 'es2022',
    commonjsOptions: { transformMixedEsModules: true },
  },
});
