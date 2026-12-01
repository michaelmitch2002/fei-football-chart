/* Non-dominated sorting: higher FEI and higher SOR are preferable. */
(function(root){
  'use strict';
  const dominates=(a,b)=>a.x>=b.x&&a.y>=b.y&&(a.x>b.x||a.y>b.y);
  function fit(input,count=12,feiWeight=.5){
    if(!Number.isInteger(count)||count<1||count>input.length)throw Error('Invalid selection count');
    if(!Number.isFinite(feiWeight)||feiWeight<0||feiWeight>1)throw Error('Invalid FEI weight');
    if(input.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw Error('Coordinates must be finite');
    if(new Set(input.map(p=>p.team)).size!==input.length)throw Error('Team names must be unique');
    let remaining=input.map(p=>({...p,score:feiWeight*p.x+(1-feiWeight)*p.y})),slots=count;
    const clusters=[],selected=[];
    while(remaining.length){
      const members=remaining.filter(p=>!remaining.some(q=>dominates(q,p)))
        .sort((a,b)=>b.score-a.score||a.team.localeCompare(b.team));
      const id=clusters.length+1,taken=Math.min(slots,members.length);
      members.forEach((p,i)=>{p.cluster=id;p.selected=i<taken;if(p.selected){p.selectionRank=selected.length+1;selected.push(p);}});
      clusters.push({id,members,x:members.reduce((s,p)=>s+p.x,0)/members.length,y:members.reduce((s,p)=>s+p.y,0)/members.length,selectedCount:taken,partial:taken>0&&taken<members.length});
      slots-=taken;const names=new Set(members.map(p=>p.team));remaining=remaining.filter(p=>!names.has(p.team));
    }
    return {method:'pareto',clusters,points:clusters.flatMap(c=>c.members),selected,count,feiWeight,cutoffFront:selected.at(-1).cluster};
  }
  root.TeamPareto={fit,dominates};
})(globalThis);
