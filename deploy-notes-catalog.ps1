# ClassMap Notes: From ClassMap (the button beside Make slides), the readable copy of each page the other
# ClassMap apps read, Send to Notes and Recent. Deploy ClassMap (deploy-catalog-notes.ps1) FIRST.
# Run from C:\Users\D3E2J\ClassMap-notes after unzipping classmap-notes-catalog.zip over it.
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: $what failed. Nothing more was done." -ForegroundColor Red; exit 1 } }

git checkout canary; Check 'git checkout canary'
git apply --check classmap/patches/0001-local-only.patch; Check 'the patch check (git apply --check)'
git add classmap/patches/0001-local-only.patch classmap/tests/catalog.mjs classmap/README.md classmap/NOTES-CATALOG.md deploy-notes-catalog.ps1; Check 'git add'
git commit -m "Notes: From ClassMap, a readable copy of each page for the other apps, Send to Notes and Recent"; Check 'git commit'
git push; Check 'git push'
Write-Host 'Pushed. Now open the fork on GitHub > Actions > ClassMap Notes > Run workflow.' -ForegroundColor Green
