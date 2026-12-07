#!/usr/bin/env python3
"""F10: devir paketi (gerçek tarayıcı, internetsiz).

Kullanım: python3 -I scripts/devir_test.py app/dist [cikti-klasoru]

Projeye karar, görev, prompt, sürüm ve iki dosya (biri .env) eklenir. Proje listesinde
"Devir paketi…" açılır: yeni sohbet promptu doğru özetler, .env varsayılan olarak dışarıda
kalır (F10-T03). İndirilen ZIP açılır: belgeler ve seçilen dosya var (F10-T02), gizli içerik
hiçbir girişte yok, manifest yolları, boyutları ve SHA-256'ları doğru (F10-T04). Seçim
hatırlanır; dar ekranda taşma yok. Herhangi bir adım başarısızsa çıkış kodu 1 olur.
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
CIKTI = Path(sys.argv[2] if len(sys.argv) > 2 else "devir-test").resolve()
CIKTI.mkdir(parents=True, exist_ok=True)
PORT = 4334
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





PNG = bytes.fromhex("89504e470d0a1a0a")
ENV = b"TOKEN=cok-gizli-deger"

# Kayıtlar doğrudan eklenir (kendi ekranları ayrı testlerde). Dosya baytları gerçek SHA-256 ile.
TOHUM = """async ([projeId, dosyalar]) => {
  const ozet = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const hazir = [];
  for (const [ad, mime, dizi] of dosyalar) {
    const veri = new Uint8Array(dizi).buffer;
    hazir.push({ ad, mime, veri, sha256: await ozet(veri) });
  }
  await new Promise((coz, reddet) => {
    const i = indexedDB.open('proje-studyo');
    i.onsuccess = () => {
      const db = i.result;
      const tx = db.transaction(['dosyalar', 'bloblar', 'kararlar', 'gorevler', 'promptlar', 'surumler'], 'readwrite');
      const z = new Date().toISOString();
      const ortak = () => ({ id: crypto.randomUUID(), projeId, olusturma: z, guncelleme: z, rev: 1 });
      for (const d of hazir) {
        tx.objectStore('bloblar').put({ sha256: d.sha256, veri: d.veri, boyut: d.veri.byteLength });
        tx.objectStore('dosyalar').put({ ...ortak(), ad: d.ad, mime: d.mime, boyut: d.veri.byteLength, sha256: d.sha256 });
      }
      tx.objectStore('kararlar').put({ ...ortak(), no: 1, baslik: 'İnternetsiz çalış', baglam: '', karar: 'Ağ yok.', etkiler: '', durum: 'kabul' });
      tx.objectStore('kararlar').put({ ...ortak(), no: 2, baslik: 'Koyu tema', baglam: '', karar: '', etkiler: '', durum: 'onerildi' });
      tx.objectStore('gorevler').put({ ...ortak(), baslik: 'Devir paketi', aciklama: '', durum: 'suruyor', asama: 'F10', kanit: '', dosyaIdler: [], bitis: null });
      tx.objectStore('promptlar').put({ ...ortak(), baslik: 'Kod incele', govde: 'Şu kodu {{dil}} ile incele.', notlar: '', surumNo: 1, oncekiId: null });
      tx.objectStore('surumler').put({ ...ortak(), surum: '1.0.0', durum: 'yayinda', ozet: '', commit: 'v1.0.0' });
      tx.oncomplete = () => { db.close(); coz(); };
      tx.onerror = () => reddet(tx.error);
    };
  });
}"""


def zip_ac(yol):
    with zipfile.ZipFile(yol) as z:
        return {a: z.read(a) for a in z.namelist()}


with sync_playwright() as p:
    tarayici = p.chromium.launch()
    baglam = tarayici.new_context(viewport={"width": 1280, "height": 800}, locale="tr-TR", accept_downloads=True)
    baglam.route("**/*", yonlendir)
    sayfa = baglam.new_page()
    sayfa.on("pageerror", lambda h: sayfa_hatalari.append(str(h)))

    sayfa.goto(ADRES, wait_until="load")
    sayfa.wait_for_selector('[data-kayit="kaydedildi"]', timeout=20000)
    proje_id = re.search(r"#/p/([0-9a-f-]{36})", sayfa.url).group(1)
    sayfa.evaluate(TOHUM, [proje_id, [["kabul.png", "image/png", list(PNG)], [".env", "text/plain", list(ENV)]]])

    sayfa.goto(ADRES + "#/projeler")
    sayfa.get_by_role("button", name="Devir paketi…").first.click()
    kutu = sayfa.locator("dialog[open][data-devir]")
    kutu.locator("[data-devir-dosyalar] input").first.wait_for()
    prompt = kutu.locator("[data-devir-prompt]").input_value()
    adim(
        "sohbet_promptu",
        "projesinde birlikte çalışacağız" in prompt and "- K-1 İnternetsiz çalış" in prompt
        and "Açık kararlar (henüz verilmedi):\n- K-2 Koyu tema" in prompt and "- Devir paketi (F10)" in prompt
        and "Son yayımlanan sürüm: 1.0.0" in prompt,
        prompt[:200],
    )
    env_kutu = kutu.get_by_label(re.compile(r"^\.env"))
    png_kutu = kutu.get_by_label(re.compile(r"^kabul\.png"))
    adim("F10-T03_gizli_varsayilan_disarida",
         not env_kutu.is_checked() and png_kutu.is_checked() and kutu.locator("[data-gizli]").count() == 1)
    sayfa.wait_for_timeout(300)
    adim("T02_hassas_uyari_yok", kutu.locator("[data-devir-hassas]").count() == 0)
    sayfa.screenshot(path=str(CIKTI / "1-devir-penceresi.png"))

    with sayfa.expect_download() as bilgi:
        kutu.get_by_role("button", name="Paketi indir").click()
    indirilen = bilgi.value
    yol = CIKTI / indirilen.suggested_filename
    indirilen.save_as(yol)
    g = zip_ac(yol)
    adim(
        "F10-T02_icerik",
        re.fullmatch(r"pafta-devir-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.zip", indirilen.suggested_filename) is not None
        and {"BENIOKU.md", "yeni-sohbet-promptu.md", "proje.md", "kararlar.md", "gorevler.md", "promptlar.md", "manifest.json", "kaynaklar/kabul.png"} <= set(g)
        and "K-2 Koyu tema" in g["kararlar.md"].decode() and "{{dil}}" in g["promptlar.md"].decode()
        and g["kaynaklar/kabul.png"] == PNG,
        f"{indirilen.suggested_filename} {sorted(g)}",
    )
    adim("F10-T03_gizli_pakette_yok",
         not any(a.endswith(".env") for a in g) and not any(b"cok-gizli" in v for v in g.values()),
         json.dumps(sorted(g), ensure_ascii=False))
    m = json.loads(g["manifest.json"])
    adim(
        "F10-T04_manifest",
        m["format"] == "pafta-devir" and m["haricDosya"] == 1
        and sorted(x["ad"] for x in m["girisler"]) == sorted(a for a in g if a != "manifest.json")
        and all(hashlib.sha256(g[x["ad"]]).hexdigest() == x["sha256"] and len(g[x["ad"]]) == x["boyut"] for x in m["girisler"]),
        json.dumps(m["girisler"][:2], ensure_ascii=False),
    )
    adim("indirme_bildirimi", "indirildi" in kutu.locator("[data-devir-bilgi]").inner_text())

    # Seçim projede hatırlanır: .env bilerek eklenir, pencere yeniden açılınca seçili kalır.
    env_kutu.check()
    # Rapor T02: seçilen metin dosyasındaki "TOKEN=…" ataması uyarılır; değer gösterilmez.
    hassas = kutu.locator("[data-devir-hassas]")
    hassas.wait_for()
    hassas_metin = hassas.inner_text()
    adim("T02_hassas_uyari_dosya",
         "Dosya “.env”" in hassas_metin and "parola ya da anahtar ataması" in hassas_metin and "cok-gizli" not in hassas_metin,
         hassas_metin[:200])
    sayfa.screenshot(path=str(CIKTI / "3-hassas-uyari.png"))
    with sayfa.expect_download() as bilgi2:
        kutu.get_by_role("button", name="Paketi indir").click()
    yol2 = CIKTI / ("2-" + bilgi2.value.suggested_filename)
    bilgi2.value.save_as(yol2)
    ikinci = zip_ac(yol2)
    kutu.get_by_role("button", name="Kapat").click()
    sayfa.locator("dialog[open][data-devir]").wait_for(state="detached")
    sayfa.get_by_role("button", name="Devir paketi…").first.click()
    kutu = sayfa.locator("dialog[open][data-devir]")
    kutu.locator("[data-devir-dosyalar] input").first.wait_for()
    adim("secim_hatirlanir", "kaynaklar/.env" in ikinci and kutu.get_by_label(re.compile(r"^\.env")).is_checked())
    kutu.get_by_role("button", name="Kapat").click()

    sayfa.set_viewport_size({"width": 800, "height": 1280})
    sayfa.get_by_role("button", name="Devir paketi…").first.click()
    sayfa.locator("dialog[open][data-devir] [data-devir-dosyalar] input").first.wait_for()
    sayfa.wait_for_timeout(300)
    sayfa.screenshot(path=str(CIKTI / "2-devir-tablet-dikey.png"))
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
