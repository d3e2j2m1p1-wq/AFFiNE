# ClassMap Notes: cleanup A (loading screen, no download card, phone sidebar, button names, Spanish, wording for anyone).
# Run from C:\Users\D3E2J\ClassMap-notes after unzipping classmap-notes-cleanup-a.zip over it.
# Claude ran the build, the gate test, tools.mjs, lesson.mjs, live.mjs and class.mjs before sending this.
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: $what failed. Nothing more was done." -ForegroundColor Red; exit 1 } }

git checkout canary; Check 'git checkout canary'
git apply --check classmap/patches/0001-local-only.patch; Check 'the patch check (it does not apply to this checkout)'
git add classmap/patches/0001-local-only.patch classmap/rebrand.mjs classmap/es-extra.json classmap/es-fix.json classmap/prepare-notes.mjs classmap/brand/classmap-theme.js classmap/brand/classmap.css classmap/README.md classmap/NOTES-CLEANUP-A.md deploy-notes-cleanup-a.ps1; Check 'git add'
git commit -m "Notes: loading screen, no download card, phone sidebar, button names, Spanish, wording for anyone"; Check 'git commit'
git push; Check 'git push'
Write-Host 'Pushed. Now open the fork on GitHub > Actions > ClassMap Notes > Run workflow.' -ForegroundColor Green
