// src/domain/furniture.js
// Harmonia Studio — furniture domain model.
//
// A furniture object is an instance placed in a layout. It references a
// catalog entry (category + default size) but carries its own per-instance
// position, rotation and overrides. The footprint is described in meters:
//   - width  : along the furniture's local x axis
//   - depth  : along the furniture's local y axis
//   - height : vertical, used only for representation, not 2D collision
//
// Position is the CENTER of the footprint in meters, with (0,0) at the
// bottom-left of the room and y growing UP. Rotation is in radians, CCW.
//
// Some categories (e.g. a rug) are "passable" — they don't trigger hard
// collision warnings but still appear on the plan. Clearance is a
// per-furniture minimum distance from walls / other furniture, used by the
// validation layer as a recommendation (not a hard constraint) unless the
// category marks it as required (e.g. a fridge needs air circulation).

import { clampLength } from '../core/units.js';
import { generateId, isValidId } from './ids.js';

/**
 * @typedef FurnitureCategory
 * @property {string} id catalog id, e.g. 'sofa-3seat'
 * @property {string} name display name
 * @property {string} group 'seating' | 'table' | 'storage' | 'decoration' | 'appliance' | 'lighting'
 * @property {number} width meters (default size)
 * @property {number} depth meters
 * @property {number} height meters
 * @property {boolean} passable true if it doesn't block circulation (rug, plant)
 * @property {number} clearance recommended clearance in meters
 * @property {boolean} requiresClearance if true, clearance is a hard constraint
 * @property {string} [shape] 'rect' | 'round' for footprint approximation
 * @property {string} [icon] single character or emoji for the renderer
 */

/**
 * @typedef FurnitureInstance
 * @property {string} id unique instance id
 * @property {string} catalogId reference to a FurnitureCategory
 * @property {string} name display name (copied, editable)
 * @property {number} width meters (overridable)
 * @property {number} depth meters
 * @property {number} height meters
 * @property {number} x center x in meters
 * @property {number} y center y in meters
 * @property {number} rotation radians
 * @property {boolean} passable
 * @property {number} clearance meters
 * @property {boolean} requiresClearance
 * @property {string} [shape]
 * @property {string} [icon]
 * @property {string} [color] optional CSS color override for the renderer
 */

/**
 * Create a furniture instance from a catalog category, at a given position.
 * @param {FurnitureCategory} cat
 * @param {{x?:number,y?:number,rotation?:number,width?:number,depth?:number,height?:number,name?:string,id?:string,color?:string}} [overrides]
 * @returns {FurnitureInstance}
 */
export function createFurniture(cat, overrides = {}) {
  if (!cat || typeof cat !== 'object') throw new TypeError('createFurniture: category required');
  return {
    id: isValidId(overrides.id) ? overrides.id : generateId('f'),
    catalogId: cat.id,
    name: overrides.name || cat.name,
    width: clampLength(overrides.width ?? cat.width, 0.05, 20),
    depth: clampLength(overrides.depth ?? cat.depth, 0.05, 20),
    height: clampLength(overrides.height ?? cat.height, 0.01, 4),
    x: typeof overrides.x === 'number' && Number.isFinite(overrides.x) ? overrides.x : cat.width / 2,
    y: typeof overrides.y === 'number' && Number.isFinite(overrides.y) ? overrides.y : cat.depth / 2,
    rotation: typeof overrides.rotation === 'number' && Number.isFinite(overrides.rotation) ? overrides.rotation : 0,
    passable: !!cat.passable,
    clearance: typeof cat.clearance === 'number' ? cat.clearance : 0.05,
    requiresClearance: !!cat.requiresClearance,
    shape: cat.shape || 'rect',
    icon: cat.icon,
    color: overrides.color,
  };
}

/**
 * Validate a furniture instance's shape. Returns error messages.
 * @param {unknown} raw
 * @returns {string[]}
 */
export function validateFurnitureShape(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') return ['furniture must be an object'];
  const f = /** @type {any} */ (raw);
  if (!isValidId(f.id)) errors.push('furniture.id must be a non-empty string');
  if (typeof f.width !== 'number' || f.width <= 0) errors.push('furniture.width must be positive');
  if (typeof f.depth !== 'number' || f.depth <= 0) errors.push('furniture.depth must be positive');
  if (typeof f.height !== 'number' || f.height < 0) errors.push('furniture.height must be non-negative');
  if (typeof f.x !== 'number' || !Number.isFinite(f.x)) errors.push('furniture.x must be a finite number');
  if (typeof f.y !== 'number' || !Number.isFinite(f.y)) errors.push('furniture.y must be a finite number');
  if (typeof f.rotation !== 'number' || !Number.isFinite(f.rotation)) errors.push('furniture.rotation must be a finite number');
  return errors;
}

/**
 * Move a furniture instance by a delta. Returns a NEW instance (immutable update).
 * @param {FurnitureInstance} f
 * @param {{x:number,y:number}} delta meters
 * @returns {FurnitureInstance}
 */
export function translate(f, delta) {
  return { ...f, x: f.x + delta.x, y: f.y + delta.y };
}

/**
 * Set the absolute position. Returns a NEW instance.
 * @param {FurnitureInstance} f
 * @param {{x:number,y:number}} pos meters
 * @returns {FurnitureInstance}
 */
export function setPosition(f, pos) {
  return { ...f, x: pos.x, y: pos.y };
}

/**
 * Rotate a furniture instance. Returns a NEW instance.
 * @param {FurnitureInstance} f
 * @param {number} radians
 * @returns {FurnitureInstance}
 */
export function setRotation(f, radians) {
  return { ...f, rotation: radians };
}

/**
 * Resize a furniture instance. Returns a NEW instance.
 * @param {FurnitureInstance} f
 * @param {{width?:number,depth?:number,height?:number}} size
 * @returns {FurnitureInstance}
 */
export function resize(f, size) {
  return {
    ...f,
    width: size.width !== undefined ? clampLength(size.width, 0.05, 20) : f.width,
    depth: size.depth !== undefined ? clampLength(size.depth, 0.05, 20) : f.depth,
    height: size.height !== undefined ? clampLength(size.height, 0.01, 4) : f.height,
  };
}
