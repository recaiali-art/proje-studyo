# Drawnix entegrasyon stratejisi

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
## ADR-001: B yaklaşımı (öneri)
A: tüm uygulamayı fork etmek hızlı ancak tek pano kabuğuna bağımlı. C: saf Plait ile yeniden yazmak yüksek test ve geliştirme maliyeti. B: bağımsız ürün kabuğu + Drawnix adapter, tercih edilen sınır. Onay bekliyor.

1. F0: yüklenen arşivi hash ile sabitle; ayrı deney dalı; public API ve CSS izolasyonunu doğrula. Kök lock kullanarak baseline derle. Paket yayın sürümüne geçilecekse kaynak farkını belgele.
2. Adapter: `mount(boardId)`, `snapshot()`, `flush()`, `dispose()`, `subscribeSelection()`, `exportBoard()` gibi ürün sözleşmesi tanımla. Drawnix iç nesnelerini UI/domain katmanına sızdırma.
3. Pano açılırken veriyi doğrula, başlangıç araç/dil tercihini yükle; `key=boardId` ile oturum ayrımı. `onChange` üzerinden snapshot kaydet; value/viewport callback'leri aynı veriyi ikinci kez yazmasın.
4. Seçim değişiminde element id üzerinden ilişkili kayıtları getir. Ürün ilişkileri ayrı store; Drawnix elementlerine keyfi metadata ekleme gereksiz. Kopyalama/undo/silme sonrası ilişki uzlaştırma testi.
5. JSON import önce staging ve şema/limit kontrolü; kaynak format v1 dönüştürücü; bilinmeyen sürüm reddi. Ekle/ayrı pano/üzerine yaz seçenekleri açık onayla. Yerel resim MIME ve içerik kontrolü, SVG aktif içerik reddi/sanitizasyonu.
6. TR için types, translations/index, tr.ts, dil seçici, kabuk ve test güncellemeleri. Üst tema token'ları, scoped CSS, odak ve shortcut çatışması kontrolü.
7. Umami ve marka kabuğunu taşımama; dinamik Mermaid/Markdown chunk'ları offline hazırla. PWA/yerel localhost ve tek HTML seçeneklerini ayrı dene. file:// modunda IndexedDB, clipboard, worker ve dinamik import uyumu garanti edilmez.

## Kaynak API örneği (derlenmemiş)
```tsx
<Drawnix key={boardId} value={snapshot.elements}
  viewport={snapshot.viewport} theme={snapshot.theme}
  initialLanguage="en"
  onChange={data => adapter.enqueue(boardId, data)}
  onSelectionChange={selection => adapter.select(boardId, selection)}
  afterInit={board => adapter.attach(boardId, board)} />
```
TR henüz kaynakta yok. Adapter isimleri yeni ürün taslağıdır, kaynak API değildir. Pano export `data/json.ts` iç modülünden geliyor; dışa açık API olmadığı için sınırlı patch veya adapter dönüşümü değerlendirilecek.

## Güncelleme politikası
Upstream sürüm başına diff, patch listesi, lisans/SBOM değişimi, migration ve tüm F4/F11 regresyonu. Kullanıcı verisi ile referans kodu ayrılır. Başarısız güncellemede önceki bundle + uyumlu yedekle geri dönülür; yeni şema için geriye dönüş yolu önceden belgelenir.
