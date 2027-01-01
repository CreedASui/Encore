# Encore Play for Windows

The release download contains the original Encore.exe, Encore-Play.exe with the concert resources embedded, Encore.Input.dll and PLAY.txt. The Windows entry point is Edition.Main. It loads the bundled original launcher by its published hash and calls the launcher's own Prepare routine. Once that routine has accepted a game, Edition writes a separate playable copy under the current user's local application data and asks the existing OpenGame routine to open it. The signed installation and its manifest are never the output of this step.

## Run the source checks

Use Linux with g++, Bash, curl, coreutils and Zig 0.13.0. Run these from the windows directory.

```sh
./tests.sh
./get-header.sh
./build.sh
```

The pinned SDK header is a build dependency only. The native output is a 64-bit DLL. The launcher can also be built on Windows from the DLL in this branch. Simulated reports cover both fret rows, repeated strokes, chords, disconnects, resume, focus gating and browser title changes. A physical RIFFMASTER remains a separate hardware test.

## Build the launcher

From this directory on x64 Windows with .NET Framework 4.8 and Chrome or Edge, put the original [Encore.exe](https://github.com/CreedASui/Encore/releases/download/v2026.12.31.3/Encore.exe) beside the DLL. Use Windows PowerShell.

```powershell
./compile.ps1
$p = Start-Process .\Encore-Play.exe -ArgumentList '--check-package' -PassThru -Wait
if ($p.ExitCode -ne 0) { throw 'Launcher check failed' }
```

The package check writes checked.txt with the generated page's path. Run the following in a clean working copy with Node available.

```powershell
npm install --no-save --ignore-scripts playwright@1.56.1
node test-board.cjs (Get-Content checked.txt -Raw) menu.png
```

The browser test blocks external requests. It exercises both layouts, checks real playback start, simulates the 96 charts with a controlled clock, models the guitar's release and strike events, and renders the different acts. The Playwright clock changes are confined to that browser session. The Windows workflow separately starts a real game window, then packages the files, extracts them and reruns the launcher self-test. The ZIP checksum and its source workflow run are pinned before release.

## Songs and effects

The three new tracks are original Sound recordings. analyze.py reads the decoded recording, finds attacks, applies the piece-specific phrase and hold choices, and writes both layouts. To regenerate one chart, run this with ffmpeg on PATH and NumPy and SciPy installed.

```sh
python3 analyze.py Voltage.mp3 Voltage.json --profile Voltage
```

Each new track uses a full stereo mix. A miss temporarily crossfades to a quieter filtered copy of that mix. The original pieces keep their supplied backing tracks. The original Web Audio clock drives playback, note travel, holds, scenery and the soloist's bow.

Scenes.js handles the moving sets, performer rigs and extra animation above the original 13 stages. BoardFx.js handles engraved rails, texture, special notes and changes of act. Concert.js connects those layers to the game. Concert.cs identifies the corresponding integration points. When a game update changes a required hook, inspect the new version and repeat the Windows tests before publishing an updated Play ZIP.
