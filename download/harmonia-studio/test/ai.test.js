// test/ai.test.js
// Harmonia Studio — AI interface (deterministic provider + explainer) tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deterministicProvider, explainFinding } from '../src/ai/index.js';
import { createRoom } from '../src/domain/room.js';
import { createLayout, addFurniture } from '../src/domain/layout.js';
import { createFurniture } from '../src/domain/furniture.js';
import { getCategory } from '../src/domain/catalog.js';
import { finding, CODES } from '../src/validation/report.js';
import { validateLayout } from '../src/validation/index.js';

test('deterministicProvider: aligns all to walls', async () => {
  const room = createRoom({ width: 6, length: 5 });
  let layout = createLayout({ name: 'T' });
  // Place a sofa in the middle.
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 3, y: 2.5 }));
  const suggestions = await deterministicProvider.suggest(room, layout);
  const align = suggestions.find((s) => s.id === 'det-align-walls');
  assert.ok(align);
  // After align, sofa should be near a wall (distance ~ depth/2 = 0.45).
  const sofa = align.layout.furniture[0];
  const minWallDist = Math.min(sofa.y - sofa.depth / 2, room.length - (sofa.y + sofa.depth / 2), sofa.x - sofa.width / 2, room.width - (sofa.x + sofa.width / 2));
  assert.ok(minWallDist < 0.1);
  // Rationale is non-empty and plain French.
  assert.ok(align.rationale.length > 10);
  assert.equal(align.source, 'deterministic');
});

test('deterministicProvider: clears door swing blockers', async () => {
  const room = createRoom({
    width: 5, length: 4,
    openings: [{ kind: 'door', wall: 'south', offset: 0.5, width: 0.9, swing: 'inward', hinge: 'left' }],
  });
  let layout = createLayout({ name: 'T' });
  // Bookshelf blocking the door swing.
  layout = addFurniture(layout, createFurniture(getCategory('bookshelf'), { x: 0.7, y: 0.3 }));
  const suggestions = await deterministicProvider.suggest(room, layout);
  const clear = suggestions.find((s) => s.id === 'det-clear-doors');
  assert.ok(clear, 'should produce a clear-doors suggestion');
  // After suggestion, the original layout still has the blocker; the suggested
  // layout should NOT have a door-swing-blocked error.
  const after = validateLayout(room, clear.layout);
  assert.ok(!after.errors.some((e) => e.code === CODES.DOOR_SWING_BLOCKED), 'suggestion should clear the door');
});

test('deterministicProvider: centers coffee table in front of sofa', async () => {
  const room = createRoom({ width: 6, length: 5 });
  let layout = createLayout({ name: 'T' });
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 3, y: 4.5 }));
  layout = addFurniture(layout, createFurniture(getCategory('coffee-table'), { x: 1, y: 1 }));
  const suggestions = await deterministicProvider.suggest(room, layout);
  const center = suggestions.find((s) => s.id === 'det-center-table');
  assert.ok(center);
  const table = center.layout.furniture.find((f) => f.catalogId === 'coffee-table');
  // Table should be closer to the sofa than in the original (which was at 1,1).
  const distOrig = Math.hypot(1 - 3, 1 - 4.5);
  const distNew = Math.hypot(table.x - 3, table.y - 4.5);
  assert.ok(distNew < distOrig);
});

test('deterministicProvider: no suggestions when nothing applies', async () => {
  const room = createRoom({ width: 6, length: 5 });
  const layout = createLayout({ name: 'T' });
  const suggestions = await deterministicProvider.suggest(room, layout);
  // align-walls always applies (no furniture => no-op); clear-doors and
  // center-table only when blockers / sofa+table exist. So we expect at least
  // the align-walls suggestion (with the same empty layout).
  assert.ok(suggestions.length >= 1);
});

test('explainFinding: maps known codes to actionable French', () => {
  const cases = [
    { code: CODES.OUT_OF_BOUNDS, must: 'Rapprochez' },
    { code: CODES.COLLISION, must: 'Écartez' },
    { code: CODES.DOOR_SWING_BLOCKED, must: 'balayage' },
    { code: CODES.WINDOW_BLOCKED, must: 'fenêtre' },
    { code: CODES.WALL_CLEARANCE_HARD, must: 'besoin' },
    { code: CODES.WALL_CLEARANCE_SOFT, must: 'recommandation' },
    { code: CODES.CIRCULATION_NARROW, must: 'passage' },
    { code: CODES.TV_VIEWING_DISTANCE, must: 'visuel' },
    { code: CODES.OPENING_OVERLAP, must: 'chevauchent' },
    { code: CODES.OPENING_FIT, must: 'dépasse' },
  ];
  for (const { code, must } of cases) {
    const txt = explainFinding(finding('error', code, 'msg'));
    assert.ok(txt.includes(must), `expected "${must}" in: ${txt}`);
  }
});

test('explainFinding: falls back to message for unknown code', () => {
  const txt = explainFinding(finding('warning', 'unknown.code', 'Custom message here.'));
  assert.equal(txt, 'Custom message here.');
});
