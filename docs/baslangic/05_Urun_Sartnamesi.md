# Ürün geliştirme şartnamesi

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
## Kullanıcı ve kullanım senaryosu
Tek kullanıcı; farklı AI araçlarıyla uygulama geliştiriyor. Bir projeyi aylar sonra açtığında son kararlı sürümü, kullanılan yöntemi, onaylı tasarımı, açık sorunları ve sıradaki adımı bulabilmeli.

Ana akış: proje oluştur → fikir ve referans ekle → görsel harita kur → karar/uygulama aşaması kaydet → dosya ve test kanıtı bağla → devir paketi oluştur → yedekle → daha sonra kaldığın yerden devam et.

## Modül kapsamları
### F0 — Referans ve teknik deneme
Hash, lisans, kurulum, build, paket entegrasyon prototipi, ağ ve tek HTML deneyi.

### F1 — Tasarım ve Türkçe
TR dil anahtarları, erişilebilir kabuk, tema, responsive gezinme.

### F2 — Çekirdek
IndexedDB, komutlar, doğrulama, işlem geçmişi, kayıt durumları.

### F3 — Projeler
CRUD, etiket, arama, arşiv, çoklu pano, proje izolasyonu.

### F4 — Görsel tahta
Drawnix adapter, çizim, zihin haritası, akış, bağlantılı düğüm, kayıt.

### F5 — Fikir ve not
Fikir havuzu, Markdown not, bağlantı, arama.

### F6 — Materyal arşivi
Dosya/blob, belge, kod, kaynak, önizleme ve indirme.

### F7 — Prompt ve yöntem
Sürümlü şablon, değişken, kullanım notu, kopyalama.

### F8 — GitHub ve sürümler
Repo URL, commit/tag referansı, yerel sürüm kaydı; ağ entegrasyonu opsiyonel.

### F9 — Karar ve geçmiş
ADR, görev, aşama, kabul kanıtı, değişiklik günlüğü.

### F10 — Şablon ve devir
Proje şablonları, açık kararlar, kaynaklar, yeni sohbet promptu, ZIP.

### F11 — Yedek ve dışa aktarım
Tam/seçimli yedek, önizleme, çakışma, atomik geri yükleme.

### F12 — Kararlılık
Offline, erişilebilirlik, tablet, performans, regresyon, dağıtım.

## İş kuralları
- Silme önce arşiv/çöp; kalıcı silme bağımlılıkları ve etkiyi gösterir. Boş proje/pano/not durumları açıklayıcı olmalı.
- Global arama başlık, etiket, metin ve ilişki üzerinden; proje filtresi mevcut. Dosya içeriği indeksleme ilk sürümde garanti edilmez.
- Pano düğümü alanı varlık kimliğine bağlanır; birden fazla bağlantı mümkündür. Silinen pano elemanı ilişkisi orphan olarak işaretlenir; geri alındığında yeniden bağlanır.
- Yöntem/prompt sürümü geçmişi değiştirilmez; yeni revizyon oluşturulur. Kaynak kodu arşivi çalıştırılmaz, metin olarak gösterilir.
- GitHub modülü ilk sürümde yerel referans yönetimidir; klonlama, otomatik senkronizasyon, kimlik doğrulama ayrı kapsam.
- Devir paketi: proje özeti, mevcut durum, onaylı kararlar, açık işler, kaynak referansları, test kanıtı, seçili dosyalar, başlangıç promptu. Gizli bilgi önizlemesi ve hariç tutma seçeneği gerekir.

## İlk kullanılabilir sürüm
F0–F4 tamamlandığında çoklu projeli yerel görsel çalışma alanı prototipi; F5–F12 tam ürün hedefi. Gerçek zamanlı ortak çalışma, AI servisi, bulut senkronizasyonu, yerleşik kod yürütme ve SVG/PDF motoru kapsam dışı (ayrı onay).
