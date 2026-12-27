// Reproducible offline races for differential testing of the Go simulation.
const Race=require('../dist/engine.js');
const runs=[];
for(let map=0;map<4;map++)for(const teams of [true,false]){
 let seed=43210+map;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const slots=[0,1].map(id=>({id,name:Race.names[id],team:teams?id:-1}));
 const g=Race.create({map,teams,slots,random});
 const checkpoints=[];
 for(let tick=1;!g.state.results&&tick<=6500;tick++){
  g.tick(1/60,[{x:tick%200<100?.65:-.65,y:0,boost:tick%100<45,fire:Math.floor(tick/64)},{auto:true}]);
  if(tick%60===0||g.state.results)checkpoints.push({tick,crew:g.state.crew.map(p=>[p.x,p.y,p.z,p.hits,p.rank,p.uses,p.actions,p.place])});
 }
 runs.push({map,teams,checkpoints,results:g.state.results})
}
process.stdout.write(JSON.stringify(runs))
