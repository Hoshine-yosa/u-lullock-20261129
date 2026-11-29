// Lullock — input.js: the player's hands.
// Drag the wheel, hold the arrow keys to turn it, Space (or a tap on a
// ready mote) to settle it, M for sound, R to begin again. Everything is
// slow on purpose: the wheel never hurries, whatever the player does.

import { CENTRE_X, CENTRE_Y, ORBIT_RADIUS, pointerToView } from './render.js';
import { moteAngle, settleAligned } from './world.js';

/** The wheel turns at most this fast from a drag, in radians a second. */
const DRAG_SPEED_CAP = 0.55;

/**
 * Wire the canvas and the keyboard to `world`. `hooks` carries the side
 * effects the game needs: `onGesture` (first touch, starts the sound),
 * `onSettled` (a mote settled, rings its chime and quiets the hum),
 * `onMuteToggle` and `onRestart`.
 */
export function bindInput(canvas, world, hooks) {
  let dragging = false;
  let lastPointerAngle = 0;
  let lastPointerTime = 0;

  const angleOf = (event) => {
    const point = pointerToView(canvas, event);
    return Math.atan2(point.y - CENTRE_Y, point.x - CENTRE_X);
  };

  /** The unsettled mote near the pointer, or -1 when the pointer is elsewhere. */
  const moteAt = (event) => {
    const point = pointerToView(canvas, event);
    const dx = point.x - CENTRE_X;
    const dy = point.y - CENTRE_Y;
    const distance = Math.hypot(dx, dy);
    if (Math.abs(distance - ORBIT_RADIUS) > 36) return -1;
    const angle = Math.atan2(dy, dx);
    for (let index = 0; index < world.motes.length; index += 1) {
      const mote = world.motes[index];
      if (mote.settled) continue;
      let gap = Math.abs(angle - moteAngle(world, mote));
      if (gap > Math.PI) gap = Math.PI * 2 - gap;
      if (gap < 0.16) return index;
    }
    return -1;
  };

  canvas.addEventListener('pointerdown', (event) => {
    hooks.onGesture();
    dragging = true;
    lastPointerAngle = angleOf(event);
    lastPointerTime = performance.now();
    canvas.setPointerCapture(event.pointerId);
    const tapped = moteAt(event);
    if (tapped !== -1 && world.alignedIndex === tapped) {
      settleAligned(world, hooks.onSettled);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const angle = angleOf(event);
    const now = performance.now();
    let delta = angle - lastPointerAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    const dt = Math.max((now - lastPointerTime) / 1000, 0.001);
    const speed = delta / dt;
    world.wheelSpeed = Math.max(-DRAG_SPEED_CAP, Math.min(DRAG_SPEED_CAP, speed * 0.35));
    world.wheelAngle = (world.wheelAngle + delta) % (Math.PI * 2);
    lastPointerAngle = angle;
    lastPointerTime = now;
  });

  const endDrag = () => {
    dragging = false;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (event) => {
    const heldKey = event.code === 'ArrowLeft' || event.code === 'ArrowRight'
      || event.code === 'KeyA' || event.code === 'KeyD';
    if (event.repeat && !heldKey) return;
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      hooks.onGesture();
      world.keyDirection = -1;
      event.preventDefault();
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      hooks.onGesture();
      world.keyDirection = 1;
      event.preventDefault();
    } else if (event.code === 'Space') {
      hooks.onGesture();
      settleAligned(world, hooks.onSettled);
      event.preventDefault();
    } else if (event.code === 'KeyM') {
      hooks.onMuteToggle();
    } else if (event.code === 'KeyR') {
      hooks.onRestart();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      if (world.keyDirection === -1) world.keyDirection = 0;
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      if (world.keyDirection === 1) world.keyDirection = 0;
    }
  });
}
