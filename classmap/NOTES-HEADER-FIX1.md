# Notes fix: the new bar showed up unstyled

**What happened:** Notes keeps a copy of its files so it opens offline. On an update it copied over every file the old version had saved. ClassMap's own skin, `brand/classmap.css`, keeps the same name in every version, so browsers kept the old skin with the new code. The new app bar was then unstyled: the light / dark lens pictures were huge.

**The fix:**
- `prepare-notes.mjs`: the page asks for the skin and theme script by a fingerprinted address (`classmap.css?v=<hash of the file>`). A new version is a new address, so no browser or offline copy can serve an old one.
- `notes-sw.js`: on an update, only files whose address changes with their content (a hash in the name, or `?v=`) are copied over. Anything else in `brand/` (pictures, fonts) and the manifest is fetched fresh: network first, saved copy offline.

**Tested here:**
- A browser that had the live version open, with its old offline copy, updates to this one. The bar is styled straight away, and still is after the new offline copy takes over.
- The gate, including "opens offline after a first visit", and bar.mjs pass.

**After deploying:** open Notes once and refresh. No need to clear anything.
