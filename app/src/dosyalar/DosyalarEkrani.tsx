// Dosyalar (F6): projenin materyal arşivi. Baytlar IndexedDB'de SHA-256 ile bir kez
// durur; önizleme yalnız görsel (<img>) ya da düz metin (<pre>) olarak yapılır, hiçbir
// dosya çalıştırılmaz ya da iframe'de açılmaz (F6-T04).
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import {
  ayniIcerikSayisi,
  dosyaBaytlari,
  dosyaEkle,
  dosyaKaliciSil,
  guncelle,
  listele,
} from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Dosya } from '../cekirdek/sema';
import {
  TUR_ADI,
  boyutMetni,
  dosyaSayilari,
  dosyaSuz,
  dosyaTuru,
  onizlemeMetni,
  type DosyaFiltresi,
} from './liste';

const FILTRELER: { deger: DosyaFiltresi; ad: string }[] = [
  { deger: 'tumu', ad: 'Tümü' },
  { deger: 'gorsel', ad: 'Görseller' },
  { deger: 'metin', ad: 'Metin / kod' },
  { deger: 'diger', ad: 'Diğer' },
  { deger: 'cop', ad: 'Çöp' },
];

const tarihYaz = (iso: string) =>
  new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

type Onizleme =
  | { dosya: Dosya; tur: 'gorsel'; adres: string }
  | { dosya: Dosya; tur: 'metin'; metin: string; kesildi: boolean }
  | { dosya: Dosya; tur: 'diger' };

type Silinecek = { dosya: Dosya; ortak: number };

