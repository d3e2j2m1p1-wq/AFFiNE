// ClassMap Notes class mode test: a teacher and three students on one whiteboard (one connected
// directly, two forced through the relay). Needs the built site (classmap/site) and ClassMap's relay
// running locally (in the ClassMap repo: npx wrangler dev --port 8799 --ip 127.0.0.1).
// usage: node class.mjs [relay ws url]   (serves classmap/site on port 8790)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RELAY = process.argv[2] || 'ws://127.0.0.1:8799';
const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const PORT = 8790;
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
const shot = (p, name) => (SHOTS ? p.screenshot({ path: path.join(SHOTS, name + '.png') }) : null);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const problems = [];
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) {
  const t0 = Date.now();
  for (;;) {
    try { if (await fn()) return true; } catch { /* not yet */ }
    if (Date.now() - t0 > ms) return false;
    await wait(250);
  }
}
async function person(name, { direct = true } = {}) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  await ctx.addInitScript(([relay, direct]) => {
    localStorage.setItem('cm-live-relay', relay);
    localStorage.setItem('cm-lang', 'en');
    if (!direct) localStorage.setItem('cm-live-direct', 'off');
  }, [RELAY, direct]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(60000);
  p.on('pageerror', e => problems.push(`${name}: ${e.message.slice(0, 200)}`));
  return p;
}
const info = p => p.evaluate(() => globalThis.__cmBoard.info());
const live = p => p.evaluate(() => window.__cmLive ?? { s: 'off' });
const closeDialog = async p => {
  if (await p.locator('[data-testid="cm-live-dialog"]').count()) await p.getByRole('button', { name: 'Close', exact: true }).first().click();
  await p.locator('[data-testid="cm-live-dialog"]').waitFor({ state: 'detached' });
};
const openDialog = async p => {
  if (!(await p.locator('[data-testid="cm-live-dialog"]').count())) await p.locator('[data-testid="cm-live-badge"]').click();
  await p.locator('[data-testid="cm-live-dialog"]').waitFor();
};
async function sticky(p, x, y, text) {
  await p.locator('[data-testid="cm-tool-sticky"]').click();
  await p.locator('[data-testid="cm-sticky-Yellow"]').click();
  await p.mouse.click(x, y);
  await p.waitForTimeout(700);
  await p.keyboard.type(text);
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
}
async function joinAs(p, code, name) {
  await p.goto(`${BASE}/notes/#live=${code}`);
  await p.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
  await p.locator('[data-testid="cm-live-code-input"]').waitFor();
  await p.locator('[data-testid="cm-live-name"]').fill(name);
  await p.locator('[data-testid="cm-live-join"]').click();
  return (await p.locator('[data-testid="cm-live-words"]').textContent()).trim();
}

// ── The teacher starts a class board ──
const t = await person('Teacher');
await t.goto(BASE + '/notes/');
await t.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await t.waitForTimeout(3000);
await t.locator('[data-testid="sidebar-new-page-button"]').click();
await t.waitForTimeout(2000);
await t.locator('doc-title [contenteditable], .doc-title-container [contenteditable]').first().click();
await t.keyboard.type('Class ' + Date.now());
await t.locator('[data-testid="switch-edgeless-mode-button"]').click();
await t.waitForTimeout(3000);
await sticky(t, 420, 300, 'Option A');
await sticky(t, 720, 300, 'Option B');
await t.locator('[data-testid="cm-live-button"]').click();
await t.locator('[data-testid="cm-live-mode-class"]').click();
check(await t.locator('[data-testid="cm-live-choose-stickies"]').getAttribute('aria-checked') === 'true', 'a class starts as "Sticky notes and stamps only"');
await t.locator('[data-testid="cm-live-host-name"]').fill('Ms. Ruiz');
await t.locator('[data-testid="cm-live-start"]').click();
const code = (await t.locator('[data-testid="cm-live-code"]').textContent()).replace('-', '').trim();

