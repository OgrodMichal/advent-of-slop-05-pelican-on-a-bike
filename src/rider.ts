// Turns the physics bodies into shapes: the bike, the pelican riding it, loose props and street furniture.
import type { Body } from 'planck';
import { BB, CRANK, NECK, SADDLE, TORSO_UP } from './game.ts';
import type { Game } from './game.ts';
import { hash } from './levels.ts';
import type { Decor } from './levels.ts';
import type { P, Prim } from './draw.ts';

interface Tf {
  x: number;
  y: number;
  c: number;
  s: number;
}

function tf(b: Body): Tf {
  const p = b.getPosition();
  const a = b.getAngle();
  return { x: p.x, y: p.y, c: Math.cos(a), s: Math.sin(a) };
}

function at(t: Tf, x: number, y: number): P {
  return [t.x + t.c * x - t.s * y, t.y + t.s * x + t.c * y];
}

/** The middle joint of a two-bone limb from a to b. `bend` picks the side the joint sticks out to. */
function ik(a: P, b: P, l1: number, l2: number, bend: number): P {
  let dx = b[0] - a[0];
  let dy = b[1] - a[1];
  let d = Math.hypot(dx, dy) || 1e-6;
  const max = (l1 + l2) * 0.999;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  return [a[0] + (dx / d) * along - (dy / d) * off, a[1] + (dy / d) * along + (dx / d) * off];
}

export interface Rider {
  prims: Prim[];
  eye: P;
  headAngle: number;
  wheels: P[];
}

/**
 * How good the drawing is, after the "pelican riding a bicycle" test people give to language models:
 * small models return a few shapes that do not connect, middling ones something recognisable but wrong,
 * the best ones an actual pelican on an actual bike. The physics underneath is the same for all three.
 */
export type Draft = 'tiny' | 'mid' | 'frontier';

function oval(t: Tf, cx: number, cy: number, rx: number, ry: number, role: 'body' | 'wing'): Prim {
  const pts: P[] = [];
  for (let i = 0; i < 10; i++) pts.push(at(t, cx + Math.cos((i / 10) * Math.PI * 2) * rx, cy + Math.sin((i / 10) * Math.PI * 2) * ry));
  return { k: 'blob', role, pts };
}

