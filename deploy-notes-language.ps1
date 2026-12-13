# ClassMap Notes: starter pages (templates, their folder, the welcome page, the notebook's name)
# follow the language, unless you've changed them.
# Run from C:\Users\D3E2J\ClassMap-notes after unzipping classmap-notes-language.zip over it.
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "Stopped: $what failed. Nothing more was done." -ForegroundColor Red; exit 1 } }

git checkout canary; Check 'git checkout canary'
git apply --check classmap/patches/0001-local-only.patch; Check 'the patch check (git apply --check)'
git add classmap/patches/0001-local-only.patch classmap/tests/language.mjs classmap/README.md classmap/NOTES-LANGUAGE.md deploy-notes-language.ps1; Check 'git add'
git commit -m "Notes: starter pages (templates, their folder, the welcome page, the notebook's name) follow the language unless the teacher has changed them"; Check 'git commit'
git push; Check 'git push'
Write-Host 'Pushed. Now open the fork on GitHub > Actions > ClassMap Notes > Run workflow.' -ForegroundColor Green
