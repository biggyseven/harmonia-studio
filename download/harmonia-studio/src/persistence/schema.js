// src/persistence/schema.js
// Harmonia Studio — versioned schema for persisted projects.
//
// The on-disk / on-wire format is a versioned envelope:
//
//   {
//     "v": 2,
//     "kind": "harmonia.project",
//     "project": { ...domain-shaped project... },
//     "savedAt": "2026-12-05T..."
//   }
//
// Version history:
//   v1 — the existing prototype localStorage format under
//        `harmonia.projects.v1`, a flat array of lightweight project objects
//        with `layout` arrays of {id,name,cls,x,y} in percentages. We MIGRATE
//        from this format; we never read it as-is.
//   v2 — the new domain-shaped project (this engine). Stored as the envelope
//        above. Internally everything is meters.
//
// Future versions add migrations in migrate.js. The envelope's `v` is the
// SOURCE version; `migrate` upgrades to the current target. The current
// target is LATEST_VERSION.
//
// The serializer (serialize.js) handles JSON serialization with deterministic
// ordering (so diffs are meaningful) and rejects malformed payloads.

export const KIND_PROJECT = 'harmonia.project';
export const LATEST_VERSION = 2;

export const SUPPORTED_VERSIONS = Object.freeze([1, 2]);

/**
 * Check the envelope shape. Returns an error message or null.
 * @param {unknown} raw
 * @returns {string|null}
 */
export function checkEnvelope(raw) {
  if (!raw || typeof raw !== 'object') return 'payload must be an object';
  const env = /** @type {any} */ (raw);
  if (typeof env.v !== 'number' || !SUPPORTED_VERSIONS.includes(env.v)) {
    return `unsupported or missing version "v" (got ${String(env.v)})`;
  }
  if (env.kind && env.kind !== KIND_PROJECT) {
    return `unsupported kind "${env.kind}" (expected "${KIND_PROJECT}")`;
  }
  if (!env.project || typeof env.project !== 'object') {
    return 'envelope.project must be an object';
  }
  return null;
}
