/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// Phone-sized viewport (390 px wide). Resolves to [{ name, ok, detail? }].
(async () => {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), ...(detail ? { detail } : {}) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep(400);
  const overflow = document.documentElement.scrollWidth - window.innerWidth;
  check("no sideways scrolling at phone width", overflow <= 1, `overflows by ${overflow}px`);
  check("the Bluetooth panel is visible on a phone", document.getElementById("panel-bluetooth").getBoundingClientRect().height > 0);
  const targets = Array.from(document.querySelectorAll(".btn, .chip, .tabs button")).filter((el) => el.getClientRects().length > 0);
  const small = targets.filter((el) => el.getBoundingClientRect().height < 43.5);
  check("buttons are at least 44px tall", small.length === 0, small.map((el) => el.textContent.trim()).join(", "));
  document.getElementById("tab-support").scrollIntoView({ inline: "end", block: "nearest" });
  check("the last tab can be scrolled into view", document.getElementById("tab-support").getBoundingClientRect().right <= window.innerWidth + 1);
  return results;
})()
