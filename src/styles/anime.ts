// Style one: shonen anime. Heavy black line, hard two-tone shadows, a hidden village of tiled roofs under a
// huge blue sky, leaves on the wind, focus lines, and an aura when the pelican really gets going.
import { hash } from '../levels.ts';
import {
  TAU,
  layerBase,
  buildingPath,
  drift,
  groundPath,
  limbPath,
  primPath,
  screen,
  skyline,
  surfacePath,
  sx,
  sy,
  visibleGround,
  windows,
  world,
} from '../draw.ts';
import type { Prim, Role, Scene, Style } from '../draw.ts';

const INK = '#14121c';

const PAL: Record<Role, [string, string]> = {
  body: ['#ffffff', '#b9c6e6'],
  wing: ['#f2f5ff', '#a9b8de'],
  wingTip: ['#3a3f5e', '#20233a'],
  beak: ['#ffb52e', '#e2781a'],
  pouch: ['#ff8a3a', '#d95a1c'],
  leg: ['#ff8f24', '#d9661a'],
  legFar: ['#c96a1c', '#9c4c12'],
  eye: ['#14121c', '#14121c'],
  hat: ['#f0405a', '#b9203c'],
  white: ['#ffffff', '#c9d4ee'],
  scarf: ['#2d5fd0', '#1b3c94'],
  frame: ['#ff7a1a', '#c9520c'],
  metal: ['#dfe4ee', '#8d97ad'],
  saddle: ['#2b2f4a', '#181a2c'],
  pole: ['#7a5a40', '#52392a'],
  lamp: ['#fff2b0', '#ffc94d'],
  trunk: ['#7c5236', '#523322'],
  leaves: ['#4fae4a', '#2c7a3a'],
  wood: ['#c98f58', '#96643a'],
  sign: ['#d8342c', '#9c1c1c'],
  cone: ['#ff8a3c', '#d9601c'],
  coneStripe: ['#ffffff', '#ffffff'],
  box: ['#d9ac6c', '#a97c44'],
};

const WORDS = { crash: 'ドカッ!!', land: 'ガタン', finish: 'ゴール!', splash: 'ザブーン!', go: 'GO!' } as const;

function paint(ctx: CanvasRenderingContext2D, prims: Prim[], outline: number, hero = false): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of prims) {
    // The hero wears a headband, not a hat, and gets its eye drawn separately.
    if (hero && p.k !== 'wheel' && (p.role === 'hat' || p.role === 'white' || p.role === 'eye')) continue;
    if (p.k === 'wheel') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.075;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r - 0.035, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#5c5f85';
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r - 0.03, 0.3, 1.5);
      ctx.stroke();
      ctx.strokeStyle = '#e6ecfa';
      ctx.lineWidth = 0.018;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r - 0.085, 0, TAU);
      ctx.stroke();
      const fast = Math.abs(p.spin) > 14;
      ctx.strokeStyle = fast ? 'rgba(230,236,250,0.55)' : '#aab6d6';
      ctx.lineWidth = fast ? 0.03 : 0.012;
      ctx.beginPath();
      if (fast) {
        // Too fast to see spokes: three smeared arcs.
        for (let i = 0; i < 3; i++) {
          const a = p.a + (i * TAU) / 3;
          ctx.moveTo(p.x + Math.cos(a) * 0.17, p.y + Math.sin(a) * 0.17);
          ctx.arc(p.x, p.y, 0.17, a, a + 1.1);
        }
      } else {
        for (let i = 0; i < 8; i++) {
          const a = p.a + (i * TAU) / 8;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + Math.cos(a) * (p.r - 0.09), p.y + Math.sin(a) * (p.r - 0.09));
        }
      }
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 0.035, 0, TAU);
      ctx.fill();
      continue;
    }
    const [light, shade] = PAL[p.role];
    if (p.k === 'limb') {
      limbPath(ctx, p.pts);
      ctx.strokeStyle = INK;
      ctx.lineWidth = p.w + outline * 2;
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.lineWidth = p.w;
      ctx.stroke();
      continue;
    }
    if (p.k === 'dot' && p.role === 'eye') {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.35, p.r * 1.75, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(p.x + p.r * 0.4, p.y + p.r * 0.7, p.r * 0.5, 0, TAU);
      ctx.arc(p.x - p.r * 0.4, p.y - p.r * 0.6, p.r * 0.25, 0, TAU);
      ctx.fill();
      continue;
    }
    // Two flat tones: the shade everywhere, then the light tone shifted towards the sun.
    primPath(ctx, p);
    ctx.strokeStyle = INK;
    ctx.lineWidth = outline * 2;
    ctx.stroke();
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.translate(0.05, 0.07);
    primPath(ctx, p);
    ctx.fillStyle = light;
    ctx.fill();
    ctx.restore();
  }
}

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, dy: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const cx = x + (i - 3) * r * 0.62;
    const cr = r * (0.55 + hash(seed + i) * 0.6) * (1 - Math.abs(i - 3) * 0.12);
    ctx.moveTo(cx + cr, y - cr * 0.5 + dy);
    ctx.arc(cx, y - cr * 0.5 + dy, cr, 0, TAU);
  }
  ctx.rect(x - r * 2.3, y - r * 0.25 + dy, r * 4.6, r * 0.5);
  ctx.fill();
}

