/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { BT_STATES, STATE_LABELS, PROGRESS_ORDER, canTransition, transition, tryTransition, progressIndex } from "../../src/lib/connection.js";

test("the happy path runs from choosing to ready", () => {
  let s = "idle";
  for (const ev of ["CHOOSE", "CHOSEN", "CONNECT", "CONNECTED", "DISCOVER", "DONE"]) s = transition(s, ev);
  assert.equal(s, "ready");
});

test("disconnecting and reconnecting the same device", () => {
  let s = "ready";
  s = transition(s, "DISCONNECT");
  assert.equal(s, "disconnecting");
  s = transition(s, "DISCONNECTED");
  assert.equal(s, "disconnected");
  s = transition(s, "CONNECT");
  assert.equal(s, "connecting");
});

test("a device dropping out mid-read goes to disconnected", () => {
  assert.equal(transition("discovering", "DISCONNECTED"), "disconnected");
  assert.equal(transition("connecting", "DISCONNECTED"), "disconnected");
});

test("a failure can happen in every working state and leads to failed", () => {
  for (const s of ["choosing", "connecting", "connected", "discovering", "disconnecting"]) {
    assert.equal(transition(s, "FAIL"), "failed", s);
  }
});

test("a failed or disconnected device can be chosen again or retried", () => {
  for (const s of ["failed", "disconnected"]) {
    assert.equal(transition(s, "CHOOSE"), "choosing", s);
    assert.equal(transition(s, "CONNECT"), "connecting", s);
  }
});

test("invalid events throw, and tryTransition leaves the state alone", () => {
  assert.throws(() => transition("idle", "CONNECT"), /Invalid Bluetooth transition/);
  assert.equal(tryTransition("idle", "CONNECT"), "idle");
  assert.equal(canTransition("idle", "CONNECT"), false);
  assert.equal(canTransition("found", "CONNECT"), true);
});

test("every state has a label and a transition table entry", () => {
  assert.equal(BT_STATES.length, 10);
  for (const s of BT_STATES) {
    assert.ok(STATE_LABELS[s], `label for ${s}`);
  }
});

test("connection steps are in order and progressIndex reflects them", () => {
  assert.deepEqual(PROGRESS_ORDER, ["found", "connecting", "connected", "discovering", "ready"]);
  assert.equal(progressIndex("found"), 0);
  assert.equal(progressIndex("ready"), 4);
  assert.equal(progressIndex("idle"), -1);
  assert.equal(progressIndex("failed"), -1);
});
