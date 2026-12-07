// Tahtada seçili düğümün bağlı notu için yan panel (MindMup "Notlar" paneli benzeri).
// Not Markdown olarak gösterilir ve tahtadan çıkmadan düzenlenir; kayıt Notlar bölümüyle aynıdır
// (guncelle + rev çakışma denetimi). Düzenleme sürerken seçim değişse de düzenlenen not ekranda kalır.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { guncelle, oku } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Not } from '../cekirdek/sema';
import { Markdown } from '../notlar/Markdown';
import { tahtaTuslariniDurdur, TAHTAYA_EKLI } from './DrawnixTahta';

type Ozellikler = {
  projeId: string;
  /** Seçili düğümün bağlı notu. */
  notId: string;
  onKapat: () => void;
  /** Not kaydedilince (şeritteki başlık yenilensin diye). */
  onKaydedildi?: () => void;
};

type Taslak = { kayit: Not; baslik: string; govde: string };

export function NotPaneli({ projeId, notId, onKapat, onKaydedildi }: Ozellikler) {
  const [not, setNot] = useState<Not | null | undefined>(undefined);
  const [taslak, setTaslak] = useState<Taslak | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const kap = useRef<HTMLElement>(null);
  const gosterilen = taslak?.kayit.id ?? notId;

  const yukle = useCallback((id: string) => {
    oku('notlar', id)
      .then((n) => setNot(n ?? null))
      .catch((h) => setHata(hataCevir(h).message));
  }, []);

  useEffect(() => {
    if (taslak) return;
    setNot(undefined);
    setHata(null);
    yukle(notId);
  }, [notId, taslak, yukle]);

  useEffect(() => {
    const tus = (o: KeyboardEvent) => {
      if (o.key === 'Escape' && !taslak && kap.current?.contains(document.activeElement)) onKapat();
    };
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  }, [onKapat, taslak]);

  const duzenle = () => {
    if (!not) return;
    setHata(null);
    setTaslak({ kayit: not, baslik: not.baslik, govde: not.govde });
  };

  const kaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!taslak) return;
    const baslik = taslak.baslik.trim();
    if (!baslik) {
      setHata('Başlık boş olamaz.');
      return;
    }
    try {
      const yeni = await guncelle('notlar', taslak.kayit.id, taslak.kayit.rev, { baslik, govde: taslak.govde });
      setTaslak(null);
      if (yeni.id === notId) setNot(yeni);
      onKaydedildi?.();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  return (
    <section
      ref={kap}
      className={`yan-panel not-paneli ${TAHTAYA_EKLI}`}
      aria-label="Düğümün notu"
      data-not-paneli={gosterilen}
      onKeyDown={tahtaTuslariniDurdur}
    >
      <header>
        <h2>
          Not <span className="ince">paneli</span>
        </h2>
        <button type="button" className="kapat" onClick={onKapat} aria-label="Not panelini kapat">
          ×
        </button>
      </header>

      {taslak ? (
        <form className="not-paneli-form" onSubmit={(o) => void kaydet(o)}>
          <label>
            Başlık
            <input value={taslak.baslik} onChange={(o) => setTaslak({ ...taslak, baslik: o.target.value })} maxLength={200} />
          </label>
          <label>
            Metin <span className="ipucu">Markdown</span>
            <textarea
              value={taslak.govde}
              rows={10}
              onChange={(o) => setTaslak({ ...taslak, govde: o.target.value })}
              autoFocus
            />
          </label>
          {hata && (
            <p className="form-hatasi" role="alert">
              {hata}
            </p>
          )}
          <div className="kutu-eylemler">
            <button type="button" onClick={() => setTaslak(null)}>
              Vazgeç
            </button>
            <button type="submit" className="ana-eylem">
              Kaydet
            </button>
          </div>
        </form>
      ) : not ? (
        <>
          <h3 className="not-paneli-baslik">
            {not.baslik}
            {not.copte && <span className="ince"> (çöpte)</span>}
          </h3>
          <div className="not-paneli-govde">
            {not.govde.trim() ? <Markdown metin={not.govde} /> : <p className="ipucu">Not metni boş.</p>}
          </div>
          {hata && (
            <p className="form-hatasi" role="alert">
              {hata}
            </p>
          )}
          <div className="kutu-eylemler">
            <a className="dugme" href={`#/p/${projeId}/notlar/${not.id}`}>
              Notlarda aç
            </a>
            <button type="button" className="ana-eylem" onClick={duzenle}>
              Düzenle
            </button>
          </div>
        </>
      ) : not === null ? (
        <p className="ipucu">Bağlı not bulunamadı; kalıcı silinmiş olabilir.</p>
      ) : (
        <p className="ipucu">{hata ?? 'Yükleniyor…'}</p>
      )}
    </section>
  );
}