export function DosyalarEkrani({ projeId }: { projeId: string }) {
  const [dosyalar, setDosyalar] = useState<Dosya[] | null>(null);
  const [arama, setArama] = useState('');
  const [filtre, setFiltre] = useState<DosyaFiltresi>('tumu');
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [surukle, setSurukle] = useState(false);
  const [onizleme, setOnizleme] = useState<Onizleme | null>(null);
  const [silinecek, setSilinecek] = useState<Silinecek | null>(null);
  const secici = useRef<HTMLInputElement>(null);
  const onizlemePenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);

  const yukle = useCallback(() => {
    listele('dosyalar', projeId)
      .then(setDosyalar)
      .catch((h) => setHata(hataCevir(h).message));
  }, [projeId]);
  useEffect(yukle, [yukle]);

  useEffect(() => {
    const d = onizlemePenceresi.current;
    if (onizleme && d && !d.open) d.showModal();
    if (!onizleme && d?.open) d.close();
  }, [onizleme]);
  /** Önizlemeyi kapatır; görselin geçici adresi bırakılır. */
  const onizlemeKapat = () =>
    setOnizleme((o) => {
      if (o?.tur === 'gorsel') URL.revokeObjectURL(o.adres);
      return null;
    });
  useEffect(() => {
    const d = silPenceresi.current;
    if (silinecek && d && !d.open) d.showModal();
    if (!silinecek && d?.open) d.close();
  }, [silinecek]);

  const islem = async (is: () => Promise<unknown>) => {
    setHata(null);
    setBilgi(null);
    try {
      await is();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    yukle();
  };

  /** Dosyaları sırayla ekler; birinin hatası diğerlerini durdurmaz. */
  const ekle = async (secilen: File[]) => {
    if (!secilen.length) return;
    setHata(null);
    setBilgi(null);
    setYukleniyor(true);
    const hatalar: string[] = [];
    let eklenen = 0;
    for (const f of secilen) {
      try {
        await dosyaEkle(projeId, { ad: f.name, mime: f.type, veri: await f.arrayBuffer() });
        eklenen++;
      } catch (h) {
        hatalar.push(hataCevir(h).message);
      }
    }
    setYukleniyor(false);
    if (hatalar.length) setHata(hatalar.join(' '));
    else setBilgi(eklenen === 1 ? 'Dosya eklendi.' : `${eklenen} dosya eklendi.`);
    yukle();
  };

  const birak = (o: DragEvent) => {
    o.preventDefault();
    setSurukle(false);
    void ekle(Array.from(o.dataTransfer.files));
  };

  const indir = async (d: Dosya) => {
    setHata(null);
    try {
      const veri = await dosyaBaytlari(d.sha256);
      const adres = URL.createObjectURL(new Blob([veri], { type: d.mime || 'application/octet-stream' }));
      const a = document.createElement('a');
      a.href = adres;
      a.download = d.ad;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(adres), 10_000);
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  const onizle = async (d: Dosya) => {
    setHata(null);
    const tur = dosyaTuru(d);
    if (tur === 'diger') {
      setOnizleme({ dosya: d, tur });
      return;
    }
    try {
      const veri = await dosyaBaytlari(d.sha256);
      if (tur === 'gorsel') {
        setOnizleme({ dosya: d, tur, adres: URL.createObjectURL(new Blob([veri], { type: d.mime })) });
      } else {
        setOnizleme({ dosya: d, tur, ...onizlemeMetni(veri) });
      }
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  const silmeyeHazirla = async (d: Dosya) => {
    try {
      setSilinecek({ dosya: d, ortak: await ayniIcerikSayisi(d) });
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  const gorunen = dosyalar ? dosyaSuz(dosyalar, arama, filtre) : [];
  const sayilar = dosyalar ? dosyaSayilari(dosyalar) : null;
  const toplam = dosyalar ? dosyalar.filter((d) => !d.copte).reduce((t, d) => t + d.boyut, 0) : 0;

  return (
    <section
      className={`projeler dosyalar${surukle ? ' surukleniyor' : ''}`}
      aria-label="Dosyalar"
      onDragOver={(o) => {
        if (!o.dataTransfer.types.includes('Files')) return;
        o.preventDefault();
        setSurukle(true);
      }}
      onDragLeave={(o) => {
        if (o.currentTarget === o.target) setSurukle(false);
      }}
      onDrop={birak}
    >
      <div className="arac-satiri">
        <input
          className="arama"
          type="search"
          placeholder="Dosyalarda ara (ad, tür)"
          aria-label="Dosyalarda ara"
          value={arama}
          onChange={(o) => setArama(o.target.value)}
        />
        <button type="button" className="ana-eylem" disabled={yukleniyor} onClick={() => secici.current?.click()}>
          {yukleniyor ? 'Ekleniyor…' : '+ Dosya ekle'}
        </button>
        <input
          ref={secici}
          type="file"
          multiple
          hidden
          aria-label="Eklenecek dosyalar"
          onChange={(o) => {
            const secilen = Array.from(o.target.files ?? []);
            o.target.value = '';
            void ekle(secilen);
          }}
        />
      </div>
      <div className="filtreler kaydirmali" role="group" aria-label="Gösterilen dosyalar">
        {FILTRELER.map((f) => (
          <button
            key={f.deger}
            type="button"
            className="filtre"
            aria-pressed={filtre === f.deger}
            onClick={() => setFiltre(f.deger)}
          >
            {f.ad}
            {sayilar && sayilar[f.deger] > 0 && <span className="sayi"> {sayilar[f.deger]}</span>}
          </button>
        ))}
        {toplam > 0 && <span className="ipucu dosya-toplam">Toplam {boyutMetni(toplam)}</span>}
      </div>

      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="dosya">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}
      {bilgi && (
        <div className="uyari-seridi bilgi" role="status" data-uyari="dosya-bilgi">
          <span>{bilgi}</span>
          <button type="button" onClick={() => setBilgi(null)}>
            Tamam
          </button>
        </div>
      )}

      {dosyalar && gorunen.length === 0 && (
        <div className="bos-durum">
          {arama ? (
            <p>“{arama}” ile eşleşen dosya yok.</p>
          ) : filtre === 'cop' ? (
            <p>Çöp boş.</p>
          ) : filtre !== 'tumu' ? (
            <p>Bu türde dosya yok.</p>
          ) : (
            <>
              <p>
                <strong>Henüz</strong> dosya yok.
              </p>
              <p>Ekran görüntüsü, belge ya da kod dosyasını buraya sürükle ya da “Dosya ekle” ile seç. Tek dosya en çok 25 MiB.</p>
            </>
          )}
        </div>
      )}

      <ul className="karar-listesi">
        {gorunen.map((d) => {
          const tur = dosyaTuru(d);
          return (
            <li key={d.id} className="proje-kart dosya-kart" data-dosya-id={d.id} data-sha256={d.sha256}>
              <div className="proje-ust">
                <h2>{d.ad}</h2>
                <span className={`rozet dosya-${tur}`}>{TUR_ADI[tur]}</span>
              </div>
              <p className="proje-tarih">
                {boyutMetni(d.boyut)} · {tarihYaz(d.olusturma)}
                {d.mime && <> · {d.mime}</>}
              </p>
              <div className="proje-eylemler">
                {d.copte ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void islem(() => guncelle('dosyalar', d.id, d.rev, { copte: false }))}
                    >
                      Geri al
                    </button>
                    <button type="button" className="tehlike" onClick={() => void silmeyeHazirla(d)}>
                      Kalıcı sil…
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => void onizle(d)}>
                      Önizle
                    </button>
                    <button type="button" onClick={() => void indir(d)}>
                      İndir
                    </button>
                    <button
                      type="button"
                      onClick={() => void islem(() => guncelle('dosyalar', d.id, d.rev, { copte: true }))}
                    >
                      Çöpe at
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <dialog
        ref={onizlemePenceresi}
        className="pencere-kutu genis"
        onClose={onizlemeKapat}
        aria-labelledby="dosya-onizleme-baslik"
      >
        {onizleme && (
          <div>
            <h2 id="dosya-onizleme-baslik" className="dosya-onizleme-baslik">
              {onizleme.dosya.ad}
            </h2>
            {onizleme.tur === 'gorsel' && (
              <img className="dosya-onizleme-gorsel" src={onizleme.adres} alt={onizleme.dosya.ad} />
            )}
            {onizleme.tur === 'metin' && (
              <>
                <pre className="prompt-govde dosya-onizleme-metin" data-onizleme="metin">
                  {onizleme.metin}
                </pre>
                <p className="ipucu">
                  Düz metin olarak gösteriliyor; kod çalıştırılmaz.
                  {onizleme.kesildi && ' Yalnız ilk 256 KB gösteriliyor.'}
                </p>
              </>
            )}
            {onizleme.tur === 'diger' && <p>Bu dosya türü önizlenemez. İndirip bilgisayarındaki uygulamayla aç.</p>}
            <div className="kutu-eylemler">
              <button type="button" onClick={() => void indir(onizleme.dosya)}>
                İndir
              </button>
              <button type="button" className="ana-eylem" autoFocus onClick={onizlemeKapat}>
                Kapat
              </button>
            </div>
          </div>
        )}
      </dialog>

      <dialog
        ref={silPenceresi}
        className="pencere-kutu"
        onClose={() => setSilinecek(null)}
        aria-labelledby="dosya-sil-baslik"
      >
        {silinecek && (
          <div>
            <h2 id="dosya-sil-baslik">
              Kalıcı <span className="ince">silinsin mi?</span>
            </h2>
            <p>
              <strong>{silinecek.dosya.ad}</strong> kalıcı olarak silinecek. Bu geri alınamaz.
            </p>
            <p className="ipucu" data-etki={silinecek.ortak}>
              {silinecek.ortak > 0
                ? `Aynı içerik ${silinecek.ortak} başka dosya kaydında da var; içerik onlar için korunur.`
                : `İçeriği (${boyutMetni(silinecek.dosya.boyut)}) de silinir ve yer açılır.`}
            </p>
            <div className="kutu-eylemler">
              <button type="button" autoFocus onClick={() => setSilinecek(null)}>
                Vazgeç
              </button>
              <button
                type="button"
                className="tehlike dolu"
                onClick={() => {
                  const { dosya } = silinecek;
                  setSilinecek(null);
                  void islem(() => dosyaKaliciSil(dosya.id, dosya.rev));
                }}
              >
                Kalıcı olarak sil
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
