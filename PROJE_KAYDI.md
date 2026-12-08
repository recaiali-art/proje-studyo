# Proje kaydı

Güncelleme: 2026-12-08. Kalıcı durum kaynağı bu depodur.

**Özet (2026-12-08):** V1 kapsamı F0–F12 tamamlandı ve kullanıcı cihazlarında kabul edildi; sürüm `1.0.0` (2026-12-08, kullanıcı onayladı). Aşağıdaki maddeler tarih sırasıyla tutulan geçmiştir; eski maddelerdeki "başarısız" ya da "henüz" ifadeleri o günün durumudur.

## Mevcut durum

- Public depo: https://github.com/recaiali-art/proje-studyo
- Başlangıç PR #1 kullanıcı tarafından birleştirildi; doğrulanan temel commit: `950334f514b714038a09015c1a7f61879ec8b707`.
- Kullanıcı sonraki PR'ları uygun kontrollerden sonra birleştirme yetkisi verdi; tekrar onay istenmez. Ayrı dal ve PR süreci sürer.
- Referans kurulum, web derlemesi, lint, format ve 29 birim testi geçti. Node 26.13.1 ve 2026-12-03 Node 20.20.2 ile tekrar üretildi.
- Tarayıcıda çizim kaydedildi ve yenilemede korundu. Dış ağ engellendi; Umami isteği tespit edildi. Tam offline yeniden açılış başarısız.
- Dört eksik lisans kaydı için MIT kanıtları bulundu; tüm ürün lisans incelemesi tamamlanmadı.
- Üretim kapsamındaki 6 güvenlik bulgusu [yama 0001](docs/yamalar/README.md) ile kapatıldı (audit 0, testler ve derleme geçti, Mermaid dönüştürücü tarayıcıda çalıştı). Kalan kritikler yalnız geliştirme araçlarında. [F0 raporu](docs/f0-dogrulama.md).
- İlk CI işi `belge-kontrolu` eklendi (bağlantı, JSON, CSV, bariz sır kontrolü). PR #3 ile birleşti. main için `main-koruma` ruleset'i kullanıcı tarafından açıldı ve API ile doğrulandı (2026-12-03): aktif, bypass yok, PR zorunlu (0 onay), `belge-kontrolu` ve güncel dal gerekli, silme ve force push engelli.
- Mimari kararlar verildi: adapter + sabit Drawnix, IndexedDB, kurulabilir PWA (tek HTML bırakıldı), otomatik ağ yok. [Kararlar](docs/kararlar.md) K-004–K-007.
- İlk uygulama kodu [app/](app/README.md): Drawnix adapter'ı, IndexedDB kaydı ve kurulabilir PWA. [Hazırlama betiği](scripts/drawnix-hazirla.mjs) sabit Drawnix commit'ini yama 0001 ve depodaki kilitle kurar. İnternetsiz yeniden açılış testi (F0-T06) geçti: sunucu kapalı ve çevrimdışıyken yeniden yükleme ve yeni sekmede tahta verisi geri geldi, dış istek yok. CI'da `uygulama` işi aynı testi çalıştırır.
- Yama 0001'de katex 0.18.11 (npm'de kullanımdan kaldırılmış) ^0.19.1 ile değiştirildi; tüm kontroller yeniden geçti.
- F1 başladı: görsel stil kararı [K-008](docs/kararlar.md) "D · Referanstan" (kullanıcının paylaştığı dashboard görselinden uyarlandı). Belirteçler [tasarım/stil](docs/tasarim/stil.md); kabuğa giydirildi (ikonlu sol menü, iki kalınlıklı başlık, rozetler, gölgeli tahta kartı, yerel Outfit fontu). İnternetsiz açılış testi yeniden geçti.
- Kolay açılış, kullanıcı seçimi (2026-12-03, İCON yöntemi): GitHub Pages yayını (önce elle; 2026-12-04'ten beri kullanıcı isteğiyle otomatik: main'de "Uygulama" kontrolü geçince) + çift tık `proje-studyo-baslat.bat`. Pages'in depo ayarlarında açılması (Source: GitHub Actions) kullanıcı işi.
- F1: Drawnix arayüzü Türkçe, [yama 0002](docs/yamalar/README.md) ile (Drawnix'in kendi çeviri sistemine `tr` dili; adapter `initialLanguage: 'tr'`). Hazırlama betiği yamaları sırayla uygular ve Windows'ta CRLF sorununu önler. İnternetsiz test Türkçe arayüzü de doğrular.
- F1: Drawnix araç çubukları belirteçlere bağlandı ve dar ekran/tablet düzeni düzeltildi; yalnız uygulama CSS'i ([drawnix-tema.css](app/src/tahta/drawnix-tema.css)), yeni yama yok. Kabuğun `.menu` sınıfı Drawnix menüsüne sızdığı için `.ana-menu` oldu. Masaüstü, dar pencere, iPad dikey/yatay ve telefon ekran görüntüleriyle bulutta denendi; internetsiz test geçti. Gerçek tablette deneme kullanıcıda.
- Üretim lisans/SBOM incelemesi tamamlandı (2026-12-03, [lisans/README](docs/lisans/README.md)): derlemeye giren 125 bileşen, GPL/LGPL/AGPL yok, uyumsuz lisans yok. elkjs 0.9.3 (EPL-2.0) bildirimle dağıtılır ([K-015](docs/kararlar.md)). Lisans metinleri `app/public/ucuncu-taraf-lisanslari.txt` ile dağıtıma girer; `scripts/sbom-uret.mjs --denetle` güncelliği kontrol eder (CI'a eklenmesi önerildi). F0-T02 başarılı.
- Açık kararlar seçenek kartlarıyla verildi (2026-12-03, [K-009–K-013](docs/kararlar.md)): Windows Chrome/Edge + Android tablet Chrome; dosya limitleri 25/20/250 MiB; performans bütçesi 6 MB paket, tablette 3 sn ilk açılış; SVG/PDF şimdilik yok; özgün kod MIT ([LICENSE](LICENSE)). Kalıcı ad "Pafta" (K-014); başlık/manifest güncellemesi ayrı PR, depo adı ve Pages adresi şimdilik aynı.
- **F0 kabul edildi (2026-12-04).** Kullanıcı Windows bilgisayarında Chrome ile Pages adresinden ([recaiali-art.github.io/proje-studyo](https://recaiali-art.github.io/proje-studyo/)) Pafta'yı PWA olarak kurdu, tahtaya not ekledi; internet kesikken uygulamayı iki kez kapatıp açtı: uygulama açıldı, notlar duruyordu, hata görülmedi. F0-T06 kullanıcı cihazında da başarılı ([F0 kaydı](docs/f0-dogrulama.md)).
- K-010/K-011 koda bağlandı (2026-12-03): dosya limitleri uygulamada Türkçe uyarıyla, dist ≤ 6 MB CI'da denetleniyor (bugün 4,79 MB). Açılış süresi CI'da 4x yavaş işlemciyle vekil olarak ölçülür (bilgi; ilk açılış ~1 sn, internetsiz ~0,4 sn); gerçek tablet ölçümü kullanıcıda.
- **F2 çekirdek** (2026-12-04, PR): kullanıcı sırayı seçti: önce çekirdek, sonra proje listesi (F3), sonra bölümler tek tek. IndexedDB sürüm 2, tüm bölüm kayıt türleri, doğrulama, rev çakışması, işlem geçmişi, v1→v2 taşıma ([çekirdek](docs/cekirdek.md)). F2-T01–T06 birim testleri geçti (vitest + fake-indexeddb, CI'da); taşıma gerçek Chromium'da da denendi; internetsiz test yeni yapıyla geçti. Gerçek proje kayıtları (Minik Sofra, Kese, K&B) depoya konmaz, kullanıcı uygulamada oluşturur.

- **F3 proje listesi** (2026-12-04, PR): projeler ekranı, proje başına tahta, arşiv/geri al, onaylı kalıcı silme, son proje hatırlanır. 23 birim testi ve tarayıcı testi `scripts/projeler_test.py` (F3-T01–T05, masaüstü + tablet dikey) bulutta geçti; internetsiz test geçti.

- **F5 fikir ve notlar** (2026-12-04, PR; kullanıcı bölümler arasında önce bunu seçti): projede Notlar bölümü, arama, filtre, çöp kutusu. 30 birim testi ve `scripts/notlar_test.py` (15 adım, masaüstü + tablet dikey) bulutta geçti.

- **F9 karar kaydı** (2026-12-04, PR; kullanıcı seçimi): projede Kararlar bölümü, K-n numarası, durumlar, arama, çöp. 36 birim testi ve `scripts/kararlar_test.py` (13 adım) bulutta geçti. PR #20 birleşti.

- **F7 promptlar** (2026-12-04, PR; kullanıcı seçimi): projede Promptlar bölümü, kopyala, değişkenler, değişmez sürüm zinciri (v1, v2…), geçmiş, arama, çöp. 43 birim testi ve `scripts/promptlar_test.py` (12 adım) bulutta geçti. PR #21 birleşti.

- **F8 sürümler** (2026-12-04, PR; kullanıcı dosyalardan önce bunu seçti): projeye depo adresi (yalnız https), sürüm kaydı, commit/etiket bağlantısı, son yayın, arama, çöp. 55 birim testi ve `scripts/surumler_test.py` (15 adım, F8-T01–T04 dahil, ağ kapalı yeniden açılış) bulutta geçti. PR #22 birleşti.

- **F6 dosyalar** (2026-12-04, PR; kullanıcı seçimi): projede Dosyalar bölümü, ekle/indir/önizle, 25 MiB sınırı, SHA-256 ile tekil içerik, etkiyi gösteren kalıcı silme. 65 birim testi ve `scripts/dosyalar_test.py` (F6-T01–T05) bulutta geçti. PR #23 birleşti.

- **F11 yedek** (2026-12-04, PR #24 birleşti; kullanıcı seçimi): tam ya da seçili proje yedeği (ZIP, manifest, SHA-256), denetimli ve önizlemeli geri yükleme (atla / kopya / üzerine yaz + ön yedek), tek işlem. 82 birim testi (F11-T01–T08) ve `scripts/yedek_test.py` bulutta geçti. Ali 2026-12-04'te Windows Chrome'da denedi: tam yedek Misafir penceresinde geri yüklendi (not, tahta, dosya geldi; F11-T01), çakışmada üzerine yaz (ön yedek indi) ve kopya olarak ekle çalıştı (F11-T05). **F11 kullanıcı cihazında doğrulandı.**

- **F4 çoklu tahta** (2026-12-04, PR #26 birleşti; kullanıcı seçimi): proje başına birden çok tahta, sekmeler, yeniden adlandırma, çöp, son açılan tahta. 85 birim testi ve `scripts/tahtalar_test.py` bulutta geçti. F4'ün çizim araçları, nota bağlama ve dışa aktarma testleri (F4-T01–T04, T06–T12) ayrı iş.

- **Ayarlar ekranı** (2026-12-04, PR #27 birleşti; kullanıcı seçimi): yedek hatırlatması (varsayılan 7 gün, üst çubuk rozeti), açılış tercihi, kalıcı depolama/kullanım/kayıt sayıları, hakkında. 92 birim testi ve `scripts/ayarlar_test.py` bulutta geçti. Koyu tema yok ([stil](docs/tasarim/stil.md): ayrı karar).

- **F4 tahta kabul testleri** (2026-12-04, PR; kullanıcı seçimi): F4-T01–T04, T07, T09–T12 bulutta otomatik geçti ([F4 doğrulama](docs/f4-dogrulama.md)); uygulama kodu değişmedi. T06 nota bağlama ayrı iş, T08 Mermaid kapsam dışı (yama 0001), JPG/SVG K-012 ile kapsam dışı. F4 kabulü için Ali'nin tablette ve Windows'ta elle denemesi gerekir.

- **F4 Windows denemesi** (2026-12-06, PR #29 birleşti): Farklı kaydet / Aç, PNG dışa aktarma ve internetsiz görsel Ali'nin Windows Chrome'unda geçti; "Aç"ta .drawnix olmayan dosya artık Türkçe uyarı verir ([F4 doğrulama](docs/f4-dogrulama.md)).

- **F4-T06 düğümü nota bağlama** (2026-12-06, PR #30 birleşti; kullanıcı önerilen işi seçti): seçili tahta öğesi nota bağlanır (var olan not ya da öğe metninden yeni not), notta "Tahtada" bağlantısı. Bağ öğede `paftaNot` alanında durur, Drawnix'e yama yok; Plait'in seçimi korumak için tanıdığı `plait-board-attached` sınıfı adapter'da adlandırıldı. 96 birim testi ve `scripts/notbagi_test.py` bulutta geçti.

- **F4 kabul edildi (2026-12-06).** F4-T06 PR #30 birleşti. Ali Android tablette iki parmakla yakınlaştırma ve Türkçe klavyeyle metin denemesini yaptı, çalışıyor; Windows denemesi önceden geçmişti ([F4 doğrulama](docs/f4-dogrulama.md)). T08 Mermaid ve JPG/SVG kapsam dışı.

- **Markdown not görünümü** (2026-12-06, PR #32 birleşti; kullanıcı önerilen işi seçti): ek paketsiz güvenli çözücü (`app/src/notlar/markdown.ts`), kartta ve formdaki önizlemede biçimli gösterim. HTML yorumlanmaz, bağlantı yalnız http(s)/mailto; F5-T03 (script çalışmaz) birim ve tarayıcı testinde geçti. 104 birim testi ve `scripts/markdown_test.py` bulutta geçti.

- **F7 değişken doldurma** (2026-12-06, PR; kullanıcı önerilen işi seçti): "Doldur ve kopyala" penceresi, canlı önizleme, boş değişken uyarısı (F7-T02), değerler `promptDegerleri:<proje>` ayarında. 107 birim testi ve `scripts/promptlar_test.py` bulutta geçti.

- **F9 görevler ve aşamalar** (2026-12-06, PR; kullanıcı önerilen işi seçti): `gorevler` deposu (VT sürüm 3), üç sütunlu görev ekranı, aşama süzgeci ve özeti (F9-T04), bitirmede kanıt metni ve dosya bağı (F9-T02). Yedek biçimi 2 (biçim 1 okunur). 114 birim testi ve `scripts/gorevler_test.py` bulutta geçti.

- **F9 görevler birleşti** (PR #34, 2026-12-06).

- **F10 devir paketi** (2026-12-06, PR; kullanıcı F10'u ve önce devir paketini seçti): proje kartında "Devir paketi…", yeni sohbet promptu, Markdown belgeler + seçilen dosyalar + manifest (SHA-256) tek ZIP'te; gizli olabilecek dosyalar varsayılan dışarıda (F10-T02–T04). Birim testleri ve `scripts/devir_test.py` bulutta geçti.

- **F10 devir paketi birleşti** (PR #35, 2026-12-06).

- **F10-T01 şablondan proje** (2026-12-06, PR): ayrı şablon deposu yok; var olan proje şablon olur ("şablon" etiketliler önce). Seçilen parçalar yeni kimliklerle tek işlemde kopyalanır, görevler sıfırlanır, sürüm/çöp/geçmiş gelmez. Birim testleri ve `scripts/sablon_test.py` bulutta geçti.

- **F10 kabul edildi (2026-12-06).** Şablon PR #36 birleşti. Kullanıcı kendi cihazında devir paketini indirdi ve şablondan proje açtı: kararlar ve görevler (Yapılacak) yeni projede göründü, yeni projede yapılan değişiklik şablonu değiştirmedi.

- **F12 büyük veri ve kurtarma** (2026-12-06, PR #38 birleşti; kullanıcı F12'yi ve önce bu parçayı seçti): `scripts/buyuk_veri_test.py` (T05, T06), arka plana geçişte tahta kaydı, tarih biçimleyici önbelleği. Ölçümler [F12 doğrulama](docs/f12-dogrulama.md). Bilinen sınır: 1000 öğeli tahtadan çıkış 1,5–2,5 sn (Drawnix, K-004).
- **F12 erişilebilirlik** (2026-12-06, PR #39 birleşti): `scripts/erisilebilirlik_test.py` (T04, F1-T04), axe-core yalnız testte; axe bulgusu 0. "İçeriğe geç" düğmesi; Drawnix araç çubuğu sarmalayıcıda klavyeye açıldı (K-004 korunur). Bilinen sınırlar [F12 doğrulama](docs/f12-dogrulama.md).
- **F12 toplu kabul raporu** (2026-12-06, PR #40 birleşti): T01, T02, T07, T08 geçti ([F12 doğrulama](docs/f12-dogrulama.md)); `cevrimdisi_test.py` internetsiz bölüm ve dönüşüm adımıyla genişledi. Uygulamada güvenlik açığı 0; vite (yalnız geliştirme) yüksek bulgu. vite 8.4.1'e yükseltildi (PR #41 birleşti).
- **F12 kabul edildi (2026-12-06, PR #42 birleşti).** Kullanıcı Windows Chrome ve Android tablette cihaz denemesini (T03) yaptı, hepsi tamam: İçeriğe geç ve klavyeyle şekil menüsü, internetsiz açılış + not + yedek indirme, tablette dik/yatay taşma yok, dokunmayla çizim ve iki parmakla yakınlaştırma, Türkçe klavye, başka uygulamaya geçip kapatınca tahta öğesi korundu, uçak modunda açılış ve yedek.
- **Tahtada dal çoğaltma düzeltmesi** (2026-12-06, PR; Ali hatayı bildirdi): Drawnix/Plait dalı ayrı kök yapıp üstüne koyuyor, boş dalda Çince "思维导图" yazıyordu. Adapter (`DrawnixTahta.tsx`) çoğaltmayı kardeş dal olarak yapar; yama yok (K-004). `scripts/cogalt_test.py` (port 4338) bulutta geçti; eski kodda başarısız.
- **Tahtada dal yapıştırma düzeltmesi** (2026-12-07, PR; kullanıcı seçti): seçim yokken yapıştırılan boş dal yeni haritada Çince "思维导图" gösteriyordu. Adapter yapıştırmadan önce boş dala Türkçe varsayılan başlığı ("Ana konu") verir; başlıklı dal başlığını korur, yeni harita olarak eklenmesi Drawnix davranışında kalır. Yama yok (K-004). `scripts/yapistir_test.py` (port 4341) bulutta geçti; eski kodda başarısız. Sonraki boş port 4342.
- **F1 kapanışı** (2026-12-06, PR #44 birleşti; kullanıcı seçti): K-016 V1'de koyu tema yok (kullanıcı seçti). `scripts/tasarim_test.py` (T01–T03, T05; T04 erişilebilirlik testinde) geçti; 360 px alt menü yana kayar; "Pafta · F4" rozeti kaldırıldı. [F1 doğrulama](docs/f1-dogrulama.md).
- **F1 kabul edildi (2026-12-06).** Kullanıcı F1 testlerinin sonucunu onayladı (seçim kartı).
- **F7 yöntem kartları** (2026-12-06, PR; kullanıcı seçti): yöntem projede durur, tüm projelerin yöntemleri ortak listede görünür ve kopyayla eklenir (kullanıcı "Projede + ortak liste"yi seçti; tek ortak kitaplık reddedildi). `yontemler` deposu VT v4, yedek biçimi 3. F7-T04 (kaynak ve kullanım notu görünür) `scripts/yontemler_test.py` (port 4340) ile bulutta geçti; F7-T03 kopyalama prompt ve yöntemde zaten var (pano, izin yoksa eski yol). PR #46 ve yedek önizlemesinde yöntem sayısı PR #47 birleşti.
- **F7 kabul edildi (2026-12-07).** Kullanıcı Windows Chrome ve Android tablette yöntem kartı, yeni sürüm, başka projeye aktarma ve yedekte yöntem sayısını denedi; hepsi geçti. [F7 doğrulama](docs/f7-dogrulama.md).
- **K-017 V1'de Mermaid yok** (2026-12-07; kullanıcı seçti): Mermaid yükseltilmez, geliştirilmez, kabul testine girmez; F4-T08 kapsam dışı. Drawnix'in kendi menüsündeki "Mermaid'den tahtaya" olduğu gibi durur (K-004). [Kararlar](docs/kararlar.md).
- **MindMup benzeri özellik planı** (2026-12-07; kullanıcı videolardan istedi): dört özellik yamasız yapılabilir (Plait altyapısı var, Drawnix'te düğmesi yok): 1) dal biçimi + düzen, 2) düğüm yanında + ile hızlı ekleme, 3) yan Notlar paneli, 4) sunum modu. Balık kılçığı düzeni Plait'te yok; ertelendi (seçenek: şekil+ok şablonu). Kullanıcı 1'den başlamayı seçti.
- **Zihin haritası dal biçimi ve düzen paneli** (2026-12-07, PR): `tahta/DalPaneli.tsx`, `tahta/dal.ts`; renk K-008 belirteçlerinden, ayar seçili dal + alt dallarına (kökte bütün harita), düzen kökte `MindTransforms.setLayout`. Yama yok (K-004). `scripts/dal_test.py` (port 4344) bulutta geçti. Sonraki boş port 4345.
- **Zihin haritası + ile hızlı ekleme** (2026-12-07, PR; kullanıcı seçti): `tahta/HizliEkle.tsx`, `tahta/hizli.ts`; "+ Alt dal / + Kardeş" şeridi `MindTransforms.insertChildNode/insertSiblingNode` ile (Tab/Enter ile aynı). Şerit düğümün altında, sağ kenarı düğüme hizalı (Drawnix araç penceresi sağda açılıyor); aşağı düzende üstte. Yama yok (K-004). `scripts/hizli_ekle_test.py` (port 4345) bulutta geçti. Sonraki boş port 4346.
- **Açılışta beyaz ekran düzeltmesi** (2026-12-07, PR; kullanıcı bildirdi): `sw.js` kurulumda dosyaları `cache: 'reload'` ile alır ve önbelleğe giren `index.html`'in istediği her `assets/` dosyasının listede olduğunu denetler (Pages `max-age=600` yüzünden art arda yayında eski HTML önbelleğe giriyordu). `HataSiniri.tsx` hem tüm uygulamayı hem ekran alanını sarar; `index.html`'de JS yüklenmezse görünen yardım metni. `scripts/guncelleme_test.py` (port 4350; istek yakalama kullanmaz çünkü Playwright o zaman HTTP önbelleğini kapatır) bulutta geçti, eski `sw.js` ile başarısız.
- **Tahtada yan Not paneli** (2026-12-07, PR; kullanıcı seçti): `tahta/NotPaneli.tsx` (göster + düzenle, `guncelle` rev denetimiyle), `tahta/NotSimgeleri.tsx` (notlu düğüm köşesinde simge, yalnız notlu düğümler her karede ölçülür), şeritte "Notu göster"; Not ve Dal panelleri aynı yerde, biri açık olur. Plait tuşları belge düzeyinde dinlediği için panellerde `tahtaTuslariniDurdur` (Esc hariç) eklendi; yoksa panel düğmesindeyken Delete seçili düğümü siliyordu. Yama yok (K-004). `scripts/notpaneli_test.py` (port 4346) bulutta geçti; buyuk_veri testi de geçti. Sonraki boş port 4347.
- **MindMup benzeri iş kapandı** (2026-12-07; kullanıcı seçti): dal biçimi + düzen (PR #51), + ile hızlı ekleme (PR #52), yan Not paneli (PR #53) birleşti. Sunum modu ve balık kılçığı düzeni yapılmayacak, ertelendi; istenirse yeniden açılır.
- **Dış geliştirici raporu V1.0** (2026-12-07): kullanıcı rapordaki önerileri değerlendirtti; kararlarla çelişen öneri yok. Kullanıcı ilk iş olarak "belgeler + sürüm + T01/T02"yi seçti (PR): sekmeler arası güncelleme uyarısı, devir paketinde hassas içerik taraması, sürüm `1.0.0-rc.1` ve kuralı, React 19 tip paketleri, eski belge ifadeleri. Önerilen sonraki sıra: genel arama (U02), proje kartında kontrol merkezi özeti (U01); portföy, kütüphane ve zaman çizelgesi gerçek kullanımdan sonra.
- **Tüm projelerde ortak arama (U02)** (2026-12-08, PR; kullanıcı istedi): `app/src/arama/` (`liste.ts` dizin + arama + parça/vurgu, `AramaEkrani.tsx`, `aktarim.ts` sorguyu tıklanan bölümün arama kutusuna taşır), `#/ara/<sorgu>`, menüde "Ara". Her türün aranan alanları o bölümün kendi aramasıyla aynı (`kucult`); prompt/yöntemde son sürüm; tahta öğe metni `ogeMetni` ile, sonuç `/o/<öğe>` adresine gider. Okuma `komutlar.tumKayitlar` (tek salt okunur işlem). Kapsam dışı: dosya içi, çöp, arşiv. `scripts/arama_test.py` (port 4351) bulutta geçti. Sonraki boş port 4352.
- **Sürüm 1.0.0** (2026-12-08, PR; kullanıcı istedi): `app/package.json` ve kilit dosyası `1.0.0-rc.1` yerine `1.0.0`; CHANGELOG'daki "Yayımlanmamış" başlığı `1.0.0 — 2026-12-08` olarak kapandı. Uygulama kodu, IndexedDB şeması ve yedek biçimi değişmedi. İstenirse birleştirmeden sonra main'e `v1.0.0` etiketi konur. 1.0.0, ortak aramayı (U02) da kapsar.

## Sıradaki iş

Kullanıcının cihazında (Windows + Android tablet) dal paneli, hızlı ekleme ve Not panelinin denenmesi. Sonraki iş kullanıcıya seçim kartıyla sorulur.
