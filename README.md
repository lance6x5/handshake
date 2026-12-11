# Handshake

Handshake shows what a Bluetooth or USB device tells a browser: its name, its id, its services and characteristics, and its USB IDs, class and configurations. It only sees the devices you pick in the browser's own chooser.

Use it online: https://lance6x5.github.io/handshake/

## Browser support

| Technology | Chrome and Edge (desktop) | Chrome (Android) | Safari, Firefox, iPhone and iPad |
| --- | --- | --- | --- |
| Web Bluetooth | Yes, on a secure page | Yes, on a secure page | No |
| WebUSB | Yes, on a secure page | Yes, on a secure page | No |
| Web Serial (optional) | Yes, on a secure page | No | No |

The page needs https:// (or localhost while developing). The app's Browser support tab shows what your browser can do and explains why a device may show fewer details.

## Run it on this computer

- Windows: double-click `start.cmd`. It uses Node.js if it's installed, or the PowerShell server that ships with Windows.
- Mac or Linux: run `./start.command` (Node.js 22 or later).
- Or run `node scripts/serve.mjs --open` from this folder. Use `--port=5300` for another port, and `--base=/handshake/` to also serve the app under that sub-path.

Then open http://localhost:5242/.

## Test it

- Unit tests: `node --test "tests/unit/**/*.test.js"` (or `npm test`).
- Type check: `node scripts/typecheck.mjs` (uses the TypeScript copy inside VS Code, so nothing is installed).
- Browser tests: `node scripts/test-browser.mjs`. It needs Chrome or Edge, and runs each suite at the site root and under `/handshake/`. It fails on any HTTP error, console error, or request that leaves the app.

## Privacy

Everything stays on the device. The app has no server and makes no network requests. The session log is stored in this browser's local storage, and an export is a file you save yourself. Serial numbers and other identifiers are shown only to you, and only for the device you chose.

## Files

- `index.html`, `styles.css`: the page.
- `fonts/`: the Exo and Roboto Mono typefaces (SIL Open Font License, see THIRD-PARTY-NOTICES.md).
- `src/app.js`: wiring. `src/bluetooth.js`, `src/usb.js`, `src/serial.js`: browser adapters.
- `src/lib/`: pure logic (UUIDs, names, formats, capability rules, the connection state machine, the session log, motion helpers), all covered by unit tests.
- `src/data/bluetooth-numbers.js`: Bluetooth SIG assigned numbers, converted from the public list (see THIRD-PARTY-NOTICES.md).
- `sw.js`: caches the app shell so it works offline.

## Licence

Copyright (c) 2026 Silverlight DevTech. All rights reserved. See LICENSE.
