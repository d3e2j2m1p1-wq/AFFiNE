# ClassMap Notes: ClassMap's app bar (the apps, a square EN / ES button, the light / dark lens).
# Run from C:\Users\D3E2J\ClassMap-notes after unzipping classmap-notes-header.zip over it.
# Claude ran the build, gate, tools.mjs, lesson.mjs, live.mjs, class.mjs and bar.mjs before sending this.
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: $what failed. Nothing more was done." -ForegroundColor Red; exit 1 } }

git checkout canary; Check 'git checkout canary'
git apply --check classmap/patches/0001-local-only.patch; Check 'the patch check (it does not apply to this checkout)'
git add classmap/patches/0001-local-only.patch classmap/brand/classmap.css classmap/brand/art classmap/tests/bar.mjs classmap/README.md classmap/NOTES-HEADER.md deploy-notes-header.ps1; Check 'git add'
git commit -m "Notes: ClassMap's app bar - the apps, a square EN / ES button and the light / dark lens"; Check 'git commit'
git push; Check 'git push'
Write-Host 'Pushed. Now open the fork on GitHub > Actions > ClassMap Notes > Run workflow.' -ForegroundColor Green
