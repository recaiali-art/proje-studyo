import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { DrawnixTahta, type TahtaVerisi } from './tahta/DrawnixTahta';
import { kaliciDepolamaIste } from './cekirdek/vt';
import { guncelle, listele, oku, topluEkle } from './cekirdek/komutlar';
import { hataCevir } from './cekirdek/hatalar';
import type { Pano } from './cekirdek/sema';
import { SINIR, boyutYaz, tahtaBoyutu } from './dosya-siniri';
import * as I from './ikonlar';

// Kabuk: şimdilik ilk projenin ilk tahtası. Proje listesi F3'te gelir.
// Görsel dil K-008 (D · Referanstan).
type Kayit = 'yukleniyor' | 'kaydedildi' | 'kaydediliyor' | 'hata' | 'cakisma';

const KAYIT_METNI: Record<Kayit, string> = {
  yukleniyor: 'Yükleniyor…',
  kaydediliyor: 'Kaydediliyor…',
  kaydedildi: 'Kaydedildi',
  hata: 'Kaydedilemedi',
  cakisma: 'Başka sekmede değişti',
};

/** İlk açılışta (hiç proje yoksa) boş bir proje ve tahtası oluşturur. */
async function ilkTahtayiAc(): Promise<Pano> {
  const projeler = (await listele('projeler'))
    .filter((p) => p.durum !== 'arsiv')
    .sort((a, b) => a.olusturma.localeCompare(b.olusturma));
  for (const proje of projeler) {
    const panolar = (await listele('panolar', proje.id)).sort((a, b) => a.olusturma.localeCompare(b.olusturma));
    if (panolar[0]) return panolar[0];
  }
  const projeId = crypto.randomUUID();
  const [, pano] = await topluEkle([
    { tur: 'projeler', id: projeId, alanlar: { ad: 'İlk proje', aciklama: '', durum: 'aktif', etiketler: [] } },
    { tur: 'panolar', alanlar: { projeId, ad: 'Tahta', motor: 'drawnix', icerik: { children: [] } } },
  ]);
  return pano as Pano;
}

type MenuOgesi = { ad: string; ikon: ReactNode; etkin?: boolean; ne_zaman?: string };
const MENU: MenuOgesi[] = [
  { ad: 'Projeler', ikon: <I.Projeler />, ne_zaman: 'F2' },
  { ad: 'Tahta', ikon: <I.Tahta />, etkin: true },
  { ad: 'Kararlar', ikon: <I.Kararlar />, ne_zaman: 'F2' },
  { ad: 'Promptlar', ikon: <I.Promptlar />, ne_zaman: 'F2' },
  { ad: 'Ayarlar', ikon: <I.Ayarlar />, ne_zaman: 'F1' },
];

function MenuDugmesi({ oge }: { oge: MenuOgesi }) {
  if (oge.etkin) {
    return (
      <a className="menu-ogesi secili" href="./" aria-current="page">
        {oge.ikon}
        <span>{oge.ad}</span>
      </a>
    );
  }
  return (
    <button className="menu-ogesi" type="button" disabled title={`${oge.ad}: ${oge.ne_zaman} aşamasında gelecek`}>
      {oge.ikon}
      <span>{oge.ad}</span>
    </button>
  );
}

