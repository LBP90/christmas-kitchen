/* Pure event-based kitchen engine. Clock values are minutes on cooking day. */
(function(root){
const locs={prep:'Worktop',top:'Top-left oven',bottom:'Bottom-left oven',right:'Right-hand oven',hob:'Hob',micro:'Microwave',service:'Service'};
const names={turkey:'Turkey',roasties:'Roast potatoes',carrots:'Chantenay carrots',parsnips:'Parsnips',gammon:'Gammon',stuffing:'Sausage stuffing',paxo:'Paxo',pigs:'Pigs in blankets',yorkshire:'Yorkshire puddings',broccoli:'Broccoli',mash:'Mash',sprouts:'Brussels sprouts',gravy:'Gravy',bread:'Bread sauce',pastries:'Pastries'};
const rightSlots=['right1','right2','right3a','right3b'];
function initial(){return {done:{},skipped:{},started:{},extra:{},snooze:{},arrivals:{},occupancy:{},temps:{},ready:{},hold:{},unsafe:{},events:[],target:885,settings:{mode:'both',guidance:'guided',toneBy:'location',tones:{},large:false,contrast:false},readiness:{},armed:false};}
const clone=x=>JSON.parse(JSON.stringify(x));
function done(s,id){return Object.hasOwn(s.done,id)||Object.hasOwn(s.skipped,id)}
function stamp(s,id){return s.done[id]??s.skipped[id]}
function due(t,s){let base=t.serviceOffset!==undefined?s.target+t.serviceOffset:t.plan;if(t.rel){const [id,off]=t.rel;if(done(s,id)){let r=stamp(s,id)+off;base=t.floor||t.serviceOffset!==undefined?Math.max(base,r):r;}else return Infinity;}if(t.minrel){const [id,off]=t.minrel;if(done(s,id))base=Math.max(base,stamp(s,id)+off);else return Infinity;}return Math.max(base,s.extra[t.id]??-Infinity);}
function slot(t,s){if(!t.load)return null;if(t.slot==='anyright')return !s.occupancy.rightall?rightSlots.find(x=>!s.occupancy[x])||null:null;if(t.slot==='rightall')return rightSlots.every(x=>!s.occupancy[x])&&!s.occupancy.rightall?'rightall':null;if(t.slot.startsWith('right')&&s.occupancy.rightall)return null;return !s.occupancy[t.slot]?t.slot:null;}
function blocked(t,s){if(done(s,t.id))return '';if(t.deps.some(x=>!done(s,x)))return 'Waiting for '+t.deps.filter(x=>!done(s,x)).join(', ');if(t.branch&&s.arrivals[t.branch]!=='chilled')return 'Waiting for safe chilled arrival';if(t.load&&!slot(t,s))return 'No suitable oven tray space';if(t.load&&t.temp&&s.temps[t.loc]!==t.temp)return 'Set and confirm oven temperature first';if(t.temp&&!t.load&&['bottom','top','right'].includes(t.loc)&&Object.keys(s.occupancy).some(x=>x.startsWith(t.loc)&&s.temps[t.loc]!==t.temp))return 'Oven occupied at another temperature';if(t.id==='serve'&&Object.keys(s.unsafe).length)return 'Food safety issue unresolved';return '';}
function apply(tasks,s,id,now,action='complete',arg){const t=tasks.find(x=>x.id===id);if(!t||done(s,id)||blocked(t,s))return false;if((t.rel||t.minrel||t.check||t.load||t.unload||t.auto)&&now+0.02<due(t,s))return false;if(action==='extend'){s.extra[id]=now+Number(arg||5);delete s.snooze[id];delete s.started[id];s.events.push({id,action,at:now,arg});return true;}if(action==='skip'&&!t.optional)return false;if(t.arrival&&!['hot','chilled','unsafe'].includes(arg))return false;if(t.arrival){s.arrivals[t.arrival]=arg;if(arg==='unsafe'){s.unsafe[t.arrival]=true;return false;}delete s.unsafe[t.arrival];if(arg==='hot'){s.ready[t.arrival]=now;s.hold[t.arrival]=now;for(const b of tasks.filter(x=>x.branch===t.arrival))s.skipped[b.id]=now;}}
if(action==='skip')s.skipped[id]=now;else s.done[id]=now;delete s.extra[id];delete s.snooze[id];delete s.started[id];if(t.temp&&!t.load)s.temps[t.loc]=t.temp;if(t.load)s.occupancy[slot(t,s)]=t.load;if(t.unload)for(const k of Object.keys(s.occupancy))if(s.occupancy[k]===t.unload)delete s.occupancy[k];if(t.ready){s.ready[t.ready]=now;s.hold[t.ready]=now;}if(t.unload){for(const a of tasks.filter(x=>x.dish===t.unload&&!x.check&&!done(s,x.id)))s.skipped[a.id]=now;}
s.events.push({id,action,at:now,arg});return true;}
function queue(tasks,s,now,eve=false){return tasks.filter(t=>!done(s,t.id)&&(eve?t.eve:true)&&!blocked(t,s)).map(t=>({...t,at:eve?now:due(t,s)})).filter(t=>Number.isFinite(t.at)).sort((a,b)=>{let x=a.at<=now,y=b.at<=now;if(x!==y)return x?-1:1;if(x&&y)return (a.priority||3)-(b.priority||3)||a.at-b.at;return a.at-b.at||(a.priority||3)-(b.priority||3);});}
// Holding checks are real one-cook work, not passive timers. Served starters and
// explicitly omitted dishes no longer belong in the holding queue.
function heldDishes(s){return Object.keys(s.ready).filter(d=>!['yorkshire','bread','gravy'].includes(d)&&!Object.hasOwn(s.omitted||{},d)&&!(d==='pastries'&&done(s,'starters')))}
function holdDue(s,d){return (s.hold[d]??s.ready[d])+20}
function holds(s,now){return heldDishes(s).filter(d=>now>=holdDue(s,d)).map(d=>({id:'hold-'+d,title:'Check '+names[d]+' hot holding',loc:'service',detail:'Use a clean probe. Confirm at least 63°C with a suitable holding method. If below target, stop and assess safe time/temperature history. Do not reheat twice.',at:holdDue(s,d),priority:1,hold:d}));}
// Estimate unrecorded work only. An open countdown supplies a remaining-work
// estimate, not proof of completion. Overdue work retains a one-minute minimum;
// an explicit extension supplies the cook's better estimate.
function remainingWork(t,s,now){
 const total=Math.max(0,(t.dur||0)+(s.workBudget?.[t.id]||0));
 if(t.auto||!total)return 0;
 const anchor=s.taskWindows?.[t.id]?.anchor??s.started?.[t.id];
 return Number.isFinite(anchor)?Math.max(Math.min(total,1),anchor+total-now):total;
}
function forecast(tasks,s,now,options={}){
 let a=clone(s),cursor=now,steps=[],holdingChecks=[],guard=0;
 const remaining=()=>tasks.filter(t=>!done(a,t.id)).map(t=>t.id);
 const result=(finish,reason=null,blockers=[])=>({finish,steps:steps.sort((a,b)=>a.end-b.end),remaining:remaining(),holdingChecks,reason,blockers});
 if(done(a,'serve'))return result(stamp(a,'serve'));
 // Never assume an unsafe delivery/holding condition will be resolved.
 if(Object.keys(a.unsafe||{}).length)return result(null,'Food safety issue unresolved',Object.keys(a.unsafe).map(d=>({id:d,title:names[d]||d,reason:'Unsafe or uncertain recorded food. Resolve the actual condition before serving.'})));
 // Credit only one cook's elapsed effort where two hands-on windows overlap.
 // Prefer the deliberately selected/focused task; other active windows receive
 // only non-overlapping elapsed time. Their displayed countdowns stay separate.
 const durations=Object.fromEntries(tasks.map(t=>[t.id,Math.max(0,(t.dur||0)+(s.workBudget?.[t.id]||0))]));
 const elapsed=[];
 const activeWindows=tasks.filter(t=>!done(s,t.id)&&!blocked(t,s)&&!t.auto&&durations[t.id]>0&&Number.isFinite(s.taskWindows?.[t.id]?.anchor??s.started?.[t.id]))
  .sort((a,b)=>(a.id===options.focusId?-1:b.id===options.focusId?1:0)||(s.taskWindows?.[a.id]?.anchor??s.started[a.id])-(s.taskWindows?.[b.id]?.anchor??s.started[b.id]));
 for(const t of activeWindows){
  const anchor=s.taskWindows?.[t.id]?.anchor??s.started[t.id],total=durations[t.id],end=Math.min(now,anchor+total);
  if(end<=anchor)continue;
  let pieces=[[anchor,end]];
  for(const [l,r] of elapsed)pieces=pieces.flatMap(([x,y])=>r<=x||l>=y?[[x,y]]:[...(x<l?[[x,l]]:[]),...(r<y?[[r,y]]:[])]);
  const credit=pieces.reduce((sum,[x,y])=>sum+y-x,0);
  durations[t.id]=Math.max(Math.min(total,1),total-credit);elapsed.push(...pieces);
 }
 const open=t=>Number.isFinite(s.taskWindows?.[t.id]?.anchor??s.started?.[t.id]);
 const canEarly=t=>!t.rel&&!t.minrel&&!t.check&&!t.load&&!t.unload&&!t.auto;
 const includeHolds=options.includeHolds!==false;let failure=null;
 while(!done(a,'serve')&&guard++<tasks.length*12+100){
  // A passive rest milestone takes no hands-on time and is recorded at its
  // actual projected deadline even if it elapsed during another task.
  for(const t of queue(tasks,a,cursor).filter(x=>x.auto&&x.at<=cursor)){
   if(apply(tasks,a,t.id,t.at))steps.push({id:t.id,start:t.at,end:t.at});
  }
  let q=queue(tasks,a,cursor).map(t=>open(t)&&canEarly(t)?{...t,at:Math.min(t.at,now)}:t);
  if(!q.length)break;
  const due=q.filter(t=>t.at<=cursor);
  const urgent=due.filter(t=>t.priority===1).sort((a,b)=>a.at-b.at)[0];
  const active=due.filter(t=>open(t)).sort((a,b)=>(a.id===options.focusId?-1:b.id===options.focusId?1:0)||a.at-b.at)[0];
  const t=urgent||active||q.sort((a,b)=>{let x=a.at<=cursor,y=b.at<=cursor;if(x!==y)return x?-1:1;return x?(a.priority||3)-(b.priority||3)||a.at-b.at:a.at-b.at||(a.priority||3)-(b.priority||3)})[0];
  const start=Math.max(cursor,t.at);
  // Allow an estimated one minute per routine hot-holding inspection, with no
  // change to the real records. Actual checks may take longer or fail.
  if(includeHolds){
   const d=heldDishes(a).sort((x,y)=>holdDue(a,x)-holdDue(a,y))[0];
   if(d&&holdDue(a,d)<=start&&(!urgent||holdDue(a,d)<=urgent.at)){
    const hStart=Math.max(cursor,holdDue(a,d));
    cursor=hStart+1;a.hold[d]=cursor;holdingChecks.push({id:'hold-'+d,start:hStart,end:cursor});continue;
   }
  }
  const end=start+durations[t.id];
  if(!apply(tasks,a,t.id,end,'complete',t.arrival?'chilled':undefined)){failure={id:t.id,title:t.title||t.id,reason:blocked(t,a)||'Projected action could not be recorded. Check its timing and prerequisites.'};break}
  steps.push({id:t.id,start,end});cursor=end;
 }
 if(done(a,'serve'))return result(stamp(a,'serve'));
 // Report projected root blockers, not an unexplained generic failure.
 const pending=tasks.filter(t=>!done(a,t.id));
 const roots=pending.filter(t=>t.deps.every(id=>done(a,id))&&(!t.rel||done(a,t.rel[0]))&&(!t.minrel||done(a,t.minrel[0])));
 const blockers=(failure?[failure]:roots.map(t=>({id:t.id,title:t.title||t.id,reason:blocked(t,a)||(!Number.isFinite(due(t,a))?'Waiting for a recorded timing prerequisite':'Unable to allocate this projected action')}))).slice(0,8);
 if(!blockers.length)for(const t of pending.slice(0,5))blockers.push({id:t.id,title:t.title||t.id,reason:blocked(t,a)||'Waiting for another projected action'});
 return result(null,guard>=tasks.length*12+100?'Forecast exceeded its iteration limit':'Outstanding dependencies or equipment availability',blockers);
}
root.Kitchen={initial,clone,done,stamp,due,blocked,slot,apply,queue,holds,forecast,remainingWork,locs,names};if(typeof module!=='undefined')module.exports=root.Kitchen;
})(typeof window!=='undefined'?window:globalThis);
