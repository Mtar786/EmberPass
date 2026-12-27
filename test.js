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
  game.order(i,{op:'deploy',k:6,l:1})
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
 function trial(a,b,swap){
  let match=play(swap?[b,a]:[a,b])
  for(let tick=0;tick<9700&&match.outcome===null;tick++){
   if(tick%90===0)for(let i=0;i<2;i++){
    let j=tick/90,d=swap?1-i:i,l=(j*3+i)%4
    match.order(d,{op:'deploy',l,k:(j+i)%6})
    if(j%4===0)match.order(d,{op:'rally',l})
    if(j%7===0)match.order(d,{op:'strike',l})
   }
   match.step()
  }
  const {hp,time,outcome}=match.snapshot()
  assert.notEqual(outcome,null)
  return [swap?hp.reverse():hp,time,swap&&outcome>=0?1-outcome:outcome]
 }
 for(let a=0;a<3;a++)for(let b=0;b<3;b++)assert.deepEqual(trial(a,b,true),trial(a,b,false))
})
test('same-army idle games end in a draw instead of running forever',()=>{
 for(let i=0;i<3;i++){
  const g=play([i,i])
  for(let j=0;j<9700;j++)g.step()
  assert.equal(g.outcome,-1)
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

