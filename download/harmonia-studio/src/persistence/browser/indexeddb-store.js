// src/persistence/browser/indexeddb-store.js
// Harmonia Studio — IndexedDB adapter implementing the Store interface.
//
// IndexedDB has a much larger quota than localStorage (hundreds of MB to a
// fraction of free disk) and is the right choice for users with many projects
// or large preview images. This adapter stores every key/value pair as a row
// in a single object store, mirroring the KV interface the repository expects.
//
// The DB is opened lazily on first use and shared across calls. If a
// browser blocks IndexedDB (private mode in some browsers), every method
// rejects; callers should fall back to LocalStorageStore.

const DB_NAME = 'harmonia';
const STORE_NAME = 'kv';
const DB_VERSION = 1;

/** @returns {Promise<IDBDatabase>} */
function openDb() {
  return new Promise((resolve, reject) => {
    const indexedDB = typeof globalThis !== 'undefined' ? globalThis.indexedDB : undefined;
    if (!indexedDB) {
      reject(new Error('IndexedDBStore: indexedDB is not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDBStore: open failed'));
  });
}

/** @returns {Promise<IDBObjectStore>} */
async function tx(mode) {
  const db = await openDb();
  return db.transaction(STORE_NAME, mode).objectStore(STORE_NAME);
}

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class IndexedDBStore {
  async keys() {
    const store = await tx('readonly');
    const allKeys = await request(store.getAllKeys());
    return allKeys.map(String);
  }
  async getItem(key) {
    const store = await tx('readonly');
    const v = await request(store.get(key));
    return v === undefined ? null : String(v);
  }
  async setItem(key, value) {
    const store = await tx('readwrite');
    await request(store.put(String(value), key));
  }
  async removeItem(key) {
    const store = await tx('readwrite');
    await request(store.delete(key));
  }
  async clear() {
    const store = await tx('readwrite');
    await request(store.clear());
  }
}
