'use strict'
const {randomInt}=require('node:crypto')
const inside=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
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
module.exports={createSiege,defenseConfig}

