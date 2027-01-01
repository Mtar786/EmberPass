
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d'),gold='#ffd18a',white='#fff2d6',ink='#191929',blue='#57ceff',red='#ff735f',side=d=>d===1?houses[save.house][1]:red
function resolution(){
 if(typeof window==='undefined')return
 let ratio=window.devicePixelRatio||1
 let n=canvas.getBoundingClientRect().width*ratio>1040?2:1
 if(canvas.width!==1000*n){
  canvas.width=1000*n;canvas.height=640*n;g.setTransform(n,0,0,n,0,0)
 }
}
if(typeof window!=='undefined'){resolution();window.addEventListener('resize',resolution)}
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function label(s,x,y,size,c=white,a='center',font='Arial'){g.font='bold '+size+'px '+font;g.textAlign=a;g.fillStyle=c;g.fillText(s,x,y)}
function line(x,y,X,Y,c,w=2){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
// Last Stand has its own score and temporary upgrades. It never uses campaign currency.
let heldLine=false,stand=null,record=0,localRecord=true
try{let n=Number(localStorage.getItem('ember.bestWaves'));if(Number.isSafeInteger(n)&&n>0)record=n}catch{localRecord=false}
const fronts=['Border patrol','Lances at dusk','The hollow choir','Warden’s guard','Iron column','Fire riders','Starfall','The black crown']
const waves=[
 [0,0,0,1,0,2],
 [4,0,3,1,4,0,1],
 [2,1,0,5,3,1,2,0],
 [0,2,3,1,5,0,1,3],
 [2,0,2,5,1,3,2,0,5],
 [4,4,3,0,4,5,1,2,4,3],
 [0,2,5,3,5,1,2,1,4,5,3],
 [3,2,0,4,1,2,1,4,3,5,2,0]
]
// A second local commander shares the supply pool without replacing player one's order.
const coopColor='#86ffe1'
let coopRecord=0
try{let n=Number(localStorage.getItem('ember.duoWaves'));if(Number.isSafeInteger(n)&&n>0)coopRecord=n}catch{}
function newPartner(){return {lane:2,choice:1,feedback:'',until:0}}
function togglePartner(){
 if(!stand||stand.n!==1||state!=='ready')return
 stand.partner=stand.partner?null:newPartner()
 stand.start=stand.partner?coopRecord:record
}
function partnerInput(k){
 const p=stand?.partner
 if(!p||!['ready','play'].includes(state))return
 if(k==='KeyA'||k==='KeyD')p.choice=(p.choice+(k==='KeyD'?1:-1)+count())%count()
 if(k==='KeyW'||k==='KeyS')p.lane=(p.lane+(k==='KeyS'?1:3))%4
 p.feedback=''
 if(k!=='KeyG')return
 const block=need(p.lane,p.choice)
 if(block){
  p.feedback=block==='Supply'?'Need supply':'Gate busy'
  p.until=clock+1
  return
 }
 send(p.lane,p.choice,true)
}
function partnerHud(r){
 const p=r.partner,c=coopColor
 if(state==='ready'&&r.n===1){
  if(hosted&&!p)action(675,163,254,40,'Online co-op   [V]',standOnline,true,c,16)
  action(350,163,300,40,p?'Local co-op  •  On   [C]':'Add a second player   [C]',togglePartner,!!p,c,16)
  if(p&&coopRecord){box(401,208,198,22,'#131d30ef');label('Team best   •   '+waveLabel(coopRecord),500,224,14,paper)}
 }
 if(!p)return
 const [name,cost]=types[p.choice],warn=p.feedback&&clock<p.until
 plaque(9,88,116,62,c,'#132739')
 label('P2   /   Lane '+(p.lane+1),67,105,13,c)
 label(name,67,125,16,paper)
 label(warn?p.feedback:cost+' supply',67,142,13,warn?red:gold)
 plaque(9,156,313,64,'#447279','#131d30ef')
 label('P2    W/S  Lane     A/D  Troop     G  Send',165,181,15,c)
 label('Shared supply   •   P1 controls powers',165,204,14,paper)
 // Keep the center clear for the lane number, even if the two players stack.
 let y=234+p.lane*70
 if(pending?.l===p.l)box(0,y+49,46,3,gold)
 box(0,y+1,46,15,c)
 label('P2',23,y+13,12,coal)
 box(0,y+53,46,16,'#132739')
 label(name,23,y+65,name==='Catapult'?10:12,c)
}


function tryStand(duo=!!stand?.partner){
 stand={home:stand?.home??stage,partner:duo?newPartner():null,start:duo?coopRecord:record,n:1,boost:[0,0,0],comets:0,heat:0,plan:[],pick:0,back:false,cleared:0}
 reset()
}
function replay(){if(stand)tryStand();else reset()}
function startWave(){
 let r=stand,n=r.n,t=(n-1)%8
 r.age=0;r.plan=[];r.back=false;r.sent=0
 stage=[0,2,1,5,3,2,4,5][t]
 wave=Infinity;round=0;danger=-1
 scenery();bg.getContext('2d').drawImage(canvas,0,0,1000,640)
 if(n===1){units=[];mana=9;power=65}
 let list=waves[t].slice();if(n>=3)list.push(n%2?4:3);if(n>=6)list.push(5)
 for(let i=0;i<Math.min(10,Math.max(0,n-8));i++)list.push([2,4,3,5][i%4])
 // A formation covers all four lanes before repeating. Announce the next attack in each lane.
 let start=Math.floor(Math.random()*4),interval=Math.max(.82,2.17-.14*n)
 for(let i=0;i<list.length;i++){
  let group=Math.floor(i/4)
  let l=(start+(i%4)*(group%2?3:1)+group)%4
  r.plan.push({l,k:list[i],at:i<2?0:(i-1)*interval,elite:n%4===0&&i===1})
 }
 r.total=r.plan.length
 spawnWave()
 elapsed=0;pending=null;aiming=placing=false;lock=0;hover=-1;accum=0;msg=''
 state='ready'
}
function spawnWave(){
 let r=stand
 r.plan=r.plan.filter(a=>{
  if(a.at>r.age||!clearGate(a.l,a.k))return true
  let x=r.n===1&&a.at===0?795:932
  add(-1,a.l,a.k,x,a.elite)
  r.sent++
  return false
 })
}
function clearWave(){
 let r=stand
 r.cleared=r.n
 if(r.n>(r.partner?coopRecord:record)){
  if(r.partner)coopRecord=r.n;else record=r.n
  try{localStorage.setItem(r.partner?'ember.duoWaves':'ember.bestWaves',String(r.n))}catch{localRecord=false}
 }
 shots=[];fx=[];dust=[];alerts=[];pending=null;placing=false;aiming=false;elapsed=0;msg=''
 r.pick=0;r.back=false
 r.gifts=[r.n%2===1?0:1,r.n%2===1?2:3,hp[0]<6?4:5]
 if(r.n%4===0&&hp[0]>=2)r.gifts[0]=6
 if(r.n%3===0)r.gifts[1]=7
 if(r.gifts[2]===5&&mana>=8&&power>=99)r.gifts[2]=r.n%2?1:0
 state='draft';cue('roar',.23)
}
const gifts=[
 ['War forge','+12% damage','All friendly attacks'],
 ['Iron oath','+15% health','All friendly troops'],
 ['Caravan','+12% supply rate','Faster deployments'],
 ['Star fire','+25% recharge','More commander powers'],
 ['Mason','Repair 2 gate points','Up to 6 total'],
 ['War chest','Fill supply and power','Ready immediately'],
 ['Blood pact','+24% troop damage','Costs 1 gate point'],
 ['Firestorm','+35 Meteor damage','Every target in the lane']
]
function takeGift(i){
 let r=stand
 if(state!=='draft'||!r||i<0||i>2)return
 let k=r.gifts[i]
 if(k===0)r.boost[0]++
 if(k===1){
  r.boost[1]++
  for(let u of units)if(u.d===1){let inc=Math.round(types[u.k][2]*.15);u.max+=inc;u.h+=inc}
 }
 if(k===2)r.boost[2]++
 if(k===3)r.comets++
 if(k===4)hp[0]=Math.min(6,hp[0]+2)
 if(k===5){mana=10;power=100}
 if(k===6){hp[0]--;r.boost[0]+=2}
 if(k===7)r.heat+=35
 r.n++;mana=Math.min(10,mana+2);r.plan=[]
 startWave()
}
function standEnd(){
 wonBattle=false;state='end';elapsed=0;aiming=false;placing=false;pending=null
}
function standKeys(k,h){
 let r=stand
 if(k==='Escape'){r.back=!r.back;return}
 if(r.back){
  if(k==='Enter'||k==='Space')goMap()
  return
 }
 if(h)r.pick=(r.pick+h+3)%3
 if(elapsed<.45)return
 if(k==='Space'||k==='Enter')takeGift(r.pick)
 else if(/^Digit[1-3]$/.test(k))takeGift(+k[5]-1)
}
function waveLabel(n){return n+(n===1?' wave':' waves')}
function standBar(){
 if(net?.coop)return onlineStandBar()
 let r=stand
 box(0,0,1000,76,ink);box(0,74,1000,2,gold)
 label('LAST STAND',25,30,17,side(1),'left')
 label('Gate   '+hp[0]+'/6',272,30,15,white,'right')
 for(let i=0;i<6;i++)box(25+i*42,43,38,12,i<hp[0]?side(1):'#41394a')
 label('Wave '+r.n,500,34,29,gold,'center','Georgia')
 label(fronts[(r.n-1)%8],500,57,15,white)
 let left=r.plan.length+units.filter(u=>u.d===-1&&u.h>0).length
 label('HOSTILES',727,30,16,red,'left')
 label(left+' / '+r.total,975,30,15,white,'right')
 box(727,43,248,12,'#41394a')
 box(727,43,248*left/r.total,12,red)
}
function standTips(){
 let r=stand,seen=new Set()
 for(let a of r.plan){
  let wait=a.at-r.age
  if(seen.has(a.l)||wait>4)continue
  seen.add(a.l)
  let y=269+a.l*70
  panel(933,y-22,66,44,red)
  label(a.elite?'Warden':types[a.k][0],966,y-4,13,red)
  label(wait>0?Math.ceil(wait)+'s':'Next',966,y+13,13,white)
 }
 if(net?.coop){
  if(!units.some(u=>u.elite)){
   panel(337,88,326,37,'#50716c','#121729ed')
   label('Team kills   '+(net.stats.reduce((sum,t)=>sum+t.kills,0))+'    •    '+lands[stage][0],500,112,15,coopColor)
  }
  return
 }
 if(state==='ready'){
  panel(337,87,326,67,gold,'#211c2efa')
  label(r.n%4===0?'Warden wave   •   2 gate damage':'Hold the gate   •   All troops available',500,112,16,gold)
  label('Deploy to start. Each crossing earns 1 supply.',500,137,14,white)
 }else if(!units.some(u=>u.elite)){
  panel(354,88,292,36,'#77647b','#211c2edf')
  label('Defeated  '+kills+'    •    Best  '+waveLabel(r.partner?coopRecord:record),500,111,15,gold)
 }
}
function giftIcon(k,x,y){
 g.save();g.translate(x,y);disk(0,0,28,ink)
 if(k===0||k===6){g.rotate(.72);poly([0,-26,6,-15,4,10,-4,10,-6,-15],k===6?red:white);poly([-10,2,0,7,10,2,8,9,0,12,-8,9],gold);box(-3,11,6,8,'#c87642')}
 else if(k===1){poly([0,-20,17,-14,15,6,0,22,-15,6,-17,-14],blue);poly([0,-16,0,17,-11,5,-13,-11],'#285c90');insignia(0,-1,12,save.house,white)}
 else if(k===3||k===7){poly([-8,12,-15,2,7,-17,4,-6,19,-18,10,6],red);disk(-5,6,12,'#ffa031');disk(-5,6,7,white)}
 else if(k===4){poly([-17,-11,-7,-17,0,-11,7,-17,17,-11,17,-2,0,17,-17,-2],'#80f0b6')}
 else{panel(-18,-12,36,27,gold,'#a65a32');box(-18,-5,35,4,gold);box(-3,-4,7,9,white);if(k===2){box(-14,12,10,7,white);box(5,12,10,7,white);poly([-10,-11,0,-22,10,-11],white)}}
 g.restore()
}
function camp(){
 buttons=[]
 box(0,0,1000,640,'#0e0d1cd9');panel(66,66,868,508,'#a98658','#1d1c2d')
 let r=stand
 label('L A S T   S T A N D',500,111,16,gold)
 if(state==='end'){
  label('The gate has fallen',500,193,44,white,'center','Georgia')
  label(waveLabel(r.cleared)+' cleared    •    '+kills+' foes defeated    •    '+formatTime(Math.ceil(time)),500,254,20,gold)
  let best=r.partner?coopRecord:record;label((best>r.start?'New ':'')+(r.partner?'Team best   ':'Personal best   ')+waveLabel(best),500,303,18,side(1))
  label(localRecord?'Campaign progress is unchanged.':'Session only. Campaign progress is unchanged.',500,349,16,white)
  btn(245,411,240,53,'Map   [Enter / A]',goMap)
  btn(515,411,240,53,padMode?'Try again   [RB]':'Try again   [T]',tryStand,true,18)
  return
 }
 if(r.back){
  label('Retire from this run?',500,220,39,white,'center','Georgia')
  label('Your record stays. Your upgrades end with this run.',500,279,18,gold)
  btn(231,353,257,52,'Keep playing   [Esc / B]',()=>r.back=false,true)
  btn(511,353,257,52,'Retire   [Enter / A]',goMap)
  return
 }
 label('Wave '+r.n+' cleared',500,165,39,white,'center','Georgia')
 label('Choose a reward. Surviving troops stay for the next wave.',500,202,17,'#d5ccdc')
 r.gifts.forEach((k,i)=>{
  let x=102+i*270,c=x+128,chosen=i===r.pick
  btn(x,232,255,184,'',()=>takeGift(i),chosen)
  label(i+1,x+19,256,14,chosen?gold:'#cac1d3')
  giftIcon(k,c,274)
  label(gifts[k][0],c,333,22,gold,'center','Georgia')
  label(gifts[k][1],c,365,17,white)
  label(gifts[k][2],c,391,14,k===6?red:'#cec3d5')
 })
 label('Gate  '+hp[0]+'/6     •     Supply  '+Math.floor(mana)+'/10     •     Power  '+Math.floor(power)+'%     •     Next up   '+fronts[r.n%8]+((r.n+1)%4===0?'   •   Warden':''),500,460,17,side(1))
 label('← →  Choose     Space / A  Take reward',381,523,16,white)
 btn(666,494,204,43,'Retire   [Esc / B]',()=>r.back=true)
}

// The champions, weapons, cloth and torches are drawn live over the pass.
const palette=[
 ['#98edff','#40bdff','#2272ba','#173971','#ddeafe','#94b9e8','#546caf'],
 ['#ffed9c','#ffb33f','#bd592c','#702841','#fff3c7','#e5ad5b','#ac5950'],
 ['#dbffa5','#6ee5a0','#248d78','#15434b','#cbf9c6','#6bbab2','#417884'],
 ['#ffbb6b','#ff5847','#b82e3b','#651837','#c295a5','#795772','#453650']
]
const coal='#111329',honey='#ffce7d',paper='#fff3d7'
function gradient(y,end,...colors){
 let v=g.createLinearGradient(0,y,0,end)
 colors.forEach((c,i)=>v.addColorStop(i/(colors.length-1),c))
 return v
}
function gem(x,y,r,c){poly([x,y-r,x+r*.78,y,x,y+r,x-r*.78,y],c)}
function insignia(x,y,r,id,c=paper){
 g.save();g.translate(x,y);g.scale(r/10,r/10)
 if(id===0){
  poly([-7,-3,0,-11,7,-3,0,10],c)
  poly([0,-8,4,-3,0,4,-4,-3],palette[0][2])
  poly([-10,-5,-5,5,-2,10,-8,6],c);poly([10,-5,5,5,2,10,8,6],c)
 }else if(id===1){
  for(let j=0;j<8;j++){poly([-1.5,-6,0,-11,1.5,-6],c);g.rotate(Math.PI/4)}
  disk(0,0,5,c)
 }else if(id===2){
  poly([-6,8,-8,2,-6,-5,2,-7,8,-11,8,-2,5,5,0,8,-4,8,4,-4],c)
  poly([-9,11,-5,3,2,-2,-4,6],c)
 }else{
  poly([-7,9,-10,0,-4,3,-2,-5,1,-10,3,-3,3,3,9,-4,8,5,3,10,-1,5,-4,10],c)
 }
 g.restore()
}
function plaque(x,y,w,h,edge,fill){
 let r=7
 for(let c of [edge,fill]){
  poly([x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r],c)
  x+=2;y+=2;w-=4;h-=4
 }
}
function action(x,y,w,h,title,fn,on=false,c=honey,sz=17){
 let edge=on?c:'#75677a'
 plaque(x,y+4,w,h,'#100e22','#100e22')
 plaque(x,y,w,h,edge,on?gradient(y,y+h,'#65402c','#352234'):gradient(y,y+h,'#36334b','#1f2036'))
 box(x+9,y+2,w-18,2,on?'#ffebad5c':'#b9baff26')
 if(on&&w>170){gem(x+17,y+h/2,4,c);gem(x+w-17,y+h/2,4,c)}
 label(title,x+w/2,y+h*.5+sz*.34,sz,on?paper:'#e4daeb')
 buttons.push({x,y,w,h,fn})
}
function hero(x,y,d,id,scale,opt={}){
 let [lit,cloth,mid,deep,metal,steel,shade]=palette[id]
 let {walk=0,lean=0,sword=.62,reach=0,stagger=0,bend=0,raised=0,blink=false,still=false}=opt
 let t=still?0:clock,ash=id===3
 g.save();g.translate(Math.round(x),Math.round(y));g.scale(d*scale,scale)
 // scarf and split cape
 let wind=Math.sin(t*4+id)*3
 g.save();g.translate(0,bend)
 poly([-10,-50,-23,-45,-30,-29,-43,-16,-58,-13+wind,-45,-7,-23,-7,-7,-13,1,-38],coal)
 poly([-10,-47,-21,-43,-28,-27,-42,-14,-52,-13+wind,-43,-10,-23,-10,-6,-20],deep)
 poly([-12,-46,-21,-41,-30,-21,-42,-16,-51,-13+wind,-35,-14,-24,-19,-18,-32],mid)
 poly([-20,-42,-31,-30,-40,-25+wind,-34,-25,-47,-19+wind,-32,-22,-27,-26,-17,-35],cloth)
 poly([-18,-45,-26,-45,-39,-41+wind,-55,-45+wind,-50,-41+wind,-59,-39+wind,-43,-37+wind,-36,-36+wind,-18,-41],deep)
 poly([-19,-47,-26,-47,-38,-43+wind,-54,-45+wind,-46,-41+wind,-35,-40+wind,-20,-44],cloth)
 g.restore()
 // Greaves
 for(let f of [-1,1]){
  let px=f*(12+walk),py=Math.min(0,walk*f*.75)
  line(f*5,-27+bend,px,-8+py,coal,13)
  line(f*5,-27+bend,px,-8+py,deep,8)
  g.save();g.translate(px,py)
  poly([-6,-15,3,-18,7,-12,5,-5,11,-4,11,0,-7,0],coal)
  poly([-4,-13,3,-15,5,-12,3,-6,-4,-5],shade)
  box(-3,-13,6,3,steel);box(1,-13,3,5,metal);box(-4,-5,9,2,deep);box(-4,-4,12,2,shade)
  g.restore()
 }
 g.translate(lean*6,-26+bend-Math.abs(walk)*.48+Math.sin(t*3.2+id)*.65);g.rotate(lean*.16-stagger*.24)
 // Chest plates and tabard
 poly([-13,0,-9,-21,10,-21,15,5,7,13,-4,8,-17,13],coal)
 poly([-11,-1,9,-1,12,4,5,9,0,6,-14,9],mid)
 poly([-4,1,8,1,6,12,-2,10],cloth)
 panel(-12,-23,25,21,coal,shade);box(-8,-20,19,10,steel)
 poly([-8,-20,8,-20,10,-15,5,-12,-7,-13],metal)
 box(-11,-5,23,4,coal);box(1,-6,6,5,honey);box(3,-5,2,3,deep)
 let handX=19+reach,handY=-12-raised+stagger*7
 line(7,-20,handX,handY,coal,12);line(9,-21,handX,handY,shade,8)
 line(11,-22,handX,handY-2,metal,3)
 // Helmet
 g.save();g.translate(2,-21+stagger);g.rotate(stagger*-.2)
 if(!opt.regalia&&(id===0||id===1)){
  poly([-4,-18,-7,-28,-17,-32,-27,-31+wind,-36,-24+wind,-26,-25+wind,-31,-20+wind,-17,-25,-11,-22,1,-15],deep)
  poly([-4,-19,-9,-27,-18,-30,-26,-29+wind,-31,-25+wind,-17,-27,-9,-23,-3,-15],cloth)
  box(-7,-25,8,6,mid);box(-5,-26,4,5,lit)
 }
 poly([-14,-4,-14,-15,-9,-21,0,-24,10,-21,14,-15,14,-7,12,0,5,6,-6,4],coal)
 poly([-12,-5,-12,-14,-6,-20,1,-22,10,-19,12,-12,11,-5,-2,1],shade)
 poly([-9,-14,-4,-19,2,-21,9,-18,11,-14],steel)
 poly([0,-20,8,-18,11,-14,5,-15],metal)
 if(id===1&&!opt.regalia)poly([-7,-18,-7,-27,0,-21,6,-29,9,-18],honey)
 if(ash){
  poly([-8,-12,-19,-19,-21,-29,-14,-22,-3,-18],coal)
  poly([-7,-15,-16,-20,-19,-26,-13,-21,-4,-18],honey)
  poly([5,-19,13,-26,12,-20,9,-16],honey)
 }else if(id===2&&!opt.regalia){
  poly([-11,-8,-22,-13,-26,-23,-13,-19,-20,-32,-7,-26,-3,-16],mid)
  poly([-10,-10,-19,-15,-22,-20,-12,-16,-16,-27,-7,-22],lit)
 }
 poly([-7,-12,14,-12,15,-6,11,2,5,5,-5,1],coal)
 box(-3,-10,16,2,blink?white:lit)
 poly([-5,-9,1,-7,12,-5,10,0,5,4,-5,0],steel)
 poly([5,-6,13,-6,11,0,5,3],metal)
 for(let i=0;i<3;i++)box(-1+i*3,-5,1,4,coal)
 poly([-11,-15,0,-16,15,-14,17,-11,3,-12,-11,-10],metal)
 box(-6,-13,4,9,shade);box(-6,-15,4,3,honey)
 if(opt.regalia){g.save();g.translate(0,-17);g.scale(1.23,1.23);helmStyle(opt.regalia,cloth);g.restore()}
 if(ash){box(-2,-10,14,2,'#ff6639');box(7,-10,5,2,'#fff9a4')}
 g.restore()
 poly([-16,-24,-6,-22,11,-20,10,-14,-3,-16,-17,-18],deep)
 poly([-15,-24,-5,-21,10,-20,10,-18,-8,-19],cloth)
 // Long sword, with faceted blade and swept hand guard
 g.save();g.translate(handX,handY);g.rotate(sword)
 poly([-4,-5,-4,-49,0,-60,4,-49,4,-5],coal)
 poly([-2,-7,-2,-48,0,-56,2,-48,2,-7],ash?'#ffd492':'#fffdf5')
 poly([0,-55,2,-48,2,-7,0,-7],ash?'#ff724b':steel)
 box(-2,-6,4,16,'#633525')
 poly([-10,-10,-4,-7,4,-7,10,-10,9,-5,3,-3,-3,-3,-9,-5],honey)
 gem(0,-5,3,mid);gem(0,11,4,honey)
 panel(-5,-4,10,10,coal,shade);box(-3,-2,6,2,metal)
 g.restore()
 // Foreground pauldron and shield
 poly([-19,-14,-15,-23,-7,-24,1,-19,0,-12,-9,-10],coal)
 poly([-17,-15,-13,-21,-7,-21,-2,-18,-2,-14,-9,-12],steel)
 box(-13,-21,9,2,metal);box(-16,-15,13,2,honey)
 g.translate(-10+raised*.55,-3-raised*.4);g.rotate(.1+stagger*.3)
 poly([-15,-10,0,-15,14,-10,13,6,10,12,0,20,-12,12,-15,4],coal)
 poly([-13,-9,0,-13,12,-9,11,6,8,11,0,17,-10,10,-13,3],ash?'#e99c61':metal)
 poly([-10,-7,0,-10,10,-7,9,5,0,14,-8,8],deep)
 poly([0,-10,10,-7,9,5,0,14],mid)
 insignia(0,0,7.5,id,lit)
 g.restore()
}
function fire(x,y,sz){
 g.save();g.translate(x,y);g.scale(sz,sz)
 let w=Math.sin(clock*11+x)*5,j=Math.cos(clock*8+y)*6
 let flare=g.createRadialGradient(0,-20,2,0,-20,55+j)
 flare.addColorStop(0,'#ffcd5099');flare.addColorStop(1,'#ff6c1700')
 box(-70,-90,140,140,flare)
 poly([-13,1,-16,-16,-10,-12,-6,-34+w,-3,-24,5+w,-50+j,8,-18,15,-27,13,-2], '#f46736')
 poly([-9,0,-10,-13,-4,-9,2+w,-32+j,5,-12,11,-16,8,0], '#ffb539')
 poly([-5,0,0,-17+j,5,0], '#fffbb3')
 poly([-20,0,20,0,10,12,-10,12],coal);box(-20,0,40,3,'#b46a48')
 g.restore()
}
// A second crossing in the valley, seen through the battlements.
const passArt=document.getElementById?.('passArt'),islandArt=document.getElementById?.('islandArt')
let chapter=null
// Online play. A room owns a temporary army choice, never the campaign save.
let net=null
// Rotate through every battlefield in a six-round series. The terrain is purely visual.
function roomArena(code,round){
 let start=0
 for(const ch of code)start=(start+ch.charCodeAt(0))%6
 return (start+round-1)%6
}
function standOnline(){
 if(!hosted||net||!stand||stand.n!==1||state!=='ready')return
 goMap();onlineMenu()
 if(net)createCoop()
}
function onlineMenu(invite=''){
 if(net||!hosted||defenseFrame)return
 desk=null;kingdomOpen=false
 if(typeof pagesMode!=='undefined'&&pagesMode){location.assign('https://ember-pass.onrender.com/#online');return}
 net={home:stage,story:chapter,saved:save,mode:'menu',coop:false,campaign:false,best:onlineBest(),pick:save.house,code:'',index:0,phase:'',round:0,
 slots:[],info:'',wait:false,quit:false,latency:0,invite,wire:null,attempts:0,typing:false,lastFrame:0}
 chapter=null;guide=false;map=true;confirmReset=false
 if(invite){
  let ticket
  try{if(performance.getEntriesByType('navigation')[0]?.type==='reload')ticket=JSON.parse(sessionStorage.getItem('emberSeat'))}catch{}
  if(ticket?.code===invite){net.key=ticket.key;net.code=invite;connect('resume')}
  else connect('join',invite)
 }
}
let defenseFrame=null,desk=null
const works=[
 ['Ramparts','+30 wall health'],
 ['Watchtowers','Fire at invaders'],
 ['Wall archers','+22% bow damage'],
 ['Catapults','Blast enemy groups']
]
function defenseCity(){
 return save.won.includes(stage)?stage:save.won.find(invasion)??save.won[0]??0
}
function defenseSetup(i){
 return {stage:i,level:1+Math.floor(i/2),up:save.forts.slice()}
}
function secureCity(i){
 if(!invasion(i))return false
 save.held|=1<<i;save.coins+=2
 save.renown[save.house]=Math.min(4,save.renown[save.house]+1)
 persist();return true
}
function openDesk(){kingdomOpen=false;desk=defenseCity()}
function launchSelected(){if(save.won.includes(stage))openDesk();else enter()}
function buildWorks(j){
 let n=save.forts[j]
 if(n>=2||n+1>save.coins)return
 save.coins-=n+1;save.forts[j]++;persist();cue('step',.5,430)
}
function hostCity(i=defenseCity()){
 desk=null
 if(!net)onlineMenu()
 if(net)connect('create','',true,false,defenseSetup(i))
}
function startField(config,n=null){
 const f=defenseFrame=document.createElement('iframe')
 f.title='The Great Clash · '+lands[config.stage][0]
 f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:1000;background:#121322'
 f.bridge={config,victory:config.road?victories[config.stage]:'',story:config.road?roadStory[config.stage]:'',name:lands[config.stage][0],muted,playerIndex:n?.index||0,online:!!n,
  wait:n?.wait,count:n?.phase==='count'?n.count:0,
  send:(k,x,y)=>{if(net===n&&n?.phase==='play'&&!n.wait)netSend('siege',{k,x,y,round:n.round})},
  gift:n?.defense?.road?giftsRoad[n.defense.lastGift]?.[0]:null,
  done:()=>!n&&(config.road?winRoad(config.stage):secureCity(config.stage)),exit:()=>n?leaveRoom():closeField()}
 f.srcdoc=clashTemplate.replace('@@unit@@',()=>soldier.toString())
 document.body.appendChild(f)
}
function closeField(){
 if(!defenseFrame)return
 const finish=!defenseFrame.bridge.online&&defenseFrame.bridge.config.road&&save.road.length===6
 defenseFrame.remove();defenseFrame=null;if(finish){chapter.t=0;runFilm(true)}buttons=[];window.focus()
}
function deskKey(k){
 if(k==='Escape'||k==='KeyG')desk=null
 else if(k==='Enter'||k==='Space')startField({...defenseSetup(desk),seed:Math.floor(Math.random()*2147483647),players:1})
 else if(k==='KeyV'&&hosted)hostCity(desk)
 else if(k==='KeyR'&&save.won.includes(desk)){stage=desk;desk=null;enter()}
 else if(/^Digit[1234]$/.test(k))buildWorks(+k[5]-1)
}
function cityDesk(){
 const i=desk,owned=save.won.includes(i),risk=invasion(i),name=lands[i][0]
 if(passArt?.naturalWidth)g.drawImage(passArt,0,0,1000,640)
 box(0,0,1000,640,gradient(0,640,'#15152bdc','#241d3380','#101125ff'))
 
 label('Hold '+name,500,114,50,paper,'center','Georgia')
 label(risk?'The Ash Legion is marching. Hold the walls for 2 crowns.':owned?'City secured   •   Practice the defense':'Practice siege   •   Take Ember Pass on the map to earn rewards',500,154,19,white)
 for(let j=0;j<9;j++){
  const d=j<5?1:-1
  soldier(184+j*78+(d<0?22:0),259,d,j===0||j===8?1:0,Math.sin(clock*5+j),0,false,save.house)
 }
 plaque(41,276,918,193,gold,gradient(276,469,'#34293cee','#17182bee','#101326'))
 label('Fortifications',65,309,20,gold,'left')
 label('◆  '+save.coins+' crowns',932,309,17,gold,'right')
 works.forEach(([title,desc],j)=>{
  let x=57+j*223,h=save.forts[j],c=h===2?blue:h<save.coins?gold:'#bea9ad'
  action(x,326,215,126,'',()=>buildWorks(j),h<save.coins&&h<2,c)
  label(title,x+107,358,21,paper,'center','Georgia')
  label(desc,x+107,385,15,white)
  label(h===2?'Fully built':'['+(j+1)+']  Lv '+(h+1)+'   •   '+(h+1)+' ◆',x+107,427,16,c)
 })
 action(141,489,hosted?352:718,62,'Defend solo   [Enter]',()=>deskKey('Enter'),true,gold,21)
 if(hosted)action(507,489,352,62,'Invite allies   [V]',()=>hostCity(i),true,blue,21)
 btn(55,576,166,41,'Map    [Esc]',()=>desk=null)
 if(owned)btn(718,576,225,41,'Replay conquest   [R]',()=>deskKey('KeyR'))
 
}
const roadColors=['#86ffe1','#80caff','#f8afff','#ffc08c']
function hostRoad(){connect('create','',true,false,undefined,true)}
function roadBallot(k){
 const n=net
 if(!n?.defense?.road||n.phase!=='vote'||n.wait||n.busy||clock-n.draftAt<.32)return
 n.selection=k
 netSend('vote',{k,round:n.round})
}
function storyBallot(n){
 const d=n.defense,i=d.stage,own=n.votes[n.index]
 label(lands[i][0]+(i?' taken':' held'),500,102,40,paper,'center','Georgia')
 label(victories[i],500,147,20,white)
 label('Next   /   '+lands[i+1][0],500,208,19,gold)
 roadGifts[i].forEach((gift,k)=>{
  const x=96+k*415,cx=x+196,selected=own===k
  const edge=selected?'#82edce':n.selection===k?gold:'#cfbbd4'
  plaque(x,238,392,200,edge,gradient(238,438,selected?'#214e52':'#443044','#18182b'))
  label(giftsRoad[gift][0],cx,305,30,paper,'center','Georgia')
  label(gift===4?'One more rider per order':gift===5?'Two more shields per order':giftsRoad[gift][1],cx,345,19,white)
  const votes=n.votes.flatMap((v,j)=>v===k?[j]:[])
  votes.forEach((j,p)=>{
   const X=cx+(p-(votes.length-1)*.5)*63
   disk(X,393,23,ink);label('P'+(j+1),X,400,19,roadColors[j])
  })
  if(!votes.length)label('Vote   ['+(k+1)+']',cx,401,18,edge)
  buttons.push({x,y:238,w:392,h:200,fn:()=>roadBallot(k)})
 })
 label(n.wait?'Waiting for a player to reconnect':(own>=0?'Vote cast':'Pick a team upgrade')+'    ·    '+n.count+'s',500,504,22,gold)
 label('Player '+(n.captain+1)+' breaks ties',500,547,16,white)
 btn(32,569,156,44,'Leave   [Esc]',()=>n.quit=true)
 if(n.quit){
  buttons=[];box(0,0,1000,640,'#0c0e20df')
  label('Leaving ends the campaign for everyone.',500,272,25,paper)
  btn(226,335,260,60,'Stay   [Enter]',()=>n.quit=false,true,20)
  btn(514,335,260,60,'Leave   [Esc]',leaveRoom,false,20)
 }
}
function storyLobby(n){
 const d=n.defense,i=d.stage,over=n.phase==='over',win=over&&n.winner===0
 if(n.phase==='vote')return storyBallot(n)
 if(n.phase==='play'||n.phase==='count'){
  label('Chapter '+(i+1)+'    /    '+lands[i][0],500,328,38,paper,'center','Georgia')
  return
 }
 const s=n.slots[n.index]
 label(over?win?'The river runs':'Regroup at '+lands[i][0]:'The Stolen River',500,110,46,paper,'center','Georgia')
 label(over?win?'All six chapters complete':n.reason||'Try a new formation.': 'Defend Ember Pass. Take five forts. Free the river.',500,152,20,white)
 if(!over){
  label(n.code,500,230,48,gold)
  btn(662,188,190,49,n.copied>clock?'Copied!':'Copy invite   [C]',inviteFriend,false,17)
 }else label(d.kills+' enemies defeated',500,225,24,gold)
 for(let j=0;j<4;j++){
  const x=58+223*j,p=n.slots[j],c=p?roadColors[j]:'#62576a'
  plaque(x,265,213,132,c,p?'#1a1b30ee':'#11132999')
  if(!p){label('Open',x+106,340,19,'#b4adbe');continue}
  label('P'+(j+1)+(n.index===j?'  ·  YOU':''),x+106,319,24,c)
  label(p.online?p.ready?'Ready':'Waiting':'Offline',x+106,363,18,white)
 }
 label(n.closed?n.info:n.wait?'Reconnecting…':n.slots.length<2?'Share the code with up to three friends.':n.slots.length+' players   ·   Wait for your group before you all ready up.',500,455,18,white)
 btn(39,528,169,51,'Leave   [Esc]',leaveRoom)
 if(n.closed)return
 action(315,516,370,70,s?.ready?'Cancel ready':over?win?'Play again':'Retry chapter '+(i+1):'Ready   [Enter]',readyNet,true,gold,22)
 if(!s?.ready)btn(756,528,208,51,win?'Replay ending':'Watch intro',()=>runFilm(win,true),false,17)
}

function defenseLobby(n){
 const d=n.defense,over=n.phase==='over',s=n.slots[n.index]
 label( over?n.winner===0?'City secured':'Defense ended':'Hold '+lands[d.stage][0],500,103,43,paper,'center','Georgia')
 label(over?(n.reason||'')+'   •   '+d.kills+' defeated   •   Wall '+d.wall+'%'+(n.prize?'   •   +2 crowns':''):'Share this code   •   Everyone gets three squads to place before the horn.',500,147,17,white)
 label(n.code,500,220,50,gold)
 n.slots.forEach((p,j)=>{
  const x=63+222*j,c=['#86ffe1','#80caff','#f8afff','#ffc08c'][j]
  plaque(x,254,207,126,c,'#171729ef')
  label('P'+(j+1)+(j===n.index?'   •   YOU':''),x+103,304,24,c)
  label(!p.online?'Offline':p.ready?'Ready':'Waiting',x+103,349,19,white)
 })
 label(works.map(([t],i)=>t+' '+d.up[i]).join('    /    '),500,420,17,gold)
 label(n.closed?n.info:n.wait?'Reconnecting…':n.phase==='count'?'Prepare for battle':n.slots.length<2?'Waiting for friends   •   2–4 players':'Ready together   •   First defense rewards go to the host.',500,465,18,white)
 btn(41,533,170,48,'Leave   [Esc]',leaveRoom)
 if(!n.closed){
  action(319,518,362,69,s?.ready?'Cancel ready':over?'Try again   [Enter]':'Ready   [Enter]',readyNet,true,gold,21)
  if(!over)btn(745,533,216,48,n.copied>clock?'Invite copied':'Copy invite   [C]',inviteFriend)
 }
}

function disconnect(n){
 closeField()
 clearTimeout(n.reconnect);clearInterval(n.pinger)
 if(n.wire){if(n.wire.readyState===1)n.wire.send('{"op":"leave"}');n.wire.onclose=null;n.wire.close();n.wire=null}
 try{sessionStorage.removeItem('emberSeat');history.replaceState(null,'',location.pathname)}catch{}
}
function leaveRoom(){
 const n=net;if(!n)return
 disconnect(n);net=null;stage=n.home;save=n.saved
 map=true;chapter=n.story;state=undefined;stand=null;hover=-1;aiming=placing=guide=false;pending=null;msg=''
}
function netSend(op,data={}){
 const w=net?.wire
 if(w?.readyState===1)w.send(JSON.stringify({op,...data}))
}
function connect(op,code='',coop=false,campaign=false,defense,road=false){
 const n=net
 if(n.busy||n.mode==='sync'&&op!=='resume')return
 n.busy=true;n.info='';n.typing=false
 const ws=n.wire=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/battle')
 let timer=setTimeout(()=>{if(n.wire===ws&&n.busy)ws.close()},9000)
 ws.onopen=()=>{
  if(net!==n||n.wire!==ws)return
  netSend(op,{code:code||n.code,coop,campaign,defense,road,house:n.pick,key:op==='resume'?n.key:undefined})
 }
 ws.onmessage=e=>{
  if(net!==n||n.wire!==ws)return
  const m=JSON.parse(e.data)
  n.heard=performance.now()
  if(m.type==='mark'){
   if(n.coop&&n.phase==='play'&&!n.survival?.gifts){
    n.mark={l:m.l,index:m.index,mine:m.index===n.index,end:clock+2.6}
    n.marks[m.l]=n.mark
    if(!n.mark.mine){note('P'+(m.index+1)+' requests help in lane '+(m.l+1),2.6);cue('step',.54,450)}
   }
   return
  }
  if(m.type==='pong'){n.latency=Math.round(n.heard-n.ping);return}
  if(m.type==='error'||m.type==='closed'){
   clearTimeout(timer);disconnect(n);n.busy=false;n.key=null;n.info=m.message;n.wait=false;n.quit=false
   if(n.phase==='over')n.closed=true
   else{n.defense=null;n.film=null;stand=null;n.survival=null;n.slots=[];n.stats=null;n.mode='menu';map=true;n.phase='';n.code='';n.round=0;save=n.saved;stage=n.home}
   return
  }
  if(m.type==='seat'){
   clearTimeout(timer)
   Object.assign(n,{host:m.host,defense:m.defense,index:m.index,code:m.code,key:m.key,mode:'sync',busy:false,attempts:0,closed:false,quit:false})
   try{history.replaceState(null,'','#room='+n.code);sessionStorage.setItem('emberSeat',JSON.stringify({code:n.code,key:n.key}))}catch{}
   const ping=()=>{n.ping=performance.now();if(n.ping-n.heard>10500){ws.close();return}netSend('ping')}
   clearInterval(n.pinger);n.pinger=setInterval(ping,3000);ping()
  }
  if(m.type==='siege'){
   if(!n.defense||m.round!==n.round||!['count','play'].includes(n.phase))return
   if(!defenseFrame)startField(m.config,n)
   let b=defenseFrame.bridge;b.latest=m;b.receive?.(m)
   return
  }
  if(m.type==='room'){
   n.mode='room';n.coop=!!m.coop
   if(n.campaign!==!!m.campaign){n.campaign=!!m.campaign;n.best=onlineBest(n.campaign)}
   const was=n.phase
   n.phase=m.phase;n.slots=m.players;n.pick=n.slots[n.index].house;n.count=m.countdown;n.winner=m.winner;n.reason=m.reason
   n.wait=n.slots.some(s=>!s.online)
   n.defense=m.defense
   if(n.defense){
    if(m.round!==n.round){closeField();n.quit=false;n.film=null}
    n.round=m.round
    if(n.defense.road){
     if(m.phase==='vote'){
      closeField()
      if(was!=='vote'){n.draftAt=clock;n.selection=0;n.quit=false;cue('roar',.24)}
      n.votes=m.votes;n.captain=m.captain
     }
     if(m.phase==='over'&&was!=='over'&&m.winner===0)runFilm(true,true)
    }
    if(defenseFrame)Object.assign(defenseFrame.bridge,{wait:n.wait,count:n.phase==='count'?n.count:0})
    if(m.phase==='over'){
     closeField();n.overAt=clock
     if(was!=='over'&&!n.defense.road)n.prize=n.host&&m.winner===0&&secureCity(n.defense.stage)
    }
    return
   }
   if(n.round!==m.round&&m.round){
    n.round=m.round;n.stats=null;n.survival=null;n.mark=null;n.marks=[];n.nextMark=0;stage=n.coop?0:roomArena(n.code,n.round);stand=null;save={...n.saved,house:n.pick,level:[0,0,0]}
    reset();units=[];shots=[];wave=Infinity;state='play';n.lastFrame=0;n.quit=false;n.help=false
   }
   if(m.phase==='play'&&was!=='play')cue('roar',.3)
   if(m.phase==='over'&&was!=='over'){n.quit=false;n.help=false;n.overAt=clock;cue(m.winner===(n.coop?0:n.index)?'roar':'boom',.4)}
  }
  if(m.type==='miss')note(m.reason==='blocked'?'Gate blocked   •   Choose a clear lane':'No enemies there   •   Power saved')
  if(m.type==='frame')readFrame(m)
 }
 ws.onclose=e=>{
  clearTimeout(timer);if(net!==n||n.wire!==ws)return
  clearInterval(n.pinger)
  n.busy=false
  if(n.key&&e.code!==4000&&n.attempts++<12){
   if(defenseFrame)defenseFrame.bridge.wait=true
   n.wait=true;n.busy=true;n.reconnect=setTimeout(()=>{if(net===n){n.busy=false;connect('resume')}},1000)
  }else{
   disconnect(n);Object.assign(n,{defense:null,film:null,info:e.code===4000?'Seat opened in another tab.':'Cannot reach the match server. Try again.',mode:'menu',phase:'',round:0,key:null,wait:false,code:'',quit:false})
   save=n.saved;stage=n.home;map=true;stand=null;n.survival=null
  }
 }
}
function readFrame(m){
 const n=net,sign=n.index&&!n.coop?-1:1,pos=x=>sign<0?1000-x:x
 const own=m.teams[n.index],other=n.coop?null:m.teams[1-n.index]
 n.stats=m.teams;n.enemy=n.coop?3:other.house;n.theirFlag=other?.flag??-1
 if(n.coop)syncSurvival(n,m.stand)
 hp=sign<0?m.hp.slice().reverse():m.hp;time=m.time;mana=own.mana;power=own.power;lock=own.lock;flag=own.flag;pending=own.pending
 const old=new Map(units.map(u=>[u.id,u]))
 units=m.units.map(([id,d,l,k,x,max,h,cd,hit,dx,owner,elite,cast])=>{
  let prior=old.get(id),target=pos(x)
  if(!prior&&d*sign===1&&n.lastFrame)cue('step',.42,90)
  return {id,d:d*sign,l,k,owner,elite,cast,x:prior?.x??target,from:prior?.x??target,to:target,max,h,cd,hit,walk:!!dx,dx}
 })
 const visible=new Set(shots.map(s=>s.id))
 shots=m.shots.map(([id,k,from,to,l,age,span])=>{
  if(!visible.has(id))cue('arrow',.24,pos(from))
  return {id,k,from:pos(from),to:pos(to),target:{l,d:Math.sign(pos(from)-pos(to))},age,span:Math.max(.01,span)}
 })
 for(let [kind,a,b,l,d] of m.events){
  if(kind==='cast')castFX(a*sign,b,l,n.coop&&d!==n.index)
  if(kind==='gate'){alerts.push({d:sign*a,l:b,age:0,damage:l,ally:n.coop&&d!==n.index});cue(sign*a===1?'roar':'boom',.4)}
  if(kind==='tie')note('Both gates fell! Next crossing wins.')
  if(kind==='hit'){
   const x=pos(b);fx.push({x,y:288+70*l,k:a,a:0});cue(a>=6&&a<=8?'boom':'sound',a===8?.55:.13,x)
   if(d)dust.push({x,y:270+70*l,age:0,c:side(d*sign)})
  }
 }
 n.lastFrame=performance.now()
}
function paintMotion(dt){
 if(!net.lastFrame||net.wait||net.phase!=='play')return
 let p=Math.min(1,(performance.now()-net.lastFrame)/67)
 for(let u of units)u.x=u.from+(u.to-u.from)*p
 for(let s of shots)s.age=Math.min(s.span,s.age+dt)
 fx=fx.filter(f=>(f.a+=dt)<.28);dust=dust.filter(f=>(f.age+=dt)<.65);alerts=alerts.filter(f=>(f.age+=dt)<1.15)
}
function live(){return net&&!net.survival?.gifts&&net.phase==='play'&&!net.wait&&!net.busy&&!net.quit}
function sendOrder(l){
 if(!live())return
 lane=l
 if(placing)return rallyOnline(l)
 if(aiming)return special()
 netSend('deploy',{l,k:choice});msg=''
}
function rallyOnline(l){
 placing=false;aiming=false
 if(!live()||lock>0)return
 netSend('rally',{l});cue('roar',.16);note(boons[net.pick])
}

function chooseNet(house){
 net.pick=house;netSend('pick',{house})
}
function readyNet(){
 if(net.closed||net.busy||net.wait)return
 netSend('ready')
}
async function inviteFriend(){
 const n=net,url=location.origin+location.pathname+'#room='+n.code
 try{await navigator.clipboard.writeText(url);n.copied=clock+2}
 catch{window.prompt('Copy this invite link',url)}
}
// A room code identifies the mode, so the guest never has to select it twice.
function createCoop(){connect('create','',true)}
function createConquest(){connect('create','',true,true)}
const recordKey=campaign=>campaign?'ember.onlineKeeps':'ember.onlineWaves'
function onlineBest(campaign=false){
 try{return Math.max(0,parseInt(localStorage.getItem(recordKey(campaign)),10)||0)}catch{return 0}
}
function typeRoom(){
 const n=net
 if(n.busy||n.typing)return
 n.typing=true
 const box=document.createElement('dialog')
 box.style.cssText='box-sizing:border-box;width:min(92vw,440px);background:#1d1c32;color:#fff2d6;border:2px solid #ffcf83;border-radius:14px;padding:26px;text-align:center;font:16px Arial;box-shadow:0 0 0 150vmax #0a0919ba'
 box.innerHTML='<form><strong style="font: bold 29px Georgia">Join a room</strong><p>Enter your six-character code or paste an invite link.</p><input autofocus autocomplete="off" spellcheck="false" autocapitalize="characters" aria-label="Room code" placeholder="ROOM CODE" maxlength="300" style="box-sizing:border-box;width:100%;text-align:center;background:#100f21;border:2px solid #80d6ff;color:white;border-radius:7px;padding:14px;font:bold 22px monospace;letter-spacing:3px"><div role="alert" style="color:#ffb393;margin:12px 0;min-height:19px"></div><button type="button">Cancel</button> <button type="submit">Join room</button></form>'
 document.body.appendChild(box)
 const input=box.querySelector('input'),controls=box.querySelectorAll('button')
 controls.forEach((b,i)=>b.style.cssText='cursor:pointer;border:0;border-radius:7px;width:46%;padding:13px 5px;font:bold 16px Arial;background:'+(i?'#ffcf83;color:#21162d':'#45435c;color:white'))
 input.value=n.invite||''
 input.oninput=()=>{
  const invite=input.value.match(/#room=([a-z2-9]{6})(?:$|[?&#])/i)
  if(invite)input.value=invite[1].toUpperCase()
  box.querySelector('[role=alert]').textContent=''
 }
 const close=()=>{n.typing=false;box.close();box.remove()}
 controls[0].onclick=close
 box.oncancel=e=>{e.preventDefault();close()}
 box.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  let code=input.value.trim().toUpperCase().split('ROOM=').pop().split(/[?&#]/)[0].replace(/[\s-]+/g,'')
  if(!/^[A-Z2-9]{6}$/.test(code)){
   box.querySelector('[role=alert]').textContent='Check the code. Use six letters or digits 2–9.'
   input.select();return
  }
  close();n.invite=code;connect('join',code)
 }
 box.showModal();input.focus();input.select()
}
function syncSurvival(n,r){
 const old=n.survival
 n.survival=stand=r
 if(r.stage!==stage){
  stage=r.stage
  scenery();bg.getContext('2d').drawImage(canvas,0,0,1000,640)
 }
 if(r.cleared>n.best){
  n.best=Math.max(r.cleared,onlineBest(n.campaign))
  try{localStorage.setItem(recordKey(n.campaign),String(n.best))}catch{}
 }
 if(r.gifts&&!old?.gifts){
  n.selection=r.votes[n.index]??0;n.draftAt=clock;n.help=false;n.mark=null
  aiming=placing=false;msg='';casts=[];cue('roar',.22)
 }
 if(old&&old.n!==r.n){
  n.mark=null;n.marks=[];fx=[];dust=[];casts=[];alerts=[]
  note((n.campaign?lands[r.stage][0]:'Wave '+r.n)+'   •   '+(gifts[r.lastGift]?.[0]||'Hold the gate'),2.5)
  cue('step',.42)
 }
}
function voteGift(k){
 const n=net,r=n?.survival
 if(!r?.gifts||n.busy||n.wait||n.quit||clock-n.draftAt<.35)return
 n.selection=k
 netSend('vote',{k,wave:r.n})
}
function voteKeys(k){
 const n=net
 if(k==='ArrowLeft'||k==='ArrowRight')n.selection=(n.selection+(k==='ArrowLeft'?2:1))%3
 if(k==='Enter'||k==='Space')voteGift(n.selection)
 if(/^Digit[123]$/.test(k))voteGift(Number(k[5])-1)
}
function onlineDraft(){
 const n=net,r=n.survival,i=n.index,own=r.votes[i]
 buttons=[]
 box(0,0,1000,640,'#09091adb')
 plaque(52,56,896,528,gold,gradient(56,584,'#302639','#15162a'))
 if(n.campaign){
  label(lands[r.stage][0].toUpperCase()+'    •    KEEP '+r.cleared+' OF 6 TAKEN',500,85,15,gold)
  expeditionTrail(500,106,36,r.cleared)
 }else label('L A S T   S T A N D      /      W A V E   '+r.n+'   C L E A R',500,103,15,gold)
 label('Choose a team reward',500,155,38,paper,'center','Georgia')
 label('Most votes win   •   Tie priority starts with '+(r.captain===i?'you':'P'+(r.captain+1)),500,189,17,white)
 r.gifts.forEach((k,j)=>{
  const voters=r.votes.flatMap((v,p)=>v===j?[p===i?'You':'P'+(p+1)]:[])
  const x=84+281*j,c=own===j?gold:n.selection===j?paper:voters.length?coopColor:'#736477'
  plaque(x,216,270,222,c,gradient(216,438,own===j?'#65443a':voters.length?'#244751':'#393149','#211e33'))
  label(j+1,x+21,244,16,paper)
  giftIcon(k,x+135,263)
  label(gifts[k][0],x+135,322,24,gold,'center','Georgia')
  label(gifts[k][1],x+135,352,17,paper);label(gifts[k][2],x+135,377,15,k===6?red:'#c7ceda')
  label(voters.join('  •  ')||(n.selection===j?'◆  Select':''),x+135,415,16,own===j?gold:coopColor)
  buttons.push({x,y:216,w:270,h:222,fn:()=>voteGift(j)})
 })
 const next=n.campaign?'March on '+lands[r.n][0]+(r.n>=4?'   •   Warden':''):'Next wave   '+fronts[r.n%8]
 label('Gate   '+hp[0]+'/6      •      '+next+'      •      '+Math.ceil(r.remaining)+'s',500,479,17,paper)
 box(86,498,828,4,'#443b50');box(86,498,828*Math.max(0,Math.min(1,r.remaining/15)),4,gold)
 btn(84,520,125,42,'Leave',()=>n.quit=true)
 label(own==null?'←  →    Pick a reward       Space   Vote':'Waiting for votes   •   You can change your vote',562,548,16,gold)
}
function markLane(){
 if(!live())return
 if(net.nextMark>clock){note('Ping is recharging',.55);return}
 net.nextMark=clock+1.8;netSend('mark',{l:lane})
}
const seatColor=i=>['#86ffe1','#80caff','#f8afff','#ffc08c'][i]
function expeditionTrail(x,y,gap,lit){
 for(let j=0;j<6;j++){
  const cx=x+(j-2.5)*gap,c=j<lit?gold:'#93849f'
  if(j)box(cx-gap+6,y-1,gap-12,2,c)
  gem(cx,y,7,c)
  gem(cx,y,4,j<lit?paper:ink)
  if(j<lit)gem(cx,y-4,5,gold)
 }
}
function onlineStandBar(){
 const n=net,r=n.survival
 if(!r||!n.stats)return
 const left=r.plan.length+units.filter(u=>u.d===-1&&u.h>0).length
 box(0,0,1000,76,gradient(0,76,'#322940','#121428'));box(0,73,1000,2,gold)
 label('P'+(n.index+1)+'   /   TEAM GATE',22,29,16,gold,'left');label(hp[0]+' / 6',251,29,16,paper,'right')
 for(let j=0;j<6;j++)box(22+j*39,41,35,13,j<hp[0]?coopColor:'#483752')
 if(n.campaign){
  label('Keep '+r.n+' / 6',289,29,19,paper,'left','Georgia')
  expeditionTrail(560,24,37,r.cleared)
  label(left?left+' defenders left':'Defenders cleared',289,56,16,left?gold:coopColor,'left')
  label(hp[1]?'Enemy gate   '+hp[1]+' / '+n.slots.length:'Enemy gate breached',667,56,16,hp[1]?'#ffab88':coopColor,'right')
 }else{
  label('Wave '+r.n+'   •   '+fronts[(r.n-1)%8],495,31,24,paper,'center','Georgia')
  label(left+' / '+r.total+' enemies left     •     Best '+n.best+'     •     '+n.code,495,56,14,gold)
 }
 const allies=n.stats.flatMap((t,i)=>i===n.index?[]:[i])
 allies.forEach((i,row)=>{
  const t=n.stats[i],y=41+(row-(allies.length-1)/2)*21,c=seatColor(i)
  gem(715,y-5,5,c)
  label('P'+(i+1)+'  '+houses[t.house][0],728,y,14,c,'left')
  label('◆ '+Math.floor(t.mana),895,y,14,paper,'right')
  label('⚡ '+t.power+'%',981,y,14,t.power===100?gold:paper,'right')
 })
}
function teamOverlay(){
 const n=net
 n.stats?.forEach((t,i)=>{
  if(i===n.index||t.flag<0)return
  const y=237+t.flag*70+i*2
  box(54,y,883,2,seatColor(i));gem(84+i*14,y,5,seatColor(i))
 })
 btn(12,88,112,37,padMode?'Ping [R3]':'Ping [G]',markLane,!(n.nextMark>clock),15)
 for(const mark of n.marks){
  if(!mark||mark.end<=clock)continue
  const y=269+mark.l*70,c=mark.mine?gold:seatColor(mark.index)
  box(50,y-30,882,60,c+'21')
  for(let j=0;j<24;j++)box(55+36*j,y+25,18,3,c)
  plaque(106,y-18,117,35,c,ink)
  label(mark.mine?'Ping sent':'P'+(mark.index+1)+' • Help!',164,y+5,15,c)
 }
 if(n.campaign&&!n.help&&!pending&&!aiming&&!placing&&n.survival&&n.phase==='play'&&!units.some(u=>u.elite)){
  const clear=!n.survival.plan.length&&!units.some(u=>u.d===-1&&u.h>0)
  if(clear||!hp[1]||n.survival.age<6){
   plaque(298,164,404,37,gold,'#161427e8')
   label(clear?'Push through the right gate. Rams hit twice!':!hp[1]?'Gate breached! Finish the defenders.':'Clear the defenders and breach the right gate.',500,188,16,gold)
  }
 }
 if(n.help){
  panel(322,84,356,136,gold,ink)
  ;[n.campaign?'Clear the defenders. Break the right gate.':'Protect the left gate together.',n.campaign?'Protect the left gate. Rams deal 2 damage.':'Colored diamonds mark allied troops.','G   Ping lane      E   Switch power      X   Cast','H   Close help     •     Battle continues'].forEach((s,j)=>label(s,500,111+j*29,15,j===1?coopColor:white))
 }
}

function netKey(k){
 const n=net
 if(n.film){if(['Escape','Enter','Space'].includes(k))endFilm();return true}
 if(n.quit){if(k==='Escape')leaveRoom();else if(['Space','Enter','KeyP'].includes(k))n.quit=false;return true}
 if(k==='Escape'){
  if(placing||aiming)placing=aiming=false
  else if(n.help)n.help=false
  else if(n.phase==='vote'||n.phase==='play'||n.phase==='count')n.quit=true
  else leaveRoom()
  return true
 }
 if(n.busy||n.wait||n.closed)return true
 if(n.mode==='sync')return true
 if(n.mode==='menu'){
  if(k==='KeyG')hostCity()
  if(k==='KeyJ'||k==='KeyX')typeRoom()
  if(k==='KeyK'||padMode&&k==='Digit2')createConquest()
  if(k==='KeyS'||padMode&&k==='KeyR')createCoop()
  if(k==='Enter'||k==='Space')hostRoad()
  return true
 }
 if(n.defense?.road&&n.phase==='vote'){
  if(k==='ArrowLeft'||k==='ArrowRight')n.selection=1-n.selection
  if(k==='Digit1'||k==='Digit2')roadBallot(+k[5]-1)
  if(k==='Enter'||k==='Space')roadBallot(n.selection)
  return true
 }
 if(n.phase==='lobby'||n.phase==='over'){
  if(k==='KeyC'&&!n.closed&&n.phase==='lobby')inviteFriend()
  if(!n.defense&&(k==='ArrowLeft'||k==='ArrowRight'))chooseNet((n.pick+(k==='ArrowLeft'?2:1))%3)
  if((k==='Enter'||k==='Space')&&(n.phase!=='over'||clock-n.overAt>.5))readyNet()
  return true
 }
 if(n.survival?.gifts){voteKeys(k);return true}
 if(n.coop&&(k==='KeyG'||k==='KeyV')){markLane();return true}
 if(k==='KeyP'||k==='KeyH'){n.help=!n.help;return true}
 if(k==='KeyT')return true
 return !live()
}
function onlineScene(){
 const n=net,s=n.slots[n.index],coop=n.coop,r=coop?null:n.slots[1-n.index],over=n.phase==='over'
 const team='#88f4cb',menu=n.mode!=='room',connecting=n.busy||n.mode==='sync'
 if(passArt?.naturalWidth)g.drawImage(passArt,0,0,1000,640)
 box(0,0,1000,640,gradient(0,640,'#101127f5','#241d33b8','#101125ff'))
 label('E M B E R   P A S S     /     O N L I N E',500,39,14,gold)
 if(!menu&&n.defense?.road)return n.film?filmFrame():storyLobby(n)
 if(!menu&&n.defense)return defenseLobby(n)
 if(menu){
  label('Play online',500,87,43,paper,'center','Georgia')
  label('Create a private room and share the code or invite link with friends.',500,119,17,white)
  const cards=[
   ['The Stolen River','STORY   /   2–4 PLAYERS','Fight all six chapters together.','Create story room   [Enter]','#94e6ff',['#244e70','#22334c','#19172b'],hostRoad],
   ['Conquest','FOUR LANES   /   2–4 PLAYERS','Capture six keeps together.','Create conquest room   '+(padMode?'[Y]':'[K]'),gold,['#774334','#432c42','#1b1928'],createConquest],
   ['Last Stand','2–4   /   SURVIVAL','Hold out against endless waves.','Create co-op room    '+(padMode?'[LB]':'[S]'),team,['#195565','#15333e','#141823'],createCoop]
  ]
  cards.forEach(([title,tag,desc,button,c,colors,fn],i)=>{
   const x=30+318*i,cx=x+152,f=Math.sin(clock*2)
   plaque(x,145,304,337,c,gradient(145,482,...colors))
   box(x+16,148,272,2,c+'66')
   label(tag,cx,174,14,c)
   label(title,cx,209,27,paper,'center','Georgia')
   g.save();g.beginPath();g.rect(x+3,214,298,135);g.clip()
   disk(cx,317,94,c+'10');disk(cx,317,76,c+'13')
   for(let j=0;j<21;j++){
    const X=x+10+(83*j)%286,Y=344-((38*j+clock*18)%129)
    gem(X,Y,1.5+j%2,c+'75')
   }
   for(let j=0;j<10;j++){
    const X=x+j*34,Y=324-((j*47)%31),wall='#100f207a'
    box(X,Y,34,349-Y,wall)
    for(let k=0;k<3;k++)box(X+k*12,Y-7,7,7,wall)
    if(j%3===0)box(X+14,Y+9,4,7,c+'7d')
   }
   box(x,344,304,4,c+'60')
   if(i===1){
    disk(cx,278,58,'#f9a565');disk(cx,278,51,'#ffe098')
    for(let k of [-1,1,0]){
     const tx=cx+26*k,ty=249+Math.abs(k)*19
     box(tx-13,ty,26,344-ty,'#2c2039');box(tx-10,ty+2,10,342-ty,'#684055')
     for(let j=-1;j<=1;j++)box(tx+j*10-3,ty-5,6,7,'#2c2039')
     box(tx-2,ty+8,4,12,gold)
    }
    gem(cx,242,8,gold)
    hero(cx-61,339,-1,n.pick,1.12,{sword:.58,walk:f})
    hero(cx+61,339,1,(n.pick+1)%3,1.12,{sword:.58,walk:-f})
    
   }else if(i===2){
    hero(cx-88,338,-1,(n.pick+2)%3,.69,{sword:.49,walk:f})
    hero(cx+88,338,1,(n.pick+1)%3,.69,{sword:.49,walk:-f})
    hero(cx-36,344,-1,(n.pick+1)%3,1.22,{sword:.44,walk:-f})
    hero(cx+36,344,1,n.pick,1.22,{sword:.44,walk:f})
    gem(cx,237,9,team);gem(cx,237,4,coal)
   }else{
    for(let j=-2;j<=2;j++)hero(cx+49*j,344,1,j===0?n.pick:1,j===0?1.25:.72,{sword:.38,walk:f})
    gem(cx,244,8+f*2,gold)
   }
   g.restore()
   label(desc,cx,378,16,paper)
   action(x+15,400,274,55,button,fn,true,c,17)
   if(!connecting)buttons.push({x:x+3,y:148,w:298,h:249,fn})
  })
  label(connecting?'Connecting…':n.info||'Have a code? Join your friends below.',500,521,17,n.info?gold:white)
  if(connecting)buttons=[]
  else action(329,546,342,55,'Join by code    [J]',typeRoom,true,blue,20)

  btn(41,551,157,45,'Back   [Esc]',leaveRoom)
  if(!connecting)btn(733,551,220,45,'City defense   [G]',()=>hostCity(),false,17)
  return
 }
 const c=n.campaign?gold:coop?team:gold,cleared=n.survival?.cleared??0
 const victory=n.campaign&&n.winner===0
 const title=coop?(over?(victory?'The road is lit':n.closed?'Run ended':'The gate fell'):(n.campaign?'Six Keeps  •  Co-op':'Last Stand  •  Co-op')):over?(n.winner===-1?'Stalemate':n.winner===n.index?'Victory':'Defeat'):'Private battle'
 label(title,500,94,42,paper,'center','Georgia')
 plaque(26,22,226,71,c,'#14142be6')
 label('R O O M   C O D E',139,45,12,c)
 label(n.code.split('').join(' '),139,78,26,paper,'center','Consolas')
 if(!n.closed&&!over)btn(770,29,202,47,n.copied>clock?'Link copied!':'Copy invite   [C]',inviteFriend,true)
 if(coop){
  if(over){
   const kills=n.stats?.reduce((sum,p)=>sum+p.kills,0)||0
   plaque(748,22,226,71,c,'#14142be6')
   label(n.campaign?cleared+' / 6 keeps taken':waveLabel(cleared)+' cleared',861,51,18,paper)
   label(kills+' kills   •   Best '+Math.max(cleared,n.best||0),861,75,15,c)
  }
  for(let j=0;j<4;j++){
   const p=n.slots[j],x=38+j*233,mine=n.index===j,stats=n.stats?.[j]
   if(!p){
    if(over)break
    plaque(x,108,224,50,'#5a5068','#17172ac9')
    label('P'+(j+1)+'    •    Open',x+112,138,15,'#bcafc8')
    continue
   }
   const [army,tint]=houses[p.house],ready=p.online&&p.ready
   const status=n.closed?'':!p.online?'Offline':ready?'Ready':over?'Not ready':'Choosing'
   plaque(x,108,224,50,mine?gold:ready?team:'#85718a',ready?'#133735':'#18182d')
   insignia(x+23,133,13,p.house,tint)
   label('P'+(j+1)+(mine?'  YOU':''),x+46,129,14,mine?gold:white,'left')
   label(status,x+211,129,14,ready?team:paper,'right')
   label(over&&stats?stats.sent+' sent   •   '+stats.kills+' kills':army,x+46,148,14,over?white:tint,'left')
  }
 }else{
  const summary=over?(n.reason||'Gate points   '+hp[0]+' – '+hp[1])+'     •     Series   '+s.wins+' – '+r.wins:
   n.wait?'Reconnecting…':r?'Opponent    '+houses[r.house][0]+'    •    '+(r.ready?'Ready':'Choosing army'):'Waiting for your friend to join…'
  label(summary,500,137,18,white)
 }
 for(let i=0;i<3;i++){
  let x=38+311*i,C=houses[i][1],active=i===n.pick
  plaque(x,167,300,280,active?C:'#85718a',gradient(167,446,active?palette[i][3]:'#30263c','#17182c'))
  if(active){gem(x+150,169,9,C);box(x+12,172,276,2,C)}
  if(coop&&!n.closed){
   if(active)label('YOU',x+16,196,13,C,'left')
   const allies=n.slots.map((p,j)=>j!==n.index&&p.house===i?'P'+(j+1):'').filter(Boolean)
   label(allies.join('  '),x+283,196,13,team,'right')
  }
  hero(x+138,323,1,i,1.54,{sword:.54,walk:active?Math.sin(clock*3):0})
  label(houses[i][0],x+150,360,24,C,'center','Georgia')
  label(houses[i][2],x+150,390,17,white);label('Rally   '+boons[i],x+150,422,14,white)
  if(!n.closed&&!n.wait&&!n.busy)buttons.push({x,y:166,w:300,h:282,fn:()=>chooseNet(i)})
 }
 const count=n.slots.length,readyCount=n.slots.filter(p=>p.ready&&p.online).length
 const coopHint=count===1?'Invite 1–3 friends. Wait for everyone to join before you ready up.':
  readyCount+' / '+count+' ready    •    '+(!over&&count<4?'Wait for all friends to join before everyone clicks Ready.':'The battle starts when everyone is ready.')
 const duelHint=s.ready?'Ready! Waiting for your opponent.':over&&r?.ready?'Your opponent is ready to play again.':'←   →    Pick an army. Both players start with 7 supply and no upgrades.'
 label(n.closed?n.info:n.busy||n.wait?'Waiting for connection…':coop?coopHint:duelHint,500,487,17,white)
 if(!n.closed)action(324,516,352,54,s.ready?'Cancel ready':over?(coop?'Play again    [Enter]':'Rematch    [Enter]'):'Ready    [Enter]',readyNet,true,houses[n.pick][1],20)
 btn(29,576,151,42,'Leave   [Esc]',leaveRoom)
 const nextLand=lands[roomArena(n.code,n.round+1)][0]
 label(n.campaign?(victory?'All six keeps are yours.':over?'Defeated at '+lands[stage][0]+'.    •    '+cleared+' / 6 keeps taken':'Protect your gate and breach theirs.'):n.closed?'Room closed':coop?'←   →    Choose an army    •    Defend one gate together    •    Waves scale with team size':(over?'Next battlefield    ':'Battlefield    ')+nextLand+'      •      Break the gate or lead at 1:40',551,605,16,c)
 if(!coop&&over&&n.stats){
  const us=n.stats[n.index],them=n.stats[1-n.index]
  label('YOU  /  RIVAL',874,32,12,c)
  label('TROOPS    '+us.sent+' – '+them.sent,874,54,14,white)
  label('KILLS    '+us.kills+' – '+them.kills,874,75,14,c)
 }
}


function liveOverlay(){
 const n=net
 if(n.coop){
  if(n.survival?.gifts)onlineDraft()
  else teamOverlay()
 }else if(n.theirFlag>=0){
  let y=234+n.theirFlag*70
  box(52,y+5,894,3,red);box(947,y+9,6,49,red)
  insignia(974,y+34,14,n.enemy,red)
 }
 if(!n.coop&&n.help){
  panel(330,83,340,127,gold)
  ;['← →   Troop     ↑ ↓   Lane     Space   Deploy','R  Rally    E  Switch power    X  Cast    Q  Cancel','Defend your gate and cross theirs.','Live match continues.  H closes this guide.'].forEach((a,i)=>label(a,500,108+i*27,14,i===3?gold:white))
 }else if(!n.coop){
  panel(362,90,276,32,'#685471','#141528de')
  label('ROOM  '+n.code+'    •    '+(n.latency?n.latency+' ms':'LIVE'),500,112,15,gold)
 }
 if(!n.quit&&!n.wait&&!n.busy&&n.phase==='play')return
 buttons=[];box(0,0,1000,640,'#100d1e9e');plaque(186,201,628,233,gold,ink)
 if(n.quit){
  label(n.campaign?'Leave the campaign?':n.coop?'Leave Last Stand?':'Concede the match?',500,266,32,gold,'center','Georgia')
  label(n.coop?'Leaving ends the run for everyone.':'The battle continues while you decide.',500,304,18)
  btn(225,343,255,56,'Keep playing  [Space]',()=>n.quit=false,true)
  btn(515,343,259,56,n.coop?'Leave   [Esc]':'Concede  [Esc]',leaveRoom)
 }else if(n.busy||n.wait){
  label(n.busy?'Reconnecting…':n.coop?'Waiting for a teammate…':'Waiting for your opponent…',500,271,27,gold)
  label('The server holds the battle for up to 20 seconds.',500,311,17)
  btn(381,352,238,45,'Leave match',leaveRoom)
 }else{
  label(n.campaign?'Six Keeps   •   Defend left, break through right':n.coop?'Last Stand   •   Defend the gate together':lands[stage][0]+'   •   Defend the left gate',500,253,23,white)
  label(String(n.count),500,348,88,gold,'center','Georgia')
  label(n.campaign?'Clear every defender. Rams deal two gate damage.':'Choose a troop with ← → and deploy with Space',500,397,17)
 }
}

function riverMill(t,restored){
 const wet=restored,pi=Math.PI,cos=Math.cos,sin=Math.sin
 let state=8412
 const r=n=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)*n
 const c=(a,b)=>wet?b:a,ink='#2e2031',wood='#613633',light='#ed9958',pale='#ffdf8b'
 const tree=c('#703e41','#164e4f'),leaf=c('#ba633f','#539448'),grass=c('#d4944b','#98b83f')
 g.save()
 box(0,0,1000,640,gradient(0,296,c('#493757','#2362aa'),c('#da674e','#56c2ed'),c('#ffb95c','#fff5ae'),'#ffecae'))
 let glow=g.createRadialGradient(696,194,10,696,194,275)
 glow.addColorStop(0,'#fff7ad');glow.addColorStop(.42,'#ffcc7166');glow.addColorStop(1,'#ffdb7700')
 box(0,0,1000,475,glow);disk(696,194,45,'#fff3ab');disk(696,194,42,'#fffbd8')
 for(let i=0;i<28;i++){
  let x=r(1150)-150+t*(i%3+1),y=r(129)+55
  for(let j=0;j<10;j++)box(x+r(108),y+r(10),r(55)+7,1+r(5),j<7?'#fff3ce43':'#ffdc9b94')
 }
 for(let i=0;i<6;i++){
  let x=545+22*i+14*t,y=153+sin(i*2)*12-3*t,f=sin(t*5+i)*4
  line(x-7,y+f,x,y+2,wood);line(x,y+2,x+6,y+f,wood)
 }
 for(let j=0;j<3;j++){
  let base=[240,267,302][j],col=[c('#b36861','#76a2bd'),c('#904e56','#42758d'),c('#633749','#265364')][j]
  const ridge=x=>base-(x-699)**2*.00075+sin(x*.023+3*j)*14+sin(x*.052)*6
  for(let x=0;x<1000;x+=6){
   let y=ridge(x)+r(4)
   box(x,y,6,360-y,col)
   if(cos(x*.023+3*j)>.3)box(x,y,6,r(11),wet?'#caeff03b':'#ffa65759')
   if(j>0&&r(1)>.35){
    let h=5+r(29)*j*.57
    poly([x-5,y+4,x,y-h,x+6,y+4],col)
   }
  }
 }
 // The distant aqueduct leads the eye down to the old channel.
 for(let x=566;x<839;x+=32){
  box(x,286,8,36,wood);box(x,286,32,6,wood)
  poly([x+7,292,x+15,292,x+8,302],wood);poly([x+24,292,x+32,292,x+32,301],wood)
  box(x,284,32,2,light)
 }
 box(0,313,1000,330,gradient(313,544,grass,leaf,tree))
 for(let i=0;i<680;i++){
  let x=r(1000),y=320+r(152)
  box(x,y,3+r(38),1+r(4),[tree,leaf,grass,'#ffdc755e'][i%4])
 }
 function crop(x,y,h){
  const bend=sin(t*2+x*.048)*h*.09+(wet?.14:-.32)*h,X=x+bend,Y=y-h
  line(x,y,X,Y,tree,2)
  line(x,y,x+bend*.36+h*.24,y-h*.46,grass,2)
  line(x,y-5,x+bend*.8-h*.18,y-h*.59,leaf,3)
  const k=wet?1:-1
  line(X,Y,X+6,Y-h*.24*k,'#f9b651',4)
  for(let j=0;j<4;j++)box(X+j*1.4-2,Y-h*.06*j*k,4,2,pale)
 }
 for(let i=0;i<110;i++)crop(764+r(244),334+r(68),11+r(37))
 // One riverbed, two seasons. Broken tiles in the dust become rippled reflections.
 g.save()
 poly([675,300,705,300,751,316,740,328,705,335,739,354,832,365,837,380,802,400,1030,472,1000,650,0,640,0,505,178,454,344,426,402,381,644,344,670,324,695,318],gradient(305,566,...(wet?['#ffed97','#72dce3','#278bbd','#155189','#14264b']:['#feae5b','#c07349','#874438','#56283a'])))
 g.clip()
 if(wet){
  for(let i=0;i<610;i++){
   let y=302+r(219),s=(y-290)/120,x=r(980)+sin(t*1.7+i)*s*14
   box(x,y,5+r(55)*s,1+r(4),Math.abs(x-680)<r(85)*s?'#ffffaac4':['#17447188','#b4ffff99','#16448d77','#f5fff754'][i%4])
  }
 }else{
  for(let i=0;i<675;i++){
   let x=r(1000),y=307+r(225)
   box(x,y,2+r(20),1+r(3),i%2?'#ffd88140':'#541e324a')
  }
  for(let i=0;i<28;i++){
   let x=108+r(800),y=353+r(124),s=(y-305)/125
   for(let j=0;j<4;j++){
    let X=x+17*s+r(48)*s,Y=y+(-16+r(36))*s
    line(x,y+2,X,Y+2,'#ffbc6980',4*s)
    poly([x,y-2*s,X,Y,X,Y+3*s,x,y+s],wood)
    if(j%2)line(X,Y,X-6*s,Y+17*s,wood,s*2)
    x=X;y=Y
   }
  }
 }
 g.restore()
 for(let i=0;i<65;i++){
  let x=310+r(285),y=382+r(51)
  box(x,y,21+r(40),5,'#21183956')
 }
 // Half-timbered mill, fieldstone millrace and a shingled roof.
 box(67,195,365,207,ink);box(77,208,336,176,'#724044')
 for(let row=0;row<6;row++)for(let j=0;j<11;j++){
  let x=65+32*j+row%2*16,y=305+15*row
  box(x,y,30,13,['#836060','#56394a','#694858'][Math.floor(r(3))]);box(x,y,28,2,'#bc7a59')
 }
 box(76,205,329,92,gradient(208,298,'#83443d','#f3b267'))
 poly([76,210,163,132,256,210],light)
 for(let j=0;j<4;j++){
  let x=75+84*j
  box(x,205,9,99,wood);box(x+1,214,2,80,light)
  line(x+6,289,x+84,223,wood,10);line(x+6,223,x+84,289,wood,8)
 }
 box(64,292,360,11,ink);box(64,292,358,3,light)
 box(155,136,14,69,wood);box(65,201,360,14,ink);box(66,201,356,3,light)
 for(let x of [119,201,285]){
  box(x-17,224,34,52,wood);box(x-14,227,28,47,ink)
  for(let i=0;i<2;i++)for(let j=0;j<3;j++)box(x-11+i*12,230+j*14,9,11,wet?'#ffcb6b':'#492d36')
  box(x-23,275,46,7,ink);box(x-22,275,45,2,light)
 }
 box(259,83,34,65,ink);box(266,87,24,55,'#764350');box(253,80,44,11,wood);box(254,80,43,3,light)
 if(wet)for(let i=0;i<9;i++){let p=(t*.38+i*.11)%1;disk(274+39*p,82-p*64,4+p*10,'#fff8dc36')}
 poly([37,216,163,95,360,95,459,211,249,211,163,126,64,217],ink)
 for(let j=0;j<10;j++){
  let x=166+j*9,y=101+j*10
  for(let k=0;k<11;k++){
   let X=x+k*17,Y=y+Math.floor(r(3))
   let color=['#632d3a','#823b38','#9f4839','#aa4c3b'][Math.floor(r(4))]
   poly([X,Y,X+17,Y,X+25,Y+11,X+9,Y+11],color)
   line(X+9,Y+10,X+23,Y+10,r(8)>2?'#512839':light,2)
  }
 }
 line(162,98,366,98,light,5);line(37,216,163,99,light,5)
 line(163,120,247,210,'#9e5240',6)
 for(let i=0;i<24;i++)box(246+r(188),205+r(4),4+r(9),r(8),ink)
 box(145,331,58,69,ink);disk(174,335,29,ink)
 for(let i=0;i<5;i++)box(150+10*i,331,8,62,wood)
 box(148,344,52,6,ink);box(148,377,52,5,ink);disk(190,363,3,pale)
 // Foreground wheel. Offset back rim and individually lit paddle edges.
 function rim(y,radius,width,color){
  g.beginPath();g.arc(0,y,radius,0,pi*2);g.strokeStyle=color;g.lineWidth=width;g.stroke()
 }
 g.save();g.translate(414,320)
 rim(-6,94,21,ink);rim(-6,90,8,wood)
 g.rotate(wet?-.62*t:.2)
 for(let i=0;i<24;i++){
  g.rotate(pi/12)
  box(-7,-111,18,30,ink);box(-4,-109,12,23,'#844138');box(-3,-108,12,4,light)
  if(i%2===0){
   box(-8,-93,16,94,ink);box(-5,-89,10,85,'#a15838');box(-5,-89,3,85,light)
   box(-2,-62,6,15,wood)
  }
 }
 rim(0,90,22,ink);rim(0,90,15,'#8f4837');rim(0,97,3,'#ffb85e');rim(0,84,2,light)
 for(let i=0;i<24;i++){
  g.rotate(pi/12);box(-1,-96,2,14,wood)
  disk(0,-90,4,ink);disk(1,-91,2,pale)
 }
 disk(0,0,27,ink);disk(0,0,23,'#c27142');disk(0,0,18,wood);disk(0,0,13,ink);disk(1,-1,8,light);disk(-2,1,6,'#72413b')
 g.restore()
 if(wet){
  for(let i=0;i<83;i++){
   let x=329+r(158),y=408+r(15),p=(t*1.9+i*.137)%1
   box(x,y,9+r(30),1+r(4),i%2?'#49a7c9':'#d1ffff')
   box(x+13*p,y-60*p*(1-p),3,4,'#efffff')
  }
  g.save();g.translate(747-21*t,395+sin(t*3)*4);g.rotate(.057*sin(t*3))
  box(-39,11,77,5,'#0c407486')
  poly([-36,-6,33,-6,23,9,-18,9],ink);poly([-30,-3,29,-3,21,5,-16,5],light)
  box(-32,-6,65,3,pale);box(1,-59,3,54,wood)
  poly([0,-55,-27,-13,0,-13],'#fff4bb');poly([6,-49,23,-16,6,-13],'#ffbe71')
  poly([3,-60,25,-57+sin(t*6)*2,3,-51],'#cb3b34')
  g.restore()
 }
 for(let d of [1,-1]){
  for(let i=0;i<66;i++){
   let dx=r(275),x=d===1?dx:1000-dx,y=399+dx*.21+r(27),w=r(27)+9
   disk(x,y,w,tree);disk(x+3,y-8,w*.78,leaf)
   for(let j=0;j<6;j++)box(x+r(w)-w*.5,y-6-r(w),r(11)+4,4,grass)
  }
  for(let i=0;i<50;i++){let dx=r(165);crop(d===1?dx:1000-dx,420+r(78),38+r(80))}
 }
 for(let i=0;i<77;i++){
  let x=(r(1000)+t*16)%1000,y=130+r(340)+13*sin(i+t)
  box(x,y,i%3+1,i%3+1,'#ffe6a9bc')
 }
 const haze=g.createRadialGradient(685,218,40,685,218,715)
 haze.addColorStop(0,wet?'#ffeba121':'#ffd57039');haze.addColorStop(.52,'#be6d3300');haze.addColorStop(1,'#1d11297a')
 box(0,0,1000,640,haze)
 g.restore()
}

const roadStory=[
 'Hold the pass until the last grain carts cross.',
 'Take Icewatch before the riders cut us off.',
 'Clear the archers from the old canal.',
 'Free the dam builders from Oakheart prison.',
 'Seize the iron key from Starfell’s gatehouse.',
 'Defeat the Ash King while Mira opens the gates.'
]
const victories=[
 'The carts are safe. At dawn we cross into Ash.',
 'Mira spots our stolen river beneath the ice.',
 'The canal leads straight to the king’s dam.',
 'The builders warn us. Break the dam and both kingdoms drown.',
 'The key turns. One last gate lies beneath the throne.',
 'The crown hits the stone. Then we hear the river.'
]
const riverLines=[
 'We used to feed half the valley. Now our mills stand still.',
 'Then the Ash King locked our river behind his walls.',
 'You lead the army. I’ll get the water running.',
 'Mira opened the gates one by one. Both banks held.',
 'From now on, each kingdom holds a key.'
]
function damScene(t,released){
 g.save()
 box(0,0,1000,640,gradient(0,640,'#252548','#c97777','#e9ad7d'))
 if(passArt?.naturalWidth)g.drawImage(passArt,0,-25,1000,580)
 box(0,0,1000,610,released?'#33396b38':'#180e39a1')
 for(let d of [-1,1]){
  g.save();g.translate(500,0);g.scale(d,1)
  for(let j=0;j<5;j++){
   let x=184+j*78,y=204-j*32
   poly([x,y,x+120,y-46,x+170,470,x-78,460],j%2?'#423044':'#32263e')
   poly([x,y,x+31,y-12,x+9,y+75,x+1,y+67,x-17,y+117],'#705066')
  }
  g.restore()
 }
 const ebb=Math.min(1,Math.max(0,(t-.25)*.52)),lift=released?ebb:1-ebb
 box(0,405,1000,190,gradient(405,595,'#453044','#ad6650','#553340'))
 for(let j=0;j<150;j++)box(j*73%990,409+j*17%148,5+j%17,2+j%4,'#23172b66')
 for(let row=0;row<10;row++){
  for(let j=-5;j<6;j++){
   let x=500+j*62+(row%2)*31,y=164+row*26
   box(x-32,y-1,63,27,'#241f36')
   box(x-30,y+1,59,23,(row+j)%3?'#615068':'#71596a')
   box(x-30,y+1,59,2,'#987180')
   box(x-28+j*j%17,y+8,18,4,'#271d323e')
  }
 }
 box(134,156,733,16,'#241c32');box(135,154,731,5,'#da9777')
 for(let x=144;x<850;x+=34)box(x,138,20,17,'#372639')
 for(let i=-1;i<=1;i++){
  const x=500+i*179,l=Math.max(0,Math.min(1,lift*(i===0?1.2:1)-(i===0?0:.25)))
  disk(x,296,76,'#21182d');disk(x,296,67,'#867182');disk(x,296,58,'#161528')
  box(x-58,296,116,130,'#151326')
  g.save();g.beginPath();g.rect(x-58,291,116,137);g.clip()
  const Y=425-118*l
  for(let a=-4;a<5;a++){
   box(x+a*13-5,278,10,Y-278,'#70423c')
   box(x+a*13-4,278,2,Y-278,'#b87550')
  }
  for(let b=0;b<4;b++){
   box(x-58,Y-b*47-12,116,13,'#302739')
   box(x-58,Y-b*47-12,116,3,'#ce9166')
   for(let a=-2;a<=2;a++)disk(x+a*24,Y-b*47-6,2,'#bca489')
  }
  g.restore()
  if(l>.01){
   const w=l*56,z=425+Math.min(166,l*290)
   poly([x-w,410,x+w,410,x+w*3,z,x-w*3,z],gradient(410,585,'#5ee4d7','#236895','#292e55'))
   for(let j=0;j<50;j++){
    let u=(j*.381+t*1.1)%1
    box(x+Math.cos(j*12)*w*(1+u*1.85),411+(z-413)*u,3+(j%14),2,j%3?'#a7f2ed90':'#fefdeb')
   }
  }
 }
 for(let x of [152,411,589,848]){
  const h=x===411||x===589?73:112
  box(x-34,h,68,434-h,'#251e35')
  box(x-29,h,58,424-h,gradient(h,420,'#71576c','#41354c','#292239'))
  for(let j=0;j<14;j++){
   box(x-28,h+21*j,55,2,'#2f233b')
   box(x-27+j*9%38,h+21*j+1,2,19,'#382539')
  }
  box(x-38,h,76,16,'#19172d')
  for(let k=-1;k<=1;k++)box(x+k*26-10,h-14,20,16,'#312235')
  box(x-36,h,72,4,'#e19767')
  for(let j=0;j<3;j++)box(x-4,283+j*46,8,21,'#1d162c')
  let c=released?'#226987':'#a3293d',f=4*Math.sin(t*4+x)
  poly([x-21,h+13,x+21,h+13,x+21+f,h+133,x+f,h+155,x-21+f,h+133],c)
  insignia(x,h+70,14,1,gold)
 }
 for(let j=0;j<2;j++){
  let y=185+j*13
  box(397,y,206,12,'#201c33');box(397,y,206,2,'#f7c080')
 }
 const angle=lift*5
 g.save();g.translate(500,190);g.rotate(angle)
 disk(0,0,41,ink);disk(0,0,37,'#967056');disk(0,0,28,ink)
 for(let j=0;j<8;j++){g.rotate(Math.PI/4);box(-3,0,6,35,'#be8763');disk(0,32,2,gold)}
 disk(0,0,12,gold);disk(0,0,8,'#43324a');g.restore()
 if(!released){
  box(0,443,1000,124,gradient(443,567,'#1e182500','#1c152b'))
  for(let x of [82,185,294,710,813,922])hero(x,510,x<500?1:-1,3,1.2,{sword:.18,walk:Math.sin(t*2+x)*.16})
 }
 g.restore()
}
function riverOath(t){
 box(0,0,1000,640,ink)
 if(passArt?.naturalWidth)g.drawImage(passArt,0,-20,1000,600)
 box(0,0,1000,600,gradient(0,570,'#2720408a','#581b3811','#1a142e99'))
 for(let j=0;j<22;j++){
  let x=1110-(j*49+t*24)%1120,y=385+Math.sin(j)*9
  g.save();g.translate(x,y);g.scale(.82,.82)
  soldier(0,0,-1,j%4?0:1,Math.sin(t*6+j),0,false);g.restore()
  if(j%5===0){
   box(x,y-105,3,100,coal)
   poly([x,y-105,x+41,y-100,x+29,y-88,x+46,y-73,x,y-77],'#92283d')
  }
 }
 box(0,385,1000,160,gradient(385,545,'#513546','#211a31'))
 for(let j=0;j<52;j++)box(29*j%1000,390+j*27%109,27,4,'#fb974522')
 hero(290,490,1,save.house,3.25,{walk:Math.sin(t*2)*.25,sword:.22})
 // Mira, the millwright, carries the model boat she carved for the river.
 g.save();g.translate(663,485+Math.sin(t*2)*2)
 const hair='#512836',shade='#281c32',skin='#edab79'
 poly([-106,0,-81,-93,-44,-152,41,-143,99,4],shade)
 poly([-92,0,-70,-101,-29,-145,22,-136,77,3],'#16505f')
 poly([0,-127,58,-113,99+Math.sin(t*3)*6,0,13,0],'#217d82')
 poly([-57,-87,-62,-162,50,-171,97,-51,46,-65,25,-116],hair)
 disk(-15,-157,59,shade);disk(-15,-156,54,hair)
 box(-69,-173,69,69,shade);box(-64,-168,65,59,skin)
 box(-69,-142,15,14,skin);box(-54,-153,11,15,shade);box(-54,-152,4,5,white)
 poly([-75,-165,-58,-198,6,-199,37,-170,51,-110,15,-120,-4,-149,-17,-178,-41,-162],hair)
 line(-60,-187,-31,-201,'#ad5338',7);line(-31,-201,0,-199,'#e0804c',6)
 poly([-74,-119,16,-100,55,-119,42,-88,-23,-62,-80,-98],'#d87837')
 poly([-62,-94,-138,-49,-13,-28,24,-68],'#113a49')
 const y=-64-15*Math.min(t,1)
 poly([-123,y,-78,-54,-86,-31,-150,y+20],shade)
 box(-166,y-3,54,24,shade);box(-161,y,46,15,skin)
 line(-59,-159,-45,-160,hair,4)
 line(-62,-119,-49,-121,hair,3)
 line(-9,-93,29,-102,'#ffb65d',4)
 gem(-31,-79,7,gold)
 poly([-203,y-23,-93,y-23,-111,y,-181,y],shade)
 poly([-195,y-20,-101,y-20,-115,y-6,-179,y-6],'#c77938')
 line(-196,y-22,-99,y-22,gold,5)
 box(-150,y-82,4,59,shade)
 poly([-155,y-78,-155,y-32,-189,y-32],paper)
 poly([-142,y-74,-109,y-32,-142,y-32],'#fcbe66')
 g.restore()
}
function runFilm(outro=false,replay=false){
 const owner=net||chapter
 owner.film={outro,replay,t:0,shot:-1}
}
function endFilm(){
 if(net){net.film=null;return}
 const f=chapter.film
 chapter.film=null
 save.riverIntro=true;persist()
 if(!f.outro&&!f.replay)playRoad()
}
function filmFrame(){
 const f=(net||chapter).film,span=4.3,s=Math.floor(f.t/span),local=f.t%span
 if(s>=(f.outro?2:3)){endFilm();return}
 const n=f.outro?s+3:s
 if(n!==f.shot){f.shot=n;cue(n===1?'boom':'step',.28,310)}
 g.save();g.translate(500,300);g.scale(1+local*.009,1+local*.009);g.translate(-500,-300)
 if(n===0||n===4)riverMill(local,n===4)
 else if(n===2)riverOath(local)
 else damScene(local,n===3)
 g.restore()
 box(0,0,1000,50,'#10121e')
 box(0,475,1000,165,gradient(475,640,'#10131d00','#0b0d17','#0b0d17'))
 box(0,522,1000,118,'#0b0d17')
 label(n<3?'M I R A    /    Y O U R   S I S T E R':'T H E   R I V E R   R U N S',500,551,15,gold)
 label(riverLines[n],500,593,25,paper,'center','Georgia')
 g.save();g.globalAlpha=Math.max(0,1-Math.min(local,span-local)/.35)
 box(0,0,1000,640,'#0b0d17');g.restore()
 btn(862,7,119,36,'Skip   [Esc]',endFilm)
}

const roadGifts=[[2,1],[3,0],[1,2],[0,3],[4,5]]
const giftsRoad=[['Stone walls','+30 wall health'],['Lookouts','Fire from towers'],['Longbows','+22% arrow damage'],['Catapults','Blast groups of enemies'],['Lancers','Two more riders per order'],['Vanguard','Three more shields per order']]
function roadProgress(){
 const a=Array.isArray(save.road)?save.road:[]
 const valid=[]
 for(let i=0;i<Math.min(6,a.length);i++){
  if(i===5&&a[i]===6)valid.push(6)
  else if(i<5&&roadGifts[i].includes(a[i]))valid.push(a[i])
  else {if(i<5&&a[i]===-1)valid.push(-1);break}
 }
 save.road=valid
}
function winRoad(i){
 if(save.road.length!==i)return false
 save.road.push(i===5?6:-1);persist();return true
}
function playRoad(){
 const i=save.road.length
 if(i===6||save.road.at(-1)===-1)return
 const up=[0,1,2,3].map(k=>save.road.filter(x=>x===k).length)
 startField({players:1,road:true,stage:i,level:1+Math.floor(i/2),up,extra:save.road[4],seed:Math.floor(Math.random()*2147483647)})
}
function chooseRoad(j){
 const i=save.road.length-1
 if(save.road[i]!==-1||!roadGifts[i]?.includes(j))return
 save.road[i]=j;persist();playRoad()
}
function homeKey(k){
 const c=chapter,i=save.road.length,go=k==='Enter'||k==='Space'
 if(c.restart){
  if(go){save.road=[];persist();c.restart=false;runFilm()}
  else if(k==='Escape')c.restart=false
  return
 }
 if(k==='KeyI'){runFilm(i===6,true);return}
 if(k==='Escape'||k==='KeyC'){march(false);return}
 if(k==='KeyS'||padMode&&k==='KeyR'){march(false);tryStand(false);return}
 if(save.road.at(-1)===-1){
  if(k==='ArrowLeft'||k==='ArrowRight')c.boon=1-c.boon
  if(go||k==='Digit1'||k==='Digit2')chooseRoad(roadGifts[i-1][go?c.boon:+k[5]-1])
 }else if(go){if(i===6)c.restart=true;else if(!i&&!save.riverIntro)runFilm();else playRoad()}
}
function homeScene(){
 const c=chapter,i=save.road.length,done=i===6,pending=save.road.at(-1)===-1
 if(c.film)return filmFrame()
 if(i&&!done){
  atlasPanel(true)
  label('CHAPTER  '+(i+1)+'   /   6',831,68,16,gold)
  label(lands[i][0],831,128,37,paper,'center','Georgia')
  shortLines(roadStory[i],831,177,272,19)
  if(pending){
   label('Pick one to march',831,304,19,gold)
   roadGifts[i-1].forEach((j,l)=>{
    const y=327+l*102
    action(690,y,282,86,'',()=>chooseRoad(j),c.boon===l)
    label(giftsRoad[j][0],831,y+36,22,paper,'center','Georgia')
    label(giftsRoad[j][1],831,y+64,16,white)
   })
  }else{
   hero(822,388,1,save.house,1.72,{walk:Math.sin(clock*2)*.5,sword:.52})
   action(690,429,282,69,'Continue',playRoad,true,gold,23)
  }
 }else{
  if(done)riverMill(Math.min(10,c.t),true)
  else{
   if(passArt?.naturalWidth)g.drawImage(passArt,0,0,1000,545)
   else box(0,0,1000,640,ink)
   for(let j=0;j<42;j++){
    const row=Math.floor(j/14),x=((j%14)*84+c.t*(21+row*7)+row*36)%1176-88
    g.save();g.translate(x,404+row*37);g.scale(.76+row*.37,.76+row*.37)
    soldier(0,0,1,j%6===0?4:row===0?1:0,Math.sin(clock*7+j*.4),0,false,save.house)
    g.restore()
   }
   hero(454,487,1,save.house,2.15,{walk:.67*Math.sin(clock*5),sword:.32})
  }
  box(0,0,1000,224,gradient(0,224,'#11162df0','#23183394','#27122300'))
  box(0,422,1000,218,gradient(422,555,'#11132700','#111421'))
  const title=done?'The river runs':'Ember Pass'
  label(title,500,108,74,coal,'center','Georgia');label(title,500,104,74,paper,'center','Georgia')
  label(done?'B O T H   K I N G D O M S   S A V E D':'T H E   S T O L E N   R I V E R',500,148,18,coal)
  label(done?'B O T H   K I N G D O M S   S A V E D':'T H E   S T O L E N   R I V E R',500,146,18,paper)
  if(c.restart){
   label('Restart the story? Your conquest map stays saved.',500,518,21,paper)
   action(200,554,290,56,'Start over',()=>homeKey('Enter'),true)
   action(510,554,290,56,'Cancel',()=>homeKey('Escape'));return
  }
  action(312,495,376,65,done?'Play again':save.riverIntro?'Return to the pass':'Start campaign',()=>homeKey('Enter'),true,gold,25)
 }
 btn(79,579,260,44,'Free conquest',()=>march(false),false,18)
 btn(370,579,260,44,'Last Stand',()=>homeKey('KeyS'),false,18)
 btn(661,579,260,44,hosted?'Online co-op':'Two players',()=>{if(hosted)onlineMenu();else{march(false);tryStand(true)}},false,18)
 if(i>0||save.riverIntro)btn(13,i&&!done?508:12,152,37,done?'Replay ending':'Replay intro',()=>runFilm(done,true))
 if(offline||damagedSave)label('Progress cannot be saved',500,32,16,red)
}
function shortLines(text,x,y,w,size){
 let line=''
 for(const word of text.split(' ')){
  const next=line?line+' '+word:word
  g.font='bold '+size+'px Arial'
  if(line&&g.measureText(next).width>w){label(line,x,y,size,white);line=word;y+=size+7}
  else line=next
 }
 if(line)label(line,x,y,size,white)
}

function opening(page='story'){chapter={page,t:0,pick:save.house,boon:0}}
function march(commit=true){
 if(commit)save.house=chapter.pick
 save.opening=true;save.seen=true;persist()
 chapter=null;map=true;confirmReset=false;hover=-1;state=undefined
}
function storyKey(k){
 let c=chapter,go=k==='Enter'||k==='Space'
 if(c.page==='finale'){if(go||k==='Escape')closeFinale();return}
 if(c.page==='story')return homeKey(k)
 if(k==='Escape')return march(false)
 if(c.page==='army'){
  if(k==='KeyC'||padMode&&k==='KeyX'){cycleRegalia();return}
  if(['ArrowLeft','ArrowUp'].includes(k))c.pick=(c.pick+2)%3
  if(['ArrowRight','ArrowDown'].includes(k))c.pick=(c.pick+1)%3
  if(/^Digit[1-3]$/.test(k))c.pick=+k[5]-1
  if(go)march()
  return
 }
}
function chapterText(){
 let c=chapter
 if(c.film)return (riverLines[c.film.shot]||'The Stolen River')+' Escape skips.'
 if(c.page==='finale')return (save.watch>save.haven?'Guardians of the Pass.':'The road home.')+' All six keeps are free. Press Enter to return to the map.'
 if(c.page==='army')return 'Choose your army. '+houses[c.pick][0]+' '+houses[c.pick][2]+'. Rally grants '+boons[c.pick]+'. Left and right to choose. Enter to continue. '+(honors()?'Style '+regalia[regaliaId()]+'. Press C to change style.':'Win a keep to unlock styles.')
 if(save.road.at(-1)===-1)return 'Choose a campaign upgrade with 1 or 2.'
 return 'Ember Pass. Enter for campaign. C for conquest. S for Last Stand. V for co-op.'
}
function finale(){
 const watch=(save.watch||0)>(save.haven||0)
 kingdomLandscape(true)
 label('E P I L O G U E',500,32,14,gold)
 const title=watch?'Guardians of the Pass':'The road home'
 label(title,500,81,44,coal,'center','Georgia')
 label(title,500,78,44,paper,'center','Georgia')
 box(0,372,1000,268,gradient(372,640,'#302238','#101225'));box(0,370,1000,2,gold)
 label(watch?'THE WATCH    /    '+save.watch+' TOWERS':'THE HAVEN    /    '+(save.haven||0)+' HOMES',500,414,15,gold)
 label(watch?'Mira takes the first watch. “You get some sleep.”':'Mira closes her lantern. “We can see our roof from here.”',500,466,23,paper,'center','Georgia')
 label(watch?'The last family crosses safely. On the ridge, your sister raises a light.':'The families come home as the mills begin to turn.',500,509,18,paper)
 label(watch?'One by one, the towers answer. No one stands alone tonight.':'When you reach your door, the table is already set for two.',500,539,18,paper)
 action(356,570,288,49,'Return to map',closeFinale,true)
}
function closeFinale(){chapter=null;state=undefined;ending=false}

function storyScene(){
 if(chapter.page==='finale'){finale();return}
 if(chapter.page==='army')return armyScene()
 homeScene()
}
// Earned heraldry is cosmetic. The campaign and Last Stand share one selection.
const regalia=['Classic','Silverwing','Royal guard','Phoenix']
function honors(){return save.won.length>=6?3:save.won.length>=3?2:save.won.length>=1?1:0}
function regaliaId(){
 const v=save.regalia
 return !net&&Number.isInteger(v)&&v>0&&v<=honors()?v:0
}
function cycleRegalia(){
 if(!honors()||net)return
 save.regalia=(regaliaId()+1)%(honors()+1)
 persist();cue('step',.4,340)
}
function fittings(){
 const level=honors(),id=regaliaId(),C=houses[chapter.pick][1]
 if(level)action(135,568,337,51,'Style    '+regalia[id]+(padMode?'    [X]':'    [C]'),cycleRegalia,false,C,17)
 else{
  plaque(135,568,337,51,'#524c68','#1c1b31')
  label('Capture a keep to unlock styles',303,599,16,'#cdc1d5')
 }
 action(491,568,374,51,'Lead the '+houses[chapter.pick][0],()=>march(),true,C,18)
}
// Draw around a brow at 0,0 so the portrait and the army use the same silhouette.
function helmStyle(id,C){
 const lift=Math.sin(clock*4)*1.1
 if(id===1){
  poly([2,-2,-8,-9,-24,-10+lift,-18,-4,-21,-3,-14,2,-18,5,-7,6],ink)
  poly([-3,-2,-9,-7,-20,-8+lift,-14,-3,-17,-2,-10,2,-14,4,-7,4],'#9cb7da')
  poly([-2,0,-9,-7,-20,-8+lift,-12,-4],white)
  poly([-6,1,-16,-2,-10,2],white)
 }else if(id===2){
  poly([-12,2,-13,-9,-5,-4,0,-12,6,-4,13,-9,11,2],ink)
  poly([-10,1,-11,-6,-5,-2,0,-9,6,-2,11,-6,9,1],gold)
  poly([-10,0,0,-4,10,0,7,2,-7,2],'#c8772c')
  gem(0,-3,4,ink);gem(0,-3,2.5,C)
 }else{
  poly([6,0,-1,-10,-17,-12,-14,-9,-26,-9+lift,-19,-4,-26,0,-19,0,-24,7+lift,-11,3,-8,6],ink)
  poly([3,0,-2,-8,-13,-10,-10,-7,-22,-7+lift,-15,-4,-21,-1,-16,-1,-21,5+lift,-9,1,-7,3],'#fb5139')
  poly([1,0,-5,-7,-12,-8,-7,-5,-17,-6+lift,-10,-3,-18,2,-6,0],gold)
  poly([-2,-1,-7,-4,-13,-4,-8,-2],white)
 }
 box(-11,0,23,3,ink);box(-10,0,21,1.5,id===1?white:gold)
 gem(-7,1,4,ink);gem(-7,1,2.6,C)
}
function crestTrim(id,C){
 for(let d of [-1,1]){
  g.save();g.scale(d,1)
  const tip=id===1?white:gold
  poly([18,-7,33,-16,28,-4,31,-6,23,7,26,6,13,16],ink)
  poly([20,-6,30,-12,25,-1,27,-2,20,8,15,12],id===3?'#ff6540':tip)
  poly([19,-4,30,-12,23,-5,19,5],id===3?gold:'#a5bfd9')
  g.restore()
 }
 if(id>1){
  poly([-12,-21,-14,-29,-6,-25,0,-33,6,-25,14,-29,12,-21],gold)
  gem(0,-26,4,ink);gem(0,-26,2.5,C)
 }
}

function armyScene(){
 let c=chapter
 if(passArt?.naturalWidth)g.drawImage(passArt,0,0,1000,640)
 box(0,0,1000,640,gradient(0,640,'#101129f2','#21173196','#0e1121ff'))
 btn(35,39,135,40,'Back',()=>march(false))
 label('Choose your army',500,99,44,paper,'center','Georgia')
 for(let i=0;i<3;i++){
  let x=43+i*310,center=x+147,selected=c.pick===i,C=houses[i][1],p=palette[i]
  plaque(x,157,294,360,selected?C:'#827080',gradient(157,516,p[3],coal,'#18172e'))
  if(selected){box(x+10,160,274,3,C);gem(center,162,9,C)}
  g.save();g.beginPath();g.rect(x+2,166,290,188);g.clip()
  for(let j=0;j<3;j++)disk(center,296,110-j*17,C+'10')
  hero(center-16,346,1,i,2.05,{regalia:regaliaId(),sword:.55,walk:selected?Math.sin(clock*3):0})
  g.restore()
  box(x+10,352,274,1,p[2])
  label(houses[i][0],center,389,26,C,'center','Georgia')
  label(houses[i][2],center,421,19,paper)
  label(champions[i][0]+'   Lv '+heroLevel(i)+'   •   '+heroEffect(i),center,457,16,C)
  label('Rally   '+boons[i],center,490,16,paper)
  buttons.push({x,y:157,w:294,h:360,fn:()=>{c.pick=i;cue('step',.35,center)}})
 }
 fittings()
}

let seed=53
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
// World and battlefield ornament
function star(x,y,r,lit=true){
 const p=[]
 for(let i=0;i<10;i++){let a=i*Math.PI/5,b=r*(i%2?.47:1);p.push(x+Math.sin(a)*b,y-Math.cos(a)*b)}
 poly(p,lit?'#ffd06b':'#564e61')
 if(lit)poly([x,y-r,x,y+1,x-r*.38,y-r*.3],'#fff5bb')
}
function rank(x,y,bits,size=9,gap=23){
 for(let i=0;i<3;i++)star(x+(i-1)*gap,y,size,!!(bits&(1<<i)))
}
// Keep silhouettes and cloth colors identify each province even before it opens.
function fort(x,y,i,taken,selected,ready){
 const tint=['#ff9651','#92dcff','#8ded89','#42d5ac','#c698ff','#ff6e55'][i]
 const roof=taken?side(1):tint,edge=selected?gold:taken?roof:ready?'#efcf99':'#93869d'
 const wall=['#ffd59f','#e2f5ff','#ffe2ac','#fff1c4','#dac6ff','#b896a5'][i]
 const shade=['#a66348','#6e94c1','#ad7051','#a78254','#8373bd','#684352'][i]
 const dark='#221b31',wave=Math.sin(clock*3+i),pulse=wave*2
 g.save();g.translate(x,y)
 if(selected){
  disk(0,-1,40+pulse,'#ffdb7555')
  disk(0,-1,36,'#fff1b1')
  disk(0,-1,34,'#914a31')
  for(let d of [-1,1]){
   let X=d*(46+pulse)
   poly([X,-9,X,7,X-d*10,-1],dark)
   poly([X-d,-6,X-d,4,X-d*8,-1],gold)
  }
 }
 disk(0,0,31,dark);disk(0,0,29,edge)
 disk(0,0,27,gradient(-27,25,i===5?'#9b3633':'#3a3452',shade,'#2b2537'))
 if(!ready)g.globalAlpha=.64
 // Different masonry, stepped merlons, spires, and skylights on the six keeps.
 for(let j of [-1,1,0]){
  let X=j*15,Y=j?[-11,-18,-8,-14,-11,-17][i]:[-21,-23,-20,-24,-22,-25][i]
  let w=j?6:9,peak=j?[0,11,8,0,12,9][i]:[8,12,12,6,14,0][i]
  g.save();g.translate(X,Y)
  box(-w-2,-1,w*2+4,18-Y,dark);box(-w,1,w*2,15-Y,wall);box(1,1,w-1,15-Y,shade)
  for(let b=8;b<13-Y;b+=6)box(-w+(b%4===0?0:3),b,3,2,shade)
  if(peak){
   poly([-w-3,2,0,-peak-2,w+3,2],dark)
   poly([-w,0,0,-peak,w,0],roof);poly([1,-peak+1,w,0,1,0],'#21193575')
  }else{
   for(let v of [-1,0,1]){box(v*(w-1)-3,-5,6,6,dark);box(v*(w-1)-2,-4,4,4,wall)}
   box(-w-1,1,2*w+2,2,shade)
  }
  box(-2,4,4,6,dark);box(-1,5,2,3,i===5?'#ff5436':'#ffd279')
  if(!j){box(-w,12,2*w,2,shade);box(-4,11,8,4,wall)}
  g.restore()
 }
 box(-22,14,44,4,dark);disk(0,9,7,dark);box(-7,9,14,7,dark)
 disk(0,10,4,shade);box(-4,10,8,6,shade);box(-1,6,2,10,dark)
 g.globalAlpha=1
 let top=[-39,-45,-42,-41,-46,-42][i]
 box(-1,top,2,10,white)
 poly([1,top-1,19,top+wave*2-1,15,top+5+wave,19,top+11+wave*2,1,top+10],dark)
 poly([1,top,17,top+wave*2,13,top+5+wave,17,top+9+wave*2,1,top+9],taken?side(1):'#fb6655')
 if(taken){disk(23,-20,13,ink);disk(23,-20,11,'#478974');line(17,-21,22,-16,white,3);line(22,-16,29,-25,white,3)}
 if(!ready){
  disk(24,-19,13,dark);panel(19,-27,10,11,'#f0d6ba',dark)
  box(17,-21,14,10,'#f0d6ba');box(23,-19,2,5,dark)
 }
 if(selected){
  let cy=top-9+pulse
  poly([-9,cy-6,9,cy-6,0,cy+5],dark);poly([-6,cy-5,6,cy-5,0,cy+2],gold)
 }
 plaque(-66,18,132,31,edge,selected?'#67412c':'#151528')
 label(lands[i][0],0,40,17,selected?gold:paper)
 g.restore()
}
function campaignGoal(){
 const won=save.won
 if(!won.length&&stage===0)return 'Take Ember Pass   •   Unlock the Pike'
 if(invasion(stage))return 'Counterattack   •   Win 2 crowns for defending'
 const threatened=won.find(i=>invasion(i))
 if(threatened!==undefined)return lands[threatened][0]+' under attack   •   Defend for 2 crowns'
 if(won.length===6)return 'Realm secured   •   Replay keeps to earn stars'
 if(open(5))return 'Take Ash Citadel to reclaim the realm'
 if(stage===1&&!open(4))return 'North road   •   Icewatch opens Starfell'
 if(stage===2&&!open(3))return 'Forest road   •   Briar Glen opens Oakheart'
 if((stage===3||stage===4)&&!won.includes(stage))return 'Capture for a permanent starting bonus'
 if(!won.includes(3)&&!won.includes(4))return 'Choose a road for supply or power'
 if(!won.includes(3))return open(3)?'Take Oakheart for extra starting supply':'Take Briar Glen to open Oakheart'
 if(!won.includes(4))return 'Take Starfell for extra starting power'
 return 'Take the remaining keeps to open Ash Citadel'
}
function nextConquest(won){
 // Recommend the road the player just opened without forcing the choice.
 const last=won.at(-1),branch=last===1||last===3?4:3
 return [branch,0,1,2,3,4,5].find(i=>!won.includes(i)&&unlocked(i,won))??5
}
function atlas(){
 for(let d of [1,-1]){
  let X=d===1?81:589,Y=d===1?463:233
  for(let n=-1;n<=1;n++){
   let a=X+n*6
   box(a-6,Y+9+Math.abs(n)*3,9,2,'#7db0b7')
  }
  poly([X-14,Y,X+14,Y,X+8,Y+7,X-8,Y+7],'#b87249')
  box(X-1,Y-24,2,25,'#f3bc7b')
  poly([X-2,Y-21,X-13,Y-3,X-2,Y-3],'#fff2bc')
  poly([X+2,Y-16,X+10,Y-3,X+2,Y-3],'#ee985b')
 }
 let x=76,y=145
 disk(x,y,26,'#be9960');disk(x,y,24,'#213549')
 for(let i=0;i<4;i++){
  g.save();g.translate(x,y);g.rotate(Math.PI*i/2)
  poly([-6,0,0,-31,0,0],gold);poly([6,0,0,-31,0,0],'#ae7545')
  g.restore()
 }
 disk(x,y,4,white);label('N',x,y-35,12,gold)
}
function vista(){
 if(stage===5){
  for(let [x,h,w] of [[602,36,35],[631,60,32],[664,83,46],[702,54,32],[735,34,33]]){
   let y=226-h
   box(x,y,w,h,'#43263c')
   for(let i=0;i<3;i++)box(x+i*w*.37,y-7,7,8,'#43263c')
   poly([x+w*.2,y,x+w*.51,y-w*.9,x+w*.8,y],'#43263c')
   for(let i=0;i<3;i++)box(x+7+i*9,y+8,3,10,'#ff854c')
   box(x+5,y+23,w-10,2,'#a95150')
   box(x+w*.46,y+28,6,15,'#ee5e41')
  }
  for(let x=120;x<890;x+=18)box(x,230-rand()*4,12,3,'#ff6f3b')
 }
 if(stage===4){
  for(let i=0;i<36;i++)box(130+rand()*720,79+rand()*56,2,2,'#fffbdaaa')
  for(let x of [185,208,230,763,790,809]){
   let y=164+rand()*40
   poly([x-9,228,x-8,y+12,x,y-14,x+8,y+12,x+12,228],'#60aab7')
   poly([x-9,228,x-8,y+12,x,y-14,x-2,228],'#afe0dc')
   poly([x-8,y+12,x,y-14,x+8,y+12,x,y+5],'#f2fff9')
  }
 }
 if(stage===3){
  for(let x of [170,789,827]){
   let y=156+rand()*21
   box(x-6,y,13,76,'#422d3d')
   for(let k=0;k<12;k++){let b=rand()*56-28;disk(x+b,y+rand()*32,14+rand()*9,b>8?'#45685b':'#365650')}
   for(let k=0;k<24;k++)box(x+rand()*66-33,y+rand()*16-8,7,4,'#85a560')
  }
 }
 for(let l=0;l<4;l++){
  let y=234+l*70
  for(let n=0;n<64;n++){
   let x=55+rand()*885
   if(stage===1||stage===4){box(x,y+2,rand()*21+6,3,'#dde3ff');box(x+4,y+5,7,2,'#b7cde4')}
   if(stage===2||stage===3){box(x,y+1,3,6,'#839c4d');box(x+3,y-3,2,8,'#afbe60');if(n%4===0)box(x-2,y-3,4,4,'#f4cf75')}
   if(stage===5){box(x,y+1,rand()*15+3,2,'#da5832');box(x+8,y+3,4,2,'#ff9a48')}
  }
 }
}
function weather(){
 const snow=stage===1||stage===4,leaf=stage===2||stage===3
 for(let i=0;i<36;i++){
  let x=(i*187+clock*(11+i%9))%1000,y=230-(i*73+clock*(12+i%12))%131
  if(snow){y=76+(i*113+clock*(24+i%14))%431;x+=Math.sin(i+clock*1.4)*6}
  if(leaf){y=95+(i*103+clock*14)%130+Math.sin(clock*1.4+i)*8;x+=Math.sin(i+clock)*13}
  if(!snow&&i%4===0)disk(x,y,5,leaf?'#e2ff7222':'#ff992636')
  box(x,y,leaf?4:2+i%2,leaf?2:2+i%2,snow?'#ffffff9c':stage===5?'#ff9045':leaf?'#fcff8ab3':'#ffda8a99')
 }
 // Braziers above the portcullises. Stepped animation keeps the pixel silhouette.
 let tick=Math.floor(clock*12)
 for(let x of [44,90,910,956]){
  let y=x===44||x===956?145:187, h=18+Math.round(Math.sin(tick*1.7+x)*3)
  let v=3*Math.sin(tick*.8+x)
  disk(x,y-8,20,'#ff7a2b1b');disk(x,y-8,13,'#ff9d3736')
  poly([x-7,y,x-10,y-12,x-5,y-9,x+v,y-h-4,x+4,y-8,x+8,y-13,x+6,y],stage===4?'#4fcdff':'#fd7634')
  poly([x-5,y,x-4,y-8,x,y-5,x+v+2,y-h+5,x+4,y],stage===4?'#c4ffff':'#ffe48a')
  box(x-2,y-4,4,4,white)
  for(let i=0;i<3;i++){let a=(tick+6*i+x)%17;box(x+Math.sin(x+i+a*.5)*6,y-10-a,2,2,'#fff3c9ac')}
 }
}
function warden(swing,step){
 if(stage===4&&!stand){
  g.save();g.translate(0,-3+Math.sin(time*4)*2)
  for(let j=0;j<6;j++){
   const a=j*Math.PI/3+time*.6
   gem(30*Math.cos(a),-29+29*Math.sin(a),4,'#96ffff')
  }
  poly([-20,-34,-34,0,-16,-6,-6,-2,8,-35],'#3f459d')
  for(let d of [-1,1]){
   panel(d*9-5,-18,12,20,ink,'#37588c')
   poly([d*13,-29,d*29,-33,d*20,-55,d*9,-39],'#84ddff')
   poly([d*13,-30,d*22,-34,d*20,-50],'#4586c8')
  }
  plaque(-17,-38,34,27,'#96fbff','#244073')
  gem(0,-23,10,'#50d7fa');gem(0,-24,5,white)
  panel(-14,-55,30,21,ink,'#5062a6')
  poly([-14,-48,-19,-62,-6,-53,0,-69,9,-53,18,-60,14,-47],'#a6f3ff')
  box(-10,-47,26,8,ink);box(1,-45,13,3,white)
  g.translate(21,-21);g.rotate(.08+swing)
  line(0,20,0,-31,ink,7);line(0,20,0,-31,'#a3ddff',3)
  gem(0,-33,12,'#48c8ff');gem(0,-33,7,white)
  g.restore();return
 }
 // Oversized crowned guardian, facing right in local coordinates.
 g.save();g.translate(0,-Math.abs(step)*.6)
 for(let f of [-1,1])panel(f*(9+step)-5,-17,12,17,ink,'#69505b')
 poly([-16,-42,-31,-3,-17,-9,-7,-4,-1,-38],'#961e32')
 panel(-17,-40,33,28,ink,'#523348');box(-12,-37,23,5,'#bd5544')
 for(let i of [-1,1]){panel(i*15-10,-43,20,16,ink,'#9c5042');box(i*15-6,-41,12,4,gold)}
 panel(-14,-59,29,21,ink,'#744153')
 for(let d of [-1,1])poly([d*8,-54,d*23,-68,d*19,-54,d*12,-49],gold)
 box(-9,-60,19,4,gold);box(-12,-52,28,7,ink);box(0,-51,13,3,'#ff8c35')
 poly([-4,-55,2,-55,-1,-45],gold);panel(-22,-34,22,25,ink,'#982636')
 poly([-11,-32,-4,-23,-11,-13,-18,-23],gold)
 g.translate(19,-20);g.rotate(.25+swing)
 panel(-6,-40,12,39,ink,'#ff723d');box(-2,-38,4,33,gold);poly([-10,-10,0,-6,10,-10,8,-3,0,0,-8,-3],gold)
 g.restore()
}
function flying(){
 for(let s of shots){
  let p=s.age/s.span,delta=s.to-s.from,d=Math.sign(delta)||-s.target.d
  let x=s.from+delta*p,y=264+s.target.l*70
  if(s.k===7){
   drawBoulder(s,x+10*d*(1-p),y-24*(1-p)-Math.sin(p*Math.PI)*Math.min(64,Math.abs(delta)*.32),p)
  }else if(s.k===1){
   let launch=Math.min(23,Math.abs(delta)*.35)
   let width=Math.abs(delta)-launch,h=Math.min(28,width*.31)
   x+=launch*d*(1-p)
   y-=6*(1-p)+Math.sin(p*Math.PI)*h
   g.save();g.translate(x,y);g.scale(d,1);g.rotate(Math.atan2(6-h*Math.PI*Math.cos(p*Math.PI),width))
   box(-35,-1,25,2,'#fff1bb4f');box(-23,-1,13,2,'#fff1bb8e');box(-11,-1.5,20,3,ink);box(-11,-1,20,1.5,white)
   poly([5,-5,17,0,5,5],ink);poly([6,-3,14,0,6,3],white);box(-10,-3,4,6,gold);g.restore()
  }else{
   y-=Math.sin(p*Math.PI)*14
   for(let i=5;i>=0;i--)disk(x-i*4*d,y+Math.sin(i+p*9)*1.7,12-i*2,'#bc53ff73')
   for(let i=1;i<=3;i++)gem(x-i*5*d,y+Math.sin(i*7+p*12)*8,2,'#ffe2ffba')
   disk(x,y,6,'#ea92ff');disk(x,y,3,white)
  }
 }
}
function showGuide(){
 box(0,0,1000,640,ink)
 label('Field guide',26,50,34,gold,'left','Georgia')
 btn(760,17,212,43,'Back   [H / Esc]',help,true)
 label(stand?'Hold the gate. Clear each wave to pick a reward. A Warden deals two gate damage.':'Break the enemy gate or lead when time runs out. A tie goes to sudden death.',26,88,17,white,'left')
 const tips=[
  ['Guard','Cheap shield','Takes 25% less arrow damage.'],
  ['Archer','Back line','Falls back and fires over your troops.'],
  ['Knight','Armored fighter','Strong in duels. Avoid mages.'],
  ['Pike','Cavalry counter','Deals triple damage to riders.'],
  ['Rider','Fast breakthrough','First attack hits 2.6× as hard.'],
  ['Mage','Blast damage','Hits groups and burns through armor.'],
  ['Ram','Gate breaker','Slow and tough. Deals 2 gate damage.'],
  ['Catapult','Siege artillery','Long range. Blasts nearby enemies.']
 ]
 tips.forEach(([unit,role,tip],i)=>{
  let x=24+(i%2)*482,y=107+Math.floor(i/2)*66
  panel(x,y,470,62,'#4c485a','#29283e')
  g.save();g.translate(x+(i===3?30:41),y+56);g.scale(.9,.9);soldier(0,0,1,i);g.restore()
  label(unit,x+85,y+26,18,white,'left')
  label('◆ '+types[i][1],x+189,y+25,15,gold,'left')
  label(i<count()?role:types[i][7]+' campaign '+(i===3?'win':'wins'),x+452,y+25,14,i<count()?side(1):gold,'right')
  label(tip,x+85,y+49,16,'#dbd6e3','left')
 })
 label('Orders',25,391,23,gold,'left','Georgia')
 label('Abilities',518,391,23,gold,'left','Georgia')
 let instructions=[
  '← →   Change troop      ↑ ↓   Change lane',
  'Space / A   Deploy, or click a lane.',
  'Low supply? The last order waits at the gate.',
  'Q / Y   Cancel a waiting order.',
  'E / RB   Switch power      X   Cast when full'
 ]
 instructions.forEach((s,i)=>label(s,26,425+i*31,16,white,'left'))
 let advice=['R / LB   Rally a lane every 8 seconds.',houses[save.house][0]+'   •   '+boons[save.house],'Meteor   •   '+(105+(stand?.heat||0))+' damage to one lane','Volley   •   60 damage to this lane and adjacent lanes','Reinforce   •   A free Knight and Archer at a clear gate']

 advice.forEach((s,i)=>label(s,518,425+i*31,16,i===1?side(1):white,'left'))
 box(24,573,952,1,'#534e69')
 star(42,604,11);label(stand?'All troops are available. Crossings grant supply. Run upgrades do not affect the campaign.':stage===5?'Win, take no damage and defeat the Warden before he reaches the gold line.':'Earn stars across replays for victory, zero gate damage and winning in 70 seconds or less.',69,610,17,gold,'left')
}
function conquestVictory(){
 const n=save.won.length
 const prizes=['+3 crowns',['Pike unlocked','Rider unlocked','Mage and Ram unlocked','Catapult unlocked','Ash Citadel open','Phoenix style unlocked'][n-1]]
 if(stage===3)prizes.push('+1 starting supply')
 if(stage===4)prizes.push('+25 starting power')
 plaque(146,48,708,544,'#b88d5a',gradient(48,592,'#382538','#191a30','#13162a'))
 label('V I C T O R Y',500,99,16,gold)
 label(ending?'Kingdom conquered':lands[stage][0]+' taken',500,165,44,paper,'center','Georgia')
 for(let i=0;i<3;i++)star(429+i*71,241,24,!!(earned&(1<<i)))
 label(prizes.join('   •   '),500,325,20,gold)
 label(n+' of 6 keeps',500,386,20,paper)
 action(303,450,394,69,'Return to map',goMap,true,gold,22)
 if(ending)celebrate()
}
function endPanel(){
 buttons=[]
 box(0,0,1000,640,'#0e0e1bd9')
 if(state==='end'&&wonBattle&&reward&&!stand)return conquestVictory()
 panel(146,86,708,468,'#a98658','#1d1c2d')
 box(156,96,688,2,'#574556');box(156,542,688,2,'#574556')
 let confirm=leaving||retrying
 let title=leaving?'Leave battle?':retrying?'Restart battle?':state==='paused'?'Paused':wonBattle?'Victory':'Defeat'
 label(stand?'LAST STAND    /    WAVE '+stand.n:lands[stage][0].toUpperCase(),500,137,16,gold)
 label(title,500,199,47,wonBattle||state==='paused'?white:red,'center','Georgia')
 if(state==='paused'){
  if(confirm){
   label(stand?'This run and its upgrades will end. Your record stays.':'Progress in this battle will be lost.',500,266,20,white)
   btn(247,408,240,56,'Resume   [P / A]',pause,true,18)
   btn(514,408,240,56,leaving?'Leave   [Esc / B]':(padMode?'Restart   [RB]':'Restart   [T]'),leaving?goMap:replay,false,18)
  }else{
   if(stand)label('Damage +'+(12*stand.boost[0])+'%    •    Health +'+(15*stand.boost[1])+'%    •    Supply +'+(12*stand.boost[2])+'%    •    Meteor '+(105+stand.heat)+' / '+(100/(4+stand.comets)).toFixed(1)+'s',500,525,14,side(1))
   label('Lane '+(lane+1)+'   •   '+types[choice][0]+'   •   '+Math.floor(mana)+' supply',500,245,17,white)
   btn(297,275,406,53,'Resume   [P / A]',pause,true,19)
   btn(297,342,196,43,'Field guide  [H]',help)
   btn(507,342,196,43,padMode?'Retry  [RB]':'Retry  [T]',retry)
   btn(297,398,196,43,musicOff?'Music off [M]':'Music on [M]',()=>toggleSound(true))
   btn(507,398,196,43,muted?'FX off [F]':'FX on [F]',()=>toggleSound(false))
   btn(297,454,406,43,'Return to map   [Esc / B]',exitBattle)
  }
  return
 }
 let body=wonBattle?(mission?.prize?'Raid repelled   •   +2 crowns   •   '+champions[save.house][0]+' Lv '+heroLevel():'Territory held'):time>=100?'The Ash Legion scored more crossings.':'Your gate has fallen.'
 label(body,500,234,18,gold)
 if(wonBattle){
  for(let i=0;i<3;i++){
   let x=318+i*182
   star(x,277,21,!!(earned&(1<<i)))
   label(['Victory','No gate damage',stage===5?'Warden before center':'Win in 1:10'][i],x,316,15,earned&(1<<i)?gold:'#a6a0b6')
  }
 }else{
  label('Battle tip',500,280,17,gold)
  label(['Send a guard into the same lane to shield your archers.','Guards take less damage from enemy arrows.','Meet cavalry with pikes before riders can charge.','Mages can hit a knight and the troops behind it.','Save Meteor for the Ice Warden when he starts casting.','The Warden hits for two. Stop him with mages and a shield.'][stage],500,310,17,white)
 }
 box(225,342,550,1,'#564958')
 label((time>100?'Overtime':'Gate damage')+'   '+(6-hp[1])+' – '+(6-hp[0])+'     •     '+formatTime(Math.ceil(time-1e-8))+(bestNew?'   New best!':''),500,376,19,white)
 label(deployed+' deployed    •    '+kills+' foes defeated'+(fallen?'    •    Boss slain':''),500,408,16,side(1))
 btn(220,452,271,56,'Map   [Enter / A]',goMap,wonBattle,17)
 btn(510,452,271,56,padMode?'Fight again   [RB]':'Fight again   [T]',reset,!wonBattle,17)
}
function orderInfo(){
 if(state==='paused'||state==='end'||state==='draft'||cinema)return
 if(pending){
  let name=types[pending.k][0],n=pending.l+1
  let wait=need(pending.l,pending.k)==='Gate'?'Gate busy':'Queued'
  btn(675,mission?182:127,222,40,name+'   L'+n+'   •   Cancel',cancelOrder,true,15)
  let y=269+pending.l*70
  box(12,y+18,22,4,gold);box(8,y+18,2,4,white)
 }
 if(hover!==-1&&hover!==lane){
  let y=235+hover*70;box(50,y+4,900,62,'#ffe89c14')
  box(50,y+4,6,62,white)
 }
 if(stand){standTips();if(!net)partnerHud(stand)}
 let boss=units.find(u=>u.elite)
 if(boss){
  let y=stand&&state==='ready'||wave-time<=6?169:88
  panel(350,y,300,45,'#db7e58','#23172a')
  const ice=boss.shade?boss.shade===1:!stand&&stage===4
  if(boss.cast>0){
   const C=ice?'#81ecff':'#ff9860',Y=269+70*boss.l
   box(50,Y-32,900,64,C+'32')
   for(let j=0;j<18;j++)gem(75+j*50,Y+24,4+Math.sin(time*12)*2,C)
   const yy=135
   if(y===88)panel(340,yy,320,30,C,ink)
   if(y===88)label((ice?'Freeze':'Firestorm')+' in '+boss.cast.toFixed(1)+'s   •   Defeat him to stop it',500,yy+20,14,C)
  }
  label(boss.cast>0&&y!==88?(ice?'Freeze':'Firestorm')+' in '+boss.cast.toFixed(1)+'s':(boss.shade?foeNames[boss.shade].toUpperCase():ice?'ICE WARDEN':'ASH WARDEN')+'    /    LANE '+(boss.l+1),365,y+19,14,gold,'left')
  label(Math.ceil(boss.h)+' HP',635,y+19,13,white,'right')
  box(365,y+27,270,8,'#513442');box(365,y+27,270*boss.h/boss.max,8,red)
 }else if(!net&&!stand&&stage>=4&&round===0&&wave-time>6){
  panel(350,88,300,36,red,'#221629da');label(stage===4?'Ice Warden   •   Lane 4   •   2 damage':'Ash Warden   •   Lane 2   •   2 damage',500,111,15,gold)
 }
}
function bossLine(){
 if(net||stand||stage!==5||fallen||state==='end')return
 let enemy=units.find(u=>u.elite)
 if((!enemy&&round>0&&!raidQueue.some(a=>a.elite))||enemy?.x<=500)return
 for(let y=312;y<370;y+=8)box(499,y,3,5,'#ffdb7fd9')
 star(500,308,9)
 if(state==='ready'){
  panel(335,130,330,29,gold,'#302435')
  label('Bonus star   •   Defeat him before the line',500,150,14,gold)
 }
}
function orderHint(){
 let text=placing?'Choose a lane to rally   •   Click a lane or press Space':
  msg&&clock<until?msg:aiming?orders[command]+'    •    '+orderDetail()+'    •    Click a lane or press Space':
  pending?'Waiting for '+(need(pending.l,pending.k)==='Supply'?'supply':'the gate')+'   •   Send a new order to replace it, or press Q / Y to cancel':
  cardHover>=0?troopHint(cardHover):
  state==='ready'?'← →   Choose a troop       ↑ ↓   Choose a lane       Space / A or click a lane to deploy':
  '← →   Troop      ↑ ↓   Lane      Space / A   Deploy      E   Switch     X   Cast     •     '+types[choice][0]+'   /   '+types[choice][6]
 label(text,500,629,16,gold)
}
// A heraldic plate at each edge keeps the player's gate consistently on the left.
function crest(x,y,id,C){
 g.save();g.translate(x,y)
 const shape=[0,-25,22,-18,20,6,14,16,0,26,-14,16,-20,6,-22,-18]
 poly(shape,'#100f20');g.scale(.93,.93);poly(shape,C)
 g.scale(.90,.9);poly(shape,gradient(-20,24,palette[id][3],coal))
 poly([0,-21,0,21,-13,12,-18,4,-19,-15],'#ffffff10')
 const trim=id===save.house?regaliaId():0
 if(trim)crestTrim(trim,C)
 insignia(0,-2,14,id,C);g.restore()
}
function topBar(){
 if(stand)return standBar()
 box(0,0,1000,76,gradient(0,75,'#30283c','#171829','#101224'))
 box(0,72,1000,4,'#070917');box(0,73,1000,2,'#c39356')
 for(let i=0;i<2;i++){
  const C=i?red:side(1),id=i?(net?net.enemy??(net.coop?3:net.slots[1-net.index].house):3):save.house
  let x=i?716:72,faction=id===3?'Ash Legion':houses[id][0]
  crest(i?961:39,36,id,C)
  label(faction,x,31,20,C,'left','Georgia')
  label(hp[i]+' / 6',x+211,30,15,white,'right')
  for(let j=0;j<6;j++){
   let X=x+36*j,fill=(i?5-j:j)<hp[i]
   box(X-1,40,34,14,'#0a0a16')
   box(X,41,32,12,fill?C:'#403347')
   if(fill){box(X,41,32,3,'#ffffff60');box(X,50,32,3,'#1a102434')}
  }
  const edge=i?701:299
  box(edge,12,1,47,'#67536a');gem(edge,36,5,gold)
 }
 label(lands[stage][0],500,32,27,paper,'center','Georgia')
 let overtime=net?'Next breach wins   •   '+formatTime(Math.max(0,Math.ceil(160-time))):'Next breach wins'
 let prompt=state==='ready'?'Break the gate or lead at 1:40':state==='end'?'Battle complete':time>=100?overtime:formatTime(Math.ceil(100-time))+' left    •    Break the gate or lead at the bell'
 label(prompt,500,56,14,time>=100?'#ffa575':gold)
}
function troopCard(t,i){
 const x=180+i*80,y=524,w=76,h=82,selected=i===choice,unlocked=i<count(),ready=mana>=t[1]
 const edge=selected?gold:cardHover===i?'#b4adbd':'#53465d'
 plaque(x,y,w,h,edge,gradient(y,y+h,...(selected?['#60433c','#302439']:['#343249','#191827'])))
 if(selected){box(x+8,y+3,w-16,2,'#ffeaba8c');gem(x+38,y+1,5,gold)}
 buttons.push({x,y,w,h,fn:()=>selectUnit(i)})
 g.save()
 if(!unlocked)g.globalAlpha=.25
 if(selected)disk(x+38,y+35,24,'#f8b96218')
 g.translate(x+(i===3?29:i===7?38:34),y+57)
 g.scale(.77,.77)
 soldier(0,0,1,i,0,selected&&unlocked?.09*Math.sin(clock*3):0)
 g.restore()
 if(!unlocked){
  box(x+29,y+21,19,15,gold);box(x+32,y+24,13,11,coal)
  box(x+26,y+30,25,16,gold);gem(x+38,y+38,4,ink)
  label(t[7]+(t[7]===1?' win':' wins'),x+38,y+74,13,gold)
  return
 }
 label(i+1,x+10,y+16,12,selected?gold:'#c6c2d2')
 gem(x+53,y+11,4,ready?gold:'#f88472')
 label(t[1],x+65,y+16,13,ready?paper:'#f88472')
 box(x+8,y+61,60,1,selected?'#b28a64':'#504359')
 label(t[0],x+38,y+76,13,selected?gold:paper)
 if(!ready)box(x+8,y+79,60*mana/t[1],2,side(1))
}

function laneMarker(l){
 let y=234+l*70
 if(aiming&&command===1&&Math.abs(l-(hover<0?lane:hover))<=1)box(50,y+3,900,64,'#ffcc5938')
 if(l!==lane){label(l+1,24,y+42,17,'#d9cedc');return}
 const c=side(1)
 box(50,y+4,900,62,'#ffe7a116')
 box(50,y+4,900,1,'#ffda91b0');box(50,y+65,900,1,'#ffda91b0')
 poly([0,y+11,30,y+11,48,y+35,30,y+59,0,y+59],c)
 poly([0,y+14,28,y+14,44,y+35,28,y+56,0,y+56],coal)
 label(l+1,19,y+42,19,paper)
 let x=31+Math.sin(clock*4)*2
 poly([x-3,y+28,x+4,y+35,x-3,y+42,x,y+35],gold)
}
let cardHover=-1
function troopHint(i){
 let t=types[i]
 if(i>=count())return t[0]+'    •    Unlock after '+t[7]+' campaign '+(t[7]===1?'win':'wins')+'    •    '+t[6]
 return t[0]+'     /     '+['Blocks 25% of arrow damage','Fires from behind your front line','Heavy armor, vulnerable to mages','Triple damage against riders','First strike deals 2.6× damage','Splash damage, strong against knights','Slow siege engine, deals 2 gate damage','Long range, blasts clustered enemies'][i]+'     •     '+t[1]+' supply'
}

function battleHud(){
 box(0,514,1000,126,ink);box(0,514,1000,2,gold)
 label('SUPPLY',17,536,13,gold,'left');label(Math.floor(mana)+'/10',168,536,15,white,'right')
 for(let j=0;j<10;j++){
  box(18+j*15,541,12,7,'#443d50')
  box(18+j*15,541,12*Math.max(0,Math.min(mana-j,1)),7,gold)
 }
 btn(16,552,153,26,orders[command]+'   ›   '+(padMode?'RB':'[E]'),cycleCommand,false,14)
 btn(16,578,153,28,aiming?'Cancel':power>=100?'Cast  [X]':'Cast  [X]   '+Math.floor(power)+'%',()=>{if(state==='play'&&power>=100){msg='';placing=false;aiming=!aiming}else special()},power>=100,14)
 box(18,603,149*power/100,3,power>=100?gold:'#b37add')
 types.forEach(troopCard)
 if(net){
  btn(829,524,154,38,'Deploy  [Space]',()=>deploy(lane),true)
  btn(829,568,154,38,net.coop?'Leave':'Concede',()=>net.quit=true)
  orderHint();return
 }
 btn(829,524,154,38,state==='ready'?'Deploy [Space]':'Pause [P]',()=>state==='ready'?deploy(lane):pause())
 btn(829,568,74,38,'Retry',retry);btn(909,568,74,38,'Map',exitBattle)
 orderHint()
}

// Rim, crown, flagstone, near edge, joint, highlights and distant verge.
const roads=[
 ['#3b293c','#73424c','#995c46','#71424a','#522f3b','#ffc27a','#be774f'],
 ['#27354d','#444c74','#788cae','#536384','#343956','#d6f7ff','#acdaed'],
 ['#252d32','#384935','#607449','#34473f','#202e35','#f2e98f','#8eaf57'],
 ['#28303b','#494739','#877445','#525540','#333134','#ffcd85','#9ba75c'],
 ['#2c2850','#403c71','#737398','#494270','#312c60','#adf3ff','#64b4d6'],
 ['#29192c','#482532','#703b3d','#462539','#2e1529','#ff9260','#bd4d37']
]
function fieldRoads(){
 const [rim,base,mid,foot,joint,light,verge]=roads[stage]
 const lush=stage===2||stage===3
 for(let l=0;l<4;l++){
  const y=234+l*70
  box(0,y,1000,70,rim)
  box(0,y+5,1000,64,gradient(y+5,y+68,base,mid,mid,foot))
  for(let row=0;row<4;row++){
   let Y=y+6+15*row
   for(let x=-Math.round(rand()*52);x<1000;){
    const w=36+Math.floor(rand()*43)
    box(x,Y,w,14,rand()<.5?'#ffdeaf0c':'#201a340c')
    box(x,Y+1,1,13,joint+'6e')
    box(x+1,Y+14,w,1,joint+'7f')
    box(x+3,Y,w*.7,1,light+'34')
    box(x+2,Y+1,1,8,light+'1c')
    if(rand()<.41){box(x,Y,4,2,joint+'6c');box(x+w-3,Y+13,3,1,joint+'8a')}
    for(let j=0;j<3;j++)box(x+rand()*(w-14)+2,Y+2+rand()*10,3+rand()*9,1+rand(),rand()<.4?light+'29':joint+'44')
    x+=w
   }
  }
  for(let i=0;i<38;i++){
   const x=rand()*990,Y=y+9+rand()*47
   box(x,Y,rand()*22+11,3,light+'15');box(x-8,Y+3,rand()*25+7,2,light+'0c')
  }
  // A worn stone lip and slivers of light reflected off the rim.
  box(0,y+65,1000,3,joint+'ae');box(0,y+67,1000,1,light+'50')
  box(0,y+1,1000,4,verge)
  for(let x=0;x<1000;){
   const w=18+rand()*28
   box(x,y+1,2,4,rim);box(x+2,y+1,w-3,1,light+'c8')
   box(x+3,y+3,w-4,2,joint+'67')
   if(lush||stage===5){
    box(x+3,y+2,w*.6,2,light+'69')
    box(x+w*.67,y-1,w*.2,3,verge)
   }
   x+=w
  }
  // The strong light at midfield fades beneath the ramparts.
  const beam=g.createLinearGradient(48,0,952,0)
  beam.addColorStop(0,'#110d28a3');beam.addColorStop(.13,'#2314392a');beam.addColorStop(.5,light+'21');beam.addColorStop(.87,'#2314392a');beam.addColorStop(1,'#110d28a3')
  box(50,y+4,900,65,beam)
  for(let d of [1,-1]){
   g.save();g.translate(d>0?0:1000,y);g.scale(d,1)
   for(let x=56;x<89;x+=13){
    const c=side(d)+(x<65?'58':'29')
    poly([x,27,x+5,27,x+13,36,x+5,45,x,45,x+8,36],c)
   }
   g.restore()
  }
 }
}
function scenery(){
seed=53
let cold=stage==1||stage==4,green=stage==2||stage==3

let sky=g.createLinearGradient(0,70,0,230);sky.addColorStop(0,cold?'#383b78':green?'#346886':'#8b415f');sky.addColorStop(.7,cold?'#ab9be5':green?'#8ad4bd':'#ffab68');sky.addColorStop(1,cold?'#cafafa':'#ffdf89');box(0,0,1000,250,sky)
for(let y=-34;y<=34;y+=2){let r=Math.sqrt(1156-y*y);box(500-r,154+y,2*r,2,'#fff1ab')}
for(let i=0;i<43;i++)box(rand()*1000,80+rand()*99,rand()*114,3,'#ffda963d')
for(let x of [163,235,335,625,710,826]){
let y=96+rand()*46
poly([x-133,221,x,y,x+130,221],cold?'#9079ae':green?'#739893':'#c77972')
poly([x-133,221,x,y,x-26,y+53,x+10,y+41,x-15,221],cold?'#695c91':green?'#537881':'#a75b68')
poly([x-31,y+29,x,y,x+32,y+30,x+7,y+19,x+10,y+26,x-7,y+18],'#ffefd7b0')}
for(let j=0;j<3;j++)for(let x=0;x<1000;x+=3){
let y=152+j*23+Math.sin(x*.014+j)*19+Math.sin(x*.041+j)*7+rand()*4+24*Math.exp(-((x-500)**2)/10000)
box(x,y,3,260-y,cold?['#81649e','#534778','#303354'][j]:green?['#61878a','#395764','#243e4a'][j]:['#a45669','#73445e','#44354e'][j])
if(j==2){let h=rand()*38;for(let k=0;k<h;k+=4)box(x-k/5,y-h+k,k*.4+2,6,'#44354e')}}
if(passArt?.naturalWidth&&[0,5].includes(stage)){
 g.drawImage(passArt,0,103,passArt.naturalWidth,516,0,44,1000,246)
 if(stage===5)box(0,75,1000,161,'#911c355f')
}
if(stage===4){
 // Thin ribbons of light on Starfell's horizon.
 for(let i=0;i<2;i++)for(let x=0;x<1000;x+=4){
  let y=124+Math.sin(x*.013+i*1.9)*16+Math.sin(x*.024)*6
  box(x,y-45,4,45,gradient(y-45,y,'#58f2f100',i?'#93f3de66':'#bc9eff88'))
 }
}
if(stage===1||stage===2||stage===3){
 // Distant pine silhouettes and valley fog, baked into the scene at battle start.
 for(let i=0;i<2;i++)for(let x=116;x<884;x+=5+rand()*8){
  let h=(rand()*27+10)*(1+Math.abs(x-500)/730),y=235-i*7-Math.abs(x-500)*.046
  const col=cold?['#474365','#363858'][i]:['#345366','#293e4b'][i]
  for(let t=0;t<3;t++){
   let w=h*(.16+.04*t),a=y+h*(.16*t-1)
   poly([x,a,x+w,a+h*.59,x-w,a+h*.59],col)
   if(cold)poly([x,a,x+w*.51,a+h*.3,x,a+h*.2,x-w*.35,a+h*.21],'#c2e4ff8c')
  }
  box(x-1,y-h*.19,3,238-y+h*.19,col);box(x-9,y+3,19,240-y,col)
 }
 box(0,172,1000,62,gradient(172,234,'#efeaf600',cold?'#b6d5fb66':'#9bd4aa35'))
}
if(stage===5){box(600,226,171,8,'#43263c');box(523,230,281,4,'#43263c')}
fieldRoads()
for(let d of [1,-1]){
g.save();g.translate(d==1?0:1000,0);g.scale(d,1)
for(let x of [66,0]){
let y=x?164:123,w=x?45:65
box(x,y,w,235-y,'#282337');box(x+4,y+5,w-9,228-y,'#514059')
for(let k=0;k<w;k+=16)box(x+k,y-10,11,14,'#352d45')
for(let b=0;b<8;b++)for(let a=0;a<3;a++)if(y+b*12<222)box(x+5+a*(w-10)/3,y+6+b*12,(w-10)/3-2,10,rand()<.5?'#67506a':'#5a4760')
box(x,y,w,4,'#aa8190');box(x+w-10,y+4,6,226-y,'#efa17666')
box(x+17,y+14,13,25,ink);box(x+20,y+18,7,17,gold)
box(x+9,y-44,4,36,ink);box(x+13,y-44,36,20,side(d));insignia(x+29,y-34,8,d<0?(net?.coop?3:net?.slots[1-net.index]?.house??3):save.house,ink)}
// Iron portcullis frames. Leave the lane-number gutter clear.
for(let l=0;l<4;l++){
 const y=234+l*70,c=side(d)
 box(0,y,53,70,ink);box(0,y+1,52,4,'#69536b');box(0,y+1,51,1,'#bc8c7b')
 box(0,y+5,48,64,gradient(y+5,y+69,'#131222','#25213a','#110f24'))
 for(let x=4;x<43;x+=10){box(x,y+7,4,54,'#17142990');box(x,y+7,1,46,'#47394f44')}
 for(let j=0;j<7;j++){box(43,y+6+j*9,8,8,j%2?'#574158':'#6a5266');box(44,y+6+j*9,6,1,'#987785')}
 for(let t=0;t<4;t++)box(28+4*t,y+5+t*3,6,6,'#5e4b63')
 box(49,y+8,3,54,c);box(46,y+8,3,54,c+'55')
 box(40,y+59,13,8,'#58435c');box(40,y+59,13,1,'#c6937c')
 for(let k of [9,63])box(46,y+k-1,3,3,gold)
}
for(let x of [53,99]){
 let y=x===53?127:169
 box(x-12,y+20,8,28,'#30213b');box(x-11,y+20,3,27,'#995657')
 poly([x-20,y+18,x+3,y+18,x-4,y+26,x-14,y+26],ink)
 box(x-19,y+18,21,2,gold)
}
g.restore()}
vista()
}
function poly(a,c){g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();g.fillStyle=c;g.fill()}
function disk(x,y,r,c){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=c;g.fill()}
function panel(x,y,w,h,c='#51455a',fill=ink){box(x,y,w,h,c);box(x+2,y+2,w-4,h-4,fill)}
const houses=[['Frost Guard',blue,'+15% health'],['Sun Court',gold,'+15% damage'],['Thorn Kin','#88efa2','+15% supply']]
const houseBonus=house=>save.house===house?1.15:1
const lands=[['Ember Pass',116,296,[]],['Icewatch',231,179,[]],['Briar Glen',209,419,[]],['Oakheart',366,297,[0,1,2]],['Starfell',509,172,[1,3]],['Ash Citadel',554,392,[0,1,2,3,4]]]
function unlocked(i,won){
 if(i===3)return won.includes(2)||won.includes(0)&&won.includes(1)
 if(i===4)return won.includes(1)||won.includes(3)
 if(i===5)return lands[5][3].every(n=>won.includes(n))
 return i===0||i===1||i===2
}
function lockedReason(i){
 if(i===3)return 'Take Briar Glen or both Ember Pass and Icewatch.'
 if(i===4)return 'Take Icewatch or Oakheart to open Starfell.'
 return 'Capture all five other keeps first.'
}
const types=[['Guard',2,100,16,35,34,'Front line',0],['Archer',3,54,16,34,205,'Fires over allies',0],['Knight',4,146,21,40,39,'Heavy armor',0],['Pike',3,82,18,33,66,'3× vs riders',1],['Rider',4,122,19,72,44,'Charge hit',2],['Mage',5,66,27,30,155,'Burns armor',3],['Ram',6,230,18,25,40,'2 gate damage',3],['Catapult',6,72,51,24,285,'Splash damage',4]]

let damagedSave=false
let save={house:0,won:[],level:[0,0,0],coins:0},offline=false
try{
let raw=localStorage.getItem('ember4');damagedSave=!!raw;let data=JSON.parse(raw)
if(data){
if(!Array.isArray(data.won)||!Array.isArray(data.level)||data.level.length!==3||!data.level.every(n=>Number.isInteger(n)&&n>=0&&n<=3)||!houses[data.house]||!Number.isInteger(data.house)||!Number.isInteger(data.coins)||data.coins<0||!data.won.every(i=>Number.isInteger(i)&&lands[i]&&unlocked(i,[...new Set(data.won)])))throw Error()
save={...data,won:[...new Set(data.won)]}
for(let prop of ['best','stars']){
let values=save[prop]
save[prop]={}
for(let i of save.won)if(Number.isSafeInteger(values?.[i])&&values[i]>0)save[prop][i]=values[i]
}
damagedSave=false
}
}catch{offline=true}
let kingdomOpen=false
function initRealm(){
 const bounded=(v,m)=>Number.isInteger(v)?Math.max(0,Math.min(m,v)):0
 save.haven=bounded(save.haven,save.won.length)
 save.watch=bounded(save.watch,save.won.length-save.haven)
 save.renown=[0,1,2].map(i=>bounded(save.renown?.[i],4))
 roadProgress();advanceRanks()
 save.defended=bounded(save.defended,3)
 save.held=bounded(save.held,63)
 save.forts=[0,1,2,3].map(j=>bounded(save.forts?.[j],2))
 save.won.slice(0,2).forEach((i,j)=>{if(save.defended&(1<<j))save.held|=1<<i})
}
initRealm()
function visitRealm(){
 kingdomOpen=true
 ending=save.won.length===6&&kingdomRemaining()>0
}
const champions=[
 ['Eira','Deep frost','Freeze enemies', '#94eeff'],
 ['Soren','Sunburst','Scorch enemies','#ffc279'],
 ['Nia','Wild growth','Heal allies','#9dffb4']
]
function heroLevel(i=save.house){return 1+Number(save.renown[i]>=1)+Number(save.renown[i]>=4)}
function heroEffect(i=save.house){
 const rank=heroLevel(i)
 return [ 'Freeze '+(1.5+.5*rank)+'s', 'Burn for '+(24+10*rank), 'Heal '+(32+12*rank) ][i]
}
function invasion(i){return save.won.includes(i)&&!(save.held&(1<<i))}
const foeNames=['','Veil Knight','Hollow King']
let mission=null
function newMission(){
 const defense=invasion(stage)?[1,2][save.won.indexOf(stage)]||0:0
 // A hidden boss leads each counterattack. Bonus encounters never block conquest.
 mission={defense,used:false,prize:0,ranked:false,arrival:-10,star:-1,claimed:false}
 if(defense){
  const l=defense===1?0:3
  add(-1,l,2,898,true)
  const enemy=units.at(-1)
  enemy.shade=defense
  enemy.h=enemy.max=defense===1?211:282
  next=2
 }else if(save.won.length>0&&(Math.random()<.24||!save.starSeen&&save.won.length===2)){
  mission.star=Math.floor(Math.random()*4)
 }else if(save.won.length>0&&Math.random()<.28){mission.bell=Math.floor(Math.random()*4)}
}
function callHero(){
 if(!mission||mission.used||stand||net||!['ready','play'].includes(state))return
 if(units.some(u=>u.h>0&&u.d===1&&u.l===lane&&sameRank(u.k,2)&&u.x<98))return note('Clear the gate before calling your hero')
 if(state==='ready'&&flag!==-1)lock=8
 state='play';placing=aiming=false
 const i=save.house,level=heroLevel(),[name,skill]=champions[i]
 add(1,lane,2)
 const u=units.at(-1)
 u.champion=true;u.max=u.h=Math.round(u.h*(1.12+.09*level))
 mission.used=true;mission.arrival=time;mission.lane=lane
 for(const v of units)if(v.l===lane&&v.h>0){
  if(i===0&&v.d<0)v.ice=Math.max(v.ice||0,1.5+.5*level)
  if(i===1&&v.d<0)hurt(v,24+10*level,v.x,5,true)
  if(i===2&&v.d===1)v.h=Math.min(v.max,v.h+32+12*level)
 }
 units=units.filter(v=>v.h>0)
 deployed++;cue('roar',.4,170);note(name+'   •   '+skill+'   •   '+heroEffect()+' in lane '+(lane+1),2.3)
}
function starOrder(l){
 const m=mission
 if(!m||m.star!==l||m.claimed||time<7||time>=17)return
 m.claimed=true;save.starSeen=true;persist()
 mana=Math.min(10,mana+3);power=Math.min(100,power+20)
 cue('roar',.25);note('Falling star caught!   +3 supply   +20 power',2)
}
function listenForBell(){
 const m=mission
 if(m?.bell===undefined||m.claimed||time<24||time>=36||flag!==m.bell)return
 m.claimed=true
 for(const u of units)if(u.d===1&&u.h>0)u.h=Math.min(u.max,u.h+35)
 power=Math.min(100,power+15)
 cue('roar',.27);note('The bells answer!   +35 health to your army   •   +15 power',2.4)
}
function heroPanel(){
 if(!mission||net||stand||state==='paused'||state==='end')return
 const m=mission,i=save.house,[name,skill,,color]=champions[i]
 const alive=units.some(u=>u.champion&&u.h>0)
 const status=m.used?(alive?'On field':'Spent'):padMode?'Call [L3]':'Call [B]'
 plaque(680,128,247,48,m.used?'#645973':color,'#15162aef')
 insignia(702,152,14,i,color)
 label(name+'   Lv '+heroLevel(),726,148,16,color,'left')
 label(status,914,148,14,m.used?white:gold,'right')
 label(m.used?skill:heroEffect()+'   •   Lane '+(lane+1),726,167,13,white,'left')
 if(!m.used)buttons.push({x:680,y:128,w:247,h:48,fn:callHero})
 const t=time-m.arrival
 if(t<1.2){
  g.save();g.globalAlpha=1-t/1.2
  const y=268+m.lane*70
  box(52,y-31,873,62,color+'55')
  for(let n=0;n<22;n++){
   const x=74+39*n,h=(t*75+n*17)%57
   if(i===1)fire(x,y+26,.63)
   else{gem(x,y+27-h,5,color);if(i===0)line(x-6,y+27-h,x+6,y+27-h,paper)}
  }
  g.restore()
 }
 if(m.bell!==undefined&&!m.claimed&&time>=24&&time<36){
  plaque(320,181,350,36,coopColor,ink)
  label('Rally lane '+(m.bell+1)+' to heal your army   •   '+Math.ceil(36-time)+'s',495,204,15,coopColor)
  const x=123,y=268+m.bell*70
  disk(x,y,18,ink);gem(x,y,12,coopColor);gem(x,y,6,paper)
 }
 if(m.star>=0&&!m.claimed&&time>=7&&time<17){
  const x=150+7*Math.sin(time*3),y=268+m.star*70
  disk(x,y,18,ink);star(x,y,13)
  plaque(343,181,314,36,gold,ink)
  label('Deploy in lane '+(m.star+1)+' for +3 supply   •   '+Math.ceil(17-time)+'s',500,204,15,gold)
 }
}
function shadowKnight(u,swing){
 const c=u.shade===1?'#ac8cff':'#eb6599'
 g.save();g.scale(1.1,1.1)
 for(let j=0;j<6;j++){const a=time*2+j*Math.PI/3;gem(24*Math.cos(a),-25+23*Math.sin(a),4,c)}
 poly([-18,-37,2,-40,24,-9,14,-13,23,-1,-7,-7],c)
 soldier(0,0,-1,2,time*2%2,swing,u.hit>0,3)
 poly([-15,-42,-18,-57,-6,-49,0,-60,5,-49,15,-57,12,-42],ink)
 poly([-13,-43,-15,-52,-6,-46,0,-56,5,-46,12,-52,10,-43],c)
 gem(0,-46,4,paper)
 g.restore()
}
function persist(){if(offline||damagedSave)return;try{localStorage.setItem('ember4',JSON.stringify(save))}catch{offline=true}}
let stage=nextConquest(save.won),map=true,buttons=[],clock=0,confirmReset=false
const open=i=>unlocked(i,save.won),count=()=>net||stand?8:types.filter(t=>t[7]<=save.won.length).length
let bg=document.createElement('canvas');bg.width=1000;bg.height=640
function soldier(x,y,d,k,step=0,swing=0,flash=false,house=save.house){
if(k>=6)return drawSiege({x,d,k,cd:0,hit:0,walk:false},y)
g.save();g.translate(Math.round(x),Math.round(y));g.scale(d,1)
const c=d>0?houses[house][1]:red,dark=d<0?'#882941':['#225899','#98602c','#287060'][house],metal=flash?'white':k==2?'#ffdc85':'#cedbea',shade=k==2?'#a86637':'#6a738d'
const sw=k===4?26:18
box(-sw-3,0,sw*2+6,3,'#15112448');box(-sw,-2,sw*2,6,'#15112466');box(-sw+5,-2,sw*2-10,4,'#15112499')
if(k==4){
for(let f of [-1,1]){box(f*(12+step)-3,-15,7,15,ink);box(f*(12+step)-3,-14,5,9,'#9b5140')}
panel(-21,-23,40,14,ink,'#904635');panel(10,-34,13,21,ink,'#ae6550');panel(17,-32,14,10,ink,'#af6350');box(20,-30,3,3,white);box(-26,-22,7,14,ink);box(-11,-20,18,10,c);box(-11,-12,18,2,gold);box(12,-28,9,2,'#ffc788')
poly([-18,-21,-28,-26,-35-step,-16,-28-step,-18,-32,-12,-20,-14],ink)
poly([11,-31,9,-39,16,-33,21,-38,21,-32],ink)
box(18,-27,10,2,'#653044');box(24,-29,2,7,gold);g.translate(0,-11);g.scale(.91,.91)}
else for(let f of [-1,1]){let a=f*(6+step)-4;box(a,-14,10,14,ink);box(a+1,-12,6,7,shade);box(a+2,-4,9,3,ink)}
g.translate(0,-Math.abs(step))
poly([-10,-31,-25-step,-8,-16,-11,-17,-5,2,-10,0,-31],ink)
poly([-10,-30,-22-step,-10,-13,-14,-15,-7,2,-11,0,-30],dark)
poly([-9,-30,-20-step,-13,-14,-17,-8,-11,0,-30],c)
if(k===1){
 for(let i=0;i<3;i++){let a=-13-i*3;line(a,-33-i*2,-9-i,-16,'#41223a',2);box(a-1,-36-i*2,3,5,i===1?c:white)}
 poly([-19,-28,-11,-29,-6,-13,-14,-12],ink);box(-18,-27,7,2,gold)
}
box(-14,-28,24,18,ink);box(-11,-27,19,14,c);box(-12,-26,5,13,dark);box(-10,-26,16,2,'#fffcea66');box(-9,-20,17,4,dark);box(-6,-19,5,3,gold)
if(k==1||k==5){
poly([-13,-26,-11,-40,1,-49,12,-39,13,-26],ink)
poly([-10,-29,-9,-40,1,-46,10,-38,-4,-35,-6,-27],c)
box(3,-34,6,3,k==5?'#e6adff':gold)
if(k==5){poly([-16,-39,-5,-55,1,-52,11,-39],'#8849ae');box(-16,-40,31,4,'#dfb4ff');poly([-8,-24,10,-24,15,-4,-15,-4],'#623980');box(-4,-24,4,18,c)}
}else{
panel(-12,-45,24,20,ink,shade);box(-8,-47,16,5,ink);box(-8,-44,17,7,metal);box(-11,-39,25,4,metal);box(-4,-35,16,6,ink);box(3,-34,6,2,c);poly([-3,-36,1,-36,0,-30,-2,-28],metal);box(-9,-33,3,5,metal)
box(-8,-44,16,2,'#ffffffca');box(-7,-43,3,5,'#ffffff8a');box(-11,-39,4,3,shade);box(5,-39,9,2,white)
box(-1,-45,2,6,shade);box(8,-29,2,2,gold);box(0,-28,7,1,metal)
const trim=d>0?regaliaId():0
if(trim){g.save();g.translate(0,-41);helmStyle(trim,c);g.restore()}else{
if(d>0&&house===2){poly([-9,-42,-18,-51,-10,-48,-12,-55,1,-45],c)}
if(k==2||k==4){box(-4,-52,9,8,c);box(-15,-53,15,5,c);box(-17,-51,6,8,dark);box(-15,-51,4,3,c)}
if(d>0&&house===1)poly([-10,-43,-11,-50,-5,-46,0,-52,4,-46,10,-50,9,-42],gold)
}
if(d<0){poly([-9,-40,-17,-49,-14,-38,-8,-35],gold);poly([6,-41,14,-49,12,-38,7,-36],gold)}
}
box(8,-24,9,7,ink);box(9,-23,6,3,metal)
g.save();g.translate(12,-19)
if(k==1){
 let a=4+swing*4,pull=8-Math.max(0,swing)*8
 g.rotate(-.19-swing*.31)
 line(a,-21,a+7,-12,gold,3);line(a+7,-12,a+7,0,gold,3);line(a+7,0,a,10,gold,3)
 line(a,-21,a-pull,-6,white,1);line(a-pull,-6,a,10,white,1)
 if(swing<.35){box(a-pull,-7,24,2,white);poly([a+13,-10,a+20,-6,a+13,-2],gold)}
}
else if(k==5){g.rotate(swing*.45);box(2,-21,4,38,gold);disk(4,-24,8,'#d377ff66');disk(4,-24,5,'#eb94ff');disk(3,-25,3,white)}
else if(k==3){box(-21+swing*12,-3,51,4,'#582e26');box(-21+swing*12,-3,51,2,gold);g.translate(swing*12,0);box(21,-5,5,8,dark);box(22,-5,3,6,c)
poly([26,-9,45,-1,26,6],ink);poly([28,-6,42,-1,28,3],metal);poly([28,-6,42,-1,28,-1],white)}
else{g.rotate(.38+swing);box(-4,-27,8,29,ink);box(-2,-27,5,26,white);box(1,-27,2,24,shade);poly([-4,-26,0,-34,4,-26],ink);poly([-2,-26,0,-31,3,-26],metal);box(-2,-25,1,19,metal);poly([-7,-8,0,-4,7,-8,6,-3,0,0,-6,-3],gold)}
g.restore()
if(k!=1&&k!=5){let w=k==2?13:10;poly([-w,-28,w-3,-28,w-3,-14,-2,-7,-w,-14],ink);poly([2-w,-26,w-5,-26,w-5,-15,-2,-10,2-w,-15],c);poly([-6,-24,4,-24,4,-17,-2,-12,-6,-16],dark);box(2-w,-26,w*2-7,2,k===2?gold:'#d4f5ff');box(2-w,-24,2,7,'#ffffff6c')
insignia(-1,-19,4.6,d<0?(net?.enemy??3):house,white)}
g.restore()}
let units,fx,hp,mana,time,next,choice,lane,state,msg,until,hover=-1,power,reward
function add(d,l,k,x=d==1?68:932,elite=false){
let max=Math.round(types[k][2]*(d==1?(1+(stand?stand.boost[1]*.15:save.level[1]*.1))*houseBonus(0):1+(stand?(stand.n-1)*.093:stage*.055)))
if(elite)max=stand?250+stand.n*25:stage===4?245:330
units.push({d,l,k,x,max,h:max,cd:0,hit:0,charge:true,walk:false,elite})}
const raids=[['Scouts',[0]],['Longbows',[1,1]],['Cavalry',[4,4]],['Siege train',[6,3]],['Bombardment',[7,2]],['Royal guard',[2,5,4]]]
let fxMix,ac,bgm,mix,clips={},lastCue={},noise,muted=false,musicOff=false
try{muted=localStorage.getItem('emberMute')==='1';musicOff=localStorage.getItem('emberScore')==='1'}catch{}
function startAudio(){
if(typeof AudioContext=='undefined')return
try{
if(ac){if(ac.state==='suspended'&&navigator.userActivation?.isActive)ac.resume().catch(()=>{});return}
ac=new AudioContext()
fxMix=ac.createGain();fxMix.gain.value=muted?0:1;fxMix.connect(ac.destination);mix=ac.createGain();mix.gain.value=0;mix.connect(ac.destination)
noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
let data=noise.getChannelData(0)
for(let i=0;i<data.length;i++)data[i]=rand()*2-1
for(let id of ['music','sound','roar']){
let bytes=Uint8Array.from(atob(document.getElementById(id).textContent),c=>c.charCodeAt(0))
let pcm=new Int16Array(bytes.buffer,44),b=ac.createBuffer(1,pcm.length,16000)
let channel=b.getChannelData(0)
for(let i=0;i<pcm.length;i++)channel[i]=pcm[i]/32768
clips[id]=b
if(id=='music'){bgm=ac.createBufferSource();bgm.buffer=b;bgm.loop=true;bgm.connect(mix);bgm.start()}

}
}catch{}}
function toggleSound(score){
startAudio()
if(score)musicOff=!musicOff;else muted=!muted
try{localStorage.setItem('emberMute',+muted);localStorage.setItem('emberScore',+musicOff)}catch{}
mixAudio();if(!score&&!muted)cue('sound',.23)
}
function mixAudio(){
if(!mix)return
if(fxMix)fxMix.gain.value=muted||document.hidden||(!map&&state=='paused')?0:1
let volume=musicOff||document.hidden?0:chapter ? .16:map?.094:state=='paused'?.055:state=='end'?.15:.215
if(mix.target!==volume){mix.target=volume;mix.gain.setTargetAtTime(volume,ac.currentTime,.15)}
}
function cue(id,volume,x=500,rate=1){
if(!ac||muted||document.hidden||!noise)return
let t=ac.currentTime
if(t-(lastCue[id]??-10)<(id=='roar'?1.6:id=='sound'?.105:.15))return
lastCue[id]=t
let source=ac.createBufferSource(),gain=ac.createGain(),pan=ac.createStereoPanner()
pan.pan.value=Math.max(-.78,Math.min(.78,(x-500)/640))
gain.connect(pan);pan.connect(fxMix)
let sample=clips[id],len=sample?(id=='sound'?.65:2.2):id=='boom'?.88:id=='arrow'?.24:.12
source.buffer=sample||noise;source.playbackRate.value=rate
if(sample)source.connect(gain)
else{
let filter=ac.createBiquadFilter(),hi=id=='arrow'
filter.type=hi?'bandpass':'lowpass';filter.Q.value=hi?4:1
filter.frequency.setValueAtTime(hi?4100:id=='boom'?720:245,t)
filter.frequency.exponentialRampToValueAtTime(hi?950:65,t+len)
source.connect(filter);filter.connect(gain)}
gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+len*(sample?2.2:1))
source.start(t);source.stop(t+len)}
const boons=['−10% damage taken','+30% strike damage','+35% march, +20% attack rate']
let flag=-1,lock=0,placing=false,dust=[],nextStep=0
function raise(l){
if(net)return rallyOnline(l)
if(lock>0||state=='paused'||state=='end')return
placing=false;aiming=false
if(flag===l)return
flag=l;lock=state=='ready'?0:8;cue('roar',.27,170,.94)
msg=houses[save.house][0]+' rally   •   '+boons[save.house];until=clock+1.6
}
function bannerUI(){
if(state=='paused'||state=='end')return
btn(134,88,188,37,placing?'Choose lane':lock>0?'Rally in '+Math.ceil(lock)+'s':'Rally [R / LB]',()=>{if(lock<=0){placing=!placing;aiming=false}},placing||lock<=0,16)
panel(134,125,188,25,'#51455a','#1b192bd9')
label(boons[save.house],228,143,save.house===2?12:14,side(1))
if(flag<0)return
let y=269+70*flag,c=side(1)
box(52,y+29,894,3,c)
for(let i=0;i<13;i++){let p=(time*.7+i*.31)%1;box(60+(i*143+time*22)%870,y+27-p*29,3,3,c+'aa')}
box(44,y-27,4,55,gold);disk(46,y-27,4,gold)
let a=Math.sin(time*5)*3
poly([46,y-24,83,y-24+a,76,y-13,83,y+a,46,y],c)
insignia(61,y-12,9,save.house,ink)
}
// Local coordinates are in the forward-facing carriage's frame, at the wheel line.
function drawSiege(u,y){
 const c=u.color||side(u.d),steel=u.hit>0?white:'#bcd3e4',iron='#535872',wood='#aa5b35',oak='#f4b968'
 const ram=u.k===6,cd=Math.max(0,u.cd||0),age=(ram?1.5:3.2)-cd
 const recoil=Math.max(0,1-age*3),roll=(u.worldX??u.x)*u.d/8
 g.save();g.translate(u.x,y);g.scale(u.d,1)
 box(-27,-2,54,6,'#100e2466');box(-23,-2,46,5,'#100e2488')
 g.translate(-Math.max(0,u.hit||0)*27-(ram?1:3)*recoil,0)
 function timber(x,y,X,Y){
  line(x,y,X,Y,ink,8);line(x,y,X,Y,wood,5);line(x,y-1,X,Y-1,oak,1.4)
 }
 g.save()
 g.translate(0,u.walk?Math.sin(roll*3)*.65:0)
 if(ram){
  // A chain-slung iron ram beneath a three-panel mantlet.
  let thrust=recoil*10-(cd>0&&cd<.38&&!u.walk?6*(1-cd/.38):0)
  for(let i of [-13,8]){
   line(i,-36,i+thrust,-21,ink,4);line(i,-36,i+thrust,-21,steel,1.5)
  }
  g.save();g.translate(thrust,0)
  panel(-24,-28,48,13,ink,'#713738')
  box(-22,-26,42,4,wood);box(-22,-26,42,1.5,oak)
  for(let i of [-21,-8,8]){panel(i,-28,7,13,ink,iron);box(i+2,-26,3,5,steel)}
  // The reinforced head has a curled brass horn and a blunt steel muzzle.
  poly([13,-30,22,-33,31,-28,34,-17,25,-13,14,-16],ink)
  poly([16,-28,23,-31,29,-27,32,-18,25,-16,16,-18],steel)
  poly([19,-22,30,-24,32,-18,24,-17],iron)
  poly([22,-27,30,-25,25,-22],ink);box(25,-25,3,2,c)
  disk(16,-26,7,ink);disk(16,-26,5.4,gold);disk(17,-25,3.5,'#99532b');disk(18,-24,2,gold)
  box(30,-23,2,5,white)
  g.restore()
  timber(-20,-10,-13,-37);timber(10,-10,4,-37)
  poly([-28,-30,-17,-47,12,-47,23,-30],ink)
  poly([-24,-33,-16,-45,11,-45,19,-33],c)
  poly([-22,-34,-17,-41,12,-41,17,-34],'#2d224650')
  for(let i of [-14,-4,6])line(i,-45,i-5,-32,ink,2)
  box(-16,-45,27,2,white);box(-25,-34,45,2,gold)
  for(let i of [-21,-10,1,12])disk(i,-32,1.3,white)
 }else{
  // Cock the throwing arm, then snap forward when the shot leaves.
  const lift=Math.max(0,Math.min(1,(cd-1.1)/1.7))
  const wind=cd>0&&cd<.22&&!u.walk?1-cd/.22:0
  g.save();g.translate(3,-25);g.rotate(-1.14+1.43*lift+wind*.45)
  timber(0,9,0,-24)
  box(-6,5,12,10,ink);box(-4,6,8,6,iron);box(-4,6,8,2,gold)
  if(cd<1.6){
   disk(0,-26,7.5,ink);disk(0,-26,6,'#6d4752')
   poly([-5,-28,-2,-31,3,-30,0,-26],gold)
   poly([0,-29,4,-26,1,-22,2,-26],'#ff743c')
  }
  poly([-10,-27,-4,-17,5,-17,10,-27,3,-23,-4,-23],ink)
  poly([-7,-24,-3,-19,4,-19,7,-24,2,-21,-3,-21],oak)
  g.restore()
  timber(-14,-9,3,-29);timber(18,-10,3,-29)
  timber(19,-12,19,-34)
  panel(14,-35,10,9,ink,iron);box(16,-33,6,2,steel)
  line(-19,-11,3,-26,gold,1.5)
  disk(3,-26,6,ink);disk(3,-26,4,c);disk(3,-26,2,white)
  line(-20,-10,-20,-25,ink,3)
  poly([-20,-25,-33,-25,-29,-21,-33,-17,-20,-18],c)
  box(-21,-27,3,3,gold)
 }
 panel(-26,-16,52,10,ink,wood);box(-24,-14,48,2,oak)
 poly([-9,-20,9,-20,8,-9,0,-3,-8,-9],ink)
 poly([-7,-18,7,-18,6,-10,0,-5,-6,-10],c)
 insignia(0,-12,4.5,u.d<0?(net?.enemy??3):save.house,ink)
 g.restore()
 for(let ax of [-17,17]){
  g.save();g.translate(ax,-7.5)
  disk(0,0,9,ink);disk(0,0,7.3,iron);disk(0,0,5.5,ink)
  g.rotate(roll)
  for(let i=0;i<3;i++){line(0,-6,0,6,oak,1.6);g.rotate(Math.PI/3)}
  disk(0,0,3.4,ink);disk(0,0,2.1,steel)
  g.restore()
 }
 g.restore()
}
function drawBoulder(s,x,y,t){
 let distance=Math.abs(s.to-s.from),dir=Math.sign(s.to-s.from)||1
 let dy=24-Math.cos(t*Math.PI)*Math.PI*Math.min(64,distance*.32)
 g.save();g.translate(x,y);g.scale(dir,1);g.rotate(Math.atan2(dy,Math.max(1,distance-10)))
 let reach=Math.min(1,t*8)
 disk(0,0,16,'#ff75302b');disk(0,0,11,'#ff76244d')
 for(let i=-1;i<=1;i++){
  let tail=reach*(i===0?34:21)+3*Math.sin(t*23+i)
  poly([1,6*i-4,-tail,7*i+Math.sin(t*19+i)*3,1,6*i+4],'#fc552cc7')
  poly([1,5*i-3,-tail*.78,5*i,1,5*i+3],gold)
  gem(-tail-4,9*i,1.8,white)
 }
 g.rotate(t*9)
 disk(0,0,8,gold)
 poly([-7,0,-4,-6,2,-7,7,-3,6,3,2,7,-5,5],ink)
 poly([-6,0,-3,-5,2,-5,0,1,-3,3],'#83505c')
 poly([-1,-6,3,-1,0,0,3,6,-3,-1,1,-2],'#ff9361')
 g.restore()
}

function animateUnit(u){
const ally=net?.coop&&u.d===1&&u.owner!==net.index
const house=ally?net.stats[u.owner].house:save.house,C=u.d>0?houses[house][1]:red
let y=291+70*u.l-(u.k===1?6:0),k=u.k,d=u.d,phase=time*(k==4?18:13)+u.l*3
let attack=k>=6?0:Math.max(0,1-((k==5?1.35:k==1?1.08:.8)-u.cd)*3.4)
let swing=k>=6?0:attack?Math.sin(attack*2.65):!u.walk&&u.cd>0&&u.cd<.17?-.32*(1-u.cd/.17):0
let step=u.walk?Math.sin(phase)*3:0
if(u.walk){
for(let i=0;i<3;i++){let t=(time*2.2+i*.33)%1;box(u.x-d*(u.dx<0?-1:1)*(10+t*17),y-t*7,5-t*4,3,'#f4c38677')}
if(state=="play"&&time>nextStep){cue('step',k==4?.5:.26,u.x);nextStep=time+(k==4?.18:.29)}
}
if(u.ice>0){
 g.save();g.globalAlpha=.55
 for(let j=-1;j<=1;j++)gem(u.x+j*11,y-15,22+8*Math.cos(j*3),'#8afaff')
 g.restore()
}
if((ally?net.stats[u.owner].flag:flag)==u.l&&d==1){box(u.x-12,y+2,24,2,C);box(u.x-4,y+4,8,2,white)}
g.save()
let x=u.x
if(k===1){
 let shield=units.find(v=>v.d===d&&v.l===u.l&&v.h>0&&frontLine(v.k)&&Math.abs(v.x-u.x)<32)
 if(shield)x-=d*(32-Math.abs(shield.x-u.x))*.72
}
if(u.x<104||u.x>896){
 let other=units.find(v=>v.l===u.l&&v.d!==u.d&&Math.abs(v.x-u.x)<30)
 if(other)x-=d*(30-Math.abs(other.x-u.x))*.5
}
g.translate(x+d*(swing*5-Math.max(0,u.hit)*37),y)
g.rotate(d*(swing*.085-Math.max(0,u.hit)*.9))
if(u.champion){
 g.save();g.scale(1.16,1.16);soldier(0,0,d,k,step,swing,u.hit>0,house);g.restore()
 const color=champions[house][3]
 gem(0,-55,8,ink);gem(0,-55,5,color);gem(0,-55,2,white)
 box(-15,2,30,3,color)
}else if(u.shade)shadowKnight(u,swing)
else if(k>=6)drawSiege({...u,x:0,worldX:u.x,color:C},0);else if(u.elite){g.scale(d,1);warden(swing,step);g.scale(d,1)}else soldier(0,0,d,k,step,swing,u.hit>0,house)
if(swing>.3&&[0,2,4].includes(k)){
g.scale(d,1);g.beginPath();g.arc(10,-20,28,-1.4,-1.4+swing*1.46);g.strokeStyle='#fff6cdad';g.lineWidth=3;g.stroke()}
g.restore()
if(ally){gem(x,y+3,6,ink);gem(x,y+3,4,seatColor(u.owner))}
if(u.elite){box(x-24,y+1,48,4,ink);box(x-23,y+2,46*u.h/u.max,2,gold)
}else if(u.h<u.max){
 const p=Math.max(0,Math.min(1,u.h/u.max))
 let yBar=230+u.l*70
 box(x-15,yBar,30,5,ink);box(x-14,yBar+1,Math.max(1,28*p),3,C);box(x-14,yBar+1,28*p,1,'#ffffff94')
}
}
function particles(){
for(let p of dust){
let t=p.age/.65
g.save();g.globalAlpha=1-t
for(let j=0;j<8;j++){
let dx=Math.sin(j*17)*t*24,dy=t*t*40-30*t-Math.abs(Math.cos(j*3.7))*t*35
box(p.x+dx,p.y+dy,5,5,j%2?p.c:gold)}
g.restore()}
}



let danger=-1,aiming=false,alerts=[],wave,round,cinema=0,elapsed=0,ending=false,leaving=false,accum=0
function enter(){kingdomOpen=false;stand=null;reset()}
// Only player-ordered troops can signal Mira. Starting units never trigger it.
let flare=null
function signalMira(l,k){
 if(!flare||flare.l>=0||!(k===1||frontLine(k)))return
 const recruit=units.at(-1)
 recruit.signals=true
 if(!units.some(u=>u.signals&&u.d===1&&u.h>0&&u.l===l&&(u.k===1)!==(k===1)))return
 flare.l=l;flare.start=time
 cue('arrow',.49,250);cue('roar',.21,490)
 note('Mira’s flare!    •    Fire sweeps lane '+(l+1),2.2)
 for(const u of units)if(u.d===-1&&u.l===l&&u.h>0){
  hurt(u,55,u.x,5,true)
  fx.push({x:u.x,y:273+70*l,k:0,a:0})
 }
 units=units.filter(u=>u.h>0)
}
function flareHint(){
 if(!flare||flare.l>=0||time>20||state==='paused'||state==='end')return ''
 const recruit=units.find(u=>u.signals&&u.h>0&&u.l===lane)||units.find(u=>u.signals&&u.h>0)
 if(!recruit)return choice===1?'Send an Archer, then a Guard in the same lane':frontLine(choice)?'Send a '+types[choice][0]+', then an Archer in the same lane':'Pair a Guard and an Archer in one lane'
 const needBow=recruit.k!==1
 const selected=needBow?choice===1:frontLine(choice)
 return (lane!==recruit.l?'↑ ↓   Choose lane '+(recruit.l+1):selected?(padMode?'A':'Space')+'   Send '+types[choice][0]+' in lane '+(lane+1):'← →   Pick '+(needBow?'Archer':'Guard')+' for lane '+(lane+1))
}
function flareArt(){
 if(!flare||state==='end'||state==='paused')return
 const l=flare.l
 if(l<0){
  if(!flareHint()||aiming||placing||pending||mission?.star>=0&&!mission.claimed&&time>=7&&time<17)return
  const unit=units.find(u=>u.signals&&u.h>0&&u.l===lane)||units.find(u=>u.signals&&u.h>0)
  if(wave-time>6&&!units.some(u=>u.elite)){
   plaque(289,163,422,57,'#f8b567','#19152ae8')
   fire(316,207,.64)
   label('MIRA’S FLARE    •    Burn one lane once per battle',512,184,14,gold)
   label(flareHint(),512,207,16,paper)
  }
  const x=218+80*(unit&&unit.k!==1?1:frontLine(choice)||!unit&&choice===1?choice:0)
  const y=514+Math.sin(clock*6)*3
  poly([x-9,y-8,x+9,y-8,x,y+3],ink);poly([x-6,y-6,x+6,y-6,x,y+1],gold)
  if(unit){const yy=269+70*unit.l;fire(117,yy+17,.55);gem(117,yy+18,5,gold)}
  return
 }
 const t=time-flare.start
 if(t>1.25)return
 g.save()
 const y=269+l*70
 g.globalAlpha=Math.min(1,(1.25-t)*2)
 box(51,y-30,882,60,'#ff8e2133')
 for(let i=0;i<32;i++){
  const age=t-i*.014
  if(age<0||age>.8)continue
  const x=66+i*27
  const h=Math.sin(age*Math.PI/.8)
  fire(x,y+21,h*(.5+.3*Math.sin(i*7)))
  gem(x+8,y+12-age*82,3*h,paper)
 }
 g.restore()
}
function reset(){
 mission=null
 flare=net||stand?null:{l:-1}
cardHover=-1;command=0;casts=[]
pending=null;retrying=false;shots=[];earned=0;deployed=0;kills=0;bestNew=false;fallen=false;flag=-1;placing=false;lock=0;dust=[];nextStep=0;wonBattle=false;aiming=false;alerts=[];danger=-1;round=0;wave=17;elapsed=0;cinema=0;ending=false;leaving=false;accum=0;confirmReset=false
map=false;hover=-1;units=[];fx=[];hp=[6,6];mana=7;time=0;next=3;choice=0;lane=1;guide=false;guideBack=false;state='ready';msg='';until=0;power=50;reward=0
heldLine=false;raidQueue=[];if(stand){startWave();return}
if(!net){
 mana+=save.haven*.25;power+=save.watch*5
 if(!save.won.length)mana++
 if(save.won.includes(4))power+=25
 if(save.won.includes(3))mana+=1
 power=Math.min(power,100)
}
scenery();bg.getContext('2d').drawImage(canvas,0,0,1000,640)
for(let d of [1,-1]){add(d,0,d<0&&stage>=2?3:0,500-d*215);add(d,1,0,500-d*109);add(d,1,1,500-d*175);add(d,2,2,500-d*260);add(d,3,d<0&&stage>=3?4:0,500-d*155)}
 if(!net&&!stand)newMission()
}
// The latest deployment order replaces any waiting one. Supply is only spent on arrival.
let guide=false,guideBack=false,padMode=false;let pending=null,retrying=false,shots=[],earned=0,deployed=0,kills=0,bestNew=false,fallen=false
let wonBattle=false
const rankOf=k=>k===7?2:k===1?1:0,sameRank=(a,b)=>rankOf(a)===rankOf(b)
const frontLine=k=>k!==1&&k!==5&&k!==7
const need=(l,k)=>mana+1e-8<types[k][1]?'Supply':units.some(u=>u.d===1&&u.h>0&&u.l===l&&sameRank(k,u.k)&&u.x<98)?'Gate':''
function note(s,seconds=1.25){msg=s;until=clock+seconds}
function send(l,k,partner=false){
 if(state==='ready'){if(!stand||stand.n===1)cue('roar',.2);if(flag!==-1)lock=8}
 if(!partner){pending=null;msg=''}
 cue('step',.48,90);state='play'
 mana=Math.max(0,mana-types[k][1]);add(1,l,k);deployed++;signalMira(l,k);starOrder(l)
}
function deploy(l){
 if(net)return sendOrder(l)
 if(state!=='play'&&state!=='ready')return
 cinema=0;lane=l
 if(placing){raise(l);return}
 if(aiming){special();return}
 if(need(l,choice)){
  pending={l,k:choice};msg=''
  if(state==='ready'){state='play';if(flag!==-1)lock=8}
  return
 }
 send(l,choice)
}
function hurt(v,n,x,k,impact=false){
 if(v.h<=0)return
 if(v.d===1&&v.l===flag&&save.house===0)n*=.9
 if(k===8||k===7||k===6)cue('boom',k===8?.75:.28,v.x)
 else if(!impact)cue('sound',.18,v.x,.79+Math.abs(Math.sin(time*4))*.37)
 v.h-=n
 if(v.h<=0){
  if(v.d<0)kills++
  if(v.shade){fallen=true;note(foeNames[v.shade]+' defeated!',2);cue('roar',.3)}
  else if(v.elite){fallen=true;heldLine=!stand&&stage===5&&v.x>500;note(heldLine?'Warden stopped before midfield!':'Warden defeated',2.2);cue('roar',.22)}
  dust.push({age:0,c:side(v.d),x:v.x,y:270+70*v.l})
 }
 v.hit=.13;fx.push({x:v.x,y:288+70*v.l,from:x,k,a:0})
}
const orders=['Meteor','Volley','Reinforce']
let command=0,casts=[]
function orderDetail(){
 return [ (105+(stand?.heat||0))+' damage in one lane','60 damage here and in adjacent lanes','Summon a free Knight and Archer at a clear gate'][command]
}
function cycleCommand(){
 command=(command+1)%3
 placing=false
 note(orders[command]+'   •   '+orderDetail(),2.8)
}
function special(){
 if(net&&!live())return
 if(state!=='play'||power<100)return note(orders[command]+' is charging   •   '+orderDetail(),2)
 const targets=units.filter(u=>u.h>0&&u.d<0&&Math.abs(u.l-lane)<=(command===1?1:0))
 if(command===2){
  if(units.some(u=>u.h>0&&u.d===1&&u.l===lane&&u.k!==7&&u.x<98))return note('Gate blocked   •   Choose a clear lane')
 }else if(!targets.length)return note('Choose a lane with enemies')
 aiming=false;msg=''
 if(net){netSend('strike',{l:lane,k:command});return}
 power=0;castFX(1,lane,command)
 if(command===2){
  add(1,lane,2);add(1,lane,1);deployed+=2
 }else{
  for(let v of targets)hurt(v,command===1?60:105+(stand?.heat||0),v.x,8+command,true)
  units=units.filter(u=>u.h>0)
 }
}
function castFX(d,l,k,ally=false){
 casts.push({d,l,k,start:clock})
 if(k===2)cue('roar',.33,d===1?95:905)
 if(k===1)cue('arrow',.6,500)
 note((ally?'Ally ':d===1?'':'Enemy ')+orders[k]+'   •   Lane '+(l+1),1)
}
function drawCasts(){
 casts=casts.filter(a=>clock-a.start<.72)
 for(let a of casts){
  const t=(clock-a.start)/.72,c=side(a.d)
  g.save()
  g.beginPath();g.rect(45,155,910,359);g.clip()
  if(a.k===1){
   for(let l=Math.max(0,a.l-1);l<=Math.min(3,a.l+1);l++){
    for(let j=0;j<18;j++){
     const p=Math.min(1,t*2-(j*7%13)*.058)
     if(p<0)continue
     const x=85+j*49+Math.sin(j*4+l)*14-a.d*(1-p)*65,y=279+l*70+Math.cos(j*6+l)*9-(1-p)*118
     g.globalAlpha=Math.min(1,(1-t)*3)
     line(x,y,x-17*a.d,y-30,ink,4);line(x,y,x-17*a.d,y-30,paper,1.6)
     line(x-13*a.d,y-24,x-18*a.d,y-33,c,5)
     poly([x+2*a.d,y+4,x-6*a.d,y-2,x+2*a.d,y-6],gold)
    }
   }
  }else if(a.k===2){
   const x=a.d===1?82:918,y=289+a.l*70
   g.globalAlpha=1-t
   for(let j=-3;j<=3;j++)line(x+j*9,y,x+j*9,y-35-t*77,j%2?c:gold,3)
   g.strokeStyle=paper;g.lineWidth=3;g.beginPath();g.ellipse(x,y,26+30*t,9+8*t,0,0,Math.PI*2);g.stroke()
  }
  g.restore()
 }
}

function finish(){
 wonBattle=hp[0]>hp[1];state='end';aiming=false;placing=false;elapsed=0;pending=null
 if(!wonBattle)return
 cue('roar',.35)
 save.best??={};save.stars??={}
 if(!save.won.includes(stage)){
  const rank=heroLevel()
  save.renown[save.house]=Math.min(4,save.renown[save.house]+1)
  mission.ranked=rank!==heroLevel()
 }
 let seconds=Math.ceil(time-1e-8)
 bestNew=!!save.best[stage]&&seconds<save.best[stage]
 save.best[stage]=Math.min(save.best[stage]||Infinity,seconds)
 earned=1+(hp[0]===6?2:0)+((stage===5?heldLine:time<=70.00001)?4:0)
 save.stars[stage]=earned|medals(stage)
 if(!save.won.includes(stage)){save.won.push(stage);advanceRanks();reward=3;save.coins+=reward;ending=save.won.length===6}
 persist()
}
function medals(i){
 if(!save.won.includes(i))return 0
 return (save.stars?.[i]||1)|(i!==5&&save.best?.[i]<=70?4:0)
}
const raidLane=i=>(stage+round+i*3)%4
const clearGate=(l,k)=>!units.some(u=>u.h>0&&u.d<0&&u.l===l&&u.x>902&&(k===undefined||sameRank(k,u.k)))
let raidQueue=[]
function enemyTurn(){
 if(stage>=3&&wave-time<=5&&danger<0){
  let threat=l=>units.filter(u=>u.d===1&&u.l===l).reduce((a,u)=>a+u.h+u.x/10,0)
  danger=[0,1,2,3].sort((a,b)=>threat(b)-threat(a))[0]
 }
 if(time>=wave){
  if(danger>=0){
   for(let v of units)if(v.d===1&&v.l===danger)hurt(v,stage*16,v.x,8)
   danger=-1
  }

  raids[stage][1].forEach((k,i)=>raidQueue.push({l:raidLane(i),k,elite:round===0&&(stage===5&&i===0||stage===4&&i===1)}))
  wave+=31;round++
 }
 raidQueue=raidQueue.filter(a=>{
  if(!clearGate(a.l,a.k))return true
  add(-1,a.l,a.k,932,a.elite)
  next=Math.max(time,next)+1.45-stage*.17
  return false
 })
 if(time<next)return
 let lanes=[0,1,2,3].filter(l=>clearGate(l)&&!(wave-time<=1.25&&raids[stage][1].some((_,i)=>raidLane(i)===l)))
 if(!lanes.length)return
 let score=l=>units.filter(u=>u.l===l).reduce((a,u)=>a+u.h*u.d,0)
 lanes.sort((a,b)=>score(b)-score(a))
 let l=Math.random()<.48+stage*.046?lanes[0]:lanes[Math.floor(Math.random()*lanes.length)],k=Math.floor(Math.random()*Math.min(6,stage+3))
 if(stage>=3&&Math.random()<.14+stage*.05){
  let free=lanes.filter(j=>!units.some(u=>u.l===j&&u.d===1))
  if(free.length){l=free[Math.floor(Math.random()*free.length)];k=units.some(u=>u.l===l&&u.d<0)?1:4}
 }
 let opponents=units.filter(u=>u.l===l&&u.d===1)
 if((k===1||k===5)&&!units.some(u=>u.l===l&&u.d<0))k=stage>1?3:0
 if(stage>=2&&opponents.some(u=>u.k===4))k=3
 else if(stage>=3&&opponents.length&&opponents.every(u=>u.k===1)&&Math.random()<.5)k=4
 else if(stage>=3&&opponents.some(u=>u.k===2)&&Math.random()<.38)k=5
 else if(stage>=4&&opponents.length>=2&&Math.random()<.54)k=5
 add(-1,l,k);next=time+types[k][1]*(1.26-stage*.076-(time>55?.08:0))
}
function impact(v,k,n,from){
 if(v.h<=0)return
 let amount=k===5&&v.k===2?n*1.35:k===1&&v.k===0?n*.75:n
 hurt(v,amount,from,k,k===1||k===5)
 if(k===5||k===7)for(let other of units)if(other!==v&&other.l===v.l&&other.d===v.d&&Math.abs(other.x-v.x)<(k===7?100:85))
  hurt(other,n*(k===7?.65:.7),from,k,true)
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
// At half health, the Warden channels one lane attack. Killing him in time cancels it.
function channelWarden(dt){
 const boss=units.find(u=>u.elite&&u.h>0)
 if(!boss||boss.spent||boss.h>boss.max*.5)return
 if(boss.cast==null){boss.cast=3.5;cue('roar',.32,boss.x)}
 boss.cast-=dt
 if(boss.cast>0)return
 boss.spent=true
 const frost=!stand&&stage===4
 if(boss.shade){
  if(boss.shade===1)for(const u of units){if(u.d>0&&u.l===boss.l)u.ice=2.25}
  else for(const u of units){if(u.d>0&&Math.abs(u.l-boss.l)<=1)hurt(u,36,boss.x,8)}
  cue('boom',.4,boss.x);return
 }
 for(let v of units)if(v.d>0&&v.h>0&&v.l===boss.l){
  if(frost){v.cd=Math.max(v.cd,1.7);v.ice=1.7}
  else hurt(v,48,boss.x,8)
 }
 cue('boom',.38,boss.x)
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
  const swift=u.d===1&&u.l===flag&&save.house===2
  u.cd-=dt*(swift?1.2:1);u.hit-=dt;u.walk=false;u.dx=0
  if(u.ice>0){u.ice-=dt;continue}
  if(u.elite&&u.cast>0)continue
  if(dist<=t[5]){
   if(u.cd<=1e-8){
    let n=t[3]*(u.d===1?(1+(stand?stand.boost[0]*.12:.1*save.level[0]))*houseBonus(1):1+(stand?(stand.n-1)*.075:stage*.04))
    if(u.d===1&&flag===u.l&&save.house===1)n*=1.3
    if(u.k===3&&enemy.k===4)n*=3
    if(u.k===4&&u.charge){n*=2.6;u.charge=false}
    if(u.elite)n*=1.25
    if(u.champion)n*=1.12+.08*heroLevel()
    if(u.k===1||u.k===5||u.k===7){
     shots.push({target:enemy,to:enemy.x,from:u.x,k:u.k,n,age:0,span:Math.max(.085,dist/(u.k===7?365:u.k===1?600:870))})
     cue(u.k===7?'boom':'arrow',.25,u.x)
    }else attacks.push({enemy,n,from:u.x,k:u.k})
    u.cd=u.k===7?3.2:u.k===6?1.5:u.k===5?1.35:u.k===1?1.08:.8
   }
  }
  let speed=(u.elite?30:t[4])*(swift?1.35:1)*(stand?1.25:time>=100?1.55:1)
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
   cue(u.d===1?'roar':'boom',u.d===1?.16:.75,u.x)
   alerts.push({l:u.l,d:u.d,age:0,damage:u.elite||u.k===6?2:1})
   u.h=0
   if(stand&&u.d===1){mana=Math.min(10,mana+1);continue}
   let gate=u.d===1?1:0
   hp[gate]=Math.max(0,hp[gate]-(u.elite||u.k===6?2:1))
  }while(i<events.length&&Math.abs(events[i].at-at)<1e-7)
  if(stand){if(hp[0]===0){time+=at;standEnd();return}continue}
  if(hp[0]!==hp[1]&&(Math.min(...hp)===0||time>=100)){
   time+=at;finish();return
  }
  if(!hp[0]&&!hp[1]){hp=[1,1];note('Simultaneous breach! One gate point restored.',2)}
 }
 time+=dt
 if(time>=100-1e-8&&time<100)time=100
 if(!stand&&time>=100&&hp[0]!==hp[1])finish()
}
function tick(dt){
 if(state==='end'||state==='paused')return
 if(stand&&state!=='play')return
 if(!stand&&time<100)dt=Math.min(dt,100-time)
 lock=Math.max(0,lock-dt);if(lock<1e-8)lock=0
 dust=dust.filter(p=>(p.age+=dt)<.65)
 alerts=alerts.filter(a=>(a.age+=dt)<1.15)
 fx=fx.filter(f=>(f.a+=dt)<.28)
 power=Math.min(100,power+dt*(4+(stand?stand.comets:0)));if(power>100-1e-8)power=100
 mana=Math.min(10,mana+dt*.94*((1+(stand?stand.boost[2]*.12:.08*save.level[2]))*houseBonus(2)))
 moveShots(dt)
 if(pending&&!need(pending.l,pending.k))send(pending.l,pending.k)
 if(stand){stand.age+=dt;spawnWave()}else {listenForBell();enemyTurn()}
 channelWarden(dt)
 advance(dt)
 units=units.filter(u=>u.h>0)
 if(stand&&state==='play'&&!stand.plan.length&&!units.some(u=>u.d===-1))clearWave()
}

