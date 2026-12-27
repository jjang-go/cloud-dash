'use strict';
function mode(v){
 teams=v;$('solo').setAttribute('aria-pressed',String(!v));$('pairs').setAttribute('aria-pressed',String(v))
}
$('solo').onclick=()=>mode(false);$('pairs').onclick=()=>mode(true);
$('multi').onclick=()=>{
 if(!guestName||state!=='menu')return;
 state='room';$('heading').textContent='친구와 비행';$('joinForm').hidden=false;$('waiting').hidden=true;
 $('roomError').textContent='';$('roomMode').textContent=route.name+' · '+(teams?'2대2 팀전':'4인 개인전');
 const online=!!gameSocketURL();
 $('joinForm').hidden=!online;
 if(!online)$('roomError').textContent='지금은 오프라인 모드예요. 메인 화면에서 AI와 비행할 수 있어요.';
 layout()
};
function gameSocketURL(){
 try{
  const u=new URL(window.CLOUD_SERVER||location.origin);
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '';
  if(location.protocol==='https:'&&u.protocol!=='https:')return '';
  return (u.protocol==='https:'?'wss://':'ws://')+u.host+'/ws'
 }catch{return ''}
}
function transmit(n,data){
 if(!n?.ready||n.ws.readyState!==1||n.ws.bufferedAmount>4096)return false;
 n.ws.send(JSON.stringify(data));return true
}
function sendInput(n){
 if(!n.started||state==='finish')return;
 const cmd={op:'input',seq:++n.seq,...control()};
 if(transmit(n,cmd)){
  n.pending.push({seq:cmd.seq,at:performance.now()});
  if(n.pending.length>32)n.pending.shift()
 }
}
function disconnect(){
 const n=network;network=null;
 if(!n)return;
 clearInterval(n.timer);clearInterval(n.heartbeat);clearTimeout(n.retry);clearTimeout(n.expiry);
 transmit(n,{op:'leave'});n.ws?.close();n.request=null;n.token=null;n.code=null
}
function failedRoom(message){
 home();$('multi').onclick();$('roomError').textContent=message
}
function enterRoom(op){
 if(network||state!=='room')return;
 const url=gameSocketURL();if(!url)return;
 const code=op==='join'?$('invite').value.trim().toUpperCase():'';
 if(op==='join'&&!/^[A-HJ-NP-Z2-9]{6}$/.test(code)){
  $('roomError').textContent='초대 코드 여섯 자리를 확인해 주세요.';return
 }
 initSound();$('roomError').textContent='연결 중…';
 const n=network={url,request:{op,map:mapId,teams,id,name:guestName,code},
  last:performance.now(),seq:0,pending:[],attempt:0,tick:-1};
 openSocket(n)
}
function openSocket(n){
 if(n!==network)return;
 let ws;
 try{ws=n.ws=new WebSocket(n.url)}catch{return failedRoom('온라인 연결을 시작할 수 없어요.')}
 const current=()=>network===n&&n.ws===ws;
 // A half-open socket can take much longer to close than the recovery window.
 const abort=()=>{if(current()){lost();ws.close()}};
 const deadline=setTimeout(abort,4500);
 ws.onopen=()=>{
  if(!current())return ws.close();
  ws.send(JSON.stringify(n.token?{op:'resume',code:n.code,token:n.token}:n.request))
 };
 ws.onmessage=e=>{
  if(!current())return;
  let a;
  try{a=JSON.parse(e.data)}catch{return ws.close()}
  n.last=performance.now();
  if(a.op==='reject')return failedRoom(a.error);
  if(a.op==='welcome'){
   clearTimeout(deadline);clearTimeout(n.expiry);n.pending=[];
   n.request=null;n.token=a.token;n.code=a.code;n.key=a.key;n.ready=true;n.attempt=0;n.lost=0;
   $('netStatus').hidden=true;$('roomError').textContent='';
   n.heartbeat=setInterval(()=>{
    if(performance.now()-n.last>6000)abort();
    else transmit(n,{op:'ping'})
   },2000);
   n.timer=setInterval(()=>sendInput(n),1000/30);
   sendInput(n);return
  }
  if(a.op==='pong')return;
  if(a.op==='error'){$('roomError').textContent=a.error;return}
  if(!n.ready||!Array.isArray(a.seats))return;
  a.me=a.seats.findIndex(p=>p.key===n.key);
  if(a.me<0)return ws.close();
  if(!a.game){$('roomError').textContent='';renderRoom(a);return}
  applyFrame(n,a)
 };
 ws.onclose=lost;
 function lost(){
  clearTimeout(deadline);
  if(!current())return;
  n.ws=null;n.ready=false;clearInterval(n.timer);clearInterval(n.heartbeat);
  if(state==='finish')return;
  if(!n.token)return failedRoom('지금은 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
  if(!n.lost){
   n.lost=performance.now();
   n.expiry=setTimeout(()=>{
    if(network===n&&!n.ready)failedRoom('연결이 끊어졌어요. 다시 참가해 주세요.')
   },15000)
  }
  const remaining=15000-(performance.now()-n.lost);
  if(remaining<=0)return failedRoom('연결이 끊어졌어요. 다시 참가해 주세요.');
  $('netStatus').hidden=false;
  n.retry=setTimeout(()=>{
   if(n!==network)return;
   if(performance.now()-n.lost>=15000)return failedRoom('연결이 끊어졌어요. 다시 참가해 주세요.');
   openSocket(n)
  },Math.min(remaining,250*2**Math.min(n.attempt++,3)))
 }
}
function applyFrame(n,a){
 const g=a.game;
 if(g.tick<=n.tick)return;
 const first=!n.started;
 if(first){
  n.started=true;begin();$('seats').textContent='';$('code').textContent='';$('invite').value='';seat=a.me;setCourse(a.map);mode(a.teams);courseMap();paintSky();weather();
  best=bestByMap.get(mapId)||0;
  sendInput(n)
 }
 const now=performance.now();
 const old=game?.crew;
 const snap=!old||g.tick-n.tick>12;
 for(const r of g.crew){
  r.display=snap?[r.x,r.y,r.z]:old[r.slot].display;
 }
 n.tick=g.tick;n.received=now;
 n.pending=n.pending.filter(v=>v.seq>a.ack[seat]);
 applyGame(g,first);
 if(g.results){clearInterval(n.timer);clearInterval(n.heartbeat);transmit(n,{op:'leave'});n.ws.close();n.token=null;n.code=null}
}
// Predict only the rendering coordinates. Rings, items and results use the
// authoritative snapshot. Bound extrapolation so a stalled link cannot fly on.
function smoothFlight(n,dt){
 const now=performance.now();
 const age=Math.min(.1,(now-n.received)/1000);
 const lead=Math.min(.1,Math.max(age,n.pending.length?(now-n.pending[0].at)/1000:0));
 const cmd=control();
 for(const r of crew){
  const own=r===player&&!r.place&&!countdown;
  const t=own?lead:age;
  const d=r.display;
  const target=[r.x+r.dx*t,r.y+r.dy*t,Math.min(finish,r.z+r.v*t)];
  if(own){
   const k=t-(1-Math.exp(-9*t))/9,scale=r.frost?.65:1;
   target[0]=clamp(target[0]+(18*clamp(cmd.x,-1,1)*scale-r.dx)*k,-16,16);
   target[1]=clamp(target[1]+(15*clamp(cmd.y,-1,1)*scale-r.dy)*k,-11,11)
  }
  const blend=1-Math.exp(-(own?45:29)*dt);
  for(let j=0;j<3;j++)d[j]+=(target[j]-d[j])*blend
 }
}
function renderRoom(a){
 seat=a.me;$('joinForm').hidden=true;$('waiting').hidden=false;$('code').textContent=a.code;
 $('back').textContent='방 나가기';
 $('roomMode').textContent=routes[a.map].name+' · '+(a.teams?'2대2 팀전':'4인 개인전');
 const filled=a.seats.map(p=>p.team);
 while(filled.length<4)filled.push(filled.filter(v=>v===0).length<=filled.length/2?0:1);
 $('switchTeam').hidden=!a.teams;
 $('switchTeam').disabled=filled.slice(0,a.seats.length).filter(v=>v!==a.seats[seat].team).length>=2;
 $('switchTeam').textContent=(a.seats[seat].team?'파랑':'빨강')+' 팀으로 이동';
 $('seats').innerHTML=Array.from({length:4},(_,j)=>{
  let p=a.seats[j],t=a.teams?Number(filled[j]===1):-1;
  return '<li><b class="team'+t+'">'+(a.teams?(t?'빨강':'파랑'):(j+1)+'번')+'</b> '+(p?safeName(p.name):'AI 대기')+(j===seat?' (나)':'')+(j===0?' · 방장':'')+(p?' · '+names[p.id]:'')+'</li>'
 }).join('');
 $('launch').hidden=seat!==0;$('launch').disabled=a.seats.length<2;
 $('waitText').textContent=seat?'방장이 출발하면 함께 시작해요.':'두 명부터 출발 가능해요. 빈자리는 AI가 맡아요.'
}
$('switchTeam').onclick=()=>transmit(network,{op:'team'});
$('launch').onclick=()=>transmit(network,{op:'start'});
$('create').onclick=()=>enterRoom('create');$('join').onclick=()=>enterRoom('join');
mode(false);
