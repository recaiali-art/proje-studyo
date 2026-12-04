#!/usr/bin/env python3
"""F8: depo adresi ve sürüm kaydının gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/surumler_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
Depo adresi yalnız https ile kaydedilir (F8-T01/T02); sürüm commit/etiketle
kaydedilir ve GitHub bağlantısı oluşur, bağlantıya kendiliğinden gidilmez
(F8-T03); sürümler sayısal sıralanır, aynı sürüm reddedilir; arama, filtre,
durum değiştirme, çöp ve kalıcı silme çalışır; ağ kapalıyken yeniden açılan
sayfada kayıtlar görünür (F8-T04). Masaüstü ve tablet dikey ekran görüntüleri yazılır.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "surumler-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4325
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

# İlk projenin depo adresi ve sürümleri: {"repo": ..., "surumler": [[surum, durum, commit, copte]]}
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['projeler', 'surumler']);
    const p = tx.objectStore('projeler').getAll();
    const s = tx.objectStore('surumler').getAll();
    tx.oncomplete = () => {
      db.close();
      const proje = p.result[0];
      coz({
        repo: proje.repo ?? null,
        rev: proje.rev,
        surumler: s.result.map((x) => [x.surum, x.durum, x.commit, !!x.copte]).sort((a, b) => a[0].localeCompare(b[0])),
      });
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


REPO = "https://github.com/ornek/minik-sofra"

with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
    yeni_sekme = []
    baglam.on("page", lambda s: yeni_sekme.append(s.url))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    sayfa.get_by_role("link", name="Sürümler", exact=True).click()
    sayfa.wait_for_selector(".surumler")
    sayfa.wait_for_timeout(300)
    adim("bos_durum", "Henüz" in sayfa.locator(".bos-durum").inner_text())
    adim("adres_surumler", sayfa.url.endswith("/surumler"), sayfa.url.split("#")[-1])

    # Depo adresi: http reddedilir, https kaydedilir
    sayfa.get_by_role("button", name="Depo ekle").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Adres").fill("http://github.com/ornek/minik-sofra")
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.wait_for_timeout(300)
    red = kutu.locator(".form-hatasi").inner_text() if kutu.locator(".form-hatasi").count() else ""
    rev_once = sayfa.evaluate(DURUM_OKU)["rev"]
    kutu.get_by_label("Adres").fill(REPO)
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    durum = sayfa.evaluate(DURUM_OKU)
    gorunen = sayfa.locator(".depo-satiri a").inner_text()
    adim(
        "depo_adresi",
        "yalnız https" in red and rev_once == 1 and durum["repo"] == REPO and gorunen == "github.com/ornek/minik-sofra",
        f"{red!r} {durum['repo']} {gorunen}",
    )

    def yeni(surum, ozet="", commit="", durum=None):
        sayfa.get_by_role("button", name="+ Yeni sürüm").click()
        kutu = sayfa.locator("dialog[open]")
        if durum:
            kutu.get_by_role("radio", name=durum).click()
        kutu.get_by_label("Sürüm").fill(surum)
        kutu.get_by_label("Özet").fill(ozet)
        kutu.get_by_label("Commit / etiket").fill(commit)
        kutu.get_by_role("button", name="Kaydet").click()

    def kapandi():
        sayfa.locator("dialog[open]").wait_for(state="detached")

    def surum_kart(metin):
        return sayfa.locator(".surum-kart").filter(has=sayfa.locator("h2", has_text=re.compile("^" + re.escape(metin) + "$")))

    yeni("1.0.0", "İlk yayın.\nTarifler eklendi.", "a1b2c3d", durum="Yayında")
    kapandi()
    yeni("1.10.0", "Çocuk modu", "v1.10.0", durum="Geliştirmede")
    kapandi()
    yeni("1.9.0", "Alışveriş listesi", "", durum="Yayında")
    kapandi()
    durum = sayfa.evaluate(DURUM_OKU)["surumler"]
    adim(
        "surumler_kaydedildi",
        durum
        == [["1.0.0", "yayinda", "a1b2c3d", False], ["1.10.0", "gelistirme", "v1.10.0", False], ["1.9.0", "yayinda", "", False]],
        json.dumps(durum, ensure_ascii=False),
    )
    sira = sayfa.locator(".surum-kart h2").all_inner_texts()
    son = sayfa.locator("[data-son-yayin]").get_attribute("data-son-yayin")
    adim("sayisal_sira_ve_son_yayin", sira == ["1.10.0", "1.9.0", "1.0.0"] and son == "1.9.0", f"{sira} {son}")
    commit_adres = surum_kart("1.0.0").locator(".surum-ref a").get_attribute("href")
    etiket_adres = surum_kart("1.10.0").locator(".surum-ref a").get_attribute("href")
    ozet = surum_kart("1.0.0").locator(".surum-ozet").inner_text()
    adim(
        "commit_etiket_baglantisi",
        commit_adres == REPO + "/commit/a1b2c3d"
        and etiket_adres == REPO + "/tree/v1.10.0"
        and surum_kart("1.9.0").locator(".surum-ref").count() == 0
        and ozet == "İlk yayın.\nTarifler eklendi.",
        f"{commit_adres} {etiket_adres}",
    )
    sayfa.screenshot(path=str(CIKTI / "1-surumler-masaustu.png"))

    # Aynı sürüm ve boşluklu commit reddedilir
    yeni("v1.0.0")
    hata1 = sayfa.locator("dialog[open] .form-hatasi").inner_text()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Sürüm").fill("2.0.0")
    kutu.get_by_label("Commit / etiket").fill("a b")
    kutu.get_by_role("button", name="Kaydet").click()
    hata2 = kutu.locator(".form-hatasi").inner_text()
    kutu.get_by_role("button", name="Vazgeç").click()
    kapandi()
    adim(
        "gecersiz_reddedildi",
        "zaten var" in hata1 and "boşluk" in hata2 and len(sayfa.evaluate(DURUM_OKU)["surumler"]) == 3,
        f"{hata1} | {hata2}",
    )

    # Arama ve filtre
    arama = sayfa.get_by_label("Sürümlerde ara")
    arama.fill("ÇOCUK")
    metinle = sayfa.locator(".surum-kart h2").all_inner_texts()
    arama.fill("a1b2")
    committe = sayfa.locator(".surum-kart h2").all_inner_texts()
    arama.fill("")
    sayfa.get_by_role("button", name=re.compile(r"^Yayında( \d+)?$")).click()
    yayinda = sayfa.locator(".surum-kart h2").all_inner_texts()
    sayfa.get_by_role("button", name=re.compile(r"^Tümü( \d+)?$")).click()
    adim(
        "arama_ve_filtre",
        metinle == ["1.10.0"] and committe == ["1.0.0"] and yayinda == ["1.9.0", "1.0.0"],
        f"{metinle} {committe} {yayinda}",
    )

    # Durum değiştir: 1.10.0 yayına alınır, son yayın değişir
    surum_kart("1.10.0").get_by_role("button", name="Düzenle").click()
    kutu = sayfa.locator("dialog[open]")
    baslik = kutu.locator("h2").inner_text()
    kutu.get_by_role("radio", name="Yayında").click()
    sayfa.screenshot(path=str(CIKTI / "2-duzenle.png"))
    kutu.get_by_role("button", name="Kaydet").click()
    kapandi()
    son = sayfa.locator("[data-son-yayin]").get_attribute("data-son-yayin")
    adim("durum_degisti", baslik == "1.10.0 düzenle" and son == "1.10.0", f"{baslik} {son}")

    # Çöp, geri al, kalıcı sil
    surum_kart("1.9.0").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    gizli = surum_kart("1.9.0").count() == 0
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    surum_kart("1.9.0").get_by_role("button", name="Geri al").click()
    sayfa.wait_for_timeout(300)
    geri = ["1.9.0", "yayinda", "", False] in sayfa.evaluate(DURUM_OKU)["surumler"]
    sayfa.get_by_role("button", name=re.compile(r"^Tümü( \d+)?$")).click()
    surum_kart("1.9.0").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    surum_kart("1.9.0").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(400)
    kalan = [s[0] for s in sayfa.evaluate(DURUM_OKU)["surumler"]]
    adim("cop_ve_kalici_sil", gizli and geri and kalan == ["1.0.0", "1.10.0"], str(kalan))
    sayfa.get_by_role("button", name=re.compile(r"^Tümü( \d+)?$")).click()

    # F8-T04: ağ kapalıyken yeniden açılan sayfada depo ve sürümler görünür
    sayfa.evaluate("navigator.serviceWorker.ready.then(() => true)")
    baglam.set_offline(True)
    sayfa.reload(wait_until="load")
    sayfa.wait_for_selector(".surum-kart", timeout=15000)
    cevrimdisi = (
        sayfa.locator(".surum-kart h2").all_inner_texts() == ["1.10.0", "1.0.0"]
        and sayfa.locator(".depo-satiri a").inner_text() == "github.com/ornek/minik-sofra"
    )
    baglam.set_offline(False)
    adim("cevrimdisi_kayit_acilir", cevrimdisi)

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "3-surumler-tablet-dikey.png"))
    adim("tablet_yatay_tasma_yok", not sayfa.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    adim("baglantiya_kendiliginden_gidilmedi", not yeni_sekme, str(yeni_sekme))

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
