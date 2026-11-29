// Lullock — audio.js: the sound of the room, all of it synthesized.
// A low hum that quiets as the scene dims, and one soft chime each time a
// mote settles. No audio files, no network: every tone is an oscillator
// shaped by hand. The context only starts after a first gesture, so a
// quiet page load stays quiet.

import { CHIME_NOTES, DRONE_FREQUENCIES } from './config.js';

/** The gain the hum starts at, and the gain it falls to when the room is darkest. */
const DRONE_START_GAIN = 0.045;
const DRONE_END_GAIN = 0.008;
/** How long a chime rings for, in seconds. */
const CHIME_SECONDS = 2.6;
/** The chime's peak gain. */
const CHIME_GAIN = 0.16;

/**
 * The sound engine. `settleCount` runs 0 to 8 and `dim` runs 0 to 1; both
 * only ever move the room quieter.
 */
export class LullockAudio {
  constructor() {
    this.context = null;
    this.droneGain = null;
    this.muted = false;
  }

  /** Build the context and start the hum. Called from the first gesture only. */
  ensure() {
    if (this.context !== null) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (typeof AudioContext !== 'function') return;
    const context = new AudioContext();
    this.context = context;

    const droneGain = context.createGain();
    droneGain.gain.value = this.muted ? 0 : DRONE_START_GAIN;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.connect(droneGain);
    droneGain.connect(context.destination);
    this.droneGain = droneGain;

    for (const frequency of DRONE_FREQUENCIES) {
      const voice = context.createOscillator();
      voice.type = 'sine';
      voice.frequency.value = frequency;
      voice.detune.value = (frequency === DRONE_FREQUENCIES[0] ? -4 : 3);
      voice.connect(filter);
      voice.start();
    }
  }

  /** Ease the hum down as the scene dims. `dim` runs 0 (bright) to 1 (darkest). */
  setDim(dim) {
    if (this.context === null || this.droneGain === null) return;
    const target = this.muted
      ? 0
      : DRONE_START_GAIN + (DRONE_END_GAIN - DRONE_START_GAIN) * dim;
    this.droneGain.gain.setTargetAtTime(target, this.context.currentTime, 1.2);
  }

  /** One soft chime for the mote that just settled; later motes ring lower. */
  chime(settleCount) {
    if (this.context === null || this.muted) return;
    const context = this.context;
    const note = CHIME_NOTES[Math.min(settleCount, CHIME_NOTES.length - 1)];
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(CHIME_GAIN, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + CHIME_SECONDS);
    gain.connect(context.destination);
    const voice = context.createOscillator();
    voice.type = 'sine';
    voice.frequency.value = note;
    voice.connect(gain);
    voice.start(now);
    voice.stop(now + CHIME_SECONDS + 0.1);
    const fifth = context.createOscillator();
    fifth.type = 'sine';
    fifth.frequency.value = note * 1.5;
    const fifthGain = context.createGain();
    fifthGain.gain.value = 0.25;
    fifth.connect(fifthGain);
    fifthGain.connect(gain);
    fifth.start(now);
    fifth.stop(now + CHIME_SECONDS + 0.1);
  }

  /** Silence everything, keeping the context so unmuting brings the hum back. */
  setMuted(muted) {
    this.muted = muted;
    if (this.context === null || this.droneGain === null) return;
    this.droneGain.gain.setTargetAtTime(
      muted ? 0 : DRONE_START_GAIN,
      this.context.currentTime,
      0.3,
    );
  }
}
