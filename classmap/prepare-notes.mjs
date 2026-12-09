// ═══════════════════════════════════════════════
//  ClassMap Notes — turn AFFiNE's web build into the files served at classmap.dev/notes.
//  Usage: node prepare-notes.mjs <affine web dist folder> <output folder>
//  • drops source maps, and any file over Cloudflare's 25 MiB limit for one static file
//  • puts everything under /notes/ and tells the app it lives there (env:subPath, trailing slash needed for worker paths)
//  • re-points CSS font urls and icon paths that are written from the site root
//  • gives it ClassMap's name, icons, skin (brand/classmap.css) and theme switch (brand/classmap-theme.js),
//    and its own manifest under /notes/ so installing it doesn't pick up ClassMap's
//  • blocks requests to any other site (Content-Security-Policy in _headers)
//  • adds a service worker (notes-sw.js) so the app opens offline after the first visit
//  • copies index.html to the top of the output: Cloudflare serves it for any /notes/… page
// ═══════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('usage: node prepare-notes.mjs <dist> <out>'); process.exit(1); }
const BASE = '/notes';
const LIMIT = 25 * 1024 * 1024;
const dest = path.join(out, 'notes');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

let files = 0, bytes = 0;
const dropped = [];
(function copy(from, to) {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) { fs.mkdirSync(b, { recursive: true }); copy(a, b); continue; }
    if (e.name.endsWith('.map')) continue;
    const size = fs.statSync(a).size;
    if (size > LIMIT) { dropped.push(`${path.relative(src, a)} (${(size / 1048576).toFixed(1)} MiB)`); continue; }
    fs.copyFileSync(a, b); files++; bytes += size;
  }
})(src, dest);

