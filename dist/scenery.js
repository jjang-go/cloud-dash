'use strict';
const sakura=build(()=>{
 rod('75425d',0,-4,0,0,0,0,.7,3.8);
 ball('87b795',0,-.18,0,4,.9,4);
 for(let j=0;j<6;j++){
  let a=T*j/6;
  group(mat(j===0?0:2.74*sin(a),.35,j===0?0:2.74*cos(a),0,a,0,j===0?1.6:.67+.18*cos(j)),()=>{
   rod('77384a',0,0,0,.14,2.6,0,.31,.12);
   for(let s of [-1,1])rod('77384a',0,1,0,s*1.3,2.36,0,.15,.09);
   for(let k=0;k<7;k++)ball(['ff7cad','ffafc5','ffccd6'][k%3],1.1*sin(k),2.56+.4*cos(4*k),.85*cos(k),1.18,1.06,1.17,.13,14);
   ball('ffe6e0',0,3.61,0,1.24,.85,1.18,.16,14)
  })
 }
},.55);
const ice=build(()=>{
 rod('3c6fc8',0,-6,0,0,0,0,1.52,4.81,.29,8);
 ball('dcfaff',0,.11,0,5,.87,5,.39,20);
 for(let i=0;i<8;i++)group(mat(3*sin(i),0,3*cos(i),.24*sin(i),i,.24*cos(i)),()=>{
  const h=3+2*cos(i*32),c=['60caff','9e92fb','2ee5ee'][i%3];
  rod(c,0,0,0,0,h,0,1.29,.81,.84,6);rod('c8f9ff',0,h,0,0,h+1.89,0,.81,.01,.85,6)
 });
 rod('8796ff',0,0,0,0,6,0,1.64,1.12,.92,6);rod('c1edff',0,6,0,0,8,0,1.12,.01,.9,6)
},.75);
const tower=build(()=>{
 for(let i=-1;i<=1;i++){
  let a=i*6;
  rod('ca3b35',a,-12,0,a,8,0,.72);
  rod(gold,a,7,0,a,8,0,.86);
  rod(navy,a,8,0,a,8.6,0,.92,.51)
 }
 for(let j=0;j<3;j++)rod('ef493a',-8,3+j*1.8,0,8,3+j*1.8,0,.41);
},.5);
const arch=build(()=>{
 for(let s of [-1,1]){
  rod('b92a43',s*19,-20,0,s*19,16,0,1.15,1);
  rod('4f3857',s*19,-20,0,s*19,-8,0,1.4,1.32);
  for(let j of [-8,11,15])rod('ffbd44',s*19,j,0,s*19,j+.64,0,1.27);
  for(let j of [10,14,18]){
   rod('672747',s*j,15,0,s*j,12,0,.12);
   ball('ff515e',s*j,11,0,1.05,1.48,1.05,.58);
   rod(gold,s*j,9,0,s*j,9.7,0,.21)
  }
 }
 rod('fa4143',-23,14,0,23,14,0,.89);
 for(let j=-6;j<6;j++){
  let u=j*4,h=17+.004*u*u,v=17+.004*(u+4)**2;
  rod('452344',u,h,0,u+4,v,0,1.39);rod('dc3955',u,h-1.5,0,u+4,v-1.5,0,.81)
 }
},.58);
const tunnel=build(()=>{
 hoop('6099f5',0,0,0,22,17,2.8,.47,0,T,24);
 hoop('bdffff',0,0,1.3,20.2,15.4,.73,.98);
 for(let i=0;i<16;i++){
  let a=i*T/16;
  group(mat(23*cos(a),18*sin(a),0,0,0,a-PI/2),()=>{
   rod(i%2?'81f8ff':'9c82fc',0,0,0,0,4,0,2.77,.82,.74,6);
   rod('f3ffff',0,4,0,0,7,0,.83,.02,.8,6)
  })
 }
},.64);
const flags=build(()=>{
 for(let s of [-1,1]){
  rod('f85954',s*19,-12,0,s*19,12,0,.41);
  ball(gold,s*19,12,0,.84);
 }
 for(let i=-8;i<8;i++){
  let x=i*2.375,y=11+x*x/361;
  rod(milk,x,y,0,x+2.375,11+(x+2.375)**2/361,0,.092);
  paint(['f64957','fff9e8','ffbd1d','39dacc'][(i+8)%4]);
  grid(1,1,(u,v)=>vert(x+1.1875+(u-.5)*2.25*(1-v),y-v*2,0,0,0,1))
 }
},.48);
const candy=build(()=>{
 rod('cc6d47',0,-3,0,0,-.3,0,2.45,4.62,.18,16);
 for(let i=0;i<17;i++){
  let a=i*T/17;rod(i%2?'ffbb6e':'ed8c4b',2.43*sin(a),-3,2.43*cos(a),4.38*sin(a),-.34,4.38*cos(a),.39,.84)
 }
 ball('ff669f',0,.02,0,5.17,1.39,5.17,.58);
 ball('fff4d9',0,1.12,0,4.05,1.23,4.05,.26);
 for(let i=0;i<3;i++)group(mat(2.4*(i-1),1,0,0,i*.25-.25,.32*(1-i)),()=>{
  const h=i===1?6.46:4.31;
  rod(white,0,0,0,0,h,0,.167);
  ball(['ff5c78','46dfcb','a548dd'][i],0,h,0,1.86,1.86,.58,.89);
  for(let k=0;k<44;k++){
   let t=k/44,r=.1+1.51*t;
   ball(milk,r*sin(t*13),h+r*cos(t*13),.59-.21*t,.145,.145,.122,.39,9)
  }
 });
 for(let j=0;j<13;j++)ball(['f2335c','41e1de','ffbe12'][j%3],4*sin(j),.87,4*cos(j),.48,.49,.48,.58,12)
},.52);
const donut=build(()=>{
 hoop('dd8239',0,0,0,23,18,3.6,.66);
 hoop('ff70a7',0,0,1.3,23,18,3.07,.59);
 for(let i=0;i<52;i++){
  let a=i*T/52;
  group(mat((23+sin(i*4.5)*1.6)*cos(a),(18+sin(i*4.5)*1.6)*sin(a),4.12,0,0,i*37),()=>{
   ball([yellow,'36ffee',milk,'7f4eff'][i%4],0,0,0,.38,.99,.32,.64,12)
  })
 }
},.69);

