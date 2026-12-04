// Bir projenin tahtası: yükleme, sıralı kayıt, çakışma ve sekmeler arası haber.
// Proje değişince bileşen (key=projeId) yeniden kurulur; her örnek yalnız kendi
// panosuna yazar. Kapanırken bekleyen değişiklik kendi panosuna yazılır, böylece
// hızlı proje geçişinde geç kalan kayıt başka projeye düşmez (F3-T05).
import { useCallback, useEffect, useRef, useState } from 'react';
import { DrawnixTahta, type TahtaVerisi } from './DrawnixTahta';
import { guncelle, listele, oku, topluEkle } from '../cekirdek/komutlar';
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

/** Projenin ilk tahtası; yoksa oluşturur. */
async function projeTahtasi(projeId: string): Promise<Pano> {
  const panolar = (await listele('panolar', projeId)).sort((a, b) => a.olusturma.localeCompare(b.olusturma));
  if (panolar[0]) return panolar[0];
  const [pano] = await topluEkle([
    { tur: 'panolar', alanlar: { projeId, ad: 'Tahta', motor: 'drawnix', icerik: { children: [] } } },
  ]);
  return pano as Pano;
}

type Ozellikler = {
  projeId: string;
  onKayit: (k: Kayit) => void;
};

export function TahtaEkrani({ projeId, onKayit }: Ozellikler) {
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
    projeTahtasi(projeId)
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
  }, [projeId, setKayit]);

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
        <div className="tahta" data-proje={projeId}>
          {deger && <DrawnixTahta key={tahtaAnahtari} deger={deger} onDegis={degisti} onUyari={setUyari} />}
        </div>
      </section>
    </>
  );
}
