#!/usr/bin/env python3
"""F12: büyük veri (T05) ve kapat/aç ile yedekten kurtarma (T06), gerçek tarayıcı, internetsiz.

Kullanım: python3 -I scripts/buyuk_veri_test.py app/dist [cikti-klasoru]

T05: 100 proje (90 etkin, 10 arşiv), 2700 kayıt ve 1000 öğeli bir tahta IndexedDB'ye yazılır.
İşlemci 4x yavaşken (K-011'deki tablet vekili) proje listesi, arama, 1000 öğeli tahta, tahtadan
çıkış, bölüm ekranları ve yedek alma süreleri sayfa içinde ölçülür; JS belleği okunur. Süreler
bütçeyi aşarsa adım başarısız olur. Yeniden açılışta ve yedekte kayıt sayıları aynı kalmalı.
T06: kalıcı profilde tahtaya öğe ve not eklenir; tahta değişikliği uygulama arka plana geçer
geçmez (400 ms beklemeden) yazılmalı. Tarayıcı kapatılıp açılınca ikisi de durur. Yedek alınır,
yeni (boş) profile geri yüklenir; tüm kayıtlar ve yeni not geri gelir.
Herhangi bir adım başarısızsa çıkış kodu 1 olur.
"""
import functools
import http.server
import json
import re
import shutil
import sys
import tempfile
import threading
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

KOK = Path(sys.argv[1]).resolve()
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "buyuk-veri-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4336
ADRES = f"http://127.0.0.1:{PORT}/"
YAVASLATMA = 4
# Bütçeler (ms, 4x yavaş işlemci). Gerçek ölçümler sonuc.json'da; bütçe aşımı adımı düşürür.
# tahtadan_cikis: 1000 öğeli tahtadan başka ekrana geçiş. Tahta 0,1 sn'de kalkar ama Drawnix her metin
# kutusunu ayrı söker; yeni ekran bu iş bitince çizilir (bulutta 1,5–3 sn). Drawnix'e dokunulmaz (K-004).
BUTCE = {"liste": 3000, "arama": 1000, "tahta_1000": 6000, "tahtadan_cikis": 4000, "bolum": 1500, "yedek_al": 6000}
BELLEK_BUTCE_MB = 300


