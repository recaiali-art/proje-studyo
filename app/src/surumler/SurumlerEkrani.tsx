// Sürümler (F8): projenin depo adresi ve yerel sürüm kaydı. Commit/etiket yalnız metin
// olarak saklanır; bağlantıya kullanıcı tıklamadıkça internete çıkılmaz (K-007).
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ekle, guncelle, kaliciSil, listele, oku } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Proje, Surum, SurumDurumu } from '../cekirdek/sema';
import {
  DURUM_ADI,
  ayniSurum,
  depoKisaAd,
  referansBaglantisi,
  sonYayin,
  surumSayilari,
  surumSuz,
  type SurumFiltresi,
} from './liste';

const FILTRELER: { deger: SurumFiltresi; ad: string }[] = [
  { deger: 'tumu', ad: 'Tümü' },
  { deger: 'plan', ad: 'Plan' },
  { deger: 'gelistirme', ad: 'Geliştirmede' },
  { deger: 'yayinda', ad: 'Yayında' },
  { deger: 'geri-cekildi', ad: 'Geri çekildi' },
  { deger: 'cop', ad: 'Çöp' },
];

const DURUMLAR: SurumDurumu[] = ['plan', 'gelistirme', 'yayinda', 'geri-cekildi'];

const tarihYaz = (iso: string) =>
  new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

type Form = { kayit: Surum | null; surum: string; durum: SurumDurumu; ozet: string; commit: string };

function Referans({ repo, ref }: { repo: string | undefined; ref: string }) {
  if (!ref.trim()) return null;
  const adres = referansBaglantisi(repo, ref);
  return (
    <p className="surum-ref">
      <span className="ipucu">Commit / etiket</span>{' '}
      {adres ? (
        <a href={adres} target="_blank" rel="noopener noreferrer">
          <code>{ref}</code>
        </a>
      ) : (
        <code>{ref}</code>
      )}
    </p>
  );
}

