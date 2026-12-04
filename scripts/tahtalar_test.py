#!/usr/bin/env python3
"""F4: proje başına çoklu tahtanın gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/tahtalar_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
İkinci tahta açılır, iki tahtaya farklı sayıda öğe eklenir; aralarında geçince
içerikler ayrı kalır (F4-T05). Sayfa yenilenince son açılan tahta açılır.
Tahta yeniden adlandırılır (açık tahtanın kaydı çakışmaz), açık olmayan tahta
çöpe atılır, geri alınır ve kalıcı silinir. Masaüstü ve tablet dikey ekran görüntüleri yazılır.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "tahtalar-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4328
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

# İlk projenin tahtaları: [[ad, öğe sayısı, çöpte]] (oluşturma sırasıyla)
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['panolar']);
    const t = tx.objectStore('panolar').getAll();
    tx.oncomplete = () => {
      db.close();
      coz(t.result.sort((a, b) => a.olusturma.localeCompare(b.olusturma)).map((x) => [x.ad, x.icerik.children.length, !!x.copte]));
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


def kart(sayfa, ad):
    return sayfa.locator(".proje-kart").filter(has=sayfa.locator("h2", has_text=ad))


def listeye_git(sayfa):
    sayfa.get_by_role("link", name="Projeler", exact=True).click()
    sayfa.wait_for_selector(".projeler")


def proje_olustur(sayfa, ad, etiketler=""):
    listeye_git(sayfa)
    sayfa.get_by_role("button", name="+ Yeni proje").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Ad").fill(ad)
    kutu.get_by_label("Etiketler").fill(etiketler)
    kutu.get_by_role("button", name="Oluştur ve aç").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)


def oge_ekle(sayfa):
    """Zihin haritası aracıyla (kısayol M) tahtaya bir öğe ekler; kaydı beklemez."""
    kutu = sayfa.locator(".tahta").bounding_box()
    sayfa.mouse.click(kutu["x"] + 300, kutu["y"] + 250)
    sayfa.keyboard.press("m")
    sayfa.mouse.move(kutu["x"] + 600, kutu["y"] + 350, steps=5)
    sayfa.mouse.down()
    sayfa.mouse.up()


def kayit_bekle(sayfa):
    sayfa.wait_for_timeout(300)
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)


def sekmeler(sayfa):
    return sayfa.locator(".tahta-sekme-listesi .tahta-sekme").all_inner_texts()


def secili(sayfa):
    return sayfa.locator(".tahta-sekme.secili").inner_text()


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    adim("tek_tahta_sekmesi", sekmeler(sayfa) == ["Tahta"] and secili(sayfa) == "Tahta", str(sekmeler(sayfa)))

    # Birinci tahtaya bir öğe
    oge_ekle(sayfa)
    kayit_bekle(sayfa)

    # İkinci tahta: iki öğe
    sayfa.get_by_role("button", name="Yeni tahta").click()
    sayfa.wait_for_function("() => document.querySelector('.tahta-sekme.secili')?.textContent === 'Tahta 2'")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    adres_t = "/t/" in sayfa.url
    oge_ekle(sayfa)
    kayit_bekle(sayfa)
    oge_ekle(sayfa)
    kayit_bekle(sayfa)
    durum = sayfa.evaluate(DURUM_OKU)
    adim("iki_tahta_ayri", adres_t and durum == [["Tahta", 1, False], ["Tahta 2", 2, False]], json.dumps(durum, ensure_ascii=False))
    sayfa.screenshot(path=str(CIKTI / "1-tahtalar-masaustu.png"))

    # Geçiş: birinci tahtaya dön, sonra yenile (ikinci açık kalmalı)
    sayfa.locator(".tahta-sekme", has_text=re.compile("^Tahta$")).click()
    sayfa.wait_for_function("() => document.querySelector('.tahta-sekme.secili')?.textContent === 'Tahta'")
    kayit_bekle(sayfa)
    sayfa.locator(".tahta-sekme", has_text="Tahta 2").click()
    kayit_bekle(sayfa)
    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    durum = sayfa.evaluate(DURUM_OKU)
    adim("gecis_ve_son_tahta", secili(sayfa) == "Tahta 2" and durum == [["Tahta", 1, False], ["Tahta 2", 2, False]], secili(sayfa))

    # Açık tahtayı yeniden adlandır; ardından çiz, çakışma olmamalı
    sayfa.get_by_role("button", name=re.compile("^Tahtalar")).click()
    kutu = sayfa.locator("dialog[open]")
    kutu.locator('[data-tahta="Tahta 2"]').get_by_role("button", name="Yeniden adlandır").click()
    ad = sayfa.locator("dialog[open]").last
    ad.get_by_label("Ad").fill("Akış şeması")
    ad.get_by_role("button", name="Kaydet").click()
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "2-tahtalar-yonetim.png"))
    acik_cop = kutu.locator('[data-tahta="Akış şeması"]').get_by_role("button", name="Çöpe at").is_disabled()
    kutu.get_by_role("button", name="Kapat").click()
    oge_ekle(sayfa)
    kayit_bekle(sayfa)
    durum = sayfa.evaluate(DURUM_OKU)
    cakisma = sayfa.locator('[data-uyari="cakisma"]').count()
    adim(
        "yeniden_adlandir_cakisma_yok",
        sekmeler(sayfa) == ["Tahta", "Akış şeması"] and durum[1] == ["Akış şeması", 3, False] and cakisma == 0 and acik_cop,
        json.dumps(durum, ensure_ascii=False),
    )

    # Açık olmayan tahtayı çöpe at, geri al, yeniden at ve kalıcı sil
    sayfa.get_by_role("button", name=re.compile("^Tahtalar")).click()
    kutu = sayfa.locator("dialog[open]")
    kutu.locator('[data-tahta="Tahta"]').get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    gizli = sekmeler(sayfa) == ["Akış şeması"]
    kutu.locator("[data-copte]").get_by_role("button", name="Geri al").click()
    sayfa.wait_for_timeout(300)
    geri = sekmeler(sayfa) == ["Tahta", "Akış şeması"]
    kutu.locator('[data-tahta="Tahta"]').get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    kutu.locator("[data-copte]").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").last.get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(400)
    durum = sayfa.evaluate(DURUM_OKU)
    kutu.get_by_role("button", name="Kapat").click()
    adim("cop_ve_kalici_sil", gizli and geri and durum == [["Akış şeması", 3, False]], json.dumps(durum, ensure_ascii=False))

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(400)
    sayfa.screenshot(path=str(CIKTI / "3-tahtalar-tablet-dikey.png"))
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
