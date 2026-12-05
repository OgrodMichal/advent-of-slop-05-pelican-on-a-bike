// Pelican on a bike: the page, the loop, the keys and the menu.
import './style.css';
import { Game } from './game.ts';
import type { GameEvent, Input, Mods } from './game.ts';
import { LEVELS, heightAt } from './levels.ts';
import { buildDecor, buildProps, buildRider } from './rider.ts';
import type { Draft } from './rider.ts';
import type { Particle, Scene, Style, Word } from './draw.ts';
import { anime } from './styles/anime.ts';
import { verse } from './styles/verse.ts';
import { toon } from './styles/toon.ts';
import { Sound } from './sound.ts';

const STYLES: Style[] = [anime, verse, toon];
const DRAFTS: { id: Draft; name: string; hint: string }[] = [
  { id: 'tiny', name: 'Tiny model', hint: 'A few shapes that do not connect.' },
  { id: 'mid', name: 'Mid-size model', hint: 'Recognisable. No handlebars, no knees.' },
  { id: 'frontier', name: 'Frontier model', hint: 'An actual pelican on an actual bike.' },
];

// The game can ride with training wheels, ice, wind and so on; the page offers none of it.
const PLAIN: Mods = { training: false, moon: false, ice: false, wind: false, turbo: false };

interface Saved {
  style: string;
  draft: Draft;
  level: string;
  muted: boolean;
  best: Record<string, { dist: number; time: number | null }>;
}

const saved: Saved = {
  style: 'anime',
  draft: 'frontier',
  level: 'promenade',
  muted: false,
  best: {},
};
try {
  const raw = localStorage.getItem('pelican-on-a-bike');
  if (raw !== null) {
    const got = JSON.parse(raw) as Partial<Saved>;
    Object.assign(saved, got, { best: { ...got.best } });
  }
} catch {
  // No storage: nothing is remembered, everything else works.
}
function save(): void {
  try {
    localStorage.setItem('pelican-on-a-bike', JSON.stringify(saved));
  } catch {
    // Same.
  }
}

const query = new URLSearchParams(location.search);
const auto = query.has('auto');
if (query.has('style')) saved.style = query.get('style') ?? saved.style;
if (query.has('draft')) saved.draft = (query.get('draft') ?? 'frontier') as Draft;
if (query.has('level')) saved.level = query.get('level') ?? saved.level;

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');
app.innerHTML = `
  <canvas id="view" aria-label="A pelican riding a bike through a city"></canvas>
  <div id="hud">
    <button id="menu-btn" type="button" title="Menu (Esc)">Menu</button>
    <div id="stats">
      <div id="level-name"></div>
      <div class="row"><b id="dist">0.0</b><span> m of </span><span id="total"></span><span class="sep">·</span><b id="speed">0</b><span> km/h</span><span class="sep">·</span><b id="time">0.0</b><span> s</span></div>
      <div id="progress"><i></i></div>
      <div id="balance" hidden><span>balance</span><div><i></i></div></div>
    </div>
  </div>
  <div id="styles" role="group" aria-label="Style"></div>
  <div id="toast" hidden></div>
  <div id="keys">
    <button type="button" data-key="q"><kbd>Q</kbd><span>left leg</span></button>
    <button type="button" data-key="w"><kbd>W</kbd><span>right leg</span></button>
    <i></i>
    <button type="button" data-key="o"><kbd>O</kbd><span>lean back</span></button>
    <button type="button" data-key="p"><kbd>P</kbd><span>lean forward</span></button>
  </div>
  <div id="menu">
    <div class="panel">
      <h1>Pelican on a bike</h1>
      <p class="lead">It has never done this before. Neither have you.</p>
      <ul class="how">
        <li><kbd>Q</kbd> <kbd>W</kbd> push the left and the right pedal. The gear is fixed: push the leg whose key glows, and the other one brakes.</li>
        <li><kbd>O</kbd> <kbd>P</kbd> lean back and forward. Pedal hard and the pelican slides back into a wheelie. Stop and the bike tips over.</li>
        <li><kbd>Space</kbd> again · <kbd>Esc</kbd> this menu · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> change the style at any moment.</li>
      </ul>
      <h2>Street</h2>
      <div id="levels" class="cards"></div>
      <h2>Style</h2>
      <div id="style-chips" class="chips"></div>
      <h2>Pelican, as drawn by a</h2>
      <div id="drafts" class="chips"></div>
      <div class="foot">
        <button id="go" type="button">Ride <kbd>Space</kbd></button>
        <label class="mute"><input id="mute" type="checkbox" /> Sound off</label>
      </div>
    </div>
  </div>
`;

