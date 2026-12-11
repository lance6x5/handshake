/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// Service worker: caches the app shell so it works offline. Network first,
// falling back to the cache. Every URL is relative to this file, so the app
// works at the root of a site or under a sub-folder such as /handshake/.

const VERSION = "0.2.0";
const CACHE = `handshake-${VERSION}`;
const SHELL = [
  "./",
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "icon.svg",
  "fonts/exo-latin-400-normal.woff2",
  "fonts/exo-latin-500-normal.woff2",
  "fonts/exo-latin-700-normal.woff2",
  "fonts/roboto-mono-latin-400-normal.woff2",
  "fonts/roboto-mono-latin-500-normal.woff2",
  "fonts/roboto-mono-latin-700-normal.woff2",
  "src/app.js",
  "src/version.js",
  "src/bluetooth.js",
  "src/usb.js",
  "src/serial.js",
  "src/sample.js",
  "src/render.js",
  "src/data/bluetooth-numbers.js",
  "src/lib/bt-model.js",
  "src/lib/bt-names.js",
  "src/lib/bytes.js",
  "src/lib/capabilities.js",
  "src/lib/connection.js",
  "src/lib/errors.js",
  "src/lib/motion.js",
  "src/lib/session-log.js",
  "src/lib/theme.js",
  "src/lib/usb-format.js",
  "src/lib/uuid.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("handshake-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        const hit = (await cache.match(request)) ?? (await cache.match(request, { ignoreSearch: true }));
        return hit ?? new Response("Offline, and this page isn't saved yet.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }),
  );
});
