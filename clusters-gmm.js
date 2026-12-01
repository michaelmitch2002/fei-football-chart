/* Full-covariance Gaussian mixture, fitted by regularized EM in log space. */
(function(root){
  function fit(input,k=23,{starts=8,maxIterations=600,tolerance=1e-6,regularization=.001,seed=20261130}={}){
    if(!(regularization>0)||!Number.isFinite(regularization))throw Error('Covariance regularization must be positive');
    if(!Number.isInteger(starts)||starts<1||!Number.isInteger(maxIterations)||maxIterations<1)throw Error('Invalid fitting settings');
    const points=input.map(p=>({...p})).sort((a,b)=>a.team.localeCompare(b.team)),n=points.length;
    // K-means validates finite data, count and distinct profiles as well.
    function maximize(r){
      const components=[];
      for(let j=0;j<k;j++){
        const mass=r.reduce((s,row)=>s+row[j],0);if(mass<1e-9)return null;
        const x=points.reduce((s,p,i)=>s+r[i][j]*p.x,0)/mass,y=points.reduce((s,p,i)=>s+r[i][j]*p.y,0)/mass;
        let xx=regularization,yy=regularization,xy=0;
        points.forEach((p,i)=>{const weight=r[i][j]/mass;xx+=weight*(p.x-x)**2;yy+=weight*(p.y-y)**2;xy+=weight*(p.x-x)*(p.y-y);});
        components.push({x,y,weight:mass/n,covariance:{xx,xy,yy}});
      }
      return components;
    }
    function expectation(components){
      const prepared=components.map(c=>{const {xx,xy,yy}=c.covariance,det=xx*yy-xy*xy;if(!(det>0)||!(c.weight>0))throw Error('Invalid covariance');return {...c,det,normalizer:Math.log(c.weight)-Math.log(2*Math.PI)-.5*Math.log(det)};});
      let logLikelihood=0;
      const responsibilities=points.map(p=>{
        const logs=prepared.map(c=>{const dx=p.x-c.x,dy=p.y-c.y,{xx,xy,yy}=c.covariance;return c.normalizer-.5*(yy*dx*dx-2*xy*dx*dy+xx*dy*dy)/c.det;});
        const maximum=Math.max(...logs),sum=logs.reduce((s,v)=>s+Math.exp(v-maximum),0),normalizer=maximum+Math.log(sum);
        logLikelihood+=normalizer;return logs.map(v=>Math.exp(v-normalizer));
      });
      return {responsibilities,logLikelihood};
    }
    let best=null;
    for(let start=0;start<starts;start++){
      const initial=root.TeamClusters.fit(points,k,{starts:1,seed:(seed+Math.imul(start,104729))>>>0});
      const labels=new Map(initial.points.map(p=>[p.team,p.cluster-1]));
      let components=maximize(points.map(p=>Array.from({length:k},(_,j)=>Number(labels.get(p.team)===j))));
      let evaluated=expectation(components),converged=false,iterations=0;
      for(;iterations<maxIterations;iterations++){
        const next=maximize(evaluated.responsibilities);if(!next)break;
        const nextEvaluation=expectation(next),change=Math.abs(nextEvaluation.logLikelihood-evaluated.logLikelihood)/n;
        components=next;evaluated=nextEvaluation;
        if(change<tolerance){converged=true;iterations++;break;}
      }
      if(converged&&Number.isFinite(evaluated.logLikelihood)&&(!best||evaluated.logLikelihood>best.logLikelihood+1e-10))best={components,...evaluated,iterations};
    }
    if(!best)throw Error('Gaussian mixture did not converge; no results were displayed');
    const order=best.components.map((c,old)=>({...c,old})).sort((a,b)=>b.x-a.x||b.y-a.y),mapping=new Map(order.map((c,i)=>[c.old,i]));
    const clusters=order.map((c,i)=>({id:i+1,x:c.x,y:c.y,weight:c.weight,covariance:c.covariance,members:[]}));
    points.forEach((p,i)=>{
      const probabilities=order.map(c=>best.responsibilities[i][c.old]);
      let assigned=0;for(let j=1;j<k;j++)if(probabilities[j]>probabilities[assigned])assigned=j;
      clusters[assigned].members.push({...p,cluster:assigned+1,probability:probabilities[assigned],probabilities});
    });
    return {method:'gmm',clusters,points:clusters.flatMap(c=>c.members),k,starts,iterations:best.iterations,logLikelihood:best.logLikelihood,averageLogLikelihood:best.logLikelihood/n,regularization,converged:true};
  }
  root.GaussianMixture={fit};
})(typeof globalThis==='object'?globalThis:this);
