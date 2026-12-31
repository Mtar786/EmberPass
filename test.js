'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const {WebSocket}=require('ws')
const makeServer=require('./server')
const play=require('./arena')
test('both seats can deploy guard and archer in one tick, orders cost supply, rally locks',()=>{
 const game=play([0,0])
 for(let i=0;i<2;i++){
  for(let k of [1,0])game.order(i,{op:'deploy',k,l:0})
  game.order(i,{op:'deploy',k:8,l:1})
  game.order(i,{op:'deploy',k:0,l:-1})
  game.order(i,{op:'deploy',k:5,l:0})
  game.order(i,{op:'rally',l:2})
  game.order(i,{op:'rally',l:3})
  game.order(i,{op:'strike',l:0})
 }
 for(let a of game.snapshot().teams){
  assert.equal(a.mana,2);assert.equal(a.power,50);assert.equal(a.flag,2)
  assert.equal(a.sent,2);assert.deepEqual(a.pending,{k:5,l:0})
 }
 for(let i=0;i<2;i++)game.order(i,{op:'cancel'})
 for(let n=0;n<200;n++)game.step()
 let {units,teams}=game.snapshot()
 for(let i=0;i<2;i++){
  let [bow,guard]=units.filter(u=>u[0]>10&&u[1]===(i?-1:1))
  assert((guard[4]-bow[4])*guard[1]>70);assert.equal(teams[i].pending,null)
 }
})
test('switching seats mirrors gates and results for all nine army pairings',()=>{
 function trial(a,b,swap,siege){
  let match=play(swap?[b,a]:[a,b])
  for(let tick=0;tick<9700&&match.outcome===null;tick++){
   if(tick%90===0)for(let i=0;i<2;i++){
    let j=tick/90,d=swap?1-i:i,l=(j*3+i)%4
    match.order(d,{op:'deploy',l,k:(j+i)%(siege?8:6)})
    if(j%4===0)match.order(d,{op:'rally',l})
    if(j%7===0)match.order(d,{op:'strike',l,k:siege?(j+i)%3:0})
   }
   match.step()
  }
  const {hp,time,outcome}=match.snapshot()
  assert.notEqual(outcome,null)
  return [swap?hp.reverse():hp,time,swap&&outcome>=0?1-outcome:outcome]
 }
 for(let siege of [false,true])for(let a=0;a<3;a++)for(let b=0;b<3;b++)
  assert.deepEqual(trial(a,b,true,siege),trial(a,b,false,siege))
})
test('same-army idle games end in a draw instead of running forever',()=>{
 for(let i=0;i<3;i++){
  const g=play([i,i])
  for(let j=0;j<9700;j++)g.step()
  assert.equal(g.outcome,-1)
 }
})

