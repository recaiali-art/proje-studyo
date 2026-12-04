#!/usr/bin/env python3
"""F6: dosya arşivinin gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/dosyalar_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
Dosya eklenir ve indirilir, SHA-256 aynıdır (F6-T01); aynı içerik ikinci kez
eklenince baytlar bir kez durur (F6-T02); 25 MiB üstü dosya Türkçe uyarıyla
reddedilir, kısmi kayıt kalmaz (F6-T03); HTML önizlemesi düz metindir, betik
çalışmaz (F6-T04); ortak içerikli dosyayı silerken etki gösterilir (F6-T05).
Masaüstü, önizleme, silme onayı ve tablet dikey ekran görüntüleri yazılır.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import functools
import hashlib
import http.server
import json
import re
import struct
import sys
import threading
import zlib
from pathlib import Path

from playwright.sync_api import sync_playwright

KOK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "dosyalar-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4326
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

# Dosya künyeleri ve bayt deposu: {"dosyalar": [[ad, boyut, sha256, copte]], "bloblar": [sha256…]}
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['dosyalar', 'bloblar']);
    const d = tx.objectStore('dosyalar').getAll();
    const b = tx.objectStore('bloblar').getAllKeys();
    tx.oncomplete = () => {
      db.close();
      coz({
        dosyalar: d.result.map((x) => [x.ad, x.boyut, x.sha256, !!x.copte]).sort((a, b) => a[0].localeCompare(b[0])),
        bloblar: b.result.slice().sort(),
      });
    };
  };
})"""


def png(genislik=40, yukseklik=24):
    """Düz renkli küçük PNG üretir (ek paket yok)."""
    ham = (b"\x00" + b"\xe0\x24\x4a" * genislik) * yukseklik

    def parca(tur, veri):
        return struct.pack(">I", len(veri)) + tur + veri + struct.pack(">I", zlib.crc32(tur + veri) & 0xFFFFFFFF)

    return (
        b"\x89PNG\r\n\x1a\n"
        + parca(b"IHDR", struct.pack(">IIBBBBB", genislik, yukseklik, 8, 2, 0, 0, 0))
        + parca(b"IDAT", zlib.compress(ham))
        + parca(b"IEND", b"")
    )


