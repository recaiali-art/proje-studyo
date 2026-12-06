#!/usr/bin/env python3
"""F4-T06: tahta öğesini (zihin haritası düğümü) nota bağlama (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/notbagi_test.py app/dist [cikti-klasoru]

Seçili düğümden yeni not oluşturulur ve bağlanır, başka düğüm var olan nota bağlanır;
bağ yenilemede korunur. "Notu aç" notu açar, notun kartındaki "Tahtada" bağlantısı
tahtaya dönüp öğeyi seçer. Düğüm silinince bağ gider, Ctrl+Z ile geri gelir;
"Bağı kaldır" da geri alınabilir. Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

KOK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "notbagi-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4331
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


# Açık tahtadaki not bağları: {düğüm metni: not kimliği}; ayrıca notlar {kimlik: başlık}.
DURUM_OKU = """() => new Promise((coz, reddet) => {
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
      const metin = (d) => JSON.stringify(d ?? '').match(/"text":"([^"]*)"/g)?.map((m) => JSON.parse(m.slice(7))).join(' ') ?? '';
      const baglar = {};
      const gez = (l) => (l ?? []).forEach((e) => { baglar[metin(e.data ?? e.text)] = e.paftaNot ?? null; gez(e.children); });
      gez(pano?.icerik.children);
      coz({ baglar, notlar: Object.fromEntries(n.result.map((k) => [k.id, k.baslik])) });
    };
  };
})"""

# Dosya Sistemi API'si kapatılır: Drawnix indirme / dosya seçici yedeğine düşer (Windows'ta kaydetme penceresi açılır).
DOSYA_API_KAPAT = "delete window.showSaveFilePicker; delete window.showOpenFilePicker; delete window.showDirectoryPicker;"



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
    baglam.add_init_script(DOSYA_API_KAPAT)
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    def kayit_bekle():
        sayfa.wait_for_timeout(500)
        sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)

    def ac(adres=ADRES):
        sayfa.goto(adres, wait_until="load")
        sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
        sayfa.wait_for_timeout(300)

    def durum():
        return sayfa.evaluate(DURUM_OKU)

    def arac(ad):
        sayfa.locator(f'.ps-tahta [aria-label="{ad}"]').first.click(force=True)
        sayfa.wait_for_timeout(200)

    def dugum(ad):
        return sayfa.locator(".ps-tahta .plait-text-container", has_text=ad).last

    def sec(ad):
        arac("Seçim — V")
        dugum(ad).click()
        sayfa.wait_for_timeout(300)

    seridi = sayfa.locator(".not-bagi")
    pencere = sayfa.locator("dialog.pencere-kutu[open]")

    ac()
    kutu = sayfa.locator(".tahta").bounding_box()
    X, Y = kutu["x"], kutu["y"]

    # Zihin haritası: Ana konu → Dal bir
    arac("Zihin haritası — M")
    sayfa.mouse.move(X + 650, Y + 180, steps=3)
    sayfa.mouse.move(X + 700, Y + 200, steps=5)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(500)
    kayit_bekle()
    sec("Ana konu")
    sayfa.keyboard.press("Tab")
    sayfa.wait_for_timeout(300)
    sayfa.keyboard.type("Dal bir")
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_timeout(200)
    kayit_bekle()

    # 1. Seçili düğümden yeni not
    sec("Dal bir")
    serit_var = seridi.is_visible() and "Nota bağla" in seridi.inner_text()
    seridi.get_by_role("button", name="Nota bağla…").click()
    pencere.wait_for(timeout=5000)
    pencere.locator("button.yeni").click()
    sayfa.wait_for_timeout(300)
    kayit_bekle()
    d = durum()
    not_id = d["baglar"].get("Dal bir")
    adim(
        "yeni_not_ve_bag",
        serit_var and not_id and d["notlar"].get(not_id) == "Dal bir" and "Not: Dal bir" in seridi.inner_text()
        and pencere.count() == 0,
        json.dumps(d, ensure_ascii=False),
    )

    # 2. Başka düğümü var olan nota bağla (aramayla)
    sec("Ana konu")
    seridi.get_by_role("button", name="Nota bağla…").click()
    pencere.wait_for(timeout=5000)
    pencere.get_by_role("searchbox").fill("dal")
    pencere.locator(f'button[data-not-id="{not_id}"]').click()
    sayfa.wait_for_timeout(300)
    kayit_bekle()
    d = durum()
    adim(
        "var_olan_nota_bag",
        d["baglar"].get("Ana konu") == not_id and len(d["notlar"]) == 1,
        json.dumps(d, ensure_ascii=False),
    )

    # 3. Yenilemede korunur, şerit notun başlığını gösterir
    ac()
    sec("Dal bir")
    adim("yenilemede_korunur", durum()["baglar"].get("Dal bir") == not_id and "Not: Dal bir" in seridi.inner_text(), seridi.inner_text())
    sayfa.screenshot(path=str(CIKTI / "1-tahtada-not-seridi.png"))

    # 4. Notu aç → not ekranı, düzenleme penceresi açık; kartta "Tahtada" bağlantıları
    seridi.get_by_role("link", name="Notu aç").click()
    sayfa.wait_for_selector(f'[data-not-id="{not_id}"]', timeout=10000)
    sayfa.wait_for_timeout(300)
    form_basligi = sayfa.locator("dialog[open] input[required]").input_value() if sayfa.locator("dialog[open] input[required]").count() else ""
    adres_dogru = sayfa.url.endswith(f"/notlar/{not_id}")
    sayfa.screenshot(path=str(CIKTI / "2-not-acildi.png"))
    sayfa.locator("dialog[open]").get_by_role("button", name="Vazgeç").click()
    kart = sayfa.locator(f'li.not-kart[data-not-id="{not_id}"]')
    tahtada = [t.strip() for t in kart.locator(".not-tahtada a").all_inner_texts()]
    adim(
        "notu_ac_ve_tahtada",
        adres_dogru and form_basligi == "Dal bir" and len(tahtada) == 2 and any("Dal bir" in t for t in tahtada),
        json.dumps({"form": form_basligi, "tahtada": tahtada}, ensure_ascii=False),
    )
    sayfa.screenshot(path=str(CIKTI / "3-not-karti.png"))

    # 5. "Tahtada" bağlantısı tahtayı açar ve öğeyi seçer
    kart.locator(".not-tahtada a", has_text="Dal bir").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    seridi.wait_for(timeout=5000)
    adim("tahtada_ogeyi_secer", "/o/" in sayfa.url and "Not: Dal bir" in seridi.inner_text(), sayfa.url.split("#")[-1])

    # 6. Düğüm silinince bağ gider, geri alınınca döner.
    # Fare silmeden önce düğümden çekilir: Drawnix'in zihin haritası, üzerindeyken silinen
    # düğümden fare ayrılınca konsola "can not resolve element g" yazar (bağdan bağımsız, zararsız).
    sec("Dal bir")
    sayfa.mouse.move(X + 850, Y + 470, steps=3)
    sayfa.keyboard.press("Delete")
    kayit_bekle()
    silindi = durum()["baglar"]
    sayfa.keyboard.press("Control+z")
    kayit_bekle()
    geri = durum()["baglar"]
    adim(
        "sil_ve_geri_al",
        "Dal bir" not in silindi and geri.get("Dal bir") == not_id,
        json.dumps([silindi, geri], ensure_ascii=False),
    )

    # 7. Bağı kaldır, Ctrl+Z ile geri gelir
    sec("Ana konu")
    seridi.get_by_role("button", name="Bağı kaldır").click()
    kayit_bekle()
    kaldirildi = durum()["baglar"].get("Ana konu")
    serit_bos = "Nota bağla" in seridi.inner_text()
    sec("Ana konu")
    sayfa.keyboard.press("Control+z")
    kayit_bekle()
    adim(
        "bagi_kaldir_geri_al",
        kaldirildi is None and serit_bos and durum()["baglar"].get("Ana konu") == not_id,
        json.dumps({"kaldirildi": kaldirildi, "son": durum()["baglar"]}, ensure_ascii=False),
    )

    # Tablet dikey: şerit görünür, sayfa yatay taşmaz
    sec("Dal bir")
    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(400)
    sayfa.screenshot(path=str(CIKTI / "4-tablet-dikey.png"))
    adim(
        "tablet_dikey",
        seridi.is_visible() and not sayfa.evaluate("document.documentElement.scrollWidth > window.innerWidth"),
    )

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
