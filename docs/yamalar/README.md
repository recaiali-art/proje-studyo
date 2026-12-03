# Drawnix yamaları

[K-004](../kararlar.md) gereği Drawnix kaynağı değiştirilmez; zorunlu değişiklikler burada ayrı, numaralı ve geri alınabilir yamalar olarak tutulur. Yamalar sabit referans `b138ff867943ddff6c4c79560e10ab6ee3b5600e` için hazırlanmıştır. 2026-12-03 itibarıyla upstream `develop` dalı da bu commit'tedir; daha yeni sürüm yoktur.

| Yama | Amaç | Durum |
|---|---|---|
| [0001-guvenlik-overrides.patch](0001-guvenlik-overrides.patch) | Üretim bağımlılıklarındaki 6 audit bulgusunu npm `overrides` ile kapatır | Deney kopyasında doğrulandı |
| [0002-turkce-arayuz.patch](0002-turkce-arayuz.patch) | Drawnix arayüzüne Türkçe (`tr`) dil ekler | Derleme, i18n testleri ve internetsiz test geçti |

Yamalar [hazırlama betiğinde](../../scripts/drawnix-hazirla.mjs) `YAMALAR` listesindeki sırayla uygulanır. Yeni yama dosyası eklenince listeye de yazılır. Yama dosyaları [.gitattributes](../../.gitattributes) ile her sistemde LF tutulur; betik Drawnix kopyasında `core.autocrlf` ayarını kapatır, böylece Windows'ta da `git apply` uyar.

## 0001 uygulama

1. Sabit commit'i temiz bir klasöre al: `git clone https://github.com/plait-board/drawnix` ve `git checkout b138ff8…`.
2. Kilit dosyasındaki `registry.npmmirror.com` adreslerini `registry.npmjs.org` ile değiştir (aşağıdaki not).
3. `git apply 0001-guvenlik-overrides.patch`
4. `kilit/package-lock.json` dosyasını kopyala ve `npm ci --ignore-scripts` çalıştır (ya da tümü için `node scripts/drawnix-hazirla.mjs`).
5. `npm audit --omit=dev` sonucu 0 olmalı; test, build, lint, format tekrar çalıştırılır.

Yenilenmiş kilit [kilit/package-lock.json](kilit/package-lock.json) olarak depodadır (SHA-256 `d0c9d58422444e91294444db350fb671dae17f609b44bd55b6d15a859362f69a`); [hazırlama betiği](../../scripts/drawnix-hazirla.mjs) sabit commit'i alır, yamayı uygular, bu kilidi kopyalar ve `npm ci --ignore-scripts` çalıştırır.

### Sürüm seçimi

- `mermaid` 12.4.1 denendi: audit temiz, ancak `@plait-board/mermaid-to-drawnix` 0.0.8 dönüştürücüsü önizlemede `e.parse is not a function` hatası verdi. Reddedildi.
- `mermaid` 10.9.8 seçildi: 10.x hattındaki tüm mermaid bulgularını kapatır, dönüştürücünün beklediği ana sürümdür.
- `katex` ^0.19.1, `uuid` ^11.1.1, `js-cookie` 3.0.8 düzeltilmiş sürümlerdir. İlk seçilen katex 0.18.11, npm'de "yanlışlıkla kırıcı değişiklikle yayımlandı, 0.19.0 kullanın" notuyla kullanımdan kaldırılmış olduğu için 2026-12-03'te ^0.19.1'e geçildi ve tüm kontroller tekrarlandı. katex, mermaid'in beyan ettiği ^0.16.9 aralığının dışındadır; akış şeması içindeki `$$…$$` etiketi yamasız referansla aynı biçimde (formül olarak işlenmeden) göründü, gerileme gözlenmedi. Matematik etiketleri ürün kapsamına alınırsa ayrıca test edilmeli.
- `dompurify` mermaid 10.9.8 ile 3.5.1 olarak geldi; ayrıca override gerekmedi.

### Kilit dosyası notu

Upstream kilit dosyasında 47 paketin indirme adresi `registry.npmmirror.com` aynasına işaret ediyor (1304'ü npmjs.org). Bu oturumun ağı aynaya izin vermediği için adresler npmjs.org'a çevrildi; `npm ci` her paketi kilit dosyasındaki integrity hash'iyle doğruladı, içerik farkı yok. Ürün kabuğunda tek ve resmi kayıt adresi kullanılmalı.

## 0002 Türkçe arayüz

Drawnix'in kendi çeviri sistemine (`packages/drawnix/src/i18n/`) yeni bir dil olarak eklenir; başka dosyanın davranışı değişmez.

- Yeni dosya `translations/tr.ts`: 126 anahtarın tümü Türkçe. Eksik anahtar TypeScript derlemesinde hata verir.
- `types.ts`: `Language` türüne `'tr'` ve `language.turkish` anahtarı eklenir; diğer beş dil dosyasına bu anahtar `Türkçe` olarak eklenir.
- `i18n/index.tsx`, `translations/index.ts`: Türkçe tabloya bağlanır.
- `language-switcher-menu.tsx`: Dil menüsüne "Türkçe" seçeneği.
- `index.spec.ts`: Türkçe için küçük bir birim testi.
- Uygulama tarafı: [adapter](../../app/src/tahta/DrawnixTahta.tsx) `initialLanguage: 'tr'` verir.

Çeviri notları: kısayol harfleri (H, V, M, T, A, P, E, R, O) Drawnix'in klavye kısayollarıyla aynı kaldığı için çevrilmedi. "Mermaid to Drawnix" → "Mermaid'den tahtaya". Markdown örneği birebir çeviri yerine kısa bir proje şablonuna çevrildi (Fikir, Kararlar, Sürüm planı). Mermaid diyaloğundaki belge bağlantıları upstream'deki gibi kullanıcı tıklarsa açılır; uygulama kendiliğinden ağa çıkmaz (K-007).

Doğrulama (2026-12-03, Node 22): `npx vitest run packages/drawnix/src/i18n` 3/3, `tsc -p packages/drawnix/tsconfig.lib.json` hatasız, uygulama `typecheck` ve `build` geçti, [internetsiz test](../../scripts/cevrimdisi_test.py) yeni `drawnix_turkce` adımıyla birlikte geçti (araç adı "Zihin haritası — M" ve yeni düğüm "Ana konu" çevrimdışı yeniden açılışta görüldü).

Yamayı yenilemek için: `vendor/drawnix` içinde değişiklik yapılır, yeni dosyalar `git add -N` ile işaretlenir, `git diff -- packages > ../../docs/yamalar/0002-turkce-arayuz.patch` alınır (0001'in `package.json` farkı dışarıda kalır).
