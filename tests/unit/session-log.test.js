/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LOG_FORMAT,
  LOG_FORMAT_VERSION,
  LOG_LIMIT,
  createEntry,
  appendEntry,
  nextSeq,
  toPlain,
  parseStoredEntries,
  buildExport,
  exportFilename,
} from "../../src/lib/session-log.js";

const TIME = "2026-12-04T10:00:00.000Z";

test("an entry carries data only when there is some", () => {
  assert.deepEqual(createEntry(1, "info", "Hi", undefined, TIME), { seq: 1, time: TIME, kind: "info", message: "Hi" });
  assert.deepEqual(createEntry(2, "usb", "Chose", { vidPid: "046D:C52B" }, TIME).data, { vidPid: "046D:C52B" });
});

test("the sequence continues from the last entry", () => {
  assert.equal(nextSeq([]), 1);
  assert.equal(nextSeq([createEntry(5, "info", "a", undefined, TIME)]), 6);
});

test("appending keeps only the newest entries", () => {
  let list = [];
  for (let i = 1; i <= 5; i++) list = appendEntry(list, createEntry(i, "info", `m${i}`, undefined, TIME), 3);
  assert.deepEqual(list.map((e) => e.seq), [3, 4, 5]);
  assert.equal(appendEntry([], createEntry(1, "info", "x", undefined, TIME)).length, 1);
});

test("toPlain makes values JSON-safe", () => {
  const value = {
    keep: "yes",
    fn: () => 1,
    missing: undefined,
    nan: Number.NaN,
    big: 12n,
    bytes: new Uint8Array([0x4c, 0x00]),
    list: [1, undefined, { deep: true }],
    nested: { a: { b: { c: { d: { e: { f: { g: "too deep" } } } } } } },
  };
  const plain = /** @type {any} */ (toPlain(value));
  assert.equal(plain.keep, "yes");
  assert.equal("fn" in plain, false);
  assert.equal("missing" in plain, false);
  assert.equal(plain.nan, null);
  assert.equal(plain.big, "12");
  assert.equal(plain.bytes, "4c00");
  assert.deepEqual(plain.list, [1, null, { deep: true }]);
  assert.equal(JSON.stringify(plain).includes("too deep"), false, "deep values are cut");
  assert.doesNotThrow(() => JSON.stringify(plain));
});

test("a stored log that is missing, broken or odd gives an empty list", () => {
  assert.deepEqual(parseStoredEntries(null), []);
  assert.deepEqual(parseStoredEntries("{not json"), []);
  assert.deepEqual(parseStoredEntries('{"entries": []}'), []);
});

test("bad stored entries are dropped and good ones kept", () => {
  const good = createEntry(1, "bluetooth", "Chose", undefined, TIME);
  const raw = JSON.stringify([good, { seq: "x" }, { seq: 2, time: TIME, kind: "nope", message: "m" }, null]);
  assert.deepEqual(parseStoredEntries(raw), [good]);
});

test("a stored log is capped at the limit", () => {
  const many = Array.from({ length: LOG_LIMIT + 10 }, (_, i) => createEntry(i + 1, "info", "m", undefined, TIME));
  const parsed = parseStoredEntries(JSON.stringify(many));
  assert.equal(parsed.length, LOG_LIMIT);
  assert.equal(parsed[parsed.length - 1].seq, LOG_LIMIT + 10);
});

test("the export has the documented shape", () => {
  const entries = [createEntry(1, "info", "Opened", undefined, TIME), createEntry(2, "usb", "Chose", { vidPid: "1234:5678" }, TIME)];
  const out = buildExport({
    entries,
    appName: "Handshake",
    appVersion: "9.9.9",
    exportedAt: TIME,
    environment: { browser: "Chrome", secureContext: true },
  });
  assert.deepEqual(Object.keys(out).sort(), ["app", "entries", "entryCount", "environment", "exportedAt", "format", "formatVersion"]);
  assert.equal(out.format, LOG_FORMAT);
  assert.equal(out.formatVersion, LOG_FORMAT_VERSION);
  assert.deepEqual(out.app, { name: "Handshake", version: "9.9.9" });
  assert.equal(out.entryCount, 2);
  assert.deepEqual(Object.keys(out.entries[0]).sort(), ["kind", "message", "seq", "time"]);
  assert.deepEqual(out.entries[1].data, { vidPid: "1234:5678" });
});

test("the export survives a JSON round trip unchanged", () => {
  const out = buildExport({
    entries: [createEntry(1, "milestone", "Read", { services: 5 }, TIME)],
    appName: "Handshake",
    appVersion: "1.0.0",
    exportedAt: TIME,
    environment: {},
  });
  assert.deepEqual(JSON.parse(JSON.stringify(out)), out);
});

test("the export filename is safe on every system", () => {
  const name = exportFilename(TIME);
  assert.match(name, /^handshake-log-.*\.json$/);
  assert.equal(/[:\\/]/.test(name), false);
});
