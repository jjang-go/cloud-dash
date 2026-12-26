'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createLobby}=require('./rooms.js');
const assets=new Map();
for(let name of fs.readdirSync(path.join(__dirname,'../dist'))){
 if(/\.(html|css|js)$/.test(name))assets.set('/'+name,fs.readFileSync(path.join(__dirname,'../dist',name)))
}
function handler(lobby){
 return async(req,res)=>{
  const send=(status,body,type='application/json')=>{
   res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   res.end(Buffer.isBuffer(body)?body:JSON.stringify(body))
  };
  let url=req.url.split('?')[0];
  if(url==='/health')return send(200,{ok:true});
  if(url==='/api'){
   // Clients may be local HTML files or WebViews. Authentication uses a per-seat
   // bearer secret in the body, never a cookie or a room code alone.
   res.setHeader('Access-Control-Allow-Origin','*');
   res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
   res.setHeader('Access-Control-Allow-Headers','Content-Type');
   if(req.method==='OPTIONS')return send(204,null);
   if(req.method!=='POST')return send(405,{error:'POST only'});
   let body='';
   try{
    req.setEncoding('utf8');
    for await(const part of req){body+=part;if(body.length>2048)return send(413,{error:'요청이 너무 큽니다.'})}
    const payload=JSON.parse(body);
    if(!payload||typeof payload.op!=='string')throw Error('잘못된 요청입니다.');
    return send(200,lobby.dispatch(payload))
   }catch(e){return send(400,{error:e instanceof SyntaxError?'JSON 오류':e.message})}
  }
  if(url==='/')url='/index.html';
  if(req.method!=='GET'||!assets.has(url))return send(404,{error:'Not found'});
  return send(200,assets.get(url),url.endsWith('.js')?'text/javascript':url.endsWith('.css')?'text/css':'text/html')
 }
}
if(require.main===module){
 const lobby=createLobby();
 setInterval(()=>lobby.advance(),1000/60).unref();
 const port=Number(process.env.PORT||8080),host=process.env.HOST||'127.0.0.1';
 http.createServer(handler(lobby)).listen(port,host,()=>console.log('Cloud Dash http://'+host+':'+port))
}
module.exports={handler};
