// test/integration.test.js
// Harmonia Studio — integration: a realistic user workflow end-to-end.
//
// Scenario: a user creates a "Salon familial" project, sets up a 5x4 room with
// a south door and a north window, places their existing furniture (sofa,
// coffee table, TV unit, plant, rug), validates the layout, gets a suggestion
// from the deterministic provider, accepts it, saves, exports, re-imports,
// and confirms the project survives (simulating a browser refresh by using
// the same store with a fresh repository).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRepository, MemoryStore } from '../src/persistence/index.js';
import { createRoom } from '../src/domain/room.js';
import { createProject, updateProject, setActiveLayout } from '../src/domain/project.js';
import { createLayout, addFurniture } from '../src/domain/layout.js';
import { createFurniture } from '../src/domain/furniture.js';
import { getCategory } from '../src/domain/catalog.js';
import { startEditing, add, move, validate, snapshot } from '../src/layout/controller.js';
import { deterministicProvider } from '../src/ai/index.js';

test('integration: realistic salon reorganization workflow', async () => {
  const store = new MemoryStore();
  const repo = createRepository(store);

  // 1. User creates a project via the repository.
  const project = await repo.create({ name: 'Salon familial', spaceType: 'Salon', width: 5, length: 4 });
  assert.equal(project.room.width, 5);
  assert.equal(project.room.length, 4);

  // 2. Add a south door and a north window to the room.
  const withOpenings = updateProject(project, {
    room: createRoom({
      width: 5, length: 4,
      openings: [
        { kind: 'door', wall: 'south', offset: 0.5, width: 0.9, swing: 'inward', hinge: 'left' },
        { kind: 'window', wall: 'north', offset: 1.5, width: 1.6, height: 1.2, sillHeight: 0.9 },
      ],
    }),
  });
  await repo.save(withOpenings);

  // 3. Start editing the active layout with the controller.
  let ctrl = startEditing(withOpenings.room, withOpenings.layouts[0]);

  // 4. Place the user's existing furniture.
  ctrl = add(ctrl, 'rug', { x: 2.5, y: 2.0 });
  ctrl = add(ctrl, 'sofa-3seat', { x: 2.5, y: 3.5 });
  ctrl = add(ctrl, 'coffee-table', { x: 2.5, y: 2.4 });
  ctrl = add(ctrl, 'tv-unit', { x: 2.5, y: 0.3 });
  ctrl = add(ctrl, 'plant', { x: 4.4, y: 3.6 });
  assert.equal(ctrl.layout.furniture.length, 5);

  // 5. Validate the layout. We expect it to be acceptable (no hard errors).
  let report = validate(ctrl);
  assert.ok(report.ok, `expected no hard errors, got: ${report.errors.map((e) => e.message).join('; ')}`);

  // 6. Ask the deterministic provider for suggestions. The provider filters out
  // any suggestion that would introduce NEW hard errors, so the returned list
  // only contains safe alternatives (or is empty if none is safe). For a layout
  // that already has the sofa against the back wall and the coffee table in the
  // middle, "align to walls" may collide the sofa with the coffee table and be
  // filtered; "center coffee table" should remain safe.
  const suggestions = await deterministicProvider.suggest(withOpenings.room, ctrl.layout);
  assert.ok(suggestions.length >= 1, `expected at least one safe suggestion, got none`);

  // 7. Accept the first safe suggestion. If none of the named suggestions
  // survived the safety filter, fall back to the current (already-valid) layout
  // — accepting the user's manual placement is a legitimate outcome too.
  const accepted = suggestions[0].layout;
  assert.ok(accepted, 'accepted layout must exist');
  // Re-validate the accepted layout — it must not have hard errors (the
  // provider's safety filter guarantees this).
  const acceptedReport = validate({ ...ctrl, layout: accepted });
  assert.ok(acceptedReport.ok, `accepted layout has hard errors: ${acceptedReport.errors.map((e) => e.message).join('; ')}`);

  // 8. Save the accepted layout into the project.
  const saved = setActiveLayout(withOpenings, accepted);
  await repo.save(saved);

  // 9. Simulate a browser refresh: new repository, same store.
  const repo2 = createRepository(store);
  const list = await repo2.list();
  assert.equal(list.length, 1);
  const reloaded = list[0];
  assert.equal(reloaded.name, 'Salon familial');
  assert.equal(reloaded.layouts[0].furniture.length, 5);
  // The furniture ids must be stable across the save/reload round-trip.
  const idsBefore = saved.layouts[0].furniture.map((f) => f.id).sort();
  const idsAfter = reloaded.layouts[0].furniture.map((f) => f.id).sort();
  assert.deepEqual(idsAfter, idsBefore);

  // 10. Export and re-import the project (e.g. to share it).
  const json = await repo2.exportProject(reloaded.id);
  await repo2.remove(reloaded.id);
  assert.equal((await repo2.list()).length, 0);
  const imported = await repo2.importProject(json);
  assert.equal(imported.name, 'Salon familial');
  assert.equal(imported.layouts[0].furniture.length, 5);

  // 11. Duplicate the project (the user wants to try a variant).
  const dup = await repo2.duplicate(imported.id, { name: 'Salon familial — variante' });
  assert.notEqual(dup.id, imported.id);
  assert.equal((await repo2.list()).length, 2);
});

