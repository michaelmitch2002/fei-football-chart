(function(){
  'use strict';
  const $=id=>document.getElementById(id),BM=createBenchmarkModel(benchmarkData),cache=new Map();
  let algorithm='kmeans',week='13',benchmark=2,focus=0,customFei={},result=null,selected=null,feiWeight=.5,kmeansWeight=.5;
  const groupName=()=>algorithm==='pareto'?'Front':'Cluster';
  const clusteringDescription=$('cluster-plot-description').textContent;
  const color=id=>{const hue=((id-1)*137.507764)%360;return `light-dark(hsl(${hue} 65% 40%),hsl(${hue} 65% 72%))`;};
  const methodName=()=>algorithm==='pareto'?'Pareto':algorithm==='gmm'?'Gaussian mixture':'K-means';
  const probabilityText=p=>algorithm==='gmm'?` · membership ${(p.probability*100).toFixed(1)}%`:'';
  const name=()=>['Elite','Good','Average','#12 team','Custom benchmark','#4 team · wins above the bye'][benchmark-1];
  function element(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  function svgNode(tag,attrs={},text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n;}
  function showTeam(p){selected=p.team;$('cluster-detail').textContent=`${p.team} · ${groupName()} ${p.cluster} · FEI ${p.fei.toFixed(2)} (${p.x.toFixed(3)} SD) · SOR ${p.sor.toFixed(3)} (${p.y.toFixed(3)} SD)${probabilityText(p)}${algorithm==='pareto'?(p.selected?' · Selected 12':' · Outside selected 12'):''}`;}
  function setFocus(id){focus=Number(id);$('cluster-focus').value=String(focus);drawChart();drawList();}
  function drawChart(){
    const container=$('cluster-chart');container.replaceChildren();
    const size=900,left=72,top=32,span=796;
    const values=result.points.flatMap(p=>[p.x,p.y]);const low=Math.floor(Math.min(...values,0)-.35),high=Math.ceil(Math.max(...values,0)+.35);
    const x=v=>left+(v-low)/(high-low)*span,y=v=>top+span-(v-low)/(high-low)*span;
    const svg=svgNode('svg',{viewBox:`0 0 ${size} ${size}`,class:'chart',role:'group','aria-label':`Week ${week}: all ${result.points.length} FBS teams. ${methodName()}. Horizontal axis FEI standard deviations; vertical axis SOR standard deviations.`});
    for(let tick=low;tick<=high;tick++){
      for(const line of [{x1:x(tick),x2:x(tick),y1:top,y2:top+span},{x1:left,x2:left+span,y1:y(tick),y2:y(tick)}])svg.append(svgNode('line',{...line,stroke:tick===0?'var(--muted)':'var(--line)','stroke-dasharray':tick===0?'4 4':''}));
      svg.append(svgNode('text',{x:x(tick),y:top+span+24,'text-anchor':'middle'},tick));svg.append(svgNode('text',{x:left-14,y:y(tick)+4,'text-anchor':'end'},tick));
    }
    svg.append(svgNode('rect',{x:left,y:top,width:span,height:span,fill:'none',stroke:'var(--line)'}));
    svg.append(svgNode('text',{x:left+span/2,y:883,'text-anchor':'middle',class:'axis-label'},'FEI · standard deviations →'));
    svg.append(svgNode('text',{transform:`translate(20 ${top+span/2}) rotate(-90)`,'text-anchor':'middle',class:'axis-label'},'SOR · standard deviations →'));
    if(algorithm==='gmm'){
      const defs=svgNode('defs'),clip=svgNode('clipPath',{id:'cluster-contour-clip'});clip.append(svgNode('rect',{x:left,y:top,width:span,height:span}));defs.append(clip);svg.append(defs);
      const contours=svgNode('g',{'clip-path':'url(#cluster-contour-clip)'});svg.append(contours);
      for(const c of result.clusters){
        const {xx,xy,yy}=c.covariance,discriminant=Math.hypot(xx-yy,2*xy),major=(xx+yy+discriminant)/2,minor=Math.max(0,(xx+yy-discriminant)/2),angle=.5*Math.atan2(2*xy,xx-yy);
        const ellipse=svgNode('ellipse',{cx:0,cy:0,rx:Math.sqrt(major)*span/(high-low),ry:Math.sqrt(minor)*span/(high-low),transform:`translate(${x(c.x)} ${y(c.y)}) rotate(${-angle*180/Math.PI})`,fill:'none',stroke:color(c.id),'stroke-width':1.5,opacity:(!focus||focus===c.id)? .65:.1,'pointer-events':'none'});contours.append(ellipse);
      }
    }
    const points=[...result.points].sort((a,b)=>Number(a.cluster===focus)-Number(b.cluster===focus));
    for(const p of points){
      const active=!focus||p.cluster===focus;
      const mark=svgNode('g',{class:'team-mark',tabindex:0,role:'button','aria-label':`${p.team}, ${groupName().toLowerCase()} ${p.cluster}, FEI ${p.x.toFixed(2)} SD, SOR ${p.y.toFixed(2)} SD`,opacity:active?1:.12,transform:`translate(${x(p.x)} ${y(p.y)})`});
      mark.append(svgNode('title',{},`${p.team} · ${groupName()} ${p.cluster} · FEI ${p.fei.toFixed(2)} / ${p.x.toFixed(3)} SD · SOR ${p.sor.toFixed(3)} / ${p.y.toFixed(3)} SD${probabilityText(p)}`));
      mark.append(svgNode('circle',{r:focus&&active?15:12,fill:algorithm==='pareto'&&p.selected?color(p.cluster):'var(--page)',stroke:color(p.cluster),'stroke-width':algorithm==='pareto'&&p.selected?5:3}));
      if(personalLogos[p.team]){const image=svgNode('image',{href:personalLogos[p.team],x:-9,y:-9,width:18,height:18,preserveAspectRatio:'xMidYMid meet','pointer-events':'none'});image.addEventListener('error',()=>image.remove());mark.append(image);}
      const select=()=>showTeam(p);mark.addEventListener('click',select);mark.addEventListener('focus',select);mark.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}});svg.append(mark);
    }
    for(const c of algorithm==='pareto'?[]:result.clusters){
      const active=!focus||c.id===focus;
      const center=svgNode('g',{opacity:active?1:.15,'aria-label':`Cluster ${c.id} center`,role:'img'});
      center.append(svgNode('title',{},`Cluster ${c.id} center · ${c.members.length} teams · FEI ${c.x.toFixed(3)} SD · SOR ${c.y.toFixed(3)} SD${algorithm==='kmeans'?` · weighted center score ${c.score.toFixed(3)}`:''}`));
      center.append(svgNode('path',{d:`M ${x(c.x)-5} ${y(c.y)} H ${x(c.x)+5} M ${x(c.x)} ${y(c.y)-5} V ${y(c.y)+5}`,fill:'none',stroke:'var(--page)','stroke-width':5,'pointer-events':'none'}));
      center.append(svgNode('path',{d:`M ${x(c.x)-5} ${y(c.y)} H ${x(c.x)+5} M ${x(c.x)} ${y(c.y)-5} V ${y(c.y)+5}`,fill:'none',stroke:color(c.id),'stroke-width':2,'pointer-events':'none'}));svg.append(center);
    }
    container.append(svg);
  }
  function drawList(){
    const list=$('cluster-list');list.replaceChildren();
    for(const c of result.clusters){
      const card=element('section',undefined,'cluster-card'+(focus===c.id?' selected-card':'')),heading=element('h3'),swatch=element('span',undefined,'swatch');swatch.style.setProperty('--cluster-color',color(c.id));heading.append(swatch,element('span',`${groupName()} ${c.id} · ${c.members.length} ${c.members.length===1?'team':'teams'}`));
      const button=element('button',focus===c.id?'Show all groups':'Highlight '+groupName().toLowerCase()+' '+c.id);button.type='button';button.setAttribute('aria-pressed',String(focus===c.id));button.addEventListener('click',()=>setFocus(focus===c.id?0:c.id));
      card.append(heading,element('p',(algorithm==='pareto'?`${c.selectedCount} selected${c.partial?' · cutoff front':''}`:`Center: FEI ${c.x.toFixed(2)} SD · SOR ${c.y.toFixed(2)} SD`)+(algorithm==='kmeans'?` · weighted center score ${c.score.toFixed(3)}`:'')+(algorithm==='gmm'?` · mixture weight ${(c.weight*100).toFixed(1)}%`:''),'muted'),button);
      const ul=element('ul');for(const p of [...c.members].sort((a,b)=>(algorithm==='kmeans'?kmeansWeight*(b.x-a.x)+(1-kmeansWeight)*(b.y-a.y):0)||b.x-a.x||b.y-a.y||a.team.localeCompare(b.team))){const li=element('li',undefined,'team-label');if(personalLogos[p.team]){const image=element('img');image.src=personalLogos[p.team];image.alt='';image.loading='lazy';image.addEventListener('error',()=>{image.hidden=true;});li.append(image);}li.append(element('span',p.team+(algorithm==='pareto'&&p.selected?' · selected':'')+(algorithm==='gmm'?` · ${(p.probability*100).toFixed(1)}%`:'')));ul.append(li);}card.append(ul);list.append(card);
    }
  }
  function drawPareto(){
    const enabled=algorithm==='pareto';
    $('kmeans-controls').hidden=algorithm!=='kmeans';
    $('kmeans-weight-label').textContent=`FEI ${Math.round(kmeansWeight*100)}% · SOR ${100-Math.round(kmeansWeight*100)}%`;
    $('kmeans-weight').setAttribute('aria-valuetext',$('kmeans-weight-label').textContent);
    $('pareto-controls').hidden=!enabled;$('pareto-selection').hidden=!enabled;
    $('cluster-focus-label').textContent=enabled?'Highlight a front':'Highlight a cluster';
    $('cluster-membership-title').textContent=enabled?'Pareto fronts':'Cluster membership';
    $('cluster-membership-note').textContent=enabled?'Front 1 is non-dominated; subsequent fronts are found after removing earlier fronts. These are dominance layers, not groups of similar teams.':algorithm==='kmeans'?'Clusters are ranked by weighted center score: w × center FEI (SD) + (1 − w) × center SOR (SD), using the axis slider. Cluster 1 has the highest score. Teams within each cluster use the same weighted FEI + SOR score, highest first. Ties use FEI, then SOR. Changing the slider recalculates membership and ranking.':'Cluster numbers are identifiers, not rankings or playoff tiers. They are ordered by center FEI for navigation and are recomputed independently for each week and benchmark.';
    $('cluster-plot-description').textContent=enabled?'Each axis uses population standard deviations across all FBS teams in the selected week. Color identifies the Pareto front. Thick, filled rings mark the selected 12; hollow rings mark everyone else. Select a logo to see its front and selection status. Pareto fronts need not form a straight dividing line. On a small screen, swipe the plot horizontally.':clusteringDescription;
    $('pareto-table').replaceChildren();if(!enabled)return;
    $('pareto-weight-label').textContent=`FEI ${Math.round(feiWeight*100)}% · SOR ${100-Math.round(feiWeight*100)}%`;
    const cutoff=result.clusters[result.cutoffFront-1];
    $('pareto-cutoff').textContent=cutoff.partial?`Fronts before ${cutoff.id} contribute ${12-cutoff.selectedCount} teams. The weight selects ${cutoff.selectedCount} of ${cutoff.members.length} teams from front ${cutoff.id}.`:`The first ${cutoff.id} fronts contain exactly 12 teams. The weight does not affect membership.`;
    for(const p of result.selected){
      const row=element('tr'),team=element('td'),label=element('span',undefined,'team-label');
      if(personalLogos[p.team]){const image=element('img');image.src=personalLogos[p.team];image.alt='';label.append(image);}
      label.append(element('span',p.team));team.append(label);
      row.append(element('td',p.selectionRank),team,element('td',p.cluster),element('td',p.x.toFixed(3)),element('td',p.y.toFixed(3)),element('td',p.score.toFixed(3)));$('pareto-table').append(row);
    }
  }
  function recalculate(){
    try{
      $('cluster-error').hidden=true;focus=0;
      const fei=benchmark===4?BM.top12(week):benchmark===6?BM.top4(week):customFei[week]??BM.top12(week),custom=benchmark>3;
      $('cluster-custom-field').hidden=benchmark!==5;$('cluster-custom-fei').min=BM.bounds(week)[0];$('cluster-custom-fei').max=BM.bounds(week)[1];$('cluster-custom-fei').value=fei;
      $('cluster-benchmark').options[4].textContent='#4 team · wins above the bye · FEI '+BM.top4(week).toFixed(2)+' · estimated';
      $('cluster-benchmark').options[3].textContent='#12 team · FEI '+BM.top12(week).toFixed(2)+' · estimated';
      const records=custom?BM.rows(week,fei):weekSnapshots[week].record;
      const key=algorithm+'|'+(algorithm==='pareto'?feiWeight:algorithm==='kmeans'?kmeansWeight:'')+'|'+week+'|'+benchmark+'|'+(custom?fei:'published');
      if(!cache.has(key)){
        const points=buildScores(weeklyRatings[week],records,0,custom?1:benchmark).map(r=>({team:r.team,fei:r.fei,sor:r.sor,x:r.feiZ,y:r.sorZ}));cache.set(key,algorithm==='pareto'?TeamPareto.fit(points,12,feiWeight):algorithm==='gmm'?GaussianMixture.fit(points,23):TeamClusters.fit(points,23,{feiWeight:kmeansWeight}));
      }
      result=cache.get(key);$('cluster-focus').replaceChildren();
      const all=element('option',algorithm==='pareto'?'All fronts':'All clusters');all.value='0';$('cluster-focus').append(all);
      result.clusters.forEach(c=>{const o=element('option',`${groupName()} ${c.id} · ${c.members.length} teams`);o.value=String(c.id);$('cluster-focus').append(o);});
      $('cluster-status').textContent=algorithm==='pareto'?`Week ${week} · ${result.points.length} teams · ${result.clusters.length} Pareto fronts · 12 selected · cutoff front ${result.cutoffFront}`:algorithm==='gmm'?`Week ${week} · ${result.points.length} teams · 23 Gaussian components · ${result.clusters.filter(c=>c.members.length).length} occupied groups · average log likelihood ${result.averageLogLikelihood.toFixed(3)} · best of ${result.starts} starts`:`Week ${week} · ${result.points.length} teams · 23 clusters · weighted within-cluster sum of squares ${result.inertia.toFixed(3)} · best of ${result.starts} starts`;
      $('cluster-method').textContent=methodName()+' · '+name()+' SOR benchmark'+(custom?` · benchmark FEI ${fei.toFixed(3)} (~#${BM.rank(week,fei)}) · estimated`:' · published metric')+(algorithm==='pareto'?'. Higher FEI and SOR are preferred. No committee labels are used.':algorithm==='kmeans'?`. Axis weights: FEI ${Math.round(kmeansWeight*100)}% · SOR ${100-Math.round(kmeansWeight*100)}%. No committee labels are used.`:'. No ranking weights or committee labels are used.');
      drawPareto();
      if(selected&&result.points.some(p=>p.team===selected))showTeam(result.points.find(p=>p.team===selected));else $('cluster-detail').textContent='Select a team to see its profile.';
      drawChart();drawList();
    }catch(error){$('cluster-chart').replaceChildren();$('cluster-list').replaceChildren();$('cluster-error').hidden=false;$('cluster-error').textContent=error.message;$('cluster-status').textContent='Clustering unavailable.';}
  }
  $('cluster-algorithm').addEventListener('change',()=>{algorithm=$('cluster-algorithm').value;recalculate();});
  $('cluster-week').addEventListener('change',()=>{week=$('cluster-week').value;recalculate();});
  $('cluster-benchmark').addEventListener('change',()=>{benchmark=Number($('cluster-benchmark').value);recalculate();});
  $('cluster-custom-fei').addEventListener('change',()=>{const v=Number($('cluster-custom-fei').value),[low,high]=BM.bounds(week);customFei[week]=Math.max(low,Math.min(high,Number.isFinite(v)?v:BM.top12(week)));recalculate();});
  $('cluster-focus').addEventListener('change',()=>setFocus($('cluster-focus').value));
  $('pareto-weight').addEventListener('input',()=>{feiWeight=Number($('pareto-weight').value)/100;recalculate();});
  $('kmeans-weight').addEventListener('input',()=>{kmeansWeight=Number($('kmeans-weight').value)/100;recalculate();});
  recalculate();
})();
