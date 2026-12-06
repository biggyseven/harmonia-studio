// src/validation/report.js
// Harmonia Studio — validation report data model.
//
// Validation produces a list of findings. Each finding has:
//   - level: 'error' (hard constraint violated) | 'warning' (recommendation)
//   - code: a stable string identifier (machine-readable)
//   - message: a human-readable explanation, in the user's language
//   - furnitureIds: ids of the furniture involved (can be empty for room-level)
//   - detail: optional structured data (e.g. penetration distance, missing margin)
//
// The frontend maps level -> color/icon. The engine never produces a level
// called "info" — if we want purely informational findings we add them as
// warnings with a clear message. This keeps the UI logic simple: errors block
// "this looks OK", warnings don't.
//
// Hard constraints (errors):
//   - furniture outside the room
//   - furniture overlapping another non-passable furniture
//   - furniture blocking a door opening (swing arc)
//   - furniture overlapping a window footprint (when it would block light/access)
//
// Recommendations (warnings):
//   - clearance not respected for a piece that doesn't require it
//   - circulation path narrow
//   - viewing distance to TV too short / too long
//   - furniture against a wall when some clearance is recommended
//
// IMPORTANT: Harmonia does NOT certify layouts. The validation is a help, not a
// professional opinion. The product copy says this clearly.

export const LEVELS = Object.freeze({ ERROR: 'error', WARNING: 'warning' });

export const CODES = Object.freeze({
  ROOM_SHAPE_INVALID: 'room.shape_invalid',
  FURNITURE_SHAPE_INVALID: 'furniture.shape_invalid',
  OUT_OF_BOUNDS: 'layout.out_of_bounds',
  COLLISION: 'layout.collision',
  WALL_CLEARANCE_HARD: 'layout.wall_clearance_hard',
  WALL_CLEARANCE_SOFT: 'layout.wall_clearance_soft',
  DOOR_SWING_BLOCKED: 'layout.door_swing_blocked',
  WINDOW_BLOCKED: 'layout.window_blocked',
  OPENING_OVERLAP: 'room.opening_overlap',
  OPENING_FIT: 'room.opening_fit',
  CIRCULATION_NARROW: 'layout.circulation_narrow',
  TV_VIEWING_DISTANCE: 'layout.tv_viewing_distance',
  DUPLICATE_ID: 'layout.duplicate_id',
});

/**
 * @typedef Finding
 * @property {'error'|'warning'} level
 * @property {string} code
 * @property {string} message
 * @property {string[]} furnitureIds
 * @property {Record<string, unknown>} [detail]
 */

/**
 * @typedef ValidationReport
 * @property {boolean} ok true if no errors
 * @property {Finding[]} errors
 * @property {Finding[]} warnings
 * @property {Finding[]} findings all findings, errors first
 * @property {string} createdAt
 */

/**
 * Build a report from a raw list of findings.
 * @param {Finding[]} findings
 * @returns {ValidationReport}
 */
export function buildReport(findings = []) {
  const errors = findings.filter((f) => f.level === 'error');
  const warnings = findings.filter((f) => f.level === 'warning');
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    findings: [...errors, ...warnings],
    createdAt: new Date().toISOString(),
  };
}

/**
 * Create a finding object.
 * @param {'error'|'warning'} level
 * @param {string} code one of CODES
 * @param {string} message
 * @param {string[]} [furnitureIds]
 * @param {Record<string, unknown>} [detail]
 * @returns {Finding}
 */
export function finding(level, code, message, furnitureIds = [], detail) {
  if (level !== 'error' && level !== 'warning') {
    throw new RangeError(`finding: invalid level "${level}"`);
  }
  return { level, code, message, furnitureIds: [...furnitureIds], detail };
}

/**
 * Summarize a report into a short human sentence (French, matching the UI).
 * @param {ValidationReport} report
 * @returns {string}
 */
export function summarize(report) {
  if (report.errors.length === 0 && report.warnings.length === 0) {
    return 'Aucun problème détecté. Les contraintes de base sont respectées.';
  }
  const parts = [];
  if (report.errors.length) {
    parts.push(`${report.errors.length} problème${report.errors.length > 1 ? 's' : ''} bloquant${report.errors.length > 1 ? 's' : ''}`);
  }
  if (report.warnings.length) {
    parts.push(`${report.warnings.length} avertissement${report.warnings.length > 1 ? 's' : ''}`);
  }
  return parts.join(' · ');
}