function advanceTicks(game,n){
 for(let j=0;j<n;j++)game.step()
}
test('a ram costs six supply and removes two points from the opposing gate',()=>{
 for(let i of [0,1]){
  const g=play([2,2])
  g.order(i,{op:'deploy',k:6,l:0})
  let s=g.snapshot()
  assert.equal(s.teams[i].mana,1)
  assert.equal(s.units.at(-1)[5],230)
  advanceTicks(g,2100)
  s=g.snapshot()
  assert.deepEqual(s.hp,i?[4,6]:[6,4])
  assert.deepEqual(s.events.filter(e=>e[0]==='gate'),[['gate',i?-1:1,0,2]])
 }
})
test('catapult boulders travel before striking and splash nearby troops in the target lane',()=>{
 const g=play([2,2])
 g.order(0,{op:'deploy',k:7,l:0})
 assert.equal(g.snapshot().teams[0].mana,1)
 for(let j=0;j<2;j++)g.order(1,{op:'deploy',k:0,l:0})
 advanceTicks(g,430)
 const shot=g.snapshot().shots.find(s=>s[1]===7)
 assert.ok(shot)
 assert.ok(Math.abs(shot[6]-285/365)<.01)
 advanceTicks(g,270)
 const s=g.snapshot(),guards=s.units.filter(u=>u[1]===-1&&u[2]===0)
 assert.deepEqual(guards.map(u=>u[6]),[1,100-51*.65])
 assert.equal(s.events.filter(e=>e[0]==='hit'&&e[1]===7&&e[3]===0).length,3)
})
test('Meteor remains the default, Volley covers neighboring lanes only, invalid or empty casts keep power',()=>{
 for(let i of [0,1])for(let volley of [false,true]){
  const g=play([2,2])
  const cast={op:'strike',l:1}
  if(volley)cast.k=1
  advanceTicks(g,750)
  g.snapshot()
  g.order(i,cast)
  assert.equal(g.snapshot().teams[i].power,100)
  for(let l=0;l<4;l++)g.order(1-i,{op:'deploy',l,k:0})
  for(let k of [null,-1,3,1.5,'1'])g.order(i,{...cast,k})
  assert.equal(g.snapshot().teams[i].power,100)
  g.order(i,cast)
  g.order(i,cast)
  const s=g.snapshot()
  assert.equal(s.teams[i].power,0)
  assert.deepEqual(s.events.filter(e=>e[0]==='cast'),[['cast',i?-1:1,1,+volley]])
  assert.deepEqual(s.units.filter(u=>u[0]>10).map(u=>Math.max(0,u[6])),volley?[40,40,40,100]:[100,0,100,100])
 }
})
test('reinforcements spawn together for free only when both ranks are open, even alongside a catapult',()=>{
 for(let k of [0,1,7]){
  const g=play([2,2])
  const cast={op:'strike',k:2,l:0}
  advanceTicks(g,750)
  g.order(1,{op:'deploy',k,l:0})
  if(k!==7){
   g.order(1,cast)
   const blocked=g.snapshot()
   assert.equal(blocked.teams[1].power,100)
   assert.equal(blocked.teams[1].sent,1)
   assert.ok(!blocked.events.some(e=>e[0]==='cast'))
   advanceTicks(g,60)
  }
  const mana=g.snapshot().teams[1].mana
  g.order(1,cast)
  const s=g.snapshot()
  assert.deepEqual(s.units.slice(-2).map(u=>u.slice(1,5)),[[-1,0,2,932],[-1,0,1,932]])
  assert.equal(s.teams[1].power,0)
  assert.equal(s.teams[1].sent,3)
  assert.equal(s.teams[1].mana,mana)
  assert.deepEqual(s.events,[['cast',-1,0,2]])
 }
})
test('private room, full/invalid code, reconnect, frozen clock, forfeit and cleanup',{timeout:15000},async t=>{
 const {server,rooms,stop}=makeServer()
 t.after(stop)
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 let host='127.0.0.1:'+server.address().port
 const start=await fetch('http://'+host)
 assert.match(await start.text(),/const hosted=true/)
 async function client(){
  const ws=new WebSocket('ws://'+host+'/battle',{origin:'http://'+host})
  const queue=[]
  ws.on('message',data=>queue.push(JSON.parse(data)))
  await once(ws,'open')
  return {ws,send:(op,args={})=>ws.send(JSON.stringify({op,...args})),until:async(type,fn=()=>true)=>{
   for(let j=0;j<550;j++){
    const i=queue.findIndex(m=>m.type===type&&fn(m))
    if(i>=0)return queue.splice(i,1)[0]
    await new Promise(resolve=>setTimeout(resolve,10))
   }
   throw Error('No '+type+' message')
  }}
 }
 const a=await client(),b=await client(),extra=await client()
 a.send('create',{house:1})
 const {code}=await a.until('seat')
 b.send('join',{code,house:2})
 const {key}=await b.until('seat')
 extra.send('join',{code})
 assert.match((await extra.until('error')).message,/taken/)
 const fake=await client()
 fake.send('resume',{code,key:'wrong'})
 assert.match((await fake.until('error')).message,/expired/)
 const missing=await client()
 missing.send('join',{code:'BAD'})
 assert.match((await missing.until('error')).message,/not found/)
 a.send('ready');b.send('ready')
 await a.until('room',m=>m.phase==='play')
 b.send('deploy',{k:4,l:3})
 const frame=await a.until('frame',m=>m.teams[1].sent===1)
 assert.equal(frame.teams[1].mana,undefined)
 a.send('deploy',{k:7,l:3})
 await b.until('frame',m=>m.units.some(u=>u[1]===1&&u[3]===7&&u[2]===3))
 b.ws.terminate()
 await a.until('room',m=>m.players[1]?.online===false)
 let g=rooms.get(code).game,stamp=g.snapshot().time
 await new Promise(resolve=>setTimeout(resolve,150))
 assert.equal(g.snapshot().time,stamp)
 const back=await client()
 back.send('resume',{code,key});assert.equal((await back.until('seat')).index,1)
 await back.until('frame',m=>m.time>stamp)
 back.send('leave')
 assert.equal((await a.until('room',m=>m.phase==='over')).winner,0)
 await a.until('closed');assert.equal(rooms.size,0)
})


