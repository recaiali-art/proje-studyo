# F0 doğrulama kaydı

Güncelleme: 2026-12-04. Referans: Drawnix `b138ff867943ddff6c4c79560e10ab6ee3b5600e`. **F0 kabul edildi (2026-12-04).**

## Kurulum, derleme ve test

Windows, Node 26.13.1, npm 11.20.0. Kaynağın .nvmrc değeri 20.20.2; bu çalışma Node 20 tekrar üretimi değildir. ZIP SHA-256 yeniden eşleşti. Deney kopyası repo dışında tutuldu; kaynak dosyaları değiştirilmedi.

| İşlem | Sonuç |
|---|---|
| npm ci --ignore-scripts --no-audit --no-fund | Başarılı; 1187 paket; lifecycle betikleri çalıştırılmadı |
| npm run build:web | Başarılı; web ve bağlı üç görev; büyük çıktı parçaları uyarısı |
| npm run lint | Başarılı; çıkış 0 |
| npm run format:check | Başarılı; 177 dosya; çıkış 0 |
| npm run test | Başarılı; dört proje, 12 dosya, 29 test |

Nx ortamı: NX_DAEMON=false, NX_NO_CLOUD=true, NX_ISOLATE_PLUGINS=false. Üç projede birer test, Drawnix'te 26 test geçti. Betikleri açık ikinci temiz kurulum yapılmadı. Bunlar 75 maddelik ürün kabul planının tamamlandığı anlamına gelmez.

## Tarayıcı ve ağ kontrolü

Geçici boş Edge profilinde derlenmiş çıktı loopback adresinde sunuldu; dış istekler engellendi. Pano açıldı, kalemle bir eleman çizildi, IndexedDB kaydı oluştu ve yenilemede eleman verisi birebir korundu. JavaScript çalışma zamanı hatası görülmedi.

Kaynak apps/web/index.html içindeki https://cloud.umami.is/script.js isteği gözlendi ve engellendi. Yeni ürün kabuğuna taşınmamalı. Sınırlı çizim senaryosu tüm özelliklerin ağ davranışını kanıtlamaz.

Tarayıcı bağlantısı tamamen kesildiğinde loopback sunucusu da erişilemez oldu ve yeniden yükleme başarısız oldu. Yerel sunucu erişilebilirken dış ağ olmadan temel pano çalışıyor; tam offline yeniden açılış henüz yok. Derleme birden fazla JS/CSS ve dinamik parçadan oluşuyor; tek HTML deneyi yapılmadı.

## Güvenlik kontrolü

npm audit --json: çıkış 1; 71 etkilenen bağımlılık kaydı: 5 kritik, 23 yüksek, 41 orta, 2 düşük. Sayılar benzersiz açık veya sömürülebilir ürün hatası sayısı değildir.

npm audit --omit=dev --json: çıkış 1; 6 kayıt: 0 kritik, 1 yüksek, 4 orta, 1 düşük.

| Paket | Derece | Sonraki işlem |
|---|---|---|
| js-cookie | Yüksek | Yamalı sürüme taşı ve zinciri yeniden test et |
| @plait-board/mermaid-to-drawnix | Orta | Dönüştürücü ve Mermaid uyumluluğunu incele |
| dompurify | Orta | Sanitizasyon ve içe aktarma regresyonu |
| mermaid | Orta | Uyumlu yamalı sürümü değerlendir |
| uuid | Orta | Zincirdeki kullanımı ve yamayı incele |
| katex | Düşük | Denklem işleme kapsamı ve yamayı incele |

Kritik geliştirme kayıtları: @xhmikosr/decompress, oxfmt, piscina, proxy-addr, tinypool. Bunlar da giderilmeli. Toplu npm audit fix --force uygulanmadı. Üretim kapsamı, gerçekten bundle'a giren modüllerin analizi değildir; bundle'a giren bileşenler 2026-12-03'te [SBOM](lisans/README.md) ile çıkarıldı.

Makinece okunabilir özet ve danışma bağlantıları: [kanıt kaydı](kanit/f0-baseline.json).

## 2026-12-03 güvenlik düzeltmesi ve Node 20 tekrar üretimi

Bulut deney ortamında Node 20.20.2 (.nvmrc) ve npm 10.9.9 ile sabit commit temiz kuruldu; upstream `develop` da aynı commit'te, yani yükseltilecek yeni sürüm yok. Yamasız referansta 29 test ve web derlemesi geçti; üretim audit'i aynı 6 kaydı verdi.

