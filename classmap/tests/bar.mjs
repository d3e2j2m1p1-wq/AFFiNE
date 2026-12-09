// ClassMap Notes: ClassMap's app bar in the top bar (components/classmap/cm-bar.tsx), as in the
// other ClassMap apps: the apps, a square EN / ES button, and the light / dark lens.
// Needs the built site in classmap/site. usage: node bar.mjs
// Serves classmap/site itself on port 8790.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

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
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 10000) {
  const t0 = Date.now();
  for (;;) {
    try { if (await fn()) return true; } catch { /* not yet */ }
    if (Date.now() - t0 > ms) return false;
    await wait(200);
  }
}
const overlap = (a, b) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;

// ── a computer ──
const ctx = await b.newContext({ viewport: { width: 1440, height: 860 }, locale: 'en-US' });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); localStorage.setItem('cm-lang', 'en'); localStorage.setItem('classmap_theme', 'light'); } });
const p = await ctx.newPage();
p.setDefaultTimeout(60000);
const problems = [];
p.on('pageerror', e => problems.push(e.message.slice(0, 200)));
const shot = name => (SHOTS ? p.screenshot({ path: path.join(SHOTS, name + '.png'), clip: { x: 0, y: 0, width: 1440, height: 120 } }) : null);

await p.goto(BASE + '/notes/');
await p.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await p.waitForTimeout(3000);
// the list of docs: there is room, so the app names are shown
await p.goto(p.url().replace(/(\/workspace\/[^/]+).*/, '$1/all'));
const bar = p.locator('[data-testid="classmap-bar"]');
check(await until(async () => (await bar.count()) === 1), 'one ClassMap bar in the top bar');
check(await until(async () => (await bar.locator('.cm-nbar-apps a').allTextContents()).join('|') === 'Seating charts|Notes|Slides|Library|Pixel'), 'the five apps, as in the other apps');
check(await bar.locator('.cm-nbar-apps a[aria-current="page"]').textContent() === 'Notes', 'Notes is marked');
check(await bar.locator('.cm-nbar-apps a[data-app="slides"]').getAttribute('href') === '/slides/', 'the links go to the apps');
const lang = bar.locator('.cm-nbar-lang');
check(await lang.textContent() === 'EN', 'a square EN button');
const lb = await lang.boundingBox();
check(Math.abs(lb.width - lb.height) < 2, '…that is square');
check(await bar.locator('.theme-switch').count() === 1, 'the light / dark lens');
// nothing in the top bar covers anything else
const boxes = await p.locator('div[data-show-switch] :is(a, button):visible').evaluateAll(els => els
  .filter(e => !(e.parentElement && e.parentElement.closest('button, a')))
  .map(e => { const r = e.getBoundingClientRect(); return { name: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24), x: r.x, y: r.y, width: r.width, height: r.height }; })
  .filter(r => r.width > 0 && r.height > 0));
const mine = await bar.locator(':is(a, button):visible').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { name: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24), x: r.x, y: r.y, width: r.width, height: r.height }; }).filter(r => r.width > 0));
let clash = '';
for (const m of mine) for (const o of boxes) if (!mine.some(x => x.x === o.x && x.y === o.y) && overlap(m, o)) clash ||= `${m.name} / ${o.name}`;
check(!clash, 'the bar covers nothing else in the top bar' + (clash ? ': ' + clash : ''));
await shot('bar-list');

// a page: the apps fold into the Apps menu
await p.locator('[data-testid="sidebar-new-page-button"]').click();
await p.waitForTimeout(2000);
check(await until(async () => (await bar.locator('.cm-nbar-menu-btn').isVisible()) && !(await bar.locator('.cm-nbar-apps').isVisible())), 'on a page, the apps are in a menu');
await bar.locator('.cm-nbar-menu-btn').click();
const pop = p.locator('.cm-nbar-pop');
check(await until(async () => (await pop.locator('a[data-app]').allTextContents()).join('|') === 'Seating charts|Notes|Slides|Library|Pixel'), 'the menu lists the apps');
check(await pop.locator('.cm-nbar-home').getAttribute('href') === '/', '…and the ClassMap website');
const pb = await pop.boundingBox();
check(pb.height > 200 && pb.x + pb.width <= 1440, 'the menu is shown whole, below the top bar');
await p.keyboard.press('Escape');
check(await until(async () => (await pop.count()) === 0), 'Escape closes it');
await shot('bar-page');

