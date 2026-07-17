@echo off
setlocal
cd /d "%~dp0"

set "AIRKEYS_NODE=C:\Users\Raunak Sikka\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%AIRKEYS_NODE%" (
  where node >nul 2>nul
  if errorlevel 1 (
    echo Node.js could not be found.
    echo Install Node.js 20 or newer, then run this launcher again.
    pause
    exit /b 1
  )
  set "AIRKEYS_NODE=node"
)

echo Starting Airkeys...
echo Keep this window open while you use the instrument.
start "" /min powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:5173/'"
"%AIRKEYS_NODE%" "node_modules\vite\bin\vite.js" --host 127.0.0.1 --port 5173 --strictPort

echo.
echo The Airkeys server stopped. Review any error shown above.
pause
endlocal
