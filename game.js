const arena=document.getElementById('arena'), unitsLayer=document.getElementById('unitsLayer'), deployZone=document.getElementById('deployZone');
const cards=[
 {type:'knight',cost:3,name:'♞',hp:220,speed:35,dmg:35,range:24,rate:.8},
 {type:'archer',cost:2,name:'↟',hp:125,speed:38,dmg:24,range:115,rate:.75},
 {type:'golem',cost:5,name:'◆',hp:420,speed:22,dmg:55,range:25,rate:1.25},
 {type:'wizard',cost:4,name:'⚡',hp:145,speed:28,dmg:45,range:145,rate:1.1}
];
let elixir=5, selected=null, units=[], projectiles=[], playerHP=100, enemyHP=100, timeLeft=90, running=true, last=performance.now(), enemyTimer=0, timeAcc=0;
const cardEls=[...document.querySelectorAll('.card')];
const feedback=document.getElementById('feedback');
let feedbackTimer;
function showFeedback(text){feedback.textContent=text;feedback.classList.add('show');clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>feedback.classList.remove('show'),900);}

cardEls.forEach(el=>el.addEventListener('click',()=>selectCard(el)));
function selectCard(el){
 if(!running)return;
 const card=cards.find(c=>c.type===el.dataset.card);
 if(elixir<card.cost){showFeedback('Not enough elixir');return;}
 if(selected===el){clearSelection();showFeedback('Selection cancelled');}
 else { selected?.classList.remove('selected');selected=el;el.classList.add('selected');deployZone.classList.add('active');showFeedback('Tap your side to deploy'); }
}
function clearSelection(){if(selected)selected.classList.remove('selected');selected=null;deployZone.classList.remove('active');}

arena.addEventListener('pointerdown',e=>{
 if(!selected||!running)return;
 const r=arena.getBoundingClientRect(), y=e.clientY-r.top, x=e.clientX-r.left;
 if(y/r.height<.58){showFeedback('Deploy below the river');return;}
 const card=cards.find(c=>c.type===selected.dataset.card);
 if(elixir<card.cost){showFeedback('Not enough elixir');clearSelection();return;}
 elixir-=card.cost;spawnUnit(card,'player',Math.max(7,Math.min(93,x/r.width*100)),y/r.height*100);
 updateElixir();clearSelection();showFeedback(`${card.type[0].toUpperCase()+card.type.slice(1)} deployed`);
});

function spawnUnit(card,team,x,y){
 const el=document.createElement('div');el.className=`unit ${team}`;el.innerHTML=`${card.name}<div class="nameplate"><div class="health"></div></div>`;
 unitsLayer.appendChild(el);
 const u={card,team,x,y,hp:card.hp,maxHp:card.hp,el,attackTimer:.15+Math.random()*0.25,hitTimer:0};
 units.push(u);el.style.left=x+'%';el.style.top=y+'%';return u;
}
function pct(v){return Math.max(0,Math.round(v));}
function updateElixir(){document.getElementById('elixirCount').textContent=Math.floor(elixir);document.getElementById('elixirFill').style.height=(elixir/10*100)+'%';cardEls.forEach(el=>{const c=cards.find(x=>x.type===el.dataset.card);el.disabled=elixir<c.cost;});}

function enemyDeploy(){
 const choices=[cards[0],cards[1],cards[2],cards[3]], card=choices[Math.floor(Math.random()*choices.length)], lane=14+Math.random()*72;
 spawnUnit(card,'enemy',lane,10+Math.random()*26);
}

function nearestEnemy(u){
 let best=null,dist=Infinity;
 for(const v of units){if(v.team===u.team||v.hp<=0)continue;const d=Math.hypot(v.x-u.x,(v.y-u.y)*1.7);if(d<dist){dist=d;best=v;}}
 return {target:best,dist};
}
function towerTarget(u){
 const enemy=u.team==='player';
 const towerY=enemy?8:92;
 const towerX=u.x<33?22:u.x>67?78:50;
 return {x:towerX,y:towerY};
}
function shoot(a,b){
 const el=document.createElement('div');el.className='bolt';document.getElementById('projectiles').appendChild(el);
 const bolt={el,x:a.x,y:a.y,tx:b.x,ty:b.y,team:a.team,damage:a.card.dmg,life:.5};projectiles.push(bolt);
}

