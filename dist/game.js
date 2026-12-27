'use strict';
const fmt=t=>[Math.floor(t/60),Math.floor(t%60),Math.floor((t*100)%100)].map(n=>('0'+n).slice(-2)).join(':').replace(/:(\d\d)$/,'.$1');
let id=0,state='menu',previousState,turn=0,sound=true,context,engine,gain,best=0,clock=0,lastFrame=0,keys={},stickX=0,stickY=0,stickId,holding=false;
let player,foes,countdown,raceTime,ringIndex,rank,boosting,noteTime,particles=[],boostFlash=0;
const fx=$('fx').getContext('2d');
// Session data lives only in this document. Never put aliases in a URL.
let guestName='';
const bestByMap=new Map();
function fitGuest(){
 const viewport=window.visualViewport;
 const short=viewport&&viewport.height<innerHeight*.78;
 $('menu').classList.toggle('keyboard',!!short);
 if(short){
  $('menu').style.setProperty('--visible-height',viewport.height+'px');
  $('menu').style.setProperty('--visible-top',viewport.offsetTop+'px')
 }
}
window.visualViewport?.addEventListener('resize',fitGuest);
window.visualViewport?.addEventListener('scroll',fitGuest);
function editGuest(){
 if(state!=='menu')return;
 state='guest';
 $('nickname').value=guestName;
 $('cancelAlias').hidden=!guestName;
 $('enterLabel').textContent=guestName?'변경하기':'시작하기';
 updateAliasHint();fitGuest();layout();
 $('nickname').focus({preventScroll:true})
}
function updateAliasHint(){
 $('aliasCount').textContent=$('nickname').value.length+'/8';
 $('aliasError').hidden=true;
 $('nickname').setAttribute('aria-invalid','false')
}
function submitGuest(e){
 e.preventDefault();
 if(state!=='guest'||composing)return;
 const name=$('nickname').value.normalize('NFC').trim();
 if(!/^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_ ]{1,8}$/.test(name)){
  $('aliasError').textContent=name?'한글, 영문, 숫자, 공백, 밑줄로 8자 이내로 입력해 주세요.':'닉네임을 입력해 주세요.';
  $('aliasError').hidden=false;
  $('nickname').setAttribute('aria-invalid','true');
  $('nickname').focus();return
 }
 if(guestName!==name){bestByMap.clear();best=0}
 guestName=name;leaveGuest()
}
function leaveGuest(){
 if(!guestName)return;
 $('nickname').value='';
 $('aliasLabel').textContent=guestName;
 $('editAlias').setAttribute('aria-label',guestName+' 닉네임 변경');
 state='menu';layout()
}
let composing=false;
$('nickname').oncompositionstart=()=>{composing=true};
$('nickname').oncompositionend=()=>{composing=false;updateAliasHint()};
$('nickname').oninput=updateAliasHint;
$('guestForm').onsubmit=submitGuest;
$('editAlias').onclick=editGuest;
$('cancelAlias').onclick=leaveGuest;