class SessizIsleyici(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


sunucu = http.server.ThreadingHTTPServer(
    ("127.0.0.1", PORT), functools.partial(SessizIsleyici, directory=str(KOK))
)
threading.Thread(target=sunucu.serve_forever, daemon=True).start()

engellenen: list[str] = []
sayfa_hatalari: list[str] = []
sonuc: dict = {"adres": ADRES, "adimlar": {}, "olcum": {"yavaslatma": YAVASLATMA, "butce_ms": BUTCE}}

# 100 proje: her birinde tahta (ilkinde 1000 öğe, diğerlerinde 20), 10 not, 5 karar, 5 görev, 3 prompt, 2 sürüm.
TOHUM = r"""async ([projeSayisi, ogeSayisi]) => {
  const z = new Date().toISOString();
  const uuid = () => crypto.randomUUID();
  const metin = (n) => 'Lorem ipsum dolor sit amet, '.repeat(n);
  const db = await new Promise((c, r) => { const i = indexedDB.open('proje-studyo'); i.onsuccess = () => c(i.result); i.onerror = () => r(i.error); });
  const turler = ['projeler', 'panolar', 'notlar', 'kararlar', 'gorevler', 'promptlar', 'surumler'];
  const tx = db.transaction(turler, 'readwrite');
  let toplam = 0;
  const koy = (t, k) => { tx.objectStore(t).put({ id: uuid(), olusturma: z, guncelleme: z, rev: 1, ...k }); toplam++; };
  const ogeler = [];
  for (let i = 0; i < ogeSayisi; i++) {
    const x = (i % 40) * 180, y = Math.floor(i / 40) * 110;
    ogeler.push({ id: 'g' + i, type: 'geometry', shape: 'rectangle', angle: 0, opacity: 1, strokeWidth: 2,
      text: { children: [{ text: 'Öğe ' + i }], type: 'paragraph', align: 'center' }, points: [[x, y], [x + 150, y + 80]] });
  }
  for (let p = 0; p < projeSayisi; p++) {
    const projeId = uuid();
    tx.objectStore('projeler').put({ id: projeId, olusturma: z, guncelleme: z, rev: 1, ad: `Proje ${String(p).padStart(3, '0')} çalışma`, aciklama: metin(4), durum: p % 10 === 9 ? 'arsiv' : 'aktif', etiketler: ['deneme', 'p' + (p % 7)] });
    toplam++;
    koy('panolar', { projeId, ad: 'Tahta', motor: 'drawnix', icerik: { children: p === 0 ? ogeler : ogeler.slice(0, 20) } });
    for (let n = 0; n < 10; n++) koy('notlar', { projeId, tur: n % 2 ? 'fikir' : 'not', baslik: `Not ${n} ğüşıöç`, govde: '# Başlık\n\n- madde **kalın**\n' + metin(30), etiketler: [] });
    for (let n = 0; n < 5; n++) koy('kararlar', { projeId, no: n + 1, baslik: `Karar ${n}`, baglam: metin(5), karar: metin(5), etkiler: '', durum: 'kabul' });
    for (let n = 0; n < 5; n++) koy('gorevler', { projeId, baslik: `Görev ${n}`, aciklama: metin(3), durum: ['yapilacak', 'suruyor', 'bitti'][n % 3], asama: 'F' + (n % 3), kanit: '', dosyaIdler: [], bitis: n % 3 === 2 ? z : null });
    for (let n = 0; n < 3; n++) koy('promptlar', { projeId, baslik: `Prompt ${n}`, govde: 'Şunu yap {{x}} ' + metin(10), notlar: '', surumNo: 1, oncekiId: null });
    for (let n = 0; n < 2; n++) koy('surumler', { projeId, surum: `1.${n}.0`, durum: 'yayinda', ozet: '', commit: '' });
  }
  await new Promise((c, r) => { tx.oncomplete = c; tx.onerror = () => r(tx.error); });
  db.close();
  return toplam;
}"""

SAYILAR = """() => new Promise((coz, reddet) => {
  const i = indexedDB.open('proje-studyo');
  i.onerror = () => reddet(i.error);
  i.onsuccess = () => {
    const db = i.result;
    const turler = ['projeler', 'panolar', 'notlar', 'kararlar', 'gorevler', 'promptlar', 'surumler', 'dosyalar'];
    const tx = db.transaction(turler);
    const s = {};
    for (const t of turler) { const r = tx.objectStore(t).count(); r.onsuccess = () => { s[t] = r.result; }; }
    tx.oncomplete = () => { db.close(); coz(s); };
  };
})"""

PROJE_BUL = """(ad) => new Promise((coz) => {
  const i = indexedDB.open('proje-studyo');
  i.onsuccess = () => {
    const r = i.result.transaction('projeler').objectStore('projeler').getAll();
    r.onsuccess = () => { i.result.close(); coz(r.result.find((p) => p.ad === ad)?.id ?? null); };
  };
})"""

# Adres değişiminden koşul sağlanana kadar geçen süre, sayfa içinde (Playwright bekleme gecikmesi girmez).
SURE = """async ([hash, kosul]) => {
  const t0 = performance.now();
  if (hash !== null) location.hash = hash;
  const f = new Function('return (' + kosul + ')');
  for (;;) {
    await new Promise((c) => requestAnimationFrame(c));
    if (f()) return Math.round(performance.now() - t0);
    if (performance.now() - t0 > 60000) return -1;
  }
}"""

TAHTA_OGE = """(projeId) => new Promise((coz) => {
  const i = indexedDB.open('proje-studyo');
  i.onsuccess = () => {
    const r = i.result.transaction('panolar').objectStore('panolar').index('projeId').getAll(projeId);
    r.onsuccess = () => { i.result.close(); coz(r.result.reduce((t, p) => t + p.icerik.children.length, 0)); };
  };
})"""

ARKA_PLAN = """() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
}"""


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





def oge_ekle(sayfa):
    """Zihin haritası aracıyla (kısayol M) tahtaya bir öğe ekler; kaydı beklemez."""
    kutu = sayfa.locator(".tahta").bounding_box()
    sayfa.mouse.click(kutu["x"] + 300, kutu["y"] + 250)
    sayfa.keyboard.press("m")
    sayfa.mouse.move(kutu["x"] + 600, kutu["y"] + 350, steps=5)
    sayfa.mouse.down()
    sayfa.mouse.up()


def baglam_ac(p, klasor):
    b = p.chromium.launch_persistent_context(str(klasor), viewport={"width": 1280, "height": 800}, locale="tr-TR", accept_downloads=True)
    b.route("**/*", yonlendir)
    s = b.pages[0] if b.pages else b.new_page()
    s.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))
    return b, s


def zip_sayilari(yol):
    with zipfile.ZipFile(yol) as z:
        k = json.loads(z.read("kayitlar.json"))
    return {t: len(v) for t, v in k.items() if t != "olaylar"}


