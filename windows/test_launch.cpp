#define ENCORE_FAKE_LAUNCH
// Exercise actual launchGame flow against a fake file chooser, process and per-user settings.
#include <cassert>
#include <cwchar>
#include <cstdio>
#include <string>
#include <map>
#include <vector>
using std::wstring;
using DWORD=unsigned long;
using BOOL=int;
using HANDLE=const wchar_t*;
constexpr unsigned RRF_RT_REG_SZ=1,REG_SZ=1,GENERIC_READ=1,FILE_SHARE_READ=1,
    OPEN_EXISTING=1,FILE_ATTRIBUTE_NORMAL=1,MB_ICONINFORMATION=0,MB_ICONWARNING=0,
    MB_YESNO=4,MB_DEFBUTTON2=256,MB_ICONERROR=0,IDYES=6,FALSE=0;
constexpr HANDLE INVALID_HANDLE_VALUE=nullptr;
struct STARTUPINFOW{unsigned size;};
struct PROCESS_INFORMATION{HANDLE hThread,hProcess;};
constexpr unsigned PathLen=2048;
const wchar_t *AppName=L"Encore Play";
const wchar_t *me=L"C:\\Games\\Encore-Play.exe";
const wchar_t *sibling=L"C:\\Games\\Encore.exe";
const wchar_t *elsewhere=L"C:\\Mes jeux\\Concert \u00e0 minuit\\Encore (1).exe";
const wchar_t *release=L"fde940d0a6b437edc5d84ee6133143f7fc947392ac27ccc7b1df86ac8e1bade4";
std::map<wstring,wstring> files,prefs;
std::vector<wstring> picks;
int ran=0,dialogs=0,warnings=0;
bool consent=false;
#define lstrcpyW wcscpy
#define lstrlenW wcslen
#define lstrcmpW wcscmp
#define lstrcmpiW wcscasecmp
static void storePref(const wchar_t *name,DWORD,const wchar_t *value,DWORD){prefs[name]=value;}
static bool readPref(const wchar_t *name,DWORD,void *buf,DWORD){
    if(!prefs.count(name))return false;
    wcscpy((wchar_t*)buf,prefs[name].c_str());return true;
}
static bool digest(HANDLE file,wchar_t (&out)[65]){wcscpy(out,files[file].c_str());return true;}
static bool pickGame(wchar_t (&path)[PathLen]){
    ++dialogs;
    if(picks.empty())return false;
    wcscpy(path,picks.front().c_str());picks.erase(picks.begin());return true;
}
static DWORD GetModuleFileNameW(void*,wchar_t *path,DWORD){wcscpy(path,me);return wcslen(me);}
static HANDLE CreateFileW(const wchar_t *p,DWORD,DWORD,void*,DWORD,DWORD,void*){
    return files.count(p)?p:nullptr;
}
static int MessageBoxW(void*,const wchar_t*,const wchar_t*,unsigned flags){
    if(flags&MB_YESNO)++warnings;
    return consent?IDYES:0;
}
static void CloseHandle(HANDLE){}
static DWORD GetLastError(){return 0;}
static BOOL CreateProcessW(const wchar_t *p,wchar_t *cmd,void*,void*,BOOL,DWORD,void*,const wchar_t *dir,STARTUPINFOW*,PROCESS_INFORMATION*){
    assert(files.count(p));assert(wstring(cmd)==L"\""+wstring(p)+L"\"");
    assert(wstring(dir)==wstring(p).substr(0,wstring(p).find_last_of(L'\\')+1));
    ++ran;return true;
}
#include "Launch.h"
int main(){
    files[sibling]=release;
    assert(launchGame(false)&&ran==1&&dialogs==0&&prefs[L"Game"]==sibling);
    files.clear();files[elsewhere]=release;picks={me,elsewhere};
    assert(launchGame(false)&&ran==2&&dialogs==2&&prefs[L"Game"]==elsewhere);
    assert(launchGame(false)&&ran==3&&dialogs==2);
    files[elsewhere]=L"changed";picks={elsewhere};
    assert(!launchGame(false)&&ran==3&&warnings==1);
    consent=true;picks={elsewhere};assert(launchGame(true)&&ran==4&&warnings==2);
    assert(launchGame(false)&&ran==5&&warnings==2);
    prefs.clear();files[sibling]=L"unknown";
    assert(!launchGame(false)&&ran==5);
    puts("PASS: adjacent game, moved file, self-selection, Unicode path, remembered game, version change, cancel");
}
