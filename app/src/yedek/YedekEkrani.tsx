// Yedek al ve geri yükle (F11). Adres: #/yedek.
// Geri yüklemede önce dosya denetlenir ve önizlenir; kullanıcı çakışan her proje için
// atla / kopya olarak ekle / üzerine yaz seçer. Üzerine yazmadan önce tüm verinin
// ön yedeği indirilir (veri sözleşmesi). Yazma tek işlemdir; hata olursa hiçbir şey değişmez.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ayarOku, ayarYaz, listele } from '../cekirdek/komutlar';
import { AYAR, ayarDegisti } from '../ayarlar/liste';
import { hataCevir } from '../cekirdek/hatalar';
import type { Proje } from '../cekirdek/sema';
import {
  yedekCoz,
  yedekDosyaAdi,
  yedekOlustur,
  yedekUygula,
  type CakismaSecimi,
  type YedekKapsami,
  type YedekPlani,
} from '../cekirdek/yedek';
import { DURUM_ADI } from '../projeler/liste';

const tarihSaat = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function indir(veri: Uint8Array, ad: string) {
  const adres = URL.createObjectURL(new Blob([veri as BlobPart], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = adres;
  a.download = ad;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(adres), 10_000);
}

const SECIM_ADI: Record<CakismaSecimi, string> = { atla: 'Atla', kopya: 'Kopya olarak ekle', uzerine: 'Üzerine yaz' };

const sayiMetni = (s: YedekPlani['projeler'][number]['sayilar']) =>
  [
    [s.panolar, 'tahta'],
    [s.notlar, 'not'],
    [s.kararlar, 'karar'],
    [s.surumler, 'sürüm'],
    [s.promptlar, 'prompt sürümü'],
    [s.dosyalar, 'dosya'],
    [s.gorevler, 'görev'],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, ad]) => `${n} ${ad}`)
    .join(', ') || 'boş';

