# Görsel stil: D · Referanstan

Karar: [K-008](../kararlar.md). Tuvaldeki taslak: "Proje Stüdyosu — Stil yönleri" tasarımı, D tahtası (kullanıcının tuvali; bağlantı depoda tutulmaz). Kullanıcının paylaştığı bir POS dashboard görseli **referans** olarak kullanıldı; tasarımın kendisi kopyalanmadı, yalnız görsel dili alındı.

## İlkeler

- Açık ve ferah: gri dış zemin, beyaz yuvarlak ana yüzey, çok hafif gri çalışma alanı.
- Seçili şey dolgulu ve kendi renginde gölgeli; seçili olmayan sade.
- Kartlar çerçevesiz, yumuşak gölgeli; öne çıkan satır "yükseltilmiş kart" olur.
- Başlıklar iki kalınlıkta: ilk kelime kalın, ikinci ince ("Devir **Özeti**" değil, "**Devir** Özeti").
- Tek ana eylem düğmesi büyük, vurgu renginde ve renkli gölgeli.

## Belirteçler

Kaynak: [app/src/belirtecler.css](../../app/src/belirtecler.css). Değişiklik orada yapılır, bu tablo onu izler.

| Belirteç | Değer | Kullanım |
|---|---|---|
| `--zemin-dis` | `#E9EBF1` | Pencere dışı zemin |
| `--yuzey` | `#FFFFFF` | Ana yüzey, kartlar, menü |
| `--yuzey-calisma` | `#F8F8FA` | Orta çalışma alanı |
| `--metin` | `#1E1E24` | Ana metin |
| `--metin-ikincil` | `#6E7180` | İkincil metin, pasif ikon (beyazda 4.84:1, `#F8F8FA` üzerinde 4.57:1) |
| `--cizgi` | `#E4E5EA` | İnce çerçeve |
| `--vurgu` | `#E0244A` | Seçili menü, ana eylem (beyaz metinle 4.65:1) |
| `--vurgu-metin` | `#C4163F` | Beyaz zeminde vurgu metni (5.9:1) |
| `--vurgu-golge` | `rgba(224,36,74,.30)` | Vurgu gölgesi |
| `--secili` | `#FFD25C` | Seçili filtre/kategori |
| `--secili-golge` | `rgba(255,190,40,.30)` | Seçili filtre gölgesi |
| `--golge-kart` | `0 4px 14px rgba(30,30,60,.05)` | Sakin kart |
| `--golge-yukselmis` | `0 14px 30px rgba(30,30,60,.12)` | Öne çıkan kart |
| `--ortu` | `rgba(30,30,36,.35)` | Açılır pencere (form, onay) arkasındaki örtü |
| `--yaricap-kucuk / orta / buyuk / pencere` | `12 / 16 / 18 / 28 px` | Köşeler |
| Yazı tipi | Outfit 300/400/500/600 | Yerel paket `@fontsource/outfit` (OFL-1.1); uzak font yok (K-007) |

Yumuşak renk çiftleri (zemin / metin): pembe `#FFE3E9 / #C4163F`, sarı `#FFF3D6 / #8A5A00`, yeşil `#E6F4EA / #1E6B34`, mavi `#E3F0FB / #1559A0`, mor `#ECE8FB / #4B32A8`.

## Erişilebilirlik

- Dokunma hedefleri en az 44 px; menü öğeleri 76 px.
- Taslaktaki `#F2385A` beyaz metinle 3.83:1 verdiği için küçük yazılarda yetersizdi; vurgu `#E0244A`'ya koyulaştırıldı (4.65:1). Yumuşak renk çiftlerinin hepsi 4.9:1 ve üstü; sarı seçili zeminde koyu metin 11.5:1.
- Seçim yalnız renkle değil, dolgu + gölge + `aria-current` / `aria-pressed` ile belirtilir.
- Klavye odağı her denetimde görünür (sarı `--secili` halka). İlk Tab durağı "İçeriğe geç" düğmesidir; yalnız odaktayken görünür. Denetim: `scripts/erisilebilirlik_test.py` (axe + klavye, F12-T04).

## Açık

- Koyu tema V1'de yok ([K-016](../kararlar.md)); V1 sonrasına yazıldı.
- Tuvaldeki çizim renkleri (seçim çerçevesi, zihin haritası temaları) Drawnix/Plait'in kendi renkleridir; belirteçlere bağlanmadı.

## Proje listesi (F3)

- Kartlar ızgarada (en az 280 px), çerçevesiz `--golge-kart`; üzerine gelince ya da içinde odak varken `--golge-yukselmis`.
- Filtreler (Etkin / Arşiv / Tümü) seçiliyken `--secili` sarı dolgu + gölge ve `aria-pressed`.
- "+ Yeni proje" tek ana eylem: `--vurgu` dolgu, renkli gölge. Kalıcı silme `--vurgu-metin` yazılı, onay penceresinde dolu vurgu.
- Durum rozetleri yumuşak çiftlerle: aktif yeşil, beklemede sarı, tamamlandı mavi, arşiv gri; etiketler mavi.
- Form ve onaylar `<dialog>` ile; tarayıcının alert/confirm pencereleri kullanılmaz.

## Drawnix araç çubukları

Kaynak: [app/src/tahta/drawnix-tema.css](../../app/src/tahta/drawnix-tema.css). Drawnix kaynağına dokunulmaz ([K-004](../kararlar.md)); adapter'ın `.ps-tahta` sarmalayıcısı altında Drawnix'in kendi CSS değişkenleri belirteçlere bağlanır.

- Çubuklar çerçevesiz, `--golge-yukselmis` gölgeli, `--yaricap-orta` köşeli; yazı Outfit.
- Seçili araç `--secili` sarı dolgu + sarı gölge; üzerine gelme ve açık menü düğmesi `--yumusak-pembe` / `--vurgu-metin`.
- Dokunmatik ekranda (`pointer: coarse`) araç düğmeleri 44 px.
- Düzen ekrana değil tahta kartının genişliğine göre değişir (container query). Her cihazda sol üstte menü + geri al/yinele, sağ üstte yakınlaştırma. Kart 780 px'ten darsa araçlar ikinci satıra iner, sığmazsa ortalanmış iki satıra kırılır; alt kenar boş kalır. Drawnix'in telefon/tablet düzeni (altta geniş çubuk, gizli yakınlaştırma) böylece kullanılmaz.
- Kartın genişliği 480 px'ten azsa tema seçici gizlenir.
- Kabuğun sol menü sınıfı `.ana-menu` oldu; eski `.menu` adı Drawnix'in açılır menüsüne de uyuyordu.
