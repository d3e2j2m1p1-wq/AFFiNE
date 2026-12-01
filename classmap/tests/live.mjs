// ClassMap Notes live board test: a host and two guests on one whiteboard.
// Needs the built site (classmap/site, from prepare-notes.mjs) and ClassMap's relay running locally
// (in the ClassMap repo: npx wrangler dev --port 8799 --ip 127.0.0.1).
// usage: node live.mjs [relay ws url]   (default ws://127.0.0.1:8799)
// Serves classmap/site itself on port 8788 (without the CSP, so the page may reach the local relay).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RELAY = process.argv[2] || 'ws://127.0.0.1:8799';
const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const PORT = 8788;
const BASE = `http://localhost:${PORT}`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, BASE).pathname);
  let f = path.join(SITE, u);
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(SITE, 'notes', 'index.html'); // single-page app
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT);

const SHOTS = process.env.SHOTS; // a folder: save pictures of the screens along the way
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
const board = p => p.evaluate(() => globalThis.__cmLiveBoard?.() ?? null);
const live = p => p.evaluate(() => window.__cmLive ?? { s: 'off' });
async function stroke(p, x, y) {
  await p.keyboard.press('Escape');
  await p.locator('.edgeless-pen-button').first().click(); // the pen, from the toolbar
  await p.mouse.move(x, y);
  await p.mouse.down();
  for (let i = 0; i < 15; i++) await p.mouse.move(x + i * 10, y + Math.sin(i / 3) * 40, { steps: 2 });
  await p.mouse.up();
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

// ── The host opens a page on the whiteboard and starts a live board ──
const ana = await person('Ana');
await ana.goto(BASE + '/notes/');
await ana.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await ana.waitForTimeout(3000);
const word = 'Live' + Date.now();
await ana.locator('[data-testid="sidebar-new-page-button"]').click();
await ana.waitForTimeout(2000);
await ana.locator('doc-title [contenteditable], .doc-title-container [contenteditable]').first().click();
await ana.keyboard.type(word);
await ana.locator('[data-testid="switch-edgeless-mode-button"]').click();
await ana.waitForTimeout(3000);
await stroke(ana, 400, 300);
await ana.locator('[data-testid="cm-live-button"]').click();
await ana.locator('[data-testid="cm-live-host-name"]').fill('Ana');
await ana.locator('[data-testid="cm-live-start"]').click();
const code = (await ana.locator('[data-testid="cm-live-code"]').textContent()).replace('-', '').trim();
check(/^[2-9A-Z]{6}$/.test(code), 'the host gets a 6-character code (and a QR code)');
check(await ana.locator('[data-testid="cm-live-dialog"] svg').count() > 0, 'the QR code is shown');

// ── A guest joins with the link; both screens show the same check words; the host lets them in ──
const ben = await person('Ben');
const benWords = await joinAs(ben, code, 'Ben');
const anaWords = (await ana.locator('[data-testid="cm-live-request-words"]').textContent()).trim();
await shot(ana, '1-host-request');
await shot(ben, '2-guest-waiting');
check(benWords && benWords === anaWords, `both screens show the same check words ("${benWords}")`);
await ana.locator('[data-testid="cm-live-let-in"]').click();
check(await until(async () => (await live(ben)).s === 'guest'), 'the guest is let in');
check(await until(async () => (await ben.locator(`text=${word}`).count()) > 0), "the guest's screen opens the host's page");
check(await until(async () => {
  const [a, g] = [await board(ana), await board(ben)];
  return a && g && a.blocks === g.blocks && a.surface === g.surface && a.surface > 0;
}), 'the guest has the whole page, drawing included');

// ── Changes go both ways, live ──
const closeDialog = async p => {
  if (await p.locator('[data-testid="cm-live-dialog"]').count()) await p.getByRole('button', { name: 'Close', exact: true }).first().click();
  await p.locator('[data-testid="cm-live-dialog"]').waitFor({ state: 'detached' });
};
await closeDialog(ana);
const before = (await board(ana)).surface;
await stroke(ana, 500, 450);
check(await until(async () => (await board(ben)).surface === before + 1), "the host's new drawing appears on the guest's board");
await ben.waitForTimeout(1500);
await stroke(ben, 300, 550);
check(await until(async () => (await board(ana)).surface === before + 2), "the guest's drawing appears on the host's board");

// ── A picture added on the host reaches the guest (pictures travel separately from the page) ──
await ana.evaluate(async () => {
  const c = document.createElement('canvas');
  c.width = c.height = 60;
  const x = c.getContext('2d');
  x.fillStyle = '#F25F6B';
  x.fillRect(0, 0, 60, 60);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const dt = new DataTransfer();
  dt.items.add(new File([blob], 'dot.png', { type: 'image/png' }));
  const target = document.querySelector('affine-edgeless-root');
  for (const type of ['dragenter', 'dragover', 'drop'])
    target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: 800, clientY: 450 }));
});
check(await until(async () => (await board(ana)).images === 1), 'a picture dropped on the host board is added');
check(await until(async () => (await board(ben)).images === 1), "the picture's place appears on the guest's board");
check(await until(async () => ben.evaluate(() =>
  [...document.querySelectorAll('affine-edgeless-image img, affine-image img')].some(i => i.complete && i.naturalWidth > 0)), 20000),
  "the picture itself shows on the guest's board");
