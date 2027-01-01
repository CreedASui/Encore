#include "Session.h"
#include <cassert>
#include <cstdio>
int main(){
    Lifetime s;s.start(1234);
    assert(!s.expired(181233,false));assert(s.expired(181234,false));
    s.found(200000);assert(s.linked);assert(!s.expired(202999,false));
    assert(s.expired(203000,false));assert(!s.expired(203000,true));
    assert(s.expired(380000,true));s.found(380000);assert(!s.expired(380000,true));
    Controls c;
    unsigned output=0,count=0;
    auto send=[&](unsigned state){output=state;++count;};
    c.process(3,true,send);assert(!output);
    c.process(0,true,send);c.process(3,true,send);assert(output==3 && count==1);
    c.process(3,false,send);assert(!output&&count==2);
    c.process(3,true,send);assert(!output && count==2);
    c.process(0,true,send);c.process(3,true,send);assert(output==3);
    c.suspend(send);assert(!output);c.player.strum=true;
    c.process(0,true,send);c.process(35,true,send);assert(output==3);
    unsigned last=count;
    for(int i=0;i<10000;++i)c.process(35,true,send);
    assert(last==count && output==3);
    c.process(67,true,send);assert(count==last+2&&output==3);
    c.process(64,true,send);assert(!output);
    c.process(0,true,send);c.process(512,true,send);assert(output==512);
    c.process(1024,true,send);assert(output==1024);
    c.suspend(send);assert(!output);
    puts("PASS: startup, focus loss, disconnect reset, repeated reports, menu and session timeouts");
}
