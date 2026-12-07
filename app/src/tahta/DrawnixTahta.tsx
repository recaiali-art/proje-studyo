// Drawnix adapter'ı (K-004). Uygulamanın geri kalanı Drawnix'i yalnız bu
// dosya üzerinden tanır; Drawnix sürümü değişirse uyum burada sağlanır.
import { useEffect, useImperativeHandle, useRef, type KeyboardEvent, type Ref } from 'react';
import { Drawnix } from '@drawnix/drawnix';
import {
  addSelectedElement,
  BoardTransforms,
  clearSelectedElement,
  getElementById,
  getRectangleByElements,
  getSelectedElements,
  Path,
  PlaitBoard,
  toHostPointFromViewBoxPoint,
  toScreenPointFromHostPoint,
  Transforms,
  WritableClipboardOperationType,
  type PlaitBoard as Pano,
  type PlaitElement,
} from '@plait/core';
import {
  copyNewNode,
  getDefaultMindNameText,
  getRootLayout,
  getFirstLevelElement,
  insertElementHandleAbstract,
  insertElementHandleRightNodeCount,
  isInRightBranchOfStandardLayout,
  MindElement,
  MindTransforms,
  PlaitMind,
} from '@plait/mind';
import { NOT_ALANI, notluOgeIdleri, ogeMetni } from './liste';
import { altAgacYollari, dalBilgisi, plaitAlanlari, type DalAyari, type DalBilgisi, type Duzen } from './dal';
import { cocukYonu, type Kutu, type Yon } from './hizli';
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

/** `dal`: seçili öğe zihin haritası düğümüyse dal ayarları, değilse null. */
/**
 * Tahtaya ait panel ve şeritlere verilir: Plait tuşları belge düzeyinde dinler; odak panelin bir
 * düğmesindeyken basılan Delete, Backspace ya da harf seçili düğümü silmesin veya düzenlemesin.
 * Esc geçer (paneller onunla kapanır).
 */
export function tahtaTuslariniDurdur(o: KeyboardEvent<HTMLElement>) {
  if (o.key !== 'Escape') o.stopPropagation();
}

export type SeciliOge = { id: string; metin: string; notId: string | null; dal: DalBilgisi | null };

export type TahtaKomutlari = {
  /** Öğeyi nota bağlar (notId null ise bağı kaldırır). Drawnix geçmişine girer; Geri al ile döner. */
  notBagla: (ogeId: string, notId: string | null) => boolean;
  /** Öğeyi seçer ve tahtayı ona göre sığdırır; öğe yoksa false. */
  ogeyiSec: (ogeId: string) => boolean;
  /** Zihin haritası düğümüne ve altındaki dallara dal biçimi yazar; tek geçmiş adımı. */
  dalBicimi: (ogeId: string, ayar: DalAyari) => boolean;
  /** Düğümün bulunduğu haritanın düzenini değiştirir (kökün düzeni). */
  duzen: (ogeId: string, duzen: Duzen) => boolean;
  /** Zihin haritası düğümünün ekrandaki kutusu ve alt dallarının açıldığı yön; düğüm yoksa null. */
  dugumYeri: (ogeId: string) => { kutu: Kutu; yon: Yon; kok: boolean } | null;
  /** Düğüme alt dal ya da kardeş ekler, yeni düğümü seçip yazmaya açar (Tab / Enter ile aynı). */
  hizliEkle: (ogeId: string, tur: 'alt' | 'kardes') => boolean;
  /** Nota bağlı ve şu an çizili öğelerin ekrandaki kutuları (daralmış dalların içindekiler hariç). */
  notluYerler: () => { id: string; kutu: Kutu }[];
  /** Öğeyi görünümü değiştirmeden seçer; öğe yoksa false. */
  yerindeSec: (ogeId: string) => boolean;
};

// Plait, zihin haritasında bir dalı "Çoğalt" (Ctrl+D) ile kopyalayınca onu ayrı bir zihin haritası
// kökü yapar ve aslının tam üstüne koyar; dal boşsa köke Çince "思维导图" yazar. Kopya araç çubuğunun
// altında kalır, seçilemez ve silinemez görünür. Burada dal, aslının hemen altına kardeş olarak
// çoğaltılır (Enter'la kardeş eklemenin kopyalı hâli). Kök, özet düğümü veya başka öğe içeren
// seçimlerde Plait'in kendi davranışı sürer. Tek geçmiş adımıdır; Geri al ile döner.
const ozetMi = (e: PlaitElement) => typeof e.start === 'number' && typeof e.end === 'number';

