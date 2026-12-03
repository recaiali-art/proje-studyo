# Uygulama (F0 kabuğu)

Proje Stüdyosu'nun ilk çalışan kabuğu: tek tahta, IndexedDB'de kayıt, kurulabilir PWA ve internetsiz yeniden açılış. Görsel dil [K-008](../docs/kararlar.md); belirteçler `src/belirtecler.css`, açıklama [tasarım/stil](../docs/tasarim/stil.md).

## Yapı

- `src/tahta/DrawnixTahta.tsx`: Drawnix adapter'ı ([K-004](../docs/kararlar.md)). Uygulama Drawnix'e yalnız buradan dokunur.
- `src/depo.ts`: ek paketsiz IndexedDB katmanı ve kalıcı depolama isteği ([K-005](../docs/kararlar.md)).
- `vite.config.ts`: Drawnix kaynağını `../vendor/drawnix` içinden derler; derleme sonunda tüm dosyaları önbelleğe alan `sw.js` üretir ([K-006](../docs/kararlar.md)).
- Analitik, uzak font veya CDN yok ([K-007](../docs/kararlar.md)).

## Çalıştırma (Windows, macOS, Linux)

Gerekenler: Git, Node 20.20.2 (kaynak `.nvmrc` ile aynı), Python 3 ve testi çalıştırmak için `pip install playwright` + `python -m playwright install chromium`.

```
node scripts/drawnix-hazirla.mjs   # depo kökünde; sabit Drawnix commit'i + yama 0001 + kilit
cd app
npm ci --ignore-scripts
npm run dev                        # geliştirme: http://127.0.0.1:5173
npm run build                      # dist/ üretir
npm run preview                    # derlenmiş sürüm: http://127.0.0.1:4310
python -I ../scripts/cevrimdisi_test.py dist cevrimdisi-sonuc
```

Servis çalışanı yalnız derlenmiş sürümde (`build` / `preview`) etkindir. `vendor/` ve `app/dist/` git'e girmez.

## Bilinen sınırlar

- Drawnix arayüzü İngilizce; Türkçe çeviri ayrı yama olarak gelecek. Drawnix araç çubukları henüz belirteçlere bağlı değil; dar ekranda (masaüstü tarayıcıyla 390 px) ana araç çubuğu ile yakınlaştırma çubuğu çakışıyor.
- Menüde yalnız Tahta etkin; diğerleri ilgili aşamaya kadar devre dışı.
- Tek tahta (`f0-deneme`). Projeler, kararlar ve devir özeti F2 ve sonrasında.
- Paket büyük (yaklaşık 4,5 MB, çoğu Mermaid); bölme ve performans bütçesi F1+ işi.
- Tarayıcı kalıcı depolama izni vermezse arayüz uyarır; dışa yedek F11'de.
