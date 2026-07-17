@echo off
setlocal
cd /d "%~dp0"

echo Telling git to trust this folder...
git config --global --add safe.directory "C:/Users/Raunak Sikka/Documents/Codex/2026-07-16/files-mentioned-by-the-user-you/outputs/hand-gesture-keyboard"

echo Cleaning up leftover test files...
if exist ".git\index.lock" del /f ".git\index.lock" >nul 2>nul
if exist "src\config\_synctest.txt" del /f "src\config\_synctest.txt" >nul 2>nul

echo.
echo Staging and committing changes...
git add -A
git commit -m "Add MIT license and GitHub Pages deployment"

echo.
echo Connecting to github.com/Hayat1099/VirtualPiano...
git remote remove origin >nul 2>nul
git remote add origin https://github.com/Hayat1099/VirtualPiano.git

echo.
echo Fetching the existing repo...
git fetch origin
if errorlevel 1 (
  echo.
  echo FAILED at "git fetch". See the error above.
  pause
  exit /b 1
)

echo.
echo Merging (keeping this project's files if anything conflicts)...
git merge origin/main --allow-unrelated-histories -X ours -m "Merge existing VirtualPiano repo"
if errorlevel 1 (
  echo.
  echo FAILED at "git merge". See the error above.
  pause
  exit /b 1
)

echo.
echo Pushing to GitHub. A browser window may open asking you to sign in - approve it.
git branch -M main
git push -u origin main
if errorlevel 1 (
  echo.
  echo FAILED at "git push". See the error above - this usually means sign-in
  echo did not complete. Try running this file again.
  pause
  exit /b 1
)

echo.
echo SUCCESS. Check https://github.com/Hayat1099/VirtualPiano
echo Once GitHub Actions finishes building, the site goes live at:
echo https://hayat1099.github.io/VirtualPiano/
echo.
pause
endlocal
