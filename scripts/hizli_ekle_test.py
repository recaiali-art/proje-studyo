#!/usr/bin/env python3
"""Zihin haritasında + ile hızlı ekleme (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/hizli_ekle_test.py app/dist [cikti-klasoru]

Seçili zihin haritası düğümünün yanında "+ Alt dal" ve "+ Kardeş" şeridi çıkar (tahta/HizliEkle.tsx).
Drawnix'in araç penceresi düğümün sağında olduğu için şerit düğümün altında, aşağı büyüyen haritada
üstündedir. Bu test:
  seçimsizken düğme yok; kökte yalnız alt dal düğmesi var;
  alt dal ve kardeş düğmeleri doğru yere düğüm ekler, yeni düğüm yazmaya açılır;
  şerit sağa büyüyen haritada düğümün altında, aşağı düzende üstünde; Drawnix araç penceresiyle çakışmaz;
  Geri al son eklemeyi geri alır; yenilemede ağaç doğrudur; düğmelerde axe kritik/ciddi bulgu yoktur;
  dokunmatik ekranda (tablet boyutu) dokunmayla ekleme çalışır.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

KOK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "hizli-ekle-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4345
ADRES = f"http://127.0.0.1:{PORT}/"
# CI'da Playwright'ın kendi Chromium'u kullanılır; başka ortamda yol PS_CHROMIUM ile verilebilir.
CHROMIUM = os.environ.get("PS_CHROMIUM") or None
AXE = (Path(__file__).resolve().parent.parent / "app" / "node_modules" / "axe-core" / "axe.min.js").read_text(encoding="utf-8")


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

# Açık tahtanın ilk zihin haritası, kayıttan: iç içe [metin, [alt dallar]].
AGAC = """() => new Promise((coz, reddet) => {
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
      const kok = (pano?.icerik.children ?? []).find((e) => e.type === 'mind');
      const metin = (e) => (e.data?.topic?.children ?? []).map((c) => c.text ?? '').join('');
      const agac = (e) => [metin(e), (e.children ?? []).map(agac)];
      coz(kok ? agac(kok) : null);
    };
  };
})"""

AXE_DUGMELER = """async () => {
  const r = await axe.run('.hizli-ekle', { resultTypes: ['violations'] });
  return r.violations.map((v) => ({ id: v.id, etki: v.impact, ogeler: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
}"""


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
    tarayici = p.chromium.launch(executable_path=CHROMIUM)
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

    def agac():
        return sayfa.evaluate(AGAC)

    def kayit_bekle():
        sayfa.wait_for_timeout(500)
        sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)

    def arac(ad):
        sayfa.locator(f'.ps-tahta [aria-label="{ad}"]').first.click(force=True)
        sayfa.wait_for_timeout(200)

    def dugum(ad):
        return sayfa.locator(".ps-tahta .plait-text-container", has_text=ad).last

    def sec(ad):
        arac("Seçim — V")
        dugum(ad).click()
        sayfa.wait_for_timeout(300)

    def hizli(tur):
        return sayfa.locator(f'.hizli-ekle [data-hizli="{tur}"]')

    def yaz_bitir(metin):
        sayfa.wait_for_timeout(300)
        sayfa.keyboard.type(metin)
        sayfa.keyboard.press("Escape")
        sayfa.wait_for_timeout(300)

    def kutu_(loc):
        return loc.bounding_box()

    # Zihin haritası: yalnız "Ana konu".
    arac("Zihin haritası — M")
    sayfa.mouse.move(X + 300, Y + 260, steps=3)
    sayfa.mouse.move(X + 320, Y + 280, steps=3)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(500)
    arac("Seçim — V")
    sayfa.mouse.click(X + 900, Y + 520)
    sayfa.wait_for_timeout(300)
    adim("secimsiz_dugme_yok", hizli("alt").count() == 0 and hizli("kardes").count() == 0)

    # 1) Kökte yalnız alt dal düğmesi; tıklanınca alt dal eklenir ve yazmaya açılır.
    sec("Ana konu")
    adim("kokte_yalniz_alt", hizli("alt").count() == 1 and hizli("kardes").count() == 0)
    hizli("alt").click()
    yaz_bitir("Bir")
    kayit_bekle()
    a = agac()
    adim("alt_dal_eklenir_yaziya_acilir", a == ["Ana konu", [["Bir", []]]], json.dumps(a, ensure_ascii=False))

    # 2) Sağa büyüyen haritada şerit düğümün altında; Drawnix araç penceresiyle çakışmaz.
    sec("Bir")
    d = kutu_(dugum("Bir"))
    serit = kutu_(sayfa.locator(".hizli-ekle-serit"))
    pencere = kutu_(sayfa.locator(".ps-tahta .popup-toolbar").first)
    cakisma = pencere and not (
        serit["x"] + serit["width"] <= pencere["x"] or pencere["x"] + pencere["width"] <= serit["x"]
        or serit["y"] + serit["height"] <= pencere["y"] or pencere["y"] + pencere["height"] <= serit["y"]
    )
    adim(
        "yatay_konum",
        serit["y"] > d["y"] + d["height"] and hizli("kardes").count() == 1 and not cakisma,
        f"düğüm={d} şerit={serit} pencere={pencere}",
    )
    sayfa.screenshot(path=str(CIKTI / "1-hizli-ekle.png"))
    hizli("kardes").click()
    yaz_bitir("Iki")
    sec("Bir")
    hizli("alt").click()
    yaz_bitir("Alt")
    kayit_bekle()
    a = agac()
    adim(
        "kardes_ve_alt_eklenir",
        a == ["Ana konu", [["Bir", [["Alt", []]]], ["Iki", []]]],
        json.dumps(a, ensure_ascii=False),
    )

    # 3) axe: düğmelerde kritik/ciddi bulgu yok.
    sec("Iki")
    sayfa.evaluate(AXE)
    bulgular = sayfa.evaluate(AXE_DUGMELER)
    ciddi = [b for b in bulgular if b["etki"] in ("critical", "serious")]
    adim("dugmeler_axe_temiz", not ciddi, json.dumps(ciddi, ensure_ascii=False))

    # 4) Geri al: Tab ile eklemedeki gibi önce yazılan metni, sonra eklenen düğümü geri alır.
    arac("Geri al")
    kayit_bekle()
    a1 = agac()
    arac("Geri al")
    kayit_bekle()
    a = agac()
    adim(
        "geri_al",
        a1 == ["Ana konu", [["Bir", [["", []]]], ["Iki", []]]] and a == ["Ana konu", [["Bir", []], ["Iki", []]]],
        json.dumps([a1, a], ensure_ascii=False),
    )

    # 5) Aşağı düzende şerit düğümün üstünde (alttaki dallarla çakışmaz).
    sec("Ana konu")
    sayfa.locator(".not-bagi").get_by_role("button", name="Dal biçimi").click()
    sayfa.wait_for_timeout(300)
    sayfa.locator(".dal-paneli").get_by_role("group", name="Harita düzeni").get_by_role("button", name="Aşağı (şema)").click()
    sayfa.wait_for_timeout(500)
    sayfa.locator(".dal-paneli").get_by_role("button", name="Dal biçimini kapat").click()
    kayit_bekle()
    sec("Bir")
    d = kutu_(dugum("Bir"))
    serit = kutu_(sayfa.locator(".hizli-ekle-serit"))
    adim("dikey_konum", serit["y"] + serit["height"] < d["y"], f"düğüm={d} şerit={serit}")
    sayfa.screenshot(path=str(CIKTI / "2-asagi-duzen.png"))

    # 6) Yenilemede ağaç kalır.
    ac()
    a = agac()
    adim("yenilemede_kalir", a == ["Ana konu", [["Bir", []], ["Iki", []]]], json.dumps(a, ensure_ascii=False))
    baglam.close()

    # 7) Dokunmatik tablet: dokunmayla alt dal eklenir.
    dokun = tarayici.new_context(viewport={"width": 1024, "height": 768}, locale="tr-TR", has_touch=True)
    dokun.route("**/*", yonlendir)
    sayfa = dokun.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
    ac()
    kutu = sayfa.locator(".tahta").bounding_box()
    X, Y = kutu["x"], kutu["y"]
    arac("Zihin haritası — M")
    sayfa.mouse.move(X + 300, Y + 260, steps=3)
    sayfa.mouse.move(X + 320, Y + 280, steps=3)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(500)
    arac("Seçim — V")
    sayfa.mouse.click(X + 700, Y + 600)
    sayfa.wait_for_timeout(300)
    dugum("Ana konu").tap()
    sayfa.wait_for_timeout(400)
    if hizli("alt").count():
        hizli("alt").tap()
        yaz_bitir("Dokun")
        kayit_bekle()
    a = agac()
    adim("dokunmayla_eklenir", a == ["Ana konu", [["Dokun", []]]], json.dumps(a, ensure_ascii=False))
    sayfa.screenshot(path=str(CIKTI / "3-tablet.png"))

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
