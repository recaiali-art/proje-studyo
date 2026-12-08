import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { kaliciDepolamaIste, vtDurumunuDinle, type VtDurumu } from './cekirdek/vt';
import { ayarOku, ayarYaz, listele, oku, topluEkle } from './cekirdek/komutlar';
import { hataCevir } from './cekirdek/hatalar';
import type { Proje } from './cekirdek/sema';
import { KAYIT_METNI, type Kayit } from './tahta/TahtaEkrani';
import { TahtaSayfasi } from './tahta/TahtaSayfasi';
import { ProjelerEkrani } from './projeler/ProjelerEkrani';
import { NotlarEkrani } from './notlar/NotlarEkrani';
import { KararlarEkrani } from './kararlar/KararlarEkrani';
import { GorevlerEkrani } from './gorevler/GorevlerEkrani';
import { PromptlarEkrani } from './promptlar/PromptlarEkrani';
import { YontemlerEkrani } from './yontemler/YontemlerEkrani';
import { SurumlerEkrani } from './surumler/SurumlerEkrani';
import { DosyalarEkrani } from './dosyalar/DosyalarEkrani';
import { YedekEkrani } from './yedek/YedekEkrani';
import { AyarlarEkrani } from './ayarlar/AyarlarEkrani';
import { AramaEkrani } from './arama/AramaEkrani';
import { AYAR, AYAR_OLAYI, acilisTercihi, gecikmeMetni, hatirlatmaGunu, yedekGecikmesi } from './ayarlar/liste';
import { baslikBol } from './projeler/liste';
import * as I from './ikonlar';
import { HataSiniri } from './HataSiniri';

// Kabuk ve gezinme. Adres: #/projeler (liste), #/ara ya da #/ara/<sorgu> (tüm projelerde arama), #/yedek (yedek al / geri yükle), #/ayarlar, #/p/<projeId> (projenin son açılan tahtası),
// #/p/<projeId>/t/<panoId> (belirli tahta), #/p/<projeId>/t/<panoId>/o/<öğe> (tahtada öğeyi seçer),
// #/p/<projeId>/notlar (fikir ve notlar), #/p/<projeId>/notlar/<notId> (notu açar), #/p/<projeId>/kararlar, #/p/<projeId>/gorevler, #/p/<projeId>/promptlar,
// #/p/<projeId>/yontemler, #/p/<projeId>/surumler, #/p/<projeId>/dosyalar.
// Adres boşsa son açılan proje (yoksa ilk proje) açılır; ayarlarda "Proje listesi" seçiliyse liste açılır.
// Görsel dil K-008 (D · Referanstan).

type ProjeEkrani = 'tahta' | 'notlar' | 'kararlar' | 'gorevler' | 'promptlar' | 'yontemler' | 'surumler' | 'dosyalar';
type Rota = { ekran: 'baslangic' } | { ekran: 'projeler' } | { ekran: 'ara'; sorgu: string } | { ekran: 'yedek' } | { ekran: 'ayarlar' } | { ekran: ProjeEkrani; projeId: string; panoId?: string; ogeId?: string; notId?: string };

function rotaOku(): Rota {
  const h = window.location.hash;
  if (h === '#/projeler') return { ekran: 'projeler' };
  if (h === '#/yedek') return { ekran: 'yedek' };
  if (h === '#/ayarlar') return { ekran: 'ayarlar' };
  const a = /^#\/ara(?:\/(.*))?$/.exec(h);
  if (a) {
    let sorgu = '';
    try {
      sorgu = decodeURIComponent(a[1] ?? '');
    } catch {
      sorgu = a[1] ?? '';
    }
    return { ekran: 'ara', sorgu };
  }
  const t = /^#\/p\/([0-9a-f-]{36})\/t\/([0-9a-f-]{36})(?:\/o\/([\w-]{1,64}))?$/i.exec(h);
  if (t) return { ekran: 'tahta', projeId: t[1], panoId: t[2], ogeId: t[3] };
  const n = /^#\/p\/([0-9a-f-]{36})\/notlar\/([0-9a-f-]{36})$/i.exec(h);
  if (n) return { ekran: 'notlar', projeId: n[1], notId: n[2] };
  const m = /^#\/p\/([0-9a-f-]{36})(?:\/(notlar|kararlar|gorevler|promptlar|yontemler|surumler|dosyalar))?$/i.exec(h);
  if (m) return { ekran: (m[2] as ProjeEkrani | undefined) ?? 'tahta', projeId: m[1] };
  return { ekran: 'baslangic' };
}