function tick(now){
 if(!running)return;
 const dt=Math.min((now-last)/1000,.05);last=now;
 elixir=Math.min(10,elixir+dt/2.8);updateElixir();
 timeAcc+=dt;if(timeAcc>=1){timeAcc-=1;timeLeft--;document.getElementById('matchTime').textContent=`${Math.floor(timeLeft/60)}:${String(timeLeft%60).padStart(2,'0')}`;if(timeLeft<=0)endGame(playerHP>=enemyHP?'Victory':'Defeat');}
 enemyTimer-=dt;if(enemyTimer<=0){enemyDeploy();enemyTimer=2.2+Math.random()*2.2;}

 for(const u of units){
  if(u.hp<=0)continue;u.attackTimer-=dt;
  const near=nearestEnemy(u);
  if(near.target&&near.dist<=u.card.range/6){
   if(u.attackTimer<=0){u.attackTimer=u.card.rate;u.el.classList.add('attacking');setTimeout(()=>u.el?.classList.remove('attacking'),220);if(u.card.range>50)shoot(u,near.target);else {near.target.hp-=u.card.dmg;near.target.el.classList.add('hit');setTimeout(()=>near.target.el?.classList.remove('hit'),180);}}
  }else{
   const toward=near.target?near.target:towerTarget(u);const dx=toward.x-u.x,dy=toward.y-u.y,len=Math.hypot(dx,dy)||1;
   u.x+=dx/len*u.card.speed*dt;u.y+=dy/len*u.card.speed*dt;u.el.style.left=u.x+'%';u.el.style.top=u.y+'%';
  }
  u.el.querySelector('.health').style.width=(u.hp/u.maxHp*100)+'%';
 }

 for(const u of units){if(u.hp<=0&&!u.dead){u.dead=true;u.el.classList.add('hit');setTimeout(()=>u.el.remove(),180);}}
 units=units.filter(u=>!u.dead);

 for(const b of projectiles){
  b.life-=dt;const dx=b.tx-b.x,dy=b.ty-b.y,len=Math.hypot(dx,dy)||1;b.x+=dx/len*75*dt;b.y+=dy/len*75*dt;b.el.style.left=b.x+'%';b.el.style.top=b.y+'%';
  if(b.life<=0){b.el.remove();const targets=units.filter(u=>u.team!==b.team&&Math.hypot(u.x-b.tx,(u.y-b.ty)*1.7)<12);if(targets[0]){targets[0].hp-=b.damage;targets[0].el.classList.add('hit');setTimeout(()=>targets[0].el?.classList.remove('hit'),180);}b.dead=true;}
 }
 projectiles=projectiles.filter(b=>!b.dead);
 damageTowers();requestAnimationFrame(tick);
}

function damageTowers(){
 for(const u of units){if(u.hp<=0||u.card.range>50)continue;
  if(u.team==='player'&&u.y<14&&u.x>42&&u.x<58){enemyHP-=u.card.dmg*.8;u.hp=0;hitTower('enemy');}
  if(u.team==='enemy'&&u.y>86&&u.x>42&&u.x<58){playerHP-=u.card.dmg*.8;u.hp=0;hitTower('player');}
 }
}
function hitTower(team){
 if(team==='enemy'){enemyHP=Math.max(0,enemyHP);document.getElementById('enemyHP').textContent=Math.ceil(enemyHP);document.getElementById('enemyKingFill').style.width=enemyHP+'%';showFeedback('Enemy tower hit!');if(enemyHP<=0)endGame('Victory');}
 else {playerHP=Math.max(0,playerHP);document.getElementById('playerHP').textContent=Math.ceil(playerHP);document.getElementById('playerKingFill').style.width=playerHP+'%';showFeedback('Your tower hit!');if(playerHP<=0)endGame('Defeat');}
}
function endGame(result){if(!running)return;running=false;clearSelection();const win=result==='Victory';document.getElementById('endTitle').textContent=win?'VICTORY!':'DEFEAT';document.getElementById('endText').textContent=win?'The enemy king has fallen.':'The king tower was destroyed.';document.getElementById('endCrown').textContent=win?'♛':'☠';document.getElementById('endScreen').classList.add('show');}

document.getElementById('restartBtn').addEventListener('click',()=>location.reload());
document.getElementById('soundBtn').addEventListener('click',e=>{e.currentTarget.textContent=e.currentTarget.textContent==='🔊'?'🔇':'🔊';});
document.getElementById('nextCard').addEventListener('click',()=>{
 if(!running)return;
 if(selected)selected.classList.remove('selected');
 const current=selected?cardEls.indexOf(selected):0;
 clearSelection();
 for(let i=1;i<=cardEls.length;i++){const el=cardEls[(current+i)%cardEls.length];const card=cards.find(c=>c.type===el.dataset.card);if(elixir>=card.cost){selectCard(el);break;}}
});
updateElixir();requestAnimationFrame(tick);
