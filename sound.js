"use strict";

// Square wave sounds, generated on the fly. Each note is [frequency, start, duration].
const NOTES = {
  jumped: [[520, 0, 0.07]],
  hundred: [[660, 0, 0.08], [880, 0.08, 0.16]],
  crash: [[196, 0, 0.12], [131, 0.12, 0.25]],
  coffee: [[523, 0, 0.08], [659, 0.07, 0.08], [784, 0.14, 0.08], [1047, 0.21, 0.25]],
  claude: [[392, 0, 0.09], [587, 0.09, 0.09], [784, 0.18, 0.09], [587, 0.27, 0.09], [988, 0.36, 0.3]],
  effectEnd: [[784, 0, 0.08], [523, 0.08, 0.14]],
};

class Sound {
  constructor(enabled) { this.enabled = enabled; }

  play(name) { this.playNotes(NOTES[name]); }

  /** Each hit in a streak sounds a semitone higher than the last. */
  hit(streak) {
    const base = 440 * 2 ** (Math.min(streak, 14) / 12);
    this.playNotes([[base, 0, 0.05], [base * 1.5, 0.05, 0.1]]);
  }

  playNotes(list) {
    if (!this.enabled) return;
    // Browsers only allow audio after a gesture, so the context is created here.
    this.context ??= new AudioContext();
    if (this.context.state === "suspended") this.context.resume();
    for (const [frequency, start, duration] of list) {
      const oscillator = this.context.createOscillator();
      const volume = this.context.createGain();
      const t = this.context.currentTime + start;
      oscillator.type = "square";
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(0.05, t);
      volume.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      oscillator.connect(volume).connect(this.context.destination);
      oscillator.start(t);
      oscillator.stop(t + duration);
    }
  }
}