await shot(ben, '5-guest-picture');

// ── Named cursors ──
for (let i = 0; i < 10; i++) { await ana.mouse.move(600 + i * 8, 300 + i * 5); await ana.waitForTimeout(60); }
check(await until(async () => (await ben.locator('.remote-username', { hasText: 'Ana' }).count()) > 0), "the guest sees the host's cursor, named");
await shot(ben, '3-guest-board');
for (let i = 0; i < 10; i++) { await ben.mouse.move(650 + i * 8, 350 + i * 5); await ben.waitForTimeout(60); }
check(await until(async () => (await ana.locator('.remote-username', { hasText: 'Ben' }).count()) > 0), "the host sees the guest's cursor, named");

await ana.locator('[data-testid="cm-live-badge"]').click();
const way = (await ana.locator('[data-testid="cm-live-person-way"]').first().textContent()).trim();
console.log(`  (Ben is connected: ${way})`);
await shot(ana, '4-host-people');
check(['Direct', 'Through ClassMap'].includes(way), 'the host sees how each person is connected');

// ── Class tools on a live board: the timer and emotes show on the guest's screen too ──
await closeDialog(ana);
await ana.locator('[data-testid="cm-tool-timer"]').click();
await ana.locator('[data-testid="cm-timer-3"]').click();
await ana.locator('[data-testid="cm-timer-start"]').click();
check(await until(async () => /^2:5\d$/.test((await ben.locator('[data-testid="cm-timer-left"]').textContent()) || '')), "the host's timer shows and runs on the guest's board");
await ana.locator('[data-testid="cm-timer-pause"]').click();
await ana.locator('[data-testid="cm-board-timer"]').getByRole('button', { name: 'Close' }).click();
check(await until(async () => (await ben.locator('[data-testid="cm-board-timer"]').count()) === 0), "closing the timer closes it for the guest too");
await ana.locator('[data-testid="cm-tool-emotes"]').click();
await ana.locator('[data-testid="cm-emote-👏"]').click();
await ana.mouse.click(700, 420);
check(await until(async () => (await ben.locator('[data-testid="cm-emote"]').count()) > 0, 5000), "the host's emote floats up on the guest's screen");
await ana.keyboard.press('Escape');
await ana.locator('[data-testid="cm-live-badge"]').click();

// ── A second guest whose network blocks direct connections: everything goes through the relay ──
const cal = await person('Cal', { direct: false });
const calWords = await joinAs(cal, code, 'Cal');
await ana.locator('[data-testid="cm-live-request-words"]', { hasText: calWords }).waitFor();
await ana.locator('[data-testid="cm-live-let-in"]').click();
check(await until(async () => (await live(cal)).s === 'guest'), 'a second guest is let in');
check(await until(async () => (await ana.locator('[data-testid="cm-live-person-way"]', { hasText: 'Through ClassMap' }).count()) > 0), 'with direct connections blocked, they connect through ClassMap');
await closeDialog(ana);
await cal.waitForTimeout(1500);
await stroke(cal, 350, 250);
check(await until(async () => (await board(ben)).surface === before + 3 && (await board(ana)).surface === before + 3),
  "the second guest's drawing reaches the host and the first guest (the host passes it on)");

// ── Send for approval: what a guest adds waits in a frame; they can't change what was there ──
const deleteAll = async p => {
  await p.keyboard.press('Escape');
  await p.mouse.click(1100, 140); // an empty spot, to focus the board
  await p.keyboard.press('ControlOrMeta+a');
  await p.keyboard.press('Delete');
};
await ana.locator('[data-testid="cm-live-badge"]').click();
await ana.locator('[data-testid="cm-live-set-approval"]').click();
check(await until(async () => (await live(ben)).guests === 'approve' && (await live(cal)).guests === 'approve'), 'guests are told the host now approves what they add');
await closeDialog(ana);
const s0 = (await board(ana)).surface;
const f0 = (await board(ana)).frames;
await stroke(ben, 260, 620);
check(await until(async () => (await board(ana)).surface === s0 + 1 && (await board(ana)).frames === f0 + 1),
  "a guest's drawing reaches the host inside a waiting frame");
