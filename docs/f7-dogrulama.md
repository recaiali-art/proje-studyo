# F7 prompt ve yöntem doğrulaması

Testler: [scripts/promptlar_test.py](../scripts/promptlar_test.py) ve [scripts/yontemler_test.py](../scripts/yontemler_test.py) (CI'da, `uygulama` işinde), birim testleri `app/test/promptlar.test.ts` ve `app/test/yontemler.test.ts`. Veri kuralları: [çekirdek](cekirdek.md).

| Test | Ne denetlenir | Sonuç |
|---|---|---|
| F7-T01 Sürümlü prompt | Düzenleme yeni sürüm ekler, eski sürüm değişmez; geçmiş görülür ve her sürüm kopyalanır (PR #21). | geçti |
| F7-T02 Değişken | `{{ad}}` değişkenleri doldurulur; boş kalan değişken uyarılır (PR #33). | geçti |
| F7-T03 Kopyalama | Prompt ve yöntem panoya kopyalanır; izin yoksa eski yol denenir, olmazsa "elle seç" uyarısı çıkar. | geçti |
| F7-T04 Yöntemi projeye bağla | Yöntem kartında adımlar, kaynak ve kullanım notu görünür; kart sürümlüdür. "Başka projeden…" tüm projelerin yöntemlerini gösterir, "Bu projeye ekle" v1 kopya açar (PR #46). Yedek önizlemesi yöntem sayısını gösterir (PR #47). | geçti |

Cihaz denemesi (2026-12-07, kullanıcı): Windows Chrome ve Android tablette yöntem kartı ekleme, yeni sürüm ve geçmiş, başka projeye aktarma, yedekte yöntem sayısı, tablette dik/yatay ekran. Hepsi geçti.

**F7 kabul edildi (2026-12-07)**, kullanıcı onayıyla.
