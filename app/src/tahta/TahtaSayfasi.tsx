// Projenin tahtaları (F4): sekmeler, yeni tahta, yeniden adlandırma, çöp.
// Adres: #/p/<proje> (son açılan tahta) ya da #/p/<proje>/t/<pano>.
// Her tahtanın içeriği ve görünümü ayrı panoda durur (F4-T05). Açık tahta
// çöpe atılamaz (bekleyen kaydı kendi panosuna yazılsın diye); önce başka tahtaya geçilir.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ayarOku, ayarYaz, ekle, guncelle, kaliciSil, listele, oku } from '../cekirdek/komutlar';
import { hataCevir } from '../cekirdek/hatalar';
import type { Pano } from '../cekirdek/sema';
import { KAYIT_KANALI, TahtaEkrani, type Kayit } from './TahtaEkrani';
import { acilacakPano, yeniTahtaAdi } from './liste';

const sonPanoAnahtari = (projeId: string) => `sonPano:${projeId}`;
const sirala = (p: Pano[]) => p.sort((a, b) => a.olusturma.localeCompare(b.olusturma));


function haberVer(p: Pano) {
  if (typeof BroadcastChannel === 'undefined') return;
  const k = new BroadcastChannel(KAYIT_KANALI);
  k.postMessage({ panoId: p.id, rev: p.rev });
  k.close();
}

type Ozellikler = { projeId: string; panoId: string | null; ogeId?: string; onKayit: (k: Kayit) => void };

