/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Web Serial adapter (optional). Lists port information only: the page never
// opens the port.

import { formatVidPid } from "./lib/usb-format.js";

/** @returns {boolean} */
export function serialSupported() {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

/** @returns {any} */
function api() {
  return /** @type {any} */ (navigator).serial;
}

/** Must be called from a click or key press. */
export function requestSerialPort() {
  return api().requestPort();
}

/** Ports this site was already allowed to use. */
export function grantedSerialPorts() {
  return api().getPorts();
}

/**
 * @param {any} port
 * @returns {{ vidPid: string | null, vendorId: number | null, productId: number | null, note: string }}
 */
export function describePort(port) {
  const info = typeof port.getInfo === "function" ? port.getInfo() : {};
  const vendorId = typeof info.usbVendorId === "number" ? info.usbVendorId : null;
  const productId = typeof info.usbProductId === "number" ? info.usbProductId : null;
  if (vendorId === null || productId === null) {
    return { vidPid: null, vendorId, productId, note: "This port doesn't report USB IDs. It may be built into the computer." };
  }
  return { vidPid: formatVidPid(vendorId, productId), vendorId, productId, note: "USB serial port." };
}
