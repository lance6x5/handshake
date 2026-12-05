/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// Run after a reload: the saved state must still be there. Resolves to [{ name, ok }].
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

  const stored = JSON.parse(localStorage.getItem("handshake.log.v1") || "[]");
  check("the session log survived the reload", stored.length > 0 && stored.some((/** @type {any} */ e) => e.kind === "export"));
  check("the theme choice survived the reload", localStorage.getItem("handshake.theme") === document.documentElement.dataset.theme);
  check("the sound choice survived the reload (off)", $("sound-toggle").getAttribute("aria-pressed") === "false");

  $("tab-log").click();
  check("the log tab shows every stored entry", await waitFor(() => document.querySelectorAll("#log-list .log-item").length === Math.min(stored.length, 300)));

  // Two-step clear: the first press arms it, the second deletes.
  $("log-clear").click();
  check("the first clear press asks for a second", $("log-clear").textContent.includes("Press again"));
  $("log-clear").click();
  check("the second clear press empties the log", await waitFor(() => JSON.parse(localStorage.getItem("handshake.log.v1") || "null")?.length === 0));
  check("an empty log shows the empty state", await waitFor(() => !$("log-empty").hidden));

  return results;
})()
