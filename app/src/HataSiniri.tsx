import { Component, type ErrorInfo, type ReactNode } from 'react';

// Bir ekran çizilirken hata çıkarsa tüm uygulama beyaz kalmasın: hata burada yakalanır,
// kısa açıklama ve çıkış yolları gösterilir. Veriler (IndexedDB) etkilenmez.
type Ozellikler = { children: ReactNode; tum?: boolean };
type Durum = { hata: Error | null };

export class HataSiniri extends Component<Ozellikler, Durum> {
  state: Durum = { hata: null };

  static getDerivedStateFromError(hata: unknown): Durum {
    return { hata: hata instanceof Error ? hata : new Error(String(hata)) };
  }

  componentDidCatch(hata: unknown, bilgi: ErrorInfo) {
    console.error('Pafta ekran hatası', hata, bilgi.componentStack);
  }

  render() {
    const { hata } = this.state;
    if (!hata) return this.props.children;
    return (
      <div className={this.props.tum ? 'hata-siniri tum' : 'hata-siniri'} role="alert" data-uyari="ekran-hatasi">
        <h2>Bu ekran açılamadı</h2>
        <p>Verilerin yerinde; yalnız bu ekran çizilirken bir hata oldu. Yeniden yüklemeyi ya da proje listesine dönmeyi dene.</p>
        <p className="hata-ayrinti">
          <code>{hata.message}</code>
        </p>
        <div className="hata-dugmeler">
          <button type="button" className="birincil" onClick={() => window.location.reload()}>
            Yeniden yükle
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.hash = '/projeler';
              if (this.props.tum) window.location.reload();
              else this.setState({ hata: null });
            }}
          >
            Proje listesine dön
          </button>
        </div>
      </div>
    );
  }
}
