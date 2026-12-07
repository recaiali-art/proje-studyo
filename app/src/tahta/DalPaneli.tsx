// Zihin haritası düğümü seçiliyken açılan dal biçimi ve düzen paneli.
// Drawnix'e dokunmaz (K-004): değişiklikler TahtaKomutlari üzerinden Plait'e yazılır.
import { useEffect, useRef, type RefObject } from 'react';
import { tahtaTuslariniDurdur, TAHTAYA_EKLI, type SeciliOge, type TahtaKomutlari } from './DrawnixTahta';
import {
  belirtecRengi,
  CIZGI_DESENLERI,
  DAL_KALINLIKLARI,
  DAL_RENKLERI,
  DAL_SEKILLERI,
  DUZENLER,
  type DalAyari,
  type Duzen,
} from './dal';

type Ozellikler = {
  secili: SeciliOge & { dal: NonNullable<SeciliOge['dal']> };
  komut: RefObject<TahtaKomutlari | null>;
  onKapat: () => void;
};

export function DalPaneli({ secili, komut, onKapat }: Ozellikler) {
  const { dal } = secili;
  const kap = useRef<HTMLElement>(null);
  const renkler = DAL_RENKLERI.map((r) => ({ ...r, deger: belirtecRengi(r.degisken, kap.current ?? undefined) }));

  useEffect(() => {
    const tus = (o: KeyboardEvent) => {
      if (o.key === 'Escape' && kap.current?.contains(document.activeElement)) onKapat();
    };
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  }, [onKapat]);

  const yaz = (ayar: DalAyari) => komut.current?.dalBicimi(secili.id, ayar);
  const duzenle = (d: Duzen) => komut.current?.duzen(secili.id, d);
  const kapsam = dal.kok ? 'bütün haritaya' : 'bu dala ve alt dallarına';

  return (
    <section
      ref={kap}
      className={`dal-paneli ${TAHTAYA_EKLI}`}
      aria-label="Dal biçimi"
      data-dal-paneli=""
      onKeyDown={tahtaTuslariniDurdur}
    >
      <header>
        <h2>
          Dal <span className="ince">biçimi</span>
        </h2>
        <button type="button" className="kapat" onClick={onKapat} aria-label="Dal biçimini kapat">
          ×
        </button>
      </header>
      <p className="ipucu">Ayarlar {kapsam} uygulanır.</p>

      <div className="dal-satiri" role="group" aria-label="Dal rengi">
        <span className="dal-etiket">Renk</span>
        <button type="button" aria-pressed={dal.renk === null} onClick={() => yaz({ renk: null })}>
          Otomatik
        </button>
        {renkler.map((r) =>
          r.deger ? (
            <button
              key={r.degisken}
              type="button"
              className="renk"
              aria-label={r.ad}
              title={r.ad}
              aria-pressed={dal.renk === r.deger}
              data-renk={r.deger}
              style={{ background: `var(${r.degisken})` }}
              onClick={() => yaz({ renk: r.deger })}
            />
          ) : null
        )}
      </div>

      <div className="dal-satiri" role="group" aria-label="Dal kalınlığı">
        <span className="dal-etiket">Kalınlık</span>
        {DAL_KALINLIKLARI.map((k) => (
          <button
            key={k.deger}
            type="button"
            aria-pressed={(dal.kalinlik ?? 2) === k.deger}
            onClick={() => yaz({ kalinlik: k.deger })}
          >
            {k.ad}
          </button>
        ))}
      </div>

      <div className="dal-satiri" role="group" aria-label="Dal şekli">
        <span className="dal-etiket">Şekil</span>
        {DAL_SEKILLERI.map((s) => (
          <button key={s.deger} type="button" aria-pressed={dal.sekil === s.deger} onClick={() => yaz({ sekil: s.deger })}>
            {s.ad}
          </button>
        ))}
      </div>

      <div className="dal-satiri" role="group" aria-label="Çizgi deseni">
        <span className="dal-etiket">Çizgi</span>
        {CIZGI_DESENLERI.map((c) => (
          <button key={c.deger} type="button" aria-pressed={dal.cizgi === c.deger} onClick={() => yaz({ cizgi: c.deger })}>
            {c.ad}
          </button>
        ))}
      </div>

      <div className="dal-satiri" role="group" aria-label="Harita düzeni">
        <span className="dal-etiket">Düzen</span>
        {DUZENLER.map((d) => (
          <button key={d.deger} type="button" aria-pressed={dal.duzen === d.deger} onClick={() => duzenle(d.deger)}>
            {d.ad}
          </button>
        ))}
      </div>
      <p className="ipucu">Düzen bütün haritaya uygulanır. Çizgi deseni düğümün kenarlığını da değiştirir.</p>
    </section>
  );
}
