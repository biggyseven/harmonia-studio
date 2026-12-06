// src/domain/room.js
// Harmonia Studio — room domain model.
//
// A room is an axis-aligned rectangle of width x length meters, with optional
// openings (doors and windows) placed on its walls. Openings are referenced by
// the wall they sit on, plus an offset along that wall and a width.
//
// Wall identifiers:
//   - 'north' : the wall at y = room.length (the back wall, top in renderer)
//   - 'south' : the wall at y = 0 (the front wall, bottom in renderer)
//   - 'east'  : the wall at x = room.width (the right wall)
//   - 'west'  : the wall at x = 0 (the left wall)
//
// All measurements in meters. The renderer adapter translates to %.
//
// Door opening direction is one of 'inward' | 'outward' and a swing side
// 'left' | 'right' relative to the door's hinge when looking at the room from
// outside that wall. The validation layer uses these to compute the door swing
// arc / clearance polygon.

import { clampLength } from '../core/units.js';
import { vec } from '../core/vector2.js';
import { generateId, now, isValidId } from './ids.js';

export const WALLS = Object.freeze(['north', 'south', 'east', 'west']);

/**
 * @typedef Room
 * @property {number} width meters
 * @property {number} length meters
 * @property {string} unit display unit ('m' or 'cm')
 * @property {Opening[]} openings
 * @property {number} wallThickness meters (default 0.12 m = 12 cm)
 * @property {{min:number,max:number,note?:string}[]} [constraints] optional room-level constraints (clearances, fixed points)
 */

/**
 * @typedef Opening
 * @property {string} id
 * @property {'door'|'window'} kind
 * @property {'north'|'south'|'east'|'west'} wall
 * @property {number} offset distance in meters from the start of the wall
 * @property {number} width opening width in meters
 * @property {number} [height] opening height (m), for windows mostly
 * @property {'inward'|'outward'} [swing] for doors
 * @property {'left'|'right'} [hinge] for doors
 * @property {number} [sillHeight] for windows, meters from the floor
 */

/**
 * Create a room.
 * @param {{width?:number,length?:number,unit?:'m'|'cm',openings?:Opening[],wallThickness?:number,constraints?:object}} [opts]
 * @returns {Room}
 */
export function createRoom(opts = {}) {
  const width = clampLength(opts.width ?? 4, 1, 50);
  const length = clampLength(opts.length ?? 4, 1, 50);
  const unit = opts.unit === 'cm' ? 'cm' : 'm';
  const wallThickness = clampLength(opts.wallThickness ?? 0.12, 0.02, 0.6);
  const openings = (opts.openings ?? []).map(normalizeOpening).map(assignId);
  const constraints = opts.constraints ? opts.constraints.map(cloneConstraint) : [];
  return { width, length, unit, openings, wallThickness, constraints };
}

/**
 * Validate that a room object has the right shape. Returns an array of error
 * messages (empty if valid).
 * @param {unknown} raw
 * @returns {string[]}
 */
export function validateRoomShape(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') return ['room must be an object'];
  const r = /** @type {any} */ (raw);
  if (typeof r.width !== 'number' || !Number.isFinite(r.width) || r.width <= 0) errors.push('room.width must be a positive number');
  if (typeof r.length !== 'number' || !Number.isFinite(r.length) || r.length <= 0) errors.push('room.length must be a positive number');
  if (r.unit && !['m', 'cm'].includes(r.unit)) errors.push('room.unit must be "m" or "cm"');
  if (r.wallThickness !== undefined && (typeof r.wallThickness !== 'number' || r.wallThickness <= 0)) errors.push('room.wallThickness must be a positive number');
  if (!Array.isArray(r.openings)) errors.push('room.openings must be an array');
  return errors;
}

/**
 * Normalize an opening object: ensure required fields and units. Width/offset
 * are stored in meters; if the room is in cm the caller is expected to convert
 * before calling.
 * @param {Partial<Opening>} o
 * @returns {Opening}
 */
