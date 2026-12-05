/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Turns browser errors (DOMException names from Web Bluetooth and WebUSB) into
// messages a person can act on. Pure, so the mapping is tested.

/**
 * @typedef {object} FriendlyError
 * @property {string} title
 * @property {string} message
 * @property {string} hint
 * @property {string} name the original error name
 */

/** @type {Readonly<Record<string, { title: string, message: string, hint: string }>>} */
const MESSAGES = Object.freeze({
  NotFoundError: {
    title: "No device chosen",
    message: "The chooser closed without a device.",
    hint: "Choose a device from the list. Only the device you pick is shared with this page.",
  },
  NotAllowedError: {
    title: "Permission is off",
    message: "The browser or the operating system blocked access.",
    hint: "Turn on Bluetooth or USB for this browser in the system settings, and check the site permissions.",
  },
  SecurityError: {
    title: "Blocked by the browser",
    message: "The browser refused this request.",
    hint: "Choosing a device must start from a button press on a secure page. Some services are protected and can't be read at all.",
  },
  NetworkError: {
    title: "Connection failed",
    message: "The device didn't answer.",
    hint: "Turn the device on, bring it closer, and make sure it isn't connected to another phone or computer.",
  },
  AbortError: {
    title: "Stopped",
    message: "The request was cancelled.",
    hint: "Try again when you're ready.",
  },
  InvalidStateError: {
    title: "Device is busy",
    message: "The device isn't in a state that allows this.",
    hint: "Disconnect it, wait a moment, and try again.",
  },
  NotSupportedError: {
    title: "Not supported here",
    message: "This browser doesn't support this action.",
    hint: "The Browser support tab lists what this browser can do.",
  },
  NotReadableError: {
    title: "Device in use",
    message: "Another program has claimed this device.",
    hint: "Close the other program that uses it, then try again.",
  },
});

/**
 * @param {unknown} err
 * @returns {FriendlyError}
 */
export function describeError(err) {
  const name = err && typeof err === "object" && "name" in err ? String(err.name) : "";
  const message = err && typeof err === "object" && "message" in err ? String(err.message) : "";
  if (name === "InputError") {
    return { title: "Check the input", message, hint: "", name };
  }
  const known = Object.prototype.hasOwnProperty.call(MESSAGES, name) ? MESSAGES[name] : undefined;
  if (known) return { ...known, name };
  return {
    title: "Something went wrong",
    message: message || "The action could not be completed.",
    hint: "Try again. If it keeps happening, reload the page.",
    name,
  };
}

/**
 * An error for bad user input, so describeError() shows the message as it is.
 * @param {string} message
 */
export function inputError(message) {
  const err = new Error(message);
  err.name = "InputError";
  return err;
}
