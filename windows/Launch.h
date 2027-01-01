#pragma once
#ifndef ENCORE_FAKE_LAUNCH
#include <windows.h>
#include <commdlg.h>
#include <bcrypt.h>
#include <wchar.h>
#include "Splash.h"
using BoardLaunch = int (WINAPI *)(const wchar_t *);
static BoardLaunch launchBoard=nullptr;

constexpr wchar_t SettingsKey[]=L"Software\\EncorePlay";
constexpr wchar_t AppName[]=L"Encore Play";
constexpr unsigned PathLen=2048;
static void storePref(const wchar_t *name,DWORD type,const void *p,DWORD bytes){
    RegSetKeyValueW(HKEY_CURRENT_USER,SettingsKey,name,type,p,bytes);
}
static bool readPref(const wchar_t *name,DWORD fmt,void *p,DWORD bytes){
    return RegGetValueW(HKEY_CURRENT_USER,SettingsKey,name,fmt,nullptr,p,&bytes)==ERROR_SUCCESS;
}
#endif
static bool knownBuild(const wchar_t *sum){
    // Digests of the original 2026-12-31 Encore.exe releases 1, 2, 3.
    return !lstrcmpW(sum,L"c13110968066f3782b04bbc3eadded30c5541e76117045f9f4017179b7b6ebcc")
        || !lstrcmpW(sum,L"75887012a5531cfb0aeadc717409f0d16d594c2319677949d5b3fdca21c4e242")
        || !lstrcmpW(sum,L"fde940d0a6b437edc5d84ee6133143f7fc947392ac27ccc7b1df86ac8e1bade4");
}
#ifndef ENCORE_FAKE_LAUNCH
static bool digest(HANDLE file,wchar_t (&out)[65]){
    BCRYPT_ALG_HANDLE alg=nullptr;
    BCRYPT_HASH_HANDLE hash=nullptr;
    unsigned char buffer[64*1024],sum[32];
    DWORD n;
    bool ok=false;
    if(BCryptOpenAlgorithmProvider(&alg,BCRYPT_SHA256_ALGORITHM,nullptr,0)<0) return false;
    if(BCryptCreateHash(alg,&hash,nullptr,0,nullptr,0,0)>=0){
        while(ReadFile(file,buffer,sizeof buffer,&n,nullptr)){
            if(!n){ok=BCryptFinishHash(hash,sum,sizeof sum,0)>=0; break;}
            if(BCryptHashData(hash,buffer,n,0)<0)break;
        }
        BCryptDestroyHash(hash);
    }
    BCryptCloseAlgorithmProvider(alg,0);
    if(ok){
        const wchar_t *hex=L"0123456789abcdef";
        for(unsigned i=0;i<32;++i){out[2*i]=hex[sum[i]>>4];out[2*i+1]=hex[sum[i]&15];}
        out[64]=0;
    }
    return ok;
}

static bool pickGame(wchar_t (&path)[PathLen]){
    path[0]=0;
    OPENFILENAMEW d={sizeof d};
    d.lpstrFile=path; d.nMaxFile=PathLen;
    d.lpstrFilter=L"Encore for Windows (*.exe)\0*.exe\0";
    d.lpstrTitle=L"Choose the original Encore.exe to use for future sessions";
    d.Flags=OFN_PATHMUSTEXIST|OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR|OFN_DONTADDTORECENT;
    return GetOpenFileNameW(&d)!=FALSE;
}

