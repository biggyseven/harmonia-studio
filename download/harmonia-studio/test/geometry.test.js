// test/geometry.test.js
// Harmonia Studio — geometry engine tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vec, add, sub, scale, distance, rotate, normalize, perp, dot, cross, equals, approx, length } from '../src/core/vector2.js';
import { rect, containsRect, intersects as rectIntersects, penetration, minTranslation, shrink, corners as rectCorners } from '../src/core/rect.js';
import { obb, intersects as obbIntersects, containsPoint as obbContainsPoint, distanceToPoint as obbDistanceToPoint, toAABB } from '../src/core/obb.js';
import { containsPoint as polyContainsPoint, segmentIntersection, distanceToSegment, distanceToPolygon, signedArea, ensureCCW } from '../src/core/polygon.js';
import { furnitureToOBB, fromRendererPercent, toRendererPercent, normalizeAngle, snapAngle } from '../src/core/transform.js';
import { toMeters, fromMeters, formatLength, roundToCm, clampLength, formatMoney } from '../src/core/units.js';

test('vector2: add/sub/scale/distance', () => {
  const a = vec(1, 2);
  const b = vec(3, 1);
  assert.deepEqual(add(a, b), { x: 4, y: 3 });
  assert.deepEqual(sub(a, b), { x: -2, y: 1 });
  assert.deepEqual(scale(a, 2), { x: 2, y: 4 });
  assert.equal(distance(a, b), Math.hypot(2, -1));
});

test('vector2: rotate 90deg CCW', () => {
  const r = rotate(vec(1, 0), Math.PI / 2);
  assert.ok(approx(r.x, 0, 1e-9));
  assert.ok(approx(r.y, 1, 1e-9));
});

test('vector2: perp is rotate 90deg CCW', () => {
  const p = perp(vec(1, 0));
  assert.ok(approx(p.x, 0, 1e-9));
  assert.ok(approx(p.y, 1, 1e-9));
});

test('vector2: dot and cross', () => {
  assert.equal(dot(vec(1, 0), vec(0, 1)), 0);
  assert.equal(dot(vec(1, 2), vec(3, 4)), 11);
  assert.equal(cross(vec(1, 0), vec(0, 1)), 1);
  assert.equal(cross(vec(2, 3), vec(4, 5)), 2 * 5 - 3 * 4);
});

test('vector2: normalize zero vector stays zero', () => {
  assert.deepEqual(normalize(vec(0, 0)), { x: 0, y: 0 });
  const n = normalize(vec(3, 4));
  assert.ok(approx(length(n), 1, 1e-9));
});

test('vector2: equals with epsilon', () => {
  assert.ok(equals(vec(1, 1), vec(1.0005, 1.0005), 0.001));
  assert.ok(!equals(vec(1, 1), vec(1.01, 1), 0.001));
});

test('rect: contains rect', () => {
  const outer = rect(0, 0, 10, 10);
  assert.ok(containsRect(outer, rect(2, 2, 4, 4)));
  assert.ok(!containsRect(outer, rect(8, 8, 4, 4)));
});

test('rect: intersect detects overlap and touch', () => {
  assert.ok(rectIntersects(rect(0, 0, 2, 2), rect(1, 1, 2, 2)));
  assert.ok(!rectIntersects(rect(0, 0, 2, 2), rect(3, 0, 1, 1)));
  // touching counts as intersect when eps=0 (overlap is 0)
  assert.ok(rectIntersects(rect(0, 0, 2, 2), rect(2, 0, 2, 2)));
  // require a real overlap with negative eps
  assert.ok(!rectIntersects(rect(0, 0, 2, 2), rect(2, 0, 2, 2), -0.001));
});

test('rect: penetration returns overlap on each axis', () => {
  const p = penetration(rect(0, 0, 2, 2), rect(1, 1, 2, 2));
  assert.ok(p.x > 0 && p.y > 0);
  // separated => negative penetration
  const q = penetration(rect(0, 0, 1, 1), rect(2, 0, 1, 1));
  assert.ok(q.x < 0 || q.y < 0);
});

