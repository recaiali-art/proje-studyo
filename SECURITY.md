# Public depo güvenliği

API anahtarları, parolalar, tokenlar, özel anahtarlar, gerçek proje verileri, yedekler, özel dosya yolları ve ham AI konuşmaları commit edilmez. .env.example yalnız boş veya açıkça sahte değerler içerir. Yerel verileri .private/, local-data/ veya backups/ altında tut; kayıtlı dosyalar için .gitignore koruması olmadığını unutma.

Göndermeden önce staged diff, yeni dosyalar, commit metni ve günlükleri incele. Ürün oluşturulunca kaynak ve bağımlılıklar için ayrıca güvenlik taraması yapılacak; bu belge bir tarama sonucu değildir.

## Güvenlik sorunu bildirimi

Public issue veya PR'a çalışan anahtar, gerçek veri veya sömürülebilir ayrıntı koyma. GitHub Security sekmesinde özel bildirim seçeneği etkinse onu kullan. Etkin değilse public alanda yalnız özel iletişim kanalı iste; hassas ayrıntıyı yayımlama. Özel bildirim kanalının etkinliği henüz doğrulanmadı.

Sır açığa çıktıysa ilgili sağlayıcıda iptal/yenileme önceliklidir; yalnız dosyayı silmek yeterli kabul edilmez. Geçmiş temizliği ayrı kapsamda, etkisi değerlendirilerek yürütülür.

## Açık koruma işleri

İlk incelemede main için protected=false döndü. PR incelemesi ve gerekli kontrolleri zorunlu kılan dal koruması/ruleset henüz kurulmadı. Gizli bilgi taraması ve push protection ayarları doğrulanmadı. Bu PR depo ayarlarını değiştirmez.