function btn(x,y,w,h,s,fn,active=false,sz=15){
plaque(x,y,w,h,active?gold:'#5c526b',active?gradient(y,y+h,'#654832','#382534'):gradient(y,y+h,'#38354f','#222238'))
label(s,x+w/2,y+h/2+sz*.34,sz,active?gold:white)
buttons.push({x,y,w,h,fn})}
function advanceRanks(){
 for(let j=0;j<3;j++)save.level[j]=Math.max(save.level[j],Math.floor(save.won.length/2))
}
let kingdomChoice=0
const kingdomNames=['The first camp','Lantern Hall','River Gate','The Twin Towers','Crown Keep','The High Spires','Emberhold']
function kingdomRemaining(){return Math.max(0,save.won.length-(save.haven||0)-(save.watch||0))}
function kingdomReport(){
 const n=save.won.length,left=kingdomRemaining()
 return kingdomNames[n]+'. '+n+' of six keeps. '+(save.haven||0)+' Haven, '+(save.watch||0)+' Watch. '+(left?left+' unspent. Press 1 for Haven, 2 for Watch. Permanent choices.':n===6?'D replays the ending.':'Capture a keep to grow the kingdom.')+' Escape to return.'
}
function kingdomClose(){
 kingdomOpen=false
 if(ending&&save.won.length===6&&!kingdomRemaining())opening('finale')
 else ending=false
}
function kingdomBuild(i){
 if(!kingdomOpen||!kingdomRemaining()||(i!==0&&i!==1))return
 const key=i?'watch':'haven'
 kingdomChoice=i;save[key]=(save[key]||0)+1
 persist();cue('roar',.23,i?735:265)
}
function kingdomKey(k){
 if(k==='Escape')return kingdomClose()
 if(!kingdomRemaining()){
  if(k==='KeyD'&&save.won.length===6){kingdomOpen=false;opening('finale')}
  else if(k==='Enter'||k==='Space')kingdomClose()
  return
 }
 if(k==='ArrowLeft'||k==='ArrowRight')kingdomChoice=1-kingdomChoice
 if(k==='Digit1'||k==='Digit2')kingdomBuild(k==='Digit1'?0:1)
 if(k==='Space'||k==='Enter')kingdomBuild(kingdomChoice)
}
// Each keep adds masonry. Civilian homes and watch spires grow independently.
function kingdomLandscape(final=false){
 const n=save.won.length,h=save.haven||0,w=save.watch||0,night=w>h,C=palette[save.house]
 g.save()
 g.beginPath();g.rect(0,0,1000,372);g.clip()
 if(passArt?.naturalWidth)g.drawImage(passArt,0,-39,1000,446)
 else box(0,0,1000,375,gradient(0,375,'#392b52','#ff9d6a','#61415a'))
 if(night){
  box(0,0,1000,372,gradient(0,372,'#0e184fec','#24347d96','#21224588'))
  for(let i=0;i<92;i++)disk(i*379%1000,37+i*521%190,1+.6*Math.sin(i+clock*2),'#fff2c3b0')
 }
 const dark='#251f38'
 for(let i=0;i<122;i++){
  const x=i*9-30,y=280+Math.sin(i*.31)*7-33*Math.cos(x*.009-1.3),ht=18+i*31%29
  poly([x-18,y+16,x,y-ht,x+18,y+16],i%3?'#463554':'#352f50')
 }
 poly([0,258,180,294,385,245,610,245,845,292,1000,251,1000,375,0,375],dark)
 poly([0,276,225,305,396,261,600,261,811,309,1000,272,1000,375,0,375],night?'#35445d':'#69644b')
 poly([0,295,310,321,397,303,570,328,725,313,1000,286,1000,375,0,375],night?'#293352':'#3c4540')
 for(let i=0;i<160;i++)box(i*167%1000,316+i*37%54,3+i%13,2,i%3?'#ffd78330':'#15162d77')
 function flag(x,y){
  const tail=3*Math.sin(clock*3+x)
  box(x-1,y-23,3,28,dark);gem(x,y-24,4,gold)
  poly([x+1,y-22,x+30,y-22+tail,x+23,y-15,x+30,y-9+tail,x+1,y-7],dark)
  poly([x+2,y-21,x+27,y-21+tail,x+20,y-15,x+26,y-10+tail,x+2,y-9],C[1])
  gem(x+10,y-15,4,paper)
 }
 function tower(x,y,r,height,roof){
  box(x-r-2,y-2,r*2+4,height+5,dark)
  box(x-r,y,r*2,height,'#e5a675')
  box(x-r,y,r*.5,height,'#ffcf8f')
  box(x+2,y,r-2,height,'#ac6660')
  box(x+r-5,y,5,height,'#84455b')
  for(let j=0;j<height-6;j+=7){
   box(x-r+2+(j*11%(r*2-10)),y+j,7,3,'#6c324640')
   if(j%21===0){box(x-r-1,y+j,r*2+2,3,'#713c4f');box(x-r,y+j,r*2,1,'#ffdf9b')}
  }
  for(let j=13;j<height;j+=23){
   box(x-4,y+j-6,8,12,dark)
   box(x-2,y+j-4,3,9,'#ffe797')
  }
  if(roof){
   poly([x-r-7,y+3,x,y-roof-5,x+r+7,y+3],dark)
   poly([x-r-3,y,x,y-roof,x+r+3,y],C[2])
   poly([x-r-3,y,x,y-roof,x-4,y],C[1])
   poly([x+4,y,x,y-roof,x+r+3,y],C[3])
   for(let j=1;j<=3;j++)box(x-(r+3)*j/4,y-roof+roof*j/4,(r+3)*j/2,2,'#17152c55')
  }else for(let j=-r;j<r;j+=11){box(x+j-2,y-10,11,12,dark);box(x+j,y-8,7,8,'#ffc288')}
 }
 function house(x,y,r){
  box(x-r,y-23,r*2,25,dark);box(x-r+2,y-21,r*2-4,20,'#d28b60')
  box(x-r+3,y-20,7,19,'#ffcc87')
  box(x-5,y-15,10,15,dark)
  box(x+9,y-16,8,10,dark);box(x+11,y-15,4,8,'#ffe692')
  box(x+6,y-41,7,16,dark)
  poly([x-r-5,y-18,x,y-45,x+r+5,y-18],dark)
  poly([x-r-1,y-21,x,y-41,x+r,y-21],'#e46a41')
  poly([x-3,y-21,x,y-41,x+r,y-21],'#9b3e42')
  for(let j=0;j<4;j++){
   const p=(clock*.5+j*.25+x)%1
   disk(x+9+p*16,y-42-p*32,3+p*6,'rgba(255,218,166,'+(.32*(1-p))+')')
  }
 }
 for(let j=0;j<w;j++){
  const x=500+(j%2?1:-1)*(164+Math.floor(j/2)*68)
  tower(x,231,14,58,0);flag(x,223)
 }
 for(const d of [-1,1]){
  if(n>=2)tower(500+d*62,222,37,53,0)
  if(n>=3)tower(500+d*87,196,19,88,n>=5?45:0)
  if(n>=4)tower(500+d*43,166,16,93,n>=5?37:0)
  if(n>=6){tower(500+d*121,223,15,64,30);flag(500+d*121,193)}
 }
 if(n){
  const top=217-10*n
  tower(500,top,29,275-top,21+4*n)
  flag(500,top-21-4*n)
  box(487,top+1,26,31,C[3]);box(489,top+1,22,29,C[2])
  insignia(500,top+16,9,save.house)
  tower(500,242,42,40,0)
  disk(500,263,17,dark);box(483,263,34,22,dark)
  disk(500,264,13,'#ffad59');box(487,264,26,22,'#ffad59')
  for(let d of [-1,1]){tower(500+d*40,232,12,53,0);flag(500+d*40,225)}
 }else{
  poly([437,283,499,210,561,283],dark)
  poly([442,280,499,215,556,280],C[1])
  poly([482,281,499,215,556,280],C[2])
  poly([480,281,499,235,520,281],dark)
  flag(499,213)
 }
 for(let i=0;i<h;i++)house(500+(i%2?1:-1)*(174+Math.floor(i/2)*77),310+Math.floor(i/2)*7,27)
 poly([482,282,518,282,536,309,509,332,570,375,416,375,473,328,489,311],night?'#a56c65':'#d29965')
 poly([487,282,508,282,525,309,493,331,530,375,444,375,479,329,495,311],'#ffcd794d')
 for(let i=0;i<8;i++)box(493+i*17%25-15,288+i*11,8+i%6,3,'#37203960')
 for(const d of [-1,1]){
  for(let j=0;j<7;j++){
   const x=500+d*(365+j*28),y=350+Math.sin(j*8)*23
   for(let m=0;m<4;m++){
    const r=12+6*m
    poly([x-r,y-95+28*m,x,y-144+28*m,x+r,y-95+28*m],j%2?'#1a2034':'#252943')
    poly([x-d*r,y-95+28*m,x,y-144+28*m,x-d*8,y-95+28*m],'#ffbe6940')
   }
  }
 }
 if(final)for(let i=0;i<14;i++){
  const t=(i/14+clock*.052)%1,x=500+Math.sin(t*6)*13+(i%2?1:-1)*(6+20*t),y=286+98*t
  const scale=.47+t*.8
  g.save();g.translate(x,y);g.scale(scale,scale)
  if(night){box(-2,-29,2,23,dark);gem(-1,-29,4,paper)}
  disk(0,-17,4,dark);poly([-6,-3,0,-17,6,-3],dark)
  box(-4,-5,3,5,dark);box(1,-5,3,5,dark)
  if(!night)gem(6,-9,3,gold)
  g.restore()
 }
 box(0,0,1000,132,gradient(0,132,'#151126f7','#23132d97','#31183400'))
 g.restore()
}
function kingdomScene(){
 buttons=[]
 const n=save.won.length,left=kingdomRemaining(),spent=!left
 kingdomLandscape()
 label('Y O U R    K I N G D O M',500,32,14,gold)
 label(kingdomNames[n],500,79,43,coal,'center','Georgia')
 label(kingdomNames[n],500,76,43,paper,'center','Georgia')
 plaque(26,25,176,47,gold,ink)
 label(n+' / 6 keeps',114,55,17,paper)
 action(798,25,176,47,'Map  [Esc]',kingdomClose,false,gold,17)
 box(0,372,1000,268,gradient(372,640,'#32243b','#131426'));box(0,370,1000,2,gold)
 label(left?'Choose a building':n===6?'Your kingdom is complete':'Take a keep to build here',500,425,28,paper,'center','Georgia')
 for(let i=0;i<2;i++){
  const x=51+i*456,pick=!spent&&kingdomChoice===i,c=i?'#8ae1ff':'#ffc473',v=(i?save.watch:save.haven)||0
  plaque(x,458,442,101,pick?c:'#605776',gradient(458,559,i?'#233953':'#512f37','#1b1a30'))
  if(pick)gem(x+221,460,7,c)
  if(i)insignia(x+45,509,23,0,c)
  else insignia(x+45,509,23,2,c)
  label((i?'Watch':'Haven')+'   •   '+v,x+85,490,22,c,'left','Georgia')
  
  label(i?'+5 starting power':'+0.25 starting supply',x+85,531,18,paper,'left')
  if(!spent)buttons.push({x,y:458,w:442,h:101,fn:()=>kingdomBuild(i)})
 }
 if(left)label(left+' available',500,605,18,gold)
 else{
  const complete=n===6
  if(complete)action(188,576,299,45,'Watch ending  [D]',()=>kingdomKey('KeyD'),false,gold,17)
  action(complete?511:343,576,complete?299:314,45,complete&&ending?'Continue   [Enter]':'Return to map  [Enter]',kingdomClose,true,gold,17)
 }
}
function atlasPanel(story){
 const current=story?save.road.length:stage
 box(0,0,1000,640,gradient(0,640,'#15233b','#17162b','#0f1424'))
 g.save();g.beginPath();g.rect(0,0,662,560);g.clip()
 if(islandArt?.naturalWidth)g.drawImage(islandArt,0,0,662,560)
 box(0,0,662,560,gradient(0,560,'#0c1b34ee','#121b3a36','#131a3136','#101422d6'))
 g.translate(-9,-38);g.scale(1,1.06)
 const taken=i=>story?i<current:save.won.includes(i)
 const ready=i=>story?i===current||taken(i):open(i)
 const routes=story?[[0,1,110,188],[1,2,338,306],[2,3,328,404],[3,4,407,180],[4,5,615,245]]:
  [[0,1,118,189],[0,2,120,398],[1,4,338,107],[2,3,263,329],[3,4,415,202],[3,5,500,299],[4,5,589,255]]
 for(const [a,b,cx,cy] of routes){
  const [,x,y]=lands[a],[,X,Y]=lands[b],active=b===current||a===current
  const c=taken(a)&&taken(b)?'#90e8d3':active?gold:'#efe5cc80'
  const path=()=>{g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(cx,cy,X,Y);g.stroke()}
  g.lineWidth=6;g.strokeStyle='#26192f99';path()
  g.lineWidth=3;g.strokeStyle=c;g.setLineDash([6,5]);path();g.setLineDash([])
 }
 lands.forEach(([name,x,y],i)=>{
  g.save()
  if(!ready(i))g.globalAlpha=.63
  fort(x,y,i,taken(i),current===i,ready(i))
  g.restore()
  if(!story)buttons.push({x:x-76,y:1.06*y-95,w:134,h:115,fn:()=>stage=i})
 })
 g.restore()
 box(660,0,2,560,'#d8aa6e')
 label(story?'The Stolen River':'Conquest',30,51,33,paper,'left','Georgia')
 if(!story)label(save.won.length+' / 6 taken',631,47,18,paper,'right')
}
let toolsOpen=false
function world(){
 atlasPanel(false)
 const won=save.won.includes(stage),ready=open(stage),raid=invasion(stage)
 const sub=won?raid?'Enemy counterattack':'Your territory':ready?'Enemy territory':'Locked'
 label(sub.toUpperCase(),831,65,16,gold)
 label(lands[stage][0],831,119,35,paper,'center','Georgia')
 if(won)rank(831,157,medals(stage),12,34)
 const tip=!ready?lockedReason(stage):raid?'Hold the city for 2 crowns.':won?'Practice or replay the capture.':['Break through the gate.','Shields block enemy arrows.','Use pikes against riders.','Capture for extra supply.','Capture for extra power.','Defeat the Ash Warden.'][stage]
 shortLines(tip,831,202,273,18)
 hero(827,371,1,save.house,1.66,{walk:Math.sin(clock*2)*.3,sword:.42,regalia:regaliaId()})
 action(690,402,282,69,!ready?'Find next keep':raid?'Defend':won?'Visit keep':'Attack',()=>ready?launchSelected():stage=nextConquest(save.won),true,gold,24)
 btn(690,490,282,43,'Change army',()=>opening('army'),false,17)
 btn(24,579,223,44,'Campaign',()=>opening(),false,18)
 btn(267,579,222,44,'Kingdom'+(kingdomRemaining()?'  +'+kingdomRemaining():''),visitRealm,false,18)
 btn(509,579,223,44,'City defense',openDesk,false,18)
 btn(752,579,222,44,'Options',()=>toolsOpen=true,false,18)
 if(toolsOpen||confirmReset){
  buttons=[];box(0,0,1000,640,'#101321c9')
  if(confirmReset){
   plaque(210,205,580,232,gold,ink)
   label('Reset conquest?',500,267,32,paper,'center','Georgia')
   label('This clears your keeps, crowns and upgrades.',500,307,18,paper)
   btn(254,350,226,53,'Cancel',()=>confirmReset=false,true,18)
   btn(520,350,226,53,'Reset conquest',()=>{
    confirmReset=toolsOpen=false;offline=damagedSave=false
    save={house:0,won:[],level:[0,0,0],coins:0,road:save.road,riverIntro:save.riverIntro}
    stage=0;initRealm();persist()
   },false,18)
  }else{
   plaque(276,88,448,468,gold,ink)
   label('Options',500,148,32,paper,'center','Georgia')
   ;[[musicOff?'Music off':'Music on',()=>toggleSound(true)],[muted?'Sound off':'Sound on',()=>toggleSound(false)],['Field guide',()=>{toolsOpen=false;help()}],['Reset conquest',()=>confirmReset=true],['Back',()=>toolsOpen=false]].forEach(([s,fn],i)=>btn(314,178+i*71,372,54,s,fn,i===4,19))
  }
 }
}

