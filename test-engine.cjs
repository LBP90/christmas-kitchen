const assert=require('node:assert/strict'), K=require('./engine.js'),{tasks:T}=require('./data.json');const t=id=>T.find(x=>x.id===id);let tests=0;function test(n,f){f();tests++;console.log('PASS '+n)}function prep(s){for(let t of T.filter(t=>t.eve))s.done[t.id]=-900;return s}function base(){let s=prep(K.initial());s.done.turkeyprep=600;s.done.turkeyheat=600;s.temps.bottom=150;return s}
test('98 unique tasks; every dependency exists and graph is acyclic',()=>{assert.equal(new Set(T.map(t=>t.id)).size,T.length);let seen=new Set(),active=new Set();function walk(id){assert(t(id),id);if(seen.has(id))return;assert(!active.has(id),'Cycle '+id);active.add(id);let x=t(id);for(let d of [...x.deps,...(x.rel?[x.rel[0]]:[]),...(x.minrel?[x.minrel[0]]:[])])walk(d);active.delete(id);seen.add(id)}T.forEach(x=>walk(x.id))});
test('Turkey actual loading shifts foil, optional uncover and probe',()=>{let s=base();assert(K.apply(T,s,'turkeyin',635));assert.equal(K.due(t('foil'),s),695);assert.equal(K.due(t('uncover'),s),760);assert.equal(K.due(t('turkeycheck'),s),775);assert(K.blocked(t('bottom200'),s));assert(K.blocked(t('turkeyout'),s));});
test('Extra cooking holds oven; physical removal releases oven',()=>{let s=base();K.apply(T,s,'turkeyin',625);K.apply(T,s,'foil',685);K.apply(T,s,'turkeycheck',765,'extend',10);assert.equal(K.due(t('turkeycheck'),s),775);assert(K.blocked(t('turkeyout'),s));K.apply(T,s,'turkeycheck',775);assert(K.blocked(t('bottom200'),s));K.apply(T,s,'turkeyout',777);assert.equal(s.occupancy.bottom1,undefined);assert.equal(K.blocked(t('bottom200'),s),'');assert(K.done(s,'uncover'));});
test('Late turning does not shift cooking finish; rest starts on removal',()=>{let s=prep(K.initial());s.done.right180=800;s.temps.right=180;K.apply(T,s,'pigsin',810);K.apply(T,s,'pigturn',830);assert.equal(K.due(t('pigcheck'),s),840);K.apply(T,s,'pigcheck',844);K.apply(T,s,'pigout',845);assert.equal(K.due(t('pigrest'),s),848);});
test('Carrots and parsnips independently release their own shelves',()=>{let s=prep(K.initial());s.done.rootprep=790;s.done.right180=790;s.temps.right=180;K.apply(T,s,'carrotin',800);K.apply(T,s,'parsnipin',802);K.apply(T,s,'carrotglaze',830);assert.equal(K.due(t('carrotcheck'),s),845);K.apply(T,s,'carrotcheck',845);K.apply(T,s,'carrotout',846);assert.equal(s.occupancy.right1,undefined);assert.equal(s.occupancy.right2,'parsnips');});
test('Hot arrival skips reheat; chilled arrival preserves it',()=>{let s=K.initial();s.done.arrcheck=700;K.apply(T,s,'gamarrival',780,'complete','hot');assert(K.done(s,'gamout'));assert.equal(s.ready.gammon,780);let c=K.initial();c.done.arrcheck=700;K.apply(T,c,'gamarrival',780,'complete','chilled');assert(!K.done(c,'gammin'));});
test('Unsafe arrival blocks service and does not mark arrival complete',()=>{let s=K.initial();s.done.arrcheck=700;assert(!K.apply(T,s,'gamarrival',780,'complete','unsafe'));assert(s.unsafe.gammon);assert(!K.done(s,'gamarrival'));t('serve').deps.forEach(x=>s.done[x]=800);assert(K.blocked(t('serve'),s).includes('safety'));});
test('Broccoli cannot load into occupied right oven; can use any released position',()=>{let s=prep(K.initial());s.done.brocblanch=700;s.done.right180=790;s.temps.right=180;s.occupancy={right1:'carrots',right2:'parsnips',right3a:'gammon',right3b:'pigs'};assert(K.blocked(t('brocin'),s));delete s.occupancy.right2;assert.equal(K.slot(t('brocin'),s),'right2');});
test('Unfinished Eve work included and increases forecast',()=>{let a=K.initial(),b=prep(K.initial());let fa=K.forecast(T,a,525),fb=K.forecast(T,b,525);assert(fa.finish>fb.finish);assert(fa.steps.some(x=>x.id==='e0'));assert(!fb.steps.some(x=>x.id==='e0'));assert.equal(fa.remaining.length,0);console.log('  Baseline with all Eve prep:',fb.finish,'minutes; no prep:',fa.finish)});
test('Holding checks start after readiness and no timer asserts safe temperature',()=>{let s=K.initial();s.ready.turkey=760;s.hold.turkey=760;assert.equal(K.holds(s,779).length,0);assert.equal(K.holds(s,780)[0].id,'hold-turkey');});
test('Changing service target moves service-relative tasks, not turkey checks',()=>{let s=base();K.apply(T,s,'turkeyin',625);let a=K.due(t('turkeycheck'),s),b=K.due(t('bread'),s);s.target+=10;assert.equal(K.due(t('turkeycheck'),s),a);assert.equal(K.due(t('bread'),s),b+10)});
test('Engine rejects premature doneness checks, not just the UI',()=>{let s=base();K.apply(T,s,'turkeyin',625);K.apply(T,s,'foil',685);assert(!K.apply(T,s,'turkeycheck',764));assert(!K.done(s,'turkeycheck'));assert(K.apply(T,s,'turkeycheck',765));});
console.log(tests+' engine tests passed');

