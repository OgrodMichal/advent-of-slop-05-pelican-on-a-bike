// What the three styles share: the list of shapes to paint, the camera, and a few path helpers.
import { hash } from './levels.ts';
import type { Level, Pt } from './levels.ts';

export type P = [number, number];

export type Role =
  | 'body'
  | 'wing'
  | 'wingTip'
  | 'beak'
  | 'pouch'
  | 'leg'
  | 'legFar'
  | 'eye'
  | 'hat'
  | 'white'
  | 'scarf'
  | 'frame'
  | 'metal'
  | 'saddle'
  | 'pole'
  | 'lamp'
  | 'trunk'
  | 'leaves'
  | 'wood'
  | 'sign'
  | 'cone'
  | 'coneStripe'
  | 'box';

export type Prim =
  | { k: 'blob'; pts: P[]; role: Role }
  | { k: 'limb'; pts: P[]; w: number; role: Role }
  | { k: 'dot'; x: number; y: number; r: number; role: Role }
  | { k: 'wheel'; x: number; y: number; r: number; a: number; spin: number };

export interface Particle {
  kind: 'dust' | 'feather' | 'confetti' | 'drop' | 'spark';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  rot: number;
  spin: number;
  seed: number;
}

export interface Word {
  key: 'crash' | 'land' | 'finish' | 'splash' | 'go';
  x: number;
  y: number;
  age: number;
  seed: number;
}

export interface Scene {
  w: number;
  h: number;
  dpr: number;
  t: number;
  scale: number;
  camX: number;
  camY: number;
  /** Height of the street under the camera, smoothed. The city in the background stands on this. */
  groundY: number;
  ox: number;
  oy: number;
  level: Level;
  speed: number;
  crashed: boolean;
  /** 1 right after a hard hit, fading to 0. */
  impact: number;
  wind: number;
  rider: Prim[];
  props: Prim[];
  decor: Prim[];
  lamps: P[];
  particles: Particle[];
  words: Word[];
  /** Where the wheels are, for a shadow. */
  wheels: P[];
  eye: P;
  headAngle: number;
}

export interface Style {
  id: string;
  label: string;
  draw(ctx: CanvasRenderingContext2D, s: Scene): void;
}

export const TAU = Math.PI * 2;

export function world(ctx: CanvasRenderingContext2D, s: Scene): void {
  const k = s.dpr * s.scale;
  ctx.setTransform(k, 0, 0, -k, s.dpr * (s.ox - s.camX * s.scale), s.dpr * (s.oy + s.camY * s.scale));
}

export function screen(ctx: CanvasRenderingContext2D, s: Scene): void {
  ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
}

/**
 * The screen line a background layer stands on. It follows the street, so the city never floats when the road
 * climbs or drops; only the camera's height above the street shifts the layers against each other.
 */
export function layerBase(s: Scene, par: number, lift: number): number {
  return s.oy + (s.camY - s.groundY) * s.scale * (1 - (1 - par) * 0.6) + lift;
}

export function sx(s: Scene, x: number): number {
  return s.ox + (x - s.camX) * s.scale;
}

export function sy(s: Scene, y: number): number {
  return s.oy - (y - s.camY) * s.scale;
}

/** A closed, rounded shape through the points. */
export function blobPath(ctx: CanvasRenderingContext2D, pts: P[], jitter?: (i: number) => P): void {
  const n = pts.length;
  const q = (i: number): P => {
    const p = pts[((i % n) + n) % n] as P;
    if (jitter === undefined) return p;
    const j = jitter(((i % n) + n) % n);
    return [p[0] + j[0], p[1] + j[1]];
  };
  ctx.beginPath();
  const a = q(0);
  const b = q(1);
  ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  for (let i = 1; i <= n; i++) {
    const c = q(i);
    const d = q(i + 1);
    ctx.quadraticCurveTo(c[0], c[1], (c[0] + d[0]) / 2, (c[1] + d[1]) / 2);
  }
  ctx.closePath();
}

