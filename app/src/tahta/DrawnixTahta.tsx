// Drawnix adapter'ı (K-004). Uygulamanın geri kalanı Drawnix'i yalnız bu
// dosya üzerinden tanır; Drawnix sürümü değişirse uyum burada sağlanır.
import { Drawnix } from '@drawnix/drawnix';

export type TahtaVerisi = {
  children: unknown[];
  viewport?: unknown;
  theme?: unknown;
};

type Ozellikler = {
  deger: TahtaVerisi;
  onDegis: (deger: TahtaVerisi) => void;
};

export function DrawnixTahta({ deger, onDegis }: Ozellikler) {
  // Drawnix'in kendi türleri (@plait/*) uygulamaya sızdırılmaz.
  const ozellikler: Record<string, unknown> = {
    value: deger.children,
    viewport: deger.viewport,
    theme: deger.theme,
    // Drawnix'te henüz Türkçe yok; Türkçe arayüz ayrı yama olarak eklenecek.
    initialLanguage: 'en',
    tutorial: false,
    onChange: (yeni: unknown) => onDegis(yeni as TahtaVerisi),
  };
  return <Drawnix {...ozellikler} />;
}