check(await until(async () => (await board(ben)).frames === f0 + 1), 'the guest sees it waiting too');
await shot(ana, '6-host-waiting-frame');
await deleteAll(ben);
check(await until(async () => (await ben.locator('text=To move or change what').count()) > 0, 5000), "a guest who tries to delete what was there is told they can only add");
await ben.waitForTimeout(1500);
check((await board(ben)).surface === s0 + 1 && (await board(ana)).surface === s0 + 1, '…and nothing was deleted, here or on the host');
await ana.locator('[data-testid="cm-live-badge"]').click();
check(await until(async () => (await ana.locator('[data-testid="cm-live-approval"]', { hasText: 'Ben added 1 thing' }).count()) === 1), 'the host sees "Ben added 1 thing" waiting');
await shot(ana, '7-host-approvals');
await ana.locator('[data-testid="cm-live-approve"]').click();
check(await until(async () => (await board(ana)).frames === f0 && (await board(ben)).frames === f0 && (await board(ben)).surface === s0 + 1),
  'Approve: the frame goes and the drawing stays, for everyone');
await closeDialog(ana);
await stroke(ben, 320, 660);
check(await until(async () => (await board(ana)).frames === f0 + 1 && (await board(ana)).surface === s0 + 2), 'another drawing waits in a new frame');
await ana.locator('[data-testid="cm-live-badge"]').click();
await ana.locator('[data-testid="cm-live-reject"]').click();
check(await until(async () => (await board(ana)).surface === s0 + 1 && (await board(ben)).surface === s0 + 1 && (await board(ben)).frames === f0),
  'Reject: the frame and the drawing go, for everyone');
await ana.locator('[data-testid="cm-live-set-edit"]').click();
check(await until(async () => (await live(ben)).guests === 'edit'), 'back to editing: guests are told');
await closeDialog(ana);

// ── Offline: a guest keeps adding; it reaches the host as "added offline", waiting for approval ──
const s1 = (await board(ana)).surface;
await cal.evaluate(() => globalThis.__cmLiveDrop(12000));
check(await until(async () => (await cal.locator('[data-testid="cm-live-offline"]').count()) > 0, 10000), 'a guest who loses the connection sees a note at the top');
await shot(cal, '8-guest-offline');
await deleteAll(cal);
await cal.waitForTimeout(1500);
check((await board(cal)).surface === s1, "while offline, deleting what was there doesn't happen");
check(await until(async () => (await cal.locator('text=While offline you can only add things').count()) > 0, 5000), '…and the guest is told why');
await stroke(cal, 900, 320);
check(await until(async () => (await board(cal)).surface === s1 + 1, 5000), 'they can still add a drawing while offline');
check((await board(ana)).surface === s1, "the host doesn't have it yet");
check(await until(async () => (await cal.locator('[data-testid="cm-live-offline"]').count()) === 0, 40000), 'the guest reconnects by itself');
check(await until(async () => (await board(ana)).surface === s1 + 1 && (await board(ana)).frames === f0 + 1),
  'what they added offline reaches the host inside a waiting frame');
await ana.locator('[data-testid="cm-live-badge"]').click();
check(await until(async () => (await ana.locator('[data-testid="cm-live-approval"]', { hasText: 'while offline' }).count()) === 1), 'the host sees it was added while offline');
await ana.locator('[data-testid="cm-live-approve"]').click();
check(await until(async () => (await board(ben)).surface === s1 + 1 && (await board(ben)).frames === f0), 'approved, it stays for everyone');
await closeDialog(ana);

// ── A guest leaves; the host ends the board; guests' copies go ──
await cal.locator('[data-testid="cm-live-badge"]').click();
await cal.locator('[data-testid="cm-live-leave"]').click();
await ana.locator('[data-testid="cm-live-badge"]').click();
check(await until(async () => (await ana.locator('[data-testid="cm-live-person"]').count()) === 1), 'a guest who leaves is gone from the list');
await closeDialog(ana);
check(await until(async () => (await live(cal)).s !== 'guest'), "the leaving guest's board ends");

await ana.locator('[data-testid="cm-live-badge"]').click();
await ana.locator('[data-testid="cm-live-end"]').click();
check(await until(async () => (await live(ben)).s !== 'guest'), "ending the board ends it for the guest");
check(await until(async () => (await ben.locator(`text=${word}`).count()) === 0, 20000), "the guest's copy is deleted (the host didn't let them keep one)");
check((await ana.locator(`text=${word}`).count()) > 0, 'the host still has the page');

check(problems.length === 0, 'no crashes' + (problems.length ? '\n  ' + [...new Set(problems)].slice(0, 10).join('\n  ') : ''));
await b.close();
server.close();
process.exit(failed ? 1 : 0);