NOT = "Örnek yapılacaklar\n- tarif kartı\n- alışveriş listesi\n".encode("utf-8")
HTML = b"<!doctype html><h1>Deneme</h1><script>window.__calisti = 1</script>"
PNG = png()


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


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR", accept_downloads=True)
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    sayfa.get_by_role("link", name="Dosyalar", exact=True).click()
    sayfa.wait_for_selector(".dosyalar")
    sayfa.wait_for_timeout(300)
    adim("bos_durum", "Henüz" in sayfa.locator(".bos-durum").inner_text())
    adim("adres_dosyalar", sayfa.url.endswith("/dosyalar"), sayfa.url.split("#")[-1])

    secici = sayfa.locator('input[type="file"]')

    def ekle(*dosyalar):
        secici.set_input_files([{"name": a, "mimeType": m, "buffer": b} for a, m, b in dosyalar])
        sayfa.wait_for_function("() => !document.querySelector('.dosyalar .ana-eylem')?.disabled")
        sayfa.wait_for_timeout(300)

    def dosya_kart(ad):
        return sayfa.locator(".dosya-kart").filter(has=sayfa.locator("h2", has_text=re.compile("^" + re.escape(ad) + "$")))

    # F6-T01: ekle ve indir
    ekle(("yapilacaklar.txt", "text/plain", NOT), ("deneme.html", "text/html", HTML), ("logo.png", "image/png", PNG))
    durum = sayfa.evaluate(DURUM_OKU)
    adim(
        "uc_dosya_eklendi",
        durum["dosyalar"]
        == [
            ["deneme.html", len(HTML), sha(HTML), False],
            ["logo.png", len(PNG), sha(PNG), False],
            ["yapilacaklar.txt", len(NOT), sha(NOT), False],
        ]
        and len(durum["bloblar"]) == 3,
        json.dumps([d[0] for d in durum["dosyalar"]], ensure_ascii=False),
    )
    with sayfa.expect_download() as bekleyen:
        dosya_kart("yapilacaklar.txt").get_by_role("button", name="İndir").click()
    indirilen = bekleyen.value
    yol = CIKTI / "indirilen-yapilacaklar.txt"
    indirilen.save_as(str(yol))
    adim(
        "indir_sha256_ayni",
        indirilen.suggested_filename == "yapilacaklar.txt" and sha(yol.read_bytes()) == sha(NOT),
        indirilen.suggested_filename,
    )
    sayfa.screenshot(path=str(CIKTI / "1-dosyalar-masaustu.png"))

    # F6-T02: aynı içerik başka adla
    ekle(("logo-kopya.png", "image/png", PNG))
    durum = sayfa.evaluate(DURUM_OKU)
    adim("ayni_icerik_bir_kez", len(durum["dosyalar"]) == 4 and len(durum["bloblar"]) == 3, str(len(durum["bloblar"])))

    # F6-T03: sınır aşan dosya
    ekle(("buyuk.bin", "application/octet-stream", b"\0" * (25 * 1024 * 1024 + 1)))
    uyari = sayfa.locator('[data-uyari="dosya"]').inner_text()
    durum = sayfa.evaluate(DURUM_OKU)
    adim(
        "sinir_asan_reddedildi",
        "çok büyük" in uyari and "25 MiB" in uyari and len(durum["dosyalar"]) == 4 and len(durum["bloblar"]) == 3,
        uyari,
    )
    sayfa.locator('[data-uyari="dosya"]').get_by_role("button", name="Tamam").click()

    # F6-T04: HTML düz metin, betik çalışmaz; görsel önizlenir
    dosya_kart("deneme.html").get_by_role("button", name="Önizle").click()
    kutu = sayfa.locator("dialog[open]")
    metin = kutu.locator('[data-onizleme="metin"]').inner_text()
    calisti = sayfa.evaluate("window.__calisti === 1")
    iframe = sayfa.locator("iframe").count()
    sayfa.screenshot(path=str(CIKTI / "2-onizleme-html.png"))
    kutu.get_by_role("button", name="Kapat").click()
    dosya_kart("logo.png").get_by_role("button", name="Önizle").click()
    gorsel = sayfa.locator("dialog[open] img")
    gorsel.wait_for()
    genislik = gorsel.evaluate("i => i.decode().then(() => i.naturalWidth)")
    sayfa.locator("dialog[open]").get_by_role("button", name="Kapat").click()
    adim(
        "onizleme_guvenli",
        "<script>" in metin and not calisti and iframe == 0 and genislik == 40,
        f"betik={calisti} iframe={iframe} genislik={genislik}",
    )

    # Arama ve filtre
    arama = sayfa.get_by_label("Dosyalarda ara")
    arama.fill("YAPILACAK")
    aranan = sayfa.locator(".dosya-kart h2").all_inner_texts()
    arama.fill("")
    sayfa.get_by_role("button", name=re.compile(r"^Görseller( \d+)?$")).click()
    gorseller = sorted(sayfa.locator(".dosya-kart h2").all_inner_texts())
    sayfa.get_by_role("button", name=re.compile(r"^Tümü( \d+)?$")).click()
    adim(
        "arama_ve_filtre",
        aranan == ["yapilacaklar.txt"] and gorseller == ["logo-kopya.png", "logo.png"],
        f"{aranan} {gorseller}",
    )

    # F6-T05: ortak içerikli dosyayı silerken etki uyarısı; sonra sonuncusu
    dosya_kart("logo.png").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    dosya_kart("logo.png").get_by_role("button", name="Kalıcı sil…").click()
    etki1 = sayfa.locator("dialog[open] [data-etki]").inner_text()
    sayfa.screenshot(path=str(CIKTI / "3-sil-etki.png"))
    sayfa.locator("dialog[open]").get_by_role("button", name="Vazgeç").click()
    sayfa.wait_for_timeout(200)
    vazgec = len(sayfa.evaluate(DURUM_OKU)["dosyalar"]) == 4
    dosya_kart("logo.png").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(400)
    durum = sayfa.evaluate(DURUM_OKU)
    korundu = sha(PNG) in durum["bloblar"] and len(durum["dosyalar"]) == 3
    sayfa.get_by_role("button", name=re.compile(r"^Tümü( \d+)?$")).click()
    dosya_kart("logo-kopya.png").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    dosya_kart("logo-kopya.png").get_by_role("button", name="Kalıcı sil…").click()
    etki2 = sayfa.locator("dialog[open] [data-etki]").inner_text()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(400)
    durum = sayfa.evaluate(DURUM_OKU)
    adim(
        "silme_etkisi",
        "1 başka" in etki1
        and vazgec
        and korundu
        and "de silinir" in etki2
        and sha(PNG) not in durum["bloblar"]
        and len(durum["bloblar"]) == 2,
        f"{etki1} | {etki2}",
    )
    sayfa.get_by_role("button", name=re.compile(r"^Tümü( \d+)?$")).click()

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "4-dosyalar-tablet-dikey.png"))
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