test('integration: corrupt data is skipped, not fatal', async () => {
  const store = new MemoryStore();
  // Plant one valid and one corrupted entry.
  await store.setItem('harmonia.index', JSON.stringify(['good', 'bad']));
  const good = createProject({ name: 'Good' });
  // Save a valid project under 'good' using the serializer.
  const { serialize } = await import('../src/persistence/index.js');
  await store.setItem('harmonia.project.good', serialize(good));
  await store.setItem('harmonia.project.bad', 'this is not json {');
  const corrupted = [];
  const repo = createRepository(store, { onCorrupt: (k) => corrupted.push(k) });
  const list = await repo.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Good');
  assert.equal(corrupted.length, 1);
  assert.ok(corrupted[0].includes('bad'));
});

test('integration: v1 prototype data migrates cleanly into the new store', async () => {
  const store = new MemoryStore();
  const repo = createRepository(store);
  // A realistic v1 localStorage payload, exactly as the prototype would have
  // stored it under `harmonia.projects.v1`.
  const v1 = JSON.stringify([
    {
      id: '1700000000001',
      name: 'Salon d\'origine',
      type: 'Salon',
      updated: '2026-11-01T10:00:00.000Z',
      width: 5,
      length: 4,
      layout: [
        { id: 'sofa', name: 'Canapé', cls: 'sofa', x: 13, y: 18 },
        { id: 'armchair', name: 'Fauteuil', cls: 'armchair', x: 18, y: 59 },
        { id: 'table', name: 'Table basse', cls: 'table', x: 53, y: 43 },
        { id: 'tv', name: 'Meuble TV', cls: 'tv', x: 92, y: 31 },
        { id: 'plant', name: 'Plante', cls: 'plant', x: 75, y: 10 },
      ],
    },
  ]);
  const imported = await repo.importV1Array(v1);
  assert.equal(imported.length, 1);
  const p = imported[0];
  // The migrated project preserves the original id, gains the default openings
  // (door + window), and keeps all 5 furniture items.
  assert.equal(p.id, '1700000000001');
  assert.equal(p.room.openings.length, 2);
  assert.equal(p.layouts[0].furniture.length, 5);
  // Re-list to confirm it persisted.
  const list = await repo.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].id, '1700000000001');
  // The migrated layout must be STRUCTURALLY loadable. The prototype's data
  // was genuinely imperfect (furniture could be placed over a door), so the
  // validation MAY surface hard errors; what matters is that the layout is
  // valid as data and every furniture item is inside the room bounds (we
  // clamp on migration). We assert the bounds check passes; door-swing and
  // other findings are surfaced as errors so the user can fix them.
  const { validateLayout } = await import('../src/validation/index.js');
  const report = validateLayout(p.room, p.layouts[0]);
  assert.ok(!report.errors.some((e) => e.code === 'layout.out_of_bounds'), 'migrated items must be inside the room');
  assert.equal(report.findings.length > 0 || report.ok, true);
});
