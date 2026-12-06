// src/core/index.js
// Harmonia Studio — core geometry engine entry point.
//
// This package contains pure functions with no DOM, no I/O and no external
// dependencies. It is the foundation for the spatial engine and is fully
// testable in Node. The validation, layout and persistence layers depend on it.

// Namespaced exports (so consumers can import { units, vector2, ... } if they
// prefer). The short names below are aliased to avoid colliding with function
// names that share a module's name (e.g. `obb` the function vs `obb` the module).
export * as units from './units.js';
export * as vector2 from './vector2.js';
export * as rectModule from './rect.js';
export * as obbModule from './obb.js';
export * as polygon from './polygon.js';
export * as transform from './transform.js';

// Re-export the most-used names at the top level for convenience.
export {
  toMeters,
  fromMeters,
  formatLength,
  formatDimensionValue,
  roundToCm,
  clampLength,
  formatMoney,
  SUPPORTED_LENGTH_UNITS,
  SUPPORTED_CURRENCIES,
} from './units.js';

export {
  vec,
  add,
  sub,
  scale,
  length,
  lengthSq,
  dot,
  cross,
  distance,
  normalize,
  rotate,
  perp,
  negate,
  clampLengthVec,
  lerp,
  equals,
  approx,
} from './vector2.js';

export {
  rect,
  maxCorner,
  center,
  containsRect,
  containsPoint as rectContainsPoint,
  intersects as rectIntersects,
  penetration,
  minTranslation,
  corners as rectCorners,
  shrink,
} from './rect.js';

export {
  obb,
  project,
  intersects as obbIntersects,
  containsPoint as obbContainsPoint,
  distanceToPoint as obbDistanceToPoint,
  toAABB,
  toPolygon as obbToPolygon,
} from './obb.js';

export {
  signedArea,
  area,
  ensureCCW,
  containsPoint as polyContainsPoint,
  segmentIntersection,
  segmentIntersectsPolygon,
  distanceToSegment,
  distanceToPolygonEdge,
  distanceToPolygon,
  centroid,
} from './polygon.js';

export {
  furnitureToOBB,
  fromRendererPercent,
  toRendererPercent,
  normalizeAngle,
  snapAngle,
} from './transform.js';
