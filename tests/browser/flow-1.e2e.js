/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// Main flow, run in the page. Resolves to [{ name, ok, detail? }].
(async () => {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), ...(detail ? { detail } : {}) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (id) => document.getElementById(id);
  const waitFor = async (fn, ms = 5000) => {
    const end = Date.now() + ms;
    for (;;) {
      try {
        if (fn()) return true;
      } catch {
        // keep waiting
      }
      if (Date.now() > end) return false;
      await sleep(50);
    }
  };
  const selected = (name) => $(`tab-${name}`).getAttribute("aria-selected") === "true";
  const debug = window.__handshakeDebug;

  check("the page has the app title", document.title.startsWith("Handshake"));
  check("three browser support pills render", document.querySelectorAll("#support-strip .pill").length === 3);
  check("the Bluetooth tab is selected at first", selected("bluetooth"));
  check("the debug hook is present with ?debug=1", Boolean(debug));

  // Keyboard: arrow keys and Home/End move between tabs.
  $("tab-bluetooth").focus();
  $("tab-bluetooth").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  check("ArrowRight moves to the USB tab", await waitFor(() => selected("usb")));
  check("focus follows the arrow key", document.activeElement === $("tab-usb"));
  $("tab-usb").dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
  check("End moves to the last tab", await waitFor(() => selected("support")));
  $("tab-support").dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
  await waitFor(() => selected("bluetooth"));

  // Support tab explains each technology.
  $("tab-support").click();
  check("the support tab names Web Bluetooth", await waitFor(() => $("support-body").textContent.includes("Web Bluetooth")));
  check("the support tab explains why details may be missing", $("support-body").textContent.includes("Why a device may show fewer details"));

  // Bluetooth sample: the layout without hardware.
  $("tab-bluetooth").click();
  await waitFor(() => selected("bluetooth"));
  const logBefore = debug.entries().length;
  $("bt-sample").click();
  check("the sample device renders five services", await waitFor(() => document.querySelectorAll("#bt-result .svc").length === 5));
  check("the sample is labelled as a sample", $("bt-result").textContent.includes("Sample, not a real device"));
  check("the service counter counts up to 5", await waitFor(() => $("bt-result").querySelector('[data-role="services"]')?.textContent === "5"));
  const head = /** @type {HTMLButtonElement} */ (document.querySelector("#bt-result .svc-head"));
  head.click();
  check("a service row expands", head.getAttribute("aria-expanded") === "true");
  check("expanded characteristics show their names", $("bt-result").textContent.includes("Device Name"));
  check("the battery counter reaches 87%", await waitFor(() => $("bt-result").querySelector(".battery-value")?.textContent?.startsWith("87")));
  head.click();
  check("the row collapses again", head.getAttribute("aria-expanded") === "false");
  check("the sample writes a sample entry to the log", debug.entries().length > logBefore && debug.entries().some((/** @type {any} */ e) => e.kind === "sample"));

  // Real chooser, opened without a user gesture here: the page must report it, not crash.
  $("bt-choose").click();
  check("the chooser reports what happened", await waitFor(() => $("bt-status").textContent.length > 0 && $("bt-choose").getAttribute("aria-busy") !== "true", 8000), $("bt-status").textContent);
  check("the radar is hidden once the chooser is done", $("bt-radar").hidden === true);

  // Theme: manual toggle, remembered.
  const themeBefore = document.documentElement.dataset.theme;
  $("theme-toggle").click();
  const themeAfter = document.documentElement.dataset.theme;
  check("the theme toggle switches the colour theme", themeAfter !== themeBefore && (themeAfter === "dark" || themeAfter === "light"));
  check("the theme choice is saved", localStorage.getItem("handshake.theme") === themeAfter);

  // Sound toggle: on, then off again.
  $("sound-toggle").click();
  check("the sound toggle turns on", $("sound-toggle").getAttribute("aria-pressed") === "true");
  $("sound-toggle").click();
  check("the sound toggle turns off again", $("sound-toggle").getAttribute("aria-pressed") === "false");

  // USB: the chooser, and the outcome is reported.
  $("tab-usb").click();
  await waitFor(() => selected("usb"));
  $("usb-choose").click();
  check("the USB chooser reports what happened", await waitFor(() => $("usb-status").textContent.length > 0, 8000), $("usb-status").textContent);

  // Session log: entries are listed, and export works.
  $("tab-log").click();
  check("the session log lists entries", await waitFor(() => document.querySelectorAll("#log-list .log-item").length > 0));
  check("the log count is shown", /entr/.test($("log-count").textContent));
  const beforeExport = debug.entries().length;
  $("log-export").click();
  check("export builds the handshake JSON shape", await waitFor(() => debug.lastExport && debug.lastExport.format === "handshake-session-log"));
  const exported = debug.lastExport;
  check("the export has format version 1", exported && exported.formatVersion === 1);
  check("the export names the app and its version", exported && exported.app.name === "Handshake" && typeof exported.app.version === "string");
  check("each exported entry has seq, time, kind and message", exported && exported.entries.every((/** @type {any} */ e) => typeof e.seq === "number" && typeof e.time === "string" && typeof e.kind === "string" && typeof e.message === "string"));
  check("export writes its own entry", await waitFor(() => debug.entries().length > beforeExport));
  check("the saved log matches what the page holds", JSON.parse(localStorage.getItem("handshake.log.v1") || "[]").length === debug.entries().length);

  return results;
})()
