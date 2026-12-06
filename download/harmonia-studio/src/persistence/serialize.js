// src/persistence/serialize.js
// Harmonia Studio — serialization and deserialization.
//
// serialize(project) -> JSON string envelope at LATEST_VERSION.
// deserialize(json)  -> { envelope, project } after migration + shape validation.
//
// On parse failure we throw a SerializerError with a clear message. Callers
// (the repository) decide whether to swallow the error or surface it.
//
// Deterministic key ordering: we use a stable replacer so that diffing two
// exports is meaningful (no spurious changes from key reordering). This also
// keeps localStorage payloads small after re-saves.

import { LATEST_VERSION, KIND_PROJECT, checkEnvelope } from './schema.js';
import { migrateToLatest } from './migrate.js';
import { validateProjectShape } from '../domain/project.js';

/** A small typed error so callers can distinguish parse failures. */
export class SerializerError extends Error {
  constructor(message, { cause } = {}) {
    super(message);
    this.name = 'SerializerError';
    this.cause = cause;
  }
}

/**
 * Serialize a project to a versioned JSON envelope string.
 * @param {import('../domain/project.js').Project} project
 * @returns {string}
 */
export function serialize(project) {
  const errors = validateProjectShape(project);
  if (errors.length) {
    throw new SerializerError(`serialize: invalid project — ${errors.join('; ')}`);
  }
  const envelope = {
    v: LATEST_VERSION,
    kind: KIND_PROJECT,
    project,
    savedAt: new Date().toISOString(),
  };
  return JSON.stringify(envelope, replacer, 0);
}

/**
 * Deserialize a JSON string into a latest-version envelope and the contained
 * project. Tries to migrate from older versions.
 * @param {string} json
 * @returns {{ envelope: object, project: import('../domain/project.js').Project }}
 * @throws {SerializerError}
 */
export function deserialize(json) {
  if (typeof json !== 'string') throw new SerializerError('deserialize: input must be a JSON string');
  let raw;
  try {
    raw = JSON.parse(json);
  } catch (e) {
    throw new SerializerError('deserialize: invalid JSON', { cause: e });
  }
  // v1 may arrive as a bare array or bare object; handle those too.
  if (Array.isArray(raw)) {
    // Array of v1 projects — caller should use deserializeV1Array. Reject here.
    throw new SerializerError('deserialize: got an array; use deserializeV1Array for prototype localStorage payloads');
  }
  // If the payload looks like a v1 bare project, migrate it.
  if (raw && typeof raw === 'object' && raw.v === undefined && raw.project === undefined && Array.isArray(raw.layout)) {
    const envelope = migrateToLatest(raw);
    return { envelope, project: envelope.project };
  }
  const err = checkEnvelope(raw);
  if (err) throw new SerializerError(`deserialize: ${err}`);
  const envelope = migrateToLatest(raw);
  // Validate the migrated project.
  const pErrs = validateProjectShape(envelope.project);
  if (pErrs.length) {
    throw new SerializerError(`deserialize: migrated project invalid — ${pErrs.join('; ')}`);
  }
  return { envelope, project: envelope.project };
}

/**
 * Deserialize the legacy v1 localStorage payload (an array of v1 project
 * objects) into an array of v2 envelopes. Items that fail to migrate are
 * skipped with a warning written to the optional `onSkip` callback.
 * @param {string} json
 * @param {(msg:string, item:unknown) => void} [onSkip]
 * @returns {{envelope:object, project:import('../domain/project.js').Project}[]}
 */
export function deserializeV1Array(json, onSkip) {
  let arr;
  try {
    arr = JSON.parse(json);
  } catch (e) {
    throw new SerializerError('deserializeV1Array: invalid JSON', { cause: e });
  }
  if (!Array.isArray(arr)) {
    // Maybe the user stored a single project; wrap it.
    arr = [arr];
  }
  const out = [];
  for (const item of arr) {
    try {
      const envelope = migrateToLatest(item);
      out.push({ envelope, project: envelope.project });
    } catch (e) {
      if (onSkip) onSkip(e.message, item);
    }
  }
  return out;
}

/**
 * Stable replacer for JSON.stringify: orders keys alphabetically. This makes
 * serialized payloads deterministic.
 * @param {string} _key
 * @param {unknown} value
 * @returns {unknown}
 */
function replacer(_key, value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    // Reorder keys. Sort plain objects; don't touch arrays or class instances.
    if (Object.getPrototypeOf(value) === Object.prototype || value.constructor === Object) {
      const sorted = {};
      for (const k of Object.keys(value).sort()) sorted[k] = value[k];
      return sorted;
    }
  }
  return value;
}
