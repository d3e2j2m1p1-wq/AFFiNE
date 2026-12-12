# ClassMap Notes on phones (plan batch P4, route A)

Builds on the words and catalog batches; this zip carries both (the patch is cumulative).
The plan: "ClassMap on phones: execution plan" (the doc).

## What a teacher sees on a phone (760 px wide or less)

- **One ClassMap button in a page's header** (the wren) instead of four. It opens a menu with From
  ClassMap, Make slides from this page, Live board and Send or receive, by their own names (in
  Spanish too). Each item presses the real button, so everything works as on a computer. The last
  of the four used to run off the screen. While a live board is on, the wren has a red dot, as the
  Live button turns red on a computer.
- **The doc list fits the screen.** The two time columns step aside (the "Today", "Yesterday"
  headings say when), so each row's star and ⋯ are on screen. In the list's header, Docs,
  Collections, Tags and New doc stay; the view switch and Display (sorting and grouping) don't fit
  beside them on a phone.
- The From ClassMap picker already opens as a sheet from the bottom on phones (ClassMap's /grab/).
- The sidebar already slides over the page; it is unchanged.

On a computer nothing changes (the test checks it).

## Files

- `classmap/patches/0001-local-only.patch`: three files changed in it. New
  `components/classmap/phone-menu.tsx`; `detail-page-header.tsx` puts the four buttons in one
  group (`.cm-hdr-tools`, `display: contents`, so a computer looks the same) beside the new menu;
  `live-dialog.tsx` exports `useLive` for the red dot.
- `classmap/brand/classmap.css`: the phone rules (end of the file).
- `classmap/tests/phone.mjs`: new, 21 checks.

## Left as it is

- AFFiNE's own page title in the header still shortens to a few letters on a phone ("We…"). It's
  AFFiNE's part; the page's big title shows the whole name right under it.

## Tests run here

phone 21/21, words, catalog, bar, tools, lesson, class, live and gate: all passed.

## After deploying, on your iPhone

Open a page in Notes: tap the wren, try each item (close each window again), open the doc list
(All docs) and check that the stars are on screen. Then Español.
