// Lullock — main.js: the session's loop and its wiring.
// Boots the world, paints every frame, and keeps the sound in step with the
// dimming. With ?shot=start|mid|dim|breathe|night in the address, it stages
// that scene and paints one still frame instead of running the loop.

import { LullockAudio } from './audio.js';
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { bindInput } from './input.js';
import { paintFrame, viewTransform } from './render.js';
import { stageShot } from './shots.js';
import { dimAmount, makeWorld, resetWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const context = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

/** Fit the canvas to the window, keeping the picture sharp. */
function fitCanvas() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
}

/** Paint the world once, fitted into the canvas. */
function paintOnce(world) {
  const ratio = window.devicePixelRatio || 1;
  const transform = viewTransform(canvas);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = '#0b0e1e';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.setTransform(
    transform.scale * ratio, 0, 0, transform.scale * ratio,
    transform.offsetX * ratio, transform.offsetY * ratio,
  );
  paintFrame(context, world);
}

if (shotName !== null) {
  const world = stageShot(shotName);
  fitCanvas();
  paintOnce(world);
  window.addEventListener('resize', () => {
    fitCanvas();
    paintOnce(world);
  });
} else {
  const audio = new LullockAudio();
  const world = makeWorld();
  let muted = false;

  const describe = () => {
    if (world.phase === 'night') {
      statusLine.textContent = 'Good night. The wheel is full and the room is quiet. Press R to begin again.';
    } else if (world.phase === 'breathing') {
      statusLine.textContent = 'Breathe in, breathe out. The session is closing.';
    } else if (world.alignedIndex !== -1) {
      const mote = world.motes[world.alignedIndex];
      statusLine.textContent = `The ${mote.name} is ready. Press Space, or tap it, to settle it in.`;
    } else {
      statusLine.textContent = `Lullock. ${world.settledCount} of 8 dream motes settled. Drag, or hold the arrow keys, to turn the wheel slowly.`;
    }
  };

  const hooks = {
    onGesture: () => {
      audio.ensure();
    },
    onSettled: (settledCount) => {
      audio.chime(settledCount - 1);
      audio.setDim(dimAmount(world));
      describe();
    },
    onMuteToggle: () => {
      muted = !muted;
      audio.setMuted(muted);
    },
    onRestart: () => {
      resetWorld(world);
      audio.setDim(0);
      describe();
    },
  };

  bindInput(canvas, world, hooks);
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  describe();

  let lastTime = performance.now();
  let lastAligned = world.alignedIndex;
  let lastPhase = world.phase;
  const loop = (now) => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    stepWorld(world, dt);
    if (world.phase === 'breathing') audio.setDim(dimAmount(world));
    if (world.alignedIndex !== lastAligned || world.phase !== lastPhase) {
      lastAligned = world.alignedIndex;
      lastPhase = world.phase;
      describe();
    }
    paintOnce(world);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
