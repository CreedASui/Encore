#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <winhttp.h>
#include <bcrypt.h>
#include <winrt/base.h>
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Data.Json.h>
#include <filesystem>
#include <algorithm>
#include <array>
#include <vector>
#include <string>
#include <stdexcept>
#include <memory>
#include <fstream>
#include "Launch.h"
#include "Update.h"
#include "Version.h"

namespace Encore {
using namespace std;
namespace fs=std::filesystem;
using winrt::Windows::Data::Json::JsonObject;
static const wstring repo=L"/repos/CreedASui/Encore";
static const wstring owner=L"/CreedASui/Encore";
constexpr size_t MaxDownload=512ull*1024*1024;
constexpr unsigned long long Version=ENCORE_BUILD;
static wstring oldHash;
static void require(bool ok){if(!ok)throw runtime_error("Encore update unavailable");}
struct Handle{
    HANDLE h=INVALID_HANDLE_VALUE;
    Handle()=default;
    explicit Handle(HANDLE file):h(file){require(h!=INVALID_HANDLE_VALUE&&h);}
    Handle(const Handle&)=delete;
    ~Handle(){close();}
    void close(){if(h!=INVALID_HANDLE_VALUE&&h)CloseHandle(h);h=INVALID_HANDLE_VALUE;}
};
struct Hash {
    BCRYPT_ALG_HANDLE alg=nullptr;
    BCRYPT_HASH_HANDLE hash=nullptr;
    Hash(){
        require(BCryptOpenAlgorithmProvider(&alg,BCRYPT_SHA256_ALGORITHM,nullptr,0)==0);
        if(BCryptCreateHash(alg,&hash,nullptr,0,nullptr,0,0)!=0){
            BCryptCloseAlgorithmProvider(alg,0);throw runtime_error("SHA-256 unavailable");
        }
    }
    ~Hash(){BCryptDestroyHash(hash);BCryptCloseAlgorithmProvider(alg,0);}
    void append(unsigned char* p,DWORD n){require(BCryptHashData(hash,p,n,0)==0);}
    string finish(){
        unsigned char bytes[32];
        require(BCryptFinishHash(hash,bytes,32,0)==0);
        const char *hex="0123456789abcdef";
        string out;for(auto v:bytes){out+=hex[v>>4];out+=hex[v&15];}
        return out;
    }
};
wstring ProgramPath(){
    vector<wchar_t> path(32768);
    DWORD n=GetModuleFileNameW(nullptr,path.data(),static_cast<DWORD>(path.size()));
    require(n>0&&n<path.size());return wstring(path.data(),n);
}
string HashFile(const wstring& path){
    Handle h(CreateFileW(path.c_str(),GENERIC_READ,FILE_SHARE_READ|FILE_SHARE_DELETE,nullptr,OPEN_EXISTING,FILE_FLAG_SEQUENTIAL_SCAN,nullptr));
    Hash sum;
    array<unsigned char,65536> buf;
    DWORD n=0;
    for(;;){
        require(ReadFile(h.h,buf.data(),static_cast<DWORD>(buf.size()),&n,nullptr)!=FALSE);
        if(!n)break;
        sum.append(buf.data(),n);
    }
    return sum.finish();
}
static bool validDigest(const wstring& hex){
    return hex.size()==64&&hex.find_first_not_of(L"0123456789abcdef")==wstring::npos;
}
static wstring widen(const string& text){return wstring(text.begin(),text.end());}
struct Internet {
    HINTERNET h;
    explicit Internet(HINTERNET v):h(v){require(h!=nullptr);}
    Internet(const Internet&)=delete;
    ~Internet(){WinHttpCloseHandle(h);}
};
template<typename Write>
void fetch(const wchar_t* server,const wstring& path,size_t limit,bool binary,Write write){
    Internet session(WinHttpOpen(L"Encore-Windows/1.0",WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
                      WINHTTP_NO_PROXY_NAME,WINHTTP_NO_PROXY_BYPASS,0));
    require(WinHttpSetTimeouts(session.h,2500,3500,4000,binary?18000:5000)!=FALSE);
    Internet socket(WinHttpConnect(session.h,server,INTERNET_DEFAULT_HTTPS_PORT,0));
    Internet request(WinHttpOpenRequest(socket.h,L"GET",path.c_str(),nullptr,WINHTTP_NO_REFERER,
                      WINHTTP_DEFAULT_ACCEPT_TYPES,WINHTTP_FLAG_SECURE|WINHTTP_FLAG_REFRESH));
    DWORD policy=binary?WINHTTP_OPTION_REDIRECT_POLICY_DISALLOW_HTTPS_TO_HTTP:WINHTTP_OPTION_REDIRECT_POLICY_NEVER;
    require(WinHttpSetOption(request.h,WINHTTP_OPTION_REDIRECT_POLICY,&policy,sizeof policy)!=FALSE);
    const wchar_t *headers=binary?L"Accept: application/octet-stream\r\n":L"Accept: application/vnd.github+json\r\n";
    require(WinHttpSendRequest(request.h,headers,-1L,nullptr,0,0,0)&&WinHttpReceiveResponse(request.h,nullptr));
    DWORD code=0,length=sizeof code;
    require(WinHttpQueryHeaders(request.h,WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,nullptr,&code,&length,nullptr)&&code==200);
    size_t total=0;array<unsigned char,65536> buf;
    ULONGLONG started=GetTickCount64();
    for(;;){
        DWORD n=0;require(WinHttpReadData(request.h,buf.data(),static_cast<DWORD>(buf.size()),&n)!=FALSE);
        if(!n)break;
        require(total+n<=limit&&GetTickCount64()-started<(binary?300000:8500));
        write(buf.data(),n);total+=n;
    }
    require(total>0);
}
static JsonObject github(const wstring& path){
    string bytes;
    fetch(L"api.github.com",repo+path,2*1024*1024,false,[&](unsigned char* data,DWORD n){
        bytes.append(reinterpret_cast<char*>(data),n);
    });
    return JsonObject::Parse(winrt::to_hstring(bytes));
}
struct Release{unsigned long long version;wstring sha;size_t bytes;wstring path;};
static wstring tagFor(unsigned long long version){
    wstring v=to_wstring(version);
    require(v.size()==10);
    return L"v"+v.substr(0,4)+L"."+v.substr(4,2)+L"."+v.substr(6,2)+L"."+v.substr(8,2);
}
static Release readRelease(JsonObject const& release){
    require(!release.GetNamedBoolean(L"draft")&&!release.GetNamedBoolean(L"prerelease"));
    wstring tag(release.GetNamedString(L"tag_name"));
    require(tag.size()==14&&tag[0]==L'v'&&tag[5]==L'.'&&tag[8]==L'.'&&tag[11]==L'.');
    wstring digits=tag.substr(1,4)+tag.substr(6,2)+tag.substr(9,2)+tag.substr(12,2);
    require(digits.find_first_not_of(L"0123456789")==wstring::npos);
    Release r{};r.version=stoull(digits);require(tag==tagFor(r.version));
    r.path=owner+L"/releases/download/"+tag+L"/Encore.exe";
    for(auto const& item:release.GetNamedArray(L"assets")){
        auto a=item.GetObject();
        if(a.GetNamedString(L"name")!=L"Encore.exe")continue;
        require(!r.bytes&&a.GetNamedString(L"state")==L"uploaded"&&
            wstring(a.GetNamedString(L"browser_download_url"))==L"https://github.com"+r.path);
        auto size=a.GetNamedNumber(L"size");require(size>1048576&&size<=MaxDownload);
        r.bytes=static_cast<size_t>(size);require(size==r.bytes);
        wstring digest(a.GetNamedString(L"digest"));require(digest.substr(0,7)==L"sha256:");
        r.sha=digest.substr(7);require(validDigest(r.sha));
    }
    require(r.bytes!=0);return r;
}
static void verifyPublication(Release const& r,JsonObject const& record){
    // Only the release workflow's GitHub-verified bot commit can advertise a
    // build. Its signed message includes the version, file size and SHA-256.
    auto commit=record.GetNamedObject(L"commit");
    auto verified=commit.GetNamedObject(L"verification");
    require(verified.GetNamedBoolean(L"verified")&&verified.GetNamedString(L"reason")==L"valid");
    // GitHub records Actions as the author and its own signing identity as
    // committer for the Git Data API. Require both accounts on this record.
    auto bot=record.GetNamedObject(L"author");
    require(bot.GetNamedNumber(L"id")==41898282&&bot.GetNamedString(L"login")==L"github-actions[bot]");
    auto signer=record.GetNamedObject(L"committer");
    require(signer.GetNamedNumber(L"id")==19864447&&signer.GetNamedString(L"login")==L"web-flow");
    const wstring expected=L"Encore Windows x64 "+tagFor(r.version)+L" "+to_wstring(r.bytes)+L" sha256:"+r.sha;
    require(wstring(commit.GetNamedString(L"message"))==expected);
}
static Release latest(){
    auto r=readRelease(github(L"/releases/latest"));
    if(r.version>=Version)verifyPublication(r,github(L"/commits/"+tagFor(r.version)));
    return r;
}
static wstring backupName(const wstring& exe,const wstring& sha){
    require(validDigest(sha));return exe+L".previous-"+sha+L".tmp";
}
static void verifyBuild(const wstring& file,const Release& r){
    require(fs::file_size(file)==r.bytes&&widen(HashFile(file))==r.sha);
    DWORD ignored=0,bytes=GetFileVersionInfoSizeW(file.c_str(),&ignored);
    require(bytes&&bytes<=65536);
    vector<unsigned char> data(bytes);
    require(GetFileVersionInfoW(file.c_str(),0,bytes,data.data())!=FALSE);
    VS_FIXEDFILEINFO* v=nullptr;UINT n=0;
    require(VerQueryValueW(data.data(),L"\\",reinterpret_cast<void**>(&v),&n)&&n>=sizeof(*v)&&v->dwSignature==VS_FFI_SIGNATURE);
    unsigned long long value=HIWORD(v->dwFileVersionMS)*1000000ull+LOWORD(v->dwFileVersionMS)*10000ull+
                              HIWORD(v->dwFileVersionLS)*100ull+LOWORD(v->dwFileVersionLS);
    require(value==r.version);
}
template<typename Download>
static void install(Release const& r,Download download){
    const auto exe=ProgramPath();
    const auto parent=fs::path(exe).parent_path();
    if(GetFileAttributesW(exe.c_str())&FILE_ATTRIBUTE_REPARSE_POINT)throw runtime_error("Unexpected link");
    wchar_t name[MAX_PATH+1]={};
    require(GetTempFileNameW(parent.c_str(),L"enc",0,name)!=0);
    bool keepStaged=false;
    try{
        {
            Handle file(CreateFileW(name,GENERIC_WRITE,0,nullptr,TRUNCATE_EXISTING,
                       FILE_ATTRIBUTE_NORMAL|FILE_FLAG_SEQUENTIAL_SCAN,nullptr));
            size_t count=0;int last=-1;
            download([&](unsigned char* data,DWORD n){
                require(count+n<=r.bytes);
                DWORD wrote=0;require(WriteFile(file.h,data,n,&wrote,nullptr)&&wrote==n);
                count+=n;int percent=static_cast<int>(count*100/r.bytes);
                if(percent!=last){
                    ConcertStage((L"Updating Encore   "+to_wstring(percent)+L"%").c_str());last=percent;
                }
            });
            require(count==r.bytes&&FlushFileBuffers(file.h));
        }
        Handle locked(CreateFileW(name,GENERIC_READ,FILE_SHARE_READ|FILE_SHARE_DELETE,nullptr,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,nullptr));
        verifyBuild(name,r);
        oldHash=widen(HashFile(exe));
        auto backup=backupName(exe,oldHash);
        bool blocked=false;
#ifdef ENCORE_UPDATE_TEST
        blocked=fs::exists(parent/L"block-rename.test");
#endif
        // A previous interrupted attempt must never be overwritten.
        require(MoveFileExW(exe.c_str(),backup.c_str(),MOVEFILE_WRITE_THROUGH)!=FALSE);
        if(blocked || !MoveFileExW(name,exe.c_str(),MOVEFILE_WRITE_THROUGH)){
            // Never overwrite another file if something else has occupied this path.
            // Scanner locks can be temporary. Give the old file a chance to return.
            bool restored=false;
            for(int i=0;i<32;++i){
                if(MoveFileExW(backup.c_str(),exe.c_str(),MOVEFILE_WRITE_THROUGH)){
                    restored=true;break;
                }
                Sleep(100);
            }
            if(!restored){
                keepStaged=true;
                const auto note=L"Windows could not finish updating Encore. Your previous game is saved here:\n\n"+backup+
                    L"\n\nIf Encore.exe is missing, close the game and rename that file to Encore.exe.";
                MessageBoxW(nullptr,note.c_str(),L"Encore",MB_ICONWARNING);
            }
            throw runtime_error("Update could not be moved");
        }
    }catch(...){if(!keepStaged)DeleteFileW(name);throw;}
}
static void cleanup(const wstring& hash){
    auto file=backupName(ProgramPath(),hash);
    if(GetFileAttributesW(file.c_str())&FILE_ATTRIBUTE_REPARSE_POINT)return;
    if(widen(HashFile(file))!=hash)return;
    for(int i=0;i<45;i++){
        if(DeleteFileW(file.c_str())||GetLastError()==ERROR_FILE_NOT_FOUND)return;
        Sleep(100);
    }
}
bool Relaunch(){
    const auto exe=ProgramPath();
    wstring command=L"\""+exe+L"\" --resume-update "+oldHash;
    STARTUPINFOW si{sizeof si};PROCESS_INFORMATION pi{};
    if(!CreateProcessW(exe.c_str(),command.data(),nullptr,nullptr,FALSE,0,nullptr,nullptr,&si,&pi))return false;
    CloseHandle(pi.hThread);CloseHandle(pi.hProcess);return true;
}
bool FinishRestart(){
    int argc=0;auto argv=CommandLineToArgvW(GetCommandLineW(),&argc);
    if(!argv)return false;
    wstring value=(argc==3?argv[2]:L"");LocalFree(argv);
    if(!validDigest(value))return false;
    try{cleanup(value);}catch(...){}
    return true;
}
int CheckChannel(){
    try{
        auto r=latest();
        if(r.version!=Version)return 21;
        verifyBuild(ProgramPath(),r);return 0;
    }catch(...){return 22;}
}
#ifdef ENCORE_UPDATE_TEST
int TestInstall(){
    if(!CheckForUpgrade())return 3;
    auto backup=backupName(ProgramPath(),oldHash);
    std::ofstream receipt("before.txt");
    receipt<<std::filesystem::path(backup).u8string();receipt.close();
    return 0;
}
#endif
bool CheckForUpgrade(){
    try{
#ifdef ENCORE_UPDATE_TEST
        // Only compiled in the disposable Windows test harness.
        auto dir=fs::path(ProgramPath()).parent_path();
        auto read=[&](const char* file){
            ifstream input(dir/file,ios::binary);string data((istreambuf_iterator<char>(input)),{});
            return JsonObject::Parse(winrt::to_hstring(data));
        };
        auto r=readRelease(read("feed.json"));
        if(r.version<=Version-1)return false;
        verifyPublication(r,read("proof.json"));
        install(r,[&](auto write){
            ifstream src(dir/L"fixture.bin",ios::binary);array<unsigned char,65536> b;
            while(src.read(reinterpret_cast<char*>(b.data()),b.size())||src.gcount())write(b.data(),static_cast<DWORD>(src.gcount()));
        });
#else
        auto r=latest();
        if(r.version<=Version)return false;
        install(r,[&](auto write){fetch(L"github.com",r.path,r.bytes,true,write);});
#endif
        return true;
    }catch(...){return false;} // Playback remains available offline.
}
}