function el<T extends HTMLElement>(sel: string): T {
  const found = app?.querySelector<T>(sel);
  if (found === null || found === undefined) throw new Error(`Missing ${sel}`);
  return found;
}

const canvas = el<HTMLCanvasElement>('#view');
const maybeCtx = canvas.getContext('2d');
if (maybeCtx === null) throw new Error('No 2D canvas');
const ctx: CanvasRenderingContext2D = maybeCtx;
const menu = el('#menu');
const toast = el('#toast');
const sound = new Sound();
sound.muted = saved.muted;

let style: Style = STYLES.find((s) => s.id === saved.style) ?? anime;
let level = LEVELS.find((l) => l.id === saved.level) ?? LEVELS[0]!;
let game = new Game(level, PLAIN);
const input: Input = { q: false, w: false, o: false, p: false };
let particles: Particle[] = [];
let words: Word[] = [];
let impact = 0;
let camX = 0;
let camY = 0;
let groundY = 0;
let view = { w: 0, h: 0, dpr: 1 };
let menuOpen = !auto;
let ended = false;

function resize(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view = { w: window.innerWidth, h: window.innerHeight, dpr };
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
}
window.addEventListener('resize', resize);
resize();

function setStyle(next: Style): void {
  style = next;
  saved.style = next.id;
  save();
  document.body.dataset.style = next.id;
  for (const b of el('#styles').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === next.id));
  if (menuOpen) renderMenu();
}

function restart(): void {
  game = new Game(level, PLAIN);
  particles = [];
  words = [];
  impact = 0;
  ended = false;
  camX = game.x + 2;
  camY = game.frame.getPosition().y - 0.34;
  groundY = heightAt(level, camX);
  toast.hidden = true;
  input.q = input.w = input.o = input.p = false;
  el('#level-name').textContent = level.name;
  el('#total').textContent = `${level.length.toFixed(0)} m`;
}

function openMenu(open: boolean): void {
  menuOpen = open;
  menu.hidden = !open;
  if (open) renderMenu();
}

function start(): void {
  sound.unlock();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  restart();
  openMenu(false);
}

function renderMenu(): void {
  const levels = el('#levels');
  levels.replaceChildren(
    ...LEVELS.map((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(l === level));
      const best = saved.best[l.id];
      const record = best === undefined ? 'not ridden yet' : best.time !== null ? `best ${best.time.toFixed(1)} s` : `best ${best.dist.toFixed(1)} m`;
      b.innerHTML = `<em>${i + 1}</em><strong></strong><span></span><small></small>`;
      (b.children[1] as HTMLElement).textContent = l.name;
      (b.children[2] as HTMLElement).textContent = l.blurb;
      (b.children[3] as HTMLElement).textContent = `${l.length.toFixed(0)} m · ${record}`;
      b.addEventListener('click', () => {
        level = l;
        saved.level = l.id;
        save();
        restart();
        renderMenu();
      });
      return b;
    }),
  );
  el('#style-chips').replaceChildren(
    ...STYLES.map((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = s.label;
      b.setAttribute('aria-pressed', String(s === style));
      b.addEventListener('click', () => setStyle(s));
      return b;
    }),
  );
  el('#drafts').replaceChildren(
    ...DRAFTS.map((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = d.hint;
      b.textContent = d.name;
      b.setAttribute('aria-pressed', String(saved.draft === d.id));
      b.addEventListener('click', () => {
        saved.draft = d.id;
        save();
        renderMenu();
      });
      return b;
    }),
  );
}

el('#styles').replaceChildren(
  ...STYLES.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = s.id;
    b.innerHTML = `<kbd>${i + 1}</kbd>`;
    b.append(s.label);
    b.addEventListener('click', () => {
      setStyle(s);
      b.blur();
    });
    return b;
  }),
);
el('#go').addEventListener('click', start);
el('#menu-btn').addEventListener('click', () => openMenu(!menuOpen));
const mute = el<HTMLInputElement>('#mute');
mute.checked = saved.muted;
mute.addEventListener('change', () => {
  saved.muted = sound.muted = mute.checked;
  save();
});

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'q' || k === 'w' || k === 'o' || k === 'p') {
    if (!menuOpen) {
      input[k] = true;
      sound.unlock();
    }
  } else if (k === ' ' || k === 'enter' || k === 'r') {
    if (e.repeat || (k === 'enter' && e.target instanceof HTMLButtonElement)) return;
    e.preventDefault();
    start();
  } else if (k === 'escape' || k === 'm') {
    openMenu(!menuOpen);
  } else if (k === 'n' && game.status === 'finished') {
    level = LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length] ?? level;
    saved.level = level.id;
    save();
    start();
  } else if (k === '1' || k === '2' || k === '3') {
    setStyle(STYLES[Number(k) - 1] ?? style);
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'q' || k === 'w' || k === 'o' || k === 'p') input[k] = false;
});
window.addEventListener('blur', () => {
  input.q = input.w = input.o = input.p = false;
});

