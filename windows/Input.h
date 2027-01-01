#pragma once
#include <windows.h>
#include "GameInput.h"
#include "Session.h"

struct Riffmaster {
    SRWLOCK lock=SRWLOCK_INIT;
    IGameInput *api=nullptr;
    IGameInputDevice *device=nullptr;
    GameInputCallbackToken token=0;
    bool registered=false;
    unsigned revision=0, observed=0;
    bool hasReading=false;
    ULONGLONG lastOK=0;
    static void CALLBACK changed(GameInputCallbackToken,void *context,IGameInputDevice *d,
            uint64_t,GameInputDeviceStatus status,GameInputDeviceStatus){
        auto *self=static_cast<Riffmaster*>(context);
        const GameInputDeviceInfo *info=d->GetDeviceInfo();
        if(!info || info->vendorId!=0x0e6f || info->productId!=0x0248)return;
        IGameInputDevice *removed=nullptr;
        AcquireSRWLockExclusive(&self->lock);
        if(status&GameInputDeviceConnected){
            if(!self->device){
                d->AddRef();self->device=d;++self->revision;
            }
        }else if(self->device==d){
            self->device=nullptr;removed=d;++self->revision;
        }
        ReleaseSRWLockExclusive(&self->lock);
        if(removed)removed->Release();
    }
    void start(){
        HMODULE library=LoadLibraryExW(L"GameInput.dll",nullptr,LOAD_LIBRARY_SEARCH_SYSTEM32);
        if(!library)return;
        auto create=reinterpret_cast<decltype(&GameInputCreate)>(GetProcAddress(library,"GameInputCreate"));
        if(!create || FAILED(create(&api)) || !api)return;
        // v0 GameInputEnableBackgroundInput. The game owns the foreground, not this tray window.
        api->SetFocusPolicy(static_cast<GameInputFocusPolicy>(0x40));
        registered=SUCCEEDED(api->RegisterDeviceCallback(nullptr,GameInputKindRawDeviceReport,
            GameInputDeviceConnected,GameInputBlockingEnumeration,this,changed,&token));
    }
    bool connected(){
        AcquireSRWLockShared(&lock);
        bool yes=device!=nullptr;
        ReleaseSRWLockShared(&lock);
        return yes;
    }
    enum Result { NO_DEVICE, RESET, EMPTY, OK };
    Result read(unsigned &buttons){
        AcquireSRWLockShared(&lock);
        IGameInputDevice *d=device;
        if(d)d->AddRef();
        unsigned generation=revision;
        ReleaseSRWLockShared(&lock);
        if(generation!=observed){
            observed=generation; hasReading=false;lastOK=0;
            if(d)d->Release();
            return RESET;
        }
        if(!d)return NO_DEVICE;
        // Several versions of GameInput don't implement RegisterReadingCallback.
        // Poll the selected guitar only. Report ID 0x20 is metadata, not a byte of the payload.
        IGameInputReading *r=nullptr;
        Result result=EMPTY;
        if(SUCCEEDED(api->GetCurrentReading(GameInputKindRawDeviceReport,d,&r)) && r){
            IGameInputRawDeviceReport *report=nullptr;
            if(r->GetRawReport(&report) && report){
                const auto *info=report->GetReportInfo();
                unsigned char data[128]={};
                if(info && info->id==0x20 && report->GetRawDataSize()<=sizeof data){
                    size_t size=report->GetRawData(sizeof data,data);
                    if(size>=7 && size<=sizeof data){
                        buttons=decode(data,(unsigned)size);
                        result=OK;
                    }
                }
                report->Release();
            }
            r->Release();
        }
        d->Release();
        AcquireSRWLockShared(&lock);
        if(revision!=generation)result=RESET;
        ReleaseSRWLockShared(&lock);
        if(result==OK){lastOK=GetTickCount64();hasReading=true;}
        return result;
    }
    void stop(){
        if(registered)api->UnregisterCallback(token,UINT64_MAX);
        if(device)device->Release();
        if(api)api->Release();
    }
};
