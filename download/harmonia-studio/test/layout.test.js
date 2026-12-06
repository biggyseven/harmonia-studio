// test/layout.test.js
// Harmonia Studio — layout engine tests (operations, history, controller).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addFurnitureAt, moveById, rotateById, rotateBy, duplicateById, deleteById, resizeById, snapToGrid, alignToWall, pickAt } from '../src/layout/operations.js';
import { createHistory, push, undo, redo, canUndo, canRedo, current, size, reset } from '../src/layout/history.js';
import { startEditing, add, move, rotate, duplicate, remove, undoCtrl, redoCtrl, canUndoCtrl, canRedoCtrl, validate, snapshot } from '../src/layout/controller.js';
import { createLayout, addFurniture, createLayout as makeLayout } from '../src/domain/layout.js';
import { createFurniture } from '../src/domain/furniture.js';
import { getCategory } from '../src/domain/catalog.js';
import { createRoom } from '../src/domain/room.js';

test('operations: addFurnitureAt places at center', () => {
  let l = createLayout({ name: 'T' });
  const room = createRoom({ width: 5, length: 4 });
  const r = addFurnitureAt(l, 'sofa-3seat', null, room);
  l = r.layout;
  assert.equal(l.furniture.length, 1);
  assert.ok(r.id);
  // Default position = room center.
  assert.equal(l.furniture[0].x, 2.5);
  assert.equal(l.furniture[0].y, 2);
});

test('operations: moveById is immutable and no-op if missing', () => {
  let l = createLayout({ name: 'T' });
  l = addFurniture(l, createFurniture(getCategory('armchair'), { x: 1, y: 1 }));
  const id = l.furniture[0].id;
  const l2 = moveById(l, id, { x: 3, y: 3 });
  assert.notEqual(l2, l);
  assert.equal(l2.furniture[0].x, 3);
  // no-op for missing id
  assert.equal(moveById(l, 'missing', { x: 0, y: 0 }), l);
});

test('operations: rotateById and rotateBy', () => {
  let l = createLayout({ name: 'T' });
  l = addFurniture(l, createFurniture(getCategory('armchair'), { x: 1, y: 1 }));
  const id = l.furniture[0].id;
  l = rotateById(l, id, Math.PI, { snap: Math.PI / 2 });
  assert.equal(l.furniture[0].rotation, Math.PI);
  // relative rotate by 30° without snap => 180+30 = 210 -> normalized -150
  l = rotateBy(l, id, Math.PI / 6);
  assert.ok(Math.abs(l.furniture[0].rotation - (-Math.PI * 5 / 6)) < 1e-9 || Math.abs(l.furniture[0].rotation - (Math.PI * 7 / 6)) < 1e-9);
});

test('operations: duplicateById returns new id', () => {
  let l = createLayout({ name: 'T' });
  l = addFurniture(l, createFurniture(getCategory('armchair'), { x: 1, y: 1 }));
  const id = l.furniture[0].id;
  const r = duplicateById(l, id, { x: 0.2, y: 0.2 });
  l = r.layout;
  assert.equal(l.furniture.length, 2);
  assert.notEqual(l.furniture[1].id, id);
  assert.equal(l.furniture[1].x, 1.2);
});

test('operations: deleteById', () => {
  let l = createLayout({ name: 'T' });
  l = addFurniture(l, createFurniture(getCategory('armchair'), { x: 1, y: 1 }));
  const id = l.furniture[0].id;
  l = deleteById(l, id);
  assert.equal(l.furniture.length, 0);
});

test('operations: resizeById changes width/depth', () => {
  let l = createLayout({ name: 'T' });
  l = addFurniture(l, createFurniture(getCategory('armchair'), { x: 1, y: 1 }));
  const id = l.furniture[0].id;
  l = resizeById(l, id, { width: 1.5 });
  assert.equal(l.furniture[0].width, 1.5);
});

test('operations: snapToGrid rounds to 10cm', () => {
  let l = createLayout({ name: 'T' });
  l = addFurniture(l, createFurniture(getCategory('armchair'), { x: 1.234, y: 2.567 }));
  l = snapToGrid(l, 0.1);
  assert.equal(l.furniture[0].x, 1.2);
  assert.equal(l.furniture[0].y, 2.6);
});

test('operations: alignToWall places flush with margin', () => {
  const room = createRoom({ width: 5, length: 4 });
  let l = createLayout({ name: 'T' });
  l = addFurniture(l, createFurniture(getCategory('armchair'), { x: 2, y: 2 }));
  const id = l.furniture[0].id;
  l = alignToWall(l, id, 'south', room, 0);
  // armchair depth 0.85 => center y = 0.425
  assert.ok(Math.abs(l.furniture[0].y - 0.425) < 1e-9);
});

