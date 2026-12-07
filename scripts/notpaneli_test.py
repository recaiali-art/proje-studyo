#!/usr/bin/env python3
"""Tahtada yan Not paneli ve notlu düğüm simgesi (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/notpaneli_test.py app/dist [cikti-klasoru]

Nota bağlı düğümün köşesinde not simgesi çıkar (tahta/NotSimgeleri.tsx); şeritteki "Notu göster" ya da
simge sağdaki Not panelini açar (tahta/NotPaneli.tsx). Bu test:
  bağlı düğümde simge görünür, bağsız düğümde görünmez; yenilemede kalır;
  panel notu Markdown olarak gösterir; panelde düzenlenip kaydedilen not kayda ve şeride yansır;
  panelde yazarken tahta kısayolları çalışmaz (düğüm metni ve sayısı değişmez);
  başka yerde değişen notu kaydetmek çakışma uyarısı verir, yazılmaz;
  seçimsizken simgeye dokununca düğüm seçilir ve panel açılır; Esc paneli kapatır; panelde axe temiz.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "notpaneli-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4346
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

# Kayıttan: notlar (kimlik → {başlık, gövde, rev}) ve tahtadaki bağlar (düğüm metni → not kimliği), düğüm sayısı.
DURUM = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['panolar', 'notlar']);
    const t = tx.objectStore('panolar').getAll();
    const n = tx.objectStore('notlar').getAll();
    tx.oncomplete = () => {
      db.close();
      const id = document.querySelector('[data-pano]')?.getAttribute('data-pano');
      const pano = t.result.find((p) => p.id === id);
      const metin = (e) => (e.data?.topic?.children ?? []).map((c) => c.text ?? '').join('');
      const baglar = {};
      let sayi = 0;
      const gez = (e) => { sayi++; if (e.paftaNot) baglar[metin(e)] = e.paftaNot; (e.children ?? []).forEach(gez); };
      (pano?.icerik.children ?? []).forEach(gez);
      const notlar = {};
      for (const x of n.result) notlar[x.id] = { baslik: x.baslik, govde: x.govde, rev: x.rev };
      coz({ baglar, notlar, sayi, metinler: Object.keys(baglar) });
    };
  };
})"""

# Notu panelin dışında değiştirir (başka sekme gibi): rev bir artar.
DISARIDAN = """(id) => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['notlar'], 'readwrite');
    const d = tx.objectStore('notlar');
    const g = d.get(id);
    g.onsuccess = () => { const x = g.result; x.govde = 'Başka sekme'; x.rev += 1; d.put(x); };
    tx.oncomplete = () => { db.close(); coz(true); };
    tx.onerror = () => reddet(tx.error);
  };
})"""

