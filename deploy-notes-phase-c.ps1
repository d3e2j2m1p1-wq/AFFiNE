# ClassMap Notes: Live board (B1, B2) + Class tools (Phase A) + Clickable lessons (Phase C), as one patch.
# Run from C:\Users\D3E2J\ClassMap-notes after unzipping classmap-notes-phase-c.zip over it,
# and after the relay change is pushed in the ClassMap repo.
# Claude ran the build, the gate test, lesson.mjs, class.mjs, live.mjs and tools.mjs before sending this.
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: $what failed. Nothing more was done." -ForegroundColor Red; exit 1 } }

git checkout canary; Check 'git checkout canary'
git apply --check classmap/patches/0001-local-only.patch; Check 'the patch check (it does not apply to this checkout)'
git add classmap/patches/0001-local-only.patch classmap/tests/lesson.mjs classmap/tests/class.mjs classmap/tests/live.mjs classmap/tests/tools.mjs classmap/README.md classmap/NOTES-LIVE-B1.md classmap/NOTES-PHASE-A.md classmap/NOTES-LIVE-B2.md classmap/NOTES-PHASE-C.md deploy-notes-phase-c.ps1; Check 'git add'
git commit -m "Notes: Live board with class mode (B1, B2), Class tools (Phase A) and clickable lessons (Phase C)"; Check 'git commit'
git push; Check 'git push'
Write-Host 'Pushed. Now open the fork on GitHub > Actions > ClassMap Notes > Run workflow.' -ForegroundColor Green
