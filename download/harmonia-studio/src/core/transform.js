// src/core/transform.js
// Harmonia Studio — coordinate transforms and OBB construction helpers.
//
// The geometry engine is independent of the renderer. Furniture stores its
// footprint center in meters, width and depth as full sizes, and a rotation in
// radians. This module converts that domain representation into the OBB used by
// collision tests, and converts between the engine's metric planar coordinates
// and the percentage-based coordinates the current prototype uses for rendering.
//
// Rendering coordinate conventions (matching the existing prototype):
//   - The room is drawn as an absolutely-positioned div with a fixed CSS size.
//   - Furniture `x`/`y` are PERCENTAGES of the room width/height, with (0,0) at
//     the TOP-LEFT and y growing DOWNWARD.
//   - The engine uses meters with (0,0) at the BOTTOM-LEFT and y growing UP.
// So converting renderer (%) -> engine (m) requires flipping y and resolving
// "anchor point". The prototype anchors the percentage at the TOP-LEFT corner of
// the furniture; the engine treats furniture position as its CENTER. We expose
// both directions explicitly so the renderer adapter can stay correct.

import { obb } from './obb.js';
import { vec } from './vector2.js';

/**
 * Construct an OBB from a furniture footprint (center-anchored, meters).
 * @param {{x:number,y:number,width:number,depth:number,rotation?:number}} f
 * @returns {import('./obb.js').OBB}
 */
export function furnitureToOBB(f) {
  if (!f || typeof f.x !== 'number' || typeof f.y !== 'number') {
    throw new TypeError('furnitureToOBB: furniture position must be numeric');
  }
  const w = Math.max(0.001, f.width);
  const d = Math.max(0.001, f.depth);
  const angle = f.rotation || 0;
  return obb(vec(f.x, f.y), w, d, angle);
}

/**
 * Convert a renderer (top-left, %) position to an engine (center, meters)
 * position given the room size and the furniture size in meters.
 * @param {number} pctX 0..100
 * @param {number} pctY 0..100
 * @param {{width:number,length:number}} room meters
 * @param {{width:number,depth:number}} size meters
 * @param {number} [rotation] radians
 * @returns {{x:number,y:number}} center in meters
 */
export function fromRendererPercent(pctX, pctY, room, size, rotation = 0) {
  const wMeters = (pctX / 100) * room.width + size.width / 2;
  // Renderer y grows down from the top; engine y grows up from the bottom.
  const yMeters = room.length - ((pctY / 100) * room.length + size.depth / 2);
  return vec(wMeters, yMeters);
}

/**
 * Convert an engine (center, meters) position to a renderer (top-left, %)
 * position.
 * @param {{x:number,y:number}} center meters
 * @param {{width:number,length:number}} room meters
 * @param {{width:number,depth:number}} size meters
 * @returns {{x:number,y:number}} percentages
 */
export function toRendererPercent(center, room, size) {
  const pctX = ((center.x - size.width / 2) / room.width) * 100;
  const pctY = ((room.length - center.y - size.depth / 2) / room.length) * 100;
  return { x: pctX, y: pctY };
}

/**
 * Normalize a rotation in radians to [-PI, PI). Useful for serialization and UI.
 * @param {number} r radians
 * @returns {number}
 */
export function normalizeAngle(r) {
  const TAU = Math.PI * 2;
  let a = r % TAU;
  if (a <= -Math.PI) a += TAU;
  if (a > Math.PI) a -= TAU;
  return a;
}

/**
 * Snap an angle to the nearest multiple of `step` (default 90°), in radians.
 * @param {number} r
 * @param {number} [step=Math.PI/2]
 * @returns {number}
 */
export function snapAngle(r, step = Math.PI / 2) {
  return normalizeAngle(Math.round(r / step) * step);
}
