# F4 doğrulama kaydı

Güncelleme: 2026-12-06 (F4-T06 eklendi, F4 kabul edildi). Referans: Drawnix `b138ff867943ddff6c4c79560e10ab6ee3b5600e` (yamalar 0001, 0002). **F4 kabul edildi (2026-12-06).** Otomatik testler, Windows denemesi ve Android tablet denemesi geçti; kullanıcı onayladı.

## Otomatik kabul testleri

Derlenmiş uygulama yerel sunucudan Chromium'da açılır, dış istekler engellenir. Çizim araç çubuğu düğmeleriyle yapılır; her adımda kayıt IndexedDB'den okunur ve sayfa yenilenince korunduğu denetlenir. Betik: [scripts/tahta_kabul_test.py](../scripts/tahta_kabul_test.py) (CI'da `uygulama` kontrolünde). F4-T05 [scripts/tahtalar_test.py](../scripts/tahtalar_test.py)'de, F4-T06 [scripts/notbagi_test.py](../scripts/notbagi_test.py)'de.

| Test | İşlem | Sonuç (bulut, 2026-12-04) |
|---|---|---|
| F4-T01 | Dikdörtgen, düz ok, metin ekle; yenile | Başarılı; üç öğe kalıcı |
| F4-T02 | Zihin haritası, iki alt düğüm (Tab); yenile | Başarılı; "Ana konu / Dal bir / Dal iki" kalıcı |
| F4-T03 | Kalemle çiz, silgiyle sil, Geri al / Yinele düğmeleri | Başarılı; 1 → 0 → 1 → 0 → 1 |
| F4-T04 | Dosya seçiciden yerel PNG ekle; yenile | Başarılı; görsel tahtada veri adresi (`data:`) olarak saklanır, internetsiz görünür |
| F4-T05 | Tahta A ve B arasında geç | Başarılı (tahtalar testi) |
| F4-T06 | Zihin haritası düğümünü seç → Nota bağla → yeni not; başka düğümü aramayla var olan nota bağla; yenile; Notu aç; nottaki "Tahtada" bağlantısı; düğümü sil + Ctrl+Z; Bağı kaldır + Ctrl+Z | Başarılı (2026-12-06); bağ öğede `paftaNot` alanında, yenilemede kalır, not açılır, tahtada öğe seçilir, silme ve kaldırma geri alınır. Yedekte kopya geri yüklemede bağın kopyadaki nota gittiği birim testinde |
| F4-T07 | Zihin haritası düğümünü sil, Ctrl+Z, Ctrl+Shift+Z | Başarılı; düğüm ve dalları geri gelir |
| Çoğalt | Zihin haritasında dalı (boş ve alt düğümlü) "Diğer seçenekler → Çoğalt" ve Ctrl+D ile çoğalt; kopyayı sil, Geri al; kökü çoğalt | Başarılı (2026-12-06, [scripts/cogalt_test.py](../scripts/cogalt_test.py)); dal aslının altına kardeş olarak, alt düğümleriyle kopyalanır, Çince metin çıkmaz, kopya silinir ve geri alınır. Kök çoğaltılınca Drawnix'teki gibi ayrı harita olur |
| Yapıştır | Hiçbir şey seçili değilken boş dalı ve başlıklı, alt düğümlü dalı kopyalayıp boş yere yapıştır; yapıştırılanı sil, Geri al; bir düğüm seçiliyken yapıştır | Başarılı (2026-12-07, [scripts/yapistir_test.py](../scripts/yapistir_test.py)); dal yeni harita olarak gelir, boş dal "Ana konu" başlığını, başlıklı dal kendi başlığını ve alt düğümlerini alır, Çince metin çıkmaz; kutu silinir ve geri alınır. Düğüm seçiliyken dal onun altına eklenir |
| F4-T09 | Türkçe metin (ğüşıöç İĞÜŞÖÇ), düzenlerken m/t/p tuşları, IME bileşimi | Başarılı; metin birebir, araç değişmedi, yeni öğe oluşmadı |
| F4-T10 | Ctrl+tekerlek (dokunmatik yüzey kıstırma) | Başarılı; tuval %100 → %169, sayfa kaymadı |
| F4-T11 | Öğe seçiliyken başlığa tıkla ya da ad kutusunda Delete / Backspace | Başarılı; tahta öğesi silinmedi |
| F4-T12 | Menü → Görsel olarak dışa aktar → PNG; Farklı kaydet (.drawnix); yeni tahtada Aç; Aç ile PNG seç | Başarılı; PNG geçerli, .drawnix aynı altı öğeyi içerir ve yeni tahtaya birebir açılır; PNG seçilince tahta değişmez, Türkçe uyarı çıkar |

Masaüstü (1280×800) ve tablet dikey (800×1280) ekran görüntüleri CI çıktısında (`cevrimdisi-sonuc/tahta-kabul`) durur.

## Kapsam dışı ya da ayrı iş

- F4-T08 Mermaid ve Markdown dönüştürme: [K-017](kararlar.md) ile V1'de kapsam dışı (Mermaid yükseltmesi [yama 0001](yamalar/) ile reddedilmişti).
- JPG ve SVG dışa aktarma: [K-012](kararlar.md) ile kapsam dışı. Drawnix menüsünde kendi SVG seçeneği durur; JPG yoktur.
- .drawnix dosyasının adı Drawnix'te zaman damgasıdır (ör. `1796375770358.drawnix`); değiştirmek yama ister, şimdilik böyle.

## Kullanıcı denemesi: Windows (2026-12-04 / 06)

Ali, Windows bilgisayarda Chrome ile Pages adresinden:

- Menü → Farklı kaydet: Windows kaydetme penceresi açıldı, Masaüstüne `.drawnix` kaydedildi. Yeni tahtada Menü → Aç ile seçilince içerik geldi (F4-T12 başarılı).
- Menü → Görsel olarak dışa aktar → PNG: PNG indi (F4-T12 başarılı).
- Görsel aracıyla bilgisayardan fotoğraf eklendi; Wi-Fi kapalıyken uygulama kapatılıp açıldı, fotoğraf ve çizimler yerindeydi (F4-T04 başarılı).
- Bulgu: Menü → Aç ile indirilen PNG seçilince hiçbir şey olmadı, uyarı da çıkmadı. "Aç" yalnız .drawnix açar; Drawnix'in yakaladığı olmayan hata adapter'da Türkçe uyarıya çevrildi ve teste eklendi.

## Kullanıcı denemesi: Android tablet (2026-12-06)

Ali, Android tablette Chrome ile Pages adresinden tablet denemelerini yaptı (iki parmakla yakınlaştırma F4-T10, Türkçe klavyeyle metin F4-T09) ve "çalışıyor" dedi. Hata bildirilmedi.

## Kullanıcının elle denemesi (gerçek cihaz)

Otomatik test gerçek dokunmatik ekranı, Türkçe klavye uygulamasını ve Windows kaydetme penceresini taklit edemez. Kabul için:

1. **Android tablet (Chrome):** Tahtada iki parmakla yakınlaştır/uzaklaştır. Beklenen: tuval yakınlaşır, sayfa kaymaz, menüler yerinde kalır (F4-T10).
2. **Android tablet:** Metin ekle, çift dokunup klavyeyle "çiçek, ılık, İzmir" yaz. Beklenen: harfler kaybolmaz, araç değişmez (F4-T09).
3. **Windows (Chrome/Edge):** Menü (☰) → Farklı kaydet. Beklenen: kaydetme penceresi açılır, `.drawnix` dosyası kaydedilir. Yeni tahta açıp Menü → Aç ile aynı dosyayı seç; içerik gelir (F4-T12).
4. **Windows:** Menü → Görsel olarak dışa aktar → PNG. Beklenen: PNG iner ve Fotoğraflar'da açılır (F4-T12).
5. **Her iki cihaz:** Görsel aracıyla bilgisayardan/tabletten bir fotoğraf ekle, uygulamayı kapatıp internetsiz aç. Beklenen: fotoğraf görünür (F4-T04).