// Small deterministic fixtures isolate ETA mathematics from the 98-task menu.
const make=(id,plan,dur,deps=[],other={})=>({id,plan,dur,deps,loc:'prep',...other});
const chain=[make('prep',100,10),make('serve',100,3,['prep'])];
test('ETA counts the remaining automatic countdown, not the whole task again',()=>{
 let s=K.initial();s.taskWindows={prep:{anchor:100}};
 assert.equal(K.forecast(chain,s,100).finish,113);
 assert.equal(K.forecast(chain,s,105).finish,113);
 assert.equal(K.forecast(chain,s,109).finish,113);
 assert(!K.done(s,'prep'));
 assert.equal(K.forecast(chain,s,110).finish,114);
 assert.equal(K.forecast(chain,s,115).finish,119);
});
test('Actual early completion recovers time; extra time moves critical service later',()=>{
 let s=K.initial();s.taskWindows={prep:{anchor:100}};
 assert.equal(K.forecast(chain,s,104).finish,113);
 let ext=K.clone(s);ext.workBudget={prep:5};
 assert.equal(K.forecast(chain,ext,104).finish,118);
 assert(K.apply(chain,s,'prep',104));assert.equal(K.forecast(chain,s,104).finish,107);
});
test('A noncritical delay in built-in slack does not shift service',()=>{
 const ts=[make('prep',100,10),make('serve',130,3,['prep'])];
 let s=K.initial();s.taskWindows={prep:{anchor:100}};s.workBudget={prep:5};
 assert.equal(K.forecast(ts,s,104).finish,133);
});
test('Explicitly opened future preparation can use the time before its planned start',()=>{
 const ts=[make('prep',110,10),make('serve',100,3,['prep'])];
 let s=K.initial();s.taskWindows={prep:{anchor:100,selected:true}};
 assert.equal(K.forecast(ts,s,104,{focusId:'prep'}).finish,113);
});
test('Two overlapping hands-on windows cannot earn twice the work credit',()=>{
 const ts=[make('a',100,10),make('b',100,10),make('serve',100,3,['a','b'])];
 let s=K.initial();s.taskWindows={a:{anchor:100},b:{anchor:100,selected:true}};
 assert.equal(K.forecast(ts,s,105,{focusId:'b'}).finish,123);
});
test('Independent passive cooking/rest deadline does not consume chef time',()=>{
 const ts=[make('load',100,1),make('work',101,10,['load']),make('rest',100,0,['load'],{rel:['load',5],auto:true}),make('serve',100,3,['rest','work'])];
 let s=K.initial(),f=K.forecast(ts,s,100);
 assert.equal(f.finish,114);assert.equal(f.steps.find(x=>x.id==='rest').end,106);
 assert.equal(f.steps.find(x=>x.id==='work').end,111);
});
test('Forecast accounts for oven availability and minimum cooking durations',()=>{
 let s=base();K.apply(T,s,'turkeyin',625);K.apply(T,s,'foil',685);let f=K.forecast(T,s,685);
 let check=f.steps.find(x=>x.id==='turkeycheck'),out=f.steps.find(x=>x.id==='turkeyout'),heat=f.steps.find(x=>x.id==='bottom200');
 assert(check.start>=765);assert(heat.start>=out.end);
 K.apply(T,s,'turkeycheck',765,'extend',10);f=K.forecast(T,s,765);
 assert(f.steps.find(x=>x.id==='turkeycheck').start>=775);
});
test('Holding workload counts without changing real food records',()=>{
 let s=K.initial();s.ready.turkey=80;s.hold.turkey=80;
 let f=K.forecast(chain,s,100);
 assert.equal(f.finish,114);assert.equal(f.holdingChecks.length,1);assert.equal(s.hold.turkey,80);
 s.ready.pastries=80;s.done.starters=90;assert(!K.holds(s,100).some(x=>x.hold==='pastries'));
});
test('Unresolved unsafe food produces no ETA; recorded service stays fixed',()=>{
 let s=K.initial();s.unsafe.gammon=true;
 assert.equal(K.forecast(chain,s,100).finish,null);
 delete s.unsafe.gammon;s.done.serve=110;
 assert.equal(K.forecast(chain,s,130).finish,110);
});
test('Full Christmas forecast does not mutate the real state',()=>{
 let s=prep(K.initial());s.target=870;let snapshot=JSON.stringify(s),f=K.forecast(T,s,525);
 assert(Number.isFinite(f.finish));assert.equal(f.remaining.length,0);assert.equal(JSON.stringify(s),snapshot);
 console.log('  14:30 target; revised illustrative forecast:',f.finish,'minutes; holding checks:',f.holdingChecks.length);
});
console.log(tests+' total engine tests passed');
test('Many overdue actions can be recorded and ETA remains finite throughout',()=>{
 let s=prep(K.initial());s.target=870;let f=K.forecast(T,s,780);assert(Number.isFinite(f.finish));
 for(const step of f.steps.slice(0,25)){
  let t=T.find(x=>x.id===step.id);assert(K.apply(T,s,t.id,step.end,'complete',t.arrival?'chilled':undefined));
  let next=K.forecast(T,s,step.end);assert(Number.isFinite(next.finish),JSON.stringify(next.blockers));
 }
});
test('Forecast blocker exposes a reason and recovers on actual resolution',()=>{
 const s=K.initial();s.unsafe.turkey=true;
 const f=K.forecast(chain,s,100);assert.equal(f.finish,null);assert(f.blockers.some(b=>b.id==='turkey'));
 delete s.unsafe.turkey;assert.equal(K.forecast(chain,s,100).finish,113);
});
console.log(tests+' total including forecast recovery tests passed');
