// Proje listesi (F3): oluştur, düzenle, ara, filtrele, arşivle, geri al, kalıcı sil.
// Tarayıcının alert/confirm pencereleri kullanılmaz; onaylar <dialog> ile.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { guncelle, listele, projeEtkisi, projeyiKaliciSil, topluEkle } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import { TUR_ADI, type KayitTuru, type Proje, type ProjeDurumu } from '../cekirdek/sema';
import { DevirPenceresi } from '../devir/DevirPenceresi';
import { SABLON_PARCALARI, VARSAYILAN_PARCALAR, sablonAdaylari, sablonMu, sablondanProje, type SablonParcasi } from '../cekirdek/sablon';
import { DURUM_ADI, baslikBol, etiketCoz, projeSuz, type Gorunum } from './liste';

const GORUNUMLER: { deger: Gorunum; ad: string }[] = [
  { deger: 'etkin', ad: 'Etkin' },
  { deger: 'arsiv', ad: 'Arşiv' },
  { deger: 'tumu', ad: 'Tümü' },
];

const tarihYaz = (iso: string) =>
  new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

type Form = {
  proje: Proje | null;
  ad: string;
  aciklama: string;
  durum: ProjeDurumu;
  etiketler: string;
  /** Yeni projede şablon olarak kullanılacak proje ('' = boş proje) ve kopyalanacak parçalar (F10-T01). */
  kaynak: string;
  parcalar: SablonParcasi[];
};

