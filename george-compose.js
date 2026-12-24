/* Future George integration helper. Pure lookup/assembly; no audio playback, clocks,
   microphone access, speech recognition, network calls or kitchen state mutation.
   The caller MUST validate the kitchen state and intent before invoking. */
(function(root){
'use strict';
const pad=(v,n)=>String(v).padStart(n,'0');
function resolve(index,id,seen=new Set()){
 if(seen.has(id))return null;seen.add(id);
 const clip=index.clips?.[id];
 if(clip&&/^audio\/george-v1\/[a-z0-9-]+\.mp3$/.test(clip.path))return {id,path:clip.path,text:clip.text||'',source:'expansion'};
 const alias=index.aliases?.[id];
 if(alias?.base)return resolve(index,alias.base,seen);
 if(alias?.new)return resolve(index,alias.new,seen);
 if(index.base_ids?.includes(id)&&/^[a-z0-9-]+$/.test(id))return {id,path:'audio/'+id+'.mp3',text:'',source:'existing'};
 return null
}
function duration(minutes){
 if(!Number.isFinite(minutes)||minutes<0)return null;
 let seconds=Math.ceil(minutes*60-1e-7);
 if(seconds===0)return ['timer-due-now'];
 let m=Math.floor(seconds/60),s=seconds%60;
 if(m>180)return null;
 return [...(m?['minutes-'+pad(m,3)]:[]),...(s?['seconds-'+pad(s,2)]:[])];
}
function timeOfDay(minute){
 if(!Number.isInteger(minute)||minute<0||minute>=1440)return null;
 return 'clock-'+pad(Math.floor(minute/60),2)+pad(minute%60,2);
}
const transactional=new Set(['complete','started','delayApplied','arrivalRecorded','skipRecorded','timerStarted','timerCancelled','timerExtended','warningSet','undoRecorded','substepRecorded','omitRecorded','holdUnsafeRecorded','serviceRecorded','reportRecorded']);
function plan(index,event={}){
 const fail=(reason)=>({ok:false,reason,clips:[],text:event.text||''});
 if(!index||!event.kind)return fail('No event or voice index');
 if(transactional.has(event.kind)&&!(event.committed===true&&event.verified===true))return fail('State mutation has not been verified');
 const task=event.taskId&&/^([a-z0-9-]+)$/.test(event.taskId)?'task-'+event.taskId+'-':null;
 const dish=event.dishId&&/^[a-z0-9-]+$/.test(event.dishId)?'dish-'+event.dishId+'-':null;
 const step=event.substepId&&/^[a-z0-9-]+$/.test(event.substepId)&&task?'step-'+event.taskId+'-'+event.substepId+'-':null;
 let ids=[],d;
 function addDuration(v){let x=duration(v);if(!x)return false;ids.push(...x);return true}
 switch(event.kind){
 case 'due':if(!task||event.actionable!==true)return fail('Task is not confirmed actionable');ids=[task+'due'];break;
 case 'dueWaiting':if(!task||event.actionable!==true||event.windowOpen===true)return fail('Task is not a due waiting action');ids=[task+'name','status-waiting-cook'];break;
 case 'overdue':if(!task||event.windowOpen!==true||!(event.remaining<=0))return fail('Task window has not expired');ids=[task+'overdue'];break;
 case 'next':if(!task||event.actionable!==true)return fail('Task is not confirmed unblocked');ids=[task+'next'];break;
 case 'current':if(!task)return fail('Missing task');ids=['status-current',task+'name'];if(event.windowOpen){ids.push('timer-remaining');if(!addDuration(event.remaining))return fail('Duration outside range')}break;
 case 'upcoming':if(!task||event.due===true)return fail('Not an upcoming task');ids=[task+'name','status-queued','status-earliest'];d=timeOfDay(event.at);if(!d)return fail('Clock time unavailable');ids.push(d);break;
 case 'advance':if(!task||!(event.remaining>0))return fail('No positive advance interval');ids=['status-upcoming',task+'name','timer-until-start'];if(!addDuration(event.remaining))return fail('Duration unavailable');break;
 case 'askDelay':if(!task)return fail('Missing task');ids=[task+'ask-more-time'];break;
 case 'delayProposal':if(!task)return fail('Missing task');ids=[task+'name','conversation-time-confirm-prefix'];if(!addDuration(event.minutes))return fail('Invalid duration');ids.push('conversation-confirm');break;
 case 'delayApplied':if(!task)return fail('Missing task');ids=[task+'name','conversation-delay-applied'];if(event.minutes!==undefined&&!addDuration(event.minutes))return fail('Invalid duration');
  if(event.forecastBlocked)ids.push('status-forecast-blocked');else if(event.estimate!==undefined){d=timeOfDay(event.estimate);if(!d)return fail('Forecast outside clock vocabulary');ids.push('status-forecast',d,'status-forecast-warning')}break;
 case 'completeProposal':if(!task)return fail('Missing task');ids=[task+'confirm-complete'];break;
 case 'complete':if(!task)return fail('Missing task');ids=[task+'complete'];if(event.nextTaskId&&event.nextActionable===true&&/^[a-z0-9-]+$/.test(event.nextTaskId))ids.push('task-'+event.nextTaskId+'-next');break;
 case 'startProposal':if(!task)return fail('Missing task');ids=[task+'confirm-start'];break;
 case 'started':if(!task)return fail('Missing task');ids=[task+'started'];break;
 case 'blocked':if(!task||event.blocked!==true)return fail('No verified blocker');ids=[task+'blocked'];if(event.blockers?.length){ids.push('status-waiting-for');for(const id of event.blockers)ids.push('task-'+id+'-name')}break;
 case 'already':if(!task||event.recorded!==true)return fail('No recorded state');ids=[task+'already'];break;
 case 'tooEarly':if(!task||event.minimumReached!==false)return fail('No verified minimum conflict');ids=[task+'too-early'];break;
 case 'askArrival':if(!task)return fail('Missing task');ids=[task+'ask-arrival'];break;
 case 'arrivalProposal':case 'arrivalRecorded':if(!task||!['chilled','hot','unsafe'].includes(event.condition))return fail('Missing arrival condition');ids=[task+(event.kind==='arrivalProposal'?'confirm-':'record-')+event.condition];break;
 case 'skipProposal':case 'skipRecorded':if(!task||event.optional!==true)return fail('Task is not verified optional');ids=[task+(event.kind==='skipProposal'?'confirm-skip':'skipped')];break;
 case 'checkpoint':
  if(!task||event.stateVerified!==true||!Number.isFinite(event.remaining))return fail('No verified checkpoint');
  d=timeOfDay(event.at);if(!d)return fail('Clock time unavailable');
  // This is a scheduled checkpoint, not a claim about doneness.
  ids=[task+'name','status-earliest',d];
  if(event.remaining>0){ids.push('timer-until-start');if(!addDuration(event.remaining))return fail('Duration unavailable')}
  else ids.push('timer-due-now');
  ids.push('safety-no-assumption');break;
 case 'taskDuration':if(!task)return fail('Missing task');ids=['status-work-allowance'];if(!addDuration(event.minutes))return fail('Missing duration');break;
 case 'timerRemaining':ids=['timer-remaining'];if(!addDuration(event.minutes))return fail('Missing duration');break;
 case 'timerExpired':if(!(event.remaining<=0))return fail('Timer not expired');ids=['timer-expired'];break;
 case 'timerProposal':if(!(event.minutes>0))return fail('Invalid timer duration');ids=['timer-confirm-set'];if(!addDuration(event.minutes))return fail('Invalid duration');break;
 case 'timerStarted':ids=['timer-started'];if(!addDuration(event.minutes))return fail('Invalid duration');break;
 case 'timerCancelled':ids=['timer-cancel-recorded'];break;
 case 'timerExtended':ids=['timer-extended'];break;
 case 'warningSet':ids=['timer-warning-set'];if(!addDuration(event.minutes))return fail('Invalid duration');break;
 case 'undoRecorded':ids=['conversation-undo-done'];break;
 case 'reportRecorded':ids=['conversation-report-only'];break;
 case 'omitRecorded':if(!dish)return fail('Missing dish');ids=[dish+'omitted'];break;
 case 'holdUnsafeRecorded':ids=['safety-unsafe-report'];break;
 case 'serviceRecorded':ids=['safety-service-recorded'];break;
 case 'dishStatusList':
  if(!Array.isArray(event.items)||!event.items.length||event.items.length>3)return fail('No verified dish states');
  for(const item of event.items){
   if(!/^[a-z0-9-]+$/.test(item.dishId||'')||item.stateVerified!==true||!['not-ready','held','unsafe','oven','omitted'].includes(item.status))return fail('Invalid dish state');
   ids.push('dish-'+item.dishId+'-'+item.status);
   if(item.nextTaskId&&item.nextActionable===true&&/^[a-z0-9-]+$/.test(item.nextTaskId)){ids.push('status-next','task-'+item.nextTaskId+'-name');if(Number.isFinite(item.at)){d=timeOfDay(item.at);if(!d)return fail('Checkpoint clock unavailable');ids.push('status-earliest',d)}}
  }break;
 case 'dishStatus':
  if(!dish||!['not-ready','held','unsafe','not-cooking','outstanding','oven','omitted'].includes(event.status)||event.stateVerified!==true)return fail('Dish status has not been verified');
  ids=[dish+event.status];break;
 case 'holdCheck':if(!dish||event.actionable!==true)return fail('Holding check not due');ids=[dish+'hold-check'];break;
 case 'recipe':
  if(!/^[a-z0-9-]+$/.test(event.recipeId||''))return fail('Unknown recipe');
  ids=['recipe-'+event.recipeId+(event.ingredients?'-ingredients':event.method?'-method':'')];break;
 case 'substepInstruction':case 'substepProposal':case 'substepRecorded':
  if(!step)return fail('Missing substep');
  ids=[step+(event.kind==='substepInstruction'?'instruction':event.kind==='substepProposal'?'confirm':'recorded')];break;
 case 'listNext':
  if(!Array.isArray(event.tasks)||!event.tasks.length)return fail('No available tasks');
  for(const [i,t] of event.tasks.slice(0,3).entries()){
   if(t.actionable!==true)return fail('List contains a blocked task');
   ids.push(['status-first','status-second','status-third'][i],'task-'+t.id+'-name');
   if(!addDuration(t.minutes))return fail('Missing task allowance');if(t.at!==undefined){d=timeOfDay(t.at);if(!d)return fail('Task clock unavailable');ids.push('status-earliest',d)}
  }break;
 case 'clock':d=timeOfDay(event.minute);if(!d)return fail('Invalid clock time');ids=[d];break;
 case 'forecast':
  d=timeOfDay(event.target);let e=timeOfDay(event.estimate);if(!d||!e)return fail('Exact clock time unavailable');
  ids=['status-target',d,'status-forecast',e,'status-forecast-warning'];break;
 case 'generic':
  // Only safe non-mutation conversation responses exposed through generic.
  if(!['conversation-unclear','conversation-unclear-task','conversation-unclear-dish','conversation-unclear-multiple','conversation-cancelled','conversation-no-pending','conversation-pending','conversation-uncertain','conversation-unsupported','conversation-potatoes','conversation-stuffings','conversation-no-change','conversation-failed','conversation-time-question','conversation-time-invalid','conversation-overdue-question','status-overwhelmed','recovery-mic-unavailable','recovery-mic-retry','recovery-no-follow-up','recovery-voice-not-recorded','timer-paused','timer-running','status-queued','safety-no-assumption','timer-independent'].includes(event.id))return fail('Unknown or state-sensitive generic clip');
  ids=[event.id];break;
 default:return fail('Unsupported event')
 }
 const clips=ids.map(id=>resolve(index,id));
 if(clips.some(x=>!x))return fail('Missing recorded clips: '+ids.filter((_,i)=>!clips[i]).join(', '));
 return {ok:true,clips,text:event.text||clips.map(c=>c.text).filter(Boolean).join(' '),reason:null}
}
const api={resolve,plan,duration,timeOfDay};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GeorgeVoice=api
})(typeof window!=='undefined'?window:globalThis);
