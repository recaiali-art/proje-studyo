#!/usr/bin/env python3
"""U02: tüm projelerde ortak aramanın gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/arama_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
İlk projenin tahtasına zihin haritası eklenir; ikinci ve arşivdeki projeye
not, karar, görev, prompt, sürüm ve dosya künyesi doğrudan IndexedDB'ye yazılır.
Menüdeki "Ara" açılır; Türkçe katlamalı arama bütün bölümleri bulur, çöp ve
arşiv gelmez, eşleşme vurgulanır, tür filtresi çalışır. Karar sonucuna
tıklayınca Kararlar bölümü sorgu dolu açılır, geri dönünce arama durur, menüden
gelince bölüm araması boştur. Tahta düğümü sonucu tahtayı öğeyle açar; not
sonucu notu açar. Masaüstü ve tablet dikey ekran görüntüleri yazılır, 360 px'te
yatay taşma olmamalı. Herhangi bir adım başarısızsa çıkış kodu 1 olur.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "arama-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4351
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

# İkinci proje ve arşivdeki proje; kayıtlar uygulamanın şemasıyla doğrudan yazılır.
TOHUM = """() => new Promise((coz, reddet) => {
  const z = new Date().toISOString();
  const o = (x) => ({ id: crypto.randomUUID(), olusturma: z, guncelleme: z, rev: 1, ...x });
  const pb = o({ ad: 'Kese', aciklama: 'Bütçe defteri', durum: 'aktif', etiketler: [] });
  const pc = o({ ad: 'Eski iş', aciklama: '', durum: 'arsiv', etiketler: [] });
  const kayitlar = {
    projeler: [pb, pc],
    notlar: [
      o({ projeId: pb.id, tur: 'fikir', baslik: 'Renkler', govde: 'IŞIK tema için **sarı** ton', etiketler: [] }),
      o({ projeId: pb.id, tur: 'not', baslik: 'Çöpteki ışık', govde: '', etiketler: [], copte: true }),
      o({ projeId: pc.id, tur: 'not', baslik: 'Arşivdeki ışık', govde: '', etiketler: [] }),
    ],
    kararlar: [
      o({ projeId: pb.id, no: 3, baslik: 'Veri yerelde kalır', baglam: 'Işık hızında açılış', karar: 'IndexedDB', etkiler: '', durum: 'kabul' }),
      o({ projeId: pb.id, no: 31, baslik: 'Başka karar', baglam: '', karar: '', etkiler: '', durum: 'onerildi' }),
    ],
    gorevler: [o({ projeId: pb.id, baslik: 'Yedek testi', aciklama: '', durum: 'yapilacak', asama: 'F11', kanit: 'ışık kanıtı', dosyaIdler: [], bitis: null })],
    promptlar: [o({ projeId: pb.id, baslik: 'Özet yaz', govde: 'Metni ışık gibi kısa özetle', notlar: '', surumNo: 1, oncekiId: null })],
    surumler: [o({ projeId: pb.id, surum: '1.0.0', durum: 'yayinda', ozet: 'İlk yayın', commit: 'abc123' })],
    dosyalar: [o({ projeId: pb.id, ad: 'logo-ışık.png', mime: 'image/png', boyut: 10, sha256: '0'.repeat(64) })],
  };
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(Object.keys(kayitlar), 'readwrite');
    for (const [tur, liste] of Object.entries(kayitlar)) for (const k of liste) tx.objectStore(tur).put(k);
    tx.oncomplete = () => { db.close(); coz(true); };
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


def sonuc_turleri(sayfa):
    return sorted(sayfa.locator(".arama-kart").evaluate_all("(l) => l.map((e) => e.dataset.tur)"))


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)

    # İlk projenin tahtasına zihin haritası ("Ana konu") ekle.
    kutu = sayfa.locator(".tahta").bounding_box()
    sayfa.mouse.click(kutu["x"] + 300, kutu["y"] + 250)
    sayfa.keyboard.press("m")
    sayfa.mouse.move(kutu["x"] + 600, kutu["y"] + 350, steps=5)
    sayfa.mouse.down()
    sayfa.mouse.up()
    sayfa.wait_for_timeout(400)
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sayfa.wait_for_timeout(1500)
    sayfa.evaluate(TOHUM)

    # Menüden Ara
    sayfa.get_by_role("link", name="Ara", exact=True).click()
    sayfa.wait_for_selector(".arama-ekrani .bos-durum", timeout=8000)
    kutu_ara = sayfa.get_by_label("Tüm projelerde ara")
    adim(
        "menuden_acilir",
        sayfa.url.endswith("#/ara") and "Bütün projelerde" in sayfa.locator(".bos-durum").inner_text()
        and sayfa.evaluate("document.activeElement?.getAttribute('aria-label')") == "Tüm projelerde ara",
        sayfa.url.split("#")[-1],
    )

    kutu_ara.fill("ı")
    tek_harf = sayfa.locator(".arama-kart").count() == 0
    kutu_ara.fill("IŞIK")
    sayfa.wait_for_selector(".arama-kart")
    turler = sonuc_turleri(sayfa)
    basliklar = " | ".join(sayfa.locator(".arama-baslik").all_inner_texts())
    adim(
        "tum_bolumler_cop_arsiv_haric",
        tek_harf
        and turler == ["dosyalar", "gorevler", "kararlar", "notlar", "promptlar"]
        and "Çöpteki" not in basliklar and "Arşivdeki" not in basliklar,
        f"{turler} {basliklar}",
    )
    durum = sayfa.locator(".arama-durumu").inner_text()
    vurgular = sayfa.locator(".arama-sonuclari mark").all_inner_texts()
    adim("sayi_ve_vurgu", durum == "5 sonuç" and "IŞIK" in vurgular and "ışık" in vurgular, f"{durum} {vurgular[:6]}")
    adim("adreste_sorgu", sayfa.url.endswith("#/ara/I%C5%9EIK"), sayfa.url.split("#")[-1])
    sayfa.screenshot(path=str(CIKTI / "1-arama-masaustu.png"))

    sayfa.get_by_role("button", name=re.compile(r"^Notlar \d+$")).click()
    filtreli = sonuc_turleri(sayfa)
    sayfa.get_by_role("button", name=re.compile(r"^Tümü \d+$")).click()
    adim("tur_filtresi", filtreli == ["notlar"] and len(sonuc_turleri(sayfa)) == 5, str(filtreli))

    # Karar: tam numara, bölüme sorguyla geçiş, geri dönüş
    kutu_ara.fill("k-3")
    sayfa.wait_for_timeout(200)
    kararlar = sayfa.locator(".arama-baslik").all_inner_texts()
    adim("karar_numarasi_tam", kararlar == ["K-3 · Veri yerelde kalır"], str(kararlar))
    sayfa.locator(".arama-kart").first.locator("a").click()
    sayfa.wait_for_selector(".karar-kart")
    bolum_arama = sayfa.get_by_label("Kararlarda ara").input_value()
    gorunen = sayfa.locator(".karar-no").all_inner_texts()
    adim("bolume_sorguyla_gecer", sayfa.url.endswith("/kararlar") and bolum_arama == "k-3" and gorunen == ["K-3"], f"{bolum_arama!r} {gorunen}")
    sayfa.go_back()
    sayfa.wait_for_selector(".arama-kart")
    adim("geri_donunce_arama_durur", sayfa.get_by_label("Tüm projelerde ara").input_value() == "k-3", sayfa.url.split("#")[-1])
    sayfa.go_forward()
    sayfa.wait_for_selector(".karar-kart")
    sayfa.get_by_role("link", name="Notlar", exact=True).click()
    sayfa.wait_for_selector(".notlar")
    sayfa.get_by_role("link", name="Kararlar", exact=True).click()
    sayfa.wait_for_selector(".karar-kart")
    adim("menuden_gelince_bos", sayfa.get_by_label("Kararlarda ara").input_value() == "")

    # Not sonucu notu açar
    sayfa.get_by_role("link", name="Ara", exact=True).click()
    sayfa.get_by_label("Tüm projelerde ara").fill("renkler")
    sayfa.wait_for_selector(".arama-kart")
    sayfa.locator(".arama-kart").first.locator("a").click()
    sayfa.wait_for_timeout(600)
    pencere = sayfa.locator("dialog[open]")
    acik_baslik = pencere.get_by_label("Başlık").input_value() if pencere.count() else ""
    adim("not_acilir", re.search(r"/notlar/[0-9a-f-]{36}$", sayfa.url) is not None and acik_baslik == "Renkler", f"{sayfa.url.split('#')[-1]} {acik_baslik!r}")
    sayfa.keyboard.press("Escape")
    pencere.wait_for(state="detached")

    # Tahta düğümü sonucu tahtayı öğeyle açar
    sayfa.get_by_role("link", name="Ara", exact=True).click()
    sayfa.get_by_label("Tüm projelerde ara").fill("ana konu")
    sayfa.wait_for_selector(".arama-kart")
    tahta = sayfa.locator('.arama-kart[data-tur="panolar"]')
    ust = tahta.first.locator(".arama-ust").inner_text() if tahta.count() else ""
    tahta.first.locator("a").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    adim("tahta_ogesi_acilir", re.search(r"/t/[0-9a-f-]{36}/o/[\w-]+$", sayfa.url) is not None and "İlk proje" in ust, f"{sayfa.url.split('#')[-1]} {ust!r}")

    # Tablet dikey ve telefon genişliği
    sayfa.set_viewport_size({"width": 768, "height": 1024})
    sayfa.get_by_role("link", name="Ara", exact=True).click()
    sayfa.get_by_label("Tüm projelerde ara").fill("ışık")
    sayfa.wait_for_selector(".arama-kart")
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "2-arama-tablet-dikey.png"))
    tablet = not sayfa.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    sayfa.set_viewport_size({"width": 360, "height": 740})
    sayfa.wait_for_timeout(300)
    telefon = not sayfa.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    adim("yatay_tasma_yok", tablet and telefon, f"tablet={tablet} telefon={telefon}")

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
