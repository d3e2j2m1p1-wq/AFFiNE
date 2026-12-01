# ClassMap Notes — Phase C: clickable lessons

Plan: "ClassMap Notes — live board plan" (Claude Doc), Phase C. Notes fork only; the relay did not
change since B2. This zip includes everything before it (B1, Phase A, B2), so it replaces the earlier
Notes zip.

## What's in it
- **Clickable lesson** (🔗 in the Class tools panel): **Add a tap spot**, then drag a box inside a frame.
  Pick the frame it **goes to**, an optional **label**, and an optional **answer to open it** (several
  answers split with `|`; capitals and extra spaces don't matter). Answers are kept only as
  fingerprints, so a student can't find them in the page.
- **Show tap spots:** dashed boxes on the board with "label → Frame 🔒". Tap one to edit or delete it.
  Moving a frame moves its spots.
- **Play the lesson:** the whiteboard fills the screen (and goes full screen), centred on one frame,
  starting at the selected frame or the first one in reading order. Tap spots are invisible; tapping
  one goes to its frame, or asks for the answer ("Not yet. Try again."). **Back** and **Exit** (or Esc).
  The board's own toolbars are hidden while playing.
- **On a live board:** with **Follow me** on, students watch the lesson the teacher plays, full
  screen ("Watching Ms. Ruiz's lesson", with Stop following).
- English and Spanish, like the rest.

## Files
Notes fork: `classmap/patches/0001-local-only.patch` (all of B1, Phase A, B2 and C),
`classmap/tests/lesson.mjs` (new), `classmap/tests/class.mjs`, `classmap/tests/live.mjs`,
`classmap/tests/tools.mjs`, `classmap/README.md`, `classmap/NOTES-LIVE-B1.md`,
`classmap/NOTES-PHASE-A.md`, `classmap/NOTES-LIVE-B2.md`, this note, `deploy-notes-phase-c.ps1`.
No new packages.

## Tested
- Notes: `lesson.mjs` 26/26, `class.mjs` 36/36 (now with watching a lesson), `live.mjs` 45/45,
  `tools.mjs` 37/37, and the gate test.
- ClassMap relay: unchanged since B2 (4 relay tests passing).