export function TahtaSayfasi({ projeId, panoId, ogeId, onKayit }: Ozellikler) {
  const [panolar, setPanolar] = useState<Pano[] | null>(null);
  const [aktif, setAktif] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [yonetim, setYonetim] = useState(false);
  const [adForm, setAdForm] = useState<{ pano: Pano; ad: string } | null>(null);
  const [formHatasi, setFormHatasi] = useState<string | null>(null);
  const [silinecek, setSilinecek] = useState<Pano | null>(null);
  const yonetimPenceresi = useRef<HTMLDialogElement>(null);
  const adPenceresi = useRef<HTMLDialogElement>(null);
  const silPenceresi = useRef<HTMLDialogElement>(null);

  const yukle = useCallback(async () => {
    const hepsi = sirala(await listele('panolar', projeId));
    let etkin = hepsi.filter((p) => !p.copte);
    if (!etkin.length) {
      // Projenin hiç tahtası yoksa (ör. hepsi çöpte) yeni bir tane açılır.
      const yeni = await ekle('panolar', { projeId, ad: yeniTahtaAdi(hepsi.map((p) => p.ad)), motor: 'drawnix', icerik: { children: [] } });
      hepsi.push(yeni);
      etkin = [yeni];
    }
    setPanolar(hepsi);
    return etkin;
  }, [projeId]);

  // Adres ya da proje değişince açılacak tahtayı seç.
  useEffect(() => {
    let iptal = false;
    (async () => {
      const etkin = await yukle();
      const son = await ayarOku<string>(sonPanoAnahtari(projeId)).catch(() => undefined);
      const secilen = acilacakPano(etkin, panoId, son)!;
      if (iptal) return;
      setAktif(secilen.id);
      void ayarYaz(sonPanoAnahtari(projeId), secilen.id).catch(() => undefined);
    })().catch((h) => !iptal && setHata(hataCevir(h).message));
    return () => {
      iptal = true;
    };
  }, [projeId, panoId, yukle]);

  const pencere = (r: React.RefObject<HTMLDialogElement | null>, acik: boolean) => {
    const d = r.current;
    if (acik && d && !d.open) d.showModal();
    if (!acik && d?.open) d.close();
  };
  useEffect(() => pencere(yonetimPenceresi, yonetim), [yonetim]);
  useEffect(() => pencere(adPenceresi, adForm !== null), [adForm]);
  useEffect(() => pencere(silPenceresi, silinecek !== null), [silinecek]);

  const islem = async (is: () => Promise<unknown>) => {
    setHata(null);
    try {
      await is();
    } catch (h) {
      setHata(hataCevir(h).message);
    }
    await yukle().catch((h) => setHata(hataCevir(h).message));
  };

  const yeniTahta = () =>
    void islem(async () => {
      const yeni = await ekle('panolar', {
        projeId,
        ad: yeniTahtaAdi((panolar ?? []).map((p) => p.ad)),
        motor: 'drawnix',
        icerik: { children: [] },
      });
      window.location.hash = `/p/${projeId}/t/${yeni.id}`;
    });

  const adKaydet = async (o: FormEvent) => {
    o.preventDefault();
    if (!adForm) return;
    try {
      // Açık tahta bu arada kaydetmiş olabilir: güncel sürümle yaz, içerik değişmez.
      const guncel = await oku('panolar', adForm.pano.id);
      if (!guncel) throw new Error('Tahta bulunamadı');
      const yeni = await guncelle('panolar', guncel.id, guncel.rev, { ad: adForm.ad.trim() });
      haberVer(yeni);
      setAdForm(null);
      await yukle();
    } catch (h) {
      setFormHatasi(hataCevir(h).message);
    }
  };

  const copeAt = (p: Pano) =>
    void islem(async () => {
      const guncel = await oku('panolar', p.id);
      if (guncel) await guncelle('panolar', guncel.id, guncel.rev, { copte: true });
    });

  if (!panolar || !aktif) {
    return hata ? (
      <div className="uyari-seridi" role="alert" data-uyari="tahta">
        <span>{hata}</span>
      </div>
    ) : null;
  }
  const etkin = panolar.filter((p) => !p.copte);
  const copte = panolar.filter((p) => p.copte);

  return (
    <>
      <nav className="tahta-sekmeleri" aria-label="Tahtalar">
        <div className="tahta-sekme-listesi" role="list">
          {etkin.map((p) => (
            <a
              key={p.id}
              role="listitem"
              className={`tahta-sekme${p.id === aktif ? ' secili' : ''}`}
              href={`#/p/${projeId}/t/${p.id}`}
              aria-current={p.id === aktif ? 'page' : undefined}
              data-pano-id={p.id}
            >
              {p.ad}
            </a>
          ))}
        </div>
        <button type="button" className="tahta-sekme ekle" onClick={yeniTahta} aria-label="Yeni tahta">
          +
        </button>
        <button type="button" className="tahta-sekme" onClick={() => setYonetim(true)}>
          Tahtalar{copte.length > 0 && <span className="sayi"> · çöpte {copte.length}</span>}
        </button>
      </nav>

      {hata && (
        <div className="uyari-seridi" role="alert" data-uyari="tahta">
          <span>{hata}</span>
          <button type="button" onClick={() => setHata(null)}>
            Tamam
          </button>
        </div>
      )}

      <TahtaEkrani key={aktif} projeId={projeId} panoId={aktif} onKayit={onKayit} ogeId={aktif === panoId ? ogeId : undefined} />

      <dialog ref={yonetimPenceresi} className="pencere-kutu" onClose={() => setYonetim(false)} aria-labelledby="tahtalar-baslik">
        {yonetim && (
          <div>
            <h2 id="tahtalar-baslik">
              Proje <span className="ince">tahtaları</span>
            </h2>
            <ul className="tahta-yonetim">
              {etkin.map((p) => (
                <li key={p.id} data-tahta={p.ad}>
                  <span className="tahta-adi">
                    {p.ad}
                    {p.id === aktif && <span className="ipucu"> · açık</span>}
                  </span>
                  <span className="tahta-eylemler">
                    <button
                      type="button"
                      onClick={() => {
                        setFormHatasi(null);
                        setAdForm({ pano: p, ad: p.ad });
                      }}
                    >
                      Yeniden adlandır
                    </button>
                    <button
                      type="button"
                      disabled={p.id === aktif}
                      title={p.id === aktif ? 'Açık tahta çöpe atılamaz; önce başka tahtaya geç' : undefined}
                      onClick={() => copeAt(p)}
                    >
                      Çöpe at
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            {copte.length > 0 && (
              <>
                <h3 className="tahta-cop-baslik">Çöp</h3>
                <ul className="tahta-yonetim">
                  {copte.map((p) => (
                    <li key={p.id} data-tahta={p.ad} data-copte>
                      <span className="tahta-adi">{p.ad}</span>
                      <span className="tahta-eylemler">
                        <button type="button" onClick={() => void islem(() => guncelle('panolar', p.id, p.rev, { copte: false }))}>
                          Geri al
                        </button>
                        <button type="button" className="tehlike" onClick={() => setSilinecek(p)}>
                          Kalıcı sil…
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="kutu-eylemler">
              <button type="button" className="ana-eylem" autoFocus onClick={() => setYonetim(false)}>
                Kapat
              </button>
            </div>
          </div>
        )}
      </dialog>

      <dialog ref={adPenceresi} className="pencere-kutu" onClose={() => setAdForm(null)} aria-labelledby="tahta-ad-baslik">
        {adForm && (
          <form onSubmit={(o) => void adKaydet(o)}>
            <h2 id="tahta-ad-baslik">
              Tahtayı <span className="ince">adlandır</span>
            </h2>
            <label>
              Ad
              <input required maxLength={120} value={adForm.ad} onChange={(o) => setAdForm({ ...adForm, ad: o.target.value })} autoFocus />
            </label>
            {formHatasi && (
              <p className="form-hatasi" role="alert">
                {formHatasi}
              </p>
            )}
            <div className="kutu-eylemler">
              <button type="button" onClick={() => setAdForm(null)}>
                Vazgeç
              </button>
              <button type="submit" className="ana-eylem">
                Kaydet
              </button>
            </div>
          </form>
        )}
      </dialog>

      <dialog ref={silPenceresi} className="pencere-kutu" onClose={() => setSilinecek(null)} aria-labelledby="tahta-sil-baslik">
        {silinecek && (
          <div>
            <h2 id="tahta-sil-baslik">
              Kalıcı <span className="ince">silinsin mi?</span>
            </h2>
            <p>
              <strong>{silinecek.ad}</strong> tahtası ve üzerindeki her şey kalıcı olarak silinecek. Bu geri alınamaz.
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
                  void islem(() => kaliciSil('panolar', p.id, p.rev));
                }}
              >
                Kalıcı olarak sil
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
