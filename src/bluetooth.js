/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Web Bluetooth adapter. Everything here runs from a user gesture (the app's
// buttons). The page only ever sees the device the person picks in the chooser.

import { COMMON_SERVICE_IDS } from "./lib/bt-names.js";
import { parseBatteryLevel, viewToBytes, decodeText } from "./lib/bytes.js";
import { describeError, inputError } from "./lib/errors.js";
import { propertyKeys, serviceRow, summariseAdvertisement } from "./lib/bt-model.js";
import { normaliseUuid } from "./lib/uuid.js";

/**
 * @typedef {import("./lib/bt-model.js").ServiceRow} ServiceRow
 * @typedef {object} InfoField
 * @property {string | null} value
 * @property {string | null} note
 * @typedef {object} BtSnapshot
 * @property {string} id
 * @property {string | null} name
 * @property {boolean} isSample
 * @property {ReturnType<typeof summariseAdvertisement> | null} advertised
 * @property {{ manufacturer: InfoField, model: InfoField, firmware: InfoField, serial: InfoField } | null} info
 * @property {{ level: number | null, note: string | null } | null} battery
 * @property {ServiceRow[] | null} services null until the device has been read
 * @property {string | null} readError
 */

export const DEVICE_INFO_SERVICE = 0x180a;
export const BATTERY_SERVICE = 0x180f;
export const BATTERY_LEVEL = 0x2a19;

/** @returns {boolean} */
export function bluetoothSupported() {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

/** @returns {any} */
function api() {
  return /** @type {any} */ (navigator).bluetooth;
}

/**
 * Opens the browser's chooser. Must be called from a click or key press.
 * @param {{ mode: 'all' | 'filter', extra: string[] }} opts extra service UUIDs, already canonical
 * @returns {Promise<any>} a BluetoothDevice
 */
export async function requestBluetoothDevice({ mode, extra }) {
  const common = COMMON_SERVICE_IDS.map((id) => normaliseUuid(id).uuid);
  const optionalServices = [...new Set([...common, ...extra])];
  if (mode === "filter") {
    if (extra.length === 0) {
      throw inputError("To show only some devices, add at least one service UUID. Or choose All nearby devices.");
    }
    // One filter per service: a device matches if it offers any of them.
    const filters = extra.map((uuid) => ({ services: [uuid] }));
    return api().requestDevice({ filters, optionalServices });
  }
  return api().requestDevice({ acceptAllDevices: true, optionalServices });
}

/**
 * The first snapshot, straight after choosing: name and id only.
 * @param {any} device
 * @returns {BtSnapshot}
 */
export function basicSnapshot(device) {
  return {
    id: String(device.id ?? ""),
    name: device.name ?? null,
    isSample: false,
    advertised: null,
    info: null,
    battery: null,
    services: null,
    readError: null,
  };
}

/**
 * Reads one characteristic. Errors are returned, not thrown, so one blocked
 * value doesn't stop the rest of the inspection.
 * @param {any} server
 * @param {number} serviceId
 * @param {number} charId
 * @returns {Promise<{ bytes: Uint8Array | null, note: string | null }>}
 */
async function readValue(server, serviceId, charId) {
  try {
    const service = await server.getPrimaryService(normaliseUuid(serviceId).uuid);
    const ch = await service.getCharacteristic(normaliseUuid(charId).uuid);
    if (!ch.properties.read) return { bytes: null, note: "This value can't be read." };
    return { bytes: viewToBytes(await ch.readValue()), note: null };
  } catch (err) {
    const d = describeError(err);
    return { bytes: null, note: `${d.title}: ${d.message}` };
  }
}

/**
 * Connects, lists every service and characteristic the browser allows, and reads
 * Device Information and Battery Level where permitted.
 * @param {any} device
 * @param {(step: 'connected' | 'discovering') => void} onStep
 * @returns {Promise<Omit<BtSnapshot, 'id' | 'name' | 'isSample' | 'advertised'>>}
 */
export async function inspectDevice(device, onStep) {
  const server = await device.gatt.connect();
  onStep("connected");
  onStep("discovering");

  /** @type {ServiceRow[]} */
  const services = [];
  /** @type {any[]} */
  let primaries = [];
  let readError = null;
  try {
    primaries = await server.getPrimaryServices();
  } catch (err) {
    readError = describeError(err).message;
  }
  for (const service of primaries) {
    try {
      const chars = await service.getCharacteristics();
      services.push(
        serviceRow(
          service.uuid,
          chars.map((/** @type {any} */ c) => ({ uuid: c.uuid, props: propertyKeys(c.properties) })),
        ),
      );
    } catch (err) {
      services.push(serviceRow(service.uuid, [], describeError(err).message));
    }
  }

  /** @param {number} charId */
  const infoRead = async (charId) => {
    const r = await readValue(server, DEVICE_INFO_SERVICE, charId);
    return {
      value: r.bytes ? decodeText(r.bytes) || null : null,
      note: r.note,
    };
  };
  const info = {
    manufacturer: await infoRead(0x2a29),
    model: await infoRead(0x2a24),
    firmware: await infoRead(0x2a26),
    serial: await infoRead(0x2a25),
  };

  const batteryRead = await readValue(server, BATTERY_SERVICE, BATTERY_LEVEL);
  const battery = {
    level: batteryRead.bytes ? parseBatteryLevel(batteryRead.bytes) : null,
    note: batteryRead.note,
  };

  return { info, battery, services, readError };
}

/** @param {any} device */
export function disconnectDevice(device) {
  try {
    device.gatt?.disconnect();
  } catch {
    // Already disconnected; nothing to do.
  }
}

/**
 * Listens for advertisements for a few seconds. Browsers that don't expose
 * them throw, and the message says so.
 * @param {any} device
 * @param {number} ms
 * @returns {Promise<import("./lib/bt-model.js").AdvertisementSummary>}
 */
export function watchAdvertisements(device, ms) {
  if (typeof device.watchAdvertisements !== "function") {
    return Promise.reject(
      inputError("This browser doesn't expose advertisements for devices. The name and connection details still work."),
    );
  }
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    /** @type {{ uuids: string[], manufacturer: Map<number, Uint8Array>, txPower: number | null, appearance: number | null, name: string | null }} */
    const seen = { uuids: [], manufacturer: new Map(), txPower: null, appearance: null, name: null };
    /** @param {any} e */
    const onAdvert = (e) => {
      for (const u of e.uuids ?? []) if (!seen.uuids.includes(u)) seen.uuids.push(u);
      for (const [id, view] of e.manufacturerData ?? []) seen.manufacturer.set(id, viewToBytes(view));
      seen.txPower = typeof e.txPower === "number" ? e.txPower : seen.txPower;
      seen.appearance = typeof e.appearance === "number" ? e.appearance : seen.appearance;
      seen.name = e.name ?? seen.name;
    };
    device.addEventListener("advertisementreceived", onAdvert);
    device
      .watchAdvertisements({ signal: controller.signal })
      .then(() => {
        setTimeout(() => {
          device.removeEventListener("advertisementreceived", onAdvert);
          controller.abort();
          resolve(summariseAdvertisement({ ...seen, uuids: seen.uuids }));
        }, ms);
      })
      .catch((/** @type {unknown} */ err) => {
        device.removeEventListener("advertisementreceived", onAdvert);
        reject(err);
      });
  });
}

