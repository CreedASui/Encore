# Run from the windows directory after compile.ps1 and launcher verification.
$ErrorActionPreference='Stop'
$gameHash='fde940d0a6b437edc5d84ee6133143f7fc947392ac27ccc7b1df86ac8e1bade4'
$asset='Encore-Play-Windows.zip'
$names=@('Encore-Play.exe','Encore.exe','Encore.Input.dll','PLAY.txt')
if ((Get-FileHash Encore.exe).Hash -ne $gameHash) {throw 'Unexpected Encore.exe'}
if ((Get-Item Encore-Play.exe).Length -lt 12000000) {throw 'Embedded concert assets missing'}
foreach($name in $names[0..2]){
   $stream=[IO.File]::OpenRead((Resolve-Path $name))
   try {
     if (($stream.ReadByte() -ne 77) -or ($stream.ReadByte() -ne 90)) {throw "Invalid binary $name"}
   } finally { $stream.Dispose() }
}
Compress-Archive -LiteralPath $names -DestinationPath $asset -CompressionLevel Optimal
$test=Join-Path $env:RUNNER_TEMP 'Encore Play extracted'
Expand-Archive -LiteralPath $asset -DestinationPath $test
if (@(Get-ChildItem $test -Force).Count -ne 4) {throw 'Wrong file count'}
foreach($name in $names) {
  if ((Get-FileHash $name).Hash -ne (Get-FileHash (Join-Path $test $name)).Hash) {throw "Bad ZIP entry $name"}
}
$p=Start-Process (Join-Path $test 'Encore-Play.exe') -WorkingDirectory $test -ArgumentList '--check-package' -PassThru -Wait
if ($p.ExitCode -ne 0 -or !(Test-Path (Join-Path $test 'checked.txt'))) {throw "Extracted game failed $($p.ExitCode)"}
$sha=(Get-FileHash $asset).Hash.ToLowerInvariant()
Write-Host "PASS: 4 verified files, extracted launcher, $asset SHA-256 $sha"
"sha256=$sha" | Out-File -FilePath $env:GITHUB_OUTPUT -Encoding utf8 -Append
