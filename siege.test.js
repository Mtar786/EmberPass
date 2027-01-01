'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const {setTimeout:delay}=require('node:timers/promises')
const {WebSocket}=require('ws')
const {createSiege,defenseConfig}=require('./siege-server')
const makeServer=require('./server')

const city={stage:3,level:2,up:[2,1,1,0]}
const deploy=(i,k=0)=>({op:'siege',k,x:352.4,y:280.5+i*68})

// Rebuild a client solely from the latest message, as on tab refresh.
function replay({config,tick,orders}){
 const game=require('./clash')(config)
 let n=0
 for(let t=0;t<=tick;t++){
  if(t===450)game.begin()
  if(t>450)game.step(1/30)
  while(n<orders.length&&orders[n][0]===t){
   assert.ok(game.order(...orders[n++].slice(1)))
  }
 }
 assert.equal(n,orders.length)
 return game
}

test('four commanders share the interrupted throw but spend their own orders',()=>{
 const room=createSiege(require('./siege-server').roadStart(),4,1)
 for(let i=0;i<4;i++){
  for(const k of [0,1,2])assert.ok(room.order(i,{k,x:k===1?150:435,y:265+i*86}))
 }
 for(let i=0;i<633;i++)room.step()
 const before=replay(room.snapshot())
 const giant=before.army.find(u=>u.giant)
 assert.ok(giant.throwing&&giant.windup>0)
 assert.ok(before.army.some(u=>u.owner>=0&&u.k===2&&u.second===false))
 assert.ok(room.order(3,{k:1,x:giant.x,y:giant.y}))
 const after=replay(room.snapshot())
 assert.equal(after.army.find(u=>u.giant).throwing,false)
 assert.equal(after.shots.filter(s=>s.volley).length,4)
 assert.equal(after.reserves(0),before.reserves(0))
 assert.equal(after.reserves(3),before.reserves(3)-1)
 for(let i=0;i<100;i++)room.step()
 assert.equal(room.wall,100)
 assert.equal(replay(room.snapshot()).kills,room.kills)
})

test('siege parameters, replay safety and exact deployment deadline',()=>{
 assert.deepEqual(defenseConfig({...city,extra:55}),city)
 for(const partial of [{stage:-1},{stage:6},{level:0},{level:4},{level:'1'},{up:[0,0,0]},{up:[3,0,0,0]}]){
  assert.equal(defenseConfig({...city,...partial}),null)
 }
 const s=createSiege(city,2,1)
 for(const partial of [{k:'0'},{k:5},{y:800},{x:Infinity},{x:{toString:0}},{round:2}]){
  assert.equal(s.order(0,{...deploy(0),...partial}),false)
 }
 assert.equal(s.order(2,deploy(0)),false)
 assert.ok(s.order(1,deploy(1)))
 assert.ok(s.order(1,{op:'siege',k:4}))
 assert.ok(s.order(1,deploy(1,1)))
 for(let i=0;i<449;i++)s.step()
 const waiting=s.snapshot()
 assert.deepEqual(waiting.orders,[[0,1,0,352,349],[0,1,4,0,0],[0,1,1,352,349]])
 assert.equal(replay(waiting).phase,'deploy')
 s.step()
 assert.equal(replay(s.snapshot()).phase,'fight')
 assert.equal(s.order(1,{op:'siege',k:4}),false)
 for(let i=0;i<380;i++)s.step()
 const copy=replay(s.snapshot())
 assert.equal(copy.wall,s.wall)
 assert.equal(copy.kills,s.kills)
 assert.ok(copy.kills>0)
})

test('four-player siege room transfers command, reconnects, settles a run and rematches',async t=>{
 const {server,rooms,stop}=makeServer()
 t.after(stop)
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='127.0.0.1:'+server.address().port
 async function connect(data){
  const ws=new WebSocket('ws://'+host+'/battle',{origin:'http://'+host})
  let gotFrame=false
  const messages=[]
  ws.on('message',m=>{
   const msg=JSON.parse(m)
   if(msg.type==='frame')gotFrame=true
   messages.push(msg)
  })
  await once(ws,'open')
  const send=m=>ws.send(JSON.stringify(m))
  async function wait(type,match=()=>true){
   const deadline=Date.now()+5000
   while(Date.now()<deadline){
    const i=messages.findIndex(m=>m.type===type&&match(m))
    if(i>=0)return messages.splice(i,1)[0]
    await delay(8)
   }
   assert.fail('Timed out waiting for '+type)
  }
  send(data)
  return {send,ws,wait,get gotFrame(){return gotFrame}}
 }
 const wrong=await connect({op:'create',defense:{...city,stage:12}})
 assert.match((await wrong.wait('error')).message,/Invalid city/)
 const original=await connect({op:'create',defense:city})
 const {code,host:isHost}=await original.wait('seat')
 assert.equal(isHost,true)
 const a=await connect({op:'join',code})
 assert.equal((await a.wait('seat')).host,false)
 original.send({op:'leave'})
 assert.equal((await a.wait('seat',m=>m.host)).index,0)
 const room=rooms.get(code)
 const team=[a]
 let key
 for(let i=1;i<4;i++){
  const p=await connect({op:'join',code})
  const seat=await p.wait('seat')
  assert.equal(seat.index,i)
  assert.equal(seat.host,false)
  assert.equal(seat.coop,true)
  assert.equal(seat.campaign,false)
  assert.deepEqual(seat.defense,city)
  key=seat.key
  team.push(p)
 }
 async function start(round){
  for(const p of team)p.send({op:'ready'})
  await a.wait('room',m=>m.phase==='count'&&m.round===round)
  const initial=await a.wait('siege',m=>m.round===round)
  assert.deepEqual(initial.orders,[])
  assert.equal(initial.config.players,4)
  room.count=1
  await a.wait('room',m=>m.phase==='play'&&m.round===round)
 }
 await start(1)
 for(const [i,p] of team.entries())p.send(deploy(i))
 const first=await a.wait('siege',m=>m.orders.length===4)
 assert.deepEqual(first.orders.map(o=>o[1]).sort(),[0,1,2,3])
 for(let i=0;i<650;i++)room.game.step()
 team[3].ws.terminate()
 await a.wait('room',m=>m.phase==='play'&&!m.players[3].online)
 const frozen=room.game.snapshot()
 a.send(deploy(0,2))
 await delay(120)
 assert.deepEqual(room.game.snapshot(),frozen)
 const guest=team[3]=await connect({op:'resume',code,key})
 assert.deepEqual(await guest.wait('siege'),frozen)
 for(let i=0;i<6000&&room.game.outcome===null;i++)room.game.step()
 assert.notEqual(room.game.outcome,null)
 const final=room.game.snapshot()
 for(const p of team){
  const over=await p.wait('room',m=>m.phase==='over')
  assert.equal(over.winner,room.game.outcome)
  assert.equal(over.defense.wall,room.game.wall)
  assert.equal(over.defense.kills,room.game.kills)
  assert.equal(p.gotFrame,false)
 }
 const copy=replay(final)
 assert.equal(copy.phase,room.game.outcome===0?'victory':'lost')
 assert.equal(copy.kills,room.game.kills)
 assert.equal(copy.wall,room.game.wall)
 await start(2)
 guest.send({op:'leave'})
 assert.equal((await a.wait('room',m=>m.phase==='over'&&m.round===2)).winner,-1)
 await a.wait('closed')
 assert.equal(rooms.size,0)
})
