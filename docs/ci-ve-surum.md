# CI ve sürüm süreci

İki iş akışı var. [uygulama](../.github/workflows/uygulama.yml): Node 20.20.2 ile Drawnix'i hazırlar, `app/` için `npm ci --ignore-scripts`, tür kontrolü, derleme [paket bütçesini](../scripts/paket-butcesi.mjs) denetler (K-011: dist ≤ 6 MB, aşımda kontrol kırılır; ilk açılış yükü yalnız raporlanır) ve Playwright ile internetsiz açılış testini çalıştırır. Bu test K-010 dosya sınırlarını da dener ve açılış sürelerini 4x yavaşlatılmış işlemciyle (Android tablet vekili) ölçüp `sonuc.json`'a yazar; süreler şimdilik kontrolü kırmaz, çünkü CI makinesi gerçek tablet değildir. Ekran görüntüleri ve sonuç 14 gün saklanır. [belge-kontrolu](../.github/workflows/belge-kontrolu.yml): her PR ve main push'unda `python3 scripts/belge_kontrol.py` ile göreli bağlantı, JSON, CSV ve bariz sır/kişisel yol kontrolü yapar. Yetkisi `contents: read`, checkout commit SHA ile sabitlenmiştir. Yerelde aynı komut çalıştırılabilir. Bu kontrol bir güvenlik tarayıcısı değildir. Aşağısı uygulama kodu için CI planıdır.

F0 sonrasında doğrulanan Node/npm sürümleri ve kilit dosyasıyla kurulum, lint, test ve derleme PR üzerinde çalıştırılmalıdır. İş akışları en az yetkiyle (başlangıçta contents: read), sabitlenmiş action sürümleriyle tasarlanır. Güvenilmeyen PR koduna secret verilmez; pull_request_target ile PR kodu çalıştırılmaz.

Test ve yayın işleri ayrılır. Ana dala yazma, Pages yayını, masaüstü paketi veya otomatik merge bu PR'ın kapsamı değildir. Sonraki yayın için lisans, güvenlik, F0/aşama kabulü ve geri dönüş planı gerekir. Public repo tüm GitHub hizmetlerinde sınırsız kota anlamına gelmez; iş akışı kurulurken güncel plan ve kullanım ayrıca doğrulanır.

## Sürüm numarası

Tek sürüm numarası vardır: `app/package.json` içindeki `version` (anlamsal sürüm, `ana.küçük.yama`). Ayarlar → Pafta hakkında ekranında "Sürüm" olarak görünür; yanındaki "Derleme" commit'in kısa kodudur. Kural:

- Veri biçimini bozan ya da yedek uyumunu kesen değişiklik ana sayıyı artırır (eski yedekler yine açılabilmeli, K-005).
- Yeni bölüm ya da özellik küçük sayıyı, yalnız düzeltme yama sayısını artırır.
- Yayına hazır olmayan sürüm `-rc.N` eki taşır. V1 kapsamı tamamlandı ama ürün sahibi henüz "1.0.0" yayını demedi: şu an `1.0.0-rc.1`.
- Numara değişince `CHANGELOG.md` içindeki "Yayımlanmamış" başlığı o numarayla kapanır. Pages adresi her zaman main'deki son sürümü yayınlar; numara yalnız izleme içindir.
- IndexedDB şema sürümü (`app/src/cekirdek/vt.ts` `SURUM`) ve yedek biçimi ayrı sayılardır; uygulama sürümüyle karıştırılmaz.

## 2026-12-01 yerel doğrulama

Referans kaynağın ayrı deney kopyasında kurulum, build, lint, format ve 29 birim testi geçti. Bu repoya uygulama kodu veya CI eklenmedi. Ortam ve açık güvenlik bulguları [F0 kaydında](f0-dogrulama.md). Kullanıcının genel birleştirme yetkisi mevcut; ürün yayını ayrıca yetkilendirilmelidir.