const cliffs=[islands[1],sakura,ice,candy],portals=[flags,arch,tunnel,donut];
const pegs=routes.map(m=>build(()=>{
 ball(m.rail,0,0,0,.41,.41,.76,.64,10);
 ball('fff9ce',0,0,.63,.28,.28,.24,.36,10)
},.74));
const marker=build(()=>{
 ball('ffffea',0,0,0,.216,.216,.51,.64,10)
});
const turboGate=build(()=>{
 hoop('14cbff',0,0,0,5,5,.46,.91);
 hoop('deffff',0,0,0,4.74,4.74,.17);
 for(let i of [-1,1])for(let j of [-1,1])rod(white,i*1.2,4.68+.73*j,0,0,5.71+.73*j,0,.25)
});
const itemGate=build(()=>{
 hoop('aa4bff',0,0,0,5,5,.47,.98);
 hoop('fff1ff',0,0,0,4.73,4.73,.147);
 for(let j=0;j<8;j++)star(yellow,5*cos(j*PI/4),5*sin(j*PI/4),.44,.47)
});
const capsule=build(()=>{
 ball('8232ef',0,0,0,1.71,1.71,1.25,.97);
 hoop('ffc948',0,0,0,1.7,1.7,.18);
 hoop(white,0,.49,1.23,.54,.46,.174,.35,-PI*.5,PI,24);
 rod(white,0,.05,1.23,0,-.3,1.23,.173);
 ball(white,0,-.81,1.18,.224)
});
const plume=build(()=>{
 for(let i of [-1,1])for(let j=0;j<4;j++){
  group(mat(i*(.26-j*.029),j*.32-.47,0,0,0,-i*.73),()=>ball(j%2?'75ffe9':milk,0,0,0,.18,.49,.117,.66,12))
 }
 rod('39b4cb',0,-1.17,0,0,.89,0,.062,.04)
},.81);
const sunSpark=build(()=>star(yellow,0,0,0,.93));
const drizzle=build(()=>{
 ball('6685ce',0,.35,0,1,.85,.9);
 for(let k of [-1,1])ball('586cc3',k*.92,0,0,.86,.57,.78);
 ball('48529d',0,-.24,0,1.53,.47,.69);
 for(let j of [-1,0,1])rod('51ebff',j*.78,-.93,0,j*.78-.2,-1.42-.2*(j===0),0,.05,.111)
},.72);
const swirl=build(()=>{
 for(let j=0;j<3;j++){
  let r=1.37-j*.41;
  hoop(j===1?'84efff':'fff4ee',0,0,j*.05,r,r,.106,.61,j*1.5,j*1.5+4.7,32)
 }
},.81);
const moonMesh=build(()=>{
 ball('292155',0,0,0,.95,.95,.3,.24);
 hoop('ffbf22',0,0,0,1,1,.137,.69);
 star('fffec2',.72,.64,.31,.32)
},.81);

