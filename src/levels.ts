// The streets: each level is one polyline of ground, with a few loose props and some street furniture.

export type Pt = [number, number];

export interface Gap {
  x0: number;
  x1: number;
  y: number;
}

export interface Prop {
  kind: 'cone' | 'box';
  x: number;
}

export interface Decor {
  kind: 'lamp' | 'tree' | 'bench' | 'sign';
  x: number;
  y: number;
  seed: number;
}

export interface Level {
  id: string;
  name: string;
  blurb: string;
  length: number;
  pts: Pt[];
  gaps: Gap[];
  props: Prop[];
  decor: Decor[];
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const STEP = 0.25;
const WALL = 9;

class Builder {
  // The street is a dead end behind the start: a wall, so rolling backwards goes nowhere.
  pts: Pt[] = [[-60, WALL], [-9, WALL], [-9, 0]];
  gaps: Gap[] = [];
  props: Prop[] = [];
  x = -9;
  y = 0;
  rand: () => number;

  constructor(seed: number) {
    this.rand = rng(seed);
  }

  private to(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.pts.push([x, y]);
  }

  flat(len: number): this {
    this.to(this.x + len, this.y);
    return this;
  }

  /** A smooth change of height: positive climbs, negative descends. */
  slope(len: number, dy: number): this {
    const x0 = this.x;
    const y0 = this.y;
    const n = Math.max(2, Math.round(len / STEP));
    for (let i = 1; i <= n; i++) {
      const s = i / n;
      this.to(x0 + len * s, y0 + dy * s * s * (3 - 2 * s));
    }
    return this;
  }

  /** A hump (positive) or a dip (negative) that returns to the same height. */
  swell(len: number, amp: number): this {
    const x0 = this.x;
    const y0 = this.y;
    const n = Math.max(4, Math.round(len / STEP));
    for (let i = 1; i <= n; i++) {
      const s = i / n;
      this.to(x0 + len * s, y0 + (amp * (1 - Math.cos(2 * Math.PI * s))) / 2);
    }
    return this;
  }

  /** A speed bump. */
  bump(h: number, len = 0.6): this {
    return this.swell(len, h);
  }

  kerb(dy: number): this {
    this.to(this.x + 0.03, this.y + dy);
    return this;
  }

  stairs(n: number, rise: number, tread = 0.42): this {
    for (let i = 0; i < n; i++) {
      this.kerb(rise);
      this.flat(tread);
    }
    return this;
  }

  cobbles(len: number, amp: number): this {
    const n = Math.round(len / 0.22);
    const y0 = this.y;
    for (let i = 1; i <= n; i++) {
      this.to(this.x + 0.22, y0 + (i === n ? 0 : (this.rand() - 0.5) * 2 * amp));
    }
    return this;
  }

  /** Two tram rails: narrow grooves. */
  tram(): this {
    for (let i = 0; i < 2; i++) {
      this.to(this.x + 0.04, this.y - 0.03);
      this.to(this.x + 0.08, this.y);
      this.to(this.x + 0.04, this.y + 0.03);
      this.flat(i === 0 ? 1.1 : 0.3);
    }
    return this;
  }

  /** A kicker, then a canal to clear, landing `drop` lower. */
  jump(width: number, kick: number, drop: number): this {
    this.slope(2.4, kick);
    const y = this.y - drop;
    this.gaps.push({ x0: this.x, x1: this.x + width, y: Math.min(this.y, y) });
    this.to(this.x + 0.05, y - 9);
    this.to(this.x + width - 0.1, y - 9);
    this.to(this.x + 0.05, y);
    this.flat(2.5);
    return this;
  }

  cone(offset = 0): this {
    this.props.push({ kind: 'cone', x: this.x + offset });
    return this;
  }

  box(offset = 0): this {
    this.props.push({ kind: 'box', x: this.x + offset });
    return this;
  }

  build(id: string, name: string, blurb: string): Level {
    const length = this.x;
    this.flat(60);
    // And another wall far past the finish.
    this.to(this.x, this.y + WALL);
    this.flat(40);
    const level: Level = { id, name, blurb, length, pts: this.pts, gaps: this.gaps, props: this.props, decor: [] };
    const kinds = ['lamp', 'tree', 'lamp', 'bench', 'tree', 'sign'] as const;
    let i = 0;
    for (let x = -7; x < length + 50; x += 5.5 + this.rand() * 4) {
      i++;
      if (this.gaps.some((g) => x > g.x0 - 1.5 && x < g.x1 + 1.5)) continue;
      const kind = kinds[i % kinds.length] ?? 'lamp';
      level.decor.push({ kind, x, y: heightAt(level, x), seed: i });
    }
    return level;
  }
}

/** Ground height under x (the highest point of the polyline there). */
export function heightAt(level: Level, x: number): number {
  const pts = level.pts;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((pts[mid] as Pt)[0] <= x) lo = mid;
    else hi = mid;
  }
  const a = pts[lo] as Pt;
  const b = pts[hi] as Pt;
  if (b[0] === a[0]) return Math.max(a[1], b[1]);
  const s = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * s;
}