function crude(g: Game, draft: 'tiny' | 'mid'): Rider {
  const out: Prim[] = [];
  const f = tf(g.frame);
  const to = tf(g.torso);
  const hd = tf(g.head);
  const rear = g.rear.getPosition();
  const front = g.front.getPosition();
  const rearHub: P = [rear.x, rear.y];
  const frontHub: P = [front.x, front.y];
  const crashed = g.status === 'crashed';

  if (draft === 'tiny') {
    // Two circles of different sizes, one line, an egg, a head that is not attached to anything.
    out.push({ k: 'wheel', x: rear.x, y: rear.y, r: 0.34, a: g.rear.getAngle(), spin: g.rear.getAngularVelocity() });
    out.push({ k: 'wheel', x: front.x + 0.1, y: front.y + 0.09, r: 0.24, a: g.front.getAngle(), spin: g.front.getAngularVelocity() });
    out.push({ k: 'limb', role: 'frame', w: 0.06, pts: [rearHub, at(f, 0.62, 0.3)] });
    out.push({ k: 'limb', role: 'frame', w: 0.05, pts: [at(f, -0.12, 0.08), at(f, -0.2, 0.62)] });
    out.push({ k: 'limb', role: 'leg', w: 0.045, pts: [at(to, -0.1, -0.12), at(to, -0.12, -0.5)] });
    out.push({ k: 'limb', role: 'leg', w: 0.045, pts: [at(to, 0.1, -0.12), at(to, 0.13, -0.5)] });
    out.push(oval(to, 0, 0.04, 0.32, 0.2, 'body'));
    const head = at(hd, 0.16, 0.12);
    out.push({ k: 'blob', role: 'beak', pts: [at(hd, 0.2, 0.2), at(hd, 0.5, 0.36), at(hd, 0.25, 0.08)] });
    out.push({ k: 'dot', role: 'body', x: head[0], y: head[1], r: 0.095 });
    const eye = at(hd, 0.18, 0.14);
    out.push({ k: 'dot', role: 'eye', x: eye[0], y: eye[1], r: 0.022 });
    return { prims: out, eye, headAngle: g.head.getAngle(), wheels: [rearHub, frontHub] };
  }

  // Recognisable, and wrong in the usual ways: no handlebars, a fork that misses the wheel, legs with no
  // knees, a neck like a pipe.
  const bb = at(f, BB[0], BB[1]);
  const seatTop = at(f, SADDLE[0], SADDLE[1] - 0.07);
  const headTop = at(f, 0.36, 0.55);
  const phi = g.crank;
  const pedalL = at(f, BB[0] + Math.sin(phi) * CRANK, BB[1] + Math.cos(phi) * CRANK);
  const pedalR = at(f, BB[0] - Math.sin(phi) * CRANK, BB[1] - Math.cos(phi) * CRANK);
  const hip = at(to, 0, -0.2);
  out.push({ k: 'limb', role: 'legFar', w: 0.045, pts: [hip, crashed ? at(to, -0.15, -0.8) : pedalR] });
  out.push({ k: 'wheel', x: rear.x, y: rear.y, r: 0.34, a: g.rear.getAngle(), spin: g.rear.getAngularVelocity() });
  out.push({ k: 'wheel', x: front.x, y: front.y, r: 0.34, a: g.front.getAngle(), spin: g.front.getAngularVelocity() });
  for (const [a, b] of [[rearHub, bb], [bb, seatTop], [seatTop, headTop], [bb, headTop], [rearHub, seatTop]] as const) {
    out.push({ k: 'limb', role: 'frame', w: 0.05, pts: [a, b] });
  }
  out.push({ k: 'limb', role: 'frame', w: 0.05, pts: [headTop, at(f, 0.66, 0.12)] });
  out.push({ k: 'limb', role: 'saddle', w: 0.07, pts: [at(f, SADDLE[0] - 0.14, SADDLE[1]), at(f, SADDLE[0] + 0.14, SADDLE[1])] });
  out.push({ k: 'limb', role: 'metal', w: 0.035, pts: [pedalR, pedalL] });
  out.push(oval(to, 0, 0.02, 0.2, 0.3, 'body'));
  out.push(oval(to, -0.03, 0.02, 0.1, 0.19, 'wing'));
  out.push({ k: 'limb', role: 'body', w: 0.07, pts: [at(to, 0.06, 0.26), at(hd, 0, -0.05)] });
  out.push({ k: 'blob', role: 'beak', pts: [at(hd, 0.05, 0.06), at(hd, 0.56, -0.03), at(hd, 0.05, -0.08)] });
  out.push({ k: 'dot', role: 'body', x: hd.x, y: hd.y, r: 0.1 });
  const eye = at(hd, 0.035, 0.025);
  out.push({ k: 'dot', role: 'eye', x: eye[0], y: eye[1], r: 0.022 });
  out.push({ k: 'limb', role: 'leg', w: 0.045, pts: [hip, crashed ? at(to, 0.15, -0.8) : pedalL] });
  return { prims: out, eye, headAngle: g.head.getAngle(), wheels: [rearHub, frontHub] };
}

