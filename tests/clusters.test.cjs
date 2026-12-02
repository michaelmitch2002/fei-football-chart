const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path'),site=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(site,f),'utf8');
const c={};vm.createContext(c);for(const file of ['personal-data.js','benchmark-data.js','benchmark-model.js','clusters-engine.js'])vm.runInContext(read(file),c);
vm.runInContext('this.BM=createBenchmarkModel(benchmarkData);this.ratings=weeklyRatings;this.snapshots=weekSnapshots;',c);
const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
for(const week of [11,12,13])for(const benchmark of [1,2,3,4,5]){
 const estimated=benchmark>3,fei=benchmark===4?c.BM.top12(week):.4;
 const records=estimated?c.BM.rows(week,fei):c.snapshots[week].record;
 const points=c.buildScores(c.ratings[week],records,0,estimated?1:benchmark).map(r=>({team:r.team,fei:r.fei,sor:r.sor,x:r.feiZ,y:r.sorZ}));
 const fit=c.TeamClusters.fit(points,23);assert.equal(fit.clusters.length,23);assert.equal(fit.points.length,138);assert.equal(new Set(fit.points.map(p=>p.team)).size,138);
 let inertia=0;
 for(const cluster of fit.clusters){
  assert(cluster.members.length>0);
  for(const axis of ['x','y'])assert(Math.abs(cluster[axis]-cluster.members.reduce((s,p)=>s+p[axis],0)/cluster.members.length)<1e-12);
  for(const point of cluster.members){const d=distance(point,cluster);assert(d<=Math.min(...fit.clusters.map(other=>distance(point,other)))+1e-10);inertia+=d;}
 }
 assert(Math.abs(fit.inertia-inertia)<1e-10);
 for(const axis of ['x','y']){assert(Math.abs(points.reduce((s,p)=>s+p[axis],0))<1e-10);assert(Math.abs(points.reduce((s,p)=>s+p[axis]**2,0)/138-1)<1e-10);}
 const single=c.TeamClusters.fit(points,23,{starts:1});assert(fit.inertia<=single.inertia+1e-12);
 if(week===13&&benchmark===2)assert.deepEqual(JSON.parse(JSON.stringify(c.TeamClusters.fit([...points].reverse(),23))),JSON.parse(JSON.stringify(fit)));
}
const fixture=[{team:'A',x:0,y:0},{team:'B',x:0,y:1},{team:'C',x:10,y:10},{team:'D',x:10,y:11}];
assert(Math.abs(c.TeamClusters.fit(fixture,2).inertia-1)<1e-12);
assert.throws(()=>c.TeamClusters.fit([{team:'A',x:0,y:0},{team:'B',x:0,y:0}],2),/distinct/);
assert.throws(()=>c.TeamClusters.fit(fixture,5),/Invalid/);
assert.throws(()=>c.TeamClusters.fit([{team:'A',x:NaN,y:0}],1),/finite/);
// Execute the actual page renderer and controls with a small DOM.
const ids=new Map();class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.events={};this.value='';this.style={setProperty(){}};this.options=[];}
 append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}
 addEventListener(name,fn){this.events[name]=fn;}setAttribute(name,value){this[name]=value;}remove(){}
}
for(const id of ['cluster-algorithm','cluster-week','cluster-benchmark','cluster-focus','cluster-custom-field','cluster-custom-fei','cluster-chart','cluster-detail','cluster-list','cluster-method','cluster-status','cluster-error','cluster-plot-description','cluster-focus-label','pareto-controls','pareto-selection','cluster-membership-title','cluster-membership-note','pareto-table','pareto-weight-label','pareto-cutoff','pareto-weight','kmeans-controls','kmeans-weight','kmeans-weight-label'])ids.set(id,new Element('div'));
ids.get('cluster-benchmark').options=Array.from({length:6},()=>({}));ids.get('cluster-week').value='13';ids.get('cluster-benchmark').value='2';
c.document={getElementById:id=>ids.get(id),createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};
for(const file of ['team-logos.js','clusters-gmm.js','clusters-pareto.js','clusters.js'])vm.runInContext(read(file),c);
assert.equal(ids.get('cluster-list').children.length,23);assert(ids.get('cluster-status').textContent.includes('138 teams · 23 clusters'));
let svg=ids.get('cluster-chart').children[0];assert.equal(svg.children.filter(e=>e.class==='team-mark').length,138);assert.equal(svg.children.filter(e=>e.role==='img').length,23);
ids.get('cluster-focus').value='1';ids.get('cluster-focus').events.change();assert(ids.get('cluster-list').children[0].className.includes('selected-card'));
ids.get('cluster-week').value='11';ids.get('cluster-week').events.change();assert(ids.get('cluster-status').textContent.startsWith('Week 11'));
ids.get('cluster-benchmark').value='4';ids.get('cluster-benchmark').events.change();assert(ids.get('cluster-method').textContent.includes('0.940'));
ids.get('cluster-benchmark').value='5';ids.get('cluster-benchmark').events.change();assert.equal(ids.get('cluster-custom-field').hidden,false);
ids.get('cluster-custom-fei').value='999';ids.get('cluster-custom-fei').events.change();assert(Number(ids.get('cluster-custom-fei').value)<=c.BM.bounds(11)[1]);
console.log('PASS: all 15 week/benchmark configurations; 23 nonempty clusters; unique membership; exact centroids and inertia; nearest-center assignments; deterministic starts; standardization; known optimum; validation and page events.');
ids.get('cluster-week').value='13';ids.get('cluster-week').events.change();ids.get('cluster-benchmark').value='2';ids.get('cluster-benchmark').events.change();
ids.get('cluster-algorithm').value='gmm';ids.get('cluster-algorithm').events.change();
assert(ids.get('cluster-status').textContent.includes('23 Gaussian components'));assert(ids.get('cluster-status').textContent.includes('average log likelihood'));assert.equal(ids.get('cluster-list').children.length,23);
svg=ids.get('cluster-chart').children[0];assert.equal(svg.children.find(e=>e['clip-path']==='url(#cluster-contour-clip)').children.length,23);
const mark=svg.children.find(e=>e.class==='team-mark');mark.events.click();assert(ids.get('cluster-detail').textContent.includes('membership'));
ids.get('cluster-focus').value='1';ids.get('cluster-focus').events.change();assert(ids.get('cluster-list').children[0].className.includes('selected-card'));
ids.get('cluster-algorithm').value='kmeans';ids.get('cluster-algorithm').events.change();assert(ids.get('cluster-status').textContent.includes('within-cluster sum of squares'));assert(!ids.get('cluster-detail').textContent.includes('membership'));
console.log('PASS: method selector switches between K-means and Gaussian mixture, renders 23 covariance contours, shows probabilities and preserves clustering controls.');