const kids = [];
for (const [name, direct] of [['Ben', true], ['Cal', false], ['Dee', false]]) {
  const p = await person(name, { direct });
  const words = await joinAs(p, code, name);
  await t.locator('[data-testid="cm-live-request-words"]', { hasText: words }).waitFor();
  await t.locator('[data-testid="cm-live-let-in"]').click();
  check(await until(async () => (await live(p)).s === 'guest'), `${name} is let in${direct ? '' : ' (through the relay)'}`);
  kids.push(p);
}
const [ben, cal, dee] = kids;
check(await until(async () => (await t.locator('[data-testid="cm-live-person-way"]', { hasText: 'Through ClassMap' }).count()) === 2), 'two students are on the relay');
await closeDialog(t);

// ── Students get only the tools they can use ──
check(await until(async () => (await ben.locator('[data-testid="cm-tool-sticky"]').count()) === 1) && (await ben.locator('[data-testid="cm-tool-washi"]').count()) === 0 && (await ben.locator('[data-testid="cm-tool-timer"]').count()) === 0,
  'a student sees sticky notes, stamps and emotes, not washi tape or the timer');

// ── A student's sticky note waits in the shared Waiting frame ──
const f0 = (await info(t)).frames.length;
await sticky(ben, 560, 520, 'Idea from Ben');
check(await until(async () => (await info(t)).frames.some(f => f.title === 'Waiting for approval')), 'a "Waiting for approval" frame appears beside the board');
check(await until(async () => {
  const i = await info(t);
  const wf = i.frames.find(f => f.title === 'Waiting for approval');
  const n = i.notes.find(x => x.text.includes('Idea from Ben'));
  return wf && n && wf.kids.includes(n.id) && JSON.parse(n.xywh)[0] >= JSON.parse(wf.xywh)[0];
}), "the student's note waits inside it");
const benNoteId = (await info(t)).notes.find(x => x.text.includes('Idea from Ben')).id;
// a student on the relay stamps; it waits too
await cal.locator('[data-testid="cm-tool-stamps"]').click();
await cal.locator('[data-testid="cm-stamp-⭐"]').click();
await cal.mouse.click(650, 620);
await cal.keyboard.press('Escape');
check(await until(async () => {
  const i = await info(t);
  const wf = i.frames.find(f => f.title === 'Waiting for approval');
  return wf && i.shapes.some(s => s.text === '⭐' && wf.kids.includes(s.id));
}), "a relay student's stamp waits there too");
// drawing isn't one of the things a class can add
const s0 = (await info(t)).shapes.length;
await ben.locator('.edgeless-pen-button').first().click();
await ben.mouse.move(400, 600);
await ben.mouse.down();
for (let i = 0; i < 12; i++) await ben.mouse.move(400 + i * 12, 600 + (i % 2) * 20, { steps: 2 });
await ben.mouse.up();
await ben.waitForTimeout(1500);
check((await info(ben)).shapes.length === s0 && (await ben.locator('text=You can add things here').count()) > 0, "a student's pen drawing is undone, with a note why");
await openDialog(t);
await shot(t, 'c1-teacher-waiting');
check(await until(async () => (await t.locator('[data-testid="cm-live-approval"]').count()) === 2), 'the teacher sees Ben and Cal waiting');
const waitingBox = JSON.parse((await info(t)).frames.find(f => f.title === 'Waiting for approval').xywh);
await t.locator('[data-testid="cm-live-approve-all"]').click();
check(await until(async () => !(await info(t)).frames.some(f => f.title === 'Waiting for approval') && (await info(t)).frames.length === f0),
  'Approve all: the Waiting frame goes');
check(await until(async () => {
  const n = (await info(dee)).notes.find(x => x.id === benNoteId);
  return n && JSON.parse(n.xywh)[0] + JSON.parse(n.xywh)[2] < waitingBox[0];
}), "…and Ben's note goes back where he put it (out of the Waiting area), on every screen");

