# ClassMap Notes: cleanup A

- **Opens straight away.** A loading screen (Notes icon, "Opening ClassMap Notes…", in English or Spanish, light or dark) shows at once while the app's files arrive. It used to be a blank page for several seconds on a phone.
- **No "Open in app / download" card.** It's gone for good, and shared links always open right here.
- **Phones:** the sidebar starts closed and slides over the page when opened (tap outside to close).
- **Names on icon buttons** for screen readers: every icon button with a tooltip, the sidebar switch, Page/Whiteboard, the "…" buttons and the side panel tabs.
- **Spanish:** 49 missing texts (Add icon, Copy as Markdown, journal, settings, menus…). "Edgeless" is now "Whiteboard" / "Pizarra" everywhere, with the Spanish phrasing fixed by hand.
- **For anyone, not just teachers:** "Class tools" is now "Board tools", "With a class" is "With a group", "students" are "people", the name picker reads names from a "Seating chart", and the About text and welcome page no longer say lesson notes or teachers. The templates (lesson plan, sub plan…) stay.

Files: `classmap/patches/0001-local-only.patch`, `classmap/rebrand.mjs`, `classmap/es-extra.json` (Spanish added only where it's missing), `classmap/es-fix.json` (Spanish replaced), `classmap/prepare-notes.mjs`, `classmap/brand/classmap-theme.js`, `classmap/brand/classmap.css`, `classmap/README.md`.

Tested here: build, gate (6), tools (37), lesson (26), live (45), class (36), all passing; checkup: first paint ~0.3 s, no unnamed buttons on phones.
