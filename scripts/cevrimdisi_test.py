#!/usr/bin/env python3
"""F0-T06: derlenmiş uygulamanın internetsiz yeniden açılış testi.

Kullanım: python3 -I scripts/cevrimdisi_test.py app/dist [cikti-klasoru]

1. app/dist yerel bir sunucudan (127.0.0.1) açılır; dış adreslere giden
   her istek engellenir ve kaydedilir.
2. Servis çalışanı hazır olunca tahtaya bir zihin haritası eklenir ve
   IndexedDB'ye kaydedildiği doğrulanır.
3. Sunucu tamamen kapatılır ve tarayıcı çevrimdışı yapılır.
4. Sayfa yeniden yüklenir ve aynı adres yeni bir sekmede açılır; uygulama
   açılmalı, tahta verisi geri gelmeli, sayfa hatası olmamalı.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

KOK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "cevrimdisi-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4319
ADRES = f"http://127.0.0.1:{PORT}/"


class SessizIsleyici(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


sunucu = http.server.ThreadingHTTPServer(
    ("127.0.0.1", PORT), functools.partial(SessizIsleyici, directory=str(KOK))
)
threading.Thread(target=sunucu.serve_forever, daemon=True).start()

engellenen: list[str] = []
sayfa_hatalari: list[str] = []
sonuc: dict = {"adres": ADRES, "adimlar": {}}

TAHTA_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const g = db.transaction('tahtalar').objectStore('tahtalar').get('f0-deneme');
    g.onsuccess = () => { db.close(); coz(g.result ? g.result.children.length : -1); };
    g.onerror = () => reddet(g.error);
  };
})"""


def yonlendir(rota):
    url = rota.request.url
    if url.startswith(ADRES):
        rota.continue_()
    else:
        engellenen.append(url)
        rota.abort()


def adim(ad, kosul, ayrinti=""):
    sonuc["adimlar"][ad] = {"basarili": bool(kosul), "ayrinti": ayrinti}
    print(("TAMAM " if kosul else "HATA  ") + ad + (f" — {ayrinti}" if ayrinti else ""))
    return kosul


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_function("navigator.serviceWorker.ready.then(() => true)", timeout=30000)
    sayfa.reload(wait_until="load")
    kontrol = sayfa.evaluate("!!navigator.serviceWorker.controller")
    adim("servis_calisani_kontrolde", kontrol)
    sayfa.wait_for_selector('[data-cevrimdisi="hazir"]', timeout=15000)
    adim("arayuz_cevrimdisi_hazir_diyor", True)

    # Zihin haritası aracı (kısayol M) ile tahtaya tıklayarak öğe ekle.
    kutu = sayfa.locator(".tahta").bounding_box()
    sayfa.mouse.click(kutu["x"] + 300, kutu["y"] + 250)
    sayfa.keyboard.press("m")
    sayfa.mouse.move(kutu["x"] + 600, kutu["y"] + 350, steps=5)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(300)
    sayfa.keyboard.press("Escape")
    sayfa.mouse.click(kutu["x"] + 150, kutu["y"] + 500)
    once = -1
    for _ in range(40):
        sayfa.wait_for_timeout(250)
        once = sayfa.evaluate(TAHTA_OKU)
        if once > 0:
            break
    adim("tahta_kaydedildi", once > 0, f"öğe sayısı {once}")
    sayfa.screenshot(path=str(CIKTI / "1-cevrimici.png"))

    sunucu.shutdown()
    sunucu.server_close()
    baglam.set_offline(True)

    sayfa.reload(wait_until="load")
    sayfa.wait_for_selector(".ust", timeout=15000)
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sonra = sayfa.evaluate(TAHTA_OKU)
    adim("cevrimdisi_yeniden_yukleme", sonra == once, f"öğe sayısı {sonra}")
    sayfa.wait_for_timeout(1000)
    # Yama 0002: Drawnix arayüzü ve yeni zihin haritası metni Türkçe olmalı.
    turkce_arac = sayfa.locator('[aria-label="Zihin haritası — M"]').count()
    turkce_metin = sayfa.locator(".tahta").get_by_text("Ana konu").count()
    adim("drawnix_turkce", turkce_arac > 0 and turkce_metin > 0, f"araç {turkce_arac}, düğüm {turkce_metin}")
    sayfa.screenshot(path=str(CIKTI / "2-cevrimdisi-yeniden.png"))

    yeni = baglam.new_page()
    yeni.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
    yeni.goto(ADRES, wait_until="load")
    yeni.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    yeni.wait_for_timeout(1000)
    adim("cevrimdisi_yeni_sekme", yeni.locator(".tahta svg").count() > 0)
    yeni.screenshot(path=str(CIKTI / "3-cevrimdisi-yeni-sekme.png"))

    tarayici.close()

adim("dis_istek_yok", not engellenen, ", ".join(sorted(set(engellenen))))
adim("sayfa_hatasi_yok", not sayfa_hatalari, " | ".join(sayfa_hatalari[:3]))

sonuc["engellenen"] = sorted(set(engellenen))
sonuc["sayfa_hatalari"] = sayfa_hatalari
basarili = all(a["basarili"] for a in sonuc["adimlar"].values())
sonuc["basarili"] = basarili
(CIKTI / "sonuc.json").write_text(json.dumps(sonuc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("SONUÇ:", "BAŞARILI" if basarili else "BAŞARISIZ")
sys.exit(0 if basarili else 1)
