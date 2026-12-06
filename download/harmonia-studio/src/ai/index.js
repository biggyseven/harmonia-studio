// src/ai/index.js
// Harmonia Studio — interfaces for future AI assistance.
//
// Per the brief: do NOT implement expensive AI prematurely. Build deterministic
// spatial rules first. Do not pretend to provide intelligent recommendations
// when only random or hardcoded results exist.
//
// So this module exposes clean, well-typed INTERFACES and a few DETERMINISTIC
// helpers that are genuinely useful without any AI. Future AI implementations
// plug into the interfaces; nothing here calls a network or a model.
//
// Interfaces:
//   - SuggestionProvider: suggests alternative layouts for a room+layout.
//     Returns Suggestion[]; each suggestion is a layout + a rationale string
//     that explains WHY (no magic scores). The deterministic provider below
//     produces simple "rule-based" suggestions (align sofa to a wall, clear
//     the door swing) and explains each one in plain French.
//   - IssueExplainer: turns a validation finding into a sentence the user can
//     act on. The deterministic explainer maps each known code to a phrase.
//
// Both interfaces are async so a future AI-backed implementation can stay
// async without changing callers.

import { alignToWall, moveById } from '../layout/operations.js';
import { validateLayout } from '../validation/index.js';
import { cloneLayout, addFurniture } from '../domain/layout.js';
import { createFurniture } from '../domain/furniture.js';
import { getCategory } from '../domain/catalog.js';
import { CODES } from '../validation/report.js';

/**
 * @typedef Suggestion
 * @property {string} id
 * @property {string} title short label
 * @property {string} rationale why this is suggested (deterministic, plain)
 * @property {import('../domain/layout.js').Layout} layout the proposed layout
 * @property {'deterministic'|'ai'} source
 */

/**
 * @typedef SuggestionProvider
 * @property {(room: import('../domain/room.js').Room, layout: import('../domain/layout.js').Layout) => Promise<Suggestion[]>} suggest
 */

/**
 * Deterministic suggestion provider. Produces a small number of rule-based
 * alternative layouts derived from the current one. Each suggestion explains
 * the rule it applied. No randomness, no model.
 *
 * @type {SuggestionProvider}
 */
export const deterministicProvider = {
  async suggest(room, layout) {
    const baseline = validateLayout(room, layout);
    const baselineErrorCount = baseline.errors.length;
    const candidates = [
      alignAllToWalls(room, layout),
      clearDoorSwings(room, layout),
      centerCoffeeTable(room, layout),
    ].filter(Boolean);
    // Filter out suggestions that introduce NEW hard errors (regressions).
    // A suggestion that reduces errors is always kept; one that keeps the same
    // error count but changes warnings is kept; one that ADDS errors is dropped
    // so we never recommend a worse layout.
    const safe = [];
    for (const s of candidates) {
      const r = validateLayout(room, s.layout);
      if (r.errors.length <= baselineErrorCount) safe.push(s);
    }
    return safe;
  },
};

/**
 * Align every non-passable furniture to its nearest wall.
 */
function alignAllToWalls(room, layout) {
  let next = cloneLayout(layout);
  for (const f of layout.furniture) {
    if (f.passable) continue;
    const wall = nearestWall(f, room);
    next = alignToWall(next, f.id, wall, room, 0.02);
  }
  return {
    id: 'det-align-walls',
    title: 'Tout contre les murs',
    rationale: 'Aligne chaque meuble contre le mur le plus proche pour dégager le centre de la pièce.',
    layout: next,
    source: 'deterministic',
  };
}

/**
 * Move any furniture blocking a door swing out of the way, toward the room center.
 */
function clearDoorSwings(room, layout) {
  const report = validateLayout(room, layout);
  const blockers = report.errors.filter((e) => e.code === CODES.DOOR_SWING_BLOCKED);
  if (blockers.length === 0) return null;
  let next = cloneLayout(layout);
  for (const b of blockers) {
    const wall = b.detail && b.detail.wall;
    if (!wall) continue;
    // Push the blocker fully out of the swing zone: move it along the wall's
    // inward normal by at least doorWidth + the furniture's max half-extent.
    const inward = inwardNormalFor(wall);
    for (const id of b.furnitureIds) {
      const f = next.furniture.find((x) => x.id === id);
      if (!f) continue;
      // The swing radius is the door width; we need the furniture's nearest
      // edge to be at least that far from the wall. Move its center so the
      // near edge sits at doorWidth + 0.1 m from the wall.
      const half = Math.max(f.width, f.depth) / 2;
      const targetDistFromWall = (b.detail?.doorWidth || 0.9) + 0.1 + half;
      const currentDistFromWall = distanceFromWall(f, wall, room);
      const delta = targetDistFromWall - currentDistFromWall;
      if (delta <= 0) continue;
      next = moveById(next, id, { x: f.x + inward.x * delta, y: f.y + inward.y * delta });
    }
  }
  return {
    id: 'det-clear-doors',
    title: 'Dégager les portes',
    rationale: 'Écarte les meubles qui bloquent l\'ouverture des portes pour rétablir un passage fonctionnel.',
    layout: next,
    source: 'deterministic',
  };
}

