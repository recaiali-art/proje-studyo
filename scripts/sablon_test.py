#!/usr/bin/env python3
"""F10-T01: şablondan proje (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/sablon_test.py app/dist [cikti-klasoru]

İlk projeye karar, prompt, görev (bitti, kanıtlı), not ve sürüm eklenir; proje "şablon"
etiketlenir. Proje listesinde "Şablondan yeni…" ile yeni proje oluşturulur: seçilen parçalar
yeni kimliklerle gelir, görev Yapılacak'a döner, sürüm gelmez, şablon değişmez. "+ Yeni proje"
varsayılanı boş projedir. Herhangi bir adım başarısızsa çıkış kodu 1 olur.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "sablon-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4335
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






TOHUM = """async (projeId) => {
  await new Promise((coz, reddet) => {
    const i = indexedDB.open('proje-studyo');
    i.onsuccess = () => {
      const db = i.result;
      const tx = db.transaction(['projeler', 'kararlar', 'gorevler', 'promptlar', 'surumler', 'notlar'], 'readwrite');
      const z = new Date().toISOString();
      const ortak = () => ({ id: crypto.randomUUID(), projeId, olusturma: z, guncelleme: z, rev: 1 });
      const pr = tx.objectStore('projeler').get(projeId);
      pr.onsuccess = () => tx.objectStore('projeler').put({ ...pr.result, etiketler: ['şablon'], rev: pr.result.rev + 1 });
      tx.objectStore('kararlar').put({ ...ortak(), no: 1, baslik: 'İnternetsiz çalış', baglam: '', karar: 'Ağ yok.', etkiler: '', durum: 'kabul' });
      tx.objectStore('gorevler').put({ ...ortak(), baslik: 'Lisans incelemesi', aciklama: '', durum: 'bitti', asama: 'F0', kanit: 'SBOM geçti', dosyaIdler: [], bitis: z });
      tx.objectStore('promptlar').put({ ...ortak(), baslik: 'Kod incele', govde: 'Şu kodu {{dil}} ile incele.', notlar: '', surumNo: 1, oncekiId: null });
      tx.objectStore('surumler').put({ ...ortak(), surum: '1.0.0', durum: 'yayinda', ozet: '', commit: '' });
      tx.objectStore('notlar').put({ ...ortak(), tur: 'not', baslik: 'Başlangıç notu', govde: 'Okunacaklar', etiketler: [] });
      tx.oncomplete = () => { db.close(); coz(); };
      tx.onerror = () => reddet(tx.error);
    };
  });
}"""

SAY = """(projeId) => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const turler = ['panolar', 'kararlar', 'gorevler', 'promptlar', 'surumler', 'notlar', 'dosyalar'];
    const tx = db.transaction(turler);
    const s = {};
    for (const t of turler) {
      const r = tx.objectStore(t).index('projeId').getAll(projeId);
      r.onsuccess = () => { s[t] = r.result.map((x) => ({ id: x.id, ad: x.baslik ?? x.ad ?? x.surum, durum: x.durum ?? null, no: x.no ?? null })); };
    }
    tx.oncomplete = () => { db.close(); coz(s); };
  };
})"""


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    kaynak_id = re.search(r"#/p/([0-9a-f-]{36})", sayfa.url).group(1)
    sayfa.evaluate(TOHUM, kaynak_id)
    once = sayfa.evaluate(SAY, kaynak_id)

    sayfa.goto(ADRES + "#/projeler")
    sayfa.get_by_role("button", name="+ Yeni proje").click()
    kutu = sayfa.locator("dialog[open]")
    bos_varsayilan = kutu.locator("[data-sablon-kaynak]").input_value() == "" and kutu.locator("[data-sablon-parcalar]").count() == 0
    secenekler = kutu.locator("[data-sablon-kaynak] option").all_inner_texts()
    kutu.get_by_role("button", name="Vazgeç").click()
    adim("bos_proje_varsayilan", bos_varsayilan and "Şablon: İlk proje" in secenekler, json.dumps(secenekler, ensure_ascii=False))

    sayfa.get_by_role("button", name="Şablondan yeni…").first.click()
    kutu = sayfa.locator("dialog[open]")
    secili = kutu.locator("[data-sablon-kaynak]").input_value() == kaynak_id
    parcalar = kutu.locator("[data-sablon-parcalar]")
    varsayilan = {ad: parcalar.get_by_label(ad, exact=False).is_checked() for ad in ["Tahtalar", "Kararlar", "Promptlar", "Görevler", "Notlar ve fikirler", "Dosyalar"]}
    parcalar.get_by_label("Notlar ve fikirler", exact=False).check()
    kutu.get_by_label("Ad", exact=True).fill("Kese")
    sayfa.screenshot(path=str(CIKTI / "1-sablondan-yeni.png"))
    kutu.get_by_role("button", name="Oluştur ve aç").click()
    sayfa.wait_for_url(re.compile(r"#/p/(?!" + kaynak_id + r")[0-9a-f-]{36}"), timeout=10000)
    yeni_id = re.search(r"#/p/([0-9a-f-]{36})", sayfa.url).group(1)
    adim("form_on_secili", secili and varsayilan == {"Tahtalar": True, "Kararlar": True, "Promptlar": True, "Görevler": True, "Notlar ve fikirler": False, "Dosyalar": False},
         json.dumps(varsayilan, ensure_ascii=False))

    yeni = sayfa.evaluate(SAY, yeni_id)
    sonra = sayfa.evaluate(SAY, kaynak_id)
    kaynak_idler = {x["id"] for l in once.values() for x in l}
    yeni_idler = {x["id"] for l in yeni.values() for x in l}
    adim(
        "F10-T01_yeni_kimlikler_ve_parcalar",
        yeni_id != kaynak_id and not (kaynak_idler & yeni_idler)
        and [x["ad"] for x in yeni["panolar"]] == ["Tahta"]
        and [(x["no"], x["ad"]) for x in yeni["kararlar"]] == [(1, "İnternetsiz çalış")]
        and [(x["ad"], x["durum"]) for x in yeni["gorevler"]] == [("Lisans incelemesi", "yapilacak")]
        and [x["ad"] for x in yeni["promptlar"]] == ["Kod incele"]
        and [x["ad"] for x in yeni["notlar"]] == ["Başlangıç notu"]
        and yeni["surumler"] == [] and yeni["dosyalar"] == [],
        json.dumps(yeni, ensure_ascii=False)[:400],
    )
    adim("sablon_degismedi", once == sonra)

    # Yeni projenin ekranları: kararlar ve görevler görünür; başlık yeni proje.
    sayfa.get_by_role("link", name="Kararlar", exact=True).click()
    sayfa.wait_for_selector(".karar-kart, [data-karar-no], .kararlar")
    sayfa.wait_for_timeout(300)
    kararlar_metin = sayfa.locator("main").inner_text()
    sayfa.get_by_role("link", name="Görevler", exact=True).click()
    sayfa.wait_for_selector('[data-sutun="yapilacak"]')
    yapilacak = sayfa.locator('[data-sutun="yapilacak"] h3').all_inner_texts()
    adim("ekranlarda_gorunur", "İnternetsiz çalış" in kararlar_metin and yapilacak == ["Lisans incelemesi"] and "Kese" in sayfa.locator("header, main").first.inner_text(),
         json.dumps(yapilacak, ensure_ascii=False))

    sayfa.goto(ADRES + "#/projeler")
    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.get_by_role("button", name="Şablondan yeni…").first.click()
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "2-sablon-tablet-dikey.png"))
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
