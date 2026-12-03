// Dosya boyutu sınırları (K-010). Drawnix kaynağına dokunmadan (K-004),
// dosyanın Drawnix'e ulaştığı üç yolu tarayıcı düzeyinde denetler:
//   1. Sürükle-bırak ve yapıştırma (capture aşamasında, Drawnix'ten önce)
//   2. Windows Chrome/Edge: showOpenFilePicker (browser-fs-access yerel yolu)
//   3. Android Chrome: gizli <input type="file"> (browser-fs-access yedek yolu)
// Sınırı aşan dosya reddedilir, Drawnix'e hiç verilmez ve Türkçe uyarı gösterilir.

const MiB = 1024 * 1024;

export const SINIR = {
  /** Tek ek dosya (bugün: tahtaya eklenen görsel). */
  ekDosya: 25 * MiB,
  /** Pano/proje JSON'u (açılan .drawnix/.json dosyası ve kaydedilen tahta). */
  panoJson: 20 * MiB,
  /** Açılmış yedek toplamı; geri yükleme (F11) açmadan önce bunu denetler. */
  acilmisYedek: 250 * MiB,
} as const;

export type SinirTuru = keyof typeof SINIR;

const TUR_ADI: Record<SinirTuru, string> = {
  ekDosya: 'Ek dosya',
  panoJson: 'Pano dosyası',
  acilmisYedek: 'Açılmış yedek',
};

/** 1536 → "1,5 MiB" (Türkçe ondalık virgül). */
export function boyutYaz(bayt: number): string {
  const mib = bayt / MiB;
  return `${mib.toLocaleString('tr-TR', { maximumFractionDigits: mib < 10 ? 1 : 0 })} MiB`;
}

/** Dosya adına göre hangi sınırın uygulanacağı. */
export function dosyaTuru(ad: string): SinirTuru {
  return /\.(drawnix|json)$/i.test(ad) ? 'panoJson' : 'ekDosya';
}

/** Sınır aşılmışsa Türkçe uyarı metni, aşılmamışsa null. */
export function sinirDenetle(bayt: number, tur: SinirTuru, ad?: string): string | null {
  if (bayt <= SINIR[tur]) return null;
  const kim = ad ? `“${ad}”` : TUR_ADI[tur].toLocaleLowerCase('tr-TR');
  return `${kim} çok büyük (${boyutYaz(bayt)}). ${TUR_ADI[tur]} en çok ${boyutYaz(SINIR[tur])} olabilir; dosya eklenmedi.`;
}

function dosyalariDenetle(dosyalar: ArrayLike<File> | null | undefined): string | null {
  if (!dosyalar) return null;
  for (const dosya of Array.from(dosyalar)) {
    const uyari = sinirDenetle(dosya.size, dosyaTuru(dosya.name), dosya.name);
    if (uyari) return uyari;
  }
  return null;
}

// Reddedilen seçimde Drawnix'in beklediği söz hiç sonuçlanmaz: Drawnix
// iptali yakalamadığı için hata fırlatmak konsolda yakalanmamış hata bırakırdı.
// Sonuç: hiçbir şey eklenmez, ekranda yalnız bizim uyarımız görünür.
const hicSonuclanmayan = <T,>() => new Promise<T>(() => undefined);

type DosyaSecici = (secenek?: unknown) => Promise<FileSystemFileHandle[]>;

/**
 * Denetimleri kurar; kaldırma fonksiyonu döndürür.
 * onUyari, reddedilen her dosya için bir kez çağrılır.
 */
export function dosyaSiniriKur(onUyari: (metin: string) => void): () => void {
  const pencere = window as unknown as { showOpenFilePicker?: DosyaSecici };

  // 1. Sürükle-bırak ve yapıştırma.
  const birakma = (olay: DragEvent) => {
    const uyari = dosyalariDenetle(olay.dataTransfer?.files);
    if (!uyari) return;
    olay.preventDefault(); // tarayıcı dosyayı yeni sekmede de açmasın
    olay.stopImmediatePropagation();
    onUyari(uyari);
  };
  const yapistirma = (olay: ClipboardEvent) => {
    const uyari = dosyalariDenetle(olay.clipboardData?.files);
    if (!uyari) return;
    olay.preventDefault();
    olay.stopImmediatePropagation();
    onUyari(uyari);
  };

  // 3. Android: gizli input'un change olayı window'a capture'da önce ulaşır.
  // Olay durdurulur, input kaldırılır; browser-fs-access dosyayı hiç görmez.
  const secim = (olay: Event) => {
    const hedef = olay.target;
    if (!(hedef instanceof HTMLInputElement) || hedef.type !== 'file') return;
    const uyari = dosyalariDenetle(hedef.files);
    if (!uyari) return;
    olay.stopImmediatePropagation();
    hedef.remove();
    onUyari(uyari);
  };

  // 2. Windows Chrome/Edge: yerel dosya seçici.
  const asil = pencere.showOpenFilePicker;
  if (asil) {
    const sarili: DosyaSecici = async (secenek) => {
      const tutamaclar = await asil.call(window, secenek);
      for (const tutamac of tutamaclar) {
        const dosya = await tutamac.getFile();
        const uyari = sinirDenetle(dosya.size, dosyaTuru(dosya.name), dosya.name);
        if (uyari) {
          onUyari(uyari);
          return hicSonuclanmayan<FileSystemFileHandle[]>();
        }
      }
      return tutamaclar;
    };
    pencere.showOpenFilePicker = sarili;
  }

  window.addEventListener('drop', birakma, true);
  window.addEventListener('paste', yapistirma, true);
  window.addEventListener('change', secim, true);

  return () => {
    window.removeEventListener('drop', birakma, true);
    window.removeEventListener('paste', yapistirma, true);
    window.removeEventListener('change', secim, true);
    if (asil) pencere.showOpenFilePicker = asil;
  };
}

/**
 * Kaydedilecek tahtanın yaklaşık JSON boyutu (UTF-16 karakter sayısı;
 * görseller base64 olduğundan bayta çok yakındır).
 */
export function tahtaBoyutu(deger: unknown): number {
  try {
    return JSON.stringify(deger).length;
  } catch {
    return 0;
  }
}
