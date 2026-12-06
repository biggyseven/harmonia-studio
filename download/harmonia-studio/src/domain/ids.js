// src/domain/ids.js
// Harmonia Studio — id and timestamp helpers for domain entities.
//
// We use a base36 timestamp prefix + random suffix. No external dependency
// needed; ids are sortable-ish and unique enough for a single-user local-first
// app. The frontend can override these if it needs server-issued ids later.

let counter = 0;

/**
 * Generate a new unique id string.
 * @param {string} [prefix]
 * @returns {string}
 */
export function generateId(prefix = 'id') {
  counter = (counter + 1) % 1_000_000;
  const time = Date.now().toString(36);
  const rand = Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0');
  const seq = counter.toString(36).padStart(3, '0');
  return `${prefix}_${time}${seq}${rand}`;
}

/**
 * Current ISO timestamp.
 * @returns {string}
 */
export function now() {
  return new Date().toISOString();
}

/**
 * Validate that a value is a non-empty, non-whitespace id string. The minimum
 * length is 1 (not 4) so that legacy v1 prototype ids like 'a' migrate cleanly.
 * @param {unknown} v
 * @returns {boolean}
 */
export function isValidId(v) {
  return typeof v === 'string' && v.trim().length >= 1;
}
