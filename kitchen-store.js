/* V6 storage adapter: one record per isolated session, atomic revision + journal.
 * IndexedDB is tested separately on a real device before shipping. Memory adapter
 * is used for reproducible pure/transaction protocol tests and the rehearsal lab.
 */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.KitchenStore=api})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const clone=x=>JSON.parse(JSON.stringify(x));
 function error(code,msg){const e=new Error(msg);e.code=code;return e}
 function memory(engine){
   const records=new Map(),backups=new Map();let sequence=Promise.resolve();
   const serial=fn=>{const p=sequence.then(fn);sequence=p.catch(()=>{});return p};
   return {create(record,backup=null){return serial(()=>{engine.verify(record);if(records.has(record.sessionId))throw error('EXISTS','Session exists');records.set(record.sessionId,clone(record));if(backup!==null)backups.set(record.sessionId,backup);return clone(record)})},
     load(id){return serial(()=>{const r=records.get(id);if(!r)throw error('NOT_FOUND','Session not found');engine.verify(r);return clone(r)})},
     dispatch(id,command,expectedRevision){return serial(()=>{const r=records.get(id);if(!r)throw error('NOT_FOUND','Session not found');engine.verify(r);const outcome=engine.commit(r,command,expectedRevision);if(outcome.status==='committed')records.set(id,clone(outcome.record));return clone(outcome)})},
     rawBackup(id){return serial(()=>backups.get(id)??null)}};
 }
 function indexedDB(engine,{idb=globalThis.indexedDB,dbName='christmas-kitchen-v6-foundation'}={}){
   if(!idb)throw error('STORAGE_UNAVAILABLE','IndexedDB not available; do not silently create a new kitchen');
   let dbPromise;
   function open(){return dbPromise??=new Promise((resolve,reject)=>{
     const req=idb.open(dbName,1);
     req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('sessions'))db.createObjectStore('sessions',{keyPath:'sessionId'});if(!db.objectStoreNames.contains('backups'))db.createObjectStore('backups',{keyPath:'sessionId'})};
     req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();dbPromise=null};resolve(db)};
     req.onerror=()=>reject(req.error||error('STORAGE','Open failed'));
     req.onblocked=()=>reject(error('STORAGE_BLOCKED','Close other instances before updating the kitchen database'));
   }).catch(e=>{dbPromise=null;throw e})}
   async function transaction(names,mode,body){
     const db=await open();
     return new Promise((resolve,reject)=>{
       let tx,result,failure;
       try{tx=db.transaction(names,mode)}catch(e){reject(e);return}
       function abort(e){failure=e;try{tx.abort()}catch{reject(e)}}
       tx.oncomplete=()=>resolve(clone(result));
       tx.onabort=()=>reject(failure||tx.error||error('STORAGE','Transaction aborted'));
       tx.onerror=()=>{}; // onabort handles the request/transaction failure
       try{body(tx,x=>{result=x},abort)}catch(e){abort(e)}
     });
   }
   return {
     create(record,backup=null){
       // Validate before the transaction; unique key + backup in same commit.
       engine.verify(record);
       return transaction(['sessions','backups'],'readwrite',(tx,finish,abort)=>{
         const req=tx.objectStore('sessions').add(clone(record));
         req.onerror=()=>abort(error('EXISTS','Session already exists or could not be created'));
         if(backup!==null)tx.objectStore('backups').add({sessionId:record.sessionId,raw:backup});
         finish(record);
       });
     },
     load(id){return transaction(['sessions'],'readonly',(tx,finish,abort)=>{
       const q=tx.objectStore('sessions').get(id);
       q.onsuccess=()=>{try{if(!q.result)throw error('NOT_FOUND','Session not found');engine.verify(q.result);finish(q.result)}catch(e){abort(e)}};
     })},
     dispatch(id,command,expectedRevision){
       // Get, verify, compare-and-swap and journal append are one readwrite transaction.
       // No await inside the transaction: no gap for a stale tab to overwrite changes.
       return transaction(['sessions'],'readwrite',(tx,finish,abort)=>{
         const store=tx.objectStore('sessions'),q=store.get(id);
         q.onsuccess=()=>{try{if(!q.result)throw error('NOT_FOUND','Session not found');engine.verify(q.result);const out=engine.commit(q.result,command,expectedRevision);if(out.status==='committed')store.put(out.record);finish(out)}catch(e){abort(e)}};
       });
     },
     rawBackup(id){return transaction(['backups'],'readonly',(tx,finish)=>{const q=tx.objectStore('backups').get(id);q.onsuccess=()=>finish(q.result?.raw??null)})},
     async close(){if(dbPromise){const db=await dbPromise;db.close();dbPromise=null}}
   };
 }
 // One public command/confirmation interface; state is cloned on read.
 // A producer may be GUI/George/system, not a direct pointer to application state.
 async function controller(engine,repo,sessionId,{clock,interactionClock=()=>Math.floor((globalThis.performance?.now?.()??Date.now())/1000)}){
   let state=await repo.load(sessionId),pending=null;
   const now=()=>{const t=clock();if(!Number.isSafeInteger(t))throw error('CLOCK','Clock adapter must return whole seconds');return t};
   const read=()=>clone(state);
   async function refresh(){state=await repo.load(sessionId);return read()}
   async function commit(command,expectedRevision=state.revision){
     const outcome=await repo.dispatch(sessionId,command,expectedRevision);
     state=outcome.record;return {status:outcome.status,revision:outcome.revision,state:read()};
   }
   async function dispatch(command,expectedRevision=state.revision){
     if(command.source==='george')throw error('CONFIRMATION','George must confirm the stored proposal');
     if(command.sessionId!==sessionId)throw error('SESSION','Command addressed to another kitchen');
     const prior=state.journal.find(e=>e.command.id===command.id);
     const stamped={...clone(command),atSec:prior?prior.command.atSec:now()};
     return commit(stamped,expectedRevision);
   }
   function proposal(command){
     if(command.source!=='george')throw error('SOURCE','Only George proposals use this route');
     const c={...clone(command),sessionId,atSec:now(),confirmed:true};
     // Dry-run only; do not record before confirmation.
     engine.commit(state,c,state.revision);
     const started=interactionClock();if(!Number.isFinite(started))throw error('CLOCK','Invalid interaction clock');
     pending={sessionId,expectedRevision:state.revision,command:c,createdInteractionSec:started,expiresInteractionSec:started+45};return clone(pending);
   }
   async function confirm(p){
     const actual=pending;pending=null;
     if(!actual||!p||JSON.stringify(p)!==JSON.stringify(actual)||actual.sessionId!==sessionId||interactionClock()>actual.expiresInteractionSec||interactionClock()<actual.createdInteractionSec)throw error('PROPOSAL_EXPIRED','Proposal expired, changed or invalid; ask again');
     p=actual;
     // Never advance a stale proposal to the new revision automatically.
     if(state.revision!==p.expectedRevision)throw error('STALE_REVISION','Kitchen changed since proposal; ask again');
     if(state.journal.some(e=>e.command.id===p.command.id))throw error('DUPLICATE_ID','Proposal already used');
     return commit({...p.command,atSec:now()},p.expectedRevision);
   }
   return {read,refresh,dispatch,proposal,confirm,cancelProposal(){pending=null},view(opts){return engine.derive(state.snapshot,now(),opts)}};
 }
 return {memory,indexedDB,controller};
});
