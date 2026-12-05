/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Byte helpers for values read from devices (DataView, Uint8Array).

import { companyName } from "./bt-names.js";

/**
 * @param {Uint8Array} bytes
 * @param {string} [sep]
 */
export function toHex(bytes, sep = " ") {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(sep);
}

/** Copies the bytes a DataView covers. @param {DataView} view */
export function viewToBytes(view) {
  return new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice();
}

/** @param {Uint8Array} bytes */
export function decodeText(bytes) {
  return new TextDecoder("utf-8").decode(bytes).replace(/\0/g, "").trim();
}

/**
 * Battery Level characteristic: one byte, 0 to 100 percent.
 * @param {Uint8Array} bytes
 * @returns {number | null}
 */
export function parseBatteryLevel(bytes) {
  if (bytes.length < 1) return null;
  return bytes[0] <= 100 ? bytes[0] : null;
}

/**
 * Turns manufacturer-specific data (company ID to payload) into plain rows.
 * Payloads are cut at 64 bytes for display.
 * @param {Iterable<[number, Uint8Array]>} entries
 * @returns {{ companyId: number, companyHex: string, company: string | null, payloadHex: string, payloadLength: number, truncated: boolean }[]}
 */
export function decodeManufacturerData(entries) {
  return Array.from(entries, ([companyId, bytes]) => ({
    companyId,
    companyHex: `0x${companyId.toString(16).toUpperCase().padStart(4, "0")}`,
    company: companyName(companyId),
    payloadHex: toHex(bytes.slice(0, 64)),
    payloadLength: bytes.length,
    truncated: bytes.length > 64,
  })).sort((a, b) => a.companyId - b.companyId);
}
