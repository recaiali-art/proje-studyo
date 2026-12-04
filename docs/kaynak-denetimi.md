# Kaynak erişimi ve lisans denetimi

Kontrol tarihi: 2026-11-30. Yöntem: sağlanan ZIP'i salt okunur inceleme, SHA-256 hesaplama, GitHub API üzerinden sabit commit ağacı ve LICENSE okuma. Arşivdeki kod veya kurulum betikleri çalıştırılmadı.

## Depo kontrolü

[proje-studyo](https://github.com/recaiali-art/proje-studyo) public, bağımsız depo; varsayılan dal main. Başlangıç commit'i `39b4edf437f81453cc1b35c1f239540043949c73`, ağaç `9f0860e20bc3ec46d774c6df244c8d017a7a6a6c`. Özyinelemeli ağaç kesilmeden okundu: yalnız README.md ve .gitignore vardı. Okuma/yazma erişimi doğrulandı. LICENSE ve uygulama kodu yoktu. Main için protected=false; koruma ayarları değiştirilmedi.

## Başlangıç paketine erişim

Kullanıcının sağladığı Drawnix_Entegrasyonu_Baslangic_Paketi_V1.0.zip okundu. Özel yerel yol yayımlanmaz.

| Kontrol | Sonuç |
|---|---|
| Dış ZIP SHA-256 | `e9853ca8687ac77c410e3198944395bba0bffa17ae7f734f8c756e816a520a77` |
| Paket giriş sayısı | 20 |
| SHA256SUMS.txt kapsamı | 19/19 girdi eşleşti; manifest kendisini içermez |
| İç kaynak ZIP SHA-256 | `e1a683326b59531f83e4223cd404e7ccee4221ae95b27fbd9bbd27ff027dbffd` |
| Sabit upstream commit | `b138ff867943ddff6c4c79560e10ab6ee3b5600e` |
| Kaynak karşılaştırması | 233/233 dosya yolu ve Git blob hash'i eşleşti; eksik/farklı dosya yok |
| İç arşiv erişimi | 233 dosyanın tamamı okunabildi |

Kaynak: [sabit Drawnix ağacı](https://github.com/plait-board/drawnix/tree/b138ff867943ddff6c4c79560e10ab6ee3b5600e). Karşılaştırmada her dosya için Git'in blob başlığı ve içerik SHA-1'i hesaplandı ve API'nin kesilmemiş recursive tree yanıtıyla eşleştirildi. Bu, dosya içeriği karşılaştırmasıdır; ZIP metadatasının veya arşivin imzalı dağıtım olduğunun kanıtı değildir. Dış ZIP hash'i bu incelemede ölçülmüştür; bağımsız imzalı beklenen hash sağlanmadı.

## Lisans kontrolü

[Drawnix LICENSE](https://github.com/plait-board/drawnix/blob/b138ff867943ddff6c4c79560e10ab6ee3b5600e/LICENSE): MIT, Copyright (c) 2024 Drawnix. Paket kopyasının SHA-256 değeri `4f1a9d0d4be46b51a8127e6f34ff815a020c8bfbe7d7e65d6c333c25b5a26a94`. İç kaynak ve upstream eşleşmesi doğrulandı. [Tam metin](baslangic/referans/LICENSE-Drawnix.txt) korunur.

Kilit dosyasında 1352 paket kaydı var; bu sayı dağıtılan paket sayısı değildir. Lisans alanı eksik dört kayıt doğrudan lock dosyasından yeniden tespit edildi:

- `node_modules/@plait-board/markdown-to-drawnix`
- `node_modules/@plait-board/mermaid-to-drawnix`
- `node_modules/khroma`
- `node_modules/union`

Bunların gerçek paket lisansları ve üretime girip girmedikleri araştırılmalı. V1.0 envanteri ayrıca MPL-2.0, EPL-2.0, CC-BY-4.0 ve bileşik beyanlar içeriyor; paket/dosya bazındaki yükümlülükler henüz değerlendirilmedi. Lock beyanı nihai lisans uygunluğu değildir. Proje Stüdyosu'nun özgün kod/belgeleri için genel lisans henüz seçilmedi.

## Aktarım kapsamı ve eksikler

17 metin dosyası aktarıldı: 14 Markdown belge, 75 satırlık kabul CSV'si, MIT metni ve taslak JSON şeması. Markdown belgelere tarihsel taslak uyarısı eklendi; dolayısıyla eski paket manifest'i bu değiştirilmiş belgeler için kullanılamaz. Kaynak ZIP, bağımlılık CSV envanteri ve paket manifest'i repoya kopyalanmadı. Orijinal paket ayrı kaynak olarak korunur; sonraki F0 çalışması aynı hash'li paketi sağlamalı veya sabit upstream commit'ini kullanıp edinilen arşiv hash'ini ayrıca kaydetmelidir.

Eksikler:
- Üretim bağımlılık grafiği, SBOM, lisans çözümlemesi ve marka/görsel hak değerlendirmesi.
- Kurulum betiklerinin incelenmesi, bağımlılık güvenlik taraması ve temiz build/lint/test.
- Adapter, offline/ağ, tek HTML, tablet ve geri yükleme deneyleri.
- Main koruma kuralları; gizli bilgi taraması/push protection ve özel güvenlik bildirimi durumunun doğrulanması.
- Özgün ürün lisansı ve F0 kabulü.

İCON referansı: [AGENTS](https://github.com/recaiali-art/icon/blob/main/AGENTS.md), [proje kaydı](https://github.com/recaiali-art/icon/blob/main/PROJE_KAYDI.md), [hafıza yöntemi](https://github.com/recaiali-art/icon/blob/main/.claude/skills/proje-hafizasi/SKILL.md). Okunan AGENTS blob'u `c3029e10839a6309398e3480212915c7e382bd4a`; PROJE_KAYDI blob'u `1c813d130697608967a804514464100ca9897cd9`. Yalnız organizasyon modeli uyarlandı; kişisel yollar ve proje özelindeki teknik kurallar alınmadı.

## 2026-12-01 takip incelemesi

İlk dört lisans boşluğu için MIT kanıtı bulundu:

- markdown-to-drawnix 0.0.8: npm gitHead `51a27ac6ed4d71353f4ff370185e6bd482458366`, [sabit kaynak LICENSE](https://github.com/plait-board/markdown-to-drawnix/blob/51a27ac6ed4d71353f4ff370185e6bd482458366/LICENSE).
- mermaid-to-drawnix 0.0.8: npm gitHead `44864a045c7e336cbca146fedb76edce7b61997d`, [sabit kaynak LICENSE](https://github.com/plait-board/mermaid-to-drawnix/blob/44864a045c7e336cbca146fedb76edce7b61997d/LICENSE).
- khroma 2.1.0: indirilen paketin `license` dosyasında MIT metni.
- union 0.5.0: indirilen paketin README.md satır 313–320 içinde MIT metni; lock'ta geliştirme bağımlılığı.

İki dönüştürücünün npm integrity değeri kilit dosyasıyla eşleşti. Npm paketleri LICENSE içermediği için sabit kaynak lisansı npm gitHead üzerinden eşlendi; yeniden dağıtımda bu bildirimler eklenmeli. Khroma ve union kanıtı kurulan tam sürümdendir. Lock metadata alanlarını değiştirmedik; tüm üçüncü tarafların dağıtım uygunluğu henüz kapanmadı.

Kurulum, build ve testler artık çalıştırıldı; güncel sonuçlar [F0 raporunda](f0-dogrulama.md). Önceki eksik listesi tarihsel ilk incelemeyi anlatır.

## 2026-12-03 üretim lisans/SBOM incelemesi

Derlemeye gerçekten giren bileşenler [scripts/sbom-uret.mjs](../scripts/sbom-uret.mjs) ile çıkarıldı: 125 bileşen, uyumsuz lisans yok, elkjs 0.9.3 EPL-2.0 bildirimle dağıtılır (K-015). Yukarıdaki MPL-2.0 kaydı dompurify'ın `(MPL-2.0 OR Apache-2.0)` beyanıdır, Apache-2.0 seçildi; CC-BY-4.0 dağıtıma girmiyor. Ayrıntı ve SBOM: [lisans incelemesi](lisans/README.md).
