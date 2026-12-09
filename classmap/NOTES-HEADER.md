# ClassMap Notes: the ClassMap app bar

- **Move between apps:** the top bar now ends like the other ClassMap apps.
  - On the lists of docs, collections and tags, the five apps are shown by name (Notes underlined).
  - On a page, and on narrower screens, they fold into an **Apps** menu (▦), which also has the ClassMap website.
- **Language:** a square **EN** / **ES** button.
  - It switches Notes itself, then reloads so the templates, Board tools and everything else follow.
  - It's ClassMap's one language setting. Switch it in Seating, Slides, Library or Pixel and Notes follows next time it opens, and the other way round. (If someone picked another language in Notes' Settings, that stays.)
- **Light / dark:** ClassMap's lens, the same little scene as in the other apps. Notes already followed ClassMap's choice; now it can change it too.
- **Phones:** the top bar has no room, so the **Apps** button sits in the sidebar's header (next to ClassMap Notes). Its menu also has **Español / English** and **Dark mode / Light mode**.

Files:
- `classmap/patches/0001-local-only.patch`: new `components/classmap/cm-bar.tsx` and `lens.ts`; the bar in `workbench/view/route-container.tsx` and the sidebar header; the language in `i18n/entities/i18n.ts`.
- `classmap/brand/classmap.css`: the bar and lens styles.
- `classmap/brand/art/`: the lens pictures, so it works offline.
- `classmap/tests/bar.mjs` (new, 32 checks) and `classmap/README.md`.

Tested here:
- the build;
- gate, tools (37), lesson (26), live (45), class (36) and bar (32): all passing.
