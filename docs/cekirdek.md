# Çekirdek veri katmanı (F2)

Kod: [app/src/cekirdek/](../app/src/cekirdek/). Testler: [app/test/cekirdek.test.ts](../app/test/cekirdek.test.ts) (`cd app && npm test`, CI'da `uygulama` işinde). Ek çalışma zamanı paketi yok; testler için yalnız geliştirme bağımlılığı `vitest` ve `fake-indexeddb`.

## Depolar (IndexedDB `proje-studyo`, sürüm 4)

Ortak alanlar: `id` (UUID), `olusturma`, `guncelleme` (UTC ISO), `rev` (1'den başlar).

| Depo | Alanlar | Bölüm (aşama) |
|---|---|---|
| `projeler` | ad, aciklama, durum (aktif/beklemede/tamam/arsiv), etiketler | Projeler (F3) |
| `panolar` | projeId, ad, motor=drawnix, icerik (Drawnix verisi) | Görsel tahta (F4) |
| `notlar` | projeId, tur (fikir/not), baslik, govde, etiketler | Fikir ve not (F5) |
| `dosyalar` | projeId, ad, mime, boyut, sha256 (baytlar `bloblar`'da) | Dosyalar (F6) |
| `promptlar` | projeId, baslik, govde, notlar, surumNo, oncekiId | Prompt (F7) |
| `yontemler` | projeId, baslik, adimlar (Markdown), kaynak, notlar (kullanım notu), etiketler, surumNo, oncekiId | Yöntem kartları (F7, VT v4) |
| `surumler` | projeId, surum, durum, ozet, commit (yalnız metin, ağ yok) | Sürümler (F8) |
| `kararlar` | projeId, baslik, baglam, karar, etkiler, durum | Kararlar (F9) |
| `gorevler` | projeId, baslik, aciklama, durum (yapilacak/suruyor/bitti), asama, kanit, dosyaIdler, bitis | Görevler (F9) |
| `olaylar` | zaman, projeId, komut, kayitTuru, kayitId, ozet | İşlem geçmişi |
| `karantina` | taşımada biçimi bozuk çıkan eski veri (silinmez) | — |
| `bloblar`, `ayarlar` | Dosya içerikleri (SHA-256 anahtarlı) ve uygulama ayarları | — |

Alan kuralları ve Türkçe hata metinleri: [sema.ts](../app/src/cekirdek/sema.ts).

## Kurallar

- Her yazma tek işlemdir; kayıt ve geçmiş satırı birlikte yazılır ya da hiçbiri yazılmaz (`topluEkle` birden çok kaydı da tek işlemde yazar).
- Güncelleme beklenen `rev` ile yapılır. Kayıt bu arada başka sekmede değiştiyse "başka bir sekmede değişti" hatası döner; sessiz ezme yok.
- Projeye bağlı kayıt yalnız var olan projeye yazılır; projesi sonradan değiştirilemez.
- Kota dolunca Türkçe uyarı; ekrandaki değişiklik bekletilir ve "Yeniden dene" ile yazılır.
- Tahta içeriği kaydı geçmişe satır yazmaz (her 400 ms'de bir satır olmasın diye). Değişmeyen içerik yazılmaz.
- Aynı tahta iki sekmede açıksa, kaydeden sekme diğerlerine haber verir (BroadcastChannel); boşta olan sekme yeni sürümü yükler, kaydedilmemiş değişikliği olan sekme çakışma uyarısı görür.

## Projeler (F3)

- Yeni proje ilk tahtasıyla tek işlemde oluşur; tahtasız proje kalmaz.
- Arşiv `durum: 'arsiv'` ile; geri almak `aktif` yapar, bağlı kayıtlara dokunulmaz.
- `projeyiKaliciSil` yalnız arşivdeki projeyi, güncel `rev` ile ve bağlı tüm kayıtlar + geçmişiyle tek işlemde siler. Ekran önce `projeEtkisi` ile ne silineceğini gösterir.
- Son açılan proje `ayarlar` deposunda (`sonProje`). Diğer ayar anahtarları: `sonPano:<proje>`, `sonYedek`, `ilkAcilis`, `yedekHatirlatma` (gün, 0 kapalı), `acilis` (`son` / `liste`); liste `app/src/ayarlar/liste.ts`'te.

## Çöp kutusu (F5)

- Projeye bağlı kayıtlarda isteğe bağlı `copte` alanı: silme önce çöpe. Çöpe atma ve geri alma `guncelle` ile yapılır; geçmişe "çöpe atıldı / çöpten çıkarıldı" yazılır.
- `kaliciSil(tur, id, rev)` yalnız çöpteki kaydı, güncel `rev` ile siler ve geçmişe `sil` satırı yazar.
- Şema sürümü değişmedi (alan isteğe bağlı); eski kayıtlar olduğu gibi geçerli.

## Kararlar (F9)

- `kararlar` kaydına zorunlu `no` alanı eklendi (K-n). `kararEkle` numarayı aynı işlemde, projenin çöptekiler dahil en büyük numarasının bir fazlası olarak verir; numara sonradan değişmez. Kalıcı silinen en son kararın numarası yeniden kullanılabilir.
- Arama harf katlaması (`kucult`): Türkçe küçük harf ve ı/i farkı yok sayılır; "İNCE" de "IndexedDB" de bulunur.

## Promptlar (F7)

- Prompt sürümleri değişmez: `guncelle` bir prompt kaydında yalnız `copte` alanını değiştirir. `promptEkle` v1'i, `promptSurumuEkle(onceki, alanlar)` aynı işlemde `surumNo + 1` ve `oncekiId` ile yeni sürümü yazar. Önceki sürümün `rev`'i değişmişse ya da ona bağlı daha yeni sürüm varsa çakışma verir; çöpteki prompt'a sürüm eklenmez.
- Liste yalnız zincirlerin son sürümünü gösterir (`sonSurumler`); çöpe atma son sürüme yazılır. `promptZinciriniSil` yalnız çöpteki zinciri, tüm sürümleriyle tek işlemde siler.

## Yöntem kartları (F7-T04)

- Yöntem kartı projeye bağlıdır ve prompt'la aynı sürüm kurallarına uyar: `yontemEkle`, `yontemSurumuEkle`, `yontemZinciriniSil`; `guncelle` yalnız `copte` alanını değiştirir.
- Ortak liste (kullanıcı seçti, 2026-12-06): `tumYontemler` tüm projelerin kartlarını okur; ekran başka projelerin son sürümlerini gösterir, "Bu projeye ekle" kartı bu projeye v1 olarak kopyalar (kaynak boşsa geldiği proje adı yazılır). Projeler birbirine kimlikle bağlanmaz; yedek, devir paketi ve şablon her projeyi kendi içinde tam tutar.
- VT v3 → v4 yükseltmesi yalnız `yontemler` deposunu ekler, eski veri değişmez.

## Sürümler (F8)

- `projeler` kaydına isteğe bağlı `repo` alanı eklendi: boş ya da `https://` adresi; kullanıcı adı/parola içeren adres reddedilir. Şema sürümü değişmedi.
- Sürüm kaydı genel `ekle`/`guncelle` ile yazılır. Aynı projede aynı sürümün (baştaki "v" yok sayılarak, çöptekiler dahil) ikinci kez eklenmesini ekran engeller; commit/etiket boşluk içeremez.
- Commit/etiket yalnız metin olarak saklanır; GitHub bağlantısı ekranda üretilir, ağ isteği yapılmaz (K-007).

## Dosyalar (F6)

- Künye `dosyalar` deposunda (ad, mime, boyut, sha256), baytlar `bloblar` deposunda SHA-256 anahtarıyla `{ sha256, veri: ArrayBuffer, boyut }` olarak bir kez durur.
- `dosyaEkle(projeId, { ad, mime, veri })`: 25 MiB'ı aşan dosya hiçbir şey yazılmadan reddedilir (K-010). Özet işlemden önce hesaplanır; künye, gerekiyorsa baytlar ve geçmiş satırı tek işlemde yazılır. Aynı içerik yeniden eklenirse baytlar yeniden yazılmaz.
- `guncelle` dosyada yalnız `ad` ve `copte` alanını değiştirir. `dosyaKaliciSil` (ve `kaliciSil('dosyalar', …)`) yalnız çöpteki künyeyi siler; baytları başka künye kullanmıyorsa aynı işlemde onları da siler. `projeyiKaliciSil` de sahipsiz kalan baytları siler.
- Künyesi olup baytı olmayan dosya indirilirken "içerik bulunamadı" uyarısı verir.

## Yedek (F11)

- Biçim: ZIP (sıkıştırmasız yazılır; okurken DEFLATE de açılır, ek paket yok). Girişler yalnız `manifest.json`, `kayitlar.json` ve `bloblar/<sha256>` olabilir; başka yol (`../`, mutlak yol) reddedilir.
- `manifest.json`: `format: "project-studio-backup"`, `schemaVersion: 3` (biçim 1 ve 2 yedekler de okunur; içlerinde görev ya da yöntem yoksa boş sayılır), `createdAt`, `uygulama`, `vtSurumu`, `kapsam` (`tumu` ya da `secili` + proje kimlikleri), kayıt sayıları ve her girişin SHA-256'sı ile boyutu.
- `kayitlar.json`: her kayıt türü ve `olaylar` (geçmiş) için dizi. Seçili kapsamda yalnız o projeler, bağlı kayıtları, geçmişleri ve kullandıkları dosya baytları girer. Ayarlar ve karantina yedeğe girmez.
- `yedekCoz` hiçbir şey yazmadan sırayla denetler: ZIP yolları, giriş sayısı ve bildirilen açılmış boyut (toplam 250 MiB, dosya 25 MiB, K-010) → açılan boyut ve CRC → manifest biçimi ve sürümü → her girişin SHA-256'sı (blob adı içeriğinin özeti olmalı) → şema → ilişkiler (proje, önceki prompt ve yöntem sürümü, dosya baytı) → bu cihazdaki aynı kimlikli projeler.
- `yedekUygula(plan, secimler)` tek işlemde yazar: yeni proje eklenir; çakışan projede `atla` (varsayılan), `kopya` (tüm kimlikler yenilenir, iç bağlar (görevin bağlı dosyaları dahil) yeni kimliklere çevrilir, ada "(kopya)" eklenir) ya da `uzerine` (cihazdaki proje ve bağlı kayıtları silinip yedektekiler yazılır; sahipsiz kalan baytlar silinir). Her projeye `gec` geçmiş satırı yazılır. Üzerine yazmadan önce ekran tüm verinin ön yedeğini indirir.
- Yedek şifreli değildir; SHA-256 yalnız bütünlüğü denetler, kimlik doğrulamaz.

## Şablondan proje (F10-T01)

Kod: [app/src/cekirdek/sablon.ts](../app/src/cekirdek/sablon.ts). Ayrı şablon deposu yoktur; herhangi bir proje şablon olabilir ("şablon" etiketliler seçicide önce). `sablondanProje` seçilen parçaları yeni kimliklerle `topluEkle` ile tek işlemde yazar: kararlar 1'den yeniden numaralanır, promptların ve yöntem kartlarının yalnız son sürümü v1 olur, görevler Yapılacak'a döner (kanıt, dosya bağı, bitiş boş), dosya künyeleri aynı baytı (`sha256`) paylaşır. Tahtadaki not bağı kopyalanan nota çevrilir, kopyalanmayana bağ silinir. Sürümler, çöpteki kayıtlar ve geçmiş kopyalanmaz.

## Devir paketi (F10)

Kod: [app/src/devir/paket.ts](../app/src/devir/paket.ts). Geri yüklenmek için değil, okunmak içindir; veritabanına yazmaz.

- ZIP girişleri: `manifest.json`, `BENIOKU.md`, `yeni-sohbet-promptu.md`, `proje.md`, `kararlar.md`, `gorevler.md`, `promptlar.md` (her zincirin son sürümü), `yontemler.md` (yöntem kartlarının son sürümü; kaynak ve kullanım notuyla), `notlar.md`, `surumler.md` ve seçilen dosyalar `kaynaklar/<ad>` (ad yol ayırıcısız, tekil).
- `manifest.json`: `format: "pafta-devir"`, `surum: 1`, `createdAt`, `proje` (kimlik, ad), `haricDosya` (dışarıda kalan dosya sayısı; adları yazılmaz), her girişin SHA-256'sı ve boyutu.
- Çöpteki kayıtlar, işlem geçmişi ve tahta içeriği girmez. Adı gizli bilgi taşıyabilecek dosyalar (`gizliOlabilir`) varsayılan olarak dışarıdadır; kullanıcının seçimi `devirSecimi:<proje>` ayarında durur. Toplam 250 MiB sınırı (K-010).

## Taşıma (v1 → v2)

F0/F1'deki tek tahta (`tahtalar` deposu, `f0-deneme`) "İlk proje" adlı projenin "Tahta" panosuna taşınır, eski depo silinir. Taşıma tek işlemdir: yarıda hata olursa eski veri olduğu gibi kalır. Biçimi bozuk kayıt `karantina`'ya gider.

## Taşıma (v2 → v3)

Yalnız boş `gorevler` deposu eklenir; var olan veri değişmez.

Eski sürümün açık bir sekmesi varsa yeni sürüm o sekme kapanana kadar "Yükleniyor…" der; tüm Pafta pencerelerini kapatıp yeniden açmak yeter.
