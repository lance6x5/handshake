/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// Browser tests without npm: launches the installed Chrome or Edge headless,
// drives it over the DevTools Protocol with Node's built-in WebSocket, and runs
// the suites in tests/browser/. Each suite runs twice: once at the site root and
// once under /handshake/ (the GitHub Pages address). A suite fails on any HTTP
// error, any console error, or any request that leaves this app's origin.
//   node scripts/test-browser.mjs
// Set CHROME_PATH to use a specific browser.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT, startServer } from "./serve.mjs";

const SUBPATH = "/handshake/";

/** @type {{ name: string, url: string, script: string, reloadScript?: string, mobile?: boolean, offlineScript?: string, offline?: boolean }[]} */
const SUITES = [
  // Add a task, reload, and check the saved state survived.
  { name: "main flow", url: "index.html?debug=1", script: "tests/browser/flow-1.e2e.js", reloadScript: "tests/browser/flow-2.e2e.js" },
  // Phone-sized viewport: no sideways scrolling, tabs still reachable.
  { name: "phone layout", url: "index.html?debug=1", script: "tests/browser/layout.e2e.js", mobile: true },
  // Last, because it shuts the server down: cache the app, stop the server,
  // reload, and check the app still works from the service worker alone.
  { name: "offline", url: "index.html?debug=1", script: "tests/browser/offline-1.e2e.js", offlineScript: "tests/browser/offline-2.e2e.js", offline: true },
];

const TIMEOUT_MS = 90_000;

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(/** @type {string} */ (p)));
  if (!found) throw new Error("No Chrome or Edge found. Set CHROME_PATH.");
  return /** @type {string} */ (found);
}

