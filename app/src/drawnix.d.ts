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
    insertNode(board: PlaitBoard, node: PlaitElement, path: number[]): void;
    addSelectionWithTemporaryElements(board: PlaitBoard, elements: PlaitElement[]): void;
  };
  export const Path: { next(path: number[]): number[]; compare(a: number[], b: number[]): number };
  export const WritableClipboardOperationType: { duplicate: string };
  export const BoardTransforms: { fitViewport(board: PlaitBoard): void };
  export function getRectangleByElements(
    board: PlaitBoard,
    elements: PlaitElement[],
    recursion: boolean
  ): { x: number; y: number; width: number; height: number };
  export function toHostPointFromViewBoxPoint(board: PlaitBoard, point: [number, number]): [number, number];
  export function toScreenPointFromHostPoint(board: PlaitBoard, point: [number, number]): [number, number];
}

// Zihin haritası dalını çoğaltma ve dal biçimi/düzeni için gereken @plait/mind parçası (vite.config.ts'te eşlenir).
declare module '@plait/mind' {
  import type { PlaitBoard, PlaitElement } from '@plait/core';
  type Ref = unknown;
  export const MindElement: {
    isMindElement(board: PlaitBoard, element: PlaitElement): boolean;
    getRoot(board: PlaitBoard, element: PlaitElement): PlaitElement;
    getParent(element: PlaitElement): PlaitElement;
  };
  export const PlaitMind: { isMind(element: PlaitElement): boolean };
  export const MindTransforms: {
    setRightNodeCountByRefs(board: PlaitBoard, refs: Ref[]): void;
    setAbstractsByRefs(board: PlaitBoard, refs: Map<PlaitElement, Ref>): void;
    setLayout(board: PlaitBoard, layout: string): void;
    insertChildNode(board: PlaitBoard, element: PlaitElement): void;
    insertSiblingNode(board: PlaitBoard, element: PlaitElement): void;
  };
  export function getRootLayout(root: PlaitElement): string;
  export function copyNewNode(element: PlaitElement): PlaitElement;
  export function getDefaultMindNameText(board: PlaitBoard): string;
  export function getFirstLevelElement(elements: PlaitElement[]): PlaitElement[];
  export function isInRightBranchOfStandardLayout(element: PlaitElement): boolean;
  export function insertElementHandleRightNodeCount(board: PlaitBoard, path: number[], count: number, refs?: Ref[]): Ref[];
  export function insertElementHandleAbstract(
    board: PlaitBoard,
    path: number[],
    step?: number,
    isExtendPreviousNode?: boolean,
    refs?: Map<PlaitElement, Ref>
  ): Map<PlaitElement, Ref>;
}
