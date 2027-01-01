#pragma once
#include <string.h>

// Use only for an already identified browser. Match the whole caption so
// e.g. a GitHub release or a search for Encore doesn't receive guitar keys.
inline bool isEncoreTitle(const wchar_t *title, int *lanes=nullptr) {
    if (!title) return false;
    char s[512];
    unsigned n = 0;
    bool space = false;
    for (; *title; ++title) {
        unsigned c = *title;
        // Windows uses UTF-16. Linux test builds use 32-bit wchar_t.
        if (c >= 0xd800 && c <= 0xdbff && title[1] >= 0xdc00 && title[1] <= 0xdfff)
            c = 0x10000 + (c - 0xd800) * 1024 + (*++title - 0xdc00);
        if (c == 0x200b || c == 0xfe0f || c == 0xfe0e) continue;
        if (c == ' ' || c == '\t' || c == 0xa0 || c == 0x202f) {
            space = n != 0;
            continue;
        }
        if (!n && (c == 0x266a || c == 0x266b || c == 0x25b6 || c == 0x25ba ||
                   c == 0x23f5 || c == 0x23f8 || c == 0x23ef ||
                   c == 0x1f3b5 || c == 0x1f3b6 || (c >= 0x1f507 && c <= 0x1f50a)))
            continue;
        if (c == 0x2013 || c == 0x2014 || c == 0xb7 || c == 0x2022 ||
            c == '|' || c == ':') c = '-';
        if (c > 127 || n + 2 >= sizeof s) return false;
        if (space && c != '-' && s[n - 1] != '-') s[n++] = ' ';
        space = false;
        s[n++] = static_cast<char>((c >= 'A' && c <= 'Z') ? c + 32 : c);
    }
    s[n] = 0;
    const char *p = s;
    auto take = [&](const char *text) {
        const auto len = strlen(text);
        if (strncmp(p, text, len) != 0) return false;
        p += len;
        return true;
    };
    if (!take("encore")) return false;
    if(take(" [5]")){if(lanes)*lanes=5;}
    else if(take(" [4]")){if(lanes)*lanes=4;}
    else take("-a midnight concerto");
    if (!*p || !strcmp(p, "-google chrome")) return true;
    // Edge can append a tab count and profile label before its name.
    auto number = [&]() {
        const char *start = p;
        while (*p >= '0' && *p <= '9') ++p;
        return p != start;
    };
    if (take(" and ")) {
        if (!number() || !(take(" more pages") || take(" more page"))) return false;
    } else if (take(" et ")) {
        if (!number() || !(take(" autres pages") || take(" autre page"))) return false;
    }
    if (!strcmp(p, "-microsoft edge")) return true;
    if (take("-personal") || take("-personnel") || take("-work") || take("-travail"))
        return !strcmp(p, "-microsoft edge");
    if (take("-profile ") || take("-profil "))
        return number() && !strcmp(p, "-microsoft edge");
    return false;
}
