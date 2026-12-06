// Drawnix adapter'ı (K-004). Uygulamanın geri kalanı Drawnix'i yalnız bu
// dosya üzerinden tanır; Drawnix sürümü değişirse uyum burada sağlanır.
import { useEffect, useRef } from 'react';
import { Drawnix } from '@drawnix/drawnix';
import { dosyaSiniriKur } from '../dosya-siniri';
// K-008 görünümü ve dar ekran düzeni; Drawnix kaynağına dokunmadan.
import './drawnix-tema.css';

export type TahtaVerisi = {
  children: unknown[];
  viewport?: unknown;
  theme?: unknown;
};

type Ozellikler = {
  deger: TahtaVerisi;
  onDegis: (deger: TahtaVerisi) => void;
  /** Sınırı aşan dosya reddedilince Türkçe uyarı metniyle çağrılır (K-010). */
  onUyari: (metin: string) => void;
};

export function DrawnixTahta({ deger, onDegis, onUyari }: Ozellikler) {
  // Dosya boyutu sınırları Drawnix'e dosya ulaşmadan önce uygulanır.
  const uyariRef = useRef(onUyari);
  uyariRef.current = onUyari;
  useEffect(() => dosyaSiniriKur((metin) => uyariRef.current(metin)), []);

  // Menü → Aç ile .drawnix olmayan bir dosya (ör. dışa aktarılan PNG) seçilince Drawnix
  // yakalanmamış "invalid file" hatası atar ve sessiz kalır; burada Türkçe uyarıya çevrilir.
  useEffect(() => {
    const yakala = (o: PromiseRejectionEvent) => {
      const mesaj = o.reason instanceof Error ? o.reason.message : String(o.reason);
      if (mesaj !== 'Error: invalid file') return;
      o.preventDefault();
      uyariRef.current('Bu dosya bir tahta dosyası değil. "Aç" yalnız "Farklı kaydet" ile kaydedilen .drawnix dosyalarını açar; görsel eklemek için Görsel aracını kullan.');
    };
    window.addEventListener('unhandledrejection', yakala);
    return () => window.removeEventListener('unhandledrejection', yakala);
  }, []);

  // Drawnix'in kendi türleri (@plait/*) uygulamaya sızdırılmaz.
  const ozellikler: Record<string, unknown> = {
    value: deger.children,
    viewport: deger.viewport,
    theme: deger.theme,
    // Türkçe çeviri Drawnix'e yama 0002 ile eklenir (docs/yamalar/).
    initialLanguage: 'tr',
    tutorial: false,
    onChange: (yeni: unknown) => onDegis(yeni as TahtaVerisi),
  };
  return (
    <div className="ps-tahta">
      <Drawnix {...ozellikler} />
    </div>
  );
}
