# Public depo güvenliği

API anahtarları, parolalar, tokenlar, özel anahtarlar, gerçek proje verileri, yedekler, özel dosya yolları ve ham AI konuşmaları commit edilmez. .env.example yalnız boş veya açıkça sahte değerler içerir. Yerel verileri .private/, local-data/ veya backups/ altında tut; kayıtlı dosyalar için .gitignore koruması olmadığını unutma.

Göndermeden önce staged diff, yeni dosyalar, commit metni ve günlükleri incele. Ürün oluşturulunca kaynak ve bağımlılıklar için ayrıca güvenlik taraması yapılacak; bu belge bir tarama sonucu değildir.

## Güvenlik sorunu bildirimi

Public issue veya PR'a çalışan anahtar, gerçek veri veya sömürülebilir ayrıntı koyma. GitHub Security sekmesinde özel bildirim seçeneği etkinse onu kullan. Etkin değilse public alanda yalnız özel iletişim kanalı iste; hassas ayrıntıyı yayımlama. Özel bildirim kanalının etkinliği henüz doğrulanmadı.

Sır açığa çıktıysa ilgili sağlayıcıda iptal/yenileme önceliklidir; yalnız dosyayı silmek yeterli kabul edilmez. Geçmiş temizliği ayrı kapsamda, etkisi değerlendirilerek yürütülür.

## Açık koruma işleri

2026-12-03: `belge-kontrolu` CI işi eklendi. main için dal koruması bu PR birleştikten sonra ayarlanır: PR zorunlu, `belge-kontrolu` gerekli kontrol, yöneticiler dahil, zorla push ve silme kapalı. Tek geliştiricili depo olduğu için onay sayısı 0 tutulur (kişi kendi PR'ını onaylayamaz). Gerçek durum [proje kaydında](PROJE_KAYDI.md) tutulur. Gizli bilgi taraması ve push protection ayarları henüz doğrulanmadı; basit kalıp kontrolü bunların yerini tutmaz.
