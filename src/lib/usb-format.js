/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Formatting for USB identifiers, class codes and version numbers.
// Class names follow the USB-IF Class Code list (base class codes).

/** @type {Readonly<Record<number, string>>} */
export const USB_BASE_CLASSES = Object.freeze({
  0x00: "Per interface (see each interface)",
  0x01: "Audio",
  0x02: "Communications (CDC control)",
  0x03: "Human interface (HID)",
  0x05: "Physical interface",
  0x06: "Image",
  0x07: "Printer",
  0x08: "Mass storage",
  0x09: "Hub",
  0x0a: "CDC data",
  0x0b: "Smart card",
  0x0d: "Content security",
  0x0e: "Video",
  0x0f: "Personal healthcare",
  0x10: "Audio and video",
  0x11: "Billboard",
  0x12: "USB Type-C bridge",
  0x3c: "I3C",
  0xdc: "Diagnostic",
  0xe0: "Wireless controller",
  0xef: "Miscellaneous",
  0xfe: "Application specific",
  0xff: "Vendor specific",
});

/** @param {unknown} v @param {number} max */
function isByte(v, max) {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;
}

/**
 * 16-bit USB ID as shown in lsusb-style tools: 0x046D.
 * @param {number} value
 */
export function formatUsbId(value) {
  if (!isByte(value, 0xffff)) throw new RangeError(`USB ID out of range: ${value}`);
  return `0x${value.toString(16).toUpperCase().padStart(4, "0")}`;
}

/**
 * Vendor and product as one string: 046D:C52B.
 * @param {number} vendorId @param {number} productId
 */
export function formatVidPid(vendorId, productId) {
  if (!isByte(vendorId, 0xffff) || !isByte(productId, 0xffff)) throw new RangeError("USB ID out of range");
  return `${vendorId.toString(16).toUpperCase().padStart(4, "0")}:${productId.toString(16).toUpperCase().padStart(4, "0")}`;
}

/**
 * @param {number} code
 * @returns {string}
 */
export function classLabel(code) {
  if (!isByte(code, 0xff)) return "Unknown";
  return USB_BASE_CLASSES[code] ?? "Reserved";
}

/**
 * @param {number} code
 * @returns {string} e.g. "0x03 · Human interface (HID)"
 */
export function formatClass(code) {
  const hex = isByte(code, 0xff) ? `0x${code.toString(16).toUpperCase().padStart(2, "0")}` : "?";
  return `${hex} · ${classLabel(code)}`;
}

/**
 * USB release numbers (for example USB 2.0 or device release 1.10).
 * @param {number} major @param {number} minor @param {number} [sub]
 */
export function formatUsbVersion(major, minor, sub = 0) {
  return sub > 0 ? `${major}.${minor}.${sub}` : `${major}.${minor}`;
}

/** @param {string} direction */
export function directionLabel(direction) {
  return direction === "in" ? "IN (device to computer)" : "OUT (computer to device)";
}
