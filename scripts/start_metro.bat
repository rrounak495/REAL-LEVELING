@echo off
set REACT_NATIVE_PACKAGER_HOSTNAME=10.63.80.174
cd /d "%~dp0\..\apps\mobile"
npx expo start --dev-client -c