function chooseMap(dir){
 if(state!=='menu')return;
 setCourse((mapId+dir+routes.length)%routes.length);
 courseMap();paintSky();weather();
 best=bestByMap.get(mapId)||0;
 if(dir){initSound();beep(348,.19,741)}
}
function initSound(){
 try{
 if(!context){
  context=new (window.AudioContext||window.webkitAudioContext)();
  engine=context.createOscillator();gain=context.createGain();engine.type='triangle';
  engine.frequency.value=66;gain.gain.value=0;engine.connect(gain).connect(context.destination);engine.start()
 }
 if(context.state==='suspended')context.resume()
 }catch{}
}
function beep(hz,duration=.13,end=hz,vol=.075,delay=0){
 if(!sound||!context)return;
 let t=context.currentTime+delay,o=context.createOscillator(),g=context.createGain();
 o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 o.connect(g).connect(context.destination);o.start(t);o.stop(t+duration)
}
function audioFrame(){
 if(!context)return;
 gain.gain.setTargetAtTime(sound&&state==='race'?(boosting?.052:.023):0,context.currentTime,.07);
 engine.frequency.setTargetAtTime(50+(player?.v||0)*1.75+sin(clock*24)*2,context.currentTime,.06)
}
function choose(dir){
 if(state!=='menu')return;
 id=(id+dir+names.length)%names.length;turn=Math.sign(dir)*.56;
 $('name').textContent=names[id];
 $('pilotIndex').textContent=CloudRace.pilots[id].species+'  '+(id+1)+' / '+names.length;
 $('pilot').setAttribute('aria-label',names[id]+' '+$('pilotIndex').textContent+' · 조종사 선택');
 if(dir){initSound();beep(452,.14,772)}
}
$('pilot').onclick=()=>{
 if(state!=='menu')return;
 const grid=$('pilotGrid'),dialog=$('roster');
 if(!grid.children.length){
  const canvases=CloudRace.pilots.map(({name,species},i)=>{
   const button=document.createElement('button'),face=document.createElement('canvas');
   button.append(face);
   const label=document.createElement('span'),detail=document.createElement('small');
   label.textContent=name;detail.textContent=species;
   label.append(detail);button.append(label);grid.append(button);
   button.onclick=()=>{choose(i-id);dialog.close()};
   return face
  });
  portraits(canvases)
 }
 Array.from(grid.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===id)));
 dialog.showModal();grid.children[id].focus()
};
function clearInputs(){
 keys={};holding=false;stickId=undefined;stickX=stickY=0;$('stick').firstElementChild.style.transform=''
}
let crew=[],game,localSim,teams=false,seat=0,network=null,fireId=0,fast=1,focus=null,watching=false;
const teamLabel=r=>r.team===0?'파랑':r.team===1?'빨강':'';
const isHome=()=>['guest','menu','book','help','room'].includes(state);
const active=()=>['ready','race','watch'].includes(state);
function layout(){
 let main=isHome();
 $('menu').hidden=!main;
 const entering=state==='guest';
 $('menu').classList.toggle('entering',entering);
 $('guestForm').hidden=!entering;
 $('toolbar').hidden=entering;
 $('editAlias').hidden=state!=='menu';
 for(let el of ['help','fullScreen','readBook'])$(el).hidden=!main;
 $('hud').hidden=main||state==='finish'||watching;
 $('watch').hidden=!watching||main||state==='finish';
 $('pause').hidden=main||state==='finish';
 $('overlay').hidden=!['pause','help','book','finish','room'].includes(state);
 $('guide').hidden=state!=='help';$('book').hidden=state!=='book';$('room').hidden=state!=='room';
 $('result').hidden=state!=='finish';$('back').hidden=['help','book'].includes(state);
 $('ok').hidden=state==='room';
 $('panel').classList.toggle('reading',state==='book');
 $('panel').classList.toggle('final',state==='finish');
 $('panel').classList.toggle('lobby',state==='room');
 $('back').textContent=state==='room'&&network?'방 나가기':'처음으로';
 $('pause').title=network?'레이스 나가기':'일시 정지';
 if(!$('overlay').hidden){if(state!=='room')$('ok').focus({preventScroll:true});$('panel').scrollTop=0}
}
function begin(){
 clearInputs();initSound();particles=[];boostFlash=0;boosting=false;noteTime=0;
 fast=1;updateWatch.last=0;fireId=0;watching=false;game=null;player=null;
 $('message').textContent='';$('count').textContent='';$('rate').textContent='3배속 관전';
 $('netStatus').hidden=true
}
function startRace(){
 if(!guestName||(state!=='menu'&&state!=='finish'))return;
 begin();seat=0;
 localSim=CloudRace.create({map:mapId,teams,slots:[{id,name:guestName}]});
 applyGame(localSim.state,true)
}
function control(){
 return {x:Number(!!(keys.ArrowRight||keys.KeyD))-Number(!!(keys.ArrowLeft||keys.KeyA))+stickX,
 y:Number(!!(keys.ArrowUp||keys.KeyW))-Number(!!(keys.ArrowDown||keys.KeyS))+stickY,
 boost:!!(keys.Space||holding),fire:fireId}
}
function useItem(){if(state==='race'&&player.item){fireId++;if(network)sendInput(network)}}
function pause(){
 if(!active())return;
 previousState=state;state='pause';clearInputs();
 $('heading').textContent=network?'레이스는 계속 진행돼요':'일시 정지';
 $('ok').textContent=network?'경기로 복귀':'계속하기';layout()
}
function home(){
 disconnect();state='menu';localSim=null;watching=false;game=null;player=null;
 crew=[];foes=[];focus=null;tags=[];
 for(const key of ['result','watchList','watchPilot','seats','code'])$(key).textContent='';
 $('invite').value='';
 clearInputs();layout();turn=.49;boosting=false;particles=[];$('netStatus').hidden=true
}
function accept(){
 beep(538,.11,762);
 if(['help','book','room'].includes(state))home();
 else if(state==='pause'){state=previousState;layout();lastFrame=performance.now()}
 else if(state==='finish'){if(network)home();else startRace()}
}
function message(txt,time=.86){$('message').textContent=txt;noteTime=time}
function endRace(){
 state='finish';watching=false;clearInputs();boosting=false;
 const {rows,scores,winner}=game.results,index=rows.findIndex(a=>a.slot===seat),mine=rows[index],win=game.teams?winner===player.team:index===0;
 let record=!best||player.time<best;
 if(record){best=player.time;bestByMap.set(mapId,best)}
 $('heading').textContent=game.teams?(winner?'빨강 팀':'파랑 팀')+' 우승!':win?'종합 우승!':'종합 '+(index+1)+'위';
 const total=game.teams?'<section class="teamTotals"><b>파랑 '+scores[0]+'</b><b>빨강 '+scores[1]+'</b></section>':'';
 $('result').innerHTML=total+'<p class="summary">'+route.name+' · 나의 도착 '+mine.place+'위 · 종합 '+(index+1)+'위 · '+mine.total+'점</p>'+
 '<section class="scores"><table><thead><tr><th>순위</th><th>조종사</th><th>도착</th><th>링</th><th>중앙</th><th>연속</th><th>기술</th><th>총점</th></tr></thead><tbody>'+
 rows.map((a,i)=>{
  const r=crew[a.slot];return '<tr class="'+(a.slot===seat?'mine':'')+'"><td>'+(i+1)+'</td><th><b class="team'+r.team+'">'+teamLabel(r)+'</b> '+safeName(r.name)+(a.slot===seat?' (나)':'')+'<small>'+fmt(r.time)+'</small></th><td>'+a.arrival+'<small>'+a.place+'위</small></td><td>'+a.rings+'<small>'+r.hits+'개</small></td><td>'+a.precision+'</td><td>'+a.streak+'</td><td>'+a.tactics+'</td><td><strong>'+a.total+'</strong></td></tr>'
 }).join('')+'</tbody></table></section><p>링 '+player.hits+' / 48 · 중앙 '+player.center+'회 · 아이템 '+player.uses+'회 사용</p><p>'+ (record?'이번 방문 최고 기록 갱신! ':'이번 방문 최고 기록 ')+fmt(best)+'</p><small>동점이면 통과한 링 수, 그다음 도착 순위로 결정해요.</small>';
 $('ok').textContent=network?'메인으로':'다시 도전';layout();if(network)$('back').hidden=true;
 beep(500,.55,win?1210:720,.13)
}
function safeName(n){return String(n).replace(/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_ ]/g,'').slice(0,8)}
function updateWatch(){
 $('watchTitle').textContent='도착 '+player.place+'위 · '+game.done+'/4 완주';
 $('watchPilot').textContent=safeName(focus.name)+' 관전 중';
 $('watchList').innerHTML=crew.slice().sort((a,b)=>a.rank-b.rank).map(r=>'<div><b>'+safeName(r.name)+'</b><progress max="100" value="'+(100*r.z/finish)+'"></progress><span>'+(r.place?fmt(r.time):Math.floor(100*r.z/finish)+'%')+'</span></div>').join('');
 $('rate').hidden=!!network
}
function applyGame(snapshot,first=false){
 if(!snapshot)return;
 const last=state,wasBoost=boosting,prev=ringIndex;
 game=snapshot;crew=game.crew;player=crew[seat];foes=crew.filter(a=>a!==player);
 countdown=game.countdown;raceTime=game.elapsed;rank=player.rank;ringIndex=player.next;boosting=player.boost;
 if(game.results){focus=player;if(last!=='finish')endRace();return}
 watching=!!player.place;
 focus=watching?crew.filter(r=>!r.place).sort((a,b)=>a.z-b.z)[0]:player;
 const target=watching?'watch':countdown>0?'ready':'race';
 if(last==='pause'&&network)previousState=target;else state=target;
 if(first||state!==last){
  if(watching){clearInputs();beep(540,.34,1024)}
  layout()
 }
 if(watching){if(first||watching&&state!==last||game.elapsed-(updateWatch.last||0)>.15){updateWatch();updateWatch.last=game.elapsed}return}
 let word=countdown>0?String(Math.max(1,Math.ceil(countdown-1e-9))):raceTime<.72?'GO!':'';
 if(word!==$('count').textContent){$('count').textContent=word;if(word)beep(countdown?505:807,.19,countdown?455:1246)}
 if(!wasBoost&&boosting)beep(111,.42,597,.095);
 if(!first&&ringIndex>prev){
  if(player.passed==='miss')message('링을 놓쳤어요',.48);
  else{
   boostFlash=.46;beep(715+Math.min(8,player.combo)*28,.18,1394);
   message((player.combo>1?player.combo+' 연속!  ':'')+(player.combo%4===0?'연속 보너스 +10':'링 +10'),.67);
   for(let j=0;j<21;j++)particles.push({a:T*j/21,d:.15+.21*Math.random(),r:4+Math.random()*7,life:.56})
  }
  if(prev===lapSize)message('마지막 바퀴 · 반전 코스!',1.38);
  if(prev%lapSize===route.fork-1||prev%lapSize===route.fork2-1)message('보라는 아이템 · 하늘색은 가속',1.12)
 }
}
function hud(){
 itemHud();mapPositions();
 $('km').textContent=Math.round(player.v*3.6);$('timer').textContent=fmt(raceTime);$('rank').textContent=rank;
 $('lap').textContent='LAP '+(player.z>=finish/2?2:1)+'/2';
 $('progress').firstElementChild.style.width=100*player.z/finish+'%';
 $('bar').firstElementChild.style.width=player.energy+'%';
 $('boost').classList.toggle('active',boosting);
 const pts=CloudRace.points(player).total;
 $('score').textContent=(game.teams?teamLabel(player)+' 팀 · ':'')+'링 '+player.hits+'/48 · '+pts+'점'
}
function tick(dt){
 if(!active())return;
 noteTime-=dt;boostFlash=Math.max(0,boostFlash-dt);
 if(noteTime<=0)$('message').textContent='';
 if(network)return;
 localSim.tick(dt,[control()]);applyGame(localSim.state)
}
$('rate').onclick=()=>{fast=fast===1?3:1;$('rate').textContent=fast===1?'3배속 관전':'1배속 관전'};

