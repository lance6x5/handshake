/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// App controller: wires the page to the device adapters, the state machines and
// the session log. Everything stays on this device.

import { APP_NAME, APP_VERSION } from "./version.js";
import { capabilityMatrix, detectBrowser } from "./lib/capabilities.js";
import { canTransition, tryTransition, transition } from "./lib/connection.js";
import { describeError, inputError } from "./lib/errors.js";
import { appendEntry, buildExport, createEntry, exportFilename, nextSeq, parseStoredEntries, toPlain } from "./lib/session-log.js";
import { parseStoredTheme, resolveTheme, toggledTheme, THEME_KEY } from "./lib/theme.js";
import { celebrate, chime, prefersReducedMotion } from "./lib/motion.js";
import { countServices } from "./lib/bt-model.js";
import { parseUuidList } from "./lib/uuid.js";
import { formatVidPid } from "./lib/usb-format.js";
import * as bt from "./bluetooth.js";
import * as usb from "./usb.js";
import * as serial from "./serial.js";
import { sampleBluetoothSnapshot } from "./sample.js";
import {
  renderSupportStrip,
  renderSupportDetail,
  renderBtCard,
  renderUsbCard,
  renderSerialCard,
  renderPairedList,
  renderLog,
} from "./render.js";

/**
 * @typedef {import("./lib/session-log.js").LogEntry} LogEntry
 * @typedef {import("./lib/session-log.js").LogKind} LogKind
 * @typedef {import("./lib/connection.js").BtState} BtState
 * @typedef {import("./bluetooth.js").BtSnapshot} BtSnapshot
 * @typedef {import("./usb.js").UsbSnapshot} UsbSnapshot
 */

const LOG_KEY = "handshake.log.v1";
const SOUND_KEY = "handshake.sound";
const TABS = /** @type {const} */ (["bluetooth", "usb", "serial", "log", "support"]);
/** @typedef {(typeof TABS)[number]} TabName */

/** @param {string} key */
function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** @param {string} key @param {string} value */
function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** @param {string} id @returns {HTMLElement} */
function $(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}

/** @param {string} id @returns {HTMLInputElement} */
function $input(id) {
  return /** @type {HTMLInputElement} */ ($(id));
}

/** @param {string} id @param {boolean} disabled */
function setDisabled(id, disabled) {
  const el = /** @type {HTMLButtonElement} */ ($(id));
  el.disabled = disabled;
}

/**
 * @param {string} id
 * @param {string} text
 * @param {'info' | 'warn' | 'ok'} [tone]
 */
function setStatus(id, text, tone = "info") {
  const el = $(id);
  el.textContent = text;
  el.dataset.tone = tone;
}

const browserNames = /** @type {Record<string, string>} */ ({
  chrome: "Chrome",
  edge: "Microsoft Edge",
  opera: "Opera",
  safari: "Safari",
  firefox: "Firefox",
  other: "this browser",
});
const osNames = /** @type {Record<string, string>} */ ({
  windows: "Windows",
  mac: "macOS",
  linux: "Linux",
  chromeos: "Chrome OS",
  android: "Android",
  ios: "iOS",
  other: "unknown system",
});

const env = {
  secureContext: window.isSecureContext,
  userAgent: navigator.userAgent,
  apis: {
    bluetooth: bt.bluetoothSupported(),
    usb: usb.usbSupported(),
    serial: serial.serialSupported(),
  },
};
const matrix = capabilityMatrix(env);
const browser = detectBrowser(navigator.userAgent);
const browserLabel = `${browserNames[browser.family]} on ${osNames[browser.os]}`;

/** @type {LogEntry[]} */
let entries = parseStoredEntries(readStorage(LOG_KEY));
let sound = readStorage(SOUND_KEY) === "on";
let themeStored = parseStoredTheme(readStorage(THEME_KEY));
const darkQuery = matchMedia("(prefers-color-scheme: dark)");
/** @type {Set<string>} */
const milestones = new Set();

/** @type {{ machine: BtState, device: any, snapshot: BtSnapshot | null }} */
const btState = { machine: "idle", device: null, snapshot: null };
/** @type {{ snapshot: UsbSnapshot | null, devices: any[] }} */
const usbState = { snapshot: null, devices: [] };

/* ---------- session log ---------- */

/**
 * @param {LogKind} kind
 * @param {string} message
 * @param {unknown} [data]
 */
