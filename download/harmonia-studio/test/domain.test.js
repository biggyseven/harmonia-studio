// test/domain.test.js
// Harmonia Studio — domain models and validation tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, normalizeOpening, wallSegment, openingJambs, openingFitsOnWall, overlappingOpenings, validateRoomShape } from '../src/domain/room.js';
import { createFurniture, setPosition, setRotation, resize, validateFurnitureShape } from '../src/domain/furniture.js';
import { getCategory, CATALOG, CATALOG_BY_ID, byGroup, GROUPS } from '../src/domain/catalog.js';
import { createLayout, addFurniture, removeFurniture, updateFurniture, cloneLayout, validateLayoutShape } from '../src/domain/layout.js';
import { createProject, activeLayout, setActiveLayout, addLayoutAlternative, promoteLayout, deleteLayoutAlternative, duplicateProject, validateProjectShape, SPACE_TYPES, floorArea } from '../src/domain/project.js';
import { validateLayout, validatePlacement } from '../src/validation/index.js';
import { buildReport, finding, CODES, summarize } from '../src/validation/report.js';

test('room: createRoom with defaults', () => {
  const r = createRoom({});
  assert.ok(r.width > 0 && r.length > 0);
  assert.equal(r.unit, 'm');
  assert.equal(r.openings.length, 0);
  assert.ok(r.wallThickness > 0);
});

test('room: createRoom with openings normalizes them', () => {
  const r = createRoom({
    width: 5, length: 4,
    openings: [
      { kind: 'door', wall: 'south', offset: 0.5, width: 0.9, swing: 'inward', hinge: 'left' },
      { kind: 'window', wall: 'north', offset: 1, width: 1.6, height: 1.2, sillHeight: 0.9 },
    ],
  });
  assert.equal(r.openings.length, 2);
  assert.equal(r.openings[0].kind, 'door');
  assert.equal(r.openings[1].height, 1.2);
  assert.equal(r.openings[1].sillHeight, 0.9);
});

test('room: normalizeOpening rejects invalid wall and kind', () => {
  assert.throws(() => normalizeOpening({ kind: 'door', wall: 'middle' }));
  assert.throws(() => normalizeOpening({ kind: 'portal', wall: 'north' }));
});

test('room: wallSegment returns endpoints', () => {
  const r = createRoom({ width: 5, length: 4 });
  const n = wallSegment(r, 'north');
  assert.deepEqual(n.start, { x: 0, y: 4 });
  assert.deepEqual(n.end, { x: 5, y: 4 });
  const s = wallSegment(r, 'south');
  assert.deepEqual(s.start, { x: 0, y: 0 });
  assert.deepEqual(s.end, { x: 5, y: 0 });
  const e = wallSegment(r, 'east');
  assert.deepEqual(e.start, { x: 5, y: 0 });
  assert.deepEqual(e.end, { x: 5, y: 4 });
  const w = wallSegment(r, 'west');
  assert.deepEqual(w.start, { x: 0, y: 0 });
  assert.deepEqual(w.end, { x: 0, y: 4 });
});

test('room: openingJambs for south door', () => {
  const r = createRoom({ width: 5, length: 4 });
  const op = { kind: 'door', wall: 'south', offset: 1, width: 0.9, swing: 'inward', hinge: 'left' };
  const { jamb1, jamb2 } = openingJambs(r, op);
  assert.deepEqual(jamb1, { x: 1, y: 0 });
  assert.deepEqual(jamb2, { x: 1.9, y: 0 });
});

test('room: openingFitsOnWall true/false', () => {
  const r = createRoom({ width: 5, length: 4 });
  assert.ok(openingFitsOnWall(r, { wall: 'south', offset: 1, width: 0.9 }));
  assert.ok(!openingFitsOnWall(r, { wall: 'south', offset: 4.5, width: 0.9 }));
  assert.ok(openingFitsOnWall(r, { wall: 'east', offset: 0, width: 4 }));
});

test('room: overlappingOpenings detects same-wall overlaps', () => {
  const r = createRoom({
    width: 5, length: 4,
    openings: [
      { kind: 'window', wall: 'north', offset: 0, width: 2 },
      { kind: 'window', wall: 'north', offset: 1, width: 2 },
      { kind: 'window', wall: 'south', offset: 0, width: 1 },
    ],
  });
  const ov = overlappingOpenings(r);
  assert.equal(ov.length, 1);
  assert.equal(ov[0].wall, 'north');
});

