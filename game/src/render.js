// Lullock — render.js: everything the player sees, painted on one canvas.
// Soft low-contrast colour on a night sky, readable as the room dims: the
// palette only ever darkens, never flashes, and every shape is drawn from
// code — there are no image files to load.

import {
  BREATH_COUNT,
  MOTES,
  PAIR_WEDGE,
  SKY_BOTTOM,
  SKY_MID,
  SKY_TOP,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WEDGE_MOTE,
} from './config.js';
import {
  PHASE_BREATHING,
  PHASE_NIGHT,
  breathState,
  brightness,
  moteAngle,
  sessionProgress,
  wedgeAngle,
} from './world.js';

const TWO_PI = Math.PI * 2;
/** The wheel's centre, in view space. */
export const CENTRE_X = VIEW_WIDTH / 2;
export const CENTRE_Y = VIEW_HEIGHT / 2 - 20;
/** Radii of the wheel, its wedges and the motes' orbit ring. */
export const WHEEL_OUTER = 218;
export const WHEEL_INNER = 96;
export const ORBIT_RADIUS = 296;
const MOTE_RADIUS = 15;
/** The moon at the wheel's heart, small at first, full when the last mote settles. */
const MOON_MIN_RADIUS = 34;
const MOON_MAX_RADIUS = 88;

/**
 * How the 1280-by-800 view is fitted into the canvas: one uniform scale,
 * centred, so the picture never stretches. Input uses the same transform
 * to turn pointer positions back into view space.
 */
export function viewTransform(canvas) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW_WIDTH, rect.height / VIEW_HEIGHT);
  return {
    scale,
    offsetX: (rect.width - VIEW_WIDTH * scale) / 2,
    offsetY: (rect.height - VIEW_HEIGHT * scale) / 2,
  };
}

/** A pointer event's position in view space. */
export function pointerToView(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const transform = viewTransform(canvas);
  return {
    x: (event.clientX - rect.left - transform.offsetX) / transform.scale,
    y: (event.clientY - rect.top - transform.offsetY) / transform.scale,
  };
}

/** Ease a 0-to-1 value so motion starts and ends gently. */
function easeInOut(value) {
  const clamped = Math.min(1, Math.max(0, value));
  return clamped * clamped * (3 - 2 * clamped);
}

