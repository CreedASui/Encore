$ErrorActionPreference='Stop'
$compiler="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$inputs='Concert.js','BoardFx.js','Scenes.js','Aurora.json','Aurora.mp3','Aurora.png','Voltage.json','Voltage.mp3','Voltage.png','Corsair.json','Corsair.mp3','Corsair.png'
$assets=$inputs | ForEach-Object { "/resource:$_,$_" }
& $compiler /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ /win32icon:Encore.ico /out:Encore-Play.exe /r:System.Windows.Forms.dll Edition.cs Concert.cs $assets
if ($LASTEXITCODE -ne 0) {throw 'C# compilation failed'}
