# F0–F12 geliştirme yol haritası

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.

Süre tahmini verilmedi; her aşama önceki aşamanın kanıtlı kabulüne bağlı.

| Aşama | Hedef | Teslimat | Çıkış kapısı |
|---|---|---|---|
| F0 | Referans ve teknik deneme | Hash, lisans, kurulum, build, paket entegrasyon prototipi, ağ ve tek HTML deneyi | F0 testlerinin geçmesi, değişiklik kaydı ve onay |
| F1 | Tasarım ve Türkçe | TR dil anahtarları, erişilebilir kabuk, tema, responsive gezinme | F1 testlerinin geçmesi, değişiklik kaydı ve onay |
| F2 | Çekirdek | IndexedDB, komutlar, doğrulama, işlem geçmişi, kayıt durumları | F2 testlerinin geçmesi, değişiklik kaydı ve onay |
| F3 | Projeler | CRUD, etiket, arama, arşiv, çoklu pano, proje izolasyonu | F3 testlerinin geçmesi, değişiklik kaydı ve onay |
| F4 | Görsel tahta | Drawnix adapter, çizim, zihin haritası, akış, bağlantılı düğüm, kayıt | F4 testlerinin geçmesi, değişiklik kaydı ve onay |
| F5 | Fikir ve not | Fikir havuzu, Markdown not, bağlantı, arama | F5 testlerinin geçmesi, değişiklik kaydı ve onay |
| F6 | Materyal arşivi | Dosya/blob, belge, kod, kaynak, önizleme ve indirme | F6 testlerinin geçmesi, değişiklik kaydı ve onay |
| F7 | Prompt ve yöntem | Sürümlü şablon, değişken, kullanım notu, kopyalama | F7 testlerinin geçmesi, değişiklik kaydı ve onay |
| F8 | GitHub ve sürümler | Repo URL, commit/tag referansı, yerel sürüm kaydı; ağ entegrasyonu opsiyonel | F8 testlerinin geçmesi, değişiklik kaydı ve onay |
| F9 | Karar ve geçmiş | ADR, görev, aşama, kabul kanıtı, değişiklik günlüğü | F9 testlerinin geçmesi, değişiklik kaydı ve onay |
| F10 | Şablon ve devir | Proje şablonları, açık kararlar, kaynaklar, yeni sohbet promptu, ZIP | F10 testlerinin geçmesi, değişiklik kaydı ve onay |
| F11 | Yedek ve dışa aktarım | Tam/seçimli yedek, önizleme, çakışma, atomik geri yükleme | F11 testlerinin geçmesi, değişiklik kaydı ve onay |
| F12 | Kararlılık | Offline, erişilebilirlik, tablet, performans, regresyon, dağıtım | F12 testlerinin geçmesi, değişiklik kaydı ve onay |

Her aşamada: kapsam sabitle → uygulama → otomatik/manüel test → cihaz kanıtı → sürüm notu → kullanıcı kabulü. F0 sonucunda dağıtım biçimi kararlaştırılır. F4 sonrası uçtan uca prototip değerlendirilir. F12 öncesi üretim güvenlik/lisans kapısı, yedek geri yükleme ve offline kabul zorunlu.
