#!/usr/bin/env python3
"""F1 tasarım ve Türkçe kabul testi (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/tasarim_test.py app/dist [cikti-klasoru]
(Önce `node scripts/drawnix-hazirla.mjs`: Drawnix çeviri dosyaları okunur.)

- F1-T01: Drawnix'in Türkçe çevirisinde İngilizcedeki her anahtar var; tahtanın menüleri,
  açılır pencereleri ve düğüm araç çubuğu açılınca ekranda İngilizce ya da Çince metin kalmaz.
- F1-T02: açık temada (K-016) tüm ekranlarda axe renk karşıtlığı (AA) bulgusu yok.
- F1-T03: 768×1024 ve 1024×768'de sayfa yana taşmaz; sol menü ve tahta araçları ekranın içinde.
- F1-T05: 360 ve 1440 genişlikte sayfa yana taşmaz; 360'ta alt menü yana kayar, her öğeye
  ulaşılır ve seçili öğe görünür.
F1-T04 (pencere klavyesi) scripts/erisilebilirlik_test.py'dedir.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "tasarim-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4339
ADRES = f"http://127.0.0.1:{PORT}/"
DEPO = Path(__file__).resolve().parent.parent
CEVIRI = DEPO / "vendor" / "drawnix" / "packages" / "drawnix" / "src" / "i18n" / "translations"
AXE = (DEPO / "app" / "node_modules" / "axe-core" / "axe.min.js").read_text(encoding="utf-8")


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


def ceviri_oku(dil):
    metin = (CEVIRI / f"{dil}.ts").read_text(encoding="utf-8")
    # Değer tek ya da çift tırnaklı olabilir ("%100'e getir").
    ciftler = re.findall(r"""^\s*'([\w.-]+)':\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")""", metin, re.M)
    return {a: (t or c).replace("\\'", "'").replace('\\"', '"') for a, t, c in ciftler}


EN, TR = ceviri_oku("en"), ceviri_oku("tr")

# Ekrandaki metinler: yaprak öğelerin metni ile aria-label, title, placeholder; seçeneklerin metni.
METINLER = """() => {
  const s = new Set();
  for (const e of document.querySelectorAll('body *')) {
    for (const a of ['aria-label', 'title', 'placeholder']) { const v = e.getAttribute(a); if (v) s.add(v.trim()); }
    if (e.tagName === 'OPTION' || (e.children.length === 0 && e.offsetParent !== null)) {
      const t = (e.textContent || '').trim(); if (t) s.add(t);
    }
  }
  return [...s];
}"""

TASMA = """() => {
  const w = innerWidth, h = innerHeight;
  const disarida = (sec) => [...document.querySelectorAll(sec)].filter((e) => e.offsetParent !== null).filter((e) => {
    const r = e.getBoundingClientRect(); return r.left < -1 || r.right > w + 1 || r.top < -1 || r.bottom > h + 1;
  }).map((e) => (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 30));
  return { yana: document.documentElement.scrollWidth > w + 1, menu: disarida('.ana-menu .menu-ogesi'), arac: disarida('.ps-tahta .drawnix .tool-icon, .ps-tahta .drawnix .tool-icon_type_button, .ps-tahta .zoom-menu-trigger') };
}"""

ERISILIR = """() => [...document.querySelectorAll('.ana-menu .menu-ogesi')].filter((e) => e.offsetParent !== null).filter((e) => {
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = e.getBoundingClientRect();
  return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1;
}).map((e) => e.innerText.trim())"""

KARSITLIK = """async () => (await axe.run(document, { runOnly: ['color-contrast'] })).violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))"""


def ekranlar(proje_id):
    return [("tahta", f"#/p/{proje_id}")] + [(b, f"#/p/{proje_id}/{b}") for b in ["notlar", "kararlar", "gorevler", "promptlar", "yontemler", "surumler", "dosyalar"]] + [
        (e, f"#/{e}") for e in ["projeler", "yedek", "ayarlar"]
    ]


def ac(sayfa, adres, tahta=False):
    sayfa.goto(ADRES + adres)
    if tahta:
        sayfa.wait_for_selector(".ps-tahta .zoom-menu-trigger", timeout=15000)
    sayfa.wait_for_timeout(500)


