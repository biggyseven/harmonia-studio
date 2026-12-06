// src/core/units.js
// Harmonia Studio — units and currency helpers.
//
// Design contract (see docs/ARCHITECTURE.md):
//   * Internal storage unit is always the METER, as a plain JS number.
//   * The interface may display centimeters or meters, and accept either.
//   * Currency is FCFA by default for the Cameroon market; ISO 4217 codes only.
//
// Everything here is pure and dependency-free so it can run in Node and the browser.

export const SUPPORTED_LENGTH_UNITS = Object.freeze(['m', 'cm']);
export const SUPPORTED_CURRENCIES = Object.freeze(['FCFA']);

// Conversion factor TO meters for each display unit.
const TO_METERS = Object.freeze({ m: 1, cm: 0.01 });

/**
 * Convert a length value expressed in `fromUnit` into meters.
 * @param {number} value
 * @param {'m'|'cm'} fromUnit
 * @returns {number} meters
 */
export function toMeters(value, fromUnit = 'm') {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError('toMeters: value must be a finite number');
  }
  const factor = TO_METERS[fromUnit];
  if (factor === undefined) {
    throw new RangeError(`toMeters: unsupported unit "${fromUnit}"`);
  }
  return value * factor;
}

/**
 * Convert a length in meters into `toUnit`.
 * @param {number} meters
 * @param {'m'|'cm'} toUnit
 * @returns {number}
 */
export function fromMeters(meters, toUnit = 'm') {
  if (typeof meters !== 'number' || !Number.isFinite(meters)) {
    throw new TypeError('fromMeters: meters must be a finite number');
  }
  const factor = TO_METERS[toUnit];
  if (factor === undefined) {
    throw new RangeError(`fromMeters: unsupported unit "${toUnit}"`);
  }
  return meters / factor;
}

/**
 * Format a length in meters for display in the chosen unit.
 * Uses French locale conventions (comma decimal separator) which matches the
 * existing UI language. cm is rounded to the nearest whole centimeter; m keeps
 * two decimals.
 * @param {number} meters
 * @param {'m'|'cm'} unit
 * @returns {string}
 */
export function formatLength(meters, unit = 'm') {
  const v = fromMeters(meters, unit);
  if (unit === 'cm') return `${Math.round(v)} cm`;
  return `${v.toFixed(2).replace('.', ',')} m`;
}

/**
 * Format a length in meters using a short notation suitable for dimension lines.
 * @param {number} meters
 * @returns {string} e.g. "5,00"
 */
export function formatDimensionValue(meters) {
  return fromMeters(meters, 'm').toFixed(2).replace('.', ',');
}

/**
 * Round a length in meters to the nearest centimeter. Useful to avoid
 * floating-point drift when serializing layouts.
 * @param {number} meters
 * @returns {number}
 */
export function roundToCm(meters) {
  return Math.round(toMeters(meters, 'm') * 100) / 100;
}

/**
 * Clamp a length to a reasonable, finite, strictly positive range.
 * Rooms and furniture should never be zero or negative in the product.
 * @param {number} meters
 * @param {number} [min=0.01]
 * @param {number} [max=1000]
 * @returns {number}
 */
export function clampLength(meters, min = 0.01, max = 1000) {
  if (typeof meters !== 'number' || !Number.isFinite(meters)) return min;
  return Math.min(max, Math.max(min, meters));
}

/**
 * Format a monetary amount in the requested currency.
 * Currently only FCFA is supported. FCFA has no subunit, so we round to the
 * nearest whole.
 * @param {number} amount
 * @param {string} [currency]
 * @returns {string}
 */
export function formatMoney(amount, currency = 'FCFA') {
  if (!SUPPORTED_CURRENCIES.includes(currency)) {
    throw new RangeError(`formatMoney: unsupported currency "${currency}"`);
  }
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    throw new TypeError('formatMoney: amount must be a finite number');
  }
  const rounded = Math.round(amount);
  // Use the French locale for digit grouping, then normalize the non-breaking
  // spaces (U+202F narrow no-break, U+00A0 no-break) to regular ASCII spaces so
  // the output is unambiguous in HTML and tests.
  const grouped = rounded.toLocaleString('fr-FR').replace(/[\u00a0\u202f]/g, ' ');
  return `${grouped} ${currency}`;
}