const caps = new Map<keyof Input, HTMLElement>();
for (const b of el('#keys').querySelectorAll<HTMLElement>('button')) {
  const k = b.dataset.key as keyof Input;
  caps.set(k, b);
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    sound.unlock();
    input[k] = true;
  });
  const up = (): void => {
    input[k] = false;
  };
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

function puff(kind: Particle['kind'], x: number, y: number, n: number, speed: number, up: number, life: number): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random());
    particles.push({
      kind,
      x: x + (Math.random() - 0.5) * 0.2,
      y: y + (Math.random() - 0.5) * 0.2,
      vx: Math.cos(a) * v,
      vy: Math.abs(Math.sin(a)) * v + up,
      age: 0,
      life: life * (0.6 + Math.random() * 0.8),
      rot: Math.random() * 6,
      spin: (Math.random() - 0.5) * 12,
      seed: Math.floor(Math.random() * 1000),
    });
  }
}

function say(key: Word['key'], x: number, y: number): void {
  words.push({ key, x, y, age: 0, seed: Math.floor(Math.random() * 1000) });
}

function record(): void {
  const prev = saved.best[level.id] ?? { dist: 0, time: null };
  const time = game.status === 'finished' ? (prev.time === null ? game.time : Math.min(prev.time, game.time)) : prev.time;
  saved.best[level.id] = { dist: Math.max(prev.dist, game.distance), time };
  save();
}

function handle(ev: GameEvent): void {
  const rear = game.rear.getPosition();
  const torso = game.torso.getPosition();
  if (ev === 'stroke') {
    sound.tick(game.speed);
    if (game.onGround) puff('dust', rear.x - 0.1, rear.y - 0.3, 2, 0.6, 0.3, 0.5);
  } else if (ev === 'land') {
    sound.thud();
    impact = Math.max(impact, 0.35);
    puff('dust', rear.x, rear.y - 0.3, 7, 1.4, 0.4, 0.6);
    say('land', rear.x, rear.y);
  } else if (ev === 'crash' || ev === 'splash') {
    impact = 0.5;
    if (ev === 'splash') {
      sound.splash();
      puff('drop', torso.x, torso.y, 36, 3.5, 4, 1.2);
    } else {
      sound.squawk();
      puff('feather', torso.x, torso.y + 0.2, 26, 2.6, 2.2, 2.2);
      puff('spark', torso.x, torso.y, 8, 4, 1, 0.4);
    }
    say(ev, torso.x, torso.y);
  } else {
    sound.fanfare();
    puff('confetti', torso.x, torso.y + 1, 90, 5, 5, 3);
    say('finish', torso.x, torso.y + 0.4);
  }
}

const REASONS = {
  head: 'Landed on its head',
  belly: 'Belly flop',
  topple: 'Stood still and tipped over',
  splash: 'Went for a swim',
} as const;

function finishRun(): void {
  ended = true;
  record();
  toast.hidden = false;
  if (game.status === 'finished') {
    toast.innerHTML = `<b>${level.name}: ${game.time.toFixed(1)} s</b><span><kbd>Space</kbd> again · <kbd>N</kbd> next street · <kbd>Esc</kbd> menu</span>`;
  } else {
    const why = REASONS[game.crashReason ?? 'head'];
    toast.innerHTML = `<b>${why} after ${game.distance.toFixed(1)} m</b><span><kbd>Space</kbd> again · <kbd>Esc</kbd> menu</span>`;
  }
}
toast.addEventListener('click', start);

/** A rider for the pictures: it pedals in time and keeps its weight forward when the pelican slides back. */
function autopilot(): void {
  const s = Math.sin(game.crank);
  const lean = game.torso.getAngle() - game.frame.getAngle();
  const go = game.speed < 5.5;
  input.q = go && s > 0.15;
  input.w = go && s < -0.15;
  input.p = lean > -0.2;
  input.o = false;
}