function promenade(): Level {
  const b = new Builder(11);
  b.flat(21) // 12 m of run-up after the start line at x = 0
    .swell(14, 0.22)
    .flat(8)
    .bump(0.05)
    .flat(9)
    .swell(18, -0.3)
    .flat(6)
    .bump(0.06)
    .flat(4)
    .bump(0.06)
    .flat(8)
    .slope(14, 0.7)
    .flat(5)
    .slope(16, -0.9)
    .flat(10);
  return b.build('promenade', 'Riverside promenade', 'Smooth and mostly flat. Learn to pedal here.');
}

function oldTown(): Level {
  const b = new Builder(23);
  b.flat(19)
    .cobbles(12, 0.012)
    .flat(3)
    .kerb(0.07)
    .flat(6)
    .cone(2)
    .cone(3.4)
    .flat(6)
    .kerb(-0.09)
    .cobbles(14, 0.02)
    .tram()
    .flat(5)
    .swell(10, 0.35)
    .flat(3)
    .stairs(4, -0.11)
    .flat(7)
    .box(1)
    .cobbles(10, 0.025)
    .kerb(0.09)
    .flat(4)
    .tram()
    .flat(4)
    .slope(10, 0.8)
    .cobbles(8, 0.02)
    .stairs(6, -0.12)
    .flat(5)
    .cone(1)
    .cone(2)
    .cone(3)
    .flat(8)
    .bump(0.1)
    .flat(3)
    .bump(0.1)
    .flat(10);
  return b.build('oldtown', 'Old Town cobbles', 'Cobblestones, kerbs, tram rails and stairs.');
}

function canals(): Level {
  const b = new Builder(37);
  b.flat(19)
    .slope(10, -1.1)
    .flat(3)
    .jump(1.3, 0.3, 0.5)
    .swell(12, 0.7)
    .flat(4)
    .stairs(3, 0.08)
    .flat(5)
    .slope(12, -1.6)
    .jump(1.8, 0.4, 0.7)
    .cobbles(8, 0.02)
    .box(1)
    .box(1.5)
    .flat(6)
    .swell(9, -0.6)
    .swell(9, 0.6)
    .flat(4)
    .slope(14, -1.8)
    .jump(2.4, 0.5, 0.9)
    .flat(4)
    .stairs(5, -0.13)
    .flat(4)
    .slope(8, 0.9)
    .flat(2)
    .slope(10, -1.4)
    .jump(2.0, 0.45, 0.6)
    .flat(12);
  return b.build('canals', 'Ramps and canals', 'Hills, kickers and water to clear. Bring speed.');
}

function endless(): Level {
  const b = new Builder(101);
  b.flat(21);
  while (b.x < 2400) {
    const d = Math.min(1, b.x / 900); // difficulty grows with the distance
    const r = b.rand();
    if (r < 0.2) b.swell(8 + b.rand() * 10, (b.rand() - 0.5) * (0.4 + d));
    else if (r < 0.32) b.bump(0.05 + d * 0.07);
    else if (r < 0.45) b.cobbles(6 + b.rand() * 8, 0.01 + d * 0.02);
    else if (r < 0.55) b.kerb((b.rand() < 0.5 ? 1 : -1) * (0.05 + d * 0.06));
    else if (r < 0.63) b.stairs(2 + Math.floor(b.rand() * 4), -0.1 - d * 0.03);
    else if (r < 0.7) b.tram();
    else if (r < 0.78) b.cone(1).cone(2.2);
    else if (r < 0.84) b.box(1.5);
    else if (r < 0.92 && d > 0.15) b.slope(10, -0.8 - d).jump(1.2 + d * 1.2, 0.3 + d * 0.2, 0.5 + d * 0.4);
    else b.slope(8 + b.rand() * 6, (b.rand() - 0.6) * (0.8 + d));
    b.flat(3 + b.rand() * 5 * (1.2 - d));
  }
  return b.build('endless', 'Endless night ride', 'A random city that keeps getting worse.');
}

export const LEVELS: Level[] = [promenade(), oldTown(), canals(), endless()];
