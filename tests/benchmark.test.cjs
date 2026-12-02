const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const site=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(site,f),'utf8'),ctx={};vm.createContext(ctx);
for(const file of ['personal-data.js','benchmark-data.js','benchmark-model.js','projection-engine.js'])vm.runInContext(read(file),ctx);
vm.runInContext('this.B=createBenchmarkModel(benchmarkData);this.curves=benchmarkData;this.ratings=weeklyRatings;',ctx);
const B=ctx.B;
for(const [week,fei] of [[11,.94],[12,.95],[13,1.02]]){
 assert.equal(B.top12(week),fei);assert.equal(B.rank(week,fei),12);
 const records=B.rows(week,fei),sos=B.rows(week,fei,'schedule');assert.equal(records.length,138);
 for(const row of records){
  const schedule=sos.find(r=>r[0]===row[0]);assert(Math.abs(schedule[1]-row[1]-ctx.curves[week].losses[row[0]])<1e-12);
  assert(B.rows(week,fei+.05).find(r=>r[0]===row[0])[1]<=row[1]+1e-12);
 }
}
// Identical scoring and residual conventions, including weights and head-to-head.
const target=vm.runInContext('buildScores(weeklyRatings[13],B.rows(13,1.02),.63,1).slice(0,25).map(r=>r.team)',ctx);
for(const h2h of [false,true]){
 const games=vm.runInContext('headToHeadSnapshots[13]',ctx),fit=B.fit(13,target,h2h,true,games);
 const fixture=vm.runInContext('buildScores(weeklyRatings[13],B.rows(13,'+fit.fei+'),0,1)',ctx);
 const mse=ctx.rankMSE(fixture,target,fit.weight,h2h?games:null,true);assert(Math.abs(fit.mse-mse)<1e-12);
 assert(fit.fei>=ctx.curves[13].low&&fit.fei<=ctx.curves[13].high);assert(fit.weight>=0&&fit.weight<=1);
 const fixed=ctx.fitWeight(ctx.ratings[13],B.rows(13,1.02),target,1,h2h?new Set(games.map(([w,l])=>w+'\0'+l)):null,true);
 assert(fit.mse<=fixed.mse+1e-10);assert.equal(fit.rank,B.rank(13,fit.fei));
 console.log('Joint fixture',h2h?'H2H':'score-only','MSE',fit.mse,'FEI',fit.fei,'rank',fit.rank);
}
// Both current and historical projections add expected losses exactly once.
for(const [week,prefix] of [[12,'projection-week12'],[13,'projection']]){
 const c={};vm.createContext(c);for(const f of ['benchmark-data.js','benchmark-model.js',prefix+'-data.js',prefix+'-engine.js'])vm.runInContext(read(f),c);
 vm.runInContext('this.D=projectionData;this.B=createBenchmarkModel(benchmarkData)',c);const D=c.D,E=c.ProjectionEngine;
 const conf=D.conferences.find(c=>c.name==='ACC'),id=conf.rows[0].matchups[0].id,g=D.championshipGames[id];
 const before=E.projected(D,{}, {},3),after=E.projected(D,{[id]:'Miami'},{ACC:id},3);
 for(const team of [g.away,g.home]){
  const a=after.find(r=>r.team===team),b=before.find(r=>r.team===team),increment=c.B.future(week,id,team,c.B.top12(week))-Number(team!=='Miami');
  assert(Math.abs(a.sor-b.sor-increment)<1e-12);assert.equal(a.played,1);
 }
 assert(read(prefix+'.html').includes('benchmark-model.js'));assert(read(prefix+'.html').includes('<option value="3">#12 team · estimated</option>'));
}
// Parse every inlined script and the personal worker built by the real controller.
const decode=s=>s.replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const inner=decode(read('chart.html').match(/srcdoc="([\s\S]*?)"/)[1]);
for(const match of inner.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
assert(inner.includes('id="fei-joint-fit"'));assert(inner.includes('id="fei-custom-fei"'));assert(inner.includes('<option value="4">#12 team'));
const personal=read('personal.js');assert(personal.includes('for(const h2h of [false,true])'));assert(personal.includes('createBenchmarkModel'));
assert(!read('benchmark-data.js').includes('home_coefficient'));assert(!read('benchmark-data.js').includes('"beta"'));
console.log('PASS: weekly #12 FEI, benchmark curves, SOS/SOR arithmetic, continuous joint fit residuals, bounds, top12 baseline guarantee, projections, markup and private-parameter exclusion.');
// Execute the actual personal worker source, including optional joint fits.
const workerExpression=personal.match(/const workerSource = ([\s\S]*?);\n  function cell/)[1];
vm.runInContext('this.actualWorker='+workerExpression+';',ctx);
const messages=[],worker={self:{postMessage:x=>messages.push(x)}};vm.createContext(worker);vm.runInContext(ctx.actualWorker,worker);
const games=vm.runInContext('headToHeadSnapshots[13]',ctx),records=vm.runInContext('weekSnapshots[13].record',ctx);
worker.self.onmessage({data:{week:'13',curves:{13:ctx.curves[13]},ratings:ctx.ratings[13],records,games,teams:target,weighted:true,joint:true}});
const message=messages.find(m=>m.fits);assert(message,JSON.stringify(messages));assert.equal(message.fits.length,12);
assert.equal(messages.filter(m=>m.progress).length,12);assert.equal(message.fits.filter(f=>f.benchmark===4).length,2);assert.equal(message.fits.filter(f=>f.benchmark===5).length,2);
for(const fit of message.fits){
 const chosen=fit.benchmark>3?B.rows(13,fit.fei):records;
 const scored=ctx.buildScores(ctx.ratings[13],chosen,0,fit.benchmark>3?1:fit.benchmark);
 assert(Math.abs(ctx.rankMSE(scored,target,fit.weight,fit.h2h?games:null,true)-fit.mse)<1e-10);
}
console.log('PASS: actual personal-ranking worker completes twelve fits and reproduces every displayed residual.');

for(const [week,fei] of [[11,1.25],[12,1.35],[13,1.33]]){
 assert.equal(B.top4(week),fei);assert.equal(B.rank(week,fei),4);
 assert.equal(fei,[...ctx.ratings[week]].sort((a,b)=>b[1]-a[1])[3][1]);
 const bye=B.rows(week,fei),bubble=B.rows(week,B.top12(week));
 for(const row of bye)assert(row[1]<=bubble.find(r=>r[0]===row[0])[1]+1e-10);
}
assert.equal(message.fits.filter(f=>f.benchmark===6).length,2);
assert(inner.includes('<option value="6">#4 team'));assert(inner.includes('data-fit-row="6"'));assert(inner.includes('metricCol===6?BM.top4(week)'));
for(const [week,prefix] of [[12,'projection-week12'],[13,'projection']]){
 const c={};vm.createContext(c);for(const f of ['benchmark-data.js','benchmark-model.js',prefix+'-data.js',prefix+'-engine.js'])vm.runInContext(read(f),c);
 vm.runInContext('this.D=projectionData;this.B=createBenchmarkModel(benchmarkData)',c);
 const D=c.D,E=c.ProjectionEngine,base=c.B.rows(week,c.B.top4(week)),conf=D.conferences.find(c=>c.name==='ACC'),id=conf.rows[0].matchups[0].id,g=D.championshipGames[id];
 const before=E.projected(D,{}, {},4),after=E.projected(D,{[id]:'Miami'},{ACC:id},4);
 for(const row of before)assert(Math.abs(row.sor-base.find(r=>r[0]===row.team)[1])<1e-12);
 for(const team of [g.away,g.home]){const a=after.find(r=>r.team===team),b=before.find(r=>r.team===team);assert(Math.abs(a.sor-b.sor-(c.B.future(week,id,team,c.B.top4(week))-Number(team!=='Miami')))<1e-12);}
 assert(read(prefix+'.html').includes('<option value="4">#4 team'));assert(read(prefix+'.js').includes('[0,1,2,3,4].includes(saved.benchmark)'));
}
for(const f of ['personal.html','clusters.html','projection.html','projection-week12.html'])assert(read(f).includes('wins above the bye'));
console.log('PASS: weekly #4 FEI; bye reference tougher than bubble; main selector and fit row; personal #4 fits; both projection baselines and championship increments at #4; persisted benchmark and cross-page labels.');
