#Requires -Version 7.0
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!(Test-Path Base.html.gz)) {
    Invoke-WebRequest -Uri 'https://github.com/CreedASui/Encore/releases/download/v2026.12.31.3/Encore.html.gz' -OutFile Base.html.gz
}
if ((Get-FileHash Base.html.gz).Hash -ne 'b1ba8e5a0deafd73dcc6f9e650c2640d7b7d330724c5a0830fe4fcdcb38cd53f') {throw 'Base release mismatch'}
if (!(Test-Path GameInput.h)) {
    Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/microsoft/win32metadata/6d6617a8eee57d7c4f6c55d8c23e35064ea69b9e/generation/WinSDK/RecompiledIdlHeaders/um/GameInput.h' -OutFile GameInput.h
}
if ((Get-FileHash GameInput.h).Hash -ne 'f8422ef2fa4307c1a6f2c34c77f470bf1d955cb61e901fbb30ff46cea71f8d3a') { throw 'GameInput header mismatch' }
./pack-game.ps1
$env:VCPKG_DISABLE_METRICS='1'
if (!$env:VCPKG_INSTALLATION_ROOT) { $env:VCPKG_INSTALLATION_ROOT=Split-Path (Get-Command vcpkg.exe).Source }
$root=$env:VCPKG_INSTALLATION_ROOT
$libs=Join-Path $root 'installed\x64-windows-static'
if (!(Test-Path "$libs\include\zlib.h")) {
    & "$root\vcpkg.exe" install zlib:x64-windows-static --disable-metrics
    if ($LASTEXITCODE -ne 0) {throw 'zlib setup failed'}
}
$vs = & "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (!$vs) {throw 'Visual C++ x64 tools required'}
Import-Module "$vs\Common7\Tools\Microsoft.VisualStudio.DevShell.dll"
Enter-VsDevShell -VsInstallPath $vs -SkipAutomaticLocation -DevCmdArguments '-arch=x64 -host_arch=x64'
$common=@('/nologo','/O2','/MT','/std:c++20','/Zc:char8_t-','/EHsc','/utf-8','/DUNICODE','/D_UNICODE','/D_WIN32_WINNT=0x0A00','/D_CRT_SECURE_NO_WARNINGS','/guard:cf',"/I$libs\include")
foreach ($unit in @('test','test_session','test_title')) {
    & cl.exe @common "$unit.cpp" "/Fe:$unit.exe"
    if ($LASTEXITCODE -ne 0) {throw "Test build failed $unit"}
    & ".\$unit.exe"
    if ($LASTEXITCODE -ne 0) {throw "Test failed $unit"}
}
& rc.exe /nologo Encore.rc
if ($LASTEXITCODE -ne 0) {throw 'Resources failed'}
& cl.exe @common /c Play.cpp Main.cpp Update.cpp
if ($LASTEXITCODE -ne 0) {throw 'Game compilation failed'}
$zlib=@(Get-ChildItem "$libs\lib" -File -Filter '*.lib' | Where-Object {$_.Name -match '^(lib)?z(lib)?(s|static)?\.lib$'})
if ($zlib.Count -ne 1) { Get-ChildItem "$libs\lib";throw 'Cannot resolve static zlib library' }
Write-Output "Linking $($zlib[0].FullName)"
$linkArgs=@('Play.obj','Update.obj','Encore.res',$zlib[0].FullName,'windowsapp.lib','ole32.lib','shell32.lib','user32.lib','advapi32.lib','gdi32.lib','bcrypt.lib','winhttp.lib','shlwapi.lib','version.lib','/nologo','/SUBSYSTEM:WINDOWS','/DYNAMICBASE','/NXCOMPAT','/guard:cf','/HIGHENTROPYVA','/OPT:REF','/OPT:ICF','/INCREMENTAL:NO')
& link.exe Main.obj @linkArgs /OUT:Encore.exe
if ($LASTEXITCODE -ne 0) {throw 'Game link failed'}
& dumpbin.exe /dependents Encore.exe
& cl.exe @common /DENCORE_UPDATE_TEST /c Update.cpp Main.cpp
if ($LASTEXITCODE -ne 0) {throw 'Test updater compile failed'}
$testLink=$linkArgs | Where-Object { $_ -notin @('Update.obj','Encore.res') }
& link.exe Main.obj Update.obj @testLink /OUT:UpgradeTest.exe
if ($LASTEXITCODE -ne 0) {throw 'Test updater link failed'}