/** Paint the night sky, scaled by how bright the room still is. */
function paintSky(context, bright) {
  const gradient = context.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  gradient.addColorStop(0, shade(SKY_TOP, bright));
  gradient.addColorStop(0.55, shade(SKY_MID, bright));
  gradient.addColorStop(1, shade(SKY_BOTTOM, bright));
  context.fillStyle = gradient;
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

/** Scale a hex colour toward black by `bright` (1 keeps it, 0 blacks it out). */
function shade(hex, bright) {
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  const mix = (value) => Math.round(value * bright);
  return `rgb(${mix(red)}, ${mix(green)}, ${mix(blue)})`;
}

/** Paint the stars, twinkling faintly and fading as the room dims. */
function paintStars(context, world, bright) {
  for (const star of world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(world.time * star.twinkleSpeed + star.twinklePhase);
    const alpha = 0.75 * twinkle * bright;
    context.globalAlpha = alpha;
    context.fillStyle = '#e8ecff';
    context.beginPath();
    context.arc(star.x * VIEW_WIDTH, star.y * VIEW_HEIGHT, star.radius, 0, TWO_PI);
    context.fill();
  }
  context.globalAlpha = 1;
}

/** A point on a circle around the wheel's centre. */
function pointOn(angle, radius) {
  return {
    x: CENTRE_X + Math.cos(angle) * radius,
    y: CENTRE_Y + Math.sin(angle) * radius,
  };
}

/** Draw one wedge's symbol, centred at (`x`, `y`), in the wedge's colour. */
function paintSymbol(context, key, x, y, size, color) {
  context.save();
  context.translate(x, y);
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = Math.max(2, size * 0.09);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const s = size;
  if (key === 'moon') {
    context.beginPath();
    context.arc(0, 0, s * 0.62, Math.PI * 0.35, Math.PI * 1.65);
    context.arc(s * 0.34, -s * 0.12, s * 0.5, Math.PI * 1.55, Math.PI * 0.45, true);
    context.closePath();
    context.fill();
  } else if (key === 'star') {
    context.beginPath();
    for (let point = 0; point < 10; point += 1) {
      const radius = point % 2 === 0 ? s * 0.62 : s * 0.26;
      const angle = -Math.PI / 2 + (point * Math.PI) / 5;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (point === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
  } else if (key === 'cloud') {
    context.beginPath();
    context.arc(-s * 0.34, s * 0.1, s * 0.34, 0, TWO_PI);
    context.arc(0, -s * 0.18, s * 0.42, 0, TWO_PI);
    context.arc(s * 0.36, s * 0.12, s * 0.32, 0, TWO_PI);
    context.fill();
  } else if (key === 'drop') {
    context.beginPath();
    context.moveTo(0, -s * 0.66);
    context.bezierCurveTo(s * 0.52, -s * 0.05, s * 0.48, s * 0.42, 0, s * 0.52);
    context.bezierCurveTo(-s * 0.48, s * 0.42, -s * 0.52, -s * 0.05, 0, -s * 0.66);
    context.closePath();
    context.fill();
  } else if (key === 'leaf') {
    context.beginPath();
    context.moveTo(0, -s * 0.62);
    context.quadraticCurveTo(s * 0.62, -s * 0.1, 0, s * 0.62);
    context.quadraticCurveTo(-s * 0.62, -s * 0.1, 0, -s * 0.62);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(11, 14, 30, 0.55)';
    context.beginPath();
    context.moveTo(0, -s * 0.5);
    context.lineTo(0, s * 0.5);
    context.stroke();
  } else if (key === 'feather') {
    context.save();
    context.rotate(-0.6);
    context.beginPath();
    context.ellipse(0, 0, s * 0.26, s * 0.62, 0, 0, TWO_PI);
    context.fill();
    context.strokeStyle = 'rgba(11, 14, 30, 0.55)';
    context.beginPath();
    context.moveTo(0, -s * 0.62);
    context.lineTo(0, s * 0.78);
    context.stroke();
    context.restore();
  } else if (key === 'shell') {
    for (let ray = -2; ray <= 2; ray += 1) {
      context.beginPath();
      context.moveTo(0, s * 0.42);
      context.lineTo(Math.sin(ray * 0.42) * s * 0.58, -Math.cos(ray * 0.42) * s * 0.58);
      context.stroke();
    }
    context.beginPath();
    context.arc(0, s * 0.42, s * 0.58, Math.PI * 1.15, Math.PI * 1.85);
    context.stroke();
  } else {
    context.beginPath();
    context.moveTo(-s * 0.42, s * 0.28);
    context.quadraticCurveTo(-s * 0.42, -s * 0.5, 0, -s * 0.52);
    context.quadraticCurveTo(s * 0.42, -s * 0.5, s * 0.42, s * 0.28);
    context.closePath();
    context.fill();
    context.beginPath();
    context.arc(0, s * 0.48, s * 0.12, 0, TWO_PI);
    context.fill();
  }
  context.restore();
}

/** Paint the wheel: its eight wedges, their symbols, and the moon at its heart. */
function paintWheel(context, world, bright) {
  const progress = sessionProgress(world);
  const wedgeSpan = TWO_PI / MOTES.length;

  for (let wedgeIndex = 0; wedgeIndex < MOTES.length; wedgeIndex += 1) {
    const mote = world.motes[WEDGE_MOTE[wedgeIndex]];
    const centre = wedgeAngle(world, wedgeIndex);
    const start = centre - wedgeSpan / 2 + 0.03;
    const end = centre + wedgeSpan / 2 - 0.03;
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, WHEEL_OUTER, start, end);
    context.arc(CENTRE_X, CENTRE_Y, WHEEL_INNER, end, start, true);
    context.closePath();
    const settledGlow = mote.settled ? 0.9 : 0.28;
    context.globalAlpha = (0.16 + settledGlow * 0.5) * bright + 0.06;
    context.fillStyle = mote.color;
    context.fill();
    context.globalAlpha = 0.5 * bright + 0.1;
    context.strokeStyle = 'rgba(232, 236, 255, 0.35)';
    context.lineWidth = 1;
    context.stroke();
    context.globalAlpha = 1;

    const symbolPoint = pointOn(centre, (WHEEL_OUTER + WHEEL_INNER) / 2);
    const symbolAlpha = mote.settled ? 0.95 : 0.55;
    context.globalAlpha = symbolAlpha * bright + 0.08;
    paintSymbol(context, mote.key, symbolPoint.x, symbolPoint.y, 30, mote.color);
    context.globalAlpha = 1;
  }

  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, WHEEL_OUTER + 6, 0, TWO_PI);
  context.globalAlpha = 0.35 * bright + 0.08;
  context.strokeStyle = '#e8ecff';
  context.lineWidth = 1.5;
  context.stroke();
  context.globalAlpha = 1;

  const moonRadius = MOON_MIN_RADIUS + (MOON_MAX_RADIUS - MOON_MIN_RADIUS) * progress;
  const moonGlow = context.createRadialGradient(
    CENTRE_X, CENTRE_Y, moonRadius * 0.2,
    CENTRE_X, CENTRE_Y, moonRadius * 1.6,
  );
  moonGlow.addColorStop(0, `rgba(246, 231, 193, ${0.5 * bright + 0.12})`);
  moonGlow.addColorStop(1, 'rgba(246, 231, 193, 0)');
  context.fillStyle = moonGlow;
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, moonRadius * 1.6, 0, TWO_PI);
  context.fill();
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, moonRadius, 0, TWO_PI);
  context.fillStyle = shade('#f6e7c1', 0.25 + 0.75 * bright);
  context.fill();
}

