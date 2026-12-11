/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// Checks the project's own rules: versions agree, the header comment is on every
// first-party file, URLs are relative, the content security policy is in place,
// and the palette meets WCAG AA contrast.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { APP_VERSION, APP_NAME } from "../../src/version.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const pkg = JSON.parse(read("package.json"));

/** Lists files under a folder, skipping vendored data and dot folders. */
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel, out);
    else out.push(rel.split(path.sep).join("/"));
  }
  return out;
}

test("package.json, version.js and sw.js carry the same version", () => {
  const sw = read("sw.js");
  const swVersion = /const VERSION = "([^"]+)"/.exec(sw)?.[1];
  assert.equal(pkg.version, APP_VERSION);
  assert.equal(swVersion, pkg.version);
});

test("the changelog starts with a dated entry for the current version", () => {
  const lines = read("CHANGELOG.md").split("\n");
  assert.equal(lines[0], "# Changelog");
  assert.match(lines[2], /^## (\d+\.\d+\.\d+) — \d{4}-\d{2}-\d{2}$/);
  assert.equal(lines[2].split(" ")[1], pkg.version);
});

test("package metadata matches the brief", () => {
  assert.equal(pkg.name, "handshake");
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, "module");
  assert.equal(pkg.license, "UNLICENSED");
  assert.equal(pkg.author, "Silverlight DevTech");
  assert.deepEqual(pkg.dependencies ?? {}, {});
  assert.equal(APP_NAME, "Handshake");
});

test("the README gives the GitHub Pages address", () => {
  assert.match(read("README.md"), /Use it online: https:\/\/lance6x5\.github\.io\/handshake\/$/m);
});

test("every first-party source file starts with the copyright header", () => {
  const files = [
    ...walk("src").filter((f) => f.endsWith(".js") && !f.startsWith("src/data/")),
    ...walk("scripts").filter((f) => /\.(mjs|ps1)$/.test(f)),
    ...walk("tests").filter((f) => f.endsWith(".js") && !f.includes("fixtures")),
    "sw.js",
    "styles.css",
    "index.html",
    "start.cmd",
    "start.command",
    "icon.svg",
  ];
  const header = "Handshake · © 2026 Silverlight DevTech. All rights reserved.";
  for (const f of files) {
    const head = read(f).split("\n").slice(0, 3).join("\n");
    assert.ok(head.includes(header), `missing header in ${f}`);
  }
});

test("the page's Content Security Policy is strict and has no inline script or style", () => {
  const html = read("index.html");
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] ?? "";
  for (const directive of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'"]) {
    assert.ok(csp.includes(directive), directive);
  }
  assert.equal(csp.includes("unsafe"), false);
  assert.equal(/<script(?![^>]*\bsrc=)/.test(html), false, "no inline script");
  assert.equal(/<style/.test(html), false, "no inline style block");
  assert.equal(/\sstyle=/.test(html), false, "no inline style attributes");
});

test("URLs are relative, so the app works under /handshake/", () => {
  const html = read("index.html");
  assert.equal(/(href|src)="\/(?!\/)/.test(html), false, "no root-relative URL in index.html");
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  for (const icon of manifest.icons) assert.equal(icon.src.startsWith("/"), false);
  assert.match(read("src/app.js"), /register\("sw\.js"\)/);
  for (const m of read("sw.js").matchAll(/"(\/[^"]*)"/g)) {
    assert.fail(`sw.js has a root-relative URL: ${m[1]}`);
  }
  assert.ok(fs.existsSync(path.join(ROOT, ".nojekyll")));
});

test("every local file the page refers to exists", () => {
  const html = read("index.html");
  const refs = [...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    assert.ok(fs.existsSync(path.join(ROOT, ref)), `missing ${ref}`);
  }
});

