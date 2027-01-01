#include "Launch.h"
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <shellapi.h>
#include <wchar.h>
#include "Splash.h"
#include "Input.h"
#include "Title.h"

#ifdef _MSC_VER
#pragma comment(lib, "user32.lib")
#pragma comment(lib, "shell32.lib")
#pragma comment(lib, "advapi32.lib")
#pragma comment(lib, "gdi32.lib")
#endif

namespace {
// Keep existing controls and any manually linked window after an upgrade.
constexpr wchar_t SettingsKey[]=L"Software\\EncorePlay";
constexpr wchar_t AppName[]=L"Encore";
constexpr unsigned PathLen=2048;
void storePref(const wchar_t *name,DWORD type,const void *p,DWORD bytes){
    RegSetKeyValueW(HKEY_CURRENT_USER,SettingsKey,name,type,p,bytes);
}
bool readPref(const wchar_t *name,DWORD fmt,void *p,DWORD bytes){
    return RegGetValueW(HKEY_CURRENT_USER,SettingsKey,name,fmt,nullptr,p,&bytes)==ERROR_SUCCESS;
}

struct InstanceLock {
    HANDLE handle;
    explicit InstanceLock(const wchar_t *name):handle(CreateMutexW(nullptr,FALSE,name)){}
    InstanceLock(const InstanceLock&)=delete;
    InstanceLock& operator=(const InstanceLock&)=delete;
    ~InstanceLock(){if(handle)CloseHandle(handle);}
};

bool openStage(){
    Splash::show();
    if(StartConcert())return true;
    Splash::close();
    return false;
}

constexpr int modifiers[]={VK_SHIFT,VK_CONTROL,VK_MENU,VK_LWIN,VK_RWIN};
constexpr UINT Tray=WM_APP+1;
constexpr wchar_t ClassName[]=L"Encore.ConcertHost.1";
constexpr UINT Relaunch=WM_APP+2;
enum Command { Four=1, Five, Strum, Tap, Help, Quit };
HWND host=nullptr, game=nullptr;
DWORD gamePid=0;
wchar_t extra[512]={};
bool playing=false, closing=false, modal=false, hotkey=false, failed=false;
UINT taskbarCreated=0;
NOTIFYICONDATAW tray={};
Controls controls;
Riffmaster guitar;
Lifetime lifetime;
unsigned sent=0;
ULONGLONG nextScan=0;
bool warned=false,autoLanes=false;

bool getCaption(HWND w,wchar_t (&title)[512]){
    int n=GetWindowTextW(w,title,512);
    return n>0 && n<511;
}
bool recognized(const wchar_t *title){
    return isEncoreTitle(title) || (extra[0] && !lstrcmpW(extra,title));
}
bool isBrowser(HWND w,DWORD &pid){
    if(!w||!GetWindowThreadProcessId(w,&pid))return false;
    wchar_t cls[64]={};
    if(!GetClassNameW(w,cls,64) || wcsncmp(cls,L"Chrome_WidgetWin_",17))return false;
    HANDLE proc=OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION,FALSE,pid);
    if(!proc)return false;
    wchar_t path[PathLen]={};
    DWORD size=PathLen;
    BOOL ok=QueryFullProcessImageNameW(proc,0,path,&size);
    CloseHandle(proc);
    const wchar_t *name=ok?wcsrchr(path,L'\\'):nullptr;
    return name && (!lstrcmpiW(name+1,L"chrome.exe")||!lstrcmpiW(name+1,L"msedge.exe"));
}
bool current(){
    if(!game||GetForegroundWindow()!=game||IsIconic(game)||modal)return false;
    DWORD pid=0;GetWindowThreadProcessId(game,&pid);
    wchar_t title[512];
    return pid==gamePid && getCaption(game,title) && recognized(title);
}
void keys(unsigned bits){
    if(bits && (!current()||failed))bits=0;
    WORD codes[]={ 'D','F',VK_SPACE,'J','K',VK_UP,VK_DOWN,VK_LEFT,VK_RIGHT,VK_RETURN,VK_ESCAPE };
    if(!controls.player.five){codes[2]='J';codes[3]='K';}
    INPUT events[11]={};
    UINT count=0;
    for(int phase=0;phase<2;++phase){
        for(int i=0;i<11;++i){
            unsigned mask=1u<<i;
            if(!((bits^sent)&mask) || bool(bits&mask)!=bool(phase))continue;
            INPUT &e=events[count++];
            e.type=INPUT_KEYBOARD;
            e.ki.wVk=codes[i];
            e.ki.wScan=(WORD)MapVirtualKeyW(codes[i],MAPVK_VK_TO_VSC);
            if(i>=5 && i<=8)e.ki.dwFlags|=KEYEVENTF_EXTENDEDKEY;
            if(!phase)e.ki.dwFlags|=KEYEVENTF_KEYUP;
        }
    }
    if(count && SendInput(count,events,sizeof(INPUT))!=count){
        failed=true;sent|=bits;
        return;
    }
    sent=bits;
}
void pauseKeys(){
    controls.suspend(keys);
    if(sent)keys(0);
    playing=false;
}
void scan(){
    ULONGLONG now=GetTickCount64();
    HWND w=GetForegroundWindow();
    DWORD pid=0;
    wchar_t title[512]={};
    if(w && w!=game && getCaption(w,title) && recognized(title) && isBrowser(w,pid)){
        pauseKeys();game=w;gamePid=pid;
    }
    bool exists=game && IsWindow(game) && GetWindowThreadProcessId(game,&pid) && pid==gamePid;
    if(exists && getCaption(game,title) && recognized(title)){
        if(!lifetime.linked)Splash::ready();
        lifetime.found(now);
        int lanes=0;
        autoLanes=isEncoreTitle(title,&lanes) && lanes!=0;
        if(autoLanes && controls.player.five!=(lanes==5)){
            pauseKeys();
            if(!sent)controls.player.five=lanes==5;
        }
    }
    if(lifetime.expired(now,exists))closing=true;
    playing=current();
    if(!playing)pauseKeys();
}
bool poll(){
    ULONGLONG now=GetTickCount64();
    if(now>=nextScan){scan();nextScan=now+75;}
    if(!playing || !guitar.registered || closing || failed){
        pauseKeys();
        return false;
    }
    if(GetForegroundWindow()!=game || (sent && !current())){
        pauseKeys();return false;
    }
    unsigned buttons=0;
    auto status=guitar.read(buttons);
    if(status==Riffmaster::OK){
        if(controls.last!=buttons || !controls.armed){
            // Suppress OS shortcuts while Control, Alt, Shift or Windows is down.
            bool plain=true;
            for(int k: modifiers)if(GetAsyncKeyState(k)&0x8000)plain=false;
            controls.process(buttons,plain && current(),keys);
        }
    }else if(status!=Riffmaster::EMPTY || now-guitar.lastOK>150){
        controls.suspend(keys);
    }
    return status!=Riffmaster::NO_DEVICE;
}

