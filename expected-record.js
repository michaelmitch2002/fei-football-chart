/* Expected SOR = benchmark expected losses minus postgame expected losses. */
(function(root){
 'use strict';
 function rows(schedule,snapshot){
  const teams=snapshot?.teams;if(!teams)throw Error('Postgame expectancy unavailable for this week');
  const adjusted=schedule.map(record=>{
   const stats=teams[record[0]];
   if(!stats||![stats.games,stats.wins,stats.expectedWins].every(Number.isFinite)||stats.wins<0||stats.wins>stats.games||stats.expectedWins<0||stats.expectedWins>stats.games)throw Error('Invalid postgame expectancy for '+record[0]);
   const expectedLosses=stats.games-stats.expectedWins;
   return [record[0],...record.slice(1,4).map(v=>{if(!Number.isFinite(v))throw Error('Invalid expected-loss baseline');return v-expectedLosses;})];
  });
  return adjusted.map(row=>[...row,...[1,2,3].map(col=>1+adjusted.filter(other=>other[col]>row[col]+1e-10).length)]);
 }
 root.ExpectedRecord={rows};
})(globalThis);