function weather(){
 let c=$('sky').getContext('2d');
 if(!mapId)return;
 if(mapId===3){
  for(let j=0;j<6;j++){
   c.strokeStyle=['#ff77a8','#ffb63c','#ffe754','#78f6cd','#6bcfff','#be80ff'][j];
   c.lineWidth=H*.024;c.beginPath();c.arc(W*.63,H*.8,H*(.64-j*.021),PI,T);c.stroke()
  }
  return
 }
 if(mapId===2){
  for(let j=0;j<210;j++){
   let x=(.5+.5*sin(j*34.2))*W,y=(.3+.3*cos(j*7.23))*H;
   c.fillStyle='#ffffffac';c.beginPath();c.arc(x,y,.6+abs(sin(j))*1.2,0,T);c.fill()
  }
  for(let j=0;j<40;j++){
   c.beginPath();c.strokeStyle='rgba(70,255,211,'+(.053*(1-j/42))+')';c.lineWidth=6;
   for(let i=0;i<=100;i++){let x=i*.01;c.lineTo(x*W,(.27+.08*sin(x*10)+.045*cos(x*19)-j*.005)*H)}
   c.stroke()
  }
 }
 let x=W*.79,y=H*.27,r=H*.069,g=c.createRadialGradient(x,y,r*.5,x,y,r*3.8);
 g.addColorStop(0,mapId===1?'#ffe48a':'#d4ffff');g.addColorStop(1,'#fff6dc00');
 c.fillStyle=g;c.fillRect(x-4*r,y-4*r,8*r,8*r);c.fillStyle=mapId===1?'#fff5bf':'#e0fcff';
 c.beginPath();c.arc(x,y,r,0,T);c.fill()
}
function scenery(p,view,time){
 function obj(o,z,x,y,size=1,turn=0,level=false){
  if(z<p.z-3)return;
  let m=mul(view.inv,curve(z));
  if(level)m=mul(m,mat(x,y,0,-route.pitch(z*T/lengthLap),turn,0,size));
  else m=mul(m,mat(x,y,0,0,turn,0,size));
  if(m[14]<size*5&&abs(m[12])<(-m[14]*ratio/view.fy+size*9+5))draw(o,m)
 }
 for(let j=Math.floor(p.z/26)-1;j<=Math.floor(p.z/26)+8;j++){
  let sign=j%2?1:-1,z=j*26,phase=(z%lengthLap)/lengthLap;
  obj(mapId===0&&j%3?islands[0]:cliffs[mapId],z,sign*(30+3*sin(j)),-10+6*cos(j*1.3),1.68+.4*cos(j),-.56*sign,true);
  obj(puff,z,-sign*31,4+sin(j)*10,2.61);
  obj(puff,z,sign*6,-23+cos(j)*2,4.17);
  if(mapId===0&&j%3===0)obj(balloons[abs(j/3)%3],z,-sign*27,9+cos(j)*6,2.15,clock*.1,true);
  if(mapId===1&&phase>.22&&phase<.62)obj(tower,z,-sign*29,-8,1.25,PI/2,true);
  if(mapId===3&&j%4===1)obj(donut,z,0,0,1.14,0);
  if(mapId===2&&phase>.32&&phase<.61)obj(tunnel,z,0,0,1.1);
 }
 for(let j=Math.floor(p.z/9);j<Math.floor(p.z/9)+21;j++){
  let z=j*9;
  if(mapId===1&&j%3===0&&z/step%12>=5.5&&z/step%12<10)
   obj(turnBoard,z,-18,1,1,.34);
  for(let s of [-1,1])obj(pegs[mapId],z,s*17,-3,1);
  if(j%2===0&&z<finish){
   let [x,y]=course.courseAt(z,0,time);obj(marker,z,x,y);
   let [bx,by]=course.courseAt(z,1,time);if(abs(bx-x)>1)obj(marker,z,bx,by)
  }
 }
 for(let j=Math.floor(p.z/step);j<=p.next+4&&j<ringCount;j++){
  if(j%6===2||j%6===5)obj(portals[mapId],step*(j+.49),0,0,1.1)
 }
}

