// src/domain/layout.js
// Harmonia Studio — layout domain model.
//
// A layout is a snapshot of the furniture configuration of a project: the list
// of furniture instances, plus a name, a created date and a note. A project
// can hold multiple named layouts to support alternative arrangements.
//
// Layouts are immutable in the engine: operations in the layout engine
// (src/layout/) return new layout objects rather than mutating. The project
// holds an array of layout versions for undo/redo and "restore previous layout".
//
// Serialization is handled in src/persistence/serialize.js, which knows the
// versioned schema. The domain model here is the in-memory representation.

import { generateId, now, isValidId } from './ids.js';
import { validateFurnitureShape } from './furniture.js';

/**
 * @typedef Layout
 * @property {string} id
 * @property {string} name
 * @property {string} createdAt ISO timestamp
 * @property {string} [updatedAt] ISO timestamp
 * @property {import('./furniture.js').FurnitureInstance[]} furniture
 * @property {string} [note]
 */

/**
 * Create a new layout.
 * @param {{name?:string,furniture?:import('./furniture.js').FurnitureInstance[],note?:string,id?:string,createdAt?:string}} [opts]
 * @returns {Layout}
 */
export function createLayout(opts = {}) {
  return {
    id: isValidId(opts.id) ? opts.id : generateId('lay'),
    name: opts.name || 'Disposition',
    createdAt: opts.createdAt || now(),
    updatedAt: opts.updatedAt || null,
    furniture: Array.isArray(opts.furniture) ? opts.furniture.map(cloneFurniture) : [],
    note: opts.note || null,
  };
}

/**
 * Deep-clone a furniture instance (no shared references).
 * @param {import('./furniture.js').FurnitureInstance} f
 * @returns {import('./furniture.js').FurnitureInstance}
 */
function cloneFurniture(f) {
  return { ...f };
}

/**
 * Validate a layout's shape. Returns error messages.
 * @param {unknown} raw
 * @returns {string[]}
 */
export function validateLayoutShape(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') return ['layout must be an object'];
  const l = /** @type {any} */ (raw);
  if (!isValidId(l.id)) errors.push('layout.id must be a non-empty string');
  if (typeof l.name !== 'string') errors.push('layout.name must be a string');
  if (typeof l.createdAt !== 'string') errors.push('layout.createdAt must be an ISO string');
  if (!Array.isArray(l.furniture)) {
    errors.push('layout.furniture must be an array');
  } else {
    l.furniture.forEach((f, i) => {
      const fErrors = validateFurnitureShape(f);
      for (const e of fErrors) errors.push(`furniture[${i}]: ${e}`);
    });
    // Check for duplicate ids.
    const ids = new Set();
    l.furniture.forEach((f, i) => {
      if (ids.has(f.id)) errors.push(`furniture[${i}]: duplicate id "${f.id}"`);
      else ids.add(f.id);
    });
  }
  return errors;
}

/**
 * Return a furniture instance by id, or null.
 * @param {Layout} layout
 * @param {string} id
 * @returns {import('./furniture.js').FurnitureInstance|null}
 */
export function getFurnitureById(layout, id) {
  return layout.furniture.find((f) => f.id === id) || null;
}

/**
 * Replace a furniture instance by id (immutable). Returns a new layout.
 * @param {Layout} layout
 * @param {import('./furniture.js').FurnitureInstance} updated
 * @returns {Layout}
 */
export function updateFurniture(layout, updated) {
  return {
    ...layout,
    updatedAt: now(),
    furniture: layout.furniture.map((f) => (f.id === updated.id ? { ...updated } : f)),
  };
}

/**
 * Add a furniture instance (immutable).
 * @param {Layout} layout
 * @param {import('./furniture.js').FurnitureInstance} item
 * @returns {Layout}
 */
export function addFurniture(layout, item) {
  return {
    ...layout,
    updatedAt: now(),
    furniture: [...layout.furniture, { ...item }],
  };
}

/**
 * Remove a furniture instance by id (immutable).
 * @param {Layout} layout
 * @param {string} id
 * @returns {Layout}
 */
export function removeFurniture(layout, id) {
  return {
    ...layout,
    updatedAt: now(),
    furniture: layout.furniture.filter((f) => f.id !== id),
  };
}

/**
 * Replace the entire furniture list (immutable). Used by undo/redo.
 * @param {Layout} layout
 * @param {import('./furniture.js').FurnitureInstance[]} furniture
 * @returns {Layout}
 */
export function setFurniture(layout, furniture) {
  return {
    ...layout,
    updatedAt: now(),
    furniture: furniture.map((f) => ({ ...f })),
  };
}

/**
 * Deep clone a layout (no shared references to furniture).
 * @param {Layout} layout
 * @returns {Layout}
 */
export function cloneLayout(layout) {
  return {
    ...layout,
    furniture: layout.furniture.map((f) => ({ ...f })),
  };
}
