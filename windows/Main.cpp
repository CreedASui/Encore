#define NOMINMAX
#include "Launch.h"
#include "Update.h"
#include "StageDigest.h"
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <zlib.h>
#include <vector>
#include <string>
#include <filesystem>
#include <fstream>
#include <stdexcept>

namespace {
using std::wstring;
namespace fs = std::filesystem;
bool offline=false, restart=false, checked=false, resuming=false;
wstring stageFile() {
    PWSTR dir=nullptr;
    if(FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData,KF_FLAG_CREATE,nullptr,&dir)))
        throw std::runtime_error("Local application folder unavailable");
    fs::path home=dir;CoTaskMemFree(dir);
    for(const wchar_t* name:{L"EncorePlay",L"Stage"}){
        home/=name;
        fs::create_directories(home);
        if(GetFileAttributesW(home.c_str())&FILE_ATTRIBUTE_REPARSE_POINT)
            throw std::runtime_error("Unexpected stage shortcut");
    }
    return (home/L"Encore.html").wstring();
}
wstring prepare() {
    wstring path=stageFile();
    if(GetFileAttributesW(path.c_str())!=INVALID_FILE_ATTRIBUTES &&
       !(GetFileAttributesW(path.c_str())&FILE_ATTRIBUTE_REPARSE_POINT) &&
       fs::file_size(path)==ENCORE_HTML_BYTES && Encore::HashFile(path)==ENCORE_HTML_SHA256)return path;
    auto resource=FindResourceW(nullptr,MAKEINTRESOURCEW(101),RT_RCDATA);
    DWORD bytes=resource?SizeofResource(nullptr,resource):0;
    auto packed=bytes?LoadResource(nullptr,resource):nullptr;
    auto data=packed?static_cast<Bytef*>(LockResource(packed)):nullptr;
    if(!data)throw std::runtime_error("Game data missing");
    wchar_t temp[MAX_PATH+1]={};
    if(!GetTempFileNameW(fs::path(path).parent_path().c_str(),L"enc",0,temp))
        throw std::runtime_error("Unable to write the game cache");
    try {
        std::ofstream f(fs::path(temp),std::ios::binary|std::ios::trunc);
        f.exceptions(std::ios::failbit|std::ios::badbit);
        z_stream z{};z.next_in=data;z.avail_in=bytes;
        std::vector<Bytef> buffer(256*1024);
        if(inflateInit2(&z,MAX_WBITS+16)!=Z_OK)throw std::runtime_error("Could not start decoding");
        struct End { z_stream* stream;~End(){inflateEnd(stream);} } end{&z};
        int code=Z_OK;
        while(code==Z_OK){
            z.next_out=buffer.data(); z.avail_out=static_cast<uInt>(buffer.size());
            code=inflate(&z,Z_NO_FLUSH);
            if(z.total_out>ENCORE_HTML_BYTES)throw std::runtime_error("Oversized game");
            f.write(reinterpret_cast<const char*>(buffer.data()),buffer.size()-z.avail_out);
        }
        f.close();
        if(code!=Z_STREAM_END||z.total_out!=ENCORE_HTML_BYTES||z.avail_in!=0||
           Encore::HashFile(temp)!=ENCORE_HTML_SHA256)throw std::runtime_error("The embedded game is damaged");
        if(!MoveFileExW(temp,path.c_str(),MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH))
            throw std::runtime_error("Could not refresh Encore's stage");
    }catch(...){DeleteFileW(temp);throw;}
    return path;
}
bool browser(const wstring& page){
    DWORD capacity=32768;
    std::vector<wchar_t> url(capacity);
    if(FAILED(UrlCreateFromPathW(page.c_str(),url.data(),&capacity,0)))return false;
    for(const wchar_t* name:{L"chrome.exe",L"msedge.exe"}){
        const wstring key=wstring(L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\")+name;
        for(HKEY root:{HKEY_CURRENT_USER,HKEY_LOCAL_MACHINE}){
            for(DWORD view:{RRF_SUBKEY_WOW6464KEY,RRF_SUBKEY_WOW6432KEY}){
                wchar_t exe[4096]={};DWORD length=sizeof exe;
                if(RegGetValueW(root,key.c_str(),nullptr,RRF_RT_REG_SZ|view,nullptr,exe,&length)!=ERROR_SUCCESS)continue;
                PathUnquoteSpacesW(exe);
                if(!fs::path(exe).is_absolute()||_wcsicmp(PathFindFileNameW(exe),name)!=0)continue;
                auto cmd=wstring(L"\"")+exe+L"\" --no-first-run --no-default-browser-check --start-maximized --app=\""+url.data()+L"\"";
                STARTUPINFOW si{sizeof si};PROCESS_INFORMATION pi{};
                if(CreateProcessW(exe,cmd.data(),nullptr,nullptr,FALSE,0,nullptr,nullptr,&si,&pi)){
                    CloseHandle(pi.hThread);CloseHandle(pi.hProcess);return true;
                }
            }
        }
    }
    return false;
}
}
bool StartConcert(){
    try{
        if(!checked&&!offline){
            checked=true;ConcertStage(L"Checking for updates");
            if(Encore::CheckForUpgrade()){restart=true;return false;}
        }
        ConcertStage(L"Preparing the concert");
        auto file=prepare();
        ConcertStage(L"Opening the concert hall");
        if(browser(file)){
            // Keep the previous build until the new stage has passed its
            // content check and Windows accepted the browser launch.
            if(resuming){Encore::FinishRestart();resuming=false;}
            return true;
        }
        MessageBoxW(nullptr,L"Install Google Chrome or Microsoft Edge to open the game.",L"Encore",MB_ICONINFORMATION);
    }catch(const std::exception& e){MessageBoxA(nullptr,e.what(),"Encore",MB_ICONERROR);}
    return false;
}
int WINAPI wWinMain(HINSTANCE,HINSTANCE,PWSTR args,int){
    SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_SYSTEM32);
    CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);
    try {
        #ifdef ENCORE_UPDATE_TEST
        if(!wcscmp(args,L"--test-update"))return Encore::TestInstall();
        return 4;
#endif
        if(!wcscmp(args,L"--check-channel"))return Encore::CheckChannel();
        if(!wcscmp(args,L"--check-package")){
            if(TestControls())return 12;
            const auto path=prepare();
            std::ofstream receipt("checked.txt",std::ios::binary);
            receipt<<fs::path(path).u8string();receipt.close();
            return receipt?0:13;
        }
        if(!wcsncmp(args,L"--resume-update ",16)) {
            offline=resuming=true;
        } else if(!wcscmp(args,L"--offline"))offline=true;
        int code=RunConcert();
        if(restart&&!Encore::Relaunch()){
            MessageBoxW(nullptr,L"Update installed. Open Encore again to play.",L"Encore",MB_ICONINFORMATION);
        }
        return code;
    }catch(...){return 11;}
}
