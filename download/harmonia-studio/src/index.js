// src/index.js
// Harmonia Studio — engine entry point.
//
// Re-exports the public surface of the engine:
//   - core:    geometry primitives (vector2, rect, obb, polygon, transform, units)
//   - domain:  room, furniture, catalog, layout, project
//   - validation: spatial checks + report
//   - layout:  operations, undo/redo history, editor controller
//   - persistence: serialize, migrate, store, repository, browser adapters
//   - ai:      deterministic suggestion provider + finding explainer
//
// Importing from the root gives you the whole engine. For smaller bundles in
// the browser you can import a subpath (e.g. 'harmonia-studio/core').

export * as core from './core/index.js';
export * as domain from './domain/index.js';
export * as validation from './validation/index.js';
export * as layout from './layout/index.js';
export * as persistence from './persistence/index.js';
export * as ai from './ai/index.js';

// Most-used names at the top level for convenience.
export { createProject, duplicateProject, updateProject, validateProjectShape, SPACE_TYPES, floorArea } from './domain/project.js';
export { createRoom, WALLS, validateRoomShape, overlappingOpenings, openingFitsOnWall, wallSegment, openingJambs } from './domain/room.js';
export { createFurniture, validateFurnitureShape, setPosition, setRotation, translate as translateFurniture, resize as resizeFurniture } from './domain/furniture.js';
export { CATALOG, CATALOG_BY_ID, getCategory, byGroup, GROUPS } from './domain/catalog.js';
export { createLayout, cloneLayout, addFurniture, removeFurniture, updateFurniture, validateLayoutShape } from './domain/layout.js';
export { validateLayout, validateProject, validatePlacement } from './validation/index.js';
export { startEditing } from './layout/controller.js';
export { createHistory, push as pushHistory, undo, redo, canUndo, canRedo, current as currentHistory } from './layout/history.js';
export { createRepository, MemoryStore } from './persistence/index.js';
export { serialize, deserialize, deserializeV1Array, SerializerError } from './persistence/serialize.js';
export { migrateToLatest, migrateV1Project } from './persistence/migrate.js';
export { LATEST_VERSION, KIND_PROJECT } from './persistence/schema.js';

// Deterministic AI helpers (no network, no model).
export { deterministicProvider, explainFinding } from './ai/index.js';

// Units convenience re-exports at the top level.
export { toMeters, fromMeters, formatLength, formatMoney, roundToCm, clampLength, SUPPORTED_CURRENCIES } from './core/units.js';