const mirrorRing=build(()=>{
 hoop('46bff1',0,0,0,3.12,2.76,.082,.86,0,T);
 for(let j=0;j<6;j++){
  const a=T*j/6;
  group(mat(3.12*cos(a),2.76*sin(a),0,0,0,a),()=>{
   ball('99faff',0,0,0,.21,.42,.12,.98,14);
   ball('fffaff',.05,.13,.1,.086,.18,.037,.84,12)
  })
 }
},.78);
const flakeMesh=build(()=>{
 for(let i=0;i<6;i++)group(mat(0,0,0,0,0,T*i/6),()=>{
  rod('a5faff',0,0,0,0,1,0,.097);
  for(let s of [-1,1])rod('edfaff',0,.52,0,s*.31,.84,0,.071)
 })
},.67);
const updraftMesh=build(()=>{
 group(mat(0,0,0,PI/2),()=>{
  hoop('ffcc79',0,0,0,2.5,2.5,.086,.57,0,4.28,30);
  hoop('fff4ce',0,0,0,2.59,2.59,.07,.47,3.9,5.95,18)
 })
},.71);
const planetMesh=build(()=>{
 ball('ce70ff',0,0,0,1,1,1,.67);
 group(mat(0,0,0,1.24),()=>hoop('ffce65',0,0,0,1.66,1.66,.151))
},.74);

// The warning badge stays upright while the themed rim spins.
const bumperBadge=build(()=>{
 ball('9d1437',0,0,0,2.42,2.42,1.27,.64);
 hoop('ff3c46',0,0,.51,2.12,2.12,.365,.81);
 hoop(milk,0,0,1,1.77,1.77,.127);
 ball('fc303a',0,0,1,1.69,1.69,.385,.46);
 rod(white,0,-.29,1.452,0,1.03,1.452,.2,.338);
 ball(white,0,-.892,1.425,.298,.298,.155)
},.68);
const bumperRims=routes.map((_,map)=>build(()=>{
 for(let j=0;j<8;j++)group(mat(0,0,0,0,0,T*j/8),()=>{
  if(map===0)group(mat(0,2.35,0,0,0,-.53),()=>ball(j%2?milk:gold,0,0,0,.474,.968,.373));
  if(map===1)ball(j%2?'ff6fa7':'ffbeda',0,2.28,0,.89,.94,.43);
  if(map===2)rod(j%2?'a3ffff':'45baff',0,1.96,0,0,3.33,0,.84,.06,.8,6);
  if(map===3)ball(j%2?'ffe644':'ff72ce',0,2.27,0,.954,.895,.74)
 })
},.59));
const turnBoard=build(()=>{
 ball(navy,0,0,0,3.72,2.49,.41);
 for(const x of [-1.14,1.1])for(const s of [-1,1])
  rod(yellow,x-.68,s*1.4,.42,x+.65,0,.42,.399,.399,.32,10)
},.68);
const motionArrows=build(()=>{
 for(const i of [-1,1])for(const j of [-1,1]){
  rod(navy,i*5.58,j*.97,0,i*6.49,0,0,.38);
  rod('7fffff',i*5.58,j*.97,.23,i*6.49,0,.23,.255)
 }
},.65);
function drawCourseFeatures(p,frame,time){
 for(let i=Math.floor(p.z/step);i<=Math.min(47,p.next+2);i++){
  const obj=course.bumper(i,time);
  if(!obj||obj.z<p.z)continue;
  const m=mul(frame(obj.z),mat(obj.x,obj.y,0));
  draw(bumperRims[mapId],mul(m,mat(0,0,0,0,0,time*1.25)));
  draw(bumperBadge,m)
 }
}
