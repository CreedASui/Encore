#pragma once
#include "Frets.h"

// Never play a stale chord after a disconnect, mode change or focus switch.
struct Controls {
    Player player;
    bool armed=false;
    unsigned last=0;
    template<class Output> void suspend(Output send){
        if(player.held)send(0);
        player.prior=player.held=player.consumed=last=0;
        armed=false;
    }
    template<class Output> void process(unsigned input, bool allowed, Output send){
        if(!allowed){suspend(send);return;}
        if(!armed){armed=!input;return;}
        if(last!=input){player.update(input,send); last=input;}
    }
};
struct Lifetime {
    unsigned long long opened=0, lastGame=0;
    bool linked=false;
    void start(unsigned long long now){opened=now;}
    void found(unsigned long long now){lastGame=now;linked=true;}
    bool expired(unsigned long long now,bool windowExists) const {
        // A browser can reuse an existing window and return after closing a tab.
        if(!linked)return now-opened>=180000;
        return now-lastGame >= (windowExists?180000u:3000u);
    }
};