function dallariKardesOlarakCogalt(b: Pano): boolean {
  const secili = getSelectedElements(b);
  if (!secili.length || !secili.every((e) => MindElement.isMindElement(b, e) && !PlaitMind.isMind(e) && !ozetMi(e))) {
    return false;
  }
  // Sondan başa eklenir; böylece öndeki dalların yolları kaymaz.
  const dallar = getFirstLevelElement(secili)
    .map((e) => ({ e, yol: PlaitBoard.findPath(b, e) }))
    .sort((x, y) => Path.compare(y.yol, x.yol));
  // Sağ/sol dal sayısı ve özet aralıkları eklemeden önce hesaplanır (Plait insertSiblingNode gibi).
  let sagSayilari: unknown[] = [];
  let ozetler = new Map<PlaitElement, unknown>();
  for (const { e, yol } of dallar) {
    if (isInRightBranchOfStandardLayout(e)) sagSayilari = insertElementHandleRightNodeCount(b, yol.slice(0, 1), 1, sagSayilari);
    ozetler = insertElementHandleAbstract(b, Path.next(yol), 1, true, ozetler);
  }
  MindTransforms.setRightNodeCountByRefs(b, sagSayilari);
  MindTransforms.setAbstractsByRefs(b, ozetler);
  const kopyalar: PlaitElement[] = [];
  for (const { e, yol } of dallar) {
    const kopya = copyNewNode(e);
    Transforms.insertNode(b, kopya, Path.next(yol));
    kopyalar.unshift(kopya);
  }
  Transforms.addSelectionWithTemporaryElements(b, kopyalar);
  return true;
}

// Seçim yokken (ya da birden çok öğe seçiliyken) yapıştırılan dal, Plait'te yeni bir zihin haritasının
// kökü olur (adjustNodeToRoot). Dal başlıklıysa kök o başlığı korur; dal boşsa Plait köke Türkçeye
// çevrilemeyen "思维导图" yazar. Burada boş dalın başlığı, yeni haritanın Türkçe varsayılanı ("Ana konu")
// yapılır. Tek öğe seçiliyken yapıştırınca dal onun alt düğümü olur; bu Plait'in davranışında kalır.
type Konu = { children?: unknown[] };
const konuMetni = (dugum: unknown): string => {
  const d = dugum as { text?: unknown; children?: unknown[] };
  if (typeof d?.text === 'string') return d.text;
  return Array.isArray(d?.children) ? d.children.map(konuMetni).join('') : '';
};

function bosDallaraBaslikVer(b: Pano, ogeler: PlaitElement[]): PlaitElement[] {
  return ogeler.map((e) => {
    const veri = e.data as { topic?: Konu } | undefined;
    if (!MindElement.isMindElement(b, e) || PlaitMind.isMind(e) || !veri?.topic || konuMetni(veri.topic)) return e;
    return { ...e, data: { ...veri, topic: { ...veri.topic, children: [{ text: getDefaultMindNameText(b) }] } } };
  });
}

type PanoVerisi = { elements?: PlaitElement[] };
type Ekleyen = (veri: PanoVerisi | undefined, nokta: unknown, islem?: string) => void;

