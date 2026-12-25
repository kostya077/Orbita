@echo off
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
if not exist node_modules call npm install
start "" /min cmd /c "timeout /t 6 >nul & start http://localhost:5173"
call npm run dev
pause
