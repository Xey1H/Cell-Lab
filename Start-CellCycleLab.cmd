@echo off
setlocal
cd /d "%~dp0"
if not exist "frontend\dist\index.html" (
  echo This launcher requires the built UI. Run npm --prefix frontend run build or use the Windows package.
  goto failed
)
if not exist ".venv\Scripts\python.exe" (
  py -3.11 -m venv .venv
  if errorlevel 1 goto failed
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
:failed
echo Unable to start. Check Python 3.11 and the error above.
pause
exit /b 1
