// Drawnix kaynağı vendor/ altında derlenir ama tür kontrolüne alınmaz:
// iki ayrı @types/react kopyası çakışır. Uygulama Drawnix'e yalnız
// tahta/DrawnixTahta.tsx üzerinden dokunduğu için bu dar tanım yeterli.
declare module '@drawnix/drawnix' {
  import type { ComponentType } from 'react';
  export const Drawnix: ComponentType<Record<string, unknown>>;
}
