# ClassMap Notes and the shared catalog

The Notes half of "moving work between the apps". The ClassMap half is in classmap-catalog-notes.zip
(ClassMap repo). **Deploy ClassMap first:** the From ClassMap button shows ClassMap's page /grab/.

## What's new in Notes
- **From ClassMap** (the new button beside Make slides on every page). It opens ClassMap's picker over Notes:
  - **On a page,** what you pick goes in right after the line your cursor was on (or at the end):
    - a seating chart or Pixel art → a picture
    - a list → a checklist of names (or a bulleted list)
    - a book → its title, author, cover and facts
    - a deck → an outline of its slide titles and lines
  - **On a whiteboard,** pictures go in free space and names become sticky notes, 5 to a row.
- **Notes pages in the other apps:** Notes keeps a simple, readable copy of each page (title, headings, text, lists, tables; no pictures). It's refreshed as you edit and checked every minute. So:
  - **Slides** → Insert → From ClassMap… → **Notes**: a page becomes slides, or its list becomes a name picker.
- **Send to Notes** (from Seating, Slides, Library and Pixel): Notes opens in a new tab with a **new page** made from it.
- **Recent:** pages you open in Notes show in the clock menu of every ClassMap app.
- Everything stays in the browser. The picker is a page of the same site, shown in a frame. What's picked is handed over inside the browser, never to a server.

## Files
- **New:** packages/frontend/core/src/components/classmap/catalog.ts, grab-button.tsx (both inside the patch), classmap/tests/catalog.mjs, classmap/NOTES-CATALOG.md, deploy-notes-catalog.ps1
- **Changed (inside the patch):** components/classmap/board-ops.ts (addTextNote), classmap-extras.tsx (the readable copy, Send to Notes), desktop/pages/workspace/detail-page/detail-page-header.tsx (the button), modules/cloud/local-only.ts (#cm-take is remembered early)
- **Changed:** classmap/patches/0001-local-only.patch (regenerated; checked with git apply --check on a clean canary), classmap/README.md

## Tested
- **New:** tests/catalog.mjs, 28 checks, all passing.
- **Gate:** tests/gate.mjs passes.
- **bar.mjs, tools.mjs, lesson.mjs** pass. bar's phone check failed once while the sidebar was still sliding in, and passed on both reruns.
- **Not rerun:** live.mjs and class.mjs (Live board wasn't changed).
