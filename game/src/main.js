'use strict';
/* Aurelia Vale — an original open-world adventure in one canvas file.
   Cross six biomes on foot, horseback, skiff or dune buggy; follow an
   eight-quest story, meet 18 villagers, face 8 creature species and
   hunt 30 star shards across 14 named landmarks. No network, no assets:
   every sprite is drawn with code, every sound is synthesized. */
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const VW = 1280, VH = 720, WORLD_W = 5200, WORLD_H = 3800;
const qs = new URLSearchParams(location.search);
const SHOT = qs.get('shot') || '';
const SEED = parseInt(qs.get('seed') || '7', 10) || 7;
function mulberry(seed){ let a = seed >>> 0; return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rng = mulberry(SEED * 7919 + 13);
const clamp = (v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const dist2=(x1,y1,x2,y2)=>{const dx=x2-x1,dy=y2-y1;return dx*dx+dy*dy;};
const hash2=(x,y)=>{ let h = Math.sin(x*127.1+y*311.7+SEED*17.3)*43758.5453; return h-Math.floor(h); };

/* ---------- world geography ---------- */
const shoreX = y => 760 + Math.sin(y*0.0016)*190 + Math.sin(y*0.004+2)*70;
const LAKE = {x:3350,y:2050,rx:560,ry:380};
const RIVER = [[3050,650],[2900,1150],[3120,1620],[3350,1900],[3520,2450],[3300,3000],[3450,3600]];
function distToSeg(px,py,a,b){ const vx=b[0]-a[0],vy=b[1]-a[1],wx=px-a[0],wy=py-a[1];
  const t=clamp((wx*vx+wy*vy)/(vx*vx+vy*vy),0,1), dx=wx-vx*t, dy=wy-vy*t; return Math.hypot(dx,dy); }
function inLake(x,y){ const dx=(x-LAKE.x)/LAKE.rx, dy=(y-LAKE.y)/LAKE.ry; return dx*dx+dy*dy<1; }
function riverDist(x,y){ let m=1e9; for(let i=0;i<RIVER.length-1;i++) m=Math.min(m,distToSeg(x,y,RIVER[i],RIVER[i+1])); return m; }
function isWater(x,y){ return x < shoreX(y)-30 || inLake(x,y) || riverDist(x,y) < 46; }
function biomeAt(x,y){
  if (isWater(x,y)) return 'water';
  if (x < shoreX(y)+760) return 'coast';
  const snow = ((x-4300)/1150)**2 + ((y-620)/760)**2;
  if (snow < 1) return 'snow';
  const desert = ((x-4350)/1250)**2 + ((y-3050)/950)**2;
  if (desert < 1) return 'desert';
  const forest = ((x-1650)/1250)**2 + ((y-760)/820)**2;
  if (forest < 1) return 'forest';
  if (inLake(x,y) || riverDist(x,y) < 170 || ((x-LAKE.x)/760)**2+((y-LAKE.y)/560)**2<1) return 'lakeshore';
  return 'meadow';
}
const BIOMES = [
  {id:'coast', name:'Sunharbor Coast', x:1150, y:2150},
  {id:'forest', name:'Emberpine Forest', x:1650, y:760},
  {id:'meadow', name:'Goldmeadow', x:2350, y:1900},
  {id:'lakeshore', name:'Lake Miren', x:3350, y:2050},
  {id:'desert', name:'Saffron Dunes', x:4350, y:3050},
  {id:'snow', name:'Frostcrown Peaks', x:4300, y:430},
];
const LANDMARKS = [
  {id:'lighthouse', name:'Dawnspire Lighthouse', x:820, y:1420, icon:'lighthouse'},
  {id:'harbor', name:'Sunharbor Market', x:1280, y:2280, icon:'market'},
  {id:'windmill', name:'Goldmeadow Windmill', x:2250, y:1500, icon:'windmill'},
  {id:'eldertree', name:'The Elder Tree', x:1500, y:620, icon:'tree'},
  {id:'stonecircle', name:'Whisper Stones', x:2050, y:950, icon:'stones'},
  {id:'waterfall', name:'Miren Falls', x:3080, y:1520, icon:'falls'},
  {id:'bridge', name:'Lantern Bridge', x:3470, y:2580, icon:'bridge'},
  {id:'observatory', name:'Frostcrown Observatory', x:4480, y:520, icon:'dome'},
  {id:'ruin', name:'Saffron Ruin', x:4520, y:2920, icon:'ruin'},
  {id:'arch', name:'Crystal Arch', x:4050, y:3280, icon:'arch'},
  {id:'shipwreck', name:'Wreck of the Gullwing', x:700, y:2980, icon:'ship'},
  {id:'statue', name:'Statue of Queen Aurelia', x:2550, y:2350, icon:'statue'},
  {id:'spring', name:'Ember Hot Spring', x:3850, y:1150, icon:'spring'},
  {id:'skeleton', name:'Skywhale Ribs', x:4780, y:3480, icon:'ribs'},
];
const ROADS = [
  [[1280,2280],[1700,2150],[2250,1900],[2550,2350],[3050,2480],[3470,2580],[3950,3050],[4520,2920]],
  [[1280,2280],[1400,1800],[1500,1250],[1650,760],[2200,700],[3000,760],[3850,1150],[4480,520]],
  [[2250,1900],[2400,1500],[2900,1350],[3080,1520]],
  [[3470,2580],[3600,2050],[3350,1650]],
  [[1280,2280],[1100,2700],[820,2980]],
  [[3950,3050],[4300,3300],[4780,3480]],
];
/* buildings: [x,y,w,h,roof,wall,label] */
const BUILDINGS = [];
function town(cx,cy,cols,rows,roofs,walls,labels){
  let n=0;
  for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){
    if ((r*cols+c)%7===3) continue;
    const x=cx+(c-(cols-1)/2)*215+(hash2(cx+c,cy+r)-0.5)*36;
    const y=cy+(r-(rows-1)/2)*205+(hash2(cy+r,cx+c)-0.5)*30;
    BUILDINGS.push({x,y,w:118+hash2(x,y)*44,h:92+hash2(y,x)*30,
      roof:roofs[n%roofs.length],wall:walls[n%walls.length],
      label:labels[n%labels.length],seed:hash2(x*3,y*3)}); n++;
  }
}
town(1280,2280,4,3,['#c94f38','#b8432f','#d96b43','#a83c34'],['#f3e2c2','#eed9b8','#f7ecd4'],['Bakery','Inn','Smithy','Chandlery','Tailor','Brewhouse','Post House','Net Loft']);
town(4250,900,3,2,['#5d7fa8','#4c6d99','#6d8db4'],['#e8eef4','#dde7f0'],['Lodge','Ski Store','Chapel','Tannery']);
town(1900,1050,2,2,['#7a5230','#8a5f36'],['#e6d3ae','#dcc49c'],['Ranger Hut','Herb Shop','Stable']);
town(4200,2850,3,2,['#d9a441','#c98f35','#e3b355'],['#f2dfba','#ecd3a4'],['Caravanserai','Spice Stall','Buggy Yard','Tea House']);
const TENTS = [[3980,3180],[4100,3260],[4720,2720],[3650,1500],[1180,2650],[2450,2780]].map(p=>({x:p[0],y:p[1],seed:hash2(p[0],p[1])}));
const STALLS = [[1130,2140],[1430,2140],[1130,2430],[1430,2430],[1280,2060]].map((p,i)=>({x:p[0],y:p[1],c:['#c94f38','#2e8b8b','#d9a441','#7d5ba6','#3f7d4e'][i]}));
const DOCKS = [[760,2150],[740,2380],[700,2620]];

/* scattered nature, seeded once */
const TREES=[], ROCKS=[], PLANTS=[], CACTI=[], REEDS=[];
function scatter(count, test, push){
  let placed=0, guard=0;
  while(placed<count && guard++<count*40){
    const x=120+rng()*(WORLD_W-240), y=120+rng()*(WORLD_H-240), b=biomeAt(x,y);
    if(!test(b,x,y)) continue;
    if(BUILDINGS.some(h=>Math.abs(h.x-x)<120&&Math.abs(h.y-y)<110)) continue;
    push(x,y,b); placed++;
  }
}
scatter(900,(b)=>b==='forest'||b==='meadow'||b==='lakeshore'||b==='snow',
  (x,y,b)=>TREES.push({x,y,b,s:0.75+rng()*0.7,seed:rng()}));
scatter(260,(b)=>b!=='water',(x,y,b)=>ROCKS.push({x,y,b,s:0.5+rng()*1.1,seed:rng()}));
scatter(700,(b)=>b==='meadow'||b==='forest'||b==='lakeshore'||b==='coast',
  (x,y,b)=>PLANTS.push({x,y,b,seed:rng(),kind:rng()<0.45?'flower':(rng()<0.5?'grass':'fern')}));
scatter(150,(b)=>b==='desert',(x,y)=>CACTI.push({x,y,s:0.7+rng()*0.8,seed:rng()}));
scatter(160,(b,x,y)=>b==='coast'||b==='lakeshore',(x,y)=>REEDS.push({x,y,seed:rng()}));

/* ---------- people & creatures ---------- */
const NPC_DEFS = [
  ['Mira','Harbor Keeper',1280,2180,'#c94f38','The tide brought you in, traveller. Sunharbor could use a brave pair of boots.'],
  ['Old Fen','Lighthouse Tender',880,1500,'#5d7fa8','Dawnspire has guided ships for ninety years. Keep her lamp lit, eh?'],
  ['Bram','Smith',1420,2280,'#8a5f36','A sharp blade and a full belly. That is the whole secret of adventure.'],
  ['Sella','Baker',1140,2280,'#d96b9b','Try a honey bun! Baked at sunrise, gone by noon.'],
  ['Tomas','Fisher',900,2350,'#2e8b8b','Miren trout jump at dusk. The gulls know it too, greedy things.'],
  ['Ivy','Herbalist',1900,980,'#3f7d4e','Moonpetal only opens where the pines hum. Gather gently.'],
  ['Rook','Ranger',1650,700,'#476b3a','Wolves den east of the Whisper Stones. Walk tall and carry a stick.'],
  ['Pell','Miller',2250,1580,'#d9a441','Wind from the west today. The sails sing when the grain is good.'],
  ['Ana','Cartographer',2550,2280,'#7d5ba6','Every road on my map I have walked. The dotted ones I have run.'],
  ['Juno','Ferryman',3400,2500,'#2e6f8e','Lantern Bridge toll is one story, paid in full, no refunds.'],
  ['Kito','Buggy Mechanic',4200,2780,'#c96a2e','She runs on sunshine and stubbornness. Mostly stubbornness.'],
  ['Zara','Spice Trader',4320,2920,'#b8436b','Saffron, smoked salt, dried ember-pepper. Smell first, pay second.'],
  ['Halla','Lodge Keeper',4250,830,'#5d7fa8','Frostcrown cold bites through wool. Take the soup, take two.'],
  ['Noor','Astronomer',4480,600,'#3a4a8e','The observatory lens caught a new comet last night. I named her after my cat.'],
  ['Gus','Goatherd',3850,1220,'#7a6a3a','My goats climb better than I do. The spring keeps them honest.'],
  ['Lark','Bard',1280,2380,'#9b4d8e','I am writing a ballad about you. It needs a heroic middle.'],
  ['Sol','Dune Guide',4520,3000,'#c98f35','The ruin hums at noon. Nobody knows why. I charge extra at noon.'],
  ['Petra','Stone Mason',2050,1020,'#6b6f76','The Whisper Stones were old when the queen was young. Listen close.'],
];
const npcs = NPC_DEFS.map((d,i)=>({name:d[0],role:d[1],x:d[2],y:d[3],hx:d[2],hy:d[3],color:d[4],line:d[5],
  seed:hash2(i*9,4),dir:1,phase:rng()*6.28,skin:['#f2c79b','#c98a5e','#8a5a3b','#f7d7b0'][i%4],
  hair:['#4a3220','#222','#b8b0a4','#8a4a22','#d9c27a'][i%5]}));
const SPECIES = ['deer','fox','boar','wolf','crab','goat','turtle','heron'];
const creatures = [];
function spawnCreatures(){
  const homes={deer:[2100,1200,'meadow'],fox:[1750,1500,'meadow'],boar:[1950,850,'forest'],
    wolf:[2400,650,'forest'],crab:[760,2600,'coast'],goat:[4000,1000,'snow'],
    turtle:[3050,2250,'lakeshore'],heron:[3650,1800,'lakeshore']};
  for(const sp of SPECIES){ const h=homes[sp]; const n = sp==='boar'||sp==='wolf'?5:6;
    for(let i=0;i<n;i++) creatures.push({sp,x:h[0]+(rng()-0.5)*700,y:h[1]+(rng()-0.5)*520,
      hx:h[0],hy:h[1],hp:sp==='wolf'?46:sp==='boar'?38:20,dir:rng()<0.5?-1:1,phase:rng()*6.28,
      state:'idle',t:rng()*3,seed:rng()}); }
}
spawnCreatures();
const RIDES = [
  {id:'horse', name:'Horse — Bramble', x:1500, y:2520, dir:1, speed:430, water:false, color:'#8a5a33'},
  {id:'skiff', name:'Skiff — Gullwing Jr.', x:660, y:2280, dir:1, speed:400, water:true, color:'#2e8b8b'},
  {id:'buggy', name:'Dune Buggy — Solstice', x:4080, y:2980, dir:1, speed:560, water:false, color:'#d9a441'},
];
const shards = LANDMARKS.map((l,i)=>({x:l.x+120,y:l.y+90,taken:false,kind:'landmark'}));
for(let i=0;i<16;i++){ let x,y,tries=0;
  do{ x=300+rng()*(WORLD_W-600); y=300+rng()*(WORLD_H-600); }while(isWater(x,y)&&tries++<30);
  shards.push({x,y,taken:false,kind:'wild'}); }
const herbs = Array.from({length:14},(_,i)=>({x:1500+rng()*1100,y:420+rng()*900,taken:false}));

/* ---------- game state ---------- */
const player = {x:1280,y:2400,dir:1,face:Math.PI/2,hp:100,maxhp:100,stam:100,xp:0,level:3,
  coins:124,shards:0,herbs:0,potions:3,speed:235,swing:0,swingCd:0,hurt:0,ride:null,walk:0};
let cam = {x:player.x,y:player.y}, timeOfDay = 0.72, animT = 0, weather = 'clear', weatherT = 40;
let mode = 'title', mapOpen = false, dialogue = null, toast = null, toastT = 0, soundOn = true;
let particles = [], floaters = [], discovered = new Set(['harbor']);
const keys = {}; let mouse = {x:VW/2,y:VH/2,down:false};
const QUESTS = [
  {title:'A Warm Welcome', giver:'Mira', kind:'talk', npc:'Mira', text:'Speak with Mira, the Harbor Keeper',
   reward:20, done:'Mira smiles. "Then let us put those boots to work."'},
  {title:'Moonpetal for Ivy', giver:'Ivy', kind:'collect', need:5, text:'Gather 5 moonpetal herbs in Emberpine',
   x:1900,y:800, reward:35, done:'Ivy brews a tonic that smells of rain and honey.'},
  {title:'Boars in the Pines', giver:'Rook', kind:'defeat', sp:'boar', need:3, text:'Drive off 3 boars near the Whisper Stones',
   x:2050,y:900, reward:50, done:'Rook nods. "The pines breathe easier tonight."'},
  {title:'Light of Dawnspire', giver:'Old Fen', kind:'reach', x:820,y:1420, text:'Climb to Dawnspire Lighthouse and light the lamp',
   reward:60, done:'The lamp flares gold. Ships answer with their bells.'},
  {title:'The Lantern Road', giver:'Juno', kind:'reach', x:3470,y:2580, text:'Cross the valley to Lantern Bridge',
   reward:70, done:'Juno accepts your story as toll. It was a good one.'},
  {title:'Wolves of Frostcrown', giver:'Halla', kind:'defeat', sp:'wolf', need:3, text:'Defeat 3 wolves below Frostcrown',
   x:4000,y:800, reward:90, done:'Halla ladles double soup. "For the wolf-scarer."'},
  {title:'Solstice Run', giver:'Kito', kind:'reach', x:4780,y:3480, text:'Ride to the Skywhale Ribs in the Saffron Dunes',
   reward:110, done:'Wind sings through the great ribs like a choir.'},
  {title:'Queen of the Vale', giver:'Ana', kind:'reach', x:2550,y:2350, text:'Return to the Statue of Queen Aurelia',
   reward:150, done:'Ana inks your route in gold. The Vale remembers you.'},
];
let questIdx = 0, questCount = 0;
function questTarget(){
  const q = QUESTS[questIdx]; if(!q) return null;
  if(q.kind==='talk'){ const n=npcs.find(n=>n.name===q.npc); return {x:n.x,y:n.y,label:q.npc}; }
  return {x:q.x,y:q.y,label:q.title};
}
function say(title,body){ dialogue={title,body}; }
function showToast(msg){ toast=msg; toastT=3.4; }
function gainXp(n){ player.xp+=n; while(player.xp>=100){ player.xp-=100; player.level++;
  player.maxhp+=12; player.hp=player.maxhp; showToast('Level up! You are now level '+player.level); burst(player.x,player.y,'#ffd76a',26); sfx('level'); } }
function completeQuest(){
  const q=QUESTS[questIdx]; player.coins+=q.reward; gainXp(45);
  say('Quest complete — '+q.title, q.done+'  (+'+q.reward+' coins)');
  sfx('quest'); burst(player.x,player.y-30,'#ffd76a',34);
  questIdx++; questCount=0;
  if(questIdx>=QUESTS.length) showToast('Story complete — the Vale is yours to roam!');
}
function burst(x,y,color,n,spread){ for(let i=0;i<n;i++){ const a=rng()*6.28,s=30+rng()*(spread||130);
  particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-40,life:0.6+rng()*0.7,t:0,color,r:2+rng()*3}); } }
