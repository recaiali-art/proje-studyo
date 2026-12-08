# Uygulama

Pafta (eski adıyla Proje Stüdyosu): proje başına çoklu tahta ve proje bölümleri, IndexedDB'de kayıt, kurulabilir PWA ve internetsiz yeniden açılış. Sürüm `package.json` içinde ([sürüm kuralı](../docs/ci-ve-surum.md)). Görsel dil [K-008](../docs/kararlar.md); belirteçler `src/belirtecler.css`, açıklama [tasarım/stil](../docs/tasarim/stil.md).

## Yapı

- `src/kararlar/`: karar kaydı ekranı (`#/p/<proje>/kararlar`) ve arama/filtre yardımcıları.
- `src/yedek/`: yedek ekranı (`#/yedek`) ve ek paketsiz ZIP okuyucu/yazıcı (`zip.ts`). Yedek biçimi ve geri yükleme kuralları `src/cekirdek/yedek.ts` ve [çekirdek](../docs/cekirdek.md) belgesinde.
- `src/dosyalar/`: dosya arşivi ekranı (`#/p/<proje>/dosyalar`), tür ayırma, önizleme metni ve boyut yardımcıları.
- `src/surumler/`: sürüm kaydı ekranı (`#/p/<proje>/surumler`), sürüm sıralama, arama ve GitHub bağlantı yardımcıları.
- `src/promptlar/`: prompt kitaplığı ekranı (`#/p/<proje>/promptlar`), arama ve `{{değişken}}` yardımcıları.
- `src/notlar/`: fikir ve notlar ekranı (`#/p/<proje>/notlar`) ve arama/filtre yardımcıları.
- `src/projeler/`: proje listesi ekranı ve saf yardımcıları (arama, etiket, başlık).
- `src/tahta/TahtaEkrani.tsx`: bir projenin tahtasını yükler ve sıralı kaydeder; proje değişince bekleyen değişiklik kendi panosuna yazılır.
- `src/tahta/TahtaSayfasi.tsx`: projenin tahtaları (sekmeler, yeni tahta, adlandırma, çöp); `TahtaEkrani.tsx` tek tahtanın yükleme ve kaydını yapar.
- `src/tahta/DrawnixTahta.tsx`: Drawnix adapter'ı ([K-004](../docs/kararlar.md)). Uygulama Drawnix'e yalnız buradan dokunur. Araç çubuklarının görünümü ve dar ekran düzeni yanındaki `drawnix-tema.css` dosyasında.
- `src/cekirdek/`: ek paketsiz IndexedDB çekirdeği: kayıt türleri ve doğrulama, rev ile çakışma koruması, işlem geçmişi, v1→v2 taşıma, kalıcı depolama isteği ([K-005](../docs/kararlar.md), [çekirdek](../docs/cekirdek.md)). Testleri `test/` altında (`npm test`).
- `vite.config.ts`: Drawnix kaynağını `../vendor/drawnix` içinden derler; derleme sonunda tüm dosyaları önbelleğe alan `sw.js` üretir ([K-006](../docs/kararlar.md)).
- Analitik, uzak font veya CDN yok ([K-007](../docs/kararlar.md)).
- `public/ucuncu-taraf-lisanslari.txt`: dağıtılan üçüncü taraf lisansları; elle düzenlenmez, `node scripts/sbom-uret.mjs` ile üretilir ([lisans incelemesi](../docs/lisans/README.md)).

## Açmanın kolay yolları

- **Bağlantıdan:** GitHub Pages'te yayımlanan sürüm (https://recaiali-art.github.io/proje-studyo/). Bir kez açıldıktan sonra internetsiz de açılır; Chrome/Edge'de adres çubuğundaki "Yükle" ile bilgisayara, tablette ⋮ → "Uygulamayı yükle" ile ana ekrana kurulur. Yayın kendiliğinden yapılır: main'e birleştirilen her değişiklik, "Uygulama" kontrolü geçince birkaç dakika içinde yayına çıkar. Gerekirse elle de başlatılır: **Actions → Yayın (GitHub Pages) → Run workflow**. Yeni sürüm, uygulama internet varken bir kez açılıp kapatılınca gelir.
- **Çift tıkla (Windows):** depo kökündeki `proje-studyo-baslat.bat` Drawnix'i hazırlar, uygulamayı derler ve http://127.0.0.1:4310 adresinde açar. Node.js LTS ve Git gerekir.

Veriler her adreste ve her tarayıcıda ayrı tutulur: bağlantıdaki sürümde çizdiğin şey, yerelde (127.0.0.1) ya da başka cihazda açtığın sürümde görünmez. Taşımak için Yedek ekranından yedek al ve öbür tarafta geri yükle.

## Çalıştırma (Windows, macOS, Linux)

Gerekenler: Git, Node 20.20.2 (kaynak `.nvmrc` ile aynı), Python 3 ve testi çalıştırmak için `pip install playwright` + `python -m playwright install chromium`.