#endif
static bool launchGame(bool browse){
    wchar_t self[PathLen]={},path[PathLen]={},previous[65]={},sum[65]={};
    DWORD len=GetModuleFileNameW(nullptr,self,PathLen);
    if(!len || len>=PathLen)return false;
    bool saved=readPref(L"Game",RRF_RT_REG_SZ,path,sizeof path)
        && readPref(L"GameHash",RRF_RT_REG_SZ,previous,sizeof previous);
#ifndef ENCORE_FAKE_LAUNCH
    // Prefer the bundled game when an older standalone monitor remembered another location.
    if(!browse){
        wchar_t sibling[PathLen]={};lstrcpyW(sibling,self);
        auto *fileName=wcsrchr(sibling,L'\\');
        if(fileName && fileName-sibling+12<PathLen) {
            lstrcpyW(fileName+1,L"Encore.exe");
            if(GetFileAttributesW(sibling)!=INVALID_FILE_ATTRIBUTES)saved=false;
        }
    }
#endif
    if(!saved){
        lstrcpyW(path,self);
        auto *name=wcsrchr(path,L'\\');
        if(!name || name-path+12>=PathLen)browse=true;
        else lstrcpyW(name+1,L"Encore.exe");
    }
    for(;;){
        if(browse){
            if(!pickGame(path))return false;
            saved=false;
        }
        const wchar_t *ext=wcsrchr(path,L'.');
        if(!ext || lstrcmpiW(ext,L".exe") || !lstrcmpiW(path,self)){
            MessageBoxW(nullptr,L"Choose the original Encore game, not Encore Play.",AppName,MB_ICONINFORMATION);
            browse=true;continue;
        }
        HANDLE file=CreateFileW(path,GENERIC_READ,FILE_SHARE_READ,nullptr,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,nullptr);
        if(file==INVALID_HANDLE_VALUE){
            if(browse)MessageBoxW(nullptr,L"Windows could not read the game. Select a local copy.",AppName,MB_ICONWARNING);
            browse=true;continue;
        }
        if(!digest(file,sum)){
            CloseHandle(file);
            MessageBoxW(nullptr,L"Could not verify the selected file.",AppName,MB_ICONERROR);
            return false;
        }
        if(!knownBuild(sum) && !(saved && !lstrcmpW(sum,previous))){
            if(!browse){ CloseHandle(file);browse=true;continue; }
            wchar_t prompt[PathLen+256];
            swprintf(prompt,PathLen+256,L"This file differs from the three known Encore releases. Only continue if you trust this copy.\n\n%ls\n\nRun it and remember this version?",path);
            if(MessageBoxW(nullptr,prompt,AppName,MB_ICONWARNING|MB_YESNO|MB_DEFBUTTON2)!=IDYES){
                CloseHandle(file);continue;
            }
        }
#ifndef ENCORE_FAKE_LAUNCH
        Splash::show();
        if(launchBoard && knownBuild(sum) && launchBoard(path)){
            CloseHandle(file);
            storePref(L"Game",REG_SZ,path,(lstrlenW(path)+1)*sizeof(wchar_t));
            storePref(L"GameHash",REG_SZ,sum,sizeof sum);
            return true;
        }
        Splash::close();
#endif
        wchar_t command[PathLen+4],dir[PathLen];
        swprintf(command,PathLen+4,L"\"%ls\"",path);
        lstrcpyW(dir,path);
        auto *slash=wcsrchr(dir,L'\\');
        if(!slash){CloseHandle(file);browse=true;continue;}
        slash[1]=0;
        STARTUPINFOW si={sizeof si};
        PROCESS_INFORMATION pi={};
        BOOL started=CreateProcessW(path,command,nullptr,nullptr,FALSE,0,nullptr,dir,&si,&pi);
        DWORD error=GetLastError();
        CloseHandle(file);
        if(!started){
            wchar_t msg[256];
            swprintf(msg,256,L"Windows could not start Encore (error %lu). Try opening the original game to check it.",error);
            MessageBoxW(nullptr,msg,AppName,MB_ICONERROR);
            return false;
        }
        CloseHandle(pi.hThread);CloseHandle(pi.hProcess);
        storePref(L"Game",REG_SZ,path,(lstrlenW(path)+1)*sizeof(wchar_t));
        storePref(L"GameHash",REG_SZ,sum,sizeof sum);
        return true;
    }
}
