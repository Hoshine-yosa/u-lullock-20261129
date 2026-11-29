// Lullock — one slow rotating bedtime puzzle.
// config.js: every number and colour the game is tuned from, in one place.
// Nothing here is a score, a timer or a fail state: the session only ever
// dims, quiets and ends on a breath.

/** The eight dream motes and their wedges, in wheel order. */
export const MOTES = [
  { key: 'moon',   name: 'little moon',   color: '#f6e7c1', glow: '#ffe9b0' },
  { key: 'star',   name: 'small star',    color: '#ffe9a8', glow: '#ffdf7e' },
  { key: 'cloud',  name: 'soft cloud',    color: '#cfe3f5', glow: '#a8c8e8' },
  { key: 'drop',   name: 'quiet drop',    color: '#a8d8e8', glow: '#7ec4dd' },
  { key: 'leaf',   name: 'sleepy leaf',   color: '#b5d9a8', glow: '#8ec47e' },
  { key: 'feather', name: 'light feather', color: '#e8c8dd', glow: '#dda8cc' },
  { key: 'shell',  name: 'warm shell',    color: '#f5c9a8', glow: '#eeb27e' },
  { key: 'bell',   name: 'hushed bell',   color: '#d8c8f0', glow: '#bfa8e8' },
];

/**
 * Where each mote floats on the orbit ring, in radians. The angles are
 * uneven, and each mote belongs to a different wedge (PAIR_WEDGE), so
 * turning the wheel lines up one pair at a time: every pair has its own
 * wheel angle, spread around the whole circle, instead of all of them
 * sharing one.
 */
export const MOTE_ANGLES = [
  0.118, 1.023, 1.567, 2.15, 2.942, 4.067, 4.964, 5.795,
];

/** The wedge each mote settles into: mote i belongs to wedge PAIR_WEDGE[i]. */
export const PAIR_WEDGE = [5, 1, 4, 6, 0, 3, 7, 2];
/** The mote that settles into each wedge: wedge j takes WEDGE_MOTE[j]. */
export const WEDGE_MOTE = PAIR_WEDGE.map((_, j) => PAIR_WEDGE.indexOf(j));

/** A wedge sits this far from its mote, in radians, before the pair is ready. */
export const ALIGN_TOLERANCE = 0.18;

/** How fast the wheel may turn, in radians a second — always unhurried. */
export const MAX_TURN_SPEED = 0.55;
/** How quickly a held key brings the wheel up to its turning speed. */
export const KEY_ACCEL = 1.4;
/** How quickly the wheel slows when nothing is turning it. */
export const DRAG_FRICTION = 1.8;

/** One breath in the closing cue: seconds in, seconds out. */
export const BREATH_IN_SECONDS = 4;
export const BREATH_OUT_SECONDS = 4;
/** Breaths in the closing cue before the good-night screen. */
export const BREATH_COUNT = 4;

/** The scene's light, from its bright opening to its dimmest end. */
export const BRIGHT_START = 1.0;
export const BRIGHT_END = 0.34;

/** The night sky the scene is painted on, top to bottom. */
export const SKY_TOP = '#1d2440';
export const SKY_MID = '#141a30';
export const SKY_BOTTOM = '#0b0e1e';

/** Canvas size the layout is drawn for before it is scaled to the window. */
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

/** The seed every star and bobbing mote is placed from, so a staged scene is stable. */
export const WORLD_SEED = 20261129;

/** Soft chime notes, one per settled mote, highest first, getting lower as the room quiets. */
export const CHIME_NOTES = [523.25, 493.88, 440.0, 392.0, 349.23, 329.63, 293.66, 261.63];

/** The low hum underneath the scene, in hertz. */
export const DRONE_FREQUENCIES = [110.0, 164.81];
