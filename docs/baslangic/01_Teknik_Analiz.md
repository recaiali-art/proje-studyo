# Teknik kaynak analizi

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
## Doğrulanmış bulgular
| Kanıt | Bulgu | Etki |
|---|---|---|
| package.json | React 19.2.0, TS ~6.0.3, Nx 22.6.5, Vite ^8.0.16, Plait ^0.94.0 | React/TS modüler entegrasyon |
| packages/drawnix/package.json | @drawnix/drawnix 0.4.0; JS, MJS, tip ve CSS export | Paket sınırı mevcut; yayınlanmış paket eşitliği doğrulanmalı |
| tsconfig.base.json | Üç yerel paket alias'ı | Kaynak tabanlı entegrasyon mümkün |
| packages/drawnix/src/drawnix.tsx | value, viewport, theme, onChange, onValueChange, onViewportChange, onSelectionChange, afterInit ve araç/dil tercihleri | Adapter üzerinden kullanılabilir |
| apps/web/src/app/app.tsx | localforage, IndexedDB ve LocalStorage fallback; üç main_board_* anahtarı | Tek pano örneği; çoklu proje için yeniden tasarlanmalı |
| packages/drawnix/src/data/json.ts | type, elements dizisi, viewport typeof kontrolü; sürüm 1 constants.ts | Sığ doğrulama; null viewport dahil uç durumlar |
| packages/drawnix/src/data/image.ts | Yerel dosyayı data URL olarak ekleme | Boyut/bellek limiti ve varlık yönetimi gerekli |
| packages/drawnix/src/i18n/types.ts | zh/en/ru/ar/vi | TR eklenmeli |
| apps/web/index.html:73 | cloud.umami.is takip betiği | Ürün kabuğunda kaldırılmalı |
| apps/web/vite.config.ts | Standart çok dosyalı web derlemesi | Tek HTML hazır değil |
| .github/workflows/ci.yml | npm ci, lint, format, affected test/build/e2e | Başlangıç CI örneği |
| .nvmrc | 20.20.2 | Kaynak reprodüksiyon sürümü; desteklenen Node sürümü ayrıca değerlendirilmeli |
| README_en.md | PNG/JPG/.drawnix; zihin haritası, akış şeması | Çalışma zamanında teyit edilmeli |

13 gerçek test kaynak dosyası (4 tsconfig.spec.json hariç). Test sayısı ve başarı oranı yürütülmeden bilinmez. React 19 ile @types/react 18 arasındaki uyum kontrol edilmeli. Kök mermaid dönüştürücü aralığı ^0.0.8, Drawnix paketinde ^0.0.7; çözümleme/dağıtım farkı araştırılmalı. Mermaid dinamik import içerir; tek dosyalı çıktı ve offline chunk yükleme deney gerektirir.

## Sınırlar
Senkronizasyon veya gerçek zamanlı ortak çalışma README dilinden çıkarılamaz; uygulama kabuğunda yerel saklama görülüyor. SVG/PDF dışa aktarma ürün kapsamı olarak doğrulanmış değil. Üçüncü taraf paketlerin kaynakları arşivde yok; ağ davranışı ve güvenlik açıkları doğrulanmadı. Kaynak bileşenlerinin yeni kabukta CSS, kısayol ve odak çakışmaları ölçülmeli.

## F0 komut önerisi (çalıştırılmadı)
İzole ortamda hash kontrolü, lock incelemesi, önce `npm ci --ignore-scripts`, gerekli kurulum betiklerini denetle; ardından temiz ortamda onaylı `npm ci`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build:web`, `npx nx e2e web-e2e` (hedefi nx show project ile teyit et). Çıktıları ve Node/npm sürümlerini kaydet; tarayıcı ağı ve lisans raporunu ekle. Hata varsa F0 kapısı kapalı kalır.
