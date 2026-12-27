'use strict';
function bookPage(odds){
 $('effectsPage').hidden=odds;$('oddsPage').hidden=!odds;
 $('showOdds').setAttribute('aria-pressed',String(odds));
 $('showEffects').setAttribute('aria-pressed',String(!odds));
 $('panel').scrollTop=0
}
function buildGuide(){
 $('showOdds').onclick=()=>bookPage(true);
 $('showEffects').onclick=()=>bookPage(false);
 bookPage(false);
 $('weatherList').innerHTML=weatherItems.map(a=>'<li><svg><use href="#'+a.id+'"/></svg><section><b>'+a.name+'</b><em>'+a.role+'</em><p>'+a.desc+'</p></section></li>').join('');
 $('oddsBody').innerHTML=weatherItems.map(a=>'<tr><th scope="row">'+a.name+'</th>'+a.odds.map(n=>'<td'+(n>=15?' class="likely"':'')+'>'+n+'%</td>').join('')+'</tr>').join('')
}
function itemHud(){
 const p=player,w=p.warning,button=$('item');
 let status=p.ttl>0?p.note:'',danger=!!p.impact;
 const segment=Math.floor(p.z/step+.5);
 const eta=((segment+.5)*step-p.z)/Math.max(16,p.v);
 const obstacle=course.bumper(segment,game.elapsed+eta);
 if(obstacle){
  const near=Math.hypot(obstacle.x-p.x,obstacle.y-p.y)<4.5;
  const dodge=obstacle.y>0?'아래로 피하세요 ↓':'위로 피하세요 ↑';
  status='이동 범퍼 · '+(near?dodge:'빨간 표식을 피하세요!');danger=near
 }else if(mapId===1&&p.z/step%12>=4.8&&p.z/step%12<6.3){
  status='오른쪽 180° 헤어핀 ↷'
 }else if(!status&&route.moving[p.next%lapSize])status='이동 링 · 화살표를 따라가세요';
 if(w){
  let tip=p.item==='feather'?'깃털 사용!':p.item==='mirror'?'거울 사용!':!w.axis?({lift:'하강하세요!',mini:'링 축소 예고',frost:'날개 결빙 예고',eclipse:'가속 중단 예고'})[w.kind]:escaped(p,w)?'위치 유지!':w.kind==='rain'?'좌우로 피하세요!':'위아래로 피하세요!';
  status=itemInfo[w.kind].name+' · '+tip+' '+w.time.toFixed(1)
 }
 $('threat').textContent=status;$('threat').hidden=!status;
 $('threat').classList.toggle('danger',w?!escaped(p,w):danger);
 const active=[['impact','충돌 감속'],['ward','순풍 깃털'],['mirror','거울 구름'],['blackout','가속 중단'],['slow','감속'],['frost','날개 결빙'],['lift','하강하세요!'],['mini','링 축소'],['comet','별빛 항로']].filter(([k])=>p[k]>0);
 $('weatherTime').hidden=!active.length;
 $('weatherTime').textContent=active.map(([k,n])=>n+' '+p[k].toFixed(1)+'초').join(' · ');
 $('boost').classList.toggle('eclipsed',!!p.blackout);
 if(button.dataset.kind!==p.item){
  button.dataset.kind=p.item;
  let info=itemInfo[p.item];
  $('itemLabel').textContent=info?info.name:'아이템 링';
  $('itemIcon').setAttribute('href','#'+(p.item||'empty'));
  $('itemKey').textContent=p.item?'E':'?';
  button.title=info?info.desc:'보라색 링을 통과하세요';
  button.setAttribute('aria-label',info?info.name+' 사용':'빈 아이템 칸')
 }
}
function drawItems(frame,focus){
 for(let r of crew){
  if(r.z<focus.z-1||r.z>focus.z+150||r.z>=finish)continue;
  const m=mul(frame(r.z),mat(r.x,r.y,0)),t=clock;
  if(r.ward)for(let i=0;i<3;i++){
   const a=t*3+i*T/3;
   draw(plume,mul(m,mat(3*cos(a),.5+.6*sin(2*a),1.56*sin(a),0,.45*sin(a),a,.75)))
  }
  if(r.shine)for(let i=0;i<9;i++){
   const a=t*4+i*T/9;
   draw(sunSpark,mul(m,mat(2.82*cos(a),.5+1.56*sin(a),0,0,0,a,r.shine*.32)))
  }
  if(r.mirror)draw(mirrorRing,mul(m,mat(0,.48,0,.32*sin(t*3),0,t*1.45)));
  if(r.comet)for(let j=0;j<6;j++){
   let a=t*3+j*T/6;
   draw(sunSpark,mul(m,mat(2.8*cos(a),.35+sin(a)*1.44,1.27+cos(t*4+j),0,0,a,.26)))
  }
  const kind=r.warning?.kind||((r.slow||r.blackout||r.mini||r.frost||r.lift)?r.weather:'');
  if(kind==='frost')for(let i of [-1,1])draw(flakeMesh,mul(m,mat(i*2.04,.52,0,0,0,t*i,.55)));
  if(kind==='lift')for(let i=0;i<3;i++)draw(updraftMesh,mul(m,mat(0,-2.6+(i+t*2)%3,0,0,t+i,0,.54+.18*i)));
  if(kind==='mini')draw(planetMesh,mul(m,mat(0,3.6,0,0,.4*sin(t),.42,.71)));
  if(!kind)continue;
  if(kind==='rain'){
   let dx=r.warning?r.warning.origin-r.x:0;
   draw(drizzle,mul(m,mat(dx,3.8+.16*sin(4*t),0,0,0,0,.85)))
  }
  if(kind==='wake'){
   let dy=r.warning?r.warning.origin-r.y:0;
   for(let s of [-1,1])draw(swirl,mul(m,mat(s*3.4,dy+.48,-.8,0,0,s*t*5,.79)))
  }
  if(kind==='eclipse')draw(moonMesh,mul(m,mat(0,4.1+.15*sin(t*3),-.4,0,0,0,.77)))
 }
}
function weatherFx(){
 if(player.frost){
  const f=fx.createLinearGradient(0,0,W,0);
  f.addColorStop(0,'#a8fbffdd');f.addColorStop(.16,'#83efff00');f.addColorStop(.84,'#83efff00');f.addColorStop(1,'#a8fbffdd');fx.fillStyle=f;fx.fillRect(0,0,W,H)
 }
 if(player.blackout){
  const g=fx.createRadialGradient(W*.5,H*.54,0,W*.5,H*.54,.64*Math.max(W,H));
  g.addColorStop(0,'#21165018');g.addColorStop(1,'#130848b9');
  fx.fillStyle=g;fx.fillRect(0,0,W,H)
 }
 if(player.slow&&player.weather==='rain'){
  fx.strokeStyle='#9ef1ffcf';fx.lineWidth=2;fx.beginPath();
  for(let i=0;i<65;i++){
   let x=((i*.618)%1)*W,y=((i*.345+clock*1.65)%1)*H;
   fx.moveTo(x,y);fx.lineTo(x-6,y+22)
  }
  fx.stroke()
 }
}