const git = (adres: string, yerine = false) => {
  if (yerine) {
    history.replaceState(null, '', adres);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = adres.slice(1);
  }
};

/**
 * Açılışta gidilecek adres. Ayarda "Proje listesi" seçiliyse liste; değilse son açılan proje,
 * yoksa en eski etkin proje, o da yoksa yeni "İlk proje".
 */
async function baslangicAdresi(): Promise<string> {
  if (acilisTercihi(await ayarOku<string>(AYAR.acilis)) === 'liste') return '#/projeler';
  return `#/p/${await baslangicProjesi()}`;
}

async function baslangicProjesi(): Promise<string> {
  const etkin = (await listele('projeler'))
    .filter((p) => p.durum !== 'arsiv')
    .sort((a, b) => a.olusturma.localeCompare(b.olusturma));
  const son = await ayarOku<string>('sonProje');
  if (son && etkin.some((p) => p.id === son)) return son;
  if (etkin[0]) return etkin[0].id;
  const projeId = crypto.randomUUID();
  await topluEkle([
    { tur: 'projeler', id: projeId, alanlar: { ad: 'İlk proje', aciklama: '', durum: 'aktif', etiketler: [] } },
    { tur: 'panolar', alanlar: { projeId, ad: 'Tahta', motor: 'drawnix', icerik: { children: [] } } },
  ]);
  return projeId;
}

type MenuOgesi = { ad: string; ikon: ReactNode; adres?: string; secili?: boolean; ne_zaman?: string };

function MenuDugmesi({ oge }: { oge: MenuOgesi }) {
  if (oge.adres) {
    return (
      <a
        className={`menu-ogesi${oge.secili ? ' secili' : ''}`}
        href={oge.adres}
        aria-current={oge.secili ? 'page' : undefined}
      >
        {oge.ikon}
        <span>{oge.ad}</span>
      </a>
    );
  }
  return (
    <button className="menu-ogesi" type="button" disabled title={`${oge.ad}: ${oge.ne_zaman}`}>
      {oge.ikon}
      <span>{oge.ad}</span>
    </button>
  );
}