[Yama 0001](yamalar/README.md) npm `overrides` ile js-cookie 3.0.8, mermaid 10.9.8, katex ^0.19.1 ve uuid ^11.1.1 kullanır. Sonuç: `npm audit --omit=dev` 0 bulgu; 29 test, web derlemesi, lint ve format başarılı. Mermaid 12 denendi ve dönüştürücüyü bozduğu için reddedildi. Tarayıcıda (dış ağ engelli) Mermaid → Drawnix dönüştürme Türkçe karakterlerle çalıştı; Umami isteği yine engellendi.

Kalan: tüm bağımlılık audit'i 69 kayıt; 6 kritik kaydın hepsi geliştirme araçlarında (@xhmikosr/decompress, cross-spawn, oxfmt, piscina, proxy-addr, tinypool) ve ürün paketine girmez. Ürün kabuğunun kendi kilit dosyasında yeniden değerlendirilecek. Kanıt: [f0-guvenlik-2026-12-03.json](kanit/f0-guvenlik-2026-12-03.json).

## 2026-12-03 PWA kabuğu ve internetsiz açılış

[app/](../app/README.md) altında ilk kabuk: Drawnix adapter'ı, IndexedDB kaydı ve derleme anında üretilen servis çalışanı. Drawnix kaynağı `scripts/drawnix-hazirla.mjs` ile sabit commit + yama 0001 + depodaki kilitten kurulur; uygulama onu değiştirmeden derler. Tür kontrolü ve derleme başarılı; çıktı yaklaşık 4,5 MB.

[İnternetsiz açılış testi](../scripts/cevrimdisi_test.py): uygulama açılır, servis çalışanı hazır olur, tahtaya zihin haritası eklenir ve IndexedDB'ye yazıldığı okunur; sonra sunucu kapatılır ve tarayıcı çevrimdışı yapılır. Yeniden yükleme ve yeni sekmede uygulama açıldı, tahta verisi geri geldi, sayfa hatası ve dış istek olmadı. Kanıt: [f0-cevrimdisi-2026-12-03.json](kanit/f0-cevrimdisi-2026-12-03.json). Sınır: bulutta headless Chromium; Windows'ta gerçek tarayıcı ve kurulu PWA olarak tekrar gerekli.

## Kabul durumu

| Kimlik | Durum | Sınır |
|---|---|---|
| F0-T01 | BAŞARILI | Önceki 19/19 manifest ve 233/233 kaynak kanıtı; ZIP hash'i tekrar eşleşti |
| F0-T02 | BAŞARILI | 2026-12-03 [lisans/SBOM incelemesi](lisans/README.md): derlemeye giren 125 bileşen, uyumsuz lisans yok; elkjs EPL-2.0 bildirimle (K-015); lisans metinleri dağıtıma eklendi |
| F0-T03 | BAŞARILI | Node 26 (Windows) ve 2026-12-03 Node 20.20.2 (Linux) ile scripts kapalı kurulum/build/test |
| F0-T04 | BAŞARILI | Lint, format, 29 birim testi; tüm e2e tarayıcı matrisi çalıştırılmadı |
| F0-T05 | BAŞARILI (prototip) | 2026-12-03 [app/](../app/README.md) adapter'ı; Drawnix kaynağı değiştirilmeden derlendi |
| F0-T06 | BAŞARILI (bulut, Chromium) | PWA: sunucu kapalı + çevrimdışı yeniden yükleme ve yeni sekme; dış istek yok. Tek HTML K-006 ile kapsam dışı |
| F0-T06 (kullanıcı) | BAŞARILI | 2026-12-04, Windows + Chrome: Pages adresinden kurulu PWA; internet kesikken iki kez kapatıp açma, tahta notları geri geldi, hata yok. Kullanıcının elle gözlemi; dış istek sayımı bu denemede yapılmadı (bulut testinde yapıldı) |

## Düzeltme sırası

1. ~~Güvenlik açıklarını gider~~ — 2026-12-03 yama 0001 ile üretim kapsamı 0; geliştirme araçlarındaki kayıtlar ürün kabuğunda ele alınacak.
2. ~~Sabit Node sürümüyle temiz tekrar üretim, üretim bundle/SBOM ve lisans bildirimlerini tamamla.~~ — 2026-12-03 [lisans/SBOM](lisans/README.md).
3. Analitiksiz küçük ürün kabuğu ve adapter ile pano kaydı/proje izolasyonunu doğrula.
4. ~~Offline yeniden açılış ve tek HTML fizibilitesini test et; F0 kabulünü sonuçlandır.~~ — 2026-12-04 kullanıcı cihazında PWA ile geçti; tek HTML K-006 ile kapsam dışı. F0 kabul edildi.
