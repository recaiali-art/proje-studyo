// Not metnini biçimli gösterir (markdown.ts ağacından React öğeleri; HTML yorumlanmaz).
import { Fragment, useMemo, type ReactNode } from 'react';
import { markdownCoz, type Blok, type Satirici } from './markdown';

function satirlar(ic: Satirici[]): ReactNode[] {
  return ic.map((s, i) => {
    switch (s.t) {
      case 'metin':
        return <Fragment key={i}>{s.m}</Fragment>;
      case 'kalin':
        return <strong key={i}>{satirlar(s.ic)}</strong>;
      case 'italik':
        return <em key={i}>{satirlar(s.ic)}</em>;
      case 'kod':
        return <code key={i}>{s.m}</code>;
      case 'satir':
        return <br key={i} />;
      case 'baglanti':
        // Uygulama kendiliğinden internete çıkmaz (K-007); bağlantı yalnız tıklanınca yeni sekmede açılır.
        return (
          <a key={i} href={s.adres} target="_blank" rel="noopener noreferrer">
            {satirlar(s.ic)}
          </a>
        );
    }
  });
}

function bloklar(b: Blok[]): ReactNode[] {
  return b.map((k, i) => {
    switch (k.t) {
      case 'baslik': {
        const Etiket = (['h3', 'h4', 'h5'] as const)[k.d - 1];
        return <Etiket key={i}>{satirlar(k.ic)}</Etiket>;
      }
      case 'paragraf':
        return <p key={i}>{satirlar(k.ic)}</p>;
      case 'kod':
        return (
          <pre key={i}>
            <code>{k.metin}</code>
          </pre>
        );
      case 'cizgi':
        return <hr key={i} />;
      case 'alinti':
        return <blockquote key={i}>{bloklar(k.bloklar)}</blockquote>;
      case 'liste': {
        const ogeler = k.ogeler.map((o, j) => (
          <li key={j} className={o.isaret === null ? undefined : 'gorev'}>
            {o.isaret !== null && <input type="checkbox" checked={o.isaret} disabled aria-label={o.isaret ? 'Yapıldı' : 'Yapılmadı'} />}
            {satirlar(o.ic)}
          </li>
        ));
        return k.sirali ? (
          <ol key={i} start={k.baslangic === 1 ? undefined : k.baslangic}>
            {ogeler}
          </ol>
        ) : (
          <ul key={i}>{ogeler}</ul>
        );
      }
    }
  });
}

export function Markdown({ metin, className }: { metin: string; className?: string }) {
  const agac = useMemo(() => markdownCoz(metin), [metin]);
  return <div className={`md${className ? ` ${className}` : ''}`}>{bloklar(agac)}</div>;
}
