// The simulation: a fixed-gear bike, a top-heavy pelican, and the many ways the two part company.
import { Box, Chain, Circle, Polygon, RevoluteJoint, Vec2, WheelJoint, World } from 'planck';
import type { Body } from 'planck';
import { heightAt } from './levels.ts';
import type { Level } from './levels.ts';

export interface Mods {
  training: boolean;
  moon: boolean;
  ice: boolean;
  wind: boolean;
  turbo: boolean;
}

export interface Input {
  q: boolean;
  w: boolean;
  o: boolean;
  p: boolean;
}

export type Status = 'ready' | 'riding' | 'crashed' | 'finished';
export type CrashReason = 'head' | 'belly' | 'topple' | 'splash';
export type GameEvent = 'stroke' | 'crash' | 'land' | 'finish' | 'splash';

export const WHEEL_R = 0.34;
export const REAR: [number, number] = [-0.52, 0];
export const FRONT: [number, number] = [0.54, 0];
export const BB: [number, number] = [-0.06, -0.03];
export const SADDLE: [number, number] = [-0.3, 0.58];
export const TORSO_UP = 0.34; // from the saddle to the middle of the torso
export const CRANK = 0.16;
export const NECK: [number, number] = [0.08, 0.27]; // on the torso
export const NECK_LEN = 0.3;
const GEAR = 0.55; // crank turns per wheel turn
const IDLE: Input = { q: false, w: false, o: false, p: false };
export const TUNE = { slack: 110, rest: -0.17, back: 0.4, power: 36, react: 0.1, rate: 2.5 };
const LEAN_FWD = -1.05;

export class Game {
  level: Level;
  mods: Mods;
  world: World;
  frame: Body;
  rear: Body;
  front: Body;
  torso: Body;
  head: Body;
  props: { body: Body; kind: 'cone' | 'box' }[] = [];
  status: Status = 'ready';
  crashReason: CrashReason | null = null;
  time = 0;
  clock = 0;
  balance = 1;
  wind = 0;
  events: GameEvent[] = [];
  /** How hard each leg pushes right now, -1 (braking) to 1, for the drawing and the sound. */
  drive = 0;
  private hip: RevoluteJoint | null;
  private neck: RevoluteJoint;
  private pendingCrash: CrashReason | null = null;
  private lastHalf = -1;
  private grounded = 0;

