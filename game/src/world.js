// Lullock — world.js: the puzzle itself.
// One wheel of eight wedges turns under eight floating dream motes. Turn a
// wedge under its matching mote and settle it; each settled mote dims the
// room a little and quiets the hum a little. When the last mote settles the
// wheel closes into a moon and the session ends on a short breathing cue.
// There is no score, no timer and no fail state: the only way forward is
// slower.

import {
  ALIGN_TOLERANCE,
  BREATH_COUNT,
  BREATH_IN_SECONDS,
  BREATH_OUT_SECONDS,
  BRIGHT_END,
  BRIGHT_START,
  DRAG_FRICTION,
  KEY_ACCEL,
  MAX_TURN_SPEED,
  MOTES,
  MOTE_ANGLES,
  PAIR_WEDGE,
  WORLD_SEED,
} from './config.js';

export const PHASE_PLAY = 'play';
export const PHASE_BREATHING = 'breathing';
export const PHASE_NIGHT = 'night';

const TWO_PI = Math.PI * 2;
/** A mote drifts this far from its home angle, in radians, as it bobs. */
const MOTE_BOB = 0.05;
/** How far a mote has sunk into its wedge when it is fully settled. */
const SETTLE_TRAVEL = 1;

/** A small seeded random stream, so the stars and the motes sit still between runs. */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** The shortest signed distance between two angles, in radians. */
export function angleDifference(from, to) {
  let delta = (to - from) % TWO_PI;
  if (delta > Math.PI) delta -= TWO_PI;
  if (delta < -Math.PI) delta += TWO_PI;
  return delta;
}

/** One dream mote: which wedge it belongs to, where it floats, whether it has settled. */
export function makeMote(index, random) {
  return {
    index,
    key: MOTES[index].key,
    name: MOTES[index].name,
    color: MOTES[index].color,
    glow: MOTES[index].glow,
    homeAngle: MOTE_ANGLES[index],
    bobPhase: random() * TWO_PI,
    bobSpeed: 0.25 + random() * 0.2,
    settled: false,
    settleProgress: 0,
  };
}

/** A fresh session: the wheel at rest, every mote still floating. */
export function makeWorld() {
  const random = mulberry32(WORLD_SEED);
  const stars = [];
  for (let index = 0; index < 90; index += 1) {
    stars.push({
      x: random(),
      y: random() * 0.85,
      radius: 0.6 + random() * 1.4,
      twinklePhase: random() * TWO_PI,
      twinkleSpeed: 0.3 + random() * 0.5,
    });
  }
  return {
    phase: PHASE_PLAY,
    time: 0,
    wheelAngle: 0.12,
    wheelSpeed: 0,
    keyDirection: 0,
    motes: MOTES.map((_, index) => makeMote(index, random)),
    settledCount: 0,
    alignedIndex: -1,
    breathIndex: 0,
    breathTime: 0,
    stars,
  };
}

/** How many motes have settled, as a fraction of the whole session. */
export function sessionProgress(world) {
  return world.settledCount / MOTES.length;
}

/** Begin a fresh session in the same world object, so input stays wired to it. */
export function resetWorld(world) {
  const fresh = makeWorld();
  for (const key of Object.keys(fresh)) {
    world[key] = fresh[key];
  }
}

/** How dim the room is, 0 at the bright opening, 1 at its darkest. */
export function dimAmount(world) {
  if (world.phase === PHASE_NIGHT) return 1;
  if (world.phase === PHASE_BREATHING) return 1;
  return sessionProgress(world);
}

/** How bright the scene paints, 1 at the opening down to its dimmest end. */
export function brightness(world) {
  return BRIGHT_START + (BRIGHT_END - BRIGHT_START) * dimAmount(world);
}

/** The angle a wedge's centre sits at, with the wheel turned. */
export function wedgeAngle(world, index) {
  return world.wheelAngle + (index * TWO_PI) / MOTES.length;
}

