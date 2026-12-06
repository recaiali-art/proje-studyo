#!/usr/bin/env python3
"""F4: zihin haritasında dalı çoğaltma (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/cogalt_test.py app/dist [cikti-klasoru]

Plait bir dalı "Çoğalt" ile ayrı bir zihin haritası kökü yapıp aslının üstüne koyuyordu; dal boşsa
köke Çince "思维导图" yazıyordu, kopya araç çubuğunun altında kalıyordu. Düzeltme (DrawnixTahta.tsx)
dalı aslının altına kardeş olarak çoğaltır. Bu test:
  boş dal menüden çoğaltılır: aynı haritada kardeş olur, Çince metin ve yeni kök yok;
  alt düğümlü dal Ctrl+D ile çoğaltılır: alt düğümleriyle, yeni kimliklerle kopyalanır;
  kopya Delete ile silinir, Geri al ile döner, yenilemede kayıt doğrudur;
  boş yere tıklayınca araç penceresi kapanır; kökü çoğaltmak Plait'in davranışında kalır.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "cogalt-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4338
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

# Açık tahtanın zihin haritaları, kayıttan: her kök için {metin, dallar: [[kimlik, metin, alt dal sayısı]]}
HARITALAR = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['panolar']);
    const t = tx.objectStore('panolar').getAll();
    tx.oncomplete = () => {
      db.close();
      const id = document.querySelector('[data-pano]')?.getAttribute('data-pano');
      const pano = t.result.find((p) => p.id === id);
      const metin = (e) => (e.data?.topic?.children ?? []).map((c) => c.text ?? '').join('');
      coz((pano?.icerik.children ?? []).filter((e) => e.type === 'mind').map((k) => ({
        metin: metin(k),
        dallar: k.children.map((d) => [d.id, metin(d), d.children.length, (d.children[0] && d.children[0].id) || '']),
      })));
    };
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


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    def ac():
        sayfa.goto(ADRES, wait_until="load")
        sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
        sayfa.wait_for_timeout(300)

    ac()
    kutu = sayfa.locator(".tahta").bounding_box()
    X, Y = kutu["x"], kutu["y"]

    def haritalar():
        return sayfa.evaluate(HARITALAR)

    def kayit_bekle():
        sayfa.wait_for_timeout(500)
        sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)

    def arac(ad):
        sayfa.locator(f'.ps-tahta [aria-label="{ad}"]').first.click(force=True)
        sayfa.wait_for_timeout(200)

    def dugum(ad):
        return sayfa.locator(".ps-tahta .plait-text-container", has_text=ad).last

    def gorunen_metinler():
        return sayfa.eval_on_selector_all(".ps-tahta .plait-text-container", "l => l.map((e) => e.textContent)")

    def arac_penceresi():
        return sayfa.locator(".ps-tahta .popup-toolbar").count() > 0

    def bos_yere_tikla():
        arac("Seçim — V")
        sayfa.mouse.click(X + 900, Y + 520)
        sayfa.wait_for_timeout(300)

    def cogalt_menuden():
        sayfa.locator('.ps-tahta [aria-label="Diğer seçenekler"]').first.click(force=True)
        sayfa.wait_for_timeout(300)
        sayfa.locator(".popup-toolbar-more-options-menu").get_by_text("Çoğalt", exact=True).click()
        sayfa.wait_for_timeout(500)

    # Zihin haritası: "Ana konu" altında bir boş dal.
    arac("Zihin haritası — M")
    sayfa.mouse.move(X + 300, Y + 260, steps=3)
    sayfa.mouse.move(X + 320, Y + 280, steps=3)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(500)
    arac("Seçim — V")
    dugum("Ana konu").click()
    sayfa.wait_for_timeout(200)
    sayfa.keyboard.press("Tab")
    sayfa.wait_for_timeout(300)
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_timeout(300)
    kayit_bekle()
    once = haritalar()

    # 1) Boş dal menüden çoğaltılır.
    cogalt_menuden()
    kayit_bekle()
    sonra = haritalar()
    metinler = gorunen_metinler()
    adim(
        "bos_dal_kardes_olur",
        len(once) == 1 and len(sonra) == 1 and [d[1] for d in sonra[0]["dallar"]] == ["", ""]
        and sonra[0]["dallar"][0][0] != sonra[0]["dallar"][1][0],
        json.dumps(sonra, ensure_ascii=False),
    )
    adim("cince_metin_yok", not any("思维" in m or "中心" in m for m in metinler), json.dumps(metinler, ensure_ascii=False))
    sayfa.screenshot(path=str(CIKTI / "1-bos-dal-cogaltildi.png"))

    # 2) Kopya (seçili) silinir; Geri al ile döner, yeniden Geri al ile gider.
    sayfa.keyboard.press("Delete")
    kayit_bekle()
    silindi = haritalar()
    sayfa.keyboard.press("Control+z")
    kayit_bekle()
    geri = haritalar()
    sayfa.keyboard.press("Control+z")
    kayit_bekle()
    ilk_hal = haritalar()
    adim(
        "kopya_silinir_geri_alinir",
        len(silindi[0]["dallar"]) == 1 and len(geri[0]["dallar"]) == 2 and ilk_hal == once,
        f"silindi={len(silindi[0]['dallar'])} geri={len(geri[0]['dallar'])} ilk={ilk_hal == once}",
    )

    # 3) Boş yere tıklayınca araç penceresi kapanır.
    bos_yere_tikla()
    adim("arac_penceresi_kapanir", not arac_penceresi())

    # 4) Alt düğümlü dal Ctrl+D ile çoğaltılır.
    dugum("Ana konu").click()
    sayfa.wait_for_timeout(200)
    sayfa.keyboard.press("Tab")
    sayfa.wait_for_timeout(300)
    sayfa.keyboard.type("Dal iki")
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_timeout(200)
    dugum("Dal iki").click()
    sayfa.wait_for_timeout(200)
    sayfa.keyboard.press("Tab")
    sayfa.wait_for_timeout(300)
    sayfa.keyboard.type("Alt")
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_timeout(200)
    bos_yere_tikla()
    dugum("Dal iki").click()
    sayfa.wait_for_timeout(200)
    sayfa.keyboard.press("Control+d")
    kayit_bekle()
    ac()
    h = haritalar()
    dallar = h[0]["dallar"] if len(h) == 1 else []
    ikiler = [d for d in dallar if d[1] == "Dal iki"]
    adim(
        "alt_dugumlu_dal_kopyalanir",
        len(h) == 1 and [d[1] for d in dallar] == ["", "Dal iki", "Dal iki"]
        and all(d[2] == 1 for d in ikiler) and len({d[0] for d in ikiler}) == 2 and len({d[3] for d in ikiler}) == 2,
        json.dumps(h, ensure_ascii=False),
    )
    sayfa.screenshot(path=str(CIKTI / "2-alt-dugumlu-dal.png"))

    # 5) Kök çoğaltılınca Plait'in davranışı sürer: ayrı bir harita, Türkçe metinle.
    arac("Seçim — V")
    dugum("Ana konu").click()
    sayfa.wait_for_timeout(200)
    sayfa.keyboard.press("Control+d")
    kayit_bekle()
    h = haritalar()
    adim("kok_cogaltma_ayri_harita", len(h) == 2 and h[1]["metin"] == "Ana konu", json.dumps([k["metin"] for k in h], ensure_ascii=False))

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
