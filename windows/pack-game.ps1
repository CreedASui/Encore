#Requires -Version 7.0
# Convert the pinned content release and this checkout's concert resources to a
# finished stage. Only the resulting resource is embedded in the Windows game.
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$files = @(
    'Concert.js', 'BoardFx.js', 'Scenes.js',
    'Corsair.json', 'Corsair.mp3', 'Corsair.png',
    'Voltage.json', 'Voltage.mp3', 'Voltage.png',
    'Aurora.json', 'Aurora.mp3', 'Aurora.png'
)
$resources = $files | ForEach-Object { "/resource:$_,$_" }
$work = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString('N'))
$helper = Join-Path $work 'Pack.exe'
Push-Location -LiteralPath $PSScriptRoot
try {
    $null = New-Item -Path $work -ItemType Directory
    & $compiler /nologo /codepage:65001 /target:exe /platform:x64 /optimize+ "/out:$helper" Pack.cs Concert.cs $resources
    if ($LASTEXITCODE -ne 0) { throw 'Could not compile the stage packer.' }
    & $helper (Join-Path $PSScriptRoot 'Base.html.gz') $work
    if ($LASTEXITCODE -ne 0) { throw 'Could not prepare the Encore stage.' }
    foreach ($name in 'Stage.html.gz', 'StageDigest.h') {
        [IO.File]::Move((Join-Path $work $name), (Join-Path $PSScriptRoot $name), $true)
    }
} finally {
    Pop-Location
    if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
}
