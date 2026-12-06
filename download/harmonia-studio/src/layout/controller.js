// src/layout/controller.js
// Harmonia Studio — layout controller (editor session glue).
//
// The controller bundles the active layout + its undo/redo history + a
// reference to the room, exposing the operations an editor needs as methods.
// Each mutating method pushes the new layout onto the history and returns the
// updated controller (immutable). The renderer reads controller.layout.
//
// This is a thin orchestrator: all the real work is in domain/, operations.js
// and history.js. The controller exists to give the frontend a single object
// to call, with a coherent lifecycle (start editing, perform gestures, save,
// switch projects).

import { createHistory, push, undo, redo, canUndo, canRedo, current } from './history.js';
import { validateLayout } from '../validation/index.js';
import {
  addFurnitureAt,
  moveById,
  rotateById,
  rotateBy,
  duplicateById,
  deleteById,
  resizeById,
  snapToGrid,
  alignToWall,
} from './operations.js';
import { cloneLayout } from '../domain/layout.js';

/**
 * @typedef LayoutController
 * @property {import('../domain/room.js').Room} room
 * @property {History} history
 * @property {import('../domain/layout.js').Layout} layout the current snapshot
 */

/**
 * Start a controller for editing `layout` in `room`.
 * @param {import('../domain/room.js').Room} room
 * @param {import('../domain/layout.js').Layout} layout
 * @param {{historyLimit?:number}} [opts]
 * @returns {LayoutController}
 */
export function startEditing(room, layout, opts = {}) {
  const history = createHistory(layout, { limit: opts.historyLimit });
  return { room, history, layout: current(history) };
}

/**
 * Apply a mutation function to the current layout, push the result to history,
 * return the new controller.
 * @param {LayoutController} ctrl
 * @param {(layout: import('../domain/layout.js').Layout) => import('../domain/layout.js').Layout} fn
 * @returns {LayoutController}
 */
function apply(ctrl, fn) {
  const next = fn(ctrl.layout);
  const history = push(ctrl.history, next);
  return { ...ctrl, history, layout: current(history) };
}

/** @returns {LayoutController} */
export function add(ctrl, catalogId, position) {
  return apply(ctrl, (l) => addFurnitureAt(l, catalogId, position, ctrl.room).layout);
}
/** @returns {LayoutController} */
export function move(ctrl, id, position) {
  return apply(ctrl, (l) => moveById(l, id, position));
}
/** @returns {LayoutController} */
export function rotate(ctrl, id, radians, opts) {
  return apply(ctrl, (l) => rotateById(l, id, radians, opts));
}
/** @returns {LayoutController} */
export function rotateRelative(ctrl, id, deltaRadians, opts) {
  return apply(ctrl, (l) => rotateBy(l, id, deltaRadians, opts));
}
/** @returns {LayoutController} */
export function duplicate(ctrl, id, offset) {
  return apply(ctrl, (l) => duplicateById(l, id, offset).layout);
}
/** @returns {LayoutController} */
export function remove(ctrl, id) {
  return apply(ctrl, (l) => deleteById(l, id));
}
/** @returns {LayoutController} */
export function resize(ctrl, id, size) {
  return apply(ctrl, (l) => resizeById(l, id, size));
}
/** @returns {LayoutController} */
export function snap(ctrl, cell) {
  return apply(ctrl, (l) => snapToGrid(l, cell));
}
/** @returns {LayoutController} */
export function align(ctrl, id, wall, margin) {
  return apply(ctrl, (l) => alignToWall(l, id, wall, ctrl.room, margin));
}
/** @returns {LayoutController} */
export function undoCtrl(ctrl) {
  const history = undo(ctrl.history);
  return { ...ctrl, history, layout: current(history) };
}
/** @returns {LayoutController} */
export function redoCtrl(ctrl) {
  const history = redo(ctrl.history);
  return { ...ctrl, history, layout: current(history) };
}
/** @returns {boolean} */
export function canUndoCtrl(ctrl) { return canUndo(ctrl.history); }
/** @returns {boolean} */
export function canRedoCtrl(ctrl) { return canRedo(ctrl.history); }

/**
 * Validate the current layout of a controller.
 * @param {LayoutController} ctrl
 * @returns {import('../validation/report.js').ValidationReport}
 */
export function validate(ctrl) {
  return validateLayout(ctrl.room, ctrl.layout);
}

/**
 * Return a serializable copy of the current layout (for saving into a project).
 * @param {LayoutController} ctrl
 * @returns {import('../domain/layout.js').Layout}
 */
export function snapshot(ctrl) {
  return cloneLayout(ctrl.layout);
}