test('rect: minTranslation pushes mover out', () => {
  const blocker = rect(1, 1, 2, 2);
  const mtv = minTranslation(rect(0, 0, 2, 2), blocker);
  assert.ok(mtv !== null);
  // After applying mtv, mover should no longer have a real overlap with the
  // blocker (it may still abut, which counts as "intersecting" in our relaxed
  // sense, so we check penetration instead).
  const moved = rect(0 + mtv.x, 0 + mtv.y, 2, 2);
  const p = penetration(moved, blocker);
  assert.ok(p.x <= 1e-9 || p.y <= 1e-9, `expected no real overlap, got penetration (${p.x}, ${p.y})`);
});

test('rect: minTranslation null when no intersection', () => {
  assert.equal(minTranslation(rect(0, 0, 1, 1), rect(5, 5, 1, 1)), null);
});

test('rect: shrink collapses to null when margin too big', () => {
  assert.equal(shrink(rect(0, 0, 2, 2), 1.5), null);
  const s = shrink(rect(0, 0, 4, 4), 1);
  assert.deepEqual(s, { x: 1, y: 1, w: 2, h: 2 });
});

test('rect: corners returns 4 CCW from bottom-left', () => {
  const c = rectCorners(rect(0, 0, 2, 1));
  assert.equal(c.length, 4);
  assert.deepEqual(c[0], { x: 0, y: 0 });
  assert.deepEqual(c[1], { x: 2, y: 0 });
  assert.deepEqual(c[2], { x: 2, y: 1 });
  assert.deepEqual(c[3], { x: 0, y: 1 });
});

test('obb: axis-aligned OBB intersects', () => {
  const a = obb(vec(1, 1), 2, 2, 0);
  const b = obb(vec(2, 2), 2, 2, 0);
  assert.ok(obbIntersects(a, b));
});

test('obb: separated OBBs do not intersect', () => {
  const a = obb(vec(0, 0), 1, 1, 0);
  const b = obb(vec(5, 5), 1, 1, 0);
  assert.ok(!obbIntersects(a, b));
});

test('obb: rotated OBB collision (the case axis-aligned AABB would miss)', () => {
  // Two long thin boxes, perpendicular, overlapping at their midpoints.
  // AABB would see them as 2x2 squares and report collision; the rotated SAT
  // also reports collision here (they DO overlap). The interesting case is the
  // opposite: two 45° rotated boxes whose AABBs overlap but the boxes don't.
  const a = obb(vec(0, 0), 2, 0.2, Math.PI / 4);
  const b = obb(vec(1.5, 0), 2, 0.2, Math.PI / 4);
  // Their AABBs overlap (the AABB of a 45° long box is wide) but the boxes
  // themselves are far apart along their shared axis.
  const aabbA = toAABB(a);
  const aabbB = toAABB(b);
  assert.ok(rectIntersects(aabbA, aabbB), 'AABBs should overlap');
  assert.ok(!obbIntersects(a, b), 'OBBs should NOT collide (this is the SAT win)');
});

test('obb: containsPoint and distanceToPoint', () => {
  const b = obb(vec(0, 0), 2, 2, 0);
  assert.ok(obbContainsPoint(b, vec(0.5, 0.5)));
  assert.ok(!obbContainsPoint(b, vec(2, 0)));
  assert.equal(obbDistanceToPoint(b, vec(2, 0)), 1);
});

test('obb: rejects non-positive size', () => {
  assert.throws(() => obb(vec(0, 0), 0, 1, 0));
  assert.throws(() => obb(vec(0, 0), 1, -1, 0));
});

test('polygon: containsPoint for a square', () => {
  const sq = [vec(0, 0), vec(2, 0), vec(2, 2), vec(0, 2)];
  assert.ok(polyContainsPoint(sq, vec(1, 1)));
  assert.ok(!polyContainsPoint(sq, vec(3, 1)));
  // point on edge: convention here is exclusive on top/right for robustness,
  // but interior of an edge counts as inside
  assert.ok(polyContainsPoint(sq, vec(1, 0.0001)));
});

