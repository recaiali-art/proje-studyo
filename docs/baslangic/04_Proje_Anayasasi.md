# Proje Anayasası V1.0

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
## Amaç ve bağlayıcı kurallar
1. Bilgiyi kaybetmeme: her proje, yöntem, karar, sürüm ve dosya yeniden bulunabilir olmalıdır.
2. İşlevsellik ve UI/UX eşit kabul ağırlığına sahiptir. Görsel olarak var olan fakat çalışmayan düğme teslim edilmez.
3. Türkçe arayüz ve anlaşılır Türkçe hata mesajları; İngilizce içerik saklanabilir.
4. Yerel öncelikli; hesap, sunucu, takip veya AI API zorunluluğu yok. Ağ özelliği ayrıca açık onay ister.
5. Referans Drawnix arşivi değişmez. Ürün kodu ayrı depoda; küçük patch'ler kayıtlı ve geri alınabilir.
6. Onaylanan tasarım, mevcut özellik ve veri uyumluluğu korunur; kapsam değişikliği kullanıcı onayı ister.
7. Her aşama şartname, kod değişikliği, test kanıtı, sürüm notu ve geri dönüş planıyla kapanır.
8. Başarılı test yalnızca çalıştırılmış kanıta dayanır; statik inceleme, manuel test ve otomatik test ayrı raporlanır.
9. Yedek geri yükleme doğrulaması ve hata halinde veri koruma zorunludur.
10. Dikey/yatay tablet ve klavye erişimi her ilgili aşamada test edilir.

## Değişiklik süreci
Karar kaydı → etki analizi → kullanıcı onayı (kapsam/tasarım/veri değişikliği) → dal → test → kabul → etiket → devir paketi. Kritik veri kaybı, lisans belirsizliği veya güvenlik açığı varsa sürüm durur.
