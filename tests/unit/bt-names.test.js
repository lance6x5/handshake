/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { serviceName, characteristicName, companyName, COMMON_SERVICE_IDS, ASSIGNED_NUMBERS_SOURCE } from "../../src/lib/bt-names.js";

test("common services resolve to names from the Bluetooth SIG list", () => {
  assert.equal(serviceName(0x180f), "Battery");
  assert.equal(serviceName(0x180d), "Heart Rate");
  assert.equal(serviceName(0x180a), "Device Information");
  assert.equal(serviceName("0000180d-0000-1000-8000-00805f9b34fb"), "Heart Rate");
  assert.equal(serviceName("0x1800"), "GAP");
});

test("every service this app asks the browser for has a SIG name", () => {
  for (const id of COMMON_SERVICE_IDS) {
    assert.ok(serviceName(id), `no name for 0x${id.toString(16)}`);
  }
});

test("characteristic names come from the SIG list", () => {
  assert.equal(characteristicName(0x2a19), "Battery Level");
  assert.equal(characteristicName(0x2a29), "Manufacturer Name String");
  assert.equal(characteristicName(0x2a24), "Model Number String");
  assert.equal(characteristicName(0x2a26), "Firmware Revision String");
});

test("custom and unknown UUIDs have no name", () => {
  assert.equal(serviceName("a3c87500-8ed3-4bdf-8a39-a01bebede295"), null);
  assert.equal(serviceName(0xfff0), null);
  assert.equal(characteristicName("not a uuid"), null);
});

test("company identifiers resolve for manufacturer data", () => {
  assert.match(companyName(0x004c) ?? "", /Apple/);
  assert.equal(companyName(-1), null);
  assert.equal(companyName(0x10000), null);
});

test("the source of the vendored list is named", () => {
  assert.match(ASSIGNED_NUMBERS_SOURCE, /Bluetooth SIG/);
  assert.match(ASSIGNED_NUMBERS_SOURCE, /bitbucket\.org\/bluetooth-SIG\/public/);
});
