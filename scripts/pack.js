'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,'dist',file),'utf8');
const html=read('index.html')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
 .replace(/<script src="([\w-]+\.js)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>');
if(/<(?:script|link) [^>]*(?:src|href)="(?!data:)/.test(html))throw Error('external dependency');
for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script);
fs.mkdirSync(path.join(root,'build'),{recursive:true});
fs.writeFileSync(path.join(root,'build','CloudDash.html'),html);
for(const app of ['web','mobile'])fs.writeFileSync(path.join(root,app,'game.generated.js'),'export default '+JSON.stringify(html)+';\n');
console.log('Packed',Buffer.byteLength(html),'bytes');