  constructor(level: Level, mods: Mods) {
    this.level = level;
    this.mods = mods;
    const world = new World({ gravity: new Vec2(0, mods.moon ? -4.5 : -10) });
    this.world = world;

    const ground = world.createBody();
    ground.createFixture({
      shape: new Chain(level.pts.map(([x, y]) => new Vec2(x, y)), false),
      friction: mods.ice ? 0.25 : 0.9,
      userData: 'ground',
    });

    const y0 = heightAt(level, 0) + WHEEL_R + 0.02;
    const grip = mods.ice ? 0.07 : 1.1;
    const part = { filterGroupIndex: -1 };

    this.frame = world.createBody({ type: 'dynamic', position: new Vec2(0, y0) });
    this.frame.createFixture({
      shape: new Polygon([new Vec2(-0.45, 0.05), new Vec2(0.45, 0.08), new Vec2(0.42, 0.6), new Vec2(-0.4, 0.55)]),
      density: 10,
      friction: 0.5,
      userData: 'frame',
      ...part,
    });

    const wheel = (at: [number, number]): Body => {
      const b = world.createBody({ type: 'dynamic', position: new Vec2(at[0], y0 + at[1]), angularDamping: 0.12 });
      b.createFixture({ shape: new Circle(WHEEL_R), density: 5, friction: grip, restitution: 0.1, userData: 'wheel', ...part });
      world.createJoint(
        new WheelJoint({ frequencyHz: 9, dampingRatio: 0.6 }, this.frame, b, b.getPosition(), new Vec2(0, 1)),
      );
      return b;
    };
    this.rear = wheel(REAR);
    this.front = wheel(FRONT);

    // The pelican: a heavy torso on the saddle and a head on a long, weak neck.
    const hipAt = new Vec2(SADDLE[0], y0 + SADDLE[1]);
    this.torso = world.createBody({
      type: 'dynamic',
      position: new Vec2(hipAt.x, hipAt.y + TORSO_UP),
      angularDamping: 0.5,
    });
    this.torso.createFixture({ shape: new Circle(new Vec2(0, 0), 0.2), density: 71, friction: 0.6, userData: 'belly', ...part });
    this.torso.createFixture({ shape: new Circle(new Vec2(0.03, 0.15), 0.15), density: 71, friction: 0.6, userData: 'belly', ...part });
    this.hip = world.createJoint(
      new RevoluteJoint(
        { enableLimit: true, lowerAngle: -1.25, upperAngle: 0.75, enableMotor: true, maxMotorTorque: 130 },
        this.frame,
        this.torso,
        hipAt,
      ),
    );

    const neckAt = this.torso.getWorldPoint(new Vec2(NECK[0], NECK[1]));
    this.head = world.createBody({
      type: 'dynamic',
      position: new Vec2(neckAt.x, neckAt.y + NECK_LEN),
      angularDamping: 1.5,
    });
    this.head.createFixture({ shape: new Circle(0.1), density: 16, friction: 0.4, restitution: 0.3, userData: 'head', ...part });
    this.head.createFixture({
      shape: new Box(0.2, 0.035, new Vec2(0.28, -0.03), 0),
      density: 16,
      friction: 0.4,
      userData: 'head',
      ...part,
    });
    const neck = world.createJoint(
      new RevoluteJoint(
        { enableLimit: true, lowerAngle: -1.1, upperAngle: 1.1, enableMotor: true, maxMotorTorque: 7 },
        this.torso,
        this.head,
        neckAt,
      ),
    );
    if (neck === null || this.hip === null) throw new Error('joints');
    this.neck = neck;

    for (const p of level.props) {
      const py = heightAt(level, p.x);
      if (p.kind === 'cone') {
        const b = world.createBody({ type: 'dynamic', position: new Vec2(p.x, py + 0.01) });
        b.createFixture({
          shape: new Polygon([new Vec2(-0.16, 0), new Vec2(0.16, 0), new Vec2(0.04, 0.46), new Vec2(-0.04, 0.46)]),
          density: 9,
          friction: 0.7,
          userData: 'prop',
        });
        this.props.push({ body: b, kind: 'cone' });
      } else {
        const b = world.createBody({ type: 'dynamic', position: new Vec2(p.x, py + 0.21) });
        b.createFixture({ shape: new Box(0.2, 0.2), density: 7, friction: 0.6, userData: 'prop' });
        this.props.push({ body: b, kind: 'box' });
      }
    }

    world.on('begin-contact', (c) => {
      const a = c.getFixtureA().getUserData();
      const b = c.getFixtureB().getUserData();
      const hit = (who: string): boolean => (a === who && b === 'ground') || (b === who && a === 'ground');
      // A cone or a box jolts the bike once, then gets out of its way.
      if ((a === 'prop' && b !== 'ground' && b !== 'prop') || (b === 'prop' && a !== 'ground' && a !== 'prop')) {
        this.kicked.push((a === 'prop' ? c.getFixtureA() : c.getFixtureB()).getBody());
      }
      if (hit('head')) this.pendingCrash ??= 'head';
      else if (hit('belly')) this.pendingCrash ??= 'belly';
      else if (hit('wheel')) {
        if (this.grounded === 0 && this.airTime > 0.25) this.events.push('land');
        this.grounded++;
      }
    });
    world.on('end-contact', (c) => {
      const a = c.getFixtureA().getUserData();
      const b = c.getFixtureB().getUserData();
      if ((a === 'wheel' && b === 'ground') || (b === 'wheel' && a === 'ground')) this.grounded = Math.max(0, this.grounded - 1);
    });
  }

  airTime = 0;
  private kicked: Body[] = [];

  get x(): number {
    return this.frame.getPosition().x;
  }

  get speed(): number {
    return this.frame.getLinearVelocity().x;
  }

  get distance(): number {
    return Math.max(0, Math.min(this.level.length, this.x));
  }

  get onGround(): boolean {
    return this.grounded > 0;
  }

  /** The crank's angle: 0 puts the left pedal on top, and it grows as the bike rolls forward. */
  get crank(): number {
    return Math.PI / 2 - this.rear.getAngle() * GEAR;
  }

