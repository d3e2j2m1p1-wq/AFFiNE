// ClassMap Notes and the shared catalog: From ClassMap on a page and on a whiteboard, the readable
// copy of each page the other apps read, Recent, and Send to Notes (a new page from what arrived).
// Needs the built Notes site in classmap/site AND ClassMap's built site (npm run build in the ClassMap
// repo), because the picker is ClassMap's own page (/grab/). Both are served on one port, as on
// classmap.dev. usage: node catalog.mjs   (CLASSMAP_DIST=… if ClassMap-repo isn't next to this repo)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(HERE, '..', 'site');
const DIST = process.env.CLASSMAP_DIST || path.join(HERE, '..', '..', '..', 'ClassMap-repo', 'dist');
if (!fs.existsSync(path.join(DIST, 'grab', 'index.html'))) { console.error(`ClassMap's built site isn't at ${DIST} (run npm run build there, or set CLASSMAP_DIST)`); process.exit(1); }
const PORT = 8790;
const BASE = `http://localhost:${PORT}`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp' };
// Notes' own Content-Security-Policy (classmap/site/_headers), so the test sees what the browser allows
const CSP = (fs.readFileSync(path.join(SITE, '_headers'), 'utf8').match(/Content-Security-Policy: (.*)/) || [])[1];
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, BASE).pathname);
  const notes = u.startsWith('/notes');
  const root = notes ? SITE : DIST;
  let f = path.join(root, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(root) || !fs.existsSync(f)) {
    if (!notes) { res.writeHead(404); res.end(); return; }
    f = path.join(SITE, 'notes', 'index.html');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', ...(notes && CSP ? { 'Content-Security-Policy': CSP } : {}) });
  fs.createReadStream(f).pipe(res);
}).listen(PORT);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); localStorage.setItem('cm-lang', 'en'); } });
const p = await ctx.newPage();
p.setDefaultTimeout(60000);
const problems = [], away = [];
p.on('pageerror', e => problems.push(e.message.slice(0, 200)));
ctx.on('request', r => { if (!r.url().startsWith(BASE) && !/^(data|blob):/.test(r.url())) away.push(r.url()); });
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

// ── ClassMap's work on this device: a list with its seating chart, and a deck ──
await p.goto(BASE + '/privacy/');
await p.evaluate(() => Promise.all([
  new Promise(res => {
    const students = ['Ana Ruiz', 'Ben Cole', 'Cara Diaz'].map((n, i) => ({ id: 's' + i, name: n }));
    const data = { classes: [{ id: 'c1', name: 'Room 12', color: '#0E8A9E', students }], charts: [{ id: 'ch1', classId: 'c1', name: 'Monday', date: '2026-12-07', savedAt: Date.now(),
      data: { layoutItems: [{ id: 't1', type: 'table', x: 100, y: 100, rotation: 0, seatPositions: [{ x: 14, y: 14 }, { x: 76, y: 14 }] }], assignments: { t1_0: 's0', t1_1: 's1' } } }] };
    const r = indexedDB.open('classmap', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(data, 'landingData'); tx.oncomplete = () => { r.result.close(); res(); }; };
  }),
  new Promise(res => {
    const r = indexedDB.open('slides:decks', 2);
    r.onupgradeneeded = e => { const db = r.result; if (e.oldVersion < 1) { db.createObjectStore('decks', { keyPath: 'id' }); db.createObjectStore('meta', { keyPath: 'id' }); db.createObjectStore('assets', { keyPath: 'hash' }); } db.createObjectStore('snaps', { keyPath: 'key' }).createIndex('deck', 'deckId'); };
    r.onsuccess = () => {
      const h = (lv, t) => ({ type: 'heading', attrs: { level: lv, align: null }, content: [{ type: 'text', text: t }] }), pa = t => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
      const slide = (id, ...c) => ({ id, notes: '', blocks: [{ id: id + 'b', type: 'text', doc: { type: 'doc', content: c } }] });
      const deck = { id: 'd1', v: 1, title: 'Fractions', format: 'slides16', theme: 'paper', folder: '', tags: [], createdAt: 1, updatedAt: Date.now(), setup: {},
        slides: [slide('s1', h(1, 'Fractions')), slide('s2', h(2, 'Halves'), pa('Two equal parts'))] };
      const tx = r.result.transaction(['decks', 'meta'], 'readwrite');
      tx.objectStore('decks').put(deck);
      tx.objectStore('meta').put({ id: 'd1', title: 'Fractions', format: 'slides16', theme: 'paper', slides: 2, updatedAt: deck.updatedAt, first: deck.slides[0], text: '' });
      tx.oncomplete = () => { r.result.close(); res(); };
    };
  }),
]));

