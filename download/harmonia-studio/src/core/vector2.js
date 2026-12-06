// src/core/vector2.js
// Harmonia Studio — 2D vector math.
//
// All values are plain numbers in meters. This module is the foundation of the
// geometry engine: it must be pure (no DOM, no I/O) so the entire geometry and
// validation layer can be unit-tested and run in Node without a browser.
//
// Coordinates are planar (x, y) in meters. Rotation is in radians, measured
// counter-clockwise from the positive x-axis. The canvas y-axis points DOWN in
// the DOM, but the engine treats y mathematically; the rendering layer is
// responsible for any axis flip.

/** A frozen zero vector, safe to share. */
export const ZERO = Object.freeze({ x: 0, y: 0 });

/** @param {number} x @param {number} y @returns {{x:number,y:number}} */
export function vec(x, y) {
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new TypeError(`vec(${x}, ${y}): coordinates must be finite numbers`);
  }
  return { x, y };
}

/** @param {{x:number,y:number}} a @param {{x:number,y:number}} b @returns {{x:number,y:number}} */
export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

/** @param {{x:number,y:number}} a @param {{x:number,y:number}} b @returns {{x:number,y:number}} */
export function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y };
}

/** @param {{x:number,y:number}} a @param {number} s @returns {{x:number,y:number}} */
export function scale(a, s) {
  return { x: a.x * s, y: a.y * s };
}

/** @param {{x:number,y:number}} a @returns {number} */
export function length(a) {
  return Math.hypot(a.x, a.y);
}

/** @param {{x:number,y:number}} a @returns {number} */
export function lengthSq(a) {
  return a.x * a.x + a.y * a.y;
}

/** @param {{x:number,y:number}} a @param {{x:number,y:number}} b @returns {number} */
export function dot(a, b) {
  return a.x * b.x + a.y * b.y;
}

/** @param {{x:number,y:number}} a @param {{x:number,y:number}} b @returns {number} */
export function cross(a, b) {
  return a.x * b.y - a.y * b.x;
}

/**
 * Distance between two points.
 * @param {{x:number,y:number}} a
 * @param {{x:number,y:number}} b
 * @returns {number} meters
 */
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** @param {{x:number,y:number}} a @returns {{x:number,y:number}} normalized vector or zero */
export function normalize(a) {
  const l = length(a);
  if (l === 0) return { x: 0, y: 0 };
  return { x: a.x / l, y: a.y / l };
}

/**
 * Rotate a vector by `angle` radians (CCW).
 * @param {{x:number,y:number}} a
 * @param {number} angle radians
 * @returns {{x:number,y:number}}
 */
export function rotate(a, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}

/**
 * Rotate a vector by 90 degrees CCW (cheap, exact).
 * @param {{x:number,y:number}} a
 * @returns {{x:number,y:number}}
 */
export function perp(a) {
  return { x: -a.y, y: a.x };
}

/** @param {{x:number,y:number}} a @returns {{x:number,y:number}} */
export function negate(a) {
  return { x: -a.x, y: -a.y };
}

/** @param {{x:number,y:number}} a @param {number} max @returns {{x:number,y:number}} */
export function clampLengthVec(a, max) {
  const l = length(a);
  if (l <= max) return { x: a.x, y: a.y };
  return scale(normalize(a), max);
}

/**
 * Linear interpolation between a and b. t=0 returns a, t=1 returns b.
 * @param {{x:number,y:number}} a
 * @param {{x:number,y:number}} b
 * @param {number} t
 * @returns {{x:number,y:number}}
 */
export function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Equality with an epsilon tolerance (in meters). Default 1mm.
 * @param {{x:number,y:number}} a
 * @param {{x:number,y:number}} b
 * @param {number} [eps=0.001]
 * @returns {boolean}
 */
export function equals(a, b, eps = 0.001) {
  return Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps;
}

/**
 * Small numeric helper: equality of two numbers within an epsilon.
 * @param {number} x
 * @param {number} y
 * @param {number} [eps=1e-9]
 * @returns {boolean}
 */
export function approx(x, y, eps = 1e-9) {
  return Math.abs(x - y) <= eps;
}
