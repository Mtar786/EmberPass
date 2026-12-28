'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const {setTimeout:delay}=require('node:timers/promises')
const {WebSocket}=require('ws')
const makeServer=require('./server')
const survival=require('./survival')

function advance(game,ticks){
 for(let t=0;t<ticks&&game.outcome===null;t++)game.step()
}

// Split four lanes across the party. Use the real simulation clock but skip rendering.
function defendWave(game){
 for(let tick=0;tick<120*60&&game.outcome===null;tick+=30){
  const {stand,teams,units}=game.snapshot()
  if(stand.gifts)return stand
  for(let i=0;i<teams.length;i++){
   const first=Math.floor(4*i/teams.length),end=Math.floor(4*(i+1)/teams.length)
   const threat=l=>units.filter(u=>u[2]===l).reduce((n,u)=>n-u[1]*u[6],0)
   const l=first+Number(end-first===2&&threat(first+1)>threat(first))
   const defended=units.some(u=>u[1]===1&&u[2]===l&&u[3]!==1)
   if(teams[i].power===100)game.order(i,{op:'strike',k:0,l})
   if(!teams[i].lock)game.order(i,{op:'rally',l})
   if(!teams[i].pending)game.order(i,{op:'deploy',k:defended?1:2,l})
  }
  advance(game,30)
 }
 assert.fail('Defenders did not reach the reward screen')
}

test('both armies defend the same gate with independent supply, rally, queue and powers',()=>{
 const g=survival([0,2]),before=g.snapshot()
 assert.equal(before.hp[0],6)
 for(const k of [-1,8,3.5,null,'1'])g.order(0,{op:'deploy',k,l:0})
 for(const l of [-1,4,1.5,null,'0'])g.order(1,{op:'deploy',k:1,l})
 assert.deepEqual(g.snapshot().teams,before.teams)
 for(let i=0;i<2;i++){
  g.order(i,{op:'rally',l:i})
  g.order(i,{op:'deploy',l:i,k:0})
  g.order(i,{op:'deploy',l:i,k:0})
 }
 g.order(0,{op:'cancel'})
 const {teams,units}=g.snapshot()
 for(let i=0;i<2;i++){
  const guard=units.find(u=>u[1]===1&&u[10]===i)
  assert.ok(guard&&guard[2]===i&&guard[4]<100)
  assert.equal(teams[i].mana,before.teams[i].mana-2)
  assert.equal(teams[i].flag,i)
  assert.equal(teams[i].sent,1)
 }
 assert.equal(teams[0].pending,null)
 assert.equal(teams[1].pending.l,1)
 advance(g,15*60)
 assert.equal(g.snapshot().teams[1].sent,2)
 g.order(1,{op:'strike',k:2,l:3})
 const cast=g.snapshot()
 assert.deepEqual(cast.teams.map(t=>t.power),[100,0])
 assert.deepEqual(cast.units.filter(u=>u[10]===1&&u[2]===3).map(u=>u[3]).sort(),[1,2])
 assert.ok(cast.events.some(e=>e[0]==='cast'&&e[4]===1))
})

test('team choices reject stale votes, freeze deployment and resolve disagreement or timeout once',()=>{
 const g=survival([0,1])
 const first=defendWave(g)
 assert.equal(first.cleared,1)
 const captain=first.captain
 assert.ok([0,1].includes(captain))
 const before=g.snapshot().teams
 g.order(1,{op:'deploy',k:0,l:3})
 for(const k of [null,-1,3,'0',.5])g.order(0,{op:'vote',wave:1,k})
 g.order(1,{op:'vote',wave:2,k:1})
 assert.deepEqual(g.snapshot().stand.votes,[null,null])
 assert.deepEqual(g.snapshot().teams,before)
 for(let i=0;i<2;i++)g.order(i,{op:'vote',wave:1,k:i})
 advance(g,1)
 let next=g.snapshot().stand
 assert.equal(next.n,2)
 assert.equal(next.lastGift,first.gifts[captain])
 const second=defendWave(g)
 assert.equal(second.captain,1-captain)
 g.order(0,{op:'vote',wave:1,k:1})
 g.order(1,{op:'vote',wave:2,k:2})
 assert.deepEqual(g.snapshot().stand.votes,[null,2])
 advance(g,16*60)
 next=g.snapshot().stand
 assert.equal(next.n,3)
 assert.equal(next.lastGift,second.gifts[2])
})

