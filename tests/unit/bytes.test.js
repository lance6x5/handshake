/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { toHex, viewToBytes, decodeText, parseBatteryLevel, decodeManufacturerData } from "../../src/lib/bytes.js";

test("toHex writes two digits per byte", () => {
  assert.equal(toHex(new Uint8Array([0x4c, 0, 0xff])), "4c 00 ff");
  assert.equal(toHex(new Uint8Array([1, 2]), ""), "0102");
});

test("viewToBytes copies only the bytes a DataView covers", () => {
  const buffer = new Uint8Array([9, 8, 7, 6, 5]).buffer;
  const view = new DataView(buffer, 1, 3);
  const bytes = viewToBytes(view);
  assert.deepEqual(Array.from(bytes), [8, 7, 6]);
  bytes[0] = 0;
  assert.equal(new Uint8Array(buffer)[1], 8, "the copy is independent of the buffer");
});

test("decodeText trims trailing NUL padding and whitespace", () => {
  assert.equal(decodeText(new TextEncoder().encode("Acme Ltd\0\0 ")), "Acme Ltd");
  assert.equal(decodeText(new Uint8Array([])), "");
});

test("battery level is one byte from 0 to 100", () => {
  assert.equal(parseBatteryLevel(new Uint8Array([87])), 87);
  assert.equal(parseBatteryLevel(new Uint8Array([0])), 0);
  assert.equal(parseBatteryLevel(new Uint8Array([100])), 100);
  assert.equal(parseBatteryLevel(new Uint8Array([101])), null);
  assert.equal(parseBatteryLevel(new Uint8Array([])), null);
});

test("manufacturer data becomes sorted rows with company names", () => {
  const rows = decodeManufacturerData([
    [0x004c, new Uint8Array([0x02, 0x15])],
    [0x0059, new Uint8Array([1, 2, 3])],
  ]);
  assert.deepEqual(
    rows.map((r) => [r.companyHex, r.payloadHex, r.payloadLength, r.truncated]),
    [
      ["0x004C", "02 15", 2, false],
      ["0x0059", "01 02 03", 3, false],
    ],
  );
  assert.match(rows[0].company ?? "", /Apple/);
  assert.match(rows[1].company ?? "", /Nordic/);
});

test("long manufacturer payloads are cut for display and flagged", () => {
  const long = new Uint8Array(100).fill(0xab);
  const [row] = decodeManufacturerData([[0x1234, long]]);
  assert.equal(row.payloadLength, 100);
  assert.equal(row.truncated, true);
  assert.equal(row.payloadHex.split(" ").length, 64);
  assert.equal(row.company, null);
});