with sync_playwright() as p:
    tarayici = p.chromium.launch()

    # F1-T01: anahtarlar ve ekrandaki metin.
    eksik = sorted(set(EN) - set(TR))
    adim("F1-T01_turkce_anahtarlar_tam", EN and not eksik, f"en {len(EN)}, tr {len(TR)}; eksik {eksik[:5]}")

    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    proje_id = re.search(r"#/p/([0-9a-f-]{36})", sayfa.url).group(1)
    sayfa.wait_for_selector(".ps-tahta .zoom-menu-trigger")
    sayfa.wait_for_timeout(500)

    gorulen = set(sayfa.evaluate(METINLER))
    for dugme in ["Uygulama menüsü", "Şekil", "Ok — A", "Kalem — P", "Ek araçlar"]:
        sayfa.get_by_label(dugme, exact=True).first.click(force=True)
        sayfa.wait_for_timeout(300)
        gorulen |= set(sayfa.evaluate(METINLER))
        sayfa.keyboard.press("Escape")
        sayfa.wait_for_timeout(150)
    sayfa.locator(".zoom-menu-trigger").click()
    sayfa.wait_for_timeout(300)
    gorulen |= set(sayfa.evaluate(METINLER))
    sayfa.keyboard.press("Escape")
    # Zihin haritası düğümü: seçiliyken açılan düğüm araç çubuğu da taranır.
    kutu = sayfa.locator(".ps-tahta").bounding_box()
    sayfa.get_by_label("Zihin haritası — M", exact=True).click(force=True)
    sayfa.mouse.move(kutu["x"] + kutu["width"] / 2, kutu["y"] + kutu["height"] / 2, steps=4)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(600)
    gorulen |= set(sayfa.evaluate(METINLER))
    sayfa.screenshot(path=str(CIKTI / "1-tahta-turkce.png"))

    ingilizce = {d for a, d in EN.items() if TR.get(a) != d and len(d) > 2}
    sizan = sorted(m for m in gorulen if m in ingilizce or re.search(r"[぀-ヿ㐀-鿿]", m))
    adim("F1-T01_drawnix_ekrani_turkce", len(gorulen) > 40 and not sizan, f"{len(gorulen)} metin; sızan {sizan[:6]}")

    # F1-T02: açık temada AA karşıtlık (K-016: koyu tema yok).
    sorunlar = []
    for ad, adres in ekranlar(proje_id):
        ac(sayfa, adres, ad == "tahta")
        if not sayfa.evaluate("typeof axe !== 'undefined'"):
            sayfa.evaluate(AXE)
        sorunlar += [f"{ad}: {x}" for x in sayfa.evaluate(KARSITLIK)]
    adim("F1-T02_karsitlik_AA", not sorunlar, " | ".join(sorunlar[:5]))
    baglam.close()

    # F1-T03 ve F1-T05: ekran boyutları.
    for gen, yuk, test in [(768, 1024, "F1-T03"), (1024, 768, "F1-T03"), (360, 800, "F1-T05"), (1440, 900, "F1-T05")]:
        baglam = tarayici.new_context(viewport={"width": gen, "height": yuk}, locale="tr-TR")
        baglam.route("**/*", yonlendir)
        sayfa = baglam.new_page()
        sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
        sayfa.goto(ADRES, wait_until="load")
        sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
        proje_id = re.search(r"#/p/([0-9a-f-]{36})", sayfa.url).group(1)
        sorun = []
        for ad, adres in ekranlar(proje_id):
            ac(sayfa, adres, ad == "tahta")
            t = sayfa.evaluate(TASMA)
            if t["yana"]:
                sorun.append(f"{ad}: yana taşıyor")
            if t["arac"]:
                sorun.append(f"{ad}: araç dışarıda {t['arac']}")
            if gen >= 720 and t["menu"]:
                sorun.append(f"{ad}: menü dışarıda {t['menu']}")
            if ad == "tahta":
                sayfa.screenshot(path=str(CIKTI / f"2-tahta-{gen}x{yuk}.png"))
        ulasilamayan = sayfa.evaluate(ERISILIR)
        if ulasilamayan:
            sorun.append(f"menüde ulaşılamayan {ulasilamayan}")
        if gen < 720:
            # Alt menüde sondaki öğe: tıklanır, ekran açılır, seçili öğe görünür kalır.
            ac(sayfa, f"#/p/{proje_id}")
            sayfa.locator(".ana-menu .menu-ogesi", has_text="Yedek al").click()
            sayfa.wait_for_url(re.compile(r"#/yedek$"))
            sayfa.wait_for_timeout(400)
            secili = sayfa.locator(".ana-menu .menu-ogesi.secili").bounding_box()
            if not secili or secili["x"] < 0 or secili["x"] + secili["width"] > gen + 1:
                sorun.append(f"seçili öğe görünmüyor {secili}")
            sayfa.screenshot(path=str(CIKTI / "3-telefon-yedek.png"))
        adim(f"{test}_{gen}x{yuk}_tasma_yok", not sorun, " | ".join(sorun[:5]))
        baglam.close()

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