test('each army pairing can reach a Warden, retain a shared upgrade and eventually lose one gate',t=>{
 // Cycle the four starting lanes so the test covers every rotation without flaky results.
 let entry=0
 t.mock.method(Math,'random',()=>entry++%4/4)
 for(let a=0;a<3;a++)for(let b=0;b<3;b++){
  const g=survival([a,b])
  for(let wave=1;wave<=3;wave++){
   const r=defendWave(g)
   assert.equal(r.cleared,wave)
   for(let i=0;i<2;i++)g.order(i,{op:'vote',wave,k:0})
  }
  const {stand,units,teams}=g.snapshot()
  assert.equal(stand.n,4)
  assert.equal(stand.boost[0],2)
  assert.ok(teams.every(t=>t.sent>0))
  assert.ok(units.some(u=>u[10]===-1&&u[11]===true))
  advance(g,300*60)
  assert.equal(g.outcome,-1)
  assert.equal(g.snapshot().hp[0],0)
 }
})

test('larger parties face larger waves, wait for all votes and favor a majority over the captain',t=>{
 t.mock.method(Math,'random',()=>0)
 const duo=survival([1,1]).snapshot()
 let total=duo.stand.total,health=duo.units[0][5],bossHealth=0
 for(const size of [3,4]){
  const g=survival(Array(size).fill(1))
  const {stand:first,units}=g.snapshot()
  assert.equal(new Set(units.map(u=>u[2])).size,size)
  assert.ok(units[0][5]>health)
  health=units[0][5]
  assert.ok(first.total>total)
  total=first.total
  const gift=defendWave(g)
  assert.equal(gift.votes.length,size)
  assert.equal(gift.captain,0)
  for(let i=0;i<size-1;i++)g.order(i,{op:'vote',wave:1,k:i===0?0:1})
  assert.equal(g.snapshot().stand.n,1)
  g.order(size-1,{op:'vote',wave:1,k:1})
  const next=g.snapshot().stand
  assert.equal(next.lastGift,gift.gifts[1])
  assert.equal(next.captain,1)
  assert.deepEqual(next.votes,Array(size).fill(null))
  const second=defendWave(g)
  // A 2:2 tie or three different votes both defer to player two.
  for(let i=0;i<size;i++)g.order(i,{op:'vote',wave:2,k:i%(size===4?2:3)})
  assert.equal(g.snapshot().stand.lastGift,second.gifts[1])
  const third=defendWave(g)
  assert.equal(third.captain,2)
  g.order(size-1,{op:'vote',wave:3,k:0})
  advance(g,15*60)
  const boss=g.snapshot()
  assert.equal(boss.stand.lastGift,third.gifts[0])
  assert.equal(boss.stand.captain,3%size)
  const warden=boss.units.find(u=>u[11])
  assert.ok(warden[5]>bossHealth)
  bossHealth=warden[5]
 }
})

async function roomServer(t){
 const {server,rooms,stop}=makeServer()
 t.after(stop)
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='127.0.0.1:'+server.address().port
 async function connect(){
  const ws=new WebSocket('ws://'+host+'/battle',{origin:'http://'+host})
  const messages=[]
  ws.on('message',data=>messages.push(JSON.parse(data)))
  await once(ws,'open')
  function send(op,data={}){ws.send(JSON.stringify({op,...data}))}
  async function until(type,accept=()=>true){
   const deadline=Date.now()+6000
   while(Date.now()<deadline){
    const i=messages.findIndex(m=>m.type===type&&accept(m))
    if(i>=0)return messages.splice(i,1)[0]
    await delay(10)
   }
   assert.fail('Missing '+type+' message, last reply was '+JSON.stringify(messages.at(-1))?.slice(0,180))
  }
  return {ws,send,until}
 }
 return {rooms,connect}
}

for(const size of [3,4])test(size+' seats survive lobby changes, resume and share commands in play',async t=>{
 const {rooms,connect}=await roomServer(t)
 const host=await connect()
 host.send('create',{coop:true})
 const {code}=await host.until('seat')
 const peers=[],keys=[]
 async function join(){
  const peer=await connect()
  peer.send('join',{code,house:0})
  const {key,index}=await peer.until('seat')
  assert.equal(index,rooms.get(code).seats.length-1)
  peers.push(peer);keys.push(key)
 }
 for(let i=1;i<size;i++)await join()
 host.send('leave')
 for(const [i,peer] of peers.entries()){
  const seat=await peer.until('seat',m=>m.index===i)
  assert.equal(seat.key,keys[i])
  peer.send('pick',{house:i%3})
 }
 await join()
 if(size===4){
  const fifth=await connect()
  fifth.send('join',{code})
  assert.match((await fifth.until('error')).message,/taken|full/i)
 }
 const last=size-1
 const houses=peers.map((_,i)=>i===last?0:i)
 const lobby=await peers[last].until('room',m=>m.players.length===size&&m.players.every((p,i)=>p.house===houses[i]))
 assert.deepEqual(lobby.players.map(p=>p.house),houses)
 for(const peer of peers.slice(0,last))peer.send('ready')
 const waiting=await peers[last].until('room',m=>m.players.filter(p=>p.ready).length===last)
 assert.equal(waiting.phase,'lobby')
 peers[last].send('ready')
 await peers[0].until('room',m=>m.phase==='count')
 rooms.get(code).count=1 // Full countdown exercised by the duo test.
 await peers[last].until('room',m=>m.phase==='play')
 peers[last].ws.terminate()
 await peers[0].until('room',m=>m.players[last]?.online===false)
 peers[last]=await connect()
 peers[last].send('resume',{code,key:keys[last]})
 assert.equal((await peers[last].until('seat')).index,last)
 peers[last].send('mark',{l:last})
 for(const [i,peer] of peers.entries()){
  const mark=await peer.until('mark')
  assert.equal(mark.index,last)
  assert.equal(mark.l,last)
  peer.send('deploy',{k:0,l:i})
  peer.send('deploy',{k:0,l:i})
 }
 for(const peer of peers){
  const f=await peer.until('frame',m=>m.teams.every(team=>team.sent===2))
  assert.equal(f.teams.length,size)
  for(let i=0;i<size;i++)assert.equal(f.units.filter(u=>u[10]===i&&u[2]===i).length,2)
 }
 peers[last].send('leave')
 for(const peer of peers.slice(0,last))await peer.until('closed')
 assert.equal(rooms.has(code),false)
})

