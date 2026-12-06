#!/usr/bin/env python3
"""F9: görevler ve aşama özeti (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/gorevler_test.py app/dist [cikti-klasoru]

İki görev eklenir; biri başlatılıp kanıt metni ve proje dosyasıyla bitirilir
(F9-T02). Aşama özeti açık işleri, aşama satırlarını ve son yayındaki sürümü
doğru gösterir (F9-T04). Aşama süzgeci, yenilemede kalıcılık, çöp ve dar ekran
denenir; 1280×800'de menünün tamamı görünür. Herhangi bir adım başarısızsa çıkış kodu 1 olur.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "gorevler-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4333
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



DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['gorevler']);
    const g = tx.objectStore('gorevler').getAll();
    tx.oncomplete = () => {
      db.close();
      coz(g.result.map((x) => ({ baslik: x.baslik, durum: x.durum, asama: x.asama, kanit: x.kanit, dosya: x.dosyaIdler.length, bitis: !!x.bitis, cop: !!x.copte })).sort((a, b) => a.baslik.localeCompare(b.baslik)));
    };
  };
})"""

# Sürüm ve dosya kaydı doğrudan eklenir (kendi ekranları ayrı testlerde).
TOHUM = """(projeId) => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['surumler', 'dosyalar'], 'readwrite');
    const z = new Date().toISOString();
    const ortak = { projeId, olusturma: z, guncelleme: z, rev: 1 };
    tx.objectStore('surumler').put({ ...ortak, id: crypto.randomUUID(), surum: '1.0.0', durum: 'yayinda', ozet: '', commit: '' });
    tx.objectStore('surumler').put({ ...ortak, id: crypto.randomUUID(), surum: '1.1.0', durum: 'plan', ozet: '', commit: '' });
    tx.objectStore('dosyalar').put({ ...ortak, id: crypto.randomUUID(), ad: 'tahta-kabul.png', mime: 'image/png', boyut: 3, sha256: 'a'.repeat(64) });
    tx.oncomplete = () => { db.close(); coz(); };
    tx.onerror = () => reddet(tx.error);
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




with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    menu_alt = sayfa.locator(".ana-menu").get_by_role("link", name="Yedek al").bounding_box()
    adim("menu_sigar", menu_alt is not None and menu_alt["y"] + menu_alt["height"] <= 800, json.dumps(menu_alt))
    proje_id = re.search(r"#/p/([0-9a-f-]{36})", sayfa.url).group(1)
    sayfa.evaluate(TOHUM, proje_id)
    sayfa.get_by_role("link", name="Görevler", exact=True).click()
    sayfa.wait_for_selector(".gorevler")
    adim("bos_durum", "Henüz" in sayfa.locator(".bos-durum").inner_text() and sayfa.url.endswith("/gorevler"))

    def yeni(baslik, asama):
        sayfa.get_by_role("button", name="+ Yeni görev").click()
        kutu = sayfa.locator("dialog[open]")
        kutu.get_by_label("Başlık").fill(baslik)
        kutu.get_by_label("Aşama").fill(asama)
        kutu.get_by_role("button", name="Kaydet").click()
        sayfa.locator("dialog[open]").wait_for(state="detached")

    def kart(baslik):
        return sayfa.locator(".gorev-kart").filter(has=sayfa.locator("h3", has_text=baslik))

    def sutun(d):
        return sayfa.locator(f'[data-sutun="{d}"] h3').all_inner_texts()

    yeni("Çizim araçları", "F4")
    yeni("Yedek testi", "F11")
    adim("iki_gorev_yapilacak", sorted(sutun("yapilacak")) == ["Yedek testi", "Çizim araçları"], json.dumps(sutun("yapilacak"), ensure_ascii=False))

    kart("Çizim").get_by_role("button", name="Başla").click()
    sayfa.wait_for_timeout(300)
    adim("basla_suruyor", sutun("suruyor") == ["Çizim araçları"])

    # F9-T02: bitir, kanıt metni ve dosya bağla
    kart("Çizim").get_by_role("button", name="Bitir…").click()
    kutu = sayfa.locator("dialog[open]")
    odak_kanitta = sayfa.evaluate("document.activeElement?.closest('label')?.textContent?.startsWith('Kanıt')") is True
    bitti_secili = kutu.get_by_role("radio", name="Bitti").get_attribute("aria-checked") == "true"
    uyari_bos = kutu.locator("[data-kanit-yok]").count() == 1
    kutu.get_by_label("Kanıt", exact=False).first.fill("tahta_kabul_test geçti: [PR 28](https://github.com/ornek/depo/pull/28)")
    kutu.get_by_label("tahta-kabul.png").check()
    sayfa.screenshot(path=str(CIKTI / "1-bitir-kanit.png"))
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    d = {x["baslik"]: x for x in sayfa.evaluate(DURUM_OKU)}
    k = kart("Çizim").locator("[data-kanit]")
    adim(
        "F9-T02_kanit_baglandi",
        odak_kanitta and bitti_secili and uyari_bos and sutun("bitti") == ["Çizim araçları"]
        and d["Çizim araçları"]["bitis"] and d["Çizim araçları"]["dosya"] == 1
        and k.locator("a", has_text="PR 28").get_attribute("href") == "https://github.com/ornek/depo/pull/28"
        and "tahta-kabul.png" in k.inner_text(),
        json.dumps({"odak": odak_kanitta, "bitti": bitti_secili, "uyari": uyari_bos, "kayit": d["Çizim araçları"]}, ensure_ascii=False),
    )

    # F9-T04: aşama özeti
    ozet = sayfa.locator("[data-ozet]")
    satirlar = ozet.locator("[data-asama]").all_inner_texts()
    adim(
        "F9-T04_asama_ozeti",
        ozet.locator("[data-ozet-acik]").inner_text() == "1" and ozet.locator("[data-ozet-surum]").inner_text() == "1.0.0"
        and len(satirlar) == 2 and "0 açık · 1/1 bitti" in satirlar[0] and "1 açık · 0/1 bitti" in satirlar[1],
        json.dumps(satirlar, ensure_ascii=False),
    )
    sayfa.screenshot(path=str(CIKTI / "2-gorevler-masaustu.png"))

    # Aşama süzgeci
    sayfa.locator(".gorevler").get_by_role("group", name="Aşama").get_by_role("button", name="F11").click()
    gorunen = sayfa.locator(".gorev-kart h3").all_inner_texts()
    sayfa.locator(".gorevler").get_by_role("group", name="Aşama").get_by_role("button", name="Tümü").click()
    adim("asama_suzgeci", gorunen == ["Yedek testi"], json.dumps(gorunen, ensure_ascii=False))

    # Yenilemede kalıcı; Yeniden aç bitişi siler
    sayfa.reload(wait_until="load")
    sayfa.wait_for_selector(".gorev-kart")
    kalici = sutun("bitti") == ["Çizim araçları"] and sutun("yapilacak") == ["Yedek testi"]
    kart("Çizim").get_by_role("button", name="Yeniden aç").click()
    sayfa.wait_for_timeout(300)
    d = {x["baslik"]: x for x in sayfa.evaluate(DURUM_OKU)}
    adim("kalici_ve_yeniden_ac", kalici and d["Çizim araçları"]["durum"] == "suruyor" and not d["Çizim araçları"]["bitis"]
         and d["Çizim araçları"]["kanit"].startswith("tahta_kabul"), json.dumps(d, ensure_ascii=False))

    # Çöp
    kart("Yedek").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    acik = sayfa.locator("[data-ozet-acik]").inner_text()
    sayfa.locator(".gorevler").get_by_role("group", name="Aşama").get_by_role("button", name=re.compile("^Çöp")).click()
    cop = sayfa.locator(".gorev-kart h3").all_inner_texts()
    sayfa.locator(".gorevler").get_by_role("group", name="Aşama").get_by_role("button", name="Tümü").click()
    adim("cop", acik == "1" and cop == ["Yedek testi"], f"{acik} {cop}")

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "3-gorevler-tablet-dikey.png"))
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
