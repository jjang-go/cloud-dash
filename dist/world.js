'use strict';
const $=s=>document.getElementById(s), PI=Math.PI,T=2*PI,{sin,cos,sqrt,abs}=Math,clamp=(x,a,b)=>Math.min(Math.max(x,a),b);
const gl=$('world').getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
if(!gl){$('error').hidden=false;throw Error('WebGL required')}
const program=gl.createProgram();
function shader(type,src){
 let h=gl.createShader(type);gl.shaderSource(h,src);gl.compileShader(h);
 if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));
 gl.attachShader(program,h)
}
shader(gl.VERTEX_SHADER,`attribute vec3 pos,norm,col;
attribute float gloss;
uniform mat4 model;
uniform vec4 lens;
varying vec3 vN,vP,vC;
varying float vG;
void main(){
 vec4 p=model*vec4(pos,1.);
 vP=p.xyz;vN=mat3(model)*norm;vC=col;vG=gloss;
 gl_Position=vec4(p.xy*lens.xy-p.z*lens.zw,-1.0004*p.z-.20004,-p.z);
}`);
shader(gl.FRAGMENT_SHADER,`precision highp float;
varying vec3 vN,vP,vC;
varying float vG;
uniform float fog;
uniform vec3 mist;
void main(){
 vec3 n=normalize(vN), l=normalize(vec3(-.45,.85,.6)),v=normalize(-vP);
 float d=dot(n,l),h=max(0.,dot(n,normalize(l+v)));
 float s=pow(h,38.)*.39+pow(h,9.)*.12;
 vec3 base=vC*(vec3(.69,.72,.82)+vec3(.38,.335,.25)*smoothstep(-.35,1.,d));
 base+=vec3(.075,.062,.082)*max(0.,-n.y)+vec3(.04,.025,.0)*max(0.,n.y);
 base+=s*vG+vec3(.20,.28,.36)*pow(1.-max(0.,dot(n,v)),3.)*(.38+vG*.5);
 base=mix(base,mist,smoothstep(0.,fog,-vP.z)*.97);
 gl_FragColor=vec4(base,1.);
}`);
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
const attr=['pos','norm','col','gloss'].map(k=>gl.getAttribLocation(program,k)),uniform=k=>gl.getUniformLocation(program,k),uModel=uniform('model'),uLens=uniform('lens'),uFog=uniform('fog'),uMist=uniform('mist');
attr.forEach(i=>gl.enableVertexAttribArray(i));
function mul(a,b){
 let m=[];for(let i=0;i<16;i++){let j=i&3,k=i-j;m[i]=a[j]*b[k]+a[j+4]*b[k+1]+a[j+8]*b[k+2]+a[j+12]*b[k+3]}return m
}
function mat(x=0,y=0,z=0,rx=0,ry=0,rz=0,k=1){
 let a=cos(rx),b=sin(rx),c=cos(ry),d=sin(ry),e=cos(rz),f=sin(rz);
 return [k*e*c,k*f*c,-k*d,0,k*(e*d*b-f*a),k*(f*d*b+e*a),k*c*b,0,k*(e*d*a+f*b),k*(f*d*a-e*b),k*c*a,0,x,y,z,1]
}
let M=mat(),vs,ix,co,sh,quality=1;
const rgb=c=>[parseInt(c.slice(0,2),16)/255,parseInt(c.slice(2,4),16)/255,parseInt(c.slice(4,6),16)/255];
function group(m,fn){let prev=M;M=mul(prev,m);fn();M=prev}
function build(fn,q=1){
 vs=[];ix=[];quality=q;fn();let a=gl.createBuffer(),b=gl.createBuffer();
 if(vs.length>655350)throw Error('mesh too large '+vs.length);
 gl.bindBuffer(gl.ARRAY_BUFFER,a);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vs),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
 return {a,b,count:ix.length}
}
function draw(o,m){
 gl.bindBuffer(gl.ARRAY_BUFFER,o.a);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.b);
 attr.forEach((i,j)=>gl.vertexAttribPointer(i,j===3?1:3,gl.FLOAT,false,40,j*12));
 gl.uniformMatrix4fv(uModel,false,m);gl.drawElements(gl.TRIANGLES,o.count,gl.UNSIGNED_SHORT,0)
}
function paint(c,g=.3){co=rgb(c);sh=g}
function vert(x,y,z,a,b,c){
 let l=Math.hypot(a,b,c)||1;
 for(let i=0;i<3;i++)vs.push(M[i]*x+M[i+4]*y+M[i+8]*z+M[i+12]);
 for(let i=0;i<3;i++)vs.push((M[i]*a+M[i+4]*b+M[i+8]*c)/l);
 vs.push(...co,sh)
}
function grid(u,v,fn){
 let n=vs.length/10;
 for(let j=0;j<=v;j++)for(let i=0;i<=u;i++){
  fn(i/u,j/v);let p=n+j*(u+1)+i;if(i&&j)ix.push(p,p-1,p-u-1,p-1,p-u-2,p-u-1)
 }
}
function ball(c,x,y,z,w,h=w,d=w,g=.3,r=24){
 paint(c,g);let n=Math.max(6,Math.round(r*quality));
 grid(n,Math.ceil(n*.66),(u,v)=>{
 let t=T*u,p=(v-.5)*PI,a=cos(t)*cos(p),b=sin(p),f=sin(t)*cos(p);
 vert(x+a*w,y+b*h,z+f*d,a/w,b/h,f/d)
 })
}
function hoop(c,x,y,z,w,h,r,g=.45,from=0,to=T,n=48){
 paint(c,g);grid(Math.max(4,Math.round(n*quality)),Math.max(6,Math.round(12*quality)),(u,v)=>{
 let a=from+u*(to-from),b=T*v;vert(x+cos(a)*(w+r*cos(b)),y+sin(a)*(h+r*cos(b)),z+r*sin(b),cos(a)*cos(b),sin(a)*cos(b),sin(b))
 })
}
function rod(c,x,y,z,X,Y,Z,r,s=r,g=.35,k=20){
 let a=X-x,b=Y-y,d=Z-z,l=Math.hypot(a,b,d);
 group(mat(x,y,z,-Math.atan2(b,Math.hypot(a,d)),Math.atan2(a,d)),()=>{
 paint(c,g);let n=Math.max(6,Math.round(k*quality));
 grid(n,1,(u,v)=>vert(cos(T*u)*(v?s:r),sin(T*u)*(v?s:r),v*l,cos(T*u),sin(T*u),(r-s)/l));
 for(let i=0;i<2;i++)grid(n,1,(u,v)=>vert(cos(T*u)*v*(i?s:r),sin(T*u)*v*(i?s:r),l*i,0,0,i?1:-1))
 })
}
function star(c,x,y,z,r){
 paint(c,.3);
 for(let i=0;i<10;i++){
 let n=vs.length/10;vert(x,y,z+.02,0,0,1);
 for(let j=i;j<=i+1;j++){let f=j%2?.5:1;vert(x+sin(PI*j/5)*r*f,y+cos(PI*j/5)*r*f,z,0,0,1)}
 ix.push(n,n+1,n+2)
 }
}
const navy='203258',gold='ffb321',yellow='ffdc43',milk='fff8e7',white='ffffff',ink='291e35',red='ed293c';
function wing(color,span,depth,h,tip,stripes=true){
 // rounded airfoil with painted stripes
 let n=quality===1?64:32;
 function profile(s){return sqrt(Math.max(.00001,1-Math.pow(abs(s),5)))}
 for(let i=0;i<n;i++){
 let f=abs((i+.5)*2/n-1);
 paint(stripes?(f>.86?tip:f>.76||f>.64&&f<.69?milk:color):color,.68);
 grid(1,quality===1?24:12,(u,v)=>{
 let s=(i+u)*2/n-1,a=v*T,p=profile(s);
 vert(span*s,h*p*cos(a),depth*p*sin(a)-s*s*depth*.29,2.5*s**3*abs(s)/span,p*cos(a)/h,p*sin(a)/depth)
 })
 }
}
function airframe(id){
 let [c,d,t]=CloudRace.pilots[id].plane;
 ball(c,0,0,-.3,.82,.77,2.04,.75,44);
 ball(d,0,.55,-.18,.68,.3,.9,.1);
 ball(navy,0,.63,-.15,.62,.25,.81,.15);
 group(mat(0,.76,-.14,PI/2),()=>hoop('783a35',0,0,0,.54,.66,.079));
 group(mat(0,-.12,.17),()=>wing(c,3.06,.73,.135,t));
 group(mat(0,.14,-1.98),()=>wing(c,1.27,.47,.102,t,false));
 ball(c,0,.51,-2.03,.122,.74,.52,.5);
 for(let i of [-1,1]){
  group(mat(i*.12,.74,-2.06,0,i*PI/2),()=>{ball(milk,0,0,0,.25,.25,.024);star(t,0,0,.03,.206)});
  group(mat(.816*i,.08,-.3,0,i*PI/2),()=>{ball(d,0,0,0,.324,.322,.036);star(milk,0,0,.04,.267)});
  rod(navy,i*.46,-.51,.43,i*.79,-.98,.52,.065);
  rod('536386',i*.26,-.44,-.32,i*.79,-.99,.52,.054);
  group(mat(i*.79,-.99,.52,0,i*PI/2),()=>{
   hoop('243052',0,0,0,.244,.244,.116);rod(navy,0,0,-.09,0,0,.085,.2);
   ball(milk,0,0,.08,.157,.157,.048);ball(t,0,0,.125,.085,.085,.024)
  });
  for(let j=0;j<3;j++)ball(d,i*(.78-.027*j),.242,.18+.13*j,.038,.113,.046)
 }
 rod(milk,0,0,.59,0,0,.86,.755,.718,.6,48);
 hoop(d,0,0,.59,.723,.723,.042);
 rod(c,0,0,.85,0,0,1.29,.72,.696,.85,48);
 hoop(c,0,0,1.27,.62,.62,.085,.9);
 rod(navy,0,0,1.26,0,0,1.35,.584,.555,.2,48);
 for(let j=0;j<12;j++)ball('465374',.46*cos(j*T/12),.46*sin(j*T/12),1.355,.049,.049,.02);
 hoop('ffcb39',0,0,1.346,.555,.555,.034);
 ball(gold,0,0,1.54,.328,.328,.385,.94);
}
function propeller(){
 for(let i=0;i<3;i++)group(mat(0,0,1.455,0,0,T*i/3),()=>{
  ball(navy,0,.765,0,.159,.657,.041,.48);
  ball(yellow,0,1.256,0,.121,.202,.044,.5);
  ball(milk,0,1.09,0,.146,.05,.046)
 })
}
// The same geometry is used for the roster portraits and the aircraft.
function animal(id){
 const {kind,fur:f,scarf}=CloudRace.pilots[id],dark='302844',cocoa='793826';
 const frog=kind==='frog',bird=kind==='penguin',dragon=kind==='dragon';
 const sides=[-1,1];
 ball(f,0,.93,0,.471,.453,.4);
 ball(scarf,0,1.146,0,.541,.178,.508);
 ball(f,0,1.66,0,.789,.681,.685,.22,44);
 for(const i of sides){
  ball(kind==='panda'?dark:f,i*.45,.901,.365,.18,.18,.17);
  group(mat(i*.43,1.997,-.04,-.14,0,-i*.24),()=>{
   switch(kind){
    case 'rabbit':
     ball(f,0,.32,0,.204,.622,.167,.24);
     ball('ff99a7',0,.37,.087,.12,.455,.093,.21);break;
    case 'bear':case 'panda':{
     const panda=kind==='panda';
     ball(panda?dark:f,i*.079,panda?.25:.24,0,.297,.281,.18);
     ball(panda?'594864':'ffb990',i*.079,panda?.25:.24,.075,.186,.177,.13);break
    }
    case 'cat':
     rod(f,0,-.14,0,i*.073,.583,0,.342,.046);
     ball(f,i*.073,.58,0,.049);ball('ff847d',i*.053,.365,.086,.107,.166,.082);break;
    case 'chipmunk':
     ball(f,i*.072,.255,0,.19,.285,.149);
     ball('ffba84',i*.072,.288,.082,.113,.197,.091);break;
    case 'fox':
     rod(f,0,-.12,0,i*.095,.47,0,.339,.135);
     rod(dark,i*.095,.47,0,i*.125,.68,0,.136,.029);
     ball(dark,i*.125,.68,0,.03);
     ball(milk,i*.065,.225,.15,.136,.26,.095);break;
    case 'puppy':
     group(mat(i*.278,-.37,.094,0,0,i*.46),()=>ball('9a4f32',0,0,0,.244,.564,.264));break;
    case 'dragon':
     rod('ffe687',0,.037,0,-i*.06,.738,-.12,.158,.032);
     ball(gold,-i*.06,.738,-.12,.037);
     for(let j=0;j<3;j++){
      group(mat(i*.34,-.19+j*.135,-.088,0,0,-i*(1.8-.49*j)),()=>{
       ball('207698',0,.096,0,.135,.298,.084);
       ball('81fff0',0,.082,.053,.079,.249,.047)
      })
     }break
   }
  });
  if(kind==='chipmunk'){
   for(const [x,color] of [[.235,milk],[.385,cocoa]]){
    group(mat(i*x,1.72,0,0,0,-i*x*.83),()=>ball(color,0,0,0,.062,.642,.699-x*.19))
   }
   ball('ffe5b7',i*.407,1.447,.415,.337,.247,.213)
  }
  if(bird)ball(milk,i*.234,1.553,.405,.405,.435,.291);
  if(kind==='fox')group(mat(i*.366,1.448,.429,0,i*.398,i*.34),()=>ball(milk,0,0,0,.435,.204,.194));
  if(kind==='panda'||kind==='puppy'&&i===1){
   group(mat(i*.323,1.621,.566,0,i*.43,i*.48),()=>ball(kind==='panda'?dark:'bc6b39',0,0,0,.206,.248,.093))
  }
 }
 if(kind==='cat'){
  for(const i of sides)for(let j=0;j<2;j++)rod(cocoa,i*.53,1.51-.074*j,.493,i*.855,1.58-.18*j,.45,.017,.011)
 }
 if(kind==='chipmunk'){
  // Curled plume behind the cockpit.
  group(mat(.44,1.48,-.89,0,.62,-.18),()=>{
   hoop(cocoa,0,0,0,.45,.54,.226,.18,-PI*.58,PI*.87);
   hoop('ffb653',0,0,.161,.45,.54,.084,.18,-PI*.58,PI*.87);
   ball(f,-.31,.18,0,.288,.313,.24)
  })
 }
 if(bird||dragon){
  for(let j=0;j<3;j++){
   group(mat(0,2.311-j*.108,-.13-j*.21,-.36,0,bird?(j-1)*.59:0),()=>{
    ball(bird?'4378dc':'a453e0',0,.102,0,.095,.233,.145)
   })
  }
 }
 if(!bird&&!frog&&kind!=='rabbit'&&!dragon)ball(milk,0,1.483,.52,.417,.257,.193,.19);
 if(!frog)group(mat(0,1.896,0,PI/2-.14),()=>hoop('6a382b',0,0,0,.712,.629,.082));
 function eye(size=1){
  ball(ink,0,0,0,.069*size,.102*size,.038,.06);
  ball(white,-.015,.04,.035,.022*size)
 }
 for(const i of sides){
  ball('723732',i*.748,1.76,-.01,.107,.238,.204);
  ball(gold,i*.804,1.765,-.01,.094,.185,.171,.68);
  if(frog){
   group(mat(i*.373,2.086,.254,0,i*.174),()=>{
    ball(f,0,0,0,.345,.36,.291);
    hoop(gold,0,0,.183,.27,.27,.042,.86);
    ball(milk,0,0,.194,.237,.237,.117);
    group(mat(0,0,.306),()=>eye(1.54))
   });
   ball('ff9997',i*.479,1.629,.548,.118,.071,.042);
   ball('36855a',i*.08,1.729,.683,.026,.035,.017);
   continue
  }
  const patch=kind==='panda'||kind==='puppy'&&i===1;
  group(mat(i*.306,1.605,bird?.697:patch?.672:.622,0,i*.355),()=>{
   if(kind==='panda')ball('594966',0,0,-.015,.106,.14,.025);
   eye();
   ball('ff96a1',i*.135,-.127,-.057,.117,.064,.032,.15)
  });
  group(mat(i*.303,2.081,.448,-.48,i*.379,-i*.09),()=>{
   ball('67342b',0,0,0,.312,.296,.119);
   hoop('ffb42b',0,0,.076,.248,.237,.054,.92);
   ball('183863',0,0,.087,.23,.223,.086,.9);
   ball('4285ad',0,-.092,.127,.164,.094,.036,.44);
   ball('a5efff',-.076,.085,.154,.077,.034,.014)
  })
 }
 if(frog){
  hoop('384742',0,1.564,.653,.219,.102,.017,.1,PI,T,20);return
 }
 ball(gold,0,2.104,.536,.102,.045,.054);
 if(bird){
  ball('ed7223',0,1.424,.733,.156,.069,.119);
  ball(gold,0,1.495,.739,.196,.095,.144);return
 }
 if(dragon){
  ball('b9ffe0',0,1.439,.606,.361,.218,.198);
  for(const i of sides)ball('216580',i*.11,1.5,.791,.032,.042,.02);
  hoop(ink,0,1.394,.789,.114,.055,.012,.1,PI,T,16);return
 }
 if(kind==='chipmunk')for(const i of sides)ball(white,i*.036,1.409,.711,.034,.061,.028);
 if(kind==='puppy')ball('ff6483',0,1.406,.707,.069,.086,.031);
 const nose=kind==='puppy'||kind==='fox'||kind==='panda';
 ball(nose?ink:'64302e',0,1.548,.707,nose?.086:.046,nose?.054:.032,.038);
 for(const i of sides)hoop(ink,i*.057,1.513,.716,.057,.05,.012,.1,PI,T,13)
}
// Only build full-detail aircraft for pilots seen up close.
const prop=build(propeller),hangar=[],rivals=[];
function pilotMesh(id){
 const parts=hangar[id]??={};
 return parts.pilot??=build(()=>animal(id))
}
function rivalMesh(id){
 return rivals[id]??=build(()=>{
  airframe(id);group(mat(0,0,-.18),()=>animal(id))
 },.39)
}
function plane(id,m,time,show=false,boost=false){
 const pilot=pilotMesh(id),parts=hangar[id];
 parts.body??=build(()=>airframe(id));
 parts.scarf??=build(()=>{
  for(let j=0;j<2;j++)group(mat(0,1.1,-.36,.29+j*.28,.28+j*.19),()=>ball(CloudRace.pilots[id].scarf,0,0,-.72,.172,.067,.989))
 });
 draw(parts.body,m);draw(pilot,mul(m,mat(0,.018*sin(time*3),-.18,0,show?.39+sin(time*1.3)*.08:0,show?.055*sin(time*2):0)));
 draw(prop,mul(m,mat(0,0,0,0,0,time*(show?4.8:24))));
 draw(parts.scarf,mul(m,mat(0,0,0,.087*sin(time*(boost?21:10)))))
}

