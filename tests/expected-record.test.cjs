const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path'),site=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(site,f),'utf8'),c={};
vm.createContext(c);for(const f of ['postgame-data.js','expected-record.js','benchmark-data.js','benchmark-model.js'])vm.runInContext(read(f),c);
vm.runInContext('this.D=postgameData;this.BM=createBenchmarkModel(benchmarkData);',c);
const E=c.ExpectedRecord,plain=x=>JSON.parse(JSON.stringify(x));
const records=[['A',2,3,4,1,1,1],['B',2,3,4,2,2,2]],snapshot={teams:{A:{games:3,wins:2,expectedWins:1.7},B:{games:3,wins:1,expectedWins:1.8}}};
const result=E.rows(records,snapshot);assert(Math.abs(result[0][1]-.7)<1e-12);assert(Math.abs(result[1][1]-.8)<1e-12);assert.equal(result[0][4],2);assert.equal(result[1][4],1);assert.equal(records[0][1],2);
assert.throws(()=>E.rows(records,{teams:{}}),/Invalid postgame/);assert.throws(()=>E.rows(records,null),/unavailable/);
const tied=E.rows(records,{teams:{A:{games:3,wins:2,expectedWins:1},B:{games:3,wins:1,expectedWins:1}}});assert.equal(tied[0][4],1);assert.equal(tied[1][4],1);
const archive=JSON.parse(read('data/head-to-head-results.json')).games;
for(const week of [11,12,13]){
 const snapshot=c.D.weeks[week],original=JSON.parse(read(`data/fei-week${week}.json`)),schedule=new Map(original.schedule.map(r=>[r[0],r])),saved=JSON.stringify(original.record);
 const games=archive.filter(g=>g.week<=week);assert.equal(snapshot.through,games.map(g=>g.date).sort().at(-1));assert.equal(Object.keys(snapshot.teams).length,138);
 for(const [team,stats] of Object.entries(snapshot.teams)){
  const wins=games.filter(g=>g.winner===team).length,losses=games.filter(g=>g.loser===team).length;
  assert.equal(stats.wins,wins);assert.equal(stats.games,wins+losses);assert(stats.expectedWins>=0&&stats.expectedWins<=stats.games);
 }
 const adjusted=E.rows(original.schedule,snapshot);assert.equal(adjusted.length,138);
 for(const r of adjusted){const stats=snapshot.teams[r[0]];
  for(const b of [1,2,3]){
   // Independent equivalent formula: benchmark expected losses minus PGWE expected losses.
   const expected=schedule.get(r[0])[b]-(stats.games-stats.expectedWins);assert(Math.abs(r[b]-expected)<1e-10);
   assert.equal(r[b+3],1+adjusted.filter(q=>q[b]>r[b]+1e-10).length);
  }
 }
 for(const fei of [c.BM.top12(week),c.BM.top4(week),.4]){
  const base=c.BM.rows(week,fei,'schedule'),baseline=c.BM.rows(week,fei,'schedule'),byTeam=new Map(baseline.map(r=>[r[0],r[1]])),custom=E.rows(base,snapshot);
  for(const row of custom){const s=snapshot.teams[row[0]];assert(Math.abs(row[1]-(byTeam.get(row[0])-(s.games-s.expectedWins)))<1e-10);}
 }
 assert.equal(JSON.stringify(original.record),saved);
}
assert.deepEqual(plain(c.D),JSON.parse(read('data/postgame-expected-wins.json')));
console.log('PASS: expected SOR sign and known values, reranking/ties, all 414 team-week records reconcile to independent results, all published/custom benchmarks match expected-loss formula, source data and input preservation.');
