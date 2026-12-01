/* K-means++ initialization, Lloyd updates, and reproducible multiple starts. */
(function(root){
  function fit(input,k=23,{starts=32,maxIterations=300,seed=20261130,feiWeight=null}={}){
    if(feiWeight!==null&&(!Number.isFinite(feiWeight)||feiWeight<0||feiWeight>1))throw Error('Invalid FEI weight');
    const wx=feiWeight===null?1:feiWeight,wy=feiWeight===null?1:1-feiWeight;
    const distance=(a,b)=>wx*(a.x-b.x)**2+wy*(a.y-b.y)**2;
    const points=input.map(p=>({...p})).sort((a,b)=>a.team.localeCompare(b.team));
    if(!Number.isInteger(k)||k<1||k>points.length)throw Error('Invalid cluster count');
    if(points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw Error('Coordinates must be finite');
    if(new Set(points.map(p=>(wx?p.x:0)+'|'+(wy?p.y:0))).size<k)throw Error('More clusters than distinct profiles on the weighted axes');
    let best;
    for(let start=0;start<starts;start++){
      let state=(seed+Math.imul(start+1,2654435761))>>>0;
      const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
      const centers=[{...points[Math.floor(random()*points.length)]}];
      while(centers.length<k){
        const weights=points.map(p=>Math.min(...centers.map(c=>distance(p,c))));
        let remaining=random()*weights.reduce((a,b)=>a+b,0),index=weights.findIndex(v=>(remaining-=v)<0);
        if(index<0)index=weights.findLastIndex(v=>v>0);
        centers.push({...points[index]});
      }
      let labels=points.map(()=>-1),iterations=0,converged=false;
      for(;iterations<maxIterations;iterations++){
        const next=points.map((p,i)=>{
          let chosen=labels[i]>=0?labels[i]:0,d=distance(p,centers[chosen]);
          for(let j=0;j<k;j++){const candidate=distance(p,centers[j]);if(candidate<d-1e-14){chosen=j;d=candidate;}}
          return chosen;
        });
        const counts=Array(k).fill(0);next.forEach(i=>counts[i]++);
        for(let empty=0;empty<k;empty++)if(!counts[empty]){
          let farthest=-1,error=-1;
          points.forEach((p,i)=>{const d=distance(p,centers[next[i]]);if(counts[next[i]]>1&&d>error){error=d;farthest=i;}});
          if(farthest<0)throw Error('Unable to populate a cluster');
          counts[next[farthest]]--;next[farthest]=empty;counts[empty]++;
        }
        const sums=Array.from({length:k},()=>({x:0,y:0}));
        points.forEach((p,i)=>{sums[next[i]].x+=p.x;sums[next[i]].y+=p.y;});
        sums.forEach((p,i)=>{centers[i]={x:p.x/counts[i],y:p.y/counts[i]};});
        if(next.every((label,i)=>label===labels[i])){labels=next;converged=true;iterations++;break;}
        labels=next;
      }
      if(!converged)continue;
      const inertia=points.reduce((sum,p,i)=>sum+distance(p,centers[labels[i]]),0);
      if(!best||inertia<best.inertia-1e-12)best={centers:centers.map(c=>({...c})),labels:[...labels],inertia,iterations};
    }
    if(!best)throw Error('Clustering did not converge; no results were displayed');
    const order=best.centers.map((c,i)=>({...c,score:feiWeight===null?c.x:wx*c.x+wy*c.y,old:i})).sort((a,b)=>b.score-a.score||b.x-a.x||b.y-a.y||a.old-b.old),mapping=new Map(order.map((c,i)=>[c.old,i]));
    const clusters=order.map((c,i)=>({id:i+1,x:c.x,y:c.y,score:c.score,members:[]}));
    points.forEach((p,i)=>clusters[mapping.get(best.labels[i])].members.push({...p,cluster:mapping.get(best.labels[i])+1}));
    return {clusters,feiWeight,inertia:best.inertia,iterations:best.iterations,starts,k,points:clusters.flatMap(c=>c.members)};
  }
  root.TeamClusters={fit};
})(typeof globalThis==='object'?globalThis:this);