function exitBattle(){
 if(stand&&state==='ready'&&stand.n>1){stand.wait=true;placing=false;state='paused'}
 if(state==='ready'||state==='end'){goMap();return}
 if(state==='paused'&&leaving){goMap();return}
 if(state==='play')pause()
 retrying=false;leaving=true
}
function retry(){
 if(stand&&state==='ready'&&stand.n>1){stand.wait=true;state='paused'}
 if(state==='ready'||state==='end')return replay()
 if(state==='play')pause()
 leaving=false;retrying=true
}
function goMap(){if(stand){stage=stand.home;stand=null}
 guide=false;cinema=0;aiming=false;placing=false;leaving=false;retrying=false
 map=true;confirmReset=false;hover=-1;pending=null
 if(state==='end'&&wonBattle){
  stage=nextConquest(save.won)
  
 }
}
function pause(){
 placing=false;leaving=false;retrying=false
 if(state==='play'){aiming=false;state='paused'}
 else if(state==='paused'){state=stand?.wait?'ready':'play';if(stand)stand.wait=false}
 mixAudio()
}
function help(){
 if(net){net.help=!net.help;return}
 if(guide){guide=false;if(guideBack&&state==='paused'&&!map)pause();guideBack=false;return}
 guideBack=!map&&state==='play'
 if(guideBack)pause()
 guide=true
}
function selectUnit(i){
 placing=aiming=false;
 if(i>=count()){note('Unlock '+types[i][0]+' with '+types[i][7]+(types[i][7]===1?' victory':' victories'));return}
 aiming=false;placing=false;choice=i;msg=''
}
function cancelOrder(){if(net)netSend('cancel');pending=null;note('Order canceled',.7)}

