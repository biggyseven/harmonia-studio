// src/persistence/repository.js
// Harmonia Studio — project repository.
//
// The repository is the high-level persistence API the rest of the app uses.
// It speaks in domain objects (Project), not JSON. It hides:
//   - which store is used (memory / localStorage / IndexedDB)
//   - serialization and migration
//   - key naming
//
// Methods (all async):
//   - list(): Project[]   (metadata-only projects are NOT a thing yet; we
//     return full projects because the app is local-first and small)
//   - get(id): Project|null
//   - save(project): Project   (returns the project with updatedAt refreshed)
//   - create(opts): Project
//   - update(id, patch): Project
//   - remove(id): void
//   - duplicate(id): Project
//   - export(id): string   (JSON envelope)
//   - importProject(json): Project   (migrates if needed)
//   - importV1Array(json): Project[]   (bulk import of prototype data)
//
// Key scheme: `harmonia.project.<id>` -> JSON envelope string. We also keep an
// index key `harmonia.index` -> JSON array of ids to make listing fast and
// stable across store backends.
//
// Error handling: corrupted entries are skipped during list(), and reported
// via the optional onCorrupt callback. We never throw from list(); we throw
// from get/save when the data is invalid in a way the caller caused.

import { createProject, updateProject, duplicateProject, validateProjectShape } from '../domain/project.js';
import { serialize, deserialize, deserializeV1Array, SerializerError } from './serialize.js';

const KEY_PREFIX = 'harmonia.project.';
const INDEX_KEY = 'harmonia.index';

/**
 * Create a repository bound to a store.
 * @param {import('./store.js').Store} store
 * @param {{onCorrupt?: (key:string, err:Error)=>void}} [opts]
 */
export function createRepository(store, opts = {}) {
  const onCorrupt = opts.onCorrupt || (() => {});

  async function readIndex() {
    const raw = await store.getItem(INDEX_KEY);
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  async function writeIndex(ids) {
    await store.setItem(INDEX_KEY, JSON.stringify(ids));
  }

  /** List all projects, skipping corrupted entries. */
  async function list() {
    const ids = await readIndex();
    const projects = [];
    for (const id of ids) {
      const raw = await store.getItem(KEY_PREFIX + id);
      if (!raw) continue;
      try {
        const { project } = deserialize(raw);
        projects.push(project);
      } catch (e) {
        onCorrupt(KEY_PREFIX + id, e);
      }
    }
    // Sort by updatedAt desc.
    projects.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    return projects;
  }

  /** Get a single project by id, or null. */
  async function get(id) {
    const raw = await store.getItem(KEY_PREFIX + id);
    if (!raw) return null;
    const { project } = deserialize(raw);
    return project;
  }

  /** Save a project (creates or overwrites). Returns the saved project. */
  async function save(project) {
    const errs = validateProjectShape(project);
    if (errs.length) throw new SerializerError(`save: invalid project — ${errs.join('; ')}`);
    const json = serialize(project);
    await store.setItem(KEY_PREFIX + project.id, json);
    const ids = await readIndex();
    if (!ids.includes(project.id)) {
      ids.push(project.id);
      await writeIndex(ids);
    }
    return project;
  }

  /** Create a new project and persist it. */
  async function create(opts = {}) {
    const project = createProject(opts);
    await save(project);
    return project;
  }

  /** Update a project with a patch (shallow). */
  async function update(id, patch) {
    const existing = await get(id);
    if (!existing) throw new Error(`update: project ${id} not found`);
    const updated = updateProject(existing, patch);
    return save(updated);
  }

  /** Remove a project by id. */
  async function remove(id) {
    await store.removeItem(KEY_PREFIX + id);
    const ids = await readIndex();
    const next = ids.filter((x) => x !== id);
    await writeIndex(next);
  }

  /** Duplicate a project. Returns the new project. */
  async function duplicate(id, opts = {}) {
    const existing = await get(id);
    if (!existing) throw new Error(`duplicate: project ${id} not found`);
    const copy = duplicateProject(existing, opts);
    return save(copy);
  }

  /** Export a project as a JSON envelope string (for download / share). */
  async function exportProject(id) {
    const project = await get(id);
    if (!project) throw new Error(`export: project ${id} not found`);
    return serialize(project);
  }

  /** Import a project from a JSON envelope string (migrates if needed). */
  async function importProject(json) {
    const { project } = deserialize(json);
    return save(project);
  }

  /** Bulk-import a v1 prototype localStorage payload (array of v1 projects). */
  async function importV1Array(json, onSkip) {
    const imported = deserializeV1Array(json, onSkip);
    const saved = [];
    for (const { project } of imported) {
      saved.push(await save(project));
    }
    return saved;
  }

  /** Delete all projects (keep the store itself). */
  async function clear() {
    const ids = await readIndex();
    for (const id of ids) await store.removeItem(KEY_PREFIX + id);
    await store.removeItem(INDEX_KEY);
  }

  return {
    store,
    list,
    get,
    save,
    create,
    update,
    remove,
    duplicate,
    exportProject,
    importProject,
    importV1Array,
    clear,
  };
}
