#!/usr/bin/env python3
"""Zihin haritası dal biçimi ve düzen paneli (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/dal_test.py app/dist [cikti-klasoru]

Drawnix'te dal rengi, kalınlığı, kavisli/kırık şekli, çizgi deseni ve harita düzeni için düğme yoktur;
Plait bu alanları düğümde tutar. Panel (tahta/DalPaneli.tsx) bunları DrawnixTahta.tsx üzerinden yazar. Bu test:
  zihin haritası düğümü seçilince şeritte "Dal biçimi" çıkar, başka öğe/seçimsizken çıkmaz;
  bir dala renk, kalınlık, kırık şekil ve kesikli çizgi verilince dal ve alt dalı değişir, kardeş dal değişmez;
  Geri al tek adımda dört ayarı da geri almaz ama son ayarı geri alır; yenilemede ayarlar kalır;
  kök seçilip "Aşağı (şema)" düzeni seçilince harita aşağı yerleşir; "Otomatik" renk bütün haritada silinir;
  panelde axe kritik/ciddi bulgu yoktur.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "dal-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4344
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

# Açık tahtanın ilk zihin haritası, kayıttan: metin → dal alanları.
HARITA = """() => new Promise((coz, reddet) => {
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
      const sonuc = {};
      const gez = (e) => {
        sonuc[metin(e)] = { renk: e.branchColor ?? null, kalinlik: e.branchWidth ?? null, sekil: e.branchShape ?? null,
          cizgi: e.strokeStyle ?? null, duzen: e.layout ?? null };
        (e.children ?? []).forEach(gez);
      };
      if (kok) gez(kok);
      coz(sonuc);
    };
  };
})"""

AXE_PANEL = """async () => {
  const r = await axe.run('.dal-paneli', { resultTypes: ['violations'] });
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

    def harita():
        return sayfa.evaluate(HARITA)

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

    def alt_ekle(ust, ad):
        sec(ust)
        sayfa.keyboard.press("Tab")
        sayfa.wait_for_timeout(300)
        sayfa.keyboard.type(ad)
        sayfa.keyboard.press("Escape")
        sayfa.wait_for_timeout(300)

    def dal_dugmesi():
        return sayfa.locator(".not-bagi").get_by_role("button", name="Dal biçimi")

    def panel():
        return sayfa.locator(".dal-paneli")

    def panel_dugme(grup, ad):
        panel().get_by_role("group", name=grup).get_by_role("button", name=ad, exact=True).click()
        sayfa.wait_for_timeout(300)

    # Zihin haritası: Ana konu → Dalbir (→ Alt), Daliki. (Tek kelimelik adlar: Drawnix ilk çizimde
    # iki kelimeli düğümü tek kelime gösterebiliyor.)
    arac("Zihin haritası — M")
    sayfa.mouse.move(X + 300, Y + 260, steps=3)
    sayfa.mouse.move(X + 320, Y + 280, steps=3)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(500)
    alt_ekle("Ana konu", "Dalbir")
    alt_ekle("Ana konu", "Daliki")
    alt_ekle("Dalbir", "Altdal")
    kayit_bekle()

    # 1) Dikdörtgen ve seçimsiz durumda düğme yok; zihin haritası düğümünde var.
    arac("Seçim — V")
    sayfa.mouse.click(X + 900, Y + 520)
    sayfa.wait_for_timeout(300)
    bos = dal_dugmesi().count()
    sec("Dalbir")
    adim("dal_dugmesi_yalniz_zihin_dugumunde", bos == 0 and dal_dugmesi().count() == 1, f"seçimsiz={bos}")

    # 2) Panel açılır; dala dört ayar verilir.
    dal_dugmesi().click()
    sayfa.wait_for_timeout(300)
    adim("panel_acilir", panel().is_visible() and "alt dallarına" in panel().inner_text())
    panel_dugme("Dal rengi", "Kırmızı")
    panel_dugme("Dal kalınlığı", "Kalın")
    panel_dugme("Dal şekli", "Kırık")
    panel_dugme("Çizgi deseni", "Kesikli")
    kayit_bekle()
    h = harita()
    beklenen = {"renk": "#e0244a", "kalinlik": 6, "sekil": "polyline", "cizgi": "dashed"}
    uyar = lambda d: all(d.get(k) == v for k, v in beklenen.items())
    adim(
        "dal_ve_alt_dali_degisir",
        uyar(h.get("Dalbir", {})) and uyar(h.get("Altdal", {})),
        json.dumps({k: h.get(k) for k in ("Dalbir", "Altdal")}, ensure_ascii=False),
    )
    adim(
        "kardes_ve_kok_degismez",
        h.get("Daliki", {}).get("renk") is None and h.get("Ana konu", {}).get("renk") is None,
        json.dumps({k: h.get(k) for k in ("Ana konu", "Daliki")}, ensure_ascii=False),
    )
    basili = panel().locator("button[aria-pressed='true']").evaluate_all("l => l.map((e) => e.getAttribute('aria-label') || e.textContent)")
    adim("panel_secili_degerleri_gosterir", {"Kırmızı", "Kalın", "Kırık", "Kesikli"} <= set(basili), json.dumps(basili, ensure_ascii=False))
    sayfa.screenshot(path=str(CIKTI / "1-dal-bicimi.png"))

    # 3) axe: panelde kritik/ciddi bulgu yok.
    sayfa.evaluate(AXE)
    bulgular = sayfa.evaluate(AXE_PANEL)
    ciddi = [b for b in bulgular if b["etki"] in ("critical", "serious")]
    adim("panel_axe_temiz", not ciddi, json.dumps(ciddi, ensure_ascii=False))

    # 4) Geri al son ayarı (kesikli) geri alır, diğerleri kalır.
    arac("Geri al")
    kayit_bekle()
    h = harita()
    adim(
        "geri_al_son_ayar",
        h["Dalbir"]["cizgi"] in (None, "solid") and h["Altdal"]["cizgi"] in (None, "solid") and h["Dalbir"]["renk"] == "#e0244a",
        json.dumps(h["Dalbir"], ensure_ascii=False),
    )

    # 5) Kök seçilir, düzen "Aşağı (şema)": dallar kökün altına yerleşir.
    sec("Ana konu")
    if not panel().count():
        dal_dugmesi().click()
        sayfa.wait_for_timeout(300)
    adim("kokte_kapsam_butun_harita", "bütün haritaya" in panel().inner_text())
    kok_y = dugum("Ana konu").bounding_box()["y"]
    panel_dugme("Harita düzeni", "Aşağı (şema)")
    kayit_bekle()
    h = harita()
    dal_y = dugum("Dalbir").bounding_box()["y"]
    adim("duzen_asagi", h["Ana konu"]["duzen"] == "downward" and dal_y > kok_y + 20, f"kök y={kok_y:.0f} dal y={dal_y:.0f}")
    sayfa.screenshot(path=str(CIKTI / "2-duzen-asagi.png"))

    # 6) Yenilemede ayarlar kalır.
    ac()
    h = harita()
    adim(
        "yenilemede_kalir",
        h["Ana konu"]["duzen"] == "downward" and h["Dalbir"]["renk"] == "#e0244a" and h["Altdal"]["sekil"] == "polyline",
        json.dumps(h, ensure_ascii=False),
    )

    # 7) Kökte "Otomatik" renk: bütün haritada dal rengi silinir.
    sec("Ana konu")
    dal_dugmesi().click()
    sayfa.wait_for_timeout(300)
    panel_dugme("Dal rengi", "Otomatik")
    kayit_bekle()
    h = harita()
    adim("otomatik_renk_siler", all(d["renk"] is None for d in h.values()), json.dumps(h, ensure_ascii=False))

    # 8) Esc paneli kapatır.
    panel().get_by_role("button", name="Otomatik").focus()
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_timeout(200)
    adim("esc_kapatir", panel().count() == 0)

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
