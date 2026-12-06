// src/core/polygon.js
// Harmonia Studio — polygon and segment geometry.
//
// Used for:
//   - door swing arcs (door clearance zones are polygonal approximations)
//   - circulation path checks (does a furniture OBB obstruct a walking path?)
//   - polygon-contains-point and segment-intersection tests
//
// All units are meters. Polygons are arrays of {x, y} vertices, no implied
// winding convention (functions that depend on winding state it explicitly).

import { vec, sub, dot, cross } from './vector2.js';

/**
 * Signed area (positive for CCW, negative for CW). Used to know polygon
 * orientation and for centroid computation.
 * @param {{x:number,y:number}[]} poly
 * @returns {number} meters^2 (signed)
 */
export function signedArea(poly) {
  if (poly.length < 3) return 0;
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/**
 * Polygon area (always positive).
 * @param {{x:number,y:number}[]} poly
 * @returns {number} meters^2
 */
export function area(poly) {
  return Math.abs(signedArea(poly));
}

/**
 * Ensure a polygon is wound counter-clockwise (returns a new array if needed).
 * @param {{x:number,y:number}[]} poly
 * @returns {{x:number,y:number}[]}
 */
export function ensureCCW(poly) {
  return signedArea(poly) < 0 ? [...poly].reverse() : [...poly];
}

/**
 * Point-in-polygon test using the winding-number approach. Robust for convex
 * and simple polygons (which is all we need: OBBs and door-sweep polygons).
 * @param {{x:number,y:number}[]} poly
 * @param {{x:number,y:number}} p
 * @returns {boolean}
 */
export function containsPoint(poly, p) {
  const n = poly.length;
  if (n < 3) return false;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const pi = poly[i];
    const pj = poly[j];
    const intersect =
      pi.y > p.y !== pj.y > p.y &&
      p.x < ((pj.x - pi.x) * (p.y - pi.y)) / (pj.y - pi.y) + pi.x;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Segment-segment intersection.
 * Returns the intersection point or null. "Touching at endpoints" is treated
 * as an intersection only if the segments are not collinear; we use this for
 * circulation path obstruction where endpoints at the wall are expected.
 * @param {{x:number,y:number}} a1 segment 1 start
 * @param {{x:number,y:number}} a2 segment 1 end
 * @param {{x:number,y:number}} b1 segment 2 start
 * @param {{x:number,y:number}} b2 segment 2 end
 * @returns {{x:number,y:number}|null}
 */
export function segmentIntersection(a1, a2, b1, b2) {
  const d1 = sub(a2, a1);
  const d2 = sub(b2, b1);
  const denom = cross(d1, d2);
  if (denom === 0) return null; // parallel (collinear treated as no intersection for simplicity)
  const diff = sub(b1, a1);
  const t = cross(diff, d2) / denom;
  const u = cross(diff, d1) / denom;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return vec(a1.x + d1.x * t, a1.y + d1.y * t);
}

/**
 * Does a segment intersect a polygon edge? True if it crosses any edge.
 * @param {{x:number,y:number}[]} poly
 * @param {{x:number,y:number}} s1
 * @param {{x:number,y:number}} s2
 * @returns {boolean}
 */
export function segmentIntersectsPolygon(poly, s1, s2) {
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % n];
    if (segmentIntersection(s1, s2, p1, p2)) return true;
  }
  return false;
}

/**
 * Distance from a point to a segment.
 * @param {{x:number,y:number}} s1 segment start
 * @param {{x:number,y:number}} s2 segment end
 * @param {{x:number,y:number}} p point
 * @returns {number} meters
 */
export function distanceToSegment(s1, s2, p) {
  const dx = s2.x - s1.x;
  const dy = s2.y - s1.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - s1.x, p.y - s1.y);
  let t = ((p.x - s1.x) * dx + (p.y - s1.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s1.x + t * dx;
  const cy = s1.y + t * dy;
  return Math.hypot(p.x - cx, p.y - cy);
}

/**
 * Minimum distance from a point to any edge of a polygon.
 * @param {{x:number,y:number}[]} poly
 * @param {{x:number,y:number}} p
 * @returns {number} meters
 */
export function distanceToPolygonEdge(poly, p) {
  const n = poly.length;
  let min = Infinity;
  for (let i = 0; i < n; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % n];
    min = Math.min(min, distanceToSegment(p1, p2, p));
  }
  return min;
}

/**
 * Distance from a point to a polygon (0 if inside).
 * @param {{x:number,y:number}[]} poly
 * @param {{x:number,y:number}} p
 * @returns {number} meters
 */
export function distanceToPolygon(poly, p) {
  return containsPoint(poly, p) ? 0 : distanceToPolygonEdge(poly, p);
}

/**
 * Centroid of a polygon.
 * @param {{x:number,y:number}[]} poly
 * @returns {{x:number,y:number}}
 */
export function centroid(poly) {
  let cx = 0;
  let cy = 0;
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const f = p.x * q.y - q.x * p.y;
    a += f;
    cx += (p.x + q.x) * f;
    cy += (p.y + q.y) * f;
  }
  a /= 2;
  if (a === 0) {
    // Degenerate: average vertices.
    const n = poly.length || 1;
    return vec(
      poly.reduce((s, p) => s + p.x, 0) / n,
      poly.reduce((s, p) => s + p.y, 0) / n
    );
  }
  return vec(cx / (6 * a), cy / (6 * a));
}

// dot/cross re-exports to keep this module self-contained for tests.
export { dot, cross };