const statusNode=typeof document.getElementById==='function'?document.getElementById('spoken'):null
let lastStatus=''
function describe(){
 if(!statusNode)return
 let report
 if(desk!==null)report='Defend '+lands[desk][0]+'. Enter solo. V to invite. 1 to 4 to fortify. Escape for map.'
 else if(net?.film)report=riverLines[net.film.shot]||'The Stolen River'
 else if(net?.defense?.road)report='The Stolen River. Room '+net.code+'. '+(net.phase==='vote'?'Choose '+roadGifts[net.defense.stage].map(i=>giftsRoad[i][0]).join(' or ')+' with 1 or 2.':net.phase+'. Enter to ready. Escape to leave.')
 else if(net?.defense)report='City defense. Room '+net.code+' '+net.phase+'. Enter to ready. Escape to leave.'
 else if(net?.closed)report=net.info+' Escape to leave.'
 else if(net&&net.phase!=='play')report=net.mode==='menu'?(net.busy?'Connecting to room.':(net.info||'Online.')+' Enter creates a story room. G creates a city defense room. K creates a conquest room. S creates co-op Last Stand. J joins by code.'):((net.campaign?(net.phase==='over'?(net.winner===0?'All six keeps captured. ':'Campaign ended. '):'Co-op Six Keeps. '):net.coop?'Co-op Last Stand. ':'')+'Room '+net.code+' '+net.phase+'. '+houses[net.pick][0]+'. '+(net.wait?'Reconnecting':net.phase==='count'?net.count:net.slots[net.index]?.ready?'Ready. Waiting for the other players.':'Press Enter to ready.'))
 else if(net?.survival?.gifts)report=(net.campaign?lands[stage][0]+' taken. Vote for ':'Wave '+stand.n+' cleared. Vote for ')+gifts[stand.gifts[net.selection]][0]+'. Left or right to choose, Space to vote.'
 else if(chapter)report=chapterText()
 else if(guide)report='Field guide. Press H to return. Left and right change troops. Up and down change lane. Space deploys. R rallies. E changes commander power. X casts. P pauses.'
 else if(map&&kingdomOpen)report=kingdomReport()
 else if(map)report=confirmReset?'Reset conquest? Escape cancels.':lands[stage][0]+(open(stage)?'. Enter to fight. '+campaignGoal()+'.':'. Locked. '+lockedReason(stage))+(stage===3?' Oakheart grants one starting supply.':stage===4?' Starfell grants 25 starting power.':'')+' '+houses[save.house][0]+', '+save.coins+' crowns. S for Last Stand. C for local co-op. H for help.'
 else if(cinema)report='Ember Pass. Press Enter to skip the introduction.'
 else if(state==='paused')report=retrying?'Restart? T confirms. Space resumes.':leaving?'Leave battle? Escape confirms. Space resumes.':'Paused. Space resumes.'
 else if(state==='draft')report=stand.back?'Retire? Enter confirms. Escape cancels.':'Wave '+stand.n+' cleared. '+gifts[stand.gifts[stand.pick]].slice(0,3).join('. ')+'. Use left and right, then Space.'
 else if(state==='end')report=stand?waveLabel(stand.cleared)+' cleared':wonBattle?(reward?'Victory. '+save.won.length+' of six keeps taken.':'Victory'):'Defeat'
 else report=(net?.coop&&stand?(net.campaign?'Six Keeps. Enemy gate '+hp[1]+'. Keep ':'Online Last Stand. Wave ')+stand.n+'. '+lands[stage][0]+(net.mark&&!net.mark.mine&&net.mark.end>clock?'. Ally ping lane '+(net.mark.l+1):''):net?'Online match at '+lands[stage][0]:stand?'Wave '+stand.n:lands[stage][0])+'. Lane '+(lane+1)+'. '+types[choice][0]+'. Gate '+hp[0]+(pending?'. Queued '+types[pending.k][0]+' lane '+(pending.l+1):'')+(power===100?'. '+orders[command]+' ready':'')+(danger>=0?'. Enemy strike lane '+(danger+1):'')
 if(!net&&stand&&!guide&&(state==='ready'||state==='play')){
  let p=stand.partner
  if(p)report+=' Player two, lane '+(p.lane+1)+', '+types[p.choice][0]+'. W S lane, A D troop, G deploy.'
  else if(state==='ready'&&stand.n===1)report+=' C for local co-op.'
 }
 if(!map&&!chapter&&!net&&!stand&&!guide&&flareHint())report+='. '+flareHint()
 if(toolsOpen&&!confirmReset)report='Options. Escape to close.'
 if(!chapter&&!net&&!guide&&map&&!kingdomOpen&&!confirmReset&&!toolsOpen)report+=' B for kingdom. '+(invasion(stage)?'Under attack. Defend for two crowns.':'')
 if(!map&&!net&&mission&&!mission.used&&!guide&&['play','ready'].includes(state))report+='. B calls '+champions[save.house][0]+' to this lane.'
 if(report!==lastStatus){statusNode.textContent=report;lastStatus=report}
}
function draw(){
describe()
buttons=[];if(desk!==null)return cityDesk();if(net&&(net.defense||!['play','count'].includes(net.phase))){onlineScene();return}if(chapter){storyScene();return}if(guide){showGuide();return}
if(map&&kingdomOpen){kingdomScene();return}
if(map)return world()
if(!cinema&&state!='paused'&&state!='end'){
let x=680,y=88
g.drawImage(bg,0,0);weather()
btn(x,y,102,32,musicOff?'Music off':'Music [M]',()=>toggleSound(true),!musicOff,14)
btn(x+107,y,99,32,muted?'FX off':'FX [F]',()=>toggleSound(false),!muted,14)}
if(!cinema&&ac?.state==='suspended'&&(!musicOff||!muted))label('Tap for sound',783,83,12,white)
if(!cinema&&state!='end'&&state!='paused')btn(893,88,36,32,'?',help,false,17)
if(cinema||state=='paused'||state=='end')g.drawImage(bg,0,0)
topBar()
for(let l=0;l<4;l++)laneMarker(l)
bannerUI();heroPanel();bossLine();flareArt();for(let u of units)if(u.k===1)animateUnit(u);for(let u of units)if(u.k!==1)animateUnit(u);particles();flying();drawCasts()
for(let f of fx){let p=f.a/.28,x=f.x,y=f.y-23
if(f.k===7){disk(x,y,30*p,'#ff872484');disk(x,y,20*(1-p),gold)}
if(f.k===8){g.save();g.globalAlpha=1-p;disk(x,y,12+p*42,'#ff722677');disk(x,y,24*(1-p),gold);line(x-70,y-155,x,y,'#ffdc76',9*(1-p));g.restore()}

for(let j=0;j<9;j++)box(x+Math.cos(j*7)*p*30,y+Math.sin(j*7)*p*30,4,4,f.k==5?'#fdaaff':gold)}

battleHud()
effects()
orderInfo()
if(net){liveOverlay();return}

if(state==='draft'||stand&&state==='end')camp();else if(state==='paused'||state==='end')endPanel()
}
function point(e){
 let r=canvas.getBoundingClientRect()
 return [(e.clientX-r.left)*1000/r.width,(e.clientY-r.top)*640/r.height]
}
canvas.onpointermove=e=>{
 if(e.pointerType!=='mouse')return
 let [x,y]=point(e)
 cardHover=!map&&!guide&&y>=524&&y<606&&x>=180&&x<820?Math.floor((x-180)/80):-1
 hover=(!map&&!guide&&!cinema&&(state==='play'||state==='ready')&&y>=234&&y<514)?Math.floor((y-234)/70):-1
 canvas.style&&(canvas.style.cursor=(hover>=0||buttons.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h))?'pointer':'default')
}
canvas.onpointerleave=()=>{hover=cardHover=-1}
canvas.onclick=e=>{
 startAudio();padMode=false
 let [x,y]=point(e)
 if(chapter?.page==='finale'&&chapter.t<.35)return
 if(!chapter&&!map&&!guide&&(state==='end'||state==='draft')&&elapsed<.45)return
 draw()
 for(let b of buttons)if(x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h){b.fn();draw();return}
 if(net&&!live())return
 if(!chapter&&!map&&!guide&&y>=234&&y<514){deploy(Math.floor((y-234)/70));draw()}
}
function key(k,padInput=false){
 if(document.hidden||net?.typing||defenseFrame)return
 if(desk!==null){deskKey(k);return}
 startAudio()
 if(stand&&!net&&!guide&&!chapter&&!map){
  if(k==='KeyV'&&!stand.partner){standOnline();return}
  if(k==='KeyC'){togglePartner();return}
  if(stand.partner&&/^Key[WASDG]$/.test(k)){partnerInput(k);return}
 }
 if(hover>=0&&((aiming||placing)&&k==='Space'||aiming&&k==='KeyX'||placing&&k==='KeyR'))lane=hover
 padMode=padInput;hover=cardHover=-1
 if(k==='KeyM'||k==='KeyF'){toggleSound(k==='KeyM');return}
 if(chapter?.film){if(['Escape','Space','Enter'].includes(k))endFilm();return}
 if(toolsOpen){if(k==='Escape'){if(confirmReset)confirmReset=false;else toolsOpen=false}return}
 if(net&&netKey(k))return
 if(!net&&!chapter&&map&&kingdomOpen){kingdomKey(k);return}
 if(!net&&hosted&&map&&!guide&&!confirmReset&&(!chapter||chapter.page==='story')&&k==='KeyV'){onlineMenu();return}
 if(chapter){storyKey(k);return}
 if(guide){if(['KeyH','Escape','Enter','Space','KeyP'].includes(k))help();return}
 
 if(k==='KeyH'&&!confirmReset&&!leaving&&!retrying){help();return}
 let h=+(k==='ArrowRight')-(k==='ArrowLeft'),v=+(k==='ArrowDown')-(k==='ArrowUp')
 if(map){
  if(confirmReset){if(k==='Escape'||k==='Enter'||k==='Space')confirmReset=false;return}
  if(k==='KeyG'||padInput&&k==='Digit2'){openDesk();return}
  if(k==='Escape'||k==='KeyD'||k==='KeyP'&&padInput){opening();return}
  if(k==='KeyB'){visitRealm();return}
  if(k==='KeyA'){opening('army');return}
  if(k==='KeyC'){tryStand(true);return}
  if(k==='KeyS'||k==='KeyR'&&padInput){tryStand();return}
  if(k==='KeyO')toolsOpen=true
  if(h)stage=(stage+h+6)%6
  if(v){save.house=(save.house+v+3)%3;persist()}
  if(k==='Enter'||k==='Space'){if(open(stage))launchSelected();else stage=nextConquest(save.won)}
  return
 }
 if(state==='draft'){standKeys(k,h);return}
 if(state==='end'){
  if(k==='Enter'||k==='Escape'||k==='Space'&&elapsed>.45)goMap()
  if(k==='KeyT'&&elapsed>.45)replay()
  return
 }
 if(state==='paused'){
  if(k==='Escape'){if(retrying){retrying=false;return}exitBattle();return}
  if(k==='KeyT'){if(retrying)replay();else retry();return}
  if(k==='KeyP'||k==='Space'||k==='Enter')pause()
  return
 }
 if(k==='Escape'){
  if(placing||aiming){placing=false;aiming=false;return}
  exitBattle();return
 }
 if(k==='KeyP')return pause()
 if(k==='KeyT')return retry()
 if(k==='KeyQ'&&pending)return cancelOrder()
 if(h)selectUnit((choice+h+count())%count())
 lane=(lane+v+4)%4
 if(/^Digit[1-8]$/.test(k))selectUnit(+k[5]-1)
 if(k==='KeyE')cycleCommand()
 if(k==='KeyB')callHero()
 if(k==='KeyR')raise(lane)
 if(k==='Space')deploy(lane)
 if(k==='KeyX'){placing=false;special()}
}
onkeydown=e=>{
 if(net?.typing||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.code.startsWith('Arrow')||e.code==='Space'||net?.mode==='menu'&&['KeyJ','KeyX'].includes(e.code))e.preventDefault()
 if(!e.repeat)key(e.code)
}
let previous=[]
const commands=[[10,'KeyB'],[11,'KeyV'],[12,'ArrowUp'],[13,'ArrowDown'],[14,'ArrowLeft'],[15,'ArrowRight'],[8,'KeyH'],[9,'KeyP'],[1,'Escape'],[4,'KeyR'],[3,'Digit2'],[5,'Digit3'],[2,'KeyX'],[0,'Space']]
function pad(){
 let p=Array.from(navigator.getGamepads?.()||[]).find(Boolean)
 if(!p||net?.typing){previous=[];return}
 let changed=false
 for(let [i,k] of commands){
  let pressed=p.buttons[i]?.pressed
  if(pressed&&!previous[i]&&!changed){
   let wasChapter=chapter?.page,wasMap=map,wasGuide=guide,wasState=state,wasCinema=cinema
   if(defenseFrame)defenseFrame.bridge.pad?.(i===0?'Enter':i===2?'Space':i===4?'KeyZ':k)
   else if(desk!==null&&[2,4].includes(i))deskKey(i===2?'Digit1':'Digit4')
   else key(!map&&i===3?'KeyQ':!map&&i===5?(state==='paused'||state==='end'?'KeyT':'KeyE'):k,true)
   changed=wasChapter!==chapter?.page||wasMap!==map||wasGuide!==guide||wasState!==state||!!wasCinema!==!!cinema
  }
  previous[i]=pressed
 }
}

