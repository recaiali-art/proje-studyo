// Tahtada seçili öğeyi nota bağlama (F4-T06): alttaki şerit ve not seçici pencere.
// Bağ öğenin kendisinde durur (liste.ts NOT_ALANI); burada yalnız gösterilir ve değiştirilir.
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ekle, listele } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Not } from '../cekirdek/sema';
import { notSuz } from '../notlar/liste';
import { tahtaTuslariniDurdur, TAHTAYA_EKLI, type SeciliOge, type TahtaKomutlari } from './DrawnixTahta';

type Ozellikler = {
  projeId: string;
  secili: SeciliOge | null;
  komut: RefObject<TahtaKomutlari | null>;
  /** Şeridin sonuna eklenen düğmeler (ör. zihin haritasında "Dal biçimi"). */
  ek?: ReactNode;
  /** Değişince not listesi yeniden okunur (yan panelde not düzenlenince). */
  yenile?: number;
  notPaneliAcik?: boolean;
  /** Bağlı notu yan panelde göster/gizle. */
  onNotPaneli?: () => void;
};

const GOSTERILEN = 50;

export function NotBagi({ projeId, secili, komut, ek, yenile, notPaneliAcik, onNotPaneli }: Ozellikler) {
  const [notlar, setNotlar] = useState<Not[] | null>(null);
  // Pencere açılırken seçili öğe saklanır; pencere açıkken seçim değişse de o öğeye bağlanır.
  const [hedef, setHedef] = useState<SeciliOge | null>(null);
  const [arama, setArama] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const pencere = useRef<HTMLDialogElement>(null);

  const yukle = useCallback(() => {
    listele('notlar', projeId)
      .then(setNotlar)
      .catch((h) => setHata(hataCevir(h).message));
  }, [projeId]);

  // Bağlı notun başlığı için: bağ değişince ya da listede olmayan bir nota bağlıysa yeniden oku.
  const notId = secili?.notId ?? null;
  const denenen = useRef<string | null>(null);
  useEffect(() => {
    if (!notId || notlar?.some((n) => n.id === notId) || denenen.current === notId) return;
    denenen.current = notId;
    yukle();
  }, [notId, notlar, yukle]);

  // Yan panelde kaydedilen notun başlığı şeritte de güncellensin.
  useEffect(() => {
    if (yenile) yukle();
  }, [yenile, yukle]);

  useEffect(() => {
    const d = pencere.current;
    if (hedef && d && !d.open) d.showModal();
    if (!hedef && d?.open) d.close();
  }, [hedef]);

  const ac = () => {
    if (!secili) return;
    setHata(null);
    setArama('');
    setHedef(secili);
    yukle();
  };

  const bagla = (ogeId: string, id: string | null) => {
    if (!komut.current?.notBagla(ogeId, id)) {
      setHata('Öğe tahtada bulunamadı; silinmiş olabilir.');
      return false;
    }
    return true;
  };

  const sec = (n: Not) => {
    if (hedef && bagla(hedef.id, n.id)) setHedef(null);
  };

  const yeniNot = async () => {
    if (!hedef) return;
    const baslik = (arama.trim() || hedef.metin || 'Tahtadan not').slice(0, 200);
    try {
      const n = await ekle('notlar', { projeId, tur: 'not', baslik, govde: '', etiketler: [] });
      setNotlar((l) => [n, ...(l ?? [])]);
      if (bagla(hedef.id, n.id)) setHedef(null);
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  const bagliNot = notId ? notlar?.find((n) => n.id === notId) : undefined;
  const liste = notlar ? notSuz(notlar, arama, 'tumu') : [];

  return (
    <>
      {secili && (
        <div className={`not-bagi ${TAHTAYA_EKLI}`} role="group" aria-label="Seçili öğenin notu" onKeyDown={tahtaTuslariniDurdur}
          data-not-bagi={notId ?? ''}>
          {notId ? (
            <>
              <span className="not-bagi-metin">
                {bagliNot ? (
                  <>
                    Not: <strong>{bagliNot.baslik}</strong>
                    {bagliNot.copte && <span className="ince"> (çöpte)</span>}
                  </>
                ) : notlar ? (
                  <span className="ince">Bağlı not bulunamadı; kalıcı silinmiş olabilir.</span>
                ) : (
                  '…'
                )}
              </span>
              {bagliNot && onNotPaneli && (
                <button type="button" aria-expanded={!!notPaneliAcik} onClick={onNotPaneli}>
                  Notu göster
                </button>
              )}
              {bagliNot && (
                <a className="dugme" href={`#/p/${projeId}/notlar/${notId}`}>
                  Notu aç
                </a>
              )}
              <button type="button" onClick={() => bagla(secili.id, null)}>
                Bağı kaldır
              </button>
            </>
          ) : (
            <button type="button" onClick={ac}>
              Nota bağla…
            </button>
          )}
          {ek}
        </div>
      )}
      {hata && !hedef && (
        <div className="uyari-seridi not-bagi-uyari" role="alert" data-uyari="not-bagi">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      <dialog ref={pencere} className={`pencere-kutu ${TAHTAYA_EKLI}`} onKeyDown={tahtaTuslariniDurdur} onClose={() => setHedef(null)} aria-labelledby="not-bagi-baslik">
        {hedef && (
          <div className="not-secici">
            <h2 id="not-bagi-baslik">
              Nota <span className="ince">bağla</span>
            </h2>
            {hedef.metin && <p className="ipucu">Öğe: “{hedef.metin}”</p>}
            <input
              type="search"
              className="arama"
              placeholder="Not ya da fikir ara"
              aria-label="Not ya da fikir ara"
              value={arama}
              onChange={(o) => setArama(o.target.value)}
              autoFocus
            />
            <ul className="not-secici-liste">
              <li>
                <button type="button" className="yeni" onClick={() => void yeniNot()}>
                  + Yeni not: “{(arama.trim() || hedef.metin || 'Tahtadan not').slice(0, 80)}”
                </button>
              </li>
              {liste.slice(0, GOSTERILEN).map((n) => (
                <li key={n.id}>
                  <button type="button" data-not-id={n.id} onClick={() => sec(n)}>
                    <strong>{n.baslik}</strong>
                    <span className="ince"> · {n.tur === 'fikir' ? 'Fikir' : 'Not'}</span>
                  </button>
                </li>
              ))}
            </ul>
            {notlar && liste.length > GOSTERILEN && (
              <p className="ipucu">İlk {GOSTERILEN} kayıt gösteriliyor; aramayı daralt.</p>
            )}
            {hata && (
              <p className="form-hatasi" role="alert">
                {hata}
              </p>
            )}
            <div className="kutu-eylemler">
              <button type="button" onClick={() => setHedef(null)}>
                Vazgeç
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
