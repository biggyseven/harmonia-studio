// src/validation/door-swing.js
// Harmonia Studio — door swing arc / clearance geometry.
//
// A door swings on a hinge. The leaf sweeps through a quarter-circle (or
// half-circle if it swings 180°, but residential interior doors typically open
// to 90° when fully open). The clearance zone the door needs to operate is the
// swept area; furniture inside it blocks the door.
//
// For a door on wall W with offset o and width w:
//   - the hinge is one of the two jambs (left or right, relative to the wall's
//     start->end direction, looking from outside the room)
//   - the leaf radius equals the door width
//   - the swept sector is centered on the hinge, radius = w, angle = 90°,
//     starting along the wall toward the room interior (for an inward door) or
//     toward the exterior (for an outward door)
//
// For validation we only care about INWARD doors (outward doors swing outside
// the room and don't intrude on furniture). We approximate the swept sector with
// a polygon: the hinge point plus a fan of points along the arc. 12 segments is
// more than enough precision for a 0.9 m door (error < 1 cm).

import { vec, rotate, normalize } from '../core/vector2.js';
import { wallSegment, openingJambs, inwardNormal } from '../domain/room.js';

const SEGMENTS = 12;

/**
 * Compute the door swing polygon (the swept area), in meters, inside the room.
 * Returns null for outward-swinging doors (no interior clearance needed) or
 * for non-door openings.
 *
 * @param {import('../domain/room.js').Room} room
 * @param {import('../domain/room.js').Opening} opening
 * @returns {{x:number,y:number}[]|null} polygon CCW, or null
 */
export function doorSwingPolygon(room, opening) {
  if (!opening || opening.kind !== 'door') return null;
  if (opening.swing === 'outward') return null;

  const inward = inwardNormal(room, opening.wall);

  const { jamb1, jamb2 } = openingJambs(room, opening);
  // Hinge: left means the jamb at the start of the wall direction (jamb1),
  // right means jamb2. This matches the convention in domain/room.js.
  const hinge = opening.hinge === 'right' ? jamb2 : jamb1;
  // Direction from hinge to the other jamb (along the wall).
  const alongWall = opening.hinge === 'right' ? vec(jamb1.x - jamb2.x, jamb1.y - jamb2.y) : vec(jamb2.x - jamb1.x, jamb2.y - jamb1.y);
  const alongDir = normalize(alongWall);

  // The door leaf starts along the wall (closed position points alongDir) and
  // sweeps 90° toward the inward normal. The swept sector is the triangle/fan
  // from the hinge out to the arc.
  const radius = opening.width;
  const poly = [hinge];
  // Rotation sense: we want the leaf to sweep INTO the room, so the rotation
  // must take alongDir toward `inward`. The cross product tells us the sign:
  // if cross(alongDir, inward) > 0, we rotate CCW; else CW.
  const crossSign = Math.sign(alongDir.x * inward.y - alongDir.y * inward.x) || 1;
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    const angle = (Math.PI / 2) * t; // 0 .. 90°
    const swept = rotate(alongDir, crossSign * angle);
    poly.push(vec(hinge.x + swept.x * radius, hinge.y + swept.y * radius));
  }
  // Close the polygon back to the hinge implicitly (functions treat it as
  // closed via modulo indexing).
  return poly;
}

/**
 * Compute the window footprint polygon (the rectangular zone in front of the
 * window, inside the room, up to the sill height). Furniture whose top is
 * above the sill and which intersects this zone blocks the window.
 *
 * For 2D validation we use a simpler rule: any non-passable furniture whose
 * footprint intersects a thin strip just inside the window is flagged. The
 * strip depth is 0.4 m by default (a typical sill depth + a bit).
 *
 * @param {import('../domain/room.js').Room} room
 * @param {import('../domain/room.js').Opening} opening
 * @param {number} [stripDepth=0.4] meters
 * @returns {{x:number,y:number}[]|null} polygon CCW or null
 */
export function windowClearancePolygon(room, opening, stripDepth = 0.4) {
  if (!opening || opening.kind !== 'window') return null;
  const inward = inwardNormal(room, opening.wall);
  const { jamb1, jamb2 } = openingJambs(room, opening);
  const depth = { x: inward.x * stripDepth, y: inward.y * stripDepth };
  return [
    jamb1,
    jamb2,
    { x: jamb2.x + depth.x, y: jamb2.y + depth.y },
    { x: jamb1.x + depth.x, y: jamb1.y + depth.y },
  ];
}