export function App() {
  const [deger, setDeger] = useState<TahtaVerisi | null>(null);
  const [kayit, setKayit] = useState<Kayit>('yukleniyor');
  const [kayitHatasi, setKayitHatasi] = useState<string | null>(null);
  const [cevrimdisiHazir, setCevrimdisiHazir] = useState(false);
  const [kalici, setKalici] = useState<boolean | null>(null);
  const [uyari, setUyari] = useState<string | null>(null);
  const [tahtaBuyuk, setTahtaBuyuk] = useState<number | null>(null);
  const zamanlayici = useRef<number | undefined>(undefined);
  // Kayıt sırası: aynı anda tek yazma; yazarken gelen son değişiklik bekletilir.
  // Böylece her yazma bir öncekinin rev'iyle yapılır ve yanlış çakışma oluşmaz.
  const pano = useRef<{ id: string; rev: number; json: string } | null>(null);
  // Başka sekmeden gelen yeni sürüm tahtayı yeniden kurar.
  const [tahtaAnahtari, setTahtaAnahtari] = useState(0);
  const bekleyen = useRef<TahtaVerisi | null>(null);
  const yaziliyor = useRef(false);
  const kanal = useRef<BroadcastChannel | null>(null);

  // Aynı tahta birden çok sekmede açıksa: bir sekme kaydedince boştaki diğerleri
  // yeni sürümü yükler. Kaydedilmemiş değişikliği olan sekme yüklemez; onun
  // yazması çakışma olarak görünür (F2-T04), sessizce ezilmez.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const k = new BroadcastChannel('pafta-kayit');
    kanal.current = k;
    k.onmessage = (o: MessageEvent<{ panoId: string; rev: number }>) => {
      const p = pano.current;
      if (!p || o.data.panoId !== p.id || o.data.rev <= p.rev) return;
      if (bekleyen.current || yaziliyor.current) return;
      oku('panolar', p.id)
        .then((yeni) => {
          if (!yeni || yeni.rev <= p.rev || bekleyen.current || yaziliyor.current) return;
          pano.current = { id: yeni.id, rev: yeni.rev, json: JSON.stringify(yeni.icerik) };
          setDeger(yeni.icerik);
          setTahtaAnahtari((n) => n + 1);
          setKayit('kaydedildi');
          setKayitHatasi(null);
        })
        .catch(() => undefined);
    };
    return () => {
      k.close();
      kanal.current = null;
    };
  }, []);

  useEffect(() => {
    ilkTahtayiAc()
      .then((p) => {
        pano.current = { id: p.id, rev: p.rev, json: JSON.stringify(p.icerik) };
        setDeger(p.icerik);
        setKayit('kaydedildi');
      })
      .catch((h) => {
        setKayitHatasi(hataCevir(h).message);
        setKayit('hata');
      });
    kaliciDepolamaIste().then(setKalici).catch(() => setKalici(false));
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => setCevrimdisiHazir(true)).catch(() => undefined);
    }
  }, []);

  const yaz = useCallback(async () => {
    if (yaziliyor.current || !pano.current) return;
    yaziliyor.current = true;
    try {
      while (bekleyen.current && pano.current) {
        const icerik = bekleyen.current;
        bekleyen.current = null;
        // Değişmemiş içeriği yazma (Drawnix seçim gibi olaylarda da haber verir).
        const json = JSON.stringify(icerik);
        if (json === pano.current.json) {
          setKayit('kaydedildi');
          continue;
        }
        // K-010: pano 20 MiB'ı aşarsa veri kaybolmasın diye yine kaydedilir, ama uyarılır.
        const boyut = tahtaBoyutu(icerik);
        setTahtaBuyuk(boyut > SINIR.panoJson ? boyut : null);
        try {
          const yeni = await guncelle('panolar', pano.current.id, pano.current.rev, { icerik }, { gecmis: false });
          pano.current.rev = yeni.rev;
          pano.current.json = json;
          kanal.current?.postMessage({ panoId: yeni.id, rev: yeni.rev });
          if (!bekleyen.current) {
            setKayit('kaydedildi');
            setKayitHatasi(null);
          }
        } catch (h) {
          const hata = hataCevir(h);
          // Yazılamayan değişiklik kaybolmasın: daha yenisi yoksa yeniden denemek için geri koy.
          if (!bekleyen.current) bekleyen.current = icerik;
          setKayit(hata.tur === 'cakisma' ? 'cakisma' : 'hata');
          setKayitHatasi(hata.message);
          return;
        }
      }
    } finally {
      yaziliyor.current = false;
    }
  }, []);

  const degisti = useCallback(
    (yeni: TahtaVerisi) => {
      bekleyen.current = yeni;
      setKayit((k) => (k === 'cakisma' ? k : 'kaydediliyor'));
      window.clearTimeout(zamanlayici.current);
      zamanlayici.current = window.setTimeout(() => void yaz(), 400);
    },
    [yaz]
  );

  // Kaydedilmemiş değişiklik varken sayfa kapanırsa tarayıcı uyarsın.
  useEffect(() => {
    const kapanis = (o: BeforeUnloadEvent) => {
      if (bekleyen.current) o.preventDefault();
    };
    window.addEventListener('beforeunload', kapanis);
    return () => window.removeEventListener('beforeunload', kapanis);
  }, []);

  return (
    <div className="dis">
      <div className="pencere">
        <nav className="ana-menu" aria-label="Ana menü">
          <div className="logo" aria-hidden="true">
            <I.Logo />
          </div>
          {MENU.map((oge) => (
            <MenuDugmesi key={oge.ad} oge={oge} />
          ))}
          <button
            className="menu-ogesi alt"
            type="button"
            disabled
            title="Yedek al: F11 aşamasında gelecek"
          >
            <I.Yedek />
            <span>Yedek al</span>
          </button>
        </nav>

        <main className="calisma">
          <header className="ust">
            <h1>
              Pafta <span className="ince">Proje Defteri</span>
            </h1>
            <span className="rozet sari">F2 · Çekirdek</span>
            <div className="durumlar">
              <span className="rozet" role="status" data-kayit={kayit}>
                <span className="nokta" />
                {KAYIT_METNI[kayit]}
              </span>
              <span className="rozet" data-cevrimdisi={cevrimdisiHazir ? 'hazir' : 'yok'}>
                {cevrimdisiHazir ? 'İnternetsiz açılışa hazır' : 'İnternetsiz açılış hazırlanıyor'}
              </span>
              {kalici === false && (
                <span className="rozet uyari">Kalıcı depolama izni yok; düzenli yedek al</span>
              )}
            </div>
          </header>

          {uyari && (
            <div className="uyari-seridi" role="alert" data-uyari="dosya-siniri">
              <span>{uyari}</span>
              <button type="button" onClick={() => setUyari(null)} aria-label="Uyarıyı kapat">
                Tamam
              </button>
            </div>
          )}
          {kayitHatasi && (
            <div className="uyari-seridi" role="alert" data-uyari={kayit === 'cakisma' ? 'cakisma' : 'kayit'}>
              <span>{kayitHatasi}</span>
              {kayit === 'cakisma' ? (
                <button type="button" onClick={() => window.location.reload()}>
                  Yeniden yükle
                </button>
              ) : (
                bekleyen.current && (
                  <button type="button" onClick={() => void yaz()}>
                    Yeniden dene
                  </button>
                )
              )}
            </div>
          )}
          {tahtaBuyuk !== null && (
            <div className="uyari-seridi" role="status" data-uyari="tahta-boyutu">
              <span>
                Bu tahta {boyutYaz(tahtaBuyuk)} oldu; önerilen en çok {boyutYaz(SINIR.panoJson)}. Kaydedildi,
                ama açılış yavaşlayabilir. Büyük görselleri küçültmeyi düşün.
              </span>
            </div>
          )}

          <section className="tahta-kart" aria-label="Tahta">
            <div className="tahta">
              {deger && <DrawnixTahta key={tahtaAnahtari} deger={deger} onDegis={degisti} onUyari={setUyari} />}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
