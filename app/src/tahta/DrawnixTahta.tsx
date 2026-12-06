// Drawnix adapter'ı (K-004). Uygulamanın geri kalanı Drawnix'i yalnız bu
// dosya üzerinden tanır; Drawnix sürümü değişirse uyum burada sağlanır.
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { Drawnix } from '@drawnix/drawnix';
import {
  addSelectedElement,
  BoardTransforms,
  clearSelectedElement,
  getElementById,
  getSelectedElements,
  PlaitBoard,
  Transforms,
  type PlaitBoard as Pano,
} from '@plait/core';
import { NOT_ALANI, ogeMetni } from './liste';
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
  /** Tek öğe seçilince (ya da seçili öğe değişince) çağrılır; seçim yoksa veya birden çoksa null. */
  onSecim?: (oge: SeciliOge | null) => void;
  /** Tahtaya uygulamadan verilen komutlar (not bağı, öğeyi seçme). */
  komutRef?: Ref<TahtaKomutlari>;
  /** Açılınca seçilecek öğe (not ekranındaki "Tahtada" bağlantısından gelir). */
  ilkSecim?: string;
};

/**
 * Tahtanın dışındaki ama ona ait arayüze (not şeridi, not seçici) verilen sınıf: Plait buraya
 * tıklanınca seçimi temizlemez (@plait/core ATTACHED_ELEMENT_CLASS_NAME).
 */
export const TAHTAYA_EKLI = 'plait-board-attached';

export type SeciliOge = { id: string; metin: string; notId: string | null };

export type TahtaKomutlari = {
  /** Öğeyi nota bağlar (notId null ise bağı kaldırır). Drawnix geçmişine girer; Geri al ile döner. */
  notBagla: (ogeId: string, notId: string | null) => boolean;
  /** Öğeyi seçer ve tahtayı ona göre sığdırır; öğe yoksa false. */
  ogeyiSec: (ogeId: string) => boolean;
};

export function DrawnixTahta({ deger, onDegis, onUyari, onSecim, komutRef, ilkSecim }: Ozellikler) {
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

  // Seçim: tek öğe seçiliyse kimliği, metni ve not bağı bildirilir.
  const tahta = useRef<Pano | null>(null);
  const secimRef = useRef(onSecim);
  secimRef.current = onSecim;
  const sonSecim = useRef('');
  const secimBildir = () => {
    const b = tahta.current;
    if (!b || !secimRef.current) return;
    const secili = getSelectedElements(b);
    const oge = secili.length === 1 ? secili[0] : null;
    const bilgi: SeciliOge | null = oge
      ? { id: oge.id, metin: ogeMetni(oge), notId: typeof oge[NOT_ALANI] === 'string' ? (oge[NOT_ALANI] as string) : null }
      : null;
    const anahtar = JSON.stringify(bilgi);
    if (anahtar === sonSecim.current) return;
    sonSecim.current = anahtar;
    secimRef.current(bilgi);
  };

  const ogeyiSec = (ogeId: string) => {
    const b = tahta.current;
    const oge = b && getElementById(b, ogeId);
    if (!b || !oge) return false;
    BoardTransforms.fitViewport(b);
    clearSelectedElement(b);
    addSelectedElement(b, oge);
    secimBildir();
    return true;
  };

  useImperativeHandle(komutRef, () => ({
    ogeyiSec,
    notBagla: (ogeId, notId) => {
      const b = tahta.current;
      const oge = b && getElementById(b, ogeId);
      if (!b || !oge) return false;
      Transforms.setNode(b, { [NOT_ALANI]: notId }, PlaitBoard.findPath(b, oge));
      secimBildir();
      return true;
    },
  }));

  // Drawnix'in kendi türleri (@plait/*) uygulamaya sızdırılmaz.
  const ozellikler: Record<string, unknown> = {
    value: deger.children,
    viewport: deger.viewport,
    theme: deger.theme,
    // Türkçe çeviri Drawnix'e yama 0002 ile eklenir (docs/yamalar/).
    initialLanguage: 'tr',
    tutorial: false,
    onChange: (yeni: unknown) => {
      onDegis(yeni as TahtaVerisi);
      secimBildir();
    },
    onSelectionChange: () => secimBildir(),
    afterInit: (b: Pano) => {
      tahta.current = b;
      // Tahta ilk kez çizildikten sonra seçilir; öncesinde seçim görünmez.
      if (ilkSecim) window.setTimeout(() => ogeyiSec(ilkSecim), 0);
    },
  };
  return (
    <div className="ps-tahta">
      <Drawnix {...ozellikler} />
    </div>
  );
}
