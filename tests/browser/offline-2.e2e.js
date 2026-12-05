/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// After a reload with the server stopped: the app must still run from the cache.
(async () => {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), ...(detail ? { detail } : {}) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  check("the page shell rendered offline", Boolean(document.getElementById("tab-bluetooth")));
  check("the app script ran offline", Boolean(/** @type {any} */ (window).__handshakeDebug));
  document.getElementById("bt-sample").click();
  let rows = 0;
  for (let i = 0; i < 60 && rows === 0; i++) {
    rows = document.querySelectorAll("#bt-result .svc").length;
    if (!rows) await sleep(50);
  }
  check("the sample device works offline", rows > 0);
  return results;
})()
