/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// DOM rendering. Device names and strings come from hardware, so they are
// always written with textContent, never as HTML.

import { describeProperties, batteryTone, countServices, displayName } from "./lib/bt-model.js";
import { STATE_LABELS, progressIndex } from "./lib/connection.js";
import { animateNumber, staggerDelayMs } from "./lib/motion.js";
import { DETAIL_LIMITS } from "./lib/capabilities.js";
import { formatClass, directionLabel } from "./lib/usb-format.js";

/**
 * @typedef {import("./lib/capabilities.js").CapabilityMatrix} CapabilityMatrix
 * @typedef {import("./lib/capabilities.js").TechStatus} TechStatus
 * @typedef {import("./lib/connection.js").BtState} BtState
 * @typedef {import("./lib/session-log.js").LogEntry} LogEntry
 * @typedef {import("./bluetooth.js").BtSnapshot} BtSnapshot
 * @typedef {import("./usb.js").UsbSnapshot} UsbSnapshot
 */

/**
 * @param {string} tag
 * @param {{ class?: string, text?: string, attrs?: Record<string, string>, data?: Record<string, string>, on?: Partial<Record<string, EventListener>> }} [opts]
 * @param {(Node | string | null | undefined | false)[]} children
 * @returns {HTMLElement}
 */
export function h(tag, opts = {}, ...children) {
  const el = document.createElement(tag);
  if (opts.class) el.className = opts.class;
  if (opts.text !== undefined) el.textContent = opts.text;
  for (const [k, v] of Object.entries(opts.attrs ?? {})) el.setAttribute(k, v);
  for (const [k, v] of Object.entries(opts.data ?? {})) el.dataset[k] = v;
  for (const [k, v] of Object.entries(opts.on ?? {})) if (v) el.addEventListener(k, v);
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return el;
}

/** Gives each child a --i index so CSS can stagger the entrance. @param {Element[]} items */
function staggerItems(items) {
  items.forEach((el, i) => {
    /** @type {HTMLElement} */ (el).style.setProperty("--i", String(i));
    /** @type {HTMLElement} */ (el).style.setProperty("--delay", `${staggerDelayMs(i)}ms`);
  });
  return items;
}

/** @param {HTMLElement} el @param {number} value */
function count(el, value) {
  animateNumber(el, value);
  return el;
}

/** @param {string} label @param {TechStatus} t */
function supportPill(label, t) {
  return h("li", { class: `pill tone-${t.supported ? "ok" : "off"}` },
    h("span", { class: "pill-title", text: label }),
    h("span", { class: "pill-text", text: t.label }),
  );
}

/** @param {HTMLElement} list @param {CapabilityMatrix} matrix */
export function renderSupportStrip(list, matrix) {
  const t = matrix.technologies;
  list.replaceChildren(
    ...staggerItems([
      supportPill("Bluetooth", t.bluetooth),
      supportPill("USB", t.usb),
      supportPill("Serial", t.serial),
    ]),
  );
}

/**
 * @param {HTMLElement} root
 * @param {CapabilityMatrix} matrix
 * @param {string} browserName
 */
export function renderSupportDetail(root, matrix, browserName) {
  /** @type {[string, string, TechStatus][]} */
  const techs = [
    ["Bluetooth", "Web Bluetooth", matrix.technologies.bluetooth],
    ["USB", "WebUSB", matrix.technologies.usb],
    ["Serial", "Web Serial (optional)", matrix.technologies.serial],
  ];
  const cards = techs.map(([short, long, t]) =>
    h("article", { class: `card cap tone-${t.supported ? "ok" : "off"}` },
      h("h3", { text: `${short}` }),
      h("p", { class: "cap-api", text: long }),
      h("p", { class: "cap-status", text: t.label }),
      h("p", { class: "muted", text: t.reason }),
    ),
  );
  const secure = matrix.secureContext ? "Secure page: yes." : "Secure page: no. Bluetooth, USB and Serial need https:// (or localhost).";
  root.replaceChildren(
    h("div", { class: "card" },
      h("h3", { text: "This browser" }),
      h("p", { text: browserName }),
      h("p", { class: "muted", text: secure }),
      h("p", { class: "muted", text: "Chrome and Edge on desktop and Android support Web Bluetooth and WebUSB. Safari and Firefox don't, and no browser on iPhone or iPad does." }),
    ),
    h("div", { class: "cap-grid" }, ...staggerItems(cards)),
    h("section", { class: "card" },
      h("h3", { text: "Why a device may show fewer details" }),
      h("ul", { class: "limits" },
        ...staggerItems(
          DETAIL_LIMITS.map((l) => h("li", {}, h("strong", { text: l.topic }), h("span", { text: ` ${l.text}` }))),
        ),
      ),
    ),
    h("p", { class: "muted small", text: "The page never sees devices you haven't picked. Choosing a device is the only way it gets one." }),
  );
}

