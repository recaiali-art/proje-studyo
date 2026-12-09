# Değişiklik geçmişi

## 1.0.0 — 2026-12-08

- **Sürüm 1.0.0**: ürün sahibi V1 yayınını onayladı; `1.0.0-rc.1` yerine `1.0.0` (Ayarlar → Pafta hakkında'da görünür). Uygulama kodu, veritabanı şeması ve yedek biçimi değişmedi.

- **Tüm projelerde ortak arama** (dış geliştirici raporu U02): menüde yeni **Ara** bölümü. Tek kutudan bütün projelerin proje adlarında, tahta adlarında ve tahta yazılarında (zihin haritası düğümleri dahil), notlarda, kararlarda (K-3 gibi numara tam eşleşir), görevlerde, promptlarda ve yöntemlerde (yalnız son sürüm), sürümlerde ve dosya adlarında aranır. Türkçe büyük/küçük harf ve ı/i farkı yok sayılır; eşleşen yerler vurgulanır, sonuçlar türe göre süzülür, başlığında geçenler önce gelir. Çöptekiler ve arşivdeki projeler aranmaz. Sonuca dokununca ilgili yer açılır: not açılır, tahta düğümü seçili gelir, diğer bölümler sorgu arama kutusuna yazılı açılır; geri dönünce arama yerinde durur (adres `#/ara/<sorgu>`). İnternetsiz, ek paket yok. Yeni tarayıcı testi `scripts/arama_test.py` CI'da, birim testi `app/test/arama.test.ts`; erişilebilirlik ve internetsiz testleri arama ekranını da kapsar.

- **Açılışta beyaz ekran düzeltmesi:** art arda yayın olunca kurulu uygulama bazen beyaz ekranda kalıyordu. Neden: servis çalışanı yeni sürümü önbelleğe alırken tarayıcının HTTP önbelleğindeki (Pages 10 dk tutar) eski `index.html`'i alıyordu; bu sayfa yeni sürümde olmayan JS dosyasını istiyordu. Artık önbelleğe alma HTTP önbelleğini atlar (`cache: 'reload'`) ve `index.html`'in istediği dosyalar listede yoksa kurulum durur, eski sürüm çalışmaya devam eder. Ayrıca **hata sınırı**: bir ekran çizilirken hata çıkarsa tüm uygulama beyaz kalmaz, "Bu ekran açılamadı" kartı ve "Yeniden yükle / Proje listesine dön" çıkar; uygulama hiç yüklenemezse 6 sn sonra yardım metni görünür. Veriler (IndexedDB) etkilenmez. Yeni tarayıcı testi `scripts/guncelleme_test.py` CI'da; eski servis çalışanında başarısız.

- Dış geliştirici raporundaki (V1.0) ilk düzeltmeler (kullanıcı seçti):
  - **Sekmeler arası güncelleme uyarısı** (T01): Pafta iki sekmede açıkken biri yeni veritabanı sürümüyle açılırsa eski sekmede "Bu sekme artık kaydedemez; sayfayı yenile" şeridi ve Yenile düğmesi çıkar. Eski sürümlü bir sekme yükseltmeyi bekletirse yeni sekme "o sekmeyi kapat" der; sekme kapanınca güncelleme kendiliğinden sürer. Birim testi `app/test/vtdurumu.test.ts`.
  - **Devir paketinde hassas içerik uyarısı** (T02): dosya adı süzgecine ek olarak pakete girecek notlar, kararlar, görevler, promptlar, yöntemler, sürümler ve seçilen metin dosyaları (1 MiB'a kadar) bilinen anahtar biçimleri (API anahtarı, GitHub token, özel anahtar, JWT) ve "parola: …" atamaları için taranır. Bulunan yer ve tür pencerede listelenir, değer gösterilmez; paketi engellemez. Birim testi `app/test/devir.test.ts`.
  - **Sürüm numarası**: uygulama 0.0.0 yerine `1.0.0-rc.1`; Ayarlar → Pafta hakkında'da "Sürüm" satırı. Kural `docs/ci-ve-surum.md`'de.
  - Geliştirme tip paketleri React 19 ile eşlendi (`@types/react` 19.2.18, `@types/react-dom` 19.2.7); tür kontrolü değişiklik gerektirmedi. Dağıtılan kod ve SBOM etkilenmez.
  - Belgeler güncel duruma getirildi: README, `app/README.md`, yol haritası, AGENTS.md ve belge haritasındaki "henüz prototip değil", "menüde yalnız Tahta", "dışa yedek F11'de" gibi eski ifadeler düzeltildi.

- Tahtada **yan Not paneli** (MindMup benzeri özelliklerin üçüncüsü): nota bağlı düğümün köşesinde küçük not simgesi çıkar. Simgeye ya da şeritteki "Notu göster"e dokununca sağda Not paneli açılır; not Markdown olarak görünür, "Düzenle" ile tahtadan çıkmadan başlığı ve metni değiştirilir. Kayıt Notlar bölümüyle aynıdır; not başka sekmede değiştiyse kaydetmek uyarı verir, yazılmaz. Esc ya da × paneli kapatır. Düzeltme: tahtaya ait panel ve şeritlerde (Not, Dal biçimi, hızlı ekleme, not seçici) odak bir düğmedeyken basılan Delete, Backspace ya da harf tuşu artık seçili düğümü silmez veya düzenlemez. Drawnix kaynağına dokunulmadı (K-004), yama yok. Yeni tarayıcı testi `scripts/notpaneli_test.py` CI'da.

- Zihin haritasında **+ ile hızlı ekleme** (MindMup benzeri özelliklerin ikincisi): düğüm seçilince yanında "+ Alt dal" ve "+ Kardeş" düğmeleri çıkar (kökte yalnız alt dal). Klavyedeki Tab ve Enter ile aynı işi yapar: yeni düğüm eklenir ve yazmaya açılır; Geri al önce yazılanı, sonra düğümü geri alır. Düğmeler Drawnix'in araç penceresiyle çakışmasın diye düğümün altında (aşağı düzende üstünde) durur, kaydırma ve yakınlaştırmayla birlikte hareket eder, yazı yazılırken gizlenir; dokunma alanı 44 px. Drawnix kaynağına dokunulmadı (K-004, `DrawnixTahta.tsx`), yama yok. Yeni tarayıcı testi `scripts/hizli_ekle_test.py` CI'da, birim testi `app/test/hizli.test.ts`.

- Zihin haritası **Dal biçimi** paneli (MindMup benzeri özelliklerin ilki): zihin haritası düğümü seçiliyken alttaki şeritte "Dal biçimi" düğmesi çıkar. Panelden dal rengi (K-008 belirteç renkleri ya da Otomatik), kalınlık (ince/orta/kalın), şekil (kavisli/kırık) ve çizgi deseni (düz/kesikli/noktalı) seçilir; ayar seçili dala ve alt dallarına, kökte bütün haritaya uygulanır. Harita düzeni de buradan değişir: iki yana, sağa, sola, aşağı (organizasyon şeması), yukarı, girintili sağ/sol; düzen değişince harita ekrana sığdırılır. Plait bu alanları zaten destekliyordu, Drawnix'te düğmesi yoktu. Drawnix kaynağına dokunulmadı (K-004, `DrawnixTahta.tsx`), yama yok. Yeni tarayıcı testi `scripts/dal_test.py` CI'da, birim testi `app/test/dal.test.ts`.

- F7 prompt ve yöntem kabul edildi (`docs/f7-dogrulama.md`). Uygulama kodu değişmedi.

- Karar K-017: V1'de Mermaid yok. Mermaid yükseltilmez ve kabul testine girmez (F4-T08 kapsam dışı); Drawnix'in kendi "Mermaid'den tahtaya" menüsü olduğu gibi durur. Uygulama kodu değişmedi.

- Yedek geri yükleme önizlemesi projedeki yöntem kartı sayısını da gösterir ("N yöntem sürümü").

- F7 yöntem kartları (F7-T04): yeni **Yöntemler** bölümü. Kart adımları (Markdown), kaynağı ve kullanım notunu gösterir; prompt gibi sürümlüdür (düzenleme yeni sürüm, eskisi değişmez, geçmiş görülür), kopyalanır, çöpe atılır. "Başka projeden…" tüm projelerin yöntemlerini listeler, "Bu projeye ekle" v1 kopya açar. Veritabanı v4 (yalnız yeni depo), yedek biçimi 3 (1 ve 2 açılır); şablondan proje ve devir paketi (`yontemler.md`) yöntemleri kapsar. Yeni tarayıcı testi `scripts/yontemler_test.py` CI'da.

- F1 tasarım ve Türkçe kabul edildi (`docs/f1-dogrulama.md`). Uygulama kodu değişmedi.

- Tahta düzeltmesi: zihin haritasında bir dal **Çoğalt** (ya da Ctrl+D) ile çoğaltılınca Drawnix kopyayı ayrı bir harita kökü yapıp aslının üstüne koyuyordu; dal boşsa köke Çince "思维导图" yazıyordu, kopya araç penceresinin altında kalıp silinemiyordu. Artık dal aslının hemen altına, alt düğümleriyle kardeş olarak çoğaltılır; tek Geri al ile döner. Kökü çoğaltmak eskisi gibi ayrı harita açar. Drawnix kaynağına dokunulmadı (K-004, `DrawnixTahta.tsx`). Yeni tarayıcı testi `scripts/cogalt_test.py` CI'da.

- Tahta düzeltmesi: tahtada hiçbir şey seçili değilken kopyalanmış bir zihin haritası dalı yapıştırılınca Drawnix onu yeni bir harita olarak ekler; dal boşsa yeni haritanın kutusunda Çince "思维导图" yazıyordu. Artık boş dal "Ana konu" başlığıyla gelir; başlıklı dal kendi başlığını ve alt düğümlerini korur. Yapıştırılan kutu seçili gelir, Delete ile silinir, Geri al ile döner. Bir düğüm seçiliyken yapıştırmak eskisi gibi onun altına ekler. Drawnix kaynağına dokunulmadı (K-004, `DrawnixTahta.tsx`). Yeni tarayıcı testi `scripts/yapistir_test.py` CI'da.

- F1 tasarım ve Türkçe kapanışı: yeni tarayıcı testi `scripts/tasarim_test.py` CI'da (Drawnix Türkçe anahtarları ve ekranda İngilizce/Çince kalmaması, açık temada AA karşıtlık, 768×1024, 1024×768, 360 ve 1440 genişlikte taşma). Telefonda (360 px) alt menü artık yana kayar ve açık ekranın öğesini gösterir; önce son üç öğeye ulaşılamıyordu. Başlıktaki eski "Pafta · F4" rozeti kaldırıldı. Karar K-016: V1'de koyu tema yok. Ayrıntı: `docs/f1-dogrulama.md`.

- F12 kararlılık kabul edildi: cihaz denemesi (T03) Windows Chrome ve Android tablette geçti (`docs/f12-dogrulama.md`). Uygulama kodu değişmedi.

- Geliştirme aracı vite 8.0.16 → 8.4.1: `npm audit`'in bulduğu geliştirme sunucusu açıklarını kapatır (GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22, launch-editor). Dağıtılan uygulama ve SBOM değişmedi; `npm audit` artık 0.
- F12 toplu kabul raporu (T01, T02, T07, T08): `docs/f12-dogrulama.md`. İnternetsiz testi genişledi: ağ kapalıyken tüm bölümler açılır, not eklenir, yedek ve devir paketi indirilir. Önceki tüm kabul testleri geçti; dış istek yok; onaysız lisans ve uygulamada güvenlik açığı yok (geliştirme aracı vite'ta bir yüksek bulgu, dağıtıma girmez). Uygulama kodu değişmedi.

- F12 erişilebilirlik (T04): yeni tarayıcı testi `scripts/erisilebilirlik_test.py` CI'da; axe-core (yalnız test, uygulamaya girmez) 24 görünümü tarar, klavye gezinmesini ve pencere odağını (F1-T04) denetler. Sonuç: axe bulgusu 0. Yeni **İçeriğe geç** düğmesi (klavyede ilk durak, menüyü atlar). Tahta sekmelerinden yanlış "liste" rolü kaldırıldı. Drawnix'e dokunmadan sarmalayıcıda: tema seçicisi ve çizim alanı adlandı, yakınlaştırma yüzdesi düğme oldu ve Tab ile ulaşılır, araç çubuğu düğmeleri ve araçlar artık Enter/Boşluk ile çalışır, tema seçicisinde odak halkası. Ayrıntı ve bilinen sınırlar: `docs/f12-dogrulama.md`.

- F12 büyük veri ve kurtarma (T05, T06): yeni tarayıcı testi `scripts/buyuk_veri_test.py` CI'da. 100 proje, 2700 kayıt ve 1000 öğeli tahtayla, 4x yavaş işlemcide süre ve bellek bütçeleri denetlenir; yeniden açılışta ve yedekte kayıp yok. Tahta artık uygulama arka plana geçince (tablette başka uygulamaya geçiş) beklemeden kaydedilir. Tarih biçimleyicileri bir kez kurulur (büyük listelerde hız). Ölçümler ve bilinen sınır: `docs/f12-dogrulama.md`.

- F10 şablon ve devir kabul edildi: devir paketi ve şablondan proje kullanıcı tarafından kendi cihazında doğrulandı (`PROJE_KAYDI.md`). Uygulama kodu değişmedi.

- Şablondan proje (F10-T01): "+ Yeni proje" formunda **Başlangıç** seçimi (Boş proje ya da var olan bir proje) ve proje kartında **Şablondan yeni…**. Seçilen parçalar yeni kimliklerle kopyalanır: tahtalar, kararlar (K-1'den yeniden numaralı), promptlar (son sürüm, v1 olarak), görevler (hepsi Yapılacak, kanıt ve bitiş boş), isteğe bağlı notlar ve dosyalar (içerik bir kez saklanır). Tahtadaki not bağı kopyalanan nota gider, kopyalanmayan nota bağ kaldırılır. Sürümler, çöpteki kayıtlar ve geçmiş kopyalanmaz; yeni proje şablondan bağımsızdır. "şablon" etiketli projeler seçicide önce gelir. Veritabanı ve yedek biçimi değişmedi. Yeni birim testi `test/sablon.test.ts`, tarayıcı testi `scripts/sablon_test.py` CI'da.

- Devir paketi (F10-T02–T04): proje listesinde her projede **Devir paketi…**. Pencere yeni bir yapay zekâ sohbetine yapıştırılacak promptu gösterir ve kopyalar (proje, kabul edilmiş ve açık kararlar, süren ve sıradaki işler, çalışma kuralı). **Paketi indir** tek ZIP üretir: `BENIOKU.md`, `yeni-sohbet-promptu.md`, `proje.md`, `kararlar.md`, `gorevler.md` (kanıtlarla), `promptlar.md` (son sürümler), `notlar.md`, `surumler.md`, seçilen dosyalar `kaynaklar/` altında ve her girişin SHA-256'sı ile boyutunu tutan `manifest.json`. Adı gizli bilgi taşıyabilecek dosyalar (.env, anahtar, parola, token…) varsayılan olarak dışarıda kalır ve işaretlenir; seçim projede hatırlanır. Çöpteki kayıtlar ve işlem geçmişi girmez; paket şifresizdir. Ek paket yok. Yeni birim testi `test/devir.test.ts`, tarayıcı testi `scripts/devir_test.py` CI'da. Şablondan proje (F10-T01) ayrı iş.

- Görevler ve aşamalar (F9): projede yeni **Görevler** bölümü. Görev Yapılacak / Sürüyor / Bitti sütunlarında durur; Başla, Bitir…, Yeniden aç ile ilerler. Her görevin isteğe bağlı aşaması (ör. "F1", "Beta") vardır; aşama süzgeci ve aşama özeti (aşama başına açık/biten ve ilerleme çubuğu, son yayımlanan sürüm) gösterilir (F9-T04). Bitirirken kanıt yazılır ve projedeki dosyalar bağlanır (F9-T02); kanıtsız bitirmede uyarı çıkar. Açıklama ve kanıt Markdown gösterilir. Çöp kutusu, kalıcı silme. Veritabanı sürüm 3 (`gorevler` deposu, eski veri olduğu gibi kalır); yedek biçimi 2, biçim 1 yedekler okunmaya devam eder, "kopya" geri yüklemede bağlı dosyalar yeni kimliklere çevrilir. Dar yükseklikli ekranda (1280×800) sol menü sığacak şekilde sıkışır. Yeni birim testi `test/gorevler.test.ts`, tarayıcı testi `scripts/gorevler_test.py` CI'da.

- Promptlarda değişken doldurma (F7-T02): `{{değişken}}` içeren prompt'ta **Doldur ve kopyala** her değişken için alan açar, hazır metni canlı önizler ve kopyalar. Boş kalan değişken uyarılır; "Yine de kopyala" ile olduğu gibi bırakılır. Girilen değerler projede hatırlanır (yalnız bu tarayıcıda, yedeğe girmez); kayıtlı prompt değişmez. Şablonun kendisi **Şablonu kopyala** ile kopyalanır. `scripts/promptlar_test.py` genişletildi.

- Notlarda Markdown görünümü: not ve fikir metni kartta ve düzenleme penceresindeki **Önizleme**'de biçimli gösterilir: `#` başlık, **kalın**, *italik*, `- ` ve `1.` listeler, `- [ ]` / `- [x]` yapılacaklar, `>` alıntı, kod, `---` çizgi, `[metin](https://…)` ve çıplak https bağlantıları (yeni sekmede açılır). Ek paket yok; HTML hiçbir zaman yorumlanmaz, `<script>` ve `javascript:` bağlantısı düz metin kalır (F5-T03). Metin olduğu gibi saklanır; uzun not kartta solarak kesilir. Yeni birim testi `test/markdown.test.ts`, tarayıcı testi `scripts/markdown_test.py` CI'da.

- F4 görsel tahta kabul edildi: Android tablette iki parmakla yakınlaştırma ve Türkçe klavye kullanıcı tarafından doğrulandı (`docs/f4-dogrulama.md`). Uygulama kodu değişmedi.

- Tahtada düğümü nota bağlama (F4-T06): tahtada tek öğe (zihin haritası düğümü, şekil, metin) seçilince sol altta şerit çıkar. "Nota bağla…" ile projedeki bir not ya da fikir aranıp seçilir veya öğenin metniyle yeni not oluşturulur. Bağlıysa şerit notun başlığını, "Notu aç" ve "Bağı kaldır" düğmelerini gösterir. Notun kartında "Tahtada: <tahta> · <öğe>" bağlantısı tahtayı açıp öğeyi seçer. Bağ öğenin kendisinde saklanır: silme ve Geri al, kopyala-yapıştır, .drawnix dışa aktarma ve yedekle birlikte taşınır; yedek "kopya olarak" geri yüklenince bağ kopyadaki nota gider. Yeni adresler `#/p/<proje>/notlar/<not>` ve `#/p/<proje>/t/<tahta>/o/<öğe>`. Yeni tarayıcı testi `scripts/notbagi_test.py` CI'da.

- Tahta menüsünde "Aç" ile .drawnix olmayan bir dosya (ör. dışa aktarılan PNG) seçilince artık Türkçe uyarı çıkar; önceden sessiz kalıyordu. F11 yedek ve F4 dışa aktarma Windows'ta kullanıcı tarafından doğrulandı (`docs/f4-dogrulama.md`, `PROJE_KAYDI.md`).

- F4 tahta kabul testleri: yeni tarayıcı testi `scripts/tahta_kabul_test.py` CI'da. Şekil/ok/metin, zihin haritası, kalem/silgi ve geri al, yerel görsel, düğüm silme/geri alma, Türkçe metin ve IME, yakınlaştırma, tahta dışında Delete, PNG ve .drawnix dışa aktarma ile yeniden açma internetsiz geçti. Uygulama kodu değişmedi. Sonuçlar ve tablet/Windows elle deneme adımları: `docs/f4-dogrulama.md`.

- Ayarlar ekranı (`#/ayarlar`, menüde artık açık): yedek hatırlatması (kapalı / 7 / 14 / 30 gün, varsayılan 7). Süre dolunca üst çubukta "Son yedek N gün önce" rozeti çıkar ve yedek ekranına götürür; hiç yedek yoksa ilk açılıştan sayılır. Açılışta son açılan proje ya da proje listesi seçilir. Kalıcı depolama durumu ve izin isteme düğmesi, kullanılan alan, kayıt sayıları, derleme kodu, üçüncü taraf lisansları. Ayarlar yalnız bu tarayıcıda durur, yedeğe girmez. Yeni tarayıcı testi `scripts/ayarlar_test.py` CI'da.

- F4 çoklu tahta: her projede birden çok tahta. Tahtanın üstünde sekmeler, "+" ile yeni tahta, "Tahtalar" penceresinde yeniden adlandır, çöpe at, geri al, kalıcı sil. Her tahtanın içeriği ve görünümü ayrı saklanır; proje açılınca son açılan tahta gelir. Adres `#/p/<proje>/t/<tahta>`. Açık tahtanın adı değişince kaydı çakışmaz. Yeni tarayıcı testi `scripts/tahtalar_test.py` CI'da.

- Pages yayını otomatik: main'e birleştirmeden sonra "Uygulama" kontrolü başarıyla biterse aynı commit derlenip yayınlanır; kontrol başarısızsa yayın yapılmaz. Elle başlatma duruyor. CI'a lisans/SBOM güncellik denetimi (`sbom-uret.mjs --denetle`) eklendi.

- F11 yedek: menüdeki "Yedek al" artık çalışıyor (`#/yedek`). Tüm projeler ya da seçili projeler, dosyalarıyla birlikte tek ZIP dosyasına yedeklenir (ek paket yok; manifest ve SHA-256 özetleri). Geri yüklemede dosya önce denetlenir (ZIP yolları, boyut sınırları, özetler, şema, ilişkiler) ve önizlenir; çakışan projede atla / kopya olarak ekle / üzerine yaz seçilir, üzerine yazmadan önce ön yedek iner. Yazma tek işlemdir; hata olursa mevcut veri değişmez. Bilinmeyen sürüm, bozuk dosya ve yol geçişi açık mesajla reddedilir. Son tam yedek tarihi gösterilir; "Kalıcı depolama izni yok" rozeti yedek ekranına götürür. Yeni tarayıcı testi `scripts/yedek_test.py` CI'da.

- F6 dosyalar: projede Dosyalar bölümü (`#/p/<proje>/dosyalar`): dosya seç ya da sürükle-bırak (birden çok), indir, önizle (görsel; metin/kod düz metin olarak, hiçbir dosya çalıştırılmaz), ad ve türde arama, Görsel/Metin-kod/Diğer filtreleri, toplam boyut, çöp kutusu. Tek dosya en çok 25 MiB (K-010); aşan dosya Türkçe uyarıyla reddedilir. Aynı içerik bir kez saklanır (SHA-256); kalıcı silmede ortak içerik varsa uyarılır ve korunur. Yeni tarayıcı testi `scripts/dosyalar_test.py` CI'da.

- F8 sürümler: projede Sürümler bölümü (`#/p/<proje>/surumler`): projenin depo adresi (yalnız https, kullanıcı adı/parola yok), sürüm kaydı (numara, durum: plan/geliştirmede/yayında/geri çekildi, özet, commit/etiket). Sürümler sayısal sıralanır (1.10.0 > 1.9.0), aynı sürüm ikinci kez eklenmez, son yayın gösterilir. GitHub depolarında commit ve etiket bağlantıya dönüşür; uygulama bu adreslere kendiliğinden gitmez. Arama, durum filtreleri, çöp kutusu. Yeni tarayıcı testi `scripts/surumler_test.py` CI'da.

- F7 promptlar: projede Promptlar bölümü (`#/p/<proje>/promptlar`): prompt ekle, tek tıkla kopyala, `{{değişken}}` adlarını göster, kullanım notu. Düzenleme yeni sürüm (v2, v3…) oluşturur; eski sürümler değişmez, Geçmiş penceresinden görülüp kopyalanır. Arama son sürümün başlık, metin ve notunda; çöp kutusu tüm zinciri birlikte taşır ve siler. Yeni tarayıcı testi `scripts/promptlar_test.py` CI'da.

- F9 karar kaydı: projede Kararlar bölümü (`#/p/<proje>/kararlar`): her karar K-n numarası alır; bağlam, karar, etkiler, durum (önerildi/kabul/red/yerine geçti); K-n ve metin araması; durum filtreleri; çöp kutusu. Arama artık ı/i farkını yok sayar ("indexeddb" → "IndexedDB"). Yeni tarayıcı testi `scripts/kararlar_test.py` CI'da.

- F5 fikir ve notlar: projede Notlar bölümü (menüde ampul ikonu, `#/p/<proje>/notlar`): fikir/not ekle, düzenle, fikri nota çevir, etiket, Türkçe harf duyarsız arama (başlık, metin, etiket), Tümü/Fikirler/Notlar/Çöp filtreleri sayılarıyla; silme önce çöpe, geri al ya da onayla kalıcı sil. Çekirdekte `copte` alanı ve `kaliciSil`. Dar ekranda henüz gelmemiş menü öğeleri gizlenir. Yeni tarayıcı testi `scripts/notlar_test.py` CI'da.

- F3 proje listesi: projeler ekranı (oluştur, düzenle, ara, Etkin/Arşiv/Tümü filtresi, arşivle, geri al, etkiyi gösteren onayla kalıcı sil), her projeye ayrı tahta, projeler arası geçiş, son açılan projenin hatırlanması. Hızlı geçişte bekleyen kayıt kendi projesine yazılır. Yeni tarayıcı testi `scripts/projeler_test.py` (F3-T01–T05) CI'da. Yeni belirteç `--ortu`.

- F2 çekirdek: IndexedDB sürüm 2 ile proje, tahta, not/fikir, karar, sürüm, prompt ve dosya kayıt türleri; şema doğrulama (Türkçe hata), rev ile çakışma koruması, tek işlemde kayıt + işlem geçmişi, kota uyarısı ve "Yeniden dene". Eski tek tahta "İlk proje"ye kayıpsız taşınır. Açık sekmeler birbirine haber verir. F2-T01–T06 birim testleri (`npm test`) CI'da. Ayrıntı: `docs/cekirdek.md`.

- F0 kabul edildi: kullanıcı Windows + Chrome'da Pages adresinden PWA'yı kurdu, internetsiz yeniden açılışta tahta verisi korundu (F0-T06 kullanıcı cihazında başarılı).

## Yayımlanmamış — 2026-12-03

- F0 lisans/SBOM incelemesi: derlemeye giren 125 bileşen için CycloneDX SBOM (`docs/lisans/sbom.cdx.json`), özet CSV ve tüm lisans metinleri (`ucuncu-taraf-lisanslari.txt`, uygulamayla dağıtılır). Uyumsuz lisans yok; elkjs EPL-2.0 bildirimle kalır (K-015). Üretim betiği `scripts/sbom-uret.mjs` (`--denetle` ile güncellik kontrolü).
- K-010 dosya limitleri uygulamada (`app/src/dosya-siniri.ts`): 25 MiB üstü görsel ve 20 MiB üstü pano dosyası sürükle-bırak, yapıştırma, Windows dosya seçicisi ve Android dosya seçicisinde reddedilir, Türkçe uyarı çıkar. Tahta 20 MiB'ı aşarsa yine kaydedilir ama uyarılır. 250 MiB yedek sınırı F11 için tanımlı. Drawnix yaması yok.
- K-011 paket bütçesi CI'da: `scripts/paket-butcesi.mjs` dist 6 MB'ı aşarsa `uygulama` kontrolü kırılır. İnternetsiz test açılış sürelerini 4x yavaş işlemciyle (tablet vekili) ölçer, sınır testlerini çalıştırır.

- Ad Pafta (K-014): sayfa başlığı, PWA manifest adı/kısa adı, kabuk başlığı ("**Pafta** Proje Defteri") ve yeni simgeler (192, 512, ayrı maskelenebilir 512, 180 Apple, favicon.ico/SVG). Manifest `start_url`/`scope` ve depo/Pages adresi aynı; kurulu uygulama ve verisi korunur.

- Açık kararlar K-009–K-013: desteklenen cihazlar, dosya boyutu limitleri, performans bütçesi, SVG/PDF kapsam dışı, özgün kod MIT (`LICENSE` eklendi). K-014: kalıcı ad "Pafta".

- F1: Drawnix araç çubukları K-008 belirteçlerine bağlandı (sarı seçili araç, çerçevesiz gölgeli çubuklar, Outfit, dokunmatikte 44 px). Dar ekran/tablet düzeni: yakınlaştırma çubuğu artık görünür, altta geniş çubuk yok, araçlar ikinci satıra iner. Kabuğun `.menu` sınıfı `.ana-menu` oldu (Drawnix menüsüne sızıyordu). Drawnix yaması gerekmedi; yalnız CSS.

- Kolay açılış (İCON yöntemi): elle başlatılan GitHub Pages yayın işi (`.github/workflows/yayin.yml`) ve Windows'ta çift tıkla açan `proje-studyo-baslat.bat`.

- F1 yama 0002: Drawnix arayüzü Türkçe (araç adları, menüler, diyaloglar, yeni zihin haritası metni). Hazırlama betiği yamaları listeden sırayla uygular; yamalar LF olarak sabitlendi (Windows uyumu). İnternetsiz teste `drawnix_turkce` adımı eklendi.

- F1 stil kararı K-008 (D · Referanstan) ve belirteçler (`docs/tasarim/stil.md`, `app/src/belirtecler.css`). Kabuk yeni düzende: ikonlu sol menü (telefonda alta geçer), iki kalınlıklı başlık, durum rozetleri, gölgeli tahta kartı; Outfit yazı tipi yerel paketten (`@fontsource/outfit`, OFL-1.1).

- İlk uygulama kodu: `app/` PWA kabuğu (Drawnix adapter'ı, IndexedDB, servis çalışanı), `scripts/drawnix-hazirla.mjs`, `scripts/cevrimdisi_test.py` ve CI `uygulama` işi. F0-T05 ve F0-T06 bulutta geçti.
- Yama 0001: katex ^0.18.11 → ^0.19.1 (0.18.11 npm'de kullanımdan kaldırılmış); yenilenmiş kilit depoya eklendi.

- F0 güvenlik düzeltmesi: yama 0001 (npm overrides) ile üretim audit bulguları 6 → 0; Node 20.20.2 tekrar üretimi, 29 test, derleme ve tarayıcıda Mermaid dönüştürme doğrulandı.

- Mimari kararlar kaydedildi (K-004–K-007): Drawnix adapter + sabit referans, IndexedDB, kurulabilir PWA, otomatik ağ yok. Tek HTML hedefi bırakıldı.
- main için ruleset koruması açıldı ve doğrulandı.

- İlk CI eklendi: `belge-kontrolu` iş akışı her PR'da göreli bağlantı, JSON, CSV ve bariz sır/kişisel yol kontrolü yapar (scripts/belge_kontrol.py, ek paket yok, yalnız okuma yetkisi, sabitlenmiş action).
- main için dal koruması planlandı: PR zorunlu, `belge-kontrolu` geçmeden birleştirme yok, zorla push ve dal silme kapalı.

## Yayımlanmamış — 2026-12-01

- F0 kurulum, derleme, 29 test ve tarayıcıda çizim/kayıt sonuçları belgelendi.
- Dört eksik lisans kaydı için MIT kanıtları ve güvenlik açıkları kaydedildi.
- Kullanıcının PR birleştirme yetkisi ortak kurallara işlendi; yayın ve F0 kabulü ayrı tutuldu.

## Yayımlanmamış — 2026-11-30

- Public depo için ortak çalışma kuralları ve araçlar arası proje hafızası eklendi.
- Drawnix V1.0 taslak belgeleri, 75 maddelik kabul planı ve taslak yedek şeması aktarıldı.
- Kaynak arşivinin bütünlüğü, GitHub sürümüyle eşleşmesi ve MIT lisansı doğrulandı; açık işler kaydedildi.
- Yerel veriler ve gizli dosyalar için ignore kuralları genişletildi.
- Uygulama kodu, kaynak ZIP, çalışan CI veya dağıtım eklenmedi.
