import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { DrawnixTahta, type TahtaVerisi } from './tahta/DrawnixTahta';
import { kaliciDepolamaIste, tahtaOku, tahtaYaz } from './depo';
import { SINIR, boyutYaz, tahtaBoyutu } from './dosya-siniri';
import * as I from './ikonlar';

// Kabuk: tek proje, tek tahta. Görsel dil K-008 (D · Referanstan).
const TAHTA_KIMLIGI = 'f0-deneme';
type Kayit = 'yukleniyor' | 'kaydedildi' | 'kaydediliyor' | 'hata';

const KAYIT_METNI: Record<Kayit, string> = {
  yukleniyor: 'Yükleniyor…',
  kaydediliyor: 'Kaydediliyor…',
  kaydedildi: 'Kaydedildi',
  hata: 'Kaydedilemedi',
};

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
  const [cevrimdisiHazir, setCevrimdisiHazir] = useState(false);
  const [kalici, setKalici] = useState<boolean | null>(null);
  const [uyari, setUyari] = useState<string | null>(null);
  const [tahtaBuyuk, setTahtaBuyuk] = useState<number | null>(null);
  const zamanlayici = useRef<number | undefined>(undefined);

  useEffect(() => {
    tahtaOku<TahtaVerisi>(TAHTA_KIMLIGI)
      .then((v) => {
        setDeger(v ?? { children: [] });
        setKayit('kaydedildi');
      })
      .catch(() => {
        setDeger({ children: [] });
        setKayit('hata');
      });
    kaliciDepolamaIste().then(setKalici).catch(() => setKalici(false));
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => setCevrimdisiHazir(true)).catch(() => undefined);
    }
  }, []);

  const degisti = useCallback((yeni: TahtaVerisi) => {
    setKayit('kaydediliyor');
    window.clearTimeout(zamanlayici.current);
    zamanlayici.current = window.setTimeout(() => {
      // K-010: pano 20 MiB'ı aşarsa veri kaybolmasın diye yine kaydedilir, ama uyarılır.
      const boyut = tahtaBoyutu(yeni);
      setTahtaBuyuk(boyut > SINIR.panoJson ? boyut : null);
      tahtaYaz(TAHTA_KIMLIGI, yeni)
        .then(() => setKayit('kaydedildi'))
        .catch(() => setKayit('hata'));
    }, 400);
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
            <span className="rozet sari">F1 · Kabuk</span>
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
              {deger && <DrawnixTahta deger={deger} onDegis={degisti} onUyari={setUyari} />}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