/** @param {HTMLElement} ol @param {BtState} machine */
export function renderTrack(ol, machine) {
  const current = progressIndex(machine);
  const names = ["Chosen", "Connecting", "Connected", "Reading", "Ready"];
  ol.replaceChildren(
    ...staggerItems(
      names.map((name, i) => {
        const state = current < 0 ? "pending" : i < current ? "done" : i === current ? (machine === "ready" ? "done" : "current") : "pending";
        return h("li", { class: "step", data: { state } },
          h("span", { class: "step-dot", attrs: { "aria-hidden": "true" } }),
          h("span", { text: name }),
          h("span", { class: "visually-hidden", text: state === "done" ? " (done)" : state === "current" ? " (in progress)" : "" }),
        );
      }),
    ),
  );
  ol.setAttribute("aria-label", `Connection progress: ${STATE_LABELS[machine]}`);
}

/** Number of cells in the battery gauge. */
const CELL_SEGMENTS = 10;

/**
 * A segmented cell gauge. The lit segments switch on one after another, so the
 * gauge charges up to the value. Decorative: the number next to it is the reading.
 * @param {number} level
 */
function batteryCell(level) {
  const clamped = Math.min(100, Math.max(0, level));
  const lit = Math.max(clamped > 0 ? 1 : 0, Math.round((clamped / 100) * CELL_SEGMENTS));
  return h("div", { class: "cell", attrs: { "aria-hidden": "true" } },
    ...staggerItems(
      Array.from({ length: CELL_SEGMENTS }, (_, i) => h("span", { class: "cell-seg", data: { on: i < lit ? "1" : "0" } })),
    ),
  );
}

/**
 * @param {string} label
 * @param {{ value: string | null, note: string | null }} field
 */
function infoRow(label, field) {
  return [
    h("dt", { text: label }),
    h("dd", {}, field.value ? h("span", { text: field.value }) : h("span", { class: "muted", text: field.note ?? "Not shared" })),
  ];
}

/**
 * @param {BtSnapshot} snap
 */
function advertisedBlock(snap) {
  const a = snap.advertised;
  if (!a) {
    return h("p", { class: "muted", text: "Not captured yet. Press Watch advertisements to listen for six seconds." });
  }
  return h("div", { class: "adv" },
    h("p", { text: a.services.length ? "Advertised services:" : "No services advertised in that window." }),
    h("ul", { class: "chips" }, ...staggerItems(a.services.map((s) => h("li", { class: "chip-static mono", text: s.name ? `${s.name} (${s.shortUuid})` : s.shortUuid })))),
    a.manufacturer.length
      ? h("ul", { class: "mfg" }, ...staggerItems(a.manufacturer.map((m) =>
          h("li", {},
            h("strong", { text: `${m.company ?? "Unknown company"} · ${m.companyHex}` }),
            h("span", { class: "mono small", text: m.payloadLength ? `${m.payloadHex}${m.truncated ? " …" : ""}` : "(no payload)" }),
          ))))
      : h("p", { class: "muted small", text: "No manufacturer data advertised." }),
    a.txPower !== null ? h("p", { class: "small", text: `Transmit power: ${a.txPower} dBm` }) : null,
  );
}

/**
 * @param {BtSnapshot} snap
 * @param {boolean} loading true while the device is being read
 */
