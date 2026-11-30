# Teknik mimari ve veri şeması

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
Öneri: React + TypeScript + Vite, Drawnix kaynak paketleri sabit referans olarak; IndexedDB (transaction destekli repository), Ajv benzeri şema doğrulama, Vitest/Playwright ve erişilebilirlik testleri. Yeni bağımlılıklar F0 lisans/uyum onayından sonra sabitlenir. Nx başlangıçta referans derleme için korunabilir; ürün kabuğu için zorunlu değil.

```text
UI (routes, design tokens, project screens)
  -> commands / queries / domain services
  -> repositories / IndexedDB transactions
  -> backup / migrations / validation
UI board host -> BoardAdapter -> Drawnix -> Plait
                          -> board snapshots + element links
```
Önerilen dizin: apps/studio, packages/domain, packages/storage, packages/board-adapter, packages/ui, packages/backup, vendor/drawnix (immutable ref), tests, docs. Ağ erişimi varsayılan kapalı; dış link sadece kullanıcı eylemiyle.

## Veri modeli (öneri)
| Store | Alanlar (ortak: id, createdAt, updatedAt, rev) | İndeks |
|---|---|---|
| projects | title, description, status, tags, currentReleaseId | status, updatedAt |
| boards | projectId, title, engine, engineVersion, elements, viewport, theme, toolState | projectId |
| notes | projectId, title, body, kind, tags | projectId, kind |
| assets | projectId, name, mime, size, sha256, blobId | projectId, sha256 |
| blobs | id, bytes, sha256 | sha256 |
| methods | projectId, title, body, kind, version, previousId | projectId, kind |
| repoRefs | projectId, url, branch, commit, tag | projectId |
| releases | projectId, version, state, summary, evidenceIds | projectId, version |
| decisions | projectId, title, context, decision, consequences, status | projectId, status |
| tasks | projectId, title, stage, status, evidenceIds | projectId, status |
| links | projectId, fromType, fromId, toType, toId, boardId?, elementId? | projectId, boardId, fromId, toId |
| events | projectId, command, entityId, timestamp, summary | projectId, timestamp |
| settings | key, value | key |
| templates | title, content, version | title |

UUID, UTC ISO tarih, revision optimistic concurrency. Her proje ilişkisi aynı projectId'ye ait olmalı; proje dışı şablonlar açık istisna. IndexedDB version migration atomik; başarısız yükseltme eski veriyi korur. Varlık blob hash'i doğrulanır; dedup ve orphan temizliği referans kontrolüyle. Büyük bloblar JSON içine base64 olarak tekrar tekrar yazılmaz; Drawnix snapshot içindeki data URL'lerin dönüştürülmesi F4/F6 deneyidir. Depolama kotası ve tarayıcı verisi silinmesi riskleri açıkça bildirilir.

## Kaydetme ve işlem geçmişi
Pano snapshot'ı debounce (öneri 400 ms), pano değiştirmeden önce flush; işlem sıra numarası ve pano kimliğiyle geç callback önleme. Kaydediliyor → transaction complete → kaydedildi; hata durumunda dirty state, yeniden dene ve dışa aktar. Çakışan sekme yazımları rev kontrolüyle engellenir. Drawnix undo/redo pano içi; domain komutları ayrı geçmiş, çift geri alma yok. Sayfa kapanışında asenkron kayıt garantisi yok; düzenli otomatik kayıt ve dirty uyarısı.
