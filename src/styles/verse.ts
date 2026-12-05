// Style two: a comic book printed slightly wrong. Halftone dots, ink, colours off register, lines that boil.
import { hash } from '../levels.ts';
import {
  TAU,
  layerBase,
  blobPath,
  buildingPath,
  drift,
  groundPath,
  limbPath,
  screen,
  skyline,
  surfacePath,
  sx,
  sy,
  visibleGround,
  windows,
  world,
} from '../draw.ts';
import type { P, Prim, Role, Scene, Style } from '../draw.ts';

const INK = '#0a0418';
const CYAN = '#00e5ff';
const MAGENTA = '#ff1f7a';
const YELLOW = '#fff200';

const PAL: Record<Role, string> = {
  body: '#fbfaff',
  wing: '#e6e0ff',
  wingTip: '#1d1238',
  beak: '#ffd60a',
  pouch: '#ff7b00',
  leg: '#ff7b00',
  legFar: '#b85400',
  eye: '#000000',
  hat: MAGENTA,
  white: '#ffffff',
  scarf: CYAN,
  frame: MAGENTA,
  metal: '#cfcaff',
  saddle: '#16102a',
  pole: '#1d1238',
  lamp: YELLOW,
  trunk: '#1d1238',
  leaves: '#7b2cff',
  wood: '#ff7b00',
  sign: CYAN,
  cone: '#ff7b00',
  coneStripe: '#ffffff',
  box: '#ffd60a',
};

const WORDS = { crash: 'BONK!', land: 'THUD', finish: 'NAILED IT!', splash: 'SPLOOSH!', go: 'GO!' } as const;
const FONT = 'italic 900 64px Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black", sans-serif';

let dots: CanvasPattern | null = null;
function dotPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (dots !== null) return dots;
  const c = document.createElement('canvas');
  c.width = c.height = 10;
  const x = c.getContext('2d');
  if (x === null) return null;
  x.fillStyle = INK;
  for (const [px, py] of [[2.5, 2.5], [7.5, 7.5]] as const) {
    x.beginPath();
    x.arc(px, py, 1.9, 0, TAU);
    x.fill();
  }
  dots = ctx.createPattern(c, 'repeat');
  return dots;
}

/** The whole figure as one flat colour, for the misprinted colour plates. */
function ghost(ctx: CanvasRenderingContext2D, prims: Prim[], colour: string): void {
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of prims) {
    if (p.k === 'wheel') {
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r - 0.04, 0, TAU);
      ctx.stroke();
    } else if (p.k === 'limb') {
      limbPath(ctx, p.pts);
      ctx.lineWidth = p.w + 0.04;
      ctx.stroke();
    } else if (p.k === 'blob') {
      blobPath(ctx, p.pts);
      ctx.fill();
      ctx.lineWidth = 0.05;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 0.02, 0, TAU);
      ctx.fill();
    }
  }
}

function paint(ctx: CanvasRenderingContext2D, s: Scene, prims: Prim[], boil: number): void {
  const frame = Math.floor(s.t * 12);
  const pattern = dotPattern(ctx);
  // Keep the dots the same size on screen whatever the zoom.
  pattern?.setTransform(new DOMMatrix().scale(1 / (s.dpr * s.scale) * s.dpr, 1 / (s.dpr * s.scale) * s.dpr));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  prims.forEach((p, idx) => {
    const jit = (i: number): P => [(hash(frame * 3.1 + idx * 7.7 + i * 1.3) - 0.5) * boil, (hash(frame * 5.3 + idx * 2.9 + i * 4.1) - 0.5) * boil];
    if (p.k === 'wheel') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.095;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r - 0.045, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r - 0.1, 0, TAU);
      ctx.stroke();
      // Spokes drawn on twos: they jump rather than spin.
      const a0 = Math.round((p.a * 6) / TAU) * (TAU / 6) + (frame % 2) * 0.26;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = a0 + (i * TAU) / 6;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 0.1), p.y + Math.sin(a) * (p.r - 0.1));
      }
      ctx.stroke();
      ctx.fillStyle = YELLOW;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 0.045, 0, TAU);
      ctx.fill();
      return;
    }
    const colour = PAL[p.role];
    if (p.k === 'limb') {
      const [jx, jy] = jit(0);
      ctx.save();
      ctx.translate(jx, jy);
      limbPath(ctx, p.pts);
      ctx.strokeStyle = INK;
      ctx.lineWidth = p.w + 0.055;
      ctx.stroke();
      ctx.strokeStyle = colour;
      ctx.lineWidth = p.w;
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (p.k === 'dot') {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.055;
      ctx.stroke();
      ctx.fillStyle = colour;
      ctx.fill();
      if (p.role === 'eye') {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(p.x + 0.008, p.y + 0.008, p.r * 0.4, 0, TAU);
        ctx.fill();
      }
      return;
    }
    blobPath(ctx, p.pts, jit);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.06;
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.fill();
    if (pattern !== null && p.role !== 'wingTip' && p.role !== 'saddle') {
      // Shade with dots, leaving a clean crescent towards the light.
      ctx.save();
      ctx.clip();
      ctx.translate(-0.05, -0.08);
      blobPath(ctx, p.pts, jit);
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = pattern;
      ctx.fill();
      ctx.restore();
    }
  });
}

