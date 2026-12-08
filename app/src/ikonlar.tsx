// Çizgi ikonlar; renk currentColor'dan gelir, ekran okuyucudan gizlidir.
import type { ReactNode } from 'react';

function Ikon({ children, boyut = 24 }: { children: ReactNode; boyut?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={boyut}
      height={boyut}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const Logo = () => (
  <Ikon boyut={22}>
    <rect x="3" y="3" width="7" height="7" rx="2" />
    <rect x="14" y="3" width="7" height="7" rx="2" />
    <rect x="3" y="14" width="7" height="7" rx="2" />
    <path d="M14 17.5h7M17.5 14v7" />
  </Ikon>
);
export const Projeler = () => (
  <Ikon>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Ikon>
);
export const Ara = () => (
  <Ikon>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Ikon>
);
export const Tahta = () => (
  <Ikon>
    <rect x="3" y="4" width="18" height="14" rx="2" />
    <path d="M7 14l3-4 3 3 4-5" />
  </Ikon>
);
export const Notlar = () => (
  <Ikon>
    <path d="M9 18h6M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z" />
  </Ikon>
);
export const Kararlar = () => (
  <Ikon>
    <path d="M9 11l2 2 4-4" />
    <rect x="4" y="4" width="16" height="16" rx="3" />
  </Ikon>
);
export const Gorevler = () => (
  <Ikon>
    <path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17" />
    <path d="M11 6h9M11 12h9M11 18h9" />
  </Ikon>
);
export const Promptlar = () => (
  <Ikon>
    <path d="M4 5h16v11H9l-5 4z" />
    <path d="M8 9h8M8 12h5" />
  </Ikon>
);
export const Yontemler = () => (
  <Ikon>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M9 8h6M9 12h6M9 16h3" />
  </Ikon>
);
export const Surumler = () => (
  <Ikon>
    <path d="M3 12h4M17 12h4" />
    <circle cx="12" cy="12" r="4" />
  </Ikon>
);
export const Dosyalar = () => (
  <Ikon>
    <path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
  </Ikon>
);
export const Ayarlar = () => (
  <Ikon>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
  </Ikon>
);
export const Yedek = () => (
  <Ikon>
    <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
  </Ikon>
);