function floater(x,y,text,color){ floaters.push({x,y,text,color:color||'#fff',t:0}); }

/* ---------- sound (synthesized, no files) ---------- */
let AC=null;
function sfx(kind){
  if(!soundOn) return;
  try{
    AC = AC || new (window.AudioContext||window.webkitAudioContext)();
    const notes={swing:[520,240],hit:[180,90],coin:[880,1320],quest:[523,659,784,1046],
      level:[392,523,659,784],talk:[660],hurt:[140,110],splash:[300,180],ride:[440,554]}[kind]||[440];
    notes.forEach((f,i)=>{ const o=AC.createOscillator(),g=AC.createGain();
      o.type=kind==='hit'||kind==='hurt'?'sawtooth':'sine'; o.frequency.value=f;
      g.gain.setValueAtTime(0.12,AC.currentTime+i*0.09);
      g.gain.exponentialRampToValueAtTime(0.001,AC.currentTime+i*0.09+0.22);
      o.connect(g).connect(AC.destination); o.start(AC.currentTime+i*0.09); o.stop(AC.currentTime+i*0.09+0.24); });
  }catch(e){/* audio is optional */}
}

/* ---------- input ---------- */
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase(); keys[k]=true;
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
  if(mode==='title' && (k==='enter'||k===' ')){ mode='play'; sfx('quest'); return; }
  if(k==='m') mapOpen=!mapOpen;
  if(k==='escape'){ mapOpen=false; dialogue=null; }
  if(k==='n'){ soundOn=!soundOn; showToast('Sound '+(soundOn?'on':'off')); }
  if(k==='e') interact();
  if(k==='f'||k==='j'||k===' ') swing();
  if(k==='q'&&player.potions>0&&player.hp<player.maxhp){ player.potions--; player.hp=Math.min(player.maxhp,player.hp+45);
    floater(player.x,player.y-46,'+45','#7de08a'); sfx('coin'); }
  if(k==='enter'&&dialogue) dialogue=null;
});
addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
cv.addEventListener('mousemove',e=>{ const r=cv.getBoundingClientRect();
  mouse.x=(e.clientX-r.left)*VW/r.width; mouse.y=(e.clientY-r.top)*VH/r.height; });
cv.addEventListener('mousedown',e=>{ mouse.down=true;
  if(mode==='title'){ mode='play'; return; }
  if(mapOpen){ mapOpen=false; return; }
  if(mouse.x>VW-190&&mouse.y<190){ mapOpen=true; return; }
  if(dialogue){ dialogue=null; return; }
  swing();
});
addEventListener('mouseup',()=>mouse.down=false);

function nearest(list,maxD){ let best=null,bd=maxD*maxD;
  for(const o of list){ const d=dist2(player.x,player.y,o.x,o.y); if(d<bd){bd=d;best=o;} } return best; }
function interact(){
  if(dialogue){ dialogue=null; return; }
  if(player.ride){ const r=player.ride; player.ride=null;
    player.x=r.x+34; player.y=r.y+10; if(isWater(player.x,player.y)){player.x=r.x-40;}
    showToast('You dismount '+r.name); sfx('ride'); return; }
  const ride=nearest(RIDES,95);
  if(ride){ player.ride=ride; player.x=ride.x; player.y=ride.y; showToast('Riding '+ride.name+' — E to dismount'); sfx('ride'); return; }
  const npc=nearest(npcs,85);
  if(npc){ say(npc.name+' — '+npc.role, npc.line); sfx('talk');
    const q=QUESTS[questIdx];
    if(q&&q.kind==='talk'&&q.npc===npc.name) setTimeout(()=>{ if(mode==='play') completeQuest(); },60);
    return; }
  const lm=nearest(LANDMARKS,120);
  if(lm){ showToast(lm.name); discovered.add(lm.id); }
}
function swing(){
  if(mode!=='play'||mapOpen||player.ride||player.swingCd>0) return;
  player.swing=0.22; player.swingCd=0.38; sfx('swing');
  const fx=player.x+Math.cos(player.face)*54, fy=player.y+Math.sin(player.face)*54;
  for(const c of creatures){
    if(c.hp<=0) continue;
    if(dist2(fx,fy,c.x,c.y)<70*70){
      const dmg=14+Math.floor(rng()*10); c.hp-=dmg; c.state='flee'; c.t=1.2;
      floater(c.x,c.y-34,'-'+dmg,'#ffb347'); burst(c.x,c.y,'#ff8a5c',10,90); sfx('hit');
      if(c.hp<=0){ player.coins+=8; gainXp(16); floater(c.x,c.y-54,'+8 coins','#ffd76a');
        burst(c.x,c.y,'#ffe9a8',20);
        const q=QUESTS[questIdx];
        if(q&&q.kind==='defeat'&&q.sp===c.sp){ questCount++; showToast(q.title+': '+questCount+' / '+q.need);
          if(questCount>=q.need) completeQuest(); }
        setTimeout(()=>{ c.hp=c.sp==='wolf'?46:c.sp==='boar'?38:20; c.x=c.hx; c.y=c.hy; },20000);
      }
    }
  }
}
function blocked(x,y){
  if(x<50||y<50||x>WORLD_W-50||y>WORLD_H-50) return true;
  const water=isWater(x,y);
  if(player.ride&&player.ride.water) return !water;
  if(water) return true;
  for(const b of BUILDINGS) if(Math.abs(x-b.x)<b.w/2+12&&y>b.y-b.h/2-6&&y<b.y+b.h/2+16) return true;
  return false;
}
function update(dt){
  animT+=dt; timeOfDay=(timeOfDay+dt/240)%1;
  weatherT-=dt; if(weatherT<0){ weatherT=45+rng()*50; weather=rng()<0.3?'rain':'clear';
    if(weather==='rain') showToast('Rain sweeps over the Vale'); }
  if(toastT>0) toastT-=dt;
  player.swingCd=Math.max(0,player.swingCd-dt); player.swing=Math.max(0,player.swing-dt);
  player.hurt=Math.max(0,player.hurt-dt);
  let dx=0,dy=0;
  if(keys['a']||keys['arrowleft'])dx-=1; if(keys['d']||keys['arrowright'])dx+=1;
  if(keys['w']||keys['arrowup'])dy-=1; if(keys['s']||keys['arrowdown'])dy+=1;
  const moving=(dx||dy)&&!mapOpen&&!dialogue;
  const sprint=(keys['shift'])&&player.stam>1&&!player.ride;
  if(moving){
    const len=Math.hypot(dx,dy); dx/=len; dy/=len;
    player.face=Math.atan2(dy,dx); if(dx)player.dir=dx>0?1:-1;
    let sp=player.ride?player.ride.speed:player.speed*(sprint?1.65:1);
    if(!player.ride&&biomeAt(player.x,player.y)==='snow') sp*=0.82;
    const nx=player.x+dx*sp*dt, ny=player.y+dy*sp*dt;
    if(!blocked(nx,player.y)) player.x=nx;
    if(!blocked(player.x,ny)) player.y=ny;
    player.walk+=dt*(sprint?13:9);
    if(sprint) player.stam=Math.max(0,player.stam-26*dt);
    if(player.ride){ player.ride.x=player.x; player.ride.y=player.y; player.ride.dir=player.dir;
      if(Math.random()<0.5) particles.push({x:player.x-dx*30,y:player.y+16,vx:-dx*40,vy:-14,
        life:0.7,t:0,color:player.ride.water?'#cfeef5':'#e8d9b0',r:3+Math.random()*4}); }
  } else player.stam=Math.min(100,player.stam+20*dt);
  /* pickups + discovery + reach quests */
  for(const s of shards) if(!s.taken&&dist2(player.x,player.y,s.x,s.y)<46*46){
    s.taken=true; player.shards++; player.coins+=15; gainXp(12);
    floater(player.x,player.y-52,'Star shard '+player.shards+'/30','#9be7ff'); sfx('coin'); burst(s.x,s.y,'#9be7ff',16); }
  for(const h of herbs) if(!h.taken&&dist2(player.x,player.y,h.x,h.y)<44*44){
    h.taken=true; player.herbs++; floater(player.x,player.y-52,'Moonpetal','#c9a7ff'); sfx('coin');
    const q=QUESTS[questIdx];
    if(q&&q.kind==='collect'){ questCount++; showToast(q.title+': '+questCount+' / '+q.need);
      if(questCount>=q.need) completeQuest(); } }
  for(const l of LANDMARKS) if(!discovered.has(l.id)&&dist2(player.x,player.y,l.x,l.y)<260*260){
    discovered.add(l.id); showToast('Discovered: '+l.name); gainXp(10); sfx('quest'); }
  const q=QUESTS[questIdx];
  if(q&&q.kind==='reach'&&dist2(player.x,player.y,q.x,q.y)<130*130) completeQuest();
  /* npcs stroll near home */
  for(const n of npcs){ n.phase+=dt*0.5;
    n.x=n.hx+Math.sin(n.phase+n.seed*9)*46; n.y=n.hy+Math.cos(n.phase*0.8+n.seed*7)*26;
    n.dir=Math.cos(n.phase+n.seed*9)>=0?1:-1; }
  /* creatures */
  for(const c of creatures){ if(c.hp<=0) continue; c.t-=dt; c.phase+=dt*6;
    const dP=Math.hypot(player.x-c.x,player.y-c.y);
    const hostile=(c.sp==='boar'||c.sp==='wolf')&&dP<300&&!player.ride;
    let vx=0,vy=0,sp=42;
    if(c.state==='flee'&&c.t>0){ vx=c.x-player.x; vy=c.y-player.y; sp=190; }
    else if(hostile){ vx=player.x-c.x; vy=player.y-c.y; sp=c.sp==='wolf'?168:132;
      if(dP<52&&player.hurt<=0){ player.hp-=c.sp==='wolf'?11:8; player.hurt=0.9;
        floater(player.x,player.y-52,'Ouch!','#ff7a6b'); sfx('hurt'); burst(player.x,player.y,'#ff7a6b',8);
        if(player.hp<=0){ player.hp=player.maxhp; player.x=1280; player.y=2400; player.ride=null;
          say('You wake at Sunharbor','Mira found you by the road. "Rest first. Heroics after soup."'); } } }
    else if(c.t<=0){ c.t=2+rng()*3; c.wx=c.hx+(rng()-0.5)*640; c.wy=c.hy+(rng()-0.5)*460; }
    else if(c.wx!==undefined){ vx=c.wx-c.x; vy=c.wy-c.y; sp=c.sp==='heron'?90:52; }
    const l=Math.hypot(vx,vy);
    if(l>8){ vx/=l; vy/=l; const nx=c.x+vx*sp*dt, ny=c.y+vy*sp*dt;
      if(!isWater(nx,ny)||c.sp==='turtle'||c.sp==='crab'){ c.x=nx; c.y=ny; }
      c.dir=vx>=0?1:-1; c.moving=true; } else c.moving=false;
  }
  for(const p of particles){ p.t+=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=130*dt; }
  particles=particles.filter(p=>p.t<p.life);
  for(const f of floaters){ f.t+=dt; f.y-=34*dt; }
  floaters=floaters.filter(f=>f.t<1.4);
  cam.x=lerp(cam.x,clamp(player.x,VW/2-80,WORLD_W-VW/2+80),1-Math.pow(0.001,dt));
  cam.y=lerp(cam.y,clamp(player.y,VH/2-60,WORLD_H-VH/2+60),1-Math.pow(0.001,dt));
  try{ localStorage.setItem('aurelia-vale-save',JSON.stringify(
    {x:player.x,y:player.y,coins:player.coins,level:player.level,questIdx,shards:player.shards})); }catch(e){}
}