const STEP = 1 / 120;
let last = performance.now();
let acc = 0;
let clock = 0;

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += dt;

  // The menu pauses a ride in progress; before the start the pelican just sits there, breathing.
  if (!(menuOpen && game.status === 'riding')) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 12) {
      if (auto) autopilot();
      game.step(STEP, input);
      acc -= STEP;
      n++;
    }
    if (n === 12) acc = 0;
    if (game.status === 'riding' && game.drive < -0.3 && game.onGround && Math.abs(game.speed) > 1 && Math.random() < 0.3) {
      const r = game.rear.getPosition();
      puff('dust', r.x, r.y - 0.3, 1, 0.8, 0.2, 0.4);
    }
  }
  for (const ev of game.events) handle(ev);
  game.events.length = 0;
  if (!ended && (game.status === 'crashed' || game.status === 'finished')) finishRun();

  const gravity = 10;
  for (const p of particles) {
    p.age += dt;
    const light = p.kind === 'feather' || p.kind === 'confetti' ? 0.12 : p.kind === 'dust' ? 0.02 : 1;
    p.vy -= gravity * light * dt;
    const drag = p.kind === 'drop' ? 0.2 : 2.5;
    p.vx -= p.vx * drag * dt;
    p.vy -= p.vy * drag * dt;
    p.x += (p.vx + game.wind * 2) * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
  }
  particles = particles.filter((p) => p.age < p.life);
  for (const w of words) w.age += dt;
  words = words.filter((w) => w.age < 1.5);
  impact = Math.max(0, impact - dt * 1.8);

  // Camera.
  const pos = game.frame.getPosition();
  const follow = game.status === 'crashed' ? game.torso.getPosition() : pos;
  const { w, h, dpr } = view;
  const scale = Math.max(44, Math.min(150, Math.min(w / 9.2, h / 4.9)));
  const tx = follow.x + Math.max(-1, Math.min(2.5, game.speed * 0.3));
  const ty = Math.max(follow.y - 0.4, pos.y - 2.5);
  camX += (tx - camX) * Math.min(1, dt * 5);
  camY += (ty - camY) * Math.min(1, dt * 3.5);
  // The street height the background stands on: ignore canals and walls, and ease towards it.
  const under = heightAt(level, camX);
  if (!level.gaps.some((g) => camX > g.x0 - 0.3 && camX < g.x1 + 0.3) && camX > -8.5 && camX < level.length + 59) groundY += (under - groundY) * Math.min(1, dt * 4);
  const shake = impact * impact * 14;
  const x0 = camX - (w * 0.4) / scale - 2;
  const x1 = camX + (w * 0.6) / scale + 2;
  const rider = buildRider(game, clock, saved.draft);
  const decor = buildDecor(level.decor, x0, x1);
  const scene: Scene = {
    w,
    h,
    dpr,
    t: clock,
    scale,
    camX,
    camY,
    groundY,
    ox: w * 0.4 + (Math.random() - 0.5) * shake,
    oy: h * 0.7 + (Math.random() - 0.5) * shake,
    level,
    speed: game.speed,
    crashed: game.status === 'crashed',
    impact,
    wind: game.wind,
    rider: rider.prims,
    props: buildProps(game, x0, x1),
    decor: decor.prims,
    lamps: decor.lamps,
    particles,
    words,
    wheels: rider.wheels,
    eye: rider.eye,
    headAngle: rider.headAngle,
  };
  ctx.save();
  style.draw(ctx, scene);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowColor = 'transparent';

  // Finish line: a simple banner every style can live with.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const fx = scene.ox + (level.length - camX) * scale;
  if (fx > -40 && fx < w + 40) {
    const fy = scene.oy + camY * scale - (level.pts.at(-2)?.[1] ?? 0) * scale;
    ctx.fillStyle = '#111';
    ctx.fillRect(fx - 3, fy - scale * 3, 6, scale * 3);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = (i + Math.floor(i / 4)) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(fx + 3 + (i % 4) * 14, fy - scale * 3 + Math.floor(i / 4) * 14, 14, 14);
    }
  }

  // HUD.
  el('#dist').textContent = game.distance.toFixed(1);
  el('#speed').textContent = (Math.abs(game.speed) * 3.6).toFixed(0);
  el('#time').textContent = game.time.toFixed(1);
  el<HTMLElement>('#progress i').style.width = `${(game.distance / level.length) * 100}%`;
  const bal = el('#balance');
  bal.hidden = game.balance > 0.97 || game.status !== 'riding';
  el<HTMLElement>('#balance i').style.width = `${Math.max(0, game.balance) * 100}%`;
  const s = Math.sin(game.crank);
  const live = game.status === 'ready' || game.status === 'riding';
  caps.get('q')?.classList.toggle('hot', live && s > 0.2);
  caps.get('w')?.classList.toggle('hot', live && s < -0.2);
  for (const [k, b] of caps) b.classList.toggle('down', input[k]);

  requestAnimationFrame(frame);
}

setStyle(style);
restart();
openMenu(menuOpen);
requestAnimationFrame(frame);
