// src/domain/catalog.js
// Harmonia Studio — furniture catalog.
//
// Realistic metric defaults for a residential living room (salon), the first
// product scope. Sizes reflect common European/West-African furniture; they
// are starting points, not exact product specs. The user can override each
// instance's dimensions in the editor.
//
// Clearances are recommendations, not legal requirements. They follow
// common-sense living-room ergonomics:
//   - seating needs ~50 cm in front to extend legs and walk past
//   - a coffee table needs ~45 cm clearance from seating for knees and access
//   - a TV should be ~1.5-2.5 m from the seating for a typical viewing distance
//   - appliances (fridge) require air clearance behind for the compressor
//
// `requiresClearance: true` means the validation layer treats the clearance as
// a HARD constraint (it will block placement too close). Otherwise it is a
// recommendation that surfaces as a warning, not an error.

/** @type {import('./furniture.js').FurnitureCategory[]} */
export const CATALOG = Object.freeze([
  {
    id: 'sofa-3seat',
    name: 'Canapé 3 places',
    group: 'seating',
    width: 2.1,
    depth: 0.9,
    height: 0.85,
    passable: false,
    clearance: 0.5,
    requiresClearance: false,
    shape: 'rect',
    icon: '▰',
  },
  {
    id: 'sofa-2seat',
    name: 'Canapé 2 places',
    group: 'seating',
    width: 1.6,
    depth: 0.9,
    height: 0.85,
    passable: false,
    clearance: 0.5,
    requiresClearance: false,
    shape: 'rect',
    icon: '▱',
  },
  {
    id: 'armchair',
    name: 'Fauteuil',
    group: 'seating',
    width: 0.85,
    depth: 0.85,
    height: 0.85,
    passable: false,
    clearance: 0.45,
    requiresClearance: false,
    shape: 'rect',
    icon: '◩',
  },
  {
    id: 'coffee-table',
    name: 'Table basse',
    group: 'table',
    width: 1.1,
    depth: 0.6,
    height: 0.42,
    passable: false,
    clearance: 0.45,
    requiresClearance: false,
    shape: 'rect',
    icon: '◯',
  },
  {
    id: 'coffee-table-round',
    name: 'Table basse ronde',
    group: 'table',
    width: 0.9,
    depth: 0.9,
    height: 0.42,
    passable: false,
    clearance: 0.45,
    requiresClearance: false,
    shape: 'round',
    icon: '◯',
  },
  {
    id: 'tv-unit',
    name: 'Meuble TV',
    group: 'storage',
    width: 1.4,
    depth: 0.4,
    height: 0.5,
    passable: false,
    clearance: 0.1,
    requiresClearance: false,
    shape: 'rect',
    icon: '▥',
  },
  {
    id: 'tv-screen',
    name: 'Télévision',
    group: 'appliance',
    width: 1.25,
    depth: 0.1,
    height: 0.7,
    passable: true,
    clearance: 1.8,
    requiresClearance: false,
    shape: 'rect',
    icon: '▭',
  },
  {
    id: 'bookshelf',
    name: 'Bibliothèque',
    group: 'storage',
    width: 0.9,
    depth: 0.35,
    height: 1.8,
    passable: false,
    clearance: 0.1,
    requiresClearance: false,
    shape: 'rect',
    icon: '▤',
  },
  {
    id: 'sideboard',
    name: 'Buffet',
    group: 'storage',
    width: 1.6,
    depth: 0.45,
    height: 0.85,
    passable: false,
    clearance: 0.4,
    requiresClearance: false,
    shape: 'rect',
    icon: '▦',
  },
  {
    id: 'plant',
    name: 'Plante',
    group: 'decoration',
    width: 0.5,
    depth: 0.5,
    height: 1.4,
    passable: true,
    clearance: 0.1,
    requiresClearance: false,
    shape: 'round',
    icon: '♧',
  },
  {
    id: 'rug',
    name: 'Tapis',
    group: 'decoration',
    width: 2.4,
    depth: 1.6,
    height: 0.02,
    passable: true,
    clearance: 0,
    requiresClearance: false,
    shape: 'rect',
    icon: '▭',
  },
  {
    id: 'floor-lamp',
    name: 'Lampadaire',
    group: 'lighting',
    width: 0.4,
    depth: 0.4,
    height: 1.6,
    passable: true,
    clearance: 0.1,
    requiresClearance: false,
    shape: 'round',
    icon: '◒',
  },
  {
    id: 'nest-tables',
    name: 'Tables gigognes',
    group: 'table',
    width: 0.55,
    depth: 0.4,
    height: 0.48,
    passable: false,
    clearance: 0.3,
    requiresClearance: false,
    shape: 'rect',
    icon: '◳',
  },
]);

/** Map of id -> category for quick lookups. */
export const CATALOG_BY_ID = Object.freeze(
  Object.fromEntries(CATALOG.map((c) => [c.id, c]))
);

/** List of distinct groups, for filtering the catalog in the UI. */
export const GROUPS = Object.freeze([...new Set(CATALOG.map((c) => c.group))]);

/**
 * Look up a category by id. Throws if not found, so callers can't silently use
 * a missing entry.
 * @param {string} id
 * @returns {import('./furniture.js').FurnitureCategory}
 */
export function getCategory(id) {
  const cat = CATALOG_BY_ID[id];
  if (!cat) throw new RangeError(`getCategory: unknown catalog id "${id}"`);
  return cat;
}

/**
 * List categories by group.
 * @param {string} group
 * @returns {import('./furniture.js').FurnitureCategory[]}
 */
export function byGroup(group) {
  return CATALOG.filter((c) => c.group === group);
}