/* ---------- rendering helpers ---------- */
function rr(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function ellipse(x,y,rx,ry,fill){ ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,6.29);
  if(fill){ctx.fillStyle=fill;ctx.fill();} }
function shadow(x,y,rx,ry,a){ ellipse(x,y,rx,ry,'rgba(20,30,20,'+(a||0.22)+')'); }
function text(str,x,y,size,color,align,weight){ ctx.font=(weight||600)+' '+size+'px Georgia, "Times New Roman", serif';
  ctx.textAlign=align||'left'; ctx.textBaseline='middle';
  ctx.fillStyle='rgba(10,16,26,0.55)'; ctx.fillText(str,x+1.5,y+1.5);
  ctx.fillStyle=color||'#fff'; ctx.fillText(str,x,y); }
function panel(x,y,w,h,alpha){ rr(x,y,w,h,14); ctx.fillStyle='rgba(16,24,40,'+(alpha||0.82)+')'; ctx.fill();
  ctx.strokeStyle='rgba(255,215,140,0.55)'; ctx.lineWidth=1.6; ctx.stroke(); }

function drawGround(ox,oy){
  const g=ctx.createLinearGradient(0,0,0,VH);
  g.addColorStop(0,'#8fbf62'); g.addColorStop(1,'#6da34e');
  ctx.fillStyle=g; ctx.fillRect(0,0,VW,VH);
  const blob=(cx,cy,rx,ry,c1,c2)=>{ const gr=ctx.createRadialGradient(cx-ox,cy-oy,60,cx-ox,cy-oy,Math.max(rx,ry));
    gr.addColorStop(0,c1); gr.addColorStop(1,c2); ctx.fillStyle=gr;
    ctx.beginPath(); ctx.ellipse(cx-ox,cy-oy,rx,ry,0,0,6.29); ctx.fill(); };
  blob(1650,760,1300,860,'#4e7d43','rgba(78,125,67,0)');
  blob(2350,1900,1150,900,'#a8c95e','rgba(168,201,94,0)');
  blob(4350,3050,1400,1050,'#eec987','rgba(232,196,118,0)');
  blob(4500,3200,900,650,'#f2d492','rgba(242,212,146,0)');
  blob(4300,620,1220,820,'#eef3f7','rgba(238,243,247,0)');
  blob(3350,2050,820,620,'#9cc46a','rgba(156,196,106,0)');
  /* dune ripples + snow drifts */
  ctx.strokeStyle='rgba(190,150,80,0.35)'; ctx.lineWidth=3;
  for(let i=0;i<26;i++){ const y=2450+i*52, x0=3450+hash2(i,3)*300;
    ctx.beginPath(); ctx.moveTo(x0-ox,y-oy);
    ctx.bezierCurveTo(x0+320-ox,y-34-oy,x0+640-ox,y+34-oy,x0+980-ox,y-10-oy); ctx.stroke(); }
  ctx.strokeStyle='rgba(255,255,255,0.8)';
  for(let i=0;i<18;i++){ const y=120+i*64, x0=3500+hash2(i,8)*400;
    ctx.beginPath(); ctx.moveTo(x0-ox,y-oy);
    ctx.bezierCurveTo(x0+260-ox,y-26-oy,x0+520-ox,y+26-oy,x0+760-ox,y-oy); ctx.stroke(); }
  /* fields near Goldmeadow */
  const fields=[[2050,2050,'#d9b84a'],[2450,2050,'#b5cf6a'],[2050,2450,'#c9a84c'],[2850,1750,'#a8c95e'],[1650,2550,'#e0c05a']];
  for(const f of fields){ ctx.save(); ctx.translate(f[0]-ox,f[1]-oy); ctx.rotate(0.06);
    ctx.fillStyle=f[2]; rr(-190,-120,380,240,18); ctx.fill();
    ctx.strokeStyle='rgba(120,90,40,0.35)'; ctx.lineWidth=2;
    for(let i=-5;i<6;i++){ ctx.beginPath(); ctx.moveTo(-180,i*22); ctx.lineTo(180,i*22); ctx.stroke(); }
    ctx.restore(); }
  /* coast sand + ocean */
  ctx.beginPath(); ctx.moveTo(-ox,-oy);
  for(let y=0;y<=WORLD_H;y+=90) ctx.lineTo(shoreX(y)+150-ox,y-oy);
  ctx.lineTo(-ox,WORLD_H-oy); ctx.closePath();
  const sg=ctx.createLinearGradient(0,0,900,0);
  sg.addColorStop(0,'#e8d29a'); sg.addColorStop(1,'#f2e2b2'); ctx.fillStyle=sg; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-ox,-oy);
  for(let y=0;y<=WORLD_H;y+=90) ctx.lineTo(shoreX(y)-30-ox,y-oy);
  ctx.lineTo(-ox,WORLD_H-oy); ctx.closePath();
  const og=ctx.createLinearGradient(0,0,820,0);
  og.addColorStop(0,'#155e7d'); og.addColorStop(0.7,'#1f87a8'); og.addColorStop(1,'#3fb3c4');
  ctx.fillStyle=og; ctx.fill();
  /* lake + river */
  const lg=ctx.createRadialGradient(LAKE.x-ox,LAKE.y-oy,80,LAKE.x-ox,LAKE.y-oy,LAKE.rx);
  lg.addColorStop(0,'#2f9db8'); lg.addColorStop(1,'#57c2cf');
  ctx.fillStyle=lg; ctx.beginPath(); ctx.ellipse(LAKE.x-ox,LAKE.y-oy,LAKE.rx,LAKE.ry,0,0,6.29); ctx.fill();
  ctx.strokeStyle='#e8d29a'; ctx.lineWidth=26; ctx.beginPath();
  ctx.ellipse(LAKE.x-ox,LAKE.y-oy,LAKE.rx+8,LAKE.ry+8,0,0,6.29); ctx.stroke();
  ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.strokeStyle='#3fa8bf'; ctx.lineWidth=92; ctx.beginPath();
  RIVER.forEach((p,i)=>i?ctx.lineTo(p[0]-ox,p[1]-oy):ctx.moveTo(p[0]-ox,p[1]-oy)); ctx.stroke();
  ctx.strokeStyle='#57c2cf'; ctx.lineWidth=64; ctx.beginPath();
  RIVER.forEach((p,i)=>i?ctx.lineTo(p[0]-ox,p[1]-oy):ctx.moveTo(p[0]-ox,p[1]-oy)); ctx.stroke();
  /* water sparkle + foam */
  ctx.strokeStyle='rgba(255,255,255,0.75)'; ctx.lineWidth=2.4;
  for(let y=60;y<WORLD_H;y+=64){ const sx=shoreX(y)-34+Math.sin(animT*1.4+y*0.02)*10;
    ctx.beginPath(); ctx.moveTo(sx-ox,y-oy); ctx.quadraticCurveTo(sx+16-ox,y+14-oy,sx+4-ox,y+30-oy); ctx.stroke(); }
  for(let i=0;i<130;i++){ const hx=hash2(i,21),hy=hash2(i,22);
    const x=hx*760, y=hy*WORLD_H, tw=0.4+0.6*Math.abs(Math.sin(animT*2+i));
    if(x<shoreX(y)-70){ ctx.strokeStyle='rgba(255,240,200,'+(0.35*tw)+')';
      ctx.beginPath(); ctx.moveTo(x-ox,y-oy); ctx.lineTo(x+22*tw-ox,y-oy); ctx.stroke(); } }
  for(let i=0;i<60;i++){ const a=hash2(i,31)*6.28, r=Math.sqrt(hash2(i,32));
    const x=LAKE.x+Math.cos(a)*LAKE.rx*r*0.92, y=LAKE.y+Math.sin(a)*LAKE.ry*r*0.92;
    ctx.strokeStyle='rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.moveTo(x-ox,y-oy); ctx.lineTo(x+18-ox,y-oy); ctx.stroke(); }
  /* ground texture speckles in view */
  const gx0=Math.floor(ox/72)*72, gy0=Math.floor(oy/72)*72;
  for(let gx=gx0;gx<ox+VW+72;gx+=72) for(let gy=gy0;gy<oy+VH+72;gy+=72){
    const h=hash2(gx,gy); if(h<0.35) continue;
    const x=gx+h*50-ox, y=gy+hash2(gy,gx)*50-oy, b=biomeAt(gx,gy);
    if(b==='water') continue;
    ctx.fillStyle=b==='snow'?'rgba(255,255,255,0.7)':b==='desert'?'rgba(190,150,80,0.4)':
      b==='forest'?'rgba(30,70,35,0.35)':'rgba(70,120,45,0.30)';
    ellipse(x,y,9+h*13,4+h*5,ctx.fillStyle);
  }
  /* roads */
  for(const road of ROADS){
    for(const pass of [[54,'#b99a68'],[42,'#d8bc85']]){
      ctx.strokeStyle=pass[1]; ctx.lineWidth=pass[0]; ctx.beginPath();
      road.forEach((p,i)=>i?ctx.lineTo(p[0]-ox,p[1]-oy):ctx.moveTo(p[0]-ox,p[1]-oy)); ctx.stroke(); }
    ctx.strokeStyle='rgba(255,246,220,0.65)'; ctx.lineWidth=3; ctx.setLineDash([16,20]);
    ctx.beginPath(); road.forEach((p,i)=>i?ctx.lineTo(p[0]-ox,p[1]-oy):ctx.moveTo(p[0]-ox,p[1]-oy));
    ctx.stroke(); ctx.setLineDash([]);
  }
  /* town plaza + docks */
  ellipse(1280-ox,2280-oy,330,250,'#e3cf9f'); ellipse(1280-ox,2280-oy,300,222,'#ecd9ac');
  ctx.strokeStyle='rgba(160,130,80,0.5)'; ctx.lineWidth=2;
  for(let r=60;r<300;r+=48){ ctx.beginPath(); ctx.ellipse(1280-ox,2280-oy,r,r*0.74,0,0,6.29); ctx.stroke(); }
  for(const d of DOCKS){ ctx.fillStyle='#8a6a44'; rr(d[0]-150-ox,d[1]-16-oy,230,32,6); ctx.fill();
    ctx.fillStyle='#a37f52'; for(let i=0;i<6;i++) ctx.fillRect(d[0]-142+i*38-ox,d[1]-14-oy,30,28); }
}
function drawBuilding(b,ox,oy){
  const x=b.x-ox,y=b.y-oy,w=b.w,h=b.h,wallH=54+b.seed*26;
  shadow(x+16,y+h/2+8,w*0.62,16,0.25);
  ctx.fillStyle=b.wall; rr(x-w/2,y-h/2+wallH*0.4,w,h,6); ctx.fill();
  ctx.fillStyle='rgba(0,0,0,0.13)'; ctx.fillRect(x-w/2,y+h/2-14,w,14);
  /* timber frame + door + lit windows */
  ctx.strokeStyle='rgba(110,80,50,0.55)'; ctx.lineWidth=4;
  ctx.strokeRect(x-w/2+3,y-h/2+wallH*0.4+3,w-6,h-6);
  ctx.beginPath(); ctx.moveTo(x,y-h/2+wallH*0.4); ctx.lineTo(x,y+h/2); ctx.stroke();
  ctx.fillStyle='#6b4a2c'; rr(x-13,y+h/2-42,26,42,9); ctx.fill();
  ctx.fillStyle='#ffd76a'; ellipse(x+7,y+h/2-21,2.6,2.6,'#ffd76a');
  for(const s of [-1,1]){ const wx=x+s*w*0.3, wy=y+6;
    ctx.fillStyle='#ffe9a8'; rr(wx-11,wy-13,22,26,4); ctx.fill();
    ctx.strokeStyle='#6b4a2c'; ctx.lineWidth=2.4; ctx.strokeRect(wx-11,wy-13,22,26);
    ctx.beginPath(); ctx.moveTo(wx,wy-13); ctx.lineTo(wx,wy+13); ctx.stroke(); }
  /* roof: two slopes + ridge + chimney */
  const ry=y-h/2+wallH*0.4;
  ctx.beginPath(); ctx.moveTo(x-w/2-14,ry+8); ctx.lineTo(x,ry-wallH); ctx.lineTo(x+w/2+14,ry+8); ctx.closePath();
  ctx.fillStyle=b.roof; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x,ry-wallH); ctx.lineTo(x+w/2+14,ry+8); ctx.lineTo(x,ry+8); ctx.closePath();
  ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,0.25)'; ctx.lineWidth=2;
  for(let i=1;i<4;i++){ ctx.beginPath();
    ctx.moveTo(x-w/2-14+(w/2+14)*i/4,ry+8-wallH*i/4); ctx.lineTo(x+w/2+14-(w/2+14)*i/4,ry+8-wallH*i/4); ctx.stroke(); }
  ctx.fillStyle='#8a8f96'; ctx.fillRect(x+w*0.26,ry-wallH*0.72,15,26);
  if(b.seed>0.45){ ctx.fillStyle='rgba(255,255,255,0.55)';
    for(let i=0;i<3;i++) ellipse(x+w*0.26+8+Math.sin(animT+i)*5,ry-wallH*0.72-12-i*15,7+i*4,5+i*3,'rgba(255,255,255,0.45)'); }
  /* hanging sign */
  ctx.fillStyle='rgba(16,24,40,0.78)'; const tw=ctx.measureText(b.label).width;
  rr(x-34,y+h/2+4,68,17,8); ctx.fill();
  text(b.label,x,y+h/2+13,11,'#ffe9a8','center',700);
}
function drawTree(t,ox,oy){
  const x=t.x-ox,y=t.y-oy,s=t.s;
  shadow(x+12*s,y+6,30*s,9*s,0.24);
  ctx.fillStyle='#6b4a2c'; ctx.fillRect(x-4*s,y-26*s,8*s,30*s);
  if(t.b==='snow'||t.b==='forest'){
    const cols=t.b==='snow'?['#2e5d4e','#37755f','#448a6e']:['#2f6b35','#3a7f3e','#4c9a4a'];
    for(let i=0;i<3;i++){ const w=(58-i*14)*s, ty=y-(24+i*30)*s;
      ctx.beginPath(); ctx.moveTo(x-w/2,ty); ctx.lineTo(x,ty-52*s); ctx.lineTo(x+w/2,ty); ctx.closePath();
      ctx.fillStyle=cols[i]; ctx.fill(); }
    if(t.b==='snow'){ ctx.fillStyle='rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.moveTo(x-13*s,y-112*s); ctx.lineTo(x,y-140*s); ctx.lineTo(x+13*s,y-112*s); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle='rgba(255,190,90,0.85)';
    for(let i=0;i<4;i++) ellipse(x+(hash2(t.x,i)-0.5)*40*s,y-(40+i*22)*s,2.4*s,2.4*s,'rgba(255,190,90,0.9)');
  } else {
    const cols=['#4c8a3e','#5da34a','#74bc58','#8fd06a'];
    for(let i=0;i<5;i++){ const a=i/5*6.28+t.seed*6, r=20*s;
      ellipse(x+Math.cos(a)*r,y-52*s+Math.sin(a)*r*0.6,(30-i*2.4)*s,(26-i*2)*s,cols[i%4]); }
    ellipse(x-10*s,y-74*s,20*s,15*s,'#9ad878');
    ctx.fillStyle='#e86a5c';
    for(let i=0;i<5;i++) ellipse(x+(hash2(t.y,i)-0.5)*58*s,y-(38+hash2(t.x,i)*44)*s,3.2*s,3.2*s,'#e86a5c');
  }
}
function drawLandmark(l,ox,oy){
  const x=l.x-ox,y=l.y-oy;
  shadow(x+20,y+14,64,15,0.26);
  ctx.save(); ctx.translate(x,y);
  if(l.icon==='lighthouse'){
    for(let i=0;i<5;i++){ ctx.fillStyle=i%2?'#e8e2d4':'#c94f38';
      const w=54-i*6; ctx.fillRect(-w/2,-i*44-44,w,44); }
    ctx.fillStyle='#2b3444'; ctx.fillRect(-24,-252,48,34);
    const glow=ctx.createRadialGradient(0,-235,4,0,-235,120);
    glow.addColorStop(0,'rgba(255,230,150,0.95)'); glow.addColorStop(1,'rgba(255,230,150,0)');
    ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(0,-235,120,0,6.29); ctx.fill();
    ellipse(0,-235,15,15,'#ffe9a8');
    ctx.beginPath(); ctx.moveTo(-30,-252); ctx.lineTo(0,-292); ctx.lineTo(30,-252); ctx.closePath();
    ctx.fillStyle='#2b3444'; ctx.fill();
    ctx.fillStyle='#5a4632'; rr(-11,-40,22,40,9); ctx.fill();
  } else if(l.icon==='windmill'){
    ctx.beginPath(); ctx.moveTo(-38,0); ctx.lineTo(-24,-150); ctx.lineTo(24,-150); ctx.lineTo(38,0); ctx.closePath();
    ctx.fillStyle='#f0e4c8'; ctx.fill(); ctx.strokeStyle='rgba(110,80,50,0.5)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-34,-150); ctx.lineTo(0,-196); ctx.lineTo(34,-150); ctx.closePath();
    ctx.fillStyle='#a83c34'; ctx.fill();
    ctx.save(); ctx.translate(0,-168); ctx.rotate(animT*0.5);
    for(let i=0;i<4;i++){ ctx.rotate(Math.PI/2);
      ctx.fillStyle='#f7ecd4'; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(13,-96); ctx.lineTo(-4,-96); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='#8a6a44'; ctx.stroke(); }
    ctx.restore(); ellipse(0,-168,9,9,'#6b4a2c');
    ctx.fillStyle='#6b4a2c'; rr(-12,-44,24,44,9); ctx.fill();
    ctx.fillStyle='#ffe9a8'; rr(-9,-108,18,22,4); ctx.fill();
  } else if(l.icon==='tree'){
    ctx.fillStyle='#5a3d24'; ctx.beginPath(); ctx.moveTo(-20,0); ctx.quadraticCurveTo(-12,-110,-30,-168);
    ctx.lineTo(30,-168); ctx.quadraticCurveTo(12,-110,20,0); ctx.closePath(); ctx.fill();
    for(let i=0;i<9;i++){ const a=i/9*6.28;
      ellipse(Math.cos(a)*86,-216+Math.sin(a)*44,72,54,['#3a7f3e','#4c9a4a','#5da34a','#74bc58'][i%4]); }
    ellipse(0,-262,86,58,'#6db356'); ellipse(-34,-292,46,32,'#8fd06a');
    ctx.fillStyle='#ffd76a';
    for(let i=0;i<16;i++) ellipse((hash2(i,5)-0.5)*210,-216+(hash2(i,6)-0.5)*130,3.4,3.4,'#ffd76a');
    ctx.strokeStyle='#8a6a44'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.moveTo(56,-168); ctx.lineTo(56,-96); ctx.stroke();
    ctx.fillStyle='#c94f38'; rr(34,-96,44,30,5); ctx.fill();
  } else if(l.icon==='stones'){
    for(let i=0;i<7;i++){ const a=i/7*6.28, sx=Math.cos(a)*104, sy=Math.sin(a)*58, h=58+hash2(i,2)*52;
      ctx.fillStyle='#9aa3ab'; rr(sx-17,sy-h,34,h,9); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,0.35)'; rr(sx-17,sy-h,12,h,9); ctx.fill();
      ctx.fillStyle='#7de0d8'; ellipse(sx,sy-h*0.55,3.4,6,'#7de0d8'); }
    ellipse(0,0,44,20,'rgba(125,224,216,0.28)');
  } else if(l.icon==='falls'){
    ctx.fillStyle='#8a8f96'; ctx.beginPath(); ctx.moveTo(-120,10); ctx.lineTo(-84,-168); ctx.lineTo(84,-168);
    ctx.lineTo(120,10); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#6f757d'; ctx.beginPath(); ctx.moveTo(0,-168); ctx.lineTo(84,-168); ctx.lineTo(120,10); ctx.lineTo(0,10); ctx.closePath(); ctx.fill();
    const wg=ctx.createLinearGradient(0,-168,0,10);
    wg.addColorStop(0,'rgba(190,240,250,0.95)'); wg.addColorStop(1,'rgba(90,190,215,0.9)');
    ctx.fillStyle=wg; rr(-30,-168,60,178,10); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.8)'; ctx.lineWidth=3;
    for(let i=-2;i<3;i++){ ctx.beginPath(); ctx.moveTo(i*12,-160);
      ctx.quadraticCurveTo(i*12+Math.sin(animT*3+i)*6,-80,i*13,4); ctx.stroke(); }
    ellipse(0,14,86,20,'rgba(255,255,255,0.75)');
    for(let i=0;i<7;i++) ellipse((hash2(i,9)-0.5)*130,-6-hash2(i,10)*26,10+hash2(i,11)*12,7,'rgba(255,255,255,0.5)');
  } else if(l.icon==='bridge'){
    ctx.fillStyle='#8a6a44'; rr(-150,-26,300,52,10); ctx.fill();
    ctx.fillStyle='#a37f52'; for(let i=0;i<9;i++) ctx.fillRect(-142+i*33,-22,26,44);
    ctx.strokeStyle='#6b4a2c'; ctx.lineWidth=6;
    ctx.beginPath(); ctx.moveTo(-150,-30); ctx.quadraticCurveTo(0,-58,150,-30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-150,30); ctx.quadraticCurveTo(0,58,150,30); ctx.stroke();
    for(const px of [-128,-64,0,64,128]){ ctx.strokeStyle='#5a4632'; ctx.lineWidth=4;
      ctx.beginPath(); ctx.moveTo(px,-44); ctx.lineTo(px,-74); ctx.stroke();
      const gl=ctx.createRadialGradient(px,-84,2,px,-84,30);
      gl.addColorStop(0,'rgba(255,215,120,0.95)'); gl.addColorStop(1,'rgba(255,215,120,0)');
      ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(px,-84,30,0,6.29); ctx.fill();
      ctx.fillStyle='#c94f38'; rr(px-9,-96,18,22,5); ctx.fill(); }
  } else if(l.icon==='dome'){
    ctx.fillStyle='#dfe7ef'; rr(-76,-92,152,92,8); ctx.fill();
    ctx.strokeStyle='rgba(90,110,140,0.6)'; ctx.lineWidth=3; ctx.strokeRect(-76,-92,152,92);
    ctx.beginPath(); ctx.arc(0,-92,76,Math.PI,0); ctx.closePath();
    const dg=ctx.createLinearGradient(-76,0,76,0);
    dg.addColorStop(0,'#5d7fa8'); dg.addColorStop(0.5,'#8fb0d4'); dg.addColorStop(1,'#4c6d99');
    ctx.fillStyle=dg; ctx.fill();
    ctx.save(); ctx.translate(18,-128); ctx.rotate(-0.7);
    ctx.fillStyle='#2b3444'; rr(-9,-86,18,86,7); ctx.fill();
    ctx.fillStyle='#ffd76a'; ctx.fillRect(-11,-92,22,10); ctx.restore();
    ctx.fillStyle='#ffe9a8'; for(let i=-2;i<3;i++) rr(i*30-9,-66,18,24,4),ctx.fill();
    ctx.fillStyle='#fff'; for(let i=0;i<10;i++) ellipse((hash2(i,4)-0.5)*190,-4,26,9,'rgba(255,255,255,0.9)');
  } else if(l.icon==='ruin'){
    for(let i=0;i<5;i++){ const px=-120+i*60, h=[120,168,92,150,108][i];
      ctx.fillStyle='#e0c491'; rr(px-17,-h,34,h,5); ctx.fill();
      ctx.fillStyle='rgba(150,115,60,0.45)'; ctx.fillRect(px+5,-h,12,h);
      ctx.fillStyle='#cdb07c'; ctx.fillRect(px-21,-h-12,42,14); }
    ctx.fillStyle='#d8bc85'; ctx.fillRect(-142,-182,284,20);
    ctx.fillStyle='#b8432f'; ctx.beginPath(); ctx.moveTo(-16,-182); ctx.lineTo(26,-206); ctx.lineTo(26,-182); ctx.closePath(); ctx.fill();
    ellipse(0,8,150,18,'rgba(160,120,60,0.3)');
  } else if(l.icon==='arch'){
    for(const s of [-1,1]){ ctx.save(); ctx.translate(s*66,0); ctx.rotate(s*0.16);
      const cg=ctx.createLinearGradient(0,-190,0,0);
      cg.addColorStop(0,'#bfeaff'); cg.addColorStop(1,'#5aa8d8');
      ctx.fillStyle=cg; ctx.beginPath(); ctx.moveTo(-24,0); ctx.lineTo(-8,-196); ctx.lineTo(16,-160); ctx.lineTo(24,0); ctx.closePath(); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(-8,-196); ctx.lineTo(2,-120); ctx.lineTo(-10,0); ctx.lineTo(-24,0); ctx.closePath(); ctx.fill();
      ctx.restore(); }
    const gl=ctx.createRadialGradient(0,-120,6,0,-120,110);
    gl.addColorStop(0,'rgba(160,225,255,0.55)'); gl.addColorStop(1,'rgba(160,225,255,0)');
    ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(0,-120,110,0,6.29); ctx.fill();
  } else if(l.icon==='ship'){
    ctx.save(); ctx.rotate(0.24);
    ctx.fillStyle='#7a5a38'; ctx.beginPath(); ctx.moveTo(-130,0); ctx.quadraticCurveTo(0,54,140,-16);
    ctx.lineTo(112,-52); ctx.lineTo(-104,-44); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='rgba(60,40,20,0.6)'; ctx.lineWidth=3;
    for(let i=0;i<4;i++){ ctx.beginPath(); ctx.moveTo(-118,-34+i*14); ctx.quadraticCurveTo(0,8+i*10,126,-40+i*12); ctx.stroke(); }
    ctx.strokeStyle='#5a4632'; ctx.lineWidth=7;
    ctx.beginPath(); ctx.moveTo(-16,-44); ctx.lineTo(-30,-196); ctx.stroke();
    ctx.fillStyle='rgba(247,236,212,0.92)'; ctx.beginPath();
    ctx.moveTo(-30,-196); ctx.quadraticCurveTo(58,-150,34,-76); ctx.lineTo(-24,-84); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#c94f38'; ctx.beginPath(); ctx.moveTo(-30,-196); ctx.lineTo(16,-184); ctx.lineTo(-28,-168); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if(l.icon==='statue'){
    ctx.fillStyle='#b9c0c7'; rr(-52,-26,104,26,5); ctx.fill(); rr(-38,-52,76,28,5); ctx.fill();
    const sg2=ctx.createLinearGradient(-30,0,30,0);
    sg2.addColorStop(0,'#aeb8c2'); sg2.addColorStop(0.5,'#d7dee6'); sg2.addColorStop(1,'#98a4b0');
    ctx.fillStyle=sg2; ctx.beginPath(); ctx.moveTo(-30,-52); ctx.quadraticCurveTo(-20,-150,-12,-196);
    ctx.lineTo(12,-196); ctx.quadraticCurveTo(22,-140,30,-52); ctx.closePath(); ctx.fill();
    ellipse(0,-214,17,19,'#d7dee6');
    ctx.fillStyle='#ffd76a'; ctx.beginPath();
    for(let i=0;i<5;i++){ const px=-16+i*8; ctx.moveTo(px,-228); ctx.lineTo(px+4,-246); ctx.lineTo(px+8,-228); }
    ctx.fill();
    ctx.strokeStyle='#c3ccd5'; ctx.lineWidth=11; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(10,-182); ctx.quadraticCurveTo(52,-168,72,-206); ctx.stroke();
    ellipse(76,-214,10,10,'#ffd76a');
    const gl=ctx.createRadialGradient(76,-214,2,76,-214,44);
    gl.addColorStop(0,'rgba(255,215,120,0.8)'); gl.addColorStop(1,'rgba(255,215,120,0)');
    ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(76,-214,44,0,6.29); ctx.fill();
  } else if(l.icon==='spring'){
    ellipse(0,0,118,52,'#9aa3ab'); ellipse(0,-4,102,42,'#57c2cf'); ellipse(0,-6,76,30,'#7fd4de');
    ctx.strokeStyle='rgba(255,255,255,0.75)'; ctx.lineWidth=3;
    for(let i=0;i<5;i++){ const sx=-56+i*28;
      ctx.beginPath(); ctx.moveTo(sx,-16);
      ctx.bezierCurveTo(sx-12,-52,sx+14,-76,sx+Math.sin(animT*2+i)*8,-108); ctx.stroke(); }
    for(let i=0;i<8;i++) ellipse((hash2(i,7)-0.5)*230,(hash2(i,8)-0.5)*70,20,12,'#8a8f96');
  } else if(l.icon==='ribs'){
    ctx.strokeStyle='#f2ead6'; ctx.lineCap='round';
    for(let i=0;i<6;i++){ const px=-130+i*52, h=150-Math.abs(i-2.5)*22;
      ctx.lineWidth=13-i*0.8; ctx.beginPath();
      ctx.moveTo(px,6); ctx.quadraticCurveTo(px+8,-h,px+58,-h*0.62); ctx.stroke(); }
    ctx.strokeStyle='#e6dbc2'; ctx.lineWidth=16;
    ctx.beginPath(); ctx.moveTo(-152,-52); ctx.quadraticCurveTo(0,-112,168,-40); ctx.stroke();
    ellipse(176,-26,30,20,'#f2ead6'); ellipse(196,-34,7,7,'#cbbfa2');
  } else if(l.icon==='market'){
    ellipse(0,6,120,34,'rgba(160,130,80,0.35)');
  }
  ctx.restore();
  if(discovered.has(l.id)||SHOT) text(l.name,clamp(x,100,VW-100),y+34,15,'#fff8e6','center',700);
}