// ── The teacher's drawing reaches both relay students (one broadcast) ──
await closeDialog(t);
const ts = (await info(t)).shapes.length;
await t.locator('[data-testid="cm-tool-stamps"]').click();
await t.locator('[data-testid="cm-stamp-💡"]').click();
await t.mouse.click(900, 500);
await t.keyboard.press('Escape');
check(await until(async () => (await info(cal)).shapes.length === ts + 1 && (await info(dee)).shapes.length === ts + 1), "the teacher's stamp reaches both relay students");

// ── Lock the board ──
await openDialog(t);
await t.locator('[data-testid="cm-live-lock"]').check();
check(await until(async () => (await ben.locator('[data-testid="cm-live-locked"]').count()) === 1), 'locked: students see "locked the board"');
check(await until(async () => (await ben.locator('[data-testid="cm-tool-sticky"]').count()) === 0 && (await ben.locator('[data-testid="cm-tool-emotes"]').count()) === 1), '…and only emotes are left in their panel');
await t.locator('[data-testid="cm-live-lock"]').uncheck();
check(await until(async () => (await ben.locator('[data-testid="cm-live-locked"]').count()) === 0), 'unlocked again');

// ── Follow me ──
await t.locator('[data-testid="cm-live-follow"]').check();
await closeDialog(t);
check(await until(async () => (await dee.locator('[data-testid="cm-live-following"]').count()) === 1), 'students see "following" with Stop following');
await t.evaluate(() => globalThis.__cmBoard.setView(3000, 2000, 0.8));
check(await until(async () => {
  const v = await dee.evaluate(() => globalThis.__cmBoard.view());
  return Math.abs(v.x - 3000) < 60 && Math.abs(v.y - 2000) < 60;
}), "a student's screen follows the teacher's view (through the relay)");
await dee.locator('[data-testid="cm-live-stop-following"]').click();
await t.evaluate(() => globalThis.__cmBoard.setView(0, 0, 1));
await t.waitForTimeout(2000);
const dv = await dee.evaluate(() => globalThis.__cmBoard.view());
check(Math.abs(dv.x - 3000) < 60, 'after Stop following, it stays put');
check(await until(async () => {
  const v = await ben.evaluate(() => globalThis.__cmBoard.view());
  return Math.abs(v.x) < 60 && Math.abs(v.y) < 60;
}), 'the others still follow');
await openDialog(t);
await t.locator('[data-testid="cm-live-follow"]').uncheck();
check(await until(async () => (await ben.locator('[data-testid="cm-live-following"]').count()) === 0), 'Follow me off: the note goes');