/** Paint the orbit ring and the motes floating on it. */
function paintMotes(context, world, bright) {
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, ORBIT_RADIUS, 0, TWO_PI);
  context.globalAlpha = 0.22 * bright + 0.05;
  context.strokeStyle = '#e8ecff';
  context.lineWidth = 1;
  context.setLineDash([2, 9]);
  context.stroke();
  context.setLineDash([]);
  context.globalAlpha = 1;

  for (const mote of world.motes) {
    if (mote.settled && mote.settleProgress >= 1) continue;
    const angle = moteAngle(world, mote);
    const radius = ORBIT_RADIUS - (ORBIT_RADIUS - (WHEEL_OUTER + WHEEL_INNER) / 2) * easeInOut(mote.settleProgress);
    const point = pointOn(angle, radius);
    const ready = world.alignedIndex === mote.index;
    const glowRadius = ready ? MOTE_RADIUS * 3.4 : MOTE_RADIUS * 2.2;
    const glow = context.createRadialGradient(point.x, point.y, 1, point.x, point.y, glowRadius);
    glow.addColorStop(0, mote.glow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.globalAlpha = (ready ? 0.85 : 0.5) * bright + 0.08;
    context.fillStyle = glow;
    context.beginPath();
    context.arc(point.x, point.y, glowRadius, 0, TWO_PI);
    context.fill();
    context.globalAlpha = 0.95 * bright + 0.05;
    context.fillStyle = mote.color;
    context.beginPath();
    context.arc(point.x, point.y, ready ? MOTE_RADIUS + 3 : MOTE_RADIUS, 0, TWO_PI);
    context.fill();
    context.globalAlpha = 1;
    if (ready) {
      context.beginPath();
      context.arc(point.x, point.y, MOTE_RADIUS + 9, 0, TWO_PI);
      context.globalAlpha = 0.6 * bright + 0.1;
      context.strokeStyle = mote.glow;
      context.lineWidth = 2;
      context.stroke();
      context.globalAlpha = 1;
    }
  }
}

/** Paint the faint thread between a ready mote and its wedge. */
function paintThread(context, world, bright) {
  if (world.alignedIndex === -1) return;
  const mote = world.motes[world.alignedIndex];
  const motePoint = pointOn(moteAngle(world, mote), ORBIT_RADIUS);
  const wedgePoint = pointOn(wedgeAngle(world, PAIR_WEDGE[mote.index]), WHEEL_OUTER + 4);
  context.beginPath();
  context.moveTo(motePoint.x, motePoint.y);
  context.lineTo(wedgePoint.x, wedgePoint.y);
  context.globalAlpha = 0.55 * bright + 0.1;
  context.strokeStyle = mote.glow;
  context.lineWidth = 2;
  context.setLineDash([6, 8]);
  context.stroke();
  context.setLineDash([]);
  context.globalAlpha = 1;
}

/** Paint a line of text, centred by default. */
function paintText(context, text, x, y, font, color, alpha, align = 'center') {
  context.globalAlpha = alpha;
  context.fillStyle = color;
  context.font = font;
  context.textAlign = align;
  context.textBaseline = 'middle';
  context.fillText(text, x, y);
  context.globalAlpha = 1;
}

