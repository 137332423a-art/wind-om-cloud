@echo off
rem Wind OM Ledger Platform - local server launcher (port 8800)
cd /d "%~dp0"
echo ================================================
echo  Wind OM Ledger Platform
echo  Local server: http://localhost:8800
echo  Keep this window OPEN while using the site.
echo  Close this window to stop the server.
echo ================================================
netstat -ano | findstr ":8800" | findstr "LISTENING" >nul 2>nul
if %errorlevel%==0 (
  echo  Server is already running. Opening the site...
  start "" "http://localhost:8800/"
  goto :end
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:8800/"
  python -m http.server 8800 --bind 127.0.0.1
  goto :end
)
where py >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:8800/"
  py -m http.server 8800 --bind 127.0.0.1
  goto :end
)
echo [ERROR] Python not found. Please install Python 3 first (python.org),
echo         or open index.html with any static server you like.
pause
:end
