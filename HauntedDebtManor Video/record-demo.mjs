// Records the ~2 minute Haunted Debt Manor demo video.
// Usage: start the app (npm run build && npm run preview -- --port 4173), then: node record-demo.mjs
// Output: raw webm in ./raw-video, then converted to MP4 by make-mp4.mjs.
import { chromium } from 'playwright';
import fs from 'node:fs';

const APP = process.env.APP_URL ?? 'http://localhost:4173/';
const LIVE_REPO = process.env.LIVE_REPO ?? 'https://github.com/expressjs/cors';
const W = 1920;
const H = 1080;

fs.rmSync('raw-video', { recursive: true, force: true });
const browser = await chromium.launch({ args: ['--force-color-profile=srgb'] });
const context = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  recordVideo: { dir: 'raw-video', size: { width: W, height: H } },
});

// ---------- Injected overlays: caption bar, fake cursor, title/end cards ----------
await context.addInitScript(() => {
  const css = `
  #demo-caption{position:fixed;left:50%;bottom:44px;transform:translateX(-50%) translateY(12px);z-index:2147483646;
    max-width:min(1280px,86vw);padding:16px 30px;border-radius:6px;background:rgba(5,7,12,.86);
    border:1px solid rgba(212,168,75,.45);box-shadow:0 10px 40px rgba(0,0,0,.55);color:#F2F0EA;
    font:500 27px/1.35 Inter,system-ui,sans-serif;text-align:center;opacity:0;transition:opacity .45s,transform .45s;pointer-events:none}
  #demo-caption.on{opacity:1;transform:translateX(-50%) translateY(0)}
  #demo-caption b{color:#F5CC6A;font-weight:600}
  #demo-cursor{position:fixed;left:0;top:0;width:22px;height:22px;margin:-3px 0 0 -3px;z-index:2147483647;pointer-events:none;
    transition:transform .08s linear}
  #demo-cursor svg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}
  .demo-ripple{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:2px solid #F5CC6A;
    z-index:2147483646;pointer-events:none;animation:demo-ripple .55s ease-out forwards}
  @keyframes demo-ripple{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}
  #demo-card{position:fixed;inset:0;z-index:2147483645;display:flex;flex-direction:column;align-items:center;justify-content:center;
    gap:22px;background:radial-gradient(ellipse at 50% 35%,#141a2c 0%,#07090f 60%,#030408 100%);color:#F2F0EA;
    font-family:Inter,system-ui,sans-serif;opacity:0;transition:opacity .7s;pointer-events:none;text-align:center}
  #demo-card.on{opacity:1}
  #demo-card .k{font:600 20px/1 ui-monospace,monospace;letter-spacing:.28em;text-transform:uppercase;color:#D4A84B}
  #demo-card .t{font:700 104px/1.05 Cinzel,Georgia,serif;letter-spacing:.04em;color:#F5CC6A;text-shadow:0 0 40px rgba(245,204,106,.25)}
  #demo-card .s{font:400 34px/1.4 Inter,system-ui,sans-serif;color:#C9CCD6;max-width:1200px}
  #demo-card .f{font:500 24px/1.6 ui-monospace,monospace;color:#B9BCC8;margin-top:18px}
  `;
  const boot = () => {
    if (document.getElementById('demo-caption')) return;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    const cap = document.createElement('div');
    cap.id = 'demo-caption';
    document.body.appendChild(cap);
    const card = document.createElement('div');
    card.id = 'demo-card';
    document.body.appendChild(card);
    const cur = document.createElement('div');
    cur.id = 'demo-cursor';
    cur.innerHTML =
      '<svg width="22" height="28" viewBox="0 0 22 28"><path d="M2 2 L2 23 L7.5 17.5 L11.5 26 L15 24.4 L11 16 L19 16 Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    cur.style.transform = `translate(${window.__demoX ?? -100}px, ${window.__demoY ?? -100}px)`;
    document.body.appendChild(cur);
    window.addEventListener('mousemove', (e) => {
      window.__demoX = e.clientX;
      window.__demoY = e.clientY;
      cur.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    }, true);
    window.addEventListener('mousedown', (e) => {
      const r = document.createElement('div');
      r.className = 'demo-ripple';
      r.style.left = e.clientX + 'px';
      r.style.top = e.clientY + 'px';
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 700);
    }, true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
});

const page = await context.newPage();
const videoT0 = Date.now();
const events = [];
const ev = (type) => events.push({ type, t: (Date.now() - videoT0) / 1000 });
const wait = (ms) => page.waitForTimeout(ms);
let mx = W / 2;
let my = H / 2;

async function caption(html, holdMs = 0) {
  await page.evaluate((h) => {
    const c = document.getElementById('demo-caption');
    if (!h) { c.classList.remove('on'); return; }
    if (c.classList.contains('on')) {
      c.classList.remove('on');
      setTimeout(() => { c.innerHTML = h; c.classList.add('on'); }, 380);
    } else { c.innerHTML = h; c.classList.add('on'); }
  }, html);
  if (holdMs) await wait(holdMs);
}

async function card(html, holdMs) {
  await page.evaluate((h) => {
    const c = document.getElementById('demo-card');
    const cur = document.getElementById('demo-cursor');
    if (h) { c.innerHTML = h; c.classList.add('on'); cur.style.opacity = '0'; } else { c.classList.remove('on'); cur.style.opacity = '1'; }
  }, html);
  if (holdMs) await wait(holdMs);
}

async function moveTo(x, y, ms = 700) {
  const steps = Math.max(8, Math.round(ms / 16));
  await page.mouse.move(x, y, { steps });
  mx = x; my = y;
}

async function moveToLocator(loc, ms = 700, fx = 0.5, fy = 0.5) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await moveTo(b.x + b.width * fx, b.y + b.height * fy, ms);
}