function serviceList(snap, loading) {
  if (!snap.services && loading) {
    return h("div", { class: "skeleton-list" },
      h("p", { class: "visually-hidden", text: "Loading services" }),
      ...staggerItems([0, 1, 2].map(() => h("div", { class: "skeleton-row", attrs: { "aria-hidden": "true" } }))),
    );
  }
  if (!snap.services) return h("p", { class: "muted", text: "Connect to list services." });
  if (snap.services.length === 0) {
    return h("div", { class: "empty" }, h("p", { text: "No services were shared with this page." }),
      h("p", { class: "muted small", text: "Add the service's UUID under extra services, choose the device again, then connect." }));
  }
  const totals = countServices(snap.services);
  const items = snap.services.map((svc, i) => {
    const id = `svc-${i}`;
    const body = h("div", { class: "svc-body", attrs: { id: `${id}-body`, role: "region", "aria-labelledby": `${id}-head`, inert: "" } },
      h("div", { class: "svc-inner" },
        ...staggerItems(svc.characteristics.map((c) =>
          h("div", { class: "char" },
            h("div", { class: "char-name" },
              h("span", { text: c.name ?? "Unnamed characteristic" }),
              h("span", { class: "mono small muted", text: c.shortUuid }),
            ),
            c.props.length
              ? h("ul", { class: "props" }, ...describeProperties(c.props).map((p) => h("li", { text: p })))
              : h("p", { class: "small muted", text: "No properties listed" }),
            c.error ? h("p", { class: "small warn", text: c.error }) : null,
          ))),
        svc.error ? h("p", { class: "small warn", text: svc.error }) : null,
      ),
    );
    const head = h("button", {
      class: "svc-head",
      attrs: { type: "button", id: `${id}-head`, "aria-expanded": "false", "aria-controls": `${id}-body` },
      on: {
        click: (e) => {
          const btn = /** @type {HTMLElement} */ (e.currentTarget);
          const open = btn.getAttribute("aria-expanded") !== "true";
          btn.setAttribute("aria-expanded", String(open));
          body.classList.toggle("open", open);
          if (open) body.removeAttribute("inert");
          else body.setAttribute("inert", "");
          btn.closest(".svc")?.classList.toggle("open", open);
        },
      },
    },
      h("span", { class: "svc-name", text: svc.name ?? "Unnamed service" }),
      h("span", { class: "mono small muted", text: svc.shortUuid }),
      h("span", { class: "svc-count", text: `${svc.characteristics.length}` }),
      h("span", { class: "chev", attrs: { "aria-hidden": "true" } }),
    );
    return h("li", { class: "svc" }, head, body);
  });
  /** @param {string} role @param {string} unit @param {string} [after] */
  const metric = (role, unit, after = "") =>
    h("span", { class: "metric" },
      h("span", { class: "num", data: { role }, text: "0" }),
      h("span", { class: "metric-unit", text: ` ${unit}` }),
      after ? h("span", { class: "visually-hidden", text: after }) : null,
    );
  return h("div", {},
    h("p", { class: "summary" },
      metric("services", "services", ", "),
      metric("chars", "characteristics", ", "),
      metric("readable", "readable"),
      totals.errors ? h("span", { class: "metric metric-warn" }, h("span", { class: "visually-hidden", text: "; " }), `${totals.errors} could not be read`) : null,
    ),
    h("div", { class: "schematic" },
      h("p", { class: "gatt-root" }, h("span", { class: "gatt-node", attrs: { "aria-hidden": "true" } }), h("span", { text: "GATT server" })),
      h("ul", { class: "svc-list" }, ...staggerItems(items)),
    ),
  );
}

/**
 * @param {HTMLElement} root
 * @param {{ snapshot: BtSnapshot | null, machine: BtState, canConnect: boolean, canWatch: boolean, canDisconnect: boolean, on: { connect: () => void, watch: () => void, disconnect: () => void } }} model
 */