test('private survival code, two allied clients, paused draft, resume, defeat and fresh rematch',{timeout:25000},async t=>{
 const {rooms,connect}=await roomServer(t)
 const a=await connect(),b=await connect()
 a.send('create',{coop:true,house:0})
 const {code}=await a.until('seat')
 assert.match(code,/^[A-Z2-9]{6}$/)
 b.send('join',{code,house:1})
 const {key,index}=await b.until('seat')
 assert.equal(index,1)
 const lobby=await a.until('room',r=>r.players.length===2)
 assert.equal(lobby.coop,true)
 assert.deepEqual(lobby.players.map(p=>p.house),[0,1])
 const other=await connect()
 other.send('create')
 const rival=await other.until('seat')
 assert.notEqual(code,rival.code)
 assert.ok(!(await other.until('room')).coop)
 a.send('ready');b.send('ready')
 await a.until('room',r=>r.phase==='count')
 const third=await connect()
 third.send('join',{code})
 await third.until('error')
 assert.equal(rooms.get(code).seats.length,2)
 await b.until('room',r=>r.phase==='play')
 b.send('mark',{l:4})
 b.send('mark',{l:2})
 for(const peer of [a,b]){
  const mark=await peer.until('mark')
  assert.equal(mark.index,1)
  assert.equal(mark.l,2)
 }
 a.send('deploy',{k:0,l:0})
 b.send('deploy',{k:2,l:2})
 const sent=m=>m.teams.every(team=>team.sent===1)
 const [fa,fb]=await Promise.all([a.until('frame',sent),b.until('frame',sent)])
 for(const f of [fa,fb]){
  assert.equal(f.stand.n,1)
  for(const i of [0,1])assert.ok(f.units.some(u=>u[1]===1&&u[2]===i*2&&u[10]===i))
 }
 const game=rooms.get(code).game
 const gift=defendWave(game)
 await a.until('frame',m=>m.stand.gifts)
 a.send('vote',{wave:1,k:1})
 await b.until('frame',m=>m.stand.votes?.[0]===1)
 b.ws.terminate()
 await a.until('room',m=>m.players[1]?.online===false)
 const left=game.snapshot().stand.remaining
 // The countdown is rounded to whole seconds. Wait long enough to detect an unpaused draft.
 await delay(1100)
 assert.equal(game.snapshot().stand.remaining,left)
 const back=await connect()
 back.send('resume',{code,key})
 assert.equal((await back.until('seat')).index,1)
 assert.equal((await back.until('room')).coop,true)
 assert.equal((await back.until('frame')).stand.votes[0],1)
 back.send('vote',{wave:1,k:1})
 for(const peer of [a,back]){
  const m=await peer.until('frame',m=>m.stand.n===2)
  assert.equal(m.stand.lastGift,gift.gifts[1])
 }
 advance(game,300*60)
 assert.equal(game.outcome,-1)
 for(const peer of [a,back]){
  const result=await peer.until('room',m=>m.phase==='over')
  assert.equal(result.winner,-1)
  assert.ok(result.players.every(p=>p.wins===0&&!p.ready))
 }
 a.send('ready');back.send('ready')
 await a.until('room',m=>m.round===2&&m.phase==='count')
 const reset=await back.until('frame',m=>m.stand.n===1&&m.teams.every(t=>t.sent===0))
 assert.equal(reset.hp[0],6)
 assert.equal(reset.stand.cleared,0)
 assert.ok(reset.teams.every(t=>t.sent===0))
 assert.notEqual(rooms.get(code).game,game)
 back.send('leave')
 await a.until('closed')
 assert.equal(rooms.has(code),false)
 assert.equal(rooms.size,1)
 assert.equal(rooms.get(rival.code).phase,'lobby')
})