test('campaign Warden medals, online arena rotation and recovery before lobby sync',()=>{
 const {readFileSync}=require('node:fs')
 const {runInNewContext}=require('node:vm')
 const ctx=new Proxy({},{get:()=>()=>ctx})
 const canvas={getContext:()=>ctx}
 const callbacks=[],sockets=[]
 class Socket{
  constructor(){sockets.push(this)}
  send(value){this.last=JSON.parse(value)}
  close(){}
 }
 const browser={hosted:true,document:{querySelector:()=>canvas,createElement:()=>canvas},
  requestAnimationFrame(){},localStorage:{getItem(){return null},setItem(){}},location:{hash:'',protocol:'https:',host:'localhost'},
  WebSocket:Socket,setTimeout(fn,ms){callbacks.push({fn,ms})},clearTimeout(){},setInterval(){},clearInterval(){},performance:{now:()=>100},assert}
 const source=readFileSync(require.resolve('./client.js'),'utf8')
 runInNewContext(source+`
 chapter=null;stage=5;save.won=[0,1,2,3,4];reset();hp=[4,0];time=68;heldLine=false
 finish();assert.equal(medals(5),1)
 reset();hp=[4,0];time=85;heldLine=true;finish();assert.equal(medals(5),5)
 assert.equal(new Set(Array.from({length:6},(_,i)=>roomArena('ABCDEF',i+1))).size,6)
 goMap();onlineMenu();connect('create')
 `,browser)
 const first=sockets[0]
 first.readyState=1;first.onopen()
 first.onmessage({data:JSON.stringify({type:'seat',index:0,key:'mock-ticket',code:'ABCDEF'})})
 first.onclose({code:1006})
 callbacks.find(c=>c.ms===1000).fn()
 assert.equal(sockets.length,2)
 sockets[1].readyState=1;sockets[1].onopen()
 assert.equal(sockets[1].last.op,'resume')
 assert.equal(sockets[1].last.code,'ABCDEF')
})


test('campaign paths, save compatibility, commander orders, siege, interrupts and shared keyboard',()=>{
 const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm')
 const source=readFileSync(require.resolve('./client.js'),'utf8')
 const ctx=new Proxy({},{get:()=>()=>ctx}),canvas={getContext:()=>ctx}
 let data={ember4:JSON.stringify({house:0,won:[1,2,3,4],level:[1,1,0],coins:3})}
 const browser={hosted:false,document:{querySelector:()=>canvas,createElement:()=>canvas},requestAnimationFrame(){},
  localStorage:{getItem:k=>data[k]??null,setItem(k,v){data[k]=v}},assert}
 runInNewContext(source+`
 chapter=null
 assert(!damagedSave);assert.equal(save.won.length,4)
 assert(unlocked(4,[1])&&unlocked(3,[2])&&!unlocked(5,[0,1,3,4]))
 stage=4;reset();assert.equal(mana,8);assert.equal(power,75);assert.equal(count(),8)
 state='play';units=[];power=100;lane=1
 for(let l=0;l<4;l++)add(-1,l,2)
 key('KeyE');key('KeyX')
 assert.equal(power,0)
 for(let u of units)assert.equal(u.max-u.h,u.l<3?60:0)
 key('KeyE');power=100;key('KeyX')
 assert.equal(mana,8);assert.equal(units.length,6);assert.equal(power,0)
 power=100;key('KeyX');assert.equal(power,100)
 units=[];add(1,1,6,931.95);advance(1/60);assert.equal(hp[1],4)
 units=[];add(-1,3,2,600,true);add(1,3,0,500)
 units[0].h=100;channelWarden(.01);assert(units[0].cast>3);channelWarden(3.6)
 assert(units[1].ice>1)
 units=[];stage=5;add(-1,1,2,600,true);add(1,1,0,500)
 units[0].h=90;channelWarden(.01);command=0;special();channelWarden(4)
 assert.equal(units.length,1);assert.equal(units[0].h,units[0].max)
 goMap();key('KeyC');assert(stand.partner);assert.equal(mana,9);assert.equal(power,65)
 key('KeyG');assert.equal(state,'play');assert.equal(mana,6);assert.equal(lane,1)
 assert(units.some(u=>u.l===2&&u.k===1&&u.d===1))
 key('KeyD');key('KeyW');key('KeyG');assert.equal(mana,2);assert.equal(choice,0)
 key('KeyP');key('KeyG');assert.equal(mana,2);key('KeyP')
 assert.equal(regaliaId(),0);cycleRegalia();assert.equal(regaliaId(),1)
 net={};assert.equal(regaliaId(),0);net=null
 draw()
 `,browser)
 assert.equal(JSON.parse(data.ember4).regalia,1)
})

