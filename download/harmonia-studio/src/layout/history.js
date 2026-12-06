// src/layout/history.js
// Harmonia Studio — undo/redo history for the active layout.
//
// The history holds a stack of layout snapshots. `push` adds a new snapshot and
// truncates the redo stack (standard behavior: editing after an undo clears the
// redo branch). `undo` and `redo` move the pointer and return the current
// snapshot. `current` returns the active snapshot without moving.
//
// History is bounded to avoid unbounded memory growth in long sessions. The
// default limit is 100 snapshots.
//
// The history is INDEPENDENT of the project's named layout alternatives
// (project.layouts). History is the fine-grained "edit undo"; named layouts
// are the user's saved alternative arrangements. The two coexist:
//   - undo/redo: in-session, fine-grained, ephemeral
//   - named layouts: cross-session, coarse-grained, persistent
//
// The editor typically does: history.push(newLayout) after each user gesture,
// and project.setActiveLayout(history.current()) when the user clicks "Save".

import { cloneLayout, createLayout } from '../domain/layout.js';

const DEFAULT_LIMIT = 100;

/**
 * @typedef History
 * @property {import('../domain/layout.js').Layout[]} stack
 * @property {number} pointer index into stack of the current snapshot
 * @property {number} limit max snapshots kept
 */

/**
 * Create a history seeded with an initial layout.
 * @param {import('../domain/layout.js').Layout} initial
 * @param {{limit?:number}} [opts]
 * @returns {History}
 */
export function createHistory(initial, opts = {}) {
  if (!initial) initial = createLayout({ name: 'init' });
  return {
    stack: [cloneLayout(initial)],
    pointer: 0,
    limit: Math.max(2, opts.limit ?? DEFAULT_LIMIT),
  };
}

/**
 * Push a new layout snapshot onto the history. Truncates any redo branch.
 * Returns a new history object.
 * @param {History} history
 * @param {import('../domain/layout.js').Layout} layout
 * @returns {History}
 */
export function push(history, layout) {
  const truncated = history.stack.slice(0, history.pointer + 1);
  truncated.push(cloneLayout(layout));
  // Trim oldest if over limit.
  const overflow = truncated.length - history.limit;
  const kept = overflow > 0 ? truncated.slice(overflow) : truncated;
  return {
    ...history,
    stack: kept,
    pointer: kept.length - 1,
  };
}

/**
 * Return the current layout snapshot (without moving the pointer).
 * @param {History} history
 * @returns {import('../domain/layout.js').Layout}
 */
export function current(history) {
  return history.stack[history.pointer];
}

/**
 * Undo. Returns a new history (pointer decremented) or the same history if at
 * the beginning. The `layout` field of the returned history's `current()` is
 * the layout to display.
 * @param {History} history
 * @returns {History}
 */
export function undo(history) {
  if (history.pointer <= 0) return history;
  return { ...history, pointer: history.pointer - 1 };
}

/**
 * Redo. Returns a new history (pointer incremented) or the same history if at
 * the end.
 * @param {History} history
 * @returns {History}
 */
export function redo(history) {
  if (history.pointer >= history.stack.length - 1) return history;
  return { ...history, pointer: history.pointer + 1 };
}

/**
 * Whether undo is available.
 * @param {History} history
 * @returns {boolean}
 */
export function canUndo(history) {
  return history.pointer > 0;
}

/**
 * Whether redo is available.
 * @param {History} history
 * @returns {boolean}
 */
export function canRedo(history) {
  return history.pointer < history.stack.length - 1;
}

/**
 * Reset the history to a single snapshot (e.g. when switching projects).
 * @param {History} history
 * @param {import('../domain/layout.js').Layout} initial
 * @returns {History}
 */
export function reset(history, initial) {
  return createHistory(initial, { limit: history.limit });
}

/**
 * Number of snapshots currently stored.
 * @param {History} history
 * @returns {number}
 */
export function size(history) {
  return history.stack.length;
}
