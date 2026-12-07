#!/usr/bin/env python3
"""Ayarlar ekranının gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/ayarlar_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
Ayarlar menüden açılır; kayıt sayıları ve varsayılan hatırlatma (7 gün) görülür.
İlk açılış 10 gün geriye alınınca üst çubukta yedek hatırlatması çıkar; "Kapalı" ile
kaybolur, tam yedek alınınca da kaybolur. Açılış "Proje listesi" seçilince boş adres
listeyi, "Son açılan proje" seçilince projeyi açar. Masaüstü ve tablet ekran görüntüleri yazılır.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import functools
import http.server
import json
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

KOK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "ayarlar-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4329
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

AYAR_YAZ = """([anahtar, deger]) => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['ayarlar'], 'readwrite');
    tx.objectStore('ayarlar').put({ anahtar, deger });
    tx.oncomplete = () => { db.close(); coz(true); };
    tx.onerror = () => reddet(tx.error);
  };
})"""


def yonlendir(rota):
    if rota.request.url.startswith(ADRES):
        rota.continue_()
    else:
        engellenen.append(rota.request.url)
        rota.abort()


def adim(ad, kosul, ayrinti=""):
    sonuc["adimlar"][ad] = {"basarili": bool(kosul), "ayrinti": ayrinti}
    print(("TAMAM " if kosul else "HATA  ") + ad + (f" — {ayrinti}" if ayrinti else ""))
    return kosul


def ayarlara_git(sayfa):
    sayfa.get_by_role("link", name="Ayarlar", exact=True).click()
    sayfa.wait_for_selector('[data-sayi="projeler"]')


def hatirlatma(sayfa):
    r = sayfa.locator("[data-hatirlatma]")
    return r.inner_text() if r.count() else None


def secili_secenek(sayfa, grup):
    return sayfa.get_by_role("radiogroup", name=grup).locator('[aria-checked="true"]').inner_text()


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR", accept_downloads=True)
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    adim("yeni_kurulumda_hatirlatma_yok", hatirlatma(sayfa) is None, str(hatirlatma(sayfa)))

    ayarlara_git(sayfa)
    baslik = sayfa.locator("h1").inner_text().strip()
    sayilar = {
        t: sayfa.locator(f'[data-sayi="{t}"] dd').inner_text()
        for t in ["projeler", "panolar", "notlar", "dosyalar", "bloblar"]
    }
    varsayilan = secili_secenek(sayfa, "Yedek hatırlatması")
    acilis = secili_secenek(sayfa, "Açılış ekranı")
    derleme = sayfa.locator('[data-ayar="derleme"]').inner_text()
    surum = sayfa.locator('[data-ayar="surum"]').inner_text()
    adim(
        "ayarlar_acilir",
        baslik == "Ayarlar"
        and sayilar == {"projeler": "1", "panolar": "1", "notlar": "0", "dosyalar": "0", "bloblar": "0"}
        and varsayilan == "7 gün"
        and acilis == "Son açılan proje"
        and bool(derleme)
        and re.fullmatch(r"\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?", surum) is not None,
        json.dumps(
            {"baslik": baslik, "sayilar": sayilar, "varsayilan": varsayilan, "acilis": acilis, "derleme": derleme, "surum": surum},
            ensure_ascii=False,
        ),
    )
    sayfa.screenshot(path=str(CIKTI / "1-ayarlar-masaustu.png"), full_page=True)

    # İlk açılışı 10 gün geriye al; adres değişince hatırlatma çıkmalı
    on_gun_once = sayfa.evaluate("new Date(Date.now() - 10 * 864e5).toISOString()")
    sayfa.evaluate(AYAR_YAZ, ["ilkAcilis", on_gun_once])
    sayfa.get_by_role("link", name="Projeler", exact=True).click()
    sayfa.wait_for_selector(".projeler")
    sayfa.wait_for_timeout(300)
    adim("hatirlatma_cikar", hatirlatma(sayfa) == "Henüz yedek alınmadı (10 gün)", str(hatirlatma(sayfa)))

    ayarlara_git(sayfa)
    sayfa.get_by_role("radio", name="Kapalı").click()
    sayfa.wait_for_timeout(300)
    kapali = hatirlatma(sayfa) is None
    sayfa.get_by_role("radio", name="14 gün").click()
    sayfa.wait_for_timeout(300)
    on_dort = hatirlatma(sayfa) is None
    sayfa.get_by_role("radio", name="7 gün").click()
    sayfa.wait_for_timeout(300)
    yedi = hatirlatma(sayfa) == "Henüz yedek alınmadı (10 gün)"
    sayfa.reload(wait_until="load")
    sayfa.wait_for_selector('[data-sayi="projeler"]')
    kalici_ayar = secili_secenek(sayfa, "Yedek hatırlatması") == "7 gün"
    adim("hatirlatma_ayari", kapali and on_dort and yedi and kalici_ayar, f"kapalı={kapali} 14={on_dort} 7={yedi} kalıcı={kalici_ayar}")

    # Tam yedek alınca hatırlatma kaybolur
    sayfa.get_by_role("link", name="Yedek ekranına git").click()
    sayfa.wait_for_selector('[data-bolum="al"]')
    with sayfa.expect_download() as bekleyen:
        sayfa.get_by_role("button", name="Yedeği indir").click()
    bekleyen.value.path()
    sayfa.wait_for_selector('[data-uyari="yedek-bilgi"]')
    sayfa.get_by_role("link", name="Projeler", exact=True).click()
    sayfa.wait_for_selector(".projeler")
    sayfa.wait_for_timeout(300)
    adim("yedekten_sonra_hatirlatma_yok", hatirlatma(sayfa) is None, str(hatirlatma(sayfa)))

    # Açılış tercihi
    ayarlara_git(sayfa)
    sayfa.get_by_role("radio", name="Proje listesi").click()
    sayfa.wait_for_timeout(300)
    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector(".proje-kart")
    liste = sayfa.url.endswith("#/projeler")
    liste_url = sayfa.url
    ayarlara_git(sayfa)
    sayfa.get_by_role("radio", name="Son açılan proje").click()
    sayfa.wait_for_timeout(300)
    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    proje = "#/p/" in sayfa.url
    adim("acilis_tercihi", liste and proje, f"{liste_url} → {sayfa.url}")

    # Kalıcı depolama izni düğmesi (varsa) çalışır, hata vermez
    ayarlara_git(sayfa)
    izin = sayfa.get_by_role("button", name="Kalıcı depolama izni iste")
    if izin.count():
        izin.click()
        sayfa.wait_for_selector('[data-uyari="ayarlar-bilgi"]')
    adim("kalici_depolama", sayfa.locator('[data-uyari="ayarlar"]').count() == 0, sayfa.locator('[data-ayar="kalici"] dd').inner_text())

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(400)
    sayfa.screenshot(path=str(CIKTI / "2-ayarlar-tablet-dikey.png"), full_page=True)
    adim("tablet_yatay_tasma_yok", not sayfa.evaluate("document.documentElement.scrollWidth > window.innerWidth"))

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
