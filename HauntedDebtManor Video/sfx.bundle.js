"use strict";
var HDMSfx = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/audio/sfx.ts
  var sfx_exports = {};
  __export(sfx_exports, {
    playClearingSound: () => playClearingSound,
    scheduleClick: () => scheduleClick,
    scheduleGhostEscape: () => scheduleGhostEscape,
    scheduleKeyTick: () => scheduleKeyTick,
    scheduleRoomLit: () => scheduleRoomLit,
    scheduleWhoosh: () => scheduleWhoosh
  });

  // src/audio/soundPreference.ts
  var SOUND_STORAGE_KEY = "hdm:sound";
  var storageOverride;
  var memoryValue = null;
  function getStorage() {
    if (storageOverride !== void 0) return storageOverride;
    try {
      return typeof localStorage === "undefined" ? null : localStorage;
    } catch {
      return null;
    }
  }
  function isSoundEnabled() {
    if (memoryValue !== null) return memoryValue;
    try {
      const stored = getStorage()?.getItem(SOUND_STORAGE_KEY);
      return stored !== "off";
    } catch {
      return true;
    }
  }

  // src/audio/sfx.ts
  var MASTER_GAIN = 0.35;
  var noiseCache = /* @__PURE__ */ new WeakMap();
  function noiseBuffer(ctx) {
    const cached = noiseCache.get(ctx);
    if (cached) return cached;
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 20261031;
    for (let i = 0; i < length; i++) {
      seed = seed * 16807 % 2147483647;
      data[i] = seed / 2147483647 * 2 - 1;
    }
    noiseCache.set(ctx, buffer);
    return buffer;
  }
  function noiseSource(ctx, t, duration) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    src.start(t);
    src.stop(t + duration + 0.05);
    return src;
  }
  function envelope(param, t, attack, peak, hold, release) {
    param.setValueAtTime(1e-4, t);
    param.exponentialRampToValueAtTime(peak, t + attack);
    param.setValueAtTime(peak, t + attack + hold);
    param.exponentialRampToValueAtTime(1e-4, t + attack + hold + release);
  }
  function bell(ctx, dest, t, freq, level, decay = 1.6) {
    const partials = [
      [1, 1],
      [2.01, 0.38],
      [2.76, 0.18],
      [5.4, 0.06]
    ];
    for (const [ratio, amp] of partials) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * ratio, t);
      const g = ctx.createGain();
      envelope(g.gain, t, 6e-3, level * amp, 0, decay / ratio ** 0.4);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + decay + 0.1);
    }
  }
  function scheduleRoomLit(ctx, dest, t0) {
    bell(ctx, dest, t0, 659.25, 0.16, 1.9);
    bell(ctx, dest, t0 + 0.11, 987.77, 0.1, 1.7);
    bell(ctx, dest, t0 + 0.22, 1318.5, 0.05, 1.4);
  }
  function scheduleGhostEscape(ctx, dest, t0) {
    {
      const src = noiseSource(ctx, t0, 1);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 1.3;
      bp.frequency.setValueAtTime(320, t0);
      bp.frequency.exponentialRampToValueAtTime(2300, t0 + 0.85);
      const g = ctx.createGain();
      envelope(g.gain, t0, 0.55, 0.42, 0.05, 0.35);
      src.connect(bp).connect(g).connect(dest);
      const tone = ctx.createOscillator();
      tone.type = "sine";
      tone.frequency.setValueAtTime(196, t0);
      tone.frequency.exponentialRampToValueAtTime(520, t0 + 0.9);
      const tg = ctx.createGain();
      envelope(tg.gain, t0, 0.5, 0.05, 0.1, 0.3);
      tone.connect(tg).connect(dest);
      tone.start(t0);
      tone.stop(t0 + 1);
    }
    {
      const t = t0 + 0.86;
      const dur = 0.66;
      const formant = ctx.createBiquadFilter();
      formant.type = "bandpass";
      formant.frequency.value = 820;
      formant.Q.value = 2.2;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2600;
      const g = ctx.createGain();
      envelope(g.gain, t, 0.12, 0.55, 0.26, 0.3);
      formant.connect(lp).connect(g).connect(dest);
      const vibrato = ctx.createOscillator();
      vibrato.frequency.value = 6;
      const vibratoDepth = ctx.createGain();
      vibratoDepth.gain.value = 9;
      vibrato.connect(vibratoDepth);
      vibrato.start(t);
      vibrato.stop(t + dur + 0.1);
      for (const detune of [-9, 9]) {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.detune.value = detune;
        osc.frequency.setValueAtTime(330, t);
        osc.frequency.exponentialRampToValueAtTime(452, t + 0.16);
        osc.frequency.exponentialRampToValueAtTime(300, t + dur);
        vibratoDepth.connect(osc.frequency);
        osc.connect(formant);
        osc.start(t);
        osc.stop(t + dur + 0.1);
      }
    }
    scheduleRoomLit(ctx, dest, t0 + 1.02);
    {
      const t = t0 + 1.42;
      const src = noiseSource(ctx, t, 1);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(2600, t);
      bp.frequency.exponentialRampToValueAtTime(720, t + 0.45);
      bp.frequency.exponentialRampToValueAtTime(3800, t + 0.95);
      const g = ctx.createGain();
      envelope(g.gain, t, 0.14, 0.4, 0.18, 0.6);
      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime(0, t);
      pan.pan.linearRampToValueAtTime(0.65, t + 0.95);
      src.connect(bp).connect(g).connect(pan).connect(dest);
      const sparkle = [2093, 2637, 3136, 4186];
      sparkle.forEach((f, i) => bell(ctx, pan, t0 + 2.22 + i * 0.045, f, 0.035, 0.6));
    }
  }
  function scheduleClick(ctx, dest, t) {
    const src = noiseSource(ctx, t, 0.04);
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.value = 2400;
    hp.Q.value = 1.4;
    const g = ctx.createGain();
    envelope(g.gain, t, 1e-3, 0.32, 4e-3, 0.03);
    src.connect(hp).connect(g).connect(dest);
    const body = ctx.createOscillator();
    body.type = "sine";
    body.frequency.setValueAtTime(1300, t);
    body.frequency.exponentialRampToValueAtTime(500, t + 0.03);
    const bg = ctx.createGain();
    envelope(bg.gain, t, 1e-3, 0.12, 0, 0.04);
    body.connect(bg).connect(dest);
    body.start(t);
    body.stop(t + 0.08);
  }
  function scheduleKeyTick(ctx, dest, t) {
    const src = noiseSource(ctx, t, 0.03);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3200;
    const g = ctx.createGain();
    envelope(g.gain, t, 1e-3, 0.09, 2e-3, 0.02);
    src.connect(hp).connect(g).connect(dest);
  }
  function scheduleWhoosh(ctx, dest, t) {
    const src = noiseSource(ctx, t, 0.6);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(380, t);
    bp.frequency.exponentialRampToValueAtTime(1600, t + 0.45);
    const g = ctx.createGain();
    envelope(g.gain, t, 0.2, 0.18, 0.05, 0.3);
    src.connect(bp).connect(g).connect(dest);
  }
  var liveContext = null;
  var liveOutput = null;
  function getLiveOutput() {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    if (!liveContext || !liveOutput) {
      liveContext = new Ctor();
      const master = liveContext.createGain();
      master.gain.value = MASTER_GAIN;
      const limiter = liveContext.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.ratio.value = 12;
      master.connect(limiter).connect(liveContext.destination);
      liveOutput = master;
    }
    return { ctx: liveContext, out: liveOutput };
  }
  function playClearingSound({ withGhost }) {
    if (!isSoundEnabled()) return;
    try {
      const live = getLiveOutput();
      if (!live) return;
      const { ctx, out } = live;
      if (ctx.state === "suspended") void ctx.resume();
      const t0 = ctx.currentTime + 0.03;
      if (withGhost) scheduleGhostEscape(ctx, out, t0);
      else scheduleRoomLit(ctx, out, t0);
    } catch {
    }
  }
  return __toCommonJS(sfx_exports);
})();