test("the service worker precaches every file of the app shell", () => {
  const sw = read("sw.js");
  for (const f of walk("fonts")) assert.ok(sw.includes(`"${f}"`), `${f} is not in the offline shell`);
  const shell = [...sw.matchAll(/"([^"]+)"/g)].map((m) => m[1]).filter((s) => s.startsWith("src/") || /\.(html|css|svg|webmanifest|woff2)$/.test(s));
  for (const f of shell) assert.ok(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
  for (const f of walk("src").filter((x) => x.endsWith(".js") && !x.startsWith("src/data/"))) {
    assert.ok(shell.includes(f), `${f} is not in the offline shell`);
  }
});

test("the README and code never use the forbidden names", () => {
  // Built from parts so this file doesn't match itself.
  const banned = [
    new RegExp("r\\u00b2", "i"),
    new RegExp("\\br2\\b", "i"),
    new RegExp("raj" + "at|raj" + "an", "i"),
    new RegExp("cla" + "ude|anthro" + "pic", "i"),
    new RegExp("co-auth" + "ored", "i"),
  ];
  const files = walk(".").filter((f) => !/\.(png|jpg|ico)$/.test(f));
  for (const f of files) {
    const text = read(f);
    for (const re of banned) assert.equal(re.test(text), false, `${re} matched in ${f}`);
  }
});

/** @param {string} css @param {string} selector */
function block(css, selector) {
  const start = css.indexOf(selector + " {");
  assert.ok(start >= 0, `no ${selector} block`);
  return css.slice(start, css.indexOf("}", start));
}

/** @param {string} body @param {string} name */
function token(body, name) {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(body);
  assert.ok(m, `token --${name}`);
  return m[1];
}

/** @param {string} hex */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** @param {string} a @param {string} b */
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("text and controls meet WCAG AA contrast in light and dark themes", () => {
  const css = read("styles.css");
  const light = block(css, ":root");
  const dark = block(css, ':root[data-theme="dark"]');
  for (const [name, body] of [
    ["light", light],
    ["dark", dark],
  ]) {
    const bg = token(body, "bg");
    const surface = token(body, "surface");
    const surface2 = token(body, "surface-2");
    const pairs = [
      ["ink on background", token(body, "ink"), bg, 4.5],
      ["ink on surface", token(body, "ink"), surface, 4.5],
      ["muted on background", token(body, "muted"), bg, 4.5],
      ["muted on surface", token(body, "muted"), surface, 4.5],
      ["muted on surface-2", token(body, "muted"), surface2, 4.5],
      ["accent on surface", token(body, "accent"), surface, 4.5],
      ["accent on surface-2", token(body, "accent"), surface2, 4.5],
      ["signal on surface", token(body, "signal"), surface, 4.5],
      ["signal on surface-2", token(body, "signal"), surface2, 4.5],
      ["warn on surface-2", token(body, "warn"), surface2, 4.5],
      ["ok on surface-2", token(body, "ok"), surface2, 4.5],
      ["control borders on surface (non-text)", token(body, "line-strong"), surface, 3],
      ["control borders on surface-2 (non-text)", token(body, "line-strong"), surface2, 3],
      ["accent-ink on accent", token(body, "accent-ink"), token(body, "accent"), 4.5],
      ["ok on surface", token(body, "ok"), surface, 4.5],
      ["warn on surface", token(body, "warn"), surface, 4.5],
      ["focus ring on background (non-text)", token(body, "focus"), bg, 3],
    ];
    for (const [label, fg, bgColour, min] of pairs) {
      const ratio = contrast(fg, bgColour);
      assert.ok(ratio >= min, `${name}: ${label} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
    }
  }
});

test("the reduced-motion rule turns off loops and count-up motion", () => {
  const css = read("styles.css");
  const start = css.indexOf("@media (prefers-reduced-motion: reduce)");
  assert.ok(start > 0);
  const rule = css.slice(start, css.indexOf("@media (max-width", start));
  assert.match(rule, /animation-iteration-count: 1 !important/);
  // The radar sweep and its blips loop while the chooser is open; with reduced motion they stand still.
  assert.match(rule, /\.radar-sweep \{\s*animation: none/);
  assert.match(rule, /\.radar-blip \{\s*animation: none/);
});
