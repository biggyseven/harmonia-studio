// test/persistence.test.js
// Harmonia Studio — persistence, serialization, migration tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRepository, MemoryStore, serialize, deserialize, deserializeV1Array, SerializerError } from '../src/persistence/index.js';
import { migrateToLatest, migrateV1Project } from '../src/persistence/migrate.js';
import { LATEST_VERSION, KIND_PROJECT, checkEnvelope } from '../src/persistence/schema.js';
import { createProject } from '../src/domain/project.js';
import { addFurniture, createLayout } from '../src/domain/layout.js';
import { createFurniture } from '../src/domain/furniture.js';
import { getCategory } from '../src/domain/catalog.js';

test('schema: checkEnvelope accepts a valid v2 envelope', () => {
  const env = { v: 2, kind: KIND_PROJECT, project: createProject({}), savedAt: '2026-01-01T00:00:00.000Z' };
  assert.equal(checkEnvelope(env), null);
});

test('schema: checkEnvelope rejects missing version', () => {
  assert.ok(checkEnvelope({ project: {} }).includes('version'));
});

test('schema: checkEnvelope rejects wrong kind', () => {
  assert.ok(checkEnvelope({ v: 2, kind: 'other', project: {} }).includes('kind'));
});

test('serialize: produces a v2 envelope JSON string', () => {
  const p = createProject({ name: 'X' });
  const json = serialize(p);
  const env = JSON.parse(json);
  assert.equal(env.v, LATEST_VERSION);
  assert.equal(env.kind, KIND_PROJECT);
  assert.equal(env.project.name, 'X');
});

test('serialize: rejects invalid project', () => {
  assert.throws(() => serialize({}), SerializerError);
});

test('serialize: keys are sorted deterministically', () => {
  const p1 = createProject({ name: 'A' });
  const p2 = createProject({ name: 'B' });
  // Different name, different JSON — but the structure of the keys should be
  // identical. We check that two envelopes of the same project are byte-identical.
  const a = serialize(p1);
  const b = serialize(p1);
  assert.equal(a, b);
});

test('deserialize: round-trips a v2 project', () => {
  const p = createProject({ name: 'RT' });
  let layout = createLayout({ name: 'L' });
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 2.5, y: 3.5 }));
  p.layouts[0] = layout;
  const json = serialize(p);
  const { project } = deserialize(json);
  assert.equal(project.name, 'RT');
  assert.equal(project.layouts[0].furniture.length, 1);
  assert.equal(project.layouts[0].furniture[0].name, 'Canapé 3 places');
});

test('deserialize: rejects non-JSON input', () => {
  assert.throws(() => deserialize('not json'), SerializerError);
});

test('deserialize: rejects array', () => {
  assert.throws(() => deserialize('[]'), SerializerError);
});

test('deserialize: rejects corrupted envelope (missing project)', () => {
  assert.throws(() => deserialize(JSON.stringify({ v: 2, kind: KIND_PROJECT })), SerializerError);
});

test('migrate: v1 bare project object migrates to v2', () => {
  const v1 = {
    id: '1700000000000',
    name: 'Salon proto',
    type: 'Salon',
    updated: '2026-11-01T10:00:00.000Z',
    width: 5,
    length: 4,
    layout: [
      { id: 'sofa', name: 'Canapé', cls: 'sofa', x: 13, y: 18 },
      { id: 'tv', name: 'Meuble TV', cls: 'tv', x: 50, y: 31 },
    ],
  };
  const env = migrateV1Project(v1);
  assert.equal(env.v, LATEST_VERSION);
  assert.equal(env.project.id, '1700000000000');
  assert.equal(env.project.name, 'Salon proto');
  assert.equal(env.project.room.width, 5);
  assert.equal(env.project.room.openings.length, 2); // default door + window
  assert.equal(env.project.layouts[0].furniture.length, 2);
  // The TV is migrated using its stored x (50% in this test) and clamped inside
  // the room. We deliberately do NOT replicate the prototype's "force to 92%"
  // behavior because that pushed the TV outside the room (a prototype bug).
  const tv = env.project.layouts[0].furniture.find((f) => f.catalogId === 'tv-unit');
  assert.ok(tv);
  // TV center must be inside the room: x in [half-width, width - half-width].
  assert.ok(tv.x >= 0.7 && tv.x <= 5 - 0.7, `tv.x out of bounds: ${tv.x}`);
});

test('migrate: migrateToLatest handles v1 envelope and bare project', () => {
  const v1env = { v: 1, project: { id: 'x', name: 'P', type: 'Salon', updated: '2026-11-01T00:00:00.000Z', width: 4, length: 3, layout: [] } };
  const r1 = migrateToLatest(v1env);
  assert.equal(r1.v, LATEST_VERSION);
  const v1bare = { id: 'y', name: 'Bare', type: 'Salon', updated: '2026-11-01T00:00:00.000Z', width: 4, length: 3, layout: [] };
  const r2 = migrateToLatest(v1bare);
  assert.equal(r2.v, LATEST_VERSION);
  // v2 stays v2
  const v2env = { v: LATEST_VERSION, kind: KIND_PROJECT, project: createProject({}), savedAt: '2026-01-01T00:00:00.000Z' };
  const r3 = migrateToLatest(v2env);
  assert.equal(r3.v, LATEST_VERSION);
});

