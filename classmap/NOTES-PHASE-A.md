# ClassMap Notes — Phase A: Class tools on the whiteboard

Plan: "ClassMap Notes — live board plan" (Claude Doc), Phase A. Notes only; no relay change.
The Notes zip includes all of B1 too (it's one patch), so after the B1 relay is pushed, this zip
replaces the B1 Notes zip.

## What's in it
A **Class tools** panel on the right of every whiteboard:
- 🗒️ **Sticky note:** pick a color, tap the board; type straight away. It grows with its text.
- ⭐ **Stamps:** ✅ ⭐ 👍 ❤️ ❓ 💡, or your initials in a circle. Stays on until Esc or Stop.
- 👏 **Emotes:** 👏 🎉 😂 😮 👍 ❤️ float up where you tap and fade. Everyone on a live board sees
  them; they're never saved.
- 🎀 **Washi tape:** drag to stick a see-through strip, at any angle.
- ⏱️ **Timer:** on the board, kept in the page (a live board shares it: start, pause, close for
  everyone), presets 1, 3, 5, 10 minutes and ±30 s, the seating chart's sounds and settings, red with
  "Time's up!" at zero, big at the top when presenting.
- 🎲 **Pick a name:** from the seating chart's classes on this device; today's absences are skipped;
  "Don't repeat names" (on by default); two Mias show as Mia R. and Mia L.
- 👥 **Make groups:** groups of 2–6 (sizes differ by one at most), Shuffle again, **Put on the board**:
  a frame per group with a sticky note per name.
- ▦ **Tidy up** (select a frame first): its sticky notes in a neat grid, or a column per color.
- **Paste a table** copied from Sheets or Excel onto the board: a sticky note per cell, laid out
  like the table.
Anything new goes in free space beside what's there (and the view moves to it). Every change is one
step of Undo. Works with a mouse, a finger and Apple Pencil (taps and drags).

Also: the "keep a copy" and "Don't repeat names" checkboxes were invisible in the app's style; they show now.

## Files
Notes fork: `classmap/patches/0001-local-only.patch` (adds `board-tools.tsx`, `board-ops.ts`,
`board-live.ts`, `classes.ts`, `chime.ts`; `classmap-extras.tsx` shows the panel),
`classmap/tests/tools.mjs` (new), `classmap/tests/live.mjs` (3 more checks), `classmap/README.md`,
this note, `deploy-notes-phase-a.ps1`. No new packages.

## Tested
- `tools.mjs`: 37 of 37 checks (each tool, a finger tap, Undo, the timer counting and ringing, a pasted
  table, the picker with an absent student and two Mias, groups in free space, Tidy up both ways).
- `live.mjs`: 45 of 45 (all of B1, plus the timer and emotes showing on a guest's screen).
- The gate test passes.

## Hand checks
1. A whiteboard: try each tool with the mouse, then on the iPad with a finger and the Pencil.
2. Timer: start 1 minute and let it ring; then Present (the frames presentation) and check it's big.
3. With a class in the seating chart: Pick a name a few times; Make groups → Put on the board.
4. Copy a few cells in Google Sheets, click an empty spot on the board, paste.
5. Draw a frame around some sticky notes, select the frame → Tidy up → In a grid / A column per color.
6. On a live board, start the timer and send an emote: the other device sees both.
