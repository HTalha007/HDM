// Original background music for the demo video, synthesized with Web Audio (no samples, no third-party audio).
// Dark D-minor ambient bed: low drone, slow pad chords (Dm - Bb - Gm - A), sparse music-box notes, synthetic reverb.
// Exposes window.HDMMusic.scheduleMusic(ctx, dest, { duration, duckAt: [seconds...] }).
(function () {
  function impulse(ctx, seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    let seed = 777;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        seed = (seed * 16807) % 2147483647;
        d[i] = ((seed / 2147483647) * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  const CHORDS = [
    [146.83, 174.61, 220.0, 293.66], // Dm
    [116.54, 146.83, 174.61, 233.08], // Bb
    [98.0, 146.83, 196.0, 233.08], // Gm
    [110.0, 138.59, 164.81, 220.0], // A
  ];
  // Music-box phrase (D minor), [beatOffsetSeconds, freq]; repeats every 16 s with variations
  const PHRASES = [
    [[0, 587.33], [1.5, 698.46], [3, 880.0], [5, 783.99], [6.5, 698.46]],
    [[0, 880.0], [1.5, 1046.5], [3, 880.0], [4.5, 783.99], [6, 587.33]],
    [[0, 698.46], [2, 783.99], [3.5, 880.0], [6, 698.46]],
    [[0, 587.33], [1.5, 554.37], [3, 587.33], [5, 440.0]],
  ];

  function scheduleMusic(ctx, dest, opts) {
    const duration = opts.duration;
    const duckAt = opts.duckAt || [];

    // Music bus: fade in/out + ducking under the ghost effect
    const bus = ctx.createGain();
    const g = bus.gain;
    const level = 0.3;
    g.setValueAtTime(0.0001, 0);
    g.exponentialRampToValueAtTime(level, 3);
    for (const t of duckAt) {
      g.setValueAtTime(level, Math.max(3, t - 0.4));
      g.linearRampToValueAtTime(level * 0.4, t);
      g.setValueAtTime(level * 0.4, t + 2.6);
      g.linearRampToValueAtTime(level, t + 3.6);
    }
    g.setValueAtTime(level, duration - 3.5);
    g.linearRampToValueAtTime(0.0001, duration);
    bus.connect(dest);

    const dry = ctx.createGain();
    dry.gain.value = 0.7;
    const verb = ctx.createConvolver();
    verb.buffer = impulse(ctx, 4.5, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    dry.connect(bus);
    dry.connect(verb);
    verb.connect(wet).connect(bus);

    // Drone: D2 + A2, slow breathing
    for (const [f, a] of [[73.42, 0.11], [110.0, 0.05]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = a;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.09;
      const lg = ctx.createGain();
      lg.gain.value = a * 0.35;
      lfo.connect(lg).connect(og.gain);
      o.connect(og).connect(dry);
      o.start(0); o.stop(duration);
      lfo.start(0); lfo.stop(duration);
    }

    // Pads: detuned saws through a slowly moving low-pass
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 720;
    padFilter.Q.value = 0.6;
    const cutLfo = ctx.createOscillator();
    cutLfo.frequency.value = 0.05;
    const cutDepth = ctx.createGain();
    cutDepth.gain.value = 260;
    cutLfo.connect(cutDepth).connect(padFilter.frequency);
    cutLfo.start(0); cutLfo.stop(duration);
    padFilter.connect(dry);

    const CHORD_LEN = 8;
    for (let i = 0, t = 0; t < duration; i++, t += CHORD_LEN) {
      const chord = CHORDS[i % CHORDS.length];
      const env = ctx.createGain();
      const end = Math.min(duration, t + CHORD_LEN + 2.5);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.05, t + 2.5);
      env.gain.setValueAtTime(0.05, t + CHORD_LEN - 0.5);
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      env.connect(padFilter);
      for (const f of chord) {
        for (const det of [-7, 7]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f;
          o.detune.value = det;
          o.connect(env);
          o.start(t); o.stop(end + 0.05);
        }
      }
    }

    // Music box: starts after the intro, every 16 s, quiet
    for (let p = 0, t = 8; t < duration - 6; p++, t += 16) {
      for (const [off, f] of PHRASES[p % PHRASES.length]) {
        const nt = t + off;
        if (nt > duration - 4) break;
        for (const [ratio, amp] of [[1, 0.05], [3, 0.012], [4.2, 0.005]]) {
          const o = ctx.createOscillator();
          o.type = 'sine';
          o.frequency.value = f * ratio;
          const og = ctx.createGain();
          og.gain.setValueAtTime(0.0001, nt);
          og.gain.exponentialRampToValueAtTime(amp, nt + 0.005);
          og.gain.exponentialRampToValueAtTime(0.0001, nt + 2.2 / ratio);
          o.connect(og).connect(dry);
          o.start(nt); o.stop(nt + 2.4);
        }
      }
    }
  }

  // Deep soft "boom" for title / end cards
  function scheduleBoom(ctx, dest, t) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 2.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + 3.1);
  }

  window.HDMMusic = { scheduleMusic, scheduleBoom };
})();