```
node scripts/drawnix-hazirla.mjs   # depo kökünde; sabit Drawnix commit'i + yamalar + kilit
cd app
npm ci --ignore-scripts
npm run dev                        # geliştirme: http://127.0.0.1:5173
npm test                           # çekirdek birim testleri (F2)
npm run build                      # dist/ üretir
npm run preview                    # derlenmiş sürüm: http://127.0.0.1:4310
python -I ../scripts/cevrimdisi_test.py dist cevrimdisi-sonuc
python -I ../scripts/projeler_test.py dist projeler-sonuc
python -I ../scripts/notlar_test.py dist notlar-sonuc
python -I ../scripts/kararlar_test.py dist kararlar-sonuc
python -I ../scripts/promptlar_test.py dist promptlar-sonuc
python -I ../scripts/surumler_test.py dist surumler-sonuc
python -I ../scripts/dosyalar_test.py dist dosyalar-sonuc
python -I ../scripts/yedek_test.py dist yedek-sonuc
python -I ../scripts/tahtalar_test.py dist tahtalar-sonuc
python -I ../scripts/arama_test.py dist arama-sonuc
```

Servis çalışanı yalnız derlenmiş sürümde (`build` / `preview`) etkindir. `vendor/` ve `app/dist/` git'e girmez.

## Bilinen sınırlar

- Drawnix araç çubukları belirteçlere bağlı ve dar ekranda iki satıra iner (`src/tahta/drawnix-tema.css`); Android tablette denendi (F4, F12).
- Aynı tarayıcıda iki sekme açıkken biri yeni şema sürümüyle açılırsa öbürü "sayfayı yenile" uyarısı gösterir; eski sürümlü sekme yükseltmeyi bekletirse yeni sekme o sekmeyi kapatmayı söyler.
- Proje listesi (F3): oluştur, düzenle, ara, Etkin/Arşiv/Tümü, arşivle, geri al, kalıcı sil (yalnız arşivden, etkiyi gösteren onayla). Adres `#/projeler` ya da `#/p/<proje>`; boş adres son açılan projenin tahtasını açar. Her projede birden çok tahta açılabilir (F4): sekmelerle geçilir, son açılan tahta hatırlanır. Fikir ve notlar (F5): ekle, düzenle (fikri nota çevir), ara, Fikir/Not filtresi, çöpe at / geri al / kalıcı sil; metin düz yazı olarak saklanır, kartta ve formdaki önizlemede Markdown olarak biçimlenir (başlık, kalın/italik, liste, yapılacaklar, alıntı, kod, http(s) bağlantı; HTML çalışmaz). Tahtadaki bir öğe nota bağlanabilir (F4-T06). Kararlar (F9): her karar projede K-1, K-2… numarası alır; bağlam, karar, etkiler, durum (önerildi/kabul/red/yerine geçti); arama K-n ve metinde; çöp kutusu. Görevler (F9): Yapılacak/Sürüyor/Bitti sütunları, aşama süzgeci ve aşama özeti, bitirirken kanıt metni ve bağlı dosyalar. Devir paketi (F10): proje listesinde "Devir paketi…" yeni sohbet promptunu gösterir ve projeyi okunur Markdown belgeler, seçilen dosyalar ve SHA-256 manifestiyle tek ZIP'e koyar; gizli olabilecek dosyalar varsayılan olarak dışarıda kalır; pakete girecek notlar, kararlar, promptlar ve seçilen metin dosyaları bilinen anahtar biçimleri ve "parola: …" atamaları için taranır, bulunan yerler uyarı olarak gösterilir (değer gösterilmez; her sırrı yakalama garantisi yoktur). Şablondan proje (F10): yeni proje var olan bir projeden başlatılabilir; tahtalar, kararlar, promptlar, görevler (sıfırlanmış) ve isteğe bağlı notlar/dosyalar yeni kimliklerle kopyalanır. Promptlar (F7): kopyala, `{{değişken}}` gösterimi ve "Doldur ve kopyala" (boş değişken uyarılır, girilen değerler projede hatırlanır), kullanım notu; düzenleme yeni sürüm açar, eski sürümler Geçmiş'te değişmeden durur. Sürümler (F8): projenin depo adresi (yalnız https), sürüm numarası, durum, özet, commit/etiket; GitHub'da commit ve etiket bağlantı olur, uygulama kendiliğinden bağlanmaz. Dosyalar (F6): seç ya da sürükle-bırak, indir, önizle (görsel ya da düz metin; dosya çalıştırılmaz), tek dosya en çok 25 MiB, aynı içerik bir kez saklanır. Ara (`#/ara`): bütün projelerde proje, tahta yazısı, not, karar, görev, prompt, yöntem, sürüm ve dosya adında birlikte arar; çöp ve arşiv hariç; dosyaların içi aranmaz.
- Paket yaklaşık 5,2 MB (bütçe 6 MB, K-011); Mermaid V1'de kullanılmaz ama Drawnix'le birlikte gelir (K-017).
- Tarayıcı kalıcı depolama izni vermezse arayüz uyarır. Veriler yalnız bu tarayıcı profilinde durur, cihazlar arasında kendiliğinden eşitlenmez; yedek hatırlatması Ayarlar'dan ayarlanır.
- Devir paketi ve yedek ZIP'i şifresizdir; paylaşmadan önce içeriğini kontrol et.