let hint=null,tags=[];
function raceView(){
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(!focus)return;
 const display=r=>r.display?{...r,x:r.display[0],y:r.display[1],z:r.display[2]}:r;
 const p=display(focus),ringIndex=p.next,view=viewFrom(p),{inv,bank,cam,height,fy}=view;
 lens(fy,0,.102,221);
 function frame(z){return mul(inv,curve(z))}
 const time=courseTime();
 scenery(p,view,time);drawCourseFeatures(p,frame,time);hint=null;tags=[];
 for(let j=Math.max(1,ringIndex-1);j<=Math.min(ringCount,ringIndex+4);j++){
  let z=j*step;if(z<p.z-1.8)continue;let m=frame(z);
  if(j%lapSize===0)draw(finishGate,m);
  let near=course.nearestGate(p,j,time);
  for(let g of course.choices(j,time)){
   let base=mul(m,mat(g.x,g.y,0,0,0,0,ringScale(p))),done=j===ringIndex-1?p.passed:null;
   let mesh=done?g.kind===done?gates[1]:gates[2]:g.kind==='item'?itemGate:g.kind==='turbo'?turboGate:gates[0];
   draw(mesh,base);
   const motion=route.moving[j%lapSize];
   if(!done&&motion){
    const [dx,dy,speed]=motion,phase=time*speed+j;
    const axis=dx&&dy?Math.atan2(-dy*sin(phase),dx*cos(phase)):dx?0:PI/2;
    draw(motionArrows,mul(base,mat(0,0,0,0,0,axis)))
   }
   if(!done&&g.kind==='item'&&z-p.z>3)draw(capsule,mul(base,mat(0,.22*sin(clock*3),0,0,.42*sin(clock*2),.21*sin(clock*2.44),clamp((z-p.z-3)/11,.015,1))));
   if(j===ringIndex&&g.kind===near.kind){
    hint=[base[12]*fy/ratio/-base[14],base[13]*fy/base[14]-.102]
   }
  }
 }
 for(let other of crew){
  if(other===focus)continue;const f=display(other);
  let dz=f.z-p.z;
  if(dz<-.87||dz>177||f.z>=finish)continue;
  if(dz<2&&Math.hypot(f.x-p.x,f.y-p.y)<2.25)continue;
  if((network||game.teams)&&dz<80){
   const q=mul(frame(f.z),mat(f.x,f.y+3.45,0));
   if(q[14]<-2)tags.push({text:safeName(f.name),team:f.team,x:W/2-H/2*fy*q[12]/q[14],y:H/2*(.898+fy*q[13]/q[14])})
  }
  draw(rivalMesh(f.id),mul(frame(f.z),mat(f.x,f.y,0,.055+(f.dy||0)*.017,PI-(f.dx||0)*.02,-(f.dx||0)*.035+(f.slow?sin(clock*15)*.54:0),.73)))
 }
 plane(p.id,mat(0,-height+.066*sin(clock*3.4),-cam,.089+p.dy*.0175,PI-p.dx*.015,-p.dx*.033-bank*1.92+(p.impact?.32*p.impact*sin(clock*26):p.slow&&p.weather==='wake'?.39*sin(clock*16):0),.81),clock,false,boosting);
 drawItems(frame,p)
}
function effects(dt){
 fx.clearRect(0,0,W,H);
 if(state!=='race')return;
 weatherFx();
 fx.save();fx.textAlign='center';fx.textBaseline='middle';
 fx.font='bold '+clamp(H*.019,12,17)+'px sans-serif';
 for(let tag of tags){
  if(tag.y<H*.14||tag.y>H*.84)continue;
  const w=fx.measureText(tag.text).width+16;
  fx.fillStyle=tag.team===0?'#126ddadb':tag.team===1?'#db3454df':'#112d61df';
  fx.beginPath();fx.roundRect(tag.x-w/2,tag.y-11,w,22,11);fx.fill();
  fx.fillStyle='white';fx.fillText(tag.text,tag.x,tag.y+.5)
 }
 fx.restore();
 if(mapId===1||mapId===2){
  fx.fillStyle=mapId===1?'#ffcee3e0':'#ffffffbc';
  for(let j=0;j<55;j++){
   let x=(j*.618+.047*clock+.09*sin(j+clock*.8))%1,y=(j*.438+clock*(.13+.038*cos(j)))%1;
   fx.beginPath();fx.ellipse(x*W,y*H,mapId===1?5:2,2,clock*2+j,0,T);fx.fill()
  }
 }
 let [px,py]=hint||[0,0];
 if(abs(px)>.92||abs(py)>.92){
  fx.save();fx.translate(W/2*(1+clamp(px,-.84,.84)),H/2*(1+clamp(py,-.77,.77)));fx.rotate(Math.atan2(py,px*ratio));
  fx.fillStyle='#ffda2b';fx.strokeStyle='#103367';fx.lineWidth=3;fx.lineJoin='round';
  fx.beginPath();fx.moveTo(19,0);fx.lineTo(-11,-14);fx.lineTo(-6,0);fx.lineTo(-11,14);fx.closePath();fx.fill();fx.stroke();fx.restore()
 }

 if(boostFlash>0||boosting){
 let g=fx.createRadialGradient(W/2,H/2,0,W/2,H/2,.63*Math.max(W,H));
 g.addColorStop(.45,'#ffffff00');g.addColorStop(1,boosting?'#2bcfffaa':'rgba(255,224,58,'+boostFlash+')');fx.fillStyle=g;fx.fillRect(0,0,W,H)
 }
 for(let j=0;j<(boosting?58:16);j++){
  let f=(clock*(boosting?1.82:.69)+j*.618)%1,a=j*2.4,x=cos(a)*W*.73,y=sin(a)*H*.78;
  let d=.38+f*.49;
  fx.beginPath();fx.moveTo(W/2+x*d,H/2+y*d);fx.lineTo(W/2+x*(d+.034+f*.11),H/2+y*(d+.034+f*.11));fx.strokeStyle=boosting?'#ffffff9f':'#ffffff53';fx.lineWidth=boosting?2.9:1.5;fx.stroke()
 }
 for(let b of particles){
  b.life-=dt;b.d+=dt*.82;fx.fillStyle='#ffe559';fx.save();fx.translate(W/2+cos(b.a)*W*b.d,H*.63+sin(b.a)*H*b.d);fx.rotate(b.a+clock*6);fx.fillRect(-b.r/2,-b.r,b.r,b.r*2);fx.restore()
 }
 particles=particles.filter(b=>b.life>0);
}
function update(time){
 let dt=clamp((time-lastFrame)/1000,0,.12);lastFrame=time;
 if((state==='finish'||state==='pause')&&update.frozen===state&&update.width===W&&update.height===H){
  requestAnimationFrame(update);return
 }
 update.width=W;update.height=H;update.frozen=state;
 if(state!=='pause'&&state!=='finish')clock+=dt;
 const elapsed=dt*(state==='watch'&&!network?fast:1);
 if(active()){
  if(network){
   tick(dt);
   smoothFlight(network,dt)
  }else{
   let n=Math.max(1,Math.ceil(elapsed*90));for(let i=0;i<n;i++)tick(elapsed/n)
  }
 }
 turn*=Math.exp(-dt*6);
 if(isHome())lobby(clock,id,turn);
 else {raceView();if(state==='ready'||state==='race')hud()}
 effects(dt);audioFrame();requestAnimationFrame(update)
}
$('mapNext').onclick=$('courseName').onclick=()=>chooseMap(1);
$('mapPrev').onclick=()=>chooseMap(-1);
$('item').onclick=useItem;
$('start').onclick=startRace;
document.querySelector('#selector .prev').onclick=()=>choose(-1);
document.querySelector('#selector .next').onclick=()=>choose(1);
$('audio').onclick=()=>{
 initSound();sound=!sound;$('speaker').setAttribute('href',sound?'#vol':'#mute');$('audio').setAttribute('aria-label',sound?'소리 끄기':'소리 켜기');beep(465,.14,864)
};
$('readBook').onclick=()=>{state='book';bookPage(false);$('heading').textContent='하늘 아이템 도감';$('ok').textContent='확인';layout()};
$('help').onclick=()=>{state='help';$('heading').textContent='조작법';$('ok').textContent='확인';layout()};
$('fullScreen').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('fullScreen').hidden=true}
};
$('pause').onclick=pause;$('ok').onclick=accept;$('back').onclick=home;
addEventListener('keydown',e=>{
 if($('roster').open)return;
 let code=e.code;
 if(state==='guest'){
  if(code==='Escape'&&!e.isComposing&&!composing)leaveGuest();
  return
 }
 if(state==='room'){
  if(code==='Escape')home();
  return
 }
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Escape'].includes(code))e.preventDefault();
 if(e.repeat)return;
 if(code==='Escape'){if(state==='pause'||state==='help'||state==='book')accept();else pause();return}
 if(code==='Enter'||(code==='Space'&&state!=='race'&&state!=='ready')){
  if(code==='Enter'&&document.activeElement.tagName==='BUTTON'&&document.activeElement!==$('item')&&document.activeElement!==$('boost')&&document.activeElement.matches(':focus-visible')&&!document.activeElement.closest('[hidden]'))document.activeElement.click();
  else if(state==='menu')startRace();else if(state==='pause'||state==='help'||state==='finish'||state==='book')accept();return
 }
 if(state==='menu'){
  if(code==='ArrowUp'||code==='KeyW')chooseMap(-1);
  if(code==='ArrowDown'||code==='KeyS')chooseMap(1);
  if(code==='ArrowRight'||code==='KeyD')choose(1);
  if(code==='ArrowLeft'||code==='KeyA')choose(-1)
 }else if(code==='KeyE'||code==='ShiftLeft'||code==='ShiftRight')useItem();else keys[code]=true
});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{clearInputs();if(!network)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!network)pause()});
document.addEventListener('pointerdown',()=>initSound(),{once:true});
const joystick=$('stick'),boost=$('boost');
function steer(e){
 if(e.pointerId!==stickId)return;
 let b=joystick.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2;
 let r=.32*b.width,l=Math.max(r,Math.hypot(x,y));
 stickX=x/l;stickY=-y/l;joystick.firstElementChild.style.transform='translate('+stickX*r+'px,'+(-stickY*r)+'px)'
}
joystick.onpointerdown=e=>{stickId=e.pointerId;joystick.setPointerCapture(stickId);steer(e)};
joystick.onpointermove=steer;
joystick.onlostpointercapture=e=>{if(e.pointerId===stickId){stickX=stickY=0;stickId=undefined;joystick.firstElementChild.style.transform=''}};
boost.onpointerdown=e=>{holding=true;boost.setPointerCapture(e.pointerId)};
boost.onlostpointercapture=()=>holding=false;
// Clear the session even when a browser parks this page in its back/forward cache.
addEventListener('pagehide',()=>{
 if($('roster').open)$('roster').close();
 home();id=0;choose(0);guestName='';best=0;bestByMap.clear();composing=false;
 $('aliasLabel').textContent='';$('editAlias').setAttribute('aria-label','닉네임 변경');
 state='guest';$('nickname').value='';$('cancelAlias').hidden=true;layout()
});
addEventListener('pageshow',e=>{
 if(e.persisted){state='menu';editGuest()}
 else if(state==='guest'&&!guestName){$('nickname').value='';updateAliasHint()}
});
buildGuide();resize();chooseMap(0);choose(0);editGuest();requestAnimationFrame(update);
