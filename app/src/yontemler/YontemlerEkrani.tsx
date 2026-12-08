// Yöntem kartları (F7-T04): yeniden kullanılabilir çalışma yöntemi. Kart projede durur;
// kaynak ve kullanım notu kartta görünür. Prompt gibi sürümlüdür: düzenleme yeni sürüm
// ekler, eski sürüm değişmez. "Başka projeden…" tüm projelerin yöntemlerini gösterir ve
// seçileni bu projeye v1 olarak kopyalar (projeler birbirine bağlı kalmaz).
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  guncelle,
  listele,
  promptZinciri,
  tumYontemler,
  yontemEkle,
  yontemSurumuEkle,
  yontemZinciriniSil,
} from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Proje, Yontem } from '../cekirdek/sema';
import { etiketCoz } from '../projeler/liste';
import { kopyala } from '../promptlar/PromptlarEkrani';
import { Markdown } from '../notlar/Markdown';
import { gunSaatYaz } from '../tarih';
import { kopyaAlanlari, ortakYontemler, yontemMetni, yontemSuz, type OrtakYontem, type YontemFiltresi } from './liste';
import { aktarilanArama } from '../arama/aktarim';

type Form = { onceki: Yontem | null; baslik: string; adimlar: string; kaynak: string; notlar: string; etiketler: string };
type Ortak = { arama: string; liste: OrtakYontem[] | null; projeler: Proje[]; hepsi: Yontem[] };

