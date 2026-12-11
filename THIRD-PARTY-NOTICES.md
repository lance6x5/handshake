# Third-party notices

## Bluetooth SIG assigned numbers

`src/data/bluetooth-numbers.js` holds the 16-bit service UUIDs, characteristic UUIDs and company identifiers from the Bluetooth SIG public assigned-numbers lists, retrieved 2026-12-04 from https://bitbucket.org/bluetooth-SIG/public (files `assigned_numbers/uuids/service_uuids.yaml`, `assigned_numbers/uuids/characteristic_uuids.yaml` and `assigned_numbers/company_identifiers/company_identifiers.yaml`). Only the numbers and names were kept, and the file was converted to JavaScript.

The Bluetooth SIG notice in those files applies: "This document, regardless of its title or content, is not a Bluetooth Specification." The furnishing of the document does not grant any licence to any intellectual property of Bluetooth SIG or its members. Bluetooth is a trademark of Bluetooth SIG, Inc.

The data is used only to label numbers the browser reports. It is not a copy of any Bluetooth specification.

## Fonts: Exo and Roboto Mono

The files in `fonts/` are the Latin subsets of two typefaces, taken unmodified from the Fontsource packages `@fontsource/exo` 5.3.1 and `@fontsource/roboto-mono` 5.3.1 (https://cdn.jsdelivr.net/npm/@fontsource/), retrieved 2026-12-11. Both are licensed under the SIL Open Font License, Version 1.1 (https://openfontlicense.org).

- Exo: Copyright 2017 The Exo Project Authors (https://github.com/NDISCOVER/Exo-1.0).
- Roboto Mono: Copyright 2015 The Roboto Mono Project Authors (https://github.com/googlefonts/robotomono).

| File | SHA-256 |
| --- | --- |
| `fonts/exo-latin-400-normal.woff2` | `54be207d1f76e357721a5a6f203e5a2e62cdc6857b6ac2fb529ff675cfc337cc` |
| `fonts/exo-latin-500-normal.woff2` | `b521d675b5686f5ef18de81b08265ea82458f0752ed9514339f3ecb2ee161e34` |
| `fonts/exo-latin-700-normal.woff2` | `2551840e57fde2f6a58f300f364a798be1ca8bd49753777adca5f74f41102777` |
| `fonts/roboto-mono-latin-400-normal.woff2` | `e03013e0baa5690a803c188da2214d920c3245b25ad78421ecc8ae86cd842ae9` |
| `fonts/roboto-mono-latin-500-normal.woff2` | `ce7027efa5c894e8b244b0ca05ec121b6a85655957afd9c76c59b56910de7d4e` |
| `fonts/roboto-mono-latin-700-normal.woff2` | `283fbef73f42c21722c5a3efc7a44b0c38aac1ada665602b2144c13ed58c0e99` |

The SIL Open Font License permits using, bundling and redistributing the fonts with software, provided they are not sold on their own and the copyright notice and licence travel with them. The fonts keep their own names and licence; the rest of Handshake is covered by LICENSE.