export function SurumlerEkrani({ projeId }: { projeId: string }) {
  const [proje, setProje] = useState<Proje | null>(null);
  const [surumler, setSurumler] = useState<Surum[] | null>(null);
  const [arama, setArama] = useState('');
  const [filtre, setFiltre] = useState<SurumFiltresi>('tumu');
  const [hata, setHata] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formHatasi, setFormHatasi] = useState<string | null>(null);
  const [depoFormu, setDepoFormu] = useState<string | null>(null);
  const [depoHatasi, setDepoHatasi] = useState<string | null>(null);
  const [silinecek, setSilinecek] = useState<Surum | null>(null);
  const formPenceresi = useRef<HTMLDialogElement>(null);
  const depoPenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);

  const yukle = useCallback(() => {
    Promise.all([oku('projeler', projeId), listele('surumler', projeId)])
      .then(([p, s]) => {
        setProje(p ?? null);
        setSurumler(s);
      })
      .catch((h) => setHata(hataCevir(h).message));
  }, [projeId]);
  useEffect(yukle, [yukle]);

  const pencereEsle = (d: HTMLDialogElement | null, acik: boolean) => {
    if (acik && d && !d.open) d.showModal();
    if (!acik && d?.open) d.close();
  };
  useEffect(() => pencereEsle(formPenceresi.current, form !== null), [form]);
  useEffect(() => pencereEsle(depoPenceresi.current, depoFormu !== null), [depoFormu]);
  useEffect(() => pencereEsle(silPenceresi.current, silinecek !== null), [silinecek]);

  const islem = async (is: () => Promise<unknown>) => {
    setHata(null);
    try {
      await is();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    yukle();
  };

  const formAc = (kayit: Surum | null) => {
    setFormHatasi(null);
    setForm({
      kayit,
      surum: kayit?.surum ?? '',
      durum: kayit?.durum ?? 'plan',
      ozet: kayit?.ozet ?? '',
      commit: kayit?.commit ?? '',
    });
  };

  const formKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!form) return;
    const alanlar = { surum: form.surum.trim(), durum: form.durum, ozet: form.ozet, commit: form.commit.trim() };
    const ayni = surumler && ayniSurum(surumler, alanlar.surum, form.kayit?.id);
    if (ayni) {
      setFormHatasi(`${ayni.surum} sürümü bu projede zaten var${ayni.copte ? ' (çöpte)' : ''}.`);
      return;
    }
    if (/\s/.test(alanlar.commit)) {
      setFormHatasi('Commit / etiket boşluk içeremez.');
      return;
    }
    try {
      if (form.kayit) await guncelle('surumler', form.kayit.id, form.kayit.rev, alanlar);
      else await ekle('surumler', { projeId, ...alanlar });
      setForm(null);
      yukle();
    } catch (h) {
      setFormHatasi(hataCevir(h).message);
    }
  };

  const depoKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (depoFormu === null || !proje) return;
    try {
      await guncelle('projeler', proje.id, proje.rev, { repo: depoFormu.trim() });
      setDepoFormu(null);
      yukle();
    } catch (h) {
      setDepoHatasi(hataCevir(h).message);
    }
  };

  const gorunen = surumler ? surumSuz(surumler, arama, filtre) : [];
  const sayilar = surumler ? surumSayilari(surumler) : null;
  const yayin = surumler ? sonYayin(surumler) : undefined;
  const depo = depoKisaAd(proje?.repo);

  return (
    <section className="projeler surumler" aria-label="Sürümler">
      <div className="depo-satiri" data-depo={proje?.repo ?? ''}>
        <span className="ipucu">Depo</span>
        {depo ? (
          <a href={proje?.repo} target="_blank" rel="noopener noreferrer">
            {depo}
          </a>
        ) : (
          <span className="soluk">henüz eklenmedi</span>
        )}
        <button
          type="button"
          onClick={() => {
            setDepoHatasi(null);
            setDepoFormu(proje?.repo ?? '');
          }}
          disabled={!proje}
        >
          {depo ? 'Değiştir' : 'Depo ekle'}
        </button>
        {yayin && (
          <span className="rozet surum-yayinda" data-son-yayin={yayin.surum}>
            Son yayın: {yayin.surum}
          </span>
        )}
      </div>

      <div className="arac-satiri">
        <input
          className="arama"
          type="search"
          placeholder="Sürümlerde ara (numara, özet, commit)"
          aria-label="Sürümlerde ara"
          value={arama}
          onChange={(o) => setArama(o.target.value)}
        />
        <button type="button" className="ana-eylem" onClick={() => formAc(null)}>
          + Yeni sürüm
        </button>
      </div>
      <div className="filtreler kaydirmali" role="group" aria-label="Gösterilen sürümler">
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
        <div className="uyari-seridi" role="alert" data-uyari="surum">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      {surumler && gorunen.length === 0 && (
        <div className="bos-durum">
          {arama ? (
            <p>“{arama}” ile eşleşen sürüm yok.</p>
          ) : filtre === 'cop' ? (
            <p>Çöp boş.</p>
          ) : filtre !== 'tumu' ? (
            <p>Bu durumda sürüm yok.</p>
          ) : (
            <>
              <p>
                <strong>Henüz</strong> sürüm yok.
              </p>
              <p>Planladığın ya da yayınladığın her sürümü, neyin değiştiğiyle birlikte yaz.</p>
            </>
          )}
        </div>
      )}

      <ul className="karar-listesi">
        {gorunen.map((s) => (
          <li key={s.id} className="proje-kart surum-kart" data-surum-id={s.id}>
            <div className="proje-ust">
              <h2>{s.surum}</h2>
              <span className={`rozet surum-${s.durum}`}>{DURUM_ADI[s.durum]}</span>
            </div>
            {s.ozet.trim() && <p className="surum-ozet">{s.ozet}</p>}
            <Referans repo={proje?.repo} ref={s.commit} />
            <p className="proje-tarih">{tarihYaz(s.olusturma)}</p>
            <div className="proje-eylemler">
              {s.copte ? (
                <>
                  <button
                    type="button"
                    onClick={() => void islem(() => guncelle('surumler', s.id, s.rev, { copte: false }))}
                  >
                    Geri al
                  </button>
                  <button type="button" className="tehlike" onClick={() => setSilinecek(s)}>
                    Kalıcı sil…
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => formAc(s)}>
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => void islem(() => guncelle('surumler', s.id, s.rev, { copte: true }))}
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
        aria-labelledby="surum-form-baslik"
      >
        {form && (
          <form onSubmit={(o) => void formKaydet(o)}>
            <h2 id="surum-form-baslik">
              {form.kayit ? (
                <>
                  {form.kayit.surum} <span className="ince">düzenle</span>
                </>
              ) : (
                <>
                  Yeni <span className="ince">sürüm</span>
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
              Sürüm <span className="ipucu">örnek: 1.2.0</span>
              <input
                required
                maxLength={40}
                value={form.surum}
                onChange={(o) => setForm({ ...form, surum: o.target.value })}
                autoFocus
              />
            </label>
            <label>
              Özet <span className="ipucu">neler değişti?</span>
              <textarea rows={4} value={form.ozet} onChange={(o) => setForm({ ...form, ozet: o.target.value })} />
            </label>
            <label>
              Commit / etiket <span className="ipucu">örnek: a1b2c3d ya da v1.2.0</span>
              <input
                maxLength={200}
                spellCheck={false}
                autoCapitalize="off"
                value={form.commit}
                onChange={(o) => setForm({ ...form, commit: o.target.value })}
              />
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
        ref={depoPenceresi}
        className="pencere-kutu"
        onClose={() => setDepoFormu(null)}
        aria-labelledby="depo-form-baslik"
      >
        {depoFormu !== null && (
          <form onSubmit={(o) => void depoKaydet(o)}>
            <h2 id="depo-form-baslik">
              Depo <span className="ince">adresi</span>
            </h2>
            <label>
              Adres <span className="ipucu">https://github.com/sahip/depo</span>
              <input
                type="text"
                inputMode="url"
                maxLength={300}
                spellCheck={false}
                autoCapitalize="off"
                value={depoFormu}
                onChange={(o) => setDepoFormu(o.target.value)}
                autoFocus
              />
            </label>
            <p className="ipucu">Boş bırakırsan adres kaldırılır. Uygulama bu adrese kendiliğinden bağlanmaz.</p>
            {depoHatasi && (
              <p className="form-hatasi" role="alert">
                {depoHatasi}
              </p>
            )}
            <div className="kutu-eylemler">
              <button type="button" onClick={() => setDepoFormu(null)}>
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
        aria-labelledby="surum-sil-baslik"
      >
        {silinecek && (
          <div>
            <h2 id="surum-sil-baslik">
              Kalıcı <span className="ince">silinsin mi?</span>
            </h2>
            <p>
              <strong>{silinecek.surum}</strong> sürüm kaydı kalıcı olarak silinecek. Bu geri alınamaz.
            </p>
            <div className="kutu-eylemler">
              <button type="button" autoFocus onClick={() => setSilinecek(null)}>
                Vazgeç
              </button>
              <button
                type="button"
                className="tehlike dolu"
                onClick={() => {
                  const s = silinecek;
                  setSilinecek(null);
                  void islem(() => kaliciSil('surumler', s.id, s.rev));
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
