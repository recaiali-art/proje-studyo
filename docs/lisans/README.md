# Üretim lisans ve SBOM incelemesi

Tarih: 2026-12-03. Kapsam: Pafta'nın derlenmiş hâline (`app/dist`, GitHub Pages'e giden dosyalar) giren tüm üçüncü taraf kod, yazı tipi ve kaynak.

## Sonuç

- Derlemeye **125 bileşen** giriyor: Drawnix kaynağı (yama 0001 ve 0002 ile) ve 124 npm paketi.
- Lisans dağılımı: MIT 102, ISC 14, BSD-3-Clause 4, Apache-2.0 3, OFL-1.1 1 (Outfit), EPL-2.0 1 (elkjs).
- **GPL, LGPL, AGPL veya ticari kısıtlı lisans yok.** Pafta'nın MIT lisansıyla (K-013) çelişen bileşen yok.
- Tek koşullu bileşen **elkjs 0.9.3 (EPL-2.0)**: Mermaid'in `flowchart-elk` düzeni için, ayrı ve tembel yüklenen bir parçada (yaklaşık 1,4 MB). Değiştirilmeden dağıtıldığı sürece EPL-2.0 buna izin verir; yükümlülük lisans metnini vermek ve kaynağın nereden alınacağını söylemek. İkisi de lisans dosyasında var. Kullanıcı kalmasını seçti ([K-015](../kararlar.md)).
- Lisans yükümlülükleri karşılandı: tüm metinler [app/public/ucuncu-taraf-lisanslari.txt](../../app/public/ucuncu-taraf-lisanslari.txt) dosyasında ve bu dosya derlemeyle birlikte dağıtılır (`./ucuncu-taraf-lisanslari.txt`, internetsiz de açılır).

Bu inceleme hukuki görüş değildir; paketlerin beyanları, paket içindeki lisans dosyaları ve sabit commit'li kaynak lisanslarıyla yapılmış teknik bir uygunluk kontrolüdür.

## Dosyalar

| Dosya | İçerik |
|---|---|
| [sbom.cdx.json](sbom.cdx.json) | CycloneDX 1.6 SBOM: ad, sürüm, purl, lisans, SHA-512 (npm kilidinden), kaynak adresi. Drawnix için commit ve yamalar (pedigree). Şema doğrulaması geçti (cyclonedx-python-lib, 1.6 katı). |
| [bilesenler.csv](bilesenler.csv) | Okunabilir özet: bileşen, sürüm, beyan edilen ve seçilen lisans, lisans metninin kaynağı. |
| [app/public/ucuncu-taraf-lisanslari.txt](../../app/public/ucuncu-taraf-lisanslari.txt) | Dağıtılan tüm lisans ve telif metinleri. |
| [ek-lisanslar/](ek-lisanslar/esleme.json) | Npm paketinde lisans metni ya da lisans alanı olmayanlar için sabit commit'ten alınan metinler ve eşleme. |
| [scripts/sbom-uret.mjs](../../scripts/sbom-uret.mjs) | Üç dosyayı üreten betik. |

## Yöntem

[Betik](../../scripts/sbom-uret.mjs) uygulamayı gerçek Vite ayarıyla geçici bir klasöre derler ve çıktı parçalarına giren her modülü kaydeder (ağaçtan atılan kod sayılmaz; CSS ve yazı tipi dosyaları sayılır). Modüller `node_modules` klasörüne göre pakete eşlenir; sürüm ve lisans paketin `package.json` dosyasından, bütünlük değeri kilit dosyasından okunur. Böylece geliştirme araçları (Vite, Sass, TypeScript, Nx vb.) dağıtılmadığı için listede yoktur. Önceki envanterdeki 1352 kilit kaydı ile fark buradan gelir.

İzinli listede olmayan bir lisans ya da lisans metni bulunamayan bir paket çıkarsa betik hata verir; yeni bağımlılık bu incelemeden geçmeden sessizce eklenemez.

## Bulgular ve kararlar

| Konu | Bulgu | Uygulanan |
|---|---|---|
| elkjs 0.9.3 | EPL-2.0, zayıf copyleft. Mermaid 10.9.8 tarafından `flowchart-elk` için tembel yüklenir. | Değiştirilmeden nesne kodu olarak dağıtılır. Lisans dosyasına EPL-2.0 metni ve kaynak adresleri eklendi: [kieler/elkjs 0.9.3](https://github.com/kieler/elkjs/tree/0.9.3), npm paketi ve [Eclipse ELK](https://github.com/eclipse/elk). Kullanıcı derlemede kalmasını seçti ([K-015](../kararlar.md)). |
| dompurify 3.5.1 | `(MPL-2.0 OR Apache-2.0)` | Apache-2.0 seçildi (SBOM'da `pafta:secilen-lisans`). Pakette NOTICE dosyası yok. |
| Apache-2.0 (browser-fs-access, @juggle/resize-observer, dompurify) | NOTICE dosyası yok. | Lisans metni dağıtılır; değişiklik yapılmadı. |
| Outfit yazı tipi (@fontsource/outfit 5.3.0) | OFL-1.1; "Reserved Font Name" yok. | Lisans metni yazı tipiyle birlikte dağıtılır. Yazı tipi tek başına satılamaz. |
| Drawnix (b138ff8) | MIT. Dört dosya "Credits to excalidraw" notu taşıyor (island, stack, tool-button, tahta olayları). | Drawnix ve [Excalidraw](https://github.com/excalidraw/excalidraw/blob/b7d7ccc929696cc17b4cc34452e4afd846d59f4f/LICENSE) MIT metinleri birlikte verildi. |
| @plait-board/markdown-to-drawnix, mermaid-to-drawnix 0.0.8; khroma 2.1.0 | `package.json` lisans alanı yok; paketlerde MIT metni var (önceki [denetim](../kaynak-denetimi.md) ile aynı). | Lisans [eşlemede](ek-lisanslar/esleme.json) MIT olarak belirtildi. |
| @plait/* 0.94.0 (6), ahooks 3.9.7, slate ailesi (4), mermaid 10.9.8, micromark 3.x ailesi (17) | Lisans alanı MIT ama npm paketinde lisans metni yok. | Metinler sabit commit'ten alındı; her dosyanın ilk satırı kaynak adresi. Plait'te 0.94.0 etiketi olmadığı için ana dal commit'i `e0d76b0` kullanıldı (kök lisans MIT, 2018–2023 Worktile). |
| Simgeler, `manifest.webmanifest` | Pafta'nın kendi dosyaları (PR #13). | Pafta MIT kapsamında. |
| Ad ve marka | MIT ve diğer lisanslar marka hakkı vermez. | "Drawnix", "Mermaid" adları yalnız atıf için geçer; ürün adı Pafta. |

## Yenileme

Bağımlılık, Drawnix commit'i veya yama değiştiğinde:

```
node scripts/drawnix-hazirla.mjs
cd app && npm ci --ignore-scripts && cd ..
node scripts/sbom-uret.mjs            # dosyaları yeniden üretir
node scripts/sbom-uret.mjs --denetle  # güncel değilse hata verir
```

Öneri: `--denetle` adımı `uygulama` CI işine eklenirse güncel olmayan lisans dosyası PR'da yakalanır. CI dosyalarına bu PR'da dokunulmadı.