export function renderBtCard(root, model) {
  const snap = model.snapshot;
  if (!snap) {
    root.replaceChildren();
    root.hidden = true;
    return;
  }
  root.hidden = false;
  const totals = snap.services ? countServices(snap.services) : null;
  const battery = snap.battery;
  const toneLabel = battery && battery.level !== null ? { good: "good", low: "getting low", critical: "critical", unknown: "unknown" }[batteryTone(battery.level)] : "";
  const batteryEl = battery && battery.level !== null
    ? h("div", { class: `battery tone-${batteryTone(battery.level)}` },
        h("p", { class: "battery-label", text: `Battery: ${toneLabel}` }),
        h("div", { class: "battery-row" },
          batteryCell(battery.level),
          h("p", { class: "battery-value" }, count(h("span", { class: "num", text: "0" }), battery.level), h("span", { class: "unit", text: "%" })),
        ),
      )
    : h("p", { class: "muted small", text: battery?.note ?? "Battery Level is read after connecting, where the device allows it." });

  root.replaceChildren(
    h("article", { class: "device-card" },
      h("header", { class: "card-head" },
        h("div", {},
          h("h3", { text: displayName(snap.name) }),
          h("p", { class: "mono small muted", text: snap.id }),
        ),
        h("div", { class: "pill-row" },
          h("span", { class: "pill tone-state", data: { state: model.machine }, text: STATE_LABELS[model.machine] }),
          snap.isSample ? h("span", { class: "pill tone-sample", text: "Sample, not a real device" }) : null,
        ),
      ),
      h("div", { class: "actions" },
        h("button", { class: "btn", data: { action: "watch" }, attrs: { type: "button", ...(model.canWatch ? {} : { disabled: "" }) }, on: { click: model.on.watch } }, "Watch advertisements"),
        h("button", { class: "btn primary", data: { action: "connect" }, attrs: { type: "button", ...(model.canConnect ? {} : { disabled: "" }) }, on: { click: model.on.connect } }, snap.services ? "Connect again" : "Connect and inspect"),
        h("button", { class: "btn ghost", data: { action: "disconnect" }, attrs: { type: "button", ...(model.canDisconnect ? {} : { disabled: "" }) }, on: { click: model.on.disconnect } }, "Disconnect"),
      ),
      h("ol", { class: "track", attrs: { role: "list" } }),
      h("section", { class: "block" }, h("h4", { text: "Advertised" }), advertisedBlock(snap)),
      h("section", { class: "block" },
        h("h4", { text: "Device information" }),
        snap.info
          ? h("div", { class: "info-grid" },
              h("dl", { class: "info" },
                ...infoRow("Manufacturer", snap.info.manufacturer),
                ...infoRow("Model", snap.info.model),
                ...infoRow("Firmware", snap.info.firmware),
                ...infoRow("Serial", snap.info.serial),
              ),
              batteryEl,
            )
          : h("p", { class: "muted", text: "Connect to read Device Information where the device allows it." }),
      ),
      h("section", { class: "block" },
        h("h4", { text: "Services and characteristics" }),
        serviceList(snap, model.machine === "connecting" || model.machine === "discovering"),
        snap.readError ? h("p", { class: "warn small", text: snap.readError }) : null,
      ),
    ),
  );
  const ol = root.querySelector("ol.track");
  if (ol instanceof HTMLElement) renderTrack(ol, model.machine);
  root.querySelectorAll("[data-role]").forEach((el) => {
    const role = /** @type {HTMLElement} */ (el).dataset.role;
    if (!totals) return;
    const value = role === "services" ? totals.services : role === "chars" ? totals.characteristics : totals.readable;
    count(/** @type {HTMLElement} */ (el), value);
  });
}

/**
 * @param {HTMLElement} root
 * @param {UsbSnapshot} s
 */
