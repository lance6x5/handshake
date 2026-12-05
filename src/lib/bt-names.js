/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Names for 16-bit Bluetooth assigned numbers. The tables live in
// src/data/bluetooth-numbers.js, converted from the Bluetooth SIG public list.

import { SERVICE_NAMES, CHARACTERISTIC_NAMES, COMPANY_NAMES } from "../data/bluetooth-numbers.js";
import { normaliseUuid } from "./uuid.js";

export const ASSIGNED_NUMBERS_SOURCE =
  "Bluetooth SIG assigned numbers, public list (bitbucket.org/bluetooth-SIG/public), retrieved 2026-12-04";

/**
 * Standard services this app asks the browser to allow when connecting.
 * Names come from SERVICE_NAMES, so they can be checked against the list.
 * @type {readonly number[]}
 */
export const COMMON_SERVICE_IDS = Object.freeze([
  0x1800, 0x1801, 0x1802, 0x1803, 0x1804, 0x1805, 0x1808, 0x1809, 0x180a, 0x180d, 0x180f, 0x1810, 0x1816,
  0x1818, 0x181a, 0x1822, 0x1826,
]);

/**
 * @param {Readonly<Record<string, string>>} table
 * @param {string | number} uuid
 * @returns {string | null}
 */
function lookup(table, uuid) {
  let n;
  try {
    n = normaliseUuid(uuid);
  } catch {
    return null;
  }
  if (!n.short || n.short.length !== 4) return null;
  return table[n.short.toUpperCase()] ?? null;
}

/** @param {string | number} uuid */
export function serviceName(uuid) {
  return lookup(SERVICE_NAMES, uuid);
}

/** @param {string | number} uuid */
export function characteristicName(uuid) {
  return lookup(CHARACTERISTIC_NAMES, uuid);
}

/** @param {number} companyId */
export function companyName(companyId) {
  if (!Number.isInteger(companyId) || companyId < 0 || companyId > 0xffff) return null;
  return COMPANY_NAMES[companyId.toString(16).toUpperCase().padStart(4, "0")] ?? null;
}
