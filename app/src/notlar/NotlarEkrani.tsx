// Fikir ve notlar (F5): projenin fikir havuzu ve notları.
// Ekle, düzenle, ara, Fikir/Not filtresi; silme önce çöpe, çöpten geri al ya da kalıcı sil.
// Metin düz yazı olarak saklanır, kartta ve formdaki önizlemede Markdown olarak biçimlenir (markdown.ts; HTML çalışmaz).
// Tahtada bir öğeye bağlı notun kartında "Tahtada" bağlantısı çıkar (F4-T06); #/p/<proje>/notlar/<not> notu açar.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ekle, guncelle, kaliciSil, listele } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Not, NotTuru } from '../cekirdek/sema';
import { etiketCoz } from '../projeler/liste';
import { notSayilari, notSuz, type NotFiltresi } from './liste';
import { notBaglari, type NotBagi } from '../tahta/liste';
import { Markdown } from './Markdown';

const FILTRELER: { deger: NotFiltresi; ad: string }[] = [
  { deger: 'tumu', ad: 'Tümü' },
  { deger: 'fikir', ad: 'Fikirler' },
  { deger: 'not', ad: 'Notlar' },
  { deger: 'cop', ad: 'Çöp' },
];

const TUR_ADI: Record<NotTuru, string> = { fikir: 'Fikir', not: 'Not' };

const zamanYaz = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

type Form = { kayit: Not | null; tur: NotTuru; baslik: string; govde: string; etiketler: string; onizleme: boolean };

