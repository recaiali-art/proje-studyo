#!/usr/bin/env python3
"""F9: karar kaydının gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/kararlar_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
Kararlar K-1, K-2… numarası alır; bağlam/karar/etkiler satır sonlarıyla
gösterilir; durum filtresi ve arama (K-n, metin) çalışır; durum değiştirilir;
çöpe atma numarayı korur, geri alınır, kalıcı silmede vazgeçilir ve silinir;
kararlar projeye göre ayrılır ve numara her projede K-1'den başlar.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "kararlar-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4323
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

# Projeye göre kararlar ve tahta öğeleri: {projeAdi: {"kararlar": [[no, baslik, durum, copte]], "oge": n}}
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['projeler', 'panolar', 'kararlar']);
    const p = tx.objectStore('projeler').getAll();
    const t = tx.objectStore('panolar').getAll();
    const n = tx.objectStore('kararlar').getAll();
    tx.oncomplete = () => {
      db.close();
      const sonuc = {};
      for (const proje of p.result) {
        sonuc[proje.ad] = {
          kararlar: n.result.filter((x) => x.projeId === proje.id).map((x) => [x.no, x.baslik, x.durum, !!x.copte]).sort((a, b) => a[0] - b[0]),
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
    sayfa.get_by_role("link", name="Kararlar", exact=True).click()
    sayfa.wait_for_selector(".kararlar")
    sayfa.wait_for_timeout(300)
    adim("bos_durum", "Henüz" in sayfa.locator(".bos-durum").inner_text())
    adim("adres_kararlar", sayfa.url.endswith("/kararlar"), sayfa.url.split("#")[-1])

    def yeni(baslik, baglam_="", karar="", etkiler="", durum=None):
        sayfa.get_by_role("button", name="+ Yeni karar").click()
        kutu = sayfa.locator("dialog[open]")
        if durum:
            kutu.get_by_role("radio", name=durum).click()
        kutu.get_by_label("Başlık").fill(baslik)
        kutu.get_by_label("Bağlam").fill(baglam_)
        kutu.locator("textarea").nth(1).fill(karar)
        kutu.locator("textarea").nth(2).fill(etkiler)
        kutu.get_by_role("button", name="Kaydet").click()
        sayfa.locator("dialog[open]").wait_for(state="detached")

    def karar_kart(metin):
        return sayfa.locator(".karar-kart").filter(has=sayfa.locator("h2", has_text=metin))

    yeni("Veri tarayıcıda kalır", "Sunucu yok.\nHesap yok.", "IndexedDB kullanılır", "Yedek zorunlu", durum="Kabul")
    yeni("Koyu tema")
    yeni("Uzak font", "", "Kullanılmaz", "", durum="Red")
    durum = sayfa.evaluate(DURUM_OKU)["İlk proje"]["kararlar"]
    adim(
        "numaralar_ve_durumlar",
        durum
        == [[1, "Veri tarayıcıda kalır", "kabul", False], [2, "Koyu tema", "onerildi", False], [3, "Uzak font", "red", False]],
        json.dumps(durum, ensure_ascii=False),
    )
    no_rozetleri = sayfa.locator(".karar-no").all_inner_texts()
    adim("liste_en_yeni_basta", no_rozetleri == ["K-3", "K-2", "K-1"], str(no_rozetleri))
    baglam_metni = karar_kart("Veri").locator(".karar-bolum p").first.inner_text()
    adim("satir_sonlari_korundu", baglam_metni == "Sunucu yok.\nHesap yok.", repr(baglam_metni))
    sayfa.screenshot(path=str(CIKTI / "1-kararlar-masaustu.png"))

    # Arama ve filtre
    arama = sayfa.get_by_label("Kararlarda ara")
    arama.fill("K-2")
    numarayla = sayfa.locator(".karar-no").all_inner_texts()
    arama.fill("INDEXEDDB")
    metinle = sayfa.locator(".karar-no").all_inner_texts()
    arama.fill("")
    sayfa.get_by_role("button", name=re.compile(r"^Kabul( \d+)?$")).click()
    kabul = sayfa.locator(".karar-no").all_inner_texts()
    sayfa.get_by_role("button", name=re.compile(r"^Tümü( \d+)?$")).click()
    adim("arama_ve_filtre", numarayla == ["K-2"] and metinle == ["K-1"] and kabul == ["K-1"], f"{numarayla} {metinle} {kabul}")

    # Durum değiştir
    karar_kart("Koyu").get_by_role("button", name="Düzenle").click()
    kutu = sayfa.locator("dialog[open]")
    baslik = kutu.locator("h2").inner_text()
    kutu.get_by_role("radio", name="Yerine geçti").click()
    sayfa.screenshot(path=str(CIKTI / "2-duzenle.png"))
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    durum = sayfa.evaluate(DURUM_OKU)["İlk proje"]["kararlar"]
    adim("durum_degisti", [2, "Koyu tema", "yerine-gecti", False] in durum and baslik == "K-2 düzenle", baslik)

    # Çöp: numara korunur; yeni karar K-4 olur; geri al; kalıcı sil
    karar_kart("Uzak").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    yeni("Simge rengi")
    durum = sayfa.evaluate(DURUM_OKU)["İlk proje"]["kararlar"]
    adim("cop_numarayi_korur", [3, "Uzak font", "red", True] in durum and [4, "Simge rengi", "onerildi", False] in durum)
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    karar_kart("Uzak").get_by_role("button", name="Geri al").click()
    sayfa.wait_for_timeout(300)
    geri = [3, "Uzak font", "red", False] in sayfa.evaluate(DURUM_OKU)["İlk proje"]["kararlar"]
    sayfa.get_by_role("button", name=re.compile(r"^Tümü( \d+)?$")).click()
    karar_kart("Uzak").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    karar_kart("Uzak").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Vazgeç").click()
    sayfa.wait_for_timeout(300)
    vazgec = len(sayfa.evaluate(DURUM_OKU)["İlk proje"]["kararlar"]) == 4
    karar_kart("Uzak").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(400)
    kalan = [k[0] for k in sayfa.evaluate(DURUM_OKU)["İlk proje"]["kararlar"]]
    adim("geri_al_ve_kalici_sil", geri and vazgec and kalan == [1, 2, 4], str(kalan))

    # Başka projede numara K-1'den başlar
    sayfa.get_by_role("link", name="Projeler", exact=True).click()
    sayfa.get_by_role("button", name="+ Yeni proje").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Ad").fill("İkinci proje")
    kutu.get_by_role("button", name="Oluştur ve aç").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sayfa.get_by_role("link", name="Kararlar", exact=True).click()
    sayfa.wait_for_selector(".kararlar")
    sayfa.wait_for_timeout(300)
    bos = sayfa.locator(".karar-kart").count() == 0
    yeni("İlk karar")
    adim("proje_izolasyonu", bos and sayfa.locator(".karar-no").all_inner_texts() == ["K-1"])

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.get_by_role("link", name="Projeler", exact=True).click()
    sayfa.locator(".proje-kart").filter(has=sayfa.locator("h2", has_text="İlk proje")).get_by_role("button", name="Aç").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sayfa.get_by_role("link", name="Kararlar", exact=True).click()
    sayfa.wait_for_selector(".karar-kart")
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "3-kararlar-tablet-dikey.png"))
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
