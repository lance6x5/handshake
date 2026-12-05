/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatUsbId, formatVidPid, classLabel, formatClass, formatUsbVersion, directionLabel } from "../../src/lib/usb-format.js";

test("USB IDs are four upper-case hex digits with a 0x prefix", () => {
  assert.equal(formatUsbId(0x46d), "0x046D");
  assert.equal(formatUsbId(0xffff), "0xFFFF");
  assert.equal(formatUsbId(0), "0x0000");
  assert.throws(() => formatUsbId(0x10000), RangeError);
  assert.throws(() => formatUsbId(-1), RangeError);
  assert.throws(() => formatUsbId(1.5), RangeError);
});

test("vendor and product are joined the way lsusb shows them", () => {
  assert.equal(formatVidPid(0x046d, 0xc52b), "046D:C52B");
  assert.equal(formatVidPid(0x1, 0x2), "0001:0002");
  assert.throws(() => formatVidPid(0x10000, 1), RangeError);
});

test("base class codes map to USB-IF names", () => {
  assert.equal(classLabel(0x03), "Human interface (HID)");
  assert.equal(classLabel(0x08), "Mass storage");
  assert.equal(classLabel(0xef), "Miscellaneous");
  assert.equal(classLabel(0xff), "Vendor specific");
  assert.equal(classLabel(0x42), "Reserved");
  assert.equal(classLabel(999), "Unknown");
});

test("a class is shown as hex plus its name", () => {
  assert.equal(formatClass(0xef), "0xEF · Miscellaneous");
  assert.equal(formatClass(0), "0x00 · Per interface (see each interface)");
});

test("USB release numbers read like 2.0 or 3.2", () => {
  assert.equal(formatUsbVersion(2, 0), "2.0");
  assert.equal(formatUsbVersion(3, 2, 0), "3.2");
  assert.equal(formatUsbVersion(3, 1, 1), "3.1.1");
});

test("endpoint direction is explained in words", () => {
  assert.match(directionLabel("in"), /device to computer/);
  assert.match(directionLabel("out"), /computer to device/);
});
