# ClassMap Notes fix: the app bar showed up unstyled (an old copy of the skin was kept).
# Run from C:\Users\D3E2J\ClassMap-notes after unzipping classmap-notes-header-fix1.zip over it.
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: $what failed. Nothing more was done." -ForegroundColor Red; exit 1 } }

git checkout canary; Check 'git checkout canary'
git add classmap/prepare-notes.mjs classmap/notes-sw.js classmap/NOTES-HEADER-FIX1.md deploy-notes-header-fix1.ps1; Check 'git add'
git commit -m "Notes: fingerprint ClassMap's skin so an update never keeps an old copy"; Check 'git commit'
git push; Check 'git push'
Write-Host 'Pushed. Now open the fork on GitHub > Actions > ClassMap Notes > Run workflow.' -ForegroundColor Green
