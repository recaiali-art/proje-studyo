# Kararlar ve açık öneriler

Aşağıdaki K-004–K-008 kararları kullanıcı tarafından 2026-12-03'te seçenek kartlarıyla onaylandı (onay kanıtı: oturum içi kullanıcı seçimi; ham sohbet yayımlanmaz). V1.0'daki ADR-001, 002, 003, 005 ve 006 önerilerinin yerine geçer.

## K-008 — Görsel stil: D · Referanstan — 2026-12-03

Durum: kullanıcı onaylı (F1). Bağlam: tuvalde dört yön çizildi (A Sakin Masa, B Gece Atölyesi, C Kareli Defter, D kullanıcının paylaştığı dashboard görselinden uyarlanan). Karar: D seçildi. Gri dış zemin üzerinde beyaz yuvarlak pencere; ikon + yazılı dar sol menü, seçili öğe vurgu dolgulu ve gölgeli; sarı seçili filtre düğmeleri; çerçevesiz yumuşak gölgeli kartlar; iki kalınlıklı başlıklar; Outfit yazı tipi yerel paketten. Ayrıntı ve belirteçler: [tasarım/stil](tasarim/stil.md). Etkiler: referans görselin tasarımı birebir kopyalanmaz; vurgu rengi erişilebilirlik için taslaktaki `#F2385A` yerine `#E0244A`.

## K-004 — Drawnix adapter ve sabit referans — 2026-12-03

Durum: kullanıcı onaylı (ADR-001 ve ADR-005). Bağlam: kaynak kopyalanıp içeriden değiştirilirse güncelleme ve güvenlik yamaları zorlaşır. Karar: Drawnix sabit bir upstream commit'inde değiştirilmeden tutulur; ürün kodu onunla ince bir adapter katmanı üzerinden konuşur. Zorunlu küçük değişiklikler ayrı, kayıtlı ve geri alınabilir yamalar olur. Etkiler: güvenlik açıkları önce daha yeni upstream commit'ine geçilerek çözülmeye çalışılır; sabit commit değişimi karar kaydına işlenir.

## K-005 — Yerel saklama: IndexedDB — 2026-12-03

Durum: kullanıcı onaylı (ADR-002). Karar: hesap ve sunucu yok; veriler tarayıcıda IndexedDB'de tutulur. Etkiler: tarayıcı temizliği veri kaybı riski olduğundan dışa yedek (F11) ve kullanıcıya açık uyarı zorunlu; kalıcı depolama izni (persist) istenir.

## K-006 — Dağıtım: kurulabilir PWA — 2026-12-03

Durum: kullanıcı onaylı (ADR-003). Karar: ürün service worker'lı, kurulabilir PWA olarak dağıtılır; ilk açılıştan sonra internetsiz yeniden açılış zorunlu kabul ölçütüdür. Tek HTML hedefi bırakıldı; F0'daki tek HTML deneyi artık gerekmiyor. Etkiler: F0-T06 kabulü PWA ile internetsiz yeniden açılışa göre değerlendirilir.

## K-007 — Otomatik ağ erişimi yok — 2026-12-03

Durum: kullanıcı onaylı (ADR-006). Karar: uygulama kendiliğinden ağa çıkmaz; analitik, telemetri, güncelleme kontrolü veya GitHub API çağrısı yok. GitHub adresleri yalnız bağlantı olarak saklanır. Etkiler: Umami betiği ürüne taşınmaz; uzak font/CDN kullanılmaz; ağ engelli test her aşamada kabul ölçütüdür.

## K-003 — Kontrol sonrası PR birleştirme yetkisi — 2026-11-30

Durum: kullanıcı onaylı. Kullanıcı bu proje için birleştirme yetkisi verdi ve başlangıç PR #1'i kendisi birleştirdi. Değişikliğe uygun kontroller başarılı olduğunda yeniden onay istenmez. K-001'in birleştirmeme sınırı bu kararla değişti; ayrı dal ve PR süreci korunur. Yayınlama ve F0 ürün kabulü otomatik olarak verilmiş sayılmaz.

## K-001 — Public depoda dal ve PR — 2026-11-30

Durum: tarihsel kullanıcı talebi; birleştirme sınırı K-003 ile değişti. Başlangıç belgeleri ayrı geliştirme dalında hazırlanır ve PR açılır. Gerekçe: gözden geçirilebilir, kontrollü başlangıç.

## K-002 — Araçtan bağımsız proje hafızası — 2026-11-30

Durum: kullanıcı talebi. İCON organizasyonu ve Drawnix V1.0 paketi temel alınır. Ortak kurallar AGENTS.md, güncel durum PROJE_KAYDI.md içindedir.

## Açık öneriler

V1.0'daki ADR-001–006 [özgün karar defterinde](baslangic/12_Karar_ve_Risk_Defteri.md) tarihsel olarak korunur; 001, 002, 003, 005 ve 006 yukarıdaki K-004–K-007 ile karara bağlandı. Açık kalan: ADR-004 marka/kalıcı ad, desteklenen tarayıcı/cihaz listesi, dosya boyutu limitleri, performans bütçesi, SVG/PDF ek kapsamı ve özgün kod lisansı. Repo adı ve public görünürlük artık bilinen durumdur; tarihsel defterdeki bu iki belirsizlik güncelliğini yitirmiştir.

Yeni karar şablonu: ID / tarih / durum / bağlam / karar / gerekçe / etkiler / onay kanıtı. Geri alınan karar silinmez; yerine geçen karar bağlanır.