function formatTime(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function effects(){
if(state=='end'||state=='paused')return
let left=wave-time
if(!stand)for(let a of raidQueue){
 let y=269+a.l*70
 panel(936,y-18,63,36,red)
 label(a.elite?'Warden':types[a.k][0],967,y-1,12,white)
 label('Waiting',967,y+12,11,red)
}
if(left<=6){
let [title,pack]=raids[stage]
panel(349,88,302,34,red,'#24192cee')
label((stage===5&&round===0?'Ash Warden':stage===4&&round===0?'Ice Warden':title)+' incoming  •  '+Math.ceil(left)+'s',500,111,17,white)
pack.forEach((k,i)=>{let l=(stage+round+i*3)%4,y=269+l*70
panel(936,y-18,63,36,red);label(round===0&&(stage===5&&i===0||stage===4&&i===1)?'Warden':types[k][0],967,y+5,13,red)})
}
for(let a of alerts){
let x=a.d==1?(stand?877:905):95,y=282+70*a.l-24*a.age
g.save();g.globalAlpha=Math.min(1,2-a.age*1.7)
panel(x-44,y-16,88,28,side(a.d));label(a.damage===2&&(!stand||a.d<0)?'−2 gate':a.d==1?(a.ally?'Ally +1':stand?'+1 supply':'Breach!'):'Gate hit!',x,y+4,15,side(a.d));g.restore()}
if(danger>=0){
let y=269+danger*70
box(51,y-30,883,60,'#f22c282e')
for(let x=64;x<925;x+=32)box(x,y+26,19,3,red)
panel(355,130,290,30,red)
label('Enemy meteor   •   Lane '+(danger+1)+' in '+Math.ceil(left)+'s',500,151,16,red)
}
if(aiming){let preview=hover===-1?lane:hover,y=268+preview*70;box(50,y-29,900,60,command===2?'#65ffd044':'#f36a2544')
for(let u of units)if(command!==2&&Math.abs(u.l-preview)<=(command===1?1:0)&&u.d<0){let x=u.x;poly([x-7,y-30,x+7,y-30,x,y-21],gold)}}
}

function celebrate(){
for(let i=0;i<96;i++){let x=(i*431+25*Math.sin(elapsed*3+i))%1000,y=77+(elapsed*(61+i%30)+i*47)%430
if(x<180||x>820||y<110||y>532)box(x,y,4,7,i%2?gold:side(1))}
for(let d of [-1,1]){g.save();g.translate(500+d*388,370);g.scale(-d*2.4,2.4);soldier(0,0,1,2,0,.5*Math.sin(elapsed*4));g.restore()}}
document.onvisibilitychange=()=>{if(!net&&document.hidden&&!map&&state=='play')pause();mixAudio();last=0}

opening()
if(hosted&&location.hash==='#conquest')chapter=null
if(hosted&&location.hash==='#defend'){chapter=null;openDesk()}
if(hosted&&typeof pagesMode==='undefined'&&location.hash==='#online')onlineMenu()
if(hosted&&/^#room=[a-z2-9]{6}$/i.test(location.hash))onlineMenu(location.hash.slice(6).toUpperCase())
// A pasted invite may update only the fragment of an already open title page.
if(hosted&&typeof window!=='undefined'&&typeof pagesMode==='undefined')window.addEventListener('hashchange',()=>{
 const code=location.hash.match(/^#room=([a-z2-9]{6})$/i)?.[1].toUpperCase()
 if(net){
  if(net.code){history.replaceState(null,'',location.pathname+'#room='+net.code);return}
  if(code&&net.mode==='menu'&&!net.typing&&!net.busy)connect('join',code)
 }else if(map&&!guide&&!confirmReset&&(!chapter||chapter.page==='story')){
  if(defenseFrame||chapter?.film)return
  toolsOpen=false
  if(location.hash==='#campaign'){desk=null;kingdomOpen=false;opening()}
  else if(location.hash==='#conquest'){desk=null;kingdomOpen=false;chapter=null}
  else if(location.hash==='#defend'){chapter=null;openDesk()}
  else if(code)onlineMenu(code)
  else if(location.hash==='#online')onlineMenu()
 }
})
let last=0,lastPaint=-100;function frame(now){let dt=Math.min(.1,(now-last)/1000);last=now;mixAudio();clock+=dt;elapsed+=dt;if(defenseFrame){if(!document.hidden)try{pad()}catch{}requestAnimationFrame(frame);return}if(!document.hidden)cinema=Math.max(0,cinema-dt);if(!document.hidden){try{pad()}catch{}}
if(chapter&&!document.hidden&&!net){chapter.t+=dt;if(chapter.film)chapter.film.t+=dt}
if(net?.film&&!document.hidden)net.film.t+=dt
if(net&&!net.defense)paintMotion(dt)
if(!net&&!chapter&&!map&&!document.hidden&&state=='play'){accum+=dt*(!stand&&time>=100?1.35:1);while(accum>=1/60&&state=='play'){tick(1/60);accum-=1/60}}
let interval=chapter?0:map?32:guide||state==='paused'?65:0
if(!document.hidden&&(now-lastPaint>=interval||now<lastPaint)){lastPaint=now;draw()}
requestAnimationFrame(frame)}requestAnimationFrame(frame)

