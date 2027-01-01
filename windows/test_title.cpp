#include "Title.h"
#include <assert.h>
#include <stdio.h>

int main() {
    const wchar_t *yes[] = {
        L"ENCORE", L"  Encore \t", L"Encore \u00b7 A Midnight Concerto",
        L"Encore \u2014 A Midnight Concerto - Google Chrome",
        L"ENCORE - Google Chrome", L"ENCORE - Microsoft\u200b Edge",
        L"\u266a ENCORE: A MIDNIGHT CONCERTO - Personal - Microsoft Edge",
        L"\u266b Encore - Work - Microsoft Edge",
        L"\u25b6\ufe0f Encore | A Midnight Concerto - Profil 12 - Microsoft Edge",
        L"\U0001f3b6 ENCORE\u2013A Midnight Concerto - Microsoft Edge",
        L"\U0001f50a\u00a0Encore - Personnel - Microsoft Edge",
        L"Encore and 1 more page - Microsoft Edge",
        L"ENCORE and 2 more pages - Personal - Microsoft Edge",
        L"Encore et 3 autres pages - Personnel - Microsoft Edge",
        L"Encore - Profile 1 - Microsoft Edge"
    };
    const wchar_t *no[] = {
        nullptr, L"", L"\t\u00a0 ", L"\u266a", L"en", L"ENCORE.exe",
        L"Encore - GitHub - Google Chrome", L"CreedASui/Encore - Microsoft Edge",
        L"Downloads - Encore", L"Encore - Google Search - Google Chrome",
        L"Encore - Recherche Google - Microsoft Edge", L"ChatGPT - Encore",
        L"EncoreRiff.exe", L"Encore - profile - Microsoft Edge",
        L"Encore - A Midnight Concerto - GitHub - Microsoft Edge",
        L"Encore - Google Chrome - ChatGPT", L"Encore - A Midnight Concertos",
        L"Encore and 1 more page", L"Encore and more pages - Microsoft Edge",
        L"Encore - Personal", L"Encore! - Microsoft Edge", L"Encore-"
    };
    for (auto s : yes) assert(isEncoreTitle(s));
    for (auto s : no) assert(!isEncoreTitle(s));
    int lanes=0;
    assert(isEncoreTitle(L"ENCORE [5] - Google Chrome",&lanes) && lanes==5);
    assert(isEncoreTitle(L"ENCORE [4] - Personal - Microsoft Edge",&lanes) && lanes==4);
    assert(!isEncoreTitle(L"ENCORE [5] - GitHub"));
    wchar_t longTitle[1024] = L"Encore";
    for (int i = 6; i < 1023; ++i) longTitle[i] = L'z';
    assert(!isEncoreTitle(longTitle));
    puts("PASS: Encore titles, icons, browser suffixes, unrelated titles, null and oversized titles");
}
