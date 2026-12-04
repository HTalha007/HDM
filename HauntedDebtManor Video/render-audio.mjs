// Renders the demo soundtrack (music + the app's own SFX at the recorded event times) offline in Chromium.
// Usage: node render-audio.mjs [events.json] [out.wav]
import { chromium } from 'playwright';
import fs from 'node:fs';

const eventsPath = process.argv[2] ?? 'events.json';
const outPath = process.argv[3] ?? 'soundtrack.wav';
const { duration, events } = JSON.parse(fs.readFileSync(eventsPath, 'utf8'));

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><title>render</title>');
await page.addScriptTag({ path: 'sfx.bundle.js' });
await page.addScriptTag({ path: 'music.js' });

const b64 = await page.evaluate(async ({ duration, events }) => {
  const sr = 48000;
  const total = duration + 1.5;
  const ctx = new OfflineAudioContext(2, Math.ceil(sr * total), sr);

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -4;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.15;
  limiter.connect(ctx.destination);

  const sfxBus = ctx.createGain();
  sfxBus.gain.value = 1.0;
  sfxBus.connect(limiter);

  const ghostTimes = events.filter((e) => e.type === 'ghost').map((e) => e.t + 0.05);
  window.HDMMusic.scheduleMusic(ctx, limiter, { duration: total, duckAt: ghostTimes });

  const S = window.HDMSfx;
  for (const e of events) {
    if (e.type === 'click') S.scheduleClick(ctx, sfxBus, e.t + 0.18);
    else if (e.type === 'key') S.scheduleKeyTick(ctx, sfxBus, e.t + 0.01);
    else if (e.type === 'ghost') S.scheduleGhostEscape(ctx, sfxBus, e.t + 0.05);
    else if (e.type === 'whoosh') S.scheduleWhoosh(ctx, sfxBus, e.t + 0.15);
    else if (e.type === 'title' || e.type === 'end') window.HDMMusic.scheduleBoom(ctx, limiter, e.t + 0.3);
  }

  const buf = await ctx.startRendering();
  // 16-bit PCM WAV
  const ch = [buf.getChannelData(0), buf.getChannelData(1)];
  const n = buf.length;
  const out = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, n * 4, true);
  let peak = 0;
  for (let i = 0, o = 44; i < n; i++) {
    for (let c = 0; c < 2; c++, o += 2) {
      const v = Math.max(-1, Math.min(1, ch[c][i]));
      peak = Math.max(peak, Math.abs(v));
      out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    }
  }
  console.log('peak', peak);
  const bytes = new Uint8Array(out.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}, { duration, events });

fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
await browser.close();
console.log('wrote', outPath, (fs.statSync(outPath).size / 1e6).toFixed(1), 'MB');
