#!/usr/bin/env python3
"""F5: fikir ve notların gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/notlar_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
Tahtadan Notlar'a hızlı geçişte tahta kaydı korunur; fikir ve not eklenir
(satır sonları korunur), Fikir/Not filtresi ve arama (metin + etiket)
çalışır, fikir nota çevrilir, çöpe atılır / geri alınır, kalıcı silmede
vazgeçilir ve silinir, notlar projeye göre ayrılır, yeniden yüklemede durur.
Masaüstü, düzenleme penceresi ve tablet dikey ekran görüntüleri yazılır.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "notlar-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4322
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

# Projeye göre notlar ve tahta öğeleri: {projeAdi: {"notlar": [[baslik, tur, copte]], "oge": n}}
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['projeler', 'panolar', 'notlar']);
    const p = tx.objectStore('projeler').getAll();
    const t = tx.objectStore('panolar').getAll();
    const n = tx.objectStore('notlar').getAll();
    tx.oncomplete = () => {
      db.close();
      const sonuc = {};
      for (const proje of p.result) {
        sonuc[proje.ad] = {
          notlar: n.result.filter((x) => x.projeId === proje.id).map((x) => [x.baslik, x.tur, !!x.copte]).sort(),
          oge: t.result.filter((x) => x.projeId === proje.id).reduce((s, x) => s + x.icerik.children.length, 0),
        };
      }
      coz(sonuc);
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


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    sayfa.wait_for_timeout(500)

    # Tahtaya öğe ekleyip kayıt beklemeden Notlar'a geç: öğe kaybolmamalı.
    oge_ekle(sayfa)
    sayfa.get_by_role("link", name="Notlar", exact=True).click()
    sayfa.wait_for_selector(".notlar")
    sayfa.wait_for_timeout(800)
    durum = sayfa.evaluate(DURUM_OKU)
    adim("tahtadan_gecerken_kayit_korundu", durum["İlk proje"]["oge"] == 1, json.dumps(durum, ensure_ascii=False))
    adim("bos_durum", "Henüz" in sayfa.locator(".bos-durum").inner_text(), sayfa.locator(".bos-durum").inner_text())
    adim("adres_notlar", sayfa.url.endswith("/notlar"), sayfa.url.split("#")[-1])

    def yeni(baslik, govde="", etiket="", tur=None):
        sayfa.get_by_role("button", name=re.compile(r"^\+ Yeni")).click()
        kutu = sayfa.locator("dialog[open]")
        if tur:
            kutu.get_by_role("radio", name=tur).click()
        kutu.get_by_label("Başlık").fill(baslik)
        kutu.get_by_label("Metin").fill(govde)
        kutu.get_by_label("Etiketler").fill(etiket)
        kutu.get_by_role("button", name="Kaydet").click()
        sayfa.locator("dialog[open]").wait_for(state="detached")

    def not_kart(baslik):
        return sayfa.locator(".not-kart").filter(has=sayfa.locator("h2", has_text=baslik))

    yeni("Çorba menüsü", "Mercimek\nEzogelin\nYayla", "menü, yemek")
    yeni("Renk paleti", "Ana renk sıcak turuncu", "tasarım", tur="Not")
    yeni("Bildirim sesi")
    durum = sayfa.evaluate(DURUM_OKU)
    adim(
        "uc_kayit_eklendi",
        durum["İlk proje"]["notlar"]
        == [["Bildirim sesi", "fikir", False], ["Renk paleti", "not", False], ["Çorba menüsü", "fikir", False]],
        json.dumps(durum["İlk proje"]["notlar"], ensure_ascii=False),
    )
    govde = not_kart("Çorba").locator(".not-govde").inner_text()
    adim("satir_sonlari_korundu", govde == "Mercimek\nEzogelin\nYayla", repr(govde))
    sayfa.screenshot(path=str(CIKTI / "1-notlar-masaustu.png"))

    # Filtre ve arama
    sayfa.get_by_role("button", name=re.compile("^Notlar")).click()
    sadece_not = sayfa.locator(".not-kart h2").all_inner_texts()
    sayfa.get_by_role("button", name=re.compile("^Tümü")).click()
    arama = sayfa.get_by_label("Fikir ve notlarda ara")
    arama.fill("EZOGELİN")
    metinde = sayfa.locator(".not-kart h2").all_inner_texts()
    arama.fill("tasarım")
    etikette = sayfa.locator(".not-kart h2").all_inner_texts()
    arama.fill("")
    adim("filtre_not", sadece_not == ["Renk paleti"], str(sadece_not))
    adim("arama_metin_etiket", metinde == ["Çorba menüsü"] and etikette == ["Renk paleti"], f"{metinde} {etikette}")

    # Düzenle: fikri nota çevir ve yeniden adlandır
    not_kart("Bildirim").get_by_role("button", name="Düzenle").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_role("radio", name="Not").click()
    kutu.get_by_label("Başlık").fill("Bildirim sesi seçimi")
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    durum = sayfa.evaluate(DURUM_OKU)
    adim("duzenle_nota_cevir", ["Bildirim sesi seçimi", "not", False] in durum["İlk proje"]["notlar"])

    # Çöp: at, geri al, yeniden at, kalıcı silmeden vazgeç, sil
    not_kart("Renk").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    gorunur = not_kart("Renk").count()
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    copte = not_kart("Renk").count()
    not_kart("Renk").get_by_role("button", name="Geri al").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name=re.compile("^Tümü")).click()
    geri = not_kart("Renk").count()
    adim("cope_at_geri_al", gorunur == 0 and copte == 1 and geri == 1, f"{gorunur} {copte} {geri}")

    not_kart("Renk").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    not_kart("Renk").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Vazgeç").click()
    sayfa.wait_for_timeout(300)
    vazgec = ["Renk paleti", "not", True] in sayfa.evaluate(DURUM_OKU)["İlk proje"]["notlar"]
    not_kart("Renk").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(400)
    kalan = [n[0] for n in sayfa.evaluate(DURUM_OKU)["İlk proje"]["notlar"]]
    adim("kalici_sil", vazgec and kalan == ["Bildirim sesi seçimi", "Çorba menüsü"], str(kalan))

    # Başka projede notlar ayrı
    sayfa.get_by_role("link", name="Projeler", exact=True).click()
    sayfa.get_by_role("button", name="+ Yeni proje").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Ad").fill("İkinci proje")
    kutu.get_by_role("button", name="Oluştur ve aç").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sayfa.get_by_role("link", name="Notlar", exact=True).click()
    sayfa.wait_for_selector(".notlar")
    sayfa.wait_for_timeout(300)
    adim("proje_izolasyonu", sayfa.locator(".not-kart").count() == 0)

    # Yeniden yükle: adres korunur, kayıtlar durur
    sayfa.get_by_role("link", name="Projeler", exact=True).click()
    sayfa.locator(".proje-kart").filter(has=sayfa.locator("h2", has_text="İlk")).get_by_role("button", name="Aç").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sayfa.get_by_role("link", name="Notlar", exact=True).click()
    sayfa.reload(wait_until="load")
    sayfa.wait_for_selector(".not-kart", timeout=15000)
    adim("yeniden_yuklemede_durur", sayfa.locator(".not-kart").count() == 2)

    # Düzenleme penceresi ve tablet dikey
    not_kart("Çorba").get_by_role("button", name="Düzenle").click()
    sayfa.wait_for_timeout(200)
    sayfa.screenshot(path=str(CIKTI / "2-duzenle.png"))
    sayfa.locator("dialog[open]").get_by_role("button", name="Vazgeç").click()
    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "3-notlar-tablet-dikey.png"))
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
