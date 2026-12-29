// Small helpers shared by every module.
import * as THREE from 'three';

export const $ = i => document.getElementById(i);
export const T = THREE;
export const { round, ceil, sin, cos, PI, min, max, abs, hypot, floor, random, sqrt, atan2 } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => {
  v = clamp((v - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const fmt = n =>
  n >= 1e6 ? '$' + (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + 'M' : '$' + floor(n).toLocaleString('en-US');