export function buildRider(g: Game, t: number, draft: Draft = 'frontier'): Rider {
  if (draft !== 'frontier') return crude(g, draft);
  const out: Prim[] = [];
  const f = tf(g.frame);
  const to = tf(g.torso);
  const hd = tf(g.head);
  const rear = g.rear.getPosition();
  const front = g.front.getPosition();
  const crashed = g.status === 'crashed';
  const v = g.frame.getLinearVelocity();

  const bb = at(f, BB[0], BB[1]);
  const seatTop = at(f, SADDLE[0], SADDLE[1] - 0.07);
  const headTop = at(f, 0.36, 0.55);
  const headBot = at(f, 0.4, 0.33);
  const grip = at(f, 0.48, 0.74);
  const phi = g.crank;
  const pedalL = at(f, BB[0] + Math.sin(phi) * CRANK, BB[1] + Math.cos(phi) * CRANK);
  const pedalR = at(f, BB[0] - Math.sin(phi) * CRANK, BB[1] - Math.cos(phi) * CRANK);

  const hip = at(to, -0.02, -TORSO_UP + 0.1);
  const shoulder = at(to, 0.1, 0.12);
  const flap = Math.sin(t * 2.5) * 0.4; // limp, barely stirring
  const footL: P = crashed ? at(to, 0.16 + 0.1 * flap, -0.95) : pedalL;
  const footR: P = crashed ? at(to, -0.12 - 0.1 * flap, -0.98) : pedalR;
  const hand: P = crashed ? at(to, -0.45 + 0.1 * flap, 0.5 + 0.35 * flap) : grip;
  const kneeL = ik(hip, footL, 0.42, 0.44, -1);
  const kneeR = ik(hip, footR, 0.42, 0.44, -1);
  const elbow = ik(shoulder, hand, 0.37, 0.37, crashed ? -1 : 1);

  const foot = (p: P, role: 'leg' | 'legFar'): Prim => ({
    k: 'blob',
    role,
    pts: [
      [p[0] - 0.05 * f.c, p[1] - 0.05 * f.s + 0.02],
      [p[0] + 0.14 * f.c, p[1] + 0.14 * f.s + 0.035],
      [p[0] + 0.16 * f.c, p[1] + 0.16 * f.s - 0.02],
      [p[0] - 0.05 * f.c, p[1] - 0.05 * f.s - 0.02],
    ],
  });

  // Far side.
  out.push({ k: 'limb', role: 'legFar', w: 0.05, pts: [hip, kneeR, footR] });
  out.push(foot(footR, 'legFar'));
  out.push({ k: 'limb', role: 'metal', w: 0.035, pts: [bb, pedalR] });

  // Bike.
  out.push({ k: 'wheel', x: rear.x, y: rear.y, r: 0.34, a: g.rear.getAngle(), spin: g.rear.getAngularVelocity() });
  out.push({ k: 'wheel', x: front.x, y: front.y, r: 0.34, a: g.front.getAngle(), spin: g.front.getAngularVelocity() });
  const rearHub: P = [rear.x, rear.y];
  const frontHub: P = [front.x, front.y];
  const tube = (a: P, b: P, w = 0.05): void => {
    out.push({ k: 'limb', role: 'frame', w, pts: [a, b] });
  };
  tube(rearHub, bb, 0.035);
  tube(rearHub, seatTop, 0.03);
  tube(bb, seatTop);
  tube(bb, headBot, 0.055);
  tube(seatTop, headTop);
  tube(headTop, headBot, 0.055);
  out.push({ k: 'limb', role: 'metal', w: 0.04, pts: [headBot, frontHub] });
  out.push({ k: 'limb', role: 'metal', w: 0.035, pts: [headTop, at(f, 0.37, 0.7), grip] });
  out.push({ k: 'limb', role: 'metal', w: 0.03, pts: [seatTop, at(f, SADDLE[0], SADDLE[1] - 0.01)] });
  out.push({
    k: 'blob',
    role: 'saddle',
    pts: [at(f, SADDLE[0] - 0.14, SADDLE[1] + 0.03), at(f, SADDLE[0] + 0.13, SADDLE[1] + 0.01), at(f, SADDLE[0] + 0.12, SADDLE[1] - 0.03), at(f, SADDLE[0] - 0.13, SADDLE[1] - 0.04)],
  });
  out.push({ k: 'dot', role: 'metal', x: bb[0], y: bb[1], r: 0.075 });
  out.push({ k: 'limb', role: 'metal', w: 0.035, pts: [bb, pedalL] });

  // Pelican.
  out.push({
    k: 'blob',
    role: 'wingTip',
    pts: [at(to, -0.1, -0.2), at(to, -0.4, -0.34), at(to, -0.3, -0.2), at(to, -0.38, -0.12), at(to, -0.14, -0.02)],
  });
  const body: P[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    body.push(at(to, Math.cos(a) * 0.215 + 0.025 + 0.03 * Math.max(0, Math.cos(a - 0.6)), Math.sin(a) * 0.31 + 0.02));
  }
  out.push({ k: 'blob', role: 'body', pts: body });

  const neckBase = at(to, NECK[0], NECK[1] - 0.04);
  const headC: P = [hd.x, hd.y];
  const neck: P[] = [neckBase, at(to, NECK[0] - 0.09, NECK[1] + 0.13), at(hd, -0.07, -0.17), at(hd, -0.01, -0.03)];
  out.push({ k: 'limb', role: 'body', w: 0.105, pts: neck });

  const lagX = Math.max(-0.2, Math.min(0.2, -v.x * 0.02 - g.wind * 0.08));
  const wave = Math.sin(t * 9) * 0.03;
  const sc0 = at(to, NECK[0] - 0.06, NECK[1] + 0.07);
  out.push({
    k: 'limb',
    role: 'scarf',
    w: 0.06,
    pts: [sc0, [sc0[0] - 0.14 + lagX, sc0[1] - 0.08 + wave], [sc0[0] - 0.3 + lagX * 2, sc0[1] - 0.06 - wave * 2 + Math.min(0, v.y * 0.01)]],
  });
  out.push({ k: 'limb', role: 'scarf', w: 0.075, pts: [at(to, NECK[0] - 0.11, NECK[1] + 0.05), at(to, NECK[0] + 0.0, NECK[1] + 0.09)] });

  const sag = 0.02 * Math.sin(t * 6) + Math.max(-0.03, Math.min(0.06, -g.head.getLinearVelocity().y * 0.012));
  out.push({
    k: 'blob',
    role: 'pouch',
    pts: [at(hd, 0.05, -0.02), at(hd, 0.5, -0.045), at(hd, 0.36, -0.13 - sag), at(hd, 0.14, -0.15 - sag)],
  });
  out.push({ k: 'dot', role: 'body', x: headC[0], y: headC[1], r: 0.105 });
  out.push({
    k: 'blob',
    role: 'beak',
    pts: [at(hd, 0.05, 0.045), at(hd, 0.3, 0.015), at(hd, 0.53, -0.015), at(hd, 0.535, -0.07), at(hd, 0.3, -0.03), at(hd, 0.06, -0.03)],
  });
  out.push({
    k: 'blob',
    role: 'hat',
    pts: [at(hd, -0.1, 0.05), at(hd, 0.08, 0.075), at(hd, 0.0, 0.2), at(hd, -0.2 + lagX, 0.22 + wave), at(hd, -0.14, 0.12)],
  });
  out.push({ k: 'limb', role: 'white', w: 0.05, pts: [at(hd, -0.11, 0.04), at(hd, 0.09, 0.075)] });
  const pom = at(hd, -0.21 + lagX, 0.2 + wave);
  out.push({ k: 'dot', role: 'white', x: pom[0], y: pom[1], r: 0.04 });
  const eye = at(hd, 0.035, 0.025);
  out.push({ k: 'dot', role: 'eye', x: eye[0], y: eye[1], r: 0.022 });

  // Near side.
  out.push({ k: 'limb', role: 'leg', w: 0.05, pts: [hip, kneeL, footL] });
  out.push(foot(footL, 'leg'));
  const ux = hand[0] - shoulder[0];
  const uy = hand[1] - shoulder[1];
  const ul = Math.hypot(ux, uy) || 1;
  const n: P = [-uy / ul, ux / ul];
  const side = crashed ? -1 : 1;
  out.push({
    k: 'blob',
    role: 'wingTip',
    pts: [
      [elbow[0] + n[0] * 0.02, elbow[1] + n[1] * 0.02],
      [elbow[0] - (ux / ul) * 0.3 - n[0] * 0.2 * side, elbow[1] - (uy / ul) * 0.3 - n[1] * 0.2 * side],
      [shoulder[0] - n[0] * 0.2 * side, shoulder[1] - n[1] * 0.2 * side],
    ],
  });
  out.push({
    k: 'blob',
    role: 'wing',
    pts: [
      [shoulder[0] + n[0] * 0.075, shoulder[1] + n[1] * 0.075],
      [elbow[0] + n[0] * 0.07 * side, elbow[1] + n[1] * 0.07 * side],
      [hand[0] + n[0] * 0.03, hand[1] + n[1] * 0.03],
      [hand[0] - n[0] * 0.03, hand[1] - n[1] * 0.03],
      [elbow[0] - n[0] * 0.09 * side, elbow[1] - n[1] * 0.09 * side],
      [shoulder[0] - n[0] * 0.12, shoulder[1] - n[1] * 0.12],
    ],
  });

  return { prims: out, eye, headAngle: g.head.getAngle(), wheels: [rearHub, frontHub] };
}

