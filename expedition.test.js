'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const {setTimeout:delay}=require('node:timers/promises')
const {WebSocket}=require('ws')
const makeServer=require('./server')
const survival=require('./survival')

// Cover separate lanes, send an archer behind each knight, use a power when charged.
// Accelerate only the clock. The same orders and damage logic drive browser games.
function conquer(g,size){
 const captured=[],wardens=new Set()
 let breaches=0
 for(let tick=0;tick<60*480;tick+=30){
  const {stand:r,teams,units,events,hp}=g.snapshot()
  assert.equal(r.campaign,true)
  assert.equal(r.stage,r.n-1)
  assert.ok(r.n>=1&&r.n<=6)
  for(const u of units)if(u[11])wardens.add(r.n)
  for(const e of events)if(e[0]==='gate'&&e[1]===1)breaches+=e[3]
  assert.equal(hp[1],Math.max(0,size-breaches))
  if(r.gifts||g.outcome!==null){
   assert.equal(r.cleared,r.n)
   assert.equal(r.plan.length,0)
   assert.ok(units.every(u=>u[1]===1))
   assert.equal(hp[1],0)
   captured.push(r.stage)
   if(!r.gifts)break
   assert.ok(r.n<6)
   for(let i=0;i<size;i++)g.order(i,{op:'vote',wave:r.n,k:hp[0]<=3?2:0})
   breaches=0
   assert.equal(g.snapshot().hp[1],size)
  }else for(let i=0;i<size;i++){
   const first=Math.floor(4*i/size),end=Math.floor(4*(i+1)/size)
   const threat=l=>units.filter(u=>u[2]===l).reduce((n,u)=>n-u[1]*u[6],0)
   const l=first+Number(end-first===2&&threat(first+1)>threat(first))
   const defended=units.some(u=>u[1]===1&&u[2]===l&&u[3]!==1)
   if(teams[i].power===100)g.order(i,{op:'strike',k:0,l})
   if(!teams[i].lock)g.order(i,{op:'rally',l})
   if(!teams[i].pending)g.order(i,{op:'deploy',k:defended?1:2,l})
  }
  for(let i=0;i<30;i++)g.step()
 }
 assert.deepEqual(captured,[0,1,2,3,4,5])
 assert.deepEqual([...wardens],[5,6])
 assert.equal(g.outcome,0)
 const victory=g.snapshot()
 assert.equal(victory.stand.gifts,null)
 assert.equal(victory.stand.boost[0],5)
 g.order(0,{op:'deploy',k:0,l:2})
 g.order(0,{op:'vote',wave:6,k:1})
 g.step()
 assert.deepEqual(g.snapshot(),victory)
}

test('conquest scales all six keeps and ends after the Citadel without a seventh round',t=>{
 let entry=0
 t.mock.method(Math,'random',()=>entry++%4/4)
 let total=0
 for(const size of [2,3,4]){
  const game=survival([0,1,2,0].slice(0,size),true)
  const initial=game.snapshot()
  assert.deepEqual(initial.hp,[6,size])
  assert.ok(initial.stand.total>total)
  total=initial.stand.total
  conquer(game,size)
 }
})

test('the last defender falling does not capture an unbreached keep',t=>{
 t.mock.method(Math,'random',()=>0)
 const g=survival([1,1,1,1],true)
 // Four Volleys stop all but one knight. He crosses our gate, ending the assault.
 for(let i=0;i<60*15;i++)g.step()
 for(let id=0;id<4;id++)g.order(id,{op:'strike',k:1,l:1+id%2})
 for(let i=0;i<60*8;i++)g.step()
 const s=g.snapshot()
 assert.equal(s.stand.plan.length,0)
 assert.equal(s.units.length,0)
 assert.equal(s.stand.cleared,0)
 assert.equal(s.stand.gifts,null)
 assert.deepEqual(s.hp,[5,4])
 assert.equal(g.outcome,null)
 for(let i=0;i<2;i++)g.order(i,{op:'deploy',k:6,l:i})
 for(let i=0;i<60*30;i++)g.step()
 assert.equal(g.snapshot().stand.cleared,1)
 assert.equal(g.snapshot().hp[1],0)
})

test('private campaign keeps its mode on join, victory, rematch and team defeat',async t=>{
 t.mock.method(Math,'random',()=>.5)
 const {server,rooms,stop}=makeServer()
 t.after(stop)
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='127.0.0.1:'+server.address().port
 async function join(data){
  const ws=new WebSocket('ws://'+host+'/battle',{origin:'http://'+host})
  const messages=[]
  ws.on('message',m=>messages.push(JSON.parse(m)))
  await once(ws,'open')
  const send=m=>ws.send(JSON.stringify(m))
  async function wait(type,match=()=>true){
   const deadline=Date.now()+4000
   while(Date.now()<deadline){
    const i=messages.findIndex(m=>m.type===type&&match(m))
    if(i>=0)return messages.splice(i,1)[0]
    await delay(10)
   }
   assert.fail('Timed out waiting for '+type)
  }
  send(data)
  return {send,wait,seat:await wait('seat')}
 }
 const a=await join({op:'create',campaign:true,house:0})
 const {code}=a.seat
 const team=[a]
 for(const house of [1,2,0])team.push(await join({op:'join',code,house,campaign:false}))
 const r=rooms.get(code)
 async function start(round){
  for(const p of team)p.send({op:'ready'})
  await a.wait('room',m=>m.phase==='count'&&m.round===round)
  r.count=1
  await a.wait('room',m=>m.phase==='play'&&m.round===round)
 }
 for(const p of team){
  assert.ok(p.seat.coop&&p.seat.campaign)
  assert.ok((await p.wait('room',m=>m.players.length===4)).campaign)
 }
 await start(1)
 conquer(r.game,4)
 for(const p of team){
  const final=await p.wait('frame',m=>m.outcome===0)
  assert.equal(final.stand.cleared,6)
  const win=await p.wait('room',m=>m.phase==='over')
  assert.equal(win.winner,0)
  assert.ok(win.players.every(s=>s.wins===1&&!s.ready))
 }
 await start(2)
 assert.deepEqual(r.game.snapshot().hp,[6,4])
 for(let i=0;i<60*90&&r.game.outcome===null;i++)r.game.step()
 for(const p of team){
  const loss=await p.wait('room',m=>m.phase==='over'&&m.round===2)
  assert.equal(loss.winner,-1)
  assert.ok(loss.players.every(s=>s.wins===1))
 }
 const other=await join({op:'create',campaign:'true'})
 assert.ok(!other.seat.campaign&&!other.seat.coop)
})
