// Çekirdeğin kullanıcıya gösterilebilir hataları. Ekran yalnız `mesaj`ı gösterir;
// `tur` ekranın ne yapacağını seçer (ör. çakışmada "yeniden yükle" önerisi).

export type HataTuru = 'dogrulama' | 'cakisma' | 'bulunamadi' | 'kota' | 'surum' | 'bilinmeyen';

export class DepoHatasi extends Error {
  readonly tur: HataTuru;
  readonly ayrintilar: string[];

  constructor(tur: HataTuru, mesaj: string, ayrintilar: string[] = []) {
    super(mesaj);
    this.name = 'DepoHatasi';
    this.tur = tur;
    this.ayrintilar = ayrintilar;
  }
}

/** IndexedDB'nin İngilizce hatalarını Türkçe DepoHatasi'na çevirir. */
export function hataCevir(hata: unknown): DepoHatasi {
  if (hata instanceof DepoHatasi) return hata;
  const ad = (hata as { name?: string } | null)?.name;
  if (ad === 'QuotaExceededError') {
    return new DepoHatasi(
      'kota',
      'Cihazda yer kalmadı, kaydedilemedi. Değişikliklerin ekranda duruyor; yer açıp yeniden dene ya da yedek al.'
    );
  }
  if (ad === 'VersionError') {
    return new DepoHatasi(
      'surum',
      "Bu tarayıcıda Pafta'nın daha yeni bir sürümü açılmış. Sayfayı yenile; eski sürüm yeni veriyi açamaz."
    );
  }
  if (ad === 'ConstraintError') {
    return new DepoHatasi('dogrulama', 'Aynı kimlikte bir kayıt zaten var; hiçbir değişiklik yazılmadı.');
  }
  const ayrinti = hata instanceof Error ? hata.message : String(hata);
  return new DepoHatasi('bilinmeyen', 'Kayıt sırasında beklenmeyen bir hata oldu; hiçbir değişiklik yazılmadı.', [
    ayrinti,
  ]);
}
