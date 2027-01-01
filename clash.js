'use strict'
// Commands plus a seed describe the whole siege. Rendering never advances the combat RNG.
const W=1200,H=760,lo=244,hi=565,blue='#69deff',red='#ff7059',gold='#ffcf73',white='#fff5dc',ink='#141322',paper=white
const houses=[['',blue]],net=null,save={house:0},regaliaId=()=>0
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rand=(n=1)=>Math.random()*n
let army,shots,particles,phase,siege,age,clock=0,choice,placements,focus,wall,kills,shakes,waves,notice,ttl,paused,cursor,first,fallen
const names=['Shields','Archers','Cavalry','Rally'],ranks=[0,1,4]
const march=typeof config!=='undefined'&&!!config.road&&config.stage>0,iceBridge=march&&config.stage===1
// The roster is locked at the horn. Disconnects pause the team without
// altering the seed, health or wave packs during a replay.
const companions=typeof config!=='undefined'&&config.road?config.players-1:0
const crossing={left:506,right:631,edge:344}
let broken,flank,king,kingAttack
let waveSide,waveLimit,bonusAt,breakthrough,size,reserveSeconds,seed,stock,party,pressure,maxWall,stone,powerTowers,watchBows,engines,nextBolt,nextRock,lastWave,serial
const headless=typeof document==='undefined'
const remix=typeof config!=='undefined'&&config.road
let effects=[],lastImpact=-2
function impact(v,text,c){
 if(!headless)effects.push({x:v.x,y:v.y,text,c,at:age})
}
function roll(limit=1){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 return seed/4294967296*limit
}
function start(){
 effects=[];lastImpact=-2
 seed=config.seed>>>0
 party=config.players
 siege=config.level
 broken=0;flank=null;king=null;kingAttack=null
 waveSide=0;waveLimit=config.road?[3,4,5,5,6,7][config.stage]:7
 bonusAt=companions?[32,44,50,56][companions]:party===1?32:44;breakthrough=0
 phase='deploy';waves=0;army=[];shots=[];particles=[];fallen=[];age=kills=ttl=shakes=lastWave=serial=0
 choice=0;placements=Array.from({length:party},()=>[]);focus=404;wall=100;paused=false;cursor=null;first=false
 stock=Array(party).fill(3)
 size=[[9,9,7],[6,6,5],[5,5,4],companions?[4,4,3]:[5,5,4]][party-1]
 if(config.extra===4)size[2]+=companions?1:2
 if(config.extra===5)size[0]+=companions?2:3
 reserveSeconds=(companions?[4.2,4.9,5.3,5.6]:[4.2,5.3,5.9,6.4])[party-1]
 if(remix)reserveSeconds*=6/7
 pressure=[1,1.09,1.15,1.24][party-1]
 if(config.road)pressure*=[1,1.01,1,1.04,1,1.01][config.stage]
 const [walls,towers,bows,catapults]=config.up
 // More defenders mean a longer scrum before the army can reach the
 // rock throwers. Give each teammate supplies to absorb that extra fire.
 maxWall=stone=100+30*walls+[0,12,19,26][companions]
 powerTowers=towers;watchBows=bows;engines=catapults
 nextBolt=3;nextRock=5
 for(let d of [1,-1]){
  for(let r=0;r<15;r++){
   for(let j=0;j<3;j++)spawn(d,0,600-d*(225+28*j),256+r*21)
   spawn(d,1,600-d*377,256+r*21)
  }
  for(let i=0;i<6;i++)spawn(d,2,600-d*333,251+(i%3)*24+(i>2?252:0))
 }
 for(let i=0;i<2+siege;i++)group(-1,[0,1,0,2,0][i],290+i*55,1044+62*(i%2))
 makeGiant(982,390)
}
function makeGiant(x,y){
 const giant=spawn(-1,0,x,y)
 giant.giant=true;giant.h=giant.max=Math.round((400+90*siege)*pressure)
 giant.windup=0;giant.boulder=5;giant.cd=0;return giant
}
function spawn(d,k,x,y,owner=-1){
 const h=[112,55,119][k]*(d===1?1.08:pressure*(.95+.025*(siege-1)))
 const u={d,k,x:x+roll(3),y:y+roll(3),h,max:h,cd:roll(.65),swing:0,hit:0,boost:0,ride:k===2,walking:false,id:serial++,target:null,owner,giant:false}
 army.push(u);return u
}
function group(d,k,y,x,owner=-1,extra=0){
 const count=d===1?size[k]:[9,9,7][k]+extra,rows=Math.ceil(count/2),sep=k===2?26:21,squad=[]
 y=clamp(y,lo+sep*(rows-1)/2,hi-sep*(rows-1)/2)
 for(let i=0;i<count;i++)squad.push(spawn(d,k,x-d*Math.floor(i/rows)*(k===2?37:26),y+(i%rows-(rows-1)/2)*sep,owner))
 return squad
}
function announce(s,t=1.4){notice=s;ttl=t}
function begin(){
 if(phase!=='deploy')return false
 phase='fight';age=0;cursor=null
 if(!headless)horn()
 announce('CHARGE!',1.35);return true
}
function reserves(i){return stock[i]||0}
function grantOrders(){
 for(let i=0;i<party;i++)stock[i]=Math.min(3,stock[i]+1)
}
function canUndo(i){return phase==='deploy'&&!!placements[i]?.length}
function arrival(x,y,k=choice){
 if(phase==='deploy')return clamp(x,109,462)
 let xx=435
 for(const u of army){
  if(u.d===1&&Math.abs(u.y-y)<78&&u.k!==1)xx=Math.min(xx,u.x-56)
  if(u.d===-1&&Math.abs(u.y-y)<96)xx=Math.min(xx,u.x-140)
 }
 return Math.max(72,k===1?xx-70:xx)
}
function order(i,k,x,y){
 if(!Number.isInteger(i)||i<0||i>=party||!Number.isInteger(k)||k<0||k>4)return false
 if(k===4){
  if(!canUndo(i))return false
  const gone=placements[i].pop()
  army=army.filter(u=>!gone.includes(u));stock[i]++;if(!headless)sound(170,.08)
  return true
 }
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>W||y<0||y>H)return false
 const prep=phase==='deploy'
 if(!prep&&phase!=='fight')return false
 y=clamp(y,lo,hi)
 if(stock[i]<1){announce(prep?'Ready to charge':'Reinforcements arriving soon',1);return false}
 if(k===3){
  if(prep)return false
  const friends=army.filter(u=>u.d===1&&(u.x-x)**2+(u.y-y)**2<113*113)
  if(!friends.length){announce('Aim the banner at your troops');return false}
  for(let u of friends){u.boost=7;u.h=Math.min(u.max,u.h+28);burst(u.x,u.y-16,gold,3)}
  announce('Rally!   +'+friends.length+' inspired');if(!headless)horn()
 }else{
  const squad=group(1,k,y,arrival(x,y,k),i)
  if(prep)placements[i].push(squad)
  if(remix){
   for(const u of squad){
    if(k===0){u.brace=prep?6:age+4;u.sprint=prep?2:age+1.7}
    if(k===2){u.second=true;u.aim=y;u.sprint=prep?2:age+2.2}
   }
   if(!prep&&k===1){
    const targets=army.filter(v=>v.d<0).sort((a,b)=>((a.x-x)**2+(a.y-y)**2*3)-((b.x-x)**2+(b.y-y)**2*3))
    if(targets.length){
     const stop=targets.find(v=>v.giant&&v.throwing&&v.windup>0&&Math.abs(v.x-x)<95&&y>=v.y-130&&y<=v.y+55)
     const lead=stop||targets[0],pack=targets.filter(v=>Math.hypot(v.x-lead.x,v.y-lead.y)<92)
     if(stop){
      stop.boulder=10;stop.windup=0;stop.throwing=false;stop.cd=1.6
      shakes=6;announce('Boulder stopped!',1.3)
      if(!headless)sound(270,.32,.1,'triangle',840)
     }
     squad.forEach((u,j)=>{
      shots.push({x:u.x,y:u.y-18,v:stop||pack[j%pack.length],damage:(stop?17:25)*(1+.22*watchBows),t:0,dur:.48+.027*j,volley:true})
      u.cd=2;u.swing=.31
     })
     impact(lead,stop?'Interrupted!':'Volley',blue)
     if(!headless)sound(980,.32,.06,'triangle',190)
    }
   }
  }
  for(let u of squad)burst(u.x,u.y,blue,3)
  if(!headless)sound(k===2?176:300,.1)
 }
 stock[i]--;return true
}
function burst(x,y,c,n=5){
 if(headless)return
 for(let i=0;i<n&&particles.length<500;i++)particles.push({x,y,vx:rand(142)-71,vy:-rand(104),life:.2+rand(.3),c})
}
function strike(v,amount,thrust=0){
 if(v.h<=0)return
 if(v.brace>age){
  amount*=thrust?.25:.62
  if(thrust&&age-lastImpact>.45){impact(v,'Blocked!',blue);lastImpact=age}
  thrust=0
 }
 v.h-=amount*(v.boost>0?.68:1);v.hit=.095
 if(v.crown){
  if(v.crown<3)v.h=Math.max(v.h,v.max*(3-v.crown)/3)
  else if(age<v.guardUntil)v.h=Math.max(v.h,1)
 }
 if(thrust&&!v.giant){v.x=clamp(v.x-v.d*thrust,65,1166);shakes=Math.max(shakes,3)}
 if(v.h<=0){
  if(v.d===-1&&++kills%bonusAt===0){
   grantOrders()
   breakthrough=age+1.8
   if(!headless)sound(550,.21,.07,'triangle',830)
  }
  if(!headless)fallen.push({...v,target:null,life:1.7})
  burst(v.x,v.y-11,v.d>0?blue:red,7)
  if(v.giant){if(v.crown)kingAttack=null;announce(v.crown?'The Ash King falls!':'Giant down!',1.6);shakes=6;if(!headless)horn()}
 }else burst(v.x,v.y-16,gold,thrust?8:2)
 if(!headless&&rand()<.14)clank()
}
function hitWall(amount,y){
 stone=Math.max(0,stone-amount);wall=Math.ceil(100*stone/maxWall)
 shakes=amount>=10?7:4;burst(57,y-20,red,14)
 if(!headless)sound(80,.24)
}
function over(win){
 phase=win?'victory':'lost';ttl=0;cursor=null
 if(!headless){if(win)horn();else sound(86,.6)}
}
function fireDefenses(foes){
 if(powerTowers&&age>=nextBolt){
  nextBolt=age+2.8
  for(let y of [182,340,509]){
   let nearest=640*640,target
   for(const v of foes){
    const r=(v.x-52)**2+(v.y-y)**2
    if(r<nearest){nearest=r;target=v}
   }
   if(target)shots.push({x:52,y,v:target,damage:12*powerTowers,t:0,dur:.27+target.x/800})
  }
 }
 if(engines&&age>=nextRock){
  nextRock=age+6.5
  for(let j=0;j<engines;j++){
   const v=foes[Math.floor(roll(foes.length))]
   shots.push({x:62,y:j?545:240,v,rock:true,damage:20,t:0,dur:1.1})
  }
 }
}
// On the march the garrison tries to sever the column's supply line.
function campaignEvents(){
 if(iceBridge&&!broken&&age>=9){
  broken=age;shakes=10
  for(let j=0;j<8;j++)burst(crossing.left+15*j,288,gold,10)
  if(!headless)sound(170,.8,.12,'sawtooth',35)
 }
 if(flank&&age>=flank.at){
  const {x,y,k}=flank
  for(const u of group(-1,k,y,x,-1,companions))u.flanker=age+3
  announce(k===2?'Cavalry ambush!':'Archers on the bank!',2)
  if(!headless)horn()
  flank=null
 }
}
function raiseKing(){
 // The captured iron key opens a supply cache as the royal guard arrives.
 stone=Math.min(maxWall,stone+32);wall=Math.ceil(100*stone/maxWall)
 king=makeGiant(1090,402);king.crown=1
 king.h=king.max=1050+175*companions
 king.boulder=4
 king.guardUntil=0
 announce('Ash King   •   Supplies restored',2.1)
 if(!headless)horn()
}
function ruleKing(u,friends,hits){
 if(u.crown<3&&age>=u.guardUntil&&u.h<=u.max*(3-u.crown)/3){
  u.crown++;u.guardUntil=age+2.1;shakes=5
  // Telegraph a smash where it will land, giving time to rally that group.
  const target=friends.find(a=>a.k===1)||friends[0]
  if(target)kingAttack={x:target.x,y:target.y,at:age+1.8}
  u.boulder=Infinity
  u.cd=0;u.windup=0
  grantOrders()
  announce(u.crown===2?'Rally the marked troops!':'Last stand!',1.8)
  if(!headless)sound(180,.64,.08,'sawtooth',76)
 }
 if(kingAttack&&age>=kingAttack.at){
  const {x,y}=kingAttack
  for(let a of friends)if((a.x-x)**2+(a.y-y)**2<83**2)hits.push([a,26+3*companions,10])
  burst(x,y,red,36);kingAttack=null;shakes=9
  if(!headless)sound(110,.5,.14,'triangle',27)
 }
}
function giantMove(u,v,dist,friends,hits,dt){
 if(u.crown)ruleKing(u,friends,hits)
 u.boulder-=dt
 if(u.windup>0){
  u.windup=Math.max(0,u.windup-dt)
  if(u.windup===0){
   u.swing=.31;u.cd=u.crown===3?.65:1.8;shakes=5
   if(u.throwing){
    u.boulder=10
    // Two giants can fire together at Starfell. Their uninterruptible
    // volleys should leave time for a larger team to reach the back line.
    const damage=companions&&siege===3?(config.stage===4?15:18):15+siege*2
    shots.push({x:u.x,y:u.y-60,rock:true,wallHit:true,v:{x:48,y:u.y},damage,t:0,dur:1.25})
   }else{
    for(let a of friends)if((a.x-u.x)**2+(a.y-u.y)**2<=86*86)hits.push([a,31,20])
    burst(u.x-15,u.y,gold,18)
    if(!headless)sound(104,.35)
   }
  }
  return
 }
 if(u.boulder<=0||dist<=57&&u.cd<=0){
  u.throwing=u.boulder<=0;u.windup=remix&&u.throwing?2.15:.84
  return
 }
 if(u.x<103&&dist>57){
  if(u.cd<=0){hitWall(22,u.y);u.cd=2;u.swing=.31}
 }else if(dist>57){
  u.mx=-(u.crown>1?49:32.4)*dt
  u.my=v?clamp((v.y-u.y)*.9,-16.5,16.5)*dt:0
  u.walking=true
 }
}
function step(dt=1/30){
 if(phase!=='fight')return
 age+=dt
 if(effects.length)effects=effects.filter(p=>age-p.at<.95)
 if(march)campaignEvents()
 for(let i=0;i<party;i++)stock[i]=Math.min(3,stock[i]+dt/reserveSeconds)
 const remaining=army.reduce((n,u)=>n+(u.d<0),0)
 // Press a winning line quickly. Let a player on the ropes regroup.
 const delay=remaining<15?2.6:remaining<32?4:wall<55?6.4:5.3
 if(waves<waveLimit&&(age>=lastWave+delay||remaining===0)){
  lastWave=age
  const y=(waves+(config.stage===2?1:0))%2?lo+53:hi-53
  const packs=[[2,0,1],[2,2,0,2],[1,0,1,2,1],[0,0,2,0,0],[1,2,0,1,2,0],[2,0,1,0,2,1,0]]
  const k=config.road?packs[config.stage][waves]:[2,0,1,0,2,1,0][waves]
  waveSide=y
  const ambush=march&&waves===0&&(config.stage===1||config.stage===2)
  if(ambush){
   waveSide=0;flank={at:age+3,k,x:config.stage===1?632:540,y}
   grantOrders()
   announce(config.stage===1?'Riders below!':'Ambush above!',2.6)
  }else{
   const attackers=group(-1,k,y,1140)
   if(waves===0||waves===4)for(let j=0;j<3;j++)attackers[j].raider=true
  }
  if(waves%2===0||siege>1&&waves===3)group(-1,0,lo+hi-y,1120)
  if(siege===3&&waves===5)group(-1,1,410,1120)
  if(party>=2&&waves%2===1)group(-1,0,400,1160)
  if(party>=3&&waves%2===0)group(-1,1,400,1160)
  if(party>=4&&waves%2===1)group(-1,2,lo+hi-y,1120)
  const giantWave=config.road&&config.stage>=4&&waves===waveLimit-2
  if(giantWave&&config.stage===4)makeGiant(1120,402)
  if(giantWave&&config.stage===5)raiseKing()
  else if(march&&config.stage===3&&waves===2){
   grantOrders()
   announce('Builders freed!   +1 order',2)
  }else if(!ambush&&!king)announce(giantWave?'A second giant!':waves===waveLimit-1?'Final wave!':(['Shields','Archers','Riders'][k]+'   •   '+(y<400?'Upper road':'Lower road')),1.45)
  waves++
 }
 const friends=army.filter(u=>u.d===1),foes=army.filter(u=>u.d<0)
 if(!foes.length)return over(true)
 fireDefenses(foes)
 let hits=[]
 for(let u of army){
  u.cd-=dt;u.swing=Math.max(0,u.swing-dt);u.hit=Math.max(0,u.hit-dt);u.boost=Math.max(0,u.boost-dt)
  u.walking=false;u.mx=0;u.my=0
  let near=Infinity,v
  for(let e of (u.d===1?foes:friends)){
   let dx=e.x-u.x,dy=e.y-u.y,score=dx*dx+dy*dy*(age<4?4:1.45)
   if(e===u.target)score*=.86
   if(score<near){near=score;v=e}
  }
  u.target=v
  const dx=v?v.x-u.x:-1,dy=v?v.y-u.y:0,dist=v?(Math.sqrt(dx*dx+dy*dy)||1):Infinity
  if(u.giant){giantMove(u,v,dist,friends,hits,dt);continue}
  if(u.withdraw>age&&u.x>91){
   u.face=-1;u.walking=true;u.mx=-134*dt;u.my=(u.aim<405?-1:1)*42*dt;continue
  }else if(u.withdraw){u.withdraw=0;u.ride=true;u.cd=0;u.sprint=age+1.8}
  const bow=u.k===1,reach=bow?244:(u.k===2?34:27)+(v?.giant?17:0),speed=[45,39,94][u.k]*(age<4?1.64:waves===waveLimit?1.38:1)
  u.face=Math.sign(dx)||u.d
  let vx=0,vy=0
  if(u.d<0&&(!v||dist>reach&&(u.x<146||u.raider))){
   u.face=-1
   if(u.x>73)vx=-speed
   else if(u.cd<=0){hitWall(6,u.y);u.cd=1.6;u.swing=.31}
  }else if(dist>reach){
   vx=speed*dx/dist;vy=speed*dy/dist*.85
   if(u.sprint>age){vx*=1.65;vy*=1.65}
  }else{
   if(bow&&dist<112&&(u.d>0?friends:foes).some(a=>a.k!==1&&(a.x-u.x)*u.d>0&&Math.abs(a.y-u.y)<65))vx=-u.d*26
   if(u.cd<=0){
    const damage=[14,15,18][u.k]*(.83+roll(.34))*(u.boost>0?1.45:1)
    u.swing=.31;u.cd=(bow?1.8:1.02)+roll(.25)
    if(bow)shots.push({x:u.x,y:u.y-18,v,damage:damage*(v.k===0&&!v.giant?.7:1)*(u.d>0?1+.22*watchBows:1),t:0,dur:.23+dist/600})
    else{
     if(!first){first=true;shakes=6;if(!headless)clank()}
     if(remix&&u.d>0&&u.ride&&u.owner>=0){
      if(age-lastImpact>.6){
       impact(v,u.second?'Charge!':'Second strike!',gold);lastImpact=age;shakes=6
       if(!headless)sound(120,.33,.18,'triangle',30)
      }
      if(u.second){u.second=false;u.withdraw=age+.95}
     }
     const chargePower=remix&&u.d>0&&u.owner>=0?(u.withdraw?3.25:2.25):3.7
     hits.push([v,damage*(u.ride?chargePower:1),u.ride?12:0]);u.ride=false
    }
   }
  }
  u.walking=!!(vx||vy);u.mx=vx*dt;u.my=vy*dt
 }
 for(const u of army){
  if(broken&&u.y<crossing.edge+20){
   const {left,right,edge}=crossing
   // Broken north span. Both banks must detour around its southern tip.
   if(u.mx>0&&u.x<=left&&u.x>left-44||u.mx<0&&u.x>=right&&u.x<right+44){
    u.mx*=.38;u.my=Math.max(u.my,54*dt)
   }
  }
  u.x+=u.mx;u.y+=u.my
 }
 // Solid bodies and lateral pressure turn a blocked advance into a flank.
 for(let i=0;i<army.length;i++){
  const a=army[i]
  for(let j=i+1;j<army.length;j++){
   const b=army[j],dx=b.x-a.x
   if(Math.abs(dx)>55)continue
   const dy=(b.y-a.y)*1.25
   if(Math.abs(dy)>55)continue
   if(a.d===b.d&&(a.withdraw>age||b.withdraw>age))continue
   const min=18+(a.giant||b.giant?17:0)+(a.k===2?5:0)+(b.k===2?5:0)+(a.d!==b.d?4:0)
   const r2=dx*dx+dy*dy
   if(r2>=min*min)continue
   const r=Math.sqrt(r2)||.01,f=(min-r)/r*.45
   a.x-=dx*f;b.x+=dx*f;a.y-=dy*f*.84;b.y+=dy*f*.84
  }
  a.x=clamp(a.x,65,1166);a.y=clamp(a.y,lo,hi)
  if(broken&&a.y<crossing.edge&&a.x>crossing.left&&a.x<crossing.right){
   const {left,right,edge}=crossing
   if(edge-a.y<Math.min(a.x-left,right-a.x))a.y=edge
   else a.x=a.x<(left+right)/2?left:right
  }
 }
 shots=shots.filter(s=>{
  s.t+=dt
  if(s.t<s.dur)return true
  if(s.wallHit)hitWall(s.damage,s.v.y)
  else if(s.rock){
   for(let e of foes)if((e.x-s.v.x)**2+(e.y-s.v.y)**2<56**2)hits.push([e,s.damage])
   burst(s.v.x,s.v.y,gold,12)
  }else hits.push([s.v,s.damage])
  return false
 })
 for(let h of hits)strike(...h)
 army=army.filter(u=>u.h>0)
 if(wall<=0)over(false)
 else if(waves===waveLimit){
  const left=army.filter(u=>u.d<0)
  if(!left.length||left.length<=4&&army.length>=left.length*5&&!left.some(u=>u.giant))over(true)
 }
}

// Compile this fixed source once under Node. Every room gets an isolated closure,
// with exactly the same lexical bindings and update functions as the canvas.
if(typeof module!=='undefined'&&module.exports){
 const source=require('node:fs').readFileSync(__filename,'utf8').split('// Compile this fixed source')[0]
 module.exports=require('node:vm').compileFunction(source+`
 start()
 return {start,begin,order,canUndo,reserves,step,
 get army(){return army},get shots(){return shots},get phase(){return phase},
 get age(){return age},get kills(){return kills},get wall(){return wall}}
 `,['config'])
}