export function buildProps(g: Game, x0: number, x1: number): Prim[] {
  const out: Prim[] = [];
  for (const p of g.props) {
    const t = tf(p.body);
    if (t.x < x0 || t.x > x1) continue;
    if (p.kind === 'cone') {
      out.push({ k: 'blob', role: 'cone', pts: [at(t, -0.16, 0), at(t, 0.16, 0), at(t, 0.045, 0.46), at(t, -0.045, 0.46)] });
      out.push({ k: 'limb', role: 'coneStripe', w: 0.07, pts: [at(t, -0.08, 0.24), at(t, 0.08, 0.24)] });
      out.push({ k: 'limb', role: 'cone', w: 0.05, pts: [at(t, -0.2, 0.02), at(t, 0.2, 0.02)] });
    } else {
      out.push({ k: 'blob', role: 'box', pts: [at(t, -0.2, -0.2), at(t, 0, -0.21), at(t, 0.2, -0.2), at(t, 0.21, 0), at(t, 0.2, 0.2), at(t, 0, 0.21), at(t, -0.2, 0.2), at(t, -0.21, 0)] });
      out.push({ k: 'limb', role: 'wood', w: 0.04, pts: [at(t, -0.18, 0.06), at(t, 0.18, 0.06)] });
    }
  }
  return out;
}

