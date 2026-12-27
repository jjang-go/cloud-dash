'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,'dist',file),'utf8');
const html=read('index.html')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
 .replace(/<script src="([\w-]+\.js)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>');
if(/<(?:script|link) [^>]*(?:src|href)="(?!data:)/.test(html))throw Error('external dependency');
for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script);
fs.mkdirSync(path.join(root,'build'),{recursive:true});
let standalone=html;
if(process.env.GAME_SERVER_URL){
 const url=new URL(process.env.GAME_SERVER_URL);
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('GAME_SERVER_URL must be an HTTP(S) origin');
 standalone=html.replace('<head>',()=>'<head><script>window.CLOUD_SERVER='+JSON.stringify(url.origin)+';</script>');
}
fs.writeFileSync(path.join(root,'build','CloudDash.html'),standalone);
for(const app of ['web','mobile'])fs.writeFileSync(path.join(root,app,'game.generated.js'),'export default '+JSON.stringify(html)+';\n');
console.log('Packed',Buffer.byteLength(html),'bytes');

// Offline and online use the same route coordinates and item tables.
const {routes,names,weatherItems}=require('../dist/engine.js');
const rules={names,routes:routes.map(({step,line,fork,fork2,moving,bumpers})=>({step,line,fork,fork2,moving,bumpers})),
 items:weatherItems.map(({id,name,tip,odds})=>({id,name,tip,odds}))};
fs.writeFileSync(path.join(root,'server','rules.json'),JSON.stringify(rules,null,2)+'\n');
