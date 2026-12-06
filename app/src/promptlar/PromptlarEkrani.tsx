// Promptlar (F7): sürümlü prompt kaydı. Düzenleme eski sürümü değiştirmez, yeni
// sürüm (v2, v3…) ekler; geçmiş görülebilir, her sürüm kopyalanabilir.
// {{değişken}} adları metinden okunup gösterilir; "Doldur" penceresinde değerler girilip hazır metin kopyalanır (F7-T02).
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ayarOku, ayarYaz, guncelle, listele, promptEkle, promptSurumuEkle, promptZinciri, promptZinciriniSil } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Prompt } from '../cekirdek/sema';
import { degerAnahtari, degiskenler, doldur, eksikDegiskenler, kayitliDegerler, promptSuz, type PromptFiltresi } from './liste';

const zamanYaz = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Panoya kopyalar; izin yoksa gizli metin alanıyla eski yolu dener. */
export async function kopyala(metin: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(metin);
    return true;
  } catch {
    const alan = document.createElement('textarea');
    alan.value = metin;
    alan.setAttribute('readonly', '');
    alan.style.position = 'fixed';
    alan.style.opacity = '0';
    document.body.appendChild(alan);
    alan.select();
    const tamam = document.execCommand('copy');
    alan.remove();
    return tamam;
  }
}

type Form = { onceki: Prompt | null; baslik: string; govde: string; notlar: string };
type Doldurma = { prompt: Prompt; degerler: Record<string, string>; eksikOnay: boolean };

