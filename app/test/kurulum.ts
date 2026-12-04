// Her testten önce boş, bellekte çalışan bir IndexedDB (fake-indexeddb).
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach } from 'vitest';
import { vtKapat } from '../src/cekirdek/vt';

beforeEach(async () => {
  await vtKapat();
  globalThis.indexedDB = new IDBFactory();
});
