# Kararlar ve açık öneriler

Aşağıdaki K-004–K-014 kararları kullanıcı tarafından 2026-12-03'te seçenek kartlarıyla onaylandı (onay kanıtı: oturum içi kullanıcı seçimi; ham sohbet yayımlanmaz). V1.0'daki ADR-001, 002, 003, 005 ve 006 önerilerinin yerine geçer.

## K-017 — V1'de Mermaid yok — 2026-12-07

Durum: kullanıcı onaylı (seçim kartı). Bağlam: Mermaid dönüştürme (F4-T08) F4'te kapsam dışı bırakılmıştı; Mermaid 12 yükseltmesi dönüştürücüyü bozduğu için [yama 0001](yamalar/README.md)'de reddedildi, derlemede güvenlik düzeltmeli Mermaid 10.9.8 duruyor. Karar: V1'de Mermaid bir Pafta özelliği değildir; yükseltilmez, geliştirilmez, kabul testine girmez. Drawnix'in kendi "Mermaid'den tahtaya" menüsü kaynağına dokunulmadığı için (K-004) olduğu gibi durur; desteklenen özellik sayılmaz. Gerekçe: Mermaid 12 Drawnix dönüştürücüsünü bozuyor; V1 kapsamı ve paket boyutu (K-011) sade kalır. Etkiler: F4-T08 kapsam dışı kalır. Mermaid V1 sonrasında ele alınırsa yükseltme, dönüştürücü uyumu ve elkjs lisansı (K-015) yeniden incelenir; menüyü gizlemek ayrı iş olur.

## K-016 — V1'de koyu tema yok — 2026-12-06

Durum: kullanıcı onaylı (seçim kartı). Bağlam: F1 kapanışında "açık/koyu tema" testi (F1-T02) bekliyordu; tuvaldeki çizim renkleri Drawnix/Plait'indir ve belirteçlere bağlı değildir (K-004). Karar: V1 yalnız açık temayla çıkar; F1-T02 açık temada AA karşıtlık denetimiyle kapanır. Gerekçe: yarım bir koyu tema (koyu kabuk, açık tuval) göze batar; F1 daha hızlı kapanır. Etkiler: koyu tema V1 sonrasına yazılır; eklenirse `belirtecler.css`'e ikinci bir belirteç seti ve Drawnix'in kendi koyu temasıyla eşleşme gerekir.

## K-015 — elkjs (EPL-2.0) bildirimle dağıtılır — 2026-12-03

Durum: kullanıcı onaylı (seçim kartı). Bağlam: lisans/SBOM incelemesinde derlemeye giren tek izinli olmayan lisans, Mermaid 10.9.8'in `flowchart-elk` düzeni için tembel yüklenen elkjs 0.9.3 (EPL-2.0, yaklaşık 1,4 MB). Karar: elkjs derlemede kalır, değiştirilmeden dağıtılır; EPL-2.0 metni ve kaynak adresleri [üçüncü taraf lisans dosyasında](../app/public/ucuncu-taraf-lisanslari.txt) verilir. Gerekçe: EPL-2.0 değiştirilmemiş nesne kodunun bildirim ve kaynak adresiyle dağıtımına izin verir; kod değişikliği gerekmez. Etkiler: elkjs değiştirilirse veya kaynağı kopyalanırsa EPL-2.0 yükümlülükleri yeniden incelenir. Paket boyutu (K-011) için kaldırma ayrıca değerlendirilebilir. Ayrıntı: [lisans incelemesi](lisans/README.md).

## K-014 — Kalıcı ad: Pafta — 2026-12-03

Durum: kullanıcı onaylı (seçenek kartı; ADR-004'ün yerine geçer). Karar: ürünün kalıcı adı "Pafta" (mimari çizim yaprağı). Etkiler: uygulama başlığı, PWA manifest adı ve belgelerdeki ürün adı ayrı bir PR ile güncellenir. Depo adı (`proje-studyo`) ve Pages adresi şimdilik değişmez; değişirse kurulu PWA'nın adresi ve verisi etkilenebileceği için ayrı karar gerekir. Marka tescili aranmadı; kişisel kullanım için gerekmiyor.

## K-009 — Desteklenen cihaz ve tarayıcılar — 2026-12-03

Durum: kullanıcı onaylı (seçenek kartı). Karar: Windows'ta Chrome ve Edge, Android tablette Chrome; her birinin güncel son 2 sürümü. iPad/Safari ve telefon resmî destek dışında (çalışabilir ama test edilmez). Gerekçe: tek tarayıcı motoru (Chromium), test yükü ve risk en az. Etkiler: internetsiz açılış ve kabul testleri bu ortamlarda yapılır; dar ekran düzeni tablet için korunur.

## K-010 — Dosya boyutu limitleri — 2026-12-03

Durum: kullanıcı onaylı (seçenek kartı). Karar: tek ek dosya en çok 25 MiB, pano/proje JSON'u en çok 20 MiB, açılmış yedek en çok 250 MiB ([veri sözleşmesi](baslangic/13_Veri_Sozlesmesi.md) önerisi). Etkiler: sınırı aşan dosya açık mesajla reddedilir; geri yükleme bu sınırları açmadan önce denetler. F6 ölçümlerinden sonra yeni kararla değişebilir.

## K-011 — Performans bütçesi — 2026-12-03

Durum: kullanıcı onaylı (seçenek kartı). Karar: derlenmiş uygulama (dist) en çok 6 MB (bugün ~4,5 MB); Android tablette ilk açılış en çok 3 sn, internetsiz yeniden açılış en çok 2 sn; 1000 öğeli panoda kaydırma ve çizim akıcı. Etkiler: aşım sürüm engelidir; paket boyutu CI'da denetlenmeye adaydır.

## K-012 — SVG/PDF dışa aktarma kapsam dışı — 2026-12-03

Durum: kullanıcı onaylı (seçenek kartı). Karar: şimdilik SVG/PDF eklenmez; Drawnix'in kendi PNG ve pano dosyası dışa aktarımı ile F11 yedeği yeterli. Etkiler: yeni yama veya PDF kütüphanesi yok; F12 sonrasında ayrı iş olarak yeniden değerlendirilebilir.

## K-013 — Özgün kod lisansı: MIT — 2026-12-03

Durum: kullanıcı onaylı (seçenek kartı). Karar: bu depodaki özgün kod MIT lisanslıdır ([LICENSE](../LICENSE)). Etkiler: Drawnix (MIT) ve üçüncü taraf bileşenler kendi lisanslarıyla kalır ([bildirim](../THIRD_PARTY_NOTICES.md)); MIT seçimi tüm üretim lisans/SBOM incelemesinin yerine geçmez, dağıtım o incelemeye bağlı kalır.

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

V1.0'daki ADR-001–006 [özgün karar defterinde](baslangic/12_Karar_ve_Risk_Defteri.md) tarihsel olarak korunur; 001, 002, 003, 005 ve 006 yukarıdaki K-004–K-007 ile karara bağlandı. Cihazlar, dosya limitleri, performans bütçesi, SVG/PDF ve özgün kod lisansı K-009–K-013, kalıcı ad (ADR-004) K-014 ile karara bağlandı. elkjs'in EPL-2.0 ile dağıtımı K-015, koyu tema K-016, Mermaid K-017. Açık karar kalmadı. Repo adı ve public görünürlük artık bilinen durumdur; tarihsel defterdeki bu iki belirsizlik güncelliğini yitirmiştir.

Yeni karar şablonu: ID / tarih / durum / bağlam / karar / gerekçe / etkiler / onay kanıtı. Geri alınan karar silinmez; yerine geçen karar bağlanır.
