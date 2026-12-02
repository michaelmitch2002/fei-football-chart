/* Interpolate frozen expected-loss outputs; no private probability coefficients. */
function createBenchmarkModel(data){
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function at(w,values,fei){const p=clamp((fei-w.low)/w.step,0,values.length-1),i=Math.floor(p),j=Math.min(i+1,values.length-1);return values[i]+(values[j]-values[i])*(p-i);}
  function values(week,fei,kind='record'){
    const w=data[week];return w.ratings.map(([team])=>[team,at(w,w.expected[team],fei)-(kind==='record'?w.losses[team]:0)]);
  }
  function rows(week,fei,kind='record'){
    const v=values(week,fei,kind);return v.map(([team,x])=>{const rank=1+v.filter(([,y])=>y>x+1e-10).length;return [team,x,x,x,rank,rank,rank];});
  }
  function rank(week,fei){return 1+data[week].ratings.filter(([,v])=>v>fei+1e-10).length;}
  function fit(week,targets,headToHead=false,weighted=false,games=[]){
    if(!targets.length)return null;
    const w=data[week],teams=w.ratings.map(r=>r[0]),indices=new Map(teams.map((t,i)=>[t,i]));
    if(targets.some(t=>!indices.has(t)))throw Error('Unknown target team');
    const z=v=>{const m=v.reduce((a,b)=>a+b,0)/v.length,s=Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length);return v.map(x=>s?(x-m)/s:0);};
    const f=z(w.ratings.map(r=>r[1])),target=targets.map(t=>indices.get(t));
    const weights=targets.map((_,i)=>weighted?1/Math.sqrt(i+1):1),total=weights.reduce((a,b)=>a+b,0);
    const wins=new Set(games.map(([a,b])=>a+'\0'+b));let evaluations=0;
    function evaluate(p){
      const fei=clamp(p[0],w.low,w.high),weight=clamp(p[1],0,1),s=z(values(week,fei).map(r=>r[1]));
      const rawScores=f.map((x,i)=>(1-weight)*x+weight*s[i]);
      const scores=rawScores.map(x=>Math.round(x*1e12));
      const order=teams.map((_,i)=>i).sort((a,b)=>rawScores[b]-rawScores[a]||teams[a].localeCompare(teams[b]));
      if(headToHead)for(let i=0;i<order.length-1;i++)if(wins.has(teams[order[i+1]]+'\0'+teams[order[i]]))[order[i],order[i+1]]=[order[i+1],order[i]];
      const ranks=[];let previous,r=0;order.forEach((idx,i)=>{if(headToHead||scores[idx]!==previous)r=i+1;ranks[idx]=r;previous=scores[idx];});
      evaluations++;return {fei,weight,mse:target.reduce((sum,idx,i)=>sum+weights[i]*(ranks[idx]-i-1)**2,0)/(2*total)};
    }
    // Deterministic differential evolution plus local pattern refinement.
    // Rank residuals are discontinuous: gradient least-squares is unsuitable.
    let seed=19790131;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const better=(a,b)=>a.mse<b.mse-1e-12||(Math.abs(a.mse-b.mse)<1e-12&&Math.abs(a.fei-w.top12)<Math.abs(b.fei-w.top12));
    let population=[];
    for(let i=0;i<40;i++)population.push(evaluate([i<4?[w.top12,clamp(1.2,w.low,w.high),clamp(.6,w.low,w.high),clamp(0,w.low,w.high)][i]:w.low+random()*(w.high-w.low),random()]));
    let best=population.reduce((a,b)=>better(a,b)?a:b);
    // Include coarse coverage to reduce dependence on any one starting point.
    for(let i=0;i<=24;i++)for(let j=0;j<=20;j++){const x=evaluate([w.low+(w.high-w.low)*i/24,j/20]);if(better(x,best))best=x;}
    if(typeof fitWeight==='function'){
      const fixed=fitWeight(w.ratings,rows(week,w.top12),targets,1,headToHead?wins:null,weighted);
      const candidate=evaluate([w.top12,fixed.weight]);if(candidate.mse<=best.mse+1e-12)best=candidate;
    }
    population[0]=best;
    for(let generation=0;generation<150;generation++)for(let i=0;i<population.length;i++){
      const selected=[];while(selected.length<3){const j=Math.floor(random()*population.length);if(j!==i&&!selected.includes(j))selected.push(j);}
      const [a,b,c]=selected.map(j=>population[j]);
      const trial=evaluate([random()<.85?a.fei+.75*(b.fei-c.fei):population[i].fei,random()<.85?a.weight+.75*(b.weight-c.weight):population[i].weight]);
      if(better(trial,population[i]))population[i]=trial;if(better(trial,best))best=trial;
    }
    for(let step=(w.high-w.low)/32,ws=.04;step>.00005;step/=2,ws/=2){
      for(let pass=0;pass<8;pass++){let moved=false;for(const dx of [-step,0,step])for(const dy of [-ws,0,ws]){const x=evaluate([best.fei+dx,best.weight+dy]);if(better(x,best)){best=x;moved=true;}}if(!moved)break;}
    }
    // At the chosen FEI, retain the existing exact optimization over w.
    if(typeof fitWeight==='function'){
      const exact=fitWeight(w.ratings,rows(week,best.fei),targets,1,headToHead?wins:null,weighted);
      const candidate=evaluate([best.fei,exact.weight]);if(candidate.mse<=best.mse+1e-12)best=candidate;
    }
    return {...best,rank:rank(week,best.fei),evaluations,approximate:true,bounds:[w.low,w.high]};
  }
  return {rows,rank,fit,top12:week=>data[week].top12,top4:week=>data[week].ratings.map(r=>r[1]).sort((a,b)=>b-a)[3],bounds:week=>[data[week].low,data[week].high],future:(week,id,team,fei)=>{const w=data[week],v=w.future[id]?.[team];if(!v)throw Error('Missing future expected-loss lookup');return at(w,v,fei);}};
}
