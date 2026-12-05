/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Plain data model for one inspected Bluetooth device. The browser objects are
// copied into this shape first, so the rules here are pure and tested.

import { characteristicName, serviceName } from "./bt-names.js";
import { decodeManufacturerData } from "./bytes.js";
import { normaliseUuid } from "./uuid.js";

/** @type {ReadonlyArray<readonly [string, string]>} */
export const PROPERTY_LABELS = Object.freeze([
  ["read", "Read"],
  ["write", "Write"],
  ["writeWithoutResponse", "Write without response"],
  ["notify", "Notify"],
  ["indicate", "Indicate"],
  ["broadcast", "Broadcast"],
  ["authenticatedSignedWrites", "Signed writes"],
  ["reliableWrite", "Reliable writes"],
  ["writableAuxiliaries", "Writable auxiliaries"],
]);

/**
 * The property flags that are true, as keys in PROPERTY_LABELS order.
 * @param {Record<string, unknown> | null | undefined} props
 * @returns {string[]}
 */
export function propertyKeys(props) {
  if (!props) return [];
  return PROPERTY_LABELS.map(([key]) => key).filter((key) => props[key] === true);
}

/**
 * @param {string[]} keys
 * @returns {string[]} human labels
 */
export function describeProperties(keys) {
  return keys.map((key) => PROPERTY_LABELS.find(([k]) => k === key)?.[1] ?? key);
}

/**
 * @param {number | null} level
 * @returns {'unknown' | 'good' | 'low' | 'critical'}
 */
export function batteryTone(level) {
  if (level === null) return "unknown";
  if (level >= 50) return "good";
  if (level >= 20) return "low";
  return "critical";
}

/**
 * @typedef {object} ServiceRow
 * @property {string} uuid canonical 128-bit UUID
 * @property {string} shortUuid display form, e.g. 0x180F
 * @property {string | null} name
 * @property {{ uuid: string, shortUuid: string, name: string | null, props: string[], error: string | null }[]} characteristics
 * @property {string | null} error
 */

/**
 * @param {string | number} uuid
 * @returns {{ uuid: string, shortUuid: string, name: string | null }}
 */
export function describeUuid(uuid) {
  const n = normaliseUuid(uuid);
  return {
    uuid: n.uuid,
    shortUuid: n.short && n.bits !== 128 ? `0x${n.short.toUpperCase()}` : n.uuid,
    name: serviceName(n.uuid),
  };
}

/**
 * Totals for the counters and the summary line.
 * @param {ServiceRow[]} services
 */
export function countServices(services) {
  let characteristics = 0;
  let readable = 0;
  let errors = 0;
  for (const s of services) {
    if (s.error) errors++;
    for (const c of s.characteristics) {
      characteristics++;
      if (c.props.includes("read")) readable++;
      if (c.error) errors++;
    }
  }
  return { services: services.length, characteristics, readable, errors };
}

/** @typedef {ReturnType<typeof summariseAdvertisement>} AdvertisementSummary */

/**
 * Advertisement contents as captured by watchAdvertisements().
 * @param {{ uuids: string[], manufacturer: Iterable<[number, Uint8Array]>, txPower: number | null, appearance: number | null, name: string | null }} raw
 */
export function summariseAdvertisement(raw) {
  /** @type {{ uuid: string, shortUuid: string, name: string | null }[]} */
  const services = [];
  for (const u of raw.uuids) {
    try {
      services.push(describeUuid(u));
    } catch {
      // A malformed UUID from the device is skipped, not fatal.
    }
  }
  return {
    name: raw.name,
    services,
    manufacturer: decodeManufacturerData(raw.manufacturer),
    txPower: raw.txPower,
    appearance: raw.appearance,
  };
}

/**
 * Builds one service row from a characteristic list. Used by the live
 * inspection and by the sample data, so both render the same way.
 * @param {string | number} uuid
 * @param {{ uuid: string | number, props: string[], error?: string | null }[]} characteristics
 * @param {string | null} [error]
 * @returns {ServiceRow}
 */
export function serviceRow(uuid, characteristics, error = null) {
  const d = describeUuid(uuid);
  return {
    uuid: d.uuid,
    shortUuid: d.shortUuid,
    name: d.name,
    characteristics: characteristics.map((c) => {
      const cd = describeUuid(c.uuid);
      return {
        uuid: cd.uuid,
        shortUuid: cd.shortUuid,
        name: characteristicName(cd.uuid),
        props: c.props,
        error: c.error ?? null,
      };
    }),
    error,
  };
}

/** @param {string | null | undefined} name */
export function displayName(name) {
  return name && name.trim() ? name : "No name shared by the device";
}
