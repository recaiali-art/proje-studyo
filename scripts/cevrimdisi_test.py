#!/usr/bin/env python3
"""F0-T06: derlenmiş uygulamanın internetsiz yeniden açılış testi.

Kullanım: python3 -I scripts/cevrimdisi_test.py app/dist [cikti-klasoru]

1. app/dist yerel bir sunucudan (127.0.0.1) açılır; dış adreslere giden
   her istek engellenir ve kaydedilir.
2. Servis çalışanı hazır olunca tahtaya bir zihin haritası eklenir ve
   IndexedDB'ye kaydedildiği doğrulanır.
3. Sunucu tamamen kapatılır ve tarayıcı çevrimdışı yapılır.
4. Sayfa yeniden yüklenir ve aynı adres yeni bir sekmede açılır; uygulama
   açılmalı, tahta verisi geri gelmeli, sayfa hatası olmamalı.
5. Dosya boyutu sınırları (K-010): sınırı aşan dosya sürükle-bırak,
   yapıştırma, Windows dosya seçicisi ve Android dosya seçicisi yollarında
   reddedilmeli ve Türkçe uyarı görünmeli; küçük görsel eklenebilmeli.
Ayrıca K-011 için açılış süreleri 4x yavaşlatılmış işlemciyle (tablet
vekili) ölçülür ve sonuc.json'a yazılır; bunlar şimdilik yalnız bilgidir.
6. F12-T01: hâlâ internetsizken tüm bölümler açılır, not eklenir, yedek ve
   devir paketi ZIP olarak indirilir.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import base64
import functools
import http.server
import json
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

KOK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "cevrimdisi-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4319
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

TAHTA_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const g = db.transaction('panolar').objectStore('panolar').getAll();
    g.onsuccess = () => { db.close(); coz(g.result.length ? g.result[0].icerik.children.length : -1); };
    g.onerror = () => reddet(g.error);
  };
})"""


# K-011 vekili: CI makinesinde 4x yavaş işlemci ≈ orta sınıf Android tablet.
YAVASLATMA = 4
ILK_ACILIS_HEDEF_MS = 3000
CEVRIMDISI_ACILIS_HEDEF_MS = 2000
# Tahta çizildiğinde (Drawnix svg + kayıt okundu) geçen süre, gezinme başından.
ACILIS_SURESI = """() => new Promise((coz) => {
  const bak = () => document.querySelector('.tahta svg') && document.querySelector('[data-kayit="kaydedildi"]')
    ? coz(Math.round(performance.now())) : requestAnimationFrame(bak);
  bak();
})"""
MiB = 1024 * 1024
KUCUK_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=="
)
# Sayfada sahte (sıfır dolu) büyük dosya ile sürükle-bırak / yapıştırma olayı.
BUYUK_OLAY = """([tur, bayt]) => {
  const dt = new DataTransfer();
  dt.items.add(new File([new Uint8Array(bayt)], 'buyuk.png', { type: 'image/png' }));
  const hedef = document.querySelector('.tahta svg') || document.querySelector('.tahta');
  const olay = tur === 'drop'
    ? new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: 400, clientY: 300 })
    : new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
  hedef.dispatchEvent(olay);
  return olay.defaultPrevented;
}"""
# Windows yolu: showOpenFilePicker'ı, büyük dosya döndüren sahtesiyle değiştirir.
SAHTE_SECICI = """([ad, bayt]) => {
  window.showOpenFilePicker = async () => [{
    kind: 'file', name: ad,
    getFile: async () => new File([new Uint8Array(bayt)], ad, { type: 'image/png' }),
  }];
}"""


def yonlendir(rota):
    url = rota.request.url
    if url.startswith(ADRES):
        rota.continue_()
    else:
        engellenen.append(url)
        rota.abort()


def adim(ad, kosul, ayrinti=""):
    sonuc["adimlar"][ad] = {"basarili": bool(kosul), "ayrinti": ayrinti}
    print(("TAMAM " if kosul else "HATA  ") + ad + (f" — {ayrinti}" if ayrinti else ""))
    return kosul


def uyari_bekle(sayfa, icerik):
    seridi = sayfa.locator('[data-uyari="dosya-siniri"]')
    try:
        seridi.wait_for(timeout=5000)
    except Exception:
        return False, "uyarı görünmedi"
    metin = seridi.locator("span").inner_text()
    sayfa.get_by_role("button", name="Uyarıyı kapat").click()
    return icerik in metin, metin


def tahtaya_odaklan(sayfa):
    kutu = sayfa.locator(".tahta").bounding_box()
    sayfa.mouse.click(kutu["x"] + 150, kutu["y"] + 500)


