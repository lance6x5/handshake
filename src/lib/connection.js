/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// State machine for the Bluetooth connection shown in the app. Pure: the UI
// sends an event and renders whatever state comes back.

/** @typedef {'idle' | 'choosing' | 'found' | 'connecting' | 'connected' | 'discovering' | 'ready' | 'disconnecting' | 'disconnected' | 'failed'} BtState */
/** @typedef {'CHOOSE' | 'CHOSEN' | 'CANCEL' | 'CONNECT' | 'CONNECTED' | 'DISCOVER' | 'DONE' | 'DISCONNECT' | 'DISCONNECTED' | 'FAIL'} BtEvent */

/** @type {Record<BtState, Partial<Record<BtEvent, BtState>>>} */
const TABLE = {
  idle: { CHOOSE: "choosing" },
  choosing: { CHOSEN: "found", CANCEL: "idle", FAIL: "failed" },
  found: { CHOOSE: "choosing", CONNECT: "connecting" },
  connecting: { CONNECTED: "connected", FAIL: "failed", DISCONNECTED: "disconnected" },
  connected: { CHOOSE: "choosing", DISCOVER: "discovering", DISCONNECT: "disconnecting", DISCONNECTED: "disconnected", FAIL: "failed" },
  discovering: { CHOOSE: "choosing", DONE: "ready", DISCONNECT: "disconnecting", DISCONNECTED: "disconnected", FAIL: "failed" },
  ready: { CHOOSE: "choosing", DISCONNECT: "disconnecting", DISCONNECTED: "disconnected" },
  disconnecting: { DISCONNECTED: "disconnected", FAIL: "failed" },
  disconnected: { CHOOSE: "choosing", CONNECT: "connecting" },
  failed: { CHOOSE: "choosing", CONNECT: "connecting" },
};

/** @type {readonly BtState[]} */
export const BT_STATES = Object.freeze(/** @type {BtState[]} */ (Object.keys(TABLE)));

/** @type {Readonly<Record<BtState, string>>} */
export const STATE_LABELS = Object.freeze({
  idle: "Nothing chosen",
  choosing: "Choosing",
  found: "Chosen, not connected",
  connecting: "Connecting",
  connected: "Connected",
  discovering: "Reading services",
  ready: "Ready",
  disconnecting: "Disconnecting",
  disconnected: "Disconnected",
  failed: "Failed",
});

/** Order in which the connection steps are shown. */
export const PROGRESS_ORDER = Object.freeze(/** @type {BtState[]} */ (["found", "connecting", "connected", "discovering", "ready"]));

/**
 * @param {BtState} state
 * @param {BtEvent} event
 * @returns {boolean}
 */
export function canTransition(state, event) {
  return TABLE[state][event] !== undefined;
}

/**
 * @param {BtState} state
 * @param {BtEvent} event
 * @returns {BtState}
 */
export function transition(state, event) {
  const next = TABLE[state][event];
  if (!next) throw new Error(`Invalid Bluetooth transition: ${state} on ${event}`);
  return next;
}

/**
 * Like transition(), but an event that doesn't apply leaves the state alone.
 * @param {BtState} state
 * @param {BtEvent} event
 * @returns {BtState}
 */
export function tryTransition(state, event) {
  return TABLE[state][event] ?? state;
}

/**
 * Position of a state in the connection steps, or -1 when none applies.
 * @param {BtState} state
 */
export function progressIndex(state) {
  return PROGRESS_ORDER.indexOf(state);
}