ids.get('cluster-algorithm').value='pareto';ids.get('cluster-algorithm').events.change();
assert(ids.get('cluster-status').textContent.includes('12 selected'));assert.equal(ids.get('pareto-table').children.length,12);assert.equal(ids.get('pareto-controls').hidden,false);
svg=ids.get('cluster-chart').children[0];assert.equal(svg.children.filter(e=>e.class==='team-mark').length,138);assert.equal(svg.children.filter(e=>e.role==='img').length,0);
assert.equal(svg.children.filter(e=>e.class==='team-mark'&&e.children.find(c=>c.tagName==='circle')['stroke-width']===5).length,12);
ids.get('pareto-weight').value='100';ids.get('pareto-weight').events.input();assert.equal(ids.get('pareto-weight-label').textContent,'FEI 100% · SOR 0%');assert.equal(ids.get('pareto-table').children.length,12);
ids.get('cluster-algorithm').value='kmeans';ids.get('cluster-algorithm').events.change();assert.equal(ids.get('pareto-controls').hidden,true);assert.equal(ids.get('cluster-list').children.length,23);
console.log('PASS: Pareto selection, 12 highlighted logos/table rows, weight slider, front controls and return to K-means.');

ids.get('kmeans-weight').value='80';ids.get('kmeans-weight').events.input();
assert.equal(ids.get('kmeans-weight-label').textContent,'FEI 80% · SOR 20%');assert.equal(ids.get('cluster-list').children.length,23);assert.equal(ids.get('kmeans-controls').hidden,false);assert(ids.get('cluster-method').textContent.includes('FEI 80%'));
ids.get('cluster-algorithm').value='gmm';ids.get('cluster-algorithm').events.change();assert.equal(ids.get('kmeans-controls').hidden,true);assert(ids.get('cluster-status').textContent.includes('23 Gaussian components'));
ids.get('cluster-algorithm').value='pareto';ids.get('cluster-algorithm').events.change();assert.equal(ids.get('kmeans-controls').hidden,true);assert.equal(ids.get('pareto-table').children.length,12);
ids.get('cluster-algorithm').value='kmeans';ids.get('cluster-algorithm').events.change();assert.equal(ids.get('kmeans-weight-label').textContent,'FEI 80% · SOR 20%');
console.log('PASS: K-means axis slider recalculates, preserves its weight, and hides for Gaussian mixture and Pareto.');

ids.get('cluster-benchmark').value='6';ids.get('cluster-benchmark').events.change();assert(ids.get('cluster-method').textContent.includes('wins above the bye'));assert(ids.get('cluster-method').textContent.includes('1.330'));assert.equal(ids.get('cluster-list').children.length,23);assert.equal(ids.get('cluster-custom-field').hidden,true);
console.log('PASS: #4 FEI benchmark in clustering uses Week 13 reference and keeps custom input hidden.');
