// src/persistence/migrate.js
// Harmonia Studio — data migrations between schema versions.
//
// Migrations are pure functions: each takes a parsed envelope of version N and
// returns a parsed envelope of version N+1. `migrateToLatest` runs the chain.
//
// The only migration today is v1 -> v2:
//   v1 was the prototype localStorage shape:
//     { id, name, type, updated, width, length, layout: [{id,name,cls,x,y}] }
//   where width/length were meters and x/y were PERCENTAGES of the room (0..100),
//   anchored at the TOP-LEFT of the furniture, with y growing DOWN.
//
//   v2 is the domain shape (see domain/). We:
//     - create a project with createProject
//     - convert each v1 item to a FurnitureInstance using a catalog guess
//       based on the `cls` field
//     - convert percentage top-left to meter center (flip y)
//     - add a default inward door on the south wall and a window on the north
//       wall, matching the prototype's hardcoded openings, so migrated
//       projects aren't missing their openings
//
// We keep the original prototype id so existing deep links still resolve.

import { createProject, setActiveLayout } from '../domain/project.js';
import { createLayout } from '../domain/layout.js';
import { createFurniture } from '../domain/furniture.js';
import { getCategory } from '../domain/catalog.js';
import { generateId } from '../domain/ids.js';
import { LATEST_VERSION, KIND_PROJECT } from './schema.js';

// Map the prototype's `cls` values to catalog ids. The prototype had: sofa,
// armchair, table, tv, plant. We map them to the closest catalog entries.
const CLS_TO_CATALOG = {
  sofa: 'sofa-3seat',
  armchair: 'armchair',
  table: 'coffee-table',
  tv: 'tv-unit',
  plant: 'plant',
};

/**
 * Migrate a v1 prototype project object to a v2 envelope.
 * @param {object} v1 the raw v1 project (NOT an envelope — the prototype stored
 *   a flat array of these directly in localStorage)
 * @returns {object} a v2 envelope
 */
export function migrateV1Project(v1) {
  if (!v1 || typeof v1 !== 'object') throw new TypeError('migrateV1Project: v1 must be an object');
  const width = Number(v1.width) || 5;
  const length = Number(v1.length) || 4;
  // Default openings matching the prototype: a door on south, a window on north.
  const openings = [
    { kind: 'door', wall: 'south', offset: Math.max(0, width * 0.2), width: 0.9, swing: 'inward', hinge: 'left' },
    { kind: 'window', wall: 'north', offset: Math.max(0, width * 0.3), width: 1.6, height: 1.2, sillHeight: 0.9 },
  ];
  const project = createProject({
    name: v1.name || 'Projet importé',
    spaceType: v1.type === 'Salon' ? 'Salon' : 'Salon',
    width,
    length,
    room: { openings },
  });
  // Preserve the original v1 id so existing deep links and localStorage keys
  // still resolve. We override the generated id with any non-empty string the
  // prototype stored.
  if (typeof v1.id === 'string' && v1.id.trim().length) {
    project.id = v1.id;
  }
  // Convert layout items.
  const furniture = (Array.isArray(v1.layout) ? v1.layout : []).map((item) => convertV1Item(item, width, length)).filter(Boolean);
  const layout = createLayout({
    name: 'Disposition importée',
    note: 'Importé depuis la version prototype.',
    furniture,
    createdAt: v1.updated || project.createdAt,
  });
  const withLayout = setActiveLayout(project, layout);
  // Preserve the original `updated` timestamp as the project's updatedAt.
  withLayout.updatedAt = v1.updated || withLayout.updatedAt;
  return {
    v: LATEST_VERSION,
    kind: KIND_PROJECT,
    project: withLayout,
    savedAt: new Date().toISOString(),
    migratedFrom: 1,
  };
}

/**
 * Convert a single v1 layout item to a FurnitureInstance.
 * @param {{id:string,name:string,cls:string,x:number,y:number}} item
 * @param {number} roomWidth meters
 * @param {number} roomLength meters
 * @returns {import('../domain/furniture.js').FurnitureInstance|null}
 */
function convertV1Item(item, roomWidth, roomLength) {
  if (!item || typeof item !== 'object') return null;
  const catalogId = CLS_TO_CATALOG[item.cls];
  if (!catalogId) return null; // unknown cls: skip rather than guess wrong
  const cat = getCategory(catalogId);
  // Prototype x,y are PERCENTAGES, top-left anchored, y growing DOWN. We
  // convert to a CENTER in meters (flip y). We deliberately DON'T replicate the
  // prototype's special-case that forced `tv` to left:92% (that poke-outside
  // rendering was a prototype bug). We just use the stored x for every item.
  const pctX = typeof item.x === 'number' ? item.x : 0;
  const pctY = typeof item.y === 'number' ? item.y : 0;
  let cx = (pctX / 100) * roomWidth + cat.width / 2;
  let cy = roomLength - ((pctY / 100) * roomLength + cat.depth / 2);
  // Clamp the center so the whole footprint stays inside the room. The
  // prototype allowed furniture to drift slightly outside; the migrated v2
  // layout should be valid out of the box.
  cx = Math.max(cat.width / 2, Math.min(roomWidth - cat.width / 2, cx));
  cy = Math.max(cat.depth / 2, Math.min(roomLength - cat.depth / 2, cy));
  return createFurniture(cat, { id: generateId('f'), x: cx, y: cy, name: item.name || cat.name });
}

/**
 * Migrate any supported envelope to the latest version.
 * @param {object} envelope parsed envelope with a numeric `v`
 * @returns {object} latest-version envelope
 */
export function migrateToLatest(envelope) {
  if (!envelope || typeof envelope !== 'object') throw new TypeError('migrateToLatest: envelope must be an object');
  let env = envelope;
  // v1 is special: the prototype stored a flat array of v1 projects, not an
  // envelope. We accept either a single v1 project object or an envelope
  // whose project is a v1 project. We detect v1 by absence of `v` or v===1
  // AND absence of the v2 envelope shape.
  if (env.v === undefined && env.project === undefined && Array.isArray(env.layout)) {
    // Looks like a bare v1 project object.
    return migrateV1Project(env);
  }
  if (env.v === 1) {
    return migrateV1Project(env.project || env);
  }
  if (env.v === LATEST_VERSION) return env;
  throw new RangeError(`migrateToLatest: no migration path from v${env.v}`);
}