// ── a page in Notes ──
await p.goto(BASE + '/notes/');
await p.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await p.waitForTimeout(3000);
await p.locator('[data-testid="sidebar-new-page-button"]').click();
await p.waitForTimeout(2000);
await p.locator('doc-title [contenteditable], .doc-title-container [contenteditable]').first().click();
await p.keyboard.type('Lesson plan');
await p.keyboard.press('Enter');
await p.keyboard.type('Warm-up');
const btn = p.locator('[data-testid="cm-grab-button"]:visible');
check(await btn.count() === 1, 'From ClassMap is beside Make slides');
check((await btn.getAttribute('aria-label')) === 'From ClassMap: charts, lists, books, art', 'it says what it brings');
const frame = p.frameLocator('[data-testid="cm-grab-frame"]');
async function grab(tabName, card, use) {
  await btn.click();
  await frame.locator('.cm-grab').waitFor();
  if (tabName) await frame.getByRole('tab', { name: tabName }).click();
  await frame.locator(card).first().click();
  if (use) await frame.locator('.cm-grab-btn', { hasText: use }).click();
  return until(async () => (await p.locator('[data-testid="cm-grab-frame"]').count()) === 0);
}
const page = () => p.evaluate(() => {
  const std = document.querySelector('affine-page-root')?.std;
  const out = [];
  const walk = m => { const pr = m.props || {}; out.push({ f: m.flavour, type: pr.type, text: pr.text?.toString?.() || '', checked: pr.checked, src: pr.sourceId || '' }); (m.children || []).forEach(walk); };
  walk(std.store.root);
  return out.filter(x => x.f !== 'affine:page' && x.f !== 'affine:note' && x.f !== 'affine:surface');
});

// a list → a checklist, right after the line the cursor was on
check(await grab(null, '.cm-grab-card.k-list', 'As a checklist'), 'the picker closes once something is picked');
let blocks = await page();
const warm = blocks.findIndex(x => x.text === 'Warm-up');
check(blocks[warm + 1]?.type === 'h3' && blocks[warm + 1]?.text === 'Room 12', 'the list’s name follows the cursor’s line');
check(JSON.stringify(blocks.slice(warm + 2, warm + 5).map(x => [x.f, x.type, x.text])) === JSON.stringify([['affine:list', 'todo', 'Ana Ruiz'], ['affine:list', 'todo', 'Ben Cole'], ['affine:list', 'todo', 'Cara Diaz']]), 'the names are a checklist');
// a seating chart → a picture
check(await grab(null, '.cm-grab-card.k-chart'), 'a chart goes in');
check(await until(async () => (await page()).some(x => x.f === 'affine:image' && x.src)), 'the chart is a picture in the page');
check(await until(async () => (await p.locator('affine-page-root affine-image img').count()) === 1), 'and it shows');
// a deck → an outline
check(await grab('Slides', '.cm-grab-card.k-deck'), 'a deck goes in');
blocks = await page();
check(blocks.some(x => x.type === 'h2' && x.text === 'Halves') && blocks.some(x => x.type === 'bulleted' && x.text === 'Two equal parts'), 'the deck is an outline: its titles and lines');
// closing the picker changes nothing
const before = (await page()).length;
await btn.click();
await frame.locator('.cm-grab').waitFor();
await frame.locator('.cm-grab-x').click();
check(await until(async () => (await p.locator('[data-testid="cm-grab-frame"]').count()) === 0), 'Close closes it');
check((await page()).length === before, 'and adds nothing');

