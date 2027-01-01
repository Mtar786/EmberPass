'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const {setTimeout:delay}=require('node:timers/promises')
const {WebSocket}=require('ws')
const makeServer=require('./server')
const {roadStart,roadNext}=require('./siege-server')

test('story reward choices match all 32 solo paths and break ties predictably',()=>{
 const gifts=[[2,1],[3,0],[1,2],[0,3],[4,5]]
 const start=roadStart()
 assert.equal(roadNext(start,[0,1,1],0).lastGift,1)
 assert.equal(roadNext(start,[0,1,0,1],1).lastGift,1)
 assert.equal(roadNext(start,[-1,1,0],0).lastGift,1)
 assert.equal(roadNext(start,[-1,-1],1).lastGift,2)
 for(let path=0;path<32;path++){
  let defense=start
  const up=[0,0,0,0]
  for(let i=0;i<5;i++){
   const k=(path>>i)&1,gift=gifts[i][k]
   defense=roadNext(defense,[k,k],0)
   if(gift<4)up[gift]++
   assert.deepEqual(defense,{road:true,stage:i+1,level:1+Math.floor((i+1)/2),up,extra:i===4?gift:null,lastGift:gift})
  }
 }
 assert.deepEqual(start.up,[0,0,0,0])
})

async function fixture(t){
 const {server,rooms,stop}=makeServer()
 t.after(stop)
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='127.0.0.1:'+server.address().port
 async function connect(data){
  const ws=new WebSocket('ws://'+host+'/battle',{origin:'http://'+host})
  const messages=[]
  ws.on('message',payload=>messages.push(JSON.parse(payload)))
  await once(ws,'open')
  const send=m=>ws.send(JSON.stringify(m))
  async function wait(type,match=()=>true){
   const deadline=Date.now()+5000
   while(Date.now()<deadline){
    const index=messages.findIndex(m=>m.type===type&&match(m))
    if(index>=0)return messages.splice(index,1)[0]
    await delay(5)
   }
   assert.fail('Timed out waiting for '+type)
  }
  send(data)
  return {send,wait,ws}
 }
 const leader=await connect({op:'create',road:true,coop:true,defense:{stage:5,extra:5,up:[2,2,2,2]}})
 const {code,defense}=await leader.wait('seat')
 assert.deepEqual(defense,roadStart())
 const room=rooms.get(code)
 const team=[leader]
 async function add(){
  const client=await connect({op:'join',code})
  const seat=await client.wait('seat')
  assert.equal(seat.coop,true)
  assert.equal(seat.campaign,false)
  assert.equal(seat.index,team.length)
  assert.deepEqual(seat.defense,roadStart())
  team.push(client)
  return seat
 }
 function ready(){for(const p of team)p.send({op:'ready'})}
 async function play(round,stage){
  const start=await leader.wait('room',m=>m.phase==='count'&&m.round===round)
  assert.equal(start.defense.stage,stage)
  const snapshots=await Promise.all(team.map(p=>p.wait('siege',m=>m.round===round)))
  for(const frame of snapshots){
   assert.deepEqual(frame,snapshots[0])
   assert.equal(frame.config.players,team.length)
   assert.equal(frame.config.stage,stage)
   assert.equal(frame.config.road,true)
   assert.equal(frame.tick,0)
   assert.deepEqual(frame.orders,[])
  }
  room.count=1
  await leader.wait('room',m=>m.phase==='play'&&m.round===round)
  return start.defense
 }
 // Exercise all transitions independently of random combat outcomes. The
 // simulation, command log and replay are covered by siege.test.js.
 async function result(winner=0){
  const {round,game}=room
  Object.defineProperty(game,'outcome',{value:winner})
  const phase=winner===0&&room.defense.stage<5?'vote':'over'
  const reports=await Promise.all(team.map(p=>p.wait('room',m=>m.round===round&&m.phase===phase)))
  for(const m of reports){
   assert.deepEqual(m,reports[0])
   assert.equal(m.winner,winner)
   assert.equal(m.defense.kills,game.kills)
   assert.equal(m.defense.wall,game.wall)
  }
  return reports[0]
 }
 return {room,code,leader,team,connect,add,ready,play,result}
}

test('four story players vote, resume, retry, complete six chapters and replay together',async t=>{
 const {room,code,leader,team,connect,add,ready,play,result}=await fixture(t)
 await add();await add()
 const {key}=await add()
 const fifth=await connect({op:'join',code})
 assert.match((await fifth.wait('error')).message,/four seats/)
 ready()
 await play(1,0)
 team.forEach((p,i)=>p.send({op:'siege',round:1,k:i%3,x:350,y:265+i*83}))
 const frame=await leader.wait('siege',m=>m.orders.length===4)
 assert.deepEqual(frame.orders.map(o=>o[1]).sort(),[0,1,2,3])
 const first=await result()
 assert.equal(first.countdown,15)
 assert.deepEqual(first.votes,[-1,-1,-1,-1])
 team[0].send({op:'vote',round:0,k:0})
 team[1].send({op:'vote',round:1,k:2})
 team[2].send({op:'vote',round:1,k:'0'})
 team[3].send({op:'vote',round:1,k:1})
 await leader.wait('room',m=>m.votes?.[3]===1)
 team[3].ws.terminate()
 await leader.wait('room',m=>m.phase==='vote'&&!m.players[3].online)
 const frozen=room.count
 await delay(75)
 assert.equal(room.count,frozen)
 team[3]=await connect({op:'resume',code,key})
 const resumed=await team[3].wait('room')
 assert.deepEqual(resumed.votes,[-1,-1,-1,1])
 assert.equal(resumed.captain,0)
 for(let i=0;i<3;i++)team[i].send({op:'vote',round:1,k:i%2})
 const second=await play(2,1)
 assert.equal(second.lastGift,2)
 const lost=await result(-1)
 assert.equal(lost.phase,'over')
 ready()
 assert.deepEqual(await play(3,1),second)
 for(let stage=1;stage<=4;stage++){
  const report=await result()
  assert.equal(report.captain,stage%4)
  team.forEach((p,i)=>p.send({op:'vote',round:report.round,k:i%2}))
  const next=await play(report.round+1,stage+1)
  assert.equal(next.lastGift,[2,0,1,3,4][stage])
 }
 assert.deepEqual(room.defense.up,[1,1,1,1])
 assert.equal(room.defense.extra,4)
 const finale=await result()
 assert.ok(finale.players.every(p=>p.wins===1))
 ready()
 assert.deepEqual(await play(finale.round+1,0),roadStart())
 team[2].send({op:'leave'})
 await leader.wait('closed')
})

for(const n of [2,3])test(n+' players can launch a story and advance after the vote timeout',async t=>{
 const {room,leader,add,ready,play,result}=await fixture(t)
 for(let i=1;i<n;i++)await add()
 ready()
 await play(1,0)
 await result()
 if(n===3){
  leader.send({op:'vote',round:1,k:1})
  await leader.wait('room',m=>m.votes?.[0]===1)
 }
 room.count=1
 assert.equal((await play(2,1)).lastGift,n===3?1:2)
})