/** Inward unit normal for a wall. */
function inwardNormalFor(wall) {
  switch (wall) {
    case 'south': return { x: 0, y: 1 };
    case 'north': return { x: 0, y: -1 };
    case 'west': return { x: 1, y: 0 };
    case 'east': return { x: -1, y: 0 };
    default: return { x: 0, y: 0 };
  }
}

/** Perpendicular distance from a furniture's near edge to a wall (meters). */
function distanceFromWall(f, wall, room) {
  const half = Math.max(f.width, f.depth) / 2;
  let center;
  switch (wall) {
    case 'south': center = f.y; break;
    case 'north': center = room.length - f.y; break;
    case 'west': center = f.x; break;
    case 'east': center = room.width - f.x; break;
    default: return 0;
  }
  return center - half;
}

/**
 * Place the coffee table centered in front of the sofa (half the viewing-distance
 * recommendation away), if both exist.
 */
function centerCoffeeTable(room, layout) {
  const sofa = layout.furniture.find((f) => /canap[ée]/i.test(f.name) || f.catalogId === 'sofa-3seat' || f.catalogId === 'sofa-2seat');
  const table = layout.furniture.find((f) => /table basse/i.test(f.name) || f.catalogId === 'coffee-table' || f.catalogId === 'coffee-table-round');
  if (!sofa || !table) return null;
  // Place the table 0.6 m in front of the sofa (toward the room center).
  const dx = room.width / 2 - sofa.x;
  const dy = room.length / 2 - sofa.y;
  const len = Math.hypot(dx, dy) || 1;
  const target = { x: sofa.x + (dx / len) * (sofa.depth / 2 + 0.6), y: sofa.y + (dy / len) * (sofa.depth / 2 + 0.6) };
  const next = moveById(cloneLayout(layout), table.id, target);
  return {
    id: 'det-center-table',
    title: 'Table basse face au canapé',
    rationale: 'Place la table basse à environ 60 cm du canapé, face à lui, pour un usage confortable.',
    layout: next,
    source: 'deterministic',
  };
}

function nearestWall(f, room) {
  const hw = f.width / 2;
  const hd = f.depth / 2;
  const distSouth = f.y - hd;
  const distNorth = room.length - (f.y + hd);
  const distWest = f.x - hw;
  const distEast = room.width - (f.x + hw);
  const min = Math.min(distSouth, distNorth, distWest, distEast);
  if (min === distSouth) return 'south';
  if (min === distNorth) return 'north';
  if (min === distWest) return 'west';
  return 'east';
}

/**
 * Deterministic issue explainer: map a validation finding code to an actionable
 * French sentence.
 * @param {import('../validation/report.js').Finding} finding
 * @returns {string}
 */
export function explainFinding(finding) {
  switch (finding.code) {
    case CODES.OUT_OF_BOUNDS:
      return `${finding.message} Rapprochez le meuble du centre de la pièce ou réduisez sa taille.`;
    case CODES.COLLISION:
      return `${finding.message} Écartez les deux meubles ou déplacez l\'un d\'eux contre un mur.`;
    case CODES.DOOR_SWING_BLOCKED:
      return `${finding.message} Aucun meuble ne doit se trouver dans la zone de balayage de la porte.`;
    case CODES.WINDOW_BLOCKED:
      return `${finding.message} Laissez la zone devant la fenêtre libre pour la lumière et l\'accès.`;
    case CODES.WALL_CLEARANCE_HARD:
      return `${finding.message} Ce meuble a besoin de l\'espace indiqué pour fonctionner correctement.`;
    case CODES.WALL_CLEARANCE_SOFT:
      return `${finding.message} C\'est une recommandation, pas une obligation; vous pouvez l\'ignorer si cela vous arrange.`;
    case CODES.CIRCULATION_NARROW:
      return `${finding.message} Prévoyez un passage plus large (au moins 60 cm) pour circuler confortablement.`;
    case CODES.TV_VIEWING_DISTANCE:
      return `${finding.message} Ajustez la distance canapé–télévision pour un confort visuel optimal.`;
    case CODES.OPENING_OVERLAP:
      return `${finding.message} Deux ouvertures se chevauchent sur le même mur; ajustez leurs positions.`;
    case CODES.OPENING_FIT:
      return `${finding.message} L\'ouverture dépasse la longueur du mur; réduisez sa largeur ou changez sa position.`;
    default:
      return finding.message;
  }
}
