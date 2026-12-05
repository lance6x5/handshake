/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Colour theme choice. The default follows the system (prefers-color-scheme);
// a manual choice is remembered in localStorage under THEME_KEY.

export const THEME_KEY = "handshake.theme";

/**
 * @param {string | null} raw
 * @returns {'light' | 'dark' | null} null means "follow the system"
 */
export function parseStoredTheme(raw) {
  return raw === "light" || raw === "dark" ? raw : null;
}

/**
 * @param {'light' | 'dark' | null} stored
 * @param {boolean} prefersDark
 * @returns {'light' | 'dark'}
 */
export function resolveTheme(stored, prefersDark) {
  if (stored) return stored;
  return prefersDark ? "dark" : "light";
}

/** @param {'light' | 'dark'} resolved */
export function toggledTheme(resolved) {
  return resolved === "dark" ? "light" : "dark";
}
