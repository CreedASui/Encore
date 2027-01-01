#!/bin/sh
# Dependency for source builds only. Microsoft's v0 SDK header stays external.
set -eu
cd "$(dirname "$0")"
if [ ! -f GameInput.h ]; then
    temp=$(mktemp)
    trap 'rm -f "$temp"' EXIT
    curl -fLsS 'https://raw.githubusercontent.com/microsoft/win32metadata/6d6617a8eee57d7c4f6c55d8c23e35064ea69b9e/generation/WinSDK/RecompiledIdlHeaders/um/GameInput.h' -o "$temp"
    echo "f8422ef2fa4307c1a6f2c34c77f470bf1d955cb61e901fbb30ff46cea71f8d3a  $temp" | sha256sum -c -
    cp "$temp" GameInput.h
fi
echo 'f8422ef2fa4307c1a6f2c34c77f470bf1d955cb61e901fbb30ff46cea71f8d3a  GameInput.h' | sha256sum -c -