function background(ctx: CanvasRenderingContext2D, s: Scene): void {
  const { w, h } = s;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.85);
  sky.addColorStop(0, '#12032e');
  sky.addColorStop(0.4, '#4a0fa8');
  sky.addColorStop(0.75, MAGENTA);
  sky.addColorStop(1, '#ffb400');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Slanted bands of flat colour.
  ctx.save();
  ctx.transform(1, 0, -0.45, 1, 0, 0);
  for (let i = 0; i < 5; i++) {
    const span = w * 1.8;
    const x = (((hash(i * 3.9) * span - s.camX * s.scale * (0.02 + i * 0.012)) % span) + span) % span;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,229,255,0.16)' : 'rgba(255,242,0,0.13)';
    ctx.fillRect(x, 0, 40 + hash(i) * 140, h);
  }
  ctx.restore();

  // Halftone: dots that grow towards the horizon.
  const step = 22;
  const shift = (((-s.camX * s.scale * 0.04) % step) + step) % step;
  ctx.fillStyle = 'rgba(0,229,255,0.5)';
  ctx.beginPath();
  for (let row = 0; row * step < h * 0.85; row++) {
    const y = row * step;
    const r = Math.max(0, (y / (h * 0.85) - 0.15) * 9.5);
    if (r < 0.6) continue;
    for (let x = shift - step + (row % 2) * (step / 2); x < w + step; x += step) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
  }
  ctx.fill();

  // A portal where the moon should be, printed three times, never in the same place.
  const px = w * 0.72;
  const py = h * 0.24;
  const wob = Math.floor(s.t * 1.5);
  for (const [colour, i] of [[CYAN, 0], [MAGENTA, 1], ['#ffffff', 2]] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = i === 2 ? 5 : 7;
    for (let ring = 0; ring < 4; ring++) {
      ctx.beginPath();
      ctx.ellipse(px + (hash(wob + i * 9 + ring) - 0.5) * 14 * (i === 2 ? 0.2 : 1), py + (hash(wob * 1.7 + i + ring) - 0.5) * 8, 34 + ring * 22, 30 + ring * 20, 0.2, ring * 1.3 + s.t * (ring % 2 === 0 ? 0.6 : -0.4), ring * 1.3 + 4.4 + s.t * (ring % 2 === 0 ? 0.6 : -0.4));
      ctx.stroke();
    }
  }

  const far = layerBase(s, 0.2, 26);
  skyline(s, 1, 0.1, 0.24, 5, (b) => {
    ctx.save();
    ctx.transform(1, 0, (hash(b.seed + 20) - 0.5) * 0.25, 1, -far * (hash(b.seed + 20) - 0.5) * 0.25, 0);
    buildingPath(ctx, b, far);
    ctx.fillStyle = '#2c0a66';
    ctx.fill();
    ctx.restore();
  });

  const near = layerBase(s, 0.45, 30);
  const neon = [MAGENTA, CYAN, YELLOW, '#ffffff'];
  skyline(s, 2, 0.3, 0.58, 6, (b) => {
    const skew = (hash(b.seed + 21) - 0.5) * 0.3;
    ctx.save();
    ctx.transform(1, 0, skew, 1, -near * skew, 0);
    // The colour plate first, shifted; then the black one.
    ctx.translate(5, -4);
    buildingPath(ctx, b, near);
    ctx.fillStyle = hash(b.seed + 22) > 0.5 ? CYAN : MAGENTA;
    ctx.fill();
    ctx.translate(-5, 4);
    buildingPath(ctx, b, near);
    ctx.fillStyle = '#0d0424';
    ctx.fill();
    const colour = neon[Math.floor(hash(b.seed + 23) * neon.length)] ?? CYAN;
    windows(b, near, (x, y, ww, wh, lit) => {
      if (!lit) return;
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, ww, wh * 0.7);
    });
    ctx.restore();
  });
}

