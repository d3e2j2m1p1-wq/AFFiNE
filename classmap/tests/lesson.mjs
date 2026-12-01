// ClassMap Notes clickable lesson test: tap spots, answer locks, Play with Back and Exit.
// Needs the built site in classmap/site. usage: node lesson.mjs   (serves classmap/site on port 8791)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const PORT = 8791;
const BASE = `http://localhost:${PORT}`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, BASE).pathname);
  let f = path.join(SITE, u);
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(SITE, 'notes', 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT);

const SHOTS = process.env.SHOTS;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
await ctx.addInitScript(() => localStorage.setItem('cm-lang', 'en'));
const p = await ctx.newPage();
p.setDefaultTimeout(60000);
const problems = [];
p.on('pageerror', e => problems.push(e.message.slice(0, 200)));
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };
const shot = name => (SHOTS ? p.screenshot({ path: path.join(SHOTS, name + '.png') }) : null);
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 10000) {
  const t0 = Date.now();
  for (;;) {
    try { if (await fn()) return true; } catch { /* not yet */ }
    if (Date.now() - t0 > ms) return false;
    await wait(200);
  }
}
const hook = (fn, ...args) => p.evaluate(([fn, args]) => globalThis.__cmBoard[fn](...args), [fn, args]);
const playTitle = () => p.evaluate(() => window.__cmPlay?.title ?? null);

await p.goto(BASE + '/notes/');
await p.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await p.waitForTimeout(3000);
await p.locator('[data-testid="sidebar-new-page-button"]').click();
await p.waitForTimeout(2000);
await p.locator('doc-title [contenteditable], .doc-title-container [contenteditable]').first().click();
await p.keyboard.type('Lesson ' + Date.now());
await p.locator('[data-testid="switch-edgeless-mode-button"]').click();
await p.waitForTimeout(3000);

// ── A lesson needs frames ──
await p.locator('[data-testid="cm-tool-lesson"]').click();
await p.locator('[data-testid="cm-lesson-play"]').click();
check(await until(async () => (await p.locator('text=A lesson needs at least two frames').count()) > 0, 4000), 'with no frames, Play says a lesson needs two');
const start = await hook('addFrame', 'Start', 2000, 0, 600, 400);
await hook('addFrame', 'Right', 2800, 0, 600, 400);
const again = await hook('addFrame', 'Again', 2000, 600, 600, 400);
await hook('setView', 2700, 500, 0.6);
await p.waitForTimeout(500);

// ── Drawing tap spots ──
async function drawSpot(x, y, w, h) {
  await p.locator('[data-testid="cm-tool-lesson"]').click();
  await p.locator('[data-testid="cm-lesson-add"]').click();
  const s = await hook('screenBox', x, y, w, h);
  await p.mouse.move(s.left, s.top);
  await p.mouse.down();
  await p.mouse.move(s.left + s.width / 2, s.top + s.height / 2, { steps: 4 });
  await p.mouse.move(s.left + s.width, s.top + s.height, { steps: 4 });
  await p.mouse.up();
}
await drawSpot(2040, 60, 200, 100);
check(await until(async () => (await p.locator('[data-testid="cm-spot-editor"]').count()) === 1), 'dragging a box inside a frame opens the spot editor');
await p.locator('[data-testid="cm-spot-to"]').selectOption({ label: 'Right' });
await p.locator('[data-testid="cm-spot-answer"]').fill('Paris | paris france');
await p.locator('[data-testid="cm-spot-label"]').fill('Capital?');
await p.locator('[data-testid="cm-spot-save"]').click();
await drawSpot(2300, 60, 200, 100);
await p.locator('[data-testid="cm-spot-to"]').selectOption({ label: 'Again' });
await p.locator('[data-testid="cm-spot-save"]').click();
await drawSpot(2040, 700, 200, 100);
await p.locator('[data-testid="cm-spot-to"]').selectOption({ label: 'Start' });
await p.locator('[data-testid="cm-spot-save"]').click();
const spots = await hook('spots');
check(Object.keys(spots).length === 3, '3 tap spots saved in the page');
const locked = Object.values(spots).find(s => s.label === 'Capital?');
check(locked && locked.lock.length === 2 && !JSON.stringify(spots).toLowerCase().includes('paris'), 'the locked one keeps 2 answers, as fingerprints only (the answer itself is not in the page)');
check(await until(async () => (await p.locator('[data-testid="cm-spot-chip"]').count()) === 3), 'the spots show on the board, dashed, with where they go');
check((await p.locator('[data-testid="cm-spot-chip"]', { hasText: 'Capital? → Right 🔒' }).count()) === 1, '…and a lock on the locked one');
await shot('l1-spots');

// a spot drawn outside every frame
await drawSpot(2650, 640, 100, 80); // between the frames
check(await until(async () => (await p.locator('text=Draw the tap spot inside a frame').count()) > 0, 4000), 'a spot outside the frames: "Draw the tap spot inside a frame"');
await p.keyboard.press('Escape');

// ── Spots move with their frame ──
const chip = p.locator('[data-testid="cm-spot-chip"]', { hasText: 'Capital?' });
const before = await chip.boundingBox();
await hook('update', start, { xywh: '[2000,-100,600,400]' });
check(await until(async () => Math.abs((await chip.boundingBox()).y - (before.y - 100 * 0.6)) < 4), 'moving a frame moves its spots');
await hook('update', start, { xywh: '[2000,0,600,400]' });

