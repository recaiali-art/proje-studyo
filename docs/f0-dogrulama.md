# F0 doğrulama kaydı

Tarih: 2026-11-30. Bu tablo güncel sonuçtur; [75 satırlık V1.0 matrisi](baslangic/10_Kabul_Testleri_Matrisi.csv) özgün yürütülmemiş plan olarak korunur.

| Kimlik | Durum | Kanıt / sınır |
|---|---|---|
| F0-T01 | BAŞARILI | Paketin 19 manifest girdisi SHA-256 ile eşleşti; iç arşivde 233 dosya sabit GitHub commit'iyle Git blob hash düzeyinde eşleşti |
| F0-T02 | BAŞARILI (statik envanter) | MIT metni eşleşti; 1352 lock kaydı ve lisans alanı eksik dört paket kaydedildi. Dağıtım lisans onayı değildir |
| F0-T03 | ÇALIŞTIRILMADI | Temiz kurulum ve build bu belge PR'ında yok |
| F0-T04 | ÇALIŞTIRILMADI | Uygulama lint ve testleri çalıştırılmadı |
| F0-T05 | ÇALIŞTIRILMADI | Adapter prototipi oluşturulmadı |
| F0-T06 | ÇALIŞTIRILMADI | Ağ / tek HTML / offline deneyi yapılmadı |

Kanıt ayrıntısı: [kaynak denetimi](kaynak-denetimi.md). F0 kabulü verilmedi; F1'e geçilmez. Bağımlılık güvenlik taraması, gerçek cihaz testi ve üretim SBOM ayrıca bekliyor.

Sonraki yürütmede her test için ortam sürümü, kaynak SHA, komut, çıkış kodu, anonimleştirilmiş kanıt yolu ve açık sorun kaydedilir.
