@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "PYW=%LOCALAPPDATA%\Python\pythoncore-3.14-64\pythonw.exe"
if exist "%PYW%" (start "" "%PYW%" server.py) else (start "" /min py -3 server.py)
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8766/index.html"