test('polygon: signedArea and ensureCCW', () => {
  const cw = [vec(0, 0), vec(0, 2), vec(2, 2), vec(2, 0)]; // clockwise
  assert.ok(signedArea(cw) < 0);
  const ccw = ensureCCW(cw);
  assert.ok(signedArea(ccw) > 0);
});

test('polygon: segmentIntersection', () => {
  const i = segmentIntersection(vec(0, 0), vec(2, 2), vec(0, 2), vec(2, 0));
  assert.ok(i !== null && approx(i.x, 1, 1e-9) && approx(i.y, 1, 1e-9));
  // parallel: no intersection
  assert.equal(segmentIntersection(vec(0, 0), vec(1, 0), vec(0, 1), vec(1, 1)), null);
  // out of range: no intersection
  assert.equal(segmentIntersection(vec(0, 0), vec(1, 0), vec(5, -1), vec(5, 1)), null);
});

test('polygon: distanceToSegment', () => {
  assert.equal(distanceToSegment(vec(0, 0), vec(2, 0), vec(1, 1)), 1);
  assert.equal(distanceToSegment(vec(0, 0), vec(2, 0), vec(3, 0)), 1);
  assert.equal(distanceToSegment(vec(0, 0), vec(2, 0), vec(-1, 0)), 1);
});

test('polygon: distanceToPolygon (0 inside)', () => {
  const sq = [vec(0, 0), vec(2, 0), vec(2, 2), vec(0, 2)];
  assert.equal(distanceToPolygon(sq, vec(1, 1)), 0);
  assert.ok(approx(distanceToPolygon(sq, vec(3, 1)), 1, 1e-9));
});

test('transform: furnitureToOBB builds OBB from footprint', () => {
  const f = { x: 2, y: 2, width: 2, depth: 1, rotation: 0 };
  const b = furnitureToOBB(f);
  assert.deepEqual(b.center, { x: 2, y: 2 });
  assert.equal(b.halfExtents.x, 1);
  assert.equal(b.halfExtents.y, 0.5);
});

test('transform: renderer percent <-> meters round-trip flips y', () => {
  const room = { width: 5, length: 4 };
  const size = { width: 1, depth: 1 };
  // Place furniture top-left at (0%, 0%) => center at (0.5, 3.5) in meters.
  const m = fromRendererPercent(0, 0, room, size);
  assert.ok(approx(m.x, 0.5, 1e-9));
  assert.ok(approx(m.y, 3.5, 1e-9));
  const back = toRendererPercent(m, room, size);
  assert.ok(approx(back.x, 0, 1e-9));
  assert.ok(approx(back.y, 0, 1e-9));
});

test('transform: normalizeAngle and snapAngle', () => {
  assert.ok(approx(normalizeAngle(Math.PI * 1.5), -Math.PI / 2, 1e-9));
  assert.equal(snapAngle(0.1), 0);
  assert.equal(snapAngle(Math.PI / 2 + 0.05), Math.PI / 2);
});

test('units: toMeters / fromMeters', () => {
  assert.equal(toMeters(100, 'cm'), 1);
  assert.equal(toMeters(2.5, 'm'), 2.5);
  assert.equal(fromMeters(1, 'cm'), 100);
  assert.equal(fromMeters(1, 'm'), 1);
  assert.throws(() => toMeters(1, 'km'));
  assert.throws(() => toMeters(NaN, 'm'));
});

test('units: formatLength uses French locale', () => {
  assert.equal(formatLength(1.5, 'm'), '1,50 m');
  assert.equal(formatLength(1.5, 'cm'), '150 cm');
});

test('units: roundToCm rounds to 0.01 m', () => {
  assert.equal(roundToCm(1.234), 1.23);
  assert.equal(roundToCm(1.236), 1.24);
});

test('units: clampLength floors to min and NaN', () => {
  assert.equal(clampLength(NaN), 0.01);
  assert.equal(clampLength(-5), 0.01);
  assert.equal(clampLength(2000), 1000);
});

test('units: formatMoney FCFA', () => {
  assert.equal(formatMoney(1500000, 'FCFA'), '1 500 000 FCFA');
  assert.throws(() => formatMoney(10, 'USD'));
});
