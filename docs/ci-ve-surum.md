# CI ve sürüm süreci

Şu anda uygulama kodu, package.json veya çalışır CI iş akışı yok. npm komutları bu depo için kullanılabilir sayılmaz. Bu belge CI planıdır.

F0 sonrasında doğrulanan Node/npm sürümleri ve kilit dosyasıyla kurulum, lint, test ve derleme PR üzerinde çalıştırılmalıdır. İş akışları en az yetkiyle (başlangıçta contents: read), sabitlenmiş action sürümleriyle tasarlanır. Güvenilmeyen PR koduna secret verilmez; pull_request_target ile PR kodu çalıştırılmaz.

Test ve yayın işleri ayrılır. Ana dala yazma, Pages yayını, masaüstü paketi veya otomatik merge bu PR'ın kapsamı değildir. Sonraki yayın için lisans, güvenlik, F0/aşama kabulü ve geri dönüş planı gerekir. Public repo tüm GitHub hizmetlerinde sınırsız kota anlamına gelmez; iş akışı kurulurken güncel plan ve kullanım ayrıca doğrulanır.

## 2026-12-01 yerel doğrulama

Referans kaynağın ayrı deney kopyasında kurulum, build, lint, format ve 29 birim testi geçti. Bu repoya uygulama kodu veya CI eklenmedi. Ortam ve açık güvenlik bulguları [F0 kaydında](f0-dogrulama.md). Kullanıcının genel birleştirme yetkisi mevcut; ürün yayını ayrıca yetkilendirilmelidir.