const wchar_t *deviceStatus(){
    if(!guitar.registered)return L"Windows GameInput unavailable";
    if(failed)return L"Windows blocked keyboard input";
    if(!guitar.connected())return L"Waiting for Xbox RIFFMASTER";
    if(!guitar.hasReading)return L"Receiver detected";
    return L"Xbox RIFFMASTER connected";
}
void notice(const wchar_t *text){
    tray.uFlags=NIF_INFO;
    lstrcpynW(tray.szInfoTitle,AppName,64);
    lstrcpynW(tray.szInfo,text,256);
    tray.dwInfoFlags=NIIF_INFO|NIIF_NOSOUND;
    Shell_NotifyIconW(NIM_MODIFY,&tray);
}
void refreshTray(bool add){
    wchar_t tip[128];
    swprintf(tip,128,L"Encore  |  %d lanes, %ls\n%ls\n%ls",controls.player.five?5:4,
        controls.player.strum?L"strum":L"tap",deviceStatus(),
        playing?L"Game active":lifetime.linked?L"Paused":L"Waiting for game");
    if(!add && !lstrcmpW(tip,tray.szTip))return;
    tray.uFlags=NIF_MESSAGE|NIF_ICON|NIF_TIP;
    lstrcpynW(tray.szTip,tip,128);
    Shell_NotifyIconW(add?NIM_ADD:NIM_MODIFY,&tray);
}
void menu(){
    if(modal)return;
    modal=true;pauseKeys();
    HMENU m=CreatePopupMenu();
    AppendMenuW(m,MF_STRING|MF_GRAYED,0,deviceStatus());
    AppendMenuW(m,MF_SEPARATOR,0,nullptr);
    AppendMenuW(m,MF_STRING|(autoLanes?MF_GRAYED:0),Four,L"4 lanes     D  F  J  K");
    AppendMenuW(m,MF_STRING|(autoLanes?MF_GRAYED:0),Five,L"5 lanes     D  F  Space  J  K");
    CheckMenuRadioItem(m,Four,Five,controls.player.five?Five:Four,MF_BYCOMMAND);
    AppendMenuW(m,MF_SEPARATOR,0,nullptr);
    AppendMenuW(m,MF_STRING,Strum,L"Strum");
    AppendMenuW(m,MF_STRING,Tap,L"Tap frets");
    CheckMenuRadioItem(m,Strum,Tap,controls.player.strum?Strum:Tap,MF_BYCOMMAND);
    AppendMenuW(m,MF_SEPARATOR,0,nullptr);
    AppendMenuW(m,MF_STRING,Help,L"Controls and setup");
    AppendMenuW(m,MF_STRING,Quit,L"Stop guitar input");
    POINT pt;GetCursorPos(&pt);SetForegroundWindow(host);
    int choice=TrackPopupMenu(m,TPM_RETURNCMD|TPM_NONOTIFY|TPM_RIGHTBUTTON,
                              pt.x,pt.y,0,host,nullptr);
    DestroyMenu(m);PostMessageW(host,WM_NULL,0,0);
    switch(choice){
        case Four: if(!sent)controls.player.five=false;break;
        case Five: if(!sent)controls.player.five=true;break;
        case Strum: controls.player.strum=true;break;
        case Tap: controls.player.strum=false;break;
        case Quit: closing=true;break;
        case Help:
            MessageBoxW(host,L"Select 4 or 5 lanes in Encore Options. Keep the default keyboard bindings.\n\n"
              L"View starts a piece. Menu pauses. Strum without frets to browse. In strum mode, hold a fret before striking. In tap mode, press a fret on the beat.\n\n"
              L"Play in Chrome or Edge. If automatic detection misses your game's title, focus the game and press Ctrl + Shift + F8. Link only the game.\n\n"
              L"Hold Shift while opening Encore to clear a manually linked title.",AppName,MB_ICONINFORMATION);
            break;
    }
    if(choice>=Four && choice<=Tap){
        DWORD preference=(controls.player.five?1:0)|(controls.player.strum?2:0);
        storePref(L"Mode",REG_DWORD,&preference,sizeof preference);
    }
    modal=false;nextScan=0;
}
void linkManually(){
    HWND w=GetForegroundWindow();
    DWORD pid=0;
    wchar_t title[512];
    if(!isBrowser(w,pid) || !getCaption(w,title))return;
    pauseKeys();
    if(!isEncoreTitle(title)){
        wchar_t prompt[750];
        swprintf(prompt,750,L"Is this the Encore game window?\n\n%ls\n\nOnly link the game. Guitar presses will send keyboard input when this title is active.",title);
        if(MessageBoxW(host,prompt,AppName,MB_YESNO|MB_DEFBUTTON2|MB_ICONQUESTION)!=IDYES)return;
        lstrcpyW(extra,title);
        storePref(L"Title",REG_SZ,title,(lstrlenW(title)+1)*sizeof(wchar_t));
    }
    game=w;gamePid=pid;lifetime.found(GetTickCount64());nextScan=0;
    notice(L"Linked. Focus Encore and release the frets before playing.");
}
LRESULT CALLBACK windowProc(HWND w,UINT message,WPARAM a,LPARAM b){
    if(taskbarCreated && message==taskbarCreated){refreshTray(true);return 0;}
    if(message==Tray){
        if(b==WM_LBUTTONUP || b==WM_RBUTTONUP)menu();
        return 0;
    }
    if(message==Relaunch && !modal){
        // A second click should still work if Encore was closed in a shared
        // browser window but the session's tab-switch grace period hasn't ended.
        wchar_t title[512];
        DWORD pid=0;
        if(game && isBrowser(game,pid) && pid==gamePid && getCaption(game,title) && recognized(title)){
            if(IsIconic(game))ShowWindow(game,SW_RESTORE);
            SetForegroundWindow(game);
        }else if(lifetime.linked || GetTickCount64()-lifetime.opened>15000){
            modal=true;pauseKeys();
            if(openStage()){
                game=nullptr;gamePid=0;warned=false;closing=false;
                lifetime={};lifetime.start(GetTickCount64());nextScan=0;
            }else closing=true;
            modal=false;
        }
        return 0;
    }
    if(message==WM_HOTKEY && !modal){linkManually();return 0;}
    if(message==WM_ENDSESSION || message==WM_CLOSE){pauseKeys();closing=true;return 0;}
    return DefWindowProcW(w,message,a,b);
}
} // namespace

