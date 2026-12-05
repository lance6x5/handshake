/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// Before the server is stopped: the service worker must control the page and have cached the shell.
(async () => {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), ...(detail ? { detail } : {}) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let controlled = false;
  for (let i = 0; i < 100 && !controlled; i++) {
    controlled = navigator.serviceWorker.controller !== null;
    if (!controlled) await sleep(100);
  }
  check("a service worker controls the page", controlled);
  const names = await caches.keys();
  const name = names.find((n) => n.startsWith("handshake-"));
  check("the app shell is in the cache", Boolean(name));
  const cached = name ? await (await caches.open(name)).keys() : [];
  check("the shell files are cached", cached.length >= 20, `${cached.length} files`);
  return results;
})()