export function renderUsbCard(root, s) {
  const rows = [
    ["Vendor ID", `${s.vendorHex}`],
    ["Product ID", `${s.productHex}`],
    ["Vendor and product", s.vidPid],
    ["Device class", formatClass(s.deviceClass.code)],
    ["Subclass and protocol", `${s.deviceSubclass} / ${s.deviceProtocol}`],
    ["USB version", s.usbVersion],
    ["Device release", s.deviceVersion],
    ["Manufacturer", s.manufacturerName ?? "Not provided by the device"],
    ["Product", s.productName ?? "Not provided by the device"],
    ["Serial number", s.serialNumber ?? "Not provided by the device"],
  ];
  root.hidden = false;
  root.replaceChildren(
    h("article", { class: "device-card" },
      h("header", { class: "card-head" },
        h("div", {},
          h("h3", { text: s.productName ?? "Unnamed USB device" }),
          h("p", { class: "mono small muted", text: s.vidPid }),
        ),
        h("span", { class: "pill tone-state", text: s.opened ? "Open in another page" : "Read without opening" }),
      ),
      h("dl", { class: "info usb-info" }, ...staggerItems(rows.flatMap(([k, v]) => [h("dt", { text: k }), h("dd", { text: v })]))),
      s.configurations.length === 0
        ? h("p", { class: "muted", text: "No configurations were reported." })
        : h("div", { class: "configs" },
            ...staggerItems(s.configurations.map((c) =>
              h("section", { class: "block" },
                h("h4", { text: `Configuration ${c.value}${c.name ? ` · ${c.name}` : ""}` }),
                h("ul", { class: "ifaces" },
                  ...c.interfaces.map((i) =>
                    h("li", {},
                      h("p", { class: "small", text: `Interface ${i.number}` }),
                      h("ul", { class: "alts" },
                        ...i.alternates.map((a) =>
                          h("li", {},
                            h("span", { text: `Alt ${a.setting}: ${a.class.label}${a.name ? ` (${a.name})` : ""}` }),
                            a.endpoints.length
                              ? h("ul", { class: "eps" }, ...a.endpoints.map((e) =>
                                  h("li", { class: "mono small", text: `EP ${e.number} ${directionLabel(e.direction)} · ${e.type} · ${e.packetSize} bytes` })))
                              : h("span", { class: "muted small", text: " · no endpoints" }),
                          ))),
                    ))),
              ))),
          ),
    ),
  );
}

/**
 * @param {HTMLElement} root
 * @param {{ vidPid: string | null, note: string, name: string }} port
 */
export function renderSerialCard(root, port) {
  root.hidden = false;
  root.replaceChildren(
    h("article", { class: "device-card" },
      h("header", { class: "card-head" },
        h("div", {}, h("h3", { text: "Serial port" }), h("p", { class: "mono small muted", text: port.vidPid ?? "No USB IDs" })),
        h("span", { class: "pill tone-state", text: port.vidPid ? "USB" : "No USB IDs" }),
      ),
      h("p", { text: port.note }),
      h("p", { class: "muted small", text: "The page reads port information only; it doesn't open the port." }),
    ),
  );
}

/**
 * @param {HTMLElement} list
 * @param {{ label: string }[]} devices
 * @param {(index: number) => void} onPick
 */
export function renderPairedList(list, devices, onPick) {
  list.replaceChildren(
    ...staggerItems(devices.map((d, i) =>
      h("li", { class: "paired" },
        h("span", { text: d.label }),
        h("button", { class: "btn small-btn", attrs: { type: "button" }, on: { click: () => onPick(i) } }, "Inspect"),
      ))),
  );
}

/**
 * @param {HTMLElement} list
 * @param {LogEntry[]} entries
 */
export function renderLog(list, entries) {
  const newest = entries.slice().reverse();
  list.replaceChildren(
    ...staggerItems(newest.map((e) => {
      const when = new Date(e.time);
      return h("li", { class: "log-item", data: { kind: e.kind } },
        h("div", { class: "log-head" },
          h("span", { class: "kind", text: e.kind }),
          h("time", { attrs: { datetime: e.time }, text: Number.isNaN(when.getTime()) ? e.time : when.toLocaleTimeString() }),
        ),
        h("p", { text: e.message }),
        e.data !== undefined
          ? h("details", {}, h("summary", { text: "Details" }), h("pre", { class: "mono small", text: JSON.stringify(e.data, null, 2) }))
          : null,
      );
    })),
  );
}
