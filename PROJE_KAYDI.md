# Proje kaydı

Güncelleme: 2026-12-03. Kalıcı durum kaynağı bu depodur.

## Mevcut durum

- Public depo: https://github.com/recaiali-art/proje-studyo
- Başlangıç PR #1 kullanıcı tarafından birleştirildi; doğrulanan temel commit: `950334f514b714038a09015c1a7f61879ec8b707`.
- Kullanıcı sonraki PR'ları uygun kontrollerden sonra birleştirme yetkisi verdi; tekrar onay istenmez. Ayrı dal ve PR süreci sürer.
- Referans kurulum, web derlemesi, lint, format ve 29 birim testi geçti. Node 26.13.1 kullanıldı; kaynak Node 20 tekrar üretimi bekliyor.
- Tarayıcıda çizim kaydedildi ve yenilemede korundu. Dış ağ engellendi; Umami isteği tespit edildi. Tam offline yeniden açılış başarısız.
- Dört eksik lisans kaydı için MIT kanıtları bulundu; tüm ürün lisans incelemesi tamamlanmadı.
- Güvenlik taraması toplam 71, prod kapsamı 6 bulgu bildirdi. [F0 raporu](docs/f0-dogrulama.md).
- İlk CI işi `belge-kontrolu` eklendi (bağlantı, JSON, CSV, bariz sır kontrolü). PR #3 ile birleşti. main dal koruması henüz açık değil: AI oturumunun erişimi depo ayarını değiştiremedi; kullanıcının Settings → Branches'tan açması bekleniyor (PR zorunlu, `belge-kontrolu` gerekli, yöneticiler dahil, force-push/silme kapalı).
- Uygulama kaynakları repoya aktarılmadı; deney kopyası yerelde ayrı tutuluyor. F0 kabul edilmedi, F1 başlamadı.

## Sıradaki iş

Güvenlik bulgularını ayrı deney kopyasında gidermek, kilit farkını incelemek ve derleme/testleri tekrar doğrulamak. Ardından analitiksiz adapter ve offline/tek HTML deneyleri. Kullanıcıdan şu anda ek bilgi gerekmiyor.
