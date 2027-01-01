#!/bin/sh
set -eu
cd "$(dirname "$0")"
: "${ZIG:=zig}"
"$ZIG" cc -target x86_64-windows-gnu -std=c++17 -fno-exceptions -nostdlib++ -Os -s -DUNICODE -D_UNICODE -U_WIN32_WINNT -D_WIN32_WINNT=0x0A00 -Wall -Wextra -Wno-missing-field-initializers -shared Play.cpp Encore.rc -luser32 -lshell32 -lcomdlg32 -ladvapi32 -lbcrypt -lgdi32 -o Encore.Input.dll
