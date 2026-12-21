@echo off
chcp 65001 >nul
echo 正在启动赛琳娜本机战双语音只读提取助手...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0extract-pgr-selena-voices.ps1"
echo.
pause
