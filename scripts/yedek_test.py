#!/usr/bin/env python3
"""F11: yedek al ve geri yüklemenin gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/yedek_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
Karar ve dosya içeren proje yedeklenir; ZIP'teki manifest ve özetler Python'la
denetlenir; temiz profilde geri yüklenir ve kayıtlar ile dosya özetleri eşleşir
(F11-T01). Çakışan projede kopya ve üzerine yazma (ön yedek iner) denenir
(F11-T05). ZIP olmayan dosya, yol geçişi ve bilinmeyen sürüm reddedilir; veri
değişmez (F11-T03/T04/T07). Masaüstü, önizleme ve tablet dikey ekran görüntüleri yazılır.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import functools
import hashlib
import http.server
import json
import re
import sys
import threading
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

KOK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "yedek-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4327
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

# Projeler, kararlar ve dosyalar: {projeAdi: {"kararlar": [baslik…], "dosyalar": [[ad, sha256]]}}, "bloblar": n
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['projeler', 'kararlar', 'dosyalar', 'bloblar']);
    const p = tx.objectStore('projeler').getAll();
    const k = tx.objectStore('kararlar').getAll();
    const d = tx.objectStore('dosyalar').getAll();
    const b = tx.objectStore('bloblar').getAllKeys();
    tx.oncomplete = () => {
      db.close();
      const projeler = {};
      for (const proje of p.result.sort((a, b) => a.ad.localeCompare(b.ad))) {
        const ad = projeler[proje.ad] ? proje.ad + ' #2' : proje.ad;
        projeler[ad] = {
          kararlar: k.result.filter((x) => x.projeId === proje.id).map((x) => x.baslik).sort(),
          dosyalar: d.result.filter((x) => x.projeId === proje.id).map((x) => [x.ad, x.sha256]).sort(),
        };
      }
      coz({ projeler, bloblar: b.result.length });
    };
  };
})"""

NOT = "Örnek notlar\n".encode("utf-8")
PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000"
    "1f15c4890000000d4944415478da63f8cfc0f01f0005000201a1d3e1a30000000049454e44ae426082"
)


def sha(b):
    return hashlib.sha256(b).hexdigest()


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


def zip_yaz(yol, girisler, yontem=zipfile.ZIP_DEFLATED):
    with zipfile.ZipFile(yol, "w", yontem) as z:
        for ad, veri in girisler:
            z.writestr(ad, veri)
    return yol


def sayfa_ac(baglam):
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    return sayfa


def yedek_ekrani(sayfa):
    sayfa.get_by_role("link", name="Yedek al", exact=True).click()
    sayfa.wait_for_selector(".yedek")
    sayfa.wait_for_timeout(300)


def yedek_sec(sayfa, yol):
    sayfa.locator('input[type="file"][aria-label="Yedek dosyası"]').set_input_files(str(yol))
    sayfa.wait_for_function(
        "() => document.querySelector('[data-plan]') || document.querySelector('[data-uyari=\"yedek\"]')"
    )


