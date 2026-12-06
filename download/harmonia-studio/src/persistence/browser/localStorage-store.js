// src/persistence/browser/localStorage-store.js
// Harmonia Studio — localStorage adapter implementing the Store interface.
//
// localStorage is synchronous in browsers; we wrap it in Promises so the
// interface matches the async IndexedDB adapter. localStorage has a ~5 MB
// quota per origin which is enough for dozens of projects; for larger needs
// the IndexedDB adapter is preferred (see indexeddb-store.js).
//
// This module is browser-only: it throws if `globalThis.localStorage` is
// undefined (Node). Use MemoryStore in Node.

/** @returns {Storage} */
function ls() {
  const storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined;
  if (!storage) throw new Error('localStorage-store: localStorage is not available (Node?)');
  return storage;
}

export class LocalStorageStore {
  async keys() {
    const s = ls();
    const out = [];
    for (let i = 0; i < s.length; i++) out.push(s.key(i));
    return out;
  }
  async getItem(key) {
    return ls().getItem(key);
  }
  async setItem(key, value) {
    try {
      ls().setItem(key, String(value));
    } catch (e) {
      if (e && (e.name === 'QuotaExceededError' || e.code === 22)) {
        throw new Error('LocalStorageStore: quota exceeded (consider IndexedDB)');
      }
      throw e;
    }
  }
  async removeItem(key) {
    ls().removeItem(key);
  }
  async clear() {
    ls().clear();
  }
}
