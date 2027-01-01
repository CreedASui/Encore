// The original game owns timing, grading, pause/restart and display scaling.
// A single performance state is shared by the musician, painted set and highway.
const concert = (()=>{
  const images=[],ready=[];
  let entrance=false, hits=0, specials=0;
  const geo=()=>({laneX,hitY,skyY,spacing,lanePoint,laneWidthAt,hues});
  const ui=document.createElement('style');
  ui.textContent=`
    #dots{max-width:100%;gap:0} #dots button{width:29px}
    .take strong{font-size:30px;letter-spacing:-.3px}
    .take .seal span{font-size:21px}
    .take[aria-pressed=true] .seal{box-shadow:0 0 27px color-mix(in srgb,var(--seal) 26%,transparent)}
    #tuning{background-size:cover;background-position:center;isolation:isolate}
    #tuning:before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse at center,#0a051496 6%,#05040c62 69%,#04020ad6)}
    #tuning h2{font-size:73px;text-shadow:0 6px 25px #06030c}
    #tuning .rail{height:4px;background:#fbdf8e33}
    #tuning #readyLine{background:linear-gradient(90deg,#24e584 0%,#ff4c60 24%,#ffd74c 50%,#3698ff 74%,#ff8b32 100%)}
    #tuning #readyText{color:#fff1db;text-shadow:0 1px 6px #050511}
    .padOffer{color:#edc98b;letter-spacing:.25px}
    #riffTip{display:inline-flex;align-items:center;gap:10px;font:16px "Segoe UI",sans-serif}
    #riffTip:before{content:"✧";font:26px Georgia;color:#f9d597}
  `;
  document.head.append(ui);
  function add(piece,mp3,png){
    const idx=album.length;
    const {fifthParts:five,...meta}=piece;
    album.push({...meta,music:mp3});fifthParts.push(five);
    const img=images[idx]=new Image();
    img.src='data:image/png;base64,'+png;
    ready[idx]=img.decode().catch(()=>null);
  }
  function describe(s){
    const bg=images[s.theme];
    const t=s.t;
    const a=s.menu?0:s.level;
    const impact=s.menu?0:s.fury.amp;
    return {t,song:s.theme,act:a,u:s.menu?0:clamp(t/trackEnd),beat:s.beat,
      phase:s.phase,actTime:s.actTime,menu:s.menu,gesture:s.gesture,energy:s.energy,
      impact,pulse:s.pulse,reduced:s.reduced,flashes:!s.reduced,
      plate:bg && bg.complete && bg.naturalWidth?bg:null};
  }
  function scene(c,s){
    if(s.theme<13) {
      if(!window.hasConcertRoom||!window.hasConcertRoom())drawHall(c,s);
      drawSolo(c,s);
    }
    c.save();
    try{
      window.EncoreScenes.draw(c,describe(s));
      if(s.menu&&s.theme>=13){
        const g=c.createLinearGradient(0,0,0,900);
        g.addColorStop(0,'#05021318');g.addColorStop(.67,'#08021100');g.addColorStop(1,'#08010ebd');
        c.fillStyle=g;c.fillRect(0,0,1600,900)
      }
    }finally{c.restore()}
  }
  function intro(idx){
    const page=$('tuning'),bg=images[idx];
    if(bg){
      page.style.backgroundImage='linear-gradient(#0d051b83,#090512bd),url("'+bg.src+'")';
    }else page.style.removeProperty('background-image');
  }
  async function warm(idx){
    window.EncoreBoardFX.warm?.(idx,geo());
    if(idx<13)return;
    await ready[idx];
    await new Promise(r=>setTimeout(r,0));
    c.save();
    try {
      window.EncoreScenes.draw(c,describe(stageState(-1,true)));
    }finally{c.restore()}
    await new Promise(r=>setTimeout(r,0))
  }
  // Apply a constant gain to the quiet orchestral recording and a short
  // end taper to all three pieces. No resampling, look-ahead or time shift.
  function master(idx,mix){
    const gain=idx===15?Math.pow(10,8/20):1;
    const tail=Math.round(mix.sampleRate*.52);
    for(let ch=0;ch<mix.numberOfChannels;ch++){
      const data=mix.getChannelData(ch);
      if(gain!==1)for(let i=0;i<data.length;i++)data[i]*=gain;
      for(let i=0;i<tail;i++)data[data.length-1-i]*=.5-.5*Math.cos(Math.PI*i/tail);
    }
  }
  function backing(mix){
    // Keep the full recording sample-aligned. On a miss the new pieces retain
    // a quiet, low-passed version of the same mix until the next attack.
    const bg=ac.createBuffer(mix.numberOfChannels,mix.length,mix.sampleRate);
    const alpha=1-Math.exp(-2*Math.PI*510/mix.sampleRate);
    for(let ch=0;ch<mix.numberOfChannels;ch++){
      const src=mix.getChannelData(ch),out=bg.getChannelData(ch);
      let v=0;
      for(let i=0;i<src.length;i++){v+=alpha*(src[i]-v);out[i]=v*.53}
    }
    return bg;
  }
  function reset(){
    hits=0;
    // Mark early melodic accents too, without adding any off-beat attacks.
    let after=6;
    for(const n of notes){
      if(n.t>wildAt-1.9)break;
      if(n.t>=after && !n.hold && n.big && n.next>.17){n.feral=true;after=n.t+8.8}
    }
    specials=notes.reduce((sum,n)=>sum+Number(!!n.feral),0);
  }
  function collect(n,t){
    if(!n.feral)return;
    hits++;window.EncoreBoardFX.hit(n.l,t,cfg.choice);
  }
  function tempo(s){
    if(s.theme<13)return Math.round(lerp(song.opening,song.bpm,s.rise));
    // Average two bars of the actual recorded pulse. Recalculate on the downbeat
    // to keep the readout stable through rubato and half-time passages.
    const from=clamp(4*Math.floor(s.beat/4)-4,0,events.length-9);
    return Math.round(480/(events[from+8]-events[from]));
  }
  // Windows re-articulates a chord by sending up/down for the complete
  // fret mask. A still-depressed sustain may be part of that chord. Only
  // coalesce the brief pair for an early release on a latched fret. Keep
  // the original audio timestamp when judging a real release.
  const pending=new Map();
  function flush(now,force=false){
    for(const [l,q] of pending){
      if(force||now-q.at>=.014){
        pending.delete(l);
        if(latched.get(l)===q.note)keyUp(l,q.stamp,q.at);
      }
    }
  }
  function release(l,stamp){
    const n=latched.get(l);
    if(state==='playing'&&n&&held[l]){
      const at=clock(stamp);
      if(at<n.t+n.hold-.001){
        if(!pending.has(l))pending.set(l,{at,stamp,note:n});
        return;
      }
    }
    pending.delete(l);keyUp(l,stamp)
  }
  function press(l,stamp){
    const q=pending.get(l);
    if(q){
      const now=clock(stamp);pending.delete(l);
      if(q.note===latched.get(l)){
        if(now-q.at<.014)return;
        keyUp(l,q.stamp,q.at)
      }
    }
    keyDown(l,stamp)
  }
  function clear(){pending.clear()}
  function result(){return specials?' &nbsp; · &nbsp; ✧ '+hits+'/'+specials+' stars':''}
  function syncMenu(){
    const prompt=document.querySelector('.padOffer');
    if(prompt && !entrance){
      prompt.innerHTML='<span id="riffTip">RIFFMASTER &nbsp; Strum to browse &nbsp; · &nbsp; View to play &nbsp; · &nbsp; Menu to pause</span>';
      entrance=true;
    }
  }
  return {add,describe,scene,geo,master,backing,intro,warm,reset,collect,result,syncMenu,tempo,press,release,flush,clear};
})();