def geri_yukle(sayfa, on_yedek=False):
    sayfa.get_by_role("button", name="Geri yükle…").click()
    kutu = sayfa.locator("dialog[open]")
    if on_yedek:
        with sayfa.expect_download() as bekleyen:
            kutu.get_by_role("button", name="Geri yükle", exact=True).click()
        sayfa.wait_for_selector('[data-uyari="yedek-bilgi"]')
        return bekleyen.value
    kutu.get_by_role("button", name="Geri yükle", exact=True).click()
    sayfa.wait_for_selector('[data-uyari="yedek-bilgi"]')
    return None


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    secenek = dict(viewport={"width": 1280, "height": 800}, locale="tr-TR", accept_downloads=True)
    baglam = tarayici.new_context(**secenek)
    baglam.route("**/*", yonlendir)
    sayfa = sayfa_ac(baglam)

    # Veri: bir karar ve iki dosya
    sayfa.get_by_role("link", name="Kararlar", exact=True).click()
    sayfa.get_by_role("button", name="+ Yeni karar").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Başlık").fill("Yedek zorunlu")
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    sayfa.get_by_role("link", name="Dosyalar", exact=True).click()
    sayfa.wait_for_selector(".dosyalar")
    sayfa.locator('input[type="file"]').set_input_files(
        [{"name": "notlar.txt", "mimeType": "text/plain", "buffer": NOT}, {"name": "nokta.png", "mimeType": "image/png", "buffer": PNG}]
    )
    sayfa.wait_for_selector('[data-uyari="dosya-bilgi"]')
    once = sayfa.evaluate(DURUM_OKU)

    # Yedek al
    yedek_ekrani(sayfa)
    adim("adres_yedek", sayfa.url.endswith("#/yedek"), sayfa.url.split("#")[-1])
    with sayfa.expect_download() as bekleyen:
        sayfa.get_by_role("button", name="Yedeği indir").click()
    indirilen = bekleyen.value
    yedek = CIKTI / "pafta-yedek.zip"
    indirilen.save_as(str(yedek))
    with zipfile.ZipFile(yedek) as z:
        adlar = sorted(z.namelist())
        manifest = json.loads(z.read("manifest.json"))
        ozetler_dogru = all(sha(z.read(g["ad"])) == g["sha256"] for g in manifest["girisler"])
        blob_adlari = [a for a in adlar if a.startswith("bloblar/")]
    adim(
        "yedek_zip_gecerli",
        re.fullmatch(r"pafta-yedek-\d{4}-\d{2}-\d{2}\.zip", indirilen.suggested_filename)
        and manifest["format"] == "project-studio-backup"
        and manifest["schemaVersion"] == 3
        and ozetler_dogru
        and sorted(blob_adlari) == sorted(f"bloblar/{sha(b)}" for b in (NOT, PNG)),
        f"{indirilen.suggested_filename} {adlar}",
    )
    son_yedek = "Son tam yedek" in sayfa.locator('[data-bolum="al"]').inner_text()
    adim("son_yedek_gosterilir", son_yedek)
    sayfa.screenshot(path=str(CIKTI / "1-yedek-masaustu.png"))

    # F11-T01: temiz profilde geri yükle
    temiz = tarayici.new_context(**secenek)
    temiz.route("**/*", yonlendir)
    t = sayfa_ac(temiz)
    yedek_ekrani(t)
    yedek_sec(t, yedek)
    yeni = t.locator("[data-yedek-proje] .rozet").all_inner_texts()
    geri_yukle(t)
    sonra = t.evaluate(DURUM_OKU)
    adim(
        "temiz_profilde_geri_yukleme",
        yeni == ["Yeni"]
        and sonra["projeler"].get("İlk proje #2", sonra["projeler"].get("İlk proje")) is not None
        and once["projeler"]["İlk proje"] in sonra["projeler"].values()
        and sonra["bloblar"] == 2,
        json.dumps(sonra, ensure_ascii=False)[:200],
    )
    temiz.close()

    # F11-T05: çakışan proje (aynı cihaz) — önce kopya, sonra üzerine yaz
    sayfa.get_by_role("link", name="Kararlar", exact=True).click()
    sayfa.get_by_role("button", name="+ Yeni karar").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.get_by_label("Başlık").fill("Sonradan eklenen")
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    yedek_ekrani(sayfa)
    yedek_sec(sayfa, yedek)
    rozet = sayfa.locator("[data-yedek-proje] .rozet").all_inner_texts()
    sayfa.get_by_role("radio", name="Kopya olarak ekle").click()
    sayfa.screenshot(path=str(CIKTI / "2-geri-yukleme-onizleme.png"))
    geri_yukle(sayfa)
    durum = sayfa.evaluate(DURUM_OKU)["projeler"]
    kopya_tamam = (
        rozet == ["Bu cihazda var"]
        and durum.get("İlk proje (kopya)", {}).get("kararlar") == ["Yedek zorunlu"]
        and durum["İlk proje"]["kararlar"] == ["Sonradan eklenen", "Yedek zorunlu"]
    )
    yedek_sec(sayfa, yedek)
    sayfa.get_by_role("radio", name="Üzerine yaz").click()
    uyari = sayfa.locator("[data-plan] .form-hatasi").inner_text()
    on = geri_yukle(sayfa, on_yedek=True)
    durum = sayfa.evaluate(DURUM_OKU)["projeler"]
    adim(
        "cakisma_kopya_ve_uzerine",
        kopya_tamam
        and "ön yedeği" in uyari
        and on is not None
        and on.suggested_filename.startswith("pafta-onyedek-")
        and durum["İlk proje"]["kararlar"] == ["Yedek zorunlu"]
        and "İlk proje (kopya)" in durum,
        json.dumps(durum, ensure_ascii=False)[:200],
    )

    # F11-T03/T04/T07: hatalı dosyalar reddedilir, veri değişmez
    once = sayfa.evaluate(DURUM_OKU)
    hatalar = {}
    ornekler = {
        "zip_degil": (CIKTI / "zip-degil.zip", None),
        "yol_gecisi": (zip_yaz(CIKTI / "yol.zip", [("manifest.json", "{}"), ("../evil.txt", "x")]), None),
        "yeni_surum": (
            zip_yaz(CIKTI / "surum.zip", [("manifest.json", json.dumps({"format": "project-studio-backup", "schemaVersion": 9, "girisler": []}))]),
            None,
        ),
    }
    (CIKTI / "zip-degil.zip").write_bytes(b"bu bir zip degil")
    for ad, (yol, _) in ornekler.items():
        yedek_sec(sayfa, yol)
        hatalar[ad] = sayfa.locator('[data-uyari="yedek"]').inner_text()
        sayfa.locator('[data-uyari="yedek"]').get_by_role("button", name="Tamam").click()
    adim(
        "hatali_yedekler_reddedildi",
        "ZIP" in hatalar["zip_degil"]
        and "beklenmeyen dosya yolu" in hatalar["yol_gecisi"]
        and "daha yeni bir sürümüyle" in hatalar["yeni_surum"]
        and sayfa.locator("[data-plan]").count() == 0
        and sayfa.evaluate(DURUM_OKU) == once,
        " | ".join(h.split("\n")[0][:60] for h in hatalar.values()),
    )

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "3-yedek-tablet-dikey.png"))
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