async function clickLocator(loc, ms = 700, fx = 0.5, fy = 0.5) {
  await moveToLocator(loc, ms, fx, fy);
  await wait(180);
  ev('click');
  await page.mouse.down();
  await wait(90);
  await page.mouse.up();
}

async function smoothScroll(dy, ms = 1200) {
  await page.evaluate(([d, t]) => new Promise((res) => {
    const start = window.scrollY; const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / t); const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      window.scrollTo(0, start + d * e);
      if (p < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  }), [dy, ms]);
}

async function scrollToTop(ms = 900) {
  const y = await page.evaluate(() => window.scrollY);
  if (y > 0) await smoothScroll(-y, ms);
}

const room = (name) => page.locator('.room-window', { hasText: name }).first();
const t0 = Date.now();
const mark = (label) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${label}`);

// ---------- Scene 1: title card ----------
await page.goto(APP);
await page.waitForLoadState('networkidle');
await page.evaluate(() => document.fonts.ready);
await card(
  `<div class="k">Kiroween 2026 · Costume Contest</div>
   <div class="t">Haunted Debt Manor</div>
   <div class="s">Your repository's technical debt — as a haunted mansion.<br>Clear the fog by cleaning up the code.</div>`,
  0
);
mark('title card');
ev('title');
await wait(4200);
await card(null, 900);

// ---------- Scene 2: landing ----------
mark('landing');
await moveTo(W * 0.62, H * 0.32, 900);
await caption('A <b>100% static</b> web app — no API keys, no backend, no AI calls.', 3000);

// ---------- Scene 3: live scan ----------
let liveOk = false;
mark('live scan');
await caption('Paste <b>any public GitHub repo</b>…', 0);
const urlInput = page.getByLabel('Public GitHub repository URL');
await clickLocator(urlInput, 800, 0.3);
for (const ch of LIVE_REPO) { ev('key'); await page.keyboard.type(ch); await wait(45); }
await wait(400);
await clickLocator(page.getByRole('button', { name: /Summon the manor/ }), 600);
try {
  await page.waitForSelector('.room-window', { timeout: 20000 });
  liveOk = true;
} catch {
  console.log('Live scan failed; skipping that scene.');
}

