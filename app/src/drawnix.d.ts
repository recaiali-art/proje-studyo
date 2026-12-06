// Drawnix kaynağı vendor/ altında derlenir ama tür kontrolüne alınmaz:
// iki ayrı @types/react kopyası çakışır. Uygulama Drawnix'e yalnız
// tahta/DrawnixTahta.tsx üzerinden dokunduğu için bu dar tanım yeterli.
declare module '@drawnix/drawnix' {
  import type { ComponentType } from 'react';
  export const Drawnix: ComponentType<Record<string, unknown>>;
}

// Adapter'ın kullandığı @plait/core parçası (Drawnix'in kendi kopyası; vite.config.ts'te eşlenir).
declare module '@plait/core' {
  export type PlaitBoard = { children: unknown[] };
  export type PlaitElement = { id: string; [alan: string]: unknown };
  export function getSelectedElements(board: PlaitBoard): PlaitElement[];
  export function getElementById(board: PlaitBoard, id: string): PlaitElement | undefined;
  export function clearSelectedElement(board: PlaitBoard): void;
  export function addSelectedElement(board: PlaitBoard, element: PlaitElement): void;
  export const PlaitBoard: { findPath(board: PlaitBoard, element: PlaitElement): number[] };
  export const Transforms: {
    setNode(board: PlaitBoard, props: Record<string, unknown>, path: number[]): void;
  };
  export const BoardTransforms: { fitViewport(board: PlaitBoard): void };
}
