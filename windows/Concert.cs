using System;
using System.IO;
using System.Text;
using System.Reflection;

internal static partial class Edition {
    static string ReadEmbedded(string name) {
        using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using(var r=new StreamReader(s,utf8))return r.ReadToEnd();
    }
    static void Blob(TextWriter w,string name){
        using(var resource=Assembly.GetExecutingAssembly().GetManifestResourceStream(name)){
            using(var m=new MemoryStream()){
                resource.CopyTo(m);
                w.Write(Convert.ToBase64String(m.GetBuffer(),0,(int)m.Length));
            }
        }
    }
    static void Extend(TextWriter w) {
        w.WriteLine();
        w.WriteLine(ReadEmbedded("BoardFx.js"));
        w.WriteLine(ReadEmbedded("Scenes.js"));
        w.WriteLine(ReadEmbedded("Concert.js"));
        foreach(string name in new string[]{"Corsair","Voltage","Aurora"}){
            w.Write("concert.add(");
            w.Write(ReadEmbedded(name+".json"));
            w.Write(",'");Blob(w,name+".mp3");
            w.Write("','");Blob(w,name+".png");w.WriteLine("');");
        }
    }
    static void Integrate(StringBuilder b) {
        Edit(b,"'XII','XIII'],modes=","'XII','XIII','XIV','XV','XVI'],modes=",true);
        Edit(b,"'#88f5da'];","'#88f5da','#75ebfb','#ff9165','#b9bdff'];",true);
        Edit(b,"choice:12,records:{}","choice:13,records:{}",true);
        Edit(b,"'BracketLeft'].indexOf(e.code)","'BracketLeft','BracketRight','Backslash','Semicolon'].indexOf(e.code)",true);
        // The same receiver can appear as a browser gamepad and a GameInput device.
        Edit(b,"p&&p.connected&&p.mapping==='standard'&&p.buttons.length>=16",
          "p&&p.connected&&!/riffmaster|0e6f.*0248/i.test(p.id||'')&&p.mapping==='standard'&&p.buttons.length>=16",true);
        Edit(b,"Math.round(lerp(song.opening,song.bpm,s.rise))","concert.tempo(s)",true);
        Edit(b,"function keyUp(l,stamp){","function keyUp(l,stamp,releaseAt){",true);
        Edit(b,"const t=clock(stamp);\n if(t>=n.t+n.hold-","const t=releaseAt??clock(stamp);\n if(t>=n.t+n.hold-",true);
        Edit(b,"if(!e.repeat)keyDown(index,e.timeStamp)","if(!e.repeat)concert.press(index,e.timeStamp)",true);
        Edit(b,"if(i>=0)keyUp(i,e.timeStamp)","if(i>=0)concert.release(i,e.timeStamp)",true);
        Edit(b,"function advance(t){","function advance(t){\n concert.flush(t);",true);
        Edit(b,"pausedAt=stopFrame=clock();","concert.flush(clock(),true);pausedAt=stopFrame=clock();",true);
        Edit(b,"function resetInput(){","function resetInput(){concert.clear();",true);
        Edit(b,"'The Escapement','The Thirteenth Hour']\n].map(([coat",
          "'The Escapement','The Thirteenth Hour'],\n"+
          "[0x142b3e,0x671b28,0xffd179,0x28cbcf,0x6dfaf9,0x5b251c,'Full Sail','Storm on the Meridian'],\n"+
          "[0x351628,0x58182d,0xffbe58,0xf94c36,0x9ac9ff,0x4d1429,'Rising Pressure','The Dynamo'],\n"+
          "[0x103059,0x385391,0xfef4d8,0x54dbea,0xa3f8ff,0x17284d,'The Frozen Waltz','The Northern Lights']\n].map(([coat",true);
        Edit(b,"'The Escapement','The Thirteenth Hour']\n].map(([set",
          "'The Escapement','The Thirteenth Hour'],\n"+
          "['meridian',8,'BROADSIDE',0x54e8ec,'Full Sail','Storm on the Meridian'],\n"+
          "['voltage',6,'OVERDRIVE',0xff732e,'Rising Pressure','The Dynamo'],\n"+
          "['glass',8,'AURORA',0x8eedff,'The Frozen Waltz','The Northern Lights']\n].map(([set",true);
        Edit(b,"setupWheel();showChoices();","setupWheel();showChoices();concert.syncMenu();",true);
        Edit(b,"Tap stars like regular notes.","Strike a star to change the scenery and send light up the strings. On RIFFMASTER, fret first and strum on the beat.",true);
        Edit(b,"const ledger=sustainAwards[cfg.choice];","const ledger=sustainAwards[cfg.choice]||{};",true);
        Edit(b,"frenzy.mark();total=","frenzy.mark();concert.reset();total=",true);
        Edit(b,"frenzy.hit(n,t);n.done=1;","frenzy.hit(n,t);concert.collect(n,t);n.done=1;",true);
        Edit(b,"+' &nbsp; · &nbsp; '+modes[cfg.mode]+'</p><div class=\"numbers\">",
          "+' &nbsp; · &nbsp; '+modes[cfg.mode]+concert.result()+'</p><div class=\"numbers\">",false);
        Edit(b,"song=album[idx];$('readyTitle')","song=album[idx];concert.intro(idx);$('readyTitle')",true);
        Edit(b,"await window.tuneStage?.(c,idx,p=>","await concert.warm(idx);if(idx<13)await window.tuneStage?.(c,idx,p=>",true);
        Edit(b,"const decoded=await decode(accompaniments[idx]);","const decoded=idx>=13?concert.backing(buffers[idx]):await decode(accompaniments[idx]);",true);
        Edit(b,"buffers[idx]=await decode(song.music);","buffers[idx]=await decode(song.music);if(idx>=13)concert.master(idx,buffers[idx]);",true);
        Edit(b,".39,.16,.8,.83][cfg.choice]",".39,.16,.8,.83,.75,.91,.38][cfg.choice]",true);
        Edit(b,"if(!window.hasConcertRoom||!window.hasConcertRoom())drawHall(c,s);drawSolo(c,s);c.restore();","concert.scene(c,s);c.restore();",true);
        Edit(b,"const tile=window.boardInlay?.(id);","const tile=window.EncoreBoardFX.tile(id)||window.boardInlay?.(id);",true);
        Edit(b,"paintBoard(s);","paintBoard(s);const fx=concert.describe(s),board=concert.geo();window.EncoreBoardFX.transition(c,fx,board);",true);
        Edit(b,"c.globalAlpha=alpha;drawGem(n,x,y,p,t,hold)","c.globalAlpha=alpha;drawGem(n,x,y,p,t,hold);if(n.feral)window.EncoreBoardFX.special(c,fx,n,x,y,p);",true);
        Edit(b,"c.globalAlpha=1;\n performanceHUD(t,s)","c.globalAlpha=1;window.EncoreBoardFX.feedback(c,fx,board);\n performanceHUD(t,s)",true);
    }
}