gecici = Path(tempfile.mkdtemp(prefix="pafta-f12-"))
try:
    with sync_playwright() as p:
        # ---- T05: büyük veri -------------------------------------------------
        b, s = baglam_ac(p, gecici / "a")
        s.goto(ADRES, wait_until="load")
        s.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
        eklenen = s.evaluate(TOHUM, [100, 1000])
        once = s.evaluate(SAYILAR)
        buyuk = s.evaluate(PROJE_BUL, "Proje 000 çalışma")
        orta = s.evaluate(PROJE_BUL, "Proje 050 çalışma")
        cdp = b.new_cdp_session(s)
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": YAVASLATMA})
        cdp.send("Performance.enable")

        olc = {}
        s.goto(ADRES + "#/projeler", wait_until="commit")
        s.reload(wait_until="commit")
        olc["liste"] = s.evaluate(SURE, [None, "document.querySelectorAll('.proje-kart').length >= 90"])
        s.get_by_label("Projelerde ara").fill("")
        olc["arama"] = s.evaluate("""() => { const t0 = performance.now(); const g = document.querySelector('input[aria-label="Projelerde ara"]');
          const ayar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; ayar.call(g, 'Proje 05');
          g.dispatchEvent(new Event('input', { bubbles: true }));
          return new Promise((c) => { const bak = () => document.querySelectorAll('.proje-kart').length === 10 ? c(Math.round(performance.now() - t0)) : requestAnimationFrame(bak); bak(); }); }""")
        olc["tahta_1000"] = s.evaluate(SURE, [f"#/p/{buyuk}", "document.querySelectorAll('.tahta foreignObject').length >= 1000 && document.querySelector('[data-kayit=kaydedildi]')"])
        s.wait_for_timeout(2000)  # Drawnix ilk çizimden sonra bir süre daha çalışır; kullanıcı tahtaya bakarken biter
        olc["tahtadan_cikis"] = s.evaluate(SURE, [f"#/p/{buyuk}/notlar", "document.querySelectorAll('.not-kart').length >= 10"])
        bolumler = {}
        for bolum, sec, n in [("notlar", ".not-kart", 10), ("kararlar", ".karar-kart", 5), ("gorevler", ".gorev-kart", 5), ("promptlar", ".prompt-kart", 3)]:
            s.evaluate("location.hash = '#/projeler'")
            s.wait_for_selector(".proje-kart")
            bolumler[bolum] = s.evaluate(SURE, [f"#/p/{orta}/{bolum}", f"document.querySelectorAll('{sec}').length >= {n}"])
        olc["bolum"] = max(bolumler.values())
        s.evaluate("location.hash = '#/yedek'")
        s.wait_for_selector('[data-bolum="al"]')
        with s.expect_download(timeout=120000) as d:
            s.evaluate("window.__t0 = performance.now()")
            s.get_by_role("button", name="Yedeği indir").click()
        # İndirme başladığı an (ZIP hazır) ölçülür; Playwright'ın haber gecikmesi birkaç ms ekler.
        olc["yedek_al"] = round(s.evaluate("performance.now() - window.__t0"))
        yedek_yol = CIKTI / "buyuk-yedek.zip"
        d.value.save_as(yedek_yol)
        metrik = {x["name"]: x["value"] for x in cdp.send("Performance.getMetrics")["metrics"]}
        bellek_mb = round(metrik["JSHeapUsedSize"] / 1e6, 1)
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})

        sonuc["olcum"].update({"sure_ms": olc, "bolumler_ms": bolumler, "js_bellek_mb": bellek_mb, "yedek_kb": yedek_yol.stat().st_size // 1024, "kayit": once})
        print("BİLGİ", json.dumps(sonuc["olcum"], ensure_ascii=False))
        adim("tohum", eklenen == 2700 and once["projeler"] == 101, json.dumps(once))
        for ad, butce in BUTCE.items():
            adim(f"F12-T05_sure_{ad}", 0 <= olc[ad] <= butce, f"{olc[ad]} ms (bütçe {butce})")
        adim("F12-T05_bellek", bellek_mb <= BELLEK_BUTCE_MB, f"{bellek_mb} MB (bütçe {BELLEK_BUTCE_MB})")
        adim("F12-T05_yedek_tam", {k: v for k, v in zip_sayilari(yedek_yol).items() if k in once} == once, json.dumps(zip_sayilari(yedek_yol)))
        s.reload(wait_until="load")
        s.wait_for_selector(".yedek")
        adim("F12-T05_yeniden_acilista_kayip_yok", s.evaluate(SAYILAR) == once and s.evaluate(TAHTA_OGE, buyuk) == 1000)
        b.close()

        # ---- T06: kapat/aç ve yedekten kurtarma --------------------------------
        b, s = baglam_ac(p, gecici / "b")
        s.goto(ADRES, wait_until="load")
        s.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
        s.wait_for_timeout(500)
        proje = re.search(r"#/p/([0-9a-f-]{36})", s.url).group(1)
        s.get_by_role("link", name="Notlar", exact=True).click()
        s.get_by_role("button", name=re.compile(r"^\+ Yeni")).click()
        kutu = s.locator("dialog[open]")
        kutu.get_by_label("Başlık").fill("Kapanmadan önceki not")
        kutu.get_by_label("Metin").fill("ğüşıöç")
        kutu.get_by_role("button", name="Kaydet").click()
        s.locator("dialog[open]").wait_for(state="detached")
        s.get_by_role("link", name="Tahta", exact=True).click()
        s.wait_for_selector('[data-kayit="kaydedildi"]')
        s.wait_for_timeout(500)
        oge_ekle(s)
        s.wait_for_timeout(50)
        s.evaluate(ARKA_PLAN)
        s.wait_for_timeout(250)  # 400 ms'lik bekleme dolmadan yazılmış olmalı
        hemen = s.evaluate(TAHTA_OGE, proje)
        adim("F12-T06_arka_planda_hemen_yazildi", hemen == 1, f"öğe {hemen}")
        b.close()

        b, s = baglam_ac(p, gecici / "b")
        s.goto(ADRES, wait_until="load")
        s.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
        sayilar = s.evaluate(SAYILAR)
        adim("F12-T06_kapat_ac_korundu", sayilar["notlar"] == 1 and s.evaluate(TAHTA_OGE, proje) == 1
             and s.locator(".tahta foreignObject, .tahta svg g").count() > 0, json.dumps(sayilar))
        s.get_by_role("link", name="Yedek al", exact=True).click()
        s.wait_for_selector('[data-bolum="al"]')
        with s.expect_download() as d:
            s.get_by_role("button", name="Yedeği indir").click()
        kurtarma = CIKTI / "kurtarma-yedek.zip"
        d.value.save_as(kurtarma)
        b.close()

        # Cihaz verisi kayboldu: boş profil, yedekten geri yükle.
        b, s = baglam_ac(p, gecici / "c")
        s.goto(ADRES, wait_until="load")
        s.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
        s.get_by_role("link", name="Yedek al", exact=True).click()
        s.wait_for_selector(".yedek")
        s.locator('input[type="file"][aria-label="Yedek dosyası"]').set_input_files(str(kurtarma))
        s.wait_for_function("() => document.querySelector('[data-plan]') || document.querySelector('[data-uyari=yedek]')")
        # Boş profilin kendi "İlk proje"si de aynı kimlikte değil; yedekteki proje yeni olarak eklenir.
        s.get_by_role("button", name="Geri yükle…").click()
        k = s.locator("dialog[open]")
        k.get_by_role("button", name="Geri yükle", exact=True).click()
        s.wait_for_selector('[data-uyari="yedek-bilgi"]')
        geri = s.evaluate(SAYILAR)
        notlar = s.evaluate("""(projeId) => new Promise((coz) => { const i = indexedDB.open('proje-studyo'); i.onsuccess = () => {
          const r = i.result.transaction('notlar').objectStore('notlar').index('projeId').getAll(projeId);
          r.onsuccess = () => { i.result.close(); coz(r.result.map((n) => n.baslik + '|' + n.govde)); }; }; })""", proje)
        adim("F12-T06_yedekten_kurtarildi", notlar == ["Kapanmadan önceki not|ğüşıöç"] and s.evaluate(TAHTA_OGE, proje) == 1 and geri["projeler"] == 2,
             json.dumps({"sayilar": geri, "notlar": notlar}, ensure_ascii=False))
        s.screenshot(path=str(CIKTI / "1-kurtarma.png"))
        b.close()
finally:
    shutil.rmtree(gecici, ignore_errors=True)

adim("dis_istek_yok", not engellenen, ", ".join(sorted(set(engellenen))))
adim("sayfa_hatasi_yok", not sayfa_hatalari, " | ".join(sayfa_hatalari[:3]))

sonuc["engellenen"] = sorted(set(engellenen))
sonuc["sayfa_hatalari"] = sayfa_hatalari
basarili = all(a["basarili"] for a in sonuc["adimlar"].values())
sonuc["basarili"] = basarili
(CIKTI / "sonuc.json").write_text(json.dumps(sonuc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("SONUÇ:", "BAŞARILI" if basarili else "BAŞARISIZ")
sys.exit(0 if basarili else 1)
