// ClassMap Notes Class tools test (the panel on the whiteboard).
// Needs the built site in classmap/site. usage: node tools.mjs
// Serves classmap/site itself on port 8789. A class of 10 is put in this browser's storage first,
// the way ClassMap's seating charts keep it, for the name picker and the group maker.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const PORT = 8789;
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
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US', hasTouch: true });
const CLASS = { id: 'c1', name: 'Period 2', students: ['Mia Ruiz', 'Leo Park', 'Ava Chen', 'Noah Diaz', 'Mia Lopez', 'Zoe Kim', 'Eli Shah', 'Ivy Moss', 'Sam Ortiz', 'Ana Vega'].map((name, i) => ({ id: 's' + i, name })) };
await ctx.addInitScript(cls => {
  localStorage.setItem('cm-lang', 'en');
  localStorage.setItem('classmap_data', JSON.stringify({ classes: [cls], charts: [] }));
  const d = new Date(), p = n => String(n).padStart(2, '0');
  localStorage.setItem('cm-att-c1', JSON.stringify({ [`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`]: { absent: ['s9'] } }));
}, CLASS);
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
const info = () => p.evaluate(() => globalThis.__cmBoard.info());

await p.goto(BASE + '/notes/');
await p.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await p.waitForTimeout(3000);
await p.locator('[data-testid="sidebar-new-page-button"]').click();
await p.waitForTimeout(2000);
await p.locator('doc-title [contenteditable], .doc-title-container [contenteditable]').first().click();
await p.keyboard.type('Tools ' + Date.now());
check(await p.locator('[data-testid="cm-board-tools"]').count() === 0, 'no class tools in page mode');
await p.locator('[data-testid="switch-edgeless-mode-button"]').click();
check(await until(async () => (await p.locator('[data-testid="cm-board-tools"]').count()) === 1), 'class tools appear on the whiteboard');
const base = await info();

// ── Sticky note: pick a color, tap the board, type; it grows with its text ──
await p.locator('[data-testid="cm-tool-sticky"]').click();
await p.locator('[data-testid="cm-sticky-Yellow"]').click();
check(await p.locator('[data-testid="cm-board-hint"]').count() === 1, 'a hint says to tap the board');
await p.mouse.click(520, 380);
check(await until(async () => (await info()).notes.length === base.notes.length + 1), 'a tap puts a sticky note there');
check((await p.locator('[data-testid="cm-board-hint"]').count()) === 0, '…and placing stops');
await p.waitForTimeout(600);
await p.keyboard.type('Exit ticket');
for (let i = 0; i < 4; i++) { await p.keyboard.press('Enter'); await p.keyboard.type('line ' + i); }
check(await until(async () => (await info()).notes.some(n => n.text.includes('Exit ticket') && n.text.includes('line 3'))), 'you can type in it straight away');
await p.keyboard.press('Escape');
await p.keyboard.press('Escape');
const sticky = (await info()).notes.find(n => n.text.includes('Exit ticket'));
check(sticky && JSON.parse(sticky.xywh)[3] > 120, `it grows with its text (height ${sticky && JSON.parse(sticky.xywh)[3]})`);

// ── Stamps: stays on until you stop; initials in a circle ──
await p.locator('[data-testid="cm-tool-stamps"]').click();
await p.locator('[data-testid="cm-stamp-⭐"]').click();
await p.mouse.click(760, 260);
await p.mouse.click(820, 300);
check(await until(async () => (await info()).shapes.filter(s => s.text === '⭐').length === 2), 'two taps, two star stamps');
await p.keyboard.press('Escape');
check((await p.locator('[data-testid="cm-board-hint"]').count()) === 0, 'Esc stops stamping');
await p.locator('[data-testid="cm-tool-stamps"]').click();
await p.locator('[data-testid="cm-stamp-initials-input"]').fill('md');
await p.locator('[data-testid="cm-stamp-initials"]').click();
await p.touchscreen.tap(880, 240); // with a finger
check(await until(async () => (await info()).shapes.some(s => s.text === 'MD' && s.shapeType === 'ellipse')), 'an initials stamp, placed with a finger tap');
await p.locator('[data-testid="cm-board-hint"] button').click();

// ── Undo covers it ──
const shapesBefore = (await info()).shapes.length;
await p.evaluate(() => globalThis.__cmBoard.undo());
check(await until(async () => (await info()).shapes.length === shapesBefore - 1), 'Undo takes back the last stamp, one step');

