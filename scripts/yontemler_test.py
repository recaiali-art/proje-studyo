#!/usr/bin/env python3
"""F7-T04: yöntem kartlarının gerçek tarayıcıda denenmesi.

Kullanım: python3 -I scripts/yontemler_test.py app/dist [cikti-klasoru]

Derlenmiş uygulama yerel sunucudan açılır, dış istekler engellenir.
Yöntem kartı eklenir; adımlar Markdown olarak, kaynak ve kullanım notu kartta
görünür (F7-T04). Kopyalanır, yeni sürüm eklenir (eski sürüm değişmez), geçmiş
görünür. İkinci projede "Başka projeden…" listesinde ilk projenin yöntemi kaynak
proje adıyla görünür; "Bu projeye ekle" v1 kopya açar, liste "Bu projede var" der,
kopyada değişiklik ilk projeyi etkilemez. Çöp / geri al / kalıcı sil denenir. İndirilen yedeğin önizlemesinde yöntem sayıları görünür.
Masaüstü, ortak liste ve tablet dikey ekran görüntüleri yazılır.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "yontemler-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4340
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

# Projeye göre yöntemler: {projeAdi: [[baslik, surumNo, adimlar, kaynak, notlar, copte]]}
DURUM_OKU = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['projeler', 'yontemler']);
    const p = tx.objectStore('projeler').getAll();
    const y = tx.objectStore('yontemler').getAll();
    tx.oncomplete = () => {
      db.close();
      const sonuc = {};
      for (const proje of p.result) {
        sonuc[proje.ad] = y.result.filter((x) => x.projeId === proje.id)
          .map((x) => [x.baslik, x.surumNo, x.adimlar, x.kaynak, x.notlar, !!x.copte]).sort((a, b) => a[1] - b[1]);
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
    sayfa.get_by_role("link", name="Yöntemler", exact=True).click()
    sayfa.wait_for_selector(".yontemler")
    sayfa.wait_for_timeout(300)
    adim("bos_durum", "Henüz" in sayfa.locator(".bos-durum").inner_text())
    adim("adres_yontemler", sayfa.url.endswith("/yontemler"), sayfa.url.split("#")[-1])

    def pano():
        return sayfa.evaluate("navigator.clipboard.readText()")

    def ykart(baslik):
        return sayfa.locator(".yontem-kart").filter(has=sayfa.locator("h2", has_text=baslik))

    def form_doldur(baslik=None, adimlar=None, kaynak=None, notlar=None, etiketler=None):
        kutu = sayfa.locator("dialog[open]")
        if baslik is not None:
            kutu.get_by_label("Başlık").fill(baslik)
        if adimlar is not None:
            kutu.get_by_label("Adımlar").fill(adimlar)
        if kaynak is not None:
            kutu.get_by_label("Kaynak").fill(kaynak)
        if notlar is not None:
            kutu.get_by_label("Kullanım notu").fill(notlar)
        if etiketler is not None:
            kutu.get_by_label("Etiketler").fill(etiketler)
        return kutu

    A1 = "1. Dal aç\n2. **Küçük** değişiklik yap\n3. PR aç"
    A2 = A1 + "\n4. CI yeşilse birleştir"
    KAYNAK = "Ali'nin çalışma düzeni"
    NOT = "Her özellikte; büyük işte parçalara böl."
    sayfa.get_by_role("button", name="+ Yeni yöntem").click()
    kutu = form_doldur("Küçük PR akışı", A1, KAYNAK, NOT, "git, düzen")
    kutu.get_by_role("button", name="Kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    k = ykart("Küçük PR")
    maddeler = k.locator(".yontem-adimlar ol li").count()
    kalin = k.locator(".yontem-adimlar strong").inner_text()
    kaynak = k.locator("[data-kaynak] dd").inner_text()
    kullanim = k.locator("[data-kullanim] dd").inner_text()
    etiket = k.locator(".etiketler li").all_inner_texts()
    adim(
        "F7-T04_kaynak_ve_not_gorunur",
        maddeler == 3 and kalin == "Küçük" and kaynak == KAYNAK and kullanim == NOT and etiket == ["git", "düzen"],
        json.dumps([maddeler, kaynak, kullanim, etiket], ensure_ascii=False),
    )

    k.get_by_role("button", name="Kopyala").click()
    sayfa.wait_for_timeout(300)
    beklenen = f"# Küçük PR akışı\n\nKaynak: {KAYNAK}\n\n{A1}\n\nKullanım notu: {NOT}"
    adim("kopyalandi", pano() == beklenen and "kopyalandı" in sayfa.locator('[data-uyari="kopya"]').inner_text(), repr(pano()[:60]))

    ykart("Küçük PR").get_by_role("button", name="Yeni sürüm").click()
    kutu = sayfa.locator("dialog[open]")
    baslik = kutu.locator("h2").inner_text()
    form_doldur(adimlar=A2)
    kutu.get_by_role("button", name="Yeni sürümü kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    durum = sayfa.evaluate(DURUM_OKU)["İlk proje"]
    adim(
        "yeni_surum_eskisi_degismez",
        baslik == "Yeni sürüm (v2)" and durum == [["Küçük PR akışı", 1, A1, KAYNAK, NOT, False], ["Küçük PR akışı", 2, A2, KAYNAK, NOT, False]],
        baslik,
    )
    adim("listede_son_surum", sayfa.locator(".yontem-kart").count() == 1 and ykart("Küçük PR").locator(".karar-no").inner_text() == "v2")
    sayfa.screenshot(path=str(CIKTI / "1-yontemler-masaustu.png"))

    ykart("Küçük PR").get_by_role("button", name="Geçmiş").click()
    kutu = sayfa.locator("dialog[open]")
    surumler = kutu.locator("[data-surum]").evaluate_all("l => l.map(e => e.dataset.surum)")
    kutu.get_by_role("button", name="Kapat").click()
    adim("gecmis", surumler == ["2", "1"], str(surumler))

    arama = sayfa.get_by_label("Yöntemlerde ara")
    arama.fill("ÇALIŞMA DÜZENİ")
    kaynakta = sayfa.locator(".yontem-kart").count()
    arama.fill("yok-böyle")
    yok = sayfa.locator(".yontem-kart").count()
    arama.fill("")
    adim("arama_kaynakta", kaynakta == 1 and yok == 0, f"{kaynakta} {yok}")

    # İkinci proje: ortak listeden ekle
    proje_olustur(sayfa, "Kese")
    sayfa.get_by_role("link", name="Yöntemler", exact=True).click()
    sayfa.wait_for_selector(".yontemler")
    sayfa.get_by_role("button", name="Başka projeden…").click()
    kutu = sayfa.locator("dialog[open]")
    kutu.locator("[data-ortak-id]").first.wait_for()
    satir = kutu.locator("[data-ortak-id]")
    satir_sayisi = satir.count()
    satir_metni = satir.inner_text()
    sayfa.screenshot(path=str(CIKTI / "2-ortak-liste.png"))
    satir.get_by_role("button", name="Bu projeye ekle").click()
    kutu.get_by_text("Bu projede var").wait_for()
    kutu.get_by_role("button", name="Kapat").click()
    durum = sayfa.evaluate(DURUM_OKU)
    adim(
        "ortak_listeden_ekle",
        satir_sayisi == 1 and "İlk proje" in satir_metni and "v2" in satir_metni and KAYNAK in satir_metni
        and durum["Kese"] == [["Küçük PR akışı", 1, A2, KAYNAK, NOT, False]]
        and ykart("Küçük PR").locator("[data-kaynak] dd").inner_text() == KAYNAK,
        satir_metni.replace("\n", " | "),
    )

    ykart("Küçük PR").get_by_role("button", name="Yeni sürüm").click()
    kutu = form_doldur(notlar="Kese için uyarlandı.")
    kutu.get_by_role("button", name="Yeni sürümü kaydet").click()
    sayfa.locator("dialog[open]").wait_for(state="detached")
    durum = sayfa.evaluate(DURUM_OKU)
    adim("kopya_bagimsiz", len(durum["Kese"]) == 2 and [r[4] for r in durum["İlk proje"]] == [NOT, NOT])

    # Çöp, geri al, kalıcı sil (Kese'de); İlk proje etkilenmez
    ykart("Küçük PR").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    gizlendi = sayfa.locator(".yontem-kart").count() == 0
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    ykart("Küçük PR").get_by_role("button", name="Geri al").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name="Yöntemler", exact=True).click()
    geri = sayfa.locator(".yontem-kart").count() == 1
    ykart("Küçük PR").get_by_role("button", name="Çöpe at").click()
    sayfa.wait_for_timeout(300)
    sayfa.get_by_role("button", name=re.compile(r"^Çöp( \d+)?$")).click()
    ykart("Küçük PR").get_by_role("button", name="Kalıcı sil…").click()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kalıcı olarak sil").click()
    sayfa.wait_for_timeout(400)
    durum = sayfa.evaluate(DURUM_OKU)
    adim("cop_geri_al_kalici_sil", gizlendi and geri and durum["Kese"] == [] and len(durum["İlk proje"]) == 2, f"{gizlendi} {geri}")

    sayfa.get_by_role("button", name="Yöntemler", exact=True).click()
    sayfa.get_by_role("button", name="Başka projeden…").click()
    sayfa.locator("dialog[open] [data-ortak-id]").first.wait_for()
    sayfa.locator("dialog[open]").get_by_role("button", name="Bu projeye ekle").click()
    sayfa.locator("dialog[open]").get_by_text("Bu projede var").wait_for()
    sayfa.locator("dialog[open]").get_by_role("button", name="Kapat").click()
    # Yedek: indirilen yedeği seçince önizlemede yöntem sayısı görünür (geri yüklenmez)
    sayfa.get_by_role("link", name="Yedek al", exact=True).click()
    sayfa.wait_for_selector(".yedek")
    with sayfa.expect_download() as bekleyen:
        sayfa.get_by_role("button", name="Yedeği indir").click()
    yedek = CIKTI / "pafta-yedek.zip"
    bekleyen.value.save_as(str(yedek))
    sayfa.locator('input[type="file"][aria-label="Yedek dosyası"]').set_input_files(str(yedek))
    sayfa.wait_for_selector("[data-plan]")
    plan = sayfa.locator("[data-plan]").inner_text()
    adim("yedek_onizlemede_yontem", "2 yöntem sürümü" in plan and "1 yöntem sürümü" in plan, plan.replace("\n", " | ")[:200])
    listeye_git(sayfa)
    kart(sayfa, "Kese").get_by_role("button", name="Aç").click()
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=15000)
    sayfa.get_by_role("link", name="Yöntemler", exact=True).click()
    sayfa.wait_for_selector(".yontem-kart")
    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "3-yontemler-tablet-dikey.png"))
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
