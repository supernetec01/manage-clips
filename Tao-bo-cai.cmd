@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "INSTALLER=Cach-Vu-Manage-Setup-0.5.0-x64.exe"
set "CACH_VU_INSTALLER_TMP=%CD%\%INSTALLER%.tmp"
set "CACH_VU_INSTALLER_SHA256=95338ccea2a8e10a9d706a66bc7793e315963abbd820cc93dc47c815cdf5824f"
if not exist "setup.part1" goto error
if not exist "setup.part2" goto error
if not exist "setup.part3" goto error
copy /b /y "setup.part1"+"setup.part2"+"setup.part3" "%CACH_VU_INSTALLER_TMP%" >nul || goto error
powershell.exe -NoProfile -Command "$ErrorActionPreference = 'Stop'; if ((Get-FileHash -LiteralPath $env:CACH_VU_INSTALLER_TMP -Algorithm SHA256).Hash -ne $env:CACH_VU_INSTALLER_SHA256) { exit 1 }" || goto error
move /y "%CACH_VU_INSTALLER_TMP%" "%INSTALLER%" >nul || goto error
echo Tao bo cai thanh cong: %INSTALLER%
echo Mo tep EXE trong thu muc nay de cai dat.
pause
popd
exit /b 0

:error
if exist "%CACH_VU_INSTALLER_TMP%" del /q "%CACH_VU_INSTALLER_TMP%"
echo Khong tao duoc bo cai. Hay giai nen lai toan bo tep ZIP vao thu muc co quyen ghi.
pause
popd
exit /b 1