test('room: validateRoomShape finds missing fields', () => {
  assert.ok(validateRoomShape({}).length > 0);
  assert.ok(validateRoomShape({ width: 5, length: 4, openings: [] }).length === 0);
});

test('furniture: createFurniture from catalog with overrides', () => {
  const cat = getCategory('sofa-3seat');
  const f = createFurniture(cat, { x: 1, y: 1, name: 'Mon canapé' });
  assert.equal(f.catalogId, 'sofa-3seat');
  assert.equal(f.name, 'Mon canapé');
  assert.equal(f.width, cat.width);
  assert.equal(f.clearance, cat.clearance);
  assert.ok(f.id.startsWith('f_'));
});

test('furniture: setPosition/setRotation/resize return new instances', () => {
  const f = createFurniture(getCategory('armchair'), {});
  const f2 = setPosition(f, { x: 2, y: 2 });
  assert.notEqual(f, f2);
  assert.equal(f2.x, 2);
  const f3 = setRotation(f, Math.PI / 2);
  assert.equal(f3.rotation, Math.PI / 2);
  const f4 = resize(f, { width: 1 });
  assert.equal(f4.width, 1);
});

test('furniture: validateFurnitureShape', () => {
  const f = createFurniture(getCategory('armchair'), {});
  assert.equal(validateFurnitureShape(f).length, 0);
  assert.ok(validateFurnitureShape({ id: 'x', width: 0, depth: 0, height: 0, x: 0, y: 0, rotation: 0 }).length > 0);
});

test('catalog: CATALOG has entries and byGroup filters', () => {
  assert.ok(CATALOG.length >= 10);
  assert.ok(GROUPS.includes('seating'));
  assert.ok(byGroup('table').length >= 1);
  assert.ok(CATALOG_BY_ID['sofa-3seat']);
  assert.throws(() => getCategory('nonexistent-id'));
});

test('layout: createLayout and addFurniture', () => {
  let l = createLayout({ name: 'Test' });
  assert.equal(l.furniture.length, 0);
  const f = createFurniture(getCategory('plant'), { x: 1, y: 1 });
  l = addFurniture(l, f);
  assert.equal(l.furniture.length, 1);
  l = removeFurniture(l, f.id);
  assert.equal(l.furniture.length, 0);
});

test('layout: updateFurniture is immutable', () => {
  let l = createLayout({ name: 'Test' });
  const f = createFurniture(getCategory('plant'), { x: 1, y: 1 });
  l = addFurniture(l, f);
  const before = l.furniture[0];
  l = updateFurniture(l, setPosition(f, { x: 5, y: 5 }));
  assert.notEqual(before, l.furniture[0]);
  assert.equal(l.furniture[0].x, 5);
});

test('layout: cloneLayout is deep', () => {
  const l = createLayout({ name: 'T', furniture: [createFurniture(getCategory('plant'), {})] });
  const originalX = l.furniture[0].x;
  const c = cloneLayout(l);
  assert.notEqual(c, l);
  assert.notEqual(c.furniture[0], l.furniture[0]);
  c.furniture[0].x = 99;
  assert.equal(l.furniture[0].x, originalX); // unchanged
});

test('layout: validateLayoutShape detects duplicate ids', () => {
  const f = createFurniture(getCategory('plant'), {});
  const l = { id: 'lay_test1', name: 'x', createdAt: '1970-01-01T00:00:00.000Z', furniture: [f, { ...f }] };
  const errs = validateLayoutShape(l);
  assert.ok(errs.some((e) => e.includes('duplicate id')));
});

test('project: createProject with defaults', () => {
  const p = createProject({});
  assert.ok(p.id.startsWith('proj_'));
  assert.equal(p.spaceType, 'Salon');
  assert.equal(p.layouts.length, 1);
  assert.equal(p.settings.currency, 'FCFA');
  assert.equal(p.settings.unit, 'm');
});

test('project: SPACE_TYPES includes Salon', () => {
  assert.ok(SPACE_TYPES.includes('Salon'));
});

