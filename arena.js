// A private 60 Hz simulation per room. Both sides use the same signed movement and combat rules.
const types=[['Guard',2,100,16,35,34,'Front line',0],['Archer',3,54,16,34,205,'Fires over allies',0],['Knight',4,146,21,40,39,'Heavy armor',0],['Pike',3,82,18,33,66,'3× vs riders',1],['Rider',4,122,19,72,44,'Charge hit',2],['Mage',5,66,27,30,155,'Burns armor',3]]
types.push(['Ram',6,230,18,25,40,'2 gate damage',3],['Catapult',6,72,51,24,285,'Splash damage',4])
const sameRank=(a,b)=>(a===1)===(b===1)&&(a===7)===(b===7),frontLine=k=>k!==1&&k!==5&&k!==7
const round=x=>Math.round(x*100)/100
module.exports=function arena(houses){
 const teams=houses.map(house=>({house,mana:7,power:50,flag:-1,lock:0,pending:null,kills:0,sent:0}))
 const side=d=>teams[d===1?0:1]
 let units=[],shots=[],hp=[6,6],time=0,serial=0,eventsOut=[],outcome=null
 function add(d,l,k,x=d===1?68:932){
   const max=Math.round(types[k][2]*(side(d).house===0?1.15:1))
   units.push({id:++serial,d,l,k,x,max,h:max,cd:0,hit:0,charge:true,walk:false})
 }
 for(let d of [1,-1])for(let [l,k,x] of [[0,0,215],[1,0,109],[1,1,175],[2,2,260],[3,0,155]])add(d,l,k,500-d*x)
 function hurt(v,n,x,k){
   if(v.h<=0)return
   const a=side(v.d)
   v.h-=n*(a.house===0&&a.flag===v.l?.9:1)
   v.hit=.13
   if(v.h<=0)side(-v.d).kills++
   eventsOut.push(['hit',k,Math.round(v.x),v.l,v.h<=0?v.d:0])
 }
 function finish(){outcome=hp[0]===hp[1]?-1:hp[0]>hp[1]?0:1}
 function order(i,{op,l,k}){
   if(outcome!==null)return
   const a=teams[i],d=i?-1:1
   if(op==='cancel'){a.pending=null;return}
   if(!Number.isInteger(l)||l<0||l>3)return
   if(op==='deploy'&&Number.isInteger(k)&&k>=0&&k<types.length){a.pending={l,k};deployPending(a,d)}
   if(op==='rally'&&a.lock===0&&a.flag!==l){a.flag=l;a.lock=8}
   if(op==='strike'&&a.power>=100){
    if(k===undefined)k=0
    if(k===2){
     if(blocked(d,l,2)||blocked(d,l,1))return 'blocked'
     add(d,l,2);add(d,l,1);a.sent+=2
    }else if(k===0||k===1){
     const targets=units.filter(v=>v.d!==d&&Math.abs(v.l-l)<=k&&v.h>0)
     if(!targets.length)return 'empty'
     for(let v of targets)hurt(v,k===1?60:105,v.x,8+k)
    }else return
    eventsOut.push(['cast',d,l,k])
    a.power=0
   }
 }
 function blocked(d,l,k){
    return units.some(v=>v.h>0&&v.l===l&&v.d===d&&sameRank(v.k,k)&&(v.x-500)*d< -402)
 }
 function deployPending(a,d){
    if(!a.pending)return
    let {l,k}=a.pending,cost=types[k][1]
    if(a.mana+1e-8<cost||blocked(d,l,k))return
    a.mana-=cost;a.sent++;a.pending=null;add(d,l,k)
 }
 function step(){
   if(outcome!==null)return
   const dt=1/60
   moveShots(dt)
   for(let i=0;i<2;i++){
    let a=teams[i],d=i?-1:1
    a.mana=Math.min(10,a.mana+dt*.94*(a.house===2?1.15:1))
    a.power=Math.min(100,a.power+4*dt+1e-10)
    a.lock=a.lock<=dt+1e-8?0:a.lock-dt
    deployPending(a,d)
   }
   advance(dt)
   units=units.filter(v=>v.h>0)
   if(time>=160)finish()
 }
 function snapshot(){
  const events=eventsOut;eventsOut=[]
  return {time:round(time),hp:[...hp],teams:teams.map(t=>({...t,mana:round(t.mana),power:Math.floor(t.power),lock:round(t.lock)})),outcome,events,
   units:units.map(u=>[u.id,u.d,u.l,u.k,round(u.x),u.max,round(u.h),round(Math.max(0,u.cd)),round(Math.max(0,u.hit)),Math.sign(u.dx||0)]),
   shots:shots.map(s=>[s.id,s.k,round(s.from),round(s.to),s.target.l,round(s.age),round(s.span)])}
 }
 return {order,step,snapshot,get outcome(){return outcome}}
function impact(v,k,n,from){
 if(v.h<=0)return
 let amount=k===5&&v.k===2?n*1.35:k===1&&v.k===0?n*.75:n
 hurt(v,amount,from,k)
 if(k===5||k===7)for(let other of units)if(other!==v&&other.l===v.l&&other.d===v.d&&Math.abs(other.x-v.x)<(k===7?100:85))
  hurt(other,n*(k===7?.65:.7),from,k)
}
function moveShots(dt){
 let keep=[]
 for(let s of shots){
  s.age+=dt
  if(s.target.h>0)s.to=s.target.x
  if(s.age<s.span){keep.push(s);continue}
  if(s.target.h>0)impact(s.target,s.k,s.n,s.from)
  else {
   let nearby=units.find(u=>u.h>0&&u.d===s.target.d&&u.l===s.target.l&&Math.abs(u.x-s.to)<18)
   if(nearby)impact(nearby,s.k,s.n,s.from)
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
  const team=side(u.d),swift=u.l===team.flag&&team.house===2
  u.cd-=dt*(swift?1.2:1);u.hit-=dt;u.walk=false;u.dx=0
  if(dist<=t[5]){
   if(u.cd<=1e-8){
    let n=t[3]*(team.house===1?1.15:1)
    if(team.flag===u.l&&team.house===1)n*=1.3
    if(u.k===3&&enemy.k===4)n*=3
    if(u.k===4&&u.charge){n*=2.6;u.charge=false}
    
    if(u.k===1||u.k===5||u.k===7){
     shots.push({id:++serial,target:enemy,to:enemy.x,from:u.x,k:u.k,n,age:0,span:Math.max(.085,dist/(u.k===1?600:u.k===7?365:870))})
    }else attacks.push({enemy,n,from:u.x,k:u.k})
    u.cd=u.k===7?3.2:u.k===6?1.5:u.k===5?1.35:u.k===1?1.08:.8
   }
  }
  let speed=t[4]*(swift?1.35:1)*(time>=100?1.55:1)
  let stride=speed*dt
  // Bows can move towards each other. Reserve half the open space for each. 
  let step=dist<=t[5]?0:Math.max(0,Math.min((gap-30)*(u.k===1?.5:1),stride))
  u.dx=u.k===1?bowStep(u,step,lead,behind,dist,stride,escort):step
  u.walk=Math.abs(u.dx)>1e-6
  let remain=u.d===1?932-u.x:u.x-68
  if(u.dx>0&&u.dx>=remain)events.push({u,at:Math.max(0,remain/speed)})
 }
 for(let a of attacks)impact(a.enemy,a.k,a.n,a.from)
 for(let u of units)if(u.h>0)u.x+=u.dx*u.d
 events.sort((a,b)=>a.at-b.at)
 for(let i=0;i<events.length;){
  let at=events[i].at
  do{
   let u=events[i++].u
   if(u.h<=0)continue
   const damage=u.k===6?2:1
   eventsOut.push(["gate",u.d,u.l,damage])
   u.h=0
   let gate=u.d===1?1:0
   hp[gate]=Math.max(0,hp[gate]-damage)
  }while(i<events.length&&Math.abs(events[i].at-at)<1e-7)
  if(hp[0]!==hp[1]&&(Math.min(...hp)===0||time>=100)){
   time+=at;finish();return
  }
  if(!hp[0]&&!hp[1]){hp=[1,1];eventsOut.push(['tie'])}
 }
 time+=dt
 if(time>=100-1e-8&&time<100)time=100
 if(time>=100&&hp[0]!==hp[1])finish()
}

}
