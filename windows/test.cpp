#include "Frets.h"
#include <cassert>
#include <cstdio>
int main(){
 unsigned char p[32]={};
 for(unsigned a=0;a<32;a++)for(unsigned b=0;b<32;b++){
 p[5]=a;p[6]=b;assert(decode(p,28)==(a|b));assert(decode(p,32)==(a|b));}
 p[5]=p[6]=0;p[0]=12;p[1]=15;assert(decode(p,28)==2016);assert(!decode(p,6));
 Player m; unsigned state=0,count=0;
 auto send=[&](unsigned v){if(v!=state)count++;state=v;};
 m.update(31,send);assert(state==31);m.five=false;m.update(31,send);assert(state==15);
 m.update(0,send);m.strum=true;m.update(5,send);assert(!state);
 m.update(37,send);assert(state==5);m.update(5,send);assert(state==5);
 auto c=count;m.update(69,send);assert(state==5 && count==c+2);
 m.update(65,send);assert(state==1);m.update(64,send);assert(!state);m.update(0,send);assert(!state);
 m.update(32,send);assert(state==32);m.update(0,send);assert(!state);
 puts("PASS: both rows, chords, buttons, short report, 4/5 lanes, strum/retrigger, hold, release, navigation");
}