export function buildDecor(decor: Decor[], x0: number, x1: number): { prims: Prim[]; lamps: P[] } {
  const out: Prim[] = [];
  const lamps: P[] = [];
  for (const d of decor) {
    if (d.x < x0 - 3 || d.x > x1 + 3) continue;
    const { x, y } = d;
    if (d.kind === 'lamp') {
      out.push({ k: 'limb', role: 'pole', w: 0.09, pts: [[x, y - 0.1], [x, y + 3.6], [x + 0.1, y + 4.0], [x + 0.7, y + 4.05]] });
      out.push({ k: 'blob', role: 'lamp', pts: [[x + 0.5, y + 4.02], [x + 0.95, y + 4.02], [x + 0.9, y + 3.88], [x + 0.55, y + 3.88]] });
      lamps.push([x + 0.72, y + 3.88]);
    } else if (d.kind === 'tree') {
      const hgt = 2.2 + hash(d.seed) * 1.2;
      out.push({ k: 'limb', role: 'trunk', w: 0.2, pts: [[x, y - 0.1], [x + 0.05, y + hgt * 0.5], [x - 0.02, y + hgt]] });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + d.seed;
        const r = 0.75 + hash(d.seed + i) * 0.35;
        const cx = x + Math.cos(a) * 0.65;
        const cy = y + hgt + 0.5 + Math.sin(a) * 0.5;
        const pts: P[] = [];
        for (let j = 0; j < 7; j++) pts.push([cx + Math.cos((j / 7) * Math.PI * 2) * r, cy + Math.sin((j / 7) * Math.PI * 2) * r * 0.85]);
        out.push({ k: 'blob', role: 'leaves', pts });
      }
    } else if (d.kind === 'bench') {
      out.push({ k: 'limb', role: 'pole', w: 0.07, pts: [[x - 0.6, y - 0.05], [x - 0.6, y + 0.45]] });
      out.push({ k: 'limb', role: 'pole', w: 0.07, pts: [[x + 0.6, y - 0.05], [x + 0.6, y + 0.45]] });
      out.push({ k: 'limb', role: 'wood', w: 0.09, pts: [[x - 0.8, y + 0.47], [x + 0.8, y + 0.47]] });
      out.push({ k: 'limb', role: 'wood', w: 0.09, pts: [[x - 0.8, y + 0.9], [x + 0.8, y + 0.9]] });
      out.push({ k: 'limb', role: 'pole', w: 0.06, pts: [[x - 0.7, y + 0.45], [x - 0.74, y + 0.95]] });
      out.push({ k: 'limb', role: 'pole', w: 0.06, pts: [[x + 0.7, y + 0.45], [x + 0.74, y + 0.95]] });
    } else {
      out.push({ k: 'limb', role: 'pole', w: 0.07, pts: [[x, y - 0.1], [x, y + 2.5]] });
      out.push({ k: 'dot', role: 'sign', x, y: y + 2.5, r: 0.34 });
      out.push({ k: 'dot', role: 'white', x, y: y + 2.5, r: 0.22 });
    }
  }
  return { prims: out, lamps };
}
