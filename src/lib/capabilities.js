/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// What this browser can do. Pure: takes the facts (secure page, user agent,
// which APIs exist) and returns a status for each technology.

/**
 * @typedef {'chrome' | 'edge' | 'opera' | 'safari' | 'firefox' | 'other'} BrowserFamily
 * @typedef {'windows' | 'mac' | 'linux' | 'chromeos' | 'android' | 'ios' | 'other'} OsName
 * @typedef {'blink' | 'webkit' | 'gecko' | 'other'} Engine
 * @typedef {{ family: BrowserFamily, engine: Engine, os: OsName }} BrowserInfo
 * @typedef {'available' | 'insecure' | 'unsupported-browser' | 'unsupported-os' | 'missing-api'} Status
 * @typedef {{ status: Status, supported: boolean, label: string, reason: string }} TechStatus
 * @typedef {{ bluetooth: TechStatus, usb: TechStatus, serial: TechStatus }} Technologies
 * @typedef {{ browser: BrowserInfo, secureContext: boolean, technologies: Technologies }} CapabilityMatrix
 */

/**
 * @param {string} userAgent
 * @returns {BrowserInfo}
 */
export function detectBrowser(userAgent) {
  const ua = userAgent || "";
  /** @type {OsName} */
  let os = "other";
  if (/Android/.test(ua)) os = "android";
  else if (/iPhone|iPad|iPod/.test(ua)) os = "ios";
  else if (/CrOS/.test(ua)) os = "chromeos";
  else if (/Windows/.test(ua)) os = "windows";
  else if (/Macintosh|Mac OS X/.test(ua)) os = "mac";
  else if (/Linux/.test(ua)) os = "linux";

  /** @type {BrowserFamily} */
  let family = "other";
  if (/Edg(A|iOS|e)?\//.test(ua)) family = "edge";
  else if (/OPR\/|OPiOS\/|Opera/.test(ua)) family = "opera";
  else if (/Firefox\/|FxiOS\//.test(ua)) family = "firefox";
  else if (/Chrome\/|CriOS\//.test(ua)) family = "chrome";
  else if (/Safari\//.test(ua)) family = "safari";

  /** @type {Engine} */
  let engine = "other";
  if (os === "ios" || family === "safari") engine = "webkit";
  else if (family === "chrome" || family === "edge" || family === "opera") engine = "blink";
  else if (family === "firefox") engine = "gecko";

  return { family, engine, os };
}

/** @type {Record<Status, string>} */
const LABELS = {
  available: "Supported",
  insecure: "Needs a secure page",
  "unsupported-browser": "Not in this browser",
  "unsupported-os": "Not on this kind of device",
  "missing-api": "Turned off or not found",
};

/**
 * @param {'bluetooth' | 'usb' | 'serial'} tech
 * @param {BrowserInfo} browser
 * @param {boolean} secureContext
 * @param {boolean} present
 * @returns {TechStatus}
 */
function judge(tech, browser, secureContext, present) {
  /** @type {Status} */
  let status = "available";
  const onPhone = browser.os === "android" || browser.os === "ios";
  if (tech === "serial" ? onPhone : browser.os === "ios") {
    status = "unsupported-os";
  } else if (browser.engine !== "blink") {
    status = "unsupported-browser";
  } else if (!secureContext) {
    status = "insecure";
  } else if (!present) {
    status = "missing-api";
  }
  return {
    status,
    supported: status === "available",
    label: LABELS[status],
    reason: reasonFor(tech, status, browser),
  };
}

/**
 * @param {'bluetooth' | 'usb' | 'serial'} tech
 * @param {Status} status
 * @param {BrowserInfo} browser
 */
function reasonFor(tech, status, browser) {
  const name = { bluetooth: "Web Bluetooth", usb: "WebUSB", serial: "Web Serial" }[tech];
  switch (status) {
    case "available":
      return browser.family === "opera"
        ? `${name} is available. Opera is Chromium-based, so it usually works; it isn't one of the tested browsers.`
        : `${name} is available in this browser.`;
    case "insecure":
      return `${name} only works on a secure page (https://, or localhost while developing). Open this page from its https address.`;
    case "unsupported-browser":
      return browser.family === "safari"
        ? `Safari doesn't implement ${name}. Use Chrome or Edge on a computer or on Android.`
        : browser.family === "firefox"
          ? `Firefox doesn't implement ${name}. Use Chrome or Edge.`
          : `${name} needs a Chromium-based browser such as Chrome or Edge.`;
    case "unsupported-os":
      return tech === "serial"
        ? "Web Serial works in Chrome and Edge on desktop computers, not on phones or tablets."
        : "No browser on iPhone or iPad can use this. Apple's system browsers don't expose the Bluetooth or USB APIs.";
    case "missing-api":
      return `This browser has no ${name} object. It may be turned off by a policy or a flag.`;
  }
}

/**
 * @param {{ secureContext: boolean, userAgent: string, apis: { bluetooth: boolean, usb: boolean, serial: boolean } }} env
 * @returns {CapabilityMatrix}
 */
export function capabilityMatrix(env) {
  const browser = detectBrowser(env.userAgent);
  return {
    browser,
    secureContext: env.secureContext,
    technologies: {
      bluetooth: judge("bluetooth", browser, env.secureContext, env.apis.bluetooth),
      usb: judge("usb", browser, env.secureContext, env.apis.usb),
      serial: judge("serial", browser, env.secureContext, env.apis.serial),
    },
  };
}

/** Why a device may show fewer details than you expect. Shown on the support tab. */
export const DETAIL_LIMITS = Object.freeze([
  {
    topic: "Name and services before connecting",
    text: "Most devices only advertise a name and a few services. Some advertise nothing that a browser exposes, so the name can be missing.",
  },
  {
    topic: "Services need to be allowed",
    text: "The browser only lets this page read services that are listed in the request. The app asks for common standard services; add any other service UUID under extra services and choose the device again.",
  },
  {
    topic: "Protected services",
    text: "Browsers block some services outright, for example the Bluetooth keyboard and mouse service (HID, 0x1812). Those won't appear, even when the device is connected.",
  },
  {
    topic: "Device Information may be missing",
    text: "Manufacturer, model and firmware are optional services. A device that doesn't have them, or that asks for pairing first, returns nothing.",
  },
  {
    topic: "Connection can be refused",
    text: "A device that is already connected to another phone or computer, is asleep or is out of range will refuse the connection.",
  },
  {
    topic: "USB devices can hide their strings",
    text: "Manufacturer and product names are read from the device descriptor. Some devices leave them out, and the serial number is often blank.",
  },
]);
