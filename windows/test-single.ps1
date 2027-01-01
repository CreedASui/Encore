#requires -Version 7.0
# Run with pwsh on windows-latest after building Encore.exe and installing Playwright.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 3.0
if (!$IsWindows) { throw 'The native launch test requires Windows.' }

$source = Join-Path $PSScriptRoot 'Encore.exe'
$packed = Join-Path $PSScriptRoot 'Stage.html.gz'
$stage = Join-Path $env:LOCALAPPDATA 'EncorePlay\Stage\Encore.html'
$hadStage = Test-Path -LiteralPath $stage
$originalHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
$runDir = Join-Path ([IO.Path]::GetTempPath()) ('Encore été ' + [guid]::NewGuid().ToString('N'))
$game = Join-Path $runDir 'Encore.exe'
$receipt = Join-Path $runDir 'checked.txt'

# Independently compare the actual playable bytes with the CI build input.
$gzip = [IO.Compression.GZipStream]::new([IO.File]::OpenRead($packed), [IO.Compression.CompressionMode]::Decompress)
try {
    $stageHash = (Get-FileHash -InputStream $gzip -Algorithm SHA256).Hash
} finally { $gzip.Dispose() }

function Assert-SingleDownload {
    $items = @(Get-ChildItem -LiteralPath $runDir -Force)
    if ($items.Count -ne 1 -or $items[0].Name -cne 'Encore.exe' -or $items[0].PSIsContainer) {
        throw "Extra or missing files in game folder. Found $($items.Name -join ', ')"
    }
    if ((Get-FileHash -LiteralPath $game).Hash -ne $originalHash) { throw 'Offline copy changed.' }
}

function Assert-Stage {
    if ((Get-FileHash -LiteralPath $stage).Hash -ne $stageHash) {
        throw 'Decompressed stage differs from the embedded game.'
    }
}

function Invoke-PackageCheck {
    $test = Start-Process -FilePath $game -WorkingDirectory $runDir -ArgumentList '--check-package' -PassThru
    try {
        if (!$test.WaitForExit(120000)) { throw 'Package check timed out.' }
        if ($test.ExitCode -ne 0 -or !(Test-Path -LiteralPath $receipt -PathType Leaf)) {
            throw "Package check failed with exit code $($test.ExitCode)."
        }
    } finally {
        if (!$test.HasExited) { $test.Kill($true); [void]$test.WaitForExit(5000) }
        $test.Dispose()
    }
    $page = [IO.File]::ReadAllText($receipt, [Text.Encoding]::UTF8).Trim()
    if (![IO.Path]::IsPathFullyQualified($page) -or [IO.Path]::GetFullPath($page) -ne $stage) {
        throw 'The package check did not select the expected game cache.'
    }
    Remove-Item -LiteralPath $receipt
    Assert-SingleDownload
    Assert-Stage
}

function Test-OfflineLaunch {
    $old = @(Get-Process -Name chrome,msedge -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $window = $null
    $player = Start-Process -FilePath $game -WorkingDirectory $runDir -ArgumentList '--offline' -PassThru
    try {
        $deadline = [DateTime]::UtcNow.AddSeconds(90)
        do {
            Start-Sleep -Milliseconds 500
            if ($player.HasExited) { throw "Offline launch quit early with code $($player.ExitCode)." }
            $window = Get-Process -Name chrome,msedge -ErrorAction SilentlyContinue |
                Where-Object { $_.Id -notin $old -and $_.MainWindowTitle -match 'ENCORE \[5\]' } |
                Select-Object -First 1
        } until ($window -or [DateTime]::UtcNow -ge $deadline)
        if (!$window) {
            $player.Refresh()
            throw "No new ENCORE [5] app window within 90 seconds. Host window '$($player.MainWindowTitle)'."
        }
        Assert-SingleDownload
        Assert-Stage
        Write-Host "PASS: Standalone Encore.exe reached '$($window.MainWindowTitle)' offline from an accented path."
    } finally {
        if ($window -and !$window.HasExited) { [void]$window.CloseMainWindow() }
        if (!$player.WaitForExit(6500)) { $player.Kill($true); [void]$player.WaitForExit(5000) }
        $player.Dispose()
    }
    Assert-SingleDownload
}

function Test-GameCharts {
    # ArgumentList preserves spaces in the absolute page path. Inherit the runner's log streams.
    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $start.WorkingDirectory = $PSScriptRoot
    $start.UseShellExecute = $false
    $start.ArgumentList.Add('test-board.cjs')
    $start.ArgumentList.Add($stage)
    $start.ArgumentList.Add('menu.png')
    $node = [Diagnostics.Process]::Start($start)
    try {
        if (!$node.WaitForExit(720000)) { throw 'Browser rehearsal exceeded 12 minutes.' }
        if ($node.ExitCode -ne 0) { throw "Browser rehearsal failed with exit code $($node.ExitCode)." }
    } finally {
        if (!$node.HasExited) { $node.Kill($true); [void]$node.WaitForExit(5000) }
        $node.Dispose()
    }
}

[void][IO.Directory]::CreateDirectory($runDir)
try {
    Copy-Item -LiteralPath $source -Destination $game
    Assert-SingleDownload
    Invoke-PackageCheck
    Write-Host 'PASS: The sole executable unpacked the exact game page and passed native controller checks.'
    if (!$hadStage -and $env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted') {
        # Only perturb a cache generated by this test on a disposable hosted runner.
        # Flip a byte without changing length, so a size-only check would fail here.
        $stream = [IO.File]::Open($stage, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite)
        try {
            $stream.Position = [long]($stream.Length / 2)
            $byte = $stream.ReadByte()
            $stream.Position -= 1
            $stream.WriteByte([byte]($byte -bxor 1))
        } finally { $stream.Dispose() }
        if ((Get-FileHash -LiteralPath $stage).Hash -eq $stageHash) { throw 'Cache damage simulation failed.' }
        Invoke-PackageCheck
        Write-Host 'PASS: Corrupted same-size cache recovered from the standalone executable.'
    }
    Test-OfflineLaunch
    Test-GameCharts
    Assert-SingleDownload
    Write-Host 'PASS: After offline play, the download folder still contains exactly one unchanged Encore.exe.'
} finally {
    Remove-Item -LiteralPath $runDir -Recurse -Force -ErrorAction SilentlyContinue
}
