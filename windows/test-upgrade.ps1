#requires -Version 7.0
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$dir=Join-Path $env:RUNNER_TEMP ('Encore mise à jour '+[guid]::NewGuid().ToString('N'))
$null=New-Item -Type Directory -Path $dir
$exe=Join-Path $dir 'Encore.exe'
$bytes=(Get-Item Encore.exe).Length
$sha=(Get-FileHash Encore.exe).Hash.ToLowerInvariant()
$tag='v'+(Get-Item Encore.exe).VersionInfo.FileVersion
$feed=@{tag_name=$tag;prerelease=$false;draft=$false;assets=@(@{name='Encore.exe';size=$bytes;digest="sha256:$sha";state='uploaded';browser_download_url="https://github.com/CreedASui/Encore/releases/download/$tag/Encore.exe"})}
$proof=@{commit=@{message="Encore Windows x64 $tag $bytes sha256:$sha";verification=@{verified=$true;reason='valid'}};author=@{login='github-actions[bot]';id=41898282};committer=@{login='web-flow';id=19864447}}
$testHash=(Get-FileHash UpgradeTest.exe).Hash
function Write-Feeds {
    $feed | ConvertTo-Json -Depth 8 -Compress | Set-Content (Join-Path $dir 'feed.json') -Encoding utf8NoBOM
    $proof | ConvertTo-Json -Depth 8 -Compress | Set-Content (Join-Path $dir 'proof.json') -Encoding utf8NoBOM
}
function Run-Test([int]$Expected){
    Write-Feeds
    $job=Start-Process -FilePath $exe -ArgumentList '--test-update' -WorkingDirectory $dir -PassThru
    if (!$job.WaitForExit(120000)) {$job.Kill($true);throw 'Update test timed out'}
    if ($job.ExitCode -ne $Expected) {throw "Update status $($job.ExitCode), expected $Expected"}
    if ($Expected -eq 3 -and (Get-FileHash $exe).Hash -ne $testHash){throw 'Rejected update changed the installed game'}
}
try{
    Copy-Item UpgradeTest.exe $exe
    $file=Join-Path $dir 'fixture.bin'
    Copy-Item Encore.exe $file
    $proof.commit.verification.verified=$false
    Run-Test 3
    $proof.commit.verification.verified=$true
    $proof.author.id=0
    Run-Test 3
    $proof.author.id=41898282
    $proof.committer.id=0
    Run-Test 3
    $proof.committer.id=19864447
    'PASS: Rejected mismatched release author and committer independently'
    $feed.tag_name='v2026.12.31.01'
    $feed.assets[0].browser_download_url="https://github.com/CreedASui/Encore/releases/download/v2026.12.31.01/Encore.exe"
    Run-Test 3
    $feed.tag_name=$tag
    $feed.assets[0].browser_download_url="https://github.com/CreedASui/Encore/releases/download/$tag/Encore.exe"
    $writer=[IO.File]::OpenWrite($file)
    $writer.Seek(12000,0) | Out-Null
    $writer.Write([byte[]](1,2,3,4));$writer.Close()
    Run-Test 3
    [IO.File]::WriteAllText($file,'interrupted')
    Run-Test 3
    'PASS: Unverified, older, modified and incomplete downloads left the existing game intact'
    Copy-Item Encore.exe $file -Force
    $block=Join-Path $dir 'block-rename.test'
    Set-Content $block -Value 'Simulate Windows denying the second rename'
    Run-Test 3
    if (@(Get-ChildItem $dir -Filter '*.tmp').Count){throw 'Failed swap left temporary files'}
    Remove-Item $block
    'PASS: Denied final rename restored the previous executable and allowed a retry'
    Run-Test 0
    if ((Get-FileHash $exe).Hash -ne $sha){throw 'Executable replacement failed'}
    $prior=[IO.File]::ReadAllText((Join-Path $dir 'before.txt'))
    if ($prior -ne "$exe.previous-$($testHash.ToLowerInvariant()).tmp" -or (Get-FileHash $prior).Hash -ne $testHash){ throw 'Recovery file wrong' }
    $previous=$testHash.ToLowerInvariant()
    $proc=Start-Process -FilePath $exe -ArgumentList "--resume-update $previous" -PassThru -WorkingDirectory $dir
    try {
        for ($i=0; $i -lt 180 -and (Test-Path $prior); $i++) {Start-Sleep -Milliseconds 150}
        if ($proc.HasExited){throw "Updated program quit with $($proc.ExitCode)"}
    }finally{
        if (!$proc.HasExited){$proc.Kill($true);[void]$proc.WaitForExit(4000)}
    }
    if (@(Get-ChildItem $dir -Filter '*.tmp').Count){throw 'Update debris'}
    'PASS: A running native test build installed the actual release executable and cleaned up'
} finally {Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue}
