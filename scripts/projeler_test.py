#!/usr/bin/env python3
"""F3: proje listesinin gerçek tarayıcıda denenmesi (F3-T01–T05).

Kullanım: python3 -I scripts/projeler_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
1. Boş adres son/ilk projenin tahtasını açar ("İlk proje" oluşur).
2. Listeden iki proje açılır; birinin tahtasına öğe eklenir ve kayıt
   beklenmeden (400 ms'den önce) öteki projeye geçilir: öğe yalnız kendi
   projesinin tahtasına yazılmalı (F3-T01, F3-T05).
3. Proje yeniden adlandırılır, aramada yeni adla bulunur (F3-T02).
4. Arşivlenir, Arşiv filtresinde görünür, geri alınır (F3-T03).
5. Kalıcı silme onayında Vazgeç: hiçbir şey değişmez; sonra silinir (F3-T04).
Masaüstü ve tablet dikey ekran görüntüleri çıktı klasörüne yazılır.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "projeler-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4320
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

# Projeler ve her projenin tahtasındaki öğe sayısı: {ad: sayı}
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['projeler', 'panolar']);
    const p = tx.objectStore('projeler').getAll();
    const t = tx.objectStore('panolar').getAll();
    tx.oncomplete = () => {
      db.close();
      const sonuc = {};
      for (const proje of p.result) {
        const panolar = t.result.filter((x) => x.projeId === proje.id);
        sonuc[proje.ad] = { durum: proje.durum, oge: panolar.reduce((n, x) => n + x.icerik.children.length, 0), pano: panolar.length };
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

    # 1. Boş adres → ilk projenin tahtası
    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    adim(
        "acilis_ilk_proje",
        "#/p/" in sayfa.url and sayfa.locator("h1").inner_text().startswith("İlk"),
        f"{sayfa.url.split('#')[-1]} · {sayfa.locator('h1').inner_text()}",
    )

    # 2. İki proje; birine öğe ekle ve kayıt beklemeden geç (F3-T01, F3-T05)
    proje_olustur(sayfa, "Deneme Alfa", "web, mobil")
    adim("yeni_proje_acildi", sayfa.locator("h1").inner_text() == "Deneme Alfa", sayfa.locator("h1").inner_text())
    proje_olustur(sayfa, "Deneme Beta")
    sayfa.wait_for_timeout(500)
    oge_ekle(sayfa)
    listeye_git(sayfa)  # 400 ms kayıt beklemesi dolmadan çık
    kart(sayfa, "Deneme Alfa").get_by_role("button", name="Aç").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sayfa.wait_for_timeout(1000)
    durum = sayfa.evaluate(DURUM_OKU)
    adim(
        "hizli_geciste_dogru_projeye_yazildi",
        durum["Deneme Beta"]["oge"] == 1 and durum["Deneme Alfa"]["oge"] == 0 and durum["İlk proje"]["oge"] == 0,
        json.dumps({k: v["oge"] for k, v in durum.items()}, ensure_ascii=False),
    )
    adim("her_projede_bir_tahta", all(v["pano"] == 1 for v in durum.values()), json.dumps(durum, ensure_ascii=False))

    # Yeniden yükleyince son açılan proje açılır
    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    adim("son_proje_hatirlandi", sayfa.locator("h1").inner_text() == "Deneme Alfa", sayfa.locator("h1").inner_text())

    # 3. Yeniden adlandır ve ara (F3-T02)
    listeye_git(sayfa)
    sayfa.set_viewport_size({"width": 1280, "height": 800})
    sayfa.screenshot(path=str(CIKTI / "1-liste-masaustu.png"))
    kart(sayfa, "Deneme Beta").get_by_role("button", name="Düzenle").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Ad").fill("Kese Çalışması")
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    arama = sayfa.get_by_label("Projelerde ara")
    arama.fill("KESE")
    bulunan = sayfa.locator(".proje-kart h2").all_inner_texts()
    arama.fill("beta")
    eski = sayfa.locator(".proje-kart").count()
    arama.fill("mobil")
    etiket = sayfa.locator(".proje-kart h2").all_inner_texts()
    arama.fill("")
    adim("yeniden_adlandir_ara", bulunan == ["Kese Çalışması"] and eski == 0, f"{bulunan}, eski ad {eski}")
    adim("etiketle_ara", etiket == ["Deneme Alfa"], str(etiket))

    # 4. Arşivle ve geri al (F3-T03)
    kart(sayfa, "Kese").get_by_role("button", name="Arşivle").click()
    sayfa.wait_for_timeout(300)
    etkinde = kart(sayfa, "Kese").count()
    sayfa.get_by_role("button", name="Arşiv", exact=True).click()
    arsivde = kart(sayfa, "Kese").count()
    sayfa.screenshot(path=str(CIKTI / "2-arsiv.png"))
    kart(sayfa, "Kese").get_by_role("button", name="Arşivden çıkar").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name="Etkin", exact=True).click()
    geri = kart(sayfa, "Kese").count()
    durum = sayfa.evaluate(DURUM_OKU)
    adim(
        "arsivle_geri_al",
        etkinde == 0 and arsivde == 1 and geri == 1 and durum["Kese Çalışması"] == {"durum": "aktif", "oge": 1, "pano": 1},
        json.dumps(durum["Kese Çalışması"], ensure_ascii=False),
    )

    # 5. Kalıcı silme: önce vazgeç, sonra sil (F3-T04)
    kart(sayfa, "Kese").get_by_role("button", name="Arşivle").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name="Arşiv", exact=True).click()
    kart(sayfa, "Kese").get_by_role("button", name="Kalıcı sil…").click()
    kutu = sayfa.locator("dialog[open]")
    etki = kutu.locator(".etki-listesi").inner_text()
    sayfa.screenshot(path=str(CIKTI / "3-silme-onayi.png"))
    kutu.get_by_role("button", name="Vazgeç").click()
    sayfa.wait_for_timeout(300)
    adim(
        "silmeden_vazgec",
        "Tahta: 1" in etki and "Kese Çalışması" in sayfa.evaluate(DURUM_OKU),
        etki.replace("\n", ", "),
    )
    kart(sayfa, "Kese").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(500)
    durum = sayfa.evaluate(DURUM_OKU)
    adim("kalici_sil", "Kese Çalışması" not in durum and len(durum) == 2, ", ".join(durum))

    # Tablet dikey görünüm
    sayfa.get_by_role("button", name="Tümü", exact=True).click()
    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "4-liste-tablet-dikey.png"))
    yatay_kaydirma = sayfa.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    adim("tablet_yatay_tasma_yok", not yatay_kaydirma)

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