/** The title, the hint for this moment, and the row of settled dots. */
function paintChrome(context, world, bright) {
  paintText(context, 'Lullock', 48, 52, 'italic 600 34px Georgia, serif', '#e8ecff', 0.85 * bright + 0.1, 'left');
  paintText(context, 'a bedtime puzzle that dims you to sleep', 48, 84, '15px Georgia, serif', '#c9cfec', 0.6 * bright + 0.08, 'left');

  let hint = 'Drag, or hold ← → to turn the wheel slowly';
  if (world.alignedIndex !== -1) {
    const mote = world.motes[world.alignedIndex];
    hint = `the ${mote.name} is ready — press Space, or tap it, to settle it in`;
  } else if (world.settledCount > 0) {
    hint = 'keep turning, gently — one mote at a time';
  }
  paintText(context, hint, VIEW_WIDTH / 2, VIEW_HEIGHT - 86, '17px Georgia, serif', '#e8ecff', 0.8 * bright + 0.12);

  const dotGap = 26;
  const dotsWidth = (MOTES.length - 1) * dotGap;
  for (let index = 0; index < MOTES.length; index += 1) {
    const x = VIEW_WIDTH / 2 - dotsWidth / 2 + index * dotGap;
    const y = VIEW_HEIGHT - 48;
    context.beginPath();
    context.arc(x, y, 6, 0, TWO_PI);
    if (world.motes[index].settled) {
      context.globalAlpha = 0.9 * bright + 0.1;
      context.fillStyle = world.motes[index].color;
      context.fill();
    } else {
      context.globalAlpha = 0.45 * bright + 0.08;
      context.strokeStyle = '#e8ecff';
      context.lineWidth = 1.5;
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  paintText(context, 'M — sound on / off', VIEW_WIDTH - 92, 34, '13px Georgia, serif', '#c9cfec', 0.45 * bright + 0.06);
}

/** The closing breathing cue: a circle that grows as you breathe in and shrinks as you breathe out. */
function paintBreathing(context, world, bright) {
  const breath = breathState(world);
  const eased = easeInOut(breath.progress);
  const radius = breath.kind === 'in' ? 70 + eased * 110 : 180 - eased * 110;
  const glow = context.createRadialGradient(CENTRE_X, CENTRE_Y, radius * 0.2, CENTRE_X, CENTRE_Y, radius * 1.5);
  glow.addColorStop(0, `rgba(246, 231, 193, ${0.4 * bright + 0.1})`);
  glow.addColorStop(1, 'rgba(246, 231, 193, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, radius * 1.5, 0, TWO_PI);
  context.fill();
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, radius, 0, TWO_PI);
  context.globalAlpha = 0.75 * bright + 0.15;
  context.strokeStyle = '#f6e7c1';
  context.lineWidth = 2;
  context.stroke();
  context.globalAlpha = 1;

  const word = breath.kind === 'in' ? 'breathe in…' : 'breathe out…';
  paintText(context, word, CENTRE_X, CENTRE_Y, 'italic 30px Georgia, serif', '#f6e7c1', 0.9 * bright + 0.1);
  paintText(
    context,
    `breath ${Math.min(world.breathIndex + 1, BREATH_COUNT)} of ${BREATH_COUNT}`,
    CENTRE_X, VIEW_HEIGHT - 86, '16px Georgia, serif', '#c9cfec', 0.6 * bright + 0.08,
  );
}

/** The good-night screen the session closes on. */
function paintNight(context, world, bright) {
  const glow = context.createRadialGradient(CENTRE_X, CENTRE_Y, 10, CENTRE_X, CENTRE_Y, 220);
  glow.addColorStop(0, `rgba(246, 231, 193, ${0.5 * bright + 0.12})`);
  glow.addColorStop(1, 'rgba(246, 231, 193, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, 220, 0, TWO_PI);
  context.fill();
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, MOON_MAX_RADIUS, 0, TWO_PI);
  context.fillStyle = shade('#f6e7c1', 0.3 + 0.7 * bright);
  context.fill();
  paintText(context, 'Good night.', CENTRE_X, CENTRE_Y + 150, 'italic 600 38px Georgia, serif', '#f6e7c1', 0.95);
  paintText(context, 'the wheel is full, the room is quiet', CENTRE_X, CENTRE_Y + 192, '17px Georgia, serif', '#c9cfec', 0.75);
  paintText(context, 'press R to begin again, whenever you like', CENTRE_X, CENTRE_Y + 224, '15px Georgia, serif', '#c9cfec', 0.55);
}

/** Paint one whole frame of the session. */
export function paintFrame(context, world) {
  const bright = brightness(world);
  paintSky(context, bright);
  paintStars(context, world, bright);
  if (world.phase === PHASE_NIGHT) {
    paintNight(context, world, bright);
    return;
  }
  paintMotes(context, world, bright);
  paintThread(context, world, bright);
  paintWheel(context, world, bright);
  if (world.phase === PHASE_BREATHING) {
    paintBreathing(context, world, bright);
  } else {
    paintChrome(context, world, bright);
  }
}
