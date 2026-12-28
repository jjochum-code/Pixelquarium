// Pixelquarium — generierter Sound (WebAudio)
// Neuer Sound: Eintrag in SOUNDS ergänzen (Liste von Tönen, optional mit
// delay in ms), dann irgendwo PQ.events.emit('sfx', 'meinSound').
window.PQ = window.PQ || {};

PQ.sound = (function () {
  let ac = null;

  const SOUNDS = {
    blip:   [{ f0: 500, f1: 700, dur: 0.08, vol: 0.05 }],
    bubble: [{ f0: 180, f1: 520, dur: 0.12, vol: 0.05, type: 'sine' },
             { f0: 240, f1: 660, dur: 0.16, vol: 0.03, type: 'sine' }],
    coin:   [{ f0: 880, f1: 880, dur: 0.07, vol: 0.06 },
             { f0: 1320, f1: 1320, dur: 0.12, vol: 0.06, delay: 70 }],
    feed:   [{ f0: 300, f1: 200, dur: 0.10, vol: 0.05 },
             { f0: 420, f1: 300, dur: 0.14, vol: 0.04 }],
    deny:   [{ f0: 200, f1: 110, dur: 0.18, vol: 0.06, type: 'sawtooth' }],
    // Garnelen: zartes Zirpen beim Schlupf, Glitzern beim Retten, dumpfes Schnappen
    hatch:  [880, 1175, 988, 1319].map((f, i) => ({ f0: f, f1: f * 1.12, dur: 0.07, vol: 0.035, type: 'sine', delay: i * 70 })),
    rescue: [{ f0: 660, f1: 1320, dur: 0.14, vol: 0.05, type: 'triangle' },
             { f0: 990, f1: 1760, dur: 0.12, vol: 0.035, type: 'sine', delay: 90 }],
    gulp:   [{ f0: 260, f1: 90, dur: 0.16, vol: 0.06, type: 'triangle' }],
    reveal: [523, 659, 784, 1047].map((f, i) => ({ f0: f, f1: f, dur: 0.14, vol: 0.05, delay: i * 90 })),
  };

  function tone(spec) {
    const t0 = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = spec.type || 'square';
    o.frequency.setValueAtTime(spec.f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, spec.f1), t0 + spec.dur);
    g.gain.setValueAtTime(spec.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + spec.dur);
    o.connect(g).connect(ac.destination);
    o.start(t0); o.stop(t0 + spec.dur);
  }

  function play(kind) {
    if (!PQ.state.S.sound) return;
    const specs = SOUNDS[kind];
    if (!specs) return;
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      for (const spec of specs) {
        if (spec.delay) setTimeout(() => tone(spec), spec.delay);
        else tone(spec);
      }
    } catch { /* ohne Ton weiterspielen */ }
  }

  PQ.events.on('sfx', play);

  return { play, SOUNDS };
})();
