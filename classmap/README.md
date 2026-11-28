# ClassMap Notes

This fork builds the AFFiNE web app (MIT licence, see `LICENSE-MIT`) as **ClassMap Notes**, served at `classmap.dev/notes`.

- `patches/0001-local-only.patch`: our changes, applied at build time. They make the web app:
  - keep notebooks only in the browser (IndexedDB), and ask the browser to keep them when space runs low;
  - make no server calls and send no usage data;
  - hide everything that needs AFFiNE's server: sign-in, cloud workspaces, sync, AI, sharing, members, integrations, version history, the download-app prompts and links to AFFiNE's site;
  - allow YouTube videos through the privacy-enhanced player (youtube-nocookie.com), which is told only the site name; other web embeds (Loom, Figma, GitHub, any-site embed) are hidden;
  - start with a ClassMap welcome page in the teacher's ClassMap language (English or Spanish), with our About page, tab title, the ClassMap name and wren in the sidebar header, and a link back to ClassMap;
  - let the skin recolour the editor's toolbars and give whiteboard notes ClassMap paper by default;
  - add the teacher templates (lesson plan, weekly planner, sub plan, KWL chart) to each notebook once, in English or Spanish;
  - add backups: Settings → Storage → Back up everything / Restore a backup, and a reminder every two weeks.
- `rebrand.mjs` changes "AFFiNE" to "ClassMap Notes" in the interface text of every language. The workflow runs it before building.
- `brand/` holds the ClassMap look:
  - `classmap.css`: ClassMap's palette, Nunito, ink outlines and paper shadows, light and dark, plus the screens: the teal top bar, sidebar, docs list, settings, menus and editor toolbars;
  - `classmap-theme.js`: keeps light and dark in step with ClassMap's switch;
  - the wren icons, and the Nunito and Caveat fonts (SIL Open Font License, licence files in `brand/fonts`).
- `prepare-notes.mjs` turns the build output into the files served at `/notes`:
  - sets the sub-path, and puts in our name, icons, manifest, skin and theme switch;
  - drops source maps and any file over Cloudflare's 25 MiB limit;
  - adds the offline worker;
  - writes `_headers` with a Content-Security-Policy, so the browser refuses any request to another site (YouTube's video player and still images are the only exception).
- `tests/gate.mjs` runs before every deploy. It checks that the app opens, has the templates, saves, backs up, keeps working offline, and that nothing tries to leave the device.
- `notes-sw.js` is the offline worker. After the first visit, the app opens with no internet.
- `wrangler.jsonc` sets up the files-only Cloudflare Worker `classmap-notes` on the route `classmap.dev/notes*`.
- `../.github/workflows/classmap-notes.yml` builds and deploys everything. Run it from the Actions tab.

Only `packages/frontend` is built. Nothing from `packages/backend` or `packages/common/native` is shipped.