export function NotlarEkrani({ projeId, notId }: { projeId: string; notId?: string }) {
  const [notlar, setNotlar] = useState<Not[] | null>(null);
  const [baglar, setBaglar] = useState<Map<string, NotBagi[]>>(new Map());
  const [vurgulu, setVurgulu] = useState<string | null>(null);
  const acilan = useRef<string | null>(null);
  const [arama, setArama] = useState('');
  const [filtre, setFiltre] = useState<NotFiltresi>('tumu');
  const [hata, setHata] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formHatasi, setFormHatasi] = useState<string | null>(null);
  const [silinecek, setSilinecek] = useState<Not | null>(null);
  const formPenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);

  const yukle = useCallback(() => {
    listele('notlar', projeId)
      .then(setNotlar)
      .catch((h) => setHata(hataCevir(h).message));
    listele('panolar', projeId)
      .then((p) => setBaglar(notBaglari(p)))
      .catch(() => undefined);
  }, [projeId]);
  useEffect(yukle, [yukle]);

  // Adresle gelinen notu (ör. tahtadaki "Notu aç") bir kez aç ve kartını göster.
  useEffect(() => {
    if (!notId || !notlar || acilan.current === notId) return;
    acilan.current = notId;
    const n = notlar.find((k) => k.id === notId);
    if (!n) {
      setHata('Not bulunamadı; kalıcı silinmiş olabilir.');
      return;
    }
    setArama('');
    setVurgulu(n.id);
    if (n.copte) setFiltre('cop');
    else {
      setFiltre('tumu');
      formAc(n);
    }
    window.setTimeout(() => document.querySelector(`[data-not-id="${n.id}"]`)?.scrollIntoView({ block: 'center' }), 0);
  }, [notId, notlar]);

  useEffect(() => {
    const d = formPenceresi.current;
    if (form && d && !d.open) d.showModal();
    if (!form && d?.open) d.close();
  }, [form]);
  useEffect(() => {
    const d = silPenceresi.current;
    if (silinecek && d && !d.open) d.showModal();
    if (!silinecek && d?.open) d.close();
  }, [silinecek]);

  const islem = async (is: () => Promise<unknown>) => {
    setHata(null);
    try {
      await is();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    yukle();
  };

  const formAc = (kayit: Not | null, tur: NotTuru = 'fikir') => {
    setFormHatasi(null);
    setForm({
      kayit,
      tur: kayit?.tur ?? tur,
      baslik: kayit?.baslik ?? '',
      govde: kayit?.govde ?? '',
      etiketler: kayit?.etiketler.join(', ') ?? '',
      onizleme: false,
    });
  };

  const formKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!form) return;
    const alanlar = {
      tur: form.tur,
      baslik: form.baslik.trim(),
      govde: form.govde,
      etiketler: etiketCoz(form.etiketler),
    };
    try {
      if (form.kayit) await guncelle('notlar', form.kayit.id, form.kayit.rev, alanlar);
      else await ekle('notlar', { projeId, ...alanlar });
      setForm(null);
      yukle();
    } catch (h) {
      setFormHatasi(hataCevir(h).message);
    }
  };

  const gorunen = notlar ? notSuz(notlar, arama, filtre) : [];
  const sayilar = notlar ? notSayilari(notlar) : null;

  return (
    <section className="projeler notlar" aria-label="Fikir ve notlar">
      <div className="arac-satiri">
        <input
          className="arama"
          type="search"
          placeholder="Fikir ve notlarda ara (başlık, metin, etiket)"
          aria-label="Fikir ve notlarda ara"
          value={arama}
          onChange={(o) => setArama(o.target.value)}
        />
        <div className="filtreler" role="group" aria-label="Gösterilen kayıtlar">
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
        </div>
        <button type="button" className="ana-eylem" onClick={() => formAc(null, filtre === 'not' ? 'not' : 'fikir')}>
          + Yeni {filtre === 'not' ? 'not' : 'fikir'}
        </button>
      </div>

      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="not">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      {notlar && gorunen.length === 0 && (
        <div className="bos-durum">
          {arama ? (
            <p>“{arama}” ile eşleşen kayıt yok.</p>
          ) : filtre === 'cop' ? (
            <p>Çöp boş.</p>
          ) : (
            <>
              <p>
                <strong>Henüz</strong> {filtre === 'not' ? 'not' : filtre === 'fikir' ? 'fikir' : 'fikir ya da not'} yok.
              </p>
              <p>Aklına geleni hemen yaz; sonra düzenler, etiketler, nota çevirirsin.</p>
            </>
          )}
        </div>
      )}

      <ul className="proje-listesi not-listesi">
        {gorunen.map((n) => (
          <li key={n.id} className={`proje-kart not-kart${vurgulu === n.id ? ' vurgulu' : ''}`} data-not-id={n.id}>
            <div className="proje-ust">
              <h2>{n.baslik}</h2>
              <span className={`rozet tur-${n.tur}`}>{TUR_ADI[n.tur]}</span>
            </div>
            {n.govde && <Markdown metin={n.govde} className="not-govde" />}
            {n.etiketler.length > 0 && (
              <ul className="etiketler" aria-label="Etiketler">
                {n.etiketler.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            {baglar.get(n.id) && (
              <ul className="not-tahtada" aria-label="Tahtada">
                {baglar.get(n.id)!.slice(0, 3).map((b) => (
                  <li key={b.panoId + b.ogeId}>
                    <a href={`#/p/${projeId}/t/${b.panoId}/o/${b.ogeId}`}>
                      Tahtada: {b.panoAd}
                      {b.ogeMetni && <span className="ince"> · {b.ogeMetni.slice(0, 60)}</span>}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <p className="proje-tarih">{zamanYaz(n.guncelleme)}</p>
            <div className="proje-eylemler">
              {n.copte ? (
                <>
                  <button
                    type="button"
                    onClick={() => void islem(() => guncelle('notlar', n.id, n.rev, { copte: false }))}
                  >
                    Geri al
                  </button>
                  <button type="button" className="tehlike" onClick={() => setSilinecek(n)}>
                    Kalıcı sil…
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => formAc(n)}>
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => void islem(() => guncelle('notlar', n.id, n.rev, { copte: true }))}
                  >
                    Çöpe at
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <dialog
        ref={formPenceresi}
        className="pencere-kutu genis"
        onClose={() => setForm(null)}
        aria-labelledby="not-form-baslik"
      >
        {form && (
          <form onSubmit={(o) => void formKaydet(o)}>
            <h2 id="not-form-baslik">
              {form.kayit ? (form.tur === 'fikir' ? 'Fikri' : 'Notu') : 'Yeni'}{' '}
              <span className="ince">{form.kayit ? 'düzenle' : TUR_ADI[form.tur].toLocaleLowerCase('tr-TR')}</span>
            </h2>
            <div className="filtreler" role="radiogroup" aria-label="Tür">
              {(['fikir', 'not'] as NotTuru[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  className="filtre"
                  aria-checked={form.tur === t}
                  onClick={() => setForm({ ...form, tur: t })}
                >
                  {TUR_ADI[t]}
                </button>
              ))}
            </div>
            <label>
              Başlık
              <input
                required
                maxLength={200}
                value={form.baslik}
                onChange={(o) => setForm({ ...form, baslik: o.target.value })}
                autoFocus
              />
            </label>
            <div className="md-alan">
              <div className="md-alan-ust">
                <label htmlFor="not-govde">Metin</label>
                <span className="ipucu">Markdown: # başlık, **kalın**, - liste, [bağlantı](https://…)</span>
                <div className="filtreler" role="group" aria-label="Yazma ya da önizleme">
                  <button type="button" className="filtre" aria-pressed={!form.onizleme} onClick={() => setForm({ ...form, onizleme: false })}>
                    Yaz
                  </button>
                  <button type="button" className="filtre" aria-pressed={form.onizleme} onClick={() => setForm({ ...form, onizleme: true })}>
                    Önizleme
                  </button>
                </div>
              </div>
              {form.onizleme ? (
                <div className="md-onizleme" data-onizleme>
                  {form.govde.trim() ? <Markdown metin={form.govde} /> : <p className="ipucu">Metin boş.</p>}
                </div>
              ) : (
                <textarea
                  id="not-govde"
                  rows={10}
                  maxLength={200_000}
                  value={form.govde}
                  onChange={(o) => setForm({ ...form, govde: o.target.value })}
                />
              )}
            </div>
            <label>
              Etiketler <span className="ipucu">virgülle ayır</span>
              <input value={form.etiketler} onChange={(o) => setForm({ ...form, etiketler: o.target.value })} />
            </label>
            {formHatasi && (
              <p className="form-hatasi" role="alert">
                {formHatasi}
              </p>
            )}
            <div className="kutu-eylemler">
              <button type="button" onClick={() => setForm(null)}>
                Vazgeç
              </button>
              <button type="submit" className="ana-eylem">
                Kaydet
              </button>
            </div>
          </form>
        )}
      </dialog>

      <dialog
        ref={silPenceresi}
        className="pencere-kutu"
        onClose={() => setSilinecek(null)}
        aria-labelledby="not-sil-baslik"
      >
        {silinecek && (
          <div>
            <h2 id="not-sil-baslik">
              Kalıcı <span className="ince">silinsin mi?</span>
            </h2>
            <p>
              <strong>{silinecek.baslik}</strong> kalıcı olarak silinecek. Bu geri alınamaz.
            </p>
            <div className="kutu-eylemler">
              <button type="button" autoFocus onClick={() => setSilinecek(null)}>
                Vazgeç
              </button>
              <button
                type="button"
                className="tehlike dolu"
                onClick={() => {
                  const n = silinecek;
                  setSilinecek(null);
                  void islem(() => kaliciSil('notlar', n.id, n.rev));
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
