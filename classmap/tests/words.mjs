// ClassMap Notes in the teacher's own words (ClassMap's Make it yours: List / Class / Team / Group or
// their own word, People / Students / Players / Members or their own; 'cm-terms' on this device).
// Board tools (Pick a name and Make groups) and Live board's room mode follow them, in English and in
// Spanish with the little words agreeing; names stay as typed. Needs the built site in classmap/site.
// usage: node words.mjs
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

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
const CLASS = { id: 'c1', name: 'Class 5B', students: ['Mia Ruiz', 'Leo Park', 'Ava Chen'].map((name, i) => ({ id: 's' + i, name })) };
await ctx.addInitScript(cls => {
  if (sessionStorage.getItem('t')) return;
  sessionStorage.setItem('t', '1');
  localStorage.setItem('cm-lang', 'en');
  localStorage.setItem('classmap_data', JSON.stringify({ classes: [cls], charts: [] }));
}, CLASS);
const p = await ctx.newPage();
p.setDefaultTimeout(60000);
const problems = [];
p.on('pageerror', e => problems.push(e.message.slice(0, 200)));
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

// a page to work on
await p.goto(BASE + '/notes/');
await p.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await p.waitForTimeout(3000);
await p.locator('[data-testid="sidebar-new-page-button"]').click();
await p.waitForTimeout(2000);
await p.locator('doc-title [contenteditable], .doc-title-container [contenteditable]').first().click();
await p.keyboard.type('Words');
await p.waitForTimeout(1000);
const pageUrl = p.url();

async function as({ lang, terms, classes = [CLASS] }) {
  await p.evaluate(({ lang, terms, classes }) => {
    localStorage.setItem('cm-lang', lang);
    if (terms) localStorage.setItem('cm-terms', JSON.stringify(terms)); else localStorage.removeItem('cm-terms');
    localStorage.setItem('classmap_data', JSON.stringify({ classes, charts: [] }));
  }, { lang, terms, classes });
  await p.goto(pageUrl);
  await p.locator('[data-testid="cm-live-button"]:visible').waitFor({ timeout: 90000 });
  await p.waitForTimeout(800);
}
// Live board: the room mode's name, and the line under it once it's chosen
async function liveRoom() {
  await p.locator('[data-testid="cm-live-button"]:visible').click();
  const room = p.locator('[data-testid="cm-live-mode-class"]');
  await room.waitFor();
  await room.click();
  await p.waitForTimeout(300);
  const text = (await room.textContent()).trim();
  await p.keyboard.press('Escape');
  await until(async () => (await p.locator('[data-testid="cm-live-dialog"]').count()) === 0, 5000);
  return text;
}
// Board tools → Pick a name: the chooser's label and its first choice (or what shows when there are none)
async function picker() {
  if (!(await p.locator('affine-edgeless-root').count())) {
    await p.locator('[data-testid="switch-edgeless-mode-button"]').click();
    await until(async () => (await p.locator('[data-testid="cm-tool-picker"]').count()) === 1);
  }
  await p.locator('[data-testid="cm-tool-picker"]').click();
  const box = p.locator('[data-testid="cm-picker"]');
  await box.waitFor();
  await p.waitForTimeout(500);
  const sel = p.locator('[data-testid="cm-class-select"]');
  const out = (await sel.count())
    ? { label: (await sel.locator('xpath=..').evaluate(l => [...l.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim())), option: (await sel.locator('option').first().textContent()).trim() }
    : { none: (await box.textContent()).trim() };
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  return out;
}

// ── as it was: no words chosen ──
await as({ lang: 'en' });
let room = await liveRoom();
check(room.startsWith('With a group') && room.includes('Up to 39 people join'), 'no words chosen: Live board says “With a group”, “Up to 39 people”');
let pk = await picker();
check(pk.label === 'Seating chart' && pk.option === 'Class 5B · 3 people', 'no words chosen: “Seating chart”, “3 people”');

// ── Class and Students ──
await as({ lang: 'en', terms: { list: 'class', people: 'students' } });
room = await liveRoom();
check(room.startsWith('With a class') && room.includes('Up to 39 students join'), 'Class and Students: “With a class”, “Up to 39 students”');
pk = await picker();
check(pk.label === 'Class' && pk.option === 'Class 5B · 3 students', 'Class and Students: the chooser says “Class”, “3 students”');

// ── Team and Players, in Spanish (el equipo) ──
await as({ lang: 'es', terms: { list: 'team', people: 'players' } });
room = await liveRoom();
check(room.startsWith('Con un equipo') && room.includes('Hasta 39 jugadores entran'), 'Equipo y Jugadores: “Con un equipo”, “Hasta 39 jugadores”');
pk = await picker();
check(pk.label === 'Equipo' && pk.option === 'Class 5B · 3 jugadores', 'Equipo y Jugadores: “Equipo”, “3 jugadores”, and the name stays “Class 5B”');

// ── their own words, in Spanish (una tripulación), and none yet ──
await as({ lang: 'es', terms: { list: 'custom', listCustom: { en: ['crew', 'crews'], es: ['tripulación', 'tripulaciones', 'f'] }, people: 'members' }, classes: [] });
room = await liveRoom();
check(room.startsWith('Con una tripulación') && room.includes('Hasta 39 miembros entran'), 'their own word: “Con una tripulación”, “Hasta 39 miembros”');
pk = await picker();
check(pk.none?.includes('Todavía no hay tripulaciones en este dispositivo. Crea una en ClassMap.'), 'none yet: “Todavía no hay tripulaciones… Crea una”');
await as({ lang: 'en', terms: { list: 'custom', listCustom: { en: ['crew', 'crews'], es: ['tripulación', 'tripulaciones', 'f'] }, people: 'members' }, classes: [] });
pk = await picker();
check(pk.none?.includes('There are no crews on this device yet. Make one in ClassMap.'), 'none yet, in English: “There are no crews”');
room = await liveRoom();
check(room.startsWith('With a crew') && room.includes('Up to 39 members join'), '…and “With a crew”, “Up to 39 members”');

// ── changed in another ClassMap app while Notes is open: the next time it's drawn ──
await p.evaluate(() => localStorage.setItem('cm-terms', JSON.stringify({ list: 'group', people: 'students' })));
room = await liveRoom();
check(room.startsWith('With a group') && room.includes('Up to 39 students join'), 'changed elsewhere: Notes follows without a reload');

check(!problems.length, 'no page errors' + (problems.length ? ': ' + problems.join(' | ') : ''));
await b.close();
server.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
