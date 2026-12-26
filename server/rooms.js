'use strict';
const {randomBytes,randomInt}=require('node:crypto');
const Race=require('../dist/engine.js');
const fail=msg=>{throw new Error(msg)};
const cleanName=n=>String(n||'').normalize('NFC').replace(/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_ ]/g,'').trim().slice(0,8);
const codeChars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rate=60;
function teamFor(room){
 const blue=room.seats.filter(p=>p.team===0).length;
 return blue<=room.seats.length-blue?0:1
}
function createLobby(now=()=>performance.now()){
 const rooms=new Map();
 function advance(time=now()){
  for(const [code,r] of rooms){
   if(!r.sim){
    r.seats=r.seats.filter(p=>time-p.seen<45000);
    if(!r.seats.length||time-r.born>1800000)rooms.delete(code);
    continue
   }
   if(time-r.start>300000||r.finished&&time-r.finished>120000){rooms.delete(code);continue}
   if(r.finished)continue;
   // The lobby clock uses milliseconds. The simulation consumes seconds.
   const target=Math.floor((time-r.start)*rate/1000);
   while(r.ticks<target&&!r.finished){
    let t=r.start+r.ticks*1000/rate;
    const inputs=r.seats.map(p=>t-p.seen>2500||p.left?{auto:true}:t-p.seen>450?{}:p.input);
    r.sim.tick(1/rate,inputs);r.ticks++;
    if(r.sim.state.results)r.finished=time
   }
  }
 }
 function dispatch(data){
  const time=now();advance(time);
  const op=data.op,code=String(data.code||'').toUpperCase();
  if(op==='ping')return {version:3};
  let room=rooms.get(code),seat;
  if(op==='create'){
   if(rooms.size>=64)fail('방이 가득 찼어요.');
   let id;do{id=Array.from({length:6},()=>codeChars[randomInt(codeChars.length)]).join('')}while(rooms.has(id));
   room={code:id,map:Number.isInteger(data.map)&&Race.routes[data.map]?data.map:0,
     teams:data.teams===true,seats:[],born:time,ticks:0};
   rooms.set(id,room)
  }
  if(!room)fail('방을 찾지 못했어요. 코드를 확인하세요.');
  if(op==='create'||op==='join'){
   if(room.sim)fail('이미 출발한 방이에요.');
   if(room.seats.length>=4)fail('4명이 모두 모였어요.');
   const id=[0,1,2].includes(data.id)?data.id:0;
   let name=cleanName(data.name)||Race.names[id];
   if(room.seats.some(s=>s.name===name))name=name.slice(0,6)+'_'+(room.seats.length+1);
   seat={name,id,team:room.teams?teamFor(room):-1,token:randomBytes(24).toString('hex'),seen:time,seq:0,input:{}};
   room.seats.push(seat)
  }else{
   seat=room.seats.find(p=>p.token===data.token&&!p.left);
   if(!seat)fail('참가 정보가 만료됐어요.');
   if(op==='leave'){
    if(room.sim)seat.left=true;
    else room.seats=room.seats.filter(p=>p!==seat);
    if(room.seats.every(p=>p.left))rooms.delete(room.code);
    return {left:true}
   }
   if(op==='team'){
    if(!room.teams)fail('팀을 변경할 수 없어요.');
    // If the host started during the request, return the locked roster and game.
    if(!room.sim){
     const dest=1-seat.team;
     if(room.seats.filter(p=>p.team===dest).length>=2)fail('상대 팀의 두 자리가 이미 찼어요.');
     seat.team=dest
    }
   }else if(op==='start'){
    if(seat!==room.seats[0])fail('방장만 출발할 수 있어요.');
    if(!room.sim){
     if(room.seats.length<2)fail('친구 한 명 이상이 필요해요.');
     room.sim=Race.create({map:room.map,teams:room.teams,slots:room.seats});
     room.start=time
    }
   }else if(op==='sync'){
    if(Number.isSafeInteger(data.seq)&&data.seq>seat.seq){
     const axis=v=>Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
     seat.seq=data.seq;
     seat.input={x:axis(data.x),y:axis(data.y),boost:data.boost===true,
       fire:Number.isSafeInteger(data.fire)&&data.fire>=0?data.fire:0}
    }
   }else fail('지원하지 않는 요청이에요.');
   seat.seen=time
  }
  const info={code:room.code,me:room.seats.indexOf(seat),teams:room.teams,map:room.map,
    seats:room.seats.map(({name,id,team})=>({name,id,team})),game:room.sim?.state||null};
  if(op==='create'||op==='join')info.token=seat.token;
  return info
 }
 return {dispatch,advance,rooms}
}
module.exports={createLobby,cleanName};
