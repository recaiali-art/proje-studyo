# Kabul testleri kılavuzu

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
75 önerilen kabul testi; tamamı ÇALIŞTIRILMADI. CSV bir yürütme planıdır, gerçek test kodu değildir.

Test öncesi temiz profil, sabit fixture, sürüm/hash, tarayıcı/cihaz ve ağ durumu kaydedilir. Her test sonucu BAŞARILI / BAŞARISIZ / ENGELLİ / ÇALIŞTIRILMADI olarak işaretlenir. Kanıt: log, ekran görüntüsü, video veya test raporu. Bir P0 başarısızlığı aşama kapanışını engeller; diğer başarısızlıklar da düzeltilir veya kullanıcı tarafından gerekçeli ertelenir. Performans eşiği F0 ölçümünden sonra onaylanır; 100 proje ve 1000 eleman senaryosu önerilen başlangıç yüküdür, ölçülmüş kapasite değildir.

Otomasyon: domain/validation/migration Vitest; IndexedDB için gerçek tarayıcı ve isteğe bağlı fake-indexeddb; Playwright e2e Chromium/Firefox/WebKit; axe erişilebilirlik taraması ve manuel klavye/dokunma. Her aşamada önceki testleri regresyon olarak çalıştır. Dosya sistemi/clipboard ve gerçek tablet davranışı manuel cihaz testi gerektirir.