void ConcertStage(const wchar_t *message){Splash::stage(message);}

int TestControls(){
    // No SendInput calls, saved preferences or real device required.
    int lanes=0;
    if(!isEncoreTitle(L"ENCORE [5] - Google Chrome",&lanes)||lanes!=5)return 1;
    if(!isEncoreTitle(L"ENCORE [4] - Microsoft Edge",&lanes)||lanes!=4)return 2;
    unsigned char report[7]={0,1,0,0,0,1,16};
    Controls simulated;
    simulated.player.strum=true;
    unsigned state=0;
    auto capture=[&state](unsigned value){state=value;};
    simulated.process(0,true,capture);
    simulated.process(decode(report,sizeof report),true,capture);
    if(state!=17)return 3;
    simulated.suspend(capture);
    if(state)return 4;
    Splash::show();
    ConcertStage(L"Lighting the fretboard");
    Sleep(950);
    Splash::ready();
    Sleep(300);
    Splash::close();
    return 0;
}

int RunConcert(){
    HINSTANCE instance=GetModuleHandleW(nullptr);
    InstanceLock mutex(L"Local\\Encore.ConcertHost.1");
    if(!mutex.handle)return 1;
    if(GetLastError()==ERROR_ALREADY_EXISTS){
        HWND other=FindWindowW(ClassName,nullptr);
        if(other){
            DWORD pid=0;
            if(GetWindowThreadProcessId(other,&pid))AllowSetForegroundWindow(pid);
            PostMessageW(other,Relaunch,0,0);
        }
        return 0;
    }
    // A legacy controller monitor must never send duplicate keystrokes.
    InstanceLock exclusive(L"Local\\EncoreRiffXbox");
    if(!exclusive.handle || GetLastError()==ERROR_ALREADY_EXISTS){
        MessageBoxW(nullptr,L"Close the previous guitar session and reopen Encore. Guitar support is built in.",AppName,MB_ICONINFORMATION);
        return 1;
    }
    bool resetTitle=(GetAsyncKeyState(VK_SHIFT)&0x8000)!=0;
    DWORD preference=3; // Five frets and strumming on a new installation.
    readPref(L"Mode",RRF_RT_REG_DWORD,&preference,sizeof preference);
    controls.player.five=preference&1;
    controls.player.strum=preference&2;
    if(resetTitle)RegDeleteKeyValueW(HKEY_CURRENT_USER,SettingsKey,L"Title");
    else readPref(L"Title",RRF_RT_REG_SZ,extra,sizeof extra);
    WNDCLASSW wc={};wc.lpfnWndProc=windowProc;wc.hInstance=instance;wc.lpszClassName=ClassName;
    wc.hIcon=LoadIconW(instance,MAKEINTRESOURCEW(1));
    if(!RegisterClassW(&wc))return 1;
    host=CreateWindowExW(WS_EX_TOOLWINDOW,ClassName,AppName,WS_POPUP,0,0,0,0,nullptr,nullptr,instance,nullptr);
    if(!host){
        UnregisterClassW(ClassName,instance);
        return 1;
    }
    // Suppress duplicate launch requests while the updater can pump messages.
    modal=true;
    if(!openStage()){
        DestroyWindow(host);
        UnregisterClassW(ClassName,instance);
        return 0;
    }
    modal=false;
    lifetime.start(GetTickCount64());
    Splash::stage(L"Connecting the guitar");
    guitar.start();
    Splash::stage(L"Opening the concert hall");
    tray.cbSize=sizeof tray;tray.hWnd=host;tray.uID=1;tray.hIcon=wc.hIcon;tray.uCallbackMessage=Tray;
    taskbarCreated=RegisterWindowMessageW(L"TaskbarCreated");
    refreshTray(true);
    hotkey=RegisterHotKey(host,1,MOD_NOREPEAT|MOD_CONTROL|MOD_SHIFT,VK_F8);
    if(!guitar.registered)notice(L"Windows GameInput could not start. Encore is still available with its regular controls.");
    HANDLE timer=CreateWaitableTimerExW(nullptr,nullptr,2,TIMER_ALL_ACCESS);
    if(!timer)timer=CreateWaitableTimerW(nullptr,FALSE,nullptr);
    bool fast=false;
    ULONGLONG nextTip=0;
    while(!closing){
        MSG msg;
        while(PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)){
            if(msg.message==WM_QUIT){closing=true;break;}
            TranslateMessage(&msg);DispatchMessageW(&msg);
        }
        if(closing)break;
        bool playingNow=poll();
        if(playingNow!=fast && timer){
            fast=playingNow;
            if(fast){
                LARGE_INTEGER due;due.QuadPart=-20000;
                if(!SetWaitableTimer(timer,&due,2,nullptr,nullptr,FALSE)){
                    CloseHandle(timer);timer=nullptr;fast=false;
                }
            }else CancelWaitableTimer(timer);
        }
        ULONGLONG now=GetTickCount64();
        if(now>=nextTip){
            refreshTray(false);nextTip=now+500;
            if(!lifetime.linked && hotkey && !warned && now-lifetime.opened>25000){
                warned=true;
                notice(L"If the game is already open, focus it and press Ctrl + Shift + F8 to link its window.");
            }
        }
        if(!closing)MsgWaitForMultipleObjectsEx(fast?1:0,fast?&timer:nullptr,
                       fast?30:(playingNow?2:40),QS_ALLINPUT,MWMO_INPUTAVAILABLE);
    }
    pauseKeys();
    if(timer)CloseHandle(timer);
    if(hotkey)UnregisterHotKey(host,1);
    guitar.stop();
    Splash::close();
    Shell_NotifyIconW(NIM_DELETE,&tray);
    DestroyWindow(host);
    UnregisterClassW(ClassName,instance);
    return 0;
}