// ── Dot vote: hidden until Show ──
const ids = (await info(t)).notes;
const a = ids.find(n => n.text === 'Option A').id;
const bb = ids.find(n => n.text === 'Option B').id;
await t.locator('[data-testid="cm-live-dots"]').selectOption('2');
await t.locator('[data-testid="cm-live-start-vote"]').click();
check(await until(async () => (await cal.locator('[data-testid="cm-vote-hint"]').count()) === 1), 'students see the vote and how many dots they have');
const tap = async (p, id) => {
  const c = await p.evaluate(id => globalThis.__cmBoard.noteCenter(id), id);
  await p.mouse.click(c[0], c[1]);
};
{
  // everyone looks at the two options
  const box = n => JSON.parse(ids.find(x => x.id === n).xywh);
  const [ax, ay] = box(a);
  const [bx, by, bw] = box(bb);
  for (const p of [ben, cal, dee]) await p.evaluate(([x, y]) => globalThis.__cmBoard.setView(x, y, 1), [(ax + bx + bw) / 2, (ay + by) / 2 + 40]);
}
await ben.waitForTimeout(500);
await tap(ben, a);
await tap(ben, bb);
await tap(cal, a);
await tap(dee, a);
await tap(dee, bb);
await tap(dee, bb); // tapping again takes the dot back
check(await until(async () => (await ben.locator('[data-testid="cm-my-dot"]').count()) === 2), 'a student sees their own dots');
check((await info(t)).shapes.length === ts + 1, 'nothing about the vote is on the board yet (hidden)');
check(await until(async () => (await t.locator('[data-testid="cm-live-vote-status"]').textContent()).includes('3 of 4')), 'the teacher sees "3 of 4 have voted"');
await shot(ben, 'c2-student-voting');
await t.locator('[data-testid="cm-live-show-votes"]').click();
check(await until(async () => {
  const sh = (await info(dee)).shapes;
  return sh.some(s => s.text === '3' && s.shapeType === 'ellipse') && sh.some(s => s.text === '1' && s.shapeType === 'ellipse');
}), 'Show results: Option A gets 3, Option B gets 1, on every screen');
check(await until(async () => (await cal.locator('[data-testid="cm-vote-hint"]').count()) === 0), 'the vote ends for students');
await closeDialog(t);
await t.waitForTimeout(1200);
await shot(t, 'c3-results');
await openDialog(t);
await t.locator('[data-testid="cm-live-clear-votes"]').click();
check(await until(async () => (await info(ben)).shapes.length === ts + 1), 'Clear the results takes the dots off');

// ── A clickable lesson played with Follow me: following students watch the same frames ──
const L1 = await t.evaluate(() => globalThis.__cmBoard.addFrame('Lesson start', 5000, 0, 600, 400));
const L2 = await t.evaluate(() => globalThis.__cmBoard.addFrame('Lesson end', 5800, 0, 600, 400));
await t.evaluate(([a, b]) => globalThis.__cmBoard.addSpot(a, b, 40, 40, 200, 100, 'Next'), [L1, L2]);
await openDialog(t);
await t.locator('[data-testid="cm-live-follow"]').check();
await closeDialog(t);
await t.evaluate(id => globalThis.__cmBoard.select([id]), L1);
await t.locator('[data-testid="cm-tool-lesson"]').click();
await t.locator('[data-testid="cm-lesson-play"]').click();
const near = async (p, x, y) => { const v = await p.evaluate(() => globalThis.__cmBoard.view()); return Math.abs(v.x - x) < 80 && Math.abs(v.y - y) < 80; };
check(await until(async () => (await ben.locator('[data-testid="cm-play-watch"]').count()) === 1 && (await near(ben, 5300, 200))), "a following student watches the teacher's lesson, on the same frame");
check(await until(async () => (await cal.locator('[data-testid="cm-play-watch"]').count()) === 1), '…through the relay too');
await shot(ben, 'c4-watching');
await t.locator('[data-testid="cm-play"]').getByRole('button', { name: 'Next' }).click();
check(await until(async () => near(ben, 6100, 200)), 'when the teacher taps on, the students move to the next frame');
await t.locator('[data-testid="cm-play-exit"]').click();
check(await until(async () => (await ben.locator('[data-testid="cm-play-watch"]').count()) === 0), 'when the teacher stops, so does watching');
await openDialog(t);
await t.locator('[data-testid="cm-live-follow"]').uncheck();
await closeDialog(t);

// ── Idle cursors fade ──
await closeDialog(t);
for (let i = 0; i < 8; i++) { await t.mouse.move(500 + i * 10, 400); await t.waitForTimeout(50); }
check(await until(async () => (await ben.locator('.remote-cursor[data-cm-idle=""]').count()) > 0, 5000), "the teacher's cursor shows while moving");
check(await until(async () => (await ben.locator('.remote-cursor[data-cm-idle="1"]').count()) > 0, 9000), '…and fades after a few seconds still');

check(problems.length === 0, 'no crashes' + (problems.length ? '\n  ' + [...new Set(problems)].slice(0, 10).join('\n  ') : ''));
await b.close();
server.close();
process.exit(failed ? 1 : 0);
