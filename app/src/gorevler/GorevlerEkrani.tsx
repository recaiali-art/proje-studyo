// Görevler (F9): projenin işleri üç sütunda (Yapılacak / Sürüyor / Bitti), aşama süzgeci
// ve aşama özeti. Biten işe kanıt (metin + proje dosyaları) bağlanır (F9-T02); özet açık
// işleri ve son yayındaki sürümü gösterir (F9-T04). Silme önce çöpe.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ekle, guncelle, kaliciSil, listele } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Dosya, Gorev, GorevDurumu, Surum } from '../cekirdek/sema';
import { Markdown } from '../notlar/Markdown';
import { ASAMASIZ, DURUMLAR, DURUM_ADI, asamaOzeti, durumAlanlari, gorevSuz, type AsamaSecimi } from './liste';

const tarihYaz = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

type Form = {
  kayit: Gorev | null;
  baslik: string;
  aciklama: string;
  asama: string;
  durum: GorevDurumu;
  kanit: string;
  dosyaIdler: string[];
  /** "Bitir" ile açıldıysa kanıt alanı öne alınır. */
  bitir: boolean;
};

export function GorevlerEkrani({ projeId }: { projeId: string }) {
  const [gorevler, setGorevler] = useState<Gorev[] | null>(null);
  const [surumler, setSurumler] = useState<Surum[]>([]);
  const [dosyalar, setDosyalar] = useState<Dosya[]>([]);
  const [arama, setArama] = useState('');
  const [asama, setAsama] = useState<AsamaSecimi>(null);
  const [cop, setCop] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formHatasi, setFormHatasi] = useState<string | null>(null);
  const [silinecek, setSilinecek] = useState<Gorev | null>(null);
  const formPenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);
  const kanitAlani = useRef<HTMLTextAreaElement>(null);

  const yukle = useCallback(() => {
    Promise.all([listele('gorevler', projeId), listele('surumler', projeId), listele('dosyalar', projeId)])
      .then(([g, s, d]) => {
        setGorevler(g);
        setSurumler(s);
        setDosyalar(d);
      })
      .catch((h) => setHata(hataCevir(h).message));
  }, [projeId]);
  useEffect(yukle, [yukle]);

  const pencere = (ref: React.RefObject<HTMLDialogElement | null>, acik: boolean) => {
    const d = ref.current;
    if (acik && d && !d.open) d.showModal();
    if (!acik && d?.open) d.close();
  };
  // Yalnız pencere açılıp kapanırken çalışır; yazarken odak değişmez.
  const formAcik = !!form;
  const bitirAcildi = !!form?.bitir;
  useEffect(() => {
    pencere(formPenceresi, formAcik);
    if (formAcik && bitirAcildi) kanitAlani.current?.focus();
  }, [formAcik, bitirAcildi]);
  useEffect(() => pencere(silPenceresi, !!silinecek), [silinecek]);

  const islem = async (is: () => Promise<unknown>) => {
    setHata(null);
    try {
      await is();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    yukle();
  };

  const formAc = (kayit: Gorev | null, bitir = false) => {
    setFormHatasi(null);
    setForm({
      kayit,
      baslik: kayit?.baslik ?? '',
      aciklama: kayit?.aciklama ?? '',
      asama: kayit?.asama ?? (asama || ''),
      durum: bitir ? 'bitti' : (kayit?.durum ?? 'yapilacak'),
      kanit: kayit?.kanit ?? '',
      dosyaIdler: kayit?.dosyaIdler ?? [],
      bitir,
    });
  };

  const formKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!form) return;
    const alanlar = {
      baslik: form.baslik.trim(),
      aciklama: form.aciklama,
      asama: form.asama.trim(),
      kanit: form.kanit,
      dosyaIdler: form.dosyaIdler,
      ...durumAlanlari(form.kayit, form.durum, new Date()),
    };
    try {
      if (form.kayit) await guncelle('gorevler', form.kayit.id, form.kayit.rev, alanlar);
      else await ekle('gorevler', { projeId, ...alanlar });
      setForm(null);
      yukle();
    } catch (h) {
      setFormHatasi(hataCevir(h).message);
    }
  };

  const durumYap = (g: Gorev, durum: GorevDurumu) =>
    void islem(() => guncelle('gorevler', g.id, g.rev, durumAlanlari(g, durum, new Date())));

  const etkinDosyalar = dosyalar.filter((d) => !d.copte);
  const dosyaAdi = new Map(dosyalar.map((d) => [d.id, d]));
  const ozet = gorevler ? asamaOzeti(gorevler, surumler) : null;
  const gorunen = gorevler ? gorevSuz(gorevler, arama, asama, cop) : [];
  const copSayisi = gorevler ? gorevler.filter((g) => g.copte).length : 0;
  const asamaAdi = (a: string) => a || ASAMASIZ;

  const kart = (g: Gorev) => {
    const kanitDosyalari = g.dosyaIdler.map((id) => dosyaAdi.get(id)).filter((d): d is Dosya => !!d && !d.copte);
    return (
      <li key={g.id} className={`proje-kart gorev-kart durum-${g.durum}`} data-gorev-id={g.id}>
        <div className="proje-ust">
          <h3>{g.baslik}</h3>
          {g.asama && <span className="rozet asama">{g.asama}</span>}
        </div>
        {g.aciklama.trim() && <Markdown metin={g.aciklama} className="gorev-aciklama" />}
        {(g.kanit.trim() || kanitDosyalari.length > 0) && (
          <div className="gorev-kanit" data-kanit>
            <p className="ince">Kanıt</p>
            {g.kanit.trim() && <Markdown metin={g.kanit} />}
            {kanitDosyalari.length > 0 && (
              <ul className="etiketler" aria-label="Kanıt dosyaları">
                {kanitDosyalari.map((d) => (
                  <li key={d.id}>
                    <a href={`#/p/${projeId}/dosyalar`}>{d.ad}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <p className="proje-tarih">{g.bitis ? `Bitti: ${tarihYaz(g.bitis)}` : `Güncellendi: ${tarihYaz(g.guncelleme)}`}</p>
        <div className="proje-eylemler">
          {g.copte ? (
            <>
              <button type="button" onClick={() => void islem(() => guncelle('gorevler', g.id, g.rev, { copte: false }))}>
                Geri al
              </button>
              <button type="button" className="tehlike" onClick={() => setSilinecek(g)}>
                Kalıcı sil…
              </button>
            </>
          ) : (
            <>
              {g.durum === 'yapilacak' && (
                <button type="button" onClick={() => durumYap(g, 'suruyor')}>
                  Başla
                </button>
              )}
              {g.durum !== 'bitti' && (
                <button type="button" onClick={() => formAc(g, true)}>
                  Bitir…
                </button>
              )}
              {g.durum === 'bitti' && (
                <button type="button" onClick={() => durumYap(g, 'suruyor')}>
                  Yeniden aç
                </button>
              )}
              <button type="button" onClick={() => formAc(g)}>
                Düzenle
              </button>
              <button type="button" onClick={() => void islem(() => guncelle('gorevler', g.id, g.rev, { copte: true }))}>
                Çöpe at
              </button>
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <section className="projeler gorevler" aria-label="Görevler">
      <div className="arac-satiri">
        <input
          className="arama"
          type="search"
          placeholder="Görevlerde ara (başlık, açıklama, aşama, kanıt)"
          aria-label="Görevlerde ara"
          value={arama}
          onChange={(o) => setArama(o.target.value)}
        />
        <button type="button" className="ana-eylem" onClick={() => formAc(null)}>
          + Yeni görev
        </button>
      </div>

      {ozet && (gorevler?.length ?? 0) > 0 && (
        <div className="proje-kart gorev-ozeti" data-ozet aria-label="Aşama özeti">
          <p className="ozet-satiri">
            <strong data-ozet-acik>{ozet.yapilacak + ozet.suruyor}</strong> açık iş
            <span className="ince">
              {' '}
              ({ozet.yapilacak} yapılacak, {ozet.suruyor} sürüyor)
            </span>
            {' · '}
            <strong>{ozet.bitti}</strong> bitti
            {' · '}
            Son yayın: <strong data-ozet-surum>{ozet.sonYayin ? ozet.sonYayin.surum : 'yok'}</strong>
          </p>
          {ozet.satirlar.length > 0 && (
            <ul className="asama-satirlari">
              {ozet.satirlar.map((s) => {
                const toplam = s.yapilacak + s.suruyor + s.bitti;
                return (
                  <li key={s.ad} data-asama={s.ad}>
                    <span className="asama-adi">{asamaAdi(s.ad)}</span>
                    <span className="asama-cubugu" aria-hidden="true">
                      <span style={{ width: `${toplam ? (100 * s.bitti) / toplam : 0}%` }} />
                    </span>
                    <span className="asama-sayi">
                      {s.yapilacak + s.suruyor} açık · {s.bitti}/{toplam} bitti
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <div className="filtreler kaydirmali" role="group" aria-label="Aşama">
        <button type="button" className="filtre" aria-pressed={!cop && asama === null} onClick={() => (setCop(false), setAsama(null))}>
          Tümü
        </button>
        {ozet?.satirlar.map((s) => (
          <button
            key={s.ad}
            type="button"
            className="filtre"
            aria-pressed={!cop && asama === s.ad}
            onClick={() => (setCop(false), setAsama(s.ad))}
          >
            {asamaAdi(s.ad)}
          </button>
        ))}
        <button type="button" className="filtre" aria-pressed={cop} onClick={() => (setCop(true), setAsama(null))}>
          Çöp{copSayisi > 0 && <span className="sayi"> {copSayisi}</span>}
        </button>
      </div>

      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="gorev">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      {gorevler && gorunen.length === 0 && (
        <div className="bos-durum">
          {arama ? (
            <p>“{arama}” ile eşleşen görev yok.</p>
          ) : cop ? (
            <p>Çöp boş.</p>
          ) : (
            <>
              <p>
                <strong>Henüz</strong> görev yok.
              </p>
              <p>Yapılacak işi yaz, aşamasını ver (ör. F4); bitince kanıtını bağla.</p>
            </>
          )}
        </div>
      )}

      {gorunen.length > 0 &&
        (cop ? (
          <ul className="karar-listesi">{gorunen.map(kart)}</ul>
        ) : (
          <div className="gorev-sutunlari">
            {DURUMLAR.map((d) => {
              const liste = gorunen.filter((g) => g.durum === d);
              return (
                <section key={d} className="gorev-sutunu" data-sutun={d} aria-label={DURUM_ADI[d]}>
                  <h2>
                    {DURUM_ADI[d]} <span className="sayi">{liste.length}</span>
                  </h2>
                  <ul>{liste.map(kart)}</ul>
                </section>
              );
            })}
          </div>
        ))}

      <dialog ref={formPenceresi} className="pencere-kutu genis" onClose={() => setForm(null)} aria-labelledby="gorev-form-baslik">
        {form && (
          <form onSubmit={(o) => void formKaydet(o)}>
            <h2 id="gorev-form-baslik">
              {form.bitir ? 'Görevi' : form.kayit ? 'Görevi' : 'Yeni'}{' '}
              <span className="ince">{form.bitir ? 'bitir' : form.kayit ? 'düzenle' : 'görev'}</span>
            </h2>
            <div className="filtreler" role="radiogroup" aria-label="Durum">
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
                autoFocus={!form.bitir}
              />
            </label>
            <label>
              Aşama <span className="ipucu">ör. F4, Yayın, Tasarım</span>
              <input
                maxLength={60}
                list="gorev-asamalari"
                value={form.asama}
                onChange={(o) => setForm({ ...form, asama: o.target.value })}
              />
              <datalist id="gorev-asamalari">
                {ozet?.satirlar.filter((s) => s.ad).map((s) => <option key={s.ad} value={s.ad} />)}
              </datalist>
            </label>
            <label>
              Açıklama <span className="ipucu">Markdown</span>
              <textarea rows={3} maxLength={20_000} value={form.aciklama} onChange={(o) => setForm({ ...form, aciklama: o.target.value })} />
            </label>
            <label>
              Kanıt <span className="ipucu">test sonucu, PR bağlantısı, ekran görüntüsü adı…</span>
              <textarea
                ref={kanitAlani}
                rows={3}
                maxLength={20_000}
                value={form.kanit}
                onChange={(o) => setForm({ ...form, kanit: o.target.value })}
              />
            </label>
            {etkinDosyalar.length > 0 && (
              <fieldset className="dosya-secimi">
                <legend>
                  Kanıt dosyaları <span className="ipucu">projenin Dosyalar bölümünden</span>
                </legend>
                {etkinDosyalar.map((d) => (
                  <label key={d.id} className="secim">
                    <input
                      type="checkbox"
                      checked={form.dosyaIdler.includes(d.id)}
                      disabled={!form.dosyaIdler.includes(d.id) && form.dosyaIdler.length >= 20}
                      onChange={(o) =>
                        setForm({
                          ...form,
                          dosyaIdler: o.target.checked ? [...form.dosyaIdler, d.id] : form.dosyaIdler.filter((x) => x !== d.id),
                        })
                      }
                    />
                    {d.ad}
                  </label>
                ))}
              </fieldset>
            )}
            {form.durum === 'bitti' && !form.kanit.trim() && form.dosyaIdler.length === 0 && (
              <p className="ipucu" data-kanit-yok>
                Kanıt boş; bitti olarak kaydedilebilir, ama sonra neye göre bittiği izlenemez.
              </p>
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
                Kaydet
              </button>
            </div>
          </form>
        )}
      </dialog>

      <dialog ref={silPenceresi} className="pencere-kutu" onClose={() => setSilinecek(null)} aria-labelledby="gorev-sil-baslik">
        {silinecek && (
          <div>
            <h2 id="gorev-sil-baslik">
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
                  const g = silinecek;
                  setSilinecek(null);
                  void islem(() => kaliciSil('gorevler', g.id, g.rev));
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
