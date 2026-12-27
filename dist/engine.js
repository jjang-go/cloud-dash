'use strict';
const CloudRace=(()=>{
const {sin,cos,abs}=Math,T=Math.PI*2,PI=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Array positions are stable pilot IDs on the wire. Append new pilots at the end.
const pilots=[
 {name:'루루',species:'토끼',kind:'rabbit',fur:'fff9ee',scarf:'fa3445',plane:['ff3345','b61437','ffe055']},
 {name:'모카',species:'곰',kind:'bear',fur:'cc773b',scarf:'ffb11b',plane:['16bbba','097798','ffad35']},
 {name:'치즈',species:'고양이',kind:'cat',fur:'ffb44a',scarf:'ff6688',plane:['9761ff','5d35ad','ff88b1']},
 {name:'호두',species:'다람쥐',kind:'chipmunk',fur:'ca6838',scarf:'14dfd0',plane:['ff9326','e64820','48edec']},
 {name:'하늘',species:'펭귄',kind:'penguin',fur:'244486',scarf:'ff5572',plane:['408bff','2640a1','fd5e82']},
 {name:'로지',species:'여우',kind:'fox',fur:'ff642b',scarf:'6946cc',plane:['ff548f','b92364','ffce54']},
 {name:'콩이',species:'개구리',kind:'frog',fur:'80dc56',scarf:'ff8033',plane:['68cb32','14864a','fff055']},
 {name:'보리',species:'강아지',kind:'puppy',fur:'ffdf9d',scarf:'3983ff',plane:['ffcd1c','ec7924','4b8afa']},
 {name:'설이',species:'판다',kind:'panda',fur:'fffaf5',scarf:'ff4565',plane:['334472','152249','2eeace']},
 {name:'별이',species:'아기 용',kind:'dragon',fur:'47dcc5',scarf:'f458ab',plane:['50e5e3','1670bd','ef67ce']}
];
const names=pilots.map(p=>p.name);
// Two identical half-laps with opposite headings keep the track closed.
function canyonYaw(t){
 const gates=t*12/PI,half=Math.floor(gates/12),j=gates-half*12;
 const u=clamp((j-6)/4,0,1);
 return half*PI+(j<6?.32*sin(j*PI/3):PI*u-.275*sin(T*u))
}
// Motion is evaluated from race seconds, independent of screen refresh and local clocks.
// Moving rings use [horizontal amplitude, vertical amplitude, angular speed].
// Bumpers use [gate interval, center X, center Y, X travel, Y travel, angular speed].
const routes=[
 {name:'구름 풍차섬',desc:'넓은 커브와 좌우 이동 링',colors:['248df9','50cbff','97eaff','d8faff','a2dffd','75c8fc'],fog:[.72,.917,1],rail:'2bd9fc',step:45,
  moving:{4:[4,0,1.4],8:[0,4,1.3],13:[5,0,1.55],18:[4,0,1.5],22:[5,0,1.4]},
  bumpers:[[5,-6,1,7,0,1.55],[12,5,2,9,0,1.45],[19,6,1,0,6,1.6]],
  yaw:t=>t+.51*sin(2*t)-.21*sin(4*t),pitch:t=>.265*sin(3*t)-.09*sin(t),
  line:[[0,0],[0,0],[5,2],[10,5],[4,7],[-4,4],[-9,-2],[-5,-6],[1,-4],[0,0],[0,0],[0,0],[2,1],[10,5],[10,0],[2,-5],[-6,-6],[-10,0],[-4,6],[4,7],[9,1],[6,-5],[-3,-4],[-6,1]],fork:9},
 {name:'벚꽃 계곡',desc:'180° 헤어핀과 꽃잎 범퍼',colors:['8154c9','e790cf','ffbeaa','ffedbe','ffc2b5','dc8cb8'],fog:[1,.77,.78],rail:'ff658e',step:43,
  moving:{3:[4,0,1.65],7:[0,4,1.45],10:[5,0,1.7],14:[4,0,1.6],19:[0,4,1.75],22:[4,0,1.6]},
  bumpers:[[4,0,-3,0,7,1.6],[8,-6,0,9,0,1.6],[13,-4,1,7,0,1.8],[20,6,-3,0,7,1.85]],
  yaw:canyonYaw,pitch:t=>.20*sin(5*t)+.125*sin(t),
  line:[[0,0],[1,0],[-7,4],[-11,1],[-4,-5],[5,-4],[11,1],[3,6],[-6,3],[-10,-4],[-2,-6],[6,0],[8,6],[0,3],[-8,-1],[-4,-6],[0,0],[0,0],[0,0],[2,1],[10,-4],[3,-7],[-7,-3],[-9,4]],fork:16},
 {name:'오로라 빙하',desc:'급강하와 상하 이동 링',colors:['16185a','245299','447cd2','a2dfef','78aedf','6f65ba'],fog:[.37,.58,.85],rail:'4dffee',step:48,
  moving:{3:[0,3,1.6],5:[3,0,1.65],10:[0,5,1.5],11:[0,4,1.7],16:[0,4,1.8],18:[4,0,1.5],22:[0,5,1.6]},
  bumpers:[[3,7,3,0,7,1.55],[9,7,3,8,0,1.8],[12,-6,-1,0,8,1.7],[16,-3,3,0,8,1.65],[21,7,1,9,0,1.6]],
  yaw:t=>t-.43*sin(2*t)+.23*sin(4*t),pitch:t=>.44*sin(3*t)-.24*sin(5*t),
  line:[[0,0],[0,0],[6,6],[10,8],[4,2],[-5,-5],[-10,-8],[-3,-3],[5,4],[10,8],[6,1],[0,-6],[-4,0],[0,0],[0,0],[0,0],[0,2],[-7,8],[-10,4],[-3,-3],[5,-8],[10,-2],[6,6],[-3,6]],fork:13},
 {name:'캔디 왕국',desc:'두 갈림길과 회전 이동 링',colors:['6c54ef','9b99ff','7de7ff','fff4fa','ffc2e5','faa2da'],fog:[1,.76,.91],rail:'ff5ca9',step:44,
  moving:{2:[4,3,1.45],4:[4,0,1.7],9:[5,3,1.4],11:[4,3,1.55],13:[4,2,1.6],15:[4,3,1.4],17:[4,3,1.45],21:[4,3,1.4],23:[4,2,1.7]},
  bumpers:[[3,6,4,6,5,1.5],[9,-3,-3,8,5,1.4],[12,5,4,7,5,1.6],[15,-5,-2,7,5,1.7],[21,4,2,8,5,1.5]],
  yaw:t=>t+.39*sin(2*t)-.25*sin(6*t),pitch:t=>.30*sin(t)+.25*sin(5*t),
  line:[[0,0],[0,0],[-5,5],[3,7],[9,2],[2,-2],[0,0],[0,0],[0,0],[1,-1],[-7,-7],[-8,0],[1,7],[10,2],[4,-5],[-4,-6],[-7,0],[0,3],[0,0],[0,0],[0,0],[0,1],[8,6],[6,-2]],fork:6,fork2:18}
];
const lapSize=24;
const weatherItems=[
 {id:'feather',name:'순풍 깃털',role:'방어',odds:[24,17,8,3],tip:'방해를 충전으로',desc:'5초 안에 받는 방해 한 번을 부스터 35로 바꿔요. 이미 받은 방해에도 쓸 수 있어요.'},
 {id:'mirror',name:'거울 구름',role:'방어',odds:[20,15,6,3],tip:'다음 방해 반사',desc:'4초 안에 오는 방해 한 번을 보낸 기체에 돌려줘요. 경고 중에도 쓸 수 있어요.'},
 {id:'wake',name:'꼬리 난류',role:'후방',odds:[18,13,5,0],tip:'뒤쪽 전원에 난류',desc:'뒤에 있는 모든 기체를 흔들어 1.6초간 감속시켜요. 경고가 뜨면 위나 아래로 피하세요.'},
 {id:'frost',name:'서리 꼬리',role:'후방',odds:[18,12,5,0],tip:'바로 뒤 날개 결빙',desc:'바로 뒤 기체의 날개에 서리가 껴요. 3초간 방향 전환 속도가 35% 줄어요.'},
 {id:'sun',name:'햇살 충전',role:'충전',odds:[3,8,17,22],tip:'부스터 70 충전',desc:'부스터를 70 채워요. 게이지를 넘는 양은 즉시 가속에 써요.'},
 {id:'comet',name:'별빛 항로',role:'충전',odds:[3,7,15,20],tip:'링 안내와 연속 충전',desc:'4초간 초당 12씩 충전하고 가까운 링 쪽으로 이끌어요. 직접 조종하면 그 방향을 따라요.'},
 {id:'rain',name:'소나기 구름',role:'전방',odds:[0,10,17,18],tip:'바로 앞 기체에 비',desc:'바로 앞 기체의 날개를 적셔 2초간 감속시켜요. 경고가 뜨면 좌우로 피하세요.'},
 {id:'lift',name:'용오름',role:'전방',odds:[0,8,15,18],tip:'앞쪽 전원 상승',desc:'앞에 있는 모든 기체를 1.6초간 위로 밀어요. 하강 키로 기체를 낮추세요.'},
 {id:'eclipse',name:'꼬마 일식',role:'전체',odds:[7,5,6,8],tip:'나만 부스터 사용',desc:'나를 제외한 모든 기체의 부스터를 2.6초간 멈춰요. 충전량은 그대로 남아요.'},
 {id:'mini',name:'미니 은하',role:'전체',odds:[7,5,6,8],tip:'상대 링 축소',desc:'나를 제외한 모든 기체의 링이 4초간 35% 작아져요. 링 중심을 노리세요.'}
];
function rollWeather(position,random=Math.random()){
 let n=random*100;
 for(let a of weatherItems){n-=a.odds[position-1];if(n<0)return a.id}
 return 'eclipse'
}

const itemInfo=Object.fromEntries(weatherItems.map(i=>[i.id,i]));
function path(mapId){
 const route=routes[mapId],step=route.step,finish=step*48;
 function choices(i,time=0){
 let j=(i+lapSize)%lapSize,delta=j-(route.fork2&&j>=route.fork2?route.fork2:route.fork),flip=i>lapSize?-1:1;
 if(delta>=0&&delta<3){
  let x=[7,12,7][delta],y=[3,6,3][delta];if(route.fork2&&j>=route.fork2)flip*=-1;
  return [{x:-x*flip,y:y,kind:'item'},{x:x*flip,y:-y,kind:'turbo'}]
 }
 let [x,y]=route.line[j],kind=j%3===1?'item':'normal';
 if(j===0)kind='normal';
 const motion=route.moving[j];
 if(motion){
  const [dx,dy,speed]=motion,phase=time*speed+i;
  x+=dx*sin(phase);y+=dy*cos(phase)
 }
 return [{x:x*flip,y:y*(flip===1?1:-.89),kind}]
}
function selectGate(i,lane,time){
 const list=choices(i,time);return list[lane]||list[0]
}
function gateAt(i,lane=0,time=0){const a=selectGate(i,lane,time);return [a.x,a.y]}
function nearestGate(p,i,time=0){
 const list=choices(i,time);let best=Infinity,g;
 for(let a of list){let d=Math.hypot(a.x-p.x,a.y-p.y);if(d<best){best=d;g=a}}
 return {...g,d:best}
}
function courseAt(z,lane=0,time=0){
 let i=Math.floor(z/step),a=selectGate(i,lane,time),b=selectGate(i+1,lane,time),t=(1-cos(PI*(z/step-i)))/2;
 return [a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t]
}

 function bumper(i,time){
  const spec=route.bumpers.find(b=>b[0]===i%lapSize);
  if(!spec||i<0||i>=48)return null;
  const [,x,y,dx,dy,speed]=spec,phase=time*speed+i,flip=i<lapSize?1:-1;
  return {x:flip*(x+dx*sin(phase)),y:flip*(y+dy*cos(phase)),z:(i+.5)*step}
 }
 return {route,step,finish,choices,nearestGate,courseAt,gateAt,bumper}
}
const ringScale=r=>r.mini?.65:1;
const escaped=(r,w)=>!!w.axis&&abs(r[w.axis]-w.origin)>=(w.kind==='rain'?5:4);
function points(r){
 const arrival=[0,500,400,320,250][r.place],rings=r.hits*10,precision=r.center*3,streak=r.chains*10,tactics=Math.min(6,r.actions)*10;
 return {arrival,rings,precision,streak,tactics,total:arrival+rings+precision+streak+tactics}
}
function podium(crew,teams){
 if(!crew.every(r=>r.place>0))return null;
 const rows=crew.map(r=>({slot:r.slot,place:r.place,time:r.time,hits:r.hits,team:r.team,...points(r)}))
 .sort((a,b)=>b.total-a.total||b.hits-a.hits||a.place-b.place);
 const scores=[0,0],rings=[0,0];
 if(teams)for(let a of rows){scores[a.team]+=a.total;rings[a.team]+=a.hits}
 const winner=teams?(scores[0]!==scores[1]?Number(scores[1]>scores[0]):rings[0]!==rings[1]?Number(rings[1]>rings[0]):rows.find(a=>a.place===1).team):null;
 return {rows,scores,winner}
}
function create({map=0,teams=false,slots=[],random=Math.random}={}){
 const {route,step,finish,bumper,nearestGate,courseAt}=path(map),lengthLap=finish/2;
 const assignments=[];
 for(let i=0;i<4;i++){
  const blue=assignments.filter(v=>v===0).length;
  const suggested=slots[i]?.team;
  assignments.push(!teams?-1:suggested===0||suggested===1?suggested:blue<=i-blue?0:1)
 }
 const crew=Array.from({length:4},(_,slot)=>{
  const seat=slots[slot],id=seat?.id??((slots[0]?.id||0)+slot)%names.length;
  return {slot,id,name:seat?.name||names[id],bot:!seat,team:assignments[slot],
   x:[-3,3,-8,8][slot],y:0,z:0,dx:0,dy:0,v:0,energy:50,boost:false,
   ward:0,mirror:0,comet:0,frost:0,lift:0,mini:0,slow:0,impact:0,safe:0,blackout:0,shine:0,
   item:'',warning:null,weather:'',delay:0,burst:0,kick:0,rank:slot+1,
   place:0,time:0,next:1,hits:0,center:0,combo:0,chains:0,uses:0,actions:0,
   note:'',ttl:0,passed:'',fireId:0}
 });
 const state={map,teams,crew,elapsed:0,countdown:3,done:0,results:null};
 function tell(r,msg,t=1.2){r.note=msg;r.ttl=t}
 function charge(r,n){
  r.burst+=Math.max(0,r.energy+n-100)/29;
  r.energy=Math.min(100,r.energy+n);r.shine=1
 }
 function block(r){
  r.actions++;r.ward=0;r.warning=null;r.slow=r.blackout=r.mini=r.frost=r.lift=0;r.safe=3.2;
  charge(r,35);tell(r,'순풍으로 전환! 부스터 +35')
 }
 function reflect(r,w){
  r.mirror=0;r.warning=null;r.safe=1.4;r.actions++;
  if(!w.reflected)warn(crew[w.source],w.kind,r,true);
  tell(r,w.reflected?'반사를 막았어요!':'거울 구름이 방해를 돌려보냈어요!')
 }
 function warn(r,kind,source,reflected=false){
  if(r.place||r.warning||r.safe>0||r===source||teams&&r.team===source.team)return false;
  if(r.ward){block(r);return false}
  if(r.mirror){reflect(r,{source:source.slot,kind,reflected});return false}
  const axis=kind==='rain'?'x':kind==='wake'?'y':null;
  r.warning={kind,source:source.slot,axis,origin:axis?r[axis]:0,time:axis?1.55:1.12,reflected,avoid:random()<.31};
  return true
 }
 function resolve(r){
  let w=r.warning;r.warning=null;
  if(escaped(r,w)){r.actions++;tell(r,'기류를 피했어요!');return}
  r.weather=w.kind;r.safe=4.3;
  if(w.kind==='eclipse')r.blackout=2.6;
  else if(w.kind==='mini')r.mini=4;
  else if(w.kind==='frost')r.frost=3;
  else if(w.kind==='lift')r.lift=1.6;
  else r.slow=w.kind==='rain'?2:1.6;
  let caster=crew[w.source];caster.actions++;
  tell(caster,itemInfo[w.kind].name+' · 방해 성공!');tell(r,itemInfo[w.kind].name+' 영향권!')
 }
 function fire(r){
  if(!r.item||r.place||state.countdown>0)return;
  const k=r.item;r.item='';r.uses++;tell(r,itemInfo[k].name+' 발동!')
  if(k==='feather'){
   if(r.warning||r.slow||r.frost||r.lift||r.blackout||r.mini)block(r);else r.ward=5;
  }else if(k==='mirror'){
   if(r.warning)reflect(r,r.warning);else r.mirror=4;
  }else if(k==='sun')charge(r,70);
  else if(k==='comet')r.comet+=4;
  else{
   let rivals=crew.filter(o=>o!==r&&!o.place&&(!teams||r.team!==o.team));
   let ahead=rivals.filter(o=>o.rank<r.rank).sort((a,b)=>b.rank-a.rank);
   let behind=rivals.filter(o=>o.rank>r.rank).sort((a,b)=>a.rank-b.rank);
   let targets=k==='rain'?ahead.slice(0,1):k==='lift'?ahead:k==='frost'?behind.slice(0,1):k==='wake'?behind:rivals;
   if(!targets.length){charge(r,35);tell(r,'대상이 없어 부스터 +35')}
   else if(!targets.filter(o=>warn(o,k,r)).length)tell(r,'상대가 기류를 막았어요')
  }
 }
 function cross(r){
  const gate=nearestGate(r,r.next,state.elapsed),scale=ringScale(r),hit=gate.d<=4.95*scale;
  r.passed=hit?gate.kind:'miss';r.next++;
  if(!hit){r.combo=0;return}
  r.hits++;r.combo++;r.kick=.46;
  if(r.combo%4===0)r.chains++;
  if(gate.d<=2.3*scale)r.center++;
  r.energy=Math.min(100,r.energy+19);
  if(gate.kind==='item'&&!r.item){
   r.item=rollWeather(r.rank,random());r.delay=.9+random()*1.35;
   tell(r,itemInfo[r.item].name+' · '+itemInfo[r.item].tip,1.48)
  }
  if(gate.kind==='turbo'){r.burst=Math.max(r.burst,1.68);tell(r,'가속 기류 진입!')}
 }
 function fly(r,input,dt){
  for(let key of ['impact','ttl','ward','mirror','frost','lift','mini','safe','slow','blackout','shine','kick','delay'])r[key]=Math.max(0,r[key]-dt);
  if(r.comet){r.energy=Math.min(100,r.energy+12*Math.min(dt,r.comet));r.comet=Math.max(0,r.comet-dt)}
  if(r.warning&&(r.warning.time-=dt)<=0)resolve(r);
  let x=input?.x||0,y=input?.y||0,b=input?.boost,bot=r.bot||input?.auto;
  const t=state.elapsed,slot=r.slot,g=nearestGate(r,r.next,t);
  if(bot){
   const lane=Number((slot===1||slot===2)!==(r.z>=lengthLap));
   const [cx,cy]=courseAt(r.z+step*(.29+.08*sin(t+slot)),lane,t+.28);
   const phase=slot*2.18+t*1.81;
   x=(cx+(4.15+slot*.35)*sin(phase)-r.x-r.dx*.11)*.24;
   y=(cy+3.25*cos(phase*.68)-r.y-r.dy*.11)*.28;
   const w=r.warning;
   if(w?.axis&&w.avoid&&w.time<.73){
    const d=w.origin>0?-1:1;
    if(w.axis==='x')x=d;else y=d
   }
   b=sin(t*1.83+slot)>.33-r.slot*.09;
   if(!r.delay||r.warning&&(r.item==='feather'||r.item==='mirror'))fire(r)
  }else if(input?.fire>r.fireId){r.fireId=input.fire;fire(r)}
  if(r.comet){
   if(!x||bot)x=(g.x-r.x-r.dx*.12)*.23;
   if(!y||bot)y=(g.y-r.y-r.dy*.12)*.23
  }
  const segment=Math.floor(r.z/step),distance=(segment+.5)*step-r.z;
  if((bot||r.comet&&!input?.y)&&distance>0&&distance<step*.45){
   const obstacle=bumper(segment,t+distance/Math.max(22,r.v));
   if(obstacle&&abs(obstacle.x-r.x)<4&&abs(obstacle.y-r.y)<4)
    y=obstacle.y>0?-1:1
  }
  r.boost=!!((b&&r.energy>0||r.burst)&&!r.slow&&!r.blackout&&!r.impact);
  if(r.boost){
   if(r.burst)r.burst=Math.max(0,r.burst-dt);else r.energy=Math.max(0,r.energy-dt*29)
  }
  const speed=r.impact?16:r.slow?(r.weather==='rain'?19:22):r.blackout?33:r.burst?56:r.boost?49:r.kick?37:33;
  r.v+=(speed-r.v)*(1-Math.exp(-3.95*dt));
  const k=1-Math.exp(-9*dt),ctrl=r.frost?.65:1,a=r.z*T/lengthLap;
  r.dx+=(clamp(x,-1,1)*18*ctrl-r.dx)*k;r.dy+=(clamp(y,-1,1)*15*ctrl-r.dy)*k;
  const px=r.x,py=r.y;
  r.x=clamp(r.x+dt*(r.dx-12*(route.yaw(a+10*T/lengthLap)-route.yaw(a))),-16,16);
  r.y=clamp(r.y+dt*(r.dy-2.6*route.pitch(a)+(r.lift?7:0)),-11,11);
  const travel=r.v*dt;
  // Sweep the flight segment across the obstacle plane exactly once.
  if(distance>0&&distance<=travel){
   const f=distance/travel,o=bumper(segment,t-dt*(1-f));
   if(o&&Math.hypot(px+(r.x-px)*f-o.x,py+(r.y-py)*f-o.y)<=3.6){
    r.impact=.95;r.combo=0;r.boost=false;tell(r,'범퍼 충돌 · 감속!',.95)
   }
  }
  r.z+=travel
 }
 function tick(dt,inputs=[]){
  if(state.results)return;
  if(state.countdown>0){
   // Avoid an extra countdown tick from floating-point residue at 60 Hz.
   state.countdown-=dt;
   if(state.countdown<1e-9)state.countdown=0;
   return
  }
  state.elapsed+=dt;
  for(let r of crew)if(!r.place)fly(r,inputs[r.slot],dt);
  const order=crew.slice().sort((a,b)=>a.place&&b.place?a.place-b.place:a.place?-1:b.place?1:
   a.z>=finish&&b.z>=finish?(b.z-finish)/b.v-(a.z-finish)/a.v||a.slot-b.slot:b.z-a.z||a.slot-b.slot);
  order.forEach((r,i)=>r.rank=i+1);
  for(let r of order){
   if(r.place)continue;
   while(r.next<=48&&r.z>=r.next*step)cross(r);
   if(r.z>=finish){
    r.time=state.elapsed-(r.z-finish)/r.v;r.place=++state.done;r.z=finish;r.warning=null;r.boost=false
   }
  }
  if(state.done===4)state.results=podium(crew,teams)
 }
 return {state,tick,fire,warn,cross,resolve}
}
return {path,create,weatherItems,itemInfo,rollWeather,ringScale,escaped,pilots,names,routes,points,podium}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CloudRace;
