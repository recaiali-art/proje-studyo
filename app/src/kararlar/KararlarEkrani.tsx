// Kararlar (F9): projenin karar kaydı. Her karar K-n numarası alır (değişmez).
// Alanlar: başlık, bağlam, karar, etkiler, durum. Silme önce çöpe.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { guncelle, kaliciSil, kararEkle, listele } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Karar, KararDurumu } from '../cekirdek/sema';
import { DURUM_ADI, kararSayilari, kararSuz, type KararFiltresi } from './liste';

const FILTRELER: { deger: KararFiltresi; ad: string }[] = [
  { deger: 'tumu', ad: 'Tümü' },
  { deger: 'onerildi', ad: 'Önerilen' },
  { deger: 'kabul', ad: 'Kabul' },
  { deger: 'red', ad: 'Red' },
  { deger: 'yerine-gecti', ad: 'Yerine geçen' },
  { deger: 'cop', ad: 'Çöp' },
];

const DURUMLAR: KararDurumu[] = ['onerildi', 'kabul', 'red', 'yerine-gecti'];

const tarihYaz = (iso: string) =>
  new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

type Form = { kayit: Karar | null; baslik: string; baglam: string; karar: string; etkiler: string; durum: KararDurumu };

function Bolum({ ad, metin }: { ad: string; metin: string }) {
  if (!metin.trim()) return null;
  return (
    <div className="karar-bolum">
      <h3>{ad}</h3>
      <p>{metin}</p>
    </div>
  );
}

export function KararlarEkrani({ projeId }: { projeId: string }) {
  const [kararlar, setKararlar] = useState<Karar[] | null>(null);
  const [arama, setArama] = useState('');
  const [filtre, setFiltre] = useState<KararFiltresi>('tumu');
  const [hata, setHata] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formHatasi, setFormHatasi] = useState<string | null>(null);
  const [silinecek, setSilinecek] = useState<Karar | null>(null);
  const formPenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);

  const yukle = useCallback(() => {
    listele('kararlar', projeId)
      .then(setKararlar)
      .catch((h) => setHata(hataCevir(h).message));
  }, [projeId]);
  useEffect(yukle, [yukle]);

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

  const formAc = (kayit: Karar | null) => {
    setFormHatasi(null);
    setForm({
      kayit,
      baslik: kayit?.baslik ?? '',
      baglam: kayit?.baglam ?? '',
      karar: kayit?.karar ?? '',
      etkiler: kayit?.etkiler ?? '',
      durum: kayit?.durum ?? 'onerildi',
    });
  };

  const formKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!form) return;
    const alanlar = {
      baslik: form.baslik.trim(),
      baglam: form.baglam,
      karar: form.karar,
      etkiler: form.etkiler,
      durum: form.durum,
    };
    try {
      if (form.kayit) await guncelle('kararlar', form.kayit.id, form.kayit.rev, alanlar);
      else await kararEkle({ projeId, ...alanlar });
      setForm(null);
      yukle();
    } catch (h) {
      setFormHatasi(hataCevir(h).message);
    }
  };

  const gorunen = kararlar ? kararSuz(kararlar, arama, filtre) : [];
  const sayilar = kararlar ? kararSayilari(kararlar) : null;

  return (
    <section className="projeler kararlar" aria-label="Kararlar">
      <div className="arac-satiri">
        <input
          className="arama"
          type="search"
          placeholder="Kararlarda ara (K-3, başlık, metin)"
          aria-label="Kararlarda ara"
          value={arama}
          onChange={(o) => setArama(o.target.value)}
        />
        <button type="button" className="ana-eylem" onClick={() => formAc(null)}>
          + Yeni karar
        </button>
      </div>
      <div className="filtreler kaydirmali" role="group" aria-label="Gösterilen kararlar">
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

      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="karar">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      {kararlar && gorunen.length === 0 && (
        <div className="bos-durum">
          {arama ? (
            <p>“{arama}” ile eşleşen karar yok.</p>
          ) : filtre === 'cop' ? (
            <p>Çöp boş.</p>
          ) : filtre !== 'tumu' ? (
            <p>Bu durumda karar yok.</p>
          ) : (
            <>
              <p>
                <strong>Henüz</strong> karar yok.
              </p>
              <p>Verdiğin her kararı neden verdiğinle birlikte yaz; sonra dönüp bakarsın.</p>
            </>
          )}
        </div>
      )}

      <ul className="karar-listesi">
        {gorunen.map((k) => (
          <li key={k.id} className="proje-kart karar-kart" data-karar-id={k.id}>
            <div className="proje-ust">
              <span className="karar-no">K-{k.no}</span>
              <h2>{k.baslik}</h2>
              <span className={`rozet karar-${k.durum}`}>{DURUM_ADI[k.durum]}</span>
            </div>
            <Bolum ad="Bağlam" metin={k.baglam} />
            <Bolum ad="Karar" metin={k.karar} />
            <Bolum ad="Etkiler" metin={k.etkiler} />
            <p className="proje-tarih">{tarihYaz(k.olusturma)}</p>
            <div className="proje-eylemler">
              {k.copte ? (
                <>
                  <button
                    type="button"
                    onClick={() => void islem(() => guncelle('kararlar', k.id, k.rev, { copte: false }))}
                  >
                    Geri al
                  </button>
                  <button type="button" className="tehlike" onClick={() => setSilinecek(k)}>
                    Kalıcı sil…
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => formAc(k)}>
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => void islem(() => guncelle('kararlar', k.id, k.rev, { copte: true }))}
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
        aria-labelledby="karar-form-baslik"
      >
        {form && (
          <form onSubmit={(o) => void formKaydet(o)}>
            <h2 id="karar-form-baslik">
              {form.kayit ? (
                <>
                  K-{form.kayit.no} <span className="ince">düzenle</span>
                </>
              ) : (
                <>
                  Yeni <span className="ince">karar</span>
                </>
              )}
            </h2>
            <div className="filtreler kaydirmali" role="radiogroup" aria-label="Durum">
              {DURUMLAR.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  className="filtre"
                  aria-checked={form.durum === d}
                  onClick={() => setForm({ ...form, durum: d })}
                >
                  {DURUM_ADI[d]}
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
            <label>
              Bağlam <span className="ipucu">neden gündeme geldi?</span>
              <textarea rows={3} value={form.baglam} onChange={(o) => setForm({ ...form, baglam: o.target.value })} />
            </label>
            <label>
              Karar <span className="ipucu">ne yapılacak?</span>
              <textarea rows={3} value={form.karar} onChange={(o) => setForm({ ...form, karar: o.target.value })} />
            </label>
            <label>
              Etkiler <span className="ipucu">neyi değiştirir, neyi bırakır?</span>
              <textarea rows={3} value={form.etkiler} onChange={(o) => setForm({ ...form, etkiler: o.target.value })} />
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
        aria-labelledby="karar-sil-baslik"
      >
        {silinecek && (
          <div>
            <h2 id="karar-sil-baslik">
              Kalıcı <span className="ince">silinsin mi?</span>
            </h2>
            <p>
              <strong>
                K-{silinecek.no} {silinecek.baslik}
              </strong>{' '}
              kalıcı olarak silinecek. Bu geri alınamaz.
            </p>
            <div className="kutu-eylemler">
              <button type="button" autoFocus onClick={() => setSilinecek(null)}>
                Vazgeç
              </button>
              <button
                type="button"
                className="tehlike dolu"
                onClick={() => {
                  const k = silinecek;
                  setSilinecek(null);
                  void islem(() => kaliciSil('kararlar', k.id, k.rev));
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
