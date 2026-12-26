@echo off
setlocal EnableExtensions DisableDelayedExpansion
title WARLORD - Star Citizen
pushd "%~dp0" || exit /b 1
if exist "app\main.py" cd /d app
if not exist "runtime\python.exe" goto incomplete
if not exist "main.py" goto incomplete
if not exist "languages.js" goto incomplete
if not exist "languages.css" goto incomplete
if not exist "game.js" goto incomplete
if not exist "game.css" goto incomplete
if not exist "instruments.py" goto incomplete
if not exist "index.html" goto incomplete
if not exist "fleet.html" goto incomplete
if not exist "planner.js" goto incomplete
if not exist "labels14.json" goto incomplete
if /I "%~1"=="--check" goto check
if /I "%~1"=="--test" goto test
echo WARLORD 0.26.3 / Keep this window open. Ctrl+C = stop.
if /I "%~1"=="--no-browser" (
    "runtime\python.exe" -B "main.py" --no-browser
) else (
    "runtime\python.exe" -B "main.py"
)
set "result=%ERRORLEVEL%"
if not "%result%"=="0" pause
popd
exit /b %result%

:test
"runtime\python.exe" -B "selftest.py"
set "result=%ERRORLEVEL%"
popd
exit /b %result%

:check
"runtime\python.exe" -B -c "from peer_identity import Identity; from instruments import Instruments; from game_vault import GameSecret; Identity(); GameSecret(); s=Instruments().snapshot(); print('Local modules:', s['reason'] or 'OK'); raise SystemExit(0 if s['available'] else 2)"
set "result=%ERRORLEVEL%"
popd
exit /b %result%

:incomplete
echo Extract the entire Windows ZIP before running Start.cmd.
echo If you downloaded the source, see README.md.
popd
pause
exit /b 1