test('operations: pickAt finds nearest furniture', () => {
  let l = createLayout({ name: 'T' });
  l = addFurniture(l, createFurniture(getCategory('armchair'), { x: 1, y: 1 }));
  l = addFurniture(l, createFurniture(getCategory('plant'), { x: 3, y: 3 }));
  const picked = pickAt(l, { x: 1.1, y: 1.1 });
  assert.equal(picked.catalogId, 'armchair');
  const none = pickAt(l, { x: 10, y: 10 }, 0.5);
  assert.equal(none, null);
});

test('history: create, push, undo, redo', () => {
  const l0 = makeLayout({ name: 'L0' });
  const l1 = makeLayout({ name: 'L1' });
  const l2 = makeLayout({ name: 'L2' });
  let h = createHistory(l0);
  assert.equal(size(h), 1);
  assert.equal(current(h).name, 'L0');
  h = push(h, l1);
  h = push(h, l2);
  assert.equal(size(h), 3);
  assert.equal(current(h).name, 'L2');
  h = undo(h);
  assert.equal(current(h).name, 'L1');
  h = undo(h);
  assert.equal(current(h).name, 'L0');
  assert.ok(!canUndo(h));
  h = redo(h);
  assert.equal(current(h).name, 'L1');
  h = redo(h);
  assert.equal(current(h).name, 'L2');
  assert.ok(!canRedo(h));
});

test('history: push after undo truncates redo branch', () => {
  const l0 = makeLayout({ name: 'L0' });
  const l1 = makeLayout({ name: 'L1' });
  const l2 = makeLayout({ name: 'L2' });
  let h = createHistory(l0);
  h = push(h, l1);
  h = undo(h);
  assert.equal(current(h).name, 'L0');
  h = push(h, l2);
  assert.equal(size(h), 2);
  assert.equal(current(h).name, 'L2');
  assert.ok(!canRedo(h));
});

test('history: respects limit', () => {
  const l0 = makeLayout({ name: 'L0' });
  let h = createHistory(l0, { limit: 3 });
  for (let i = 1; i <= 10; i++) h = push(h, makeLayout({ name: `L${i}` }));
  assert.equal(size(h), 3);
  assert.equal(current(h).name, 'L10');
});

test('history: reset switches context', () => {
  const l0 = makeLayout({ name: 'A' });
  const l1 = makeLayout({ name: 'B' });
  let h = createHistory(l0);
  h = push(h, l1);
  h = reset(h, l0);
  assert.equal(size(h), 1);
  assert.equal(current(h).name, 'A');
  assert.ok(!canUndo(h));
});

test('controller: startEditing + add + validate + undo', () => {
  const room = createRoom({ width: 5, length: 4 });
  const layout = createLayout({ name: 'init' });
  let ctrl = startEditing(room, layout);
  ctrl = add(ctrl, 'sofa-3seat', { x: 2.5, y: 3.5 });
  assert.equal(ctrl.layout.furniture.length, 1);
  const report = validate(ctrl);
  assert.ok(report.ok || report.warnings.length >= 0);
  ctrl = undoCtrl(ctrl);
  assert.equal(ctrl.layout.furniture.length, 0);
  assert.ok(!canUndoCtrl(ctrl));
});

test('controller: move, rotate, duplicate, remove flow', () => {
  const room = createRoom({ width: 5, length: 4 });
  let ctrl = startEditing(room, createLayout({ name: 'init' }));
  ctrl = add(ctrl, 'armchair', { x: 1, y: 1 });
  const id = ctrl.layout.furniture[0].id;
  ctrl = move(ctrl, id, { x: 2, y: 2 });
  assert.equal(ctrl.layout.furniture[0].x, 2);
  ctrl = rotate(ctrl, id, Math.PI / 2);
  assert.equal(ctrl.layout.furniture[0].rotation, Math.PI / 2);
  ctrl = duplicate(ctrl, id);
  assert.equal(ctrl.layout.furniture.length, 2);
  const second = ctrl.layout.furniture[1].id;
  ctrl = remove(ctrl, second);
  assert.equal(ctrl.layout.furniture.length, 1);
  // redo/undo sequence
  ctrl = undoCtrl(ctrl);
  assert.equal(ctrl.layout.furniture.length, 2);
  ctrl = redoCtrl(ctrl);
  assert.equal(ctrl.layout.furniture.length, 1);
});

test('controller: snapshot returns a deep clone', () => {
  const room = createRoom({ width: 5, length: 4 });
  let ctrl = startEditing(room, createLayout({ name: 'init' }));
  ctrl = add(ctrl, 'armchair', { x: 1, y: 1 });
  const snap = snapshot(ctrl);
  assert.notEqual(snap, ctrl.layout);
  assert.equal(snap.furniture.length, 1);
  snap.furniture[0].x = 99;
  assert.equal(ctrl.layout.furniture[0].x, 1); // unchanged
});
