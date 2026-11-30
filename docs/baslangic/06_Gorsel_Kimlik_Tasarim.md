# Görsel kimlik ve tasarım sistemi — öneri V1.0

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
Çalışma adı: Proje Stüdyosu. Logo henüz tasarlanmadı/onaylanmadı. Drawnix logosu ürün markası yapılmayacak. Kimlik: sakin, teknik, düzenli, güven veren. Önerilen token'lar kullanıcı onayı bekler.

| Token | Açık | Koyu |
|---|---|---|
| arka plan | #F5F7FA | #101722 |
| yüzey | #FFFFFF | #192332 |
| metin | #172536 | #F1F5F9 |
| ikincil metin | #475569 | #B8C5D6 |
| vurgu | #2458B5 | #8DB4FF |
| sınır | #D5DDE7 | #425166 |
| başarı | #166534 | #86EFAC |
| uyarı | #92400E | #FCD34D |
| hata | #B91C1C | #FCA5A5 |

Yerel sistem fontu (system-ui), 14–16 px gövde, 20–24 px başlık, 12–13 px meta; 4/8/12/16/24/32 px spacing, 8–12 px radius. İkonlar tutarlı 24 px grid, 1.75–2 px çizgi. Dokunma hedefi 44 px öneri. Kontrast WCAG AA ölçülmeli (normal metin 4.5:1); renk tek başına durum belirtmez.

## Ekranlar ve yerleşim
Masaüstü >=1200: sol 240 px gezinme, orta esnek içerik, sağ 300–340 px bağlam paneli; pano araçları içerik alanında. 768–1199: daraltılabilir sol menü, sağ panel overlay. <768: çekmece, alt/üst erişilebilir araç barı, tam ekran pano ve alt detay paneli. 768x1024 ve 1024x768 gerçek cihaz testleri; 360x800 ve 1440x900 ek kontroller.

Genel bakış: devam edilen projeler, açık kararlar, son kayıtlar, hızlı oluştur. Projeler: kart/liste, filtre, son değişiklik, arşiv. Proje detay: özet, tahta, notlar, materyaller, yöntemler, sürümler, kararlar/testler. Pano: üstte proje/pano seçici ve kayıt durumu; sol araçlar; ortada tuval; sağda seçili nesne/bağlantı. Yedekleme: kapsam, doğrulama, çakışma önizlemesi ve sonuç.

## Durumlar
Yükleniyor / boş / kayıt ediliyor / kaydedildi / kayıt başarısız / çevrimdışı / yetenek desteklenmiyor. Hata örneği: “Pano kaydedilemedi. Değişiklikler bu oturumda korunuyor. Yeniden dene veya yedek indir.” Kaydedildi yalnızca işlem tamamlandıktan sonra gösterilir. Klavye odağı görünür; modal Escape ve odak geri dönüşü; pano dışında Delete kısayolu çalışmamalı. Tasarım taslakları onaylanmadan F1 uygulama değişiklikleri başlatılmaz.
