/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// A made-up device so the layout can be seen without hardware. It is labelled
// "Sample" everywhere it appears and is never logged as a real device.

import { serviceRow, summariseAdvertisement } from "./lib/bt-model.js";

/** @returns {import("./bluetooth.js").BtSnapshot} */
export function sampleBluetoothSnapshot() {
  return {
    id: "sample-device-0001",
    name: "Sample heart-rate strap (demo)",
    isSample: true,
    advertised: summariseAdvertisement({
      name: "Sample heart-rate strap (demo)",
      uuids: ["0000180d-0000-1000-8000-00805f9b34fb", "0000180f-0000-1000-8000-00805f9b34fb"],
      manufacturer: [[0x0059, new Uint8Array([0x01, 0x2a, 0x00, 0x03])]],
      txPower: -8,
      appearance: 0x0341,
    }),
    info: {
      manufacturer: { value: "Sample Sensors Ltd", note: null },
      model: { value: "HR-100", note: null },
      firmware: { value: "1.2.3", note: null },
      serial: { value: null, note: "Not shared by this device." },
    },
    battery: { level: 87, note: null },
    services: [
      serviceRow(0x1800, [
        { uuid: 0x2a00, props: ["read"] },
        { uuid: 0x2a01, props: ["read"] },
      ]),
      serviceRow(0x180d, [
        { uuid: 0x2a37, props: ["notify"] },
        { uuid: 0x2a38, props: ["read"] },
        { uuid: 0x2a39, props: ["write"] },
      ]),
      serviceRow(0x180a, [
        { uuid: 0x2a29, props: ["read"] },
        { uuid: 0x2a24, props: ["read"] },
        { uuid: 0x2a26, props: ["read"] },
      ]),
      serviceRow(0x180f, [{ uuid: 0x2a19, props: ["read", "notify"] }]),
      serviceRow(0xfff0, [{ uuid: 0xfff1, props: ["write", "writeWithoutResponse"] }], "Protected: the browser didn't allow reads."),
    ],
    readError: null,
  };
}
