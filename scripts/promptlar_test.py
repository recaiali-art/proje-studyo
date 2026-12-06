#!/usr/bin/env python3
"""F7: sürümlü prompt kaydının gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/promptlar_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
Prompt eklenir ({{değişken}} adları görünür), panoya kopyalanır, yeni sürüm
eklenir (eski sürüm değişmez), geçmişte iki sürüm görünür ve eski sürüm
kopyalanır, aramada yalnız son sürüm bulunur, çöpe atılır / geri alınır,
kalıcı silmede vazgeçilir ve tüm sürümleriyle silinir. F7-T02: "Doldur ve kopyala"
penceresinde boş değişken uyarılır, onaylanırsa yerinde kalır; girilen değer
sonraki doldurmada hazır gelir.
Masaüstü, geçmiş penceresi ve tablet dikey ekran görüntüleri yazılır.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "promptlar-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4324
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

# Projeye göre promptlar: {projeAdi: {"promptlar": [[baslik, surumNo, govde, copte]], "oge": n}}
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['projeler', 'panolar', 'promptlar']);
    const p = tx.objectStore('projeler').getAll();
    const t = tx.objectStore('panolar').getAll();
    const n = tx.objectStore('promptlar').getAll();
    tx.oncomplete = () => {
      db.close();
      const sonuc = {};
      for (const proje of p.result) {
        sonuc[proje.ad] = {
          promptlar: n.result.filter((x) => x.projeId === proje.id).map((x) => [x.baslik, x.surumNo, x.govde, !!x.copte]).sort((a, b) => a[1] - b[1]),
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
    baglam = tarayici.new_context(
        viewport={"width": 1280, "height": 800}, locale="tr-TR", permissions=["clipboard-read", "clipboard-write"]
    )
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    sayfa.get_by_role("link", name="Promptlar", exact=True).click()
    sayfa.wait_for_selector(".promptlar")
    sayfa.wait_for_timeout(300)
    adim("bos_durum", "Henüz" in sayfa.locator(".bos-durum").inner_text())
    adim("adres_promptlar", sayfa.url.endswith("/promptlar"), sayfa.url.split("#")[-1])

    def pano():
        return sayfa.evaluate("navigator.clipboard.readText()")

    def prompt_kart(baslik):
        return sayfa.locator(".prompt-kart").filter(has=sayfa.locator("h2", has_text=baslik))

    V1 = "{{yemek}} için {{kişi}} kişilik tarif yaz.\nMalzemeleri listele."
    V2 = "{{yemek}} için {{kişi}} kişilik, çocuklara uygun kısa tarif yaz.\nMalzemeleri sırala."
    sayfa.get_by_role("button", name="+ Yeni prompt").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Başlık").fill("Tarif üret")
    kutu.locator("textarea").nth(0).fill(V1)
    kutu.locator("textarea").nth(1).fill("Minik Sofra için")
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    degiskenler = prompt_kart("Tarif").locator(".degisken").all_inner_texts()
    adim("degiskenler_gorunur", degiskenler == ["{{yemek}}", "{{kişi}}"], str(degiskenler))

    prompt_kart("Tarif").get_by_role("button", name="Şablonu kopyala").click()
    sayfa.wait_for_timeout(300)
    adim("kopyalandi_v1", pano() == V1 and "kopyalandı" in sayfa.locator('[data-uyari="kopya"]').inner_text())

    # Yeni sürüm: v1 değişmez
    prompt_kart("Tarif").get_by_role("button", name="Yeni sürüm").click()
    kutu = sayfa.locator("dialog[open]")
    baslik = kutu.locator("h2").inner_text()
    kutu.locator("textarea").nth(0).fill(V2)
    kutu.get_by_role("button", name="Yeni sürümü kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    durum = sayfa.evaluate(DURUM_OKU)["İlk proje"]["promptlar"]
    adim(
        "yeni_surum_eskisi_degismez",
        baslik == "Yeni sürüm (v2)" and durum == [["Tarif üret", 1, V1, False], ["Tarif üret", 2, V2, False]],
        baslik,
    )
    kartlar = sayfa.locator(".prompt-kart").count()
    rozet = prompt_kart("Tarif").locator(".karar-no").inner_text()
    adim("listede_yalniz_son_surum", kartlar == 1 and rozet == "v2", f"{kartlar} kart, {rozet}")
    sayfa.screenshot(path=str(CIKTI / "1-promptlar-masaustu.png"))

    # F7-T02: değişken doldur; boş değişken uyarılır, onayla kopyalanır
    prompt_kart("Tarif").get_by_role("button", name="Doldur ve kopyala").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.locator("[data-doldur]").wait_for()
    alanlar = kutu.locator("label").all_inner_texts()
    kutu.get_by_label("yemek").fill("Mercimek çorbası")
    onizleme = kutu.locator("[data-doldurulmus]").inner_text()
    kutu.get_by_role("button", name="Kopyala", exact=True).click()
    uyari = kutu.locator("[data-eksik]").inner_text()
    hala_acik = sayfa.locator("dialog[open]").count() == 1
    pano_once = pano()
    sayfa.screenshot(path=str(CIKTI / "4-doldur-eksik.png"))
    kutu.get_by_role("button", name="Yine de kopyala").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    yarim = V2.replace("{{yemek}}", "Mercimek çorbası")
    adim(
        "F7-T02_eksik_degisken_uyarilir",
        [a.strip() for a in alanlar] == ["yemek", "kişi"] and onizleme == yarim and "{{kişi}}" in uyari and hala_acik
        and pano_once == V1 and pano() == yarim,
        json.dumps({"alanlar": alanlar, "uyari": uyari}, ensure_ascii=False),
    )

    # Girilen değer hatırlanır; tümü dolunca uyarısız kopyalanır
    prompt_kart("Tarif").get_by_role("button", name="Doldur ve kopyala").click()
    kutu = sayfa.locator("dialog[open]")
    hatirlanan = kutu.get_by_label("yemek").input_value()
    kutu.get_by_label("kişi").fill("4")
    kutu.get_by_role("button", name="Kopyala", exact=True).click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    tam = yarim.replace("{{kişi}}", "4")
    adim(
        "doldur_tam_ve_hatirlanir",
        hatirlanan == "Mercimek çorbası" and pano() == tam and "doldurulup kopyalandı" in sayfa.locator('[data-uyari="kopya"]').inner_text()
        and sayfa.evaluate(DURUM_OKU)["İlk proje"]["promptlar"][1][2] == V2,
        repr(pano()[:50]),
    )

    # Geçmiş ve eski sürümü kopyala
    prompt_kart("Tarif").get_by_role("button", name="Geçmiş").click()
    kutu = sayfa.locator("dialog[open]")
    surumler = kutu.locator("[data-surum]").evaluate_all("l => l.map(e => e.dataset.surum)")
    sayfa.screenshot(path=str(CIKTI / "2-gecmis.png"))
    kutu.locator('[data-surum="1"]').get_by_role("button", name="Kopyala").click()
    sayfa.wait_for_timeout(300)
    adim("gecmis_ve_eski_surum_kopya", surumler == ["2", "1"] and pano() == V1, str(surumler))
    kutu.get_by_role("button", name="Kapat").click()

    # Arama: son sürümün metni ve notu aranır, eski sürümün metni aranmaz
    arama = sayfa.get_by_label("Promptlarda ara")
    arama.fill("ÇOCUKLARA")
    yeni = sayfa.locator(".prompt-kart").count()
    arama.fill("minik sofra")
    notta = sayfa.locator(".prompt-kart").count()
    arama.fill("listele")
    eskide = sayfa.locator(".prompt-kart").count()
    arama.fill("")
    adim("arama", yeni == 1 and notta == 1 and eskide == 0, f"{yeni} {notta} {eskide}")

    # Çöp, geri al, kalıcı sil
    prompt_kart("Tarif").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    gizlendi = sayfa.locator(".prompt-kart").count() == 0
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    prompt_kart("Tarif").get_by_role("button", name="Geri al").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name="Promptlar", exact=True).click()
    geri = sayfa.locator(".prompt-kart").count() == 1
    prompt_kart("Tarif").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    prompt_kart("Tarif").get_by_role("button", name="Kalıcı sil…").click()
    uyari = sayfa.locator("dialog[open]").inner_text()
    sayfa.locator("dialog[open]").get_by_role("button", name="Vazgeç").click()
    sayfa.wait_for_timeout(300)
    vazgec = len(sayfa.evaluate(DURUM_OKU)["İlk proje"]["promptlar"]) == 2
    prompt_kart("Tarif").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(400)
    kalan = sayfa.evaluate(DURUM_OKU)["İlk proje"]["promptlar"]
    adim(
        "cop_geri_al_kalici_sil",
        gizlendi and geri and vazgec and "2 sürümünün hepsi" in uyari and kalan == [],
        f"{gizlendi} {geri} {vazgec} {kalan}",
    )

    sayfa.get_by_role("button", name="Promptlar", exact=True).click()
    sayfa.get_by_role("button", name="+ Yeni prompt").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Başlık").fill("Logo fikri")
    kutu.locator("textarea").nth(0).fill("{{marka}} için sade bir logo öner.")
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "3-promptlar-tablet-dikey.png"))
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
