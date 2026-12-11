# ClassMap Notes in the teacher's own words (Make it yours): Board tools and Live board's room mode.
# Includes the catalog part (From ClassMap, the readable copy, Send to Notes, Recent). If ClassMap's
# catalog zip isn't deployed yet, deploy it FIRST (the From ClassMap button uses its /grab/ page).
# Run from C:\Users\D3E2J\ClassMap-notes after unzipping classmap-notes-words.zip over it.
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: $what failed. Nothing more was done." -ForegroundColor Red; exit 1 } }

git checkout canary; Check 'git checkout canary'
git apply --check classmap/patches/0001-local-only.patch; Check 'the patch check (git apply --check)'
git add classmap/patches/0001-local-only.patch classmap/tests/catalog.mjs classmap/tests/words.mjs classmap/README.md classmap/NOTES-CATALOG.md classmap/NOTES-WORDS.md deploy-notes-catalog.ps1 deploy-notes-words.ps1; Check 'git add'
git commit -m "Notes: the teacher's own words for lists and people, and From ClassMap, Send to Notes and Recent"; Check 'git commit'
git push; Check 'git push'
Write-Host 'Pushed. Now open the fork on GitHub > Actions > ClassMap Notes > Run workflow.' -ForegroundColor Green
