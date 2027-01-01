'use strict'
const {randomInt}=require('node:crypto')
const inside=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
// In the story the room, not the host's solo save, owns all chapter rewards.
const gifts=[[2,1],[3,0],[1,2],[0,3],[4,5]]
function roadStart(){
 return {road:true,stage:0,level:1,up:[0,0,0,0],extra:null,lastGift:-1}
}
function roadNext(defense,votes,captain){
 const difference=votes.reduce((total,v)=>total+(v===0?1:v===1?-1:0),0)
 // In a tie, use the first vote starting at the rotating captain.
 let choice=difference<0?1:0
 if(difference===0){
  for(let i=0;i<votes.length;i++){
   const v=votes[(i+captain)%votes.length]
   if(v!==-1){choice=v;break}
  }
 }
 const reward=gifts[defense.stage][choice]
 const stage=defense.stage+1,up=defense.up.slice()
 if(reward<4)up[reward]++
 return {road:true,stage,level:1+Math.floor(stage/2),up,extra:reward>=4?reward:null,lastGift:reward}
}
function defenseConfig(value){
 if(!value||!inside(value.stage,0,5)||!inside(value.level,1,3))return null
 if(!Array.isArray(value.up)||value.up.length!==4||!value.up.every(n=>inside(n,0,2)))return null
 return {stage:value.stage,level:value.level,up:value.up.slice()}
}

// The browser and server execute the same seeded battle. A complete ordered
// input log plus the current tick is enough to recover even if frames drop.
// Commands at tick N execute after step N, before step N + 1.
function createSiege(defense,players,round){
 const config={...defense,players,seed:randomInt(1,0x7fffffff)}
 const game=require('./clash')(config)
 const orders=[]
 let tick=0
 const deployTicks=15*30
 const counts=Array(players).fill(0)
 return {
  get outcome(){return game.phase==='victory'?0:game.phase==='lost'?-1:null},
  get wall(){return game.wall},
  get kills(){return game.kills},
  snapshot(){return {type:'siege',round,config,tick,orders:orders.slice()}},
  order(i,m){
   if(this.outcome!==null||!inside(i,0,players-1)||!inside(m.k,0,4))return false
   if(m.round!==undefined&&m.round!==round)return false
   // Bound the replay log even if a client spams deploy/undo until the horn.
   if(tick<deployTicks&&counts[i]>=100)return false
   if(m.k!==4&&(!Number.isFinite(m.x)||!Number.isFinite(m.y)))return false
   const x=m.k===4?0:Math.round(m.x),y=m.k===4?0:Math.round(m.y)
   if(!inside(x,0,1200)||!inside(y,0,760))return false
   if(!game.order(i,m.k,x,y))return false
   orders.push([tick,i,m.k,x,y])
   counts[i]++
   return true
  },
  step(){
   if(this.outcome!==null)return
   tick++
   if(tick===deployTicks)game.begin()
   else if(tick>deployTicks)game.step(1/30)
  }
 }
}
module.exports={createSiege,defenseConfig,roadStart,roadNext}

