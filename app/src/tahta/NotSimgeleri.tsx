// Nota bağlı düğümlerin köşesinde küçük not simgesi (MindMup'taki not işareti gibi).
// Simgeye dokununca düğüm seçilir ve Not paneli açılır. Düğümler kaydırma ve yakınlaştırmayla yer
// değiştirdiği için yerler her karede yeniden okunur; yalnız nota bağlı düğümler ölçülür.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { tahtaTuslariniDurdur, TAHTAYA_EKLI, type TahtaKomutlari } from './DrawnixTahta';

type Ozellikler = {
  komut: RefObject<TahtaKomutlari | null>;
  onAc: (ogeId: string) => void;
};

type Simge = { id: string; x: number; y: number };

const YARICAP = 11;

export function NotSimgeleri({ komut, onAc }: Ozellikler) {
  const kap = useRef<HTMLDivElement>(null);
  const [simgeler, setSimgeler] = useState<Simge[]>([]);

  useEffect(() => {
    let kare = 0;
    let son = '';
    const olc = () => {
      kare = requestAnimationFrame(olc);
      const k = kap.current;
      const yerler = komut.current?.notluYerler() ?? [];
      let yeni: Simge[] = [];
      if (k && yerler.length) {
        const r = k.getBoundingClientRect();
        yeni = yerler
          .map(({ id, kutu }) => ({ id, x: Math.round(kutu.x + kutu.w - r.left), y: Math.round(kutu.y - r.top) }))
          .filter((s) => s.x >= YARICAP && s.y >= YARICAP && s.x <= r.width - YARICAP && s.y <= r.height - YARICAP);
      }
      const anahtar = JSON.stringify(yeni);
      if (anahtar !== son) {
        son = anahtar;
        setSimgeler(yeni);
      }
    };
    olc();
    return () => cancelAnimationFrame(kare);
  }, [komut]);

  return (
    <div ref={kap} className="not-simgeleri">
      {simgeler.map((s) => (
        <button
          key={s.id}
          type="button"
          className={`not-simgesi ${TAHTAYA_EKLI}`}
          data-not-simgesi={s.id}
          aria-label="Düğümün notunu göster"
          title="Notu göster"
          style={{ left: s.x - YARICAP, top: s.y - YARICAP }}
          onPointerDown={(o) => o.stopPropagation()}
          onKeyDown={tahtaTuslariniDurdur}
          onClick={() => onAc(s.id)}
        >
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path d="M3 2h7l3 3v9H3z M10 2v3h3 M5 8h6 M5 11h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        </button>
      ))}
    </div>
  );
}
