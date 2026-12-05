/* Handshake · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Motion helpers. The maths is pure (and tested). The DOM helpers show final
// values straight away when the person has asked for reduced motion.

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

/** @returns {boolean} */
export function prefersReducedMotion() {
  return typeof matchMedia === "function" && matchMedia(REDUCED_QUERY).matches;
}

/** @param {number} t */
export function easeOutCubic(t) {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

/**
 * @param {number} from
 * @param {number} to
 * @param {number} t progress from 0 to 1
 */
export function interpolate(from, to, t) {
  return from + (to - from) * easeOutCubic(t);
}

/**
 * Delay for the Nth item of a staggered list, capped so long lists still finish quickly.
 * @param {number} index @param {number} [step] @param {number} [cap]
 */
export function staggerDelayMs(index, step = 55, cap = 660) {
  return Math.min(Math.max(0, index) * step, cap);
}

/**
 * Counts an element's number to a new value. The last value is kept in
 * data-value, so the next change counts from there.
 * @param {HTMLElement} el
 * @param {number} to
 * @param {{ duration?: number, format?: (n: number) => string }} [opts]
 */
export function animateNumber(el, to, opts = {}) {
  const { duration = 800, format = (n) => String(Math.round(n)) } = opts;
  const from = Number(el.dataset.value ?? 0) || 0;
  el.dataset.value = String(to);
  if (prefersReducedMotion() || from === to) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  /** @param {number} now */
  const frame = (now) => {
    const t = (now - start) / duration;
    if (t >= 1) {
      el.textContent = format(to);
      return;
    }
    el.textContent = format(interpolate(from, to, t));
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/**
 * A short burst of particles over the page, on one temporary canvas.
 * Does nothing with reduced motion.
 * @param {{ count?: number, duration?: number }} [opts]
 */
export function celebrate(opts = {}) {
  if (prefersReducedMotion()) return;
  const { count = 70, duration = 1100 } = opts;
  const colours = ["#4339C9", "#7C6CFF", "#2BB673", "#F5B642", "#FF7A90"];
  const canvas = document.createElement("canvas");
  canvas.className = "burst";
  canvas.setAttribute("aria-hidden", "true");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  document.body.append(canvas);

  const cx = width / 2;
  const cy = height * 0.28;
  const parts = Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 4 + Math.random() * 6;
    return {
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      r: 3 + Math.random() * 3,
      colour: colours[i % colours.length],
    };
  });
  const start = performance.now();
  /** @param {number} now */
  const frame = (now) => {
    const t = now - start;
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.max(0, 1 - t / duration);
    for (const p of parts) {
      p.vy += 0.22;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.99;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t < duration) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}

/** @type {AudioContext | null} */
let audio = null;

/**
 * Two soft notes. Only called from the sound toggle or a milestone while
 * sound is on, and sound is off by default.
 */
export function chime() {
  try {
    const w = /** @type {any} */ (window);
    const Ctx = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    const ctx = /** @type {AudioContext} */ (audio);
    if (ctx.state === "suspended") ctx.resume();
    const t0 = ctx.currentTime;
    for (const [freq, delay] of [
      [659.25, 0],
      [987.77, 0.14],
    ]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + delay);
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + 0.65);
    }
  } catch {
    // Sound is an extra; a browser without audio just stays quiet.
  }
}