// ── Emote: floats up on the screen, not saved ──
await p.locator('[data-testid="cm-tool-emotes"]').click();
await p.locator('[data-testid="cm-emote-🎉"]').click();
await p.mouse.click(640, 300);
check(await until(async () => (await p.locator('[data-testid="cm-emote"]').count()) > 0, 3000), 'an emote appears where you tapped');
await shot('t1-emote-stamps');
check(await until(async () => (await p.locator('[data-testid="cm-emote"]').count()) === 0, 5000), '…and fades away');
check((await info()).shapes.length === shapesBefore - 1 && (await info()).notes.length === base.notes.length + 1, "emotes don't add anything to the board");
await p.keyboard.press('Escape');

// ── Washi tape: drag a strip ──
await p.locator('[data-testid="cm-tool-washi"]').click();
await p.locator('[data-testid="cm-washi-F9A8D4"]').click();
await p.mouse.move(380, 560);
await p.mouse.down();
await p.mouse.move(500, 590, { steps: 5 });
await p.mouse.move(620, 620, { steps: 5 });
await p.mouse.up();
check(await until(async () => (await info()).shapes.some(s => s.fill === '#F9A8D4B3' && Math.abs(s.rotate - 14) < 3)), 'a drag sticks a see-through strip at that angle');
await p.keyboard.press('Escape');

// ── Timer: on the board, counts down, rings ──
await p.locator('[data-testid="cm-tool-timer"]').click();
check(await until(async () => (await p.locator('[data-testid="cm-board-timer"]').count()) === 1), 'the timer shows on the board');
await p.locator('[data-testid="cm-timer-1"]').click();
check((await p.locator('[data-testid="cm-timer-left"]').textContent()) === '1:00', '1 minute: 1:00');
await p.locator('[data-testid="cm-timer-start"]').click();
await p.waitForTimeout(2300);
const running = await p.locator('[data-testid="cm-timer-left"]').textContent();
check(running === '0:58' || running === '0:57', `it counts down (${running})`);
await p.locator('[data-testid="cm-timer-pause"]').click();
await p.waitForTimeout(1200);
check((await p.locator('[data-testid="cm-timer-left"]').textContent()) === running, 'Pause holds it');
check(typeof (await info()).timer.left === 'number', 'the timer is kept in the page (so a live board shares it)');
await p.evaluate(() => globalThis.__cmBoard.timerEndsIn(800));
check(await until(async () => (await p.locator('[data-testid="cm-timer-left"]').textContent()) === "Time's up!", 4000), "it says Time's up! at zero");
await shot('t2-timer');
await p.locator('[data-testid="cm-timer-reset"]').click();
check((await p.locator('[data-testid="cm-timer-left"]').textContent()) === '1:00', 'Reset goes back to 1:00');

// ── A table pasted from a spreadsheet: a sticky note per cell ──
await p.mouse.click(1000, 650); // the board, not a note
const notesBefore = (await info()).notes.length;
await p.evaluate(() => {
  const dt = new DataTransfer();
  dt.setData('text/plain', 'Claim\tEvidence\nWater expands\tIce floats\n');
  document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
});
check(await until(async () => (await info()).notes.length === notesBefore + 4), 'pasting a 2×2 table makes 4 sticky notes');
check((await info()).notes.some(n => n.text === 'Ice floats'), '…with the cells in them');

// ── Pick a name (the absent student is never picked) ──
await p.locator('[data-testid="cm-tool-picker"]').click();
check(await until(async () => (await p.locator('[data-testid="cm-class-select"]').count()) === 1), 'the name picker shows the seating chart classes');
check((await p.locator('[data-testid="cm-picker"]').textContent()).includes('1 absent today'), 'it knows who is absent today');
const names = [];
for (let i = 0; i < 9; i++) {
  await p.locator('[data-testid="cm-pick"]').click();
  await p.waitForTimeout(1100);
  names.push((await p.locator('[data-testid="cm-picked"]').textContent()).trim());
}
check(await p.locator('[data-testid="cm-no-repeat"]').isVisible() && await p.locator('[data-testid="cm-no-repeat"]').isChecked(), '"Don\'t repeat names" shows, ticked');
check(new Set(names).size === 9 && !names.includes('Ana'), `9 picks, 9 different names, never the absent one (${names.join(', ')})`);
check(names.includes('Mia R.') && names.includes('Mia L.'), 'two Mias are told apart');
check(await p.locator('[data-testid="cm-pick"]').isDisabled(), 'with everyone picked, Pick waits for Start over');
await shot('t3-picker');
await p.keyboard.press('Escape');

