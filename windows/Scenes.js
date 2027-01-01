// ENCORE / Live sets. Independent 1600 x 900 painter, below the note highway.
// Cached scenery and rig pieces are discarded together when changing pieces.
(function(){
'use strict';
const {PI,sin,cos,sqrt,abs,min,max,floor,atan2,pow}=Math, tau=PI*2;
const clamp=(x,lo=0,hi=1)=>max(lo,min(hi,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const wheel=(x,m)=>((x%m)+m)%m;
const gold='#ffc66c',white='#fff4dd',ink='#100d1c';
let c,cache=new Map(),song=-1,seed=1;
function r(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function paint(p,f,b,w=1){
 if(f){c.fillStyle=f;c.fill(p)}
 if(b){c.strokeStyle=b;c.lineWidth=w;c.stroke(p)}
}
const paths=new Map();
function path(s,f,b,w=1){
 let p=paths.get(s);
 if(!p){p=new Path2D(s);if(paths.size<300)paths.set(s,p)}
 paint(p,f,b,w)
}
function poly(a,f,b,w=1,close=false){
 c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
 if(close)c.closePath();if(f){c.fillStyle=f;c.fill()}if(b){c.strokeStyle=b;c.lineWidth=w;c.stroke()}
}
const line=(x,y,X,Y,b,w=1)=>poly([x,y,X,Y],null,b,w);
function disk(x,y,a,b,f,s,w=1){
 c.beginPath();c.ellipse(x,y,a,b,0,0,tau);
 if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}
}
function box(x,y,a,b,f){c.fillStyle=f;c.fillRect(x,y,a,b)}
function grad(x,y,X,Y,...cols){
 const g=c.createLinearGradient(x,y,X,Y);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g
}
const vert=(y,h,...colors)=>grad(0,y,0,h,...colors), across=(x,w,...colors)=>grad(x,0,w,0,...colors);
function at(x=0,y=0,a=0,k=1,v=k){c.save();c.translate(x,y);if(a)c.rotate(a);if(k!==1||v!==1)c.scale(k,v)}
function end(){c.restore()}
function light(x,y,a,b,color,opacity=1){
 at(x,y,0,a,b);c.globalAlpha*=clamp(opacity);
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(.37,color+'6a');g.addColorStop(1,color+'00');
 box(-1,-1,2,2,g);end()
}
function tex(id,w,h,fn,density=1){
 if(cache.has(id))return cache.get(id);
 const useBitmap=typeof OffscreenCanvas==='function' && !!OffscreenCanvas.prototype.transferToImageBitmap;
 let dst=useBitmap?new OffscreenCanvas(Math.round(w*density),Math.round(h*density)):document.createElement('canvas');
 if(!useBitmap){dst.width=Math.round(w*density);dst.height=Math.round(h*density)}
 const was=c,old=seed;
 c=dst.getContext('2d');c.scale(density,density);c.lineCap=c.lineJoin='round';seed=667+song*271;
 try{fn()}finally{c=was;seed=old}
 if(useBitmap)dst=dst.transferToImageBitmap();
 cache.set(id,dst);return dst
}
function sprite(id,x,y,w,h,fn,d=1){c.drawImage(tex(id,w,h,fn,d),x,y,w,h)}
function gleam(x,y,n,col){
 poly([x-n,y,x-n*.19,y-n*.16,x,y-n*1.6,x+n*.19,y-n*.16,x+n,y,x+n*.19,y+n*.16,x,y+n*1.6,x-n*.19,y+n*.16],col)
}
function jewel(x,y,n,col){
 disk(x,y,n,n,ink,gold,1.7);disk(x,y,n*.72,n*.72,col);disk(x-n*.24,y-n*.4,n*.22,n*.2,white)
}
function feather(x,y,rot,len,col,dark){
 at(x,y,rot,len/115);
 path('M0 0Q-43 -67 36 -119Q19 -93 26 -74L21 -78L26 -59L15 -66L24 -55Q22 -24 0 0',vert(-120,0,col,dark),col,.9);
 path('M0 9 Q-8 -57 28 -104',0,white,1.4);
 for(let i=0;i<12;i++)line(1+i*.55,-9-6*i,12+i*.8,-22-6*i,col+'70',.9);
 end()
}
const palettes=[
 // base, midtone, cloth highlight, facing, waxed dark, metal, strings, luminous
 ['#24111b','#8d2337','#dc4c3b','#172937','#140f21','#efb955','#f7dba0','#ffae43'],
 ['#110d1d','#30223a','#806277','#b12932','#0e0c18','#cdd6f5','#fff3d7','#ff4721'],
 ['#102049','#276288','#6bdeff','#e0faff','#1a315f','#e5fafc','#d0f6ff','#43e9ff']
];
function snowflake(x,y,rad,col,w=1.5){
 at(x,y);for(let k=0;k<6;k++){
  line(0,0,0,-rad,col,w);poly([-.23*rad,-.82*rad,0,-.58*rad,.23*rad,-.82*rad],null,col,w);
  c.rotate(PI/3)
 }end()
}
// Each player keeps the same skeleton, hands and bow contact point as the
// first act. New materials and ornaments attach to those joints and costumes.
const variations=[
 [['#0e1635','#164c71','#47c3c9','#8f2034','#100e24','#fac978','#ffe2ba','#ffbb53'],
  ['#111233','#087682','#55ece1','#17315a','#08132e','#ffdb83','#d7ffff','#63fff7']],
 [['#0a0d25','#293854','#6e8bcc','#581b4c','#101022','#b4f0ff','#fafff6','#5efcff'],
  ['#150718','#87272d','#eb6939','#30182e','#160f20','#ffc769','#ffef98','#ff7f12']],
 [['#1b165a','#5848b2','#d399ff','#3a2469','#1d1747','#e2ccff','#f3faff','#f9aefc'],
  ['#171b50','#3b86b7','#dcfff9','#966cd3','#263776','#f7ffff','#fffed9','#54ffd2']]
];
const noteTones=['#24e584','#ff4c60','#ffd74c','#3698ff','#ff8b32'];
function crystal(x,y,a,k,col,metal){
 at(x,y,a,k);
 path('M0 -65L13 -12L5 7L-7 8L-15 -14Z',across(-15,13,'#193978',col,'#eeffff'),metal,1.3);
 path('M0 -64L-4 -14L11 -12L1 5Z','#ffffff82');
 path('M-15 -13L-4 -14L1 5L-9 2Z','#4d4ad1a4');
 line(-4,-13,0,-62,metal,1.1);end()
}
function compass(x,y,k,metal,glow){
 at(x,y,0,k);
 disk(0,0,21,21,'#0b1730',metal,2);disk(0,0,16,16,null,glow,1);
 for(let i=0;i<8;i++){
  let R=i%2===0?27:16;
  poly([-4,0,0,-R,4,0],metal);poly([0,0,0,-R,4,0],'#a1553e');c.rotate(PI/4)
 }
 jewel(0,0,5,glow);end()
}
function reactor(x,y,r,col,metal){
 at(x,y,0,r/20);
 disk(0,0,20,20,'#161227',metal,2.4);disk(0,0,17,17,null,col,1.7);
 for(let i=0;i<8;i++){box(-2,-18,4,6,metal);c.rotate(PI/4)}
 disk(0,0,10,10,col);disk(0,0,6,6,white);end()
}
function breastplate(v,p,act){
 const [base,mid,hi,trim,low,metal,,glow]=p;
 if(v===0){
  path('M-40 64Q-64 96 -25 135L-30 105L-18 119L6 84Z',across(-61,3,base,trim,hi),metal,2);
  for(let i=0;i<3;i++){
   at(0,i*11);
   path('M-79 102Q-59 160 1 103',null,'#201829',4);
   path('M-79 102Q-59 160 1 103',null,metal,2);end()
  }
  compass(-17,107,.72,metal,glow)
 }else if(v===1){
  for(let k of [-1,1]){
   at(0,0,0,k,1);
   path('M3 104L55 73L82 100L60 138L26 147L18 169L0 141Z',grad(1,100,56,149,mid,low,hi),metal,2);
   poly([23,112,53,94,68,97,59,107,36,111,22,125],glow);
   for(let j=0;j<3;j++)line(32+j*9,119-j*3,25+j*9,131-j*3,metal,2);
   end()
  }
  reactor(-9,119,act===2?28:24,glow,metal);
  poly([-72,158,-41,173,-50,181,-32,192,-53,226,-50,197,-67,188,-58,181,-72,170],glow)
 }else{
  for(let j=-3;j<=3;j++)crystal(-6+j*12,85+abs(j)*4,PI-j*.21,.43+(3-abs(j))*.18,hi,metal);
  snowflake(-11,114,28,metal,2.3);jewel(-11,114,9,glow);
  for(let j=0;j<4;j++)line(-76,157+17*j,-28,166+19*j,metal,1.4)
 }
}
function mantle(v,p,act,t,drive,calm){
 const [base,mid,hi,trim,low,metal,,glow]=p;
 if(v===0){
  for(let k of [-1,1]){
   at(0,132,.06*sin(t+k),k,1);
   const dy=sin(t*1.45+k)*24;
   c.beginPath();c.moveTo(58,-57);c.quadraticCurveTo(137,-52,158,84);
   c.bezierCurveTo(185,204,221,260+dy,248,303+dy);
   c.lineTo(201,279);c.lineTo(210,327+dy);c.lineTo(90,274);c.closePath();
   c.fillStyle=across(90,205,low,mid,base);c.fill();c.strokeStyle=metal;c.lineWidth=2;c.stroke();
   path('M72 -36Q111 -27 149 144Q162 229 195 266L143 226',null,act===2?glow:metal,2.5);
   if(act===2){
    at(0,0,0,1,-1);
    for(let j=0;j<3;j++){
     at(125+j*32,-52-j*55,-.5-.18*sin(t+j),.76);
     path('M-32 0Q11 57 -32 118Q-8 109 4 87Q-7 151 38 182Q13 111 36 74Q51 34 9 -19',
      vert(0,182,'#12606d00','#2affecc0','#eaffff00'));end()
    }end()
   }
   end()
  }
 }else if(v===1){
  for(let k of [-1,1]){
   at(0,0,0,k,1);
   for(let j=0;j<4;j++){
    at(88+j*4,111+19*j,.19*j-.12);
    path('M-12 24Q55 -25 82 44Q118 139 64 212',null,ink,9);
    path('M-12 24Q55 -25 82 44Q118 139 64 212',null,j%2?metal:glow,2.3);end()
   }
   at(120,68,.37+drive*.13);
   for(let j=0;j<(act===2?5:3);j++){
    at(2*j,3*j,j*.23,.96-j*.08);
    path('M-12 11L-8 -58L0 -77L8 -63L12 11Z',across(-12,12,mid,metal,low,base),low,1.8);
    box(-3,-56,6,55,glow);disk(0,-61,2.5,3,white);end()
   }end();end()
  }
 }else{
  for(let k of [-1,1]){
   at(0,0,0,k,1);
   for(let j=0;j<(act===2?8:5);j++){
    let a=.28+j*.238+.067*sin(t*1.06+j*.49),h=act===2?1.78:1.22;
    at(74,102,a,h);
    crystal(0,-14,0,.67+sin(j*.59)*.32,hi,metal);
    line(0,-68,0,-29,glow,1.6);
    if(act===2&&j%2===1)gleam(0,-78,6+drive*4,white);end()
   }
   path('M91 84Q212 133 181 262Q143 374 230 475L160 442Q109 370 116 162Z',
     vert(95,476,hi+'a0',trim+'7a',glow+'1a'),metal+'99',1.3);end()
  }
 }
 if(act===2&&!calm)dust(t,23,glow+'ce',-213,-126,394,519,v===2?-25:45,-27,1.47,true)
}
function headAccent(v,p,act,t,drive){
 const [base,mid,hi,trim,low,metal,,glow]=p;
 if(v===0){
  compass(-46,-49,.61,metal,glow);
  path('M-77 -53Q-57 -19 -23 -44Q12 -68 46 -53',null,glow,1.65);
  if(act===2){
   light(36,1,23,14,glow,.39+drive*.22);
   path('M28 1Q35 7 44 0Q38 11 28 1','#edffff',glow,1.7);
   path('M-41 31Q-53 42 -45 71Q-62 55 -51 30M-25 47Q-27 71 -4 92Q-12 80 -8 68',glow+'ba');
   line(-11,-1,7,1,glow,2);line(0,-8,-3,6,glow,2)
  }
 }else if(v===1){
  path('M-49 -16L-14 -25L18 -19L43 -23L47 -8L-4 -14L-45 -6Z',across(-47,42,mid,low,mid),metal,1.3);
  line(-36,-14,-10,-19,glow,2.8);reactor(-48,-11,13,glow,metal);
  path('M-31 -1L-12 18L-23 14L-13 33L-34 8Z',glow);
  if(act===2){
   for(let j=0;j<=4;j++){
    at(-31+j*17,-29-4*sin(j),.14*j-.42,.55+.25*sin(j*.77));
    path('M-12 -3L-3 -38L0 -45L12 -5Z',vert(-43,0,'#fff3ae','#ff6214',base),metal,2);end()
   }
  }
 }else{
  for(let q of [-1,1]){
   at(0,0,0,q,1);
   for(let j=0;j<4;j++){
    const y=-8-j*5;
    line(36+j*4,y,41+j*7,22+j*6,metal,1.3);
    jewel(41+j*7,22+j*6,j%2?3:5,glow)
   }end()
  }
  gleam(5,-26,8+drive*4,white);
  if(act===2){snowflake(0,-118,21,glow,1.4);gleam(0,-118,11,white)}
 }
}
function headAura(v,p,act,t,drive){
 const [base,mid,hi,trim,low,metal,,glow]=p;
 light(-6,-23,169,148,glow,.18+drive*.17);
 if(v===0){
  at(-53,-48,-.45);feather(-23,-24,-.63,107,glow,base);end();
  if(act===2)for(let j=0;j<7;j++){
   at(-78+j*22,-62-15*sin(j*.66),.19*(j-3)-.17+.1*sin(t+j),.83,.68+.21*sin(t*2+j));
   path('M-17 -5Q-44 -41 -3 -78L-6 -57Q16 -78 14 -102Q41 -59 21 -37L23 -51Q31 -17 8 -3',
       vert(-102,-2,'#e5ffff00',glow+'cd',mid+'85'));end()
  }
 }else if(v===1){
  if(act===2){
   for(let j=0;j<=10;j++){
    let h=.8+.22*sin(t*4.45+j*1.7)+.12*cos(t*5+.7*j)+.16*drive;
    at(-74+j*11,-31-15*sin(j*.31),-.53+j*.07,.71,h);
    path('M-16 3Q-26 -46 -11 -59L-11 -40Q10 -72 -4 -100Q18 -88 19 -44L24 -62Q36 -35 9 0',
     vert(-92,-6,'#ffab1900','#ff5815','#feac32',white));
    path('M-14 3Q1 -16 -1 -48Q14 -31 6 -1',vert(-48,0,'#ffc728','#fffadd'));end()
   }
  }
 }else{
  for(let i=-3;i<=3;i++){
   at(i*20,-49+i*i*3.6,i*.235,.72,.98+.43*(act-1));
   crystal(0,-18,0,1.08,hi,metal);end()
  }
 }
}

function portrait(v,p,act){
 const [base,mid,hi,trim,low,metal,string,glow]=p,ice=v===2,rock=v===1;
 const spectre=v===0&&act===2;
 const hair=spectre?'#06324b':ice?'#8ca4d2':rock?'#170f1e':'#231526',silk=spectre?'#45eadf':ice?'#f4fbff':rock?'#df5645':'#824437';
 const skin=spectre?['#11506e','#3bbdb7','#defff3','#39cccf']:ice?['#725378','#dba7b7','#ffe5d5','#c1819d']:rock?['#512a3f','#a95144','#f2a16d','#b65151']:['#5d2936','#bd6348','#ffbe7f','#ba6457'];
 // Hair behind the ear and high collar.
 path('M-60 -25 Q-42 -80 15 -67 Q56 -63 52 -10 L50 1 Q76 39 65 89 L38 55 Q17 92 -43 91L-37 76Q-78 83 -89 45L-74 51Q-100 33 -75 -12Z',across(-65,59,hair,silk,hair),hair,3);
 path('M-29 24L-30 82Q0 110 28 86L26 36',vert(33,77,skin[0],skin[1]),skin[0],2);
 path('M-43 -19C-39 -61 28 -59 45 -30L49 -15L45 -3L51 13L45 16Q48 26 39 32L35 47Q27 59 16 56Q-12 54 -29 26L-44 11Z',across(-44,53,...skin),skin[0],1.3);
 path('M-41 1 Q-59 -16 -58 2 Q-54 24 -40 19L-34 12',skin[1],skin[0],2);
 path('M-53 3 Q-45 -6 -43 11Q-49 10 -47 15',null,skin[0],2);
 path('M-36 -37Q-20 -15 3 -20L35 -21L45 -11L45 -28L37 -48L-14 -58Z',skin[0]+'70');
 path('M-31 14 L4 22 L-8 28L14 51Q-12 43 -31 14',skin[0]+'61');
 path('M22 -6 Q22 9 17 15L24 18L31 14L30 12L25 13',skin[0]+'96');
 path('M24 15L30 13L27 3',skin[2]);
 for(let i=0;i<2;i++){
  at(i?36:2,0,0,i?.55:1,1);
  path('M-15 -7Q-6 -12 12 -5L14 -2Q-5 -6 -15 -7',hair);
  path('M-14 -1 Q-4 4 12 2Q3 11 -10 4Z',skin[0]+'68');
  path('M-17 -1 Q-7 2 12 2Q-6 9 -17 -1',ink);
  path('M-6 7Q2 9 7 6',null,skin[2],1.2);
  if(ice)line(-12,0,-19,-5,ink,1.8);end()
 }
 path('M8 31Q15 27 22 28L32 27Q28 33 23 34Q16 34 8 31',ice?'#a54166':skin[0]);
 line(18,33,24,33,skin[2],1.1);
 if(v===0){
  path('M-39 6 Q-8 32 5 31L14 39L24 38L35 32L42 21Q48 55 22 75L23 66L14 78Q-6 76 -16 57L-18 64Q-36 46 -39 6',vert(18,77,hair,spectre?'#207c83':'#502128',hair),hair,1.6);
  path('M21 23Q6 16 -9 30L-19 25Q-5 45 21 26Q39 34 42 25L36 26Q29 19 21 23',hair);
  for(let i=0;i<9;i++)line(-26+i*7,39+abs(i-4)*-2,-15+i*5,57-abs(i-6)*2,silk,1.3);
  line(-46,-23,44,1,'#201426',4);path('M-15 -10L12 -6Q13 11 -4 12Q-16 10 -15 -10','#160f20','#724132',1.4);
  line(-7,-1,4,1,gold,1.4);line(0,-5,-2,5,gold,1.4)
 }
 // Side locks sparkle at the rim.
 path('M-46 8Q-95 -67 -4 -74Q36 -76 51 -46Q15 -39 -2 -49Q-15 -21 -28 -20Q-28 7 -35 14L-36 0Z',across(-60,38,hair,silk,hair),hair,1.8);
 path('M-26 -58Q7 -20 59 -33Q33 -13 -7 -28Q-6 -17 -12 -12Q-53 -43 -26 -58',silk);
 for(let i=0;i<9;i++){
  at(-i*.55,i*1.8,-i*.02);
  path('M-34 -64Q-64 -47 -68 -9Q-69 28 -88 31',null,i%2?silk:hair,1.7);
  path('M-31 -57Q-15 -28 43 -37',null,i%2?hair:silk,1.3);end()
 }
 if(rock){
  for(let i=0;i<12;i++){
   at(-59+7*i,-19-i*2.4,(i-8)*.084,1,1+.25*sin(i));
   path('M-11 9Q-18 -22 -38 -45Q2 -35 9 0Z',vert(-43,-3,act===1?glow:'#e76d31',act===1?'#256398':'#9c202d','#1f1220'),hair,1.3);
   path('M-27 -36Q-7 -22 -4 -7',null,'#ffbb66',1.3);end()
  }
  line(-45,-12,-28,-21,'#eab384',2);line(-46,-6,-27,-16,'#eab384',1.7);
  path('M9 3L3 15L10 14L4 24L14 11L8 12Z',glow)
 }else if(!ice){
  feather(-58,-48,-.72,110,spectre?white:gold,spectre?mid:'#932438');feather(-71,-42,-1.12,82,spectre?glow:'#ee7944',spectre?base:'#773247');
  path('M-113 -76Q-76 -57 -43 -78Q-2 -113 47 -80Q71 -74 99 -86Q82 -53 42 -40Q3 -55 -52 -26Q-96 -19 -113 -76',vert(-101,-30,act?mid:'#5f3837',base,low),metal,2.3);
  path('M-113 -76Q-79 -39 -29 -68Q26 -96 60 -59L39 -29Q-2 -41 -56 -20Q-96 -25 -113 -76',vert(-74,-26,act?hi:'#825135',act?base:'#34202b',act?mid:'#4b2630'),gold,2);
  path('M-95 -56Q-61 -30 -22 -61Q6 -81 48 -58',null,'#f5b561',2.5);
  jewel(-50,-41,11,mid);
  path('M-20 -36Q14 -48 42 -32L42 -22Q5 -35 -23 -25',hi,gold,1)
 }else{
  for(let i=-3;i<=3;i++){
   at(i*16,-43+.75*i*i,i*.16);
   poly([-11,11,-14,-13,0,-62+abs(i)*10,12,-14,9,10],vert(-65,12,white,hi,base),metal,1.6,true);
   line(0,-50+abs(i)*9,-7,3,'#fff',1.5);jewel(0,-8,4,glow);end()
  }
  path('M-55 -36Q10 1 53 -39',null,metal,3);snowflake(4,-24,17,'#fffefb',2)
 }
 disk(-48,27,7,10,null,metal,2.6);jewel(-48,38,4,glow);
 if(ice){line(-48,42,-48,63,metal);gleam(-48,62,8,white)}
}
function regalia(v,p){
 const [base,mid,hi,trim,low,metal,string,glow]=p;
 const fabric=across(-112,103,low,mid,base,mid,hi,base);
 path('M-28 56L-93 77Q-121 90 -95 156Q-71 175 -77 214Q-84 263 -124 292L-83 334L4 305L103 321Q70 243 71 206L103 110Q101 84 71 73L29 54Z',fabric,low,3);
 path('M-40 62L-75 40L-75 90L-53 109L-64 131L-1 223L29 103L14 91',vert(58,222,trim,base,low),metal,2);
 path('M48 51L76 39L63 102L47 115L56 131L7 216L28 79',trim,metal,2);
 path('M-34 75L4 177L36 83Q6 95 -34 75',vert(84,178,v===1?'#7f3e3b':'#fff6de',low));
 for(let i=0;i<6;i++){
  at(-28+i*5,99+16*i);
  path('M-8 3Q11 14 22 -9Q14 4 -8 3',metal);end()
 }
 jewel(1,99,11,glow);
 for(let i=0;i<5;i++){
  const x=-61+i*4,y=149+i*20;
  jewel(x,y,4,base);
  if(v!==1){line(x-14,y,x+9,y,metal,1.4);disk(x-17,y,3,3,metal)}
 }
 path('M-83 222Q5 243 76 217L80 251Q21 273 -90 251Z',vert(222,260,'#694237',ink,base),metal,2);
 box(-40,233,34,23,metal);box(-36,237,26,15,low);line(-43,244,-24,244,gold,3);
 if(v===2)for(let i=-3;i<=3;i++)snowflake(i*26,280-abs(i*4),10,metal);
}
function lowerBody(v,p){
 const [base,mid,hi,trim,low,metal]=p;
 disk(0,538,238,22,'#050314aa');disk(0,534,180,11,'#10091acc');
 box(-85,301,170,24,'#110f23');box(-82,326,15,203,'#120f19');box(71,326,15,203,'#120f19');
 if(v===2){
  path('M-73 250Q-154 258 -158 336Q-172 438 -229 493Q-139 525 -31 509Q106 534 210 499Q155 409 149 335Q140 263 72 246Z',across(-200,180,low,mid,hi,mid,base,low,mid,hi,base),metal,2);
  for(let i=0;i<=12;i++){
   at((i-6)*22,303,(6-i)*.046);
   path('M0 5Q6 50 -9 120L-12 195Q13 123 6 49Z',i%2?'#09224870':'#e4ffff40');
   snowflake(0,160+(i%2)*22,10,metal,1);end()
  }
  path('M-205 477Q-110 516 -26 492Q82 515 198 483',null,metal,2);return
 }
 for(let m of [-1,1]){
  at(0,0,0,m,1);
  path('M13 258Q79 240 137 275Q184 303 164 370L154 446L96 446L93 363Q38 370 17 329Z',across(22,180,base,low,'#413045',low),'#10091a',3);
  path('M99 320Q146 286 159 317L126 315L102 337L139 326L105 348Z','#67444c88');
  path('M78 345Q130 332 177 360L165 378L146 472Q195 489 204 515L201 530L144 526L127 511L123 523L83 523L91 373Z',across(80,176,ink,'#482634',ink,'#623a3b',ink),low,3);
  path('M77 342Q139 329 179 353L174 375Q124 360 83 370Z',trim,metal,1.6);
  path('M84 511L123 512L144 520L202 519',null,metal,1.6);
  for(let i=0;i<3;i++){line(93,388+34*i,153,394+33*i,low,10);jewel(132,391+34*i,5,metal)}
  end()
 }
}
function instrument(v,p,act){
 const [base,mid,hi,trim,low,metal,string,glow]=p;
 const bark=act===2?[low,mid,hi,mid,base]:act===1?[low,base,mid,base,low]:[['#3c1324','#9d331f','#f6913c','#783628','#280f1d'],['#210d22','#9f1f32','#f5622a','#a21c32','#200a18'],['#0a284a','#0b859d','#adfbff','#4588aa','#162246']][v];
 line(0,410,0,545,'#0e0c1a',6);line(-2,423,-2,541,metal,2);disk(0,545,8,3,ink);
 const body=['M-3 159 C-64 144 -93 191 -71 229Q-42 276 -75 310Q-125 363 -83 414Q-59 443 0 441Q68 444 89 400Q117 346 68 302Q43 273 74 229Q96 177 42 162Q19 154 -3 159Z',
 'M-5 161 L-80 148L-62 235L-105 266L-53 283L-119 438L-45 405L-17 441L10 417L102 446L55 294L85 302L57 240L93 133L32 166Z',
 'M0 162Q-43 159 -71 125Q-96 210 -64 252Q-42 278 -91 319L-73 321Q-121 409 -46 430L0 450L53 427Q118 382 75 321L94 316Q48 278 64 251Q106 188 65 121Q45 166 0 162Z'][v];
 at(7,6);path(body,low,ink,4);end();
 path(body,across(-97,91,...bark),metal,2.7);
 c.save();c.clip(paths.get(body));
 for(let i=-98;i<98;i+=2){
  c.beginPath();c.moveTo(i,128);c.bezierCurveTo(i+5,244,i-4,325,i,450);
  c.strokeStyle=i%4?'#fff6d827':'#35122355';c.lineWidth=.3+r()*1.6;c.stroke()
 }
 light(-42,329,71,76,glow,.4);light(-56,211,43,32,white,.34);
 path('M-96 177Q-48 206 19 176L-58 355L-108 377Z','#fff3db1c');
 end();
 for(let dir of [-1,1]){
  at(0,0,0,dir,1);
  if(v===1){
   path('M-32 197L-66 235L-42 227L-80 281L-55 269L-80 330L-26 249L-49 257Z',glow,string,1.9);
   path('M-41 340L-82 405L-34 387',null,metal,3);
  }else{
   path('M-42 260Q-57 249 -47 246Q-36 249 -44 263L-55 320Q-66 331 -59 338Q-48 348 -48 332L-51 333Q-40 319 -40 309Z',low,metal,1.1);
   path('M-55 277L-33 268',null,low,4);
   path('M-37 176Q-79 183 -64 221M-78 331Q-96 379 -65 404Q-46 421 -20 417',null,string,2.4);
   if(v===2){snowflake(-55,366,20,metal);snowflake(-39,220,13,white)}
  }
  end()
 }
 // Fingerboard, bridge, tailpiece and offset pegs.
 path('M-14 12L-22 260Q1 268 22 260L13 12Z',across(-21,21,'#463235','#12111c','#35242b',ink),'#d69054',1.3);
 for(let i=0;i<16;i++)if(v===1 || i%5===0)line(-15-i*.38,53+i*12,15+i*.38,53+i*12,v===1?metal:'#765251',.75);
 path('M-28 317Q0 307 28 317L21 334L11 326L0 332L-12 326L-22 334Z',string,low,1.4);
 path('M-16 352Q0 346 16 352L8 414L0 440L-7 412Z',across(-15,15,ink,trim,ink),metal,1.2);
 for(let i=0;i<4;i++){
  let j=i-1.5;poly([j*5,15,j*10,314,j*7,359],null,white,i*.15+.8);
  let m=i%2?1:-1;line(0,11+i*12,25*m,11+i*12,metal,3);disk(25*m,11+i*12,5,8,low,gold,1);
 }
 disk(0,0,16,18,base,metal,3);jewel(0,0,9,glow);
 if(v===1){box(-26,333,52,11,low);box(-22,337,44,2,string)}
 if(v===0)gleam(0,382,9,metal);
 if(act){
  for(let m of [-1,1]){
   at(0,0,0,m,1);
   if(v===0){
    compass(54,366,act===2?.93:.71,metal,glow);
    path('M35 247Q35 224 50 216Q71 207 49 186',null,metal,2);
    path('M36 202L41 229Q29 219 36 202',glow);
    path('M77 332Q102 398 43 420',null,glow,2.15)
   }else if(v===1){
    reactor(51,360,17,glow,metal);
    path('M36 349L34 308L41 302L39 265M63 377L75 396L42 389L21 375',null,glow,2.25)
   }else{
    path('M23 172L46 189L64 161L44 204L28 186Z',glow,metal,1.4);
    path('M24 378L54 409L89 354L58 419L29 402Z',glow+'85',metal,1.4)
   }
   end()
  }
 }
}
function joint(x,y,X,Y,w,p,fore){
 let len=sqrt((x-X)**2+(y-Y)**2);
 at(x,y,atan2(Y-y,X-x),len/100,w/28);
 path('M0 -28Q-23 -22 -20 0Q-18 29 0 28Q13 27 46 27L79 20Q110 29 111 2Q113 -21 100 -20Q44 -32 0 -28Z',
   vert(-29,29,p[2],p[1],p[0],p[4]),p[4],2);
 path('M3 -26L45 -24L66 -14L24 -20ZM52 19L76 -10L66 11L92 -14L85 7L98 15Z','#0d0a1b65');
 path('M7 -27L46 -25L82 -20',null,p[5]+'b0',1.8);
 if(fore){
  path('M68 -24L95 -22L97 21L74 23Z',p[3],p[5],1.7);line(77,-21,81,20,p[5],1.6);
  for(let j=0;j<3;j++)disk(85+j*.8,j*10-10,2.7,3.4,p[5])
 }
 end()
}
function arm(x,y,X,Y,side,p,v,act,drive){
 // Two-link elbow with fixed limb lengths. The wrist is anchored to the bow or neck.
 let dx=X-x,dy=Y-y,d=max(1,Math.hypot(dx,dy)),a=126,b=119;
 let f=clamp((a*a-b*b+d*d)/(2*d),0,a),span=sqrt(max(0,a*a-f*f))*side;
 // The fingering arm projects forward from the shoulder. Maintain a stable elbow
 // pole even when the wrist passes directly over its shoulder in screen space.
 const ex=side<0?x+82+.32*dx:x+(dx*f-dy*span)/d,ey=side<0?y+113+.37*dy:y+(dy*f+dx*span)/d;
 joint(x,y,ex,ey,30,p,false);joint(ex,ey,X,Y,25,p,true);
 if(act){
  const len=Math.hypot(X-ex,Y-ey),col=p[7];
  at(ex,ey,atan2(Y-ey,X-ex),len/100,1);
  if(v===1){
   path('M7 -23L29 -31L77 -21L73 20L18 26L6 17Z',vert(-27,22,p[5],p[1],p[0],p[3]),p[5],1.5);
   for(let i=0;i<4;i++)line(19+i*12,-12,30+i*12,8,col,3.45);
   reactor(11,0,12,col,p[5])
  }else if(v===0){
   path('M13 -20L66 -21L71 18L21 20L11 0Z',vert(-22,22,p[0],p[1],p[0]),p[5],1.7);
   for(let k=0;k<3;k++)poly([23+k*13,-14,35+k*13,1,23+k*13,14],null,col,2.5)
  }else{
   for(let k=0;k<3;k++){
    at(52-k*14,0,-PI/2,.71);
    crystal(0,0,0,.72,p[2],p[5]);end()
   }
   snowflake(49,0,16,p[5],1.7)
  }
  end()
 }
 at(x,y,side*.09);
 if(v===0){
  for(let k=-3;k<=3;k++)line(k*9,0,k*11,38-abs(k)*3,p[5],4);
  disk(0,-4,38,15,p[3],p[5],4);disk(2,-10,25,8,p[1],p[5],2)
 }else{
  for(let k=0;k<6;k++){let x=k*10-25,h=v===2?36:17;
   poly([x-9,8,x*1.28,-h-9*cos(k),x+6,4],v===1?p[5]:p[2],p[5],1);
  }
  disk(0,9,34,16,p[3],p[5],2);jewel(0,9,8,p[7])
 }
 if(act){
  at(0,0,0,side,1);
  if(v===0){
   path('M-29 -13Q-12 -37 14 -27L43 -6L30 3L26 26Q0 10 -27 17Z',vert(-24,24,p[2],p[0],p[3]),p[5],2);
   compass(-2,-3,act===1?.57:.78,p[5],p[7])
  }else if(v===1){
   path('M-37 -8L-64 -24L-55 -9L-81 -13L-47 18L-39 40L4 32L24 14L11 -11Z',vert(-21,29,p[1],p[5],p[0],p[1]),p[5],2.3);
   poly([-69,-7,-34,0,-4,-5,-20,8,-55,4],p[7]);
   reactor(-15,9,21,p[7],p[5]);light(-15,9,47,44,p[7],drive*.28)
  }else{
   for(let i=0;i<4;i++)crystal(-13-i*8,8+i*6,-.82-.13*i,.69,p[2],p[5]);
   snowflake(-8,12,21,p[5],1.9);jewel(-8,12,7,p[7])
  }
  end()
 }
 end()
}
function hand(x,y,angle,left,v,act){
 at(x,y,angle,left?-1:1,1);
 let skin=v===0&&act===2?['#176472','#50c4bf','#defff3']:v===2?['#8d455e','#d99999','#ffe9d6']:['#74312b','#c9744c','#ffba72'];
 path('M-18 -6Q-8 -15 4 -13L22 -3L13 8L-5 12Q-13 11 -18 -6',vert(-13,12,...skin.slice().reverse()),skin[0],2);
 if(v===1)path('M-20 -11L2 -13L9 4L1 13L-20 12Z',ink,'#ab9281',1.4);
 for(let i=0;i<4;i++){
  at(-1+i*5,-5+abs(i-2)*1.6,(2-i)*.12);
  path('M-2 1Q0 -8 6 -5L10 7Q11 13 8 12L4 4L1 8',skin[1],skin[0],1.3);
  line(2,-4,5,-4,skin[2],1.5);end()
 }
 line(-14,-8,-7,-11,skin[2],1.9);
 end()
}
// Keep the costume cache local to this piece. Generate all variants while the
// game is still tuning so the first hit of a new act never rebuilds these paths.
const outfits=[];
function outfit(v,act){
 if(outfits[act])return outfits[act];
 const p=act?variations[v][act-1]:palettes[v];
 return outfits[act]={
  legs:tex('legs'+act,510,380,()=>{c.translate(255,-193);lowerBody(v,p)},1.2),
  coat:tex('coat'+act,300,322,()=>{c.translate(150,-20);regalia(v,p);if(act)breastplate(v,p,act)},1.35),
  head:tex('face'+act,318,271,()=>{c.translate(183,158);portrait(v,p,act)},1.45),
  cello:tex('cello'+act,260,595,()=>{c.translate(130,30);instrument(v,p,act)},1.35)
 }
}
function soloist(v,s,t){
 if(s.t<0&&!s.menu)for(let a=0;a<3;a++)outfit(v,a);
 const act=clamp(s.act|0,0,2),p=act?variations[v][act-1]:palettes[v];
 const hot=s.reduced?0:s.impact,move=s.reduced?.25:1,scale=.97;
 const g=s.gesture,pressure=g?clamp(g.pressure):s.energy;
 const played=g&&g.finger>=0&&g.finger<5;
 const fret=played&&pressure>.04?noteTones[g.finger]:p[7];
 const pieces=outfit(v,act);
 const drive=s.reduced?.18:clamp(.27*s.energy+.6*pressure+.33*hot);
 const reveal=act>0&&!s.reduced&&Number.isFinite(s.actTime)?smooth(s.actTime/.8):1;
 const sway=move*(sin(t*1.23)*.029+.02*s.energy*sin(t*2.14)),lean=sin(sway)*228,accent=s.pulse*move;
 const cx=267,cy=308;
 at(cx,cy,0,scale);
 light(5,159,273,357,p[7],.1+.17*hot);
 if(act)mantle(v,p,act,t,drive,s.reduced);
 c.drawImage(pieces.legs,-255,193,510,380);
 at(0,262,sway);c.translate(0,-262);
 // Silk band and flying streamers drawn across the back only.
 for(let i=0;i<3;i++){
  const h=move*sin(t*2+i)*18;
  c.beginPath();c.moveTo(-43,67+i*8);c.bezierCurveTo(-113,52,-181,159+h,-251,106+h+i*40);
  c.bezierCurveTo(-161,155+h+i*40,-146,89,-39,79+i*9);
  c.fillStyle=across(-239,-49,p[2]+'00',p[1],p[2]);c.fill()
 }
 c.drawImage(pieces.coat,-150,20,300,322);
 if(v===1&&act)light(-9,119,54,54,p[7],.15+.22*drive);
 at(0,3+accent*3,.075+move*.052*sin(t*2.48)+accent*.058);
 if(act){at();c.globalAlpha*=reveal;headAura(v,p,act,t,drive);end()}
 c.drawImage(pieces.head,-183,-158,318,271);
 if(act)headAccent(v,p,act,t,drive);
 end();end();
 const tilt=.205+sway*.3,scroll=545*sin(tilt),oy=-4;
 const fly=(y)=>[scroll-sin(tilt)*y,oy+cos(tilt)*y];
 const lane=played?g.finger:2;
 const finger=(lane-2)*(s.reduced?.5:1);
 let [fx,fy]=fly(86+finger*11+sin(t*1.57)*6*move+pressure*3);
 fx+=finger*3;
 arm(69+lean*.7,95,fx+15,fy,-1,p,v,act,drive);
 at(scroll,oy,tilt);
 c.drawImage(pieces.cello,-130,-30,260,595);
 if(act===2){
  for(let m of [-1,1]){
   at(0,0,0,m,1);
   light(52,363,42,49,played?fret:p[7],.08+.28*drive);
   if(played&&pressure>.04)disk(52,363,3.5+pressure,3.5+pressure,fret);
   end()
  }
 }
 end();
 hand(fx+15,fy,.55,true,v,act);
 let [bx,by]=fly(289+5*sin(t*.92)*move-6*pressure);bx+=finger*6;
 let phase=t*3.72+.42*sin(t*1.53);
 // Preserve the game’s actual stroke duration on holds and stroke reversal on attacks.
 const stroke=g?clamp(g.stroke,-1,1):cos(phase)*.79;
 const bowX=-178+stroke*95*move,bowA=tilt-.10+.043*stroke*move+.014*finger;
 if(pressure>.04){
  const where=fly(358);
  line(fx,fy,where[0]+finger*6,where[1],fret+'cf',1+pressure*1.9);
  light(fx,fy,19,17,fret,pressure*.43)
 }
 const wx=bx+bowX*cos(bowA),wy=by+bowX*sin(bowA);
 arm(-84+lean*.7,95,wx,wy,1,p,v,act,drive);
 at(wx,wy,bowA);
 line(0,2,387,2,p[6],3.25);
 path('M-19 -5Q139 -1 377 -11L391 -10L389 3L383 2L378 -5Q212 3 -19 0Z',v===2?p[5]:'#86402e',ink,1);
 box(-20,-8,42,16,ink);box(14,-7,6,14,p[5]);jewel(-6,1,4,p[7]);
 end();
 hand(wx,wy,-.25,false,v,act);
 light(bx,by,54+hot*112,25+hot*42,fret,.11+.53*pressure+.28*hot);
 if(played&&pressure>.05){
  at(bx,by,bowA);c.globalAlpha*=pressure*(s.reduced?.36:.86);
  line(-49,2,49,2,across(-49,49,fret+'00',fret,fret+'00'),5);
  disk(0,2,6+4*pressure,6+4*pressure,fret);end()
 }
 gleam(bx,by,2+6*pressure+.8*accent+11*hot,white);
 end()
}
// Shared weather and illumination.
function bolt(x,y,X,Y,seedNum,col,amp){
 if(amp<.015)return;
 seed=seedNum*20099+112;
 let a=[x,y];const len=Math.hypot(X-x,Y-y);
 at();c.globalAlpha*=min(1,amp);
 for(let i=1;i<17;i++){
  let u=i/17,d=(r()-.5)*len*.13*sin(u*PI);
  let xx=x+(X-x)*u+d,yy=y+(Y-y)*u+(r()-.5)*len*.065;
  a.push(xx,yy);
  if(i%5===2)poly([xx,yy,xx+d*1.9,yy+len*.066,xx+d*1.3,yy+len*.089,xx+d*3.5,yy+len*.138],null,col,1.4)
 }
 a.push(X,Y);poly(a,null,col+'26',15);poly(a,null,col,4);poly(a,null,'#fff',1.55);
 light(X,Y,95,65,col,.7);end()
}
function dust(t,n,col,x,y,w,h,rise,wind,scale=1,star=false){
 seed=4819;c.beginPath();
 for(let i=0;i<n;i++){
  let u=wheel(r()+t*(.67+r())*rise/h,1),v=wheel(r()+t*(.8+r())*wind/w,1);
  let X=x+v*w+sin(t*1.45+i)*8,Y=y+h*(1-u),a=(.45+r()*1.5)*scale*sin(u*PI);
  if(i%9===0&&star) {c.moveTo(X-a*2,Y);c.lineTo(X-a*.27,Y-a*.27);c.lineTo(X,Y-a*3);c.lineTo(X+a*.27,Y-a*.27);
    c.lineTo(X+a*2,Y);c.lineTo(X+a*.27,Y+a*.27);c.lineTo(X,Y+a*3);c.lineTo(X-a*.27,Y+a*.27);c.closePath()}
  else c.rect(X-a,Y-a,2*a,2*a);
 }
 c.fillStyle=col;c.fill()
}
function rainfall(t,count,w=1600,h=900){
 seed=412;
 for(let k=1;k<=2;k++){
  c.beginPath();for(let j=0;j<count;j++){
   const a=r()*12+6,x=wheel(r()*(w+30)-t*(230+k*73),w+30),y=wheel(r()*(h+30)+t*(610+k*137),h+30);
   c.moveTo(x,y);c.lineTo(x-a*.35,y+a)
  }
  c.lineWidth=k*.63;c.strokeStyle=k===1?'#b4efff66':'#9ad1ff40';c.stroke()
 }
}
function gulls(t,n=8,col='#281a2c'){
 for(let i=0;i<n;i++){
  let x=wheel((t*31+i*43),1920)-120,y=161+i*6+sin(t*.68+i*.8)*19;
  at(x,y,.16*sin(i),.65+i*.039,.42+.43*cos(i+t*3));
  path('M-22 -6 Q-8 -7 0 -2Q9 -9 22 -6Q6 -5 0 4Q-5 -4 -22 -6',col);end()
 }
}
function nightGlow(s,t,col){
 if(s.reduced||!s.flashes)return;
 const u=wheel(t,9),flash=clamp(1-u*4);
 if(flash>0){
  bolt(1070,0,1290,461,floor(t/9),col,flash*.86);
  light(1330,207,491,426,col,flash*.35)
 }
}
function seaBackdrop(){
 box(0,0,1600,900,vert(0,450,'#3e3559','#a96866','#fa9855','#ffca78'));
 light(1110,267,540,390,'#ffd691',.85);disk(1110,264,84,84,'#ffebaa');
 for(let k=0;k<2;k++){
  c.beginPath();c.moveTo(0,456);
  for(let i=0;i<164;i++){
   const x=i*10;c.lineTo(x,411-49*pow(.5+.5*sin(i*.14+k),3)-r()*13+k*26)
  }
  c.lineTo(1620,476);c.fillStyle=k?'#201b38':'#51234255';c.fill()
 }
}
function clouds(){
 for(let j=0;j<70;j++){
  let x=r()*1800,y=r()*176,rad=r()*123+68,opacity=.34+r()*.54;
  for(let off of [-1800,0,1800])if(x+off>=-rad*1.53&&x+off<=1800+rad*1.53)
   light(x+off,y,rad*1.53,rad*.58,j%3?'#352d4c':'#6a5872',opacity)
 }
}
function galleon(red,dark){
 const sail=red?'#b32a37':'#c6a573',rim=red?'#ffb070':'#f8dc9b';
 at(209,345);
 // Carved stern, three rows of gunports and forecastle.
 path('M-169 -83L-124 -81L-102 -55Q3 -23 93 -55L151 -73L109 -17L65 0L-108 0L-153 -22Z',vert(-80,0,'#321a27','#7d442d','#1c1220'),ink,4);
 for(let k=0;k<3;k++){
  for(let i=-6;i<6;i++){
   const x=i*22,y=-41+k*13-.0011*x*x;
   box(x,y,10,7,k===0&&i<-3?gold:ink);line(x,y+8,x+11,y+8,rim,1)
  }
 }
 for(let i=0;i<5;i++)box(-168+10*i,-77,6,12,'#ffd579');
 for(let y of [0,-17,-31]){at(0,y);path('M-148 -25Q0 27 120 -22',null,gold,1.7);end()}
 line(101,-57,208,-108,ink,4);
 for(let [x,h,b] of [[-104,213,38],[-18,302,58],[78,260,44]]){
  line(x,-27,x,-h,ink,6);line(x,-26,x,-h,'#b0723d',2);
  poly([x-65,-52,x,-h+8,x+79,-47],null,ink,1.7);
  poly([x-36,-59,x,-h+38,x+38,-45],null,'#342739',1.2);
  for(let i=0;i<3;i++){
   let a=b*(.66+.2*i),y=-h+38+i*h*.23,H=h*.21;
   at(x,y,-.045,a/45,H/56);
   path('M-45 -2L44 -2Q24 27 49 59Q2 46 -44 60Q-69 32 -45 -2',
     across(-53,50,ink,sail,rim,sail,'#713539'),ink,1.7);
   for(let j=-2;j<=2;j++){
    at(j*13,0);path('M0 0Q-18 32 1 52',null,'#54302f7f',1.1);end()
   }
   line(-51,-3,51,-3,ink,4);
   if(i===1) {
    if(red){path('M-8 9L1 22L12 18L4 29L12 43L-2 35L-12 46L-10 31L-24 23L-10 22Z','#481323')}
    else{line(-19,25,10,25,'#902433',5);line(-5,11,-5,43,'#902433',5)}
   }end()
  }
  at(x,-h);path('M0 1Q-11 -5 -22 2Q-35 10 -47 3L-34 14L-50 28Q-24 17 -16 20L0 18',red?ink:'#cd332e',ink,1.4);end();
 }
 poly([-108,-213,-18,-302,78,-260,208,-108],null,ink,1);
 path('M91 -224L179 -99L113 -89Q141 -119 91 -224',vert(-207,-93,'#753442',sail),ink,2);
 if(dark)box(-209,-345,430,351,'#1f132638');
 end()
}
function ship(x,y,k,phase,red,t,s){
 let hot=s.impact,storm=s.act===2;
 at(x,y+sin(t*1.46+phase)*k*(storm?12:4),sin(1.22*t+phase)*(.03+(storm?.084:0)),red?-k:k,k);
 let hull=k<.46?tex('distant'+red,430,356,()=>galleon(red,false),.29)
    :tex('fleet'+red,430,356,()=>galleon(red,false),1.12);
 c.drawImage(hull,-209,-345,430,356);
 for(let i=0;i<4;i++)disk(-115+i*32,-11,29,2.6,'#c8eeff63');
 if(s.act&&k>.45){
  let p=wheel(t*.54+phase*.27,1),blast=s.reduced?0:max(hot,1-p*3),x=47+56*sin(phase);
  at(x,-33);
  if(blast>.01){
   if(s.flashes)light(0,0,183,135,'#ff7620',blast);
   light(0,0,72,32,'#ffca56',blast);
  }
  for(let j=0;j<5;j++){
   let h=wheel(p+j*.15,1);
   light(h*78+j*4,-27-h*120,h*64+35,22+h*53,'#261626',.74*(1-h))
  }
  if(p<.68&&!s.reduced){
   let k=p/.68,Q=510*k,Y=-112*sin(k*PI);
   line(Q-21,Y+11*cos(k*PI),Q,Y,'#ffb149',3.2);disk(Q,Y,4,4,'#ffefac')
  }
  end()
 }
 end()
}
function deck(){
 for(let j=0;j<20;j++){
  let x=j*88-23;
  box(x,611,23,120,across(x,x+23,'#1f131c','#814b34','#160e18'));
  box(x-3,619,29,6,'#be7a41')
 }
 box(0,598,1600,26,vert(598,624,'#e8a05b','#774229','#140f1c'));
 box(0,704,1600,196,vert(704,900,'#361e27','#673627','#130d1c'));
 for(let i=-20;i<=20;i++){
  let x=800+i*68;line(x,704,x+i*53,900,'#160e1e',4);line(x+3,704,x+i*53+3,900,'#a86a4d',1)
 }
 for(let i=0;i<640;i++){
  let x=r()*1600,y=r()*185+707;line(x,y,x+(x-800)*.027,y+9,'#e58a462d',.5+r()*1.5)
 }
 for(let dir of [-1,1]){
  at(dir===1?0:1600,0,0,dir,1);
  box(-39,0,104,754,across(-24,65,'#120d1b','#663530','#321b22','#160e19'));
  for(let j=0;j<16;j++)line(0,410+j*7,66,394+j*7,'#986541',3.6);
  for(let j=0;j<3;j++){
   let x=101+j*49;line(x,0,-21+45*j,650,ink,6);line(x+2,0,-19+45*j,650,'#ac7144',1.2)
  }
  for(let i=0;i<29;i++)line(101-4*i,i*21,198-4*i,i*21-9,ink,3.75);
  path('M17 77Q86 215 436 0',null,'#241824',5);
  path('M17 77Q86 215 436 0',null,'#bf925f',1.1);
  path('M-20 -1L368 -1Q163 141 30 66Z',vert(0,84,'#320f24','#751d2c','#2b1424'),gold,2.3);
  end()
 }
}
function ocean(t,s){
 const storm=s.act===2,act=s.act;
 // Stack hand-lit wave surfaces; the wakes change height as the storm closes in.
 at();c.globalAlpha=s.plate?(storm?.80:.20):1;box(0,421,1600,361,vert(421,695,storm?'#4e7395':'#797887','#214052','#0b162b'));
 for(let i=0;i<12;i++){
  c.beginPath();let y=420+i**1.3*8.5,k=i*.31+1;
  for(let j=0;j<74;j++){
   let x=j*23,h=sin(j*.95+i*2+t*1.26)+sin(j*.32-i*3-t*1.9)*.61;
   c.lineTo(x,y+h*k*(storm?4.4:1.36))
  }
  c.lineTo(1660,790);c.lineTo(-15,790);c.fillStyle=i%2?'#10233d47':'#21607c35';c.fill();
  c.strokeStyle=storm?'#9fddff70':'#f2c29369';c.lineWidth=1.5;c.stroke()
 }
 end();seed=246;
 for(let i=0;i<230;i++){
  let y=r(),x=r()*1660-30+sin(t+y*55)*21,h=425+310*y;
  line(x,h,x+7+y*42,h-2*sin(t*2+i),storm?'#91bee95a':abs(x-1102)<100+y*200?'#ffd39098':'#a6b5da5a',y*2+.9)
 }
 for(let i=0;i<(act?11:4);i++){
  at();c.globalAlpha=.35+.07*(i%3);
  ship(wheel(303*i+t*5,1770)-20,431+i%3*11,.17+i%4*.043,i,i%2===0,t,s);end()
 }
 ship(873+sin(t*.09)*72,469,.51,1,false,t,s);
 if(act)ship(560+cos(t*.16)*54,498,.69,5,false,t,s);
 ship(1264+cos(t*.12)*78,541,1.17,0,true,t,s);
 if(act)ship(1530+cos(t*.16)*37,484,.66,3,true,t,s);
 for(let i=0;i<45;i++){
  let x=i*39-58+sin(t*1.4+i)*44,y=548+sin(i*30+t*1.29)*11;
  disk(x,y,25,1.7,i%3?'#bcd5eb81':'#ffc78f98')
 }
 if(act){
  for(let j=0;j<5;j++){
   let q=wheel(j*.22+t*.46,1),x=553+j*204;
   at(x,555+31*cos(j));c.globalAlpha=(1-q)*.81;disk(0,0,39*q,6*q,null,'#a7e9ff',2);c.beginPath();
   seed=8174;for(let k=0;k<25;k++){
    let h=(.23+r())*294;
    c.moveTo((r()-.5)*17,0);let xx=(r()-.5)*148*q;
    c.quadraticCurveTo(xx*.22,-h*(q-q*q)*1.37,xx,-h*(q-q*q)*.74)
   }
   c.strokeStyle='#d9fbff';c.lineWidth=1.6;c.stroke();end()
  }
 }
}
function voyage(t,s){
 const storm=s.act===2;
 if(!s.plate)sprite('dawn',0,0,1600,900,seaBackdrop);
 if(s.act)box(0,0,1600,500,vert(0,465,storm?'#081735f2':'#351229b6',storm?'#15244fcf':'#9a33337d',storm?'#163752b0':'#ef56281e'));
 for(let j=0;j<2;j++){
  at(0,j*(storm?113:45)-74,0,1,storm?1.65:1);c.globalAlpha=storm?.97:.42;
  let x=wheel(t*(storm?36:18)+j*658,1800);
  sprite('clouds',-x,0,1800,344,clouds,.34);sprite('clouds',1800-x,0,1800,344,clouds,.34);end()
 }
 if(storm)nightGlow(s,t,'#74baff');
 else gulls(t,11);
 ocean(t,s);
 sprite('deck',0,0,1600,900,deck,.86);
 if(storm){
  box(0,0,1600,900,'#0b183a44');
  if(!s.reduced)rainfall(t,226)
 }
}
// Rotating hand-tooled machine elements. A nested escapement is reused in song XIII.
function flywheel(teal=false){
 const steel=teal?'#4dacac':'#de733c',bright=teal?'#fbe595':'#ffbe68',shade=teal?'#0c2d40':'#3a1923';
 const bronze=grad(-89,-107,74,110,ink,steel,shade,bright,shade);
 at(130,130);
 for(let i=0;i<30;i++){
  poly([-7,-98,-5.8,-117,6.3,-117,8,-98],bronze,shade,2);
  line(-5.8,-116,5,-116,bright,1.4);c.rotate(tau/30)
 }
 for(let i=0;i<8;i++){
  path('M-12 -12L-16 -90L14 -92L8 -11',bronze,shade,3);
  line(-9,-89,-7,-22,bright,1.2);
  c.rotate(tau/8)
 }
 disk(0,0,96,96,null,bronze,21);disk(0,0,104,104,null,bright,1.6);
 disk(0,0,84,84,null,shade,4);
 for(let i=0;i<24;i++){disk(0,96,3,3,shade,bright,1.2);c.rotate(tau/24)}
 disk(0,0,32,32,bronze,shade,3);disk(0,0,23,23,shade,bright,1.7);
 disk(0,0,16,16,bronze);disk(0,0,10,10,shade,bright,1);
 end()
}
function gear(x,y,rad,a,teal=false){
 at(x,y,a,rad/117);sprite('wheel'+teal,-130,-130,260,260,()=>flywheel(teal),1.15);end()
}
function beam(x,y,w,b,h,col,opacity){
 at(x,y);c.globalAlpha*=clamp(opacity);poly([-w*.13,0,w*.13,0,b+w,h,b-w,h],
     vert(0,h,col+'e0',col+'50',col+'00'));end()
}
function plumes(x,y,k,t,burning){
 at(x,y,0,k);const a=burning?'#ff6c1c':'#93d8fc';
 let smoke=tex('plume'+burning,136,136,()=>{
  for(let i=0;i<16;i++){
   let d=r()*tau,h=13+r()*21;
   light(68+h*cos(d),68+h*sin(d),25+r()*13,25+r()*13,i%2?a:'#fff2e6',.14+r()*.16)
  }
 },.69);
 for(let i=0;i<7;i++){
  let q=wheel(t*.51+i/7,1),w=38+q*104;
  at(q*48*sin(t*.93+i*.5),-q*214,q*.75);
  c.globalAlpha*=.54*(1-q*q);c.drawImage(smoke,-w,-w*1.2,w*2,w*2.4);end()
 }
 end()
}
function fireJet(t,x,y,k,hot){
 at(x,y,0,min(1.17,k),k);c.globalAlpha*=hot;
 light(0,-61,99,125,'#ff6e14',.88);
 // Layered tapering tongues of fire anchored to the vents.
 for(let j=0;j<6;j++){
  let phase=4.6*t+j*2.4,dx=sin(phase)*12;
  at((j%2?1:-1)*(j*4.6),0,.08*sin(phase*.5),1-j*.06,1+.12*cos(phase)-j*.085);
  c.beginPath();
  c.moveTo(-22,0);c.bezierCurveTo(-34,-32,-6+dx,-52,-21,-94);
  c.bezierCurveTo(12+dx,-62,-11,-127,13+dx,-158);
  c.bezierCurveTo(-6+dx,-86,37,-115,12,-55);
  c.quadraticCurveTo(42,-43,17,0);
  c.fillStyle=vert(-158,0,'#ff510016','#ff5400a9','#ffa722dc','#fff9bd');c.fill();end()
 }
 light(0,-1,66,25,'#ffdc63',.86);
 seed=98;
 c.beginPath();for(let j=0;j<28;j++){
  let u=wheel(t*(.44+r())+r(),1),X=sin(21*j+t)*44*(.4+u),Y=-u*193;
  c.moveTo(X,Y);c.lineTo(X+sin(11*j+t)*3,Y-8*(1-u))
 }
 c.strokeStyle='#ffce57';c.lineWidth=1.5;c.stroke();end()
}
function brazier(x,y){
 sprite('burner',x-65,y-5,130,61,()=>{
  let bronze=across(7,117,ink,'#af5830','#34263a','#9f5539',ink);
  poly([6,3,125,3,106,30,82,34,79,44,96,53,28,53,44,44,42,33,19,25],bronze,gold,1.55,true);
  for(let n=0;n<9;n++){let x=n*11.3+18;line(x,6,x+(66-x)*.15,21,ink,4)}
  box(3,3,124,4,gold);box(16,22,94,3,'#efaa66');jewel(64,28,6,'#ff8213')
 })
}
function cathedral(t,s){
 const {act,impact:h}=s;let level=.4+s.energy*.6,p=s.reduced?.2:s.pulse;
 if(!s.plate){
  box(0,0,1600,900,vert(0,900,'#120c29','#482342','#7a3321','#0a081d'));
  for(let i=-26;i<=26;i++){let x=800+i*26,y=40+abs(i)*17;
    box(x,y,23,627-y,across(x,x+23,ink,'#d78453','#4b2732',ink));disk(x+11,y,9,5,ink,gold,1)
  }
  box(0,664,1600,236,vert(664,900,'#984931','#120f20'))
 }
 if(act===1)box(0,0,1600,900,vert(0,820,'#33135348','#7a0f283a','#08061255'));
 if(act===2)box(0,0,1600,900,vert(0,820,'#25052366','#cc370035','#00021855'));
 // Organ pipes brighten in clusters following the attacks.
 const copper=act===1?'#54eeff':'#ff843f';
 at();c.globalCompositeOperation='lighter';
 for(let j=-7;j<=7;j++){
  let a=abs(j),x=800+j*18,y=67+a*26;
  let glow=pow(.5+.5*sin(j*2.34+t*3.4),2);
  c.globalAlpha=.21*(.5+.5*level)*glow+.06+.16*h;
  box(x-4,y,9,301-y,vert(y,301,copper+'00',copper,copper+'4c'));
  box(x-4,267+a*4,8,24,gold)
 }
 end();
 for(let dir of [-1,1]){
  const X=(d)=>800+dir*d;
  gear(X(259),dir===1?339:315,114,t*.18*dir);
  gear(X(230),563,76,-t*.27*dir);
  let life=level*(.6+.32*p);
  light(X(315),539,91,149,copper,life*.55+h*.33);
  light(X(315),718,44,138,copper,.24);
  light(X(706),212,38,148,'#2cbfff',.18+.44*life);
  plumes(X(315),394,.69,t+(dir<0?2:0),act===2);
  beam(X(666),0,185,-dir*(314+124*sin(t*1.13)),676,act===2?'#ffb34a':'#60cbff',.29+.18*life);
  beam(X(330),49,95,dir*(180+177*cos(t*1.4)),673,copper,.2+.22*life);
  if(act){
   for(let j=0;j<2;j++){
    let k=.64+.93*pow(.5+.5*sin(t*2.37+j*3),2)+.7*h;
    let vent=X(426+j*285);
    fireJet(t+j,vent,639,k*(act===2?1.15:.86),life);
    brazier(vent,639);light(vent,717,56,80,'#fb722c',.42*life)
   }
  }
  if(!s.reduced&&s.flashes){
   let Z=floor(t*8+dir*51),power=max(h,act===1?.37+.49*p:act===2?.29+.26*p:0);
   if(power>.05){
    bolt(X(702),157,X(330),363,Z,'#75d9ff',power);
    bolt(X(330),363,X(211),77,Z+1,'#a4deff',power);
    if(act===2)bolt(X(200),97,800,69,Z+211,'#7ddfff',power)
   }
  }
 }
 light(800,568,252,228,copper,.26+.41*h);
 if(act===2){
  at(800,348,t*.32);
  let arc=tex('plasma',320,320,()=>{
   for(let j=0;j<7;j++)disk(160,160,103+j*2,103+j*2,null,'#e7572a34',3);
   disk(160,160,124,124,null,gold,1.2);
   at(160,160);for(let i=0;i<48;i++){line(0,110,0,i%4===0?82:97,i%4===0?white:gold,1.6);c.rotate(tau/48)}end()
  });
  c.globalAlpha=.44+.26*h;c.drawImage(arc,-160,-160);end()
 }
 if(act||h>.1)dust(t,160,'#ffc66ada',0,310,1600,433,90,-22,1.17,true);
 dust(t,54,'#ffefbb88',0,0,1600,707,23,12,1)
}
// A chamber ensemble in separate rows follows the conductor's stroke.
function player(i,s,dir){
 const wax=dir>0?'#98d5fa':'#ffdea7';
 at(68,112,0,dir,1);
 for(let x of [-17,17]){line(x,2,x*1.35,57,'#090b20',9);line(x*1.35,56,x*1.25+8,57,ink,8)}
 path('M-34 51L-19 -26L-27 -49Q-27 -61 -12 -68L3 -70Q26 -61 18 -33L30 49Z',
  across(-36,35,'#091329','#375485',ink,'#142445'),wax,1.5);
 path('M-14 -66L0 -41L9 -68Z',white);
 disk(-1,-81,15,19,across(-16,18,'#7a4d5a','#d6977d','#ffe5af'),ink,1.6);
 line(-6,-80,0,-78,ink,1.6);line(7,-77,12,-77,ink,1.5);
 poly([5,-75,8,-73,5,-72],null,'#98595d',1.1);
 line(3,-68,8,-68,'#812846',1.4);
 path('M-15 -54L-8 -11L0 -21L9 -50L4 5L-3 7L-10 5Z','#23355b');
 for(let j=0;j<4;j++)disk(1,-47+8*j,1.45,1.45,gold);
 path('M-17 -65Q-35 -98 -7 -102Q20 -107 14 -84L5 -94L-10 -83L-8 -58Z','#15203a',wax,1.3);
 if(i%2){
  disk(-15,-96,10,10,ink,wax,1.3);
  path('M-16 -87Q-27 -59 -22 -56L-29 -33L-12 -53Z',ink,wax,.9);
  gleam(-9,-92,4,gold)
 }else{
  path('M-14 -65Q-22 -69 -18 -84L-18 -79L-3 -91',ink);
  line(-1,-92,8,-98,'#7d90c9',1.1)
 }
 path('M-26 -51Q-11 -44 0 -23L-9 -48Z',wax+'99');
 path('M-24 -8L-31 43L-25 42L-19 4Z',wax+'80');
 at(11,-48,-.13);
 disk(0,0,14,9,'#b85d31',gold,1);disk(16,-1,11,7,'#db8e43',ink,.7);
 line(11,0,52,0,ink,4);line(12,0,52,0,white,1);
 disk(51,0,3,3,metalTone);
 end();poly([19,-52,25,-29,44,-51],null,'#192648',9);disk(44,-51,4,4,'#cf9980');
 end()
}
const metalTone='#ffcf85';
function ensemble(t,s){
 sprite('riser',937,480,663,240,()=>{
  for(let row=0;row<2;row++){
   let y=row*131+62;
   disk(382,y+20,368,21,'#04091ab8');disk(387,y+7,355,21,'#121739','#6a96b8',1.7);
   disk(387,y,355,20,'#294971','#bcf0ff',2)
  }
 });
 for(let row=0;row<2;row++){
  for(let i=0;i<5;i++){
   let j=row*5+i,k=.69+row*.28,x=1061+112*i+row*32,y=502+row*113+(i-3)**2*2.15;
   let bow=sin(t*3.56+j*.16)*.34;
   at(x,y,0,-k,k);disk(0,56,41,7,'#0603188a');
   sprite('players'+i%2,-68,-112,136,178,()=>player(i,s,1));
   let X=6+bow*38,Y=-24+bow*23;
   poly([-19,-52,-22,-20,X,Y],null,'#141b34',8);
   line(X-3,Y+5,X+26,Y-58,white,1.9);disk(X,Y,4.5,4.9,'#e4ad89');
   if(row===1){
    line(-12,-15,-14,58,ink,3);line(-27,58,0,58,ink,4);box(-34,-33,42,30,'#1d3051');
    box(-31,-30,16,19,'#d3d7e1');box(-13,-30,18,19,'#e6efff');
    for(let n=0;n<4;n++)line(-27,-27+n*4,-2,-27+n*4,'#7994c3',.7)
   }
   end()
  }
 }
}
function aurora(t,s){
 if(!s.plate){
  box(0,0,1600,900,vert(0,850,'#111737','#143069','#7282bf','#1b1443','#09244c'));
  for(let i=0;i<1600;i+=88)poly([i-110,540,i,356+sin(i)*87,i+106,540],'#9ddfff7a');
  for(let i of [0,226,1330,1530])box(i,0,72,646,across(i,i+72,'#070931','#5974cf','#c5f7ff','#2a4a6f'))
 }
 const act=s.act,glow=.37+s.energy*.31+s.impact*.26;
 // The ribbons follow the vaulted opening, with independently fluttering filaments.
 at();c.beginPath();c.moveTo(364,333);c.lineTo(364,224);c.bezierCurveTo(402,47,639,11,797,103);
 c.bezierCurveTo(991,13,1230,104,1223,258);c.lineTo(1221,342);c.closePath();c.clip();
 c.globalCompositeOperation='lighter';
 for(let j=0;j<3;j++){
  let color=['#26e0ba','#479dff','#ce57ed'][j];
  // Short gradient columns overlap at the seam, tapering smoothly at both ends.
  const ribbon=tex('polar'+j,3,96,()=>{
   box(0,0,3,96,vert(0,96,color+'00',color+'33',color+'6e',color+'ee',color+'00'));
  });
  for(let i=0;i<95;i++){
   let x=i*9.4+345,y=222+36*sin(i*.079+t*.64+j)+31*cos(i*.156-t*.35)+j*14,h=81+31*sin(i*.277+t*.45);
   c.globalAlpha=(.06+act*.13)*glow*(.77+.20*sin(i*22+t))*max(0,sin(i*.0332));
   c.drawImage(ribbon,x,y-h-6,19,h+29)
  }
 }
 end();
 let q=wheel(t*.22,1);
 if(act&&q<.29&&!s.reduced){
  let x=1120-q*1960,y=134+q*679;
  line(x,y,x+153,y-51,grad(x,y,x+153,y-51,'#f6fcff','#a7ecff00'),2);gleam(x,y,8,white)
 }
 light(800,334,480,299,act===2?'#f495ef':'#20b6ff',.13+.21*s.impact);
 for(let x of [98,1502]){
  light(x,112,180,147,'#acd9fc',.3+.34*glow);
  for(let j=-3;j<=3;j++)gleam(x+j*20,130-abs(j)*9+sin(j)*13,5+sin(t+j)*3,'#efffff');
 }
 if(act!==0){
  for(let i=0;i<4;i++){
   let x=460+i*226;
   beam(x,24,73,sin(t*.55+i)*134,648,i%2?'#9e89ff':'#4794f2',.36+.14*glow)
  }
 }
 ensemble(t,s);
 if(act===2){
  for(let i=0;i<6;i++){
   let a=i*tau/6+t*.47,x=804+232*cos(a),y=235+104*sin(a);
   at(x,y,a);c.globalAlpha=.76;light(0,0,65,65,'#48caff',.6);
   snowflake(0,0,25+9*sin(a),white);end()
  }
 }
 dust(t,195,'#ccf5ffb4',0,0,1600,851,-39,15,1.2,true);
 for(let i=0;i<17;i++){
  let x=wheel(i*327+t*32+85*sin(i+t*.34),1672)-36,y=wheel(i*39+t*47,890);
  at(x,y,t*.9+i);c.globalAlpha=s.reduced?.12:.56;
  snowflake(0,0,5+i%6*1.5,'#ecfcff',1.15);end()
 }
}
// New-piece stage base. The hall fixtures are aligned to the supplied 16:9 plates.
function stage(v,s,t){
 if(s.plate)c.drawImage(s.plate,0,0,1600,900);
 if(v===0)voyage(t,s);
 if(v===1)cathedral(t,s);
 if(v===2)aurora(t,s);
 // Slight negative space around the artist, richer rim light on the downbeat.
 light(250,478,431,516,'#0b0719',.56);
 light(262,751,332,84,palettes[v][7],.09+.13*s.energy);
 soloist(v,s,t);
 if(v===1){
  dust(t,71,'#ffc46eaf',0,252,505,638,127,87,1.16,true);
  if(s.impact>.5&&s.flashes&&!s.reduced)bolt(172,425,323,570,floor(t*15),'#ff9044',s.impact*.62)
 }
 if(v===0&&s.act===2&&!s.reduced)rainfall(t,35);
 if(v===2)dust(t,59,'#e2feff96',0,277,540,551,41,-15,1.5,true);
 box(0,0,1600,900,vert(0,900,'#05041952','#03031900','#03031900','#03031900','#03031900','#05031755'));
}
// These sets retain the original 3D lighting and soloist. Hand-painted atmospheric
// layers grow from the sides and upper proscenium, leaving the lane area clear.
const tints=['#72edff','#f1a9ff','#b1c6ff','#ff533a','#ffad43','#72baff','#ff7184',
 '#ff689b','#55ffbd','#a7ff98','#ffd06a','#ee5575','#61e6da'];
function bell(){
 at(45,82);
 poly([0,-58,28,-16,14,37,0,68,-24,8,-21,-28],across(-25,26,'#57acdf','#d1faff','#2a739a','#81c6ff'),white,1.7,true);
 poly([0,-58,-6,-11,-24,8,0,68,-2,11,28,-16,-3,-13], '#f5ffff96',white,1,true);
 poly([0,68,7,-12,28,-16],'#1d58b4a8',white,.7,true);line(-21,-28,28,-16,'#fff',1);
 line(-14,-36,16,-36,gold,3.1);jewel(0,-49,6,'#2c517b');end()
}
function nave(t,s){
 for(let i=0;i<9;i++){
  let x=451+i*139,y=98+((i*119)%173);
  if(i===7)y+=45;
  at(x,0,.038*sin(t*1.22+i));c.globalAlpha=.66+.09*s.act;
  line(0,0,0,y+5,'#d6eaf599',1);
  for(let j=1;j<=5;j++)disk(0,y*j/6,j%2?1.4:3,4,white);
  at(0,y+34,.08*sin(t+i),(.48+.2*sin(i*2))*(1+.19*s.act));
  light(0,0,106,154,'#56dcff',.36+s.impact*.45);
  sprite('bell',-45,-82,90,164,bell);
  gleam(-17,5,6+s.pulse*5,white);
  if(s.act)beam(0,58,149,81*sin(t+i),354,'#50f1ff',.25+s.impact*.22);
  end();end()
 }
 dust(t,71,'#acf7ffac',0,53,1600,718,31,-12,1,true)
}
function mask(){
 at(120,111);
 for(let k of [-1,1]){
  at(0,0,0,k,1);
  for(let j=0;j<4;j++)feather(29+j*10,-7,.27+j*.19,83-j*6,j%2?'#ffaec4':gold,'#731953');
  path('M-1 -23Q37 -57 94 -25Q68 -14 69 14Q49 44 24 24L0 40Z',across(0,82,'#733177','#231435','#731063'),gold,2.2);
  path('M8 -1Q19 -22 54 -9Q32 20 8 -1Z',ink,gold,1.6);
  for(let j=0;j<11;j++)disk(9+j*5,7+8*sin(PI*j/10),1.7,1.7,white);
  line(54,29,54,52,gold);jewel(54,57,6,'#c7a5ff');end()
 }
 jewel(0,-13,9,'#e6438d');end()
}
function rose(x,y,k,angle,col){
 at(x,y,angle,k);
 sprite('rose'+col,-40,-40,80,80,()=>{
  at(40,40);
  for(let j=0;j<11;j++){
   at(0,0,j*2.4,1-j*.067);
   path('M0 5Q-41 -9 -19 -29Q-4 -42 18 -23Q27 -15 0 5Z',vert(-35,5,col,'#82132c','#3b1024'),'#ffb485b0',1.25);end()
  }
  end()
 });end()
}
function petals(t,col,n=37){
 seed=127;
 for(let i=0;i<n;i++){
  let q=wheel(t*(.087+.024*r())+r(),1),xx=wheel(1840*r()+q*366+64*sin(t*.82+i),1740)-70;
  let k=.45+r()*1.12;
  at(xx,q*701-12,i+q*9,k*(.75+.22*cos(t+i)),k*(.67+.35*cos(2.58*t+i)));
  c.globalAlpha*=.7;
  path('M-10 -1Q-5 -10 11 -2Q8 9 -10 -1',i%3?col:'#ffc697');
  line(-5,0,9,-2,'#fff6c159',1);end()
 }
}
function dance(t,s,m){
 // Turning troupe, scarf arcs and a weighted supporting leg.
 let f=m===1?'#b448b1':m===7?'#ed335f':'#24d49a';
 for(let i=0;i<=s.act;i++){
  const a=t*1.98+i*2.3,k=i===0?.92:.63;
  at(1344+sin(a*.48)*32+(i===0?0:i===1?134:-148),i?480:517,0,k);
  c.globalAlpha*=i?.76:.89;
  let flip=cos(a),lean=sin(a)*.18;
  disk(0,109,93,11,'#00021e66');
  line(-4,9,-1,104,ink,14);
  line(-4,9,-1,104,gold,1.5);
  at(0,16,-.71*flip);line(0,0,12,83,'#20122c',13);line(12,81,24,90,f,7);end();
  at(0,0,lean);
  for(let j of [-1,1]){
   let X=j*95,Y=-83+sin(a+j)*42;
   poly([j*19,-66,j*56,-58+sin(a+j)*21,X,Y],null,'#612b47',12);
   poly([j*19,-66,j*56,-58+sin(a+j)*21,X,Y],null,'#ffca94',2);
   at(X,Y,flip*j*.32);
   for(let k=0;k<6;k++) {line(0,0,j*(k-3)*11,-45+abs(3-k)*3,f,8);line(0,0,j*(k-3)*11,-45+abs(3-k)*3,gold,1)}
   end()
  }
  path('M-21 -80Q6 -90 22 -80L15 -32L30 11L-28 11L-14 -36Z',vert(-84,11,f,ink,f),gold,1.35);
  disk(0,-99,15,20,'#54243a',gold,1.2);disk(-12*flip,-114,11,10,ink,gold);
  if(m===1)sprite('mask',-31,-125,62,52,mask);
  else if(m===7)rose(-16*flip,-109,.43,0,f);
  else for(let j=-2;j<=2;j++)feather(j*6,-115,j*.38,72-abs(j)*10,j%2?gold:f,'#0d3759');
  at(0,-6,-flip*.21);
  path('M-18 -22Q-45 22 -104 33Q-69 72 1 61Q70 68 100 27Q65 29 20 -22Z',across(-96,98,f,ink,f,ink,f,ink,f),gold,2);
  path('M-95 39Q-54 66 7 47Q61 59 91 31',null,'#ffdeb8',2);
  for(let j=-4;j<=4;j++)line(j*4,-11,j*19+sin(a)*9,47-abs(j)*3,f,2);
  end();end();end()
 }
}
function gallery(t,s){
 at(1324,202+14*sin(t),.15*sin(t*.8),.87);
 light(0,0,166,144,'#d052ff',.31+s.impact*.34);
 sprite('mask',-120,-111,240,210,mask);end();
 if(s.act)dance(t,s,1);
 petals(t,'#df7def',24+s.act*9)
}
function orbit(t,s){
 at(1329,287,.13*sin(t*.7));
 light(0,0,240,237,'#8387ff',.43+s.impact*.22);
 for(let j=0;j<3;j++){
  at(0,0,j*1.02+.17*t);
  disk(0,0,130+j*21,58,null,'#cddffc99',1.3);
  let a=(j+1)*t*.37;
  let x=(130+j*21)*cos(a),y=58*sin(a);
  disk(x,y,6+j*1.3,6+j*1.3,j===0?gold:'#d5e8ff');light(x,y,21,21,'#bec9ff',.5);
  end()
 }
 sprite('lunar',-102,-102,204,204,()=>{
  at(102,102);
  disk(0,0,79,79,grad(-40,-80,40,81,'#fffbe1','#bbccf4','#556b9a'),'#deeaff',2);
  for(let i=0;i<64;i++){
   let a=r()*tau,d=r()*65;disk(d*cos(a),d*sin(a),2+r()*9,2+r()*6,'#21317221')
  }
  end()
 });
 at();c.beginPath();c.arc(0,0,79,0,tau);c.clip();
 disk(76-s.act*33+11*sin(t*.33),-14,83,83,'#140c35db');end()
 gleam(-83,0,8+s.energy*7,white);
 end();
 dust(t,68,'#cdd9ffc2',0,0,1600,548,23,9,1.2,true);
 if(s.act===2)for(let j=0;j<6;j++){
  let x=wheel(t*161+j*297,2030)-50,y=140+sin(j)*102;
  line(x,y,x-110,y-58,grad(x,y,x-110,y-58,'#f9f9ff','#c2aeff00'),1.5);gleam(x,y,4,white)
 }
}
function raven(t,x,y,k,a,ember){
 at(x,y,a,k);
 const col=ember?'#54172d':'#181322',rim=ember?'#ff7a47':'#ad6083';
 let wing=sin(t*5)*.83;
 for(let j of [-1,1]){
  at(0,0,j*.1,1,j===1?.19+wing:.32+wing*.57);
  path('M4 0Q-9 -29 -39 -30Q-22 -25 -18 -16L-32 -18L-21 -11L-26 -12Q-19 -3 1 3',col,rim,.85);end()
 }
 path('M-9 0L-24 5L-16 -2L-23 -5L-10 -5Q5 -9 13 -4L19 -2L13 -1Q6 8 -9 0',ink,rim,.76);
 disk(9,-3,1.2,1.2,gold);end()
}
function flock(t,s,ember){
 const count=9+s.act*6;
 for(let i=0;i<count;i++){
  let k=.38+(i%6)*.24;
  let x=wheel(t*69*k+i*241,1830)-117,y=134+sin(i*21)*74+i*8+32*sin(i+t*1.4);
  raven(t+i,x,y,k,-.23*cos(i+t*1.4),ember)
 }
}
function crown(t,s){
 at(1339,261,.11*sin(t*.98),.85+.1*s.act);
 light(0,18,191,184,'#ff530b',.48+.21*s.impact);
 sprite('crown',-156,-142,312,272,()=>{
  at(156,142);
  for(let k=-2;k<=2;k++){
   at(45*k,0,k*.18);
   path('M-28 47L-26 -21L0 -96L29 -19L28 48Z',across(-31,28,'#722127',gold,'#99432c','#ffd876','#5c1826'),ink,3);
   path('M0 -71L-13 -18L0 14L14 -17Z','#871c23',gold,2);
   jewel(0,-18,9,'#ff571c');gleam(0,-90,12,white);end()
  }
  path('M-108 28Q0 52 108 28L98 66Q4 98 -98 66Z',vert(24,82,gold,'#542328',gold),'#fff5c3',2.3);
  for(let i=-3;i<=3;i++)jewel(i*28,60-i*i,9,'#da341e');end()
 });
 if(s.act===2)for(let j=-2;j<=2;j++)fireJet(t+j,j*57,-37,.55,.66);
 end()
}
function emberStage(t,s){
 if(song===4)crown(t,s);else flock(t,s,true);
 for(let j=0;j<4;j++){
  const x=[44,488,1158,1532][j],fire=.52+.19*s.act+.22*s.energy;
  if(s.act||s.impact){
   fireJet(t+j,x,646,.95+.62*sin(t*.7+j)+.91*s.impact,fire);brazier(x,646)
  }
  light(x,615,133,253,'#ff3d16',.14+.18*fire)
 }
 dust(t,168,'#ffad5dd4',0,113,1600,736,106,-38,1.37,true)
}
function tempest(t,s){
 at(1294,301);
 for(let j=0;j<11;j++){
  at(0,j*20-116,-.13,.82-j*.045,.13);
  c.beginPath();c.arc(0,0,253,j*.76+t*2.1,j*.76+t*2.1+3.9);
  c.strokeStyle=j%2?'#74c5ff67':'#e4f7ff8c';c.lineWidth=4+j%4;c.stroke();end()
 }
 light(0,-96,183,148,'#4cb7ef',.28+.26*s.impact);end();
 if(!s.reduced){
  rainfall(t,55+s.act*32);nightGlow(s,t,'#80cbff');
  if(s.flashes&&s.impact>.15)bolt(1240,0,1344,382,floor(t*6),'#6bc6ff',s.impact)
 }
}
function lantern(){
 at(58,99);light(0,0,57,79,'#ff633b',.55);
 disk(0,0,31,47,across(-33,33,'#741332','#ed4f34','#ffd07a','#f04522','#681836'),gold,1.5);
 for(let j=-4;j<=4;j++)line(-28+abs(j)*3,10*j,28-abs(j)*3,10*j,'#97221d9c',1.3);
 box(-18,-46,36,7,ink);box(-15,40,30,6,ink);line(0,46,0,79,gold,4);
 jewel(0,54,5,'#d63b21');gleam(0,-10,8,white);end()
}
function moonGarden(t,s){
 for(let i=0;i<15;i++){
  let x=wheel(i*821+30*sin(t*.52+i)+13*t,1700)-33,y=wheel(i*47-t*(21+i%4*6),629)-80;
  let k=.36+.18*(i%5);
  if(x<449&&y>109)continue;
  at(x,y,.13*sin(t+i),k);c.globalAlpha=.73+.09*s.act;
  sprite('lantern',-58,-99,116,198,lantern);end()
 }
 petals(t,'#ffb4be',19+s.act*4)
}
function scarlet(t,s){
 petals(t,'#ef3054',30+s.act*16);
 for(let j=0;j<3;j++){
  let X=1591-j*25,Y=211+j*62;
  rose(X,Y,.92+.2*s.energy,.65*j+.3*sin(t+j),'#fc5a6b')
 }
 dance(t,s,7)
}
function sol(t,s){
 at(1348,225,t*.34);
 light(0,0,246,211,'#ffb43a',.47+s.impact*.2);
 sprite('sun',-160,-160,320,320,()=>{
  at(160,160);for(let i=0;i<32;i++){
   poly([-7,-48,0,i%2?-78:-123,7,-48],i%2?'#f6f2a3':'#ffd543','#ff8720',1.3);
   c.rotate(tau/32)
  }
  disk(0,0,53,53,'#ffef9b',gold,4);disk(0,0,46,46,null,'#bf6027',2);end()
 });end();
 dance(t,s,8);gulls(t,7,'#f6da95');
 dust(t,48,'#ffe7989e',304,18,1115,591,-64,31,1.1,true)
}
function grove(t,s){
 at(1568,0,.02*sin(t*.84));
 sprite('branch',-493,0,540,622,()=>{
  at(493,0);path('M39 -48Q-53 20 -17 170Q-154 248 -352 149Q-296 214 -170 219Q-109 220 -20 199L-61 327L-13 274L-17 420Q-39 484 -144 568L-52 523L-4 458L-9 634L54 636L69 0Z',
    across(-211,53,'#183427','#190f23','#465125','#142423'),'#789852',2);
  for(let i=0;i<104;i++){
   let k=r(),x=-340*k+25,y=196-51*k*k+195*r()-124;
   if(i%2){x=32-65*r();y=r()*508}
   at(x,y,r()*tau,.45+r()*.88);path('M0 0Q-16 -24 0 -39Q19 -26 0 0',i%3?'#153823':'#5c7431','#acdb6d8a',1.1);
   line(0,0,0,-36,'#b8da656d');end()
  }
  end()
 });end();
 for(let i=0;i<37;i++){
  let X=1187+178*cos(i*7.9+t*.52)+sin(i*12+t)*112,Y=351+175*sin(i+t*.8)+81*cos(i*7.1+t*.58);
  let bright=.45+.39*cos(i+t*2.8);
  light(X,Y,21,21,'#a3ff5c',bright);disk(X,Y,2.7,2.6,'#d0ff9d')
 }
 if(s.act)for(let j=0;j<6;j++){
  let k=t*.74+j*1.355;
  at(1229+156*cos(k),417+111*sin(k*1.72),.43*sin(k),.66+.3*cos(k));
  for(let m of [-1,1]){
   at(0,0,0,m*(.64+.36*cos(t*9+j)),1);
   path('M0 0Q31 -39 32 -12Q33 0 18 6Q31 24 11 22L0 9Z','#aade75','#ffeaa1',1.4);
   disk(18,-9,6,6,'#266855',gold);end()
  }end()
 }
 dust(t,43,'#efffa698',0,0,1600,724,17,8,1,true)
}
function desert(t,s){
 for(let j=-1;j<=1;j++){
  at(1350+j*105,0,.031*sin(t+j),1,.89+.11*cos(j*3));line(0,0,0,191,gold,1.7);
  at(0,253,0,j?.64:1);
  light(0,14,142,177,'#ffb347',.47+.21*s.impact);
  sprite('lamp',-68,-116,136,250,()=>{
   at(68,116);
   path('M0 -97Q-9 -59 -41 -48L-33 -43L-51 10L-32 66L-5 79L0 107L7 81L34 63L50 12L31 -45L42 -48Q9 -59 0 -97',
      across(-42,49,'#142052','#2c5184','#122248'),gold,2.7);
   for(let i=-1;i<=1;i++){
    at(i*25,9,0,i?.53:1,1);
    path('M0 -51L15 -17L15 41L0 55L-15 41L-15 -17Z',vert(-41,52,'#c3792a','#fff4b7','#ef8727'),gold,2);
    for(let j=-3;j<=3;j++)poly([-13,j*9,0,j*9-11,13,j*9],null,'#703c2b',1.1);
    end()
   }
   jewel(0,73,7,'#005b8c');end()
  });end();end()
 }
 for(let j=0;j<8;j++){
  let x=wheel(j*375+t*123,2137)-244,y=339+j*26;
  at(x,y,.02*sin(t+j));path('M-182 17Q-65 -40 42 6T219 -8',null,'#ffdb837a',.9+j*.23);end()
 }
 dust(t,95,'#ffc987ae',0,0,1600,600,18,102,1.14,true)
}
function lace(t,s){
 at(1357,262,sin(t*.3)*.17);
 light(0,0,221,199,'#ff2341',.43+s.impact*.28);
 sprite('lace',-189,-189,378,378,()=>{
  at(189,189);for(let k=0;k<30;k++){
   path('M2 -94Q-56 -122 1 -153Q48 -127 0 -77',null,'#f5a4b7',1.14);
   line(0,-122,0,-159,'#690824',1.7);if(k%3===0)jewel(0,-159,4,'#c81337');c.rotate(tau/30)
  }
  disk(0,0,105,105,vert(-118,93,'#440c2b','#a01c39','#390d23'),'#e2acc5',2);end()
 });end();flock(t,s,false);
 if(s.act)petals(t,'#a52949',24)
}
function timepiece(t,s){
 const rot=t*.39;
 gear(1184,268,85,-rot,true);gear(1482,431,101,-rot*.84,true);gear(1337,308,79,rot*1.1,true);
 at(1345,316);
 sprite('dial',-171,-171,342,342,()=>{
  at(171,171);disk(0,0,148,148,'#091628b3',gold,2);
  disk(0,0,138,138,null,'#d0fff0',2);
  for(let k=0;k<60;k++){
   let major=k%5===0;
   line(0,-135,0,major?-106:-126,major?gold:'#61f8df',major?4:1.4);
   if(major)jewel(0,-114,4,'#0da998');c.rotate(tau/60)
  }end()
 });at(0,0,-1.34+t*.075);
 path('M0 24L-5 0L0 -85L5 0Z',gold,ink,1.7);end();
 at(0,0,t*.36);path('M0 20L-6 0L0 -110L5 0Z','#abfff2',ink,1.6);end();
 at(0,0,floor(t*4)*tau/60);line(0,20,0,-133,'#ef6d4d',2.4);end();
 jewel(0,0,11,'#00c4a2');end();
 if(s.act)for(let i=0;i<3;i++){
  gear(911+203*cos(t*.44+i*2),201+94*sin(t*.44+i*2),33+i*7,t*.73*(i%2?1:-1),true)
 }
 dust(t,32,'#96ffeaab',512,48,1011,512,16,-23,1,true)
}
const existing=[nave,gallery,orbit,emberStage,emberStage,tempest,moonGarden,scarlet,sol,grove,desert,lace,timepiece];
function oldStage(t,s){
 let hue=tints[song],p=s.reduced?0:s.pulse;
 // Matching theatre lights appear behind the soloist and illuminate their bow.
 at();c.globalCompositeOperation='lighter';
 beam(210,-5,135,82+49*sin(t*.57),793,hue,.065+.033*s.act+.048*p);
 light(278,491,293,385,hue,.033+.042*s.energy);
 light(1311,219,320,257,hue,.042+.022*s.act+.076*s.impact);
 if(s.gesture&&s.gesture.pressure>.04){
  let g=s.gesture;
  light(284+g.stroke*61,454,207,112,hue,clamp(g.pressure)*.13);
 }
 end();
 at();c.globalAlpha=s.reduced?.42:.60+.085*s.act;
 existing[song](t,s);end();
 if(s.impact>.06){
  at();c.globalAlpha=s.impact*(s.reduced?.15:.62);
  for(let i=0;i<14;i++){
   let a=i*tau/14+.069*t,r=53+(1-s.impact)*158;
   gleam(281+r*cos(a),441+r*sin(a)*1.39,3+4*s.impact,hue)
  }
  end()
 }
}
function draw(ctx,s){
 if(!ctx||!s||!Number.isInteger(s.song)||s.song<0||s.song>15)return;
 if(s.song!==song){song=s.song;outfits.length=0;for(const tile of cache.values())if(tile.close)tile.close();cache.clear()}
 c=ctx;c.save();
 try{
  c.lineCap=c.lineJoin='round';
  const t=s.reduced?s.t*.067:s.t;
  if(song>=13)stage(song-13,s,t);
  else oldStage(t,s)
 }finally{c.restore();c=null}
}
window.EncoreScenes={draw};
})();
