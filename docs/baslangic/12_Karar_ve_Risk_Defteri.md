# Karar ve risk defteri

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
> 2026-12-03 notu: ADR-001, 002, 003, 005 ve 006 [kararlar.md](../kararlar.md) içinde K-004–K-007 olarak onaylandı; ADR-003'te tek HTML hedefi bırakıldı. Aşağıdaki tablo tarihsel öneridir.

| ID | Önerilen karar | Durum |
|---|---|---|
| ADR-001 | B: adapter ile Drawnix | Onay bekliyor |
| ADR-002 | Yerel öncelikli IndexedDB | Onay bekliyor |
| ADR-003 | PWA/localhost varsayılan; tek HTML deneyi | F0 bekliyor |
| ADR-004 | Proje Stüdyosu geçici çalışma adı | Marka onayı bekliyor |
| ADR-005 | Kaynak referansı immutable, patch ayrı | Onay bekliyor |
| ADR-006 | GitHub yalnızca yerel referans; otomatik ağ yok | Onay bekliyor |

| Risk | Etki | Azaltma | Sahip/aşama |
|---|---|---|---|
| Lock lisans belirsizliği | Dağıtım engeli | Paket metni, SBOM, notices | F0/F12 |
| Node/React tip uyumu | Build hatası | İzole baseline, pin | F0 |
| Dinamik import / file:// | Offline başarısız | Chunk/tek dosya deneyi, PWA fallback | F0/F12 |
| Gecikmiş kayıt | Veri kaybı | Flush, rev, dirty, yedek | F2/F4 |
| Büyük resimler | Bellek/kota | Limit, dedup, ölçüm | F4/F6 |
| Zararlı import | XSS/veri bozulması | Şema, sanitizasyon, boyut ve protokol kontrolü | F4/F11 |
| Upstream değişimi | Regresyon | Sabit hash, adapter testleri | F4 |
| Tablet kısayol/odak | Kullanım engeli | Cihaz testi, scoped keyboard | F1/F4 |
| Analitik/harici ağ | Gizlilik | Betik kaldırma, ağ engelli test | F0/F12 |
| Tarayıcı depolama temizliği | Veri kaybı | Açık uyarı ve dış yedek | F2/F11 |

Açık kararlar: marka, hedef işletim sistemi/tarayıcı, tek HTML zorunluluğu, dosya boyut limitleri, performans bütçesi, SVG/PDF ek kapsamı, repo adı ve görünürlüğü. Hiçbiri kesinleşmiş sayılmaz.