function log(kind, message, data) {
  const entry = createEntry(nextSeq(entries), kind, message, data === undefined ? undefined : toPlain(data), new Date().toISOString());
  entries = appendEntry(entries, entry);
  writeStorage(LOG_KEY, JSON.stringify(entries));
  if (activeTab === "log") renderLogPanel();
}

function renderLogPanel() {
  renderLog($("log-list"), entries);
  $("log-empty").hidden = entries.length > 0;
  $("log-count").textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;
}

/** @returns {any} the export object (see buildExport) */
function currentExport() {
  return buildExport({
    entries,
    appName: APP_NAME,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    environment: {
      browser: browserNames[browser.family],
      os: osNames[browser.os],
      secureContext: window.isSecureContext,
      technologies: {
        bluetooth: matrix.technologies.bluetooth.status,
        usb: matrix.technologies.usb.status,
        serial: matrix.technologies.serial.status,
      },
    },
  });
}

function exportLog() {
  const exported = currentExport();
  const blob = new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = exportFilename(exported.exportedAt);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  const debug = /** @type {any} */ (window).__handshakeDebug;
  if (debug) debug.lastExport = exported;
  log("export", `Exported ${entries.length} log ${entries.length === 1 ? "entry" : "entries"} as a JSON file.`);
  setStatus("log-status", "Saved as a JSON file on this computer. Nothing was uploaded.", "ok");
}

let clearArmed = false;
function clearLog() {
  if (!clearArmed) {
    clearArmed = true;
    $("log-clear").textContent = "Press again to clear";
    setStatus("log-status", "Press the button again to delete every entry on this computer.", "warn");
    setTimeout(() => {
      clearArmed = false;
      $("log-clear").textContent = "Clear log";
    }, 4000);
    return;
  }
  clearArmed = false;
  entries = [];
  writeStorage(LOG_KEY, "[]");
  $("log-clear").textContent = "Clear log";
  renderLogPanel();
  setStatus("log-status", "Log cleared.", "ok");
}

/* ---------- messages ---------- */

/**
 * Explains a failure in the panel's status line and writes it to the log.
 * Cancelling the chooser is normal, so it is logged as information.
 * @param {string} statusId
 * @param {unknown} err
 */
function reportError(statusId, err) {
  const d = describeError(err);
  const cancelled = d.name === "NotFoundError" || d.name === "AbortError";
  setStatus(statusId, [d.title + ".", d.message, d.hint].filter(Boolean).join(" "), cancelled ? "info" : "warn");
  log(cancelled ? "info" : "error", `${d.title}: ${d.message}`, { error: d.name || "unknown" });
}

/* ---------- tabs ---------- */

/** @type {TabName} */
let activeTab = "bluetooth";

/** @param {TabName} name @param {{ focus?: boolean }} [opts] */
function selectTab(name, opts = {}) {
  const apply = () => {
    activeTab = name;
    for (const t of TABS) {
      const tab = $(`tab-${t}`);
      tab.setAttribute("aria-selected", String(t === name));
      tab.tabIndex = t === name ? 0 : -1;
      $(`panel-${t}`).hidden = t !== name;
    }
  };
  const doc = /** @type {any} */ (document);
  if (doc.startViewTransition && !prefersReducedMotion()) doc.startViewTransition(apply);
  else apply();
  if (opts.focus) $(`tab-${name}`).focus();
  if (name === "log") renderLogPanel();
}

/** @param {KeyboardEvent} e */
function onTabKey(e) {
  const current = TABS.findIndex((t) => `tab-${t}` === /** @type {HTMLElement} */ (e.target).id);
  if (current < 0) return;
  let next = current;
  if (e.key === "ArrowRight") next = (current + 1) % TABS.length;
  else if (e.key === "ArrowLeft") next = (current - 1 + TABS.length) % TABS.length;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = TABS.length - 1;
  else return;
  e.preventDefault();
  selectTab(TABS[next], { focus: true });
}

/* ---------- theme and sound ---------- */

function applyTheme() {
  const resolved = resolveTheme(themeStored, darkQuery.matches);
  document.documentElement.dataset.theme = resolved;
  $("theme-state").textContent = themeStored ?? "system";
  $("theme-toggle").setAttribute("aria-label", `Colour theme: ${themeStored ?? "system"}. Switch to ${toggledTheme(resolved)}.`);
}

function applySound() {
  $("sound-toggle").setAttribute("aria-pressed", String(sound));
  $("sound-state").textContent = sound ? "on" : "off";
}

