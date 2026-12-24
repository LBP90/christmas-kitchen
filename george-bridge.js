/* V6 George recorded-voice adapter 0.1.
 * No playback, device speech, recognition, or state mutation.
 * All state-sensitive plans are derived from a verified V6 record. Keep the
 * original pack immutable. Prepare immediately before playback; call canPlay
 * before EVERY segment (and on state
 * changes) using the latest committed record and authoritative cooking clock.
 */
(function(root,factory){
 const api=factory();
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GeorgeV6Bridge=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const PLAN='beta522-data-sha256:91d6e3b03b81cd86046a830c35b372653133807daaa54f37443740e8e9091e77';
 const SCHEDULE='6f48d1e99c2b04bb8f7d2be014f394c314c1731e1f24259a33a662c1c6fc11bf';
 const // Legacy wording conflicts with V6 single active cook / pause semantics.
  QUARANTINE=new Set(['status-switch-task','status-other-active']);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const idOkay=x=>typeof x==='string'&&/^[a-z0-9-]+$/.test(x);
 function create(engine,composer,rawIndex){
  // New schedules require a reviewed voice manifest, not a bypassed hash.
  if(engine.planId!==PLAN||!rawIndex||rawIndex.schema!==1||rawIndex.schedule_sha256!==SCHEDULE||rawIndex.voice!=='bm_george'||rawIndex.language!=='en-gb'||rawIndex.speed!==.95||rawIndex.batch!=='all'||rawIndex.count!==4242||Object.keys(rawIndex.clips||{}).length!==4242)throw Error('Voice pack missing or incompatible with current programme');
  const index=clone(rawIndex);
  for(const [id,clip] of Object.entries(index.clips))if(!idOkay(id)||clip.path!=='audio/george-v1/'+id+'.mp3'||typeof clip.text!=='string'||!Number.isInteger(clip.bytes)||clip.bytes<=0||!/^([0-9a-f]{64})$/.test(clip.sha256))throw Error('Invalid clip manifest: '+id);
  for(const id of index.base_ids||[])if(!idOkay(id))throw Error('Invalid base ID');
  const text=(reason)=>({kind:'text',reason,parts:[],text:''});
  function recordView(record,now,forecast=false){
    engine.verify(record);return engine.derive(record.snapshot,now,{forecast});
  }
  function pick(parts,caption=''){
    if(!parts?.length||parts.some(x=>!x||QUARANTINE.has(x.id)||!idOkay(x.id)||x.path!==(x.source==='existing'?'audio/':'audio/george-v1/')+x.id+'.mp3'))return text('Required recording is unavailable or incompatible');
    return {kind:'sequence',parts,reason:'Recorded response',text:caption||parts.map(x=>x.text).filter(Boolean).join(' ')};
  }
  const direct=(ids,caption)=>pick(ids.map(id=>composer.resolve(index,id)),caption);
  const compose=(event,caption)=>{const p=composer.plan(index,event);return p.ok?pick(p.clips,caption):text(p.reason)};
  const minute=sec=>Number.isFinite(sec)&&sec>=0&&sec<86400?Math.ceil(sec/60):null;
  function notice(record,q,now){
   const v=recordView(record,now);
   if(!q||!engine.validAlert(record.snapshot,q,now))return text('Notice no longer actionable');
   const taskId=q.taskId;
   if(taskId.startsWith('hold-')){
     const dishId=taskId.slice(5);return compose({kind:'holdCheck',dishId,actionable:true},v.actions.find(x=>x.id===taskId)?.title);
   }
   if(taskId.startsWith('timer:'))return compose({kind:'timerExpired',remaining:0},v.actions.find(x=>x.id===taskId)?.title+' — timer expired');
   if(q.kind==='overdue')return compose({kind:'overdue',taskId,windowOpen:true,remaining:0});
   if(q.kind==='due')return compose({kind:'due',taskId,actionable:true});
   if(q.kind==='upcoming'){
     // Stable absolute time avoids a countdown changing while the clip loads.
     const at=minute(q.dueSec);return at===null?text('Future checkpoint clock unavailable'):compose({kind:'upcoming',taskId,at,due:false});
   }
   return text('Unknown notice kind');
  }
  function read(record,q,now){
   const v=recordView(record,now,q.kind==='forecast');
   switch(q.kind){
    case 'current':{
      const r=v.rows.find(x=>x.id===v.active);
      return r?compose({kind:'current',taskId:r.id,windowOpen:true,remaining:r.remainingSec/60}):direct(['status-no-active']);
    }
    case 'priority':{
      const a=v.actions[0];
      if(!a)return direct(['status-no-due']);
      return notice(record,{kind:a.status==='overdue'?'overdue':'due',taskId:a.id,dueSec:a.atSec},now);
    }
    case 'next':{
      // Do not call a blocked task actionable or pretend a future task is due.
      const a=v.actions.find(x=>x.status!=='overdue');if(a)return notice(record,{kind:'due',taskId:a.id,dueSec:a.atSec},now);
      const x=v.upcoming[0];if(!x)return direct(['status-no-next']);
      const at=minute(x.dueSec);return at===null?text('Future checkpoint clock unavailable'):compose({kind:'upcoming',taskId:x.id,at,due:false});
    }
    case 'attention':{
      if(!v.actions.length)return direct(['status-no-due']);
      const a=v.actions[0];
      return notice(record,{kind:a.status==='overdue'?'overdue':'due',taskId:a.id,dueSec:a.atSec},now);
    }
    case 'dish':{
      const d=v.dishes.find(x=>x.id===q.dishId);if(!d)return text('Unknown dish');
      // Served is not the same as held. No exact supported spoken served phrase.
      const map={'omitted':'omitted','unsafe':'unsafe','ready-held':'held','holding-check-due':'held','in-oven':'oven','not-ready':'not-ready'};
      if(!map[d.status])return {...text('Dish status not expressible safely by this library'),text:d.title+' — '+d.status};
      return compose({kind:'dishStatus',dishId:d.id,stateVerified:true,status:map[d.status]},d.title+' — '+d.status);
    }
    case 'forecast':{
      if(v.forecast.finishSec===null)return direct(['status-forecast-blocked'],'Forecast blocked'+(v.forecast.lastValid?'; last valid estimate retained on-screen':''));
      const target=minute(v.targetSec),estimate=minute(v.forecast.finishSec);
      return target===null||estimate===null?text('Forecast clock unavailable'):compose({kind:'forecast',target,estimate});
    }
    case 'timer':{
      const t=v.timers.find(x=>x.id===q.timerId);
      if(!t)return direct(['timer-not-running']);
      return t.deadlineSec<=now?compose({kind:'timerExpired',remaining:0},t.title+' — due'):compose({kind:'timerRemaining',minutes:(t.deadlineSec-now)/60},t.title+' — '+(t.deadlineSec-now)+' seconds remaining');
    }
    case 'recipe':
      return q.part==='ingredients'||q.part==='method'?compose({kind:'recipe',recipeId:q.recipeId,ingredients:q.part==='ingredients',method:q.part==='method'}):compose({kind:'recipe',recipeId:q.recipeId});
    default:return text('Unsupported read-only request');
   }
  }
  function ack(record,q,now){
   recordView(record,now);
   const last=record.journal.at(-1),s=record.snapshot,c=last?.command;
   // A receipt MUST come from successful store commit. Old receipts and no-op
   // retries are not new successes. Replay guards against changed snapshots.
   if(!c||q.receiptStatus!=='committed'||q.revision!==record.revision||q.commandId!==c.id||last.revision!==q.revision)return text('No current committed transaction to acknowledge');
   const fact={taskId:c.taskId,committed:true,verified:true};
   switch(c.type){
    case 'task.complete':return !Object.hasOwn(s.progress.done,c.taskId)?text('No completion fact'):compose({...fact,kind:c.taskId==='serve'?'serviceRecorded':'complete'});
    case 'task.start':return s.active===c.taskId?compose({...fact,kind:'started'}):text('Task no longer active');
    case 'task.extend':return compose({...fact,kind:'delayApplied',minutes:c.durationSec/60});
    case 'task.skip':return s.dispositions[c.taskId]==='optional'?compose({...fact,kind:'skipRecorded',optional:true}):text('No optional skip fact');
    case 'arrival.record':return s.progress.arrivals[c.taskId==='gamarrival'?'gammon':'stuffing']===c.condition?compose({...fact,kind:'arrivalRecorded',condition:c.condition}):text('No matching arrival fact');
    case 'timer.create':return s.timers[c.timerId]?.status==='open'?compose({...fact,kind:'timerStarted',minutes:c.durationSec/60},s.timers[c.timerId].label+' — timer started'):text('Timer no longer running');
    case 'timer.extend':return s.timers[c.timerId]?.status==='open'?compose({...fact,kind:'timerExtended'},s.timers[c.timerId].label+' — extended by '+c.durationSec+' seconds'):text('Timer not open');
    case 'timer.cancel':return s.timers[c.timerId]?.status==='cancelled'?compose({...fact,kind:'timerCancelled'}):text('Cancellation not recorded');
    case 'timer.ack':return s.timers[c.timerId]?.status==='acknowledged'?direct(['timer-acknowledged']):text('Acknowledgment not recorded');
    case 'dish.omit':return Object.hasOwn(s.progress.omitted,c.dish)?compose({...fact,kind:'omitRecorded',dishId:c.dish}):text('Omission not recorded');
    case 'holding.record':return c.condition==='uncertain'&&s.progress.unsafe[c.dish]===true?compose({...fact,kind:'holdUnsafeRecorded'}):text('Holding observation recorded; no accurate positive recorded acknowledgement');
    // No "cooking checkpoints unchanged" after defer; no "other active
    // countdown" after Pause/Switch; no legacy Undo claim. Use text safely.
    default:return text('Committed action has no exact compatible recorded confirmation');
   }
  }
  function plan(record,request,now){
   try{
    const q=clone(request);if(!record||!q||!Number.isSafeInteger(now))return text('Invalid request');
    const response=q.intent==='notice'?notice(record,q.notice,now):q.intent==='read'?read(record,q,now):q.intent==='ack'?ack(record,q,now):text('Unsupported voice intent');
    if(response.kind==='sequence')return {...response,basis:{sessionId:record.sessionId,revision:record.revision,plannedAtSec:now,request:q},clipIds:response.parts.map(x=>x.id)};
    return response;
   }catch(e){return text('State or recording not verified: '+e.message)}
  }
  const matches=(a,b)=>a?.kind==='sequence'&&b?.kind==='sequence'&&JSON.stringify(a.parts)===JSON.stringify(b.parts)&&JSON.stringify(a.clipIds)===JSON.stringify(b.clipIds);
  // Refresh relative durations immediately before starting the audio sequence.
  // No old read/ack should be replayed following a committed state change.
  function prepareForPlayback(latest,planned,now){
    const q=planned?.basis;
    if(planned?.kind!=='sequence'||!q||latest?.sessionId!==q.sessionId||now<q.plannedAtSec)return text('Playback request expired or belongs to another kitchen');
    if(q.request.intent!=='notice'&&latest.revision!==q.revision)return text('State has changed; ask again');
    if(latest.revision===q.revision&&!matches(plan(latest,q.request,q.plannedAtSec),planned))return text('Original playback route is invalid');
    const fresh=plan(latest,q.request,now);
    return fresh.kind==='sequence'?{...fresh,playbackPrepared:true}:fresh;
  }
  // Re-derive before each segment. Dynamic durations are true at the start
  // of an utterance, not continuously rewritten mid-sentence. Cancel them
  // on revision change or expiry, and never allow a different route.
  function canPlay(latest,planned,now){
    const q=planned?.basis;
    if(planned?.kind!=='sequence'||!q||latest?.sessionId!==q.sessionId||now<q.plannedAtSec)return false;
    if(q.request.intent!=='notice'&&latest.revision!==q.revision)return false;
    const fresh=plan(latest,q.request,now);
    if(matches(fresh,planned))return true;
    if(planned.playbackPrepared===true&&q.request.intent==='read'&&['timer','current'].includes(q.request.kind)&&latest.revision===q.revision&&fresh.kind==='sequence'&&matches(plan(latest,q.request,q.plannedAtSec),planned)){
      const flags=['timer-expired','timer-due-now','timer-not-running','status-no-active'];
      return flags.every(id=>fresh.clipIds.includes(id)===planned.clipIds.includes(id));
    }
    return false;
  }
  return {plan,prepareForPlayback,canPlay,quarantined:[...QUARANTINE],planId:PLAN,scheduleHash:SCHEDULE};
 }
 return {create};
});
