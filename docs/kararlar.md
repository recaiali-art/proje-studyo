# Kararlar ve açık öneriler

## K-003 — Kontrol sonrası PR birleştirme yetkisi — 2026-11-30

Durum: kullanıcı onaylı. Kullanıcı bu proje için birleştirme yetkisi verdi ve başlangıç PR #1'i kendisi birleştirdi. Değişikliğe uygun kontroller başarılı olduğunda yeniden onay istenmez. K-001'in birleştirmeme sınırı bu kararla değişti; ayrı dal ve PR süreci korunur. Yayınlama ve F0 ürün kabulü otomatik olarak verilmiş sayılmaz.

## K-001 — Public depoda dal ve PR — 2026-11-30

Durum: tarihsel kullanıcı talebi; birleştirme sınırı K-003 ile değişti. Başlangıç belgeleri ayrı geliştirme dalında hazırlanır ve PR açılır. Gerekçe: gözden geçirilebilir, kontrollü başlangıç.

## K-002 — Araçtan bağımsız proje hafızası — 2026-11-30

Durum: kullanıcı talebi. İCON organizasyonu ve Drawnix V1.0 paketi temel alınır. Ortak kurallar AGENTS.md, güncel durum PROJE_KAYDI.md içindedir.

## Açık öneriler

V1.0'daki ADR-001–006 [özgün karar defterinde](baslangic/12_Karar_ve_Risk_Defteri.md) korunur. Adapter yaklaşımı, IndexedDB, PWA/localhost, marka ve dağıtım tercihi henüz ürün kararı olarak onaylanmış sayılmaz. Repo adı ve public görünürlük artık bilinen durumdur; tarihsel defterdeki bu iki belirsizlik güncelliğini yitirmiştir.

Yeni karar şablonu: ID / tarih / durum / bağlam / karar / gerekçe / etkiler / onay kanıtı. Geri alınan karar silinmez; yerine geçen karar bağlanır.