/** A house with a curved, tiled roof. `tiers` stacks more roofs on top. */
function house(ctx: CanvasRenderingContext2D, x: number, base: number, w: number, h: number, seed: number, line: number): void {
  const walls = ['#f6e7c4', '#efd6a8', '#f3dcc0', '#e6d2b0', '#f8eed6'];
  const roofs = ['#3f6aa8', '#b8452e', '#4d8a6a', '#c9742c', '#5b5f8c'];
  const tiers = h > w * 1.3 ? 2 : 1;
  const roof = roofs[Math.floor(hash(seed + 11) * roofs.length)] ?? '#3f6aa8';
  let top = base;
  let width = w;
  let left = x;
  for (let t = 0; t < tiers; t++) {
    const storey = (h / tiers) * (t === 0 ? 1.1 : 0.9);
    top -= storey;
    ctx.fillStyle = walls[Math.floor(hash(seed + 9 + t) * walls.length)] ?? '#f6e7c4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.fillRect(left, top, width, storey);
    // Hard shadow under the eaves and down the side away from the sun.
    ctx.fillStyle = 'rgba(70,80,150,0.3)';
    ctx.fillRect(left, top, width, storey * 0.22);
    ctx.fillRect(left, top, width * 0.2, storey);
    ctx.strokeRect(left, top, width, storey);
    // Timber frame.
    ctx.strokeStyle = '#7a4a2c';
    ctx.lineWidth = line * 1.4;
    ctx.beginPath();
    const posts = Math.max(2, Math.round(width / (w / 4)));
    for (let i = 1; i < posts; i++) {
      ctx.moveTo(left + (width * i) / posts, top);
      ctx.lineTo(left + (width * i) / posts, top + storey);
    }
    ctx.moveTo(left, top + storey * 0.55);
    ctx.lineTo(left + width, top + storey * 0.55);
    ctx.stroke();
    // Windows: a round one, or paper screens.
    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 0.8;
    if (hash(seed + 30 + t) > 0.55) {
      ctx.fillStyle = '#2b3f6e';
      ctx.beginPath();
      ctx.arc(left + width * 0.5, top + storey * 0.36, Math.min(width, storey) * 0.14, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else {
      for (let i = 0; i < posts; i++) {
        if (hash(seed + 40 + i + t * 9) < 0.35) continue;
        const wx = left + (width * (i + 0.2)) / posts;
        ctx.fillStyle = hash(seed + 50 + i) > 0.6 ? '#ffe9a6' : '#35508c';
        ctx.fillRect(wx, top + storey * 0.26, (width * 0.6) / posts, storey * 0.22);
        ctx.strokeRect(wx, top + storey * 0.26, (width * 0.6) / posts, storey * 0.22);
      }
    }
    // The roof: wide eaves that curl up at the ends.
    const over = width * 0.16;
    const rise = Math.min(width * 0.3, storey * 0.75);
    ctx.beginPath();
    ctx.moveTo(left - over, top + rise * 0.12);
    ctx.quadraticCurveTo(left + width * 0.2, top - rise * 0.25, left + width * 0.36, top - rise);
    ctx.lineTo(left + width * 0.64, top - rise);
    ctx.quadraticCurveTo(left + width * 0.8, top - rise * 0.25, left + width + over, top + rise * 0.12);
    ctx.lineTo(left + width + over * 0.8, top + rise * 0.3);
    ctx.lineTo(left - over * 0.8, top + rise * 0.3);
    ctx.closePath();
    ctx.fillStyle = roof;
    ctx.fill();
    ctx.lineWidth = line;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    // Tiles, and the lit half of the roof.
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(left + width * 0.5, top - rise, width, rise * 2);
    ctx.strokeStyle = 'rgba(20,18,28,0.45)';
    ctx.lineWidth = line * 0.5;
    ctx.beginPath();
    for (let i = -2; i <= 12; i++) {
      const tx = left + (width * i) / 10;
      ctx.moveTo(left + width * 0.5 + (tx - left - width * 0.5) * 0.3, top - rise);
      ctx.lineTo(tx + (tx - left - width * 0.5) * 0.25, top + rise * 0.3);
    }
    ctx.stroke();
    ctx.restore();
    top -= rise * 0.7;
    left += width * 0.14;
    width *= 0.72;
  }
  // A shop banner on some.
  if (hash(seed + 60) > 0.6) {
    const bx = x + w * 0.74;
    const by = base - (h / tiers) * 0.95;
    const bw = w * 0.13;
    const bh = (h / tiers) * 0.7;
    ctx.fillStyle = '#d8342c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 0.8;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) ctx.fillRect(bx + bw * 0.25, by + bh * (0.14 + i * 0.28), bw * 0.5, bh * 0.14);
  }
}

function background(ctx: CanvasRenderingContext2D, s: Scene): void {
  const { w, h } = s;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.75);
  sky.addColorStop(0, '#1463d6');
  sky.addColorStop(0.55, '#57aef5');
  sky.addColorStop(1, '#d6f1ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Towering summer clouds, two flat tones.
  for (let i = 0; i < 6; i++) {
    const span = w + 800;
    const x = ((((hash(i * 4.2) * span - s.camX * s.scale * 0.03 * (1 + (i % 3))) % span) + span) % span) - 400;
    const y = h * (0.2 + hash(i * 7.7) * 0.32);
    const r = 48 + hash(i * 2.1) * 60;
    cloud(ctx, x, y, r, i * 10, r * 0.2, '#a9c8f2');
    cloud(ctx, x, y, r, i * 10, 0, '#ffffff');
    cloud(ctx, x + r * 0.4, y - r * 0.7, r * 0.6, i * 10 + 5, r * 0.12, '#a9c8f2');
    cloud(ctx, x + r * 0.4, y - r * 0.7, r * 0.6, i * 10 + 5, 0, '#ffffff');
  }

  // Wooded cliffs behind the village.
  for (const [par, colour, amp, lift] of [[0.05, '#7fb0c9', 70, 90], [0.1, '#3f8a5e', 46, 40]] as const) {
    const base = layerBase(s, par, 0);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) {
      const wx = x + s.camX * s.scale * par;
      const ridge = Math.sin(wx * 0.0031) * amp + Math.sin(wx * 0.0083 + 1.3) * amp * 0.45;
      const trees = Math.abs(Math.sin(wx * 0.09)) * 7;
      ctx.lineTo(x, base - lift - amp - ridge - trees);
    }
    ctx.lineTo(w, h);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(214,241,255,0.4)';
  ctx.fillRect(0, layerBase(s, 0.1, -70), w, 110);

  ctx.lineJoin = 'round';
  const far = layerBase(s, 0.2, 24);
  skyline(s, 1, 0.2, 0.3, 4.6, (b) => house(ctx, b.x, far, b.w * 0.8, b.h * 0.42, b.seed, 1.5));
  ctx.fillStyle = 'rgba(190,225,255,0.35)';
  ctx.fillRect(0, far - 200, w, 230);
  const near = layerBase(s, 0.45, 30);
  skyline(s, 2, 0.34, 0.6, 6.5, (b) => house(ctx, b.x, near, b.w * 0.82, b.h * 0.4, b.seed, 3));

  // Wooden poles and sagging wires.
  const par = 0.62;
  const gap = 9 * s.scale;
  const base3 = layerBase(s, par, 20);
  const off = (((-s.camX * s.scale * par) % gap) + gap) % gap;
  for (let x = off - gap; x < w + gap; x += gap) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x, base3);
    ctx.lineTo(x, base3 - s.scale * 4.6);
    ctx.moveTo(x - 24, base3 - s.scale * 4.3);
    ctx.lineTo(x + 24, base3 - s.scale * 4.3);
    ctx.stroke();
    ctx.strokeStyle = '#8a6444';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (const dx of [-20, 20]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, base3 - s.scale * 4.3);
      ctx.quadraticCurveTo(x + dx + gap / 2, base3 - s.scale * 3.7, x + dx + gap, base3 - s.scale * 4.3);
      ctx.stroke();
    }
  }
}

