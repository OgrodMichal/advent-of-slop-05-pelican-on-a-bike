// Style three: a late-nineties spooky cartoon. Sickly dusk, a huge moon, crooked houses, thick wobbly ink,
// flat muted colours on a painted, grainy background, and eyes that pop out when things go wrong.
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

const INK = '#22112c';
const CREAM = '#f4ecd8';

const PAL: Record<Role, string> = {
  body: CREAM,
  wing: '#e3d8c0',
  wingTip: '#3d2b42',
  beak: '#e9a63c',
  pouch: '#d8733a',
  leg: '#dc8c3c',
  legFar: '#a5622c',
  eye: INK,
  hat: '#b5383a',
  white: CREAM,
  scarf: '#6a9a4c',
  frame: '#8a57b0',
  metal: '#b7ada6',
  saddle: '#3d2b42',
  pole: '#3d2b42',
  lamp: '#eee47c',
  trunk: '#3d2b42',
  leaves: '#4c5a36',
  wood: '#8c5c3e',
  sign: '#b5383a',
  cone: '#d8733a',
  coneStripe: CREAM,
  box: '#b08a4c',
};

const WORDS = { crash: 'AAAAAH!!', land: 'oof', finish: 'phew!', splash: 'glub...', go: 'go!' } as const;
const FONT = '700 56px "Chalkboard SE", "Comic Sans MS", "Marker Felt", "Segoe Print", cursive';