// ── Make groups, put them on the board ──
await p.locator('[data-testid="cm-tool-groups"]').click();
await p.locator('[data-testid="cm-group-size"]').selectOption('4');
await p.locator('[data-testid="cm-make-groups"]').click();
const groupText = await p.locator('[data-testid="cm-group-list"]').textContent();
check(/Group 1.*Group 2.*Group 3/.test(groupText) && !groupText.includes('Group 4'), '9 students in groups of 4 → 3 groups');
await shot('t4-groups');
const before = await info();
await p.locator('[data-testid="cm-groups-to-board"]').click();
check(await until(async () => (await info()).frames.length === before.frames.length + 3 && (await info()).notes.length === before.notes.length + 9),
  'Put on the board: a frame per group, a sticky note per name');
{
  const after = await info();
  const box = s => JSON.parse(s);
  const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  const newFrames = after.frames.filter(f => !before.frames.some(o => o.id === f.id)).map(f => box(f.xywh));
  check(newFrames.every(f => before.notes.every(n => !hit(f, box(n.xywh)))), "…in free space, not on top of what's there");
}

// ── Tidy up a frame: a grid, then a column per color ──
const g1 = (await info()).frames.find(f => f.title === 'Group 1');
const fb = JSON.parse(g1.xywh);
const kids = (await info()).notes.filter(n => g1.kids.includes(n.id));
// scatter the notes inside the frame, then widen it
await p.evaluate(([kids, fb]) => {
  kids.forEach((n, i) => globalThis.__cmBoard.update(n.id, { xywh: `[${fb[0] + 40 + (i % 2) * 300 + i * 7},${fb[1] + 40 + i * 33},220,92]` }));
}, [kids, fb]);
await p.evaluate(([id, fb]) => globalThis.__cmBoard.update(id, { xywh: `[${fb[0]},${fb[1]},${fb[2] + 400},${fb[3]}]` }), [g1.id, fb]);
await p.evaluate(id => globalThis.__cmBoard.select([id]), g1.id);
await p.locator('[data-testid="cm-tool-tidy"]').click();
await p.locator('[data-testid="cm-tidy-grid"]').click();
const tidied = (await info()).notes.filter(n => g1.kids.includes(n.id)).map(n => JSON.parse(n.xywh));
const xs = new Set(tidied.map(r => r[0]));
const ys = new Set(tidied.map(r => r[1]));
check(await until(async () => (await p.locator(`text=${kids.length} notes tidied up`).count()) > 0, 4000), `Tidy up moves only that frame's ${kids.length} notes`);
check(tidied.length >= 3 && xs.size * ys.size >= tidied.length && xs.size <= 3 && ys.size <= 3, `Tidy up lines them up in a grid (${xs.size} columns × ${ys.size} rows)`);
const blue = (await info()).notes.find(n => n.text === 'Ice floats').bg;
const two = kids.slice(0, 2).map(n => n.id);
await p.evaluate(([ids, bg]) => ids.forEach(id => globalThis.__cmBoard.update(id, { background: JSON.parse(bg) })), [two, JSON.stringify({ normal: '#84CFFF' })]);
await p.evaluate(id => globalThis.__cmBoard.select([id]), g1.id);
await p.locator('[data-testid="cm-tool-tidy"]').click();
await p.locator('[data-testid="cm-tidy-color"]').click();
const byColor = (await info()).notes.filter(n => g1.kids.includes(n.id));
const colX = c => new Set(byColor.filter(n => n.bg === c).map(n => JSON.parse(n.xywh)[0]));
const bgs = [...new Set(byColor.map(n => n.bg))];
check(bgs.length === 2 && bgs.every(c => colX(c).size === 1) && [...colX(bgs[0])][0] !== [...colX(bgs[1])][0], 'A column per color puts each color in its own column');
void blue;
await shot('t5-board');

check(problems.length === 0, 'no crashes' + (problems.length ? '\n  ' + [...new Set(problems)].slice(0, 8).join('\n  ') : ''));
await b.close();
server.close();
process.exit(failed ? 1 : 0);