if (liveOk) {
  await caption('…one GitHub Trees API call + up to 25 files becomes a <b>haunted manor</b>.', 0);
  await moveTo(W * 0.5, H * 0.45, 900);
  await wait(1600);
  await moveToLocator(room('README.md'), 900, 0.5, 0.35);
  await caption('Clean files are <b>candlelit</b>. Files with debt sit behind <b>fog</b>.', 0);
  await wait(1400);
  await moveToLocator(room('index.js'), 900, 0.5, 0.35);
  await wait(1000);
  await moveToLocator(room('test.js'), 1000, 0.5, 0.35);
  await wait(1400);
  await caption('Results are cached in the session — re-scanning within 10 minutes costs <b>zero</b> API calls.', 0);
  await moveTo(W * 0.78, H * 0.03 + 26, 1100);
  await wait(1700);
  await clickLocator(page.getByRole('button', { name: 'Change Repository' }), 500);
  await page.waitForSelector('text=Enter Sample Manor');
  await wait(700);
} else {
  await page.goto(APP);
  await page.waitForSelector('text=Enter Sample Manor');
}

// ---------- Scene 4: sample manor ----------
mark('sample manor');
await caption('Now a guided tour of the <b>pre-scanned sample</b> — instant, offline.', 0);
await clickLocator(page.getByRole('button', { name: 'Enter Sample Manor' }).first(), 1000);
await page.waitForSelector('.room-window');
await wait(1800);
await moveToLocator(page.locator('[aria-label="Rooms lit progress"]'), 900);
await caption('Rooms are grouped into <b>wings</b> by folder. The bar tracks how many rooms are lit.', 2800);
await caption('Four <b>zero-AI detectors</b>: long files · TODO/FIXME/HACK comments · missing docs · missing foundations.', 0);
await moveTo(W * 0.5, H * 0.55, 1200);
await wait(2800);

// ---------- Scene 5: the cellar ----------
mark('cellar');
const cellar = room('The Cellar');
await clickLocator(cellar, 1000, 0.5, 0.3);
await caption('<b>The Cellar</b> checks the foundations: license, tests, CI, README.', 0);
await wait(3200);
await page.keyboard.press('Escape');
await wait(700);

// ---------- Scene 6: main.ts curses + oracle ----------
mark('main.ts');
await scrollToTop(600);
const mainTs = room('main.ts');
await clickLocator(mainTs, 1000, 0.5, 0.3);
await caption('Every curse points to a line — <b>423 lines</b> (D-1) and two <b>TODO / FIXME</b> ghosts (D-2).', 0);
await page.waitForSelector('[aria-label="Detected curses"]');
await moveToLocator(page.locator('[aria-label="Detected curses"]'), 900, 0.4, 0.5);
await wait(3000);
const oracleBtn = page.getByRole('button', { name: /Consult the Oracle/ });
await clickLocator(oracleBtn, 800);
await caption('<b>Consult the Oracle</b>: an instant, deterministic fix plan. Still no API keys.', 0);
await wait(1200);
await page.mouse.move(mx + 1, my + 1);
await wait(3200);

// ---------- Scene 7: edit, re-scan, ghost escape ----------
mark('fix + rescan');
await clickLocator(page.getByRole('tab', { name: 'Edit code' }).or(page.getByRole('button', { name: 'Edit code' })).first(), 800);
await caption('Fix the code right in the browser…', 0);
await wait(1000);
await clickLocator(page.getByRole('button', { name: 'Load suggested fix' }), 800);
await wait(1800);
await caption('…then <b>re-scan the room</b>.', 0);
const rescan = page.getByRole('button', { name: 'Re-scan this room' });
await moveToLocator(rescan, 800);
await wait(900);
ev('click'); ev('ghost');
await page.mouse.down(); await wait(90); await page.mouse.up();
await caption(null);
await wait(3000); // the ghost-escape climax plays (~2.6 s)
await caption('The fog lifts, the ghost flees to the moon — <b>2 / 6 rooms lit</b>.', 0);
await moveToLocator(page.locator('[aria-label="Rooms lit progress"]'), 1000);
await wait(2400);
for (const btn of await page.getByRole('button', { name: 'Dismiss notification' }).all()) {
  await clickLocator(btn, 700).catch(() => {});
  await wait(300);
}
await wait(500);