function eklemeyiDuzelt(b: Pano) {
  const pano = b as Pano & { insertFragment: Ekleyen };
  const asil = pano.insertFragment;
  pano.insertFragment = (veri, nokta, islem) => {
    const cogaltma = islem === WritableClipboardOperationType.duplicate;
    if (cogaltma && dallariKardesOlarakCogalt(b)) return;
    // Plait'in dalı yeni kök yapacağı durumlar: çoğaltma ya da tek öğe seçili olmayan yapıştırma.
    if (veri?.elements?.length && (cogaltma || getSelectedElements(b).length !== 1)) {
      veri = { ...veri, elements: bosDallaraBaslikVer(b, veri.elements) };
    }
    asil(veri, nokta, islem);
  };
}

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
    const zihin = oge && MindElement.isMindElement(b, oge) && !ozetMi(oge);
    const bilgi: SeciliOge | null = oge
      ? {
          id: oge.id,
          metin: ogeMetni(oge),
          notId: typeof oge[NOT_ALANI] === 'string' ? (oge[NOT_ALANI] as string) : null,
          dal: zihin ? dalBilgisi(oge, PlaitMind.isMind(oge), getRootLayout(MindElement.getRoot(b, oge))) : null,
        }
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

  // Görünüm kutusundaki dikdörtgen ekran (client) koordinatına çevrilir.
  const ekranKutusu = (b: Pano, oge: PlaitElement): Kutu => {
    const r = getRectangleByElements(b, [oge], false);
    const [x1, y1] = toScreenPointFromHostPoint(b, toHostPointFromViewBoxPoint(b, [r.x, r.y]));
    const [x2, y2] = toScreenPointFromHostPoint(b, toHostPointFromViewBoxPoint(b, [r.x + r.width, r.y + r.height]));
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  };

  // Nota bağlı öğeler tahta her değiştiğinde yeniden bulunur; simgeler her karede yalnız bunları ölçer.
  const notlular = useRef<string[]>([]);

  useImperativeHandle(komutRef, () => ({
    ogeyiSec,
    notluYerler: () => {
      const b = tahta.current;
      if (!b) return [];
      const yerler: { id: string; kutu: Kutu }[] = [];
      for (const id of notlular.current) {
        const oge = getElementById(b, id);
        if (!oge) continue;
        try {
          const kutu = ekranKutusu(b, oge);
          if (kutu.w > 0 && kutu.h > 0) yerler.push({ id, kutu });
        } catch {
          // Daralmış dalın içindeki düğüm çizili değildir; Plait kutusunu veremez.
        }
      }
      return yerler;
    },
    yerindeSec: (ogeId) => {
      const b = tahta.current;
      const oge = b && getElementById(b, ogeId);
      if (!b || !oge) return false;
      clearSelectedElement(b);
      addSelectedElement(b, oge);
      secimBildir();
      return true;
    },
    dugumYeri: (ogeId) => {
      const b = tahta.current;
      const oge = b && getElementById(b, ogeId);
      if (!b || !oge || !MindElement.isMindElement(b, oge) || ozetMi(oge)) return null;
      const kutu = ekranKutusu(b, oge);
      const kok = PlaitMind.isMind(oge);
      let fark = null;
      if (!kok) {
        const ust = ekranKutusu(b, MindElement.getParent(oge));
        fark = { x: kutu.x + kutu.w / 2 - (ust.x + ust.w / 2), y: kutu.y + kutu.h / 2 - (ust.y + ust.h / 2) };
      }
      return { kutu, kok, yon: cocukYonu(getRootLayout(MindElement.getRoot(b, oge)), fark) };
    },
    hizliEkle: (ogeId, tur) => {
      const b = tahta.current;
      const oge = b && getElementById(b, ogeId);
      if (!b || !oge || !MindElement.isMindElement(b, oge) || ozetMi(oge)) return false;
      if (tur === 'alt') MindTransforms.insertChildNode(b, oge);
      else if (!PlaitMind.isMind(oge)) MindTransforms.insertSiblingNode(b, oge);
      else return false;
      return true;
    },
    notBagla: (ogeId, notId) => {
      const b = tahta.current;
      const oge = b && getElementById(b, ogeId);
      if (!b || !oge) return false;
      Transforms.setNode(b, { [NOT_ALANI]: notId }, PlaitBoard.findPath(b, oge));
      secimBildir();
      return true;
    },
    dalBicimi: (ogeId, ayar) => {
      const b = tahta.current;
      const oge = b && getElementById(b, ogeId);
      if (!b || !oge || !MindElement.isMindElement(b, oge)) return false;
      const alanlar = plaitAlanlari(ayar);
      // Aynı anda yapılan setNode'lar Plait geçmişinde tek adım olur; Geri al hepsini döndürür.
      for (const yol of altAgacYollari(oge, PlaitBoard.findPath(b, oge))) Transforms.setNode(b, alanlar, yol);
      secimBildir();
      return true;
    },
    duzen: (ogeId, duzen) => {
      const b = tahta.current;
      const oge = b && getElementById(b, ogeId);
      if (!b || !oge || !MindElement.isMindElement(b, oge)) return false;
      // Plait'in düzen dönüşümü seçili öğelere uygulanır ve alt düğümlerin uyumsuz düzenlerini düzeltir;
      // geçici olarak kök seçilir, sonra seçim geri verilir.
      const kok = MindElement.getRoot(b, oge);
      const onceki = getSelectedElements(b).map((e) => e.id);
      clearSelectedElement(b);
      addSelectedElement(b, kok);
      MindTransforms.setLayout(b, duzen);
      // Düzen değişince harita görünümün dışına taşabilir (ör. aşağı düzende dallar kökün altına iner).
      // Plait yeni yerleşimi çizdikten sonra sığdırılır; hemen çağrılırsa düğümler henüz bulunamaz.
      window.setTimeout(() => {
        if (tahta.current === b) BoardTransforms.fitViewport(b);
      }, 50);
      clearSelectedElement(b);
      for (const id of onceki) {
        const e = getElementById(b, id);
        if (e) addSelectedElement(b, e);
      }
      secimBildir();
      return true;
    },
  }));

  // Erişilebilirlik (F12-T04), Drawnix kaynağına dokunmadan (K-004):
  // - Tema seçicisinin ve çizim alanının adı yok; ekran okuyucu için ad verilir.
  // - Yakınlaştırma yüzdesi (menüyü açar) bir div; düğme rolü alır, Tab ile ulaşılır, adı görünen yüzdedir.
  // Drawnix bunları yeniden çizerse gözlemci yine düzeltir.
  const kap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = kap.current;
    if (!k) return;
    const duzelt = () => {
      for (const s of k.querySelectorAll('.theme-toolbar select:not([aria-label])')) s.setAttribute('aria-label', 'Tahta teması');
      // Çizim alanı Chrome'da zaten Tab ile odaklanır (kaydırılabilir alan); bu açıkça yazılır ve ad verilir.
      for (const v of k.querySelectorAll('.viewport-container:not([role])')) {
        v.setAttribute('role', 'region');
        v.setAttribute('aria-label', 'Çizim alanı');
        v.setAttribute('tabindex', '0');
      }
      for (const z of k.querySelectorAll('.zoom-menu-trigger:not([role])')) {
        z.setAttribute('role', 'button');
        z.setAttribute('tabindex', '0');
        z.setAttribute('aria-haspopup', 'menu');
        // Görünen metin "100%"; "Ekrana sığdır" adı onunla çelişir. Ad metinden gelir, title açıklama olur.
        z.removeAttribute('aria-label');
      }
    };
    duzelt();
    const gozlem = new MutationObserver(duzelt);
    gozlem.observe(k, { childList: true, subtree: true });
    return () => gozlem.disconnect();
  }, []);

  // Drawnix araç düğmeleri yalnız işaretçi (pointerup) olayını dinler; klavyede Enter/Boşluk
  // hiçbir şey yapmaz. Sarmalayıcı bu tuşları aynı işaretçi olayına çevirir; araçlar (radyo) da
  // Enter ya da Boşlukla seçilir. (Drawnix'in tek harf kısayolları yalnız fare tahtanın üstündeyken çalışır.)
  const klavye = (o: KeyboardEvent<HTMLDivElement>) => {
    if ((o.key !== 'Enter' && o.key !== ' ') || o.altKey || o.ctrlKey || o.metaKey) return;
    const h = o.target as HTMLElement;
    // Araç (radyo) olayları input'u saran label'da dinlenir.
    const hedef = h.matches('.drawnix input.tool-icon_type_radio')
      ? h.closest<HTMLElement>('label')
      : h.closest<HTMLElement>('.drawnix .tool-icon_type_button, .drawnix .zoom-menu-trigger');
    if (!hedef) return;
    o.preventDefault();
    o.stopPropagation();
    const secenek = { bubbles: true, cancelable: true, pointerType: 'mouse', isPrimary: true, button: 0 };
    hedef.dispatchEvent(new PointerEvent('pointerdown', secenek));
    hedef.dispatchEvent(new PointerEvent('pointerup', secenek));
  };

  // Drawnix'in kendi türleri (@plait/*) uygulamaya sızdırılmaz.
  const ozellikler: Record<string, unknown> = {
    value: deger.children,
    viewport: deger.viewport,
    theme: deger.theme,
    // Türkçe çeviri Drawnix'e yama 0002 ile eklenir (docs/yamalar/).
    initialLanguage: 'tr',
    tutorial: false,
    onChange: (yeni: unknown) => {
      notlular.current = notluOgeIdleri((yeni as TahtaVerisi).children);
      onDegis(yeni as TahtaVerisi);
      secimBildir();
    },
    onSelectionChange: () => secimBildir(),
    afterInit: (b: Pano) => {
      tahta.current = b;
      notlular.current = notluOgeIdleri(b.children);
      eklemeyiDuzelt(b);
      // Tahta ilk kez çizildikten sonra seçilir; öncesinde seçim görünmez.
      if (ilkSecim) window.setTimeout(() => ogeyiSec(ilkSecim), 0);
    },
  };
  return (
    <div className="ps-tahta" ref={kap} onKeyDown={klavye}>
      <Drawnix {...ozellikler} />
    </div>
  );
}
