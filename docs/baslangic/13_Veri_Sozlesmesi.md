# Veri sözleşmesi V1.0 — taslak

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
Uygulama yedek biçimi Drawnix v1 formatından ayrı tutulur. `schemaVersion: 1`, `format: project-studio-backup`, `createdAt`, `scope`, `records`, `assets` ve manifest dosya hash'leri. JSON kayıtları ve ikili varlıklar ZIP içinde ayrı girişler. Yedek şifreli değildir; gizli bilgi hariç tutma ve açık uyarı gerekir. SHA-256 bütünlük sağlar, kimlik doğrulama veya şifreleme sağlamaz.

## Kurallar
- UUID benzersiz; tüm tarih UTC ISO; rev pozitif tamsayı. Proje ilişkileri kapsam içinde çözülmeli. Referans dışı kayıtlar raporlanır.
- Pano snapshot: engine=drawnix, engineVersion sabit referans, elements array, viewport nesne, theme opsiyonel. Drawnix v1 parser ile ürün snapshot dönüşümü; bilinmeyen element türleri karantinaya alınır veya import reddedilir; sessiz veri kaybı yok.
- Restore: dosya boyutu/ZIP yolları ve açılmış boyut → manifest → hash → şema → ilişki → çakışma planı → onay → atomik transaction → doğrulama. Başarısızlıkta mevcut veri değişmez.
- Geçici limit önerileri: JSON 20 MiB, tek dosya 25 MiB, açılmış yedek 250 MiB; F0/F6 ölçümlerine göre onaylanır. Protokol https/http (dış link onaylı), yerel blob; javascript: reddedilir. SVG ve HTML önizleme aktif içerik çalıştırmaz.
- Seçimli kopya importunda yeni UUID haritası, tüm iç referanslara uygulanır. Üzerine yazma explicit onay ve ön yedek gerektirir.

`schema/backup-envelope.schema.json` yalnızca üst seviye zarf örneğidir; store bazında şema ve ilişki doğrulayıcıları F2/F11 teslimatıdır. Üretim doğrulaması olarak tek başına kullanılamaz.
