'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Race=require('../dist/engine.js');
const {createLobby}=require('../server/rooms');
const {handler}=require('../server/index');
const {Readable}=require('node:stream');
function seed(s){return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}
const people=['Sky','Air','Bird','Cloud'].map((name,i)=>({name,id:i%3}));
function fresh(teams=false){
 const g=Race.create({slots:people,teams,random:seed(12)});
 g.state.countdown=0;g.state.crew.forEach((p,i)=>{p.z=35-6*i;p.rank=i+1});
 return g
}
test('10 items, 400000 draws and exact probability bands',()=>{
 const random=seed(125);
 assert.equal(Race.weatherItems.length,10);
 for(let p=1;p<=4;p++){
  let counts={},hist={};
  for(let j=0;j<100;j++){let id=Race.rollWeather(p,(j+.5)/100);counts[id]=(counts[id]||0)+1}
  for(let j=0;j<100000;j++){let id=Race.rollWeather(p,random());hist[id]=(hist[id]||0)+1}
  for(const a of Race.weatherItems){
   assert.equal(counts[a.id]||0,a.odds[p-1]);assert(Math.abs((hist[a.id]||0)/1000-a.odds[p-1])<.55)
  }
 }
});
test('all effects and teammate exclusion',()=>{
 for(const k of ['wake','rain','eclipse','frost','lift','mini']){
  let g=fresh(true),c=g.state.crew,i=['rain','lift'].includes(k)?3:0,p=c[i];
  p.item=k;g.fire(p);
  let targets=c.filter(a=>a.warning);assert(targets.length);assert(targets.every(a=>a.team!==p.team));
  for(let a of targets){g.resolve(a);assert.equal(a.weather,k);if(k==='mini')assert.equal(Race.ringScale(a),.65)}
 }
 let g=fresh(),c=g.state.crew;c[3].item='rain';g.fire(c[3]);assert(c[2].warning);assert(!c[0].warning);
 c[2].item='mirror';g.fire(c[2]);assert(c[3].warning.reflected);assert(!c[2].warning);
 c[3].item='feather';g.fire(c[3]);assert(!c[3].warning);assert.equal(c[3].energy,85);
 c[1].item='sun';g.fire(c[1]);assert.equal(c[1].energy,100);assert(c[1].burst>0);
 c[0].item='comet';g.fire(c[0]);g.tick(1/60);assert(c[0].energy>50);
});
test('gates award accuracy, streak, tactics cap and shrink correctly',()=>{
 let g=fresh(),p=g.state.crew[0];
 for(let i=1;i<=4;i++){[p.x,p.y]=Race.path(0).gateAt(i);g.cross(p)}
 p.actions=20;assert.deepEqual(Race.points(p),{arrival:0,rings:40,precision:12,streak:10,tactics:60,total:122});
 p.mini=4;[p.x,p.y]=Race.path(0).gateAt(5);p.x+=4;g.cross(p);assert.equal(p.combo,0);assert.equal(p.hits,4)
});
test('all courses, branches, team and solo, wait for last finisher',()=>{
 for(let map=0;map<4;map++)for(let side=0;side<2;side++){
  const g=Race.create({map,teams:!!side,slots:[people[0]],random:seed(map+16)}),p=g.state.crew[0],path=Race.path(map);
  let watching=false,fire=0;
  for(let i=0;i<7000&&!g.state.results;i++){
   let [x,y]=path.gateAt(p.next,side);
   g.tick(1/60,[{x:(x-p.x-p.dx*.108)*.7,y:(y-p.y-p.dy*.108)*.7,boost:true,fire:p.item?++fire:fire}]);
   if(g.state.done>0&&g.state.done<4){watching=true;assert.equal(g.state.results,null)}
  }
  assert(watching);assert.equal(g.state.done,4);
  assert(g.state.crew.every(a=>a.next===49&&a.time>0));
  assert.deepEqual(g.state.results.rows.map(a=>a.place).sort(),[1,2,3,4]);
  const result=g.state.results;
  if(side)assert.equal(result.scores[0],result.rows.filter(a=>!a.team).reduce((s,a)=>s+a.total,0))
 }
});
test('a later arrival wins on points and a tie favors more gates',()=>{
 const a=Array.from({length:4},(_,i)=>({slot:i,place:i+1,team:i%2,hits:[10,20,48,0][i],center:0,chains:0,actions:0}));
 let p=Race.podium(a,false);assert.deepEqual(p.rows.map(r=>r.slot),[2,1,0,3]);a[3].place=0;assert.equal(Race.podium(a,false),null)
});
test('room capacity, identity, four independent seats, shared finish, cleanup',()=>{
 let t=0,l=createLobby(()=>t),a=l.dispatch({op:'create',teams:true,map:2,...people[0]}),code=a.code;
 const seats=[a,...people.slice(1).map(p=>l.dispatch({op:'join',code,...p}))];
 assert.throws(()=>l.dispatch({op:'join',code}));
 assert.throws(()=>l.dispatch({op:'sync',code,token:'bad'}));
 assert.throws(()=>l.dispatch({op:'start',code,token:seats[1].token}));
 l.dispatch({op:'start',code,token:a.token});
 assert.throws(()=>l.dispatch({op:'join',code}));
 let last;
 for(t=0;t<95000;t+=100){
  for(let j=0;j<4;j++){
   if(j===3&&t>12000)continue;
   last=l.dispatch({op:'sync',code,token:seats[j].token,seq:t+1,x:j-1,y:0,boost:j<2,fire:t,place:1,total:99999999});
   assert(!JSON.stringify(last).includes(seats[(j+1)%4].token));
  }
  if(last.game.results)break
 }
 assert.equal(last.game.done,4);assert(last.game.results.rows.every(a=>a.total<=1304));
 for(let s of seats)assert.deepEqual(l.dispatch({op:'sync',code,token:s.token}).game.results,last.game.results);
 t+=150000;l.advance();assert.equal(l.rooms.size,0)
});
test('HTTP entry, static game, two humans plus bots, host migration',async()=>{
 let time=0,l=createLobby(()=>time),app=handler(l);
 async function post(payload,url='/api'){
  const req=Readable.from([Buffer.from(JSON.stringify(payload))]);req.url=url;req.method=url==='/api'?'POST':'GET';
  const out={setHeader(){},writeHead(s){this.status=s},end(b){this.body=b}};
  await app(req,out);return out
 }
 assert.equal((await post({},'/')).status,200);
 assert.equal((await post({},'/../server/index.js')).status,404);
 const create=JSON.parse((await post({op:'create'})).body);
 const code=create.code;
 const b=JSON.parse((await post({op:'join',code})).body);
 await post({op:'leave',code,token:create.token});
 let c=JSON.parse((await post({op:'join',code})).body);
 let res=JSON.parse((await post({op:'start',code,token:b.token})).body);
 assert.equal(res.me,0);assert.equal(res.game.crew.filter(a=>a.bot).length,2);
 time+=97000;l.advance();assert.equal(l.dispatch({op:'sync',code,token:c.token}).game.done,4);
});