/* ---------- Bluetooth ---------- */

/** @param {Event} e */
function onGattDisconnected(e) {
  const device = /** @type {any} */ (e.target);
  if (device !== btState.device || btState.machine === "disconnected") return;
  btState.machine = tryTransition(btState.machine, "DISCONNECTED");
  log("bluetooth", `${device.name ?? "The device"} disconnected.`);
  renderBt();
}

/** Keeps focus on the same action button after the card is redrawn. */
function renderBt() {
  $("bt-empty").hidden = btState.snapshot !== null;
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.action : undefined;
  const dev = btState.device;
  const m = btState.machine;
  renderBtCard($("bt-result"), {
    snapshot: btState.snapshot,
    machine: m,
    canConnect: Boolean(dev) && canTransition(m, "CONNECT"),
    canWatch: Boolean(dev) && m !== "connecting" && m !== "discovering",
    canDisconnect: Boolean(dev) && ["connected", "discovering", "ready"].includes(m),
    on: { connect: connectBluetooth, watch: watchBluetooth, disconnect: disconnectBluetooth },
  });
  if (focused) {
    const again = document.querySelector(`#bt-result [data-action="${focused}"]`);
    if (again instanceof HTMLButtonElement && !again.disabled) again.focus();
  }
}

/** @param {boolean} busy */
function setChooserBusy(busy) {
  $("bt-radar").hidden = !busy;
  setDisabled("bt-choose", busy);
  $("bt-choose").setAttribute("aria-busy", String(busy));
}

async function chooseBluetooth() {
  if (!matrix.technologies.bluetooth.supported) {
    setStatus("bt-status", matrix.technologies.bluetooth.reason, "warn");
    return;
  }
  const modeInput = /** @type {HTMLInputElement | null} */ (document.querySelector('input[name="bt-mode"]:checked'));
  const mode = modeInput?.value === "filter" ? "filter" : "all";
  let extra;
  try {
    const parsed = parseUuidList($input("bt-extra").value);
    if (parsed.invalid.length) {
      throw inputError(`These are not Bluetooth UUIDs: ${parsed.invalid.join(", ")}. Use 4 to 8 hex digits (such as 180D) or a full UUID.`);
    }
    extra = parsed.uuids;
  } catch (err) {
    reportError("bt-status", err);
    return;
  }

  const before = btState.machine;
  btState.machine = tryTransition(before, "CHOOSE");
  setChooserBusy(true);
  setStatus("bt-status", "Choose a device in the browser's window. Cancelling there keeps what you have.");
  renderBt();
  try {
    const device = await bt.requestBluetoothDevice({ mode, extra });
    if (btState.device && btState.device !== device) bt.disconnectDevice(btState.device);
    btState.device = device;
    btState.snapshot = bt.basicSnapshot(device);
    btState.machine = tryTransition(btState.machine, "CHOSEN");
    device.addEventListener("gattserverdisconnected", onGattDisconnected);
    setStatus("bt-status", `Chose ${device.name ?? "a device with no name"}. Connect to read its services, or watch its advertisements.`, "ok");
    log("bluetooth", `Chose ${device.name ?? "a device with no name"}.`, { id: device.id, name: device.name ?? null, filter: mode, extraServices: extra });
  } catch (err) {
    const d = describeError(err);
    if (d.name === "NotFoundError" || d.name === "AbortError") {
      btState.machine = before;
    } else {
      btState.machine = tryTransition(btState.machine, "FAIL");
    }
    reportError("bt-status", err);
  } finally {
    setChooserBusy(false);
    renderBt();
  }
}

