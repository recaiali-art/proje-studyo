# Yeniden kullanılabilir modüller

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.

| Modül | Kaynak yolu | Strateji | Öncelik | Aşama | Doğrulama |
|---|---|---|---|---|---|
| Drawnix bileşeni | packages/drawnix/src/drawnix.tsx | Adapter ile kullan | P0 | F4 | Kayıt ve pano değişim testi |
| Tuval | packages/react-board/src/board.tsx | Paket olarak koru | P0 | F4 | SVG render ve seçim |
| Metin | packages/react-text/src/text.tsx | Paket olarak koru | P0 | F4 | Türkçe metin/IME |
| Serbest çizim | packages/drawnix/src/plugins/freehand | Paketle kullan | P1 | F4 | Kalem ve silgi |
| Zihin haritası | packages/drawnix/src/plugins/with-mind-extend.tsx | Paketle kullan | P0 | F4 | Düğüm bağlantıları |
| Kısayollar | packages/drawnix/src/plugins/with-hotkey.ts | Uyarlama | P0 | F4 | Kabuk odağı |
| Görseller | packages/drawnix/src/data/image.ts | Doğrulama ekle | P0 | F4 | Yerel resim ve limit |
| Araç çubukları | packages/drawnix/src/components/toolbar | Tema ve yerleşim uyarlaması | P0 | F4 | Tablet ve odak |
| Renk seçici | packages/drawnix/src/components/color-picker.tsx | Paketle kullan | P1 | F4 | Kontrast ve renk |
| Şekil seçici | packages/drawnix/src/components/shape-picker.tsx | Paketle kullan | P1 | F4 | Şekil üretimi |
| Metinden diyagram | packages/drawnix/src/components/ttd-dialog | Dinamik import denetimi | P1 | F4 | Offline dönüşüm |
| JSON | packages/drawnix/src/data/json.ts | Adapter ile sar | P0 | F11 | Şema ve round-trip |
| Dosya | packages/drawnix/src/data/filesystem.ts | Yetenek tespiti ve fallback | P0 | F11 | Tarayıcı uyumu |
| Yakınlaştırma | packages/react-board/src/plugins/with-pinch-zoom-plugin.ts | Paketle kullan | P0 | F4 | İki parmak |
| Dil | packages/drawnix/src/i18n | TR ekle | P0 | F1 | Anahtar eşitliği |
| Web kabuğu | apps/web/src/app/app.tsx | Yalnızca referans | P0 | F2 | Çoklu proje izolasyonu |
| CI | .github/workflows/ci.yml | Uyarlama | P0 | F0 | Temiz derleme |

İç modüller genel paket API’si değildir; doğrudan deep import yerine paket sınırı veya sürümlenmiş küçük patch tercih edilir. Plait paketleri üçüncü taraf bağımlılıklardır. Mevcut uygulama kabuğu kopyalanmaz; analitik ve marka öğeleri taşınmaz.