test('project: floorArea', () => {
  const p = createProject({ width: 5, length: 4 });
  assert.equal(floorArea(p), 20);
});

test('project: setActiveLayout replaces index 0', () => {
  const p = createProject({});
  const alt = createLayout({ name: 'Alt' });
  const updated = setActiveLayout(p, alt);
  assert.equal(updated.layouts[0].name, 'Alt');
  assert.notEqual(updated.layouts[0].id, p.layouts[0].id);
});

test('project: addLayoutAlternative and promoteLayout', () => {
  const p = createProject({});
  const alt = createLayout({ name: 'Alt' });
  let withAlt = addLayoutAlternative(p, alt);
  assert.equal(withAlt.layouts.length, 2);
  // promote alt (index 1) to active
  withAlt = promoteLayout(withAlt, 1);
  assert.equal(withAlt.layouts[0].name, 'Alt');
  assert.equal(withAlt.layouts.length, 2); // size preserved
});

test('project: promoteLayout rejects index 0 and out of range', () => {
  const p = createProject({});
  assert.equal(promoteLayout(p, 0), null);
  assert.equal(promoteLayout(p, 5), null);
});

test('project: deleteLayoutAlternative', () => {
  const p = createProject({});
  let withAlt = addLayoutAlternative(p, createLayout({ name: 'A' }));
  withAlt = deleteLayoutAlternative(withAlt, 1);
  assert.equal(withAlt.layouts.length, 1);
  // cannot delete active
  assert.equal(deleteLayoutAlternative(withAlt, 0), null);
});

test('project: duplicateProject gets new id and name', () => {
  const p = createProject({ name: 'Salon' });
  const d = duplicateProject(p);
  assert.notEqual(d.id, p.id);
  assert.ok(d.name.includes('copie'));
});

test('project: validateProjectShape', () => {
  const p = createProject({});
  assert.equal(validateProjectShape(p).length, 0);
  assert.ok(validateProjectShape({}).length > 0);
});

test('validation: empty room layout passes', () => {
  const room = createRoom({ width: 5, length: 4 });
  const layout = createLayout({ name: 'Test' });
  const report = validateLayout(room, layout);
  assert.ok(report.ok);
  assert.equal(report.errors.length, 0);
});

test('validation: furniture outside room is a hard error', () => {
  const room = createRoom({ width: 5, length: 4 });
  let layout = createLayout({ name: 'Test' });
  // sofa at center 4.9 m, room width 5 => half-width 1.05 => 4.9+1.05=5.95 > 5
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 4.9, y: 2 }));
  const report = validateLayout(room, layout);
  assert.ok(!report.ok);
  assert.ok(report.errors.some((e) => e.code === CODES.OUT_OF_BOUNDS));
});

test('validation: two overlapping sofas collide', () => {
  const room = createRoom({ width: 8, length: 6 });
  let layout = createLayout({ name: 'Test' });
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 2, y: 2 }));
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 2.5, y: 2 }));
  const report = validateLayout(room, layout);
  assert.ok(report.errors.some((e) => e.code === CODES.COLLISION));
});

test('validation: passable rug under sofa is OK', () => {
  const room = createRoom({ width: 8, length: 6 });
  let layout = createLayout({ name: 'Test' });
  layout = addFurniture(layout, createFurniture(getCategory('rug'), { x: 3, y: 3 }));
  layout = addFurniture(layout, createFurniture(getCategory('coffee-table'), { x: 3, y: 3 }));
  const report = validateLayout(room, layout);
  assert.ok(!report.errors.some((e) => e.code === CODES.COLLISION));
});

test('validation: furniture blocking door swing is a hard error', () => {
  const room = createRoom({
    width: 5, length: 4,
    openings: [{ kind: 'door', wall: 'south', offset: 0.5, width: 0.9, swing: 'inward', hinge: 'left' }],
  });
  let layout = createLayout({ name: 'Test' });
  // Place a bookshelf right in the door swing zone.
  layout = addFurniture(layout, createFurniture(getCategory('bookshelf'), { x: 0.7, y: 0.3 }));
  const report = validateLayout(room, layout);
  assert.ok(report.errors.some((e) => e.code === CODES.DOOR_SWING_BLOCKED));
});

