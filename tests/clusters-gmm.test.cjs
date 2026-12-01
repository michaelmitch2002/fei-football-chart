const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path'),site=path.resolve(__dirname,'..');
const c={};vm.createContext(c);for(const f of ['personal-data.js','benchmark-data.js','benchmark-model.js','clusters-engine.js','clusters-gmm.js'])vm.runInContext(fs.readFileSync(path.join(site,f),'utf8'),c);
vm.runInContext('this.BM=createBenchmarkModel(benchmarkData);this.ratings=weeklyRatings;this.snapshots=weekSnapshots;',c);
function validate(fit){
 assert.equal(fit.clusters.length,fit.k);assert.equal(new Set(fit.points.map(p=>p.team)).size,fit.points.length);assert(fit.converged);assert(Number.isFinite(fit.logLikelihood));
 assert(Math.abs(fit.clusters.reduce((s,g)=>s+g.weight,0)-1)<1e-10);
 for(const g of fit.clusters){assert(g.weight>0);assert(g.covariance.xx>=fit.regularization-1e-12);assert(g.covariance.yy>=fit.regularization-1e-12);assert(g.covariance.xx*g.covariance.yy-g.covariance.xy**2>0);}
 let independentLikelihood=0;
 for(const p of fit.points){
  assert.equal(p.probabilities.length,fit.k);assert(p.probabilities.every(v=>v>=0&&v<=1));assert(Math.abs(p.probabilities.reduce((s,v)=>s+v,0)-1)<1e-10);
  assert.equal(p.probability,p.probabilities[p.cluster-1]);assert(p.probability>=Math.max(...p.probabilities)-1e-12);
  const density=fit.clusters.map(g=>{const dx=p.x-g.x,dy=p.y-g.y,{xx,xy,yy}=g.covariance,det=xx*yy-xy*xy;return g.weight*Math.exp(-.5*(yy*dx*dx-2*xy*dx*dy+xx*dy*dy)/det)/(2*Math.PI*Math.sqrt(det));});
  const sum=density.reduce((s,v)=>s+v,0);independentLikelihood+=Math.log(sum);
  density.forEach((v,j)=>assert(Math.abs(v/sum-p.probabilities[j])<1e-10));
 }
 assert(Math.abs(independentLikelihood-fit.logLikelihood)<1e-8);
}
for(const week of [11,12,13])for(const benchmark of [1,2,3,4,5]){
 const estimated=benchmark>3,fei=benchmark===4?c.BM.top12(week):.4,records=estimated?c.BM.rows(week,fei):c.snapshots[week].record;
 const points=c.buildScores(c.ratings[week],records,0,estimated?1:benchmark).map(r=>({team:r.team,fei:r.fei,sor:r.sor,x:r.feiZ,y:r.sorZ}));
 const fit=c.GaussianMixture.fit(points,23);assert.equal(fit.points.length,138);validate(fit);
 const single=c.GaussianMixture.fit(points,23,{starts:1});assert(fit.logLikelihood>=single.logLikelihood-1e-10);
 if(week===13&&benchmark===2)assert.deepEqual(JSON.parse(JSON.stringify(c.GaussianMixture.fit([...points].reverse(),23))),JSON.parse(JSON.stringify(fit)));
}
const points=[{team:'A',x:0,y:0},{team:'B',x:2,y:0},{team:'C',x:0,y:2},{team:'D',x:2,y:2}],one=c.GaussianMixture.fit(points,1);validate(one);
assert(Math.abs(one.clusters[0].x-1)<1e-12);assert(Math.abs(one.clusters[0].y-1)<1e-12);assert(Math.abs(one.clusters[0].covariance.xx-1.001)<1e-12);assert(Math.abs(one.clusters[0].covariance.xy)<1e-12);
assert.throws(()=>c.GaussianMixture.fit(points,5),/Invalid/);assert.throws(()=>c.GaussianMixture.fit(points,2,{regularization:0}),/regularization/);
console.log('PASS: all 15 Gaussian mixture configurations; 23 components; unique hard assignments; normalized posterior probabilities; positive definite covariance; independently reproduced likelihoods; multiple starts; deterministic results; single-Gaussian moments and input validation.');
