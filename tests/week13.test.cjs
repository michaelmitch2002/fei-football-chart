const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const site=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(site,f),'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
const ctx={};vm.createContext(ctx);
vm.runInContext(read('projection-data.js')+'\nthis.D=projectionData;',ctx);
vm.runInContext(read('projection-engine.js'),ctx);
vm.runInContext(read('personal-data.js')+'\nthis.weeks=weekSnapshots;this.ratings=weeklyRatings;this.h2h=headToHeadSnapshots;',ctx);
const {D,ProjectionEngine:E}=ctx;
assert.equal(D.week,13);assert.equal(D.games.length,0);assert.equal(D.conferences.length,9);assert.equal(Object.keys(D.baseline).length,138);
assert.equal(D.pastResults.length,764);assert.equal(ctx.h2h[12].length,695);assert.equal(ctx.h2h[11].length,629);
assert.equal(Math.max(...Object.keys(ctx.ratings).filter(w=>ctx.weeks[w]&&ctx.h2h[w]).map(Number)),13);
for(const w of [11,12,13]){
 assert.deepEqual(plain(ctx.weeks[w]),JSON.parse(read('data/fei-week'+w+'.json')));
 assert.deepEqual(plain(ctx.ratings[w]),JSON.parse(read('data/fei-ratings-week'+w+'.json')));
}
assert.deepEqual(plain(D.pastResults.slice(0,695)),plain(ctx.h2h[12]));
assert.deepEqual(plain(D.pastResults),plain(ctx.h2h[13]));
const archive=JSON.parse(read('data/head-to-head-results.json')),count=(team,key)=>archive.games.filter(g=>g[key]===team).length;
for(const [team,b] of Object.entries(D.baseline)){
 assert.deepEqual(plain(b.record),[count(team,'winner'),count(team,'loser')],team);
 assert.equal(b.fei,ctx.ratings[13].find(r=>r[0]===team)[1]);
 for(let bmark=0;bmark<3;bmark++)assert.equal(b.sor[bmark],ctx.weeks[13].record.find(r=>r[0]===team)[bmark+1]);
}
const expected={SEC:['Georgia','Texas'],'Big Ten':['Indiana','UCLA'],ACC:['Miami','Wake Forest'],'Big 12':['Texas Tech','Utah'],'Pac-12':['Boise State','San Diego State'],'Conference USA':['Jacksonville State','Liberty'],'Sun Belt':['Georgia Southern','Louisiana Tech'],American:['North Texas','UTSA'],'Mountain West':['New Mexico','North Dakota State']};
const titles={},picks={};
for(const c of D.conferences){
 assert.equal(c.rows.length,1);assert.equal(c.rows[0].matchups.length,1);assert.equal(c.gameIds.length,0);
 const pair=c.rows[0].matchups[0],g=D.championshipGames[pair.id];
 assert.deepEqual([...pair.teams].sort(),expected[c.name].sort());
 assert(g.date>'2026-11-30');assert.equal(g.favoriteSource.kind,'vegas');assert.equal(g.favoriteSource.asOf,'2026-11-30');assert(g.favoriteSource.spread<0);
 titles[c.name]=pair.id;picks[pair.id]=g.favorite;
 for(const b of [0,1,2]){
  const before=E.projected(D,{}, {},b),after=E.projected(D,{[g.id]:g.favorite},{[c.name]:g.id},b);
  for(const r of after){
   const participates=[g.away,g.home].includes(r.team),base=before.find(x=>x.team===r.team);
   assert.equal(r.played,Number(participates));
   assert(Math.abs(r.sor-base.sor-(participates?g.losses[r.team][b]-Number(r.team!==g.favorite):0))<1e-12);
  }
 }
}
for(const b of [0,1,2])for(const weight of [0,.5,1]){
 const rows=E.ranked(D,{}, {},b,weight,false),comparison=vm.runInContext(`buildScores(weeklyRatings[13],weekSnapshots[13].record,${1-weight},${b+1})`,ctx);
 for(const row of rows)assert(Math.abs(row.score-comparison.find(r=>r.team===row.team).score)<1e-12);
 const expectedH2H=vm.runInContext(`applyHeadToHead(buildScores(weeklyRatings[13],weekSnapshots[13].record,${1-weight},${b+1}),headToHeadSnapshots[13]).map(r=>r.team)`,ctx);
 assert.deepEqual(E.ranked(D,{}, {},b,weight,true).map(r=>r.team),expectedH2H);
}
const rows=E.ranked(D,picks,titles,1,.5,true),field=E.playoff(D,rows,picks,titles);
assert(field.ready);assert.equal(field.field.length,12);assert.equal(field.firstOut.length,2);
assert([...field.field,...field.firstOut].every(r=>D.tracked.includes(r.team)&&r.team!=='Ole Miss'));
const outer=read('chart.html'),decode=s=>s.replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const inner=decode(outer.match(/srcdoc="([\s\S]*?)"/)[1]);
assert(inner.includes('<option value="13" selected>Week 13</option>'));
const committee=JSON.parse(inner.match(/const committeeSnapshots=([^\n]+);/)[1]);assert.equal(committee[13].teams.length,25);assert.equal(committee[13].released,'December 1, 2026');assert.equal(committee[13].through,'November 28, 2026');assert.deepEqual(committee,JSON.parse(read('data/committee-snapshots.json')));assert.equal(committee[12].teams.length,25);
for(const script of inner.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(script[1]);
assert(read('personal.js').includes('const latestWeek = Object.keys(weeklyRatings)'));
assert(read('personal.html').includes('Fits use Week 13'));
assert(read('history.html').includes('projection-week12.html'));
assert(read('projection-week12.html').includes('projection-week12-data.js'));
const old={};vm.createContext(old);vm.runInContext(read('projection-week12-data.js')+';this.D=projectionData;',old);
assert.equal(old.D.week,12);assert.equal(old.D.games.length,19);assert.equal(old.D.pastResults.length,695);
assert(read('projection-week12.js').includes('fei-projection-week12-v3'));
// Execute the current controller and actual chart/bracket renderers against a small DOM.
const ids=new Map();class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.events={};this.value='';this.style={};this.options=[{},{},{},{},{}];}
 set id(v){this._id=v;ids.set(v,this);}get id(){return this._id;}
 append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}
 addEventListener(n,fn){this.events[n]=fn;}setAttribute(n,v){this[n]=v;}
 getBoundingClientRect(){return {width:736,height:400,left:0,top:0};}
}
for(const id of ['projection-games','projection-conferences','projection-benchmark','clear-projection','projection-status','projection-caption','projection-weight','projection-h2h','projection-weights','projection-bubbles','projection-playoff','playoff-first-out','playoff-status']){const n=new Element('div');n.id=id;}
ids.get('projection-benchmark').options=[{},{},{},{},{}];
ctx.document={createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),getElementById:id=>ids.get(id)};
const reads=[],writes=[];ctx.localStorage={getItem:k=>{reads.push(k);return null;},setItem:(k,v)=>writes.push(k)};ctx.window=ctx;
for(const f of ['benchmark-data.js','benchmark-model.js','team-logos.js','projection-chart.js','projection-playoff.js','projection.js'])vm.runInContext(read(f),ctx);
assert.deepEqual(reads,['fei-projection-week13-v3']);assert.equal(ids.get('projection-conferences').children.length,9);
assert(ids.get('projection-games').children[0].textContent.includes('No remaining'));
assert(ids.get('playoff-status').textContent.startsWith('Projected 12-team field'));
assert(!ids.has('regular-0'));assert(!ids.has('qualify-0-1'));assert(!ids.has('projection-table'));
ids.get('championship-winner-0').value='Texas';ids.get('championship-winner-0').events.change();
assert(writes.every(k=>k==='fei-projection-week13-v3'));
ids.get('projection-benchmark').value='0';ids.get('projection-benchmark').events.change();assert(ids.get('projection-caption').textContent.includes('Elite'));
ids.get('clear-projection').events.click();assert.equal(ids.get('championship-winner-0').value,'Georgia');
ids.get('projection-weight').value='100';ids.get('projection-weight').events.input();assert.equal(ids.get('projection-weights').textContent,'FEI 100% · SOR 0%');
console.log('PASS: Week 13 data, 138 verified records, historical snapshots, 764 H2H games, nine settled championships, Vegas defaults, both-participant SOR updates, score/H2H parity, published December 1 committee rankings, archived page isolation and live controller events.');
