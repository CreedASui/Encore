#pragma once

// Encore's native host and game share one executable and one message loop.
int RunConcert();
int TestControls();
void ConcertStage(const wchar_t *message);

// The embedded game owns its update check and opens the concert window.
// Returning false tells the controller to clean up and leave the process.
bool StartConcert();
