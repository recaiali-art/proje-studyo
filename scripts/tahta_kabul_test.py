#!/usr/bin/env python3
"""F4: görsel tahtanın kabul testleri (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/tahta_kabul_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir. Araç çubuğu
düğmeleriyle çizilir; her adımda kayıt IndexedDB'den okunur, sayfa yenilenince korunur.
  F4-T01 şekil, ok ve metin; F4-T02 zihin haritası ve alt düğüm;
  F4-T03 kalem, silgi, geri al / yinele; F4-T04 yerel görsel (yenilemede görünür);
  F4-T07 düğümü sil ve geri al; F4-T09 Türkçe metin, kısayol çatışması yok;
  F4-T10 Ctrl+tekerlek ile yakınlaştırma, sayfa kaymaz (iki parmak tablette elle);
  F4-T11 tahta dışında Delete / Backspace tahta öğesini silmez;
  F4-T12 PNG ve .drawnix dışa aktarma, .drawnix'in başka tahtaya geri açılması;
         .drawnix olmayan dosya açılınca tahta değişmez, Türkçe uyarı çıkar.
F4-T05 scripts/tahtalar_test.py'de; F4-T06 (nota bağlama) scripts/notbagi_test.py'de; F4-T08 (Mermaid)
yama 0001 ile kapsam dışı; JPG ve SVG K-012 ile kapsam dışı.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import base64
import functools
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "tahta-kabul-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4330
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

# Açık tahtanın öğeleri: [tür, şekil, alt düğüm sayısı, metin]
DURUM_OKU = """() => new Promise((coz, reddet) => {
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
      const metin = (d) => JSON.stringify(d ?? '').match(/"text":"([^"]*)"/g)?.map((m) => JSON.parse(m.slice(7))).join(' ') ?? '';
      coz((pano?.icerik.children ?? []).map((e) => [e.type, e.shape ?? '', (e.children ?? []).length, metin({ t: e.text, d: e.data, c: e.type === 'mind' ? e.children : undefined })]));
    };
  };
})"""

# Dosya Sistemi API'si kapatılır: Drawnix indirme / dosya seçici yedeğine düşer (Windows'ta kaydetme penceresi açılır).
DOSYA_API_KAPAT = "delete window.showSaveFilePicker; delete window.showOpenFilePicker; delete window.showDirectoryPicker;"



def png_uret(genislik=96, yukseklik=64):
    """Ek paketsiz küçük PNG: sarı zemin, ortada kırmızı kare."""
    satirlar = b""
    sari, kirmizi = b"\xff\xc8\x3d", b"\xe0\x24\x4a"
    for y in range(yukseklik):
        satir = b"".join(kirmizi if abs(x - genislik / 2) < 16 and abs(y - yukseklik / 2) < 16 else sari for x in range(genislik))
        satirlar += b"\x00" + satir

    def parca(tur, veri):
        return struct.pack(">I", len(veri)) + tur + veri + struct.pack(">I", zlib.crc32(tur + veri) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", genislik, yukseklik, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + parca(b"IHDR", ihdr) + parca(b"IDAT", zlib.compress(satirlar)) + parca(b"IEND", b"")


PNG = png_uret()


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
    baglam.add_init_script(DOSYA_API_KAPAT)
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

    def durum():
        return sayfa.evaluate(DURUM_OKU)

    def turler():
        return [e[0] + (":" + e[1] if e[1] else "") for e in durum()]

    def kayit_bekle():
        sayfa.wait_for_timeout(500)
        sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)

    def arac(ad):
        sayfa.locator(f'.ps-tahta [aria-label="{ad}"]').first.click(force=True)
        sayfa.wait_for_timeout(200)

    def surukle(x1, y1, x2, y2):
        sayfa.mouse.move(X + x1, Y + y1)
        sayfa.mouse.down()
        sayfa.mouse.move(X + (x1 + x2) / 2, Y + (y1 + y2) / 2, steps=5)
        sayfa.mouse.move(X + x2, Y + y2, steps=10)
        sayfa.mouse.up()

    def bos_yere_tikla():
        arac("Seçim — V")
        sayfa.mouse.click(X + 850, Y + 470)
        sayfa.wait_for_timeout(200)

    # F4-T01: şekil, ok, metin
    arac("Şekil")
    arac("Dikdörtgen — R")
    surukle(100, 150, 250, 230)
    kayit_bekle()
    bos_yere_tikla()
    arac("Ok — A")
    surukle(100, 300, 300, 320)
    kayit_bekle()
    bos_yere_tikla()
    arac("Metin — T")
    sayfa.mouse.click(X + 400, Y + 300)
    sayfa.wait_for_timeout(400)
    kayit_bekle()
    once = turler()
    ac()
    sonra = turler()
    adim(
        "F4-T01_sekil_ok_metin",
        once == ["geometry:rectangle", "arrow-line:straight", "geometry:text"] and sonra == once,
        json.dumps(sonra),
    )
    sayfa.screenshot(path=str(CIKTI / "1-sekil-ok-metin.png"))

    # F4-T09: Türkçe metin; düzenlerken m/t/p kısayolları araç değiştirmez; IME bileşimi kaybolmaz
    sayfa.locator(".ps-tahta .plait-text-container", has_text="Metin").last.dblclick()
    sayfa.wait_for_timeout(400)
    duzenleniyor = sayfa.evaluate("!!document.activeElement?.closest('.plait-text-container')")
    sayfa.keyboard.press("Control+a")
    sayfa.keyboard.type("Merhaba ğüşıöç İĞÜŞÖÇ mtp ")
    cdp = baglam.new_cdp_session(sayfa)
    cdp.send("Input.imeSetComposition", {"text": "gü", "selectionStart": 2, "selectionEnd": 2})
    cdp.send("Input.imeSetComposition", {"text": "gül", "selectionStart": 3, "selectionEnd": 3})
    cdp.send("Input.insertText", {"text": "gül"})
    sayfa.wait_for_timeout(200)
    bos_yere_tikla()
    kayit_bekle()
    ac()
    metin = durum()[2][3]
    adim(
        "F4-T09_turkce_ve_kisayol",
        duzenleniyor and metin == "Merhaba ğüşıöç İĞÜŞÖÇ mtp gül" and len(durum()) == 3,
        json.dumps({"duzenleme": duzenleniyor, "metin": metin, "oge": len(durum())}, ensure_ascii=False),
    )

    # F4-T02: zihin haritası, alt düğüm ekle (Tab), yenilemede kalıcı
    arac("Zihin haritası — M")
    sayfa.mouse.move(X + 650, Y + 180, steps=3)
    sayfa.mouse.move(X + 700, Y + 200, steps=5)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(500)
    kayit_bekle()

    def dugum(ad):
        return sayfa.locator(".ps-tahta .plait-text-container", has_text=ad).last

    def alt_dugum_ekle(ust, ad):
        dugum(ust).click()
        sayfa.wait_for_timeout(200)
        sayfa.keyboard.press("Tab")
        sayfa.wait_for_timeout(300)
        sayfa.keyboard.type(ad)
        sayfa.keyboard.press("Escape")
        sayfa.wait_for_timeout(200)

    arac("Seçim — V")
    alt_dugum_ekle("Ana konu", "Dal bir")
    alt_dugum_ekle("Ana konu", "Dal iki")
    bos_yere_tikla()
    kayit_bekle()
    ac()
    zh = [e for e in durum() if e[0] == "mind"]
    adim("F4-T02_zihin_haritasi", len(zh) == 1 and zh[0][2] == 2 and zh[0][3] == "Ana konu Dal bir Dal iki", json.dumps(zh, ensure_ascii=False))
    sayfa.screenshot(path=str(CIKTI / "2-zihin-haritasi.png"))

    # F4-T07: düğümü sil, geri al, yinele
    arac("Seçim — V")
    dugum("Dal bir").click()
    sayfa.wait_for_timeout(200)
    sayfa.keyboard.press("Delete")
    kayit_bekle()
    silindi = [e for e in durum() if e[0] == "mind"][0]
    sayfa.keyboard.press("Control+z")
    kayit_bekle()
    geri = [e for e in durum() if e[0] == "mind"][0]
    sayfa.keyboard.press("Control+Shift+z")
    kayit_bekle()
    yine = [e for e in durum() if e[0] == "mind"][0]
    sayfa.keyboard.press("Control+z")
    kayit_bekle()
    ac()
    son = [e for e in durum() if e[0] == "mind"][0]
    adim(
        "F4-T07_dugum_sil_geri_al",
        silindi[2] == 1 and "Dal bir" not in silindi[3] and geri[2] == 2 and yine[2] == 1 and son[3] == "Ana konu Dal bir Dal iki",
        json.dumps([silindi[3], geri[3], yine[3], son[3]], ensure_ascii=False),
    )

    # F4-T03: kalem ve silgi; geri al / yinele düğmeleri
    def sayi(tur):
        return sum(1 for e in durum() if e[0] == tur)

    arac("Kalem — P")
    surukle(100, 450, 300, 500)
    kayit_bekle()
    kalem = sayi("freehand")
    arac("Kalem — P")
    arac("Silgi — E")
    surukle(150, 430, 250, 520)
    kayit_bekle()
    silgi = sayi("freehand")
    arac("Geri al")
    kayit_bekle()
    geri = sayi("freehand")
    arac("Yinele")
    kayit_bekle()
    yine = sayi("freehand")
    arac("Geri al")
    kayit_bekle()
    ac()
    son = sayi("freehand")
    adim("F4-T03_kalem_silgi_geri_al", [kalem, silgi, geri, yine, son] == [1, 0, 1, 0, 1], str([kalem, silgi, geri, yine, son]))

    # F4-T11: tahtada öğe seçiliyken tahta dışında Delete / Backspace öğeyi silmez
    arac("Seçim — V")
    dugum("Ana konu").click()
    sayfa.wait_for_timeout(200)
    once = len(durum())
    sayfa.locator("h1").click()
    sayfa.keyboard.press("Delete")
    sayfa.keyboard.press("Backspace")
    sayfa.wait_for_timeout(300)
    baslik_sonrasi = len(durum())
    dugum("Ana konu").click()
    sayfa.get_by_role("button", name=re.compile("^Tahtalar")).click()
    yonetim = sayfa.locator("dialog[open]")
    yonetim.get_by_role("button", name="Yeniden adlandır").first.click()
    girdi = sayfa.locator("dialog[open]").last.get_by_label("Ad")
    girdi.press("End")
    girdi.press("Backspace")
    girdi.press("Delete")
    sayfa.locator("dialog[open]").last.get_by_role("button", name="Vazgeç").click()
    yonetim.get_by_role("button", name="Kapat").click()
    sayfa.wait_for_timeout(300)
    form_sonrasi = len(durum())
    adim("F4-T11_disarida_delete", once == baslik_sonrasi == form_sonrasi, str([once, baslik_sonrasi, form_sonrasi]))

    # F4-T10: Ctrl+tekerlek (dokunmatik yüzey kıstırma) tuvali yakınlaştırır, sayfa kaymaz
    bos_yere_tikla()
    zum = sayfa.locator(".ps-tahta .zoom-menu-trigger")
    zum_once = zum.inner_text()
    sayfa.mouse.move(X + 500, Y + 350)
    sayfa.keyboard.down("Control")
    for _ in range(4):
        sayfa.mouse.wheel(0, -120)
        sayfa.wait_for_timeout(80)
    sayfa.keyboard.up("Control")
    sayfa.wait_for_timeout(400)
    zum_sonra = zum.inner_text()
    kayma = sayfa.evaluate("[window.scrollX, window.scrollY, document.documentElement.scrollWidth > window.innerWidth]")
    adim("F4-T10_yakinlastirma", zum_once != zum_sonra and kayma == [0, 0, False], f"{zum_once} → {zum_sonra}, kayma {kayma}")

    # F4-T04: yerel görsel ekle; yenilemede ve internetsiz görünür
    gorsel = CIKTI / "kucuk.png"
    gorsel.write_bytes(PNG)
    bos_yere_tikla()
    with sayfa.expect_file_chooser() as secici:
        arac("Görsel — Cmd+U")
    secici.value.set_files(str(gorsel))
    sayfa.wait_for_timeout(800)
    kayit_bekle()
    gorsel_kayitli = sayi("image")
    ac()
    yuklu = sayfa.evaluate("""() => [...document.querySelectorAll('.ps-tahta image, .ps-tahta img')].map((g) => [
        g.getAttribute('href') || g.getAttribute('xlink:href') || g.getAttribute('src') || '', g.getBoundingClientRect().width])""")
    beklenen = "data:image/png;base64," + base64.b64encode(PNG).decode()
    adim(
        "F4-T04_yerel_gorsel",
        gorsel_kayitli == 1 and len(yuklu) == 1 and yuklu[0][0] == beklenen and yuklu[0][1] > 0,
        f"kayıt {gorsel_kayitli}, çizilen {len(yuklu)}, veri {'aynı' if yuklu and yuklu[0][0] == beklenen else 'farklı'}",
    )
    sayfa.screenshot(path=str(CIKTI / "3-tahta-tum-ogeler.png"))

    # F4-T12: PNG ve .drawnix dışa aktar; .drawnix yeni tahtada açılınca aynı içerik gelir
    def menu():
        bos_yere_tikla()
        arac("Uygulama menüsü")

    menu()
    sayfa.get_by_role("button", name="Görsel olarak dışa aktar", exact=True).click()
    with sayfa.expect_download() as bekleyen:
        sayfa.get_by_role("button", name="PNG", exact=True).click()
    png_yolu = CIKTI / "disa-aktarim.png"
    bekleyen.value.save_as(str(png_yolu))
    png = png_yolu.read_bytes()
    genislik, yukseklik = int.from_bytes(png[16:20], "big"), int.from_bytes(png[20:24], "big")
    png_tamam = png[:8] == PNG[:8] and genislik > 100 and yukseklik > 50

    menu()
    with sayfa.expect_download() as bekleyen:
        sayfa.get_by_role("button", name="Farklı kaydet", exact=True).click()
    dosya_yolu = CIKTI / "disa-aktarim.drawnix"
    bekleyen.value.save_as(str(dosya_yolu))
    veri = json.loads(dosya_yolu.read_text(encoding="utf-8"))
    ad_tamam = bekleyen.value.suggested_filename.endswith(".drawnix")
    icerik = [e["type"] for e in veri.get("elements", [])]
    asil = [e[0] for e in durum()]

    sayfa.get_by_role("button", name="Yeni tahta").click()
    sayfa.wait_for_function("() => document.querySelector('.tahta-sekme.secili')?.textContent === 'Tahta 2'")
    kayit_bekle()
    menu()
    with sayfa.expect_file_chooser() as secici:
        sayfa.get_by_role("button", name="Aç", exact=True).click()
    secici.value.set_files(str(dosya_yolu))
    sayfa.wait_for_timeout(800)
    kayit_bekle()
    ac()
    acilan = durum()
    adim(
        "F4-T12_disa_aktarma",
        png_tamam and ad_tamam and veri.get("type") == "drawnix" and icerik == asil and [e[0] for e in acilan] == asil
        and acilan[3][3] == "Ana konu Dal bir Dal iki",
        json.dumps({"png": [genislik, yukseklik], "dosya": bekleyen.value.suggested_filename, "oge": icerik, "acilan": [e[0] for e in acilan]}),
    )
    sayfa.screenshot(path=str(CIKTI / "4-drawnix-acildi.png"))

    # Menü → Aç ile .drawnix olmayan dosya (dışa aktarılan PNG): tahta değişmez, Türkçe uyarı çıkar
    once = durum()
    menu()
    with sayfa.expect_file_chooser() as secici:
        sayfa.get_by_role("button", name="Aç", exact=True).click()
    secici.value.set_files(str(png_yolu))
    sayfa.wait_for_timeout(800)
    uyari = sayfa.locator('[data-uyari="dosya-siniri"]')
    uyari_metni = uyari.inner_text() if uyari.count() else ""
    adim(
        "F4-T12_yanlis_dosya_uyarisi",
        "tahta dosyası değil" in uyari_metni and durum() == once and not sayfa_hatalari,
        uyari_metni[:80],
    )

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(400)
    sayfa.screenshot(path=str(CIKTI / "5-tablet-dikey.png"))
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
