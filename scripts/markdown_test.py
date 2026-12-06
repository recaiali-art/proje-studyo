#!/usr/bin/env python3
"""F5: notlarda Markdown görünümü ve güvenliği (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/markdown_test.py app/dist [cikti-klasoru]

Markdown'lı bir not eklenir; kartta başlık, kalın, liste, yapılacak kutusu, kod ve
bağlantı biçimli görünür. F5-T03: <script>, olay öznitelikli <img> ve javascript:
bağlantısı düz metin kalır, hiçbiri çalışmaz. Formda Yaz / Önizleme geçişi denenir.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "markdown-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4332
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




METIN = """# Haftalık plan
**Önemli:** ilk sürüm *cuma*.

- [x] Tasarım
- [ ] Test
1. Bir
2. İki

> Not: `npm test` çalıştır.

```
<b>kod</b> **olduğu gibi**
```

[Depo](https://github.com/ornek/depo) ve [kötü](javascript:window.__xss=1)
<script>window.__xss=2</script>
<img src=x onerror="window.__xss=3">"""

with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    sayfa.get_by_role("link", name="Notlar", exact=True).click()
    sayfa.wait_for_selector(".notlar")

    sayfa.get_by_role("button", name=re.compile(r"^\+ Yeni")).click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Başlık").fill("Plan")
    kutu.get_by_label("Metin").fill(METIN)

    # Önizleme: kaydetmeden biçimli görünür, Yaz'a dönünce metin aynen durur
    kutu.get_by_role("button", name="Önizleme").click()
    onizleme = kutu.locator("[data-onizleme]")
    onizleme_tamam = onizleme.locator("h3").inner_text() == "Haftalık plan" and kutu.locator("textarea").count() == 0
    kutu.get_by_role("button", name="Yaz").click()
    geri_metin = kutu.get_by_label("Metin").input_value()
    adim("onizleme", onizleme_tamam and geri_metin == METIN, repr(geri_metin[:40]))
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")

    md = sayfa.locator(".not-kart .not-govde")
    bilgi = md.evaluate("""(e) => ({
      h3: e.querySelector('h3')?.textContent,
      kalin: e.querySelector('p strong')?.textContent,
      italik: e.querySelector('p em')?.textContent,
      gorev: [...e.querySelectorAll('li.gorev input')].map((i) => i.checked),
      sirali: e.querySelectorAll('ol li').length,
      alinti: e.querySelector('blockquote code')?.textContent,
      kod: e.querySelector('pre code')?.textContent,
      baglantilar: [...e.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href'), a.target, a.rel]),
      script: e.querySelectorAll('script, img, iframe').length,
      metin: e.textContent,
    })""")
    adim(
        "bicimli_gorunum",
        bilgi["h3"] == "Haftalık plan" and bilgi["kalin"] == "Önemli:" and bilgi["italik"] == "cuma"
        and bilgi["gorev"] == [True, False] and bilgi["sirali"] == 2 and bilgi["alinti"] == "npm test"
        and bilgi["kod"] == "<b>kod</b> **olduğu gibi**",
        json.dumps({k: v for k, v in bilgi.items() if k != "metin"}, ensure_ascii=False),
    )
    adim(
        "F5-T03_script_calismaz",
        bilgi["baglantilar"] == [["Depo", "https://github.com/ornek/depo", "_blank", "noopener noreferrer"]]
        and bilgi["script"] == 0
        and "<script>window.__xss=2</script>" in bilgi["metin"]
        and "[kötü](javascript:window.__xss=1)" in bilgi["metin"]
        and sayfa.evaluate("window.__xss") is None,
        json.dumps(bilgi["baglantilar"], ensure_ascii=False),
    )
    sayfa.screenshot(path=str(CIKTI / "1-markdown-kart.png"))

    # Yenilemede kayıt aynen durur (Markdown yalnız görünüm)
    sayfa.reload(wait_until="load")
    sayfa.wait_for_selector(".not-kart .not-govde h3")
    sayfa.locator(".not-kart").get_by_role("button", name="Düzenle").click()
    kayitli = sayfa.locator("dialog[open]").get_by_label("Metin").input_value()
    adim("metin_aynen_saklanir", kayitli == METIN and sayfa.evaluate("window.__xss") is None)
    sayfa.locator("dialog[open]").get_by_role("button", name="Önizleme").click()
    sayfa.screenshot(path=str(CIKTI / "2-onizleme.png"))
    sayfa.locator("dialog[open]").get_by_role("button", name="Vazgeç").click()

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "3-tablet-dikey.png"))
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