// ── Play ──
// nothing selected: Play starts at the first frame
await p.mouse.click(1000, 120); // an empty spot of the board
await hook('select', []);
await until(async () => (await hook('selected')).length === 0, 3000);
await p.waitForTimeout(300);
await p.locator('[data-testid="cm-tool-lesson"]').click();
await p.locator('[data-testid="cm-lesson-play"]').click();
check(await until(async () => (await playTitle()) === 'Start'), 'Play starts at the first frame' + ' (' + (await playTitle()) + ')');
check(await until(async () => p.evaluate(() => {
  const r = document.querySelector('affine-edgeless-root').getBoundingClientRect();
  // what's on top where the sidebar and the header were: the lesson, over the whiteboard
  const under = [document.elementsFromPoint(120, 400), document.elementsFromPoint(700, 24)].map(l => l[1]);
  return r.x === 0 && r.y === 0 && r.width === innerWidth && r.height === innerHeight && under.every(el => el && el.closest('affine-edgeless-root'));
})), 'the whiteboard fills the whole screen (no sidebar or header)');
check(await p.locator('[data-testid="cm-spot-chip"]').count() === 0, 'tap spots are invisible while playing');
check(await until(async () => {
  const b = await p.locator('[data-testid="cm-play-spot"]').first().boundingBox();
  const v = await hook('view');
  return b && Math.abs(v.x - 2300) < 20 && Math.abs(v.y - 200) < 20; // the frame is in the middle of the screen
}), 'the frame is centred on the screen');
check(await p.locator('[data-testid="cm-play-back"]').isDisabled(), 'Back waits until there is somewhere to go back to');
await shot('l2-play');
await p.locator('[data-testid="cm-play"]').getByRole('button', { name: 'Again' }).click();
check(await until(async () => (await playTitle()) === 'Again'), 'tapping a spot goes to its frame');
await p.locator('[data-testid="cm-play-back"]').click();
check(await until(async () => (await playTitle()) === 'Start'), 'Back goes back');
await p.locator('[data-testid="cm-play"]').getByRole('button', { name: 'Capital?' }).click();
check(await until(async () => (await p.locator('[data-testid="cm-play-answer"]').count()) === 1), 'a locked spot asks for the answer');
await p.locator('[data-testid="cm-play-answer-input"]').fill('London');
await p.keyboard.press('Enter');
check(await until(async () => (await p.locator('[data-testid="cm-play-wrong"]').count()) === 1) && (await playTitle()) === 'Start', 'a wrong answer: "Not yet", and it stays');
await shot('l3-answer');
await p.locator('[data-testid="cm-play-answer-input"]').fill('  PARIS ');
await p.locator('[data-testid="cm-play-check"]').click();
check(await until(async () => (await playTitle()) === 'Right'), 'the right answer (any capitals, extra spaces) opens it');
await p.locator('[data-testid="cm-play-back"]').click();
await p.locator('[data-testid="cm-play"]').getByRole('button', { name: 'Capital?' }).click();
await p.locator('[data-testid="cm-play-answer-input"]').fill('Paris, France'.replace(',', ''));
await p.keyboard.press('Enter');
check(await until(async () => (await playTitle()) === 'Right'), 'the second accepted answer works too');
await p.keyboard.press('Escape');
check(await until(async () => (await p.locator('[data-testid="cm-play"]').count()) === 0), 'Esc stops playing');
check(await until(async () => p.evaluate(() => {
  const r = document.querySelector('affine-edgeless-root').getBoundingClientRect();
  return r.x > 100 && r.y > 20;
})), '…and the whiteboard goes back in its place');

// Play from a selected frame
await hook('select', [again]);
await p.locator('[data-testid="cm-tool-lesson"]').click();
await p.locator('[data-testid="cm-lesson-play"]').click();
check(await until(async () => (await playTitle()) === 'Again'), 'with a frame selected, Play starts there');
await p.locator('[data-testid="cm-play-exit"]').click();

// ── Editing and deleting a spot ──
await p.locator('[data-testid="cm-spot-chip"]', { hasText: '→ Start' }).click();
await p.locator('[data-testid="cm-spot-delete"]').click();
check(await until(async () => Object.keys(await hook('spots')).length === 2), 'a spot can be deleted');
await p.locator('[data-testid="cm-spot-chip"]', { hasText: 'Capital?' }).click();
check(await until(async () => (await p.locator('text=Keep the current answer').count()) === 1, 5000), 'editing a locked spot keeps its answer unless you change it');
await p.locator('[data-testid="cm-spot-label"]').fill('Capital of France?');
await p.locator('[data-testid="cm-spot-save"]').click();
check(await until(async () => Object.values(await hook('spots')).some(s => s.label === 'Capital of France?' && s.lock?.length === 2)), '…and saves the new label with the same lock');

check(problems.length === 0, 'no crashes' + (problems.length ? '\n  ' + [...new Set(problems)].slice(0, 8).join('\n  ') : ''));
await b.close();
server.close();
process.exit(failed ? 1 : 0);
