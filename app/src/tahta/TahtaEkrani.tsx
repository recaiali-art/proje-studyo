// Bir tahta (pano): yükleme, sıralı kayıt, çakışma ve sekmeler arası haber.
// Tahta değişince bileşen (key=panoId) yeniden kurulur; her örnek yalnız kendi
// panosuna yazar. Tahta listesi ve seçimi TahtaSayfasi'nda (F4). Kapanırken bekleyen değişiklik kendi panosuna yazılır, böylece
// hızlı proje geçişinde geç kalan kayıt başka projeye düşmez (F3-T05).
import { useCallback, useEffect, useRef, useState } from 'react';
import { DrawnixTahta, type SeciliOge, type TahtaKomutlari, type TahtaVerisi } from './DrawnixTahta';
import { NotBagi } from './NotBagi';
import { DalPaneli } from './DalPaneli';
import { HizliEkle } from './HizliEkle';
import { NotPaneli } from './NotPaneli';
import { NotSimgeleri } from './NotSimgeleri';
import { guncelle, oku } from '../cekirdek/komutlar';
import { DepoHatasi } from '../cekirdek/hatalar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Pano } from '../cekirdek/sema';
import { SINIR, boyutYaz, tahtaBoyutu } from '../dosya-siniri';

export type Kayit = 'yukleniyor' | 'kaydedildi' | 'kaydediliyor' | 'hata' | 'cakisma';

export const KAYIT_METNI: Record<Kayit, string> = {
  yukleniyor: 'Yükleniyor…',
  kaydediliyor: 'Kaydediliyor…',
  kaydedildi: 'Kaydedildi',
  hata: 'Kaydedilemedi',
  cakisma: 'Başka sekmede değişti',
};

async function panoOku(panoId: string): Promise<Pano> {
  const p = await oku('panolar', panoId);
  if (!p) throw new DepoHatasi('bulunamadi', 'Tahta bulunamadı; silinmiş olabilir.');
  return p;
}

/** Tahtanın adı ya da çöp durumu değişince (içerik aynı) açık ekrana haber vermek için. */
export const KAYIT_KANALI = 'pafta-kayit';

type Ozellikler = {
  projeId: string;
  panoId: string;
  onKayit: (k: Kayit) => void;
  /** Açılınca seçilecek tahta öğesi (#/p/<proje>/t/<pano>/o/<öğe>). */
  ogeId?: string;
};