// ---------- Scene 8: export to Kiro ----------
mark('export');
await page.keyboard.press('Escape');
await wait(400);
await clickLocator(page.getByRole('button', { name: 'Export to Kiro' }), 900);
ev('whoosh');
await caption('<b>Export to Kiro</b>: the remaining debt becomes a Markdown brief for a cleanup spec.', 0);
await page.waitForSelector('role=dialog');
await wait(2600);
const ta = page.locator('[role=dialog] textarea, [role=dialog] pre').first();
await moveToLocator(ta, 800, 0.5, 0.4);
await caption('Repo text is sanitized and fenced between <b>BEGIN / END FINDINGS</b> — prompt-injection safe.', 0);
await ta.evaluate((el) => {
  const v = el.value ?? el.textContent; const first = v.indexOf('BEGIN FINDINGS'); const second = v.indexOf('BEGIN FINDINGS', first + 1);
  const at = second > 0 ? second : first;
  const lines = v.split(/\r?\n/).length;
  const before = v.slice(0, at).split(/\r?\n/).length - 2;
  const target = Math.min(el.scrollHeight - el.clientHeight, el.scrollHeight * (Math.max(0, before) / lines));
  const t0 = performance.now();
  const step = (now) => { const p = Math.min(1, (now - t0) / 2200); el.scrollTop = target * p; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
});
await wait(3600);
await clickLocator(page.getByRole('button', { name: /^Copy/ }), 800);
await caption('Copy it (or download the .md), paste into Kiro — and the haunting becomes a <b>spec</b>.', 3000);
await page.keyboard.press('Escape');
await wait(600);

// ---------- Scene 9: accessibility ----------
mark('a11y');
await moveTo(W * 0.92, H * 0.9, 600);
await caption('Fully <b>keyboard</b> and <b>screen-reader</b> friendly, and it respects reduced motion.', 0);
const closePanel = page.getByRole('button', { name: 'Close Curse panel' });
if (await closePanel.isVisible().catch(() => false)) { await clickLocator(closePanel, 700); await wait(500); }
await moveTo(W * 0.96, H * 0.6, 500);
await page.getByRole('button', { name: 'Change Repository' }).focus();
await wait(300);
for (let i = 0; i < 8; i++) {
  await page.keyboard.press('Tab');
  await wait(260);
  if (await page.evaluate(() => document.activeElement?.classList.contains('room-window'))) break;
}
await wait(500);
for (let i = 0; i < 3; i++) { ev('key'); await page.keyboard.press('Tab'); await wait(700); }
ev('click');
await page.keyboard.press('Enter');
await wait(1900);
await page.keyboard.press('Escape');
await wait(1300);
await caption(null, 400);

// ---------- Scene 10: end card ----------
mark('end card');
ev('end');
await card(
  `<div class="t" style="font-size:84px">Haunted Debt Manor</div>
   <div class="s">Built with <b style="color:#F5CC6A">Kiro</b> — specs, steering &amp; agent hooks.</div>
   <div class="f">Static · zero API keys · 52 tests · open source</div>
   <div class="f" style="color:#F5CC6A">github.com/HTalha007/HDM</div>`,
  0
);
await wait(5000);
mark('done');

fs.writeFileSync('events.json', JSON.stringify({ duration: (Date.now() - videoT0) / 1000, events }, null, 1));
const video = page.video();
await context.close();
await browser.close();
console.log('RAW', await video.path(), 'LIVE_OK', liveOk);