with sync_playwright() as p:
    tarayici = p.chromium.launch()

    # K-011 ölçümü: soğuk ilk açılış ve internetsiz yeniden açılış, 4x yavaş işlemci.
    olcum = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    olcum.route("**/*", yonlendir)
    olcum_sayfa = olcum.new_page()
    olcum.new_cdp_session(olcum_sayfa).send("Emulation.setCPUThrottlingRate", {"rate": YAVASLATMA})
    olcum_sayfa.goto(ADRES, wait_until="commit")
    ilk_ms = olcum_sayfa.evaluate(ACILIS_SURESI)
    olcum_sayfa.wait_for_function("navigator.serviceWorker.ready.then(() => true)", timeout=60000)
    olcum_sayfa.wait_for_timeout(2000)  # servis çalışanı önbelleği dolsun
    olcum.set_offline(True)
    olcum_sayfa.reload(wait_until="commit")
    cevrimdisi_ms = olcum_sayfa.evaluate(ACILIS_SURESI)
    olcum.close()
    sonuc["olcum"] = {
        "not": f"Vekil ölçüm: CI makinesi, işlemci {YAVASLATMA}x yavaş. Gerçek tablette ayrıca ölçülür.",
        "ilk_acilis_ms": ilk_ms,
        "ilk_acilis_hedef_ms": ILK_ACILIS_HEDEF_MS,
        "cevrimdisi_acilis_ms": cevrimdisi_ms,
        "cevrimdisi_acilis_hedef_ms": CEVRIMDISI_ACILIS_HEDEF_MS,
    }
    print(f"BİLGİ ilk açılış {ilk_ms} ms (hedef ≤{ILK_ACILIS_HEDEF_MS}), "
          f"internetsiz yeniden açılış {cevrimdisi_ms} ms (hedef ≤{CEVRIMDISI_ACILIS_HEDEF_MS}), "
          f"işlemci {YAVASLATMA}x yavaş")

    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_function("navigator.serviceWorker.ready.then(() => true)", timeout=30000)
    sayfa.reload(wait_until="load")
    kontrol = sayfa.evaluate("!!navigator.serviceWorker.controller")
    adim("servis_calisani_kontrolde", kontrol)
    sayfa.wait_for_selector('[data-cevrimdisi="hazir"]', timeout=15000)
    adim("arayuz_cevrimdisi_hazir_diyor", True)

    # Zihin haritası aracı (kısayol M) ile tahtaya tıklayarak öğe ekle.
    kutu = sayfa.locator(".tahta").bounding_box()
    sayfa.mouse.click(kutu["x"] + 300, kutu["y"] + 250)
    sayfa.keyboard.press("m")
    sayfa.mouse.move(kutu["x"] + 600, kutu["y"] + 350, steps=5)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(300)
    sayfa.keyboard.press("Escape")
    sayfa.mouse.click(kutu["x"] + 150, kutu["y"] + 500)
    once = -1
    for _ in range(40):
        sayfa.wait_for_timeout(250)
        once = sayfa.evaluate(TAHTA_OKU)
        if once > 0:
            break
    adim("tahta_kaydedildi", once > 0, f"öğe sayısı {once}")
    sayfa.screenshot(path=str(CIKTI / "1-cevrimici.png"))

    sunucu.shutdown()
    sunucu.server_close()
    baglam.set_offline(True)

    sayfa.reload(wait_until="load")
    sayfa.wait_for_selector(".ust", timeout=15000)
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sonra = sayfa.evaluate(TAHTA_OKU)
    adim("cevrimdisi_yeniden_yukleme", sonra == once, f"öğe sayısı {sonra}")
    sayfa.wait_for_timeout(1000)
    # Yama 0002: Drawnix arayüzü ve yeni zihin haritası metni Türkçe olmalı.
    turkce_arac = sayfa.locator('[aria-label="Zihin haritası — M"]').count()
    turkce_metin = sayfa.locator(".tahta").get_by_text("Ana konu").count()
    adim("drawnix_turkce", turkce_arac > 0 and turkce_metin > 0, f"araç {turkce_arac}, düğüm {turkce_metin}")
    sayfa.screenshot(path=str(CIKTI / "2-cevrimdisi-yeniden.png"))

    yeni = baglam.new_page()
    yeni.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
    yeni.goto(ADRES, wait_until="load")
    yeni.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    yeni.wait_for_timeout(1000)
    adim("cevrimdisi_yeni_sekme", yeni.locator(".tahta svg").count() > 0)
    yeni.screenshot(path=str(CIKTI / "3-cevrimdisi-yeni-sekme.png"))

    # K-010: dosya boyutu sınırları (hâlâ internetsiz).
    tahtaya_odaklan(yeni)
    sayi = yeni.evaluate(TAHTA_OKU)
    for tur in ("drop", "paste"):
        engellendi = yeni.evaluate(BUYUK_OLAY, [tur, 26 * MiB])
        tamam, metin = uyari_bekle(yeni, "25 MiB")
        adim(f"sinir_{tur}_reddedildi", engellendi and tamam, metin)

    # Android yolu: gizli <input type="file">. Önce küçük görsel eklenebilmeli.
    android = baglam.new_page()
    android.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
    android.add_init_script("delete window.showOpenFilePicker")
    android.goto(ADRES, wait_until="load")
    android.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    android.wait_for_timeout(500)
    for ad, veri, beklenen in (
        ("buyuk.png", bytes(26 * MiB), "25 MiB"),
        ("kucuk.png", KUCUK_PNG, None),
    ):
        tahtaya_odaklan(android)
        with android.expect_file_chooser() as secici:
            android.keyboard.press("Control+u")
        secici.value.set_files({"name": ad, "mimeType": "image/png", "buffer": veri})
        if beklenen:
            tamam, metin = uyari_bekle(android, beklenen)
            adim("sinir_android_secici_reddedildi", tamam, metin)
        else:
            yeni_sayi = sayi
            for _ in range(40):
                android.wait_for_timeout(250)
                yeni_sayi = android.evaluate(TAHTA_OKU)
                if yeni_sayi > sayi:
                    break
            uyari_yok = android.locator('[data-uyari="dosya-siniri"]').count() == 0
            adim("kucuk_gorsel_eklendi", yeni_sayi > sayi and uyari_yok, f"öğe sayısı {sayi} → {yeni_sayi}")
    android.screenshot(path=str(CIKTI / "4-sinir-android.png"))

    # Windows yolu: showOpenFilePicker (sahte seçici). Görsel 25 MiB, pano 20 MiB.
    for ad, bayt, beklenen in (("buyuk.png", 26 * MiB, "25 MiB"), ("pano.drawnix", 21 * MiB, "20 MiB")):
        win = baglam.new_page()
        win.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
        win.add_init_script(script=f"({SAHTE_SECICI})({json.dumps([ad, bayt])})")
        win.goto(ADRES, wait_until="load")
        win.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
        win.wait_for_timeout(500)
        tahtaya_odaklan(win)
        win.keyboard.press("Control+u")
        tamam, metin = uyari_bekle(win, beklenen)
        adim(f"sinir_windows_secici_{ad.split('.')[-1]}_reddedildi", tamam, metin)
        win.close()

    # F12-T01: internetsizken ana bölümler açılır, kayıt eklenir, dönüşümler (yedek ZIP, devir ZIP) çalışır.
    proje_id = re.search(r"#/p/([0-9a-f-]{36})", yeni.url).group(1)
    acilmayan = []
    for bolum in ["notlar", "kararlar", "gorevler", "promptlar", "yontemler", "surumler", "dosyalar"]:
        yeni.goto(ADRES + f"#/p/{proje_id}/{bolum}")
        yeni.wait_for_timeout(400)
        if not yeni.get_by_role("button", name=re.compile(r"^\+ Yeni|Dosya ekle")).count() and bolum != "dosyalar":
            acilmayan.append(bolum)
    for ekran in ["projeler", "ara", "yedek", "ayarlar"]:
        yeni.goto(ADRES + f"#/{ekran}")
        yeni.wait_for_timeout(400)
        if not yeni.locator("main h1").count():
            acilmayan.append(ekran)
    yeni.goto(ADRES + f"#/p/{proje_id}/notlar")
    yeni.get_by_role("button", name=re.compile(r"^\+ Yeni")).click()
    kutu = yeni.locator("dialog[open]")
    kutu.get_by_label("Başlık").fill("İnternetsiz not")
    kutu.get_by_label("Metin").fill("Ağ kapalıyken yazıldı.")
    kutu.get_by_role("button", name="Kaydet").click()
    yeni.wait_for_selector("text=İnternetsiz not")
    yeni.goto(ADRES + "#/yedek")
    with yeni.expect_download() as indirilen:
        yeni.get_by_role("button", name="Yedeği indir").click()
    yedek = Path(indirilen.value.path()).read_bytes()
    yeni.goto(ADRES + "#/projeler")
    yeni.get_by_role("button", name="Devir paketi…").first.click()
    with yeni.expect_download() as indirilen:
        yeni.locator("dialog[open]").get_by_role("button", name="Paketi indir").click()
    devir = Path(indirilen.value.path()).read_bytes()
    yeni.keyboard.press("Escape")
    adim("F12-T01_bolumler_ve_donusumler_internetsiz",
         not acilmayan and yedek[:2] == b"PK" and devir[:2] == b"PK" and "İnternetsiz not".encode() in yedek,
         f"açılmayan {acilmayan}; yedek {len(yedek)} B, devir {len(devir)} B")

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
