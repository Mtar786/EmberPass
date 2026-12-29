'use strict'
// The roster is locked at countdown. Reconnecting never rerolls a wave.
const types=[['Guard',2,100,16,35,34],['Archer',3,54,16,34,205],['Knight',4,146,21,40,39],['Pike',3,82,18,33,66],
 ['Rider',4,122,19,72,44],['Mage',5,66,27,30,155],['Ram',6,230,18,25,40],['Catapult',6,72,51,24,285]]
const sameRank=(a,b)=>(a===1)===(b===1)&&(a===7)===(b===7),frontLine=k=>k!==1&&k!==5&&k!==7
const round=x=>Math.round(x*100)/100
const waves=[
 [0,0,0,1,0,2,0,0,1,0],
 [4,0,3,1,4,0,1,0,2,1,0,4],
 [2,1,0,5,3,1,2,0,1,0,5,0,2,1],
 [0,2,3,1,5,0,1,3,2,4,0,1,0,2,5,0],
 [2,0,2,5,1,3,2,0,5,6,0,7,1,3,2,5],
 [4,4,3,0,4,5,0,1,2,4,3,4,0,3,1,0,2,4],
 [0,2,5,3,5,1,2,1,4,5,3,6,0,2,1,7,5,3,2,5],
 [3,2,0,4,1,2,1,4,3,5,2,0,7,6,0,1,2,4,3,1,0,5]
]
// In map order: scouts, longbows, cavalry, siege, the Starfell guard and the Citadel.
// Only the first copy of each late garrison deploys its commander.
const garrisons=[
 waves[0],
 [0,1,0,1,3,0,1,2,1,0,3,1],
 waves[1],
 waves[4],
 [0,2,5,3,1,0,5,1,2,0,3,5,0,2,1,2,5,3],
 [3,2,0,4,1,2,5,1,6,0,7,2,3,5,4,1,0,2,1,5]
]
module.exports=function survival(houses,campaign=false){
 const size=houses.length,extraPlayers=size-2
 const reinforcements=1+.35*extraPlayers,durability=1+.10*extraPlayers
 const teams=houses.map(house=>({house,mana:7,power:65,flag:-1,lock:0,pending:null,kills:0,sent:0}))
 const hp=[6,6]
 const r={campaign,n:1,stage:0,age:0,plan:[],total:0,cleared:0,boost:[0,0,0],comets:0,heat:0,gifts:null,
  votes:[],captain:0,lastGift:null}
 let units=[],shots=[],time=0,serial=0,eventsOut=[],outcome=null,draftTicks=0,ticks=0

 function add(owner,l,k,x=owner<0?932:68,elite=false){
  const army=teams[owner]
  // After the first Warden, compensate for extra simultaneous area strikes.
  const enemyScale=durability*(1+(r.n-1)*.093+extraPlayers*Math.max(0,r.n-4)*.05)
  const scale=army?(1+r.boost[1]*.15)*(army.house===0?1.15:1):enemyScale
  const bossHealth=campaign?(r.n===5?375:500):250+r.n*25
  const max=elite?Math.round(bossHealth*(1+.30*extraPlayers)):Math.round(types[k][2]*scale)
  units.push({id:++serial,d:army?1:-1,owner,l,k,x,max,h:max,cd:0,hit:0,charge:true,walk:false,elite})
 }
 function startWave(){
  const t=(r.n-1)%8
  r.stage=campaign?t:[0,2,1,5,3,2,4,5][t]
  if(campaign)hp[1]=size
  r.gifts=null;r.votes=Array(size).fill(null);r.age=0;r.captain=(r.n-1)%size
  const group=(campaign?garrisons:waves)[t].slice()
  const warden=campaign?r.n>=5:r.n%4===0
  // At higher waves preserve each front's identity while limiting the number of active units.
  const count=r.n<=8?group.length:Math.min(34,22+r.n-8)
  while(group.length<count)group.push([2,4,3,5,6,1,2,7][group.length%8])
  // Repeat the wave's own roster. More enemies arrive within the same time
  // window, with a separate opening lane for each commander.
  const total=Math.round(count*reinforcements)
  while(group.length<total)group.push(group[group.length-count])
  const first=Math.floor(Math.random()*4),interval=Math.max(.84,1.92-.125*r.n)*((count-2)/(total-size))
  r.plan=group.map((k,i)=>({
   l:(first+i%4*(Math.floor(i/4)%2?3:1))%4,k,at:i<size?0:round((i-size+1)*interval),elite:warden&&i===1
  }))
  r.total=group.length
  spawnWave()
 }
 function spawnWave(){
  r.plan=r.plan.filter(a=>{
   if(a.at>r.age+1e-8||blocked(-1,a.l,a.k))return true
   add(-1,a.l,a.k,r.n===1&&a.at===0?795:932,a.elite)
   return false
  })
 }
 function clearWave(){
  r.cleared=r.n
  shots=[]
  for(const a of teams)a.pending=null
  if(campaign&&r.cleared===garrisons.length){outcome=0;return}
  r.gifts=[r.n%2?0:1,r.n%2?2:3,hp[0]<6?4:5]
  if(r.n%4===0&&hp[0]>=2)r.gifts[0]=6
  if(r.n%3===0)r.gifts[1]=7
  if(r.gifts[2]===5&&teams.every(a=>a.mana>=8&&a.power>=99))r.gifts[2]=r.n%2?1:0
  draftTicks=15*60
 }
 function resolveVote(){
  // Plurality wins. Resolve ties in seat order from the rotating captain.
  const tally=[0,0,0]
  for(const vote of r.votes)if(vote!==null)tally[vote]++
  let choice=2
  for(let j=0;j<size;j++){
   const vote=r.votes[(r.captain+j)%size]
   if(vote!==null&&tally[vote]===Math.max(...tally)){choice=vote;break}
  }
  const gift=r.lastGift=r.gifts[choice]
  if(gift===0)r.boost[0]++
  if(gift===1){
   r.boost[1]++
   for(const u of units){
    const extra=Math.round(types[u.k][2]*.15*(teams[u.owner].house===0?1.15:1))
    u.max+=extra;u.h+=extra
   }
  }
  if(gift===2)r.boost[2]++
  if(gift===3)r.comets++
  if(gift===4)hp[0]=Math.min(6,hp[0]+2)
  if(gift===6){hp[0]--;r.boost[0]+=2}
  if(gift===7)r.heat+=35
  for(const a of teams){
   a.lock=0
   a.mana=Math.min(10,a.mana+2)
   if(gift===5){a.mana=10;a.power=100}
  }
  draftTicks=0;r.n++
  startWave()
 }
 function hurt(v,n,owner,k){
  if(v.h<=0)return
  const a=teams[v.owner]
  v.h-=n*(a?.house===0&&a.flag===v.l?.9:1)
  v.hit=.13
  if(v.h<=0&&owner>=0)teams[owner].kills++
  eventsOut.push(['hit',k,Math.round(v.x),v.l,v.h<=0?v.d:0])
 }
 function channelWarden(dt){
  const boss=units.find(u=>u.elite&&u.h>0)
  if(!boss||boss.spent||boss.h>boss.max*.5)return
  boss.cast=(boss.cast??3.5)-dt
  if(boss.cast>1e-8)return
  boss.spent=true;boss.cast=0
  for(const u of units)if(u.d===1&&u.l===boss.l)hurt(u,48,-1,8)
 }
 function order(i,{op,l,k,wave}){
  if(outcome!==null||!Number.isInteger(i)||i<0||i>=size)return
  if(r.gifts){
   if(op==='vote'&&wave===r.n&&Number.isInteger(k)&&k>=0&&k<3){
    r.votes[i]=k
    if(r.votes.every(v=>v!==null))resolveVote()
   }
   return
  }
  const a=teams[i]
  if(op==='cancel'){a.pending=null;return}
  if(!Number.isInteger(l)||l<0||l>3)return
  if(op==='deploy'&&Number.isInteger(k)&&k>=0&&k<types.length){a.pending={l,k};deployPending(i)}
  if(op==='rally'&&a.lock===0&&a.flag!==l){a.flag=l;a.lock=8}
  if(op==='strike'&&a.power>=100){
   if(k===undefined)k=0
   if(k===2){
    if(blocked(1,l,2)||blocked(1,l,1))return 'blocked'
    add(i,l,2);add(i,l,1);a.sent+=2
   }else if(k===0||k===1){
    const targets=units.filter(v=>v.d===-1&&Math.abs(v.l-l)<=k&&v.h>0)
    if(!targets.length)return 'empty'
    for(const v of targets)hurt(v,k===1?60:105+r.heat,i,8+k)
   }else return
   eventsOut.push(['cast',1,l,k,i])
   a.power=0
  }
 }
 function blocked(d,l,k){
  return units.some(v=>v.h>0&&v.l===l&&v.d===d&&sameRank(v.k,k)&&(v.x-500)*d< -402)
 }
 function deployPending(i){
  const a=teams[i]
  if(!a.pending)return
  const {l,k}=a.pending,cost=types[k][1]
  if(a.mana+1e-8<cost||blocked(1,l,k))return
  a.mana=Math.max(0,a.mana-cost);a.sent++;a.pending=null;add(i,l,k)
 }
 function step(){
  if(outcome!==null)return
  if(r.gifts){if(--draftTicks===0)resolveVote();return}
  const dt=1/60
  moveShots(dt)
  for(const a of teams){
   a.mana=Math.min(10,a.mana+dt*.94*(1+r.boost[2]*.12)*(a.house===2?1.15:1))
   a.power=Math.min(100,a.power+(4+r.comets)*dt+1e-10)
   a.lock=a.lock<=dt+1e-8?0:a.lock-dt
  }
  const first=ticks++%size
  for(let j=0;j<size;j++)deployPending((first+j)%size)
  r.age+=dt
  spawnWave()
  channelWarden(dt)
  advance(dt)
  units=units.filter(v=>v.h>0)
  if(outcome===null&&(!campaign||hp[1]===0)&&!r.plan.length&&!units.some(u=>u.d<0))clearWave()
 }
 function snapshot(){
  const events=eventsOut;eventsOut=[]
  return {time:round(time),hp:[...hp],teams:teams.map(t=>({...t,mana:round(t.mana),power:Math.floor(t.power),lock:round(t.lock)})),outcome,events,
   stand:{...r,age:round(r.age),remaining:Math.ceil(draftTicks/60),boost:[...r.boost],votes:[...r.votes],gifts:r.gifts?.slice()??null},
   units:units.filter(u=>u.h>0).map(u=>[u.id,u.d,u.l,u.k,round(u.x),u.max,round(u.h),round(Math.max(0,u.cd)),round(Math.max(0,u.hit)),Math.sign(u.dx||0),u.owner,u.elite,round(Math.max(0,u.cast||0))]),
   shots:shots.map(s=>[s.id,s.k,round(s.from),round(s.to),s.target.l,round(s.age),round(s.span)])}
 }
 startWave()
 return {order,step,snapshot,get outcome(){return outcome}}
 function impact(v,k,n,owner){
  if(v.h<=0)return
  let amount=k===5&&v.k===2?n*1.35:k===1&&v.k===0?n*.75:n
  hurt(v,amount,owner,k)
  if(k===5||k===7)for(let other of units)if(other!==v&&other.l===v.l&&other.d===v.d&&Math.abs(other.x-v.x)<(k===7?100:85))
   hurt(other,n*(k===7?.65:.7),owner,k)
 }
 function moveShots(dt){
  let keep=[]
  for(let s of shots){
   s.age+=dt
   if(s.target.h>0)s.to=s.target.x
   if(s.age<s.span){keep.push(s);continue}
   if(s.target.h>0)impact(s.target,s.k,s.n,s.owner)
   else {
    let nearby=units.find(u=>u.h>0&&u.d===s.target.d&&u.l===s.target.l&&Math.abs(u.x-s.to)<18)
    if(nearby)impact(nearby,s.k,s.n,s.owner)
   }
  }
  shots=keep
 }
 // Positive distances point towards the opposing gate for either army.
 // Hold outside sword range. A nearby reinforcement can pass even during a volley.
 // Without a screen a lone bow pushes normally, so it can still capture a gate.
 function bowStep(u,step,lead,behind,dist,stride,escort){
  // Let a second squad form on the march, even if another fight is ahead.
  if(lead>84&&escort<74&&dist>235)return 0
  if(lead < -140)return step
  const room=lead-84
  if(room>=0)return Math.min(step,room)
  if(lead < -72)return 0
  let home=u.d===1?u.x-68:932-u.x
  let reach=dist<=types[1][5]?types[1][5]-dist:Infinity
  return -Math.max(0,Math.min(-room,home,(behind-30)*.5,reach,.78*stride))
 }
 function advance(dt){
  let events=[],attacks=[]
  // Measure all ranges at one instant. Opponents striking on the same tick both land their hits.
  for(let u of units){
   if(u.h<=0)continue
   let t=types[u.k],enemy,dist=Infinity,gap=Infinity,lead=-Infinity,behind=Infinity,escort=Infinity
   for(let v of units){
    if(v.l!==u.l||v===u||v.h<=0)continue
    let r=(v.x-u.x)*u.d
    if(v.d===u.d){
     if(u.k===1&&frontLine(v.k)){
      lead=Math.max(lead,r)
      if(r>=-72)escort=Math.min(escort,r)
     }
     if(!sameRank(u.k,v.k))continue
     if(r>0)gap=Math.min(gap,r)
     else behind=Math.min(behind,-r)
    }else if(r<dist||r===dist&&enemy.k===1&&frontLine(v.k)){dist=r;enemy=v}
   }
   const team=teams[u.owner],swift=u.l===team?.flag&&team.house===2
   u.cd-=dt*(swift?1.2:1);u.hit-=dt;u.walk=false;u.dx=0
   if(u.elite&&u.cast>0)continue
   if(dist<=t[5]){
    if(u.cd<=1e-8){
     let n=t[3]*(team?(1+.12*r.boost[0])*(team.house===1?1.15:1):(1+(r.n-1)*.075)*(u.elite?1.25:1))
     if(team?.flag===u.l&&team.house===1)n*=1.3
     if(u.k===3&&enemy.k===4)n*=3
     if(u.k===4&&u.charge){n*=2.6;u.charge=false}

     if(u.k===1||u.k===5||u.k===7){
      shots.push({id:++serial,owner:u.owner,target:enemy,to:enemy.x,from:u.x,k:u.k,n,age:0,span:Math.max(.085,dist/(u.k===1?600:u.k===7?365:870))})
     }else attacks.push({enemy,n,owner:u.owner,k:u.k})
     u.cd=u.k===7?3.2:u.k===6?1.5:u.k===5?1.35:u.k===1?1.08:.8
    }
   }
   let speed=(u.elite?30:t[4])*(swift?1.35:1)*1.25
   let stride=speed*dt
   // Bows can move towards each other. Reserve half the open space for each.
   let step=dist<=t[5]?0:Math.max(0,Math.min((gap-30)*(u.k===1?.5:1),stride))
   u.dx=u.k===1?bowStep(u,step,lead,behind,dist,stride,escort):step
   u.walk=Math.abs(u.dx)>1e-6
   let remain=u.d===1?932-u.x:u.x-68
   if(u.dx>0&&u.dx>=remain)events.push({u,at:Math.max(0,remain/speed)})
  }
  for(let a of attacks)impact(a.enemy,a.k,a.n,a.owner)
  for(let u of units)if(u.h>0)u.x+=u.dx*u.d
  events.sort((a,b)=>a.at-b.at)
  for(let i=0;i<events.length;){
   let at=events[i].at
   do{
    let u=events[i++].u
    if(u.h<=0)continue
    const damage=u.d===1&&!campaign?0:(u.elite||u.k===6?2:1)
    eventsOut.push(['gate',u.d,u.l,damage,u.owner])
    u.h=0
    if(u.d===1){
     if(campaign)hp[1]=Math.max(0,hp[1]-damage)
     const team=teams[u.owner]
     team.mana=Math.min(10,team.mana+1)
    }else hp[0]=Math.max(0,hp[0]-damage)
   }while(i<events.length&&Math.abs(events[i].at-at)<1e-7)
   if(hp[0]===0){time+=at;outcome=-1;return}
  }
  time+=dt
 }
 }
