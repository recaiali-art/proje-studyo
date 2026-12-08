#!/usr/bin/env python3
"""F12-T04 (ve F1-T04): axe ve klavye testi (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/erisilebilirlik_test.py app/dist [cikti-klasoru]

axe-core yalnız bu testte kullanılır (app/node_modules/axe-core, geliştirme bağımlılığı);
uygulamanın derlemesine girmez. Örnek kayıtlarla her ekran ve pencere taranır; kritik ya da
ciddi (critical/serious) bulgu varsa test başarısız olur. Klavye: "İçeriğe geç" ilk duraktır,
her Tab durağında odak görünür, pencere odağı içinde tutar ve Esc'te odak açan düğmeye döner,
Drawnix araç çubuğu Enter/Boşluk ile çalışır, çizim alanı adlıdır ve Tab ile odaklanır.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "erisilebilirlik-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4337
ADRES = f"http://127.0.0.1:{PORT}/"
AXE = (Path(__file__).resolve().parent.parent / "app" / "node_modules" / "axe-core" / "axe.min.js").read_text(encoding="utf-8")


class SessizIsleyici(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


sunucu = http.server.ThreadingHTTPServer(
    ("127.0.0.1", PORT), functools.partial(SessizIsleyici, directory=str(KOK))
)
threading.Thread(target=sunucu.serve_forever, daemon=True).start()

engellenen: list[str] = []
sayfa_hatalari: list[str] = []
sonuc: dict = {"adres": ADRES, "adimlar": {}, "axe": {}}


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


TOHUM = r"""async (projeId) => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onsuccess = () => {
    const db = i.result;
    const tx = db.transaction(['kararlar', 'gorevler', 'promptlar', 'yontemler', 'surumler', 'notlar'], 'readwrite');
    const z = new Date().toISOString();
    const o = () => ({ id: crypto.randomUUID(), projeId, olusturma: z, guncelleme: z, rev: 1 });
    tx.objectStore('kararlar').put({ ...o(), no: 1, baslik: 'İnternetsiz çalış', baglam: 'b', karar: 'k', etkiler: 'e', durum: 'kabul' });
    tx.objectStore('gorevler').put({ ...o(), baslik: 'Lisans', aciklama: 'a', durum: 'bitti', asama: 'F0', kanit: 'geçti', dosyaIdler: [], bitis: z });
    tx.objectStore('gorevler').put({ ...o(), baslik: 'Kabul testi', aciklama: '', durum: 'yapilacak', asama: 'F1', kanit: '', dosyaIdler: [], bitis: null });
    tx.objectStore('promptlar').put({ ...o(), baslik: 'İncele', govde: '{{dil}} ile incele', notlar: '', surumNo: 1, oncekiId: null });
    tx.objectStore('yontemler').put({ ...o(), baslik: 'Küçük PR', adimlar: '1. Dal aç\n2. PR aç', kaynak: 'Ali', notlar: 'Her işte', etiketler: ['git'], surumNo: 1, oncekiId: null });
    tx.objectStore('surumler').put({ ...o(), surum: '1.0.0', durum: 'yayinda', ozet: 'ilk', commit: '' });
    const not = { ...o(), tur: 'not', baslik: 'Okunacaklar', govde: '# Başlık\n- [ ] madde\n[bağ](https://ornek.com)', etiketler: ['a'] };
    tx.objectStore('notlar').put(not);
    tx.oncomplete = () => { db.close(); coz(not.id); };
    tx.onerror = () => reddet(tx.error);
  };
})"""

AXE_CALISTIR = """async () => {
  const r = await axe.run(document, { resultTypes: ['violations'] });
  return r.violations.map((v) => ({ id: v.id, etki: v.impact, yardim: v.help, ogeler: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) }));
}"""

ODAK = """() => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const c = getComputedStyle(e);
  const gorunur = (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || (c.boxShadow && c.boxShadow !== 'none');
  const r = e.getBoundingClientRect();
  return {
    etiket: e.tagName.toLowerCase(),
    ad: (e.getAttribute('aria-label') || e.innerText || e.value || e.title || '').trim().slice(0, 40),
    gorunur,
    ekranda: r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth,
    pencerede: !!e.closest('dialog[open]'),
    anaAlan: !!e.closest('#icerik'),
  };
}"""

ZOOM = "() => document.querySelector('.zoom-menu-trigger')?.textContent"
SECILI_ARAC = "() => [...document.querySelectorAll('.drawnix input.tool-icon_type_radio')].filter((e) => e.checked).map((e) => e.getAttribute('aria-label')).join()"

ciddi: list[str] = []


def tara(sayfa, ad):
    if not sayfa.evaluate("typeof axe !== 'undefined'"):
        sayfa.evaluate(AXE)
    bulgular = sayfa.evaluate(AXE_CALISTIR)
    sonuc["axe"][ad] = bulgular
    for b in bulgular:
        if b["etki"] in ("critical", "serious"):
            ciddi.append(f"{ad}: {b['id']} {b['ogeler'][:2]}")
    return bulgular


def pencereyi_tara(sayfa, ad, dugme):
    sayfa.get_by_role("button", name=dugme).first.click()
    sayfa.wait_for_selector("dialog[open]")
    sayfa.wait_for_timeout(300)
    tara(sayfa, ad)
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_timeout(200)


def tab_gez(sayfa, en_cok=120):
    """Sayfadaki Tab duraklarını bir tur gezer; odak göstergesi olmayanları döndürür."""
    sayfa.evaluate("document.activeElement && document.activeElement.blur()")
    duraklar, eksik = [], []
    for _ in range(en_cok):
        sayfa.keyboard.press("Tab")
        o = sayfa.evaluate(ODAK)
        if not o:
            continue
        anahtar = (o["etiket"], o["ad"])
        if duraklar and anahtar == duraklar[0]:
            break
        duraklar.append(anahtar)
        if not o["gorunur"]:
            eksik.append(f"{o['etiket']} {o['ad']!r}")
    return duraklar, eksik


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR")
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    proje_id = re.search(r"#/p/([0-9a-f-]{36})", sayfa.url).group(1)
    not_id = sayfa.evaluate(TOHUM, proje_id)
    sayfa.goto(ADRES + f"#/p/{proje_id}/dosyalar")
    sayfa.locator('input[type="file"]').first.set_input_files([{"name": "okubeni.txt", "mimeType": "text/plain", "buffer": "merhaba".encode()}])
    sayfa.wait_for_selector("text=okubeni.txt")

    # 1. axe: her ekran ve başlıca pencereler.
    sayfa.goto(ADRES + f"#/p/{proje_id}")
    sayfa.wait_for_selector(".ps-tahta .zoom-menu-trigger")
    sayfa.wait_for_timeout(500)
    tara(sayfa, "tahta")
    pencereyi_tara(sayfa, "tahtalar-penceresi", "Tahtalar")
    for ekran, yeni in [
        ("notlar", re.compile(r"^\+ Yeni")),
        ("kararlar", "+ Yeni karar"),
        ("gorevler", "+ Yeni görev"),
        ("promptlar", "+ Yeni prompt"),
        ("yontemler", "+ Yeni yöntem"),
        ("surumler", "+ Yeni sürüm"),
        ("dosyalar", None),
    ]:
        sayfa.goto(ADRES + f"#/p/{proje_id}/{ekran}")
        sayfa.wait_for_timeout(600)
        tara(sayfa, ekran)
        if yeni:
            pencereyi_tara(sayfa, ekran + "-yeni", yeni)
    sayfa.goto(ADRES + f"#/p/{proje_id}/notlar/{not_id}")
    sayfa.wait_for_timeout(600)
    tara(sayfa, "not-acik")
    sayfa.goto(ADRES + f"#/p/{proje_id}/promptlar")
    sayfa.wait_for_timeout(500)
    pencereyi_tara(sayfa, "doldur-ve-kopyala", "Doldur ve kopyala")
    sayfa.goto(ADRES + f"#/p/{proje_id}/yontemler")
    sayfa.wait_for_timeout(500)
    pencereyi_tara(sayfa, "yontem-baska-projeden", "Başka projeden…")
    sayfa.goto(ADRES + f"#/p/{proje_id}/gorevler")
    sayfa.wait_for_timeout(500)
    pencereyi_tara(sayfa, "gorev-duzenle", "Düzenle")
    for ekran in ["projeler", "yedek", "ayarlar"]:
        sayfa.goto(ADRES + f"#/{ekran}")
        sayfa.wait_for_timeout(600)
        tara(sayfa, ekran)
    # Ortak arama: sonuçlu ekran (kart bağlantıları, vurgu, tür filtreleri)
    sayfa.goto(ADRES + "#/ara/proje")
    sayfa.wait_for_timeout(600)
    tara(sayfa, "ortak-arama")
    sayfa.goto(ADRES + "#/projeler")
    sayfa.wait_for_timeout(400)
    for ad, dugme in [("yeni-proje", "+ Yeni proje"), ("sablondan-yeni", "Şablondan yeni…"), ("devir-paketi", "Devir paketi…"), ("proje-duzenle", "Düzenle")]:
        pencereyi_tara(sayfa, ad, dugme)
    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.goto(ADRES + f"#/p/{proje_id}")
    sayfa.wait_for_selector(".ps-tahta .zoom-menu-trigger")
    sayfa.wait_for_timeout(500)
    tara(sayfa, "tahta-tablet-dikey")
    sayfa.set_viewport_size({"width": 1280, "height": 800})
    toplam = sum(len(v) for v in sonuc["axe"].values())
    adim("F12-T04_axe_kritik_ciddi_yok", not ciddi, f"{len(sonuc['axe'])} görünüm, toplam {toplam} bulgu; " + " | ".join(ciddi[:5]))

    # 2. İçeriğe geç: sayfa açılınca ilk Tab durağı, Enter çalışma alanına götürür.
    sayfa.goto(ADRES + "#/projeler")
    sayfa.reload(wait_until="load")
    sayfa.wait_for_selector(".proje-kart")
    sayfa.keyboard.press("Tab")
    ilk = sayfa.evaluate(ODAK)
    sayfa.keyboard.press("Enter")
    ana = sayfa.evaluate("document.activeElement.id")
    sayfa.keyboard.press("Tab")
    sonraki = sayfa.evaluate(ODAK)
    adim("icerige_gec", ilk and ilk["ad"] == "İçeriğe geç" and ilk["ekranda"] and ilk["gorunur"] and ana == "icerik" and sonraki and sonraki["anaAlan"],
         json.dumps([ilk, ana, sonraki], ensure_ascii=False))

    # 3. Her Tab durağında odak görünür.
    eksikler, sayilar = [], {}
    for ad, adres in [("projeler", "#/projeler"), ("kararlar", f"#/p/{proje_id}/kararlar"), ("gorevler", f"#/p/{proje_id}/gorevler"), ("tahta", f"#/p/{proje_id}")]:
        sayfa.goto(ADRES + adres)
        sayfa.wait_for_timeout(800)
        duraklar, eksik = tab_gez(sayfa)
        sayilar[ad] = len(duraklar)
        eksikler += [f"{ad}: {e}" for e in eksik]
    adim("odak_her_durakta_gorunur", not eksikler and min(sayilar.values()) >= 8, json.dumps(sayilar) + " " + " | ".join(eksikler[:5]))

    # 4. Pencere (F1-T04): Enter ile açılır, odak içeride kalır, Esc kapatır, odak açan düğmeye döner.
    sayfa.goto(ADRES + "#/projeler")
    sayfa.wait_for_selector(".proje-kart")
    sorunlar = []
    for dugme in ["+ Yeni proje", "Devir paketi…"]:
        sayfa.get_by_role("button", name=dugme).first.focus()
        sayfa.keyboard.press("Enter")
        sayfa.wait_for_selector("dialog[open]")
        sayfa.wait_for_timeout(300)
        disarida = []
        for _ in range(25):
            o = sayfa.evaluate(ODAK)
            if o and not o["pencerede"]:
                disarida.append(o["ad"])
            sayfa.keyboard.press("Tab")
        sayfa.keyboard.press("Escape")
        sayfa.wait_for_timeout(300)
        geri = sayfa.evaluate(ODAK)
        if disarida or sayfa.locator("dialog[open]").count() or not geri or geri["ad"] != dugme:
            sorunlar.append(f"{dugme}: dışarı={disarida[:3]} geri={geri}")
    adim("F1-T04_pencere_odak_tuzagi_ve_geri_donus", not sorunlar, " | ".join(sorunlar))

    # 5. Drawnix araç çubuğu klavyeyle (sarmalayıcı Enter/Boşluk'u işaretçi olayına çevirir).
    sayfa.goto(ADRES + f"#/p/{proje_id}")
    sayfa.wait_for_selector(".ps-tahta .zoom-menu-trigger")
    sayfa.wait_for_timeout(500)
    sayfa.get_by_label("Metin — T", exact=True).focus()
    sayfa.keyboard.press("Space")
    sayfa.wait_for_timeout(200)
    arac_bosluk = sayfa.evaluate(SECILI_ARAC)
    sayfa.get_by_label("Seçim — V", exact=True).focus()
    sayfa.keyboard.press("Enter")
    sayfa.wait_for_timeout(200)
    arac_enter = sayfa.evaluate(SECILI_ARAC)
    z0 = sayfa.evaluate(ZOOM)
    sayfa.get_by_label("Yakınlaştır — Cmd++", exact=True).focus()
    sayfa.keyboard.press("Enter")
    sayfa.wait_for_timeout(200)
    z1 = sayfa.evaluate(ZOOM)
    sayfa.get_by_role("button", name=z1).focus()
    sayfa.keyboard.press("Enter")
    sayfa.wait_for_timeout(300)
    menu_odak = sayfa.evaluate("document.activeElement.textContent.trim()")
    sayfa.keyboard.press("Tab")
    sayfa.keyboard.press("Enter")
    sayfa.wait_for_timeout(300)
    z2 = sayfa.evaluate(ZOOM)
    sayfa.get_by_label("Şekil", exact=True).focus()
    sayfa.keyboard.press("Enter")
    sayfa.wait_for_timeout(300)
    sekil_acik = sayfa.get_by_label("Dikdörtgen — R", exact=True).count() > 0
    sayfa.screenshot(path=str(CIKTI / "1-klavye-sekil-menusu.png"))
    sayfa.keyboard.press("Escape")
    sayfa.wait_for_timeout(200)
    sekil_kapali = sayfa.get_by_label("Dikdörtgen — R", exact=True).count() == 0
    adim("drawnix_arac_cubugu_klavye",
         arac_bosluk == "Metin — T" and arac_enter == "Seçim — V" and (z0, z1, z2) == ("100%", "110%", "100%")
         and menu_odak.startswith("Ekrana sığdır") and sekil_acik and sekil_kapali,
         json.dumps([arac_bosluk, arac_enter, z0, z1, menu_odak, z2, sekil_acik, sekil_kapali], ensure_ascii=False))

    # 6. Çizim alanı adlıdır ve Tab ile odaklanır (Chrome kaydırılabilir alanı zaten odaklar; burada açık).
    alan = sayfa.get_by_role("region", name="Çizim alanı")
    adim("cizim_alani_adli_odaklanir", alan.count() == 1 and alan.get_attribute("tabindex") == "0")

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
