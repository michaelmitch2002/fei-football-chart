const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const site=path.resolve(__dirname,'..'),context={};vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(site,'projection-week12-data.js'),'utf8')+'\nglobalThis.data=projectionData;',context);
vm.runInContext(fs.readFileSync(path.join(site,'projection-week12-engine.js'),'utf8'),context);
const D=context.data,E=context.ProjectionEngine,conf=name=>D.conferences.find(c=>c.name===name);
const picks=(teams)=>Object.fromEntries(teams.map(t=>{const g=D.games.find(g=>[g.home,g.away].includes(t));assert(g,t);return [g.id,t];}));
assert.equal(Object.keys(D.baseline).length,138);assert.equal(D.tracked.length,20);assert.equal(new Set(D.tracked).size,20);assert.equal(D.games.length,19);
for(const c of D.conferences){
  for(const row of c.rows){
    assert(row.matchups.length>0);
    for(const pair of row.matchups){
      assert.equal(new Set(pair.teams).size,2);assert(!pair.host || pair.teams.includes(pair.host));
      assert(D.championshipGames[pair.id]);
    }
    const possible=E.possibilities(c,row.results);
    assert.deepEqual([...possible.map(p=>p.id)].sort(),[...new Set(row.matchups.map(p=>p.id))].sort());
    for(const team of c.tracked){
      for(const answer of ['yes','no']){
        const narrowed=E.possibilities(c,row.results,{[team]:answer});
        assert(narrowed.every(p=>p.teams.includes(team)===(answer==='yes')));
      }
    }
  }
}
// SEC loss eliminates Texas, even if all three contenders lose.
let p=picks(['Texas A&M','Vanderbilt','Auburn']);
assert.equal(E.qualification(E.possibilities(conf('SEC'),p),'Texas'),'out');
assert.equal(E.qualification(E.possibilities(conf('SEC'),p),'Georgia'),'in');
assert(E.possibilities(conf('SEC'),p).every(g=>g.teams.includes('Alabama')||g.teams.includes('Tennessee')));
p=picks(['Texas','Tennessee','Alabama']);
assert.equal(E.qualification(E.possibilities(conf('SEC'),p),'Texas'),'conditional');
assert.equal(E.qualification(E.possibilities(conf('SEC'),p,{Texas:'yes'}),'Alabama'),'out');
// UCLA win clinches; a single shared game prevents USC also winning it.
p=picks(['UCLA','Iowa','Indiana','Oregon']);
assert.equal(E.qualification(E.possibilities(conf('Big Ten'),p),'UCLA'),'in');
assert.equal(E.qualification(E.possibilities(conf('Big Ten'),p),'USC'),'out');
assert.equal(E.qualification(E.possibilities(conf('Big 12'),picks(['BYU','TCU'])),'Texas Tech'),'out');
assert.equal(E.qualification(E.possibilities(conf('Big 12'),picks(['BYU','TCU'])),'BYU'),'in');
assert(E.possibilities(conf('American'),picks(['UTSA'])).every(g=>g.host==='UTSA'));
assert(E.possibilities(conf('Mountain West'),picks(['New Mexico'])).every(g=>g.host==='New Mexico'));
assert(E.possibilities(conf('Sun Belt'),picks(['Georgia Southern'])).every(g=>g.host==='Georgia Southern' && g.teams.includes('Georgia Southern')));
// No selections reproduce every published baseline exactly for all benchmarks.
for(let b=0;b<3;b++){
  const baseline=E.projected(D,{}, {},b);
  for(const r of baseline){assert.equal(r.sor,D.baseline[r.team].sor[b]);assert.equal(r.played,0);}
  const game=D.games.find(g=>g.away==='USC'),winner=game.home;
  let rows=E.projected(D,{[game.id]:winner},{},b);
  for(const t of [game.away,game.home]){
    const r=rows.find(r=>r.team===t),loss=Number(t!==winner);
    assert(Math.abs(r.change-(game.losses[t][b]-loss))<1e-10);
    assert.equal(r.record[loss],D.baseline[t].record[loss]+1);
  }
  const c=conf('ACC'),g=D.championshipGames[c.rows[0].matchups[0].id];
  rows=E.projected(D,{[g.id]:'Miami'},{ACC:g.id},b);
  assert.equal(rows.find(r=>r.team==='Miami').played,1);
  assert(Math.abs(rows.find(r=>r.team==='Wake Forest').change-(g.losses['Wake Forest'][b]-1))<1e-10);
}
// An eliminated team's old championship result must not change projected SOR.
p=picks(['TCU','BYU']);const old=Object.values(D.championshipGames).find(g=>g.id.includes('Texas Tech'));
p[old.id]='Texas Tech';assert.equal(E.projected(D,p,{'Big 12':old.id},1).find(r=>r.team==='Texas Tech').played,1);
for(const g of [...D.games,...Object.values(D.championshipGames)]){
  assert([g.away,g.home].includes(g.favorite));
  for(const losses of Object.values(g.losses)){
    assert.equal(losses.length,3);assert(losses.every(x=>x>=.01-1e-6&&x<=.99+1e-6));
    assert(losses[0]<=losses[1] && losses[1]<=losses[2]);
  }
}
// Match the existing rankings page's population standardization and H2H pass.
vm.runInContext(fs.readFileSync(path.join(site,'personal-data.js'),'utf8'),context);
const defaults=E.defaultResults(D);
assert.equal(Object.keys(defaults).length,19);
for(let b=0;b<3;b++)for(const weight of [0,.37,1])for(const h2h of [false,true]){
  const raw=E.projected(D,defaults,{},b);
  const records=raw.map(r=>[r.team,r.sor]);
  const ratings=Object.entries(D.baseline).map(([t,r],i)=>[t,r.fei,i+1]);
  let reference=context.buildScores(ratings,records,1-weight,1);
  if(h2h){
    const results=[...D.pastResults,...D.games.map(g=>[defaults[g.id],defaults[g.id]===g.home?g.away:g.home])];
    reference=context.applyHeadToHead(reference,results);
  }
  const actual=E.ranked(D,defaults,{},b,weight,h2h);
  actual.forEach((r,i)=>{assert.equal(r.team,reference[i].team);assert.equal(r.rank,reference[i].rank);assert(Math.abs(r.score-reference[i].score)<1e-10);});
  assert(Math.abs(actual.reduce((sum,r)=>sum+r.feiZ,0))<1e-10);
  assert(Math.abs(actual.reduce((sum,r)=>sum+r.sorZ,0))<1e-10);
}
// A selected future upset participates in the pass; disabling it restores scores.
const fixture={baseline:{A:{fei:3,sor:[0,0,0],record:[0,0]},B:{fei:2,sor:[0,0,0],record:[0,0]},C:{fei:1,sor:[0,0,0],record:[0,0]}},games:[{id:'B|C',away:'C',home:'B',favorite:'B',losses:{B:[.2,.3,.4],C:[.2,.3,.4]}}],conferences:[],championshipGames:{},pastResults:[]};
assert.equal(E.ranked(fixture,{'B|C':'C'},{},1,1,true).map(r=>r.team).join(','),'A,C,B');
assert.equal(E.ranked(fixture,{'B|C':'C'},{},1,1,false).map(r=>r.team).join(','),'A,B,C');
fixture.pastResults=[['B','A'],['C','B']];
assert.equal(E.ranked(fixture,{}, {},1,1,true).map(r=>r.team).join(','),'B,A,C');
// Dense 138-team layouts remain inside the chart without intersecting marks.
for(const width of [288,736,1072]){
  const rows=E.ranked(D,defaults,{},1,.5,true),layout=E.bubbleLayout(rows,width,D.tracked);
  assert.equal(layout.points.length,138);
  for(const p of layout.points){assert(Number.isFinite(p.x)&&Number.isFinite(p.y));assert(p.x-p.r>=0&&p.x+p.r<=width);assert(p.y-p.r>=0&&p.y+p.r<layout.axisY);}
  for(let i=0;i<layout.points.length;i++)for(let j=i+1;j<layout.points.length;j++){
    const a=layout.points[i],b=layout.points[j];assert(Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r+2.8);
  }
}
// CFP field: four power champions, highest G6 team (not necessarily champion),
// seven at-large slots, top-12 Notre Dame protection, straight seeding and cuts.
const playoffResults={...defaults},playoffTitles={};
for(const name of D.playoff.powerConferences){
  const pair=E.possibilities(conf(name),playoffResults)[0],g=D.championshipGames[pair.id];
  playoffTitles[name]=g.id;playoffResults[g.id]=g.favorite;
}
const playoffRows=E.ranked(D,playoffResults,playoffTitles,1,.5,true);
const playoff=E.playoff(D,playoffRows,playoffResults,playoffTitles);
assert(playoff.ready);assert.equal(playoff.field.length,12);assert.equal(new Set(playoff.field.map(r=>r.team)).size,12);
assert.equal(playoff.firstOut.length,2);
for(const name of D.playoff.powerConferences)if(D.tracked.includes(playoffResults[playoffTitles[name]]))assert(playoff.field.some(r=>r.team===playoffResults[playoffTitles[name]]));
assert(playoff.field.some(r=>r.team===playoffRows.find(r=>D.tracked.includes(r.team)&&D.playoff.groupSix.includes(r.team)).team));
assert.equal(playoff.field.map(r=>r.seed).join(','),'1,2,3,4,5,6,7,8,9,10,11,12');
assert.equal(playoff.firstOut.map(r=>r.team).join(','),playoffRows.filter(r=>D.tracked.includes(r.team)&&!playoff.field.some(f=>f.team===r.team)).slice(0,2).map(r=>r.team).join(','));
assert(!E.playoff(D,playoffRows,playoffResults,{}).ready);
const champions=new Set(Object.values(playoff.champions));
const nonAQ=playoffRows.filter(r=>D.tracked.includes(r.team)&&!champions.has(r.team)&&!D.playoff.groupSix.includes(r.team)&&r.team!=='Notre Dame').slice(0,11);
const nd=playoffRows.find(r=>r.team==='Notre Dame'),front=[...nonAQ,nd],frontNames=new Set(front.map(r=>r.team));
const artificial=[...front,...playoffRows.filter(r=>!frontNames.has(r.team))].map((r,i)=>({...r,rank:i+1}));
const displaced=E.playoff(D,artificial,playoffResults,playoffTitles);
assert(displaced.ready);assert(displaced.field.some(r=>r.team==='Notre Dame'));
assert(displaced.field.filter(r=>r.bid!=='At-large').every(r=>r.seed>4));
assert.equal(displaced.firstOut[0].rank,7);assert.equal(displaced.firstOut[1].rank,8);
// Even an outsider ranked #1 cannot enter the bracket or the first two out.
const outsiderFirst=[playoffRows.find(r=>r.team==='Ole Miss'),...playoffRows.filter(r=>r.team!=='Ole Miss')].map((r,i)=>({...r,rank:i+1}));
const restricted=E.playoff(D,outsiderFirst,playoffResults,playoffTitles);
assert(restricted.ready);
for(const r of [...restricted.field,...restricted.firstOut]){assert(D.tracked.includes(r.team));assert.notEqual(r.team,'Ole Miss');}
assert.equal(playoffRows.length,138);assert(playoffRows.some(r=>r.team==='Ole Miss'));
// An outside conference champion is also excluded; no fake champion is assigned.
const outsideRow=conf('Big Ten').rows.find(r=>r.matchups.some(m=>m.teams.includes('Ohio State')));
const outsidePair=outsideRow.matchups.find(m=>m.teams.includes('Ohio State'));
const outsideResults={...playoffResults,...outsideRow.results,[outsidePair.id]:'Ohio State'};
const outsideTitles={...playoffTitles,'Big Ten':outsidePair.id};
const outsideChampion=E.playoff(D,playoffRows,outsideResults,outsideTitles);
assert(outsideChampion.ready);assert.equal(outsideChampion.champions['Big Ten'],'Ohio State');
assert(outsideChampion.field.every(r=>D.tracked.includes(r.team)));assert(!outsideChampion.field.some(r=>r.team==='Ohio State'));
// Smoke-test the real page code and its event handlers with a minimal DOM.
const ids=new Map();
class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.events={};this.value='';this.style={};this.options=[{},{},{},{},{}];}
  set id(v){this._id=v;ids.set(v,this);}get id(){return this._id;}
  append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}
  addEventListener(name,fn){this.events[name]=fn;}
  setAttribute(name,value){this[name]=value;}
  getBoundingClientRect(){return {width:736,height:400,left:0,top:0};}
}
for(const id of ['projection-games','projection-conferences','projection-benchmark','clear-projection','projection-status','projection-caption','projection-weight','projection-h2h','projection-weights','projection-bubbles','projection-playoff','playoff-first-out','playoff-status']){const n=new Element('div');n.id=id;}
context.document={createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),getElementById:id=>ids.get(id)};
context.localStorage={getItem:()=>null,setItem:()=>{}};context.window=context;
for(const f of ['benchmark-data.js','benchmark-model.js'])vm.runInContext(fs.readFileSync(path.join(site,f),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(site,'team-logos.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(site,'projection-week12-chart.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(site,'projection-week12-playoff.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(site,'projection-week12.js'),'utf8'),context);
assert.equal(ids.get('projection-games').children.length,19);
assert.equal(ids.get('projection-conferences').children.length,9);
assert(!ids.has('projection-table'));
for(let i=0;i<D.games.length;i++){const s=ids.get('regular-'+i);s.value=D.games[i].home;s.events.change();}
assert(ids.get('projection-status').textContent.startsWith('19 of 19'));
ids.get('projection-benchmark').value='0';ids.get('projection-benchmark').events.change();
assert(ids.get('projection-caption').textContent.startsWith('Elite'));
ids.get('clear-projection').events.click();assert(ids.get('projection-status').textContent.startsWith('19 of 19'));for(let i=0;i<D.games.length;i++)assert.equal(ids.get('regular-'+i).value,D.games[i].favorite);
ids.get('projection-weight').value='100';ids.get('projection-weight').events.input();assert.equal(ids.get('projection-weights').textContent,'FEI 100% · SOR 0%');
ids.get('projection-h2h').checked=false;ids.get('projection-h2h').events.change();assert(ids.get('projection-caption').textContent.includes('score-only'));
const panels=ids.get('projection-bubbles').children.filter(n=>n.tagName==='svg');
assert.equal(panels.length,2);
const bubbleTeams=panels.map(panel=>panel.children.filter(n=>n.tagName==='g').map(n=>n['data-team']));
assert.equal(bubbleTeams[0].length,15);assert.equal(bubbleTeams[1].length,5);
assert.deepEqual([...bubbleTeams.flat()].sort(),[...D.tracked].sort());
assert(!ids.has('projection-inspect'));assert(!ids.has('projection-bubble-detail'));
const markup=fs.readFileSync(path.join(site,'projection-week12.html'),'utf8');
assert(!markup.includes('Inspect a team'));assert(!markup.includes('id="projection-table"'));assert(!markup.includes('Projected top 25'));
const orderedIds=['projection-games','projection-conferences','projection-benchmark','projection-weight','projection-bubbles','projection-playoff'];
for(let i=1;i<orderedIds.length;i++)assert(markup.indexOf('id="'+orderedIds[i]+'"')>markup.indexOf('id="'+orderedIds[i-1]+'"'),'Requested section order: '+orderedIds[i]);
assert.equal(ids.get('projection-playoff').children.length,4);
assert.equal(ids.get('playoff-first-out').children.length,2);
assert(ids.get('playoff-status').textContent.includes('championship'));
const byPair=(a,b)=>D.games.find(g=>[g.away,g.home].includes(a)&&[g.away,g.home].includes(b));
for(const g of D.games){assert.equal(g.favoriteSource.kind,'vegas');assert(g.favoriteSource.spread<0);assert(g.favoriteSource.url.startsWith('https://'));}
assert.equal(byPair('USC','UCLA').favorite,'USC');
assert.equal(byPair('UTSA','Tulsa').favorite,'UTSA');
assert.equal(byPair('Louisiana Tech','Georgia Southern').favorite,'Georgia Southern');
const titleGames=Object.values(D.championshipGames);
assert.equal(titleGames.filter(g=>g.favoriteSource.kind==='vegas').length,2);
const cusaGame=titleGames.find(g=>g.id.includes('Jacksonville State')&&g.home==='Liberty');
assert.equal(cusaGame.favoriteSource.kind,'fei');assert.equal(cusaGame.favorite,cusaGame.feiFavorite);
// Both separated graphs share domains derived from the same tracked 20 teams.
for(const width of [288,736,1072]){
 const all=E.ranked(D,defaults,{},1,.5,true),shown=all.filter(r=>D.tracked.includes(r.team));
 const groups=[D.tracked.slice(0,15),D.tracked.slice(15)].map(teams=>E.bubbleLayout(shown.filter(r=>teams.includes(r.team)),width,D.tracked,shown));
 assert.equal(groups[0].low,groups[1].low);assert.equal(groups[0].high,groups[1].high);
 for(const layout of groups)for(const p of layout.points){assert(p.x-p.r>=0&&p.x+p.r<=width);assert(Number.isFinite(p.y));}
}

const accIndex=D.conferences.findIndex(c=>c.name==='ACC'),accGame=D.championshipGames[D.conferences[accIndex].rows[0].matchups[0].id];
assert.equal(ids.get('championship-winner-'+accIndex).value,accGame.favorite);
context.ProjectionPlayoff.render(D,playoffRows,playoffResults,playoffTitles);
assert(ids.get('playoff-status').textContent.startsWith('Projected 12-team'));
const rounds=ids.get('projection-playoff').children;
assert.equal(rounds[0].children[1].children.length,4);assert.equal(rounds[1].children[1].children.length,4);
assert.equal(rounds[2].children[1].children.length,2);assert.equal(rounds[3].children[1].children.length,1);
const firstRoundText=rounds[0].children[1].children.map(c=>c.children[0].textContent);
assert.equal(firstRoundText.join(','),'8 vs. 9 · higher seed hosts,5 vs. 12 · higher seed hosts,7 vs. 10 · higher seed hosts,6 vs. 11 · higher seed hosts');
assert(ids.get('playoff-first-out').children.every(c=>c.children.length===2));
console.log('PASS: 726 conference outcomes; all three benchmarks; shared games; 18 comparisons against existing score/H2H math; projected upsets; Vegas and FEI favorite defaults; no top-25 table; separate 15/5 bubble panels with shared scales; requested section order; playoff bracket; no inspector; mobile/desktop geometry and UI events.');