export function normalizeOpening(o) {
  if (!o || typeof o !== 'object') throw new TypeError('normalizeOpening: opening must be an object');
  if (!WALLS.includes(o.wall)) throw new RangeError(`normalizeOpening: invalid wall "${o.wall}"`);
  if (o.kind !== 'door' && o.kind !== 'window') throw new RangeError(`normalizeOpening: kind must be "door" or "window"`);
  const width = clampLength(o.width ?? (o.kind === 'door' ? 0.9 : 1.2), 0.1, 20);
  const offset = Math.max(0, typeof o.offset === 'number' && Number.isFinite(o.offset) ? o.offset : 0);
  const opening = {
    id: isValidId(o.id) ? o.id : generateId('op'),
    kind: o.kind,
    wall: o.wall,
    offset,
    width,
  };
  if (o.kind === 'door') {
    opening.swing = o.swing === 'outward' ? 'outward' : 'inward';
    opening.hinge = o.hinge === 'right' ? 'right' : 'left';
  } else {
    opening.height = clampLength(o.height ?? 1.2, 0.1, 4);
    opening.sillHeight = clampLength(o.sillHeight ?? 0.9, 0, 3);
  }
  return opening;
}

function assignId(o) {
  return { ...o, id: isValidId(o.id) ? o.id : generateId('op') };
}

function cloneConstraint(c) {
  return { ...c };
}

/**
 * Return the wall segment as two endpoints (start, end) in meters.
 * The start is the corner with the lower coordinate along the wall direction.
 * @param {Room} room
 * @param {'north'|'south'|'east'|'west'} wall
 * @returns {{start:{x:number,y:number},end:{x:number,y:number}}}
 */
export function wallSegment(room, wall) {
  const { width, length } = room;
  switch (wall) {
    case 'north':
      return { start: vec(0, length), end: vec(width, length) };
    case 'south':
      return { start: vec(0, 0), end: vec(width, 0) };
    case 'east':
      return { start: vec(width, 0), end: vec(width, length) };
    case 'west':
      return { start: vec(0, 0), end: vec(0, length) };
    default:
      throw new RangeError(`wallSegment: invalid wall "${wall}"`);
  }
}

/**
 * Return the inward-pointing unit normal for a wall (toward the room interior).
 * @param {Room} room
 * @param {'north'|'south'|'east'|'west'} wall
 * @returns {{x:number,y:number}}
 */
export function inwardNormal(room, wall) {
  switch (wall) {
    case 'south': return vec(0, 1);   // room is at y>0
    case 'north': return vec(0, -1); // room is at y<length
    case 'west': return vec(1, 0);   // room is at x>0
    case 'east': return vec(-1, 0);  // room is at x<width
    default: throw new RangeError(`inwardNormal: invalid wall "${wall}"`);
  }
}

/**
 * Return the position (in meters) of an opening's two jambs (the endpoints of
 * the opening along its wall).
 * @param {Room} room
 * @param {Opening} opening
 * @returns {{jamb1:{x:number,y:number},jamb2:{x:number,y:number},wall:'north'|'south'|'east'|'west'}}
 */
export function openingJambs(room, opening) {
  const seg = wallSegment(room, opening.wall);
  const dir = vec(seg.end.x - seg.start.x, seg.end.y - seg.start.y);
  const len = Math.hypot(dir.x, dir.y) || 1;
  const u = { x: dir.x / len, y: dir.y / len };
  const jamb1 = { x: seg.start.x + u.x * opening.offset, y: seg.start.y + u.y * opening.offset };
  const jamb2 = { x: seg.start.x + u.x * (opening.offset + opening.width), y: seg.start.y + u.y * (opening.offset + opening.width) };
  return { jamb1, jamb2, wall: opening.wall };
}

/**
 * Test whether an opening fits on its wall (offset + width <= wall length).
 * @param {Room} room
 * @param {Opening} opening
 * @returns {boolean}
 */
export function openingFitsOnWall(room, opening) {
  const wallLength = opening.wall === 'north' || opening.wall === 'south' ? room.width : room.length;
  return opening.offset >= 0 && opening.offset + opening.width <= wallLength + 1e-6;
}

/**
 * Detect openings on the same wall that overlap.
 * @param {Room} room
 * @returns {{a:Opening,b:Opening,wall:string}[]}
 */
export function overlappingOpenings(room) {
  const byWall = new Map();
  for (const op of room.openings) {
    if (!byWall.has(op.wall)) byWall.set(op.wall, []);
    byWall.get(op.wall).push(op);
  }
  const overlaps = [];
  for (const [wall, list] of byWall) {
    const sorted = [...list].sort((a, b) => a.offset - b.offset);
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const a = sorted[i];
        const b = sorted[j];
        if (a.offset + a.width > b.offset + 1e-6) {
          overlaps.push({ a, b, wall });
        }
      }
    }
  }
  return overlaps;
}
