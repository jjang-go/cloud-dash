const vm=require('node:vm'),fs=require('node:fs'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync('build/CloudDash.html','utf8');
function runtime(){
 let gl=new Proxy({},{get:()=>()=>gl}),els={},el=()=>({dataset:{},append(child){this.children.push(child)},showModal(){this.open=true},close(){this.open=false},setAttribute(k,v){this[k]=v},getContext:()=>gl,style:{},focus(){},classList:{toggle(){}},children:[],firstElementChild:{style:{}}});
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(a=>a[1]);assert.equal(new Set(ids).size,ids.length);
 const document={createElement:el,getElementById:id=>{assert(ids.includes(id),id);return els[id]??=el()},querySelector:el,addEventListener(){}};
 const events={};
 const ctx=vm.createContext({document,console,assert,window:{},events,addEventListener(key,f){events[key]=f},requestAnimationFrame(){},performance,innerWidth:1366,innerHeight:768,devicePixelRatio:1});
 for(const [,source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(source,ctx);
 return ctx
}
test('standalone browser scripts render the lobby, spectator view, results and restart',()=>{
 vm.runInContext(`
 $('nickname').value='비행사';$('guestForm').onsubmit({preventDefault(){}});
 update(100);$('readBook').onclick();bookPage(true);accept();
 mode(true);startRace();update(200);
 for(let j=0;j<320;j++)tick(.01);
 assert.equal(state,'race');assert.equal(player.name,'비행사');pause();accept();let saw=false;
 for(let j=0;j<9000&&state!=='finish';j++){
  let [x,y]=course.gateAt(player.next,1);stickX=(x-player.x-player.dx*.1)*.6;stickY=(y-player.y-player.dy*.1)*.6;
  holding=true;if(player.item)useItem();tick(.01);
  if(j%60===0){raceView();if(!watching)hud();effects(.01)}
  if(watching&&state==='watch'&&!saw){saw=true;pause();accept();$('rate').onclick()}
 }
 assert.equal(state,'finish');assert.equal(game.done,4);assert($('result').innerHTML.includes('총점'));assert.equal(game.teams,true);
 accept();assert.equal(state,'ready');assert.equal(game.elapsed,0);home();assert.equal(state,'menu');
 `,runtime())
});
function online(origin,configured){
 const ctx=runtime(),sockets=[],timeouts=new Map(),intervals=new Map();
 let timer=0;
 class Socket{
  constructor(url){this.url=url;this.sent=[];this.bufferedAmount=0;sockets.push(this)}
  open(){this.readyState=1;this.onopen()}
  send(msg){this.sent.push(JSON.parse(msg))}
  receive(data){this.onmessage({data:JSON.stringify(data)})}
  close(){this.readyState=3;this.onclose()}
 }
 Object.assign(ctx,{URL,location:{origin,protocol:origin.split(':')[0]+':'},WebSocket:Socket,
  setTimeout:(f,ms)=>{timeouts.set(++timer,{f,ms});return timer},clearTimeout:t=>timeouts.delete(t),
  setInterval:(f,ms)=>{intervals.set(++timer,{f,ms});return timer},clearInterval:t=>intervals.delete(t)});
 ctx.window.CLOUD_SERVER=configured;
 const run=s=>vm.runInContext(s,ctx);
 run("$('nickname').value='비행사';$('guestForm').onsubmit({preventDefault(){}});$('invite').value='';$('multi').onclick()");
 return {run,sockets,timeouts,intervals}
}
test('no address entry, automatic endpoint for web, app and offline builds',()=>{
 assert.doesNotMatch(html,/id="endpoint"|서버 주소|게임 서버를 실행/);
 for(const [origin,configured,expected] of [
  ['https://game.test',undefined,'wss://game.test/ws'],
  ['http://localhost:8080',undefined,'ws://localhost:8080/ws'],
  ['null','https://app.test','wss://app.test/ws'],
  ['https://game.test','http://insecure.test',''],
  ['null',undefined,'']
 ]){
  const {run}=online(origin,configured);
  assert.equal(run('gameSocketURL()'),expected);
  assert.equal(run("$('joinForm').hidden"),!expected)
 }
});
test('websocket stream, input, stale frames, reconnect and authoritative finish',()=>{
 const {run,sockets,timeouts,intervals}=online('https://game.test');
 const Race=require('../dist/engine');
 const seats=[{key:5,id:0,team:0,name:'Sky'},{key:6,id:1,team:1,name:'Air'}];
 const sim=Race.create({map:2,teams:true,slots:seats});
 const state=tick=>({map:2,teams:true,seats,game:{...sim.state,tick},ack:[0,0,0,0]});
 const welcome={op:'welcome',code:'ABCDEF',key:6,token:'secret'};
 run("$('invite').value='bad';$('join').onclick()");assert.equal(sockets.length,0);
 run("$('invite').value='abcdef';$('join').onclick()");
 const a=sockets[0];a.open();
 assert.equal(a.url,'wss://game.test/ws');assert.equal(a.sent[0].code,'ABCDEF');assert.equal(a.sent[0].name,'비행사');
 a.receive(welcome);a.receive({seats,map:2,teams:true});
 assert.equal(run("$('launch').hidden"),true);
 run("$('switchTeam').onclick()");assert.equal(a.sent.at(-1).op,'team');
 a.receive(state(0));assert.equal(run('state'),'ready');
 for(let i=0;i<240;i++)sim.tick(1/60);
 a.receive(state(240));run("keys.ArrowRight=true;update(100)");
 assert.equal(run('state'),'race');assert.equal(run('seat'),1);
 assert.ok(run('player.display.every(Number.isFinite)'));
 const send=[...intervals.values()].find(t=>t.ms<40);
 send.f();assert.equal(a.sent.at(-1).x,1);
 const count=a.sent.length;a.bufferedAmount=8192;send.f();assert.equal(a.sent.length,count);
 a.receive({...state(60),game:{tick:60}});assert.equal(run('game.tick'),240);
 a.close();assert.equal(intervals.size,0);
 const retry=[...timeouts.values()].find(t=>t.ms===250);retry.f();
 const b=sockets[1];b.open();assert.deepEqual(b.sent[0],{op:'resume',code:'ABCDEF',token:'secret'});
 b.receive(welcome);
 for(let i=0;i<6000&&!sim.state.results;i++)sim.tick(1/60);
 b.receive(state(6000));assert.equal(run('state'),'finish');
 assert.equal(run('JSON.stringify(game.results)'),JSON.stringify(sim.state.results));
 assert.equal(intervals.size,0);run('accept()');assert.equal(run('state'),'menu');assert.equal(run('guestName'),'비행사');assert.equal(run('crew.length'),0)
});
test('recovery deadline cleans up timers even if the peer never closes',()=>{
 const {run,sockets,timeouts,intervals}=online('https://game.test');
 run("$('create').onclick()");const a=sockets[0];a.open();
 a.receive({op:'welcome',code:'ABCDEF',key:1,token:'test'});
 a.close=()=>{};run("network.last=-7000");
 ;[...intervals.values()].find(t=>t.ms===2000).f();
 assert.equal(intervals.size,0);
 const expiry=[...timeouts.values()].find(t=>t.ms===15000);
 expiry.f();
 assert.equal(run('network'),null);
 assert.equal(run('state'),'room');
 assert.match(run("$('roomError').textContent"),/연결/);
 assert.equal(timeouts.size,0)
});
test('guest gate handles Korean IME, validation, alias editing and page restoration',()=>{
 assert.doesNotMatch(html,/localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|type="password"/i);
 assert.equal([...html.matchAll(/id="nickname"/g)].length,1);
 vm.runInContext(`
 const submit=value=>{$('nickname').value=value;$('guestForm').onsubmit({preventDefault(){}})};
 assert.equal(state,'guest');assert.equal($('guestForm').hidden,false);
 events.keydown({code:'Enter'});startRace();$('multi').onclick();
 assert.equal(state,'guest');assert.equal(network,null);assert.equal(game,undefined);
 for(const bad of ['','  ','abcdefgh9','<a>','a@b.c','사용자!']){
  submit(bad);assert.equal(state,'guest');assert.equal($('aliasError').hidden,false)
 }
 $('nickname').oncompositionstart();submit('가');assert.equal(state,'guest');
 $('nickname').oncompositionend();submit('  구름_7 ');assert.equal(guestName,'구름_7');assert.equal(state,'menu');
 assert.equal($('aliasLabel').textContent,guestName);assert.equal($('nickname').value,'');
 bestByMap.set(1,56);$('editAlias').onclick();$('cancelAlias').onclick();assert.equal(guestName,'구름_7');
 $('editAlias').onclick();submit('Blue');assert.equal(bestByMap.size,0);
 startRace();assert.equal(player.name,'Blue');
 events.pagehide();events.pageshow({persisted:true});assert.equal(state,'guest');
 assert.equal(guestName,'');assert.equal($('nickname').value,'');assert.equal($('aliasLabel').textContent,'');
 assert.equal(crew.length,0);assert.equal(focus,null);
 `,runtime())
});
test('navigating away releases the room and clears the reconnect token',()=>{
 const {run,sockets,intervals,timeouts}=online('https://game.test');
 run("$('invite').value='abcdef';$('create').onclick()");const a=sockets[0];a.open();
 assert.equal(a.sent[0].code,'');
 assert.equal(a.sent[0].name,'비행사');
 a.receive({op:'welcome',code:'ABCDEF',key:1,token:'test'});
 run("const oldSession=network;events.pagehide()");
 assert.equal(a.sent.at(-1).op,'leave');assert.equal(run('oldSession.token'),null);
 assert.equal(run('network'),null);assert.equal(run('guestName'),'');
 assert.equal(intervals.size,0);assert.equal(timeouts.size,0)
});

test('ten unique pilots, portraits, arrow wrap, local and online seats',()=>{
 const {run,sockets}=online('https://game.test');
 run(`
 home();
 const specs=CloudRace.pilots;
 assert.equal(specs.length,10);
 for(const key of ['kind','species','name','plane'])assert.equal(new Set(specs.map(p=>String(p[key]))).size,10);
 const arrow=code=>events.keydown({code,preventDefault(){}});
 arrow('ArrowLeft');assert.equal(id,9);arrow('ArrowRight');assert.equal(id,0);
 for(let i=0;i<10;i++){
  $('pilot').onclick();
  assert.equal($('roster').open,true);
  const list=$('pilotGrid').children;
  assert.equal(list.length,10);assert.equal(list[id]['aria-pressed'],'true');
  assert(list[i].children[0].width>0);
  const old=id;arrow('ArrowRight');assert.equal(id,old);
  list[i].onclick();assert.equal($('roster').open,false);
  assert.equal(id,i);assert.equal($('name').textContent,names[i]);
  lobby(1,id,0);startRace();assert.equal(player.id,i);assert.equal(player.name,'비행사');
  crew.forEach((r,k)=>assert.equal(r.id,(i+k)%10));
  assert.ok(pilotMesh(i).count>0&&rivalMesh(i).count>0);raceView();home()
 }
 $('multi').onclick();$('create').onclick()
 `);
 sockets[0].open();assert.equal(sockets[0].sent[0].id,9)
});

test('course stays closed and renders both laps with motion and obstacles',()=>{
 vm.runInContext(`
 $('nickname').value='구름';$('guestForm').onsubmit({preventDefault(){}});
 for(let i=0;i<4;i++){
  setCourse(i);startRace();game.elapsed=8;game.countdown=0;
  assert(Math.hypot(...spine.at(-1))<1e-6);
  for(const lap of [0,24])for(const [n] of route.bumpers){
   player.z=(lap+n+.13)*step;player.next=lap+n+1;raceView();hud();
   assert.match($('threat').textContent,/범퍼/);
   assert(hint.every(Number.isFinite))
  }
  home()
 }
 `,runtime())
});
