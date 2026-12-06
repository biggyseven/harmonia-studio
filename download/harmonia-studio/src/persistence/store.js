// src/persistence/store.js
// Harmonia Studio — storage interface and in-memory store.
//
// The persistence layer speaks to a Store that implements a tiny async KV
// interface:
//   - keys(): Promise<string[]>
//   - getItem(key): Promise<string|null>
//   - setItem(key, value): Promise<void>
//   - removeItem(key): Promise<void>
//   - clear(): Promise<void>
//
// In the browser we provide two adapters (localStorage, IndexedDB) that both
// implement this interface. In Node (tests, SSR) we provide MemoryStore. The
// repository (repository.js) sits on top of a Store and handles the
// serialize/migrate logic.
//
// This separation makes the engine testable in Node (no localStorage) and lets
// the browser layer swap stores without touching the repository.

/**
 * In-memory store. Useful for tests and for SSR. Thread-safe by virtue of JS
 * being single-threaded; values are stored as strings to match the interface.
 */
export class MemoryStore {
  constructor() {
    /** @type {Map<string, string>} */
    this._map = new Map();
  }
  async keys() { return [...this._map.keys()]; }
  async getItem(key) { return this._map.has(key) ? this._map.get(key) : null; }
  async setItem(key, value) { this._map.set(key, String(value)); }
  async removeItem(key) { this._map.delete(key); }
  async clear() { this._map.clear(); }
  get size() { return this._map.size; }
}

/**
 * @typedef Store
 * @property {() => Promise<string[]>} keys
 * @property {(key: string) => Promise<string|null>} getItem
 * @property {(key: string, value: string) => Promise<void>} setItem
 * @property {(key: string) => Promise<void>} removeItem
 * @property {() => Promise<void>} clear
 */
