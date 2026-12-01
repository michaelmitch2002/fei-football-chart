const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path'),site=path.resolve(__dirname,'..'),c={};
vm.createContext(c);for(const f of ['personal-data.js','benchmark-data.js','benchmark-model.js','clusters-engine.js'])vm.runInContext(fs.readFileSync(path.join(site,f),'utf8'),c);
vm.runInContext('this.BM=createBenchmarkModel(benchmarkData);this.ratings=weeklyRatings;this.snapshots=weekSnapshots;',c);
const plain=x=>JSON.parse(JSON.stringify(x)),groups=fit=>plain(fit.clusters.map(g=>g.members.map(p=>p.team).sort()).sort((a,b)=>a[0].localeCompare(b[0])));
const fixture=[{team:'A',x:0,y:0},{team:'B',x:0,y:10},{team:'C',x:10,y:0},{team:'D',x:10,y:10}];
assert.deepEqual(groups(c.TeamClusters.fit(fixture,2,{feiWeight:.9})),[['A','B'],['C','D']]);
assert.deepEqual(groups(c.TeamClusters.fit(fixture,2,{feiWeight:.1})),[['A','C'],['B','D']]);
assert.deepEqual(groups(c.TeamClusters.fit(fixture,2,{feiWeight:1})),[['A','B'],['C','D']]);
assert.deepEqual(groups(c.TeamClusters.fit(fixture,2,{feiWeight:0})),[['A','C'],['B','D']]);
for(const week of [11,12,13])for(const benchmark of [1,2,3,4,5]){
 const estimated=benchmark>3,fei=benchmark===4?c.BM.top12(week):.4,records=estimated?c.BM.rows(week,fei):c.snapshots[week].record;
 const points=c.buildScores(c.ratings[week],records,0,estimated?1:benchmark).map(r=>({team:r.team,x:r.feiZ,y:r.sorZ}));
 const baseline=c.TeamClusters.fit(points,23);
 for(const w of [0,.2,.5,.8,1]){
  const fit=c.TeamClusters.fit(points,23,{feiWeight:w}),dist=(a,b)=>w*(a.x-b.x)**2+(1-w)*(a.y-b.y)**2;
  assert.equal(fit.clusters.length,23);assert.equal(new Set(fit.points.map(p=>p.team)).size,138);
  let total=0;
  for(const group of fit.clusters){
   assert(group.members.length>0);assert(Math.abs(group.score-(w*group.x+(1-w)*group.y))<1e-12);
   assert.equal(group.id,fit.clusters.indexOf(group)+1);if(group.id>1)assert(fit.clusters[group.id-2].score>=group.score);
   for(const axis of ['x','y'])assert(Math.abs(group[axis]-group.members.reduce((s,p)=>s+p[axis],0)/group.members.length)<1e-12);
   for(const p of group.members){total+=dist(p,group);assert(dist(p,group)<=Math.min(...fit.clusters.map(g=>dist(p,g)))+1e-10);}
  }
  assert(Math.abs(total-fit.inertia)<1e-10);
  if(w===.5){assert.deepEqual(groups(fit),groups(baseline));assert(Math.abs(fit.inertia-baseline.inertia/2)<1e-10);}
  if(week===13&&benchmark===2)assert.deepEqual(plain(c.TeamClusters.fit([...points].reverse(),23,{feiWeight:w})),plain(fit));
 }
}
assert.throws(()=>c.TeamClusters.fit(fixture,2,{feiWeight:-1}),/weight/);assert.throws(()=>c.TeamClusters.fit(fixture,2,{feiWeight:NaN}),/weight/);
assert.throws(()=>c.TeamClusters.fit(fixture,3,{feiWeight:0}),/weighted axes/);
console.log('PASS: weighted known optima; 75 week/benchmark/weight configurations including 0/100%; nearest weighted centroids, exact objective, unchanged 50/50 partitions, determinism and validation.');
