/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { normaliseUuid, displayUuid, parseUuidList, isBluetoothUuid } from "../../src/lib/uuid.js";

const BASE_180F = "0000180f-0000-1000-8000-00805f9b34fb";

test("a 16-bit number expands onto the Bluetooth base UUID", () => {
  const n = normaliseUuid(0x180f);
  assert.equal(n.uuid, BASE_180F);
  assert.equal(n.bits, 16);
  assert.equal(n.short, "180f");
});

test("every 16-bit spelling normalises to the same canonical UUID", () => {
  for (const input of ["180f", "180F", "0x180F", "0000180f", "0000180F", BASE_180F, BASE_180F.toUpperCase()]) {
    assert.equal(normaliseUuid(input).uuid, BASE_180F, `input ${input}`);
  }
});

test("a full 128-bit base UUID reports its 16-bit alias", () => {
  const n = normaliseUuid(BASE_180F);
  assert.equal(n.bits, 16);
  assert.equal(n.short, "180f");
});

test("a 32-bit alias keeps all eight digits", () => {
  const n = normaliseUuid("0001180f");
  assert.equal(n.bits, 32);
  assert.equal(n.short, "0001180f");
  assert.equal(n.uuid, "0001180f-0000-1000-8000-00805f9b34fb");
});

test("a 128-bit custom UUID has no short form", () => {
  const custom = "A3C87500-8ED3-4BDF-8A39-A01BEBEDE295";
  const n = normaliseUuid(custom);
  assert.equal(n.bits, 128);
  assert.equal(n.short, null);
  assert.equal(n.uuid, custom.toLowerCase());
});

test("32 hex digits without dashes are accepted", () => {
  assert.equal(normaliseUuid("a3c875008ed34bdf8a39a01bebede295").uuid, "a3c87500-8ed3-4bdf-8a39-a01bebede295");
});

test("bad input is rejected", () => {
  for (const bad of ["xyz", "12345", "", "0x", "zzzz-zz"]) {
    assert.throws(() => normaliseUuid(bad), TypeError, `input "${bad}"`);
  }
  assert.throws(() => normaliseUuid(0x10000), RangeError);
  assert.throws(() => normaliseUuid(-1), RangeError);
  assert.throws(() => normaliseUuid(1.5), RangeError);
  assert.equal(isBluetoothUuid("180f"), true);
  assert.equal(isBluetoothUuid("nope"), false);
});

test("displayUuid shows the short form for SIG values and the full UUID otherwise", () => {
  assert.equal(displayUuid(0x2a19), "0x2A19");
  assert.equal(displayUuid(BASE_180F), "0x180F");
  assert.equal(displayUuid("a3c87500-8ed3-4bdf-8a39-a01bebede295"), "a3c87500-8ed3-4bdf-8a39-a01bebede295");
});

test("parseUuidList splits, de-duplicates and reports bad entries", () => {
  const { uuids, invalid } = parseUuidList("180D, 0x180d;  bogus 180f");
  assert.deepEqual(uuids, [normaliseUuid(0x180d).uuid, BASE_180F]);
  assert.deepEqual(invalid, ["bogus"]);
  assert.deepEqual(parseUuidList("   "), { uuids: [], invalid: [] });
});
