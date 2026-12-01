const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path'),site=path.resolve(__dirname,'..'),c={};
vm.createContext(c);for(const f of ['personal-data.js','benchmark-data.js','benchmark-model.js','clusters-pareto.js'])vm.runInContext(fs.readFileSync(path.join(site,f),'utf8'),c);
vm.runInContext('this.BM=createBenchmarkModel(benchmarkData);this.ratings=weeklyRatings;this.snapshots=weekSnapshots;',c);
const plain=x=>JSON.parse(JSON.stringify(x));
const fixture=[{team:'FEI specialist',x:10,y:0},{team:'SOR specialist',x:0,y:10},{team:'Balanced',x:6,y:6},{team:'Weak',x:1,y:1},{team:'Bottom',x:0,y:0}];
const f=c.TeamPareto.fit(fixture,3,.5);assert.deepEqual(plain(f.clusters.map(g=>g.members.map(p=>p.team))),[['Balanced','FEI specialist','SOR specialist'],['Weak'],['Bottom']]);
assert.deepEqual(plain(c.TeamPareto.fit(fixture,1,1).selected.map(p=>p.team)),['FEI specialist']);assert.deepEqual(plain(c.TeamPareto.fit(fixture,1,0).selected.map(p=>p.team)),['SOR specialist']);
const tied=[{team:'B',x:1,y:1},{team:'A',x:1,y:1}];assert.equal(c.TeamPareto.fit(tied,1).selected[0].team,'A');assert.equal(c.TeamPareto.fit(tied,1).clusters.length,1);
for(const week of [11,12,13])for(const benchmark of [1,2,3,4,5]){
 const estimated=benchmark>3,fei=benchmark===4?c.BM.top12(week):.4,records=estimated?c.BM.rows(week,fei):c.snapshots[week].record;
 const points=c.buildScores(c.ratings[week],records,0,estimated?1:benchmark).map(r=>({team:r.team,fei:r.fei,sor:r.sor,x:r.feiZ,y:r.sorZ}));
 for(const weight of [0,.25,.5,.75,1]){
  const fit=c.TeamPareto.fit(points,12,weight);assert.equal(fit.selected.length,12);assert.equal(new Set(fit.points.map(p=>p.team)).size,138);
  const selected=new Set(fit.selected.map(p=>p.team));
  for(const p of fit.points){
   // Independent coordinate comparison: all dominators belong to earlier fronts.
   const dominators=fit.points.filter(q=>q.x>=p.x&&q.y>=p.y&&(q.x>p.x||q.y>p.y));
   assert.equal(p.cluster,dominators.length?1+Math.max(...dominators.map(q=>q.cluster)):1);
   if(selected.has(p.team))for(const q of dominators)assert(selected.has(q.team),'Cannot omit a dominator of a selected team');
   if(p.cluster<fit.cutoffFront)assert(p.selected);if(p.cluster>fit.cutoffFront)assert(!p.selected);
  }
  const cutoff=fit.clusters[fit.cutoffFront-1];for(const yes of cutoff.members.filter(p=>p.selected))for(const no of cutoff.members.filter(p=>!p.selected))assert(yes.score>=no.score);
  assert.deepEqual(plain(c.TeamPareto.fit([...points].reverse(),12,weight)),plain(fit));
 }
}
assert.throws(()=>c.TeamPareto.fit(fixture,0),/count/);assert.throws(()=>c.TeamPareto.fit(fixture,3,2),/weight/);assert.throws(()=>c.TeamPareto.fit([{team:'A',x:NaN,y:0}],1),/finite/);
console.log('PASS: specialist/balanced fronts, exact ties, 75 real-data configurations, 12 selections, dominance preservation, correct fronts, cutoff weights and input-order invariance.');
