# Pafta

Ürünün kalıcı adı Pafta ([K-014](docs/kararlar.md)); depo adı ve Pages adresi şimdilik `proje-studyo` olarak kalır.

Local-first project management and visual thinking studio powered by Drawnix.

Türkçe, yerel öncelikli kişisel proje yönetimi ve görsel düşünme uygulaması. **V1 kapsamı (F0–F12) tamamlandı ve kullanıcı cihazlarında (Windows Chrome, Android tablet) kabul edildi; sürüm 1.0.0-rc.1.** Uygulama [app/](app/README.md) altındadır ve https://recaiali-art.github.io/proje-studyo/ adresinden kurulabilir PWA olarak açılır.

Bölümler: projeler, çoklu görsel tahta (Drawnix; zihin haritası, dal biçimi, + ile hızlı ekleme, nota bağlı düğüm ve yan Not paneli), fikir ve notlar (Markdown), kararlar, görevler ve aşamalar, promptlar (sürüm geçmişi, değişken doldurma), yöntem kartları, sürümler, dosyalar, şablondan proje, devir paketi, yedek al / geri yükle ve ayarlar. Veriler yalnız bu tarayıcıda (IndexedDB) durur, internete kendiliğinden çıkılmaz; cihaz değiştirirken ya da tarayıcı verisini silmeden önce yedek al. Güncel durum ve sıradaki iş: [proje kaydı](PROJE_KAYDI.md), aşamalar: [yol haritası](docs/yol-haritasi.md).

## Başlangıç

1. [Ortak çalışma kuralları](AGENTS.md)
2. [Güncel proje kaydı](PROJE_KAYDI.md)
3. [Belge haritası](docs/README.md)
4. [Kaynak erişimi ve lisans denetimi](docs/kaynak-denetimi.md)

Drawnix V1.0 başlangıç paketinin belgeleri ve 75 maddelik özgün kabul planı [docs/baslangic](docs/baslangic/00_OKU_BENI.md) altında korunur. Bunlar taslaktır; öneriler onaylanmış ürün kararları değildir. Güncel test sonuçları [F0 kaydında](docs/f0-dogrulama.md) ayrı tutulur.

## Public depo sınırı

Gerçek proje verileri, yedekler, kişisel dosya yolları, ham sohbetler ve erişim anahtarları yayımlanmaz. Geliştirme ayrı dal ve PR üzerinden yürür; ana dala doğrudan yazılmaz. Kullanıcının verdiği yetkiyle uygun kontrollerden sonra PR birleştirilebilir; ürün yayını ayrı kapsamdır. Ayrıntılar: [güvenlik](SECURITY.md), [katkı süreci](CONTRIBUTING.md).

## Lisans durumu

Bu depodaki özgün kod [MIT](LICENSE) lisanslıdır ([K-013](docs/kararlar.md)). Drawnix (MIT) ve diğer üçüncü taraf bileşenler kendi lisanslarıyla kalır. Üçüncü taraf incelemesi tamamlanmadan ürün dağıtımı yapılmaz. [Lisans ve kaynak bildirimi](THIRD_PARTY_NOTICES.md).