export function App() {
  const [rota, setRota] = useState<Rota>(rotaOku);
  const [proje, setProje] = useState<Proje | null>(null);
  const [sonProjeId, setSonProjeId] = useState<string | null>(null);
  const [kayit, setKayit] = useState<Kayit>('yukleniyor');
  const [acilisHatasi, setAcilisHatasi] = useState<string | null>(null);
  const [cevrimdisiHazir, setCevrimdisiHazir] = useState(false);
  const [kalici, setKalici] = useState<boolean | null>(null);
  const [gecikme, setGecikme] = useState<string | null>(null);
  const [vtDurumu, setVtDurumu] = useState<VtDurumu>(null);
  useEffect(() => vtDurumunuDinle(setVtDurumu), []);

  useEffect(() => {
    const degisti = () => setRota(rotaOku());
    window.addEventListener('hashchange', degisti);
    kaliciDepolamaIste().then(setKalici).catch(() => setKalici(false));
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => setCevrimdisiHazir(true)).catch(() => undefined);
    }
    // Hatırlatma için ilk açılış zamanı bir kez yazılır.
    ayarOku<string>(AYAR.ilkAcilis)
      .then((v) => (v ? undefined : ayarYaz(AYAR.ilkAcilis, new Date().toISOString())))
      .catch(() => undefined);
    return () => window.removeEventListener('hashchange', degisti);
  }, []);

  // Yedek hatırlatması ve kalıcı depolama durumu: adres ya da ayar değişince yeniden bakılır.
  const [ayarSurumu, setAyarSurumu] = useState(0);
  useEffect(() => {
    const degisti = () => setAyarSurumu((n) => n + 1);
    window.addEventListener(AYAR_OLAYI, degisti);
    return () => window.removeEventListener(AYAR_OLAYI, degisti);
  }, []);
  useEffect(() => {
    let iptal = false;
    Promise.all([ayarOku<string>(AYAR.sonYedek), ayarOku<string>(AYAR.ilkAcilis), ayarOku<number>(AYAR.hatirlatma)])
      .then(([son, ilk, gun]) => {
        if (iptal) return;
        const gecen = yedekGecikmesi(son, ilk, hatirlatmaGunu(gun), new Date());
        setGecikme(gecen === null ? null : gecikmeMetni(gecen, !son));
      })
      .catch(() => undefined);
    if (ayarSurumu > 0 && navigator.storage?.persisted) {
      navigator.storage.persisted().then((k) => !iptal && setKalici(k)).catch(() => undefined);
    }
    return () => {
      iptal = true;
    };
  }, [rota, ayarSurumu]);

  // Boş adres: başlangıç projesine yönlendir.
  useEffect(() => {
    if (rota.ekran !== 'baslangic') return;
    let iptal = false;
    baslangicAdresi()
      .then((adres) => !iptal && git(adres, true))
      .catch((h) => !iptal && setAcilisHatasi(hataCevir(h).message));
    return () => {
      iptal = true;
    };
  }, [rota]);

  // Tahta ekranı: projeyi yükle; yoksa ya da arşivdeyse listeye dön.
  const projeId = 'projeId' in rota ? rota.projeId : null;
  useEffect(() => {
    if (!projeId) {
      setProje(null);
      return;
    }
    let iptal = false;
    setKayit('yukleniyor');
    oku('projeler', projeId)
      .then((p) => {
        if (iptal) return;
        if (!p || p.durum === 'arsiv') {
          git('#/projeler', true);
          return;
        }
        setProje(p);
        setSonProjeId(p.id);
        void ayarYaz('sonProje', p.id).catch(() => undefined);
      })
      .catch((h) => !iptal && setAcilisHatasi(hataCevir(h).message));
    return () => {
      iptal = true;
    };
  }, [projeId]);

  useEffect(() => {
    if (sonProjeId) return;
    ayarOku<string>('sonProje')
      .then((id) => id && setSonProjeId(id))
      .catch(() => undefined);
  }, [sonProjeId]);

  // Dar ekranda alt menü yana kayar; seçili öğe görünür alana getirilir (F1-T05). scrollIntoView
  // kullanılmaz: Chrome'da klavyenin Tab başlangıç noktasını da taşır ve "İçeriğe geç" atlanır.
  useEffect(() => {
    const menu = document.querySelector<HTMLElement>('.ana-menu');
    const secili = menu?.querySelector<HTMLElement>('.secili');
    if (!menu || !secili || menu.scrollWidth <= menu.clientWidth) return;
    const m = menu.getBoundingClientRect();
    const o = secili.getBoundingClientRect();
    menu.scrollLeft += o.left - m.left - (m.width - o.width) / 2;
  }, [rota.ekran]);

  const projeAc = useCallback((id: string) => git(`#/p/${id}`), []);

  const etkinProje = projeId ?? sonProjeId;
  const menu: MenuOgesi[] = [
    { ad: 'Projeler', ikon: <I.Projeler />, adres: '#/projeler', secili: rota.ekran === 'projeler' },
    { ad: 'Ara', ikon: <I.Ara />, adres: '#/ara', secili: rota.ekran === 'ara' },
    {
      ad: 'Tahta',
      ikon: <I.Tahta />,
      adres: etkinProje ? `#/p/${etkinProje}` : undefined,
      secili: rota.ekran === 'tahta',
      ne_zaman: 'önce bir proje aç',
    },
    {
      ad: 'Notlar',
      ikon: <I.Notlar />,
      adres: etkinProje ? `#/p/${etkinProje}/notlar` : undefined,
      secili: rota.ekran === 'notlar',
      ne_zaman: 'önce bir proje aç',
    },
    {
      ad: 'Kararlar',
      ikon: <I.Kararlar />,
      adres: etkinProje ? `#/p/${etkinProje}/kararlar` : undefined,
      secili: rota.ekran === 'kararlar',
      ne_zaman: 'önce bir proje aç',
    },
    {
      ad: 'Görevler',
      ikon: <I.Gorevler />,
      adres: etkinProje ? `#/p/${etkinProje}/gorevler` : undefined,
      secili: rota.ekran === 'gorevler',
      ne_zaman: 'önce bir proje aç',
    },
    {
      ad: 'Promptlar',
      ikon: <I.Promptlar />,
      adres: etkinProje ? `#/p/${etkinProje}/promptlar` : undefined,
      secili: rota.ekran === 'promptlar',
      ne_zaman: 'önce bir proje aç',
    },
    {
      ad: 'Yöntemler',
      ikon: <I.Yontemler />,
      adres: etkinProje ? `#/p/${etkinProje}/yontemler` : undefined,
      secili: rota.ekran === 'yontemler',
      ne_zaman: 'önce bir proje aç',
    },
    {
      ad: 'Sürümler',
      ikon: <I.Surumler />,
      adres: etkinProje ? `#/p/${etkinProje}/surumler` : undefined,
      secili: rota.ekran === 'surumler',
      ne_zaman: 'önce bir proje aç',
    },
    {
      ad: 'Dosyalar',
      ikon: <I.Dosyalar />,
      adres: etkinProje ? `#/p/${etkinProje}/dosyalar` : undefined,
      secili: rota.ekran === 'dosyalar',
      ne_zaman: 'önce bir proje aç',
    },
    { ad: 'Ayarlar', ikon: <I.Ayarlar />, adres: '#/ayarlar', secili: rota.ekran === 'ayarlar' },
  ];

  const projeAcik = projeId !== null && proje?.id === projeId;
  const tahtaAcik = projeAcik && rota.ekran === 'tahta';
  const [kalin, ince] =
    rota.ekran === 'yedek'
      ? ['Yedek', 've geri yükleme']
      : rota.ekran === 'ayarlar'
        ? ['Ayarlar', '']
        : rota.ekran === 'ara'
          ? ['Ara', 'tüm projelerde']
        : projeAcik && proje ? baslikBol(proje.ad) : ['Proje', 'Listesi'];

  return (
    <div className="dis">
      {/* Klavyeyle gelen için ilk durak: menüyü atlayıp çalışma alanına geçer (F12-T04). Adres # ile değişmesin diye düğme. */}
      <button type="button" className="icerige-gec" onClick={() => document.getElementById('icerik')?.focus()}>
        İçeriğe geç
      </button>
      <div className="pencere">
        <nav className="ana-menu" aria-label="Ana menü">
          <div className="logo" aria-hidden="true">
            <I.Logo />
          </div>
          {menu.map((oge) => (
            <MenuDugmesi key={oge.ad} oge={oge} />
          ))}
          <a
            className={`menu-ogesi alt${rota.ekran === 'yedek' ? ' secili' : ''}`}
            href="#/yedek"
            aria-current={rota.ekran === 'yedek' ? 'page' : undefined}
          >
            <I.Yedek />
            <span>Yedek al</span>
          </a>
        </nav>

        <main className="calisma" id="icerik" tabIndex={-1}>
          <header className="ust">
            {projeId && (
              <a className="geri" href="#/projeler" aria-label="Projelere dön">
                ‹
              </a>
            )}
            <h1>
              {kalin} {ince && <span className="ince">{ince}</span>}
            </h1>
            <div className="durumlar">
              {tahtaAcik && (
                <span className="rozet" role="status" data-kayit={kayit}>
                  <span className="nokta" />
                  {KAYIT_METNI[kayit]}
                </span>
              )}
              <span className="rozet" data-cevrimdisi={cevrimdisiHazir ? 'hazir' : 'yok'}>
                {cevrimdisiHazir ? 'İnternetsiz açılışa hazır' : 'İnternetsiz açılış hazırlanıyor'}
              </span>
              {gecikme && rota.ekran !== 'yedek' && (
                <a className="rozet uyari" href="#/yedek" data-hatirlatma>
                  {gecikme}
                </a>
              )}
              {kalici === false && (
                <a className="rozet uyari" href="#/yedek">
                  Kalıcı depolama izni yok; düzenli yedek al
                </a>
              )}
            </div>
          </header>

          {vtDurumu === 'bekliyor' && (
            <div className="uyari-seridi" role="status" data-uyari="vt-bekliyor">
              <span>
                Pafta güncelleniyor ama başka bir sekmede eski sürümü açık. O sekmeyi kapat; güncelleme kendiliğinden
                sürer, verin değişmez.
              </span>
            </div>
          )}
          {vtDurumu === 'eskidi' && (
            <div className="uyari-seridi" role="alert" data-uyari="vt-eskidi">
              <span>
                Pafta başka bir sekmede yeni sürüme güncellendi. Bu sekme artık kaydedemez; sayfayı yenile.
              </span>
              <button type="button" onClick={() => window.location.reload()}>
                Yenile
              </button>
            </div>
          )}
          {acilisHatasi && (
            <div className="uyari-seridi" role="alert" data-uyari="acilis">
              <span>{acilisHatasi}</span>
              <button type="button" onClick={() => window.location.reload()}>
                Yeniden yükle
              </button>
            </div>
          )}

          {/* Bir ekran çökerse yalnız kendi alanı etkilenir; ekran ya da proje değişince sınır sıfırlanır. */}
          <HataSiniri key={`${rota.ekran}:${projeId ?? ''}`}>
            {rota.ekran === 'projeler' && <ProjelerEkrani onAc={projeAc} />}
            {rota.ekran === 'yedek' && <YedekEkrani />}
            {rota.ekran === 'ayarlar' && <AyarlarEkrani />}
            {rota.ekran === 'ara' && <AramaEkrani ilkSorgu={rota.sorgu} />}
            {tahtaAcik && proje && (
              <TahtaSayfasi
                key={proje.id}
                projeId={proje.id}
                panoId={'panoId' in rota ? (rota.panoId ?? null) : null}
                ogeId={'ogeId' in rota ? rota.ogeId : undefined}
                onKayit={setKayit}
              />
            )}
            {projeAcik && proje && rota.ekran === 'notlar' && <NotlarEkrani key={proje.id} projeId={proje.id} notId={'notId' in rota ? rota.notId : undefined} />}
            {projeAcik && proje && rota.ekran === 'kararlar' && <KararlarEkrani key={proje.id} projeId={proje.id} />}
            {projeAcik && proje && rota.ekran === 'gorevler' && <GorevlerEkrani key={proje.id} projeId={proje.id} />}
            {projeAcik && proje && rota.ekran === 'promptlar' && <PromptlarEkrani key={proje.id} projeId={proje.id} />}
            {projeAcik && proje && rota.ekran === 'yontemler' && <YontemlerEkrani key={proje.id} projeId={proje.id} />}
            {projeAcik && proje && rota.ekran === 'surumler' && <SurumlerEkrani key={proje.id} projeId={proje.id} />}
            {projeAcik && proje && rota.ekran === 'dosyalar' && <DosyalarEkrani key={proje.id} projeId={proje.id} />}
          </HataSiniri>
        </main>
      </div>
    </div>
  );
}
