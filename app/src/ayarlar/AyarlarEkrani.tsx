// Uygulama ayarları (#/ayarlar): yedek hatırlatması, açılış, depolama durumu ve hakkında.
// Ayarlar yalnız bu tarayıcıda durur ve yedeğe girmez. Uygulama internete çıkmaz (K-007).
import { useEffect, useState } from 'react';
import { ayarOku, ayarYaz, kayitSayilari } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import { kaliciDepolamaIste } from '../cekirdek/vt';
import { KAYIT_TURLERI, type KayitTuru } from '../cekirdek/sema';
import { boyutMetni } from '../dosyalar/liste';
import {
  AYAR,
  HATIRLATMA_SECENEKLERI,
  acilisTercihi,
  ayarDegisti,
  hatirlatmaAdi,
  hatirlatmaGunu,
  type Acilis,
} from './liste';
import { tarihSaatYaz } from '../tarih';

declare const __SURUM__: string;
declare const __DERLEME__: string;

const tarihSaat = tarihSaatYaz;

const COGUL: Record<KayitTuru | 'bloblar', string> = {
  projeler: 'Proje',
  panolar: 'Tahta',
  notlar: 'Fikir ve not',
  kararlar: 'Karar',
  surumler: 'Sürüm',
  promptlar: 'Prompt sürümü',
  dosyalar: 'Dosya',
  gorevler: 'Görev',
  yontemler: 'Yöntem sürümü',
  bloblar: 'Saklanan dosya içeriği',
};

type Depolama = { kalici: boolean | null; kullanilan?: number; kota?: number };