function drawPerson(x,y,dir,color,skin,hair,walk,opts){
  opts=opts||{}; const bob=Math.abs(Math.sin(walk))*3, s=opts.scale||1;
  shadow(x,y+4,20*s,6*s,0.3);
  ctx.save(); ctx.translate(x,y-bob); ctx.scale(dir*s,s);
  const leg=Math.sin(walk)*9;
  ctx.strokeStyle='#3d4a63'; ctx.lineWidth=7; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(0,-22); ctx.lineTo(leg,-2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,-22); ctx.lineTo(-leg,-2); ctx.stroke();
  ctx.fillStyle='#5a4632'; ellipse(leg,-1,6,3.4,'#5a4632'); ellipse(-leg,-1,6,3.4,'#5a4632');
  /* cloak + tunic */
  ctx.fillStyle=opts.cloak||color; ctx.beginPath();
  ctx.moveTo(-11,-52); ctx.quadraticCurveTo(-19,-20,-13,-6); ctx.lineTo(2,-10); ctx.lineTo(4,-52); ctx.closePath(); ctx.fill();
  const tg=ctx.createLinearGradient(-12,0,14,0);
  tg.addColorStop(0,color); tg.addColorStop(1,'#ffffff55');
  ctx.fillStyle=color; rr(-12,-54,25,34,9); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.22)'; rr(2,-54,11,34,8); ctx.fill();
  ctx.fillStyle='#6b4a2c'; ctx.fillRect(-12,-28,25,6);
  ctx.fillStyle='#ffd76a'; ctx.fillRect(-3,-27,7,4.4);
  /* arms */
  ctx.strokeStyle=color; ctx.lineWidth=7;
  ctx.beginPath(); ctx.moveTo(-9,-48); ctx.lineTo(-15,-28+Math.sin(walk)*5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10,-48);
  const handX=opts.swing?26:16, handY=opts.swing?-52:-28-Math.sin(walk)*5;
  ctx.lineTo(handX,handY); ctx.stroke();
  ellipse(handX,handY,4.4,4.4,skin);
  if(opts.sword){ ctx.save(); ctx.translate(handX,handY); ctx.rotate(opts.swing?-1.5:-0.5);
    ctx.strokeStyle='#dfe7ef'; ctx.lineWidth=4.6; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(30,-6); ctx.stroke();
    ctx.strokeStyle='#8a6a44'; ctx.lineWidth=3.4; ctx.beginPath(); ctx.moveTo(-6,2); ctx.lineTo(2,-1); ctx.stroke();
    ctx.restore(); }
  if(opts.staff){ ctx.strokeStyle='#6b4a2c'; ctx.lineWidth=3.6;
    ctx.beginPath(); ctx.moveTo(17,-66); ctx.lineTo(19,-4); ctx.stroke();
    ellipse(17,-70,5,5,'#7de0d8'); }
  /* head + hair/hat */
  ellipse(1,-66,12.5,13.5,skin);
  ctx.fillStyle=hair; ctx.beginPath(); ctx.arc(0,-70,12.5,Math.PI*0.95,Math.PI*2.05); ctx.fill();
  ctx.fillRect(-12,-72,5,16);
  if(opts.hat){ ctx.fillStyle=opts.hat; ellipse(1,-76,19,5.4,opts.hat); rr(-10,-92,22,17,7); ctx.fill();
    ctx.fillStyle='#ffd76a'; ctx.fillRect(-10,-79,22,4); }
  ctx.fillStyle='#26303e'; ellipse(6,-65,1.9,2.4,'#26303e');
  ctx.strokeStyle='rgba(120,70,50,0.8)'; ctx.lineWidth=1.6;
  ctx.beginPath(); ctx.arc(6,-59,3.6,0.2,2.4); ctx.stroke();
  ellipse(10,-60,3.4,2.2,'rgba(240,140,120,0.55)');
  ctx.restore();
}
function drawCreature(c,ox,oy){
  if(c.hp<=0) return;
  const x=c.x-ox,y=c.y-oy,bob=c.moving?Math.abs(Math.sin(c.phase))*3:Math.sin(animT*2+c.seed*9)*1.2;
  shadow(x,y+4,24,7,0.26);
  ctx.save(); ctx.translate(x,y-bob); ctx.scale(c.dir,1);
  const leg=c.moving?Math.sin(c.phase)*8:0;
  const body=(col,rx,ry,cy)=>{ ellipse(0,cy,rx,ry,col);
    ctx.fillStyle='rgba(255,255,255,0.25)'; ellipse(-rx*0.3,cy-ry*0.4,rx*0.55,ry*0.45,'rgba(255,255,255,0.25)'); };
  const legs=(col,len)=>{ ctx.strokeStyle=col; ctx.lineWidth=5; ctx.lineCap='round';
    for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(s*13,-14); ctx.lineTo(s*13+leg*s,-1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s*13,-14); ctx.lineTo(s*13-leg*s,-1); ctx.stroke(); } };
  if(c.sp==='deer'){ legs('#9a6b42',16); body('#b07d4c',27,17,-30);
    ctx.fillStyle='#f2e2c8'; ellipse(2,-24,18,9,'#f2e2c8');
    ctx.strokeStyle='#b07d4c'; ctx.lineWidth=9; ctx.beginPath(); ctx.moveTo(20,-38); ctx.lineTo(32,-56); ctx.stroke();
    ellipse(37,-59,10,8,'#c08d58'); ellipse(45,-57,4,3.4,'#5a4632');
    ctx.strokeStyle='#e8dcc0'; ctx.lineWidth=3;
    for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(33,-66); ctx.quadraticCurveTo(28+s*6,-84,20+s*10,-90); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(29,-78); ctx.lineTo(20,-82); ctx.stroke(); }
    ctx.fillStyle='#fff'; for(let i=0;i<5;i++) ellipse(-14+i*8,-36+(i%2)*7,2.6,2.6,'#fff');
  } else if(c.sp==='fox'){ legs('#c96a2e',12); body('#e07f35',24,14,-24);
    ctx.fillStyle='#f7ecd4'; ellipse(4,-18,15,7,'#f7ecd4');
    ctx.beginPath(); ctx.moveTo(-22,-28); ctx.quadraticCurveTo(-46,-34,-48,-14);
    ctx.quadraticCurveTo(-34,-8,-20,-16); ctx.closePath(); ctx.fillStyle='#e07f35'; ctx.fill();
    ellipse(-46,-15,7,6,'#f7ecd4');
    ellipse(27,-32,10,8.4,'#e8913f');
    ctx.fillStyle='#c96a2e';
    ctx.beginPath(); ctx.moveTo(20,-38); ctx.lineTo(22,-50); ctx.lineTo(28,-39); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(28,-39); ctx.lineTo(33,-50); ctx.lineTo(35,-37); ctx.closePath(); ctx.fill();
    ellipse(36,-30,3.6,3,'#333');
  } else if(c.sp==='boar'||c.sp==='wolf'){
    const wolf=c.sp==='wolf';
    legs(wolf?'#5d6672':'#6e5540',14); body(wolf?'#7d8794':'#8a6b4e',29,18,-28);
    ctx.fillStyle=wolf?'#98a3ae':'#75593f';
    for(let i=0;i<7;i++){ ctx.beginPath(); ctx.moveTo(-22+i*7,-42);
      ctx.lineTo(-18+i*7,-54-hash2(i,c.seed*10)*8); ctx.lineTo(-13+i*7,-42); ctx.closePath(); ctx.fill(); }
    ellipse(31,-34,13,10.6,wolf?'#8b96a2':'#7d6046');
    ellipse(43,-30,7,5.4,wolf?'#6d7784':'#9a7a5c'); ellipse(49,-31,3,2.6,'#333');
    if(wolf){ ctx.fillStyle='#5d6672';
      ctx.beginPath(); ctx.moveTo(22,-42); ctx.lineTo(24,-56); ctx.lineTo(31,-43); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-28,-32); ctx.quadraticCurveTo(-48,-26,-46,-10);
      ctx.quadraticCurveTo(-34,-14,-26,-20); ctx.closePath(); ctx.fill(); }
    else { ctx.strokeStyle='#f2ead6'; ctx.lineWidth=3.4;
      ctx.beginPath(); ctx.moveTo(40,-24); ctx.quadraticCurveTo(50,-22,50,-32); ctx.stroke(); }
    ellipse(34,-37,2.6,3,'#c0392b');
    if(c.hp<(wolf?46:38)){ ctx.fillStyle='rgba(10,16,26,0.7)'; rr(-24,-72,48,7,3); ctx.fill();
      ctx.fillStyle='#e8574a'; rr(-22,-70,44*clamp(c.hp/(wolf?46:38),0,1),3.4,2); ctx.fill(); }
  } else if(c.sp==='crab'){
    ellipse(0,-12,22,13,'#e0643c'); ellipse(0,-17,15,8,'#ef8055');
    ctx.strokeStyle='#c94f2e'; ctx.lineWidth=4; ctx.lineCap='round';
    for(let i=0;i<3;i++) for(const s of [-1,1]){
      ctx.beginPath(); ctx.moveTo(s*16,-10+i*3); ctx.lineTo(s*30,-2+i*4+leg*0.4); ctx.stroke(); }
    for(const s of [-1,1]){ ellipse(s*28,-24,10,8,'#e0643c');
      ctx.fillStyle='#f2a184'; ctx.beginPath(); ctx.moveTo(s*28,-32); ctx.lineTo(s*38,-38); ctx.lineTo(s*34,-26); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle='#8a3a22'; ctx.lineWidth=2.6;
    for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(s*6,-22); ctx.lineTo(s*7,-32); ctx.stroke();
      ellipse(s*7,-34,3.4,3.4,'#333'); }
  } else if(c.sp==='goat'){ legs('#cfd4d8',14); body('#eef1f3',25,16,-29);
    ctx.fillStyle='#d8dee3'; for(let i=0;i<6;i++) ellipse(-18+i*7,-20,7,6,'#d8dee3');
    ellipse(29,-42,10,8.6,'#e6eaed'); ellipse(38,-39,4.6,3.6,'#b9c0c7');
    ctx.strokeStyle='#b8a888'; ctx.lineWidth=3.6;
    ctx.beginPath(); ctx.moveTo(24,-50); ctx.quadraticCurveTo(12,-62,10,-50); ctx.stroke();
    ctx.fillStyle='#cfd4d8'; ctx.beginPath(); ctx.moveTo(30,-34); ctx.lineTo(36,-20); ctx.lineTo(26,-24); ctx.closePath(); ctx.fill();
  } else if(c.sp==='turtle'){
    ellipse(0,-13,27,16,'#5d8a4e'); ellipse(0,-18,20,12,'#6fa35c');
    ctx.strokeStyle='rgba(40,80,40,0.55)'; ctx.lineWidth=2.4;
    for(let i=-1;i<2;i++){ ctx.beginPath(); ctx.ellipse(i*11,-18,9,10,0,0,6.29); ctx.stroke(); }
    ellipse(31,-14,8,6.6,'#7fae6a'); ellipse(34,-16,2,2,'#26303e');
    ctx.fillStyle='#7fae6a'; ellipse(-20,-4,9,4.4,'#7fae6a'); ellipse(18,-4,9,4.4,'#7fae6a');
  } else if(c.sp==='heron'){
    const flap=Math.sin(animT*7+c.seed*9)*16;
    ctx.strokeStyle='#d8dee3'; ctx.lineWidth=3.4;
    ctx.beginPath(); ctx.moveTo(0,-18); ctx.lineTo(-3,0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4,-18); ctx.lineTo(7,0); ctx.stroke();
    ellipse(0,-28,24,12,'#eef2f5');
    ctx.fillStyle='#b9c8d4'; ctx.beginPath(); ctx.moveTo(-4,-34);
    ctx.quadraticCurveTo(-34,-52-flap,-48,-30-flap); ctx.quadraticCurveTo(-24,-22,-2,-24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#eef2f5'; ctx.lineWidth=7; ctx.beginPath();
    ctx.moveTo(18,-34); ctx.quadraticCurveTo(34,-52,30,-66); ctx.stroke();
    ellipse(31,-68,7.6,6.4,'#f4f8fa');
    ctx.fillStyle='#e8a33c'; ctx.beginPath(); ctx.moveTo(37,-68); ctx.lineTo(58,-63); ctx.lineTo(37,-62); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#3a4a5a'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(28,-73); ctx.quadraticCurveTo(14,-80,4,-74); ctx.stroke();
  }
  ctx.restore();
}
function drawRide(r,ox,oy,ridden){
  const x=r.x-ox,y=r.y-oy;
  shadow(x,y+8,r.id==='buggy'?52:40,10,0.3);
  ctx.save(); ctx.translate(x,y); ctx.scale(r.dir,1);
  if(r.id==='horse'){
    const gallop=ridden?Math.sin(animT*11)*12:0;
    ctx.strokeStyle='#6e4525'; ctx.lineWidth=7; ctx.lineCap='round';
    for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(s*26,-30); ctx.lineTo(s*26+gallop*s,-2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s*26,-30); ctx.lineTo(s*26-gallop*s,-2); ctx.stroke(); }
    ellipse(0,-44,42,21,'#8a5a33'); ellipse(-8,-52,30,14,'#9c6a3e');
    ctx.strokeStyle='#8a5a33'; ctx.lineWidth=17; ctx.beginPath();
    ctx.moveTo(32,-52); ctx.quadraticCurveTo(52,-76,58,-88); ctx.stroke();
    ellipse(66,-90,16,10,'#9c6a3e'); ellipse(79,-86,6,4.6,'#6e4525');
    ctx.fillStyle='#4a3220'; ctx.beginPath(); ctx.moveTo(38,-66);
    ctx.quadraticCurveTo(48,-104,62,-104); ctx.quadraticCurveTo(52,-80,50,-60); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-40,-54); ctx.quadraticCurveTo(-62,-34,-56,-6);
    ctx.quadraticCurveTo(-44,-24,-34,-40); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#c94f38'; rr(-20,-72,40,17,6); ctx.fill();
    ctx.fillStyle='#ffd76a'; ctx.fillRect(-20,-58,40,4);
    ctx.fillStyle='#6b4a2c'; rr(-13,-80,26,11,5); ctx.fill();
    ellipse(62,-94,2.6,3,'#26303e');
    ctx.fillStyle='#6e4525';
    ctx.beginPath(); ctx.moveTo(54,-100); ctx.lineTo(57,-114); ctx.lineTo(63,-101); ctx.closePath(); ctx.fill();
  } else if(r.id==='skiff'){
    ctx.fillStyle='rgba(255,255,255,0.5)'; ellipse(0,12,66,12,'rgba(255,255,255,0.45)');
    ctx.fillStyle='#7a5a38'; ctx.beginPath(); ctx.moveTo(-62,-6);
    ctx.quadraticCurveTo(0,26,68,-14); ctx.lineTo(54,-30); ctx.lineTo(-50,-28); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#2e8b8b'; ctx.beginPath(); ctx.moveTo(-62,-6);
    ctx.quadraticCurveTo(0,26,68,-14); ctx.lineTo(62,-22); ctx.quadraticCurveTo(0,12,-54,-14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#5a4632'; ctx.lineWidth=6;
    ctx.beginPath(); ctx.moveTo(-4,-28); ctx.lineTo(-4,-118); ctx.stroke();
    ctx.fillStyle='#f7ecd4'; ctx.beginPath(); ctx.moveTo(0,-116);
    ctx.quadraticCurveTo(52,-84,40,-34); ctx.lineTo(0,-34); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#c94f38'; ctx.beginPath(); ctx.moveTo(-4,-118); ctx.lineTo(28,-108); ctx.lineTo(-4,-96); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#a37f52'; ctx.fillRect(-44,-32,26,10); ctx.fillRect(14,-32,24,10);
    ellipse(48,-40,9,9,'#d9a441'); ellipse(48,-40,5,5,'#f2dfba');
  } else {
    const bounce=ridden?Math.abs(Math.sin(animT*13))*3:0;
    ctx.translate(0,-bounce);
    for(const wx of [-38,38]){ ellipse(wx,-12,19,19,'#26303e'); ellipse(wx,-12,10,10,'#8a8f96');
      ellipse(wx,-12,4.4,4.4,'#ffd76a');
      ctx.strokeStyle='#5d6672'; ctx.lineWidth=3;
      for(let i=0;i<3;i++){ const a=animT*(ridden?9:0)+i*2.1;
        ctx.beginPath(); ctx.moveTo(wx,-12); ctx.lineTo(wx+Math.cos(a)*9,-12+Math.sin(a)*9); ctx.stroke(); } }
    const bg=ctx.createLinearGradient(0,-64,0,-16);
    bg.addColorStop(0,'#f0b84e'); bg.addColorStop(1,'#c98f35');
    ctx.fillStyle=bg; ctx.beginPath(); ctx.moveTo(-56,-22); ctx.quadraticCurveTo(-58,-48,-30,-52);
    ctx.lineTo(16,-56); ctx.quadraticCurveTo(54,-52,62,-30); ctx.lineTo(58,-20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#8a6a2a'; ctx.lineWidth=3; ctx.stroke();
    ctx.fillStyle='#3a4a5a'; rr(-24,-84,52,34,10); ctx.fill();
    ctx.fillStyle='rgba(190,230,245,0.9)'; rr(-18,-80,40,24,8); ctx.fill();
    ctx.strokeStyle='#26303e'; ctx.lineWidth=5;
    ctx.beginPath(); ctx.moveTo(-30,-52); ctx.lineTo(-24,-84); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30,-54); ctx.lineTo(28,-84); ctx.stroke();
    ellipse(60,-36,6,6,'#fff3c4'); ellipse(-56,-34,5,5,'#e8574a');
    ctx.fillStyle='#c94f38'; ctx.fillRect(-52,-30,104,6);
    ctx.strokeStyle='#26303e'; ctx.lineWidth=3.4;
    ctx.beginPath(); ctx.moveTo(-46,-56); ctx.lineTo(-46,-96); ctx.stroke();
    ctx.fillStyle='#2e8b8b'; ctx.beginPath(); ctx.moveTo(-46,-96); ctx.lineTo(-16,-88); ctx.lineTo(-46,-78); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if(!ridden) text(r.name,x,y-118,14,'#fff8e6','center',700);
}

function inView(x,y,ox,oy,m){ return x>ox-m&&x<ox+VW+m&&y>oy-m&&y<oy+VH+m; }
function drawWorld(){
  const ox=cam.x-VW/2, oy=cam.y-VH/2;
  drawGround(ox,oy);
  /* small nature under entities */
  for(const p of PLANTS){ if(!inView(p.x,p.y,ox,oy,40)) continue;
    const x=p.x-ox,y=p.y-oy;
    if(p.kind==='flower'){ ctx.strokeStyle='#4c8a3e'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y-9); ctx.stroke();
      const cols=['#e86a9b','#ffd76a','#c9a7ff','#fff','#ff9a5c'];
      for(let i=0;i<5;i++){ const a=i/5*6.28;
        ellipse(x+Math.cos(a)*4.4,y-12+Math.sin(a)*4.4,3.6,3.6,cols[Math.floor(p.seed*5)%5]); }
      ellipse(x,y-12,2.8,2.8,'#fff3c4');
    } else { ctx.strokeStyle=p.kind==='fern'?'#3a7f4a':'#6da34e'; ctx.lineWidth=2.2;
      for(let i=-2;i<3;i++){ ctx.beginPath(); ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+i*4,y-10,x+i*7,y-15-Math.abs(i)*-2); ctx.stroke(); } } }
  for(const r of REEDS){ if(!inView(r.x,r.y,ox,oy,40)) continue;
    const x=r.x-ox,y=r.y-oy; ctx.strokeStyle='#5d9a5e'; ctx.lineWidth=2.6;
    for(let i=-1;i<2;i++){ ctx.beginPath(); ctx.moveTo(x+i*6,y);
      ctx.quadraticCurveTo(x+i*8,y-22,x+i*10+Math.sin(animT*2+r.seed*9)*3,y-36); ctx.stroke();
      ellipse(x+i*10,y-38,3,7,'#8a6a44'); } }
  for(const h of herbs){ if(h.taken||!inView(h.x,h.y,ox,oy,50)) continue;
    const x=h.x-ox,y=h.y-oy+Math.sin(animT*3+h.x)*2;
    const gl=ctx.createRadialGradient(x,y-14,2,x,y-14,34);
    gl.addColorStop(0,'rgba(201,167,255,0.8)'); gl.addColorStop(1,'rgba(201,167,255,0)');
    ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(x,y-14,34,0,6.29); ctx.fill();
    for(let i=0;i<5;i++){ const a=i/5*6.28;
      ellipse(x+Math.cos(a)*7,y-14+Math.sin(a)*7,5.4,5.4,'#c9a7ff'); }
    ellipse(x,y-14,4,4,'#fff'); }
  for(const s of shards){ if(s.taken||!inView(s.x,s.y,ox,oy,60)) continue;
    const x=s.x-ox,y=s.y-oy-26+Math.sin(animT*2.6+s.x*0.01)*6;
    const gl=ctx.createRadialGradient(x,y,2,x,y,42);
    gl.addColorStop(0,'rgba(155,231,255,0.9)'); gl.addColorStop(1,'rgba(155,231,255,0)');
    ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(x,y,42,0,6.29); ctx.fill();
    ctx.save(); ctx.translate(x,y); ctx.rotate(animT*1.8);
    ctx.fillStyle='#bfeaff'; ctx.beginPath();
    ctx.moveTo(0,-17); ctx.lineTo(6,-5); ctx.lineTo(17,0); ctx.lineTo(6,5); ctx.lineTo(0,17);
    ctx.lineTo(-6,5); ctx.lineTo(-17,0); ctx.lineTo(-6,-5); ctx.closePath(); ctx.fill(); ctx.restore(); }
  /* y-sorted tall things + beings */
  const drawables=[];
  for(const t of TREES) if(inView(t.x,t.y,ox,oy,170)) drawables.push({y:t.y,f:()=>drawTree(t,ox,oy)});
  for(const b of BUILDINGS) if(inView(b.x,b.y,ox,oy,260)) drawables.push({y:b.y+b.h/2,f:()=>drawBuilding(b,ox,oy)});
  for(const l of LANDMARKS) if(l.icon!=='market'&&inView(l.x,l.y,ox,oy,420)) drawables.push({y:l.y,f:()=>drawLandmark(l,ox,oy)});
  for(const r of ROCKS) if(inView(r.x,r.y,ox,oy,90)) drawables.push({y:r.y,f:()=>{
    const x=r.x-ox,y=r.y-oy,s=r.s; shadow(x+8*s,y+4,26*s,8*s,0.24);
    ctx.fillStyle=r.b==='snow'?'#c8d2da':r.b==='desert'?'#c9a86a':'#969ea6';
    ctx.beginPath(); ctx.moveTo(x-26*s,y); ctx.lineTo(x-16*s,y-26*s); ctx.lineTo(x+4*s,y-36*s);
    ctx.lineTo(x+26*s,y-14*s); ctx.lineTo(x+28*s,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.moveTo(x-16*s,y-26*s); ctx.lineTo(x+4*s,y-36*s); ctx.lineTo(x+8*s,y-16*s);
    ctx.lineTo(x-8*s,y-12*s); ctx.closePath(); ctx.fill();
    if(r.b==='snow') ellipse(x-2*s,y-33*s,15*s,6*s,'#fff'); }});
  for(const c of CACTI) if(inView(c.x,c.y,ox,oy,90)) drawables.push({y:c.y,f:()=>{
    const x=c.x-ox,y=c.y-oy,s=c.s; shadow(x+9*s,y+4,20*s,7*s,0.24);
    ctx.fillStyle='#4c8a5e'; rr(x-9*s,y-64*s,18*s,64*s,9*s); ctx.fill();
    rr(x-26*s,y-44*s,12*s,26*s,6*s); ctx.fill(); rr(x+14*s,y-52*s,12*s,32*s,6*s); ctx.fill();
    ctx.fillRect(x-26*s,y-26*s,18*s,9*s); ctx.fillRect(x+8*s,y-28*s,18*s,9*s);
    ctx.fillStyle='rgba(255,255,255,0.3)'; rr(x-9*s,y-64*s,6*s,64*s,3*s); ctx.fill();
    ellipse(x,y-68*s,6*s,5*s,'#e86a9b'); }});
  for(const t of TENTS) if(inView(t.x,t.y,ox,oy,160)) drawables.push({y:t.y,f:()=>{
    const x=t.x-ox,y=t.y-oy; shadow(x+12,y+6,56,12,0.24);
    ctx.beginPath(); ctx.moveTo(x-58,y); ctx.lineTo(x,y-76); ctx.lineTo(x+58,y); ctx.closePath();
    ctx.fillStyle=['#d9a441','#2e8b8b','#c94f38'][Math.floor(t.seed*3)%3]; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x,y-76); ctx.lineTo(x+58,y); ctx.lineTo(x,y); ctx.closePath();
    ctx.fillStyle='rgba(0,0,0,0.16)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x-16,y); ctx.lineTo(x,y-44); ctx.lineTo(x+16,y); ctx.closePath();
    ctx.fillStyle='#3d2c1c'; ctx.fill();
    ctx.strokeStyle='#6b4a2c'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(x,y-76); ctx.lineTo(x,y-94); ctx.stroke();
    ctx.fillStyle='#ffd76a'; ctx.beginPath(); ctx.moveTo(x,y-94); ctx.lineTo(x+24,y-87); ctx.lineTo(x,y-79); ctx.closePath(); ctx.fill(); }});
  for(const s of STALLS) if(inView(s.x,s.y,ox,oy,180)) drawables.push({y:s.y+20,f:()=>{
    const x=s.x-ox,y=s.y-oy; shadow(x+10,y+26,58,11,0.24);
    ctx.fillStyle='#8a6a44'; rr(x-52,y-6,104,34,5); ctx.fill();
    const goods=['#e8574a','#ffd76a','#7de08a','#c9a7ff','#ff9a5c'];
    for(let i=0;i<6;i++) ellipse(x-38+i*15,y-12,8,7,goods[i%5]);
    for(const px of [-50,50]){ ctx.strokeStyle='#6b4a2c'; ctx.lineWidth=5;
      ctx.beginPath(); ctx.moveTo(x+px,y+24); ctx.lineTo(x+px,y-62); ctx.stroke(); }
    for(let i=0;i<6;i++){ ctx.fillStyle=i%2?'#f7ecd4':s.c;
      ctx.beginPath(); ctx.moveTo(x-62+i*21,y-58); ctx.lineTo(x-52+i*21,y-86);
      ctx.lineTo(x-31+i*21,y-86); ctx.lineTo(x-41+i*21,y-58); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle=s.c; for(let i=0;i<6;i++){ ctx.beginPath();
      ctx.arc(x-52+i*21,y-58,10.5,0,Math.PI); ctx.fill(); } }});
  for(const r of RIDES) if(inView(r.x,r.y,ox,oy,220))
    drawables.push({y:r.y+6,f:()=>drawRide(r,ox,oy,player.ride===r)});
  for(const n of npcs) if(inView(n.x,n.y,ox,oy,120)) drawables.push({y:n.y,f:()=>{
    drawPerson(n.x-ox,n.y-oy,n.dir,n.color,n.skin,n.hair,animT*5+n.seed*9,{});
    text(n.name,n.x-ox,n.y-oy-104,14,'#fff8e6','center',700);
    const q=QUESTS[questIdx];
    if(q&&q.kind==='talk'&&q.npc===n.name) text('!',n.x-ox,n.y-oy-128,24,'#ffd76a','center',800); }});
  for(const c of creatures) if(inView(c.x,c.y,ox,oy,140))
    drawables.push({y:c.y,f:()=>drawCreature(c,ox,oy)});
  drawables.push({y:player.y+8,f:()=>{
    const px=player.x-ox, py=player.y-oy-(player.ride?(player.ride.id==='horse'?64:player.ride.id==='buggy'?52:30):0);
    if(player.swing>0){ ctx.save(); ctx.translate(px,py-44);
      const a=player.face+(0.22-player.swing)*7-0.8;
      ctx.strokeStyle='rgba(220,240,255,0.85)'; ctx.lineWidth=7; ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(0,0,52,a-0.7,a+0.7); ctx.stroke(); ctx.restore(); }
    drawPerson(px,py,player.dir,'#2e7d8b','#f2c79b','#4a3220',
      (keys['a']||keys['d']||keys['w']||keys['s'])?player.walk:animT*1.6,
      {sword:!player.ride,swing:player.swing>0,hat:'#c94f38',cloak:'#245a66',scale:1.06});
    text('You',px,py-116,14,'#ffe9a8','center',800); }});
  drawables.sort((a,b)=>a.y-b.y).forEach(d=>d.f());
  /* quest route: dotted gold path toward objective */
  const tgt=questTarget();
  if(tgt){ ctx.strokeStyle='rgba(255,215,106,0.85)'; ctx.lineWidth=4; ctx.setLineDash([4,14]);
    ctx.lineCap='round'; ctx.beginPath();
    ctx.moveTo(player.x-ox,player.y-oy); ctx.lineTo(tgt.x-ox,tgt.y-oy); ctx.stroke(); ctx.setLineDash([]);
    const pulse=1+Math.sin(animT*4)*0.14;
    ctx.save(); ctx.translate(tgt.x-ox,tgt.y-oy-64*pulse); ctx.rotate(Math.PI/4);
    ctx.fillStyle='#ffd76a'; rr(-13,-13,26,26,5); ctx.fill();
    ctx.strokeStyle='#fff3c4'; ctx.lineWidth=2.4; ctx.stroke(); ctx.restore();
    text('!',tgt.x-ox,tgt.y-oy-64*pulse,20,'#7a5210','center',800); }
  /* birds */
  ctx.strokeStyle='rgba(38,48,62,0.75)'; ctx.lineWidth=2.6; ctx.lineCap='round';
  for(let i=0;i<9;i++){ const bx=((animT*36+i*317)%(VW+240))-120;
    const by=70+hash2(i,3)*170+Math.sin(animT*2+i)*9, flap=Math.sin(animT*9+i*2)*6;
    ctx.beginPath(); ctx.moveTo(bx-11,by+flap); ctx.quadraticCurveTo(bx-3,by-5,bx,by);
    ctx.quadraticCurveTo(bx+3,by-5,bx+11,by+flap); ctx.stroke(); }
  /* particles + floaters */
  for(const p of particles){ ctx.globalAlpha=1-p.t/p.life;
    ellipse(p.x-ox,p.y-oy,p.r,p.r,p.color); }
  ctx.globalAlpha=1;
  for(const f of floaters) text(f.text,f.x-ox,f.y-oy,19,f.color,'center',800);
  drawLighting(ox,oy);
}
function drawLighting(ox,oy){
  const day=Math.sin((timeOfDay-0.25)*Math.PI*2); /* 1 at noon, -1 at midnight */
  if(day<0.55){ const a=clamp((0.55-day)*0.62,0,0.62);
    ctx.fillStyle='rgba(18,24,58,'+a+')'; ctx.fillRect(0,0,VW,VH); }
  if(day>0.05&&day<0.75){ const a=(0.75-Math.abs(day-0.4))*0.20;
    const g=ctx.createLinearGradient(0,0,VW,VH);
    g.addColorStop(0,'rgba(255,150,70,'+a+')'); g.addColorStop(1,'rgba(255,90,90,'+(a*0.4)+')');
    ctx.fillStyle=g; ctx.fillRect(0,0,VW,VH); }
  if(day<0.1){ /* stars + fireflies */
    for(let i=0;i<70;i++){ const x=hash2(i,41)*VW,y=hash2(i,42)*300;
      ctx.globalAlpha=clamp(0.1-day,0,1)*(0.4+0.6*Math.abs(Math.sin(animT*2+i)));
      ellipse(x,y,1.7,1.7,'#fff'); }
    ctx.globalAlpha=1;
    for(let i=0;i<26;i++){ const x=(hash2(i,43)*VW+Math.sin(animT*0.7+i*2.4)*36+VW)%VW;
      const y=240+hash2(i,44)*430+Math.cos(animT*0.9+i)*22;
      const gl=ctx.createRadialGradient(x,y,1,x,y,10);
      gl.addColorStop(0,'rgba(255,240,160,0.95)'); gl.addColorStop(1,'rgba(255,240,160,0)');
      ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(x,y,10,0,6.29); ctx.fill(); } }
  if(weather==='rain'){ ctx.fillStyle='rgba(40,60,90,0.16)'; ctx.fillRect(0,0,VW,VH);
    ctx.strokeStyle='rgba(190,225,245,0.65)'; ctx.lineWidth=1.8;
    for(let i=0;i<110;i++){ const x=(hash2(i,51)*VW+animT*260)%VW, y=(hash2(i,52)*VH+animT*640)%VH;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-5,y+17); ctx.stroke(); } }
  const vg=ctx.createRadialGradient(VW/2,VH/2,VH*0.52,VW/2,VH/2,VH*0.98);
  vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(10,14,26,0.34)');
  ctx.fillStyle=vg; ctx.fillRect(0,0,VW,VH);
  if(player.hurt>0){ ctx.fillStyle='rgba(200,50,40,'+(player.hurt*0.22)+')'; ctx.fillRect(0,0,VW,VH); }
}

