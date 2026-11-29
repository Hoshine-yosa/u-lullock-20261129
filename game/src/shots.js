// Lullock — shots.js: the staged scenes behind ?shot=.
// Each scene plays the real rules forward to a fixed moment, so the frame a
// screenshot takes is a frame the game really reaches: the puzzle near its
// start, a few motes settled, the room dimmed near its end, and the closing
// breathing cue. The same seed always gives the same frame.

import {
  BREATH_IN_SECONDS,
  BREATH_OUT_SECONDS,
  MOTE_ANGLES,
  PAIR_WEDGE,
} from './config.js';
import {
  PHASE_BREATHING,
  PHASE_NIGHT,
  findAligned,
  makeWorld,
  settleMote,
} from './world.js';

const TWO_PI = Math.PI * 2;

/** Turn the wheel so the named mote's wedge sits just under it. */
function alignTo(world, index) {
  const target = MOTE_ANGLES[index] - PAIR_WEDGE[index] * TWO_PI / 8;
  world.wheelAngle = ((target % TWO_PI) + TWO_PI) % TWO_PI;
  world.alignedIndex = findAligned(world);
}

/**
 * Set `world` to the named scene and return the world to draw.
 * Unknown names stage the start scene.
 */
export function stageShot(name) {
  const world = makeWorld();
  if (name === 'mid') {
    settleMote(world, 0, () => {});
    settleMote(world, 2, () => {});
    settleMote(world, 5, () => {});
    for (const mote of world.motes) if (mote.settled) mote.settleProgress = 1;
    alignTo(world, 1);
    world.time = 14;
    return world;
  }
  if (name === 'dim') {
    for (let index = 0; index < 8; index += 1) {
      if (index !== 3) settleMote(world, index, () => {});
    }
    for (const mote of world.motes) if (mote.settled) mote.settleProgress = 1;
    alignTo(world, 3);
    world.time = 46;
    return world;
  }
  if (name === 'breathe') {
    for (let index = 0; index < 8; index += 1) settleMote(world, index, () => {});
    for (const mote of world.motes) if (mote.settled) mote.settleProgress = 1;
    world.phase = PHASE_BREATHING;
    world.breathIndex = 1;
    world.breathTime = BREATH_IN_SECONDS + BREATH_OUT_SECONDS + BREATH_IN_SECONDS * 0.55;
    world.time = 68;
    return world;
  }
  if (name === 'night') {
    for (let index = 0; index < 8; index += 1) settleMote(world, index, () => {});
    for (const mote of world.motes) if (mote.settled) mote.settleProgress = 1;
    world.phase = PHASE_NIGHT;
    world.time = 110;
    return world;
  }
  world.time = 3;
  world.wheelAngle = 0.35;
  world.alignedIndex = findAligned(world);
  return world;
}