// CSS fonts and a few icon paths are written as /assets/… and /imgs/…; point them at /notes/
let fixed = 0;
(function fix(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { fix(f); continue; }
    if (!/\.(css|js)$/.test(e.name)) continue;
    const t = fs.readFileSync(f, 'utf8');
    const u = e.name.endsWith('.css')
      ? t.replace(/url\((['"]?)\/(assets|fonts|imgs)\//g, `url($1${BASE}/$2/`)
      : t.replace(/"\/imgs\//g, `"${BASE}/imgs/`);
    if (u !== t) { fs.writeFileSync(f, u); fixed++; }
  }
})(dest);

// the build must load everything from this site (a build without PUBLIC_PATH=/notes/ points at AFFiNE's CDN)
{
  const raw = fs.readFileSync(path.join(dest, 'index.html'), 'utf8');
  const foreign = [...raw.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map(m => m[1]);
  if (foreign.length) { console.error('index.html loads files from other sites:\n  ' + foreign.join('\n  ') + '\nBuild with PUBLIC_PATH=/notes/'); process.exit(1); }
}

// ClassMap's own skin and theme script keep their names, so each link carries a fingerprint of the
// file: a new version is a new address, and no browser or offline copy can serve an old one
const brandSrc = path.join(path.dirname(fileURLToPath(import.meta.url)), 'brand');
const stamp = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(brandSrc, f))).digest('hex').slice(0, 10);
const CSS_URL = `brand/classmap.css?v=${stamp('classmap.css')}`;
const THEME_URL = `brand/classmap-theme.js?v=${stamp('classmap-theme.js')}`;

// index.html: the app's sub-path, ClassMap's name, icons, look and theme switch
const htmlPath = path.join(dest, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">
    <meta name="env:subPath" content="${BASE}/">
    <script src="${BASE}/${THEME_URL}"></script>`);
html = html
  .replace(/<title>[^<]*<\/title>/, '<title>ClassMap Notes</title>')
  .replace(/\s*<meta (?:property|name)="(?:description|twitter:[^"]*|og:[^"]*)"[^>]*>/g, '')
  .replace(/<meta name="theme-color"[^>]*>/, '<meta name="theme-color" content="#F7EFDF">\n    <meta name="description" content="Notes and a whiteboard from ClassMap. Everything stays on your device.">')
  .replace(/\s*<link rel="(?:apple-touch-icon|icon|shortcut icon)"[^>]*>/g, '')
  .replace(/<link rel="manifest"[^>]*>/, `<link rel="manifest" href="${BASE}/manifest.json">
    <link rel="icon" href="${BASE}/brand/favicon-32.png" sizes="32x32">
    <link rel="icon" href="${BASE}/brand/icon-192.png" sizes="192x192">
    <link rel="apple-touch-icon" href="${BASE}/brand/apple-touch-icon.png">`);
html = html.replace('</head>', `  <link rel="stylesheet" href="${BASE}/${CSS_URL}">
    <script src="${BASE}/notes-sw-register.js" defer></script>
  </head>`);
// a loading screen that shows straight away, while the app's files arrive (the app replaces it)
const SPLASH = `<div id="cm-splash" role="status" style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#F7EFDF;color:#3B2F22;font:600 16px/1.3 system-ui,sans-serif">
      <img src="${BASE}/brand/icon-192.png" alt="" width="72" height="72" style="border-radius:16px">
      <span class="cm-splash-en">Opening ClassMap Notes…</span><span class="cm-splash-es">Abriendo ClassMap Notes…</span>
      <span class="cm-splash-bar"><i></i></span>
    </div>`;
html = html.replace(/(<div id="app"[^>]*>)(<\/div>)/, `$1\n    ${SPLASH}\n    $2`);
if (!html.includes(CSS_URL) || !html.includes(THEME_URL) || !html.includes('cm-splash') || /<title>AFFiNE/.test(html)) {
  console.error('index.html did not take the ClassMap changes; has its layout changed?'); process.exit(1);
}
fs.writeFileSync(htmlPath, html);
fs.copyFileSync(htmlPath, path.join(out, 'index.html'));

// the skin, fonts and icons
const here0 = path.dirname(fileURLToPath(import.meta.url));
fs.cpSync(path.join(here0, 'brand'), path.join(dest, 'brand'), { recursive: true });

// the installed app's name and icons
fs.writeFileSync(path.join(dest, 'manifest.json'), JSON.stringify({
  name: 'ClassMap Notes',
  short_name: 'Notes',
  description: 'Notes and a whiteboard from ClassMap. Everything stays on your device.',
  start_url: `${BASE}/?source=pwa`,
  scope: `${BASE}/`,
  display: 'standalone',
  background_color: '#F7EFDF',
  theme_color: '#F7EFDF',
  icons: [
    { src: `${BASE}/brand/icon-192.png`, sizes: '192x192', type: 'image/png' },
    { src: `${BASE}/brand/icon-512.png`, sizes: '512x512', type: 'image/png' },
    { src: `${BASE}/brand/icon-512-maskable.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2));

// Nothing leaves the device: the browser itself refuses any request to another site,
// from the page and from its background workers (Cloudflare adds these headers to every /notes file)
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' blob:", // the animated icons (lottie) need eval
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://img.youtube.com", // a YouTube video's still image (shown when printing)
  "font-src 'self' data:",
  "connect-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "frame-src 'self' blob: https://www.youtube-nocookie.com", // YouTube videos in notes (privacy-enhanced player; it is told only the site name, classmap.dev)
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');
fs.writeFileSync(path.join(out, '_headers'), `${BASE}/*\n  Content-Security-Policy: ${CSP}\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n`);

// offline: a service worker that saves the app files (not the .zip templates or duplicate font formats)
const list = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    const rel = path.relative(dest, f).split(path.sep).join('/');
    if (rel === 'index.html' || rel === 'assets-manifest.json') continue;
    if (/\.(zip|woff|txt|map|mp4|gif|png|jpe?g|avif)$/.test(rel) && !/^(favicon|apple-touch)/.test(rel)) continue; // pictures and videos: saved when first shown
    if (/^(static|onboarding)\//.test(rel) || /^assets\/KaTeX_.*\.ttf$/.test(rel)) continue; // promo media; KaTeX also ships woff2
    list.push(rel);
  }
})(dest);
// the skin and theme script are saved under their fingerprinted addresses (the ones the page asks for)
for (const [plain, stamped] of [['brand/classmap.css', CSS_URL], ['brand/classmap-theme.js', THEME_URL]]) {
  const i = list.indexOf(plain);
  if (i >= 0) list[i] = stamped; else list.push(stamped);
}
const version = crypto.createHash('sha256').update(html).digest('hex').slice(0, 12);
const here = path.dirname(fileURLToPath(import.meta.url));
const sw = fs.readFileSync(path.join(here, 'notes-sw.js'), 'utf8')
  .replace('__VERSION__', version)
  .replace('__FILES__', JSON.stringify(list));
fs.writeFileSync(path.join(dest, 'notes-sw.js'), sw);
fs.writeFileSync(path.join(dest, 'notes-sw-register.js'),
  `if ('serviceWorker' in navigator) navigator.serviceWorker.register('${BASE}/notes-sw.js', { scope: '${BASE}/' }).catch(() => {});\n`);
files += 2;
const saved = list.reduce((n, r) => n + fs.statSync(path.join(dest, r.split('?')[0])).size, 0);
console.log(`Offline copy: ${list.length} files, ${(saved / 1048576).toFixed(1)} MiB (version ${version})`);

console.log(`ClassMap Notes: ${files + 1} files, ${(bytes / 1048576).toFixed(1)} MiB (${fixed} files re-pointed to ${BASE}/)`);
if (dropped.length) console.log('Left out (over 25 MiB):\n  ' + dropped.join('\n  '));
if (files + 1 > 20000) { console.error('Over the 20,000-file limit of the free plan'); process.exit(1); }
