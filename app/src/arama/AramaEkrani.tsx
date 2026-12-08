// Tüm projelerde ortak arama (U02). Adres: #/ara ya da #/ara/<sorgu>.
// Projeler, tahtalar (ad ve öğe yazıları), notlar, kararlar, görevler, promptlar,
// yöntemler, sürümler ve dosya adları bir kez yüklenir, arama bellekte yapılır.
// Ağ isteği yok (K-007); renkler belirteçlerden (K-008).
import { useEffect, useMemo, useRef, useState } from 'react';
import { listele, tumKayitlar } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import { gunYaz } from '../tarih';
import { aramayiAktar } from './aktarim';
import {
  FILTRE_ADI,
  TUR_ETIKETI,
  TUR_SIRASI,
  ara,
  dizinKur,
  kelimeler,
  parcaAl,
  turSayilari,
  vurgula,
  yeterliMi,
  type AramaTuru,
  type Girdi,
} from './liste';

const SAYFA = 100;

function Vurgulu({ metin, k }: { metin: string; k: string[] }) {
  return (
    <>
      {vurgula(metin, k).map((d, i) => (d.vurgu ? <mark key={i}>{d.metin}</mark> : <span key={i}>{d.metin}</span>))}
    </>
  );
}

async function veriYukle() {
  const [projeler, diger] = await Promise.all([
    listele('projeler'),
    tumKayitlar(['panolar', 'notlar', 'kararlar', 'gorevler', 'promptlar', 'yontemler', 'surumler', 'dosyalar']),
  ]);
  return dizinKur({ projeler, ...diger });
}

export function AramaEkrani({ ilkSorgu }: { ilkSorgu: string }) {
  const [dizin, setDizin] = useState<Girdi[] | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [sorgu, setSorgu] = useState(ilkSorgu);
  const [filtre, setFiltre] = useState<AramaTuru | 'tumu'>('tumu');
  const [sinir, setSinir] = useState(SAYFA);
  const kutu = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let iptal = false;
    veriYukle()
      .then((d) => !iptal && setDizin(d))
      .catch((h) => !iptal && setHata(hataCevir(h).message));
    kutu.current?.focus();
    return () => {
      iptal = true;
    };
  }, []);

  // Sorgu adreste durur: sonuçtan bölüme gidip geri dönünce arama kaybolmaz.
  useEffect(() => {
    const adres = sorgu ? `#/ara/${encodeURIComponent(sorgu)}` : '#/ara';
    if (window.location.hash !== adres) history.replaceState(null, '', adres);
    setSinir(SAYFA);
  }, [sorgu]);

  const k = useMemo(() => kelimeler(sorgu), [sorgu]);
  const sonuclar = useMemo(() => (dizin && yeterliMi(sorgu) ? ara(dizin, sorgu) : []), [dizin, sorgu]);
  const sayilar = useMemo(() => turSayilari(sonuclar), [sonuclar]);
  const etkinFiltre = filtre !== 'tumu' && sayilar[filtre] === 0 ? 'tumu' : filtre;
  const gorunen = etkinFiltre === 'tumu' ? sonuclar : sonuclar.filter((g) => g.tur === etkinFiltre);

  return (
    <section className="projeler arama-ekrani" aria-label="Ortak arama">
      <div className="arac-satiri">
        <input
          ref={kutu}
          className="arama"
          type="search"
          placeholder="Tüm projelerde ara: not, karar, görev, prompt, dosya adı…"
          aria-label="Tüm projelerde ara"
          value={sorgu}
          onChange={(o) => setSorgu(o.target.value)}
        />
      </div>

      {yeterliMi(sorgu) && sonuclar.length > 0 && (
        <div className="filtreler kaydirmali" role="group" aria-label="Sonuç türü">
          <button type="button" className="filtre" aria-pressed={etkinFiltre === 'tumu'} onClick={() => setFiltre('tumu')}>
            Tümü <span className="sayi">{sonuclar.length}</span>
          </button>
          {TUR_SIRASI.filter((t) => sayilar[t] > 0).map((t) => (
            <button key={t} type="button" className="filtre" aria-pressed={etkinFiltre === t} onClick={() => setFiltre(t)}>
              {FILTRE_ADI[t]} <span className="sayi">{sayilar[t]}</span>
            </button>
          ))}
        </div>
      )}

      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="arama">
          <span>{hata}</span>
        </div>
      )}

      <p className="arama-durumu" role="status">
        {!dizin
          ? hata
            ? ''
            : 'Kayıtlar yükleniyor…'
          : !yeterliMi(sorgu)
            ? ''
            : sonuclar.length
              ? `${sonuclar.length} sonuç`
              : ''}
      </p>

      {dizin && !yeterliMi(sorgu) && (
        <div className="bos-durum">
          <p>
            <strong>Bütün projelerde</strong> birlikte ara.
          </p>
          <p>
            Proje adları, tahta yazıları, notlar, kararlar (K-3 gibi), görevler, promptlar, yöntemler, sürümler ve dosya
            adları taranır. Çöptekiler ve arşivdeki projeler aranmaz. En az iki harf yaz.
          </p>
        </div>
      )}
      {dizin && yeterliMi(sorgu) && sonuclar.length === 0 && (
        <div className="bos-durum">
          <p>“{sorgu.trim()}” ile eşleşen kayıt yok.</p>
        </div>
      )}

      <ul className="arama-sonuclari">
        {gorunen.slice(0, sinir).map((g) => (
          <li key={`${g.tur}:${g.id}`} className="proje-kart arama-kart" data-tur={g.tur}>
            <a
              className="arama-baglanti"
              href={g.adres}
              onClick={() => g.aktar && aramayiAktar(g.adres, sorgu)}
            >
              <span className="arama-ust">
                <span className={`rozet arama-tur tur-${g.tur}`}>{TUR_ETIKETI[g.tur]}</span>
                <span className="arama-proje">
                  {g.projeAdi}
                  {g.yer && ` · ${g.yer}`}
                </span>
                <span className="arama-tarih">{gunYaz(g.zaman)}</span>
              </span>
              <span className="arama-baslik">
                <Vurgulu metin={g.baslik} k={k} />
              </span>
              {g.govde.trim() && (
                <span className="arama-parca">
                  <Vurgulu metin={parcaAl(g.govde, k)} k={k} />
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
      {gorunen.length > sinir && (
        <button type="button" className="filtre arama-daha" onClick={() => setSinir((s) => s + SAYFA)}>
          Daha fazla göster ({gorunen.length - sinir} kaldı)
        </button>
      )}
    </section>
  );
}
