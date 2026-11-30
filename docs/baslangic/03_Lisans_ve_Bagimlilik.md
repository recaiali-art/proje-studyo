# Lisans ve bağımlılık denetimi

> V1.0 paketinden alınan tarihsel taslak. Onay veya güncel test sonucu değildir. Güncel durum: [proje kaydı](../../PROJE_KAYDI.md); doğrulama: [kaynak denetimi](../kaynak-denetimi.md). ZIP ve bağımlılık CSV envanteri bu belge aktarımına dahil değildir; paket içeriğine ilişkin ifadeler orijinal paketi anlatır.
Drawnix LICENSE: MIT, Copyright (c) 2024 Drawnix. Kullanma, değiştirme, birleştirme ve ticari dağıtım izinlidir; telif ve izin bildirimi kopyalarda veya önemli bölümlerde korunmalıdır. Garanti verilmez. Marka/logolar için ayrıca hak değerlendirmesi gerekir.

Kilit dosyası envanteri: 1352 paket kaydı (kök dahil, farklı sürüm/yollar ayrı; dağıtılan paket sayısı değildir). Lisans alanı beyanı, hukuki doğrulama değildir.

| Lisans beyanı | Kayıt |
|---|---:|
| MIT | 1102 |
| ISC | 89 |
| Apache-2.0 | 55 |
| BSD-3-Clause | 28 |
| BSD-2-Clause | 28 |
| MPL-2.0 | 12 |
| BlueOak-1.0.0 | 9 |
| Apache-2.0 AND MIT | 9 |
| CC0-1.0 | 6 |
| UNKNOWN | 4 |
| MIT-0 | 2 |
| Python-2.0 | 2 |
| CC-BY-4.0 | 1 |
| (MPL-2.0 OR Apache-2.0) | 1 |
| EPL-2.0 | 1 |
| (WTFPL OR MIT) | 1 |
| Unlicense | 1 |
| 0BSD | 1 |

## Dağıtım kapısı
- MIT metni ve telif bildirimleri `THIRD_PARTY_NOTICES` içinde korunacak.
- MPL-2.0, EPL-2.0, CC-BY-4.0 ve bileşik lisanslar dosya/paket bazında incelenecek; kaynak sunma, atıf ve değişiklik yükümlülükleri belirlenmeden dağıtım yapılmayacak.
- UNKNOWN kayıtları gerçek paket metadatası/lisans dosyasıyla çözülecek; dev ve optional kayıtlar üretim bundle'ından ayrılacak.
- Üretim bağımlılık grafiği ve SBOM, gerçek bundle, npm audit ve güvenlik incelemesi raporlanacak. Kilit dosyasındaki sürüm ve integrity alanları korunacak.
- Harici analitik, uzaktan font/görsel, CDN, telemetri ve link protokolleri taranacak. Ağ engelli test zorunlu.
- Bu rapor hukuki görüş veya güvenlik sertifikası değildir; açıklar ve lisans uygunluğu henüz teyit edilmedi.