/** An open, rounded line through the points. */
export function limbPath(ctx: CanvasRenderingContext2D, pts: P[]): void {
  ctx.beginPath();
  const n = pts.length;
  const a = pts[0] as P;
  ctx.moveTo(a[0], a[1]);
  for (let i = 1; i < n - 1; i++) {
    const c = pts[i] as P;
    const d = pts[i + 1] as P;
    if (i === n - 2) ctx.quadraticCurveTo(c[0], c[1], d[0], d[1]);
    else ctx.quadraticCurveTo(c[0], c[1], (c[0] + d[0]) / 2, (c[1] + d[1]) / 2);
  }
  if (n === 2) {
    const b = pts[1] as P;
    ctx.lineTo(b[0], b[1]);
  }
}

export function primPath(ctx: CanvasRenderingContext2D, p: Prim): void {
  if (p.k === 'blob') blobPath(ctx, p.pts);
  else if (p.k === 'limb') limbPath(ctx, p.pts);
  else {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, TAU);
  }
}

export function bounds(pts: P[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

/** The visible stretch of ground, as world points. */
export function visibleGround(s: Scene): Pt[] {
  const x0 = s.camX - s.ox / s.scale - 1;
  const x1 = s.camX + (s.w - s.ox) / s.scale + 1;
  const pts = s.level.pts;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((pts[mid] as Pt)[0] < x0) lo = mid;
    else hi = mid;
  }
  const out: Pt[] = [];
  for (let i = lo; i < pts.length; i++) {
    const p = pts[i] as Pt;
    out.push(p);
    if (p[0] > x1) break;
  }
  return out;
}

/** The ground as a closed shape reaching below the screen. World transform expected. */
export function groundPath(ctx: CanvasRenderingContext2D, s: Scene, g: Pt[], lift = 0): void {
  const bottom = s.camY - (s.h - s.oy) / s.scale - 1;
  ctx.beginPath();
  const first = g[0] as Pt;
  const last = g[g.length - 1] as Pt;
  ctx.moveTo(first[0], bottom);
  for (const [x, y] of g) ctx.lineTo(x, y + lift);
  ctx.lineTo(last[0], bottom);
  ctx.closePath();
}

/** Only the surface line, skipping the walls of the canals. */
export function surfacePath(ctx: CanvasRenderingContext2D, g: Pt[], lift = 0): void {
  ctx.beginPath();
  let pen = false;
  let prev: Pt | null = null;
  for (const p of g) {
    const wall = prev !== null && Math.abs(p[1] - prev[1]) > 2;
    if (!pen || wall) ctx.moveTo(p[0], p[1] + lift);
    else ctx.lineTo(p[0], p[1] + lift);
    pen = true;
    prev = p;
  }
}

export interface Building {
  x: number;
  w: number;
  h: number;
  seed: number;
  kind: number; // 0 block, 1 gabled house, 2 tower with a spire, 3 stepped tower
}

/**
 * A row of houses for a parallax layer. `par` is how fast the layer follows the camera, `k` its size on screen.
 * The callback gets the screen x, the width and the height in pixels.
 */
export function skyline(
  s: Scene,
  layer: number,
  par: number,
  k: number,
  cell: number,
  each: (b: Building) => void,
): void {
  const unit = s.scale * k;
  const centre = s.camX * par;
  const half = s.w / 2 / unit + cell;
  const i0 = Math.floor((centre - half) / cell);
  const i1 = Math.ceil((centre + half) / cell);
  for (let i = i0; i <= i1; i++) {
    const seed = i * 7.31 + layer * 101.7;
    const wide = cell * (0.55 + 0.45 * hash(seed + 1));
    const r = hash(seed + 2);
    const kind = r < 0.45 ? 0 : r < 0.75 ? 1 : r < 0.88 ? 2 : 3;
    const tall = (kind === 2 ? 9 : kind === 3 ? 12 : 4) + hash(seed + 3) * (kind === 1 ? 3 : 7);
    each({
      x: s.w / 2 + (i * cell - centre) * unit,
      w: wide * unit,
      h: tall * unit,
      seed,
      kind,
    });
  }
}

/** The outline of a building standing on y = base, in pixels. */
export function buildingPath(ctx: CanvasRenderingContext2D, b: Building, base: number): void {
  const { x, w, h } = b;
  ctx.beginPath();
  ctx.moveTo(x, base);
  if (b.kind === 1) {
    ctx.lineTo(x, base - h);
    ctx.lineTo(x + w / 2, base - h - w * 0.32);
    ctx.lineTo(x + w, base - h);
  } else if (b.kind === 2) {
    ctx.lineTo(x + w * 0.3, base);
    ctx.lineTo(x + w * 0.3, base - h);
    ctx.lineTo(x + w * 0.5, base - h - w * 0.9);
    ctx.lineTo(x + w * 0.7, base - h);
    ctx.lineTo(x + w * 0.7, base - h * 0.55);
    ctx.lineTo(x + w, base - h * 0.55);
  } else if (b.kind === 3) {
    ctx.lineTo(x, base - h * 0.6);
    ctx.lineTo(x + w * 0.2, base - h * 0.6);
    ctx.lineTo(x + w * 0.2, base - h * 0.85);
    ctx.lineTo(x + w * 0.4, base - h * 0.85);
    ctx.lineTo(x + w * 0.4, base - h);
    ctx.lineTo(x + w * 0.5, base - h * 1.18);
    ctx.lineTo(x + w * 0.6, base - h);
    ctx.lineTo(x + w * 0.6, base - h * 0.85);
    ctx.lineTo(x + w * 0.8, base - h * 0.85);
    ctx.lineTo(x + w * 0.8, base - h * 0.6);
    ctx.lineTo(x + w, base - h * 0.6);
  } else {
    ctx.lineTo(x, base - h);
    ctx.lineTo(x + w, base - h);
  }
  ctx.lineTo(x + w, base);
  ctx.closePath();
}

/**
 * Rows of windows on the main block of a building. The callback gets a pixel rectangle, whether it is lit, and a
 * number that stays the same for that window however the camera moves: use it, never the position, for anything random.
 */
export function windows(b: Building, base: number, each: (x: number, y: number, w: number, h: number, lit: boolean, id: number) => void): void {
  const body = b.kind === 2 ? { x: b.x + b.w * 0.3, w: b.w * 0.4, h: b.h } : b.kind === 3 ? { x: b.x, w: b.w, h: b.h * 0.6 } : { x: b.x, w: b.w, h: b.h };
  const cols = Math.max(2, Math.round(body.w / (b.w / (5 + Math.floor(hash(b.seed + 5) * 5)))));
  const cw = body.w / cols;
  const rh = cw * (1.1 + hash(b.seed + 6) * 0.5);
  const rows = Math.floor((body.h - rh * 0.4) / rh);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      each(body.x + c * cw + cw * 0.22, base - body.h + rh * 0.35 + r * rh, cw * 0.56, rh * 0.55, hash(b.seed + r * 13.7 + c * 3.1) > 0.55, b.seed + r * 13.7 + c * 3.1);
    }
  }
}

/** A snowflake, petal or mote that drifts across the screen for ever, with no state to keep. */
export function drift(s: Scene, i: number, vx: number, vy: number, par: number): P {
  const x = hash(i * 3.7) * s.w + s.t * vx * (0.6 + hash(i * 1.3)) - s.camX * s.scale * par + Math.sin(s.t * (0.5 + hash(i)) + i) * 14;
  const y = hash(i * 9.1) * s.h + s.t * vy * (0.6 + hash(i * 2.9)) + s.camY * s.scale * par;
  return [((x % s.w) + s.w) % s.w, ((y % s.h) + s.h) % s.h];
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
