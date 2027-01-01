/* Encore · illuminated marquetry
   The chart, judgement and stage projection belong to the game. This layer
   draws on the same clock, with no independent animation loop or audio. */
(() => {
'use strict';
const TAU=Math.PI*2, {cos,sin,abs,PI,max,min}=Math;
const sat=x=>max(0,min(1,x)), mix=(a,b,p)=>a+(b-a)*p;
const ease=x=>sat(x)**2*(3-2*sat(x));
const white='#fff9e2', ink='#0e0a19', brass='#efbd73';
const fallback=['#24e584','#ff4c60','#ffd74c','#3698ff','#ff8b32'];
// Enamel for the hall / transformation / finale, two metals and a die.
const themes=[
  ['62bace','51d2ff','b5fbff','86afff','e8fff9', 'M0-18L13 0 0 18-13 0ZM0-18L5 0 0 18-5 0ZM-13 0H13M-13-9L-9-15M13-9L9-15'],
  ['b675b8','b16bff','efabff','e69f76','ffdf86', 'M0-5Q-9-15-18-8Q-18 7-8 6Q-3 6 0 12Q3 6 8 6Q18 7 18-8Q9-15 0-5ZM-13-4Q-7-6-4 1Q-11 3-13-4ZM13-4Q7-6 4 1Q11 3 13-4ZM0-6V-14'],
  ['928dcb','798bfc','c9c2ff','8fb7ed','e4eaff', 'M1-16A16 16 0 1 0 15 8A15 15 0 0 1 1-16ZM10-12L12-6 17-4 12-2 10 4 8-2 3-4 8-6Z'],
  ['c14b55','ee3036','ff7b36','d54b28','ffca74', 'M-16-15L-13-3 0 14 13-3 16-15 5-3 0 6-5-3ZM0-16L3-10 0-4-3-10Z'],
  ['cc702d','ff8d27','ffd04f','da5c21','ffdf92', 'M-15-8L-8 0 0-14 8 0 15-8 11 8H-11ZM-10 13H10M0-2V4'],
  ['597eae','608ffc','71d9ff','9ab6ff','dbfbff', 'M0-16C-3-9-13-4-13 4A13 13 0 1 0 13 4Q13-3 0-16ZM-6 3Q1-3 6 3Q10 11 2 12Q-5 13-3 7Q-1 4 2 7'],
  ['d18c96','ff6f72','ffbcaf','fa9a93','fff1d4', 'M-17-6L-3 0 1-16 6-2 17-7 4 8 0 16-4 8ZM-3 0L4 8 6-2M-4 8L-3 0'],
  ['bf5568','f54d62','ff916a','ea6267','ffe4a4', 'M0-13C-10-22-21-5-14 3Q-13 16 0 15Q12 17 15 3Q20-12 8-12L0-13ZM-7-7C-17-1-5 12 5 8Q14 2 7-4Q-2-10-4-2Q-4 4 2 2'],
  ['32bf94','23dcbd','ffd458','eb9b42','ffe78a', 'M0-18V-11M0 11V18M11 0H18M-18 0H-11M8 8L13 13M-8-8L-13-13M-8 8L-13 13M8-8L13-13M0-8A8 8 0 1 0 0 8A8 8 0 1 0 0-8Z'],
  ['5ca164','68e692','c0f685','96c868','f2c782', 'M0 17V-4M0 5Q-17 3-14-14Q2-13 0 5ZM0 0Q2-15 14-17Q17-1 0 0ZM-6 13L-10 8M6 13L10 8'],
  ['518fbd','44c5ea','ffb745','eaa252','fff2ba', 'M0-17L5-10 12-12 10-5 17 0 10 5 12 12 5 10 0 17-5 10-12 12-10 5-17 0-10-5-12-12-5-10ZM0-8L7 0 0 8-7 0Z'],
  ['b77798','b85180','ff4773','d197b0','eee0eb', 'M-10 12Q-17-13 14-17L12-5 6-2 11-1 8 6 0 6 4 9Q0 14-10 12ZM-15 17L9-11'],
  ['62b1a2','56edde','f6b45b','d38b42','ffeeaf', 'M0-15A15 15 0 1 0 0 15A15 15 0 1 0 0-15ZM0-11V0L7 4M10 0H13M-10 0H-13M0 10V13'],
  ['43acc7','45d7ce','ffaf51','c78e54','f9dea0', 'M0-18L4-5 17 0 4 5 0 18-4 5-17 0-4-5ZM0-18V0H17M0 18V0H-17M-11-11L-7-7M11 11L7 7M-11 11L-7 7M11-11L7-7'],
  ['ee8052','83c6ff','ff6b45','cf815d','ffefe7', 'M1-17L-13 3H-2L-6 17 13-6H2L9-17Z'],
  ['92a9da','a594ff','70e6ff','889fcd','e1fcff', 'M-11 14H11M0 13Q-19 9-11-8Q-8-16-15-16M0 13Q19 9 11-8Q8-16 15-16M-13-8H13M-5-8V7M5-8V7M0-8V10']
].map(row=>({tints:row.slice(0,3).map(h=>'#'+h),bronze:'#'+row[3],gold:'#'+row[4],die:row[5]}));
const theme=id=>themes[id]||themes[0];
function gradient(c,x,y,u,v,...colors) {
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((h,i)=>g.addColorStop(i/(colors.length-1),h));return g;
}
function stroke(c,col,w=1) {c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function line(c,x,y,u,v,col,w=1) {c.beginPath();c.moveTo(x,y);c.lineTo(u,v);stroke(c,col,w)}
function ring(c,x,y,rx,ry,col,w=1,a=0,b=TAU) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,a,b);stroke(c,col,w)
}
function path(c,d,fill,col,w) {
  const p=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(col){c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}
}
function spark(c,x,y,w,h,col) {
  c.beginPath();c.moveTo(x-w,y);
  c.quadraticCurveTo(x,y-h*.04,x,y-h);c.quadraticCurveTo(x,y,x+w,y);
  c.quadraticCurveTo(x,y,x,y+h);c.quadraticCurveTo(x,y,x-w,y);
  c.fillStyle=col;c.fill()
}
function glow(c,x,y,w,h,col,alpha) {
  if(alpha<=0)return;
  c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha*=sat(alpha);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,col);g.addColorStop(.28,col+'8c');g.addColorStop(1,col+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function local(c,x,y,a,k,f,sy=k) {
  c.save();c.translate(x,y);c.rotate(a);c.scale(k,sy);f();c.restore()
}
function turns(c,n,fn){for(let i=0;i<n;i++)local(c,0,0,i*TAU/n,1,()=>fn(i))}
function canvas(w,h) {
  const el=document.createElement('canvas');el.width=w;el.height=h;
  return el
}
function noise(i) {const a=sin(i*433.163+13.9)*13317.91;return a-Math.floor(a)}

// Additional roll papers share the game's 768 × 1024 repeat. All seams meet
// exactly, including the etched grain, speaker grille and mahogany stripes.
let currentPaper=null;
function tile(id) {
  if(id!==13&&id!==14&&id!==15)return null;
  if(currentPaper?.id===id)return currentPaper.el;
  const el=canvas(768,1024),c=el.getContext('2d',{alpha:false});
  const H=1024,W=768;
  c.lineCap='round';c.lineJoin='round';
  const P=(d,f,e,w=2)=>path(c,d,f,e,w), R=(r,t,w=2)=>ring(c,0,0,r,r,t,w);
  const lineAt=(x,y,u,v,col,w)=>line(c,x,y,u,v,col,w);
  const gold=id===13?'#916b40':id===14?'#a97765':'#8297b8';
  const dark=id===13?'#051423':id===14?'#0d0b19':'#09142e';
  const mirror=f=>{f();local(c,0,0,0,-1,f,1)};
  function radial(r,count,lg,sm,color) {
    turns(c,count,i=>lineAt(0,-r,0,-r+(i%4?sm:lg),color,i%4?1.8:4))
  }
  c.fillStyle=id===13?gradient(c,0,0,W,0,'#071625','#0d4051','#0f2d3d','#104657','#071625'):
    id===14?gradient(c,0,0,W,0,'#170b18','#38212e','#171424','#38212e','#170b18'):
    gradient(c,0,0,W,0,'#0b142c','#253d62','#1c2349','#253d62','#0b142c');
  c.fillRect(0,0,W,H);c.translate(384,512);
  if(id===13){
    // Soundings, night tide and a many-pointed brass wind rose.
    for(let j=-6;j<=6;j++) {
      lineAt(-385,96*j,385,96*j,'#55878a65',1);
      lineAt(j*64,-512,j*64,512,'#55878a65',1);
      if(j%2)lineAt(-384,j*56,384,-j*56,'#64b6b045',1.6)
    }
    for(let i=0;i<95;i++) {
      const x=noise(i)*728-364,y=noise(i+211)*990-495;
      spark(c,x,y,2+noise(i+77)*4,3+noise(i+117)*6,'#bda578aa')
    }
    local(c,0,24,0,1,()=>{
      R(330,'#0a2136',12);R(331,gold,2);R(321,gold,3);
      radial(315,144,23,9,'#ab8752bb');
      R(290,'#6a9d98a0');R(254,dark,12);R(254,gold,3);
      turns(c,16,i=>{
        const r=i%2?171:i%4?224:286;
        P('M0 '+(-r)+'L32 -42 0 0 -32 -42Z','#176069',dark,5);
        P('M0 '+(-r)+'L0 0 -32 -42Z',i%2?'#133c4c':'#674d34',gold,2.5)
      });
      R(58,dark,16);R(58,gold,2);R(49,'#b18b56',2);
      P('M-25 28L0-33 25 28 0 11Z',gold);P('M0-33V11L25 28Z','#37656f')
    });
    for(const y of [-512,512]) local(c,0,y,0,1,()=>{
      for(let j=-5;j<=3;j++){
        const off=(j&1)*42;
        for(let k=-5;k<=5;k++) local(c,k*84+off,j*24,0,1,()=>{
          P('M-42 0Q0-58 42 0V24H-42Z',j%2?'#0e3346':'#103e4f','#226270',2);
          P('M-30 0Q0-42 30 0M-19 0Q0-26 19 0',null,'#36737e',1.6)
        })
      }
      // A brigantine picked out in copper, with laced stays and a split pennant.
      P('M-143 77Q-55 82 157 52L89 103Q31 121-91 116Z',dark,gold,3);
      P('M-102 88Q24 87 113 69M-88 102Q0 102 68 90',null,'#8f693e',3);
      for(const [x,y,k] of [[-68,-64,.69],[1,-133,1],[76,-51,.58]])local(c,x,y,0,k,()=>{
        P('M0 204V0M-53 182L0 15 60 179',null,gold,2);
        P('M-2 2Q-26-6-38 6L-66 5-46 12-63 24Q-22 13-2 24Z','#804134',gold);
        for(let j=0;j<3;j++)local(c,0,36+j*47,0,.57+j*.2,()=>{
          P('M-48 0Q-23 32-57 68Q0 55 57 68Q33 37 48 0Z','#225466',gold,3);
          P('M-48 0Q0 11 48 0M-23 8Q-10 25-25 55',null,'#427d81',3)
        })
      });
      P('M-155 122Q0 108 155 143M-183 151Q-85 121 0 148Q110 161 172 135',null,'#377781',5)
    });
    mirror(()=>{
      lineAt(351,-512,351,512,dark,16);
      for(let y=-512;y<=512;y+=16)lineAt(346,y+4,356,y-4,gold,3.8);
      lineAt(364,-512,364,512,gold,2)
    })
  }else if(id===14){
    // Cabinet cloth, a ribbed cone, twin stamped wings and chrome pickups.
    const mesh=canvas(16,16),m=mesh.getContext('2d');
    m.fillStyle='#0c071455';m.fillRect(0,0,16,16);
    for(let i=0;i<2;i++){
      const x=4+8*i;
      ring(m,x,x+1,3,3,'#99819455',2);ring(m,x,x,2,2,'#070710',4)
    }
    c.fillStyle=c.createPattern(mesh,'repeat');c.fillRect(-384,-512,768,1024);
    const steel=gradient(c,-350,-295,270,387,'#292642','#5d526e','#33253a','#855166','#35324a','#686487');
    R(309,dark,39);R(311,steel,19);R(290,'#b33f29',5);R(279,dark,12);
    for(let r=270;r>80;r-=11){R(r,'#402b45',10);R(r,'#151321',6);R(r-3,'#68526e88',2)}
    radial(280,60,30,10,'#b7562899');
    mirror(()=>{
      for(let i=0;i<5;i++)local(c,8*i,29*i,0,1-i*.06,()=>{
        P('M62 -72L224 -159 374 -191 319 -137 183 -88 79 -12Z',steel,dark,5);
        P('M174 -118L352 -180 309 -145 106 -51Z',i%2?'#6e2830':'#903927',dark,3);
        P('M121 -96L233 -154 341 -180',null,'#8e7a8a',2)
      })
    });
    P('M-152-108Q0-211 152-108Q226-29 26 190Q0 215-26 190Q-226-29-152-108Z','#1d162e',steel,16);
    P('M-140-100Q0-192 140-100Q201-29 23 169Q0 188-23 169Q-201-29-140-100Z',null,'#934532',4);
    P('M-20-113L-85 29 -9 20 -43 127 94-29 16-19 77-113Z','#993525',gold,5);
    P('M-20-113L-85 29 -22 8 15-113Z','#bc583f');
    for(const y of [-512,512])local(c,0,y,0,1,()=>{
      P('M-285-110H285L367-36V36L285 110H-285L-367 36V-36Z',dark,steel,5);
      for(let j=-1;j<=1;j++)local(c,0,j*65,0,1,()=>{
        P('M-235-27H235Q265 0 235 27H-235Q-265 0-235-27Z',steel);
        for(let i=-3;i<=3;i++)local(c,69*i,0,(i*j+4)*.61,1,()=>{
          R(11,dark,7);R(8,gold,4);lineAt(-7,0,7,0,dark,5)
        })
      })
    });
    mirror(()=>{
      lineAt(359,-512,359,512,dark,23);
      for(let i=-15;i<16;i++)lineAt(354,i*32+9,364,i*32-9,i%4?'#7e2f22':'#d94b34',5)
    })
  }else{
    // Lapis, frosted silver and a gilded lyre suspended in a wreath.
    for(let i=-91;i<=91;i++) {
      c.beginPath();
      for(let j=0;j<=48;j++){
        const a=TAU*j/48;c.lineTo(i*4.25+2*sin(a*2+i*.14)+1.15*cos(a*5+i*.09),-512+1024*j/48)
      }
      stroke(c,i%3?'#0809164f':'#7a9fd42e',1+noise(i)*2.5)
    }
    const goldLeaf=gradient(c,-178,-251,181,255,'#547cac','#b2bcc9','#615782','#688ec0','#406ca0');
    // Each ice crystal is engraved into the stationary paper before projection.
    function crystal(x,y,r) {
      local(c,x,y,0,r/62,()=>turns(c,6,()=>{
        P('M0 0V-61M-12-49L0-37 12-49M-7-33L0-26 7-33',null,'#8fbfd8',3);
        P('M0-5L-6-17 0-22 6-17Z','#6089c6',gold,1.5)
      }))
    }
    crystal(0,-195,56);
    for(const x of [-1,1]){
      crystal(x*252,-308,39);crystal(x*276,284,27);
      crystal(x*221,353,12);crystal(x*173,-365,17)
    }
    for(const r of [292,284,274])R(r,r===284?dark:gold,r===284?9:2.5);
    mirror(()=>{
      P('M-12 318Q360 196 288-159',null,goldLeaf,8);
      for(let j=0;j<=16;j++)local(c,0,0,1.38-j*.12,1,()=>{
        P('M300 0Q268-5 266-61Q295-53 300 0M308-13Q310-53 352-77Q344-22 308-13',goldLeaf,dark,3);
        P('M302 0L276-44M309-16L341-64',null,'#27365b',2)
      });
      P('M8 207C248 189 172-27 130-92Q94-148 166-157C124-230 57-162 82-100C127 4 187 128 12 153Z',gradient(c,0,-208,0,167,'#98704c','#c49e74','#5578a1','#b79778'),dark,6);
      P('M22 174Q182 140 135-12M97-116C68-191 186-186 138-137Q120-126 114-143',null,'#263959',7);
      P('M57 194Q153 177 166 97Q178 157 131 211Q113 174 105 214Q66 236 57 194',goldLeaf,dark,4)
    });
    for(let i=-3;i<=3;i++){
      lineAt(24*i,-110,23*i,171,'#160d1b',8);
      lineAt(24*i,-110,23*i,171,gold,3)
    }
    crystal(0,27,49);
    for(const [y,w] of [[-111,113],[161,73],[218,105]]){
      lineAt(-w,y,w,y,dark,29);lineAt(-w,y,w,y,goldLeaf,19);lineAt(-w,y-5,w,y-5,'#a8dbf0',2)
    }
    for(const y of [-512,512])local(c,0,y,0,1,()=>{
      turns(c,16,i=>P('M0-16Q-44-106 0-168Q44-106 0-16Z',i%2?'#365d88':'#433b6c',gold,2));
      R(54,dark,18);R(56,gold,4);R(43,gold,3);
      turns(c,6,()=>P('M0 0Q-18-23 0-36Q18-23 0 0Z',goldLeaf));
      mirror(()=>{
        P('M115-8C300-221 422 60 281 59C217 58 260-35 284 15M135 8Q212-19 240 46Q298 149 355 66',null,gold,5);
        P('M169-36Q251-105 305-65Q249-76 242-55Q212-64 169-36M201 5Q234 22 218 58Q213 25 162 17',goldLeaf)
      })
    });
    mirror(()=>{
      for(const x of [357,362,370])lineAt(x,-512,x,512,x===362?dark:gold,3);
      for(let y=-504;y<512;y+=16)lineAt(361,y,363,y,gold,3)
    })
  }
  const grain=canvas(96,128),v=grain.getContext('2d'),img=v.createImageData(96,128);
  for(let i=0;i<img.data.length;i+=4){
    const k=noise(i);img.data[i]=img.data[i+1]=img.data[i+2]=k>.5?148:1;img.data[i+3]=abs(k-.5)*33
  }
  v.putImageData(img,0,0);
  c.setTransform(1,0,0,1,0,0);c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,W,H);
  c.fillStyle='#08061621';c.fillRect(0,0,W,H);
  currentPaper={id,el};return el
}

function edges(g){
  return [g.laneX[0]-g.spacing*.5,g.laneX[g.laneX.length-1]+g.spacing*.5]
}
function strip(c,g,a,b,y,z,fill){
  c.beginPath();c.moveTo(g.lanePoint(a,y),y);c.lineTo(g.lanePoint(b,y),y);
  c.lineTo(g.lanePoint(b,z),z);c.lineTo(g.lanePoint(a,z),z);c.closePath();c.fillStyle=fill;c.fill()
}
function caseAt(g,edge,side) {
  const y=g.hitY-44;
  return [g.lanePoint(edge,y)+side*41,y]
}
function seal(c,art,tone,level) {
  const {bronze,gold,die}=art;
  const metal=gradient(c,-15,-37,9,34,bronze,gold,'#69422f',bronze,white,'#684733');
  const face=gradient(c,0,-21,0,20,'#27263a',ink,'#07040e');
  if(level===2) {
    turns(c,8,()=>path(c,'M-6-31L0-42 6-31Z',bronze,ink,2));
    turns(c,8,()=>path(c,'M-3-31L0-39 1-32Z',gold))
  }
  c.beginPath();c.arc(0,0,33,0,TAU);c.fillStyle=face;c.fill();
  ring(c,0,0,31,31,ink,9);ring(c,0,0,31,31,metal,5);
  ring(c,0,0,26,26,tone+'b8',1.5);ring(c,0,0,21,21,metal,1);
  turns(c,24,k=>line(c,0,-24,0,k%3?-23:-21,k%3?bronze:gold,1.5));
  glow(c,0,-6,29,30,tone,.25);
  path(c,die,null,ink,4.5);
  path(c,die,null,gradient(c,0,-17,0,16,white,gold,tone,white),2.25);
  for(const side of [-1,1])local(c,side*30,0,0,1,()=>{
    path(c,'M0-6L5 0 0 6-5 0Z',tone,ink,1.5);spark(c,-1,-2,2,3,white)
  })
}
// Cache only the active song's three transparent frames. The central fabric
// and timing marks beneath them always come from the native projection.
let paperKey='',layers=[];
// Inlaid bridge ends. Each family has its own silhouette as well as its die.
function flourish(c,id,art,tone) {
  const {gold,bronze}=art;
  const silver=gradient(c,-18,-45,24,-103,bronze,ink,tone+'b6',ink);
  const leaf=gradient(c,-11,-20,20,-113,bronze,gold,'#7c4c28',gold,white);
  const cut=(d,f=silver)=>{
    path(c,d,ink,ink,5.6);path(c,d,f,leaf,1.7)
  };
  const ridge=(d,w=1.45)=>path(c,d,null,leaf,w);
  if(id===13||id===5) {
    // Three breaking waves and their curling foam.
    cut('M-29-11C-27-46-33-90 3-118Q25-135 38-111Q31-115 18-107Q-7-87 0-70Q23-108 46-82Q14-83 19-45C51-78 64-45 54-30Q53-54 34-28L25-2Z');
    path(c,'M-22-17Q-34-55-4-92Q-22-43 6-40Q21-70 32-59Q12-49 24-26Z',tone+'a2');
    ridge('M-21-10C-30-50-12-71-9-85Q0-116 31-116M-18-62Q-23-83-4-103M-5-33Q-6-80 33-84M21-32Q27-56 45-49');
    for(const [x,y,r] of [[3,-116,2],[-20,-96,2.4],[10,-84,2.2],[41,-63,1.9],[49,-71,1.6],[3,-61,2.8]])ring(c,x,y,r,r,white,1.2)
  }else if(id===14) {
    cut('M-29-19L-17-118 1-81 16-144 22-34 41-64 26 11 0 46-19 18Z');
    path(c,'M-19-14L-17-90 1-55 15-131 9-38 3-49 0-12Z',tone+'c8');
    ridge('M-22-11L-19-50M15-106L15-43 2-22M30-36L22-19',2.4)
  }else if(id===15||id===2||id===1||id===10) {
    cut('M-26-13C-36-44-18-54-19-88C-21-132 37-131 23-92C17-79-5-84 1-99C5-108 16-101 10-95Q18-98 10-106Q-14-109-2-66Q53-121 53-72Q49-47 34-59Q24-69 39-73Q4-68 30 3Z');
    ridge('M-16-20C-22-51-3-60-12-86Q-17-120 13-116M-4-24Q-3-83 42-81');
    cut('M17-30Q39-60 49-41Q30-43 30-28Q28-11 17-17',bronze);
    path(c,'M-12-29Q-16-47-1-65Q-12-30 7-19ZM5-35Q3-54 23-66Q11-49 20-38Z',tone+'9e');
    spark(c,3,-45,5,9,gold)
  }else if(id===9||id===7||id===6||id===11) {
    cut('M-28-21Q-33-63 4-124Q31-86 22-63L11-54 31-60Q35-47 20-29Q28-44 54-46Q43-17 27-6Z');
    path(c,'M-18-21Q-21-71 4-117L-3-25Z',tone+'7f');
    ridge('M-17-18Q2-46 4-111M-6-45L-19-63M0-59L17-82M-9-34Q16-39 24-53M11-11Q30-31 48-41');
    for(let j=0;j<4;j++)line(c,-5+j*2,-41-j*10,10+j*2,-53-j*10,tone+'b0',1.5)
  }else if(id===0||id===8||id===12){
    cut('M-22-10L-24-87 -16-119 -5-83 5-136 16-111 11-72 34-106 37-79 13-32 46-58 40-32 11 6Z');
    path(c,'M-20-26L-16-113 -6-26 4-126 7-40 32-100 6-24Z',tone+'9d');
    ridge('M-13-61L-9-37M6-114L0-57M14-52L31-89M22-31L32-40',2);
    if(id===12)for(let j=0;j<7;j++)line(c,-21,-92+j*9,-24,-92+j*9,gold,1.8)
  }else{
    cut('M-27-8C-31-78-12-69-18-120Q-4-92-5-73Q8-80 14-121Q33-88 12-47Q31-50 40-72Q46-15 20 6L4 43-20 16Z');
    path(c,'M-20-9Q-20-53-10-76Q-11-41-4-52Q14-70 15-96Q20-55 0-29L19-39Q12-16 9-16Z',tone+'8b');
    ridge('M-13-17Q-23-53-13-84M-5-17Q-3-45 17-79M15-21Q32-37 35-51')
  }
}
function frameLayer(id,act,g) {
  const [L,R]=edges(g),y=g.skyY,h=g.hitY;
  const key=[id,L,R,g.laneX.length,y,h,g.laneWidthAt(y)].join('/');
  if(key!==paperKey){layers=[];paperKey=key}
  if(layers[act])return layers[act];
  const left=Math.floor(L-102),top=y-36,w=Math.ceil(R-L+204),height=h-y+98;
  const el=canvas(Math.ceil(w*1.5),Math.ceil(height*1.5));
  const c=el.getContext('2d');c.scale(el.width/w,el.height/height);c.translate(-left,-top);
  c.lineCap=c.lineJoin='round';
  const art=theme(id),tone=art.tints[act],{bronze,gold}=art;
  const metal=gradient(c,0,y,0,h,bronze,white,bronze,'#573732',gold,'#71462c',bronze,white);
  const enamel=gradient(c,0,y,0,h,tone+'00',tone+'9c',tone+'5f',tone+'ff',gold);
  const fields=gradient(c,0,y,0,h,tone+'04',tone+['08','15','25'][act],tone+'00');
  strip(c,g,L,R,y,h,fields);
  // Local, lane-coloured reflections leave the playable centre and each
  // vibrating string clear. Finale channels gain a second foil edge.
  for(let j=0;j<g.laneX.length;j++){
    const col=g.hues[j],b=g.laneX[j],a=g.spacing*.5;
    const rail=gradient(c,0,y,0,h,col+'00',col+['17','34','4f'][act],col+'03');
    for(const side of [-1,1]){
      const d=b+side*(a-3);
      strip(c,g,d,d-side*(8+act*3),y,h-24,rail);
      strip(c,g,d,d-side*1.3,y,h-24,col+['36','69','98'][act]);
      if(act===2)strip(c,g,d-side*5,d-side*6.2,y+28,h-44,col+'53')
    }
  }
  for(const side of [-1,1]){
    const outer=side===1?R:L;
    const x=u=>outer+u*side;
    // Enamel channel, brass rope and a shallow prismatic edge on the inside.
    strip(c,g,x(0),x(10),y,h,ink+'ef');strip(c,g,x(2),x(8),y,h,metal);
    strip(c,g,x(4),x(7),y,h,enamel);strip(c,g,x(-2),x(-.7),y,h,tone+'d2');
    if(act){
      strip(c,g,x(10),x(17),y,h-76,ink+'d6');
      strip(c,g,x(14),x(15.5),y,h-76,enamel);
      if(act===2)strip(c,g,x(17),x(21),y,h-76,metal)
    }
    for(let j=0;j<22;j++){
      const v=(j+.5)/22,Y=y+(h-y-80)*(.5*v+.5*v*v);
      const sw=g.laneWidthAt(Y),X=g.lanePoint(x(act?13:5),Y);
      if(j%4===0) {
        local(c,X,Y,0,sw,()=>{
          path(c,'M0-7L5 0 0 7-5 0Z',act?tone:bronze,ink,1.7);
          path(c,'M0-5L3 0 0-1-3 0Z',gold)
        })
      }else if(act===2){
        line(c,X-sw*1.5,Y-sw*1.3,X+sw*1.5,Y+sw*1.3,metal,1.5)
      }
    }
    const [cx,cy]=caseAt(g,outer,side);
    local(c,cx,cy,-side*.495,side,()=>{
      if(act){
        local(c,0,0,0,act===2?1:.73,()=>flourish(c,id,art,tone))
      }
      path(c,'M-29-24L-22-53 15-25 9 18 17 66-5 50-23 58-30 41Z',ink,bronze,2.4);
      path(c,'M-16 25L-15 47 1 39 10 52 8 28Z',tone+'59',gold,1.6);
      spark(c,-5,36,4,6,white)
    },1);
    local(c,cx,cy,0,.93+.055*act,()=>seal(c,art,tone,act))
  }
  return layers[act]={el,left,top,w,height}
}
function blit(c,layer,y0=-Infinity,y1=Infinity) {
  const {el,left,top,w,height}=layer;
  const a=max(y0-top,0),b=min(y1-top,height);
  if(b-a<.01)return;
  c.drawImage(el,0,a*el.height/height,el.width,(b-a)*el.height/height,left,top+a,w,b-a)
}

// Branches have a fixed shape during each discharge. Only their current fades;
// no random flashing or alternation on consecutive animation frames.
function discharge(c,x,y,X,Y,col,amount,seed) {
  if(amount<.01)return;
  c.save();c.globalAlpha*=sat(amount);
  const side=Math.sign(x-X)||1;
  const main=new Path2D(),forks=new Path2D();
  main.moveTo(x,y);
  for(let i=1;i<=74;i++) {
    const f=i/74,r=sin(PI*f);
    const a=mix(x,X,f)+side*r*(18+sin(21*f+seed)*11+sin(56*f+seed)*6+(noise(i+seed)-.5)*17);
    const b=mix(y,Y,f)+r*(noise(11*i-seed)-.5)*15;
    main.lineTo(a,b);
    if(i%11===4) {
      let u=a,v=b;
      forks.moveTo(a,b);
      for(let k=0;k<8;k++) {
        u+=side*(3+noise(i+k)*6);v+=noise(seed+i-k)*10-9;
        forks.lineTo(u,v);
        if(k===2){
          forks.lineTo(u+side*3,v+8);forks.lineTo(u+side*11,v+11);
          forks.lineTo(u+side*15,v+16);forks.moveTo(u,v)
        }
      }
    }
  }
  const arc=(p,w,h)=>{c.strokeStyle=h;c.lineWidth=w;c.stroke(p)};
  arc(forks,4,col+'26');arc(forks,1.2,col+'bd');arc(forks,.56,white);
  arc(main,24,col+'0f');arc(main,15,col+'18');arc(main,8,col+'30');
  arc(main,4,col+'77');arc(main,2.5,col);arc(main,1.35,white);
  c.restore()
}
function coronation(c,s,g,age,tone) {
  if(age<0||age>1.6||s.reduced)return;
  const {skyY:y,hitY:h}=g, [L,R]=edges(g),final=s.act===2;
  const f=ease(age/.99),Y=mix(y-34,h+48,final?f:1-f);
  const k=g.laneWidthAt(Y),a=g.lanePoint(L,Y),b=g.lanePoint(R,Y);
  const peak=ease(age/.19)*(1-ease((age-.6)/.7))*(s.flashes?1:.63);
  c.save();c.globalAlpha*=peak;
  // A curved fan of light opens between the rails, behind every playable gem.
  if(Y<h+10&&Y>y-20){
    const sweep=gradient(c,0,Y-66,0,Y+66,tone+'00',tone+'3e',tone+'00');
    strip(c,g,L,R,max(y,Y-66),min(h,Y+66),sweep);
    for(let j=-1;j<=1;j++){
      const size=j?17:11,lead=j*9;
      c.beginPath();c.moveTo(a,Y+lead);
      c.bezierCurveTo(mix(a,b,.2),Y+size+lead,mix(a,b,.8),Y+size+lead,b,Y+lead);
      stroke(c,j?tone+'66':tone+'a9',j?1.4:3.2);
      if(!j)stroke(c,white+'a1',1.2)
    }
  }
  for(const side of [-1,1]){
    const edge=side<0?L:R,[cx,cy]=caseAt(g,edge,side);
    const X=g.lanePoint(edge+side*6,Y);
    glow(c,X,Y,117*k,135*k,tone,.93);
    spark(c,X,Y,79*k,48*k,white);
    for(let j=0;j<19;j++){
      const z=sat((age-noise(j+10)*.38)/.96);
      if(z===0||z===1)continue;
      const d=mix(h-21,y+9,final?1-z:z);
      const x=g.lanePoint(edge,d)+side*(8+sin(z*PI)*noise(j+18)*(110+44*final));
      const r=sin(z*PI)*(2+noise(j+123)*4);
      spark(c,x,d,r*.72,r*1.67,j%3?tone:white)
    }
    if(s.flashes){
      const surge=sin(PI*sat((age-.12)/.74))**1.3;
      discharge(c,cx,cy,g.lanePoint(edge,y)+side*9,y,tone,surge,23*s.song+side+s.act*10);
    }
  }
  c.restore()
}

let activeSong=-1,lastTime=-Infinity,lastAct=0,switchAt=-Infinity,previousAct=0,lastGeo=null;
const bursts=[];
function hit(lane,time,song) {
  if(!Number.isFinite(time)||!Number.isInteger(lane)||lane<0||lane>4)return;
  if(bursts.some(b=>b.song===song&&b.lane===lane&&abs(b.time-time)<.006))return;
  bursts.push({lane,time,song});
  if(bursts.length>10)bursts.shift()
}
function upstroke(c,g,b,age,tone,flashes) {
  const start=g.laneX[b.lane],col=g.hues[b.lane],end=g.skyY+4,h=g.hitY;
  if(start==null||age<0||age>=.86)return;
  const power=1-ease((age-.41)/.45),a=sat(age/.64);
  const head=mix(h,end,a*(2-a)),scale=g.laneWidthAt(head);
  c.save();c.globalAlpha*=power*(flashes?1:.74);
  // Two narrow, converging streamers follow the struck string in perspective.
  for(const side of [-1,1]){
    const offset=side*min(53,g.spacing*.36);
    const point=z=>g.lanePoint(start+offset*(.2+.8*sin(z*PI)),mix(h,end,z*(2-z)));
    const tail=max(0,(age-.32)/.65),X=point(a);
    const sy=mix(h,end,tail*(2-tail));
    const brush=gradient(c,0,head,0,max(head+.01,sy),white,col+'bd',tone+'00');
    c.beginPath();
    for(let j=0;j<=18;j++){
      const z=mix(tail,a,j/18);
      c.lineTo(point(z),mix(h,end,z*(2-z)))
    }
    stroke(c,col+'36',8*scale);stroke(c,brush,2.9*scale);
    glow(c,X,head,65*scale,96*scale,col,.84);
    spark(c,X,head,16*scale,40*scale,white);
    for(let j=0;j<8;j++){
      const z=a-(.06+j*.04);
      if(z>0)spark(c,point(z)+side*noise(j)*13,mix(h,end,z*(2-z)),2.7-j*.27,5-j*.4,j%2?tone:white)
    }
  }
  const tx=g.lanePoint(start,end);
  const arrival=sin(PI*sat((age-.34)/.52));
  glow(c,tx,end,117,51,col,arrival*.72);
  if(age>.32)spark(c,tx,end,75*arrival,22*arrival,white);
  c.restore()
}
function transition(c,s,g) {
  lastGeo=g;
  const id=s.song,t=s.t,act=s.act,art=theme(id),tone=art.tints[act],h=g.hitY;
  if(activeSong!==id||t<lastTime-.08||act<lastAct) {
    switchAt=-Infinity;
    previousAct=act;
  }else if(act>lastAct){
    switchAt=t-(Number.isFinite(s.actTime)?max(0,s.actTime):0);
    previousAct=lastAct;
  }
  activeSong=id;lastAct=act;lastTime=t;
  const age=t-switchAt;
  c.save();c.lineJoin=c.lineCap='round';c.shadowBlur=0;
  const layer=frameLayer(id,act,g);
  if(age>=0&&age<.99&&previousAct!==act){
    const f=ease(age/.99),old=frameLayer(id,previousAct,g);
    if(s.reduced){
      c.save();c.globalAlpha*=1-f;blit(c,old);c.restore();
      c.save();c.globalAlpha*=f;blit(c,layer);c.restore()
    }else{
      const y=mix(layer.top,layer.top+layer.height,act===2?f:1-f);
      blit(c,act===2?layer:old,-Infinity,y);
      blit(c,act===2?old:layer,y,Infinity)
    }
  }else blit(c,layer);
  const [L,R]=edges(g);
  const pulse=s.reduced?0:sat(s.pulse||0), strength=s.reduced?0:sat(s.impact||0);
  const energy=s.reduced ? .35 : sat(s.energy||0);
  const lift=(.19+.1*act+.13*energy+.14*strength+.18*pulse)*(s.flashes?1:.75);
  for(const side of [-1,1]) {
    const edge=side===1?R:L,[x,y]=caseAt(g,edge,side);
    glow(c,x,y,94,96,tone,lift*.48);
    if(!s.reduced) {
      const a=t*.71+side*1.8,rad=31*(.93+act*.055);
      const X=x+cos(a)*rad,Y=y+sin(a)*rad;
      ring(c,x,y,rad,rad,art.gold+'be',1.8,a-.42,a);
      spark(c,X,Y,5+5*pulse,9+6*pulse,white)
    }
    if(act&&!s.reduced){
      // Fine specks travel outside the rails, never down the note columns.
      for(let j=0;j<4+act*4;j++){
        const v=t*(.17+.15*noise(j*75))+noise(j+19);
        const p=v-Math.floor(v);
        const Y=mix(h-30,g.skyY,p),X=g.lanePoint(edge+side*10,Y)+side*(5+sin(p*PI)*(noise(j+44)*30));
        const r=(1+2*noise(j+11))*sin(p*PI);
        spark(c,X,Y,r,r*(1+energy*2),j%3?tone:art.gold)
      }
    }
  }
  coronation(c,s,g,age,tone);
  for(let j=bursts.length-1;j>=0;j--){
    const b=bursts[j],a=t-b.time;
    if(b.song!==id||a<-.1||a>1.22||b.lane>=g.laneX.length){bursts.splice(j,1);continue}
    if(!s.reduced)upstroke(c,g,b,a,tone,s.flashes);
    if(a<.28||a>=1.22||s.reduced)continue;
    const peak=sin(PI*(a-.28)/.94);
    for(const side of [-1,1]){
      const end=side===1?R:L,[x,y]=caseAt(g,end,side);
      glow(c,x,y,92,99,tone,peak*.44);
      const rx=35+peak*13;
      ring(c,x,y,rx,rx,tone+'bd',1.7,t*-2,t*-2+PI*peak*1.87);
      if(s.flashes&&b===bursts[bursts.length-1]&&s.t-switchAt>1.7){
        discharge(c,x,y,g.lanePoint(end,g.skyY),g.skyY,tone,peak*.78,17*b.lane+side+b.time);
      }
    }
  }
  c.restore()
}
function special(c,s,n,x,y,p) {
  const g=lastGeo,space=g?.spacing||138;
  const col=g?.hues?.[n.l]||fallback[n.l]||white;
  // Match the shell's width precisely in both native lane layouts.
  const sx=(.37+.63*p)*min(1,space/153);
  const sy=(.325+.675*p**1.43)*min(1,space/143);
  const beat=s.reduced?0:sat(s.pulse||0),a=s.reduced?-.69:s.t*2.5+n.l*.83;
  const rx=65,ry=23.5+beat*1.5;
  c.save();c.translate(x,y);c.scale(sx,sy);c.lineCap=c.lineJoin='round';c.shadowBlur=0;
  // The hollow circlet leaves the original pearl and its star visible.
  ring(c,0,0,rx,ry,ink+'b3',4.7);
  ring(c,0,0,rx,ry,col+'65',9.5);
  ring(c,0,0,rx,ry,gradient(c,0,-ry,0,ry,white,brass,col,white),2.1);
  for(const sign of [-1,1]){
    const z=a+(sign>0?0:PI);
    ring(c,0,0,rx,ry,white,3,z-.42,z);
    const X=cos(z)*rx,Y=sin(z)*ry;
    glow(c,X,Y,16,17,col,.85);
    spark(c,X,Y,7+beat*3,11+beat*4,white);
    const j=sign*66;
    c.beginPath();c.moveTo(j,-9);c.lineTo(j+6,0);c.lineTo(j,9);c.lineTo(j-6,0);c.closePath();
    c.fillStyle=ink;c.fill();stroke(c,white,1.25);
    spark(c,j,0,4.5,7,col)
  }
  // Dark enamel setting and cut-glass centre can be read at the spawn line.
  path(c,'M0-15L5-5 16 0 5 5 0 15-5 5-16 0-5-5Z',ink,white,1.6);
  spark(c,0,0,10,12,white);spark(c,0,0,4,5,col);
  c.restore()
}
function feedback(c,s,g) {
  // Only the little wings outside the target appear above the note layer.
  // The ascending streamers and arcs stay underneath incoming notes.
  for(const b of bursts){
    const age=s.t-b.time;
    if(b.song!==s.song||age<0||age>.48||g.laneX[b.lane]==null)continue;
    const a=age/.48,travel=s.reduced?0:1-(1-a)**3;
    const width=61*min(1,g.spacing/153),x=g.laneX[b.lane],y=g.hitY;
    const col=g.hues[b.lane];
    c.save();c.globalAlpha*=(1-a*a)*(s.flashes ? .96 : .8);
    c.lineCap='round';
    for(const side of [-1,1]){
      const X=x+side*(width+4+travel*5);
      glow(c,X,y,18,32,col,.67);
      for(let j=0;j<2;j++){
        const offset=j?1:-1;
        c.beginPath();c.moveTo(X,y);
        c.quadraticCurveTo(X-side*4,y+offset*22,X-side*(20+12*travel),y+offset*(23+travel*4));
        stroke(c,col,4);stroke(c,white,1.5)
      }
      spark(c,X,y,7,12+4*travel,white)
    }
    c.restore()
  }
}
function warm(id,g) {
  if(id>=13)tile(id);
  for(let act=0;act<3;act++)frameLayer(id,act,g)
}
window.EncoreBoardFX=Object.freeze({tile,warm,transition,special,hit,feedback});
})();
