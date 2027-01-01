const vm=require('node:vm'),fs=require('node:fs'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync('build/CloudDash.html','utf8');
function runtime(){
 let gl=new Proxy({},{get:()=>()=>gl}),els={},el=()=>({dataset:{},setAttribute(){},getContext:()=>gl,style:{},focus(){},classList:{toggle(){}},children:[],firstElementChild:{style:{}}});
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(a=>a[1]);assert.equal(new Set(ids).size,ids.length);
 const document={getElementById:id=>{assert(ids.includes(id),id);return els[id]??=el()},querySelector:el,addEventListener(){}};
 const ctx=vm.createContext({document,console,assert,window:{},addEventListener(){},requestAnimationFrame(){},performance,innerWidth:1366,innerHeight:768,devicePixelRatio:1,localStorage:{getItem(){return null},setItem(){}}});
 for(const [,source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(source,ctx);
 return ctx
}
test('standalone browser scripts render the lobby, spectator view, results and restart',()=>{
 vm.runInContext(`
 update(100);$('readBook').onclick();bookPage(true);accept();
 mode(true);startRace();update(200);
 for(let j=0;j<320;j++)tick(.01);
 assert.equal(state,'race');pause();accept();let saw=false;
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
module.exports={runtime};

test('key events without a code fall back to the key or keyCode',()=>{
 vm.runInContext(`
 assert.equal(keyOf({code:'KeyE',key:'ㄷ',keyCode:229}),'KeyE');
 assert.equal(keyOf({code:'',key:'ㄷ',keyCode:229}),'KeyE');
 assert.equal(keyOf({code:'',key:'E',keyCode:69}),'KeyE');
 assert.equal(keyOf({code:'',key:'Unidentified',keyCode:69}),'KeyE');
 assert.equal(keyOf({code:'',key:'Shift',keyCode:16}),'ShiftLeft');
 assert.equal(keyOf({code:'',key:' ',keyCode:32}),'Space');
 assert.equal(keyOf({code:'',key:'ArrowUp',keyCode:38}),'ArrowUp');
 assert.equal(keyOf({code:'ShiftRight',key:'Shift',keyCode:16}),'ShiftRight');
 assert.equal(keyOf({code:'',key:'Process',keyCode:229}),'Process');
 `,runtime())
});

test('two front ends using the in-process API can choose one team and receive matching results',async()=>{
 const {createLobby}=require('../server/rooms'),{handler}=require('../server/index'),{Readable}=require('node:stream');
 let now=0;const lobby=createLobby(()=>now),api=handler(lobby);
 async function fetch(url,init){
  const request=Readable.from([Buffer.from(init.body)]);request.url='/api';request.method='POST';
  const res={setHeader(){},writeHead(status){this.ok=status===200},end(bytes){this.json=async()=>JSON.parse(bytes)}};
  await api(request,res);return res
 }
 const sims=[runtime(),runtime()];
 async function run(i,source){return vm.runInContext(source,sims[i])}
 for(const ctx of sims){
  Object.assign(ctx,{fetch,AbortController,URL,location:{protocol:'http:',origin:'http://game.test'},setTimeout:()=>0,clearTimeout:()=>{}});
  vm.runInContext("mode(true);$('multi').click=()=> $('multi').onclick();$('multi').click();$('invite').value='';$('nickname').value='비행사';",ctx)
 }
 await run(0,"enterRoom('create')");
 const code=await run(0,'network.code');
 sims[1].inviteCode=code;
 await run(1,"$('invite').value=inviteCode;enterRoom('join')");
 await run(1,"$('switchTeam').onclick();syncRoom(network)");
 await run(0,"$('launch').onclick();syncRoom(network)");
 // A second team switch crosses the host's start request in flight.
 await run(1,"$('switchTeam').onclick();syncRoom(network)");
 for(let i of [0,1]){
  assert.equal(await run(i,'state'),'ready');
  assert.equal(await run(i,'player.team'),0);
  assert.equal(await run(i,'crew[3].team'),1);
  assert.equal(await run(i,'crew[2].team'),1)
 }
 for(now=100;now<=83000;now+=100){
  for(let i of [0,1]){
   await run(i,'syncRoom(network)');
   if(now%1000===0)await run(i,'update(performance.now())');
   if(now===100)assert.equal(await run(i,'state'),'ready');
   if(now<=3000&&now%1000===0){
    assert.equal(await run(i,"$('count').textContent"),['3','2','1','GO!'][now/1000])
   }
   if(now===4000){
    assert.equal(await run(i,'state'),'race');
    assert.ok(Math.abs(await run(i,'raceTime')-1)<1e-9)
   }
  }
  if(await run(1,'state')==='finish')break
 }
 assert.equal(await run(0,'state'),'finish');assert.equal(await run(1,'state'),'finish');
 assert.equal(await run(0,'JSON.stringify(game.results)'),await run(1,'JSON.stringify(game.results)'));
});