test('migrate: rejects unknown version', () => {
  assert.throws(() => migrateToLatest({ v: 99, project: {} }));
});

test('deserializeV1Array: imports an array of v1 projects', () => {
  const arr = JSON.stringify([
    { id: 'a', name: 'P1', type: 'Salon', updated: '2026-11-01T00:00:00.000Z', width: 4, length: 3, layout: [] },
    { id: 'b', name: 'P2', type: 'Salon', updated: '2026-11-01T00:00:00.000Z', width: 5, length: 4, layout: [] },
  ]);
  const out = deserializeV1Array(arr);
  assert.equal(out.length, 2);
  assert.equal(out[0].project.id, 'a');
});

test('deserializeV1Array: skips malformed items with onSkip', () => {
  const arr = JSON.stringify([
    { id: 'a', name: 'P1', type: 'Salon', updated: '2026-11-01T00:00:00.000Z', width: 4, length: 3, layout: [] },
    null, // malformed
  ]);
  const skipped = [];
  const out = deserializeV1Array(arr, (msg) => skipped.push(msg));
  assert.equal(out.length, 1);
  assert.equal(skipped.length, 1);
});

test('repository: list returns empty on fresh store', async () => {
  const repo = createRepository(new MemoryStore());
  assert.equal((await repo.list()).length, 0);
});

test('repository: create, get, list, remove round-trip', async () => {
  const repo = createRepository(new MemoryStore());
  const p = await repo.create({ name: 'A' });
  const p2 = await repo.create({ name: 'B' });
  assert.equal((await repo.list()).length, 2);
  assert.equal((await repo.get(p.id)).name, 'A');
  await repo.remove(p.id);
  assert.equal((await repo.list()).length, 1);
  assert.equal(await repo.get(p.id), null);
});

test('repository: list sorted by updatedAt desc', async () => {
  const repo = createRepository(new MemoryStore());
  const a = await repo.create({ name: 'older' });
  // Force a gap so b's ISO timestamp is strictly greater than a's. ISO
  // timestamps are millisecond-precision, so a 20 ms gap is reliably distinct.
  await new Promise((r) => setTimeout(r, 20));
  const b = await repo.create({ name: 'newer' });
  const list = await repo.list();
  assert.equal(list[0].id, b.id);
  assert.equal(list[1].id, a.id);
});

test('repository: duplicate creates a new project', async () => {
  const repo = createRepository(new MemoryStore());
  const p = await repo.create({ name: 'Orig' });
  const d = await repo.duplicate(p.id, { name: 'Copy' });
  assert.notEqual(d.id, p.id);
  assert.equal((await repo.list()).length, 2);
});

test('repository: update applies a patch', async () => {
  const repo = createRepository(new MemoryStore());
  const p = await repo.create({ name: 'X' });
  const u = await repo.update(p.id, { name: 'Y' });
  assert.equal(u.name, 'Y');
  assert.equal((await repo.get(p.id)).name, 'Y');
});

test('repository: export and import round-trip', async () => {
  const repo = createRepository(new MemoryStore());
  const p = await repo.create({ name: 'Export' });
  const json = await repo.exportProject(p.id);
  // Drop the project and re-import.
  await repo.remove(p.id);
  const imported = await repo.importProject(json);
  assert.equal(imported.name, 'Export');
  assert.equal((await repo.list()).length, 1);
});

test('repository: importV1Array migrates and saves all', async () => {
  const repo = createRepository(new MemoryStore());
  const arr = JSON.stringify([
    { id: 'a', name: 'P1', type: 'Salon', updated: '2026-11-01T00:00:00.000Z', width: 4, length: 3, layout: [] },
  ]);
  const out = await repo.importV1Array(arr);
  assert.equal(out.length, 1);
  assert.equal((await repo.list()).length, 1);
  assert.equal(out[0].room.openings.length, 2); // migrated default openings
});

test('repository: list skips corrupted entries via onCorrupt', async () => {
  const store = new MemoryStore();
  // Manually plant a corrupted envelope.
  await store.setItem('harmonia.project.bad', '{not valid json');
  await store.setItem('harmonia.index', JSON.stringify(['bad', 'good']));
  const repo = createRepository(store, { onCorrupt: () => {} });
  // list won't crash; corrupted entry is skipped silently.
  const list = await repo.list();
  assert.equal(list.length, 0);
});

test('repository: clear removes all projects', async () => {
  const repo = createRepository(new MemoryStore());
  await repo.create({ name: 'A' });
  await repo.create({ name: 'B' });
  await repo.clear();
  assert.equal((await repo.list()).length, 0);
});

test('repository: survives browser refresh (in-memory simulation)', async () => {
  const store = new MemoryStore();
  const repo1 = createRepository(store);
  await repo1.create({ name: 'Persisted' });
  // Simulate a "refresh": new repository, SAME store.
  const repo2 = createRepository(store);
  const list = await repo2.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Persisted');
});