// ── the readable copy the other apps read, and Recent ──
const pageId = p.url().split('/').pop().split(/[?#]/)[0];
const indexed = () => p.evaluate(id => new Promise(res => {
  const r = indexedDB.open('classmap-notes-index', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('pages', { keyPath: 'key' });
  r.onsuccess = () => { const q = r.result.transaction('pages').objectStore('pages').getAll(); q.onsuccess = () => { r.result.close(); res(q.result.find(e => e.page === id) || null); }; };
}), pageId);
check(await until(async () => { const e = await indexed(); return e && e.title === 'Lesson plan' && e.items.some(i => i.kind === 'li' && i.text === '☐ Ana Ruiz') && e.pictures === 1; }), 'the page’s readable copy has its title, its checklist and its picture count');
await p.keyboard.press('Escape');
await p.locator('affine-page-root [contenteditable="true"]').last().click();
await p.keyboard.press('End');
await p.keyboard.press('Enter');
await p.keyboard.type('Exit ticket');
check(await until(async () => (await indexed())?.items.some(i => i.text === 'Exit ticket')), 'it follows new typing');
const recent = JSON.parse(await p.evaluate(() => localStorage.getItem('cm-recent')) || '[]');
check(recent[0]?.app === 'notes' && recent[0]?.id.endsWith('/' + pageId) && recent[0]?.title === 'Lesson plan', 'the page is first in Recent');

// ── on the whiteboard: names are sticky notes, a chart is a picture in free space ──
await p.locator('[data-testid="switch-edgeless-mode-button"]').click();
await until(async () => (await p.locator('affine-edgeless-root').count()) === 1);
await p.waitForTimeout(1500);
const board = () => p.evaluate(() => {
  const std = document.querySelector('affine-edgeless-root').std;
  const notes = std.store.getModelsByFlavour('affine:note').filter(n => n.props.displayMode === 'edgeless');
  return { stickies: notes.map(n => n.children.map(c => c.props.text?.toString()).join(' ')), images: std.store.getModelsByFlavour('affine:image').length };
});
const b0 = await board();
check(await grab(null, '.cm-grab-card.k-list', 'As a checklist'), 'a list goes on the board');
const b1 = await board();
check(['Ana Ruiz', 'Ben Cole', 'Cara Diaz'].every(n => b1.stickies.includes(n)), 'a sticky note per name');
check(await grab(null, '.cm-grab-card.k-chart'), 'a chart goes on the board');
check(await until(async () => (await board()).images === b0.images + 1), 'as a picture');

// ── Send to Notes: what another app left becomes a new page ──
const png = await p.evaluate(async () => { const c = new OffscreenCanvas(40, 30); const g = c.getContext('2d'); g.fillStyle = '#0e8a9e'; g.fillRect(0, 0, 40, 30); return [...new Uint8Array(await (await c.convertToBlob()).arrayBuffer())]; });
async function sendToNotes(parcel) {
  const t = await ctx.newPage();
  t.on('pageerror', e => problems.push(e.message.slice(0, 200)));
  await t.goto(BASE + '/notes/#cm-take');
  // as catalog.js sendTo does: the tab opens first, the parcel arrives a moment later
  await t.evaluate(({ parcel, png }) => new Promise(res => {
    const r = indexedDB.open('classmap-handoff', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('items');
    r.onsuccess = () => {
      const v = { ...parcel, to: 'notes', at: Date.now() };
      if (v.type === 'picture') v.blob = new Blob([new Uint8Array(png)], { type: 'image/png' });
      const tx = r.result.transaction('items', 'readwrite'); tx.objectStore('items').put(v, 'parcel:notes'); tx.oncomplete = () => { r.result.close(); res(); };
    };
  }), { parcel, png });
  return t;
}
let t = await sendToNotes({ type: 'outline', title: 'Fractions', items: [{ kind: 'h2', text: 'Halves' }, { kind: 'li', text: 'Two equal parts' }, { kind: 'li', text: '☑ Done' }] });
check(await until(async () => (await t.locator('doc-title, .doc-title-container').first().textContent())?.includes('Fractions'), 60000), 'an outline arrives as a new page with its title');
check(await until(async () => (await t.locator('affine-page-root').textContent())?.includes('Two equal parts')), 'and its lines');
check(await until(async () => (await t.evaluate(() => document.querySelector('affine-page-root').std.store.getModelsByFlavour('affine:list').some(m => m.props.type === 'todo' && m.props.checked)))), 'a checked line stays checked');
await t.close();
t = await sendToNotes({ type: 'picture', title: 'Robot', alt: 'Robot' });
check(await until(async () => (await t.locator('affine-page-root affine-image img').count()) === 1, 60000), 'a picture arrives as a new page with the picture');
check(await t.evaluate(() => new Promise(res => { const r = indexedDB.open('classmap-handoff', 1); r.onsuccess = () => { const q = r.result.transaction('items').objectStore('items').get('parcel:notes'); q.onsuccess = () => res(q.result === undefined); }; })), 'nothing is left waiting');
await t.close();

// ── Spanish ──
await p.evaluate(() => localStorage.setItem('cm-lang', 'es'));
await p.reload();
await p.locator('[data-testid="cm-grab-button"]:visible').waitFor();
check((await p.locator('[data-testid="cm-grab-button"]:visible').getAttribute('aria-label')) === 'Agregar de ClassMap: mapas, listas, libros, arte', 'the button in Spanish');
await p.locator('[data-testid="cm-grab-button"]:visible').click();
check((await frame.locator('.cm-grab h2').textContent()) === 'De ClassMap', 'the picker in Spanish');
await frame.locator('.cm-grab-x').click();

check(!problems.length, 'no page errors' + (problems.length ? ': ' + problems.join(' | ') : ''));
check(!away.length, 'nothing tries to leave the device' + (away.length ? ': ' + away.slice(0, 3).join(' ') : ''));
await b.close();
server.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
