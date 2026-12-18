(() => {
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const TILE = 32, COLS = 30, ROWS = 20;
const W = canvas.width, H = canvas.height;
const $ = id => document.getElementById(id);
const keys = new Set();
const COLORS = {
  floor:"#393449", floorAlt:"#40394e", wall:"#211d2d", wallTop:"#51445b",
  shadow:"#171321", hero:"#72d6b2", bone:"#ded7c8", gold:"#f5c45d"
};

let state, lastTime = 0, soundOn = true, audioCtx = null;

function newState(){
  return {
    running:false, paused:false, gameOver:false, floor:1, gold:0, roomsVisited:0,
    maxHp:100, hp:100, attack:20, armor:0, speed:145, attackCooldown:0,
    invuln:0, map:[], rooms:[], currentRoom:0, player:{x:0,y:0,face:{x:1,y:0}},
    enemies:[], chests:[], stairs:null, particles:[], lastMove:0,
    upgrades:[], totalKills:0
  };
}
state = newState();

function sound(freq=440,duration=.07,type="square"){
  if(!soundOn) return;
  try{
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o=audioCtx.createOscillator(), g=audioCtx.createGain();
    o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.045,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
    o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);
  }catch(_){}
}
function log(message){
  const el=$("log"), p=document.createElement("p");
  p.textContent="› "+message;el.prepend(p);
  while(el.children.length>8) el.lastChild.remove();
}
function rand(min,max){return Math.floor(Math.random()*(max-min+1))+min}
function choice(arr){return arr[rand(0,arr.length-1)]}
function key(x,y){return `${x},${y}`}
function inside(x,y){return x>=0&&y>=0&&x<COLS&&y<ROWS}
function tileAt(x,y){return inside(x,y)&&state.map[y]?state.map[y][x]??1:1}
function walkable(x,y){return tileAt(Math.floor(x),Math.floor(y))===0}

function generateFloor(){
  state.map=Array.from({length:ROWS},()=>Array(COLS).fill(1));
  state.rooms=[];state.enemies=[];state.chests=[];state.particles=[];
  const count=Math.min(5+Math.floor(state.floor/2),9);
  for(let i=0;i<count;i++){
    let room=null, tries=0;
    while(!room&&tries++<100){
      const w=rand(5,9),h=rand(4,7),x=rand(1,COLS-w-2),y=rand(1,ROWS-h-2);
      const overlaps=state.rooms.some(r=>x<r.x+r.w+2&&x+w+2>r.x&&y<r.y+r.h+2&&y+h+2>r.y);
      if(!overlaps)room={x,y,w,h,cx:Math.floor(x+w/2),cy:Math.floor(y+h/2)};
    }
    if(!room) continue;
    state.rooms.push(room);
    for(let y=room.y;y<room.y+room.h;y++)for(let x=room.x;x<room.x+room.w;x++)state.map[y][x]=0;
  }
  if(!state.rooms.length){state.rooms=[{x:2,y:2,w:8,h:6,cx:6,cy:5}];}
  // Connect rooms with simple L-shaped corridors.
  for(let i=1;i<state.rooms.length;i++){
    const a=state.rooms[i-1],b=state.rooms[i];
    if(Math.random()<.5){carveH(a.cx,b.cx,a.cy);carveV(a.cy,b.cy,b.cx);}
    else{carveV(a.cy,b.cy,a.cx);carveH(a.cx,b.cx,b.cy);}
  }
  const start=state.rooms[0], end=state.rooms[state.rooms.length-1];
  state.player.x=start.cx+.5;state.player.y=start.cy+.5;
  state.stairs={x:end.cx+.5,y:end.cy+.5,used:false};
  state.roomsVisited=1;
  // Chests and enemies spawn away from the starting room.
  state.rooms.slice(1).forEach((r,idx)=>{
    if(Math.random()<.78) state.chests.push({x:r.cx+.5,y:r.cy+.5,opened:false});
    const n=rand(1,2+Math.floor(state.floor/2));
    for(let j=0;j<n;j++){
      const x=rand(r.x,r.x+r.w-1)+.5,y=rand(r.y,r.y+r.h-1)+.5;
      if(Math.hypot(x-state.player.x,y-state.player.y)>5)
        state.enemies.push(makeSkeleton(x,y));
    }
  });
  // Guarantee a chest and exit aren't on the same tile.
  if(!state.chests.length&&state.rooms.length>1){const r=state.rooms[1];state.chests.push({x:r.x+1.5,y:r.y+1.5,opened:false});}
}
function carveH(a,b,y){for(let x=Math.min(a,b);x<=Math.max(a,b);x++)state.map[y][x]=0;}
function carveV(a,b,x){for(let y=Math.min(a,b);y<=Math.max(a,b);y++)state.map[y][x]=0;}
function makeSkeleton(x,y){
  const hp=35+state.floor*9;
  return {x,y,hp,maxHp:hp,damage:7+state.floor*2,speed:35+Math.min(25,state.floor*2),hit:0,attackTimer:0,phase:Math.random()*6.28};
}
function startGame(){
  state=newState();state.running=true;generateFloor();
  $("overlay").classList.add("hidden");log("You enter Floor 1. Find the stairs!");
  updateHud();sound(520,.12);
}
function nextFloor(){
  state.floor++;state.hp=Math.min(state.maxHp,state.hp+Math.ceil(state.maxHp*.18));
  generateFloor();log(`You descend to Floor ${state.floor}. The skeletons grow stronger.`);
  updateHud();sound(620,.14,"triangle");
}
function showOverlay(title,subtitle,buttonText,action){
  const overlay=$("overlay");overlay.classList.remove("hidden");
  overlay.innerHTML=`<div class="panel"><p class="eyebrow">DUNGEON ESCAPE</p><h2>${title}<br><span>${subtitle}</span></h2><p id="overlayCopy"></p><div id="upgradeChoices"></div><button id="overlayAction" class="primary-btn">${buttonText}</button></div>`;
  $("overlayAction").onclick=action;
}
function chooseUpgrade(){
  state.running=false;
  const upgrades=[
    {name:"HEART OF STONE",desc:"+30 maximum HP and restore 30 HP",apply:()=>{state.maxHp+=30;state.hp=Math.min(state.maxHp,state.hp+30);}},
    {name:"SHARPENED EDGE",desc:"+8 attack damage",apply:()=>state.attack+=8},
    {name:"IRON SKIN",desc:"+2 armor (reduces incoming damage)",apply:()=>state.armor+=2},
    {name:"SWIFT BOOTS",desc:"+18% movement speed",apply:()=>state.speed*=1.18}
  ];
  const picks=[...upgrades].sort(()=>Math.random()-.5).slice(0,3);
  const overlay=$("overlay");overlay.classList.remove("hidden");
  overlay.innerHTML=`<div class="panel"><p class="eyebrow">FLOOR ${state.floor} CLEARED</p><h2>CHOOSE AN <span>UPGRADE</span></h2><p>Your strength grows. Pick one reward before descending.</p><div class="upgrade-list">${picks.map((u,i)=>`<button class="upgrade-choice" data-i="${i}"><b>${u.name}</b><small>${u.desc}</small></button>`).join("")}</div></div>`;
  overlay.querySelectorAll(".upgrade-choice").forEach(btn=>btn.onclick=()=>{
    picks[Number(btn.dataset.i)].apply();log("Upgrade acquired: "+picks[Number(btn.dataset.i)].name);
    nextFloor();overlay.classList.add("hidden");state.running=true;
  });
}
function gameOver(){
  state.running=false;state.gameOver=true;sound(110,.5,"sawtooth");
  showOverlay("THE DUNGEON","CLAIMS ANOTHER HERO","TRY AGAIN",startGame);
  $("overlayCopy").textContent=`You reached Floor ${state.floor}, defeated ${state.totalKills} skeletons, and collected ${state.gold} gold.`;
}
function attack(){
  if(!state.running||state.attackCooldown>0)return;
  state.attackCooldown=.38;sound(210,.08,"sawtooth");
  const p=state.player, f=p.face;
  let hit=false;
  state.enemies.forEach(e=>{
    const dx=e.x-p.x,dy=e.y-p.y,dist=Math.hypot(dx,dy);
    const dot=dist?((dx*f.x+dy*f.y)/dist):1;
    if(dist<1.55&&dot>-.15){e.hp-=state.attack; e.hit=.18;hit=true;
      for(let i=0;i<5;i++)state.particles.push({x:e.x,y:e.y,vx:(Math.random()-.5)*2,vy:(Math.random()-.5)*2,life:.3,color:"#f4d17a"});
      if(e.hp<=0){state.gold+=rand(2,6);state.totalKills++;log("Skeleton defeated. Gold collected.");}
    }
  });
  state.enemies=state.enemies.filter(e=>e.hp>0);
  if(!hit) sound(130,.04);
  updateHud();
}
function interact(){
  if(!state.running)return;
  const p=state.player;
  const chest=state.chests.find(c=>!c.opened&&Math.hypot(c.x-p.x,c.y-p.y)<1.35);
  if(chest){chest.opened=true;const amount=rand(12,28)+state.floor*3;state.gold+=amount;
    if(Math.random()<.35){state.hp=Math.min(state.maxHp,state.hp+15);log(`Chest opened: ${amount} gold and a healing potion!`);}
    else log(`Chest opened: ${amount} gold!`);
    sound(740,.12,"triangle");updateHud();return;
  }
  if(Math.hypot(state.stairs.x-p.x,state.stairs.y-p.y)<1.5){
    if(state.enemies.length){log("The stairs are sealed while skeletons remain!");return;}
    chooseUpgrade();return;
  }
  log("Nothing nearby to interact with.");
}
function movePlayer(dt){
  let dx=0,dy=0;
  if(keys.has("ArrowLeft")||keys.has("a"))dx--;
  if(keys.has("ArrowRight")||keys.has("d"))dx++;
  if(keys.has("ArrowUp")||keys.has("w"))dy--;
  if(keys.has("ArrowDown")||keys.has("s"))dy++;
  if(!dx&&!dy)return;
  const len=Math.hypot(dx,dy);dx/=len;dy/=len;
  state.player.face={x:dx,y:dy};
  const step=state.speed*dt/32, p=state.player;
  const nx=p.x+dx*step,ny=p.y+dy*step;
  if(walkable(nx,p.y))p.x=nx;
  if(walkable(p.x,ny))p.y=ny;
}
function updateEnemies(dt){
  const p=state.player;
  for(const e of state.enemies){
    e.hit=Math.max(0,e.hit-dt);e.attackTimer-=dt;
    const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy);
    if(d<8&&d>.55){
      const vx=dx/d*e.speed*dt/32,vy=dy/d*e.speed*dt/32;
      if(walkable(e.x+vx,e.y))e.x+=vx;
      if(walkable(e.x,e.y+vy))e.y+=vy;
    }
    if(d<.8&&e.attackTimer<=0&&state.invuln<=0){
      const damage=Math.max(1,e.damage-state.armor);
      state.hp-=damage;state.invuln=.65;e.attackTimer=.9;
      log(`A skeleton hits you for ${damage} damage.`);sound(90,.13,"square");
      if(state.hp<=0){state.hp=0;updateHud();gameOver();return;}
    }
  }
}
function updateHud(){
  $("floorLabel").textContent=`FLOOR ${state.floor}`;
  $("healthText").textContent=`${Math.ceil(state.hp)} / ${state.maxHp}`;
  $("healthFill").style.width=`${Math.max(0,state.hp/state.maxHp*100)}%`;
  $("attackStat").textContent=state.attack;$("armorStat").textContent=state.armor;
  $("goldStat").textContent=state.gold;$("roomStat").textContent=state.roomsVisited;
  $("objective").textContent=state.enemies.length?`Defeat ${state.enemies.length} skeleton${state.enemies.length===1?"":"s"} to unlock the stairs.`:"All clear! Find the golden stairs and press E.";
}
function update(dt){
  if(!state.running||state.paused)return;
  state.attackCooldown=Math.max(0,state.attackCooldown-dt);
  state.invuln=Math.max(0,state.invuln-dt);
  movePlayer(dt);updateEnemies(dt);
  state.particles=state.particles.filter(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;return p.life>0;});
  updateHud();
}
function drawTile(x,y,t){
  const px=x*TILE,py=y*TILE;
  if(t===1){
    ctx.fillStyle=COLORS.wall;ctx.fillRect(px,py,TILE,TILE);
    ctx.fillStyle=COLORS.wallTop;ctx.fillRect(px,py,TILE,4);
    ctx.fillStyle="#30293a";ctx.fillRect(px+2,py+7,TILE-4,2);
  }else{
    ctx.fillStyle=((x+y)%2?COLORS.floor:COLORS.floorAlt);ctx.fillRect(px,py,TILE,TILE);
    ctx.fillStyle="#51465a";ctx.fillRect(px+5,py+6,3,3);
    if((x*7+y*11)%17===0){ctx.fillStyle="#2d2838";ctx.fillRect(px+20,py+21,5,2);}
  }
}
function drawHero(){
  const p=state.player,x=Math.round(p.x*TILE),y=Math.round(p.y*TILE);
  if(state.invuln>0&&Math.floor(performance.now()/80)%2===0)return;
  // shadow, cloak, face, tiny sword
  ctx.fillStyle="#171321";ctx.fillRect(x-9,y+7,19,5);
  ctx.fillStyle="#347f78";ctx.fillRect(x-8,y-8,16,18);
  ctx.fillStyle="#72d6b2";ctx.fillRect(x-6,y-13,12,9);
  ctx.fillStyle="#f1c99d";ctx.fillRect(x-4,y-10,8,6);
  ctx.fillStyle="#30243b";ctx.fillRect(x-2,y-8,2,2);ctx.fillRect(x+3,y-8,2,2);
  ctx.fillStyle="#e9e2ce";ctx.fillRect(x+state.player.face.x*12-2,y+state.player.face.y*12-2,5,5);
}
function drawSkeleton(e){
  const x=Math.round(e.x*TILE),y=Math.round(e.y*TILE);
  ctx.fillStyle="#171321";ctx.fillRect(x-9,y+7,18,5);
  ctx.fillStyle=e.hit>0?"#fff":"#c9c5b9";
  ctx.fillRect(x-7,y-12,14,13);ctx.fillRect(x-8,y+1,6,10);ctx.fillRect(x+2,y+1,6,10);
  ctx.fillStyle="#6e5364";ctx.fillRect(x-5,y-8,3,3);ctx.fillRect(x+2,y-8,3,3);
  ctx.fillStyle="#e46d75";ctx.fillRect(x-4,y-7,2,2);ctx.fillRect(x+3,y-7,2,2);
  ctx.fillStyle="#b9b3a7";ctx.fillRect(x-9,y+11,5,3);ctx.fillRect(x+4,y+11,5,3);
  if(e.hp<e.maxHp){ctx.fillStyle="#171321";ctx.fillRect(x-12,y-19,24,4);ctx.fillStyle="#e46d75";ctx.fillRect(x-11,y-18,22*Math.max(0,e.hp/e.maxHp),2);}
}
function render(){
  ctx.fillStyle="#090911";ctx.fillRect(0,0,W,H);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)drawTile(x,y,tileAt(x,y));
  for(const c of state.chests){
    const x=Math.round(c.x*TILE),y=Math.round(c.y*TILE);
    ctx.fillStyle="#171321";ctx.fillRect(x-10,y+5,20,5);
    ctx.fillStyle=c.opened?"#795b43":"#b87537";ctx.fillRect(x-9,y-7,18,13);
    ctx.fillStyle="#e7b955";ctx.fillRect(x-9,y-7,18,4);ctx.fillRect(x-2,y-2,4,5);
    if(!c.opened){ctx.fillStyle="#fff0a1";ctx.fillRect(x-2,y-5,4,3);}
  }
  if(state.stairs){
    const x=Math.round(state.stairs.x*TILE),y=Math.round(state.stairs.y*TILE);
    ctx.fillStyle="#171321";ctx.fillRect(x-12,y-10,24,22);
    ctx.fillStyle="#e7b955";ctx.fillRect(x-10,y-9,20,18);
    ctx.fillStyle="#9b683c";ctx.fillRect(x-7,y-6,14,12);
    ctx.fillStyle="#f8d978";ctx.fillRect(x-4,y-3,8,6);
  }
  state.enemies.forEach(drawSkeleton);
  state.particles.forEach(p=>{ctx.fillStyle=p.color;ctx.fillRect(p.x*TILE,p.y*TILE,4,4);});
  drawHero();
  // top-left room label
  ctx.fillStyle="rgba(12,10,18,.72)";ctx.fillRect(12,12,170,27);
  ctx.fillStyle="#f5e9c8";ctx.font="14px monospace";ctx.fillText(`FLOOR ${state.floor}  •  ${state.enemies.length} FOES`,22,31);
  if(state.paused){ctx.fillStyle="rgba(8,6,14,.65)";ctx.fillRect(0,0,W,H);ctx.fillStyle="#fff0c5";ctx.font="32px monospace";ctx.textAlign="center";ctx.fillText("PAUSED",W/2,H/2);ctx.textAlign="left";}
}
function loop(t){
  const dt=Math.min(.033,(t-lastTime)/1000||0);lastTime=t;
  update(dt);render();requestAnimationFrame(loop);
}
window.addEventListener("keydown",e=>{
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();
  keys.add(k);
  if(k===" "){attack();}
  if(k==="e"){interact();}
  if(k==="Escape"&&state.running){state.paused=!state.paused;log(state.paused?"Game paused.":"Back to the dungeon.");}
});
window.addEventListener("keyup",e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
$("startBtn").onclick=startGame;
$("restartBtn").onclick=()=>{if(state.running||state.gameOver)startGame();else startGame();};
$("soundBtn").onclick=()=>{soundOn=!soundOn;$("soundBtn").textContent=`Sound: ${soundOn?"On":"Off"}`;$("soundBtn").setAttribute("aria-pressed",String(soundOn));if(soundOn)sound(520,.08);};
requestAnimationFrame(loop);
})();