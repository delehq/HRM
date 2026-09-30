@echo off
cd /d "%~dp0"
where dotnet >nul 2>nul
if errorlevel 1 (
  echo Install the .NET 10 SDK first: https://dotnet.microsoft.com/download
  pause
  exit /b 1
)
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or newer first: https://nodejs.org
  pause
  exit /b 1
)
if not exist frontend\node_modules (
  call npm.cmd --prefix frontend ci
  if errorlevel 1 exit /b 1
)
call npm.cmd --prefix frontend run build
if errorlevel 1 exit /b 1
echo.
echo PeopleFlow HRM: http://localhost:5080
echo Login: admin@peopleflow.local / Demo@12345
echo Keep this window open while presenting. Press Ctrl+C to stop.
echo.
dotnet run --project backend --no-launch-profile --urls http://localhost:5080
