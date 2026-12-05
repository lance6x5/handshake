/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectBrowser, capabilityMatrix, DETAIL_LIMITS } from "../../src/lib/capabilities.js";

const UA = {
  chromeWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  edgeWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0",
  safariMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  firefoxWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
  chromeIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0 Mobile/15E148 Safari/604.1",
  operaWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 OPR/110.0.0.0",
  chromeOs: "Mozilla/5.0 (X11; CrOS x86_64 15633.69.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
};

const ALL_APIS = { bluetooth: true, usb: true, serial: true };

test("the browser family, engine and system are read from the user agent", () => {
  assert.deepEqual(detectBrowser(UA.chromeWindows), { family: "chrome", engine: "blink", os: "windows" });
  assert.deepEqual(detectBrowser(UA.edgeWindows), { family: "edge", engine: "blink", os: "windows" });
  assert.deepEqual(detectBrowser(UA.safariMac), { family: "safari", engine: "webkit", os: "mac" });
  assert.deepEqual(detectBrowser(UA.firefoxWindows), { family: "firefox", engine: "gecko", os: "windows" });
  assert.deepEqual(detectBrowser(UA.chromeAndroid), { family: "chrome", engine: "blink", os: "android" });
  assert.deepEqual(detectBrowser(UA.chromeIphone), { family: "chrome", engine: "webkit", os: "ios" });
  assert.deepEqual(detectBrowser(UA.operaWindows), { family: "opera", engine: "blink", os: "windows" });
  assert.deepEqual(detectBrowser(UA.chromeOs), { family: "chrome", engine: "blink", os: "chromeos" });
  assert.deepEqual(detectBrowser(""), { family: "other", engine: "other", os: "other" });
});

test("Chrome or Edge on a secure desktop supports all three technologies", () => {
  for (const ua of [UA.chromeWindows, UA.edgeWindows]) {
    const m = capabilityMatrix({ secureContext: true, userAgent: ua, apis: ALL_APIS });
    assert.equal(m.technologies.bluetooth.supported, true);
    assert.equal(m.technologies.usb.supported, true);
    assert.equal(m.technologies.serial.supported, true);
    assert.equal(m.technologies.bluetooth.status, "available");
  }
});

test("Chrome on Android supports Bluetooth and USB, but not Serial", () => {
  const m = capabilityMatrix({ secureContext: true, userAgent: UA.chromeAndroid, apis: ALL_APIS });
  assert.equal(m.technologies.bluetooth.supported, true);
  assert.equal(m.technologies.usb.supported, true);
  assert.equal(m.technologies.serial.status, "unsupported-os");
});

test("Safari and Firefox do not support these APIs, and say so", () => {
  const safari = capabilityMatrix({ secureContext: true, userAgent: UA.safariMac, apis: ALL_APIS });
  for (const tech of ["bluetooth", "usb", "serial"]) {
    assert.equal(safari.technologies[tech].status, "unsupported-browser");
  }
  assert.match(safari.technologies.bluetooth.reason, /Safari/);
  const firefox = capabilityMatrix({ secureContext: true, userAgent: UA.firefoxWindows, apis: ALL_APIS });
  assert.equal(firefox.technologies.usb.status, "unsupported-browser");
  assert.match(firefox.technologies.usb.reason, /Firefox/);
});

test("no browser on iPhone or iPad can use the APIs", () => {
  const m = capabilityMatrix({ secureContext: true, userAgent: UA.chromeIphone, apis: ALL_APIS });
  assert.equal(m.technologies.bluetooth.status, "unsupported-os");
  assert.equal(m.technologies.usb.status, "unsupported-os");
  assert.equal(m.technologies.serial.status, "unsupported-os");
});

test("an insecure page is reported before a missing API", () => {
  const m = capabilityMatrix({ secureContext: false, userAgent: UA.chromeWindows, apis: { bluetooth: false, usb: false, serial: false } });
  assert.equal(m.technologies.bluetooth.status, "insecure");
  assert.equal(m.technologies.usb.status, "insecure");
  assert.match(m.technologies.usb.reason, /https/);
});

test("a missing API on a secure Chromium page is reported as missing", () => {
  const m = capabilityMatrix({ secureContext: true, userAgent: UA.chromeWindows, apis: { bluetooth: true, usb: false, serial: true } });
  assert.equal(m.technologies.usb.status, "missing-api");
  assert.equal(m.technologies.usb.supported, false);
  assert.equal(m.technologies.bluetooth.supported, true);
});

test("Opera is Chromium-based and says it is not one of the tested browsers", () => {
  const m = capabilityMatrix({ secureContext: true, userAgent: UA.operaWindows, apis: ALL_APIS });
  assert.equal(m.technologies.bluetooth.supported, true);
  assert.match(m.technologies.bluetooth.reason, /one of the tested browsers/);
});

test("the detail limits explain each reason, with no empty text", () => {
  assert.ok(DETAIL_LIMITS.length >= 5);
  for (const item of DETAIL_LIMITS) {
    assert.ok(item.topic.length > 0 && item.text.length > 20);
  }
});
