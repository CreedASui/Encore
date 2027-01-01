# Building and publishing Encore

The Windows game is a native x64 host with one embedded concert page. The page contains the instruments, songs, artwork, charts, renderer and effects. The native host owns startup, update checks, cache validation, the loading screen and Xbox RIFFMASTER input. Chrome or Edge displays the local page in an app window.

## Build locally

Use a clean checkout on 64-bit Windows with PowerShell 7, the Visual Studio C++ x64 tools, a recent Windows SDK, the .NET Framework 4.8 compiler and vcpkg in classic mode. Install Chrome or Edge for playback. Run from the repository root.

```powershell
cd windows
./Build.ps1
```

Distribute only **windows/Encore.exe**. The C# packer, standalone tests and simulated update fixture are build tools. The finished program needs no companion launcher, custom DLL, server or separate song download.

The build takes the original 13 pieces from the pinned Encore.html.gz asset in release v2026.12.31.3. **Keep that historical release and its content asset available for rebuilds.** Players never have to fetch it. Build.ps1 checks the source SHA-256 and the pinned Microsoft GameInput header. It uses the static x64 zlib library and static C++ runtime.

Pack.cs and Concert.cs combine the original page and the new assets. Required edits must match the source exactly once. The packer verifies a round trip through gzip. Encore.rc embeds the result and StageDigest.h records its uncompressed size and hash. Main.cpp validates the local copy on every launch.

## Test

Use the **Encore standalone Windows build** workflow on main for a release build. It runs on a clean Windows runner with a fresh browser profile.

- Native tests exercise both fret rows, chords, repeated strums, navigation, disconnections, focus changes, session lifetime and window recognition.
- test-single.ps1 launches only Encore.exe from a directory with spaces and accents. The test checks offline startup and that no files appear next to the game. A disposable GitHub-hosted runner also tests repair after a same-length edit to a newly created cache.
- test-board.cjs and test-live.cjs exercise 16 pieces across three difficulties and two lane layouts. They check lane colors, scoring, holds, simulated guitar strokes, special lighting, the stage renderer and playback on the three new pieces. These tests use controlled input. They cannot confirm how a physical guitar feels or measure the latency of a particular display.
- test-upgrade.ps1 uses a separately compiled fixture and local update metadata. It rejects bad updates, simulates a denied final move, and replaces a running test build with the production game. The fixture and local feed paths are excluded from the published executable.

Use `Encore.exe --offline` to skip one startup check. The diagnostic `--check-package` creates checked.txt in the working directory with the cache path. The production `--check-channel` checks the current build against the public release, including the version, file size and SHA-256.

## Publish a future update

1. Edit the game on main or merge reviewed changes into main. Advance all three fields in windows/Version.h. For example, the first release on January 1, 2027 uses `2027010101`, `2027,1,1,1` and `"2027.01.01.01"`. Increase the two-digit sequence for another release that day.
2. Run [Encore standalone Windows build](https://github.com/CreedASui/Encore/actions/workflows/check.yml) on main. Inspect the checks and note the numeric run ID from its URL. The artifact is retained for five days.
3. Run [Release verified Encore for Windows](https://github.com/CreedASui/Encore/actions/workflows/release.yml) on main with the successful build run ID. The workflow compares the tested source and workflow with the current revision. It publishes the exact tested binary. Wait for both publication and the live Windows check to finish.
4. Keep linking to the [same player download](https://github.com/CreedASui/Encore/releases/latest/download/Encore.exe). Publish updates with this workflow so players always receive a compatible tag, executable and verification record. Avoid editing assets in place or publishing other packages as the latest release.

The updater reads this repository’s latest stable release over HTTPS. It requires a newer tag in the form `vYYYY.MM.DD.NN` and the matching Encore.exe asset URL. It checks the commit at the tag for a verified signature, GitHub Actions authorship and the GitHub signing account as committer. Its message binds the tag, file size and SHA-256. The download must also match its Windows version resource. This uses GitHub’s verification service and does not provide a Windows Authenticode certificate.

Encore stages the replacement next to its current executable, keeps a temporary backup during the swap and restarts from the original path. Use a writable local folder. The local game remains playable if the release service is unavailable. If Windows interrupts a swap and Encore.exe is missing, close Encore and rename the previous game from `Encore.exe.previous-<hash>.tmp` to `Encore.exe`, or download the current game again.

## Music and scenes

Concert.js connects the audio clock to the board and stage. Scenes.js animates the sets and performers. BoardFx.js draws the fretboard, special notes and transitions. The three additional pieces have stereo mixes. A miss temporarily filters and lowers the mix. The original pieces use their existing backing tracks.

The checked-in charts contain timings for all three difficulties and both lane layouts. To regenerate a chart, install FFmpeg, NumPy and SciPy and run from windows. Review the attacks and hold endings against the recording before publishing.

```sh
python3 analyze.py Voltage.mp3 Voltage.json --profile Voltage
```
