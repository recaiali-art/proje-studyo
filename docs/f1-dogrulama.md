# F1 tasarım ve Türkçe doğrulaması

Test: [scripts/tasarim_test.py](../scripts/tasarim_test.py) (CI'da, `uygulama` işinde). Tarih: 2026-12-06, bulutta Chromium, internetsiz yerel sunucu.

| Test | Ne denetlenir | Sonuç |
|---|---|---|
| F1-T01 Türkçe | Drawnix Türkçe çevirisinde İngilizcedeki 125 anahtarın hepsi var ([yama 0002](yamalar/README.md)). Tahtanın menüleri, şekil/ok/kalem/ek araçlar/yakınlaştırma açılır pencereleri ve zihin haritası düğüm araç çubuğu açılınca ekrandaki 86 metinde İngilizce ya da Çince yok. | geçti |
| F1-T02 Karşıtlık | Açık temada ([K-016](kararlar.md): V1'de koyu tema yok) 10 ekranda axe renk karşıtlığı (AA) bulgusu yok. | geçti |
| F1-T03 Tablet | 768×1024 ve 1024×768: hiçbir ekran yana taşmaz; sol menü ve tahta araçları ekranın içinde. | geçti |
| F1-T04 Pencere klavyesi | Enter ile açılır, odak içeride kalır, Esc kapatır, odak açan düğmeye döner ([erişilebilirlik testi](../scripts/erisilebilirlik_test.py), [F12 doğrulama](f12-dogrulama.md)). | geçti |
| F1-T05 Telefon ve geniş ekran | 360 ve 1440 genişlik: hiçbir ekran yana taşmaz; her menü öğesine ulaşılır. | geçti (düzeltmeyle) |

Düzeltmeler:

- 360 px'te alt menünün son üç öğesi (Dosyalar, Ayarlar, Yedek al) ekranın dışında kalıyor ve ulaşılamıyordu. Alt menü artık parmakla yana kayar; açılan ekranın öğesi kendiliğinden görünür alana gelir. Telefon resmî destek dışında ([K-009](kararlar.md)), ama kullanılabilir kalır.
- Kabuk başlığındaki eski "Pafta · F4" aşama rozeti kaldırıldı.

Bilinen sınır: tuvaldeki çizim renkleri (seçim çerçevesi, zihin haritası temaları) Drawnix'in kendi renkleridir; belirteçlere bağlı değildir.

**F1 kabul edildi (2026-12-06)**, kullanıcı onayıyla.