  step(dt: number, input: Input): void {
    this.clock += dt;
    const riding = this.status === 'ready' || this.status === 'riding';
    if (this.status === 'ready' && (input.q || input.w || input.o || input.p)) this.status = 'riding';
    if (this.status === 'riding') this.time += dt;
    this.airTime = this.onGround ? 0 : this.airTime + dt;

    this.drive = 0;
    // Across the line the pelican stays seated but the keys are dead.
    if (this.status === 'finished') input = IDLE;
    if ((riding || this.status === 'finished') && this.hip !== null) {
      // Legs. The gear is fixed, so a leg only helps while its pedal is on the way down, and brakes otherwise.
      const s = Math.sin(this.crank);
      let d = 0;
      if (input.q) d += s;
      if (input.w) d -= s;
      if (d !== 0) {
        const crankSpeed = -this.rear.getAngularVelocity() * GEAR;
        const fade = Math.max(0, 1 - Math.max(0, crankSpeed) / 13.5);
        const power = TUNE.power * (this.mods.turbo ? 1.9 : 1) * (d > 0 ? fade : 0.7);
        const torque = power * d;
        this.rear.applyTorque(-torque);
        this.frame.applyTorque(torque * TUNE.react);
        this.drive = d;
        const half = Math.floor(this.crank / Math.PI);
        if (d > 0.5 && half !== this.lastHalf) {
          this.lastHalf = half;
          this.events.push('stroke');
        }
      }

      // Lean. With no key held the pelican is a sack on a saddle: a weak spring that gravity slowly beats,
      // so hard pedalling throws it back and a kerb throws it forward.
      const lean = this.hip.getJointAngle();
      if (input.o === input.p) {
        this.hip.enableMotor(false);
        const t = -TUNE.slack * (lean - TUNE.rest) - 5 * this.hip.getJointSpeed();
        this.torso.applyTorque(t);
        this.frame.applyTorque(-t);
      } else {
        this.hip.enableMotor(true);
        this.hip.setMotorSpeed(Math.max(-TUNE.rate, Math.min(TUNE.rate, 5 * ((input.o ? TUNE.back : LEAN_FWD) - lean))));
      }
      this.neck.setMotorSpeed(9 * (-0.8 * lean - 0.1 - this.neck.getJointAngle()));

      if (this.mods.training) {
        const x = this.x;
        const slope = Math.atan2(heightAt(this.level, x + 0.5) - heightAt(this.level, x - 0.5), 1);
        const err = this.frame.getAngle() - Math.max(-0.5, Math.min(0.5, slope));
        this.frame.applyTorque(-260 * err - 45 * this.frame.getAngularVelocity());
      } else if (this.status === 'riding') {
        // A bike that stands still falls over.
        const v = Math.abs(this.speed);
        if (v < 1.5 && this.onGround) this.balance -= (dt / 2.2) * (1 - v / 1.5);
        else this.balance = Math.min(1, this.balance + dt * 0.7);
        if (this.balance <= 0) this.pendingCrash ??= 'topple';
      }

      if (this.mods.wind) {
        const t = this.clock;
        this.wind = Math.sin(t * 0.9) * Math.max(0, Math.sin(t * 0.37 + 1)) + 0.35 * Math.sin(t * 2.3);
        this.torso.applyForceToCenter(new Vec2(this.wind * 42, 0));
      }
    }

    this.world.step(dt, 8, 4);

    for (const b of this.kicked) {
      const f = b.getFixtureList();
      if (f === null || f.getFilterGroupIndex() === -1) continue;
      f.setFilterData({ groupIndex: -1, categoryBits: 1, maskBits: 0xffff });
      const v = this.frame.getLinearVelocity();
      b.setLinearVelocity(new Vec2(v.x * 1.2 + 1, 3 + Math.abs(v.x) * 0.3));
      b.setAngularVelocity(-6);
    }
    this.kicked.length = 0;

    if (riding) {
      const t = this.torso.getPosition();
      for (const g of this.level.gaps) {
        if (t.x > g.x0 && t.x < g.x1 && t.y < g.y - 0.6) this.pendingCrash ??= 'splash';
      }
      if (this.pendingCrash !== null) this.crash(this.pendingCrash);
      else if (this.status === 'riding' && this.x >= this.level.length) {
        this.status = 'finished';
        this.events.push('finish');
        this.rear.setAngularDamping(4);
        this.front.setAngularDamping(4);
      }
    }
    this.pendingCrash = null;
  }

  private crash(reason: CrashReason): void {
    this.status = 'crashed';
    this.crashReason = reason;
    this.events.push(reason === 'splash' ? 'splash' : 'crash');
    if (this.hip !== null) {
      this.world.destroyJoint(this.hip);
      this.hip = null;
    }
    this.neck.setMaxMotorTorque(0.4);
    this.neck.setMotorSpeed(0);
    // No shove: the pelican goes limp and slides off, and the bike is left to fall by itself.
    this.torso.setAngularDamping(2.5);
    this.torso.setLinearDamping(0.6);
    this.head.setLinearDamping(0.6);
  }
}