/* ---------- HUD, minimap, full map ---------- */
function bar(x,y,w,h,frac,c1,c2,label){
  rr(x,y,w,h,h/2); ctx.fillStyle='rgba(10,16,26,0.72)'; ctx.fill();
  const g=ctx.createLinearGradient(x,0,x+w,0); g.addColorStop(0,c1); g.addColorStop(1,c2);
  rr(x+2,y+2,Math.max(0,(w-4)*clamp(frac,0,1)),h-4,(h-4)/2); ctx.fillStyle=g; ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,0.35)'; ctx.lineWidth=1; rr(x,y,w,h,h/2); ctx.stroke();
  if(label) text(label,x+w/2,y+h/2+0.5,12.5,'#fff','center',800);
}
function mapPoint(x,y,mx,my,mw,mh){ return [mx+x/WORLD_W*mw, my+y/WORLD_H*mh]; }
function drawMapCanvas(mx,my,mw,mh,labels){
  const g=ctx.createLinearGradient(mx,my,mx,my+mh);
  g.addColorStop(0,'#7fb35a'); g.addColorStop(1,'#5d9448');
  ctx.fillStyle=g; rr(mx,my,mw,mh,16); ctx.fill();
  ctx.save(); rr(mx,my,mw,mh,16); ctx.clip();
  const blob=(cx,cy,rx,ry,col)=>{ const p=mapPoint(cx,cy,mx,my,mw,mh);
    ellipse(p[0],p[1],rx/WORLD_W*mw,ry/WORLD_H*mh,col); };
  blob(1650,760,1300,860,'rgba(78,125,67,0.85)'); blob(4350,3050,1250,950,'#e8c476');
  blob(4300,620,1120,760,'#eef3f7'); blob(2350,1900,1080,820,'rgba(168,201,94,0.75)');
  /* ocean */
  ctx.beginPath(); ctx.moveTo(mx,my);
  for(let y=0;y<=WORLD_H;y+=160){ const p=mapPoint(shoreX(y)-30,y,mx,my,mw,mh); ctx.lineTo(p[0],p[1]); }
  ctx.lineTo(mx,my+mh); ctx.closePath();
  const og=ctx.createLinearGradient(mx,0,mx+mw*0.24,0);
  og.addColorStop(0,'#155e7d'); og.addColorStop(1,'#3fb3c4'); ctx.fillStyle=og; ctx.fill();
  const lp=mapPoint(LAKE.x,LAKE.y,mx,my,mw,mh);
  ellipse(lp[0],lp[1],LAKE.rx/WORLD_W*mw,LAKE.ry/WORLD_H*mh,'#3fa8bf');
  ctx.strokeStyle='#3fa8bf'; ctx.lineWidth=Math.max(3,mw*0.014); ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.beginPath(); RIVER.forEach((p,i)=>{ const q=mapPoint(p[0],p[1],mx,my,mw,mh);
    i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]); }); ctx.stroke();
  /* roads */
  ctx.strokeStyle='rgba(216,188,133,0.95)'; ctx.lineWidth=Math.max(2.4,mw*0.008);
  for(const road of ROADS){ ctx.beginPath();
    road.forEach((p,i)=>{ const q=mapPoint(p[0],p[1],mx,my,mw,mh);
      i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]); }); ctx.stroke(); }
  /* route to quest */
  const tgt=questTarget(), pp=mapPoint(player.x,player.y,mx,my,mw,mh);
  if(tgt){ const tp=mapPoint(tgt.x,tgt.y,mx,my,mw,mh);
    ctx.strokeStyle='#ffd76a'; ctx.lineWidth=3.4; ctx.setLineDash([3,9]); ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(pp[0],pp[1]); ctx.lineTo(tp[0],tp[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(tp[0],tp[1]); ctx.rotate(Math.PI/4);
    ctx.fillStyle='#ffd76a'; rr(-8,-8,16,16,3); ctx.fill();
    ctx.strokeStyle='#fff3c4'; ctx.stroke(); ctx.restore(); }
  for(const r of RIDES){ const p=mapPoint(r.x,r.y,mx,my,mw,mh);
    ellipse(p[0],p[1],6,6,'#fff'); ellipse(p[0],p[1],3.6,3.6,'#2e8b8b'); }
  for(const l of LANDMARKS){ const p=mapPoint(l.x,l.y,mx,my,mw,mh);
    ctx.save(); ctx.translate(p[0],p[1]); ctx.rotate(Math.PI/4);
    ctx.fillStyle=discovered.has(l.id)?'#ffd76a':'rgba(255,255,255,0.55)';
    const s=labels?6:4.4; rr(-s,-s,s*2,s*2,2); ctx.fill();
    ctx.strokeStyle='rgba(90,60,10,0.8)'; ctx.lineWidth=1.2; ctx.stroke(); ctx.restore();
    if(labels){ const right=p[0]>mx+mw*0.76;
      text(l.name,p[0]+(right?-11:11),p[1]+(l.id==='eldertree'?20:l.id==='ruin'?20:0),13.5,'#fff8e6',right?'right':'left',700); } }
  if(labels) for(const b of BIOMES){ const p=mapPoint(b.x,b.y,mx,my,mw,mh);
    ctx.save(); ctx.translate(p[0],p[1]-26); ctx.rotate(-0.03);
    ctx.font='800 17px Georgia, serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.strokeStyle='rgba(255,248,230,0.85)'; ctx.lineWidth=4; ctx.strokeText(b.name.toUpperCase(),0,0);
    ctx.fillStyle='#33502e'; ctx.fillText(b.name.toUpperCase(),0,0); ctx.restore(); }
  /* player arrow */
  ctx.save(); ctx.translate(pp[0],pp[1]); ctx.rotate(player.face);
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(13,0); ctx.lineTo(-8,-8); ctx.lineTo(-4,0);
  ctx.lineTo(-8,8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#c94f38'; ctx.lineWidth=2; ctx.stroke(); ctx.restore();
  ctx.restore();
  rr(mx,my,mw,mh,16); ctx.strokeStyle='rgba(255,215,140,0.8)'; ctx.lineWidth=2.4; ctx.stroke();
}
function drawHUD(){
  /* compass */
  panel(VW/2-230,12,460,34,0.66);
  const dirs=['N','NE','E','SE','S','SW','W','NW'];
  for(let i=0;i<8;i++){ const a=i*Math.PI/4;
    let rel=((a-player.face)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
    if(rel>Math.PI)rel-=Math.PI*2;
    if(Math.abs(rel)<1.15) text(dirs[i],VW/2+rel*190,29,i%2?14:17,i===0?'#ff9a8a':'#fff8e6','center',800); }
  ctx.fillStyle='#ffd76a'; ctx.beginPath();
  ctx.moveTo(VW/2,44); ctx.lineTo(VW/2-6,34); ctx.lineTo(VW/2+6,34); ctx.closePath(); ctx.fill();
  /* player card */
  panel(16,14,318,118);
  const pg=ctx.createRadialGradient(58,58,6,58,58,40);
  pg.addColorStop(0,'#ffe9c9'); pg.addColorStop(1,'#e8b98a');
  ellipse(58,60,38,38,pg); ctx.strokeStyle='#ffd76a'; ctx.lineWidth=3;
  ctx.beginPath(); ctx.arc(58,60,38,0,6.29); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(58,60,36,0,6.29); ctx.clip();
  drawPerson(58,116,1,'#2e7d8b','#f2c79b','#4a3220',0,{hat:'#c94f38',cloak:'#245a66',scale:1.15});
  ctx.restore();
  ellipse(92,92,15,15,'#c94f38'); ctx.strokeStyle='#ffd76a'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(92,92,15,0,6.29); ctx.stroke();
  text(String(player.level),92,93,16,'#fff','center',800);
  text('Wren the Wanderer',110,34,19,'#fff8e6','left',800);
  text(biomeAt(player.x,player.y)==='water'?'On the water':
    (BIOMES.find(b=>b.id===biomeAt(player.x,player.y))||{}).name||'Aurelia Vale',110,56,13.5,'#cfe3f5','left',600);
  bar(110,68,206,17,player.hp/player.maxhp,'#e8574a','#ff9a7a',
    Math.ceil(player.hp)+' / '+player.maxhp+' HP');
  bar(110,90,206,13,player.stam/100,'#57b86a','#a8e063','');
  bar(110,108,206,11,player.xp/100,'#7d5ba6','#c9a7ff','');
  text('XP',320,114,11,'#c9a7ff','right',800);
  /* inventory strip */
  panel(16,VH-64,430,50,0.78);
  const items=[['coins',player.coins,'#ffd76a'],['shards',player.shards+'/30','#9be7ff'],
    ['herbs',player.herbs,'#c9a7ff'],['potions (Q)',player.potions,'#ff9ab0']];
  items.forEach((it,i)=>{ const x=44+i*106;
    if(i===0){ ellipse(x,VH-39,11,11,'#ffd76a'); ellipse(x,VH-39,7,7,'#f0b84e');
      text('c',x,VH-38,12,'#8a6a10','center',800); }
    else if(i===1){ ctx.save(); ctx.translate(x,VH-39); ctx.rotate(0.6);
      ctx.fillStyle='#9be7ff'; ctx.beginPath(); ctx.moveTo(0,-13); ctx.lineTo(5,-4); ctx.lineTo(13,0);
      ctx.lineTo(5,4); ctx.lineTo(0,13); ctx.lineTo(-5,4); ctx.lineTo(-13,0); ctx.lineTo(-5,-4);
      ctx.closePath(); ctx.fill(); ctx.restore(); }
    else if(i===2){ for(let j=0;j<5;j++){ const a=j/5*6.28;
      ellipse(x+Math.cos(a)*6,VH-39+Math.sin(a)*6,4.6,4.6,'#c9a7ff'); }
      ellipse(x,VH-39,3.4,3.4,'#fff'); }
    else { ctx.fillStyle='#c94f6b'; rr(x-8,VH-48,16,20,6); ctx.fill();
      ctx.fillStyle='#8a6a44'; ctx.fillRect(x-4,VH-54,8,7);
      ctx.fillStyle='rgba(255,255,255,0.5)'; ctx.fillRect(x-5,VH-45,4,12); }
    text(String(it[1]),x+18,VH-46,17,'#fff','left',800);
    text(it[0],x+18,VH-27,11.5,'#cfe3f5','left',600); });
  /* quest tracker */
  const q=QUESTS[questIdx];
  panel(VW-356,196,340,104);
  text('QUEST '+(questIdx+1)+' / '+QUESTS.length,VW-338,218,12.5,'#ffd76a','left',800);
  if(q){ text(q.title,VW-338,242,20,'#fff8e6','left',800);
    const tgt=questTarget(), d=Math.round(Math.hypot(tgt.x-player.x,tgt.y-player.y)/10);
    const words=q.text.split(' '); let line='',ly=266;
    ctx.font='600 14.5px Georgia, serif';
    for(const w of words){ if(ctx.measureText(line+w).width>250){ text(line,VW-338,ly,14.5,'#e8f0f8','left',600); ly+=19; line=''; }
      line+=w+' '; }
    text(line.trim(),VW-338,ly,14.5,'#e8f0f8','left',600);
    text(d+' m',VW-34,242,19,'#ffd76a','right',800);
    if(q.need) text(questCount+' / '+q.need,VW-34,266,15,'#9be7ff','right',800);
  } else text('The Vale is yours — free roam!',VW-338,244,18,'#fff8e6','left',800);
  /* minimap */
  panel(VW-196,12,180,180,0.55);
  drawMapCanvas(VW-188,20,164,164,false);
  panel(VW-146,168,80,20,0.85); text('M — map',VW-106,179,12,'#fff8e6','center',700);
  /* clock + weather */
  panel(VW-356,308,150,40,0.7);
  const hh=Math.floor(timeOfDay*24), mm=Math.floor((timeOfDay*24-hh)*60);
  ellipse(VW-330,328,9,9,hh>6&&hh<19?'#ffd76a':'#dfe7ef');
  text(String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')+'  '+(weather==='rain'?'Rain':'Clear'),
    VW-314,329,15,'#fff8e6','left',700);
  /* controls */
  panel(VW-452,VH-64,436,50,0.72);
  text(player.ride?'WASD ride · Shift boost · E dismount · M map':
    'WASD move · Shift sprint · E talk/ride · F/click sword · M map',
    VW-234,VH-39,14.5,'#e8f0f8','center',600);
  /* interact prompt */
  if(!player.ride&&!dialogue){ const npc=nearest(npcs,85), ride=nearest(RIDES,95);
    const label=ride?'E — ride '+ride.name:npc?'E — talk to '+npc.name:null;
    if(label){ panel(VW/2-150,VH-128,300,40,0.85);
      text(label,VW/2,VH-108,16,'#ffe9a8','center',700); } }
  if(toastT>0&&toast){ ctx.globalAlpha=clamp(toastT,0,1);
    panel(VW/2-260,60,520,44,0.88); text(toast,VW/2,83,18,'#ffe9a8','center',700);
    ctx.globalAlpha=1; }
  if(dialogue){ panel(VW/2-430,VH-196,860,118,0.92);
    ellipse(VW/2-372,VH-137,34,34,'#e8b98a');
    ctx.save(); ctx.beginPath(); ctx.arc(VW/2-372,VH-137,32,0,6.29); ctx.clip();
    const spk=npcs.find(n=>dialogue.title.startsWith(n.name));
    drawPerson(VW/2-372,VH-84,1,spk?spk.color:'#c94f38',spk?spk.skin:'#f2c79b',spk?spk.hair:'#4a3220',0,{scale:1.05}); ctx.restore();
    text(dialogue.title,VW/2-320,VH-168,20,'#ffd76a','left',800);
    const words=dialogue.body.split(' '); let line='',ly=VH-138;
    ctx.font='600 17px Georgia, serif';
    for(const w of words){ if(ctx.measureText(line+w).width>700){ text(line,VW/2-320,ly,17,'#f2f6fb','left',600); ly+=24; line=''; }
      line+=w+' '; }
    text(line.trim(),VW/2-320,ly,17,'#f2f6fb','left',600);
    text('Enter / click to continue',VW/2+404,VH-94,12.5,'#9fb6cc','right',600); }
}
function drawFullMap(){
  ctx.fillStyle='rgba(10,16,30,0.72)'; ctx.fillRect(0,0,VW,VH);
  panel(46,30,VW-92,VH-60,0.94);
  text('AURELIA VALE',VW/2,66,34,'#ffe9a8','center',800);
  text('6 biomes · 14 landmarks · 3 rides · follow the gold route',VW/2,94,16,'#cfe3f5','center',600);
  drawMapCanvas(76,116,VW-152,VH-216,true);
  const q=QUESTS[questIdx];
  if(q){ const tgt=questTarget(), d=Math.round(Math.hypot(tgt.x-player.x,tgt.y-player.y)/10);
    text('Quest: '+q.title+' — '+q.text+'  ('+d+' m)',VW/2,VH-66,17,'#ffd76a','center',700); }
  text('M / Esc / click to return to the Vale',VW/2,VH-40,14,'#9fb6cc','center',600);
}
function drawTitle(){
  drawWorld();
  const g=ctx.createLinearGradient(0,0,0,VH);
  g.addColorStop(0,'rgba(14,20,40,0.30)'); g.addColorStop(0.55,'rgba(14,20,40,0.08)');
  g.addColorStop(1,'rgba(14,20,40,0.62)');
  ctx.fillStyle=g; ctx.fillRect(0,0,VW,VH);
  text('AURELIA VALE',VW/2,150,84,'#fff3d6','center',800);
  text('— an open-world adventure —',VW/2,204,24,'#ffe9a8','center',600);
  panel(VW/2-430,238,860,86,0.78);
  text('6 biomes · 14 landmarks · 8 quests · 3 rides · 18 villagers · 8 species · 30 star shards',
    VW/2,268,19,'#fff8e6','center',700);
  text('Sail the coast, ride the dunes, light the lighthouse, befriend the Vale.',
    VW/2,298,16.5,'#cfe3f5','center',600);
  const pulse=1+Math.sin(animT*3)*0.03;
  ctx.save(); ctx.translate(VW/2,600); ctx.scale(pulse,pulse);
  panel(-190,-30,380,60,0.92);
  text('Press Enter or click to play',0,1,21,'#ffe9a8','center',800);
  ctx.restore();
  text('WASD move · Shift sprint · E talk & ride · F sword · M map · Q potion · N sound',
    VW/2,662,15,'#e8f0f8','center',600);
}

/* ---------- deterministic screenshot states (?shot=cover|map|buggy|combat&seed=1) ---------- */
function setupShot(name){
  mode='play'; animT=12.34; weather='clear';
  player.level=6; player.hp=86; player.maxhp=112; player.stam=78; player.xp=64;
  player.coins=342; player.shards=9; player.herbs=4; player.potions=3;
  LANDMARKS.forEach(l=>discovered.add(l.id));
  shards.forEach((s,i)=>{ if(i<9)s.taken=true; });
  if(name==='cover'){
    player.x=1280; player.y=2500; player.face=-0.7; player.dir=1;
    cam={x:1170,y:2300}; timeOfDay=0.715; questIdx=3; questCount=0;
    RIDES[0].x=1040; RIDES[0].y=2580; RIDES[1].x=705; RIDES[1].y=2310;
    showToast('Golden hour over Sunharbor — the lighthouse waits');
    burst(1280,2450,'#ffd76a',14,70);
  } else if(name==='map'){
    player.x=1280; player.y=2400; player.face=0.4; cam={x:1280,y:2280};
    timeOfDay=0.55; questIdx=4; mapOpen=true;
  } else if(name==='buggy'){
    const buggy=RIDES[2]; buggy.x=4400; buggy.y=3120; buggy.dir=1;
    player.x=4400; player.y=3120; player.face=0.12; player.dir=1; player.ride=buggy;
    cam={x:4380,y:3030}; timeOfDay=0.63; questIdx=6;
    showToast('Solstice Run — east to the Skywhale Ribs');
    for(let i=0;i<18;i++) particles.push({x:4400-i*15-rng()*26,y:3146+rng()*18,
      vx:-60,vy:-20,life:1.4,t:rng()*0.9,color:'#e8d9b0',r:3+rng()*5});
  } else if(name==='combat'){
    player.x=1960; player.y=760; player.face=0.25; player.dir=1; player.swing=0.14;
    cam={x:2020,y:800}; timeOfDay=0.79; questIdx=2; questCount=1;
    let placed=0;
    for(const c of creatures) if(c.sp==='boar'&&placed<3){
      c.x=player.x+120+placed*86; c.y=player.y-30+placed*58; c.dir=-1; c.hp=38-placed*11; placed++; }
    const rook=npcs.find(n=>n.name==='Rook'); rook.x=player.x-150; rook.y=player.y+66;
    rook.hx=rook.x; rook.hy=rook.y;
    floater(player.x+150,player.y-96,'-21','#ffb347');
    floater(player.x+238,player.y-40,'-16','#ffb347');
    burst(player.x+120,player.y-30,'#ff8a5c',16,110);
    say('Rook — Ranger','Boars in the pines, Wren! Drive them from the Whisper Stones — I have your back.');
  }
  toastT=3.4;
}
/* ---------- boot + main loop ---------- */
if(SHOT) setupShot(SHOT);
else{
  try{ const save=JSON.parse(localStorage.getItem('aurelia-vale-save')||'null');
    if(save&&save.x){ player.x=save.x; player.y=save.y; player.coins=save.coins||124;
      player.level=save.level||3; questIdx=Math.min(save.questIdx||0,QUESTS.length);
      player.shards=save.shards||0; cam={x:player.x,y:player.y}; } }catch(e){}
  cam={x:1170,y:2240}; timeOfDay=0.715;
}
let last=performance.now();
function frame(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  if(!SHOT){
    if(mode==='play'&&!mapOpen) update(dt);
    else { animT+=dt; if(toastT>0)toastT-=dt;
      for(const n of npcs){ n.phase+=dt*0.5;
        n.x=n.hx+Math.sin(n.phase+n.seed*9)*46; n.y=n.hy+Math.cos(n.phase*0.8+n.seed*7)*26; } }
  }
  ctx.clearRect(0,0,VW,VH);
  if(mode==='title') drawTitle();
  else { drawWorld(); if(mapOpen) drawFullMap(); else drawHUD(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
