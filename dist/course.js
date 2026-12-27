'use strict';
const {names,routes,weatherItems,itemInfo,ringScale,escaped}=CloudRace;
const lapSize=24,ringCount=48,spacing=2;
let course,mapId=0,route=routes[0],step,finish,lengthLap,spine,outline;
function setCourse(i){
 course=CloudRace.path(i);mapId=i;route=routes[i];step=route.step;lengthLap=step*lapSize;finish=lengthLap*2;
 // Opposite tangents a half lap apart close each circuit, including its elevation.
 spine=[[0,0,0]];
 for(let d=0;d<lengthLap;d+=spacing){
  const a=T*(d+spacing/2)/lengthLap,h=route.yaw(a),v=route.pitch(a),p=spine.at(-1);
  spine.push([p[0]+spacing*sin(h)*cos(v),p[1]+spacing*sin(v),p[2]-spacing*cos(h)*cos(v)])
 }
 let xs=spine.map(p=>p[0]),zs=spine.map(p=>p[2]),x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(...xs)-x0,h=Math.max(...zs)-z0,k=104/Math.max(w,h);
 outline=spine.map(([x,y,z])=>[65+(x-x0-w/2)*k,65+(z-z0-h/2)*k])
}
setCourse(0);
function curve(z){
 const a=z*T/lengthLap,q=((z%lengthLap+lengthLap)%lengthLap)/spacing,j=Math.floor(q),t=q-j;
 const p=spine[j],n=spine[j+1]||spine[0],h=route.yaw(a),v=route.pitch(a);
 // Right, up and backward form the local frame of the track.
 return [cos(h),0,sin(h),0,-sin(h)*sin(v),cos(v),cos(h)*sin(v),0,-sin(h)*cos(v),-sin(v),cos(h)*cos(v),0,
  p[0]+(n[0]-p[0])*t,p[1]+(n[1]-p[1])*t,p[2]+(n[2]-p[2])*t,1]
}
function viewFrom(p){
 const m=curve(p.z),a=T*p.z/lengthLap,lead=route.yaw(a+.075)-route.yaw(a),angle=clamp(lead,-.29,.29),
 bank=angle*.65,cam=Math.max(11.5,8/ratio),height=cam*.274;
 const view=mul(m,mat(p.x,p.y,0,-route.pitch(a)*.22,-angle*.53,-bank));
 let inv=[view[0],view[4],view[8],0,view[1],view[5],view[9],0,view[2],view[6],view[10],0,0,0,0,1];
 for(let i=0;i<3;i++)inv[12+i]=-inv[i]*view[12]-inv[i+4]*view[13]-inv[i+8]*view[14];
 inv[13]-=height;inv[14]-=cam;
 return {inv,bank,cam,height,fy:1.72-clamp((p.v-33)*.013,0,.215)}
}
function courseTime(){
 // Smooth the interval between snapshots using the server clock, even after resume.
 return game.elapsed+(network&&game.countdown===0&&!game.results?clamp((performance.now()-network.received)/1000,0,.1):0)
}
function courseMap(){
 const svg=$('mapPath');svg.setAttribute('points',outline.filter((a,i)=>i%3===0).map(p=>p.join(',')).join(' '));
 $('courseName').textContent=route.name;
 $('courseHint').textContent=(mapId+1)+' / '+routes.length+'　'+route.desc;
}
function mapPositions(){
 for(let [j,r] of [player,...foes].entries()){
  $('dot'+j).setAttribute('fill',j===0?'#ffdc21':r.team===-1?'#fc6875':r.team===0?'#2ba6ff':'#ff5064');
  let xy=outline[Math.floor((r.z%lengthLap)/spacing)];
  $('dot'+j).setAttribute('cx',xy[0]);$('dot'+j).setAttribute('cy',xy[1])
 }
}
