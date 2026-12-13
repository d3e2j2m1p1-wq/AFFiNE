# Notes: starter pages follow the language

From your screenshot: Notes was in English, but the templates were "Plan de clase", "Planificador
semanal", "Plan para suplente" and "Tabla KWL", in a "Plantillas" folder.

**Why:** the first time Notes opens, it makes a welcome page, a templates folder and four templates,
and names the notebook, in the language that's on at that moment. They're ordinary pages, so they kept
that language after you switched. The menus themselves were already English.

**Now:** each time Notes starts after a language change, the starter pages that are still exactly as
they were made are rewritten in the new language, in place (the same pages, so links to them keep
working): the four templates, the welcome page, the folder's name and the notebook's name ("Mis notas"
/ "My notes"). **Anything you've changed, even one word, stays as it is.** Switching back works too.

Your own notebook will switch the next time you open Notes in English, as long as those pages are
untouched.

## The rest of ClassMap

I opened Seating, Slides, Library, Pixel and the website in Spanish first (so anything made on first
use was made in Spanish), switched to English and listed every Spanish word left on screen. The only
one was the language switch itself, "Cambiar a español", which is meant to be in Spanish. So only
Notes had this.

## Files

- `classmap/patches/0001-local-only.patch`: three files change inside it
  (`components/classmap/templates.ts`: the welcome page's words now live here with the templates, and
  `followLanguage()`; `utils/first-app-data.ts` uses them; `components/classmap/classmap-extras.tsx`
  runs it after the templates are added).
- `classmap/tests/language.mjs` (new, 21 checks), and a line in `classmap/README.md`.

Tests here: language 21/21; words, catalog, bar, phone, tools (37) and lesson (26) all pass.