async function connectBluetooth() {
  const dev = btState.device;
  if (!dev || !canTransition(btState.machine, "CONNECT")) return;
  btState.machine = transition(btState.machine, "CONNECT");
  setStatus("bt-status", `Connecting to ${dev.name ?? "the device"}. This can take a few seconds.`);
  log("bluetooth", `Connecting to ${dev.name ?? "the device"}.`);
  renderBt();
  try {
    const rest = await bt.inspectDevice(dev, (step) => {
      if (btState.device !== dev) return;
      btState.machine = tryTransition(btState.machine, step === "connected" ? "CONNECTED" : "DISCOVER");
      renderBt();
    });
    if (btState.device !== dev) return;
    btState.snapshot = { ...bt.basicSnapshot(dev), ...(btState.snapshot ?? {}), ...rest };
    btState.machine = tryTransition(btState.machine, "DONE");
    const totals = countServices(rest.services ?? []);
    setStatus(
      "bt-status",
      `Read ${totals.services} services and ${totals.characteristics} characteristics.${totals.errors ? ` ${totals.errors} could not be read; the browser blocks some services.` : ""}`,
      "ok",
    );
    log("milestone", `Read ${totals.services} services and ${totals.characteristics} characteristics.`, {
      services: totals.services,
      characteristics: totals.characteristics,
      readable: totals.readable,
      errors: totals.errors,
      battery: rest.battery?.level ?? null,
    });
    if (!milestones.has("bluetooth")) {
      milestones.add("bluetooth");
      celebrate();
      if (sound) chime();
    }
  } catch (err) {
    if (btState.device === dev) btState.machine = tryTransition(btState.machine, "FAIL");
    bt.disconnectDevice(dev);
    reportError("bt-status", err);
  }
  renderBt();
}

async function watchBluetooth() {
  const dev = btState.device;
  if (!dev) return;
  setStatus("bt-status", "Listening for advertisements for six seconds. Keep the device switched on and nearby.");
  try {
    const adv = await bt.watchAdvertisements(dev, 6000);
    if (btState.device !== dev) return;
    btState.snapshot = { ...(btState.snapshot ?? bt.basicSnapshot(dev)), advertised: adv };
    setStatus("bt-status", `Captured ${adv.services.length} advertised services and ${adv.manufacturer.length} manufacturer entries.`, "ok");
    log("bluetooth", "Captured advertisements.", {
      services: adv.services.map((s) => s.shortUuid),
      manufacturer: adv.manufacturer.map((m) => ({ companyHex: m.companyHex, company: m.company, payloadHex: m.payloadHex })),
      txPower: adv.txPower,
    });
  } catch (err) {
    reportError("bt-status", err);
  }
  renderBt();
}

function disconnectBluetooth() {
  const dev = btState.device;
  if (!dev) return;
  btState.machine = tryTransition(btState.machine, "DISCONNECT");
  bt.disconnectDevice(dev);
  if (!dev.gatt?.connected) btState.machine = tryTransition(btState.machine, "DISCONNECTED");
  setStatus("bt-status", "Disconnected. The device's details stay on screen until you choose another device.", "ok");
  log("bluetooth", `Disconnected from ${dev.name ?? "the device"}.`);
  renderBt();
}

function showSample() {
  if (btState.device) bt.disconnectDevice(btState.device);
  btState.device = null;
  btState.machine = "idle";
  btState.snapshot = sampleBluetoothSnapshot();
  setStatus("bt-status", "Showing a made-up sample device so you can see the layout. Choose a real device to inspect your own.", "info");
  log("sample", "Showed the sample device. It is not a real device.");
  renderBt();
}

async function showBluetoothAvailability() {
  if (!matrix.technologies.bluetooth.supported) return;
  try {
    const radio = await /** @type {any} */ (navigator).bluetooth.getAvailability();
    $("bt-avail").textContent = radio
      ? "Bluetooth radio: available on this computer."
      : "Bluetooth radio: not available. Turn Bluetooth on in the system settings.";
  } catch {
    $("bt-avail").textContent = "";
  }
}

/* ---------- USB ---------- */

/** @param {any} device */
function usbSummary(device) {
  return `${device.productName ?? "Unnamed USB device"} (${formatVidPid(device.vendorId, device.productId)})`;
}

/** @param {UsbSnapshot} snap */
function showUsb(snap) {
  usbState.snapshot = snap;
  $("usb-empty").hidden = true;
  renderUsbCard($("usb-result"), snap);
  if (!milestones.has("usb")) {
    milestones.add("usb");
    celebrate();
    if (sound) chime();
  }
}

async function chooseUsb() {
  if (!matrix.technologies.usb.supported) {
    setStatus("usb-status", matrix.technologies.usb.reason, "warn");
    return;
  }
  setStatus("usb-status", "Choose a USB device in the browser's window.");
  try {
    const device = await usb.requestUsbDevice();
    const snap = usb.snapshotUsb(device);
    showUsb(snap);
    setStatus("usb-status", `Read ${usbSummary(device)}.`, "ok");
    log("usb", `Chose ${usbSummary(device)}.`, {
      vidPid: snap.vidPid,
      product: snap.productName,
      manufacturer: snap.manufacturerName,
      deviceClass: snap.deviceClass.label,
      configurations: snap.configurations.length,
    });
  } catch (err) {
    reportError("usb-status", err);
  }
}

