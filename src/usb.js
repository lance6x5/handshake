/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// WebUSB adapter. The chooser lists every USB device the user can pick; the
// page sees only the one they select. Descriptors are read without opening it.

import { classLabel, formatUsbVersion, formatVidPid, formatUsbId } from "./lib/usb-format.js";

/** @returns {boolean} */
export function usbSupported() {
  return typeof navigator !== "undefined" && "usb" in navigator;
}

/** @returns {any} */
function api() {
  return /** @type {any} */ (navigator).usb;
}

/** Must be called from a click or key press. */
export function requestUsbDevice() {
  // An empty filter list asks the chooser to show every device.
  return api().requestDevice({ filters: [] });
}

/** Devices this site was already allowed to use. */
export function pairedUsbDevices() {
  return api().getDevices();
}

/**
 * @typedef {object} UsbSnapshot
 * @property {number} vendorId
 * @property {number} productId
 * @property {string} vidPid
 * @property {string} vendorHex
 * @property {string} productHex
 * @property {{ code: number, label: string }} deviceClass
 * @property {number} deviceSubclass
 * @property {number} deviceProtocol
 * @property {string} usbVersion
 * @property {string} deviceVersion
 * @property {string | null} manufacturerName
 * @property {string | null} productName
 * @property {string | null} serialNumber
 * @property {boolean} opened
 * @property {UsbConfiguration[]} configurations
 */
/**
 * @typedef {object} UsbConfiguration
 * @property {number} value
 * @property {string | null} name
 * @property {{ number: number, alternates: { setting: number, class: { code: number, label: string }, subclass: number, protocol: number, name: string | null, endpoints: { number: number, direction: string, type: string, packetSize: number }[] }[] }[]} interfaces
 */

/**
 * Plain copy of a USBDevice, safe to keep and to export.
 * @param {any} device
 * @returns {UsbSnapshot}
 */
export function snapshotUsb(device) {
  /** @type {UsbConfiguration[]} */
  const configurations = (device.configurations ?? []).map((/** @type {any} */ c) => ({
    value: c.configurationValue,
    name: c.configurationName ?? null,
    interfaces: (c.interfaces ?? []).map((/** @type {any} */ i) => ({
      number: i.interfaceNumber,
      alternates: (i.alternates ?? []).map((/** @type {any} */ a) => ({
        setting: a.alternateSetting,
        class: { code: a.interfaceClass, label: classLabel(a.interfaceClass) },
        subclass: a.interfaceSubclass,
        protocol: a.interfaceProtocol,
        name: a.interfaceName ?? null,
        endpoints: (a.endpoints ?? []).map((/** @type {any} */ e) => ({
          number: e.endpointNumber,
          direction: e.direction,
          type: e.type,
          packetSize: e.packetSize,
        })),
      })),
    })),
  }));
  return {
    vendorId: device.vendorId,
    productId: device.productId,
    vidPid: formatVidPid(device.vendorId, device.productId),
    vendorHex: formatUsbId(device.vendorId),
    productHex: formatUsbId(device.productId),
    deviceClass: { code: device.deviceClass, label: classLabel(device.deviceClass) },
    deviceSubclass: device.deviceSubclass,
    deviceProtocol: device.deviceProtocol,
    usbVersion: formatUsbVersion(device.usbVersionMajor, device.usbVersionMinor, device.usbVersionSubminor),
    deviceVersion: formatUsbVersion(device.deviceVersionMajor, device.deviceVersionMinor, device.deviceVersionSubminor),
    manufacturerName: device.manufacturerName || null,
    productName: device.productName || null,
    serialNumber: device.serialNumber || null,
    opened: Boolean(device.opened),
    configurations,
  };
}