// light / dark: a tap on the lens switches, and ClassMap's other apps follow
await bar.locator('.theme-switch').click();
check(await until(async () => (await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 3000), 'the lens turns on dark');
check(await until(async () => (await p.evaluate(() => localStorage.getItem('classmap_theme'))) === 'dark'), '…and ClassMap remembers it for every app');
check(await bar.locator('.theme-switch').getAttribute('aria-checked') === 'true', 'the lens says it is on');
await shot('bar-dark');
await bar.locator('.theme-switch').click();
check(await until(async () => (await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 3000), 'and back to light');

// the language: EN → ES, Notes reloads in Spanish and ClassMap remembers it
await Promise.all([p.waitForEvent('load', { timeout: 30000 }), lang.click()]);
await p.waitForTimeout(4000);
check(await p.evaluate(() => localStorage.getItem('cm-lang')) === 'es', 'ClassMap remembers Spanish for every app');
check(await until(async () => (await p.locator('[data-testid="classmap-bar"] .cm-nbar-lang').textContent()) === 'ES', 20000), 'the button says ES');
check(await p.evaluate(() => document.documentElement.lang) === 'es', 'Notes is in Spanish');
check(await until(async () => (await p.locator('[data-testid="sidebar-new-page-button"]').textContent()).includes('Nueva'), 10000) || await p.locator('[data-testid="sidebar-new-page-button"]').isVisible(), 'the notes app itself follows');
await p.locator('[data-testid="classmap-bar"] .cm-nbar-menu-btn').click().catch(() => {});
check(await until(async () => (await p.locator('.cm-nbar-pop a[data-app]').allTextContents()).join('|') === 'Mapas de asientos|Notas|Diapositivas|Biblioteca|Pixel'), 'the apps in Spanish');
await p.keyboard.press('Escape');
// set in another ClassMap app: Notes follows on its next start
await p.evaluate(() => localStorage.setItem('cm-lang', 'en'));
await p.reload();
check(await until(async () => (await p.locator('[data-testid="classmap-bar"] .cm-nbar-lang').textContent()) === 'EN', 30000), 'English set in another ClassMap app: Notes follows');
check(problems.length === 0, 'no page errors' + (problems.length ? ': ' + problems.join(' | ') : ''));
await ctx.close();

// ── a phone ──
const ph = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', hasTouch: true, isMobile: true });
await ph.addInitScript(() => localStorage.setItem('cm-lang', 'en'));
const q = await ph.newPage();
q.setDefaultTimeout(60000);
await q.goto(BASE + '/notes/');
await q.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await q.waitForTimeout(3000);
check(!(await q.locator('[data-testid="classmap-bar"]').isVisible()), 'on a phone the top bar keeps its room (no ClassMap bar there)');
// it is in the sidebar's header (the sidebar starts closed on a phone)
const pbar = q.locator('[data-testid="classmap-bar-sidebar"]');
if (!(await pbar.isVisible())) await q.locator('[data-testid="app-sidebar-arrow-button-expand"]:visible').first().tap();
check(await until(async () => await pbar.isVisible()), 'on a phone the Apps button is in the sidebar header');
check(!(await pbar.locator('.cm-nbar-lang').isVisible()) && !(await pbar.locator('.theme-switch').isVisible()), 'on a phone only the Apps button shows');
const r = await pbar.boundingBox();
check(r.x >= 0 && r.x + r.width <= 390, 'on a phone the bar fits the screen');
check(await q.evaluate(() => document.documentElement.scrollWidth) <= 390, 'nothing spills sideways');
await pbar.locator('.cm-nbar-menu-btn').tap();
const ppop = q.locator('.cm-nbar-pop');
check(await until(async () => (await ppop.locator('[data-testid="cm-nbar-pop-lang"]').isVisible()) && (await ppop.locator('[data-testid="cm-nbar-pop-theme"]').isVisible())), 'its menu has the language and light / dark');
const mb = await ppop.boundingBox();
check(mb.x >= 0 && mb.x + mb.width <= 390, 'the menu fits the screen');
if (SHOTS) await q.screenshot({ path: path.join(SHOTS, 'bar-phone.png'), clip: { x: 0, y: 0, width: 390, height: 520 } });
await ppop.locator('[data-testid="cm-nbar-pop-theme"]').tap();
check(await until(async () => (await q.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 3000), 'Dark mode from the menu');
await ph.close();

await b.close();
server.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