export function YontemlerEkrani({ projeId }: { projeId: string }) {
  const [hepsi, setHepsi] = useState<Yontem[] | null>(null);
  const [arama, setArama] = useState(aktarilanArama);
  const [filtre, setFiltre] = useState<YontemFiltresi>('etkin');
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formHatasi, setFormHatasi] = useState<string | null>(null);
  const [gecmisi, setGecmisi] = useState<Yontem | null>(null);
  const [silinecek, setSilinecek] = useState<Yontem | null>(null);
  const [ortak, setOrtak] = useState<Ortak | null>(null);
  const formPenceresi = useRef<HTMLDialogElement>(null);
  const gecmisPenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);
  const ortakPenceresi = useRef<HTMLDialogElement>(null);
  const bilgiZamani = useRef<number | undefined>(undefined);

  const yukle = useCallback(() => {
    listele('yontemler', projeId)
      .then(setHepsi)
      .catch((h) => setHata(hataCevir(h).message));
  }, [projeId]);
  useEffect(yukle, [yukle]);

  const pencere = (ref: React.RefObject<HTMLDialogElement | null>, acik: boolean) => {
    const d = ref.current;
    if (acik && d && !d.open) d.showModal();
    if (!acik && d?.open) d.close();
  };
  useEffect(() => pencere(formPenceresi, !!form), [form]);
  useEffect(() => pencere(gecmisPenceresi, !!gecmisi), [gecmisi]);
  useEffect(() => pencere(silPenceresi, !!silinecek), [silinecek]);
  useEffect(() => pencere(ortakPenceresi, !!ortak), [ortak]);

  const bildir = (metin: string) => {
    window.clearTimeout(bilgiZamani.current);
    setBilgi(metin);
    bilgiZamani.current = window.setTimeout(() => setBilgi(null), 3000);
  };

  const islem = async (is: () => Promise<unknown>) => {
    setHata(null);
    try {
      await is();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    yukle();
  };

  const kopyalaVeBildir = async (y: Yontem) => {
    const tamam = await kopyala(yontemMetni(y));
    bildir(tamam ? `“${y.baslik}” v${y.surumNo} kopyalandı.` : 'Kopyalanamadı; metni elle seç.');
  };

  const formAc = (onceki: Yontem | null) => {
    setFormHatasi(null);
    setForm({
      onceki,
      baslik: onceki?.baslik ?? '',
      adimlar: onceki?.adimlar ?? '',
      kaynak: onceki?.kaynak ?? '',
      notlar: onceki?.notlar ?? '',
      etiketler: onceki?.etiketler.join(', ') ?? '',
    });
  };

  const formKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!form) return;
    const alanlar = {
      baslik: form.baslik.trim(),
      adimlar: form.adimlar,
      kaynak: form.kaynak.trim(),
      notlar: form.notlar,
      etiketler: etiketCoz(form.etiketler),
    };
    const { onceki } = form;
    if (
      onceki &&
      alanlar.baslik === onceki.baslik &&
      alanlar.adimlar === onceki.adimlar &&
      alanlar.kaynak === onceki.kaynak &&
      alanlar.notlar === onceki.notlar &&
      alanlar.etiketler.join('\n') === onceki.etiketler.join('\n')
    ) {
      setForm(null);
      return;
    }
    try {
      if (onceki) await yontemSurumuEkle(onceki, alanlar);
      else await yontemEkle(projeId, alanlar);
      setForm(null);
      yukle();
    } catch (h) {
      setFormHatasi(hataCevir(h).message);
    }
  };

  const ortakAc = async () => {
    setHata(null);
    try {
      const [projeler, tumu] = await Promise.all([listele('projeler'), tumYontemler()]);
      setOrtak({ arama: '', projeler, hepsi: tumu, liste: ortakYontemler(tumu, projeler, projeId, '') });
    } catch (h) {
      setHata(hataCevir(h).message);
    }
  };

  const ortakAra = (arama: string) => {
    if (!ortak) return;
    setOrtak({ ...ortak, arama, liste: ortakYontemler(ortak.hepsi, ortak.projeler, projeId, arama) });
  };

  const buProjeyeEkle = async (o: OrtakYontem) => {
    try {
      const yeni = await yontemEkle(projeId, kopyaAlanlari(o.yontem, o.projeAdi));
      const tumu = [...(ortak?.hepsi ?? []), yeni];
      if (ortak) setOrtak({ ...ortak, hepsi: tumu, liste: ortakYontemler(tumu, ortak.projeler, projeId, ortak.arama) });
      bildir(`“${o.yontem.baslik}” bu projeye eklendi.`);
      yukle();
    } catch (h) {
      setHata(hataCevir(h).message);
      setOrtak(null);
    }
  };

  const gorunen = hepsi ? yontemSuz(hepsi, arama, filtre) : [];
  const copSayisi = hepsi ? yontemSuz(hepsi, '', 'cop').length : 0;
  const zincir = gecmisi && hepsi ? promptZinciri(hepsi, gecmisi) : [];

  return (
    <section className="projeler promptlar yontemler" aria-label="Yöntemler">
      <div className="arac-satiri">
        <input
          className="arama"
          type="search"
          placeholder="Yöntemlerde ara (başlık, adım, kaynak, etiket)"
          aria-label="Yöntemlerde ara"
          value={arama}
          onChange={(o) => setArama(o.target.value)}
        />
        <div className="filtreler" role="group" aria-label="Gösterilen yöntemler">
          <button type="button" className="filtre" aria-pressed={filtre === 'etkin'} onClick={() => setFiltre('etkin')}>
            Yöntemler
          </button>
          <button type="button" className="filtre" aria-pressed={filtre === 'cop'} onClick={() => setFiltre('cop')}>
            Çöp{copSayisi > 0 && <span className="sayi"> {copSayisi}</span>}
          </button>
        </div>
        <button type="button" className="ikincil" onClick={() => void ortakAc()}>
          Başka projeden…
        </button>
        <button type="button" className="ana-eylem" onClick={() => formAc(null)}>
          + Yeni yöntem
        </button>
      </div>

      {bilgi && (
        <div className="uyari-seridi bilgi" role="status" data-uyari="kopya">
          <span>{bilgi}</span>
        </div>
      )}
      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="yontem">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      {hepsi && gorunen.length === 0 && (
        <div className="bos-durum">
          {arama ? (
            <p>“{arama}” ile eşleşen yöntem yok.</p>
          ) : filtre === 'cop' ? (
            <p>Çöp boş.</p>
          ) : (
            <>
              <p>
                <strong>Henüz</strong> yöntem yok.
              </p>
              <p>İşe yarayan çalışma yolunu adım adım yaz, kaynağını ve ne zaman kullandığını not et. Başka projedeki bir yöntemi de ekleyebilirsin.</p>
            </>
          )}
        </div>
      )}

      <ul className="karar-listesi">
        {gorunen.map((y) => (
          <li key={y.id} className="proje-kart prompt-kart yontem-kart" data-yontem-id={y.id}>
            <div className="proje-ust">
              <h2>{y.baslik}</h2>
              <span className="karar-no">v{y.surumNo}</span>
            </div>
            {y.adimlar.trim() && <Markdown metin={y.adimlar} className="yontem-adimlar" />}
            <dl className="yontem-kunye">
              <div data-kaynak>
                <dt>Kaynak</dt>
                <dd>{y.kaynak.trim() || <span className="ipucu">yazılmadı</span>}</dd>
              </div>
              <div data-kullanim>
                <dt>Kullanım notu</dt>
                <dd>{y.notlar.trim() || <span className="ipucu">yazılmadı</span>}</dd>
              </div>
            </dl>
            {y.etiketler.length > 0 && (
              <ul className="etiketler" aria-label="Etiketler">
                {y.etiketler.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <p className="proje-tarih">
              v{y.surumNo} · {gunSaatYaz(y.olusturma)}
            </p>
            <div className="proje-eylemler">
              {y.copte ? (
                <>
                  <button type="button" onClick={() => void islem(() => guncelle('yontemler', y.id, y.rev, { copte: false }))}>
                    Geri al
                  </button>
                  <button type="button" className="tehlike" onClick={() => setSilinecek(y)}>
                    Kalıcı sil…
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="ana-eylem kucuk" onClick={() => void kopyalaVeBildir(y)}>
                    Kopyala
                  </button>
                  <button type="button" onClick={() => formAc(y)}>
                    Yeni sürüm
                  </button>
                  {y.surumNo > 1 && (
                    <button type="button" onClick={() => setGecmisi(y)}>
                      Geçmiş
                    </button>
                  )}
                  <button type="button" onClick={() => void islem(() => guncelle('yontemler', y.id, y.rev, { copte: true }))}>
                    Çöpe at
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <dialog ref={formPenceresi} className="pencere-kutu genis" onClose={() => setForm(null)} aria-labelledby="yontem-form-baslik">
        {form && (
          <form onSubmit={(o) => void formKaydet(o)}>
            <h2 id="yontem-form-baslik">
              {form.onceki ? (
                <>
                  Yeni <span className="ince">sürüm (v{form.onceki.surumNo + 1})</span>
                </>
              ) : (
                <>
                  Yeni <span className="ince">yöntem</span>
                </>
              )}
            </h2>
            <label>
              Başlık
              <input required maxLength={200} value={form.baslik} onChange={(o) => setForm({ ...form, baslik: o.target.value })} autoFocus />
            </label>
            <label>
              Adımlar <span className="ipucu">Markdown: “1.” ile numaralı, “-” ile madde</span>
              <textarea rows={10} maxLength={200_000} value={form.adimlar} onChange={(o) => setForm({ ...form, adimlar: o.target.value })} />
            </label>
            <label>
              Kaynak <span className="ipucu">bağlantı, kitap, kişi ya da proje</span>
              <input maxLength={2000} value={form.kaynak} onChange={(o) => setForm({ ...form, kaynak: o.target.value })} />
            </label>
            <label>
              Kullanım notu <span className="ipucu">ne zaman işe yarar, nerede denedin?</span>
              <textarea rows={3} maxLength={20_000} value={form.notlar} onChange={(o) => setForm({ ...form, notlar: o.target.value })} />
            </label>
            <label>
              Etiketler <span className="ipucu">virgülle ayır</span>
              <input value={form.etiketler} onChange={(o) => setForm({ ...form, etiketler: o.target.value })} />
            </label>
            {form.onceki && <p className="ipucu">Eski sürüm (v{form.onceki.surumNo}) olduğu gibi kalır.</p>}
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
                {form.onceki ? 'Yeni sürümü kaydet' : 'Kaydet'}
              </button>
            </div>
          </form>
        )}
      </dialog>

      <dialog ref={ortakPenceresi} className="pencere-kutu genis" onClose={() => setOrtak(null)} aria-labelledby="yontem-ortak-baslik">
        {ortak && (
          <div data-ortak>
            <h2 id="yontem-ortak-baslik">
              Başka <span className="ince">projeden yöntem</span>
            </h2>
            <input
              className="arama"
              type="search"
              placeholder="Tüm projelerin yöntemlerinde ara"
              aria-label="Tüm projelerin yöntemlerinde ara"
              value={ortak.arama}
              onChange={(o) => ortakAra(o.target.value)}
              autoFocus
            />
            {ortak.liste && ortak.liste.length === 0 && (
              <p className="ipucu">{ortak.arama ? 'Eşleşen yöntem yok.' : 'Başka projede yöntem yok.'}</p>
            )}
            <ul className="surum-listesi ortak-yontemler">
              {ortak.liste?.map((o) => (
                <li key={o.yontem.id} data-ortak-id={o.yontem.id}>
                  <div className="proje-ust">
                    <strong>
                      {o.yontem.baslik} <span className="ince">v{o.yontem.surumNo}</span>
                    </strong>
                    {o.buProjedeVar ? (
                      <span className="rozet">Bu projede var</span>
                    ) : (
                      <button type="button" onClick={() => void buProjeyeEkle(o)}>
                        Bu projeye ekle
                      </button>
                    )}
                  </div>
                  <p className="proje-tarih">
                    {o.projeAdi}
                    {o.yontem.kaynak.trim() ? ` · Kaynak: ${o.yontem.kaynak.trim()}` : ''}
                  </p>
                  {o.yontem.notlar.trim() && <p className="proje-aciklama">{o.yontem.notlar}</p>}
                </li>
              ))}
            </ul>
            <p className="ipucu">Eklenen yöntem bu projede v1 olarak başlar; öbür projedeki kart değişmez.</p>
            <div className="kutu-eylemler">
              <button type="button" onClick={() => setOrtak(null)}>
                Kapat
              </button>
            </div>
          </div>
        )}
      </dialog>

      <dialog ref={gecmisPenceresi} className="pencere-kutu genis" onClose={() => setGecmisi(null)} aria-labelledby="yontem-gecmis-baslik">
        {gecmisi && (
          <div>
            <h2 id="yontem-gecmis-baslik">
              Sürüm <span className="ince">geçmişi</span>
            </h2>
            <ol className="surum-listesi">
              {zincir.map((s) => (
                <li key={s.id} data-surum={s.surumNo}>
                  <div className="proje-ust">
                    <strong>
                      v{s.surumNo} · {s.baslik}
                    </strong>
                    <button type="button" onClick={() => void kopyalaVeBildir(s)}>
                      Kopyala
                    </button>
                  </div>
                  <p className="proje-tarih">
                    {gunSaatYaz(s.olusturma)}
                    {s.kaynak.trim() ? ` · Kaynak: ${s.kaynak.trim()}` : ''}
                  </p>
                  {s.adimlar.trim() && <Markdown metin={s.adimlar} className="yontem-adimlar" />}
                  {s.notlar.trim() && <p className="proje-aciklama">{s.notlar}</p>}
                </li>
              ))}
            </ol>
            <div className="kutu-eylemler">
              <button type="button" autoFocus onClick={() => setGecmisi(null)}>
                Kapat
              </button>
            </div>
          </div>
        )}
      </dialog>

      <dialog ref={silPenceresi} className="pencere-kutu" onClose={() => setSilinecek(null)} aria-labelledby="yontem-sil-baslik">
        {silinecek && (
          <div>
            <h2 id="yontem-sil-baslik">
              Kalıcı <span className="ince">silinsin mi?</span>
            </h2>
            <p>
              <strong>{silinecek.baslik}</strong> ve {silinecek.surumNo > 1 ? `${silinecek.surumNo} sürümünün hepsi` : 'tek sürümü'} kalıcı
              olarak silinecek. Başka projelere eklenmiş kopyalar kalır. Bu geri alınamaz.
            </p>
            <div className="kutu-eylemler">
              <button type="button" autoFocus onClick={() => setSilinecek(null)}>
                Vazgeç
              </button>
              <button
                type="button"
                className="tehlike dolu"
                onClick={() => {
                  const y = silinecek;
                  setSilinecek(null);
                  void islem(() => yontemZinciriniSil(y));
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
