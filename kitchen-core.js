/* Christmas Kitchen V6 Foundation 0.1 — pure, deterministic command/replay layer.
 * Uses the unchanged Beta 5.2.2 task catalogue and rule engine. No DOM/storage.
 * All clock values outside legacy progress are integer seconds relative to midnight
 * on cooking day; pre-day values are negative. No implicit wall-clock reads.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KitchenCore = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const SCHEMA = 1, own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const copy = x => JSON.parse(JSON.stringify(x));
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const finite = Number.isFinite, time = x => Number.isSafeInteger(x) && Math.abs(x) <= 7*86400;
  const validId = x => typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,99}$/.test(x) && !['__proto__','constructor','prototype'].includes(x);
  const duration = x => Number.isSafeInteger(x) && x >= 6 && x <= 10800;
  const sorted = x => Array.isArray(x) ? x.map(sorted) : object(x) ? Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])) : x;
  const same = (a,b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  class RuleError extends Error { constructor(code,message){ super(message); this.name='RuleError'; this.code=code; } }
  function requireThat(ok, code, msg){ if(!ok) throw new RuleError(code,msg); }
  function createEngine(K, tasks, planId, {liveSessionId="live-2026-12-25"}={}) {
    requireThat(typeof planId==='string' && planId.length>0,'PLAN','Missing plan fingerprint');
    const by = new Map(tasks.map(t=>[t.id,t]));
    requireThat(by.size===tasks.length,'PLAN','Duplicate task IDs');
    const visiting=new Set(), visited=new Set();
    function visit(t) {
      requireThat(validId(t.id)&&Array.isArray(t.deps)&&finite(t.plan)&&finite(t.dur)&&t.dur>=0,'PLAN','Invalid task: '+t.id);
      for(const pair of [t.rel,t.minrel])if(pair)requireThat(Array.isArray(pair)&&pair.length===2&&validId(pair[0])&&finite(pair[1])&&pair[1]>=0,'PLAN','Invalid relative time: '+t.id);
      if(visited.has(t.id))return;
      requireThat(!visiting.has(t.id),'PLAN','Dependency cycle: '+t.id);visiting.add(t.id);
      for (const d of new Set([...t.deps,...(t.rel?[t.rel[0]]:[]),...(t.minrel?[t.minrel[0]]:[])])) {
        requireThat(by.has(d),'PLAN','Unknown dependency: '+d);visit(by.get(d));
      }
      visiting.delete(t.id);visited.add(t.id);
    }
    tasks.forEach(visit);
    const get = id => {requireThat(by.has(id),'UNKNOWN_TASK','Unknown task '+id);return by.get(id)};
    const dishIds=new Set(Object.keys(K.names)), slots=new Set(tasks.filter(t=>t.load && t.slot!=='anyright').map(t=>t.slot).concat(['right1','right2','right3a','right3b']));
    const min = sec => sec/60;
    const sec = minutes => Math.round(minutes*60);
    const finished=(s,id)=>K.done(s.progress,id);
    function freshProgress(target=870){const s=K.initial();s.target=target;s.omitted={};return s}
    /** A seed is immutable. The snapshot is just a replayable acceleration structure. */
    function create({sessionId,kind='rehearsal',atSec=31500,target=870,eveDone=false}={}){
      requireThat(validId(sessionId),'SESSION','Specify a valid session ID');
      requireThat(['live','rehearsal'].includes(kind),'SESSION','Invalid session kind');
      requireThat(kind==='live'?sessionId===liveSessionId:sessionId!==liveSessionId,'SESSION','Live and rehearsal must use distinct canonical session IDs');
      requireThat(time(atSec)&&Number.isInteger(target)&&target>=0&&target<1440,'TIME','Invalid initial clock or target');
      requireThat(!eveDone||kind==='rehearsal','LIVE_FIXTURE','Never assume real Eve preparation is complete');
      const p=freshProgress(target);
      if(eveDone)for(const t of tasks.filter(x=>x.eve))p.done[t.id]=-900;
      return assemble({sessionId,kind,atSec,firstAtSec:atSec,progress:p,work:{},active:null,timers:{},dispositions:{},review:{},lastValidForecast:null});
    }
    function assemble(seed){
      const record={schema:SCHEMA,planId,sessionId:seed.sessionId,kind:seed.kind,revision:0,seed:copy(seed),snapshot:copy(seed),journal:[]};
      validateSnapshot(record.snapshot);return record;
    }
    function validateProgress(p){
      requireThat(object(p),'CORRUPT','Progress is not an object');
      for(const m of ['done','skipped','started','extra','snooze','arrivals','occupancy','temps','ready','hold','unsafe','omitted','settings','readiness'])
        requireThat(object(p[m]),'CORRUPT','Missing progress map: '+m);
      requireThat(Array.isArray(p.events)&&Number.isInteger(p.target)&&p.target>=0&&p.target<1440,'CORRUPT','Invalid event list or target');
      for (const m of ['done','skipped','extra','snooze']) for(const [id,v] of Object.entries(p[m]))
        requireThat(by.has(id)&&finite(v)&&time(sec(v)),'CORRUPT','Invalid '+m+' record: '+id);
      // Started/workBudget/taskWindows are V5 UI bookkeeping, never used as authoritative V6 state.
      requireThat(Object.keys(p.started).length===0,'CORRUPT','Legacy started map must not be active in V6');
      for (const id of Object.keys(p.done)) requireThat(!own(p.skipped,id),'CORRUPT','Task is both done and skipped: '+id);
      for(const [slot,d] of Object.entries(p.occupancy))requireThat(slots.has(slot)&&dishIds.has(d),'CORRUPT','Unknown oven occupation '+slot);
      requireThat(!p.occupancy.rightall||!Object.keys(p.occupancy).some(x=>x.startsWith('right')&&x!=='rightall'),'CORRUPT','Conflicting right oven allocation');
      requireThat(new Set(Object.values(p.occupancy)).size===Object.values(p.occupancy).length,'CORRUPT','A dish is assigned twice');
      for(const [loc,temp] of Object.entries(p.temps))requireThat(['top','bottom','right'].includes(loc)&&finite(temp)&&temp>=0&&temp<=300,'CORRUPT','Invalid oven setting');
      for(const m of ['ready','hold','omitted'])for(const [d,v] of Object.entries(p[m]))requireThat(dishIds.has(d)&&finite(v)&&time(sec(v)),'CORRUPT','Invalid '+m+': '+d);
      for(const [d,v] of Object.entries(p.unsafe))requireThat(dishIds.has(d)&&v===true,'CORRUPT','Invalid unsafe/uncertain flag');
      for(const [d,v] of Object.entries(p.arrivals))requireThat(['gammon','stuffing'].includes(d)&&['hot','chilled','unsafe','omitted'].includes(v),'CORRUPT','Invalid arrival');
      for(const id of Object.keys(p.done)){
        const t=by.get(id);
        for(const dep of [...t.deps,...(t.rel?[t.rel[0]]:[]),...(t.minrel?[t.minrel[0]]:[])])
          requireThat(K.done(p,dep)&&K.stamp(p,dep)<=p.done[id]+0.02,'CORRUPT','Missing or later prerequisite '+dep+' for '+id);
      }
      for(const [slot,d] of Object.entries(p.occupancy)){
        const load=tasks.find(t=>t.load===d&&K.done(p,t.id));
        const unload=tasks.find(t=>t.unload===d&&K.done(p,t.id));
        requireThat(load&&!unload&&(load.slot===slot||load.slot==='anyright'&&slot.startsWith('right')&&slot!=='rightall'),'CORRUPT','Unsubstantiated occupation: '+d);
        if(load.temp)requireThat(p.temps[load.loc]===load.temp,'CORRUPT','Occupied oven temperature conflict');
      }
      // The inverse relationships matter too: a load with no unload cannot vanish,
      // a ready dish cannot appear without a recorded readiness/arrival event.
      for(const t of tasks.filter(t=>t.load&&own(p.done,t.id))){
        const removed=tasks.some(x=>x.unload===t.load&&own(p.done,x.id));
        requireThat(removed?!Object.values(p.occupancy).includes(t.load):Object.values(p.occupancy).includes(t.load),'CORRUPT','Load/unload and oven occupancy disagree: '+t.load);
      }
      for(const t of tasks.filter(t=>t.ready&&own(p.done,t.id)))requireThat(own(p.ready,t.ready)||own(p.omitted,t.ready),'CORRUPT','Recorded readiness is missing: '+t.ready);
      for(const [d,at] of Object.entries(p.ready)){
        const fact=tasks.find(t=>(t.ready===d||d==='pastries'&&t.id==='pastryout'||t.arrival===d&&p.arrivals[d]==='hot')&&own(p.done,t.id));
        requireThat(fact&&Math.abs(p.done[fact.id]-at)<0.02,'CORRUPT','Ready dish has no corresponding fact: '+d);
        requireThat(!own(p.hold,d)||p.hold[d]>=at,'CORRUPT','Holding check before readiness: '+d);
      }
      for(const d of Object.keys(p.hold))requireThat(own(p.ready,d),'CORRUPT','Holding check without ready dish: '+d);
      for(const [d,v] of Object.entries(p.arrivals))if(v==='hot'||v==='chilled')requireThat(tasks.some(t=>t.arrival===d&&own(p.done,t.id)),'CORRUPT','Arrival has no corresponding recorded fact: '+d);
      for(const d of Object.keys(p.omitted))requireThat(!own(p.ready,d)&&!own(p.hold,d)&&!own(p.unsafe,d),'CORRUPT','Omitted dish remains in ready/unsafe maps');
    }
    function validateSnapshot(s){
      requireThat(object(s)&&validId(s.sessionId)&&['live','rehearsal'].includes(s.kind)&&time(s.atSec)&&time(s.firstAtSec)&&s.firstAtSec<=s.atSec,'CORRUPT','Invalid session metadata');
      requireThat(s.kind==='live'?s.sessionId===liveSessionId:s.sessionId!==liveSessionId,'CORRUPT','Live session identity mismatch');
      validateProgress(s.progress);
      for(const m of ['done','skipped','ready','hold','omitted'])for(const [id,value] of Object.entries(s.progress[m]))requireThat(sec(value)<=s.atSec,'CORRUPT','Future recorded fact: '+id);
      for(const m of ['work','timers','dispositions','review'])requireThat(object(s[m]),'CORRUPT','Missing snapshot map: '+m);
      const active=[];
      for(const [id,w] of Object.entries(s.work)){
        const t=get(id);
        requireThat(!finished(s,id)&&!t.auto&&t.dur>0&&object(w)&&['active','paused'].includes(w.status)&&Number.isSafeInteger(w.remainingSec)&&w.remainingSec>=0&&w.remainingSec<=86400,'CORRUPT','Invalid work window '+id);
        if(w.status==='active'){requireThat(time(w.anchorSec)&&w.anchorSec<=s.atSec+1,'CORRUPT','Invalid work anchor');active.push(id)}
        else requireThat(w.anchorSec===null,'CORRUPT','Paused work has live anchor');
        if(w.expiredAt!==undefined)requireThat(time(w.expiredAt)&&w.expiredAt<=s.atSec,'CORRUPT','Invalid expiry');
      }
      requireThat(active.length<=1&&(active[0]||null)===s.active,'CORRUPT','Multiple or inconsistent active work windows');
      for(const [id,t] of Object.entries(s.timers))requireThat(validId(id)&&object(t)&&typeof t.label==='string'&&t.label.length<=50&&time(t.startSec)&&time(t.endSec)&&t.endSec>t.startSec&&t.startSec<=s.atSec&&['open','acknowledged','cancelled'].includes(t.status)&&typeof t.dueLogged==='boolean','CORRUPT','Invalid timer '+id);
      for(const [id,d] of Object.entries(s.dispositions))requireThat(by.has(id)&&own(s.progress.skipped,id)&&['optional','not-applicable','missed'].includes(d),'CORRUPT','Invalid skip disposition '+id);
      for(const id of Object.keys(s.progress.skipped))requireThat(own(s.dispositions,id),'CORRUPT','Unclassified skipped task '+id);
      for(const [id,r] of Object.entries(s.review))requireThat(s.dispositions[id]==='missed'&&object(r)&&typeof r.note==='string'&&!!r.note.trim()&&time(r.atSec),'CORRUPT','Invalid missed-step review');
      if(s.lastValidForecast!==null)requireThat(object(s.lastValidForecast)&&time(s.lastValidForecast.finishSec)&&time(s.lastValidForecast.asOfSec)&&s.lastValidForecast.asOfSec<=s.atSec,'CORRUPT','Invalid forecast metadata');
    }
    function remaining(w,now){return w.status==='active'?Math.max(0,w.remainingSec-(now-w.anchorSec)):w.remainingSec}
    function pause(s,id,now){
      const w=s.work[id];requireThat(w?.status==='active','NOT_ACTIVE','Work is not active');
      if(remaining(w,now)===0)w.expiredAt??=w.anchorSec+w.remainingSec;
      w.remainingSec=remaining(w,now);w.anchorSec=null;w.status='paused';s.active=null;
    }
    function closeWork(s,id){delete s.work[id];if(s.active===id)s.active=null}
    function early(t){return !t.rel&&!t.minrel&&!t.check&&!t.load&&!t.unload&&!t.auto&&!t.arrival&&!t.temp}
    function dueSec(t,s){return sec(K.due(t,s.progress))}
    // For Eve, all Eve tasks become available during the prior day, but no Day tasks.
    function eligible(t,s,now,forStart=false){
      requireThat(!finished(s,t.id),'ALREADY_RECORDED','Task already recorded');
      requireThat(!finished(s,'serve'),'SERVICE_RECORDED','Main course service is already recorded');
      requireThat(now>=0||t.eve,'DAY_NOT_STARTED','Christmas Day task unavailable on Eve');
      requireThat(!t.auto,'PASSIVE_ONLY','This is an elapsed-time checkpoint, not physical completion');
      const why=K.blocked(t,s.progress);requireThat(!why,'BLOCKED',why);
      requireThat(t.eve||early(t)||now>=dueSec(t,s),'TOO_EARLY','Minimum or scheduled interval not reached');
      if(forStart)requireThat(t.dur>0,'NO_WORK','No hands-on duration');
    }
    function held(s){
      if(finished(s,'serve'))return [];
      return Object.keys(s.progress.ready).filter(d=>!own(s.progress.omitted,d)&&!(d==='pastries'&&finished(s,'starters')));
    }
    function holdingChecks(s,now){return K.holds(s.progress,min(now)).filter(x=>held(s).includes(x.hold))}
    function blockersForService(s,now){
      const reasons=[];
      for(const d of Object.keys(s.progress.unsafe))reasons.push('Unsafe or uncertain: '+d);
      for(const h of holdingChecks(s,now))reasons.push('Holding check due: '+h.hold);
      for(const [id,v] of Object.entries(s.dispositions))if(v==='missed'&&!own(s.review,id))reasons.push('Missed required action: '+id);
      if(Object.keys(s.progress.occupancy).length)reasons.push('Recorded occupied ovens still require reconciliation');
      return reasons;
    }
    function classifySkips(s,before,t,arg){
      for(const id of Object.keys(s.progress.skipped)){
        if(before.has(id))continue;
        const skipped=get(id);
        s.dispositions[id]=t.arrival&&arg==='hot'&&skipped.branch===t.arrival?'not-applicable':skipped.optional?'optional':'missed';
        closeWork(s,id);
      }
    }
    function projection(s,now){
      const p=copy(s.progress);p.workBudget={};p.started={};p.taskWindows={};
      for(const [id,w] of Object.entries(s.work)){
        const t=get(id);
        p.workBudget[id]=Math.max(1,remaining(w,now)/60)-t.dur;
        if(w.status==='active')p.taskWindows[id]={anchor:min(now)};
      }
      const raw=K.forecast(tasks,p,Math.max(min(now),0),{focusId:s.active});
      const reasons=blockersForService(s,now).filter(x=>!x.startsWith('Holding check due:')&&!x.startsWith('Recorded occupied'));
      // A due holding inspection is scheduled work in the forecast, not proof of safety.
      return {finishSec:raw.finish===null||reasons.length?null:sec(raw.finish),reason:reasons.length?reasons.join('; '):raw.reason,blockers:raw.blockers||[],nominal:true,steps:raw.steps||[]};
    }
    function derive(s,now,{forecast=false}={}){
      requireThat(time(now)&&now>=s.atSec,'CLOCK','View clock precedes committed state');
      const rows=tasks.map(t=>{
        const w=s.work[t.id],deadline=w?.status==='active'?w.anchorSec+w.remainingSec:null,when=dueSec(t,s);
        const expired=w&&(w.expiredAt!==undefined||remaining(w,now)===0);
        let status='upcoming',reason='';
        if(own(s.progress.done,t.id))status=t.auto?'elapsed':'complete';
        else if(own(s.progress.skipped,t.id))status=s.dispositions[t.id];
        else if(now<0&&!t.eve){status='blocked';reason='Christmas Day work'}
        else if(w){reason=K.blocked(t,s.progress);status=expired?'overdue':w.status==='active'?'active':'paused'}
        else if((reason=K.blocked(t,s.progress)))status='blocked';
        else if(t.auto){status=now>=when?'elapsed-awaiting-reconciliation':'running'}
        else if(t.eve||when<=now)status=t.check?'check-due':'due';
        return {id:t.id,title:t.title,loc:t.loc,status,reason,dueSec:finite(when)?when:null,deadlineSec:deadline,remainingSec:w?remaining(w,now):null,priority:t.priority||3,paused:w?.status==='paused',reviewed:own(s.review,t.id)};
      });
      const actions=rows.filter(r=>['overdue','check-due','due'].includes(r.status)).map(r=>({...r,atSec:r.status==='overdue'?(r.deadlineSec??s.work[r.id].expiredAt??now):(now<0?Math.min(r.dueSec??now,s.firstAtSec):(r.dueSec??now))}));
      for(const h of holdingChecks(s,now))actions.push({id:h.id,title:h.title,status:'check-due',loc:h.loc,priority:1,atSec:sec(h.at)});
      const timers=Object.entries(s.timers).filter(([,t])=>t.status==='open').map(([id,t])=>({id:'timer:'+id,title:t.label,kind:'custom',deadlineSec:t.endSec,status:now>=t.endSec?'overdue':'running'}));
      const upcoming=rows.filter(r=>r.status==='upcoming').sort((a,b)=>(a.dueSec??Infinity)-(b.dueSec??Infinity)||a.priority-b.priority);
      for(const r of rows.filter(r=>r.status==='running'))timers.push({id:r.id,title:r.title,kind:'passive',deadlineSec:r.dueSec,status:'running'});
      // Derive independently running cooking checkpoints from recorded physical starts.
      const cookingStarts=[...Object.values(s.progress.occupancy).map(d=>[tasks.find(t=>t.load===d)?.id,d]),['parboil','parboil'],['parboilcheck','steam-dry'],['fat','roasting-fat'],['mashstart','mash'],['yorkheat','yorkshire-tin'],['turkeyout','turkey-rest']];
      for(const [id,label] of cookingStarts){
        if(!id||!finished(s,id))continue;
        const candidates=tasks.filter(t=>!finished(s,t.id)&&!K.blocked(t,s.progress)&&(t.rel?.[0]===id||t.minrel?.[0]===id||t.load===label||t.unload===label||t.dish===label)).sort((a,b)=>dueSec(a,s)-dueSec(b,s));
        const t=candidates.find(t=>finite(dueSec(t,s)));if(t)timers.push({id:'process:'+label,title:t.title,kind:'checkpoint',deadlineSec:dueSec(t,s),status:now>=dueSec(t,s)?'overdue':'running'});
      }
      for(const r of rows.filter(r=>r.status==='active'||r.status==='overdue'&&r.deadlineSec!==null))timers.push({id:'work:'+r.id,title:r.title,kind:'work',deadlineSec:r.deadlineSec,status:r.status});
      for(const t of timers.filter(t=>t.kind==='custom'&&t.status==='overdue'))actions.push({id:t.id,title:t.title,status:'overdue',priority:2,loc:'prep',atSec:t.deadlineSec});
      actions.sort((a,b)=>a.priority-b.priority||a.atSec-b.atSec||a.id.localeCompare(b.id));
      timers.sort((a,b)=>a.deadlineSec-b.deadlineSec||a.id.localeCompare(b.id));
      const dishes=[...dishIds].map(id=>{
        const occupied=Object.values(s.progress.occupancy).includes(id),ready=held(s).includes(id),unsafe=own(s.progress.unsafe,id),omitted=own(s.progress.omitted,id),served=(id==='pastries'&&finished(s,'starters'))||(id!=='pastries'&&finished(s,'serve'));
        const status=omitted?'omitted':unsafe?'unsafe':served?'served':ready?(holdingChecks(s,now).some(h=>h.hold===id)?'holding-check-due':'ready-held'):occupied?'in-oven':'not-ready';
        return {id,title:K.names[id],status,occupied,ready,unsafe,omitted,served};
      });
      const f=forecast?projection(s,now):null;
      return {nowSec:now,active:s.active,rows,actions,upcoming,timers,held:held(s),dishes,occupancy:copy(s.progress.occupancy),done:rows.filter(r=>r.status==='complete'||r.status==='elapsed').length,missed:rows.filter(r=>r.status==='missed'),serviceBlockers:blockersForService(s,now),targetSec:s.progress.target*60,...(f?{forecast:{...f,lastValid:f.finishSec===null?copy(s.lastValidForecast):{finishSec:f.finishSec,asOfSec:now}}}:{})};
    }
    const types=new Set(['task.start','task.pause','task.resume','task.extend','task.complete','task.skip','check.defer','arrival.record','holding.record','dish.omit','missed.review','timer.create','timer.extend','timer.ack','timer.cancel','target.set','clock.reconcile','forecast.record']);
    function validateCommand(c,s){
      requireThat(object(c)&&validId(c.id)&&types.has(c.type)&&['touch','george','system','import'].includes(c.source),'COMMAND','Unknown or malformed command');
      requireThat(c.sessionId===s.sessionId,'SESSION','Command addressed to another kitchen');
      requireThat(time(c.atSec)&&c.atSec>=s.atSec,'CLOCK','Command time precedes committed state');
      requireThat(c.source!=='import','COMMAND','Import is seed migration only');
      if(c.source==='system')requireThat(['clock.reconcile','forecast.record'].includes(c.type),'SYSTEM','Clock cannot claim physical actions');
      else requireThat(!['clock.reconcile','forecast.record'].includes(c.type),'SYSTEM','System-only command');
      if(c.source==='george')requireThat(c.confirmed===true,'CONFIRMATION','George must obtain explicit confirmation');
    }
    function applyCommand(original,c){
      validateCommand(c,original);
      const s=copy(original),p=s.progress,n=c.atSec,t=c.taskId?get(c.taskId):null;
      s.atSec=n;
      function task(){requireThat(t,'UNKNOWN_TASK','Task ID required');return t}
      function timer(){const v=s.timers[c.timerId];requireThat(validId(c.timerId)&&own(s.timers,c.timerId)&&v.status==='open','TIMER','Timer is not open');return v}
      function confirmed(){requireThat(c.confirmed===true,'CONFIRMATION','Explicit physical confirmation required')}
      switch(c.type){
        case 'task.start':case 'task.resume':{
          task();eligible(t,s,n,true);
          const w=s.work[t.id];requireThat(c.type==='task.start'?!w:w?.status==='paused','WORK','Use the correct start/resume operation');
          if(s.active){requireThat(c.switchActive===true,'COOK_BUSY','Pause or explicitly switch the current hands-on task');pause(s,s.active,n)}
          s.work[t.id]=w?{...w,status:'active',anchorSec:n}:{status:'active',anchorSec:n,remainingSec:Math.round(t.dur*60)};
          s.active=t.id;break;
        }
        case 'task.pause':task();pause(s,t.id,n);break;
        case 'task.extend':{
          task();const w=s.work[t.id];requireThat(w&&!t.check&&!t.auto&&!t.arrival,'WORK','Use an explicit cooking-check defer for checks');
          requireThat(duration(c.durationSec),'DURATION','Specify 6–10800 whole seconds');
          w.remainingSec=remaining(w,n)+c.durationSec;requireThat(w.remainingSec<=86400,'DURATION','Excessive work allowance');
          if(w.status==='active')w.anchorSec=n;delete w.expiredAt;break;
        }
        case 'task.complete':case 'task.skip':{
          task();eligible(t,s,n);confirmed();
          requireThat(!t.arrival,'ARRIVAL','Use arrival.record with the actual condition');
          if(c.type==='task.skip')requireThat(t.optional===true,'MANDATORY','Required steps cannot be skipped');
          if(t.id==='serve'){
            const reasons=blockersForService(s,n);requireThat(!reasons.length,'SERVICE_BLOCKED',reasons.join('; '));
          }
          if(t.unload)requireThat(Object.values(p.occupancy).includes(t.unload),'OCCUPANCY','No recorded tray to remove');
          const before=new Set(Object.keys(p.skipped));
          requireThat(K.apply(tasks,p,t.id,min(n),c.type==='task.skip'?'skip':'complete'),'BLOCKED','Legacy constraint rejected action');
          classifySkips(s,before,t,null);closeWork(s,t.id);break;
        }
        case 'check.defer':{
          task();eligible(t,s,n);confirmed();
          requireThat(t.check&&duration(c.durationSec),'DURATION','Use a positive exact duration for a cooking check');
          requireThat(K.apply(tasks,p,t.id,min(n),'extend',min(c.durationSec)),'BLOCKED','Check cannot be rescheduled');
          closeWork(s,t.id);break;
        }
        case 'arrival.record':{
          task();eligible(t,s,n);confirmed();requireThat(t.arrival&&['hot','chilled','unsafe'].includes(c.condition),'ARRIVAL','Specify actual arrival condition');
          requireThat(!p.unsafe[t.arrival]||c.condition==='unsafe'||c.replacementConfirmed===true,'ARRIVAL','Previous unsafe arrival requires explicit confirmed safe replacement; do not relabel it');
          const before=new Set(Object.keys(p.skipped));const result=K.apply(tasks,p,t.id,min(n),'complete',c.condition);
          // Legacy engine deliberately returns false on unsafe arrival while recording warning.
          requireThat(result||c.condition==='unsafe'&&p.unsafe[t.arrival]===true,'ARRIVAL','Arrival rejected');
          classifySkips(s,before,t,c.condition);closeWork(s,t.id);break;
        }
        case 'holding.record':{
          confirmed();requireThat(dishIds.has(c.dish)&&held(s).includes(c.dish),'HOLDING','Dish is not recorded as currently held');
          requireThat(['confirmed','uncertain'].includes(c.condition),'HOLDING','Specify actual holding observation');
          p.hold[c.dish]=min(n);if(c.condition==='uncertain')p.unsafe[c.dish]=true;
          // A later positive reading does not erase unsafe history.
          break;
        }
        case 'dish.omit':{
          confirmed();requireThat(dishIds.has(c.dish)&&!finished(s,'serve')&&!(c.dish==='pastries'&&finished(s,'starters')),'DISH','Cannot omit this dish');
          requireThat(!own(p.omitted,c.dish),'DISH','Dish already omitted');
          requireThat(!Object.values(p.occupancy).includes(c.dish),'OCCUPANCY','Confirm actual tray removal before omission; physical reconciliation required');
          // Stage 1 supports the validated legacy arrival branches and already-ready
          // dishes. Earlier general omission changes need a reviewed dependency map.
          requireThat(['gammon','stuffing'].includes(c.dish)||own(p.ready,c.dish),'DISH','Omission of unprepared dish needs reviewed task mapping');
          p.omitted[c.dish]=min(n);delete p.unsafe[c.dish];delete p.ready[c.dish];delete p.hold[c.dish];
          if(['gammon','stuffing'].includes(c.dish)){
            p.arrivals[c.dish]='omitted';
            for(const b of tasks.filter(x=>x.branch===c.dish||x.arrival===c.dish||c.dish==='gammon'&&x.id==='carvegam'))if(!K.done(p,b.id)){p.skipped[b.id]=min(n);s.dispositions[b.id]='not-applicable';closeWork(s,b.id)}
          }
          if(c.dish==='turkey'&&!K.done(p,'carveturkey')){p.skipped.carveturkey=min(n);s.dispositions.carveturkey='not-applicable';closeWork(s,'carveturkey')}
          break;
        }
        case 'missed.review':{
          task();confirmed();requireThat(s.dispositions[t.id]==='missed'&&!own(s.review,t.id),'REVIEW','Task is not an unresolved missed step');
          requireThat(typeof c.note==='string'&&c.note.trim().length>=3&&c.note.length<=500,'REVIEW','Record what actually happened / how it was reconciled');
          s.review[t.id]={atSec:n,note:c.note.trim()};break;
        }
        case 'timer.create':{
          requireThat(validId(c.timerId)&&!own(s.timers,c.timerId)&&duration(c.durationSec),'TIMER','Invalid timer ID or exact duration');
          requireThat(Object.values(s.timers).filter(x=>x.status==='open').length<12,'TIMER','Maximum 12 open custom timers');
          requireThat(typeof c.label==='string'&&c.label.trim().length>0&&c.label.length<=50,'TIMER','Timer label required (max 50 chars)');
          s.timers[c.timerId]={label:c.label.trim(),startSec:n,endSec:n+c.durationSec,status:'open',dueLogged:false};break;
        }
        case 'timer.extend':{const x=timer();requireThat(duration(c.durationSec),'DURATION','Specify a positive exact number of seconds');x.endSec=Math.max(n,x.endSec)+c.durationSec;x.dueLogged=false;break}
        case 'timer.ack':{const x=timer();requireThat(n>=x.endSec,'TIMER','Timer has not expired; use explicit Cancel');x.status='acknowledged';break}
        case 'timer.cancel':timer().status='cancelled';break;
        case 'target.set':requireThat(Number.isInteger(c.targetMin)&&c.targetMin>=0&&c.targetMin<1440&&!finished(s,'serve'),'TARGET','Invalid target or service already recorded');p.target=c.targetMin;break;
        case 'clock.reconcile':{
          // Never confirm a physical task. Only elapsed passive milestones and notice flags.
          for(const t of tasks.filter(x=>x.auto&&!K.done(p,x.id)&&!K.blocked(x,p)&&dueSec(x,s)<=n&&n>=0)){
            const at=dueSec(t,s);requireThat(K.apply(tasks,p,t.id,min(at)),'BLOCKED','Passive checkpoint could not reconcile');
          }
          for(const w of Object.values(s.work))if(w.status==='active'&&remaining(w,n)===0)w.expiredAt??=w.anchorSec+w.remainingSec;
          for(const x of Object.values(s.timers))if(x.status==='open'&&n>=x.endSec)x.dueLogged=true;
          const probe=copy(s);probe.atSec=original.atSec;if(same(probe,original))return original;
          break;
        }
        case 'forecast.record':{
          // Persist a previous valid forecast only after independent calculation, never accept arbitrary caller ETA.
          const f=projection(s,n);if(f.finishSec===null)return original;
          if(s.lastValidForecast?.finishSec===f.finishSec&&s.lastValidForecast?.asOfSec===n)return original;
          s.lastValidForecast={finishSec:f.finishSec,asOfSec:n};break;
        }
      }
      validateSnapshot(s);return s;
    }
    function header(r){requireThat(object(r)&&r.schema===SCHEMA&&r.planId===planId&&validId(r.sessionId)&&['live','rehearsal'].includes(r.kind)&&Number.isSafeInteger(r.revision)&&r.revision>=0&&Array.isArray(r.journal)&&r.journal.length===r.revision,'CORRUPT','Invalid state envelope or incompatible plan')}
    function verify(r){
      header(r);validateSnapshot(r.seed);validateSnapshot(r.snapshot);
      requireThat(r.seed.sessionId===r.sessionId&&r.snapshot.sessionId===r.sessionId&&r.seed.kind===r.kind&&r.snapshot.kind===r.kind,'CORRUPT','Session envelope mismatch');
      let s=copy(r.seed),ids=new Set();
      for(let i=0;i<r.journal.length;i++){
        const e=r.journal[i];requireThat(e.revision===i+1&&object(e.command)&&!ids.has(e.command.id),'CORRUPT','Invalid/duplicate journal event');
        const next=applyCommand(s,e.command);requireThat(next!==s,'CORRUPT','Journal contains a no-op');s=next;ids.add(e.command.id);
      }
      requireThat(same(s,r.snapshot),'CORRUPT','Snapshot differs from journal replay');return true;
    }
    function commit(record,c,expectedRevision){
      header(record);validateSnapshot(record.snapshot);
      // Idempotent retry only for the exact original command, even if another revision followed.
      const prior=record.journal.find(e=>e.command.id===c?.id);
      if(prior){requireThat(same(prior.command,c),'DUPLICATE_ID','Command ID reused with different content');return {record:copy(record),status:'duplicate',revision:record.revision}}
      requireThat(expectedRevision===record.revision,'STALE_REVISION','Kitchen changed; refresh and revalidate');
      const next=applyCommand(record.snapshot,c);
      if(next===record.snapshot)return {record:copy(record),status:'no-change',revision:record.revision};
      const result=copy(record);result.revision++;result.journal.push({revision:result.revision,command:copy(c)});result.snapshot=next;
      return {record:result,status:'committed',revision:result.revision};
    }
    function validAlert(snapshot,alert,now){
      requireThat(time(now)&&now>=snapshot.atSec,'CLOCK','Invalid alert clock');
      const v=derive(snapshot,now);
      if(alert.kind==='upcoming')return v.upcoming.some(r=>r.id===alert.taskId&&r.dueSec===alert.dueSec&&r.dueSec>now&&r.dueSec-now<=300);
      if(alert.kind==='due')return v.actions.some(r=>r.id===alert.taskId&&['check-due','due'].includes(r.status)&&r.atSec===alert.dueSec);
      if(alert.kind==='overdue')return v.actions.some(r=>r.id===alert.taskId&&r.status==='overdue'&&r.atSec===alert.dueSec);
      return false;
    }
    function nextCheckpoint(s,now){
      const v=derive(s,now);const xs=[...v.upcoming.map(x=>x.dueSec),...v.timers.map(x=>x.deadlineSec),...held(s).filter(d=>!['yorkshire','bread','gravy'].includes(d)).map(d=>sec((s.progress.hold[d]??s.progress.ready[d])+20))].filter(x=>finite(x)&&x>now);
      return xs.length?Math.min(...xs):null;
    }
    // Conservative migration: keep raw source untouched. Never manufacture a missing
    // completion, choose between conflicting active records, or clear unsafe history.
    function migrateLegacy(raw,{sessionId,atSec}){
      requireThat(typeof raw==='string','MIGRATION','Migration requires original JSON string');
      requireThat(sessionId===liveSessionId&&time(atSec),'MIGRATION','Use the canonical live session for migration');
      let legacy;try{legacy=JSON.parse(raw)}catch{throw new RuleError('MIGRATION','Unreadable legacy data; retain raw backup')}
      requireThat(object(legacy),'MIGRATION','Legacy state is not an object');
      const base=freshProgress();
      for(const k of Object.keys(base))if(k!=='omitted')requireThat(own(legacy,k),'MIGRATION','Missing legacy field: '+k);
      const p=copy(base);for(const k of Object.keys(base))if(own(legacy,k))p[k]=copy(legacy[k]);
      const workIds=new Set([...Object.keys(legacy.started||{}),...Object.keys(legacy.taskWindows||{})]);
      requireThat(workIds.size<=1,'MIGRATION_REVIEW','Multiple old open work windows; review before migration');
      requireThat(!workIds.size,'MIGRATION_REVIEW','Existing active work must be explicitly reconciled, not guessed');
      p.started={};
      const dispositions={};for(const id of Object.keys(p.skipped)){
        const t=get(id);
        dispositions[id]=(t.branch&&['hot','omitted'].includes(p.arrivals[t.branch]))||(t.arrival&&p.arrivals[t.arrival]==='omitted')||(id==='carvegam'&&p.arrivals.gammon==='omitted')||(id==='carveturkey'&&own(p.omitted,'turkey'))?'not-applicable':t.optional?'optional':'missed';
      }
      const timers={};for(const [id,t] of Object.entries(legacy.customTimers||{})){
        requireThat(validId(id)&&object(t)&&typeof t.label==='string'&&finite(t.start)&&finite(t.end)&&typeof t.ack==='boolean','MIGRATION_REVIEW','Invalid legacy timer');
        timers[id]={label:t.label,startSec:sec(t.start),endSec:sec(t.end),status:t.ack?'acknowledged':'open',dueLogged:!!t.dueLogged};
      }
      for(const [id,v] of Object.entries(p.done))requireThat(sec(v)<=atSec,'MIGRATION_REVIEW','Recorded task after migration clock: '+id);
      const seed={sessionId,kind:'live',atSec,firstAtSec:atSec,progress:p,work:{},active:null,timers,dispositions,review:{},lastValidForecast:null};
      return {record:assemble(seed),legacyBackup:raw,warnings:['Legacy state preserved as migration seed, not fabricated event history.','Skipped required steps need review.','Preferences/ingredient checklists outside the core are not migrated by this prototype.']};
    }
    return {create,commit,verify,derive,projection,validAlert,nextCheckpoint,migrateLegacy,RuleError,planId,liveSessionId};
  }
  return {createEngine,RuleError,SCHEMA};
});