function ground(ctx: CanvasRenderingContext2D, s: Scene): void {
  const g = visibleGround(s);
  for (const gap of s.level.gaps) {
    ctx.fillStyle = '#12032e';
    ctx.fillRect(gap.x0 - 0.2, gap.y - 12, gap.x1 - gap.x0 + 0.4, 11.2);
    ctx.fillStyle = CYAN;
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(gap.x0 + ((i * 0.37 + Math.floor(s.t * 6) * 0.13) % 1) * (gap.x1 - gap.x0 - 0.4), gap.y - 0.85 - i * 0.22, 0.4, 0.06);
    }
  }
  groundPath(ctx, s, g);
  ctx.fillStyle = INK;
  ctx.fill();
  // Hatching.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#3a1280';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  const x0 = Math.floor(s.camX - s.ox / s.scale) - 6;
  for (let x = x0; x < x0 + s.w / s.scale + 14; x += 0.4) {
    ctx.moveTo(x, s.camY + 3);
    ctx.lineTo(x - 5, s.camY - 6);
  }
  ctx.stroke();
  ctx.restore();
  ctx.lineJoin = 'round';
  surfacePath(ctx, g, -0.13);
  ctx.strokeStyle = MAGENTA;
  ctx.lineWidth = 0.05;
  ctx.stroke();
  surfacePath(ctx, g, 0.035);
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 0.03;
  ctx.stroke();
  surfacePath(ctx, g, -0.02);
  ctx.strokeStyle = YELLOW;
  ctx.lineWidth = 0.08;
  ctx.stroke();
}

