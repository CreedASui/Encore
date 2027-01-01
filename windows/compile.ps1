$ErrorActionPreference='Stop'
$compiler="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /win32icon:Encore.ico /out:Encore-Play.exe /r:System.Windows.Forms.dll Edition.cs
if ($LASTEXITCODE -ne 0) {throw 'C# compilation failed'}
