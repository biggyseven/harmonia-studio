// src/layout/operations.js
// Harmonia Studio — layout operations.
//
// Higher-level operations on a layout, built on the immutable domain helpers
// (domain/layout.js). Each operation returns a NEW layout. They include:
//   - addFurnitureAt: create from catalog and place at a position (centered)
//   - moveById: absolute position
//   - rotateById: set rotation, optionally snapped to 45°/90°
//   - rotateBy: relative rotation
//   - duplicateById: copy with an offset, new id
//   - deleteById
//   - snapToGrid: snap all furniture centers to a grid (meters)
//   - alignToWall: place a piece flush against a wall
//
// Operations never mutate. They don't validate; the validation layer is called
// separately by the editor (e.g. on drop). This keeps the engine deterministic
// and testable.

import { addFurniture, updateFurniture, removeFurniture, getFurnitureById } from '../domain/layout.js';
import { createFurniture, setPosition as setFurniturePosition, setRotation, translate, resize } from '../domain/furniture.js';
import { getCategory } from '../domain/catalog.js';
import { vec, distance } from '../core/vector2.js';
import { snapAngle, normalizeAngle } from '../core/transform.js';
import { clampLength, roundToCm } from '../core/units.js';
import { generateId } from '../domain/ids.js';

/**
 * Add a furniture of the given catalog id at a position (center, meters).
 * If position is null, places it at the room center.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {string} catalogId
 * @param {{x:number,y:number}|null} [position] meters, center
 * @param {import('../domain/room.js').Room} [room] for default placement
 * @returns {{layout:import('../domain/layout.js').Layout, id:string}}
 */
export function addFurnitureAt(layout, catalogId, position = null, room) {
  const cat = getCategory(catalogId);
  const pos = position || (room ? { x: room.width / 2, y: room.length / 2 } : { x: cat.width / 2, y: cat.depth / 2 });
  const f = createFurniture(cat, { x: pos.x, y: pos.y });
  return { layout: addFurniture(layout, f), id: f.id };
}

/**
 * Move a furniture to an absolute position. No-op if id not found.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {string} id
 * @param {{x:number,y:number}} position meters
 * @returns {import('../domain/layout.js').Layout}
 */
export function moveById(layout, id, position) {
  const f = getFurnitureById(layout, id);
  if (!f) return layout;
  return updateFurniture(layout, setFurniturePosition(f, position));
}

/**
 * Set the absolute rotation of a furniture, optionally snapped.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {string} id
 * @param {number} radians
 * @param {{snap?:number}} [opts] snap step in radians
 * @returns {import('../domain/layout.js').Layout}
 */
export function rotateById(layout, id, radians, opts = {}) {
  const f = getFurnitureById(layout, id);
  if (!f) return layout;
  const r = opts.snap ? snapAngle(radians, opts.snap) : normalizeAngle(radians);
  return updateFurniture(layout, setRotation(f, r));
}

/**
 * Rotate a furniture by a relative angle.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {string} id
 * @param {number} deltaRadians
 * @param {{snap?:number}} [opts]
 * @returns {import('../domain/layout.js').Layout}
 */
export function rotateBy(layout, id, deltaRadians, opts = {}) {
  const f = getFurnitureById(layout, id);
  if (!f) return layout;
  const r = normalizeAngle(f.rotation + deltaRadians);
  return rotateById(layout, id, r, opts);
}

/**
 * Duplicate a furniture by id, placing the copy a small offset away. The copy
 * gets a new id.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {string} id
 * @param {{x?:number,y?:number}} [offset] meters offset (default 0.2, 0.2)
 * @returns {{layout:import('../domain/layout.js').Layout, id:string|null}}
 */
export function duplicateById(layout, id, offset = { x: 0.2, y: 0.2 }) {
  const f = getFurnitureById(layout, id);
  if (!f) return { layout, id: null };
  const copy = { ...f, id: generateId('f'), x: f.x + (offset.x || 0), y: f.y + (offset.y || 0) };
  return { layout: addFurniture(layout, copy), id: copy.id };
}

/**
 * Delete a furniture by id.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {string} id
 * @returns {import('../domain/layout.js').Layout}
 */
export function deleteById(layout, id) {
  return removeFurniture(layout, id);
}

/**
 * Resize a furniture by id.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {string} id
 * @param {{width?:number,depth?:number,height?:number}} size
 * @returns {import('../domain/layout.js').Layout}
 */
export function resizeById(layout, id, size) {
  const f = getFurnitureById(layout, id);
  if (!f) return layout;
  return updateFurniture(layout, resize(f, size));
}

/**
 * Snap all furniture centers to a grid of `cell` meters. Default 0.1 m (10 cm),
 * the typical precision of a tape measure.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {number} [cell=0.1]
 * @returns {import('../domain/layout.js').Layout}
 */
export function snapToGrid(layout, cell = 0.1) {
  const c = clampLength(cell, 0.01, 1);
  let next = layout;
  for (const f of layout.furniture) {
    // Round to the nearest grid cell, then round again to the centimeter to
    // avoid floating-point noise (e.g. 1.2000000000000002).
    const x = roundToCm(Math.round(f.x / c) * c);
    const y = roundToCm(Math.round(f.y / c) * c);
    next = moveById(next, f.id, { x, y });
  }
  return next;
}

/**
 * Align a furniture flush against a wall. The furniture's nearest edge will be
 * at the wall, with an optional margin. Rotation is taken into account only
 * when it's a multiple of 90° (non-axis-aligned alignment is out of scope for
 * the first version).
 *
 * @param {import('../domain/layout.js').Layout} layout
 * @param {string} id
 * @param {'north'|'south'|'east'|'west'} wall
 * @param {number} [margin=0] meters gap from the wall
 * @param {import('../domain/room.js').Room} room
 * @returns {import('../domain/layout.js').Layout}
 */
export function alignToWall(layout, id, wall, room, margin = 0) {
  const f = getFurnitureById(layout, id);
  if (!f) return layout;
  // Approximate half-extent using AABB of the footprint; for non-axis-aligned
  // furniture this is an approximation.
  const hw = f.width / 2;
  const hd = f.depth / 2;
  let pos = { x: f.x, y: f.y };
  switch (wall) {
    case 'south': pos = { x: f.x, y: margin + hd }; break;
    case 'north': pos = { x: f.x, y: room.length - margin - hd }; break;
    case 'west': pos = { x: margin + hw, y: f.y }; break;
    case 'east': pos = { x: room.width - margin - hw, y: f.y }; break;
    default: return layout;
  }
  return moveById(layout, id, pos);
}

/**
 * Find the furniture whose center is closest to a point (meters), within a max
 * distance. Useful for click/hit testing in the renderer.
 * @param {import('../domain/layout.js').Layout} layout
 * @param {{x:number,y:number}} point meters
 * @param {number} [maxDist=Infinity]
 * @returns {import('../domain/furniture.js').FurnitureInstance|null}
 */
export function pickAt(layout, point, maxDist = Infinity) {
  let best = null;
  let bestD = maxDist;
  for (const f of layout.furniture) {
    const d = distance(vec(f.x, f.y), point);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}