export function PromptlarEkrani({ projeId }: { projeId: string }) {
  const [hepsi, setHepsi] = useState<Prompt[] | null>(null);
  const [arama, setArama] = useState('');
  const [filtre, setFiltre] = useState<PromptFiltresi>('etkin');
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formHatasi, setFormHatasi] = useState<string | null>(null);
  const [gecmisi, setGecmisi] = useState<Prompt | null>(null);
  const [silinecek, setSilinecek] = useState<Prompt | null>(null);
  const [doldurma, setDoldurma] = useState<Doldurma | null>(null);
  const doldurPenceresi = useRef<HTMLDialogElement>(null);
  const formPenceresi = useRef<HTMLDialogElement>(null);
  const gecmisPenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);
  const bilgiZamani = useRef<number | undefined>(undefined);

  const yukle = useCallback(() => {
    listele('promptlar', projeId)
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
  useEffect(() => pencere(doldurPenceresi, !!doldurma), [doldurma]);

  const islem = async (is: () => Promise<unknown>) => {
    setHata(null);
    try {
      await is();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    yukle();
  };

  const kopyalaVeBildir = async (p: Prompt) => {
    const tamam = await kopyala(p.govde);
    bildir(tamam ? `“${p.baslik}” v${p.surumNo} kopyalandı.` : 'Kopyalanamadı; metni elle seç.');
  };

  const bildir = (metin: string) => {
    window.clearTimeout(bilgiZamani.current);
    setBilgi(metin);
    bilgiZamani.current = window.setTimeout(() => setBilgi(null), 3000);
  };

  // Projede son girilen değerler önceden doldurulur (aynı {{marka}} her prompt'ta tekrar yazılmasın).
  const doldurAc = async (p: Prompt) => {
    const kayitli = kayitliDegerler(await ayarOku<unknown>(degerAnahtari(projeId)).catch(() => undefined));
    const degerler = Object.fromEntries(degiskenler(p.govde).map((a) => [a, Object.hasOwn(kayitli, a) ? kayitli[a] : '']));
    setDoldurma({ prompt: p, degerler, eksikOnay: false });
  };

  const doldurKopyala = async (o: FormEvent) => {
    o.preventDefault();
    if (!doldurma) return;
    const { prompt, degerler, eksikOnay } = doldurma;
    if (eksikDegiskenler(prompt.govde, degerler).length && !eksikOnay) {
      setDoldurma({ ...doldurma, eksikOnay: true });
      return;
    }
    const tamam = await kopyala(doldur(prompt.govde, degerler));
    const kayitli = kayitliDegerler(await ayarOku<unknown>(degerAnahtari(projeId)).catch(() => undefined));
    const dolu = Object.fromEntries(Object.entries(degerler).filter(([, d]) => d.trim()));
    void ayarYaz(degerAnahtari(projeId), { ...kayitli, ...dolu }).catch(() => undefined);
    setDoldurma(null);
    bildir(tamam ? `“${prompt.baslik}” doldurulup kopyalandı.` : 'Kopyalanamadı; metni elle seç.');
  };

  const formAc = (onceki: Prompt | null) => {
    setFormHatasi(null);
    setForm({ onceki, baslik: onceki?.baslik ?? '', govde: onceki?.govde ?? '', notlar: onceki?.notlar ?? '' });
  };

  const formKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!form) return;
    const alanlar = { baslik: form.baslik.trim(), govde: form.govde, notlar: form.notlar };
    const { onceki } = form;
    if (onceki && alanlar.baslik === onceki.baslik && alanlar.govde === onceki.govde && alanlar.notlar === onceki.notlar) {
      setForm(null);
      return;
    }
    try {
      if (onceki) await promptSurumuEkle(onceki, alanlar);
      else await promptEkle(projeId, alanlar);
      setForm(null);
      yukle();
    } catch (h) {
      setFormHatasi(hataCevir(h).message);
    }
  };

  const gorunen = hepsi ? promptSuz(hepsi, arama, filtre) : [];
  const copSayisi = hepsi ? promptSuz(hepsi, '', 'cop').length : 0;
  const zincir = gecmisi && hepsi ? promptZinciri(hepsi, gecmisi) : [];

  return (
    <section className="projeler promptlar" aria-label="Promptlar">
      <div className="arac-satiri">
        <input
          className="arama"
          type="search"
          placeholder="Promptlarda ara (başlık, metin, not)"
          aria-label="Promptlarda ara"
          value={arama}
          onChange={(o) => setArama(o.target.value)}
        />
        <div className="filtreler" role="group" aria-label="Gösterilen promptlar">
          <button type="button" className="filtre" aria-pressed={filtre === 'etkin'} onClick={() => setFiltre('etkin')}>
            Promptlar
          </button>
          <button type="button" className="filtre" aria-pressed={filtre === 'cop'} onClick={() => setFiltre('cop')}>
            Çöp{copSayisi > 0 && <span className="sayi"> {copSayisi}</span>}
          </button>
        </div>
        <button type="button" className="ana-eylem" onClick={() => formAc(null)}>
          + Yeni prompt
        </button>
      </div>

      {bilgi && (
        <div className="uyari-seridi bilgi" role="status" data-uyari="kopya">
          <span>{bilgi}</span>
        </div>
      )}
      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="prompt">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      {hepsi && gorunen.length === 0 && (
        <div className="bos-durum">
          {arama ? (
            <p>“{arama}” ile eşleşen prompt yok.</p>
          ) : filtre === 'cop' ? (
            <p>Çöp boş.</p>
          ) : (
            <>
              <p>
                <strong>Henüz</strong> prompt yok.
              </p>
              <p>İşe yarayan promptu sakla; her düzenleme yeni sürüm olur, eskisi kaybolmaz.</p>
            </>
          )}
        </div>
      )}

      <ul className="karar-listesi">
        {gorunen.map((p) => {
          const adlar = degiskenler(p.govde);
          return (
            <li key={p.id} className="proje-kart prompt-kart" data-prompt-id={p.id}>
              <div className="proje-ust">
                <h2>{p.baslik}</h2>
                <span className="karar-no">v{p.surumNo}</span>
              </div>
              <pre className="prompt-govde">{p.govde}</pre>
              {adlar.length > 0 && (
                <ul className="etiketler" aria-label="Değişkenler">
                  {adlar.map((a) => (
                    <li key={a} className="degisken">{`{{${a}}}`}</li>
                  ))}
                </ul>
              )}
              {p.notlar.trim() && <p className="proje-aciklama">{p.notlar}</p>}
              <p className="proje-tarih">
                v{p.surumNo} · {zamanYaz(p.olusturma)}
              </p>
              <div className="proje-eylemler">
                {p.copte ? (
                  <>
                    <button type="button" onClick={() => void islem(() => guncelle('promptlar', p.id, p.rev, { copte: false }))}>
                      Geri al
                    </button>
                    <button type="button" className="tehlike" onClick={() => setSilinecek(p)}>
                      Kalıcı sil…
                    </button>
                  </>
                ) : (
                  <>
                    {adlar.length > 0 && (
                      <button type="button" className="ana-eylem kucuk" onClick={() => void doldurAc(p)}>
                        Doldur ve kopyala
                      </button>
                    )}
                    <button
                      type="button"
                      className={adlar.length > 0 ? undefined : 'ana-eylem kucuk'}
                      onClick={() => void kopyalaVeBildir(p)}
                    >
                      {adlar.length > 0 ? 'Şablonu kopyala' : 'Kopyala'}
                    </button>
                    <button type="button" onClick={() => formAc(p)}>
                      Yeni sürüm
                    </button>
                    {p.surumNo > 1 && (
                      <button type="button" onClick={() => setGecmisi(p)}>
                        Geçmiş
                      </button>
                    )}
                    <button type="button" onClick={() => void islem(() => guncelle('promptlar', p.id, p.rev, { copte: true }))}>
                      Çöpe at
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <dialog
        ref={doldurPenceresi}
        className="pencere-kutu genis"
        onClose={() => setDoldurma(null)}
        aria-labelledby="prompt-doldur-baslik"
      >
        {doldurma && (
          <form onSubmit={(o) => void doldurKopyala(o)} data-doldur>
            <h2 id="prompt-doldur-baslik">
              {doldurma.prompt.baslik} <span className="ince">doldur</span>
            </h2>
            {Object.keys(doldurma.degerler).map((a, i) => (
              <label key={a}>
                {a}
                <textarea
                  rows={1}
                  className="degisken-alani"
                  value={doldurma.degerler[a]}
                  autoFocus={i === 0}
                  onChange={(o) =>
                    setDoldurma({ ...doldurma, eksikOnay: false, degerler: { ...doldurma.degerler, [a]: o.target.value } })
                  }
                />
              </label>
            ))}
            <div>
              <p className="ipucu onizleme-baslik">Önizleme</p>
              <pre className="prompt-govde" data-doldurulmus>
                {doldur(doldurma.prompt.govde, doldurma.degerler)}
              </pre>
            </div>
            {doldurma.eksikOnay && (
              <p className="form-hatasi" role="alert" data-eksik>
                Boş kalan: {eksikDegiskenler(doldurma.prompt.govde, doldurma.degerler).map((a) => `{{${a}}}`).join(', ')}. Bunlar metinde
                olduğu gibi kalır.
              </p>
            )}
            <div className="kutu-eylemler">
              <button type="button" onClick={() => setDoldurma(null)}>
                Vazgeç
              </button>
              <button type="submit" className="ana-eylem">
                {doldurma.eksikOnay ? 'Yine de kopyala' : 'Kopyala'}
              </button>
            </div>
          </form>
        )}
      </dialog>

      <dialog ref={formPenceresi} className="pencere-kutu genis" onClose={() => setForm(null)} aria-labelledby="prompt-form-baslik">
        {form && (
          <form onSubmit={(o) => void formKaydet(o)}>
            <h2 id="prompt-form-baslik">
              {form.onceki ? (
                <>
                  Yeni <span className="ince">sürüm (v{form.onceki.surumNo + 1})</span>
                </>
              ) : (
                <>
                  Yeni <span className="ince">prompt</span>
                </>
              )}
            </h2>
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
              Prompt <span className="ipucu">değişkenleri {'{{ad}}'} biçiminde yazabilirsin</span>
              <textarea
                className="kod"
                rows={12}
                maxLength={200_000}
                value={form.govde}
                onChange={(o) => setForm({ ...form, govde: o.target.value })}
              />
            </label>
            <label>
              Kullanım notu <span className="ipucu">ne işe yarar, nerede denedin?</span>
              <textarea rows={3} value={form.notlar} onChange={(o) => setForm({ ...form, notlar: o.target.value })} />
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

      <dialog ref={gecmisPenceresi} className="pencere-kutu genis" onClose={() => setGecmisi(null)} aria-labelledby="prompt-gecmis-baslik">
        {gecmisi && (
          <div>
            <h2 id="prompt-gecmis-baslik">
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
                  <p className="proje-tarih">{zamanYaz(s.olusturma)}</p>
                  <pre className="prompt-govde">{s.govde}</pre>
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

      <dialog ref={silPenceresi} className="pencere-kutu" onClose={() => setSilinecek(null)} aria-labelledby="prompt-sil-baslik">
        {silinecek && (
          <div>
            <h2 id="prompt-sil-baslik">
              Kalıcı <span className="ince">silinsin mi?</span>
            </h2>
            <p>
              <strong>{silinecek.baslik}</strong> ve {silinecek.surumNo > 1 ? `${silinecek.surumNo} sürümünün hepsi` : 'tek sürümü'}{' '}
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
                  const p = silinecek;
                  setSilinecek(null);
                  void islem(() => promptZinciriniSil(p));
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