test('campaign rewards, limited starting supply bonus and conquest flare',()=>{
 const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm')
 const ctx=new Proxy({},{get:()=>()=>ctx}),canvas={getContext:()=>ctx}
 const browser={hosted:false,document:{querySelector:()=>canvas,createElement:()=>canvas},requestAnimationFrame(){},
  localStorage:{getItem:()=>null,setItem(){}},assert}
 runInNewContext(readFileSync(require.resolve('./client.js'),'utf8')+`
 draw();assert.equal(chapter.page,'story')
 assert(winRoad(0));assert(!winRoad(0));assert.deepEqual([...save.road],[-1]);draw()
 key('KeyC');key('Enter')
 assert(!chapter&&!map&&state==='ready')
 assert.equal(mana,8)
 const enemy=units.find(u=>u.l===1&&u.d<0&&u.k===0)
 key('Space');assert.equal(flare.l,-1)
 key('ArrowRight');key('Space');assert.equal(flare.l,1)
 assert.equal(enemy.h,enemy.max-55)
 assert.equal(kills,1)
 send(0,0);send(0,1);assert.equal(flare.l,1)
 reset();assert.equal(flare.l,-1)
 hp=[6,0];time=65;finish();draw();goMap()
 stage=0;enter();assert.equal(mana,7)
 goMap();tryStand();assert.equal(flare,null)
 `,browser)
})

test('kingdom spending, heroes, rare events and counterattack rewards stay in campaign',()=>{
 const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm')
 const ctx=new Proxy({},{get:()=>()=>ctx}),canvas={getContext:()=>ctx}
 const browser={hosted:false,document:{querySelector:()=>canvas,createElement:()=>canvas},requestAnimationFrame(){},
  localStorage:{getItem:()=>null,setItem(){}},assert}
 runInNewContext(readFileSync(require.resolve('./client.js'),'utf8')+`
 chapter=null;save.won=[0,1];initRealm()
 key('KeyB');draw();key('Digit1');key('Digit2');key('Digit2');key('Enter')
 assert(!kingdomOpen);assert.equal(save.haven,1);assert.equal(save.watch,1)
 stage=0;enter();assert.equal(mana,7.25);assert.equal(power,55)
 assert.equal(mission.defense,1);assert(units.some(u=>u.shade===1))
 key('KeyB');key('KeyB');assert.equal(deployed,1)
 assert(units.some(v=>v.ice===2));assert.equal(mana,7.25)
 hp=[0,2];finish();assert.equal(save.defended,0);assert.equal(save.won.length,2)
 reset();hp=[6,0];finish();assert.equal(save.coins,0)
 assert(secureCity(0));assert(!secureCity(0));assert(!secureCity(5))
 assert.equal(save.coins,2);assert.equal(heroLevel(),2)
 reset();assert(!mission.defense);hp=[6,0];finish();assert.equal(save.coins,2)
 save.house=1;reset();callHero();assert(units.some(v=>v.h===v.max-34))
 save.house=2;reset();let guard=units.find(v=>v.d===1&&v.l===1)
 guard.h-=60;callHero();assert.equal(guard.h,guard.max-16)
 mission.star=1;time=8;mana=1;power=10;starOrder(1);starOrder(1)
 assert.equal(mana,4);assert.equal(power,30)
 mission.claimed=false;mission.bell=0;time=26;flag=0
 listenForBell();listenForBell();assert.equal(power,45);assert.equal(guard.h,guard.max)
 save.won=[0,1,2,3];stage=1;reset();assert(units.some(v=>v.shade===2))
 tryStand();assert.equal(mission,null);callHero();assert.equal(deployed,0)
 assert.equal(mana,9);assert.equal(power,65)
 `,browser)
})

test('river story, pending rewards and conquest ranks survive old or partial saves',()=>{
 const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm')
 const ctx=new Proxy({},{get:()=>()=>ctx}),canvas={getContext:()=>ctx}
 const browser={hosted:false,document:{querySelector:()=>canvas,createElement:()=>canvas},requestAnimationFrame(){},
  localStorage:{getItem:()=>null,setItem(){}},assert}
 runInNewContext(readFileSync(require.resolve('./client.js'),'utf8')+`
 key('Enter');assert(chapter.film)
 for(const t of [1,5,9]){chapter.film.t=t;draw()}
 chapter.film.replay=true;key('Escape');assert(!chapter.film)
 save.road=[2,0,-1,3];roadProgress();assert.deepEqual([...save.road],[2,0,-1])
 save.won=[0,1,2,3];save.level=[3,0,1];initRealm()
 assert.deepEqual([...save.level],[3,2,2])
 assert.deepEqual([...save.road],[2,0,-1])
 draw();key('KeyC');draw();key('KeyO');draw();key('Escape');assert(!toolsOpen)
 opening();runFilm(true);chapter.film.t=5;draw();key('Escape');assert(!chapter.film)
 `,browser)
})
