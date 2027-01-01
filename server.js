'use strict'
const http=require('node:http')
const {randomBytes,randomInt}=require('node:crypto')
const {WebSocketServer}=require('ws')
const createArena=require('./arena')
const createSurvival=require('./survival')
const {defenseConfig,createSiege,roadStart,roadNext}=require('./siege-server')
const html=Buffer.from(require('./build')(true))
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function makeServer(){
 const rooms=new Map()
 const server=http.createServer((req,res)=>{
  const path=req.url.split('?')[0]
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  if(path==='/health')return res.end('OK')
  if(!['/','/index.html'].includes(path)||!['GET','HEAD'].includes(req.method)){
   res.writeHead(404);return res.end()
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Content-Length':html.length})
  res.end(html)
 })
 const sockets=new WebSocketServer({noServer:true,maxPayload:512,perMessageDeflate:false})
 server.on('upgrade',(req,socket,head)=>{
  try{
   const origin=new URL(req.headers.origin)
   if(req.url!=='/battle'||!['http:','https:'].includes(origin.protocol)||origin.host!==req.headers.host||sockets.clients.size>=240)return socket.destroy()
   sockets.handleUpgrade(req,socket,head,w=>sockets.emit('connection',w))
  }catch{socket.destroy()}
 })
 const send=(ws,value)=>{if(ws?.readyState===1&&ws.bufferedAmount<128000)ws.send(JSON.stringify(value))}
 const broadcast=(r,value)=>r.seats.forEach(s=>send(s.ws,value))
 const connected=r=>r.seats.length>=2&&r.seats.every(s=>s.ws)
 function info(r){
  const voting=r.phase==='vote'
  const defense=r.defense&&(r.phase==='over'||voting)?{...r.defense,wall:r.game.wall,kills:r.game.kills}:r.defense
  broadcast(r,{type:'room',defense,coop:r.coop,campaign:r.campaign,phase:r.phase,round:r.round,code:r.code,players:r.seats.map(s=>({house:s.house,ready:s.ready,wins:s.wins,online:!!s.ws})),
   votes:voting?r.votes:undefined,captain:voting?r.captain:undefined,
   countdown:Math.ceil(r.count/60),winner:r.winner,reason:r.reason})
 }
 function remove(r,reason){
  rooms.delete(r.code)
  for(let s of r.seats){send(s.ws,{type:'closed',message:reason});s.ws?.close(1000)}
 }
 function finish(r,i,reason){
  r.phase='over';r.winner=i;r.reason=reason
  if(r.defense?.road&&i===0&&r.defense.stage<5){
   r.phase='vote';r.count=15*60
   r.captain=r.defense.stage%r.seats.length
   r.votes=r.seats.map(()=>-1)
  }
  if(!r.coop&&i!==-1)r.seats[i].wins++
  if(r.phase==='over'&&(r.defense||r.campaign)&&i===0)r.seats.forEach(s=>s.wins++)
  r.seats.forEach(s=>s.ready=false)
  r.updated=Date.now();info(r)
 }
 function leave(r,i){
  if(!rooms.has(r.code))return
  if(r.coop){
   if(r.phase==='lobby'){
    r.seats.splice(i,1)
    if(!r.seats.length)return remove(r,'Room closed')
    // Keep the invite valid and ask everyone to confirm the new roster.
    r.seats.forEach((s,j)=>{
     s.ready=false
     if(j>=i)assign(r,s,j)
    })
    return info(r)
   }
   if(r.phase==='play'){snapshot(r);finish(r,-1,'A teammate left the battle')}
   return remove(r,'A teammate left. Create a new room to play again.')
  }
  if(!r.seats[1-i]?.ws)return remove(r,'Room closed')
  if(r.phase==='play')finish(r,1-i,'Opponent left the battle')
  remove(r,r.phase==='over'?'Opponent left the room':'Your friend left. Create another room to play again.')
 }
 function beginRound(r){
  if(r.defense?.road){
   if(r.phase==='vote')r.defense=roadNext(r.defense,r.votes,r.captain)
   else if(r.phase==='over'&&r.winner===0)r.defense=roadStart()
  }
  r.round++;r.phase='count';r.count=180;r.reason='';r.winner=null
  const houses=r.seats.map(t=>t.house)
  r.game=r.defense?createSiege(r.defense,houses.length,r.round):r.coop?createSurvival(houses,r.campaign):createArena(houses)
  info(r);snapshot(r)
 }
 function lobby(r,i,m){
  let s=r.seats[i]
  if(m.op==='pick'&&Number.isInteger(m.house)&&m.house>=0&&m.house<3){
   s.house=m.house;s.ready=false
  }else if(m.op==='ready')s.ready=!s.ready
  else return
  if(connected(r)&&r.seats.every(t=>t.ready))return beginRound(r)
  info(r)
 }
 function snapshot(r){
  const data=r.game.snapshot()
  if(r.defense)return broadcast(r,data)
  if(r.coop){
   const frame=JSON.stringify({type:'frame',...data})
   for(const {ws} of r.seats)if(ws?.readyState===1&&ws.bufferedAmount<128000)ws.send(frame)
   return
  }
  r.seats.forEach((s,i)=>{
   const teams=data.teams.map((a,n)=>n===i?a:{flag:a.flag,house:a.house,kills:a.kills,sent:a.sent})
   send(s.ws,{type:'frame',...data,teams})
  })
 }
 function assign(r,s,index){
  send(s.ws,{type:'seat',defense:r.defense,host:index===0,coop:r.coop,campaign:r.campaign,code:r.code,index,key:s.key})
 }
 sockets.on('connection',ws=>{
  let r,seat,windowStart=0,n=0
  const reject=message=>{send(ws,{type:'error',message});ws.close(1008)}
  ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>ws.terminate())
  const timeout=setTimeout(()=>{if(!seat)ws.close(1008)},8000)
  ws.on('close',()=>{
   clearTimeout(timeout)
   if(!seat||seat.ws!==ws||rooms.get(r.code)!==r)return
   if(r.phase==='lobby'||r.phase==='over')seat.ready=false
   seat.ws=null;seat.until=Date.now()+20000;info(r)
  })
  ws.on('message',(payload,binary)=>{
   const now=Date.now()
   if(now-windowStart>1000){windowStart=now;n=0}
   if(binary||++n>40)return ws.close(1008)
   let m
   try{m=JSON.parse(payload)}catch{return ws.close(1008)}
   if(!m||typeof m.op!=='string'||ws.readyState!==1)return
   if(!seat){
    if(m.op==='create'){
     if(rooms.size>=100)return reject('All rooms are busy. Try again later.')
     let code
     do{code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')}while(rooms.has(code))
     const defense=m.road===true?roadStart():defenseConfig(m.defense)
     if(m.defense!=null&&m.defense!==false&&!defense)return reject('Invalid city defenses. Open a new room from your keep.')
     const campaign=!defense&&m.campaign===true
     r={code,defense,coop:!!defense||campaign||m.coop===true,campaign,phase:'lobby',seats:[],count:0,round:0,updated:now}
     rooms.set(code,r)
    }else if(m.op==='join'||m.op==='resume'){
     r=typeof m.code==='string'&&rooms.get(m.code.trim().toUpperCase())
     if(!r)return reject('Room not found. Check the code or create a room.')
     if(m.op==='resume'){
      seat=r.seats.find(s=>s.key===m.key)
      if(!seat||!seat.ws&&seat.until<=now)return reject('Your seat has expired.')
      if(seat.ws){seat.ws.close(4000)}
     }else if(r.seats.length>=(r.coop?4:2))return reject(r.coop?'All four seats are taken. Try another room.':'Both seats are taken. Try another room.')
     else if(r.phase!=='lobby')return reject('This run has already started. Join a new room.')
    }else return reject('Create a room or enter a code.')
    if(!seat){
     seat={key:randomBytes(24).toString('hex'),ready:false,wins:0,house:[0,1,2].includes(m.house)?m.house:0}
     r.seats.push(seat)
    }
    seat.ws=ws
    assign(r,seat,r.seats.indexOf(seat))
    info(r);if(r.game&&r.phase!=='vote')snapshot(r)
    return
   }
   if(seat.ws!==ws||rooms.get(r.code)!==r)return
   const idx=r.seats.indexOf(seat)
   if(m.op==='leave'){seat.ws=null;ws.close(1000);leave(r,idx);return}
   if(m.op==='ping'){send(ws,{type:'pong'});return}
   r.updated=now
   if(r.phase==='lobby'||r.phase==='over')return lobby(r,idx,m)
   if(r.phase==='vote'){
    if(!connected(r)||m.op!=='vote'||m.round!==r.round||(m.k!==0&&m.k!==1)||r.votes[idx]===m.k)return
    r.votes[idx]=m.k
    if(!r.votes.includes(-1))return beginRound(r)
    return info(r)
   }
   if(connected(r)&&r.phase==='play'){
    if(r.defense){
     if(m.op==='siege'&&r.game.order(idx,m))snapshot(r)
     return
    }
    if(r.coop&&m.op==='mark'&&Number.isInteger(m.l)&&m.l>=0&&m.l<4){
     if(now-(seat.lastMark||0)>=1800){
      seat.lastMark=now;broadcast(r,{type:'mark',index:idx,l:m.l})
     }
     return
    }
    const reason=r.game.order(idx,m)
    if(reason)send(ws,{type:'miss',reason})
   }
  })
 })
 let prev=performance.now(),acc=0,tick=0
 const timer=setInterval(()=>{
  let now=performance.now()
  acc+=Math.min(200,now-prev);prev=now
  while(acc>=1000/60){
   acc-=1000/60;tick++
   for(const r of rooms.values()){
    if(tick%60===0){
     const i=r.seats.findIndex(s=>!s.ws&&s.until<=Date.now())
     if(i>=0){leave(r,i);continue}
     if(Date.now()-r.updated>900000){remove(r,'Room expired after 15 minutes of inactivity.');continue}
    }
    if(!connected(r))continue
    if(r.phase==='vote'){
     if(--r.count===0)beginRound(r)
     else if(r.count%60===0)info(r)
    }else if(r.phase==='count'){
     if(--r.count===0)r.phase='play'
     if(r.count%60===0)info(r)
    }else if(r.phase==='play'){
     if(r.defense&&tick%2!==0)continue
     r.game.step()
     const winner=r.game.outcome
     if(tick%(r.defense?6:4)===0||winner!==null)snapshot(r)
     if(winner!==null){
      const reason=r.defense?.road?(winner===0?(r.defense.stage===5?'The river runs':'Chapter complete'):(r.defense.stage?'Supply line lost':'The walls fell'))
       :r.defense?(winner===0?'The city stands':'The defenders fell'):r.coop?(winner===0?'All six beacons are lit':'The gate has fallen'):winner===-1?'Overtime ended level':''
      finish(r,winner,reason)
     }
    }
   }
  }
 },10)
 const heartbeat=setInterval(()=>{
  for(const ws of sockets.clients){
   if(!ws.alive)ws.terminate()
   else if(ws.readyState===1){ws.alive=false;ws.ping()}
  }
 },8000)
 server.on('close',()=>{clearInterval(timer);clearInterval(heartbeat)})
 return {server,rooms,stop(){for(const w of sockets.clients)w.terminate();server.close()}}
}
module.exports=makeServer
if(require.main===module){
 const port=Number(process.env.PORT||3000)
 makeServer().server.listen(port,'0.0.0.0',()=>console.log('Ember Pass listening on port '+port))
}