export function AyarlarEkrani() {
  const [gun, setGun] = useState<number | null>(null);
  const [acilis, setAcilis] = useState<Acilis | null>(null);
  const [sonYedek, setSonYedek] = useState<string | null | undefined>(undefined);
  const [depolama, setDepolama] = useState<Depolama>({ kalici: null });
  const [sayilar, setSayilar] = useState<Record<KayitTuru | 'bloblar', number> | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [cevrimdisi, setCevrimdisi] = useState(false);

  const depolamaOku = async () => {
    const kalici = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
    const tahmin = navigator.storage?.estimate ? await navigator.storage.estimate() : {};
    setDepolama({ kalici, kullanilan: tahmin.usage, kota: tahmin.quota });
  };

  useEffect(() => {
    let iptal = false;
    (async () => {
      const [g, a, s, k] = await Promise.all([
        ayarOku<number>(AYAR.hatirlatma),
        ayarOku<string>(AYAR.acilis),
        ayarOku<string>(AYAR.sonYedek),
        kayitSayilari(),
      ]);
      if (iptal) return;
      setGun(hatirlatmaGunu(g));
      setAcilis(acilisTercihi(a));
      setSonYedek(s ?? null);
      setSayilar(k);
    })().catch((h) => !iptal && setHata(hataCevir(h).message));
    depolamaOku().catch(() => setDepolama({ kalici: false }));
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => !iptal && setCevrimdisi(true)).catch(() => undefined);
    }
    return () => {
      iptal = true;
    };
  }, []);

  const yaz = async (anahtar: string, deger: unknown) => {
    setHata(null);
    try {
      await ayarYaz(anahtar, deger);
      ayarDegisti();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  const gunSec = (g: number) => {
    setGun(g);
    void yaz(AYAR.hatirlatma, g);
  };
  const acilisSec = (a: Acilis) => {
    setAcilis(a);
    void yaz(AYAR.acilis, a);
  };

  const izinIste = async () => {
    setHata(null);
    setBilgi(null);
    try {
      const verildi = await kaliciDepolamaIste();
      await depolamaOku();
      ayarDegisti();
      setBilgi(
        verildi
          ? 'Kalıcı depolama izni verildi.'
          : 'Tarayıcı izni şimdilik vermedi. Uygulamayı kurup sık kullandıkça Chrome izni çoğu zaman kendisi verir; o zamana kadar düzenli yedek al.'
      );
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  return (
    <section className="projeler ayarlar" aria-label="Ayarlar">
      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="ayarlar">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}
      {bilgi && (
        <div className="uyari-seridi bilgi" role="status" data-uyari="ayarlar-bilgi">
          <span>{bilgi}</span>
          <button type="button" onClick={() => setBilgi(null)}>
            Tamam
          </button>
        </div>
      )}

      <div className="yedek-bolumler">
        <div className="proje-kart yedek-kart" data-bolum="hatirlatma">
          <h2>
            Yedek <span className="ince">hatırlatması</span>
          </h2>
          <p className="ipucu">
            {sonYedek === undefined ? '' : sonYedek ? `Son tam yedek: ${tarihSaat(sonYedek)}.` : 'Henüz tam yedek alınmadı.'} Seçilen
            süre geçince üst çubukta hatırlatma çıkar.
          </p>
          <div className="filtreler" role="radiogroup" aria-label="Yedek hatırlatması">
            {HATIRLATMA_SECENEKLERI.map((g) => (
              <button key={g} type="button" role="radio" className="filtre" aria-checked={gun === g} onClick={() => gunSec(g)}>
                {hatirlatmaAdi(g)}
              </button>
            ))}
          </div>
          <div className="kutu-eylemler">
            <a className="dugme" href="#/yedek">
              Yedek ekranına git
            </a>
          </div>
        </div>

        <div className="proje-kart yedek-kart" data-bolum="acilis">
          <h2>
            Açılışta <span className="ince">ne gelsin?</span>
          </h2>
          <p className="ipucu">Uygulama adresi boş açıldığında (ör. kurulu simgeden) gösterilecek ekran.</p>
          <div className="filtreler" role="radiogroup" aria-label="Açılış ekranı">
            {(['son', 'liste'] as const).map((a) => (
              <button key={a} type="button" role="radio" className="filtre" aria-checked={acilis === a} onClick={() => acilisSec(a)}>
                {a === 'son' ? 'Son açılan proje' : 'Proje listesi'}
              </button>
            ))}
          </div>
        </div>

        <div className="proje-kart yedek-kart" data-bolum="depolama">
          <h2>
            Veri <span className="ince">ve depolama</span>
          </h2>
          <p className="ipucu">Tüm veriler yalnız bu tarayıcıda (IndexedDB) durur. Tarayıcı verisini silmek hepsini siler.</p>
          <dl className="ayar-listesi">
            <div data-ayar="kalici">
              <dt>Kalıcı depolama</dt>
              <dd>
                {depolama.kalici === null ? '…' : depolama.kalici ? 'Var: tarayıcı yer açmak için verini silmez.' : 'Yok: tarayıcı yer darlığında verini silebilir.'}
              </dd>
            </div>
            {depolama.kullanilan !== undefined && (
              <div data-ayar="kullanim">
                <dt>Kullanılan alan</dt>
                <dd>
                  {boyutMetni(depolama.kullanilan)}
                  {depolama.kota ? ` / ${boyutMetni(depolama.kota)} kullanılabilir` : ''}
                </dd>
              </div>
            )}
            {sayilar &&
              [...KAYIT_TURLERI, 'bloblar' as const].map((t) => (
                <div key={t} data-sayi={t}>
                  <dt>{COGUL[t]}</dt>
                  <dd>{sayilar[t]}</dd>
                </div>
              ))}
          </dl>
          {depolama.kalici === false && (
            <div className="kutu-eylemler">
              <button type="button" className="ana-eylem" onClick={() => void izinIste()}>
                Kalıcı depolama izni iste
              </button>
            </div>
          )}
        </div>

        <div className="proje-kart yedek-kart" data-bolum="hakkinda">
          <h2>
            Pafta <span className="ince">hakkında</span>
          </h2>
          <dl className="ayar-listesi">
            <div>
              <dt>Sürüm</dt>
              <dd data-ayar="surum">{__SURUM__}</dd>
            </div>
            <div>
              <dt>Derleme</dt>
              <dd data-ayar="derleme">{__DERLEME__}</dd>
            </div>
            <div>
              <dt>İnternetsiz açılış</dt>
              <dd>{cevrimdisi ? 'Hazır' : 'Hazırlanıyor'}</dd>
            </div>
          </dl>
          <p className="ipucu">
            Pafta internete kendiliğinden çıkmaz; analitik, uzak yazı tipi ya da CDN kullanmaz. Özgün kod MIT lisanslıdır; görsel
            tahta açık kaynak Drawnix'tir.
          </p>
          <div className="kutu-eylemler">
            <a className="dugme" href="./ucuncu-taraf-lisanslari.txt" target="_blank" rel="noopener">
              Üçüncü taraf lisansları
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
