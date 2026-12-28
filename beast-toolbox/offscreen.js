'use strict';

/* Plays a gentle three-note chime as soon as the background worker opens this document. */
(function playChime() {
  const ctx = new AudioContext();
  const notes = [[659.25, 0], [880, 0.22], [1046.5, 0.44]]; // E5, A5, C6
  notes.forEach(([freq, at]) => {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 1.25);
  });
  setTimeout(() => ctx.close(), 2200);
})();