export function TahtaEkrani({ projeId, panoId, onKayit, ogeId }: Ozellikler) {
  const [secili, setSecili] = useState<SeciliOge | null>(null);
  const komut = useRef<TahtaKomutlari>(null);
  // Dal biçimi paneli; zihin haritası düğümü seçili değilken kendiliğinden gizlenir.
  // Sağdaki yan panel: dal biçimi ya da seçili düğümün notu (ikisi aynı yerde, biri açık olur).
  const [panel, setPanel] = useState<'dal' | 'not' | null>(null);
  const panelKapat = useCallback(() => setPanel(null), []);
  // Not panelinde kaydedilince şeritteki not başlığı yenilensin.
  const [notSurumu, setNotSurumu] = useState(0);
  const notKaydedildi = useCallback(() => setNotSurumu((n) => n + 1), []);
  const notSimgesiAc = useCallback((id: string) => {
    if (komut.current?.yerindeSec(id)) setPanel('not');
  }, []);
  const [deger, setDeger] = useState<TahtaVerisi | null>(null);
  const [kayit, setKayitIc] = useState<Kayit>('yukleniyor');
  const [kayitHatasi, setKayitHatasi] = useState<string | null>(null);
  const [uyari, setUyari] = useState<string | null>(null);
  const [tahtaBuyuk, setTahtaBuyuk] = useState<number | null>(null);
  const zamanlayici = useRef<number | undefined>(undefined);
  // Kayıt sırası: aynı anda tek yazma; yazarken gelen son değişiklik bekletilir.
  const pano = useRef<{ id: string; rev: number; json: string } | null>(null);
  const [tahtaAnahtari, setTahtaAnahtari] = useState(0);
  const bekleyen = useRef<TahtaVerisi | null>(null);
  const yaziliyor = useRef(false);
  const kanal = useRef<BroadcastChannel | null>(null);
  const onKayitRef = useRef(onKayit);
  onKayitRef.current = onKayit;

  const setKayit = setKayitIc;
  useEffect(() => onKayitRef.current(kayit), [kayit]);

  useEffect(() => {
    let iptal = false;
    panoOku(panoId)
      .then((p) => {
        if (iptal) return;
        pano.current = { id: p.id, rev: p.rev, json: JSON.stringify(p.icerik) };
        setDeger(p.icerik);
        setKayit('kaydedildi');
      })
      .catch((h) => {
        if (iptal) return;
        setKayitHatasi(hataCevir(h).message);
        setKayit('hata');
      });
    return () => {
      iptal = true;
    };
  }, [panoId, setKayit]);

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
  }, [setKayit]);

  // Aynı tahta birden çok sekmede açıksa: bir sekme kaydedince boştaki diğerleri
  // yeni sürümü yükler. Kaydedilmemiş değişikliği olan sekme yüklemez; onun
  // yazması çakışma olarak görünür (F2-T04), sessizce ezilmez.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const k = new BroadcastChannel(KAYIT_KANALI);
    kanal.current = k;
    k.onmessage = (o: MessageEvent<{ panoId: string; rev: number }>) => {
      const p = pano.current;
      if (!p || o.data.panoId !== p.id || o.data.rev <= p.rev) return;
      oku('panolar', p.id)
        .then((yeni) => {
          if (!yeni || yeni.rev <= p.rev || pano.current !== p) return;
          // Yalnız ad ya da çöp durumu değiştiyse içerik aynıdır: sürümü al, ekranı yenileme.
          // Bekleyen değişiklik bu sürümün üstüne yazılır, çakışma olmaz.
          if (JSON.stringify(yeni.icerik) === p.json) {
            if (!yaziliyor.current) p.rev = yeni.rev;
            return;
          }
          if (bekleyen.current || yaziliyor.current) return;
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
  }, [setKayit]);

  const degisti = useCallback(
    (yeni: TahtaVerisi) => {
      bekleyen.current = yeni;
      setKayit((k) => (k === 'cakisma' ? k : 'kaydediliyor'));
      window.clearTimeout(zamanlayici.current);
      zamanlayici.current = window.setTimeout(() => void yaz(), 400);
    },
    [yaz, setKayit]
  );

  // Proje değişirken ya da ekran kapanırken bekleyen değişikliği hemen kendi panosuna yaz.
  useEffect(
    () => () => {
      window.clearTimeout(zamanlayici.current);
      if (bekleyen.current) void yaz();
    },
    [yaz]
  );

  // Uygulama arka plana geçince (tablette başka uygulamaya geçiş, sekme değişimi, pencere kapanışı)
  // bekleyen değişiklik 400 ms beklemeden yazılır; Android arka plandaki PWA'yı uyarısız kapatabilir (F12-T06).
  useEffect(() => {
    const gizlendi = (o: Event) => {
      if ((o.type === 'visibilitychange' && document.visibilityState !== 'hidden') || !bekleyen.current) return;
      window.clearTimeout(zamanlayici.current);
      void yaz();
    };
    document.addEventListener('visibilitychange', gizlendi);
    window.addEventListener('pagehide', gizlendi);
    return () => {
      document.removeEventListener('visibilitychange', gizlendi);
      window.removeEventListener('pagehide', gizlendi);
    };
  }, [yaz]);

  // Kaydedilmemiş değişiklik varken sayfa kapanırsa tarayıcı uyarsın.
  useEffect(() => {
    const kapanis = (o: BeforeUnloadEvent) => {
      if (bekleyen.current) o.preventDefault();
    };
    window.addEventListener('beforeunload', kapanis);
    return () => window.removeEventListener('beforeunload', kapanis);
  }, []);

  return (
    <>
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
            Bu tahta {boyutYaz(tahtaBuyuk)} oldu; önerilen en çok {boyutYaz(SINIR.panoJson)}. Kaydedildi, ama
            açılış yavaşlayabilir. Büyük görselleri küçültmeyi düşün.
          </span>
        </div>
      )}
      <section className="tahta-kart" aria-label="Tahta">
        <div className="tahta" data-proje={projeId} data-pano={panoId}>
          {deger && (
            <DrawnixTahta
              key={tahtaAnahtari}
              deger={deger}
              onDegis={degisti}
              onUyari={setUyari}
              onSecim={setSecili}
              komutRef={komut}
              ilkSecim={ogeId}
            />
          )}
        </div>
        <NotSimgeleri komut={komut} onAc={notSimgesiAc} />
        <HizliEkle secili={secili} komut={komut} />
        <NotBagi
          projeId={projeId}
          secili={secili}
          komut={komut}
          yenile={notSurumu}
          notPaneliAcik={panel === 'not'}
          onNotPaneli={() => setPanel((p) => (p === 'not' ? null : 'not'))}
          ek={
            secili?.dal && (
              <button type="button" aria-expanded={panel === 'dal'} onClick={() => setPanel((p) => (p === 'dal' ? null : 'dal'))}>
                Dal biçimi
              </button>
            )
          }
        />
        {panel === 'dal' && secili?.dal && (
          <DalPaneli secili={{ ...secili, dal: secili.dal }} komut={komut} onKapat={panelKapat} />
        )}
        {panel === 'not' && secili?.notId && (
          <NotPaneli projeId={projeId} notId={secili.notId} onKapat={panelKapat} onKaydedildi={notKaydedildi} />
        )}
      </section>
    </>
  );
}
