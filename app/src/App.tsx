import { useCallback, useEffect, useRef, useState } from 'react';
import { DrawnixTahta, type TahtaVerisi } from './tahta/DrawnixTahta';
import { kaliciDepolamaIste, tahtaOku, tahtaYaz } from './depo';

// F0 kabuğu: tek proje, tek tahta. Stil F1'de seçilen yöne göre gelecek.
const TAHTA_KIMLIGI = 'f0-deneme';
type Kayit = 'yukleniyor' | 'kaydedildi' | 'kaydediliyor' | 'hata';

export function App() {
  const [deger, setDeger] = useState<TahtaVerisi | null>(null);
  const [kayit, setKayit] = useState<Kayit>('yukleniyor');
  const [cevrimdisiHazir, setCevrimdisiHazir] = useState(false);
  const [kalici, setKalici] = useState<boolean | null>(null);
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
      tahtaYaz(TAHTA_KIMLIGI, yeni)
        .then(() => setKayit('kaydedildi'))
        .catch(() => setKayit('hata'));
    }, 400);
  }, []);

  const kayitMetni: Record<Kayit, string> = {
    yukleniyor: 'Yükleniyor…',
    kaydediliyor: 'Kaydediliyor…',
    kaydedildi: 'Kaydedildi',
    hata: 'Kaydedilemedi',
  };

  return (
    <div className="kabuk">
      <header className="ust">
        <strong>Proje Stüdyosu</strong>
        <span className="etiket">F0 kabuğu</span>
        <span className="durum" role="status" data-kayit={kayit}>
          {kayitMetni[kayit]}
        </span>
        <span className="durum" data-cevrimdisi={cevrimdisiHazir ? 'hazir' : 'yok'}>
          {cevrimdisiHazir ? 'İnternetsiz açılışa hazır' : 'İnternetsiz açılış hazırlanıyor'}
        </span>
        {kalici === false && <span className="durum uyari">Kalıcı depolama izni yok; düzenli yedek al</span>}
      </header>
      <main className="tahta">{deger && <DrawnixTahta deger={deger} onDegis={degisti} />}</main>
    </div>
  );
}
