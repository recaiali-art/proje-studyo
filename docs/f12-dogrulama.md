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

## Kapat/aç ve kurtarma (F12-T06)

Aynı testte kalıcı tarayıcı profiliyle:

- Tahtaya öğe eklendikten hemen sonra uygulama arka plana geçince (Android'de başka uygulamaya geçiş) değişiklik 400 ms beklemeden yazılır. Android arka plandaki PWA'yı uyarısız kapatabildiği için eklendi (`visibilitychange`/`pagehide`, [TahtaEkrani.tsx](../app/src/tahta/TahtaEkrani.tsx)).
- Tarayıcı kapatılıp açılınca yeni not ve tahta öğesi durur.
- Yedek alınır, boş bir profile geri yüklenir: not (Türkçe karakterleriyle) ve tahta öğesi geri gelir.

Gerçek tablette ayrıca denenmesi T03 ile birlikte yapılır.
