/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { describeError, inputError } from "../../src/lib/errors.js";

test("a cancelled chooser explains that no device was chosen", () => {
  const d = describeError({ name: "NotFoundError", message: "User cancelled" });
  assert.equal(d.title, "No device chosen");
  assert.equal(d.name, "NotFoundError");
  assert.match(d.hint, /Only the device you pick/);
});

test("each known DOMException has a title, a message and a next step", () => {
  for (const name of ["NotAllowedError", "SecurityError", "NetworkError", "AbortError", "InvalidStateError", "NotSupportedError", "NotReadableError"]) {
    const d = describeError({ name, message: "x" });
    assert.ok(d.title && d.message && d.hint, name);
    assert.notEqual(d.title, "Something went wrong", name);
  }
});

test("a blocked service is explained as a browser rule", () => {
  const d = describeError({ name: "SecurityError" });
  assert.equal(d.title, "Blocked by the browser");
  assert.match(d.hint, /protected/);
});

test("input errors show their own message", () => {
  const e = inputError("These are not Bluetooth UUIDs: bogus.");
  const d = describeError(e);
  assert.equal(d.title, "Check the input");
  assert.equal(d.message, "These are not Bluetooth UUIDs: bogus.");
  assert.equal(e.name, "InputError");
});

test("unknown errors and odd values get a generic message, never a crash", () => {
  assert.equal(describeError({ name: "Weird", message: "boom" }).message, "boom");
  assert.equal(describeError(new Error("")).message, "The action could not be completed.");
  assert.equal(describeError(null).title, "Something went wrong");
  assert.equal(describeError("text").title, "Something went wrong");
  assert.equal(describeError({ name: "constructor" }).title, "Something went wrong");
});
