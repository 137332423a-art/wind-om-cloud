@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo  Push wind OM platform to GitHub
echo  Repository: 137332423a-art/wind-om-cloud
echo ================================================

set "GIT_EXE="
where git >nul 2>nul
if not errorlevel 1 set "GIT_EXE=git"

if not defined GIT_EXE if exist "C:\Program Files\Git\cmd\git.exe" set "GIT_EXE=C:\Program Files\Git\cmd\git.exe"
if not defined GIT_EXE if exist "%LOCALAPPDATA%\Programs\Git\cmd\git.exe" set "GIT_EXE=%LOCALAPPDATA%\Programs\Git\cmd\git.exe"

if not defined GIT_EXE (
  echo.
  echo [ERROR] Git not found.
  echo Install Git for Windows or check:
  echo C:\Program Files\Git\cmd\git.exe
  pause
  exit /b 1
)

echo Using Git: %GIT_EXE%
"%GIT_EXE%" remote remove origin >nul 2>nul
"%GIT_EXE%" remote add origin https://github.com/137332423a-art/wind-om-cloud.git
"%GIT_EXE%" push -u origin main

if errorlevel 1 (
  echo.
  echo [ERROR] Push failed. Complete the GitHub login prompt and run this file again.
  pause
  exit /b 1
)

echo.
echo Push completed.
start "" "https://github.com/137332423a-art/wind-om-cloud/settings/pages"
echo.
echo In GitHub Pages settings, set Source to "GitHub Actions".
pause
