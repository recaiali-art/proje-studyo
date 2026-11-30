# Proje kaydı

Güncelleme: 2026-11-30. Kalıcı durum kaynağı bu depodur; ham sohbetler değildir.

## Mevcut durum

- Public depo: https://github.com/recaiali-art/proje-studyo
- Başlangıç ana dalı: main, commit `39b4edf437f81453cc1b35c1f239540043949c73`.
- Bu değişiklik: başlangıç belgeleri, ortak çalışma kuralları, proje hafızası ve kaynak denetimi. Ana dala birleştirme kapsam dışı.
- V1.0 paketine erişildi; 19/19 manifest hash'i ve 233/233 kaynak dosyası doğrulandı.
- Drawnix referansının MIT lisansı doğrulandı; bağımlılık lisansları ve ürün lisansı henüz tamamlanmadı.
- Çalıştırılabilir ürün, kurulmuş bağımlılık veya etkin CI yok. F0 tamamlanmadı.

## Sıradaki işler

1. [Kaynak denetimindeki](docs/kaynak-denetimi.md) dört belirsiz lisansı ve üretim bağımlılık kapsamını çöz.
2. Ayrı F0 dalında sabit kaynak sürümüyle temiz kurulum, derleme, lint/test, minimal adapter, ağ ve tek HTML deneylerini yap.
3. [F0 sonuçlarını](docs/f0-dogrulama.md) güncelle; mimari/dağıtım kararlarını kullanıcı değerlendirmesine sun.
4. F0 kabulünden sonra F1'e geç.

İCON'dan yalnız proje hafızası organizasyonu uyarlandı; kişisel yolları, uygulama kodu, komutları ve yayına çıkış varsayımları taşınmadı.