let grainTile: HTMLCanvasElement | null = null;
function grain(): HTMLCanvasElement {
  if (grainTile !== null) return grainTile;
  grainTile = document.createElement('canvas');
  grainTile.width = grainTile.height = 160;
  const x = grainTile.getContext('2d');
  if (x !== null) {
    const img = x.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      // Blotchy rather than fine: the look of gouache on rough paper.
      const px = (i / 4) % 160;
      const py = Math.floor(i / 4 / 160);
      const v = Math.floor((hash(i * 0.37) * 0.5 + hash(Math.floor(px / 5) * 7.1 + Math.floor(py / 5) * 13.3) * 0.5) * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }
  return grainTile;
}

function paint(ctx: CanvasRenderingContext2D, s: Scene, prims: Prim[], wobble: number): void {
  // The line redraws itself a few times a second, never quite in the same place.
  const frame = Math.floor(s.t * 4);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  prims.forEach((p, idx) => {
    const jit = (i: number): P => [(hash(frame * 3.1 + idx * 7.7 + i * 1.3) - 0.5) * wobble, (hash(frame * 5.3 + idx * 2.9 + i * 4.1) - 0.5) * wobble];
    if (p.k === 'wheel') {
      const [jx, jy] = jit(0);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.1;
      ctx.beginPath();
      ctx.ellipse(p.x + jx, p.y + jy, p.r - 0.05, p.r - 0.05 + jy, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#5a4560';
      ctx.lineWidth = 0.035;
      ctx.beginPath();
      ctx.arc(p.x + jx, p.y + jy, p.r - 0.05, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.016;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = p.a + (i * TAU) / 7;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 0.1), p.y + Math.sin(a) * (p.r - 0.1));
      }
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 0.04, 0, TAU);
      ctx.fill();
      return;
    }
    if (p.role === 'eye') return; // drawn on top, much bigger
    const colour = PAL[p.role];
    if (p.k === 'limb') {
      const [jx, jy] = jit(0);
      ctx.save();
      ctx.translate(jx, jy);
      limbPath(ctx, p.pts);
      ctx.strokeStyle = INK;
      ctx.lineWidth = p.w + 0.06;
      ctx.stroke();
      ctx.strokeStyle = colour;
      ctx.lineWidth = p.w;
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (p.k === 'dot') {
      const [jx, jy] = jit(0);
      ctx.beginPath();
      ctx.arc(p.x + jx, p.y + jy, p.r, 0, TAU);
    } else {
      blobPath(ctx, p.pts, jit);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.065;
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.fill();
    if (p.k === 'blob') {
      // One flat band of shadow along the lower-left edge.
      ctx.save();
      ctx.clip();
      ctx.translate(-0.035, -0.045);
      blobPath(ctx, p.pts, jit);
      ctx.strokeStyle = 'rgba(70,25,85,0.24)';
      ctx.lineWidth = 0.13;
      ctx.stroke();
      ctx.restore();
    }
  });
}

/** Two bulging eyes with pinprick pupils. Fear makes them enormous. */
function eyes(ctx: CanvasRenderingContext2D, s: Scene): void {
  const scared = s.crashed || s.impact > 0.1 || Math.abs(s.speed) > 7.5;
  const c = Math.cos(s.headAngle);
  const n = Math.sin(s.headAngle);
  const r = scared ? 0.085 + 0.01 * Math.sin(s.t * 40) : 0.05;
  ctx.lineWidth = 0.028;
  ctx.strokeStyle = INK;
  for (const [fx, fy] of [[-0.035, 0.05], [0.045, 0.045]] as const) {
    const x = s.eye[0] + c * fx - n * fy;
    const y = s.eye[1] + n * fx + c * fy;
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.85, r * 1.15, s.headAngle, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x + c * r * 0.3, y + n * r * 0.3 - (scared ? 0 : r * 0.25), scared ? 0.011 : 0.018, 0, TAU);
    ctx.fill();
  }
  if (scared) {
    // Sweat flying off.
    ctx.fillStyle = '#a9d3e6';
    for (let i = 0; i < 4; i++) {
      const k = (s.t * 2 + i * 0.25) % 1;
      const a = 1.9 + i * 0.45;
      ctx.beginPath();
      ctx.ellipse(s.eye[0] + Math.cos(a) * (0.16 + k * 0.22), s.eye[1] + 0.05 + Math.sin(a) * (0.16 + k * 0.22), 0.016, 0.03, a + Math.PI / 2, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function background(ctx: CanvasRenderingContext2D, s: Scene): void {
  const { w, h } = s;
  const horizon = layerBase(s, 0.15, 30);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#251540');
  sky.addColorStop(0.35, '#5c2a68');
  sky.addColorStop(0.62, '#b9486c');
  sky.addColorStop(0.84, '#eb9858');
  sky.addColorStop(1, '#f6d679');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // The moon: far too big, slightly green, pocked.
  const mx = w * 0.2 - s.camX * s.scale * 0.006;
  const my = h * 0.24;
  const mr = Math.min(w, h) * 0.2;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 2.4);
  halo.addColorStop(0, 'rgba(236,238,170,0.35)');
  halo.addColorStop(1, 'rgba(236,238,170,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#eeeab4';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,160,110,0.45)';
  for (let i = 0; i < 7; i++) {
    const a = hash(i * 3.3) * TAU;
    const d = hash(i * 5.9) * mr * 0.7;
    ctx.beginPath();
    ctx.ellipse(mx + Math.cos(a) * d, my + Math.sin(a) * d, mr * (0.06 + hash(i) * 0.12), mr * (0.05 + hash(i + 9) * 0.09), a, 0, TAU);
    ctx.fill();
  }

  // Long flat clouds, like torn strips of paper.
  for (let i = 0; i < 8; i++) {
    const span = w + 900;
    const x = ((((hash(i * 4.4) * span - s.camX * s.scale * 0.02 * (1 + (i % 3))) % span) + span) % span) - 450;
    const y = horizon * (0.1 + hash(i * 6.1) * 0.62);
    const len = 180 + hash(i * 2.2) * 320;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(48,22,70,0.6)' : 'rgba(120,48,96,0.5)';
    ctx.beginPath();
    ctx.moveTo(x - len, y);
    for (let j = 0; j <= 10; j++) ctx.lineTo(x - len + (j / 10) * len * 2, y - (8 + hash(i * 10 + j) * 14) * Math.sin((j / 10) * Math.PI));
    for (let j = 10; j >= 0; j--) ctx.lineTo(x - len + (j / 10) * len * 2, y + (3 + hash(i * 20 + j) * 7) * Math.sin((j / 10) * Math.PI));
    ctx.fill();
  }

  // Bare hills on the horizon.
  ctx.fillStyle = '#4b2452';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 40; x += 40) {
    const wx = x + s.camX * s.scale * 0.05;
    ctx.lineTo(x, horizon - 26 - Math.sin(wx * 0.004) * 22 - Math.sin(wx * 0.011 + 2) * 10);
  }
  ctx.lineTo(w, h);
  ctx.fill();

  // Houses that have given up standing straight.
  ctx.lineJoin = 'round';
  const far = layerBase(s, 0.22, 26);
  skyline(s, 1, 0.12, 0.26, 5, (b) => {
    const lean = (hash(b.seed + 20) - 0.5) * 0.28;
    ctx.save();
    ctx.transform(1, 0, lean, 1, -far * lean, 0);
    buildingPath(ctx, b, far);
    ctx.fillStyle = '#3a1d47';
    ctx.fill();
    ctx.restore();
  });
  const near = layerBase(s, 0.45, 30);
  const walls = ['#7b4a6c', '#5e6c4b', '#8b5b3e', '#515c7c', '#8a4a4a', '#6d5a80'];
  skyline(s, 2, 0.32, 0.56, 6.5, (b) => {
    const lean = (hash(b.seed + 21) - 0.5) * 0.36;
    ctx.save();
    ctx.transform(1, 0, lean, 1 + (hash(b.seed + 24) - 0.5) * 0.12, -near * lean, 0);
    buildingPath(ctx, b, near);
    const wall = ctx.createLinearGradient(0, near - b.h, 0, near);
    wall.addColorStop(0, walls[Math.floor(hash(b.seed + 9) * walls.length)] ?? '#7b4a6c');
    wall.addColorStop(1, '#2f1a3a');
    ctx.fillStyle = wall;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
    windows(b, near, (x, y, ww, wh, lit, id) => {
      const on = lit && hash(id * 1.9 + 4) > 0.45;
      ctx.fillStyle = on ? '#ece27a' : '#22112c';
      // No two windows the same shape.
      const k = (hash(id * 2.3 + 8) - 0.5) * ww * 0.3;
      ctx.beginPath();
      ctx.moveTo(x + k, y);
      ctx.lineTo(x + ww, y + k * 0.5);
      ctx.lineTo(x + ww - k, y + wh);
      ctx.lineTo(x, y + wh - k * 0.5);
      ctx.closePath();
      ctx.fill();
      if (on) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });
    ctx.restore();
  });

  // Telephone poles, each leaning its own way.
  const par = 0.62;
  const gap = 10 * s.scale;
  const base = layerBase(s, par, 20);
  const first = Math.floor((s.camX * s.scale * par) / gap) - 1;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  let prev: P | null = null;
  for (let i = first; i < first + Math.ceil(w / gap) + 3; i++) {
    const x = i * gap - s.camX * s.scale * par;
    const lean = (hash(i * 3.7) - 0.5) * 70;
    const top: P = [x + lean, base - s.scale * 4.4];
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(top[0], top[1]);
    ctx.moveTo(top[0] - 26, top[1] + 14 + lean * 0.1);
    ctx.lineTo(top[0] + 26, top[1] + 14 - lean * 0.1);
    ctx.stroke();
    if (prev !== null) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(prev[0], prev[1] + 14);
      ctx.quadraticCurveTo((prev[0] + top[0]) / 2, Math.max(prev[1], top[1]) + 90, top[0], top[1] + 14);
      ctx.stroke();
    }
    prev = top;
  }
}

function ground(ctx: CanvasRenderingContext2D, s: Scene): void {
  const g = visibleGround(s);
  for (const gap of s.level.gaps) {
    ctx.fillStyle = '#3f5f4a';
    ctx.fillRect(gap.x0 - 0.2, gap.y - 12, gap.x1 - gap.x0 + 0.4, 11.2);
    ctx.fillStyle = '#9fc08a';
    for (let i = 0; i < 3; i++) {
      // Bubbles. Something is down there.
      const k = (s.t * 0.5 + i * 0.37) % 1;
      ctx.beginPath();
      ctx.arc(gap.x0 + 0.3 + hash(i * 2.2) * (gap.x1 - gap.x0 - 0.6), gap.y - 2 + k * 1.1, 0.04 + k * 0.05, 0, TAU);
      ctx.fill();
    }
  }
  groundPath(ctx, s, g);
  const dirt = ctx.createLinearGradient(0, s.camY + 1, 0, s.camY - 5);
  dirt.addColorStop(0, '#7a5560');
  dirt.addColorStop(1, '#2c1a34');
  ctx.fillStyle = dirt;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  surfacePath(ctx, g, -0.12);
  ctx.strokeStyle = '#b18a62';
  ctx.lineWidth = 0.24;
  ctx.stroke();
  surfacePath(ctx, g, -0.25);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.03;
  ctx.stroke();
  surfacePath(ctx, g);
  ctx.lineWidth = 0.06;
  ctx.stroke();
  // Cracks and tufts of dead grass.
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  let last = -Infinity;
  for (const [x, y] of g) {
    if (x - last < 1.1) continue;
    last = x;
    const r = hash(Math.round(x * 4) * 1.31);
    if (r < 0.4) {
      ctx.moveTo(x, y - 0.3);
      ctx.lineTo(x + 0.12, y - 0.5);
      ctx.lineTo(x + 0.04, y - 0.66);
      ctx.lineTo(x + 0.2, y - 0.85);
    } else if (r < 0.7) {
      for (const d of [-0.1, 0, 0.1]) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + d * 0.5, y + 0.12, x + d * 1.6, y + 0.18 + r * 0.1);
      }
    }
  }
  ctx.stroke();
}

