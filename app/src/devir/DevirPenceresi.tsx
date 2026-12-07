// Devir paketi penceresi (F10). Proje listesinde "Devir paketi…" ile açılır.
// Yeni sohbet promptu önizlenir ve kopyalanabilir; pakete girecek dosyalar seçilir
// (gizli olabilecek adlar varsayılan olarak dışarıda, F10-T03); "Paketi indir" ZIP üretir.
// Dosya seçimi projede hatırlanır (ayar devirSecimi:<proje>, yalnız bu tarayıcıda).
import { useEffect, useRef, useState } from 'react';
import { ayarOku, ayarYaz } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Proje } from '../cekirdek/sema';
import { kopyala } from '../promptlar/PromptlarEkrani';
import { indir } from '../yedek/YedekEkrani';
import {
  dahilMi,
  devirOlustur,
  devirVerisiOku,
  gizliOlabilir,
  hassasIcerikTara,
  kayitliSecim,
  secimAnahtari,
  yeniSohbetPromptu,
  type DevirVerisi,
  type DosyaSecimi,
  type HassasBulgu,
} from './paket';

const boyutYaz = (b: number) =>
  b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

export function DevirPenceresi({ proje, onKapat }: { proje: Proje; onKapat: () => void }) {
  const pencere = useRef<HTMLDialogElement>(null);
  const [veri, setVeri] = useState<DevirVerisi | null>(null);
  const [secim, setSecim] = useState<DosyaSecimi>({});
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);

  useEffect(() => {
    pencere.current?.showModal();
    let iptal = false;
    Promise.all([devirVerisiOku(proje.id), ayarOku<unknown>(secimAnahtari(proje.id))])
      .then(([v, s]) => {
        if (iptal) return;
        setVeri(v);
        setSecim(kayitliSecim(s));
      })
      .catch((h) => !iptal && setHata(hataCevir(h).message));
    return () => {
      iptal = true;
    };
  }, [proje.id]);

  const dosyalar = veri ? veri.dosyalar.filter((d) => !d.copte).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')) : [];
  const dahil = new Set(dosyalar.filter((d) => dahilMi(d, secim)).map((d) => d.id));
  const toplam = dosyalar.filter((d) => dahil.has(d.id)).reduce((t, d) => t + d.boyut, 0);
  const prompt = veri ? yeniSohbetPromptu(veri, new Date().toISOString()) : '';

  // Pakete girecek metinler hassas içerik için taranır (rapor T02); seçim değişince yeniden.
  const [bulgular, setBulgular] = useState<HassasBulgu[]>([]);
  const dahilAnahtari = [...dahil].sort().join(',');
  useEffect(() => {
    if (!veri) return;
    let iptal = false;
    hassasIcerikTara(veri, new Set(dahilAnahtari ? dahilAnahtari.split(',') : []))
      .then((b) => !iptal && setBulgular(b))
      .catch(() => !iptal && setBulgular([]));
    return () => {
      iptal = true;
    };
  }, [veri, dahilAnahtari]);

  const degistir = (id: string, deger: boolean) => setSecim((s) => ({ ...s, [id]: deger }));

  const kopyalaVeBildir = async () => {
    setBilgi((await kopyala(prompt)) ? 'Yeni sohbet promptu kopyalandı.' : 'Kopyalanamadı; metni elle seç.');
  };

  const paketiIndir = async () => {
    if (!veri) return;
    setMesgul(true);
    setHata(null);
    setBilgi(null);
    try {
      const { veri: zip, manifest, ad } = await devirOlustur(veri, dahil);
      indir(zip, ad);
      // Seçim yalnız görünen dosyalar için saklanır; silinmiş dosyaların kaydı taşınmaz.
      await ayarYaz(secimAnahtari(proje.id), Object.fromEntries(dosyalar.map((d) => [d.id, dahil.has(d.id)])));
      setBilgi(
        `${ad} indirildi: ${manifest.girisler.length} dosya` +
          (manifest.haricDosya ? `, ${manifest.haricDosya} proje dosyası dışarıda bırakıldı.` : '.')
      );
    } catch (h) {
      setHata(hataCevir(h).message);
    } finally {
      setMesgul(false);
    }
  };

  return (
    <dialog ref={pencere} className="pencere-kutu genis devir" onClose={onKapat} aria-labelledby="devir-baslik" data-devir={proje.id}>
      <h2 id="devir-baslik">
        Devir <span className="ince">paketi</span>
      </h2>
      <p className="ipucu">
        “{proje.ad}” projesinin özeti, kararları, görevleri, promptları, notları, sürümleri ve seçtiğin dosyalar tek ZIP olur. Yeni bir
        yapay zekâ sohbetinde önce aşağıdaki promptu yapıştır, sonra paketi ekle.
      </p>
      {!veri && !hata && <p className="ince">Yükleniyor…</p>}
      {veri && (
        <>
          <div className="devir-prompt">
            <div className="devir-prompt-ust">
              <label htmlFor="devir-prompt">Yeni sohbet promptu</label>
              <button type="button" className="filtre" onClick={() => void kopyalaVeBildir()}>
                Kopyala
              </button>
            </div>
            <textarea id="devir-prompt" readOnly value={prompt} rows={9} data-devir-prompt />
          </div>

          <fieldset className="dosya-secimi" data-devir-dosyalar>
            <legend>Pakete girecek dosyalar</legend>
            {dosyalar.length === 0 && <span className="ince">Projede dosya yok.</span>}
            {dosyalar.map((d) => (
              <label key={d.id} className="secim">
                <input
                  type="checkbox"
                  checked={dahil.has(d.id)}
                  onChange={(o) => degistir(d.id, o.target.checked)}
                  data-dosya-id={d.id}
                />
                <span>
                  {d.ad} <span className="ince">· {boyutYaz(d.boyut)}</span>
                  {gizliOlabilir(d.ad) && (
                    <span className="rozet gizli" data-gizli>
                      gizli olabilir
                    </span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
          {bulgular.length > 0 && (
            <div className="hassas-uyari" role="status" data-devir-hassas>
              <strong>Hassas bilgi olabilir.</strong> Paylaşmadan önce şu yerleri kontrol et; gerekiyorsa kaydı düzelt ya da dosyayı
              dışarıda bırak:
              <ul>
                {bulgular.slice(0, 8).map((b) => (
                  <li key={b.yer}>
                    {b.yer} <span className="ince">· {b.turler.join(', ')}</span>
                  </li>
                ))}
              </ul>
              {bulgular.length > 8 && <span className="ince">ve {bulgular.length - 8} yer daha.</span>}
            </div>
          )}
          <p className="ipucu" data-devir-ozet>
            {dahil.size} dosya ({boyutYaz(toplam)}) pakete girecek. Paket şifreli değildir: parola, anahtar ya da kişisel bilgi
            içeren dosyaları dışarıda bırak. Çöpteki kayıtlar ve işlem geçmişi girmez.
          </p>
        </>
      )}
      {hata && (
        <p className="form-hatasi" role="alert">
          {hata}
        </p>
      )}
      {bilgi && (
        <p className="ipucu" role="status" data-devir-bilgi>
          {bilgi}
        </p>
      )}
      <div className="kutu-eylemler">
        <button type="button" onClick={() => pencere.current?.close()}>
          Kapat
        </button>
        <button type="button" className="ana-eylem" disabled={!veri || mesgul} onClick={() => void paketiIndir()}>
          {mesgul ? 'Hazırlanıyor…' : 'Paketi indir'}
        </button>
      </div>
    </dialog>
  );
}