export function ProjelerEkrani({ onAc }: { onAc: (projeId: string) => void }) {
  const [projeler, setProjeler] = useState<Proje[] | null>(null);
  const [arama, setArama] = useState('');
  const [gorunum, setGorunum] = useState<Gorunum>('etkin');
  const [hata, setHata] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formHatasi, setFormHatasi] = useState<string | null>(null);
  const [devir, setDevir] = useState<Proje | null>(null);
  const [silinecek, setSilinecek] = useState<{ proje: Proje; etki: [string, number][] } | null>(null);
  const formPenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);

  const yukle = useCallback(() => {
    listele('projeler')
      .then(setProjeler)
      .catch((h) => setHata(hataCevir(h).message));
  }, []);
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

  const formAc = (proje: Proje | null, kaynak = '') => {
    setFormHatasi(null);
    setForm({
      kaynak,
      parcalar: VARSAYILAN_PARCALAR,
      proje,
      ad: proje?.ad ?? '',
      aciklama: proje?.aciklama ?? '',
      durum: proje && proje.durum !== 'arsiv' ? proje.durum : 'aktif',
      etiketler: proje?.etiketler.join(', ') ?? '',
    });
  };

  const formKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!form) return;
    const alanlar = {
      ad: form.ad.trim(),
      aciklama: form.aciklama.trim(),
      etiketler: etiketCoz(form.etiketler),
    };
    try {
      if (form.proje) {
        const durum = form.proje.durum === 'arsiv' ? 'arsiv' : form.durum;
        await guncelle('projeler', form.proje.id, form.proje.rev, { ...alanlar, durum });
        setForm(null);
        yukle();
      } else {
        if (form.kaynak) {
          const yeni = await sablondanProje(form.kaynak, alanlar, form.parcalar);
          setForm(null);
          onAc(yeni.id);
          return;
        }
        // Proje ve ilk tahtası tek işlemde: tahtasız proje kalmaz.
        const projeId = crypto.randomUUID();
        await topluEkle([
          { tur: 'projeler', id: projeId, alanlar: { ...alanlar, durum: 'aktif' } },
          { tur: 'panolar', alanlar: { projeId, ad: 'Tahta', motor: 'drawnix', icerik: { children: [] } } },
        ]);
        setForm(null);
        onAc(projeId);
      }
    } catch (h) {
      setFormHatasi(hataCevir(h).message);
    }
  };

  const silmeyiSor = async (proje: Proje) => {
    try {
      const sayilar = await projeEtkisi(proje.id);
      const etki = (Object.entries(sayilar) as [KayitTuru, number][])
        .filter(([, n]) => n > 0)
        .map(([tur, n]) => [TUR_ADI[tur], n] as [string, number]);
      setSilinecek({ proje, etki });
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  const gorunen = projeler ? projeSuz(projeler, arama, gorunum) : [];

  return (
    <section className="projeler" aria-label="Projeler">
      <div className="arac-satiri">
        <input
          className="arama"
          type="search"
          placeholder="Projelerde ara (ad, açıklama, etiket)"
          aria-label="Projelerde ara"
          value={arama}
          onChange={(o) => setArama(o.target.value)}
        />
        <div className="filtreler" role="group" aria-label="Gösterilen projeler">
          {GORUNUMLER.map((g) => (
            <button
              key={g.deger}
              type="button"
              className="filtre"
              aria-pressed={gorunum === g.deger}
              onClick={() => setGorunum(g.deger)}
            >
              {g.ad}
            </button>
          ))}
        </div>
        <button type="button" className="ana-eylem" onClick={() => formAc(null)}>
          + Yeni proje
        </button>
      </div>

      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="proje">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      {projeler && projeler.length === 0 && (
        <div className="bos-durum">
          <p>
            <strong>Henüz</strong> proje yok.
          </p>
          <p>Her uygulaman için bir proje aç; fikirleri, kararları ve tahtası orada dursun.</p>
        </div>
      )}
      {projeler && projeler.length > 0 && gorunen.length === 0 && (
        <div className="bos-durum">
          <p>{arama ? `“${arama}” ile eşleşen proje yok.` : gorunum === 'arsiv' ? 'Arşivde proje yok.' : 'Etkin proje yok.'}</p>
        </div>
      )}

      <ul className="proje-listesi">
        {gorunen.map((p) => {
          const [kalin, ince] = baslikBol(p.ad);
          const arsivde = p.durum === 'arsiv';
          return (
            <li key={p.id} className="proje-kart" data-proje-id={p.id}>
              <div className="proje-ust">
                <h2>
                  {kalin} {ince && <span className="ince">{ince}</span>}
                </h2>
                <span className={`rozet durum-${p.durum}`}>{DURUM_ADI[p.durum]}</span>
              </div>
              {p.aciklama && <p className="proje-aciklama">{p.aciklama}</p>}
              {p.etiketler.length > 0 && (
                <ul className="etiketler" aria-label="Etiketler">
                  {p.etiketler.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              <p className="proje-tarih">Güncellendi: {tarihYaz(p.guncelleme)}</p>
              <div className="proje-eylemler">
                {!arsivde && (
                  <button type="button" className="ana-eylem kucuk" onClick={() => onAc(p.id)}>
                    Aç
                  </button>
                )}
                <button type="button" onClick={() => formAc(p)}>
                  Düzenle
                </button>
                <button type="button" onClick={() => setDevir(p)}>
                  Devir paketi…
                </button>
                <button type="button" onClick={() => formAc(null, p.id)}>
                  Şablondan yeni…
                </button>
                {arsivde ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void islem(() => guncelle('projeler', p.id, p.rev, { durum: 'aktif' }))}
                    >
                      Arşivden çıkar
                    </button>
                    <button type="button" className="tehlike" onClick={() => void silmeyiSor(p)}>
                      Kalıcı sil…
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void islem(() => guncelle('projeler', p.id, p.rev, { durum: 'arsiv' }))}
                  >
                    Arşivle
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {devir && <DevirPenceresi key={devir.id} proje={devir} onKapat={() => setDevir(null)} />}

      <dialog ref={formPenceresi} className="pencere-kutu" onClose={() => setForm(null)} aria-labelledby="form-baslik">
        {form && (
          <form onSubmit={(o) => void formKaydet(o)}>
            <h2 id="form-baslik">
              {form.proje ? (
                <>
                  Projeyi <span className="ince">düzenle</span>
                </>
              ) : (
                <>
                  Yeni <span className="ince">proje</span>
                </>
              )}
            </h2>
            <label>
              Ad
              <input
                required
                maxLength={120}
                value={form.ad}
                onChange={(o) => setForm({ ...form, ad: o.target.value })}
                autoFocus
              />
            </label>
            <label>
              Açıklama
              <textarea
                rows={3}
                maxLength={2000}
                value={form.aciklama}
                onChange={(o) => setForm({ ...form, aciklama: o.target.value })}
              />
            </label>
            <label>
              Etiketler <span className="ipucu">virgülle ayır</span>
              <input value={form.etiketler} onChange={(o) => setForm({ ...form, etiketler: o.target.value })} />
            </label>
            {!form.proje && projeler && projeler.length > 0 && (
              <label>
                Başlangıç
                <select value={form.kaynak} onChange={(o) => setForm({ ...form, kaynak: o.target.value })} data-sablon-kaynak>
                  <option value="">Boş proje</option>
                  {sablonAdaylari(projeler).map((p) => (
                    <option key={p.id} value={p.id}>
                      {sablonMu(p) ? 'Şablon' : 'Proje'}: {p.ad}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!form.proje && form.kaynak && (
              <fieldset className="dosya-secimi" data-sablon-parcalar>
                <legend>Kopyalanacaklar</legend>
                {SABLON_PARCALARI.map((x) => (
                  <label key={x.tur} className="secim">
                    <input
                      type="checkbox"
                      checked={form.parcalar.includes(x.tur)}
                      onChange={(o) =>
                        setForm({
                          ...form,
                          parcalar: o.target.checked ? [...form.parcalar, x.tur] : form.parcalar.filter((t) => t !== x.tur),
                        })
                      }
                    />
                    <span>
                      {x.ad}
                      {x.ne && <span className="ince"> · {x.ne}</span>}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            {!form.proje && form.kaynak && (
              <p className="ipucu">Yeni proje şablondan bağımsızdır. Sürümler, çöpteki kayıtlar ve geçmiş kopyalanmaz.</p>
            )}
            {form.proje && form.proje.durum !== 'arsiv' && (
              <label>
                Durum
                <select
                  value={form.durum}
                  onChange={(o) => setForm({ ...form, durum: o.target.value as ProjeDurumu })}
                >
                  <option value="aktif">Aktif</option>
                  <option value="beklemede">Beklemede</option>
                  <option value="tamam">Tamamlandı</option>
                </select>
              </label>
            )}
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
                {form.proje ? 'Kaydet' : 'Oluştur ve aç'}
              </button>
            </div>
          </form>
        )}
      </dialog>

      <dialog
        ref={silPenceresi}
        className="pencere-kutu"
        onClose={() => setSilinecek(null)}
        aria-labelledby="sil-baslik"
      >
        {silinecek && (
          <div>
            <h2 id="sil-baslik">
              Kalıcı <span className="ince">silinsin mi?</span>
            </h2>
            <p>
              <strong>{silinecek.proje.ad}</strong> ve bağlı her şey silinecek. Bu geri alınamaz; yedeğin yoksa
              vazgeç.
            </p>
            {silinecek.etki.length > 0 ? (
              <ul className="etki-listesi">
                {silinecek.etki.map(([ad, n]) => (
                  <li key={ad}>
                    {ad}: {n}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Projeye bağlı başka kayıt yok.</p>
            )}
            <div className="kutu-eylemler">
              <button type="button" autoFocus onClick={() => setSilinecek(null)}>
                Vazgeç
              </button>
              <button
                type="button"
                className="tehlike dolu"
                onClick={() => {
                  const { proje } = silinecek;
                  setSilinecek(null);
                  void islem(() => projeyiKaliciSil(proje.id, proje.rev));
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
