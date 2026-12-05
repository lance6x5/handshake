/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Bluetooth UUIDs come in three sizes: 16, 32 and 128 bits. The 16 and 32-bit
// forms are shorthand for a 128-bit value on the Bluetooth base UUID, so every
// accepted form is normalised to one canonical lowercase 128-bit string.

export const BASE_SUFFIX = "-0000-1000-8000-00805f9b34fb";

/**
 * @typedef {object} NormalisedUuid
 * @property {string} uuid canonical lowercase 128-bit form
 * @property {16 | 32 | 128} bits size of the shortest form that describes this UUID
 * @property {string | null} short 4 or 8 hex digits when the UUID is on the Bluetooth base, else null
 */

/**
 * @param {string} value8 eight lowercase hex digits
 * @returns {NormalisedUuid}
 */
function fromValue32(value8) {
  const uuid = value8 + BASE_SUFFIX;
  if (value8.startsWith("0000")) return { uuid, bits: 16, short: value8.slice(4) };
  return { uuid, bits: 32, short: value8 };
}

/**
 * Accepts a number (16-bit), "0x180F", "180f", "0000180f",
 * "0000180f-0000-1000-8000-00805f9b34fb" or the same without dashes.
 * @param {string | number} input
 * @returns {NormalisedUuid}
 */
export function normaliseUuid(input) {
  if (typeof input === "number") {
    if (!Number.isInteger(input) || input < 0 || input > 0xffff) {
      throw new RangeError(`16-bit UUID out of range: ${input}`);
    }
    return fromValue32(input.toString(16).padStart(8, "0"));
  }
  const s = String(input).trim().toLowerCase().replace(/^0x/, "");
  if (/^[0-9a-f]{4}$/.test(s)) return fromValue32("0000" + s);
  if (/^[0-9a-f]{8}$/.test(s)) return fromValue32(s);
  if (/^[0-9a-f]{32}$/.test(s)) {
    return normaliseUuid(`${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`);
  }
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s)) {
    if (s.endsWith(BASE_SUFFIX)) return fromValue32(s.slice(0, 8));
    return { uuid: s, bits: 128, short: null };
  }
  throw new TypeError(`Not a Bluetooth UUID: ${input}`);
}

/** @param {unknown} input */
export function isBluetoothUuid(input) {
  try {
    normaliseUuid(/** @type {string | number} */ (input));
    return true;
  } catch {
    return false;
  }
}

/**
 * Human form for display: 0x180F for 16-bit values, 0x0000180F-style for 32-bit,
 * and the full UUID for 128-bit values.
 * @param {string | number} input
 */
export function displayUuid(input) {
  const n = normaliseUuid(input);
  if (n.short && n.bits !== 128) return `0x${n.short.toUpperCase()}`;
  return n.uuid;
}

/**
 * Splits a user-typed list (commas, spaces or semicolons) into canonical UUIDs.
 * Duplicates are dropped; anything that doesn't parse is returned in `invalid`.
 * @param {string} text
 * @returns {{ uuids: string[], invalid: string[] }}
 */
export function parseUuidList(text) {
  /** @type {string[]} */
  const uuids = [];
  /** @type {string[]} */
  const invalid = [];
  for (const part of text.split(/[\s,;]+/).filter(Boolean)) {
    try {
      const { uuid } = normaliseUuid(part);
      if (!uuids.includes(uuid)) uuids.push(uuid);
    } catch {
      invalid.push(part);
    }
  }
  return { uuids, invalid };
}
