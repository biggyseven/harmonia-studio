// src/validation/validate.js
// Harmonia Studio — spatial validation.
//
// This is the heart of the spatial engine. Given a project (room + active
// layout), it produces a ValidationReport listing every problem found, split
// into hard errors (blocking) and warnings (recommendations).
//
// The checks are intentionally simple, deterministic and explainable. They are
// NOT an architectural or ergonomic certification; the product copy says so.
//
// Checks:
//   1. shape validation (room + each furniture instance)
//   2. room openings fit on their walls and don't overlap each other
//   3. every non-passable furniture is fully inside the room (HARD)
//   4. non-passable furniture do not overlap each other (HARD)
//   5. furniture does not block an inward door's swing (HARD)
//   6. furniture does not block a window (HARD, soft for low passable items)
//   7. wall clearance is respected (HARD if requiresClearance, else WARNING)
//   8. basic circulation: a path between the room's main door and the window(s)
//      is at least 60 cm wide (WARNING)
//   9. TV viewing distance: between 1.5× and 3× the screen diagonal (WARNING)
//
// Performance: O(n²) over furniture for collision, which is fine for a living
// room (a few dozen items). For larger layouts we'd add a broad-phase grid; not
// needed yet.

import { furnitureToOBB, obbIntersects, toAABB, obbToPolygon, rectContainsPoint, rect } from '../core/index.js';
import { containsPoint as polyContainsPoint, segmentIntersectsPolygon, distanceToSegment } from '../core/polygon.js';
import { vec, distance } from '../core/vector2.js';
import { validateRoomShape } from '../domain/room.js';
import { validateFurnitureShape, validateLayoutShape } from '../domain/index.js';
import { wallSegment, overlappingOpenings, openingFitsOnWall } from '../domain/room.js';
import { doorSwingPolygon, windowClearancePolygon } from './door-swing.js';
import { buildReport, finding, CODES } from './report.js';

// Default thresholds in meters.
const CIRCULATION_MIN_WIDTH = 0.6; // 60 cm minimum walkway
const TV_MIN_DIST_FACTOR = 1.5; // min viewing distance = 1.5× diagonal
const TV_MAX_DIST_FACTOR = 3.0; // max = 3× diagonal

/**
 * Validate a whole project (room + active layout).
 * @param {import('../domain/project.js').Project} project
 * @param {{circulationMin?:number, tvMinFactor?:number, tvMaxFactor?:number}} [opts]
 * @returns {import('./report.js').ValidationReport}
 */
export function validateProject(project, opts = {}) {
  const findings = [];
  if (!project || typeof project !== 'object') {
    return buildReport([finding('error', CODES.ROOM_SHAPE_INVALID, 'Projet invalide.')]);
  }
  const layout = project.layouts && project.layouts[0];
  if (!layout) {
    return buildReport([finding('error', CODES.ROOM_SHAPE_INVALID, 'Le projet n\'a aucune disposition active.')]);
  }
  return validateLayout(project.room, layout, opts);
}

/**
 * Validate a single layout against a room.
 * @param {import('../domain/room.js').Room} room
 * @param {import('../domain/layout.js').Layout} layout
 * @param {{circulationMin?:number, tvMinFactor?:number, tvMaxFactor?:number}} [opts]
 * @returns {import('./report.js').ValidationReport}
 */
