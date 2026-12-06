// src/core/rect.js
// Harmonia Studio — axis-aligned rectangle.
//
// Used for room boundaries (rectangle from origin to (width, length)) and for
// axis-aligned bounding boxes of furniture. Furniture has its own oriented
// representation in domain/furniture.js; this module provides the simpler
// axis-aligned primitives used for boundary checks and cheap broad-phase tests.
//
// All units are meters. A rect is { x, y, w, h } where (x, y) is the bottom-left
// corner and w, h are width and height (both strictly positive).

import { vec } from './vector2.js';

/**
 * Create an axis-aligned rectangle. Normalizes negative sizes.
 * @param {number} x bottom-left x
 * @param {number} y bottom-left y
 * @param {number} w width (m)
 * @param {number} h height (m)
 * @returns {{x:number,y:number,w:number,h:number}}
 */
export function rect(x, y, w, h) {
  if ([x, y, w, h].some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
    throw new TypeError('rect: all arguments must be finite numbers');
  }
  // Normalize so width and height are always positive.
  if (w < 0) {
    x = x + w;
    w = -w;
  }
  if (h < 0) {
    y = y + h;
    h = -h;
  }
  return { x, y, w, h };
}

/** @param {{x:number,y:number,w:number,h:number}} r @returns {{x:number,y:number}} top-right corner */
export function maxCorner(r) {
  return vec(r.x + r.w, r.y + r.h);
}

/** @param {{x:number,y:number,w:number,h:number}} r @returns {{x:number,y:number}} center */
export function center(r) {
  return vec(r.x + r.w / 2, r.y + r.h / 2);
}

/**
 * Does rectangle `outer` fully contain rectangle `inner`?
 * @param {{x:number,y:number,w:number,h:number}} outer
 * @param {{x:number,y:number,w:number,h:number}} inner
 * @param {number} [eps=0] tolerance in meters
 * @returns {boolean}
 */
export function containsRect(outer, inner, eps = 0) {
  return (
    inner.x >= outer.x - eps &&
    inner.y >= outer.y - eps &&
    inner.x + inner.w <= outer.x + outer.w + eps &&
    inner.y + inner.h <= outer.y + outer.h + eps
  );
}

/**
 * Does rectangle `r` contain a point?
 * @param {{x:number,y:number,w:number,h:number}} r
 * @param {{x:number,y:number}} p
 * @param {number} [eps=0]
 * @returns {boolean}
 */
export function containsPoint(r, p, eps = 0) {
  return p.x >= r.x - eps && p.x <= r.x + r.w + eps && p.y >= r.y - eps && p.y <= r.y + r.h + eps;
}

/**
 * Test whether two axis-aligned rectangles intersect (overlap OR touch). Two
 * rects that merely share an edge (abutting) are considered to intersect,
 * because for furniture "abutting" is a real contact condition we want to
 * surface.
 *
 * The optional `eps` shifts the threshold:
 *   - eps = 0 (default): touching counts as intersecting.
 *   - eps > 0: a gap up to `eps` also counts (loose test).
 *   - eps < 0: a real overlap of at least |eps| is required (strict test);
 *     touching alone is NOT enough.
 *
 * @param {{x:number,y:number,w:number,h:number}} a
 * @param {{x:number,y:number,w:number,h:number}} b
 * @param {number} [eps=0]
 * @returns {boolean}
 */
export function intersects(a, b, eps = 0) {
  return (
    a.x <= b.x + b.w + eps &&
    a.x + a.w >= b.x - eps &&
    a.y <= b.y + b.h + eps &&
    a.y + a.h >= b.y - eps
  );
}

/**
 * Signed overlap distance between two rects on each axis.
 * Negative => separated by that margin on that axis. Zero => touching.
 * @param {{x:number,y:number,w:number,h:number}} a
 * @param {{x:number,y:number,w:number,h:number}} b
 * @returns {{x:number,y:number}} negative values indicate separation
 */
export function penetration(a, b) {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return { x: ox, y: oy };
}

/**
 * Minimum translation vector to push `mover` out of `blocker`.
 * Returns null if they don't intersect.
 * @param {{x:number,y:number,w:number,h:number}} mover
 * @param {{x:number,y:number,w:number,h:number}} blocker
 * @returns {{x:number,y:number}|null}
 */
export function minTranslation(mover, blocker) {
  const p = penetration(mover, blocker);
  if (p.x <= 0 || p.y <= 0) return null;
  if (p.x < p.y) {
    const sign = mover.x + mover.w / 2 < blocker.x + blocker.w / 2 ? -1 : 1;
    return { x: p.x * sign, y: 0 };
  }
  const sign = mover.y + mover.h / 2 < blocker.y + blocker.h / 2 ? -1 : 1;
  return { x: 0, y: p.y * sign };
}

/** @param {{x:number,y:number,w:number,h:number}} r @returns {{x:number,y:number}[]} four corners CCW from bottom-left */
export function corners(r) {
  return [vec(r.x, r.y), vec(r.x + r.w, r.y), vec(r.x + r.w, r.y + r.h), vec(r.x, r.y + r.h)];
}

/**
 * Shrink/grow a rect by `margin` meters on every side. Negative margin grows.
 * @param {{x:number,y:number,w:number,h:number}} r
 * @param {number} margin meters
 * @returns {{x:number,y:number,w:number,h:number}|null} null if it collapses
 */
export function shrink(r, margin) {
  const w = r.w - 2 * margin;
  const h = r.h - 2 * margin;
  if (w <= 0 || h <= 0) return null;
  return { x: r.x + margin, y: r.y + margin, w, h };
}