function island(mill){
 rod('a46c55',0,-4,0,0,-.56,0,.77,3.75,.05,18);
 for(let i=0;i<13;i++){
  let a=T*i/13;
  ball(i%2?'bf8058':'a77059',2.49*sin(a),-1.61,2.49*cos(a),1.12,1.44+sin(i*7)*.68,1.12,.05,14);
  ball(i%3?'76cd47':'97dd49',3.16*sin(a),-.22,3.16*cos(a),1.07,.698,1.07,.1,13);
 }
 ball('a2de45',0,-.04,0,4.02,.86,4.02,.07);
 for(let i=0;i<9;i++)group(mat((i%2?1:-1)*(1.55+i%3*.64),.49,3*sin(9*i)*.77,0,0,0,.58+.24*cos(i*3)),()=>{
  rod('8d573d',0,0,0,0,1.4,0,.166);
  for(let j=0;j<3;j++)ball(['239b70','33bc68','78d64c'][j],0,1+j*.55,0,.84-j*.17,.82,.84-j*.17,.1,15)
 });
 if(mill){
 rod(milk,0,.5,0,0,3.75,0,1,.665);
 rod('f24434',0,3.7,0,0,5.09,0,1.06,.08);
 ball(gold,0,5.08,0,.148);
 ball('683e37',0,1.22,.925,.305,.57,.09);
 for(let i of [-1,1])ball(navy,i*.442,2.2,.712,.145,.264,.071);
 for(let i=0;i<4;i++)group(mat(0,3.51,.936,0,0,PI*(i*.5+.17)),()=>{
 rod('774931',0,0,0,0,2.01,0,.072);
 ball(milk,.15,1.39,0,.24,.91,.07)
 });
 ball('d64026',0,3.51,1,.274);
 }else{
 ball('5cc458',0,.76,0,2.39,1.04,2.21);
 ball('55bc51',.78,1.08,0,1.35,1.55,1.27)
 }
}
const islands=[build(()=>island(false),.55),build(()=>island(true),.55)];
function balloon(c){
 ball(c,0,0,0,1.109,1.34,1.109,.3,32);
 for(let i=0;i<12;i++){
 let a=T*i/12;
 group(mat(0,0,0,0,a),()=>ball(i%2?milk:c,0,0,.71,.365,1.28,.478,.23,22))
 }
 rod('97603f',0,-1.98,0,0,-1.61,0,.246,.316);rod(gold,0,-1.69,0,0,-1.59,0,.337);
 for(let i of [-1,1])rod('805339',i*.25,-1.64,0,i*.478,-.94,0,.023);
 ball(c,0,-.999,0,.62,.3,.62)
}
const balloons=['fb4750','ffab1e','744af3'].map(c=>build(()=>balloon(c),.62));
const puff=build(()=>{
 for(let i of [-1,1])ball('f6faff',i*1.9,-.28,0,1.54,1.1,1.37,.02,16);
 ball(white,-.43,.19,0,1.68,1.73,1.67,.01,16);
 ball('fffeff',.967,-.017,0,1.58,1.38,1.47,.01,16)
},.63);
const gates=[gold,'2aeed1','fc6679'].map(c=>build(()=>{
 hoop(c,0,0,0,5,5,.347,.92);
 hoop(milk,0,0,0,4.737,4.737,.117);
 for(let j=0;j<8;j++){
 let a=j*T/8;
 hoop(white,0,0,0,5,5,.363,.56,a-.098,a+.098,7);
 }
 ball(navy,0,5,0,.897,.897,.38);star(yellow,0,5,.406,.69)
},.82));
const finishGate=build(()=>{
 for(let i of [-1,1])rod(red,i*18,-17,0,i*18,16,0,.36);
 for(let i=-12;i<12;i++)for(let j=0;j<2;j++){
 paint((i+j)%2?white:navy);grid(1,1,(a,b)=>vert((i+a)*1.5,12+(j+b)*1.5,0,0,0,1))
 }
});
let W,H,ratio,dpr;
function resize(){
 W=innerWidth;H=innerHeight;ratio=W/H;dpr=Math.min(devicePixelRatio,1.8,2000/Math.max(W,H));
 for(let key of ['world','fx','sky']){
 let a=$(key);a.width=Math.round(W*dpr);a.height=Math.round(H*dpr);
 if(key!=='world')a.getContext('2d').scale(dpr,dpr)
 }
 gl.viewport(0,0,$('world').width,$('world').height);paintSky();weather()
}
function paintSky(){
 const ctx=$('sky').getContext('2d');
 let grad=ctx.createLinearGradient(0,0,0,H);
 route.colors.forEach((c,j)=>grad.addColorStop([0,.32,.55,.7,.82,1][j],'#'+c));
 ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 let seed=76,rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 function cloud(x,y,r,a=1){
 ctx.save();ctx.translate(x,y);ctx.scale(r,r);ctx.globalAlpha=a*(mapId===2?.39:mapId===1?.7:1);
 let fill=ctx.createLinearGradient(0,-1,0,.56);
 fill.addColorStop(0,'#fff');fill.addColorStop(.47,'#f7fdff');fill.addColorStop(1,'#a8daff');
 ctx.fillStyle=fill;ctx.beginPath();
 for(let i=-4;i<=4;i++){let h=(1-abs(i)/5)*(.6+rnd()*.59);ctx.moveTo(i*.51+.34+h*.61,.1-h*.17);ctx.ellipse(i*.51,.1-h*.17,.34+h*.61,h,0,0,T)}
 ctx.moveTo(2.56,.212);ctx.ellipse(0,.212,2.56,.31,0,0,T);ctx.fill();ctx.restore()
 }
 for(let j=0;j<62;j++)cloud(rnd()*W,(.61+rnd()*.28)*H,H*(.025+.083*rnd()),.54);
 cloud(.045*W,.365*H,H*.118,.78);cloud(.975*W,.38*H,H*.155,.83);cloud(.48*W,.51*H,H*.077,.62);
 cloud(.29*W,.087*H,H*.032,.39);cloud(.56*W,.165*H,H*.046,.56);
 cloud(.79*W,.286*H,H*.062,.54);
 for(let j=0;j<16;j++)cloud(rnd()*W,H*(.967+.17*rnd()),H*(.085+.126*rnd()),.87);
 for(let i=0;i<55;i++){
 let x=rnd()*W,y=rnd()*H*.68,l=H*(.02+.14*rnd());
 ctx.strokeStyle='rgba(255,255,255,'+rnd()*.26+')';ctx.lineWidth=rnd()*3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l,y+(y-H*.54)*l/(x>W*.5?W:-W));ctx.stroke()
 }
}
function lens(f,dx=0,dy=0,fog=235){gl.uniform3fv(uMist,route.fog);gl.uniform4f(uLens,f/ratio,f,dx,dy);gl.uniform1f(uFog,fog)}
function lobby(t,id,turn){
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const tall=ratio<.98;
 function place(obj,x,y,w,z,rot=0){
 let k=w*z/2;
 draw(obj,mat((x-.5)*ratio*z,(.5-y)*z,-z,.13,rot,0,k))
 }
 lens(2,0,0,90);
 place(cliffs[mapId],.041,.856,tall?.055:.082,11,.36);
 if(!tall)place(mapId?cliffs[mapId]:islands[0],.382,.773,.024,22,-.63);
 place(cliffs[mapId],.98,.708,tall?.041:.064,18,-.52);
 place(mapId?cliffs[mapId]:islands[0],.856,.899,.035,28);
 place(balloons[0],.062,.197+.013*sin(t),.065,12,t*.1);
 place(balloons[1],.875,.197+.017*cos(t*.86),.046,20,t*.1);
 if(!tall)place(balloons[2],.45,.597+.01*sin(t),.025,29,t*.2);
 place(puff,.553,.934,.075,16);place(puff,.99,.973,.065,14);
 gl.clear(gl.DEPTH_BUFFER_BIT);
 let scale=tall?Math.min(.76*ratio,.406):Math.min(.483*ratio,.808);
 lens(4.4*scale,tall?0:.385,tall?-.158:-.064);
 let m=mat(0,.06*sin(t*1.91),-11.8,.24+.032*cos(t*1.27),-.786+sin(t*.71)*.073+turn,-.354+.061*cos(t*1.46));
 plane(id,m,t,true)
}
addEventListener('resize',resize);


// Draw all portraits into the existing GL buffer in one pass, then restore the sky view.
function portraits(canvases){
 const world=$('world'),cols=5,rows=Math.ceil(canvases.length/cols);
 const size=Math.min(224,Math.floor(world.width/cols),Math.floor(world.height/rows));
 if(size<1)return;
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform4f(uLens,6.65,6.65,0,-.16);gl.uniform1f(uFog,500);
 const atlas=document.createElement('canvas');
 atlas.width=cols*size;atlas.height=rows*size;
 try{
  canvases.forEach((_,i)=>{
   gl.viewport(i%cols*size,world.height-(1+Math.floor(i/cols))*size,size,size);
   draw(pilotMesh(i),mat(0,-1.72,-7.6,.045,-.16,0))
  });
  atlas.getContext('2d').drawImage(world,0,0,atlas.width,atlas.height,0,0,atlas.width,atlas.height);
  canvases.forEach((canvas,i)=>{
   canvas.width=canvas.height=size;
   canvas.getContext('2d').drawImage(atlas,i%cols*size,Math.floor(i/cols)*size,size,size,0,0,size,size)
  })
 }finally{
  gl.viewport(0,0,world.width,world.height);
  lobby(clock,id,turn)
 }
}
