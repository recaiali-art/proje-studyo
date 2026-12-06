# F12 kararlılık doğrulaması

F12 üç parçada yürür (kullanıcı seçimi, 2026-12-06): 1) büyük veri ve kurtarma (T05, T06), 2) erişilebilirlik (T04), 3) toplu kabul raporu (T01, T02, T07, T08) ve cihaz denemesi (T03). Bu belge her parça birleştikçe güncellenir.

## Büyük veri (F12-T05)

Test: [scripts/buyuk_veri_test.py](../scripts/buyuk_veri_test.py) (CI'da, `uygulama` işinde). Veri: 100 proje (90 etkin, 10 arşivde), her projede tahta, 10 not, 5 karar, 5 görev, 3 prompt, 2 sürüm; bir tahtada 1000 öğe. Toplam 2700 kayıt. İşlemci 4x yavaş (K-011'deki tablet vekili); süreler sayfa içinde, adres değişiminden ekranın çizilmesine kadar ölçülür.

| Ölçüm | Bulutta (2026-12-06) | Bütçe |
|---|---|---|
| Proje listesi (90 kart) | 0,2 sn | 3 sn |
| Projelerde arama | 0,03 sn | 1 sn |
| 1000 öğeli tahtayı açma | 1,7–2,7 sn | 6 sn |
| 1000 öğeli tahtadan başka ekrana geçiş | 1,5–2,5 sn | 4 sn |
| Not, karar, görev, prompt ekranı | ≤ 0,11 sn | 1,5 sn |
| Tüm veriyle yedek alma (2,4 MB) | 0,5 sn | 6 sn |
| JS belleği | 58 MB | 300 MB |

Yeniden açılışta ve yedekte kayıt sayıları aynı kaldı; veri kaybı yok.

Bilinen sınır: 1000 öğeli tahtadan çıkarken tahta 0,1 sn'de kalkar, ama Drawnix her metin kutusunu ayrı söktüğü için yeni ekran 1,5–2,5 sn sonra çizilir. Drawnix kaynağına dokunulmadığı için (K-004) bu kabul edildi; yüzlerce öğeli tahtalarda fark edilmez.

Düzeltme: tarih biçimleri artık bir kez kurulan `Intl.DateTimeFormat` ile yazılıyor ([app/src/tarih.ts](../app/src/tarih.ts)); önce her kartta yeniden kuruluyordu.

## Erişilebilirlik (F12-T04)

Test: [scripts/erisilebilirlik_test.py](../scripts/erisilebilirlik_test.py) (CI'da). axe-core 4.14.1 yalnız testte kullanılır (geliştirme bağımlılığı); uygulamaya ve SBOM'a girmez, uygulama ağa çıkmaz (K-007). Örnek kayıtlarla 24 görünüm taranır: tahta (geniş ve tablet dikey), notlar, açık not, kararlar, görevler, promptlar, sürümler, dosyalar, proje listesi, yedek, ayarlar ve bunların pencereleri (yeni kayıt, düzenle, doldur ve kopyala, şablondan yeni, devir paketi, tahtalar).

İlk tarama (2026-12-06): uygulamanın kendi ekranlarında tek küçük bulgu (tahta sekmelerinde bağlantıya verilen "listitem" rolü). Drawnix araç çubuğunda üç bulgu: tema seçicisinin adı yok (kritik), yakınlaştırma yüzdesi rolsüz bir div (kritik), çizim alanının adı yok (ciddi). Klavyede Drawnix araç düğmeleri Enter/Boşluk ile hiç çalışmıyordu (yalnız fare olayı dinliyor).

Düzeltmeden sonra: **axe bulgusu 0.** Klavye denetimi:

| Denetim | Sonuç |
|---|---|
| İlk Tab durağı "İçeriğe geç"; Enter menüyü atlayıp çalışma alanına götürür | geçti |
| Proje listesi, kararlar, görevler, tahtada her Tab durağında odak görünür (20–26 durak) | geçti |
| Pencere Enter ile açılır, Tab odağı pencerede tutar, Esc kapatır, odak açan düğmeye döner (F1-T04) | geçti |
| Drawnix araçları Enter/Boşluk ile seçilir; yakınlaştır, yakınlaştırma menüsü, şekil menüsü klavyeyle açılır | geçti |
| Çizim alanı adlı ("Çizim alanı") ve Tab ile odaklanır | geçti |

Drawnix düzeltmeleri kaynağa dokunmadan, yalnız [DrawnixTahta.tsx](../app/src/tahta/DrawnixTahta.tsx) sarmalayıcısında ve [drawnix-tema.css](../app/src/tahta/drawnix-tema.css)'te yapıldı (K-004): eksik adlar ve rol eklenir, Enter/Boşluk aynı işaretçi olayına çevrilir, tema seçicisine odak halkası verilir.

Bilinen sınırlar: Drawnix'in tek harf kısayolları (V, T, P…) yalnız fare tahtanın üstündeyken çalışır; çizim ve öğe yerleştirme fare ya da dokunma ister (serbest çizim gibi yola bağlı girişler WCAG 2.1.1'in istisnası). Ekran okuyucuyla gerçek deneme yapılmadı; renk karşıtlığı axe'ın otomatik ölçümüyle sınırlı.

## Kapat/aç ve kurtarma (F12-T06)

Aynı testte kalıcı tarayıcı profiliyle:

- Tahtaya öğe eklendikten hemen sonra uygulama arka plana geçince (Android'de başka uygulamaya geçiş) değişiklik 400 ms beklemeden yazılır. Android arka plandaki PWA'yı uyarısız kapatabildiği için eklendi (`visibilitychange`/`pagehide`, [TahtaEkrani.tsx](../app/src/tahta/TahtaEkrani.tsx)).
- Tarayıcı kapatılıp açılınca yeni not ve tahta öğesi durur.
- Yedek alınır, boş bir profile geri yüklenir: not (Türkçe karakterleriyle) ve tahta öğesi geri gelir.

Gerçek tablette ayrıca denenmesi T03 ile birlikte yapılır.