function particles(ctx: CanvasRenderingContext2D, s: Scene): void {
  for (const p of s.particles) {
    const k = p.age / p.life;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    ctx.lineWidth = 0.025;
    ctx.strokeStyle = INK;
    if (p.kind === 'dust') {
      ctx.fillStyle = '#c9a987';
      ctx.beginPath();
      for (let i = 0; i < 3; i++) ctx.arc(Math.cos(i * 2.1) * 0.05, Math.sin(i * 2.1) * 0.05, 0.05 + k * 0.1, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'feather') {
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.12, 0.04, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'drop') {
      ctx.fillStyle = '#8fb58a';
      ctx.beginPath();
      ctx.arc(0, 0, 0.05, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = '#eee47c';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 0.1 : 0.03;
        ctx.lineTo(Math.cos((i * TAU) / 8) * r, Math.sin((i * TAU) / 8) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = ['#b5383a', '#6a9a4c', '#eee47c', '#8a57b0'][p.seed % 4] ?? CREAM;
      ctx.fillRect(-0.05, -0.03, 0.1, 0.06);
    }
    ctx.restore();
  }
}

function overlay(ctx: CanvasRenderingContext2D, s: Scene): void {
  const { w, h } = s;
  // Lamps throw a sickly cone.
  ctx.globalCompositeOperation = 'lighter';
  for (const [lx, ly] of s.lamps) {
    const x = sx(s, lx);
    const y = sy(s, ly);
    const cone = ctx.createLinearGradient(0, y, 0, y + s.scale * 4);
    cone.addColorStop(0, 'rgba(238,228,124,0.34)');
    cone.addColorStop(1, 'rgba(238,228,124,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(x - 14, y);
    ctx.lineTo(x + 14, y);
    ctx.lineTo(x + s.scale * 1.5, y + s.scale * 4);
    ctx.lineTo(x - s.scale * 1.5, y + s.scale * 4);
    ctx.fill();
  }
  // Fireflies, or eyes.
  for (let i = 0; i < 18; i++) {
    const [x, y] = drift(s, i + 400, -8, -5, 0.4 + hash(i) * 0.8);
    const blink = Math.max(0, Math.sin(s.t * (0.8 + hash(i * 3)) + i * 2));
    ctx.fillStyle = `rgba(214,236,120,${0.5 * blink})`;
    ctx.beginPath();
    ctx.arc(x, y, 2 + blink * 2, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Fright lines around the pelican.
  if (s.impact > 0.2 || s.crashed) {
    const cx = sx(s, s.eye[0]);
    const cy = sy(s, s.eye[1]);
    const f = Math.floor(s.t * 10);
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.globalAlpha = s.crashed ? 0.8 : s.impact;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + hash(i + f) * 0.2;
      const r0 = 70 + hash(i * 2 + f) * 20;
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (r0 + 26 + hash(i * 3 + f) * 30), cy + Math.sin(a) * (r0 + 26 + hash(i * 3 + f) * 30));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (const word of s.words) {
    const text = WORDS[word.key];
    const loud = word.key === 'crash';
    const alpha = Math.max(0, 1 - Math.max(0, word.age - 0.9) / 0.5);
    const f = Math.floor(word.age * 14);
    ctx.save();
    ctx.translate(sx(s, word.x), sy(s, word.y) - 100 - word.age * 14);
    ctx.rotate(-0.1 + hash(word.seed) * 0.2);
    const size = (loud ? 1.25 : 0.8) * Math.min(1, 0.4 + word.age * 6);
    ctx.scale(size, size);
    ctx.globalAlpha = alpha;
    ctx.font = FONT;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    // Letter by letter, each shivering on its own.
    let x = -ctx.measureText(text).width / 2;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i] ?? '';
      const dy = loud ? (hash(i * 3 + f) - 0.5) * 16 : 0;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 12;
      ctx.strokeText(ch, x, dy);
      ctx.fillStyle = loud ? '#eee47c' : CREAM;
      ctx.fillText(ch, x, dy);
      x += ctx.measureText(ch).width;
    }
    ctx.restore();
  }

  // Painted-paper grain and a heavy purple vignette.
  const tile = ctx.createPattern(grain(), 'repeat');
  if (tile !== null) {
    ctx.globalAlpha = 0.16;
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = tile;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  const vig = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.38, w / 2, h * 0.55, Math.hypot(w, h) * 0.6);
  vig.addColorStop(0, 'rgba(24,8,36,0)');
  vig.addColorStop(1, 'rgba(24,8,36,0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

export const toon: Style = {
  id: 'toon',
  label: 'Spooky cartoon',
  draw(ctx, s) {
    screen(ctx, s);
    background(ctx, s);
    world(ctx, s);
    paint(ctx, s, s.decor, 0.012);
    ground(ctx, s);
    for (const [x, y] of s.wheels) {
      ctx.fillStyle = 'rgba(34,17,44,0.4)';
      ctx.beginPath();
      ctx.ellipse(x - 0.12, y - 0.37, 0.36, 0.05, 0, 0, TAU);
      ctx.fill();
    }
    paint(ctx, s, s.props, 0.025);
    paint(ctx, s, s.rider, 0.02);
    eyes(ctx, s);
    particles(ctx, s);
    screen(ctx, s);
    overlay(ctx, s);
  },
};
