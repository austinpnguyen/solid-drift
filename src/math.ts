import {
  parseColor,
  lerpColor,
  formatColor,
  type LinearColor,
} from "./color.js";

/**
 * Math utilities for everyday animation work.
 *
 * Pure functions: no DOM, no state, SSR-safe. Use them for scroll
 * mapping, random variation, wrapping indices, and frame-rate
 * independent damping.
 */

/**
 * Clamp a value into [min, max]. Throws if min > max.
 */
export function clamp(min: number, max: number, value: number): number {
  if (min > max) {
    throw new Error(`clamp: min (${min}) must not exceed max (${max})`);
  }
  return Math.min(Math.max(value, min), max);
}

/**
 * Map a value from one range to another.
 *
 * ```ts
 * mapRange(0, 1, 0, 100, 0.5) // 50
 * ```
 */
export function mapRange(
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
  value: number,
): number {
  if (inMax === inMin) return outMin;
  const t = (value - inMin) / (inMax - inMin);
  return outMin + (outMax - outMin) * t;
}

/**
 * Snap a value to the nearest multiple of step.
 *
 * ```ts
 * snap(10, 23) // 20
 * ```
 */
export function snap(step: number, value: number): number {
  if (step === 0) return value;
  return Math.round(value / step) * step;
}

/**
 * Snap a value to the nearest point in a list.
 *
 * ```ts
 * snapTo([0, 100, 250], 90) // 100
 * ```
 */
export function snapTo(points: number[], value: number): number {
  if (points.length === 0) return value;
  let best = points[0];
  let bestDist = Math.abs(value - best);
  for (let i = 1; i < points.length; i++) {
    const dist = Math.abs(value - points[i]);
    if (dist < bestDist) {
      bestDist = dist;
      best = points[i];
    }
  }
  return best;
}

/**
 * Wrap a value into [min, max), cycling around. Useful for carousels
 * and infinite indices.
 *
 * ```ts
 * wrap(0, 3, 4)  // 1
 * wrap(0, 3, -1) // 2
 * ```
 */
export function wrap(min: number, max: number, value: number): number {
  const span = max - min;
  if (span <= 0) return min;
  let v = (value - min) % span;
  if (v < 0) v += span;
  return min + v;
}

/**
 * Linear interpolation between a and b.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Frame-rate independent exponential damping.
 *
 * Moves `current` toward `target`; higher `lambda` is snappier.
 * `dt` is seconds since the last frame. This is the same formula
 * behind buttery cursor followers and smooth scroll engines.
 *
 * ```ts
 * // in a rAF tick:
 * current = damp(current, target, 12, dt);
 * ```
 */
export function damp(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Random number in [min, max). With one argument, [0, min).
 */
export function random(min: number, max?: number): number {
  const lo = max === undefined ? 0 : min;
  const hi = max === undefined ? min : max;
  return lo + Math.random() * (hi - lo);
}

const UNIT_RE = /^(-?\d+(?:\.\d+)?)([a-z%]*)$/i;

function tryParseColor(
  input: string,
): { color: LinearColor; format: "hex" | "rgb" | "hsl" } | null {
  const raw = input.trim().toLowerCase();
  try {
    const color = parseColor(input);
    const format = raw.startsWith("#")
      ? "hex"
      : raw.startsWith("rgb")
        ? "rgb"
        : raw.startsWith("hsl")
          ? "hsl"
          : "hex";
    return { color, format };
  } catch {
    return null;
  }
}

/**
 * Interpolate between two values at progress `t` (0 to 1, extrapolated
 * outside, like GSAP's `gsap.utils.interpolate`).
 *
 * - Numbers: `interpolate(0, 100, 0.25)` is 25.
 * - Number arrays: piecewise across the stops, so
 *   `interpolate([0, 10, 100], 0.75)` is 55 (halfway between 10 and 100).
 * - Unit strings with matching units: `interpolate("0px", "100px", 0.5)`
 *   is `"50px"`.
 * - Colors (hex, rgb/rgba, hsl/hsla, CSS names): interpolated in linear
 *   light, returned in the first input's format.
 *
 * Throws when the two values cannot be interpolated (mismatched units or
 * unparseable strings).
 */
export function interpolate(from: number, to: number, t: number): number;
export function interpolate(values: number[], t: number): number;
export function interpolate(from: string, to: string, t: number): string;
export function interpolate(
  a: number | number[] | string,
  b: number | string,
  t?: number,
): number | string {
  if (typeof a === "number" && typeof b === "number") {
    return lerp(a, b, t ?? 0);
  }
  if (Array.isArray(a) && typeof b === "number") {
    const values = a;
    if (values.length < 2) {
      throw new Error("interpolate: array form needs at least two values.");
    }
    const scaled = b * (values.length - 1);
    const i = Math.min(Math.max(Math.floor(scaled), 0), values.length - 2);
    return lerp(values[i], values[i + 1], scaled - i);
  }
  if (typeof a === "string" && typeof b === "string") {
    const progress = t ?? 0;
    const fromColor = tryParseColor(a);
    const toColor = tryParseColor(b);
    if (fromColor && toColor) {
      return formatColor(
        lerpColor(fromColor.color, toColor.color, progress),
        fromColor.format,
      );
    }
    const fromUnit = UNIT_RE.exec(a.trim());
    const toUnit = UNIT_RE.exec(b.trim());
    if (fromUnit && toUnit && fromUnit[2].toLowerCase() === toUnit[2].toLowerCase()) {
      const value = lerp(Number(fromUnit[1]), Number(toUnit[1]), progress);
      const rounded = Math.round(value * 10000) / 10000;
      return `${rounded}${fromUnit[2]}`;
    }
    throw new Error(
      `interpolate: cannot interpolate "${a}" to "${b}". Use matching units or two colors.`,
    );
  }
  throw new Error("interpolate: expected (number, number), (number[], number), or (string, string).");
}
