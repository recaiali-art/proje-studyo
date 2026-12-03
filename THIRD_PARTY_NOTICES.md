# Kaynak ve lisans bildirimi

Drawnix: https://github.com/plait-board/drawnix
Sabit referans: `b138ff867943ddff6c4c79560e10ab6ee3b5600e`.

MIT lisansı, Copyright (c) 2024 Drawnix. Tam metin: [LICENSE-Drawnix.txt](docs/baslangic/referans/LICENSE-Drawnix.txt). Kaynak kopyalandığında veya önemli bölümleri dağıtıldığında telif ve izin bildirimleri korunmalıdır.

Depo Drawnix kodunu içermez; [hazırlama betiği](scripts/drawnix-hazirla.mjs) sabit commit'i indirir ve uygulama onu derler.

## Dağıtılan üçüncü taraf bileşenler

Derlenmiş uygulamaya giren 125 bileşenin tam lisans ve telif metinleri [app/public/ucuncu-taraf-lisanslari.txt](app/public/ucuncu-taraf-lisanslari.txt) dosyasındadır ve uygulamayla birlikte `./ucuncu-taraf-lisanslari.txt` adresinde dağıtılır. SBOM, özet ve inceleme: [docs/lisans](docs/lisans/README.md). elkjs 0.9.3 EPL-2.0 lisanslıdır; değiştirilmeden dağıtılır, kaynağı https://github.com/kieler/elkjs/tree/0.9.3 adresindedir ([K-015](docs/kararlar.md)). Proje Stüdyosu'nun özgün kodu ayrıca [MIT](LICENSE) lisanslıdır (K-013).

İCON'un [hafıza modeli](https://github.com/recaiali-art/icon) organizasyon referansıdır; uygulama kodu kopyalanmadı. V1.0 başlangıç belgeleri kullanıcı tarafından sağlanan paketten alınmıştır. Ayrıntılı kaynak, hash ve açık lisans kayıtları: [denetim](docs/kaynak-denetimi.md).

## Outfit yazı tipi

`app/` derlemesine `@fontsource/outfit` 5.3.0 paketiyle girer. Lisans: SIL Open Font License 1.1 (paket içindeki `LICENSE` dosyası). OFL yazı tipinin uygulamayla birlikte dağıtılmasına izin verir; yazı tipi tek başına satılamaz ve ayrılmış ad kuralları geçerlidir. Lisans metni dağıtılan üçüncü taraf lisans dosyasındadır.
