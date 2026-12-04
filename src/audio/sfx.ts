/**
 * Procedurally synthesized sound effects (Web Audio API) — no audio files, no third-party assets.
 *
 * The schedule* builders take any BaseAudioContext + destination node + start time, so the same
 * sounds play live in the app (AudioContext) and render offline for the demo video
 * (OfflineAudioContext).
 *
 * scheduleGhostEscape follows the 2.4s `ghost-journey` keyframes in index.css:
 *   0-0.9s   the ghost rises out of the window      -> airy rising whoosh
 *   0.9-1.45 it hovers and "boos"                   -> wavering ghostly wail
 *   ~1.0s    the glass warms / room lights up       -> warm candle chime
 *   1.45-2.4 it bolts to the moon and dissolves     -> falling whoosh panning right + sparkle
 */
import { isSoundEnabled } from './soundPreference';

const MASTER_GAIN = 0.35;

// ---------- helpers ----------

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

/** 2s of deterministic white noise per context (looped by callers). */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseCache.get(ctx);
  if (cached) return cached;
  const length = Math.floor(ctx.sampleRate * 2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 20261031;
  for (let i = 0; i < length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  noiseCache.set(ctx, buffer);
  return buffer;
}

function noiseSource(ctx: BaseAudioContext, t: number, duration: number): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  src.start(t);
  src.stop(t + duration + 0.05);
  return src;
}

/** Attack / hold / release envelope on a gain param (exponential release, never hits 0 abruptly). */
function envelope(
  param: AudioParam,
  t: number,
  attack: number,
  peak: number,
  hold: number,
  release: number
): void {
  param.setValueAtTime(0.0001, t);
  param.exponentialRampToValueAtTime(peak, t + attack);
  param.setValueAtTime(peak, t + attack + hold);
  param.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
}

function bell(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  freq: number,
  level: number,
  decay = 1.6
): void {
  // Soft bell: fundamental + inharmonic partials, each decaying a little faster
  const partials: ReadonlyArray<readonly [number, number]> = [
    [1, 1],
    [2.01, 0.38],
    [2.76, 0.18],
    [5.4, 0.06],
  ];
  for (const [ratio, amp] of partials) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * ratio, t);
    const g = ctx.createGain();
    envelope(g.gain, t, 0.006, level * amp, 0, decay / ratio ** 0.4);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + decay + 0.1);
  }
}

// ---------- effects ----------

/** Warm candle chime played when a room lights up. */
export function scheduleRoomLit(ctx: BaseAudioContext, dest: AudioNode, t0: number): void {
  bell(ctx, dest, t0, 659.25, 0.16, 1.9); // E5
  bell(ctx, dest, t0 + 0.11, 987.77, 0.1, 1.7); // B5
  bell(ctx, dest, t0 + 0.22, 1318.5, 0.05, 1.4); // E6
}

/** Full "the spirit leaves" sequence, synced to the 2.4s ghost-journey animation. */
export function scheduleGhostEscape(ctx: BaseAudioContext, dest: AudioNode, t0: number): void {
  // 1. Rise: band-passed noise sweeping up + a faint rising tone
  {
    const src = noiseSource(ctx, t0, 1.0);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.3;
    bp.frequency.setValueAtTime(320, t0);
    bp.frequency.exponentialRampToValueAtTime(2300, t0 + 0.85);
    const g = ctx.createGain();
    envelope(g.gain, t0, 0.55, 0.42, 0.05, 0.35);
    src.connect(bp).connect(g).connect(dest);

    const tone = ctx.createOscillator();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(196, t0);
    tone.frequency.exponentialRampToValueAtTime(520, t0 + 0.9);
    const tg = ctx.createGain();
    envelope(tg.gain, t0, 0.5, 0.05, 0.1, 0.3);
    tone.connect(tg).connect(dest);
    tone.start(t0);
    tone.stop(t0 + 1.0);
  }

  // 2. "Boo": wavering wail, swells up then sighs down
  {
    const t = t0 + 0.86;
    const dur = 0.66;
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 820;
    formant.Q.value = 2.2;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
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
      osc.type = 'triangle';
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

  // 3. The room lights up as the glass warms
  scheduleRoomLit(ctx, dest, t0 + 1.02);

  // 4. Flee: falling-then-airy whoosh panning toward the moon (top right) + sparkle on arrival
  {
    const t = t0 + 1.42;
    const src = noiseSource(ctx, t, 1.0);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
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

/** Short mouse-click tick (used by the demo video soundtrack). */
export function scheduleClick(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  const src = noiseSource(ctx, t, 0.04);
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = 2400;
  hp.Q.value = 1.4;
  const g = ctx.createGain();
  envelope(g.gain, t, 0.001, 0.32, 0.004, 0.03);
  src.connect(hp).connect(g).connect(dest);

  const body = ctx.createOscillator();
  body.type = 'sine';
  body.frequency.setValueAtTime(1300, t);
  body.frequency.exponentialRampToValueAtTime(500, t + 0.03);
  const bg = ctx.createGain();
  envelope(bg.gain, t, 0.001, 0.12, 0, 0.04);
  body.connect(bg).connect(dest);
  body.start(t);
  body.stop(t + 0.08);
}

/** Very soft keyboard tick (used by the demo video soundtrack). */
export function scheduleKeyTick(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  const src = noiseSource(ctx, t, 0.03);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 3200;
  const g = ctx.createGain();
  envelope(g.gain, t, 0.001, 0.09, 0.002, 0.02);
  src.connect(hp).connect(g).connect(dest);
}

/** Soft whoosh for a dialog opening (used by the demo video soundtrack). */
export function scheduleWhoosh(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  const src = noiseSource(ctx, t, 0.6);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.9;
  bp.frequency.setValueAtTime(380, t);
  bp.frequency.exponentialRampToValueAtTime(1600, t + 0.45);
  const g = ctx.createGain();
  envelope(g.gain, t, 0.2, 0.18, 0.05, 0.3);
  src.connect(bp).connect(g).connect(dest);
}

// ---------- live playback in the app ----------

let liveContext: AudioContext | null = null;
let liveOutput: AudioNode | null = null;

function getLiveOutput(): { ctx: AudioContext; out: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

/**
 * Plays the room-clearing sound: the full ghost escape when the escape animation runs,
 * otherwise just the warm chime. Silently does nothing when muted or unsupported;
 * sound must never break the app.
 */
export function playClearingSound({ withGhost }: { withGhost: boolean }): void {
  if (!isSoundEnabled()) return;
  try {
    const live = getLiveOutput();
    if (!live) return;
    const { ctx, out } = live;
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.03;
    if (withGhost) scheduleGhostEscape(ctx, out, t0);
    else scheduleRoomLit(ctx, out, t0);
  } catch {
    // Audio is decorative; ignore failures.
  }
}