export function validateLayout(room, layout, opts = {}) {
  const findings = [];
  const circMin = opts.circulationMin ?? CIRCULATION_MIN_WIDTH;
  const tvMin = opts.tvMinFactor ?? TV_MIN_DIST_FACTOR;
  const tvMax = opts.tvMaxFactor ?? TV_MAX_DIST_FACTOR;

  // 1. Shape validation.
  for (const e of validateRoomShape(room)) findings.push(finding('error', CODES.ROOM_SHAPE_INVALID, e));
  for (const e of validateLayoutShape(layout)) {
    // Don't double-report shape errors at the layout level; only flag furniture shape.
    if (!e.startsWith('furniture[')) findings.push(finding('error', CODES.ROOM_SHAPE_INVALID, e));
  }
  layout.furniture.forEach((f, i) => {
    for (const e of validateFurnitureShape(f)) {
      findings.push(finding('error', CODES.FURNITURE_SHAPE_INVALID, `furniture[${i}]: ${e}`, [f.id]));
    }
  });

  // 2. Openings fit and don't overlap.
  for (const op of room.openings || []) {
    if (!openingFitsOnWall(room, op)) {
      findings.push(finding('error', CODES.OPENING_FIT, `L'ouverture sur le mur ${op.wall} dépasse la longueur du mur.`, [], { wall: op.wall, offset: op.offset, width: op.width }));
    }
  }
  for (const { a, b, wall } of overlappingOpenings(room)) {
    findings.push(finding('error', CODES.OPENING_OVERLAP, `Deux ouvertures se chevauchent sur le mur ${wall}.`, [], { wall, a: a.id, b: b.id }));
  }

  // Pre-compute OBBs once.
  const obbs = layout.furniture.map((f) => ({ f, obb: furnitureToOBB(f), aabb: null }));
  obbs.forEach((o) => (o.aabb = toAABB(o.obb)));

  // Room boundary rectangle (axis-aligned).
  const roomRect = rect(0, 0, room.width, room.length);

  // 3. Inside-room check (HARD). Use the AABB since the room is axis-aligned;
  //    an OBB entirely inside an axis-aligned rect is fully inside iff its AABB
  //    is (rotated furniture can't poke out without its AABB also poking out,
  //    except for very specific corner cases — we also check each OBB corner).
  obbs.forEach(({ f, obb, aabb }) => {
    if (f.passable) {
      // For passable items we still warn if they poke outside (a rug shouldn't
      // hang outside the room).
      if (!rectContainsPoint(roomRect, { x: aabb.x, y: aabb.y }) || !rectContainsPoint(roomRect, { x: aabb.x + aabb.w, y: aabb.y + aabb.h })) {
        findings.push(finding('warning', CODES.OUT_OF_BOUNDS, `${f.name} dépasse légèrement les limites de la pièce.`, [f.id]));
      }
      return;
    }
    const cornersInside = obb.corners.every((c) => rectContainsPoint(roomRect, c, 1e-9));
    if (!cornersInside) {
      findings.push(finding('error', CODES.OUT_OF_BOUNDS, `${f.name} sort des limites de la pièce.`, [f.id]));
    }
  });

  // 4. Collision between non-passable furniture (HARD). Passable vs passable is
  //    allowed (rug under a coffee table is fine). Passable vs non-passable is
  //    allowed too (rug under sofa). Non-passable vs non-passable is blocked.
  for (let i = 0; i < obbs.length; i++) {
    for (let j = i + 1; j < obbs.length; j++) {
      const a = obbs[i];
      const b = obbs[j];
      if (a.f.passable || b.f.passable) continue;
      if (obbIntersects(a.obb, b.obb)) {
        findings.push(finding('error', CODES.COLLISION, `${a.f.name} et ${b.f.name} se chevauchent.`, [a.f.id, b.f.id]));
      }
    }
  }

  // 5. Door swing obstruction (HARD).
  const doors = (room.openings || []).filter((o) => o.kind === 'door');
  for (const door of doors) {
    const swing = doorSwingPolygon(room, door);
    if (!swing) continue; // outward door
    for (const { f, obb } of obbs) {
      if (f.passable) continue;
      const fpoly = obbToPolygon(obb);
      // Obstruction if any furniture corner is inside the swing, or any swing
      // point is inside the furniture, or edges cross.
      const cornersInSwing = fpoly.some((p) => polyContainsPoint(swing, p));
      const swingCornersInFurniture = swing.some((p) => polyContainsPoint(fpoly, p));
      const edgesCross = fpoly.some((_, i) => {
        const a1 = fpoly[i];
        const a2 = fpoly[(i + 1) % fpoly.length];
        return segmentIntersectsPolygon(swing, a1, a2);
      });
      if (cornersInSwing || swingCornersInFurniture || edgesCross) {
        findings.push(finding('error', CODES.DOOR_SWING_BLOCKED, `${f.name} bloque l'ouverture de la porte sur le mur ${door.wall}.`, [f.id], { wall: door.wall, doorId: door.id }));
      }
    }
  }

  // 6. Window obstruction (HARD for non-passable, soft for tall passable).
  const windows = (room.openings || []).filter((o) => o.kind === 'window');
  for (const win of windows) {
    const zone = windowClearancePolygon(room, win);
    if (!zone) continue;
    for (const { f, obb } of obbs) {
      if (f.passable && f.height < 0.5) continue; // rug under a window is fine
      const fpoly = obbToPolygon(obb);
      const cornersInZone = fpoly.some((p) => polyContainsPoint(zone, p));
      if (cornersInZone) {
        const level = f.passable ? 'warning' : 'error';
        const verb = level === 'error' ? 'bloque' : 'empiète sur';
        findings.push(finding(level, CODES.WINDOW_BLOCKED, `${f.name} ${verb} la fenêtre du mur ${win.wall}.`, [f.id], { wall: win.wall, windowId: win.id }));
      }
    }
  }

  // 7. Wall clearance.
  //    For each furniture, compute the distance from each edge of its OBB to
  //    the nearest wall. If the furniture's category requiresClearance and the
  //    distance is below its clearance, that's a HARD error. Otherwise below
  //    clearance is a WARNING.
  const wallSegments = WALLS.map((w) => ({ wall: w, seg: wallSegment(room, w) }));
  for (const { f, obb } of obbs) {
    if (f.clearance <= 0) continue;
    const fpoly = obbToPolygon(obb);
    let minDist = Infinity;
    for (const ws of wallSegments) {
      for (const corner of fpoly) {
        const d = distanceToSegment(ws.seg.start, ws.seg.end, corner);
        if (d < minDist) minDist = d;
      }
    }
    if (minDist < f.clearance - 1e-6) {
      const level = f.requiresClearance ? 'error' : 'warning';
      const code = f.requiresClearance ? CODES.WALL_CLEARANCE_HARD : CODES.WALL_CLEARANCE_SOFT;
      findings.push(finding(level, code, `${f.name} est à ${Math.round(minDist * 100)} cm d'un mur (minimum recommandé : ${Math.round(f.clearance * 100)} cm).`, [f.id], { distance: minDist, required: f.clearance }));
    }
  }

  // 8. Circulation: from each door to each window, the straight segment must
  //    stay at least circMin away from non-passable furniture. We approximate
  //    the "width" of a path as the minimum distance from the segment to any
  //    furniture center, minus the furniture's max half-extent. If that width
  //    is below circMin, warn. This is a rough heuristic — it's a warning.
  if (doors.length && windows.length) {
    for (const door of doors) {
      const dseg = wallSegment(room, door.wall);
      const dCenter = midpoint(dseg);
      for (const win of windows) {
        const wseg = wallSegment(room, win.wall);
        const wCenter = midpoint(wseg);
        let minClear = Infinity;
        for (const { f, obb } of obbs) {
          if (f.passable) continue;
          // Distance from the furniture center to the path segment, minus the
          // furniture's bounding radius (approx).
          const r = Math.max(obb.halfExtents.x, obb.halfExtents.y);
          const d = distanceToSegment(dCenter, wCenter, obb.center) - r;
          if (d < minClear) minClear = d;
        }
        if (minClear < circMin) {
          findings.push(finding('warning', CODES.CIRCULATION_NARROW, `Le passage entre la porte (${door.wall}) et la fenêtre (${win.wall}) est étroit (${Math.round(Math.max(0, minClear) * 100)} cm).`, [], { from: door.wall, to: win.wall, width: Math.max(0, minClear) }));
        }
      }
    }
  }

  // 9. TV viewing distance (WARNING).
  const tv = layout.furniture.find((f) => f.catalogId === 'tv-screen' || /t[ée]l[ée]vision/i.test(f.name));
  const seating = layout.furniture.find((f) => f.catalogId === 'sofa-3seat' || f.catalogId === 'sofa-2seat' || /canap[ée]/i.test(f.name));
  if (tv && seating) {
    const d = distance(vec(tv.x, tv.y), vec(seating.x, seating.y));
    // Approximate screen diagonal from width (16:9).
    const diag = (tv.width * Math.sqrt(1 + (9 / 16) ** 2));
    const minD = diag * tvMin;
    const maxD = diag * tvMax;
    if (d < minD) {
      findings.push(finding('warning', CODES.TV_VIEWING_DISTANCE, `La télévision est peut-être trop proche du canapé (${d.toFixed(2)} m pour un minimum conseillé de ${minD.toFixed(2)} m).`, [tv.id, seating.id], { distance: d, min: minD, max: maxD }));
    } else if (d > maxD) {
      findings.push(finding('warning', CODES.TV_VIEWING_DISTANCE, `La télévision est peut-être trop éloignée du canapé (${d.toFixed(2)} m pour un maximum conseillé de ${maxD.toFixed(2)} m).`, [tv.id, seating.id], { distance: d, min: minD, max: maxD }));
    }
  }

  return buildReport(findings);
}

const WALLS = ['north', 'south', 'east', 'west'];

function midpoint(seg) {
  return { x: (seg.start.x + seg.end.x) / 2, y: (seg.start.y + seg.end.y) / 2 };
}

/**
 * Validate that a single position is a valid placement for `furniture` in the
 * room, ignoring other furniture. Used by the editor during drag to give
 * immediate feedback ("can I drop here?").
 * @param {import('../domain/room.js').Room} room
 * @param {import('../domain/furniture.js').FurnitureInstance} furniture
 * @returns {import('./report.js').ValidationReport}
 */
export function validatePlacement(room, furniture) {
  const layout = { id: 'placement-check', name: 'check', createdAt: '1970-01-01T00:00:00.000Z', furniture: [furniture] };
  return validateLayout(room, layout);
}
