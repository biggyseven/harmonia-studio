// src/core/obb.js
// Harmonia Studio — Oriented Bounding Box.
//
// Furniture can be rotated. Collision detection on rotated rectangles requires
// the Separating Axis Theorem (SAT). This module provides:
//   - OBB construction from a center, half-extents, and a rotation angle
//   - SAT-based intersection test between two OBBs
//   - Point-in-OBB test
//   - OBB vs axis-aligned rect helpers (the room boundary is axis-aligned)
//
// All units are meters, angles in radians. Coordinates are planar (x, y).

import { vec, sub, rotate, dot } from './vector2.js';

/**
 * An OBB is described by a center, two perpendicular unit axes, and the
 * half-extents along each axis. We store the corners too because the layout
 * layer uses them for snapping and the renderer for drawing.
 *
 * @typedef {{x:number,y:number}} V
 *
 * @typedef OBB
 * @property {V} center
 * @property {number} angle radians, CCW
 * @property {V} halfExtents {x: half-width, y: half-depth}
 * @property {[V,V]} axes unit axes [u, v]
 * @property {V[]} corners four corners, CCW from bottom-left local corner
 */

/**
 * Build an OBB.
 *
 * The furniture model in the domain layer stores position as the CENTER of the
 * footprint in meters, width and depth as full sizes, and rotation in radians.
 * This helper converts that into an OBB representation optimized for SAT.
 *
 * @param {V} center center of the footprint in meters
 * @param {number} width full width (m) along the local x axis
 * @param {number} depth full depth (m) along the local y axis
 * @param {number} angle radians, CCW
 * @returns {OBB}
 */
export function obb(center, width, depth, angle) {
  if (width <= 0 || depth <= 0) {
    throw new RangeError('obb: width and depth must be strictly positive');
  }
  const hw = width / 2;
  const hd = depth / 2;
  const axes = [vec(Math.cos(angle), Math.sin(angle)), vec(-Math.sin(angle), Math.cos(angle))];
  // Local corners relative to center, CCW from bottom-left:
  // (-hw,-hd), (+hw,-hd), (+hw,+hd), (-hw,+hd)
  const local = [vec(-hw, -hd), vec(hw, -hd), vec(hw, hd), vec(-hw, hd)];
  const corners = local.map((c) => addScaled(center, axes[0], c.x, axes[1], c.y));
  return {
    center,
    angle,
    halfExtents: vec(hw, hd),
    axes,
    corners,
  };
}

/**
 * Compute c = a + s*u + t*v (combination of two scaled vectors), used internally.
 * @param {V} base
 * @param {V} u unit-ish vector
 * @param {number} s scalar
 * @param {V} v unit-ish vector
 * @param {number} t scalar
 * @returns {V}
 */
function addScaled(base, u, s, v, t) {
  return vec(base.x + u.x * s + v.x * t, base.y + u.y * s + v.y * t);
}

/**
 * Project an OBB onto an axis. Returns [min, max] scalar projections.
 * @param {OBB} b
 * @param {V} axis unit vector
 * @returns {[number, number]}
 */
export function project(b, axis) {
  const c = dot(b.center, axis);
  const r = Math.abs(dot(b.axes[0], axis)) * b.halfExtents.x + Math.abs(dot(b.axes[1], axis)) * b.halfExtents.y;
  return [c - r, c + r];
}

/**
 * SAT intersection test between two OBBs. Returns true if they overlap (touching
 * counts as overlap for collision purposes).
 * @param {OBB} a
 * @param {OBB} b
 * @returns {boolean}
 */
export function intersects(a, b) {
  // 4 axes to test: the two of `a` and the two of `b`. (Axes are perpendicular
  // within each box, so we test all four.)
  const axes = [...a.axes, ...b.axes];
  for (const axis of axes) {
    const [aMin, aMax] = project(a, axis);
    const [bMin, bMax] = project(b, axis);
    // Strict separation: if there's a gap, no collision. Using a tiny negative
    // epsilon would let "just touching" count; here we use 0 so touching counts
    // as a collision (furniture physically abutting is a real condition).
    if (aMax < bMin || bMax < aMin) return false;
  }
  return true;
}

/**
 * Test if a point is inside an OBB.
 * @param {OBB} b
 * @param {V} p
 * @returns {boolean}
 */
export function containsPoint(b, p) {
  const d = sub(p, b.center);
  const u = dot(d, b.axes[0]);
  const v = dot(d, b.axes[1]);
  return Math.abs(u) <= b.halfExtents.x && Math.abs(v) <= b.halfExtents.y;
}

/**
 * Distance from a point to an OBB (0 if inside).
 * @param {OBB} b
 * @param {V} p
 * @returns {number} meters
 */
export function distanceToPoint(b, p) {
  const d = sub(p, b.center);
  const u = dot(d, b.axes[0]);
  const v = dot(d, b.axes[1]);
  const du = Math.max(0, Math.abs(u) - b.halfExtents.x);
  const dv = Math.max(0, Math.abs(v) - b.halfExtents.y);
  return Math.hypot(du, dv);
}

/**
 * Axis-aligned bounding box that encloses an OBB. Used for broad-phase checks
 * and for room-boundary validation (room is axis-aligned, so we can compare
 * AABBs cheaply).
 * @param {OBB} b
 * @returns {{x:number,y:number,w:number,h:number}}
 */
export function toAABB(b) {
  const xs = b.corners.map((c) => c.x);
  const ys = b.corners.map((c) => c.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/**
 * Convert an OBB to a polygon (its corners) for circulation / clearance checks.
 * @param {OBB} b
 * @returns {V[]}
 */
export function toPolygon(b) {
  return b.corners.slice();
}
