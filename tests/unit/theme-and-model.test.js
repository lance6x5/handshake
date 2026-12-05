/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStoredTheme, resolveTheme, toggledTheme } from "../../src/lib/theme.js";
import { easeOutCubic, interpolate, staggerDelayMs, prefersReducedMotion } from "../../src/lib/motion.js";
import {
  propertyKeys,
  describeProperties,
  batteryTone,
  countServices,
  summariseAdvertisement,
  serviceRow,
  describeUuid,
  displayName,
} from "../../src/lib/bt-model.js";

test("the saved theme is only light or dark; anything else means follow the system", () => {
  assert.equal(parseStoredTheme("dark"), "dark");
  assert.equal(parseStoredTheme("light"), "light");
  assert.equal(parseStoredTheme("blue"), null);
  assert.equal(parseStoredTheme(null), null);
});

test("with no saved choice the theme follows the system", () => {
  assert.equal(resolveTheme(null, true), "dark");
  assert.equal(resolveTheme(null, false), "light");
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(toggledTheme("dark"), "light");
  assert.equal(toggledTheme("light"), "dark");
});

test("easing starts at 0, ends at 1 and clamps outside that range", () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(-3), 0);
  assert.equal(easeOutCubic(9), 1);
  assert.ok(easeOutCubic(0.5) > 0.5, "ease-out moves fast at the start");
  assert.equal(interpolate(0, 100, 1), 100);
});

test("staggered entrances step by index and stop at the cap", () => {
  assert.equal(staggerDelayMs(0), 0);
  assert.equal(staggerDelayMs(3), 165);
  assert.equal(staggerDelayMs(1000), 660);
  assert.equal(staggerDelayMs(-2), 0);
});

test("reduced motion is off when there is no matchMedia (tests run in Node)", () => {
  assert.equal(prefersReducedMotion(), false);
});

test("GATT property flags become labels in a fixed order", () => {
  const keys = propertyKeys({ notify: true, read: true, write: false, indicate: undefined });
  assert.deepEqual(keys, ["read", "notify"]);
  assert.deepEqual(describeProperties(["writeWithoutResponse", "read"]), ["Write without response", "Read"]);
  assert.deepEqual(propertyKeys(null), []);
});

test("battery tones use thresholds and always come with a word", () => {
  assert.equal(batteryTone(null), "unknown");
  assert.equal(batteryTone(87), "good");
  assert.equal(batteryTone(50), "good");
  assert.equal(batteryTone(35), "low");
  assert.equal(batteryTone(20), "low");
  assert.equal(batteryTone(5), "critical");
});

test("service rows name the service and its characteristics", () => {
  const row = serviceRow(0x180f, [{ uuid: 0x2a19, props: ["read"] }]);
  assert.equal(row.name, "Battery");
  assert.equal(row.shortUuid, "0x180F");
  assert.equal(row.characteristics[0].name, "Battery Level");
  assert.equal(row.characteristics[0].shortUuid, "0x2A19");
  assert.equal(row.error, null);
});

test("a custom service keeps its full UUID and has no name", () => {
  const d = describeUuid("A3C87500-8ED3-4BDF-8A39-A01BEBEDE295");
  assert.equal(d.name, null);
  assert.equal(d.shortUuid, "a3c87500-8ed3-4bdf-8a39-a01bebede295");
});

test("counts include unreadable characteristics and blocked services", () => {
  const totals = countServices([
    serviceRow(0x1800, [{ uuid: 0x2a00, props: ["read"] }, { uuid: 0x2a01, props: ["write"] }]),
    serviceRow(0xfff0, [], "blocked"),
    serviceRow(0x180a, [{ uuid: 0x2a29, props: ["read"], error: "cannot read" }]),
  ]);
  assert.deepEqual(totals, { services: 3, characteristics: 3, readable: 2, errors: 2 });
});

test("an advertisement is summarised with names, company and power", () => {
  const adv = summariseAdvertisement({
    name: "Strap",
    uuids: ["0000180d-0000-1000-8000-00805f9b34fb", "not-a-uuid"],
    manufacturer: [[0x004c, new Uint8Array([0x02])]],
    txPower: -8,
    appearance: null,
  });
  assert.equal(adv.services.length, 1, "a malformed UUID is skipped");
  assert.equal(adv.services[0].name, "Heart Rate");
  assert.match(adv.manufacturer[0].company ?? "", /Apple/);
  assert.equal(adv.txPower, -8);
  assert.equal(adv.name, "Strap");
});

test("a device with no name gets a plain label", () => {
  assert.equal(displayName(""), "No name shared by the device");
  assert.equal(displayName(null), "No name shared by the device");
  assert.equal(displayName("Strap"), "Strap");
});
