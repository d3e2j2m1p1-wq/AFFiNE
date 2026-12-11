# ClassMap Notes in the teacher's own words

Roadmap item 2. This is the Notes fork only; ClassMap doesn't change.
This zip also has the catalog part (classmap-notes-catalog.zip), so it works whether or not that's deployed. Deploy ClassMap's catalog zip before this one if you haven't: the From ClassMap button uses its /grab/ page.

## What's new
Notes now follows **Make it yours** in Seating (what you call your lists and the people in them):

| Where | No words chosen | Class and Students | Team and Players (Spanish) |
|---|---|---|---|
| Live board, room mode | With a group | With a class | Con un equipo |
| …the line under it | Up to 39 people join… | Up to 39 students join… | Hasta 39 jugadores entran… |
| …the corner badge in that mode | Live · 25 people | Live · 25 students | En vivo · 25 jugadores |
| Pick a name / Make groups: the chooser | Seating chart · Room 12 · 28 people | Class · Room 12 · 28 students | Equipo · Room 12 · 28 jugadores |
| …when there are none | There are no seating charts… | There are no classes… | Todavía no hay equipos… Crea uno |

- **Your own words** work too, with Spanish agreement (*Con una tripulación*, *Crea una*).
- **Unchanged:** names you typed, and the templates already in your notebooks.
- **No words chosen:** Notes keeps its own wording, exactly as before.
- **A change in another app** shows in Notes the next time the screen is drawn, without a reload.
- **The corner badge in room mode** counts only the people who joined, not you.

## Also fixed
- **A rare crash on a live board.** Live board deletes a guest's copy of the page when the board ends. Very rarely, a guest's screen crashed as that happened (live.mjs caught it once in three runs). The readable copy for the other apps had been reading the page as it closed. Now:
  - The open page's copy comes from its own editor.
  - A page that's closed is left for the next check, which looks again that the page still exists just before reading it.
  - live.mjs then passed three times in a row.

## Files
- **New:** packages/frontend/core/src/components/classmap/words.ts (inside the patch), classmap/tests/words.mjs, classmap/NOTES-WORDS.md, deploy-notes-words.ps1
- **Changed (inside the patch):** board-tools.tsx, live-dialog.tsx, catalog.ts, grab-button.tsx
- **Changed:** classmap/patches/0001-local-only.patch (regenerated; checked with git apply --check on a clean canary), classmap/README.md
- **Also in this zip, from the catalog part:** classmap/tests/catalog.mjs, classmap/NOTES-CATALOG.md, deploy-notes-catalog.ps1

## Tested
- **words.mjs:** 12 of 12.
- **catalog.mjs:** 28 of 28.
- **Also passing:** class.mjs, live.mjs (3 runs), tools.mjs, lesson.mjs, bar.mjs and gate.mjs.
