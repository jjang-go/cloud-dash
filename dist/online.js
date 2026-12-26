'use strict';
function mode(v){
 teams=v;$('solo').setAttribute('aria-pressed',String(!v));$('pairs').setAttribute('aria-pressed',String(v))
}
$('solo').onclick=()=>mode(false);$('pairs').onclick=()=>mode(true);
$('multi').onclick=()=>{
 state='room';$('heading').textContent='친구와 비행';$('joinForm').hidden=false;$('waiting').hidden=true;
 $('roomError').textContent='';$('roomMode').textContent=route.name+' · '+(teams?'2대2 팀전':'4인 개인전');
 if(!$('endpoint').value)$('endpoint').value=window.CLOUD_SERVER||(/^https?:$/.test(location.protocol)?location.origin:'');
 layout()
};
async function callServer(base,payload){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4500);
 try{
  const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal,credentials:'omit'});
  const data=await res.json();
  if(data.error)throw Object.assign(Error(data.error),{application:true});
  if(!res.ok)throw Error('연결 오류');
  if(!data.left){
   const numeric=Number.isFinite;
   if(!Number.isInteger(data.map)||!Number.isInteger(data.me)||!routes[data.map]||!Array.isArray(data.seats)||data.seats.length>4||!data.seats[data.me])throw Error('방 데이터 오류');
   const g=data.game;
   if(g&&(!Array.isArray(g.crew)||g.crew.length!==4||g.crew.some((p,i)=>p.slot!==i||!Number.isInteger(p.id)||p.id<0||p.id>4||![p.team,p.next,p.x,p.y,p.z,p.hits,p.time,p.place,p.uses,p.rank].every(numeric))))throw Error('기체 데이터 오류');
   if(g?.results){
    if(g.crew.some(p=>![p.center,p.chains,p.actions].every(numeric)||!p.place))throw Error('결과 오류');
    g.results=CloudRace.podium(g.crew,g.teams)
   }
  }
  return data
 }finally{clearTimeout(timeout)}
}
function disconnect(){
 const n=network;network=null;
 if(n){clearTimeout(n.timeout);callServer(n.base,{op:'leave',code:n.code,token:n.token}).catch(()=>{})}
}
let joining=false;
async function enterRoom(op){
 if(joining||network)return;
 $('roomError').textContent='';
 let base;
 try{
  const u=new URL($('endpoint').value.trim());if(!/^https?:$/.test(u.protocol)||u.username||u.password)throw Error();
  base=u.origin
 }catch{$('roomError').textContent='서버 주소를 입력해 주세요.';return}
 joining=true;initSound();$('roomError').textContent='연결 중…';
 try{
  const a=await callServer(base,{op,map:mapId,teams,id,name:$('nickname').value,code:$('invite').value.trim().toUpperCase()});
  if(state!=='room'){callServer(base,{op:'leave',code:a.code,token:a.token}).catch(()=>{});return}
  seq=0;network={base,code:a.code,token:a.token,last:performance.now(),launch:false,started:false};
  $('roomError').textContent='';syncRoom(network,a)
 }catch(e){$('roomError').textContent=e.application?e.message:'서버 연결 실패 · 주소와 실행 상태를 확인하세요.'}
 finally{joining=false}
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
  return '<li><b class="team'+t+'">'+(a.teams?(t?'빨강':'파랑'):(j+1)+'번')+'</b> '+(p?safeName(p.name):'AI 대기')+(j===seat?' (나)':'')+(j===0?' · 방장':'')+'</li>'
 }).join('');
 $('launch').hidden=seat!==0;$('launch').disabled=a.seats.length<2;
 $('waitText').textContent=seat?'방장이 출발하면 함께 시작해요.':'두 명부터 출발 가능해요. 빈자리는 AI가 맡아요.'
}
async function syncRoom(n,a){
 if(network!==n)return;
 try{
  if(!a){
   let action=n.launch?'start':n.swap?'team':'sync';n.launch=n.swap=false;
   a=await callServer(n.base,{op:action,code:n.code,token:n.token,seq:++seq,...control()})
  }
  if(network!==n)return;
  n.last=performance.now();$('netStatus').hidden=true;$('roomError').textContent='';
  if(!a.game)renderRoom(a);
  else{
   const first=!n.started;
   if(first){
    n.started=true;begin();seat=a.me;setCourse(a.map);mode(a.teams);courseMap();paintSky();weather();
    best=0;try{best=Number(localStorage.getItem('cloudDashV3-'+mapId))||0}catch{}bestTime()
   }
   const old=game?.crew;
   if(old)for(let r of a.game.crew){
    const b=old[r.slot];r.display=b.display||[b.x,b.y,b.z]
   }
   applyGame(a.game,first)
  }
 }catch(e){
  if(network!==n)return;
  if(e.application&&!n.started&&/자리|두 명|친구 한 명|방장/.test(e.message)){
   $('roomError').textContent=e.message;n.timeout=setTimeout(()=>syncRoom(n),1700);return
  }
  if(e.application||performance.now()-n.last>15000){
   home();$('multi').click();$('roomError').textContent=e.application?e.message:'연결이 끊어졌어요. 새 방을 만들어 주세요.';return
  }
  $('netStatus').hidden=false
 }
 if(network===n&&state!=='finish')n.timeout=setTimeout(()=>syncRoom(n),n.started?40:430)
}
$('switchTeam').onclick=()=>{if(network)network.swap=true};
$('launch').onclick=()=>{if(network)network.launch=true};
$('create').onclick=()=>enterRoom('create');$('join').onclick=()=>enterRoom('join');
mode(false);
