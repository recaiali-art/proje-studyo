#!/usr/bin/env python3
"""F4: zihin haritası dalını boş yere yapıştırma (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/yapistir_test.py app/dist [cikti-klasoru]

Seçim yokken kopyalanmış bir dal yapıştırılınca Plait onu yeni bir zihin haritasının kökü yapar;
dal boşsa köke Çince "思维导图" yazıyordu. Düzeltme (DrawnixTahta.tsx) yeni kökün metnini korur,
boş dalda Türkçe varsayılanı ("Ana konu") yazar. Bu test:
  boş dal boş yere yapıştırılır: yeni harita, kök "Ana konu", Çince metin yok;
  yapıştırılan kutu seçili gelir, Delete ile silinir, Geri al ile döner;
  başlıklı ve alt düğümlü dal yapıştırılınca kök kendi başlığını ve alt düğümünü korur, kimlikler yeni;
  bir dal seçiliyken yapıştırınca Plait'in davranışı sürer (alt düğüm olur);
  kaynak dal ve ilk harita değişmez, yenilemede kayıt doğrudur.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "yapistir-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4341
ADRES = f"http://127.0.0.1:{PORT}/"
# CI'da Playwright'ın kendi Chromium'u kullanılır; başka ortamda yol PS_CHROMIUM ile verilebilir.
CHROMIUM = os.environ.get("PS_CHROMIUM") or None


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

# Açık tahtanın zihin haritaları, kayıttan: her kök için {id, metin, toplam: alt düğüm sayısı, dallar: [[kimlik, metin, alt dal sayısı, ilk alt kimlik]]}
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
      const say = (e) => e.children.reduce((t, c) => t + 1 + say(c), 0);
      coz((pano?.icerik.children ?? []).filter((e) => e.type === 'mind').map((k) => ({
        id: k.id,
        toplam: say(k),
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
    tarayici = p.chromium.launch(executable_path=CHROMIUM)
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    # Plait panoyu navigator.clipboard ile okur/yazar.
    baglam.grant_permissions(["clipboard-read", "clipboard-write"], origin=ADRES.rstrip("/"))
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

    def bos_yere_tikla(x=900, y=520):
        arac("Seçim — V")
        sayfa.mouse.click(X + x, Y + y)
        sayfa.wait_for_timeout(300)

    def kopyala():
        sayfa.keyboard.press("Control+c")
        sayfa.wait_for_timeout(400)

    def bos_yere_yapistir(x, y):
        bos_yere_tikla(x, y)
        sayfa.keyboard.press("Control+v")
        kayit_bekle()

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

    # 1) Boş dal (Escape sonrası seçili) kopyalanır, boş yere yapıştırılır.
    kopyala()
    bos_yere_yapistir(700, 500)
    sonra = haritalar()
    metinler = gorunen_metinler()
    yeni = sonra[1] if len(sonra) == 2 else {}
    adim(
        "bos_dal_yeni_harita_turkce",
        len(once) == 1 and len(sonra) == 2 and sonra[0] == once[0] and yeni.get("metin") == "Ana konu"
        and yeni.get("dallar") == [],
        json.dumps(sonra, ensure_ascii=False),
    )
    adim("cince_metin_yok", not any("思维" in m or "中心" in m for m in metinler), json.dumps(metinler, ensure_ascii=False))
    sayfa.screenshot(path=str(CIKTI / "1-bos-dal-yapistirildi.png"))

    # 2) Yapıştırılan kutu seçili gelir; Delete ile silinir, Geri al ile döner, yeniden Geri al ile gider.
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
        "yapistirilan_silinir_geri_alinir",
        silindi == once and len(geri) == 2 and geri[1]["metin"] == "Ana konu" and ilk_hal == once,
        f"silindi={len(silindi)} geri={len(geri)} ilk={ilk_hal == once}",
    )

    # 3) Başlıklı, alt düğümlü dal: kök kendi başlığını ve alt düğümünü korur.
    bos_yere_tikla()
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
    kopyala()
    kaynak = haritalar()
    bos_yere_yapistir(700, 560)
    ac()
    h = haritalar()
    yeni = h[1] if len(h) == 2 else {}
    kaynak_dal = next((d for d in kaynak[0]["dallar"] if d[1] == "Dal iki"), [""] * 4)
    adim(
        "baslikli_dal_basligini_korur",
        len(h) == 2 and h[0] == kaynak[0] and yeni["metin"] == "Dal iki" and len(yeni["dallar"]) == 1
        and yeni["dallar"][0][1] == "Alt" and yeni["id"] != kaynak_dal[0] and yeni["dallar"][0][0] != kaynak_dal[3],
        json.dumps(h, ensure_ascii=False),
    )
    sayfa.screenshot(path=str(CIKTI / "2-baslikli-dal.png"))

    # 4) Bir dal seçiliyken yapıştırınca Plait'in davranışı sürer: dal, seçilinin alt düğümü olur.
    arac("Seçim — V")
    sayfa.locator(".ps-tahta .plait-text-container", has_text="Alt").first.click()
    sayfa.wait_for_timeout(200)
    sayfa.keyboard.press("Control+v")
    kayit_bekle()
    h2 = haritalar()
    # Seçilen "Alt" düğümü (hangi haritada olursa) "Dal iki" + "Alt" kazanır; yeni harita açılmaz.
    adim(
        "secili_dala_yapistirma_alt_dugum",
        len(h2) == 2 and sum(k["toplam"] for k in h2) == sum(k["toplam"] for k in h) + 2,
        json.dumps(h2, ensure_ascii=False),
    )
    metinler = gorunen_metinler()
    adim("sonda_cince_metin_yok", not any("思维" in m or "中心" in m for m in metinler), json.dumps(metinler, ensure_ascii=False))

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
