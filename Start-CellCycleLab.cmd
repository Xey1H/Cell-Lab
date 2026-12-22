@echo off
setlocal
cd /d "%~dp0"
if not exist "frontend\dist\index.html" (
  echo This launcher requires the built UI. Run npm --prefix frontend run build or use the Windows package.
  goto failed
)
if not exist ".venv\Scripts\python.exe" (
  call :create_venv
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" -c "import sys; sys.exit(sys.version_info < (3, 11))"
if errorlevel 1 (
  echo The existing .venv cannot run Python 3.11+. Move it aside and relaunch to recreate it.
  goto failed
)
if not exist ".venv\cell-lab-0.5.ready" (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 goto failed
  echo OK > ".venv\cell-lab-0.5.ready"
)
".venv\Scripts\python.exe" scripts\weights.py
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -m backend.web
if errorlevel 1 goto failed
exit /b 0
:create_venv
py -3.11 -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>&1
if not errorlevel 1 (
  py -3.11 -m venv .venv
  if not errorlevel 1 exit /b 0
)
py -3 -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>&1
if not errorlevel 1 (
  py -3 -m venv .venv
  if not errorlevel 1 exit /b 0
)
python -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>&1
if not errorlevel 1 (
  python -m venv .venv
  if not errorlevel 1 exit /b 0
)
echo No usable Python 3.11 or newer was found. Install Python and enable its launcher or PATH option.
exit /b 1

:failed
echo Unable to start. Check Python 3.11+ and the error above.
pause
exit /b 1