export function YedekEkrani() {
  const [projeler, setProjeler] = useState<Proje[] | null>(null);
  const [kapsamTuru, setKapsamTuru] = useState<'tumu' | 'secili'>('tumu');
  const [secili, setSecili] = useState<Set<string>>(new Set());
  const [sonYedek, setSonYedek] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState<'al' | 'coz' | 'yukle' | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [plan, setPlan] = useState<{ plan: YedekPlani; dosyaAdi: string } | null>(null);
  const [secimler, setSecimler] = useState<Record<string, CakismaSecimi>>({});
  const [onay, setOnay] = useState(false);
  const secici = useRef<HTMLInputElement>(null);
  const onayPenceresi = useRef<HTMLDialogElement>(null);

  const yukle = useCallback(() => {
    listele('projeler')
      .then((p) => setProjeler(p.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))))
      .catch((h) => setHata(hataCevir(h).message));
    ayarOku<string>(AYAR.sonYedek)
      .then((t) => setSonYedek(t ?? null))
      .catch(() => undefined);
  }, []);
  useEffect(yukle, [yukle]);

  useEffect(() => {
    const d = onayPenceresi.current;
    if (onay && d && !d.open) d.showModal();
    if (!onay && d?.open) d.close();
  }, [onay]);

  const yedekAl = async () => {
    setHata(null);
    setBilgi(null);
    const kapsam: YedekKapsami = kapsamTuru === 'tumu' ? { tur: 'tumu' } : { tur: 'secili', projeIdler: [...secili] };
    setMesgul('al');
    try {
      const { veri, manifest } = await yedekOlustur(kapsam);
      indir(veri, yedekDosyaAdi(manifest));
      if (kapsam.tur === 'tumu') {
        await ayarYaz(AYAR.sonYedek, manifest.createdAt);
        setSonYedek(manifest.createdAt);
        ayarDegisti();
      }
      setBilgi(`Yedek indirildi: ${manifest.sayilar.projeler} proje, ${manifest.sayilar.dosyalar} dosya.`);
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    setMesgul(null);
  };

  const dosyaSec = async (f: File | undefined) => {
    if (!f) return;
    setHata(null);
    setBilgi(null);
    setPlan(null);
    setMesgul('coz');
    try {
      const p = await yedekCoz(new Uint8Array(await f.arrayBuffer()));
      setPlan({ plan: p, dosyaAdi: f.name });
      setSecimler(Object.fromEntries(p.projeler.filter((x) => x.mevcut).map((x) => [x.proje.id, 'atla' as const])));
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    setMesgul(null);
  };

  const ozet = plan
    ? plan.plan.projeler.reduce(
        (t, p) => {
          const s = p.mevcut ? secimler[p.proje.id] ?? 'atla' : 'ekle';
          t[s]++;
          return t;
        },
        { ekle: 0, atla: 0, kopya: 0, uzerine: 0 }
      )
    : null;

  const geriYukle = async () => {
    if (!plan || !ozet) return;
    setOnay(false);
    setHata(null);
    setMesgul('yukle');
    try {
      if (ozet.uzerine > 0) {
        const on = await yedekOlustur({ tur: 'tumu' });
        indir(on.veri, yedekDosyaAdi(on.manifest, 'pafta-onyedek'));
      }
      const s = await yedekUygula(plan.plan, secimler);
      const parcalar = [
        s.eklenen && `${s.eklenen} proje eklendi`,
        s.kopyalanan && `${s.kopyalanan} proje kopya olarak eklendi`,
        s.uzerineYazilan && `${s.uzerineYazilan} projenin üzerine yazıldı`,
        s.atlanan && `${s.atlanan} proje atlandı`,
      ].filter(Boolean);
      setBilgi(`Geri yükleme tamam: ${parcalar.join(', ')}.`);
      setPlan(null);
      yukle();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    setMesgul(null);
  };

  const yedeklenecek = kapsamTuru === 'tumu' ? (projeler?.length ?? 0) : secili.size;

  return (
    <section className="projeler yedek" aria-label="Yedek">
      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="yedek">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}
      {bilgi && (
        <div className="uyari-seridi bilgi" role="status" data-uyari="yedek-bilgi">
          <span>{bilgi}</span>
          <button type="button" onClick={() => setBilgi(null)}>
            Tamam
          </button>
        </div>
      )}

      <div className="yedek-bolumler">
        <div className="proje-kart yedek-kart" data-bolum="al">
          <h2>
            Yedek <span className="ince">al</span>
          </h2>
          <p className="ipucu">
            {sonYedek ? `Son tam yedek: ${tarihSaat(sonYedek)}.` : 'Henüz tam yedek alınmadı.'} Verilerin yalnız bu
            tarayıcıda duruyor; düzenli yedek al ve dosyayı başka bir yerde sakla.
          </p>
          <div className="filtreler" role="radiogroup" aria-label="Yedek kapsamı">
            {(['tumu', 'secili'] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                className="filtre"
                aria-checked={kapsamTuru === k}
                onClick={() => setKapsamTuru(k)}
              >
                {k === 'tumu' ? 'Tüm projeler' : 'Seçili projeler'}
              </button>
            ))}
          </div>
          {kapsamTuru === 'secili' && (
            <ul className="yedek-secim">
              {projeler?.map((p) => (
                <li key={p.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={secili.has(p.id)}
                      onChange={(o) => {
                        const s = new Set(secili);
                        if (o.target.checked) s.add(p.id);
                        else s.delete(p.id);
                        setSecili(s);
                      }}
                    />
                    <span>{p.ad}</span>
                    <span className="ipucu">{DURUM_ADI[p.durum]}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="ipucu yedek-uyari">
            Yedek şifreli değildir. Parola ya da gizli anahtar içeren notları yedeğe koymadan önce düşün; dosyayı güvenli yerde
            sakla.
          </p>
          <div className="kutu-eylemler">
            <button
              type="button"
              className="ana-eylem"
              disabled={mesgul !== null || yedeklenecek === 0}
              onClick={() => void yedekAl()}
            >
              {mesgul === 'al' ? 'Hazırlanıyor…' : 'Yedeği indir'}
            </button>
          </div>
        </div>

        <div className="proje-kart yedek-kart" data-bolum="yukle">
          <h2>
            Yedekten <span className="ince">geri yükle</span>
          </h2>
          <p className="ipucu">
            Önce dosya denetlenir ve ne olacağı gösterilir; onaylamadan hiçbir şey değişmez. Bir sorun çıkarsa mevcut verin
            olduğu gibi kalır.
          </p>
          <input
            ref={secici}
            type="file"
            accept=".zip,application/zip"
            hidden
            aria-label="Yedek dosyası"
            onChange={(o) => {
              const f = o.target.files?.[0];
              o.target.value = '';
              void dosyaSec(f);
            }}
          />
          <div className="kutu-eylemler">
            <button type="button" disabled={mesgul !== null} onClick={() => secici.current?.click()}>
              {mesgul === 'coz' ? 'Denetleniyor…' : 'Yedek dosyası seç'}
            </button>
          </div>

          {plan && (
            <div className="yedek-plan" data-plan>
              <p>
                <strong>{plan.dosyaAdi}</strong> · {tarihSaat(plan.plan.manifest.createdAt)} ·{' '}
                {plan.plan.manifest.kapsam.tur === 'tumu' ? 'tam yedek' : 'seçili projeler'}
              </p>
              <ul className="yedek-projeler">
                {plan.plan.projeler.map((p) => (
                  <li key={p.proje.id} data-yedek-proje={p.proje.ad}>
                    <div className="yedek-proje-ust">
                      <strong>{p.proje.ad}</strong>
                      <span className={`rozet ${p.mevcut ? 'uyari' : 'yesil'}`}>
                        {p.mevcut ? 'Bu cihazda var' : 'Yeni'}
                      </span>
                    </div>
                    <p className="ipucu">
                      {sayiMetni(p.sayilar)}
                      {p.mevcut && p.mevcut.ad !== p.proje.ad && ` · cihazdaki adı: ${p.mevcut.ad}`}
                    </p>
                    {p.mevcut && (
                      <div className="filtreler kaydirmali" role="radiogroup" aria-label={`${p.proje.ad} için seçim`}>
                        {(['atla', 'kopya', 'uzerine'] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            role="radio"
                            className="filtre"
                            aria-checked={(secimler[p.proje.id] ?? 'atla') === s}
                            onClick={() => setSecimler({ ...secimler, [p.proje.id]: s })}
                          >
                            {SECIM_ADI[s]}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {ozet && ozet.uzerine > 0 && (
                <p className="form-hatasi">
                  Üzerine yazılan projelerin bu cihazdaki hâli silinir. Başlamadan önce tüm verinin ön yedeği indirilecek.
                </p>
              )}
              <div className="kutu-eylemler">
                <button type="button" onClick={() => setPlan(null)}>
                  Vazgeç
                </button>
                <button
                  type="button"
                  className="ana-eylem"
                  disabled={mesgul !== null || !ozet || ozet.ekle + ozet.kopya + ozet.uzerine === 0}
                  onClick={() => setOnay(true)}
                >
                  Geri yükle…
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <dialog ref={onayPenceresi} className="pencere-kutu" onClose={() => setOnay(false)} aria-labelledby="yedek-onay-baslik">
        {onay && ozet && (
          <div>
            <h2 id="yedek-onay-baslik">
              Geri <span className="ince">yüklensin mi?</span>
            </h2>
            <ul className="yedek-ozet">
              {ozet.ekle > 0 && <li>{ozet.ekle} yeni proje eklenecek</li>}
              {ozet.kopya > 0 && <li>{ozet.kopya} proje kopya olarak eklenecek</li>}
              {ozet.uzerine > 0 && <li>{ozet.uzerine} projenin üzerine yazılacak (önce ön yedek inecek)</li>}
              {ozet.atla > 0 && <li>{ozet.atla} proje atlanacak</li>}
            </ul>
            <div className="kutu-eylemler">
              <button type="button" autoFocus onClick={() => setOnay(false)}>
                Vazgeç
              </button>
              <button
                type="button"
                className={`ana-eylem${ozet.uzerine > 0 ? ' tehlike dolu' : ''}`}
                onClick={() => void geriYukle()}
              >
                Geri yükle
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