test('validation: outward door does not block furniture inside', () => {
  const room = createRoom({
    width: 5, length: 4,
    openings: [{ kind: 'door', wall: 'south', offset: 0.5, width: 0.9, swing: 'outward', hinge: 'left' }],
  });
  let layout = createLayout({ name: 'Test' });
  layout = addFurniture(layout, createFurniture(getCategory('bookshelf'), { x: 0.7, y: 0.3 }));
  const report = validateLayout(room, layout);
  assert.ok(!report.errors.some((e) => e.code === CODES.DOOR_SWING_BLOCKED));
});

test('validation: furniture blocking window is a hard error', () => {
  const room = createRoom({
    width: 5, length: 4,
    openings: [{ kind: 'window', wall: 'north', offset: 1, width: 1.6 }],
  });
  let layout = createLayout({ name: 'Test' });
  layout = addFurniture(layout, createFurniture(getCategory('bookshelf'), { x: 1.8, y: 3.7 }));
  const report = validateLayout(room, layout);
  assert.ok(report.errors.some((e) => e.code === CODES.WINDOW_BLOCKED));
});

test('validation: wall clearance soft warning for sofa near wall', () => {
  const room = createRoom({ width: 5, length: 4 });
  let layout = createLayout({ name: 'Test' });
  // Sofa flush against south wall: distance ~ depth/2 = 0.45, clearance 0.5
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 2.5, y: 0.46 }));
  const report = validateLayout(room, layout);
  assert.ok(report.warnings.some((e) => e.code === CODES.WALL_CLEARANCE_SOFT));
});

test('validation: TV viewing distance warning when too close', () => {
  const room = createRoom({ width: 5, length: 4 });
  let layout = createLayout({ name: 'Test' });
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 1, y: 2 }));
  layout = addFurniture(layout, createFurniture(getCategory('tv-screen'), { x: 1.5, y: 2 }));
  const report = validateLayout(room, layout);
  assert.ok(report.warnings.some((e) => e.code === CODES.TV_VIEWING_DISTANCE));
});

test('validation: opening overlap on same wall is a hard error', () => {
  const room = createRoom({
    width: 5, length: 4,
    openings: [
      { kind: 'window', wall: 'north', offset: 0, width: 2 },
      { kind: 'window', wall: 'north', offset: 1, width: 2 },
    ],
  });
  const layout = createLayout({ name: 'T' });
  const report = validateLayout(room, layout);
  assert.ok(report.errors.some((e) => e.code === CODES.OPENING_OVERLAP));
});

test('validation: opening that does not fit on wall is a hard error', () => {
  const room = createRoom({
    width: 5, length: 4,
    openings: [{ kind: 'window', wall: 'north', offset: 4, width: 2 }],
  });
  const layout = createLayout({ name: 'T' });
  const report = validateLayout(room, layout);
  assert.ok(report.errors.some((e) => e.code === CODES.OPENING_FIT));
});

test('validation: validatePlacement single furniture check', () => {
  const room = createRoom({ width: 5, length: 4 });
  const f = createFurniture(getCategory('sofa-3seat'), { x: 4.9, y: 2 });
  const report = validatePlacement(room, f);
  assert.ok(!report.ok);
});

test('report: buildReport separates errors and warnings', () => {
  const r = buildReport([finding('error', CODES.OUT_OF_BOUNDS, 'x'), finding('warning', CODES.CIRCULATION_NARROW, 'y')]);
  assert.ok(!r.ok);
  assert.equal(r.errors.length, 1);
  assert.equal(r.warnings.length, 1);
  assert.equal(r.findings.length, 2);
});

test('report: summarize French sentence', () => {
  assert.equal(summarize(buildReport([])), 'Aucun problème détecté. Les contraintes de base sont respectées.');
  const r = buildReport([finding('error', CODES.COLLISION, 'x'), finding('warning', CODES.CIRCULATION_NARROW, 'y')]);
  assert.ok(summarize(r).includes('problème bloquant'));
  assert.ok(summarize(r).includes('avertissement'));
});

test('report: finding rejects invalid level', () => {
  assert.throws(() => finding('info', 'x', 'y'));
});
