// src/persistence/browser/auto-store.js
// Harmonia Studio — pick the best available browser store.
//
// Order of preference:
//   1. IndexedDB (large quota, async, robust)
//   2. localStorage (small quota but ubiquitous)
//   3. throw (caller decides whether to fall back to an in-memory store)
//
// We probe each feature with a real write/read so private-mode browsers that
// expose the API but reject writes are detected.

import { IndexedDBStore } from './indexeddb-store.js';
import { LocalStorageStore } from './localStorage-store.js';

/**
 * Try IndexedDB first, then localStorage. Returns a Store instance or throws.
 * @returns {Promise<import('../store.js').Store>}
 */
export async function pickBrowserStore() {
  // Try IndexedDB.
  try {
    const idb = new IndexedDBStore();
    const probeKey = '__harmonia_probe__';
    await idb.setItem(probeKey, 'ok');
    const back = await idb.getItem(probeKey);
    await idb.removeItem(probeKey);
    if (back === 'ok') return idb;
  } catch {
    // fall through
  }
  // Try localStorage.
  try {
    const ls = new LocalStorageStore();
    const probeKey = '__harmonia_probe__';
    await ls.setItem(probeKey, 'ok');
    const back = await ls.getItem(probeKey);
    await ls.removeItem(probeKey);
    if (back === 'ok') return ls;
  } catch {
    // fall through
  }
  throw new Error('pickBrowserStore: no persistent storage available');
}
