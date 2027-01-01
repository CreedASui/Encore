#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for f in test.cpp test_title.cpp test_session.cpp test_launch.cpp; do
    g++ -std=c++17 -Wall -Wextra -Werror -pedantic -fsanitize=undefined "$f" -o "$tmp/check"
    "$tmp/check"
done
g++ -std=c++17 -fshort-wchar -Wall -Wextra -Werror test_title.cpp -o "$tmp/check"
"$tmp/check"
