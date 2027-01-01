// Drive Encore's actual runtime state in a temporary Playwright browser context.
// The published page has no test hooks or changes to the audio clock.
'use strict';
const assert=require('node:assert/strict');
module.exports=async function rehearsal(page) {
  const report=await page.evaluate(()=>{
    const totals={charts:0,notes:0,stars:0,holds:0,across:0,sameLane:0,ungraded:0,early:0,first:[]};
    silence();
    const realClock=clock;
    try{
      let now=-3;
      clock=()=>now;
      for(let idx=0;idx<album.length;idx++){
        cfg.choice=idx;song=album[idx];
        for(const five of [false,true])for(const mode of [0,1,2]) {
          cfg.mode=mode;chooseLayout(five);resetInput();contactFX.reset();
          combo=score=hit=best=perfect=good=miss=empty=accent=bonus=0;
          state='playing';chart();
          const eventsToPlay=[];
          totals.charts++;totals.notes+=notes.length;
          let prev=-1;
          const label=[idx,mode,laneX.length].join('/');
          for(let i=0;i<notes.length;i++) {
            const n=notes[i];
            if(!(Number.isFinite(n.t)&&n.t>=prev&&n.t>=0&&n.l>=0&&n.l<laneX.length&&n.t<trackEnd+.01))throw Error('Chart time/lane '+label+' at '+n.t);
            prev=n.t;
            if(n.feral)totals.stars++;
            if(n.hold){
              totals.holds++;
              if(n.t+n.hold>trackEnd+.17)throw Error('Hold overrun '+label);
              for(let j=i+1;j<notes.length&&notes[j].t<n.t+n.hold-.001;j++){
                if(notes[j].t===n.t)continue;
                if(n.l===notes[j].l)totals.sameLane++;
                else totals.across++;
                if(totals.first.length<6)totals.first.push([label,n.t,n.hold,notes[j].t]);
              }
            }
            eventsToPlay.push([n.t,1,n.l],[n.t+(n.hold||.02),0,n.l]);
          }
          eventsToPlay.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
          for(const [at,on,l] of eventsToPlay){now=at;if(on)keyDown(l);else keyUp(l)}
          if(hit!==total||miss||empty) {
            totals.ungraded+=total-hit+empty;
            if(totals.first.length<8)totals.first.push([label,hit,total,miss,empty]);
          }
          if(idx>=13){
            if(!notes.some(n=>n.feral&&n.done===1))throw Error('No star hits '+label);
            chart();const sustain=notes.find(n=>n.hold>.4);
            if(!sustain)throw Error('No sustained string '+label);
            now=sustain.t;keyDown(sustain.l);now+=sustain.hold*.35;keyUp(sustain.l);
            if(sustain.done!==-1)throw Error('Early release was rewarded '+label);
            totals.early++;
          }
        }
      }
    } finally{clock=realClock;state='loading';resetInput();contactFX.reset()}
    return totals;
  });
  console.log('Chart rehearsal',JSON.stringify(report));
  assert.equal(report.charts,96);assert.equal(report.early,18);
  assert.equal(report.ungraded,0);
  // Model the two Windows key batches emitted by each RIFFMASTER stroke,
  // including re-attacks on a still-depressed fret during another lane's tap.
  const guitar=await page.evaluate(()=>{
    const actualClock=clock, out={charts:0,restrikes:0,perfect:0,drops:0,offbeat:0,early:0};
    let now=0;
    try{
      clock=()=>now;
      for(let i=0;i<album.length;i++)for(const five of [true,false])for(const mode of [0,1,2]){
        cfg.choice=i;cfg.mode=mode;song=album[i];chooseLayout(five);resetInput();contactFX.reset();
        state='playing';chart();combo=score=hit=best=perfect=good=miss=empty=accent=bonus=0;
        const times=new Map(),active=new Set();
        const batch=t=>{if(!times.has(t))times.set(t,{on:[],off:[]});return times.get(t)};
        for(const n of notes){
          batch(n.t).on.push(n.l);batch(n.t+(n.hold||.018)).off.push(n.l);
        }
        for(const t of [...times.keys()].sort((a,b)=>a-b)){
          const {on,off}=times.get(t);now=t;concert.flush(now);
          for(const l of off){active.delete(l);concert.release(l)}
          if(!on.length)continue;
          for(const l of active){out.restrikes++;concert.release(l)}
          now+=.0005;
          for(const l of on)active.add(l);
          for(const l of [...active].sort())concert.press(l);
        }
        concert.flush(now+.02);
        out.charts++;out.perfect+=perfect;out.drops+=total-hit;out.offbeat+=empty;
        if(hit!==total||empty)console.log('Unmatched frets',i,mode,five,total-hit,empty);
        const n=notes.find(n=>n.hold>.4);
        if(n){
          const start=n.t,l=n.l;
          resetInput();chart();now=start;concert.press(l);
          now+=.08;concert.release(l);concert.flush(now+.02);
          if(latched.has(l)||!miss)throw Error('Fret release not judged at original timestamp');
          out.early++;
        }
      }
    }finally{state='loading';clock=actualClock;resetInput();contactFX.reset()}
    return out;
  });
  console.log('Guitar rehearsal',JSON.stringify(guitar));
  assert(guitar.restrikes>1000);assert.equal(guitar.charts,96);
  assert.equal(guitar.drops,0);assert.equal(guitar.offbeat,0);
  assert.equal(guitar.perfect,report.notes);
  for(const idx of [13,14,15,12,0,1,2,3,4,5,6,7,8,9,10,11]) {
    const summary=await page.evaluate(async i=>{
      state='loading';cfg.choice=i;cfg.mode=1;cfg.calm=false;chooseLayout(true);
      keys=cfg.codes.map(label);song=album[i];resetInput();contactFX.reset();
      combo=score=hit=best=perfect=good=miss=empty=accent=bonus=0;
      feedback=comboToast=null;chart();resizeStage();
      await tuneBoard(i);await concert.warm(i);
      const stars=notes.filter(n=>n.feral);
      if(!stars.length)throw Error('No special notes '+i);
      $('menu').hidden=$('tuning').hidden=$('modal').hidden=true;
      const n=stars.find(n=>n.t>=change[1]+1)||stars.at(-1);
      const large=notes.filter(n=>n.hold).sort((a,b)=>b.hold-a.hold)[0];
      return {i,title:song.title,acts:change,stars:stars.length,star:n.t,longest:large?.hold||0,head:large?.t||0};
    },idx);
    console.log('Stage',JSON.stringify(summary));
    const times=idx<13?[[summary.star+.12,'final']]:[[summary.head+.12,'sustain'],[summary.acts[0]+.55,'rise'],[summary.acts[1]+.55,'change'],[summary.star-.37,'before'],[summary.star+.12,'final']];
    for(const [at,tag] of times){
      const metrics=await page.evaluate(([t,name])=>{
        const stamp=clock;let now=-1;
        try{
          clock=()=>now;
          resetInput();contactFX.reset();chart();feedback=comboToast=null;
          state='playing';combo=score=hit=best=perfect=good=miss=empty=accent=bonus=0;
          for(const n of notes){
            if(n.t>t)break;
            now=n.t;keyDown(n.l);
            if(n.t+(n.hold||0)<=t){now+=n.hold||0;keyUp(n.l)}
          }
          now=t;advance(t);state='loading';
          const s=stageState(t,true);
          c.save();c.fillStyle='#07040c';c.fillRect(0,0,1600,900);
          concert.scene(c,s);c.restore();paintPlay(t,s,1/60);
          return {level:s.level,impact:s.fury.amp,latched:latched.size,pressure:s.gesture.pressure};
        }finally{clock=stamp;state='loading'}
      },[at,tag]);
      if(tag==='final')assert(metrics.impact>.68,'Star did not light stage '+idx);
      if(tag==='sustain')assert(metrics.latched>0&&metrics.pressure>.5,'Sustain did not move bow');
      if(tag==='rise')assert.equal(metrics.level,1);
      if(tag==='change')assert.equal(metrics.level,2);
      await page.screenshot({path:'review-'+idx+'-'+tag+'.jpg',quality:83,timeout:45000});
    }
  }
  console.log('PASS: key events, sustains, score, early release, special lighting and stage rendering');
};
