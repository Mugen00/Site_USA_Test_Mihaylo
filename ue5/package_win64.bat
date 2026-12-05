@echo off
setlocal enabledelayedexpansion
echo ========================================================================
echo  Jade Shatter (UE 5.8.4) - Win64 Auto-Setup ^& Standalone .EXE Packager
echo ========================================================================

set "SCRIPT_DIR=%~dp0"
set "UPROJECT=%SCRIPT_DIR%JadeShatter.uproject"
set "PY_SETUP=%SCRIPT_DIR%Scripts\setup_ue5_project.py"
set "BUILD_DIR=%SCRIPT_DIR%Build"

:: Use passed argument, pre-set UE_ROOT, HKLM 5.8 registry key, or standard Unreal Engine 5.8 folders
if not "%~1"=="" set "UE_ROOT=%~1"
if defined UE_ROOT (
    if exist "%UE_ROOT%\Engine\Build\BatchFiles\RunUAT.bat" goto :found_ue
)
set "UE_ROOT="
for /f "tokens=2*" %%A in ('reg query "HKLM\SOFTWARE\EpicGames\Unreal Engine\5.8" /v InstalledDirectory 2^>nul ^| findstr /i InstalledDirectory') do set "UE_ROOT=%%B"
if defined UE_ROOT (
    if exist "%UE_ROOT%\Engine\Build\BatchFiles\RunUAT.bat" goto :found_ue
)
set "UE_ROOT="
for %%D in ("C:\Program Files\Epic Games\UE_5.8" "C:\Program Files\Epic Games\UE_5.8.4" "D:\Program Files\Epic Games\UE_5.8" "E:\Program Files\Epic Games\UE_5.8" "D:\Epic Games\UE_5.8" "E:\Epic Games\UE_5.8" "C:\UnrealEngine\UE_5.8" "C:\Program Files\Epic Games\UE_5.7" "C:\Program Files\Epic Games\UE_5.6" "C:\Program Files\Epic Games\UE_5.5" "C:\Program Files\Epic Games\UE_5.4") do (
    if exist "%%~D\Engine\Build\BatchFiles\RunUAT.bat" (
        set "UE_ROOT=%%~D"
        goto :found_ue
    )
)

echo [ERROR] Unreal Engine 5.8.4 not found in standard folders or registry.
echo Pass UE path or set UE_ROOT manually, e.g.: package_win64.bat "C:\Program Files\Epic Games\UE_5.8"
exit /b 1

:found_ue
echo [1/4] Found Unreal Engine: "%UE_ROOT%"

echo [2/4] Compiling C++ Editor module...
call "%UE_ROOT%\Engine\Build\BatchFiles\Build.bat" JadeShatterEditor Win64 Development -Project="%UPROJECT%" -WaitMutex -NoHotReload -NoUBA -NoUbaLocal
if errorlevel 1 exit /b 1

echo [3/4] Importing SK_LinXuan_Tripo, 4 Weapons, 12 Animations ^& building L_RainCourtyard...
"%UE_ROOT%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "%UPROJECT%" -ExecutePythonScript="%PY_SETUP%" -nop4 -unattended -nosplash -NullRHI
if errorlevel 1 exit /b 1

echo [4/4] Packaging standalone Win64 Shipping .EXE to "%BUILD_DIR%"...
call "%UE_ROOT%\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun ^
  -project="%UPROJECT%" ^
  -noP4 -platform=Win64 -clientconfig=Shipping ^
  -cook -allmaps -build -stage -pak -archive -archivedirectory="%BUILD_DIR%" ^
  -utf8output -unattended

if errorlevel 1 exit /b 1
echo ========================================================================
echo  SUCCESS! Standalone executable: "%BUILD_DIR%\Windows\JadeShatter.exe"
echo ========================================================================
endlocal