/** The angle a mote floats at right now, bobbing gently around its home. */
export function moteAngle(world, mote) {
  return mote.homeAngle + Math.sin(world.time * mote.bobSpeed + mote.bobPhase) * MOTE_BOB;
}

/** The mote whose wedge is lined up under it, or -1 when none is ready. */
export function findAligned(world) {
  for (let index = 0; index < world.motes.length; index += 1) {
    const mote = world.motes[index];
    if (mote.settled) continue;
    const wedge = wedgeAngle(world, PAIR_WEDGE[index]);
    const gap = Math.abs(angleDifference(wedge, moteAngle(world, mote)));
    if (gap <= ALIGN_TOLERANCE) return index;
  }
  return -1;
}

/**
 * Settle a mote into its wedge. Returns true when a mote actually settled.
 * `silent` skips the chime hook (the staged screenshots settle that way);
 * the state it leaves behind is exactly the state real play reaches.
 */
export function settleMote(world, index, onSettled) {
  const mote = world.motes[index];
  if (mote === undefined || mote.settled) return false;
  if (world.phase !== PHASE_PLAY) return false;
  mote.settled = true;
  mote.settleProgress = 0;
  world.settledCount += 1;
  world.alignedIndex = -1;
  if (typeof onSettled === 'function') onSettled(world.settledCount);
  if (world.settledCount === MOTES.length) {
    world.phase = PHASE_BREATHING;
    world.breathIndex = 0;
    world.breathTime = 0;
  }
  return true;
}

/** Settle the mote that is lined up right now, if there is one. */
export function settleAligned(world, onSettled) {
  const index = findAligned(world);
  if (index === -1) return false;
  return settleMote(world, index, onSettled);
}

/** One breath of the closing cue: 'in' while the circle grows, 'out' as it shrinks. */
export function breathState(world) {
  const cycle = BREATH_IN_SECONDS + BREATH_OUT_SECONDS;
  const timeInCycle = world.breathTime % cycle;
  if (timeInCycle < BREATH_IN_SECONDS) {
    return { kind: 'in', progress: timeInCycle / BREATH_IN_SECONDS };
  }
  return { kind: 'out', progress: (timeInCycle - BREATH_IN_SECONDS) / BREATH_OUT_SECONDS };
}

/** Advance the world by `dt` seconds: the wheel's slow turn, the motes sinking home, the breaths. */
export function stepWorld(world, dt) {
  const step = Math.min(Math.max(dt, 0), 0.05);
  world.time += step;

  if (world.phase === PHASE_PLAY) {
    if (world.keyDirection !== 0) {
      world.wheelSpeed += world.keyDirection * KEY_ACCEL * step;
    } else {
      const drag = DRAG_FRICTION * step;
      if (Math.abs(world.wheelSpeed) <= drag) world.wheelSpeed = 0;
      else world.wheelSpeed -= Math.sign(world.wheelSpeed) * drag;
    }
    if (world.wheelSpeed > MAX_TURN_SPEED) world.wheelSpeed = MAX_TURN_SPEED;
    if (world.wheelSpeed < -MAX_TURN_SPEED) world.wheelSpeed = -MAX_TURN_SPEED;
    world.wheelAngle = (world.wheelAngle + world.wheelSpeed * step) % TWO_PI;
    world.alignedIndex = findAligned(world);
  }

  for (const mote of world.motes) {
    if (mote.settled && mote.settleProgress < SETTLE_TRAVEL) {
      mote.settleProgress = Math.min(SETTLE_TRAVEL, mote.settleProgress + step * 0.9);
    }
  }

  if (world.phase === PHASE_BREATHING) {
    world.breathTime += step;
    const cycle = BREATH_IN_SECONDS + BREATH_OUT_SECONDS;
    const finished = Math.floor(world.breathTime / cycle);
    if (finished >= BREATH_COUNT) {
      world.phase = PHASE_NIGHT;
      world.breathIndex = BREATH_COUNT;
    } else {
      world.breathIndex = finished;
    }
  }
}
