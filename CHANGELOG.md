# Changelog

## 0.1.1 — 2026-11-30
- Published online at https://lance6x5.github.io/handshake/ (GitHub Pages), as well as running from this folder.
- The source is kept on GitHub and synced automatically after every change.

## 0.1.0 — 2026-12-04
- First version: inspect Bluetooth and USB devices you choose, in Chrome or Edge.
- Bluetooth: choose a device (all nearby, or only devices with chosen services), see its name and id, watch its advertisements for six seconds, connect, list every service and characteristic with its properties, read Device Information and Battery Level where the device allows it, and disconnect.
- USB: choose a device, see its vendor and product IDs, class, names, serial number and every configuration, interface and endpoint. Paired devices can be listed again.
- Serial (optional): shows the USB IDs of a serial port. The port is never opened.
- Browser support panel: says what this browser supports and why a device may show fewer details.
- Session log: records every choice and reading, is kept on this computer, and exports as JSON.
- Animations: a radar pulse while the chooser is open, a service tree that expands with a stagger, a connection progress track, count-up numbers, a battery ring that draws in, and a celebration on the first full read. Sound is off by default.
- Light and dark themes, reduced-motion support, and offline use after the first visit.