function particles(ctx: CanvasRenderingContext2D, s: Scene): void {
  for (const p of s.particles) {
    const k = p.age / p.life;
    if (k > 0.85 && Math.floor(s.t * 12) % 2 === 0) continue; // flicker out
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.round(p.rot * 2) / 2);
    ctx.lineWidth = 0.03;
    ctx.strokeStyle = INK;
    if (p.kind === 'dust') {
      ctx.fillStyle = p.seed % 2 === 0 ? CYAN : '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = (0.05 + k * 0.13) * (i % 2 === 0 ? 1 : 0.55);
        ctx.lineTo(Math.cos((i * TAU) / 10) * r, Math.sin((i * TAU) / 10) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'feather') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-0.13, 0);
      ctx.lineTo(0, 0.045);
      ctx.lineTo(0.13, 0);
      ctx.lineTo(0, -0.045);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'drop') {
      ctx.fillStyle = CYAN;
      ctx.fillRect(-0.04, -0.07, 0.08, 0.14);
    } else if (p.kind === 'spark') {
      ctx.fillStyle = YELLOW;
      ctx.fillRect(-0.09, -0.015, 0.18, 0.03);
      ctx.fillRect(-0.015, -0.09, 0.03, 0.18);
    } else {
      ctx.fillStyle = [MAGENTA, CYAN, YELLOW, '#ffffff'][p.seed % 4] ?? '#fff';
      ctx.beginPath();
      ctx.moveTo(-0.07, -0.05);
      ctx.lineTo(0.07, -0.03);
      ctx.lineTo(0, 0.07);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function overlay(ctx: CanvasRenderingContext2D, s: Scene): void {
  const { w, h } = s;
  // Loose shapes drifting past, the way the film scatters them.
  for (let i = 0; i < 16; i++) {
    const [x, y] = drift(s, i + 50, -12, 6, 0.8 + hash(i) * 0.8);
    ctx.fillStyle = [MAGENTA, CYAN, YELLOW][i % 3] ?? CYAN;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    if (i % 2 === 0) {
      for (let j = 0; j < 4; j++) {
        ctx.moveTo(x + j * 9 + 3, y + (j % 2) * 7);
        ctx.arc(x + j * 9, y + (j % 2) * 7, 3 - j * 0.5, 0, TAU);
      }
    } else {
      const a = Math.floor(s.t * 6 + i) * 0.5;
      ctx.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
      ctx.lineTo(x + Math.cos(a + 2.1) * 9, y + Math.sin(a + 2.1) * 9);
      ctx.lineTo(x + Math.cos(a + 4.2) * 9, y + Math.sin(a + 4.2) * 9);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const fast = Math.min(1, Math.max(0, (Math.abs(s.speed) - 4.5) / 4));
  if (fast > 0) {
    const f = Math.floor(s.t * 12);
    for (let i = 0; i < 9; i++) {
      const y = hash(i * 3.3 + f) * h;
      const x = hash(i * 1.9 + f * 2.3) * w;
      const len = 120 + 300 * fast * hash(i * 7);
      ctx.fillStyle = [CYAN, MAGENTA, '#ffffff'][i % 3] ?? CYAN;
      ctx.globalAlpha = 0.8 * fast;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len, y + 3);
      ctx.lineTo(x - len, y + 5);
      ctx.lineTo(x, y + 9);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  for (const word of s.words) {
    const text = WORDS[word.key];
    const pop = Math.min(1, word.age / 0.08);
    if (word.age > 1.3) continue;
    const hold = Math.floor(word.age * 12);
    ctx.save();
    ctx.translate(sx(s, word.x) + (hash(hold + word.seed) - 0.5) * 6, sy(s, word.y) - 90 + (hash(hold * 2 + word.seed) - 0.5) * 6);
    ctx.rotate(-0.16 + hash(word.seed) * 0.25);
    ctx.scale(0.3 + pop * 0.9, 0.3 + pop * 0.9);
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width;
    // A jagged burst behind the word.
    ctx.beginPath();
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const r = (i % 2 === 0 ? 1 : 0.72) * (1 + hash(i + word.seed) * 0.25);
      ctx.lineTo(Math.cos(a) * (tw * 0.72) * r, Math.sin(a) * 62 * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.fill();
    ctx.stroke();
    ctx.lineJoin = 'round';
    ctx.fillStyle = CYAN;
    ctx.fillText(text, -6, 5);
    ctx.fillStyle = MAGENTA;
    ctx.fillText(text, 6, -3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = YELLOW;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // Panel border.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.strokeRect(0, 0, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(9, 9, w - 18, h - 18);
}

/** Tear the finished frame into strips and slide them apart. */
function glitch(ctx: CanvasRenderingContext2D, s: Scene): void {
  if (s.impact < 0.15) return;
  const c = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const f = Math.floor(s.t * 14);
  for (let i = 0; i < 7; i++) {
    const y = Math.floor(hash(i * 2.7 + f) * c.height);
    const hgt = Math.floor(8 + hash(i * 5.1 + f) * c.height * 0.09);
    const dx = Math.round((hash(i * 8.3 + f) - 0.5) * 110 * s.impact * s.dpr);
    ctx.drawImage(c, 0, y, c.width, hgt, dx, y, c.width, hgt);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,229,255,0.22)' : 'rgba(255,31,122,0.22)';
    ctx.fillRect(0, y, c.width, 3 * s.dpr);
  }
}

export const verse: Style = {
  id: 'verse',
  label: 'Multiverse comic',
  draw(ctx, s) {
    screen(ctx, s);
    background(ctx, s);
    world(ctx, s);
    paint(ctx, s, s.decor, 0.02);
    ground(ctx, s);
    paint(ctx, s, s.props, 0.015);
    // Colour plates out of register: more so when fast or freshly bonked.
    const off = 0.035 + Math.min(0.06, Math.abs(s.speed) * 0.006) + s.impact * 0.12;
    const tick = Math.floor(s.t * 12);
    const wob = (hash(tick) - 0.5) * 0.02;
    ctx.save();
    ctx.translate(-off, wob);
    ghost(ctx, s.rider, CYAN);
    ctx.translate(off * 2, -off * 0.5 - wob * 2);
    ghost(ctx, s.rider, MAGENTA);
    ctx.restore();
    paint(ctx, s, s.rider, 0.014);
    particles(ctx, s);
    screen(ctx, s);
    overlay(ctx, s);
    glitch(ctx, s);
  },
};