function ground(ctx: CanvasRenderingContext2D, s: Scene): void {
  const g = visibleGround(s);
  for (const gap of s.level.gaps) {
    ctx.fillStyle = '#3f9be0';
    ctx.fillRect(gap.x0 - 0.2, gap.y - 12, gap.x1 - gap.x0 + 0.4, 11.2);
    ctx.fillStyle = '#d3f0ff';
    for (let i = 0; i < 3; i++) {
      const wx = gap.x0 + (((i * 0.7 + s.t * 0.4) % 1) + 1) % 1 * (gap.x1 - gap.x0 - 0.5);
      ctx.fillRect(wx, gap.y - 0.9 - i * 0.25, 0.5, 0.05);
    }
  }
  // A packed-dirt village road.
  groundPath(ctx, s, g);
  ctx.fillStyle = '#a9794a';
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  surfacePath(ctx, g, -0.55);
  ctx.strokeStyle = '#8c5f38';
  ctx.lineWidth = 0.5;
  ctx.stroke();
  surfacePath(ctx, g, -0.12);
  ctx.strokeStyle = '#e6c088';
  ctx.lineWidth = 0.24;
  ctx.stroke();
  surfacePath(ctx, g, -0.245);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.03;
  ctx.stroke();
  surfacePath(ctx, g);
  ctx.lineWidth = 0.06;
  ctx.stroke();
  // Tufts of grass and pebbles along the edge.
  ctx.lineCap = 'round';
  let last = -Infinity;
  for (const [x, y] of g) {
    if (x - last < 0.9) continue;
    last = x;
    const r = hash(Math.round(x * 4) * 1.31);
    if (r < 0.45) {
      ctx.strokeStyle = '#3f9a44';
      ctx.lineWidth = 0.035;
      ctx.beginPath();
      for (const d of [-0.09, 0, 0.09]) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + d * 0.4, y + 0.1, x + d * 1.5, y + 0.15 + r * 0.12);
      }
      ctx.stroke();
    } else if (r < 0.7) {
      ctx.fillStyle = '#8c5f38';
      ctx.beginPath();
      ctx.ellipse(x, y - 0.42 - r * 0.2, 0.07, 0.035, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** A plain forehead protector with two long tails, a sharp eye and a brow that means business. */
function face(ctx: CanvasRenderingContext2D, s: Scene): void {
  const c = Math.cos(s.headAngle);
  const n = Math.sin(s.headAngle);
  const hx = s.eye[0] - (c * 0.035 - n * 0.025);
  const hy = s.eye[1] - (n * 0.035 + c * 0.025);
  const at = (x: number, y: number): [number, number] => [hx + c * x - n * y, hy + n * x + c * y];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Tails first, so the band covers the knot.
  const knot = at(-0.1, 0.055);
  const pull = Math.max(-0.25, Math.min(0.1, -s.speed * 0.03 - s.wind * 0.1));
  for (const [i, len] of [[0, 0.42], [1, 0.34]] as const) {
    const wave = Math.sin(s.t * 9 + i * 1.7) * 0.05;
    const mid: [number, number] = [knot[0] - len * 0.5 + pull * 0.5, knot[1] + (i === 0 ? 0.03 : -0.05) + wave];
    const end: [number, number] = [knot[0] - len + pull, knot[1] + (i === 0 ? 0.0 : -0.12) - wave * 1.6];
    for (const [colour, width] of [[INK, 0.085], ['#2d5fd0', 0.045]] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(knot[0], knot[1]);
      ctx.quadraticCurveTo(mid[0], mid[1], end[0], end[1]);
      ctx.stroke();
    }
  }
  const a = at(-0.105, 0.05);
  const b = at(0.1, 0.085);
  for (const [colour, width] of [[INK, 0.1], ['#2d5fd0', 0.06]] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  const p0 = at(-0.02, 0.066);
  const p1 = at(0.075, 0.082);
  for (const [colour, width] of [[INK, 0.075], ['#dfe4ee', 0.042]] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  // Eye: tall, dark, two highlights, and a slanted brow.
  const e = at(0.04, 0.005);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.014;
  ctx.beginPath();
  ctx.ellipse(e[0], e[1], 0.036, 0.042, s.headAngle, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = s.crashed ? '#14121c' : '#1f6fd6';
  ctx.beginPath();
  ctx.ellipse(e[0] + c * 0.006, e[1] + n * 0.006, s.crashed ? 0.01 : 0.022, s.crashed ? 0.01 : 0.03, s.headAngle, 0, TAU);
  ctx.fill();
  if (!s.crashed) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(e[0] + c * 0.006, e[1] + n * 0.006, 0.011, 0.017, s.headAngle, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(e[0] + 0.01, e[1] + 0.014, 0.008, 0, TAU);
    ctx.fill();
  }
  const br0 = at(-0.005, 0.055);
  const br1 = at(0.085, s.crashed ? 0.075 : 0.032);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.022;
  ctx.beginPath();
  ctx.moveTo(br0[0], br0[1]);
  ctx.lineTo(br1[0], br1[1]);
  ctx.stroke();
}

/** Blue fire streaming off the bike once it is going flat out. */
function aura(ctx: CanvasRenderingContext2D, s: Scene): void {
  const k = Math.min(1, Math.max(0, (Math.abs(s.speed) - 5.5) / 2.5));
  if (k <= 0 || s.crashed) return;
  const f = Math.floor(s.t * 12);
  const a = s.wheels[0];
  const b = s.wheels[1];
  if (a === undefined || b === undefined) return;
  const cx = (a[0] + b[0]) / 2;
  const cy = (a[1] + b[1]) / 2 + 0.55;
  for (const [colour, grow] of [['rgba(60,140,255,0.55)', 1], ['rgba(170,225,255,0.75)', 0.72]] as const) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const ang = (i / n) * TAU;
      // Tongues of flame, longest behind.
      const back = Math.max(0, -Math.cos(ang));
      const tongue = (i % 2 === 0 ? 1 : 0.55) * (0.25 + hash(i * 3.1 + f) * 0.3) * k;
      const r = (0.95 + tongue + back * (0.5 + hash(i + f * 1.7) * 0.5) * k) * grow;
      ctx.lineTo(cx + Math.cos(ang) * r * 1.05, cy + Math.sin(ang) * r * 0.95);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function particles(ctx: CanvasRenderingContext2D, s: Scene): void {
  for (const p of s.particles) {
    const k = p.age / p.life;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    ctx.lineWidth = 0.02;
    ctx.strokeStyle = INK;
    if (p.kind === 'dust') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 0.06 + k * 0.14, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'feather') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.11, 0.035, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'drop') {
      ctx.fillStyle = '#8fd4ff';
      ctx.beginPath();
      ctx.arc(0, 0, 0.05, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = '#fff6a8';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 0.09 : 0.025;
        ctx.lineTo(Math.cos((i * TAU) / 8) * r, Math.sin((i * TAU) / 8) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = ['#ff7a1a', '#2d5fd0', '#ffc24d', '#e8281c'][p.seed % 4] ?? '#fff';
      ctx.fillRect(-0.05, -0.03, 0.1, 0.06);
    }
    ctx.restore();
  }
}

function overlay(ctx: CanvasRenderingContext2D, s: Scene): void {
  const { w, h } = s;
  // Leaves on the wind.
  for (let i = 0; i < 34; i++) {
    const [x, y] = drift(s, i, -30 + s.wind * 80, 46, 0.5 + hash(i) * 0.6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(s.t * (1 + hash(i * 5)) + i);
    ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(s.t * 2 + i)));
    ctx.fillStyle = i % 3 === 0 ? '#2c8a3a' : '#57b84a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    const len = 7 + hash(i * 3) * 5;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -5, len, 0);
    ctx.quadraticCurveTo(0, 5, -len, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Speed lines.
  const fast = Math.min(1, Math.max(0, (Math.abs(s.speed) - 4.5) / 4));
  if (fast > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${0.85 * fast})`;
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const y = hash(i * 3.3 + Math.floor(s.t * 14)) * h;
      const x = hash(i * 1.9 + Math.floor(s.t * 14) * 2.3) * w;
      ctx.lineWidth = 1 + hash(i) * 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 80 - 260 * fast * hash(i * 7), y);
      ctx.stroke();
    }
  }
  // Impact burst around the pelican.
  if (s.impact > 0.25) {
    const cx = sx(s, s.eye[0]);
    const cy = sy(s, s.eye[1]);
    ctx.fillStyle = `rgba(20,18,28,${s.impact * 0.9})`;
    ctx.beginPath();
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const far = Math.hypot(w, h);
      const near = 110 + hash(i * 1.7) * 120;
      ctx.moveTo(cx + Math.cos(a - 0.02) * far, cy + Math.sin(a - 0.02) * far);
      ctx.lineTo(cx + Math.cos(a) * near, cy + Math.sin(a) * near);
      ctx.lineTo(cx + Math.cos(a + 0.02) * far, cy + Math.sin(a + 0.02) * far);
    }
    ctx.fill();
  }
  // Sweat drop when things have gone wrong.
  if (s.crashed) {
    const cx = sx(s, s.eye[0]) - 16;
    const cy = sy(s, s.eye[1]) - 34;
    ctx.fillStyle = '#9ad8ff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.quadraticCurveTo(cx + 11, cy + 4, cx, cy + 8);
    ctx.quadraticCurveTo(cx - 11, cy + 4, cx, cy - 16);
    ctx.fill();
    ctx.stroke();
  }
  for (const word of s.words) {
    const text = WORDS[word.key];
    const pop = Math.min(1, word.age / 0.12);
    const alpha = Math.max(0, 1 - Math.max(0, word.age - 0.9) / 0.5);
    ctx.save();
    ctx.translate(sx(s, word.x), sy(s, word.y) - 70 - word.age * 20);
    ctx.rotate(-0.12 + hash(word.seed) * 0.2);
    ctx.scale(0.4 + pop * 0.8, 0.4 + pop * 0.8);
    ctx.globalAlpha = alpha;
    ctx.font = '900 54px "Hiragino Maru Gothic ProN", "Yu Gothic", "Meiryo", ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 12;
    ctx.strokeText(text, 0, 0);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = word.key === 'finish' || word.key === 'go' ? '#2d5fd0' : '#e8281c';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}

export const anime: Style = {
  id: 'anime',
  label: 'Anime',
  draw(ctx, s) {
    screen(ctx, s);
    background(ctx, s);
    world(ctx, s);
    paint(ctx, s.decor, 0.03);
    ground(ctx, s);
    // A flat blob of shadow under the bike.
    for (const [x, y] of s.wheels) {
      ctx.fillStyle = 'rgba(43,37,64,0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y - 0.36, 0.3, 0.04, 0, 0, TAU);
      ctx.fill();
    }
    paint(ctx, s.props, 0.028);
    aura(ctx, s);
    paint(ctx, s.rider, 0.03, true);
    face(ctx, s);
    // A blush, because of course.
    ctx.fillStyle = 'rgba(255,120,150,0.5)';
    ctx.beginPath();
    ctx.ellipse(s.eye[0] - 0.01 * Math.cos(s.headAngle) + 0.045 * Math.sin(s.headAngle), s.eye[1] - 0.045 * Math.cos(s.headAngle), 0.03, 0.016, s.headAngle, 0, TAU);
    ctx.fill();
    particles(ctx, s);
    screen(ctx, s);
    overlay(ctx, s);
  },
};
