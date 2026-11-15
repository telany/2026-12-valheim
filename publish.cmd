@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 goto failed
for /f "delims=" %%B in ('git branch --show-current') do if not "%%B"=="main" goto failed
for /f "delims=" %%N in ('git config user.name') do if not "%%N"=="telany" goto failed
for /f "delims=" %%E in ('git config user.email') do if not "%%E"=="telanytest@gmail.com" goto failed
git diff --quiet --cached
if errorlevel 1 (
  echo Es sind bereits Aenderungen vorgemerkt. Bitte zuerst pruefen und committen.
  goto failed
)
git add --all
if errorlevel 1 goto failed
git diff --quiet --cached
if errorlevel 1 (
  git commit -m "Update Valheim portal"
  if errorlevel 1 goto failed
)
git push origin main
if errorlevel 1 goto failed
echo Veroeffentlicht. Der GitHub-Pages-Build kann noch etwas dauern.
pause
exit /b 0
:failed
echo Veroeffentlichung abgebrochen. Bitte die Meldung oben pruefen.
pause
exit /b 1
