# ClassMap Notes on phones: one ClassMap button in a page's header, and a doc list that fits.
# Includes the words and catalog parts (the patch is cumulative). Deploy ClassMap's zip first if you
# haven't (the From ClassMap button uses its /grab/ page).
# Run from C:\Users\D3E2J\ClassMap-notes after unzipping classmap-notes-phone.zip over it.
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: $what failed. Nothing more was done." -ForegroundColor Red; exit 1 } }

git checkout canary; Check 'git checkout canary'
git apply --check classmap/patches/0001-local-only.patch; Check 'the patch check (git apply --check)'
git add classmap/patches/0001-local-only.patch classmap/brand/classmap.css classmap/tests/catalog.mjs classmap/tests/words.mjs classmap/tests/phone.mjs classmap/README.md classmap/NOTES-CATALOG.md classmap/NOTES-WORDS.md classmap/NOTES-PHONE.md deploy-notes-catalog.ps1 deploy-notes-words.ps1 deploy-notes-phone.ps1; Check 'git add'
git commit -m "Notes on phones: one ClassMap button in a page's header and a doc list that fits (with the teacher's own words, From ClassMap, Send to Notes and Recent)"; Check 'git commit'
git push; Check 'git push'
Write-Host 'Pushed. Now open the fork on GitHub > Actions > ClassMap Notes > Run workflow.' -ForegroundColor Green
