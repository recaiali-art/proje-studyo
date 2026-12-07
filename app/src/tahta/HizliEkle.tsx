// Seçili zihin haritası düğümünün yanında "+ Alt dal" ve "+ Kardeş" düğmeleri (MindMup benzeri).
// Klavyedeki Tab / Enter ile aynı Plait dönüşümünü kullanır; Drawnix'e dokunmaz (K-004).
// Düğüm kaydırma ve yakınlaştırmayla yer değiştirdiği için yer her karede yeniden okunur.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { tahtaTuslariniDurdur, TAHTAYA_EKLI, type SeciliOge, type TahtaKomutlari } from './DrawnixTahta';
import { icinde, seritKonumu } from './hizli';

type Ozellikler = {
  secili: SeciliOge | null;
  komut: RefObject<TahtaKomutlari | null>;
};

type Yer = { x: number; y: number; ust: boolean; sagaHizali: boolean; kok: boolean };

const PAY = 24;

export function HizliEkle({ secili, komut }: Ozellikler) {
  const kap = useRef<HTMLDivElement>(null);
  const [yer, setYer] = useState<Yer | null>(null);
  const id = secili?.dal ? secili.id : null;

  useEffect(() => {
    if (!id) {
      setYer(null);
      return;
    }
    let kare = 0;
    let son = '';
    const olc = () => {
      kare = requestAnimationFrame(olc);
      const k = kap.current;
      const d = komut.current?.dugumYeri(id);
      // Metin yazılırken şerit gizlenir; yazı alanının üstüne binmesin.
      const yaziliyor = !!document.activeElement?.closest('.ps-tahta [contenteditable="true"]');
      let yeni: Yer | null = null;
      if (k && d && !yaziliyor) {
        const r = k.getBoundingClientRect();
        const n = seritKonumu({ ...d.kutu, x: d.kutu.x - r.left, y: d.kutu.y - r.top }, d.yon);
        if (icinde(n, { w: r.width, h: r.height }, PAY)) {
          yeni = { ...n, x: Math.round(n.x), y: Math.round(n.y), kok: d.kok };
        }
      }
      const anahtar = JSON.stringify(yeni);
      if (anahtar !== son) {
        son = anahtar;
        setYer(yeni);
      }
    };
    olc();
    return () => cancelAnimationFrame(kare);
  }, [id, komut]);

  const ekle = (tur: 'alt' | 'kardes') => {
    if (id) komut.current?.hizliEkle(id, tur);
  };

  return (
    <div ref={kap} className="hizli-ekle">
      {yer && (
        <div
          className={`hizli-ekle-serit ${TAHTAYA_EKLI}`}
          role="group"
          aria-label="Hızlı ekle"
          data-ust={yer.ust ? '' : undefined}
          data-saga={yer.sagaHizali ? '' : undefined}
          style={{ left: yer.x, top: yer.y }}
          // Plait'in tahtadaki işaretçi dinleyicileri tıklamayı seçim değişikliği saymasın.
          onPointerDown={(o) => o.stopPropagation()}
          onKeyDown={tahtaTuslariniDurdur}
        >
          <button type="button" data-hizli="alt" title="Alt dal ekle (Tab)" onClick={() => ekle('alt')}>
            + Alt dal
          </button>
          {!yer.kok && (
            <button type="button" data-hizli="kardes" title="Kardeş dal ekle (Enter)" onClick={() => ekle('kardes')}>
              + Kardeş
            </button>
          )}
        </div>
      )}
    </div>
  );
}
