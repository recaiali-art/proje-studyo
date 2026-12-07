#!/usr/bin/env python3
"""Yeni sürüm yayınlanınca uygulama beyaz ekranda kalmamalı (2026-12-07 hatası).

Kullanım: python3 -I scripts/guncelleme_test.py app/dist [cikti-klasoru]

GitHub Pages HTML'i "Cache-Control: max-age=600" ile verir. Servis çalışanı yeni
sürümü kurarken tarayıcının HTTP önbelleğindeki eski index.html'i alırsa, önbelleğe
artık var olmayan JS'i isteyen bir sayfa girer ve sonraki açılış beyaz kalır.

1. dist'ten "v1" ve JS/CSS adları değiştirilmiş "v2" kopyası üretilir; v2'de v1'in
   dosyaları yoktur (Pages'teki gibi).
2. Sunucu her yanıta max-age=600 ekler. v1 açılır, servis çalışanı hazır olur.
3. Sunucu v2'ye geçer, servis çalışanı güncellenir ve sayfa yeniden açılır.
4. Açılan sayfa v2'nin JS'ini kullanmalı, uygulama çizilmeli, 404 olmamalı.
5. Hata sınırı: çizim sırasında fırlatılan hata beyaz ekran değil "Bu ekran açılamadı"
   kartı göstermeli.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import functools
import http.server
import json
import os
import re
import shutil
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

KAYNAK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "guncelleme-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4350
ADRES = f"http://127.0.0.1:{PORT}/"
# CI'da Playwright'ın kendi Chromium'u kullanılır; başka ortamda yol PS_CHROMIUM ile verilebilir.
CHROMIUM = os.environ.get("PS_CHROMIUM") or None

gecici = Path(tempfile.mkdtemp(prefix="ps-guncelleme-"))
v1 = gecici / "v1"
v2 = gecici / "v2"
shutil.copytree(KAYNAK, v1)
shutil.copytree(KAYNAK, v2)

# v2: giriş JS/CSS dosyalarının adı değişir, eskiler silinir; sw.js listesi ve sürümü de değişir.
html = (v2 / "index.html").read_text(encoding="utf-8")
sw = (v2 / "sw.js").read_text(encoding="utf-8")
eski_giris = re.findall(r'(?:src|href)="\./(assets/index-[^"]+\.(?:js|css))"', html)
assert eski_giris, "index.html'de giriş dosyası bulunamadı"
yeni_adlar = {}
for eski in eski_giris:
    yeni = re.sub(r"index-[^.]+", "index-YENISURUM" + str(len(yeni_adlar)), eski)
    (v2 / eski).rename(v2 / yeni)
    yeni_adlar[eski] = yeni
    html = html.replace("./" + eski, "./" + yeni)
    sw = sw.replace('"./' + eski + '"', '"./' + yeni + '"')
sw = re.sub(r"proje-studyo-[0-9a-f]{12}", "proje-studyo-yenisurum0", sw)
(v2 / "index.html").write_text(html, encoding="utf-8")
(v2 / "sw.js").write_text(sw, encoding="utf-8")
yeni_js = next(y for y in yeni_adlar.values() if y.endswith(".js"))

etkin = {"kok": v1}
istenmeyen_404: list[str] = []


class Isleyici(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, yol):
        yol = yol.split("?", 1)[0].split("#", 1)[0]
        return str(etkin["kok"] / yol.lstrip("/")) if yol != "/" else str(etkin["kok"])

    def end_headers(self):
        # Pages gibi; sw.js'i tarayıcı zaten HTTP önbelleğini atlayarak denetler.
        self.send_header("Cache-Control", "max-age=600")
        super().end_headers()

    def send_error(self, code, *a, **k):
        if code == 404:
            istenmeyen_404.append(self.path)
        super().send_error(code, *a, **k)

    def log_message(self, *args):
        pass


sunucu = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Isleyici))
threading.Thread(target=sunucu.serve_forever, daemon=True).start()

sonuc: dict = {"adimlar": {}}
sayfa_hatalari: list[str] = []


def adim(ad: str, basarili: bool, ayrinti=None):
    sonuc["adimlar"][ad] = {"basarili": basarili, "ayrinti": ayrinti}
    print(("TAMAM " if basarili else "HATA  ") + ad + (f" — {ayrinti}" if ayrinti is not None else ""))


CIZILDI = "() => !!document.querySelector('.pencere')"

try:
    with sync_playwright() as p:
        tarayici = p.chromium.launch(executable_path=CHROMIUM)
        baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
        # Not: istek yakalama (route) kullanılmaz; Playwright o zaman HTTP önbelleğini kapatır
        # ve bu test tam da o önbelleğin etkisini sınar. Uygulama zaten dışarı çıkmaz (K-007).
        sayfa = baglam.new_page()
        sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

        # 1) v1 açılır, servis çalışanı sayfayı denetler.
        sayfa.goto(ADRES, wait_until="load")
        sayfa.wait_for_function(CIZILDI, timeout=30000)
        sayfa.wait_for_function("() => navigator.serviceWorker.ready.then(() => true)", timeout=30000)
        sayfa.reload(wait_until="load")
        sayfa.wait_for_function("() => !!navigator.serviceWorker.controller", timeout=30000)
        adim("v1_acildi", sayfa.evaluate(CIZILDI))

        # 2) Yayın v2'ye geçer; servis çalışanı güncellenir.
        etkin["kok"] = v2
        sayfa.evaluate(
            """() => new Promise((coz, reddet) => {
              navigator.serviceWorker.addEventListener('controllerchange', () => coz(true), { once: true });
              navigator.serviceWorker.getRegistration().then((k) => k.update()).catch(reddet);
              setTimeout(() => reddet(new Error('servis çalışanı güncellenmedi')), 30000);
            })"""
        )
        adim("servis_calisani_guncellendi", True)

        # 3) Sayfa yeniden açılır (PWA'yı kapatıp açmak gibi).
        istenmeyen_404.clear()
        sayfa.goto("about:blank")
        sayfa.goto(ADRES, wait_until="load")
        try:
            sayfa.wait_for_function(CIZILDI, timeout=15000)
            cizildi = True
        except Exception:
            cizildi = False
        kullanilan = sayfa.evaluate(
            "() => [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))"
        )
        sayfa.screenshot(path=str(CIKTI / "1-guncelleme-sonrasi.png"))
        adim(
            "yeni_surum_acildi",
            cizildi and any(yeni_js in s for s in kullanilan) and not istenmeyen_404,
            {"script": kullanilan, "404": istenmeyen_404},
        )

        # 4) Hata sınırı: ekran çizilirken hata çıkarsa kart görünür, sayfa beyaz kalmaz.
        # Proje kartlarındaki tarihler çizim sırasında Intl.DateTimeFormat#format ile yazılır;
        # bu işlev geçici olarak bozulur ve proje listesine gidilir.
        sayfa.wait_for_function("() => location.hash.startsWith('#/p/')", timeout=15000)
        sayfa.evaluate(
            """() => {
              window.__asilBicim = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, 'format');
              Object.defineProperty(Intl.DateTimeFormat.prototype, 'format', {
                configurable: true, get() { throw new Error('deneme hatası'); },
              });
              location.hash = '/projeler';
            }"""
        )
        try:
            sayfa.wait_for_selector('[data-uyari="ekran-hatasi"]', timeout=5000)
            kart = sayfa.locator('[data-uyari="ekran-hatasi"]').inner_text()
        except Exception:
            kart = ""
        menu_duruyor = sayfa.locator(".ana-menu").count() > 0
        sayfa.screenshot(path=str(CIKTI / "2-hata-siniri.png"))
        sayfa.evaluate(
            "() => { Object.defineProperty(Intl.DateTimeFormat.prototype, 'format', window.__asilBicim); }"
        )
        adim(
            "hata_siniri_karti",
            "Bu ekran açılamadı" in kart and menu_duruyor,
            {"kart": kart[:120], "menu": menu_duruyor},
        )
        tarayici.close()
finally:
    sunucu.shutdown()
    shutil.rmtree(gecici, ignore_errors=True)

(CIKTI / "sonuc.json").write_text(json.dumps(sonuc, ensure_ascii=False, indent=2), encoding="utf-8")
sys.exit(0 if all(a["basarili"] for a in sonuc["adimlar"].values()) else 1)
