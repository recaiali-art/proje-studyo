# F12 kararlılık doğrulaması

F12 üç parçada yürür (kullanıcı seçimi, 2026-12-06): 1) büyük veri ve kurtarma (T05, T06), 2) erişilebilirlik (T04), 3) toplu kabul raporu (T01, T02, T07, T08) ve cihaz denemesi (T03). Üç parça da birleşti ve F12 kabul edildi.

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

## Toplu kabul raporu (F12-T01, T02, T07, T08)

Tarih: 2026-12-06. Kod: `main` @ `ba99492` (PR #39 birleşimi). Bulutta, Chromium, internetsiz yerel sunucu.

### T08 — önceki kabul testleri yeniden

`uygulama` CI işi her PR'da ve `main`'de hepsini çalıştırır; aynı kod bulutta da tek tek çalıştırıldı.

| Test | Kapsam | Adım | Sonuç |
|---|---|---|---|
| `npm test` | çekirdek, şablon, devir, görevler… (15 dosya) | 126 | geçti |
| cevrimdisi_test | F0-T06, K-010, K-011, F12-T01 | 15 | geçti |
| projeler_test | F3 | 13 | geçti |
| tahtalar_test, tahta_kabul_test, notbagi_test | F4 | 8 + 13 + 10 | geçti |
| notlar_test, markdown_test | F5 | 15 + 7 | geçti |
| dosyalar_test | F6 | 12 | geçti |
| promptlar_test | F7 | 14 | geçti |
| surumler_test | F8 | 15 | geçti |
| kararlar_test, gorevler_test | F9 | 13 + 12 | geçti |
| devir_test, sablon_test | F10 | 10 + 8 | geçti |
| yedek_test | F11 | 9 | geçti |
| ayarlar_test | ayarlar | 10 | geçti |
| buyuk_veri_test, erisilebilirlik_test | F12-T04–T06 | 15 + 8 | geçti |

Başarısız kritik test yok. Paket bütçesi: dist 5,18 MB (bütçe 6 MB, K-011).

### T01 — kurulumdan sonra internetsiz

`cevrimdisi_test` servis çalışanı hazır olunca sunucuyu kapatır ve tarayıcıyı çevrimdışı yapar. Sonra: sayfa yeniden yüklenir ve yeni sekmede açılır, tahta verisi gelir; tüm bölümler (notlar, kararlar, görevler, promptlar, sürümler, dosyalar, proje listesi, yedek, ayarlar) açılır; not eklenir; **yedek** ve **devir paketi** ZIP olarak indirilir (yeni not yedekte). Geçti. Cihazda tekrar T03 ile.

### T02 — dış ağ istekleri

Her tarayıcı testi yerel adres dışındaki her isteği engeller ve kaydeder (`dis_istek_yok` adımı). 18 testin hiçbirinde dış istek yok (K-007).

### T07 — üretim SBOM ve güvenlik

- Lisans: `sbom-uret.mjs --denetle` güncel, 125 bileşen (102 MIT, 14 ISC, 4 BSD-3-Clause, 2 Apache-2.0, OFL-1.1, MPL/Apache seçimli, EPL-2.0 elkjs K-015 ile onaylı). Onaysız lisans yok.
- Güvenlik (`npm audit`, 2026-12-06): uygulamaya giren bağımlılıklarda (app ve vendor/drawnix, `--omit=dev`) açık **0**.
- Geliştirme aracında bir "yüksek" bulgu: vite 8.0.16 (geliştirme sunucusu ve launch-editor; GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22 ve üç launch-editor kaydı). Yalnız `npm run dev` sunucusunu etkiler; dağıtılan `dist` ve kullanıcı cihazı etkilenmez. Kritik açık yok. Düzeltme: vite 8.4.1'e yükseltildi (ayrı PR, kullanıcı seçimi); ardından `npm audit` tüm bağımlılıklarda 0, SBOM değişmedi, tüm testler geçti.

## Cihaz denemesi (F12-T03)

2026-12-06, kullanıcı kendi cihazlarında, Pages'teki güncel sürümle. Sonuç: **hepsi tamam.**

| Cihaz | Denenen | Sonuç |
|---|---|---|
| Windows, Chrome (kurulu PWA) | Tab ile "İçeriğe geç"; klavyeyle Şekil menüsü aç/kapat; Wi-Fi kapalı açılış, not ekleme, yedek indirme | tamam |
| Android tablet, Chrome (kurulu PWA) | Dik ve yatayda taşma yok; dokunmayla çizim, iki parmakla yakınlaştırma; Türkçe klavye (ı, ğ, ş) ve klavye açıkken alan görünür; öğe ekleyip başka uygulamaya geçme ve kapatma sonrası öğe yerinde; uçak modunda açılış ve yedek | tamam |

**F12 kabul edildi (2026-12-06).**