async function listPairedUsb() {
  if (!matrix.technologies.usb.supported) {
    setStatus("usb-status", matrix.technologies.usb.reason, "warn");
    return;
  }
  try {
    usbState.devices = await usb.pairedUsbDevices();
  } catch (err) {
    reportError("usb-status", err);
    return;
  }
  renderPairedList(
    $("usb-paired"),
    usbState.devices.map((d) => ({ label: usbSummary(d) })),
    (i) => {
      showUsb(usb.snapshotUsb(usbState.devices[i]));
      setStatus("usb-status", `Read ${usbSummary(usbState.devices[i])}.`, "ok");
    },
  );
  setStatus("usb-status", usbState.devices.length ? `${usbState.devices.length} paired device(s). Choose Inspect on one.` : "No USB devices are paired with this site yet. Choose a device to start.", "info");
}

/* ---------- Serial (optional) ---------- */

async function chooseSerial() {
  if (!matrix.technologies.serial.supported) {
    setStatus("serial-status", matrix.technologies.serial.reason, "warn");
    return;
  }
  try {
    const port = await serial.requestSerialPort();
    const info = serial.describePort(port);
    renderSerialCard($("serial-result"), { ...info, name: "Serial port" });
    setStatus("serial-status", "Port information read. The port was not opened.", "ok");
    log("serial", `Chose a serial port${info.vidPid ? ` (${info.vidPid})` : ""}.`, { vidPid: info.vidPid });
  } catch (err) {
    reportError("serial-status", err);
  }
}

/* ---------- support and init ---------- */

function renderSupport() {
  renderSupportStrip($("support-strip"), matrix);
  renderSupportDetail($("support-body"), matrix, browserLabel);
}

function registerWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  navigator.serviceWorker.register("sw.js").catch(() => {
    // The app still works without offline caching.
  });
}

function wire() {
  for (const t of TABS) $(`tab-${t}`).addEventListener("click", () => selectTab(t));
  $("tabs").addEventListener("keydown", onTabKey);

  $("theme-toggle").addEventListener("click", () => {
    themeStored = toggledTheme(resolveTheme(themeStored, darkQuery.matches));
    writeStorage(THEME_KEY, themeStored);
    applyTheme();
  });
  darkQuery.addEventListener("change", applyTheme);

  $("sound-toggle").addEventListener("click", () => {
    sound = !sound;
    writeStorage(SOUND_KEY, sound ? "on" : "off");
    applySound();
    if (sound) chime();
  });

  $("bt-choose").addEventListener("click", chooseBluetooth);
  $("bt-sample").addEventListener("click", showSample);
  $("usb-choose").addEventListener("click", chooseUsb);
  $("usb-list").addEventListener("click", listPairedUsb);
  $("serial-choose").addEventListener("click", chooseSerial);
  $("log-export").addEventListener("click", exportLog);
  $("log-clear").addEventListener("click", clearLog);
}

function init() {
  $("app-version").textContent = `Version ${APP_VERSION}`;
  $("browser-line").textContent = `Running in ${browserLabel}${window.isSecureContext ? "" : " (not a secure page)"}.`;
  applyTheme();
  applySound();
  renderSupport();
  renderBt();
  renderLogPanel();

  if (!matrix.technologies.bluetooth.supported) setStatus("bt-status", matrix.technologies.bluetooth.reason, "warn");
  if (!matrix.technologies.usb.supported) setStatus("usb-status", matrix.technologies.usb.reason, "warn");
  if (!matrix.technologies.serial.supported) {
    $("serial-note").textContent = matrix.technologies.serial.reason;
    setDisabled("serial-choose", true);
  }
  setDisabled("bt-choose", !matrix.technologies.bluetooth.supported);
  setDisabled("usb-choose", !matrix.technologies.usb.supported);
  setDisabled("usb-list", !matrix.technologies.usb.supported);
  showBluetoothAvailability();

  wire();
  selectTab("bluetooth");
  registerWorker();

  if (new URLSearchParams(location.search).has("debug")) {
    /** @type {any} */ (window).__handshakeDebug = {
      exportLog: () => currentExport(),
      entries: () => entries,
      lastExport: null,
    };
  }
}

init();