AXE_PANEL = """async () => {
  const r = await axe.run('.not-paneli', { resultTypes: ['violations'] });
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

    def durum():
        return sayfa.evaluate(DURUM)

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

    def bos_yere_tikla():
        arac("Seçim — V")
        sayfa.mouse.click(X + 300, Y + 520)
        sayfa.wait_for_timeout(300)

    seridi = sayfa.locator(".not-bagi")
    pencere = sayfa.locator("dialog.pencere-kutu[open]")
    panel = sayfa.locator(".not-paneli")
    simge = sayfa.locator(".not-simgesi")

    # Zihin haritası: Ana konu → Bir, Iki.
    arac("Zihin haritası — M")
    sayfa.mouse.move(X + 300, Y + 260, steps=3)
    sayfa.mouse.move(X + 320, Y + 280, steps=3)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(500)
    for ad in ("Bir", "Iki"):
        sec("Ana konu")
        sayfa.keyboard.press("Tab")
        sayfa.wait_for_timeout(300)
        sayfa.keyboard.type(ad)
        sayfa.keyboard.press("Escape")
        sayfa.wait_for_timeout(300)
    kayit_bekle()

    # 1) "Bir" yeni nota bağlanır; köşesinde simge çıkar, başka düğümde yok.
    sec("Bir")
    seridi.get_by_role("button", name="Nota bağla…").click()
    pencere.wait_for(timeout=5000)
    pencere.locator("button.yeni").click()
    sayfa.wait_for_timeout(300)
    kayit_bekle()
    d = durum()
    not_id = d["baglar"].get("Bir")
    sayfa.wait_for_timeout(200)
    b = dugum("Bir").bounding_box()
    s = simge.first.bounding_box() if simge.count() == 1 else None
    adim(
        "simge_bagli_dugumde",
        bool(not_id) and s is not None and abs(s["x"] - (b["x"] + b["width"])) < 40 and abs(s["y"] - b["y"]) < 40,
        f"simge={s} düğüm={b} sayı={simge.count()}",
    )

    # 2) "Notu göster" paneli açar; boş not.
    seridi.get_by_role("button", name="Notu göster").click()
    sayfa.wait_for_timeout(400)
    adim("panel_acilir", panel.is_visible() and "Bir" in panel.inner_text() and "Not metni boş" in panel.inner_text(), panel.inner_text() if panel.count() else "")

    # 3) Panelde düzenle: yazarken tahta kısayolları çalışmaz; kaydedilince kayıt ve şerit güncellenir.
    once = durum()
    panel.get_by_role("button", name="Düzenle").click()
    sayfa.wait_for_timeout(300)
    baslik = panel.get_by_label("Başlık")
    baslik.fill("")
    baslik.type("Bir notu")
    metin = panel.locator("textarea")
    metin.click()
    sayfa.keyboard.type("# Plan\n**kalın** iş ve mv tuşları")
    sayfa.keyboard.press("Enter")
    sayfa.keyboard.press("Tab")
    sayfa.keyboard.press("Delete")
    sonra = durum()
    sayfa.screenshot(path=str(CIKTI / "0-yazarken.png"))
    adim(
        "yazarken_tahta_degismez",
        sonra["sayi"] == once["sayi"] and dugum("Bir").count() == 1 and dugum("Iki").count() == 1,
        f"önce={once['sayi']} sonra={sonra['sayi']}",
    )
    panel.get_by_role("button", name="Kaydet").click()
    sayfa.wait_for_timeout(500)
    d = durum()
    n = d["notlar"].get(not_id, {})
    adim(
        "kaydedilir_ve_gosterilir",
        n.get("baslik") == "Bir notu" and n.get("govde", "").startswith("# Plan\n**kalın** iş")
        and panel.locator(".not-paneli-govde h3", has_text="Plan").count() == 1 and panel.locator("strong", has_text="kalın").count() == 1
        and "Not: Bir notu" in seridi.inner_text(),
        json.dumps(n, ensure_ascii=False) + " | " + seridi.inner_text(),
    )
    sayfa.screenshot(path=str(CIKTI / "1-not-paneli.png"))

    # 4) axe: panelde kritik/ciddi bulgu yok.
    sayfa.evaluate(AXE)
    bulgular = sayfa.evaluate(AXE_PANEL)
    ciddi = [x for x in bulgular if x["etki"] in ("critical", "serious")]
    adim("panel_axe_temiz", not ciddi, json.dumps(ciddi, ensure_ascii=False))

    # 5) Not başka yerde değişirse kaydetmek çakışma uyarısı verir, yazılmaz.
    panel.get_by_role("button", name="Düzenle").click()
    sayfa.wait_for_timeout(200)
    panel.locator("textarea").fill("Benim sürümüm")
    sayfa.evaluate(DISARIDAN, not_id)
    panel.get_by_role("button", name="Kaydet").click()
    sayfa.wait_for_timeout(400)
    d = durum()
    adim(
        "cakisma_uyarisi",
        panel.get_by_role("alert").count() == 1 and "başka bir sekmede" in panel.get_by_role("alert").inner_text()
        and d["notlar"][not_id]["govde"] == "Başka sekme",
        panel.inner_text(),
    )
    panel.get_by_role("button", name="Vazgeç").click()
    sayfa.wait_for_timeout(200)

    # 6) Esc paneli kapatır.
    panel.get_by_role("button", name="Düzenle").focus()
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_timeout(200)
    adim("esc_kapatir", panel.count() == 0)

    # 7) Yenilemede simge kalır; seçimsizken simgeye tıklayınca düğüm seçilir, panel açılır.
    ac()
    bos_yere_tikla()
    simge.first.wait_for(timeout=5000)
    simge.first.click()
    sayfa.wait_for_timeout(400)
    adim(
        "simge_paneli_acar",
        panel.is_visible() and "Başka sekme" in panel.inner_text() and "Not: Bir notu" in seridi.inner_text(),
        (panel.inner_text() if panel.count() else "panel yok") + " | " + (seridi.inner_text() if seridi.count() else ""),
    )

    # 8) Bağsız düğüm seçilince panel kapanır; bağ kaldırılınca simge kaybolur.
    sec("Iki")
    kapali = panel.count() == 0
    sec("Bir")
    seridi.get_by_role("button", name="Bağı kaldır").click()
    kayit_bekle()
    adim("bag_kalkinca_simge_gider", kapali and simge.count() == 0, f"panel kapalı={kapali} simge={simge.count()}")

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
