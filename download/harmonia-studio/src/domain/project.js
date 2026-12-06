// src/domain/project.js
// Harmonia Studio — project domain model.
//
// A project is the top-level user entity. It bundles:
//   - metadata: id, name, space type, created/updated dates
//   - room: the room definition (dimensions, openings, constraints)
//   - layouts: an ordered list of Layout snapshots; index 0 is the active layout
//     (the one the editor is currently editing); the rest are saved alternatives
//     the user can restore. The undo/redo history is held separately by the
//     layout engine (src/layout/history.js), NOT in the project; the project
//     only stores committed layouts.
//   - settings: per-project display preferences (unit, currency)
//   - previewImage: optional data-URL or asset path for the thumbnail
//
// All measurements are meters internally. Settings.unit controls display only.
//
// Persistence: see src/persistence/serialize.js for the versioned schema and
// migration. The project itself has no version field; the serializer wraps it
// in a versioned envelope.

import { generateId, now, isValidId } from './ids.js';
import { createRoom, validateRoomShape } from './room.js';
import { createLayout, validateLayoutShape, cloneLayout } from './layout.js';
import { clampLength } from '../core/units.js';

export const SPACE_TYPES = Object.freeze([
  'Salon',
  'Chambre',
  'Cuisine',
  'Salle à manger',
  'Bureau',
  'Salle de bain',
  'Autre',
]);

/**
 * @typedef Project
 * @property {string} id
 * @property {string} name
 * @property {string} spaceType one of SPACE_TYPES
 * @property {string} createdAt ISO timestamp
 * @property {string} updatedAt ISO timestamp
 * @property {import('./room.js').Room} room
 * @property {import('./layout.js').Layout[]} layouts index 0 is active
 * @property {{unit:'m'|'cm',currency:string}} settings
 * @property {string|null} [previewImage] data URL or asset path
 */

/**
 * Create a new project.
 * @param {{name?:string,spaceType?:string,room?:Partial<import('./room.js').Room>,width?:number,length?:number,unit?:'m'|'cm',currency?:string,id?:string}} [opts]
 * @returns {Project}
 */
export function createProject(opts = {}) {
  const ts = now();
  const room = createRoom({
    width: opts.width,
    length: opts.length,
    unit: opts.unit,
    openings: opts.room?.openings,
    wallThickness: opts.room?.wallThickness,
    constraints: opts.room?.constraints,
  });
  const initial = createLayout({ name: 'Disposition initiale' });
  return {
    id: isValidId(opts.id) ? opts.id : generateId('proj'),
    name: (opts.name || 'Nouveau projet').trim(),
    spaceType: SPACE_TYPES.includes(opts.spaceType) ? opts.spaceType : 'Salon',
    createdAt: ts,
    updatedAt: ts,
    room,
    layouts: [initial],
    settings: {
      unit: opts.unit === 'cm' ? 'cm' : 'm',
      currency: opts.currency || 'FCFA',
    },
    previewImage: null,
  };
}

/**
 * Validate a project's shape. Returns error messages.
 * @param {unknown} raw
 * @returns {string[]}
 */
export function validateProjectShape(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') return ['project must be an object'];
  const p = /** @type {any} */ (raw);
  if (!isValidId(p.id)) errors.push('project.id must be a non-empty string');
  if (typeof p.name !== 'string' || !p.name.trim()) errors.push('project.name must be a non-empty string');
  if (typeof p.spaceType !== 'string') errors.push('project.spaceType must be a string');
  if (typeof p.createdAt !== 'string') errors.push('project.createdAt must be an ISO string');
  if (typeof p.updatedAt !== 'string') errors.push('project.updatedAt must be an ISO string');
  if (!Array.isArray(p.layouts) || p.layouts.length === 0) {
    errors.push('project.layouts must be a non-empty array');
  } else {
    p.layouts.forEach((l, i) => {
      const lErrors = validateLayoutShape(l);
      for (const e of lErrors) errors.push(`layouts[${i}]: ${e}`);
    });
  }
  errors.push(...validateRoomShape(p.room).map((e) => `room: ${e}`));
  return errors;
}

/**
 * Return the active layout (index 0).
 * @param {Project} project
 * @returns {import('./layout.js').Layout}
 */
export function activeLayout(project) {
  return project.layouts[0];
}

/**
 * Replace the active layout (index 0). Returns a NEW project.
 * @param {Project} project
 * @param {import('./layout.js').Layout} layout
 * @returns {Project}
 */
export function setActiveLayout(project, layout) {
  const layouts = [cloneLayout(layout), ...project.layouts.slice(1)];
  return { ...project, layouts, updatedAt: now() };
}

/**
 * Add a new layout alternative (does not change the active one). Returns a NEW
 * project.
 * @param {Project} project
 * @param {import('./layout.js').Layout} layout
 * @returns {Project}
 */
export function addLayoutAlternative(project, layout) {
  return { ...project, layouts: [...project.layouts, cloneLayout(layout)], updatedAt: now() };
}

/**
 * Promote a saved alternative to the active position. Returns a NEW project or
 * null if the index is out of range.
 * @param {Project} project
 * @param {number} index
 * @returns {Project|null}
 */
export function promoteLayout(project, index) {
  if (index <= 0 || index >= project.layouts.length) return null;
  const chosen = project.layouts[index];
  const rest = [project.layouts[0], ...project.layouts.slice(1, index), ...project.layouts.slice(index + 1)];
  return { ...project, layouts: [cloneLayout(chosen), ...rest], updatedAt: now() };
}

/**
 * Delete a layout alternative by index. Cannot delete the active layout.
 * Returns a NEW project or null if invalid.
 * @param {Project} project
 * @param {number} index
 * @returns {Project|null}
 */
export function deleteLayoutAlternative(project, index) {
  if (index <= 0 || index >= project.layouts.length) return null;
  return {
    ...project,
    layouts: [...project.layouts.slice(0, index), ...project.layouts.slice(index + 1)],
    updatedAt: now(),
  };
}

/**
 * Rename a layout by index. Returns a NEW project.
 * @param {Project} project
 * @param {number} index
 * @param {string} name
 * @returns {Project}
 */
export function renameLayout(project, index, name) {
  const layouts = project.layouts.map((l, i) => (i === index ? { ...l, name: String(name || l.name) } : l));
  return { ...project, layouts, updatedAt: now() };
}

/**
 * Update project-level fields. Returns a NEW project.
 * @param {Project} project
 * @param {Partial<Project>} patch
 * @returns {Project}
 */
export function updateProject(project, patch) {
  const next = { ...project, ...patch, updatedAt: now() };
  if (patch.room) next.room = { ...patch.room };
  if (patch.settings) next.settings = { ...project.settings, ...patch.settings };
  return next;
}

/**
 * Duplicate a project (deep clone with a new id and name).
 * @param {Project} project
 * @param {{name?:string}} [opts]
 * @returns {Project}
 */
export function duplicateProject(project, opts = {}) {
  const ts = now();
  return {
    ...project,
    id: generateId('proj'),
    name: opts.name || `${project.name} (copie)`,
    createdAt: ts,
    updatedAt: ts,
    room: { ...project.room, openings: project.room.openings.map((o) => ({ ...o })) },
    layouts: project.layouts.map((l) => cloneLayout(l)),
    settings: { ...project.settings },
    previewImage: project.previewImage,
  };
}

/**
 * Compute the floor area of the room (m²). Useful as a project summary.
 * @param {Project} project
 * @returns {number}
 */
export function floorArea(project) {
  return clampLength(project.room.width, 0.01, 1000) * clampLength(project.room.length, 0.01, 1000);
}
