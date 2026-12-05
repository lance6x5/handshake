/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The session log: what was chosen, connected, read and exported. Pure data
// handling (append, trim, parse, build the export). Storage is in app.js.

export const LOG_FORMAT = "handshake-session-log";
export const LOG_FORMAT_VERSION = 1;
export const LOG_LIMIT = 300;

/** @typedef {'info' | 'bluetooth' | 'usb' | 'serial' | 'sample' | 'milestone' | 'export' | 'error'} LogKind */
/**
 * @typedef {object} LogEntry
 * @property {number} seq
 * @property {string} time ISO 8601 time
 * @property {LogKind} kind
 * @property {string} message
 * @property {unknown} [data] JSON-safe details
 */

/** @type {readonly LogKind[]} */
export const LOG_KINDS = Object.freeze(["info", "bluetooth", "usb", "serial", "sample", "milestone", "export", "error"]);

/**
 * @param {number} seq
 * @param {LogKind} kind
 * @param {string} message
 * @param {unknown} data
 * @param {string} time
 * @returns {LogEntry}
 */
export function createEntry(seq, kind, message, data, time) {
  /** @type {LogEntry} */
  const entry = { seq, time, kind, message };
  if (data !== undefined) entry.data = data;
  return entry;
}

/** @param {LogEntry[]} entries */
export function nextSeq(entries) {
  return entries.length ? entries[entries.length - 1].seq + 1 : 1;
}

/**
 * Adds an entry and keeps only the newest `limit` entries.
 * @param {LogEntry[]} entries
 * @param {LogEntry} entry
 * @param {number} [limit]
 * @returns {LogEntry[]}
 */
export function appendEntry(entries, entry, limit = LOG_LIMIT) {
  const next = [...entries, entry];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

/**
 * Makes any value JSON-safe: drops functions and undefined, turns
 * non-finite numbers into null, turns byte arrays into hex text, and cuts
 * deep or long values so an entry stays small.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function toPlain(value, depth = 0) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "bigint") return value.toString();
  if (typeof value !== "object") return undefined;
  if (depth > 6) return "[cut]";
  if (value instanceof Uint8Array) {
    return Array.from(value.slice(0, 64), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  if (Array.isArray(value)) {
    return value.slice(0, 200).map((v) => toPlain(v, depth + 1) ?? null);
  }
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    const plain = toPlain(v, depth + 1);
    if (plain !== undefined) out[key] = plain;
  }
  return out;
}

/**
 * Reads the stored log. Anything that isn't a well-formed entry is dropped,
 * so an old or damaged value can't break the page.
 * @param {string | null} raw
 * @returns {LogEntry[]}
 */
export function parseStoredEntries(raw) {
  if (!raw) return [];
  /** @type {unknown} */
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (e) =>
        e &&
        typeof e === "object" &&
        typeof e.seq === "number" &&
        typeof e.time === "string" &&
        LOG_KINDS.includes(e.kind) &&
        typeof e.message === "string",
    )
    .slice(-LOG_LIMIT);
}

/**
 * The exported JSON file. Field names are part of the format; formatVersion
 * changes if they ever change.
 * @param {{ entries: LogEntry[], appName: string, appVersion: string, exportedAt: string, environment: object }} input
 */
export function buildExport({ entries, appName, appVersion, exportedAt, environment }) {
  return {
    format: LOG_FORMAT,
    formatVersion: LOG_FORMAT_VERSION,
    app: { name: appName, version: appVersion },
    exportedAt,
    environment,
    entryCount: entries.length,
    entries: entries.map((e) => ({
      seq: e.seq,
      time: e.time,
      kind: e.kind,
      message: e.message,
      ...(e.data !== undefined ? { data: e.data } : {}),
    })),
  };
}

/** @param {string} exportedAt ISO time */
export function exportFilename(exportedAt) {
  return `handshake-log-${exportedAt.replace(/[:.]/g, "-")}.json`;
}