class Cdp {
  /** @param {string} wsUrl */
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });
    return new Cdp(ws);
  }
  /** @param {WebSocket} ws */
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    /** @type {Map<number, { resolve: (v: any) => void, reject: (e: Error) => void }>} */
    this.pending = new Map();
    /** @type {((msg: any) => void)[]} */
    this.listeners = [];
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(String(e.data));
      if (msg.id && this.pending.has(msg.id)) {
        const p = /** @type {any} */ (this.pending.get(msg.id));
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else {
        for (const l of this.listeners) l(msg);
      }
    });
  }
  /** @param {string} method @param {object} [params] @returns {Promise<any>} */
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  /** @param {string} expression */
  async evaluate(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  close() {
    this.ws.close();
  }
}

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // One server answers both the root and the /handshake/ sub-path.
  const server = await startServer({ port: 0, base: SUBPATH });
  const port = /** @type {import("node:net").AddressInfo} */ (server.address()).port;
  const origin = `http://127.0.0.1:${port}`;
  const base = origin + "/";
  const subBase = origin + SUBPATH;

  // A throwaway browser profile outside the project, removed afterwards.
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "handshake-test-"));
  const browserPath = findBrowser();
  const browser = spawn(
    browserPath,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--disable-background-networking",
      "--disable-component-update",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Browser didn't start")), TIMEOUT_MS);
    browser.stderr.on("data", (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    browser.once("exit", (code) => reject(new Error(`Browser exited (${code})`)));
  });
  const debugPort = new URL(wsUrl).port;

  let failed = 0;
  let passed = 0;
  try {
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const page = targets.find((/** @type {any} */ t) => t.type === "page");
    const cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    await cdp.send("Network.enable");
    await cdp.send("Log.enable");

    /** @type {string[]} */
    const consoleErrors = [];
    /** @type {string[]} */
    const badRequests = [];
    /** @type {string[]} */
    const failedLoads = [];
    /** @param {string} url */
    const allowedUrl = (url) => url.startsWith(origin + "/") || url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("about:");
    cdp.listeners.push((msg) => {
      if (msg.method === "Runtime.exceptionThrown") consoleErrors.push(msg.params.exceptionDetails.exception?.description ?? "exception");
      if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        consoleErrors.push(msg.params.args.map((/** @type {any} */ a) => a.value ?? a.description).join(" "));
      }
      // Policy blocks (Content Security Policy) and browser-level errors arrive here.
      if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
        consoleErrors.push(`${msg.params.entry.text} ${msg.params.entry.url ?? ""}`.trim());
      }
      if (msg.method === "Network.requestWillBeSent") {
        const url = msg.params.request.url;
        if (!allowedUrl(url)) badRequests.push(url);
      }
      if (msg.method === "Network.responseReceived") {
        const { status, url } = msg.params.response;
        if (status >= 400) badRequests.push(`HTTP ${status} ${url}`);
      }
      if (msg.method === "Network.loadingFailed" && !msg.params.canceled) {
        failedLoads.push(msg.params.errorText ?? "failed");
      }
    });

    console.log(`Browser: ${browserPath}`);
    const mounts = [
      { label: "at the site root", base },
      { label: "under /handshake/", base: subBase },
    ];
    for (const [mountIndex, mount] of mounts.entries()) {
      const lastMount = mountIndex === mounts.length - 1;
      for (const suite of SUITES) {
        if (suite.offline && !lastMount) continue;
        consoleErrors.length = 0;
        badRequests.length = 0;
        failedLoads.length = 0;
        const url = mount.base + suite.url;
        /** @type {{ name: string, ok: boolean, detail?: string }[]} */
        let results;
        try {
          if (suite.mobile) {
            await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
          } else {
            await cdp.send("Emulation.clearDeviceMetricsOverride");
          }
          await navigate(cdp, url);
          results = await cdp.evaluate(fs.readFileSync(path.join(ROOT, suite.script), "utf8"));
          if (suite.reloadScript) {
            await cdp.send("Page.reload", { ignoreCache: false });
            await waitLoaded(cdp, url);
            results.push(...(await cdp.evaluate(fs.readFileSync(path.join(ROOT, suite.reloadScript), "utf8"))));
          }
          if (suite.offlineScript) {
            server.closeAllConnections();
            await new Promise((r) => server.close(r));
            const down = await fetch(url).then(() => false, () => true);
            results.push({ name: "the local server is stopped", ok: down });
            failedLoads.length = 0;
            await cdp.send("Page.reload", { ignoreCache: false });
            await waitLoaded(cdp, url);
            results.push(...(await cdp.evaluate(fs.readFileSync(path.join(ROOT, suite.offlineScript), "utf8"))));
            // Requests to the stopped server are expected to fail; the checks above prove
            // the page was served from the service worker.
            failedLoads.length = 0;
          }
        } catch (err) {
          results = [{ name: "suite ran to the end", ok: false, detail: err instanceof Error ? err.message : String(err) }];
        }
        console.log(`\n${suite.name} (${mount.label})`);
        for (const r of results) {
          console.log(`  ${r.ok ? "ok  " : "FAIL"} ${r.name}${r.detail ? ` (${r.detail})` : ""}`);
          r.ok ? passed++ : failed++;
        }
        for (const e of consoleErrors) {
          console.log(`  FAIL console error: ${e}`);
          failed++;
        }
        for (const b of badRequests) {
          console.log(`  FAIL request problem: ${b}`);
          failed++;
        }
        for (const f of failedLoads) {
          console.log(`  FAIL request failed: ${f}`);
          failed++;
        }
      }
    }
    cdp.close();
  } finally {
    const exited = new Promise((r) => browser.once("exit", r));
    browser.kill();
    server.close();
    await Promise.race([exited, sleep(5000)]);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
}

/** @param {any} cdp @param {string} url */
async function navigate(cdp, url) {
  await cdp.send("Page.navigate", { url });
  await waitLoaded(cdp, url);
}

/** @param {any} cdp @param {string} url */
async function waitLoaded(cdp, url) {
  const deadline = Date.now() + TIMEOUT_MS;
  const loaded = `document.readyState === "complete" && location.href === ${JSON.stringify(url)}`;
  await sleep(150);
  while (!(await cdp.evaluate(loaded).catch(() => false))) {
    if (Date.now() > deadline) throw new Error("page didn't load");
    await sleep(100);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
