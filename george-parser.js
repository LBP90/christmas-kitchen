window.GeorgeParser=function(T,K){
const NUMBERS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60};
function norm(raw){return String(raw||'').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9\s-]/g,' ').replace(/-/g,' ').replace(/\s+/g,' ').trim()}
function minutes(s){let m=s.match(/\b(\d{1,3}|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty)(?: (?:one|two|three|four|five|six|seven|eight|nine))?)\s*(?:minute|minutes|mins|min)\b/);if(!m)return null;let v=Number(m[1]);if(!Number.isFinite(v))v=m[1].split(' ').reduce((a,x)=>a+(NUMBERS[x]||0),0);return v>=1&&v<=60?v:null}
const aliases={
 e0:['herb butter','make herb butter'],e1:['portion fats','dry ingredients'],e2:['glazes and dairy','portion glazes'],e3:['portion sprouts and broccoli ingredients'],e4:['stocks and aromatics','portion stock'],e5:['yorkshire batter','yorkshire pudding batter'],e6:['robust vegetables','eve veg'],e7:['equipment check','check equipment'],e8:['storage check','contingency and storage'],
 butter:['soften butter','soften herb butter'],potprep:['potato prep','potato preparation','prepare potatoes','preparing potatoes','peeling potatoes','peel potatoes','peel and chop potatoes','peeled the potatoes','potatoes peeled'],bed:['turkey roasting tray','turkey roasting bed','roasting tray','roasting bed','turkey tray'],turkeyheat:['bottom left oven to 150','turkey oven preheat','150 degrees','150 c fan'],turkeyprep:['assemble turkey','butter turkey','turkey preparation','turkey prep'],turkeyin:['turkey in the oven','turkey is in the oven','turkey loaded','load turkey','load the turkey'],clean:['poultry station','poultry preparation station','raw poultry station','poultry worktop','cleaning station'],parsnipprep:['parsnip prep','prepare parsnips','preparing parsnips','peeling parsnips','peel parsnips','peel and cut parsnips','parsnips prepared','parsnip preparation'],sproutprep:['sprouts and garlic','sprout preparation','sprout prep','halve sprouts','prepare sprouts'],blanchwater:['ice bath','ice water','iced water','blanching water'],foil:['baste turkey','baste the turkey','basting the turkey','basting turkey','cover turkey','cover the turkey','turkey basted','turkey covered','baste and cover turkey'],sproutblanch:['blanch sprouts','blanch the sprouts','blanching sprouts','blanching the sprouts','sprouts blanching','sprouts boiling','sprouts are boiling','sprouts are now boiling','sprouts cooled and drained'],brocblanch:['blanch broccoli','blanching broccoli','blanching the broccoli','broccoli blanching','broccoli boiling','broccoli cooled and drained'],prosciutto:['crisp prosciutto','toast chestnuts','prosciutto and chestnuts'],arrcheck:['delivery arrangements','confirm delivery'],uncover:['uncover turkey','turkey browning'],parboil:['start parboil','parboil potatoes','start roast potato parboil','roast potatoes boiling'],parboilcheck:['drain roast potatoes','check parboil','drain parboiled potatoes'],turkeycheck:['probe turkey','probe the turkey','check turkey temperature','turkey probe','turkey temperature check'],turkeyout:['remove turkey','turkey out of oven','turkey out of the oven','remove cooked turkey'],dry:['steam dried potatoes','potatoes steam dried','dry potatoes'],topheat:['top left oven to 200','roast potato oven preheat'],fat:['heat roasting fat','hot fat','roasting fat'],bottom200:['bottom left oven to 200','bottom oven to 200'],gravy:['start gravy','make gravy'],pastryheat:['pastry oven preheat','preheat right oven for pastries'],rootprep:['root trays','separate root trays','prepare root trays','prepare carrots and parsnips'],pastryin:['load pastries','warm pastries','pastries in oven'],pastryout:['remove pastries','pastries out'],right180:['right oven to 180','right hand oven to 180'],paxomix:['paxo mix','mix paxo','stuffing mix prep','vegetable stuffing mix'],paxoin:['load paxo','paxo in oven'],gamarrival:['gammon arrival','gammon arrived'],stuffarrival:['sausage stuffing arrival','sausage stuffing arrived'],stuffin:['load sausage stuffing','sausage stuffing in oven'],roastin:['load roasties','roast potatoes in oven','roast potatoes in the oven','roasties in oven'],gammin:['load gammon','gammon in oven','gammon in the oven'],carrotin:['load carrots','carrots in oven','carrots in the oven'],parsnipin:['load parsnips','parsnips in oven','parsnips in the oven'],starters:['serve starters','starters served'],paxocheck:['check paxo'],paxoout:['remove paxo','paxo out'],stuffcheck:['check sausage stuffing','probe sausage stuffing'],stuffout:['remove sausage stuffing','sausage stuffing out'],roastturn1:['first turn roasties','first turn of roast potatoes'],mashstart:['start mash potatoes','start mash','boil mash potatoes','boiling mash potatoes','mash potatoes boiling'],pigsin:['load pigs in blankets','pigs in blankets in oven','pigs in blankets in the oven'],yorkheat:['heat yorkshire tin','yorkshire oven preheat','bottom oven to 210'],carrotturn:['first turn carrots','turn carrots'],parsnipturn:['first turn parsnips','turn parsnips'],pigturn:['turn pigs','turn pigs in blankets'],gamglaze:['glaze gammon','gammon glaze'],mashcream:['infuse mash cream','heat mash cream'],roastturn2:['second turn roasties','second turn of roast potatoes'],roastherbs:['add rosemary to roast potatoes','add garlic and rosemary','roast potato herbs'],carrotglaze:['glaze carrots','carrot glaze'],parsnipglaze:['glaze parsnips','parsnip glaze'],yorkin:['load yorkshires','yorkshire puddings in oven','yorkshires in oven'],mashdrain:['drain mash','drain mash potatoes'],mashfinish:['finish mash','mash and season','mash finished'],gamcheck:['probe gammon','check gammon temperature'],gamout:['remove gammon','gammon out'],brocin:['load broccoli','broccoli in oven'],carrotturn2:['second turn carrots','turn glazed carrots'],parsnipturn2:['second turn parsnips','turn glazed parsnips'],pigcheck:['check pigs in blankets','probe pigs in blankets'],pigout:['remove pigs in blankets','pigs out'],pigrest:['pigs resting period','pigs rested'],roastcheck:['check roasties','check roast potatoes'],roastout:['remove roasties','remove roast potatoes','roast potatoes out'],carrotcheck:['check carrots'],carrotout:['remove carrots','carrots out'],parsnipcheck:['check parsnips'],parsnipout:['remove parsnips','parsnips out'],brocturn:['turn broccoli'],broccheck:['check broccoli'],brocout:['remove broccoli','broccoli out'],sproutfry:['fry sprouts','fry brussels sprouts','frying sprouts','frying the sprouts'],sproutturn:['turn sprouts','add chestnuts and prosciutto'],sproutout:['finish sprouts'],warmplates:['warm plates','warm dinner plates'],yorkcheck:['check yorkshires','check yorkshire puddings'],yorkout:['remove yorkshires','remove yorkshire puddings'],carveturkey:['carve turkey','carve the turkey'],carvegam:['carve gammon','carve the gammon'],gravyfinish:['finish gravy','gravy finished'],bread:['heat bread sauce','microwave bread sauce'],plate:['portion meats','plate meat','dry plates and portion meats'],serve:['serve main course','serve dinner','serve christmas dinner']
};
const intentNorm=x=>norm(x).replace(/\broasted potat(?:o|oes)\b/g,'roast potatoes').replace(/\bpotato\b/g,'potatoes').replace(/\bbrussels? sprouts?\b/g,'sprouts').replace(/\bparsnip\b/g,'parsnips').replace(/\bcarrot\b/g,'carrots').replace(/\bsprout\b/g,'sprouts').replace(/\bbrussel sprout(s)?\b/g,'sprouts').replace(/\byorkshire pudding\b/g,'yorkshire puddings').replace(/\bpig in blankets?\b/g,'pigs in blankets');
const cleanText=x=>intentNorm(x).replace(/^(?:(?:hey|hi|okay|ok|hello) george|george)\b\s*/,'').trim();
const canonical=new Map(T.map(t=>[intentNorm(t.title),t.id]));
const allAliases=[...T.flatMap(t=>[t.title,...(aliases[t.id]||[])].map(a=>({id:t.id,a:intentNorm(a)})))].sort((a,b)=>b.a.length-a.a.length);
function exactTask(s){return canonical.get(s)||allAliases.find(x=>x.a===s)?.id||null}
function findTask(s){
 let exact=exactTask(s);if(exact)return exact;
 let matches=allAliases.filter(x=>(' '+s+' ').includes(' '+x.a+' '));
 if(!matches.length)return null;
 let best=matches[0];let same=matches.filter(x=>x.a.length===best.a.length&&x.id!==best.id);return same.length?null:best.id;
}
function dishFrom(s){
 const d=[['pigs',/\bpigs?(?: in blankets)?\b/],['stuffing',/\b(?:sausage|homemade) stuffing\b/],['paxo',/\b(?:paxo|vegetable stuffing|veg stuffing)\b/],['roasties',/\b(?:roast potatoes|roasties)\b/],['mash',/\b(?:mash|mashed potatoes)\b/],['parsnips',/\bparsnips?\b/],['carrots',/\b(?:carrots?|chantenay)\b/],['turkey',/\bturkey\b/],['sprouts',/\b(?:sprouts?|brussels|brussel)\b/],['broccoli',/\bbroccoli\b/],['gammon',/\bgammon\b/],['yorkshire',/\b(?:yorkshires?|yorkshire puddings?)\b/],['gravy',/\bgravy\b/],['bread',/\bbread sauce\b/],['pastries',/\b(?:pastries|starters)\b/],['potatoes',/\bpotat(?:o|oes)\b/],['stuffingBoth',/\bstuffing\b/]];
 return d.find(x=>x[1].test(s))?.[0]||null
}
function timerLabel(q,dish){
 if(dish)return K.names[dish]||dish;
 let m=q.match(/(?:timer|countdown) (?:for|called|named) (?:the )?([a-z0-9 ]{1,48})$/)||q.match(/^(?:cancel|how long is left on|how long until|time remaining on|what time is left on|is) (?:the )?([a-z0-9 ]{1,48}) timer(?: running)?$/);
 const name=m?.[1]?.trim();return name&&!/^(?:a|the|my|this|that|custom|constructor|prototype|to string|value of|has own property)$/.test(name)?name[0].toUpperCase()+name.slice(1):'Custom'
}
function parse(raw,dialog=null,s=null,now=525){
 let q=cleanText(raw),n=minutes(q),id=findTask(q),dish=dishFrom(q);
 if(!q)return {kind:'empty'}
 if(/^(?:are you listening(?: right now)?|can you hear me(?: now)?|are you still there|are you there|are you working|is your mic(?:rophone)? (?:on|working)|can you still hear me)$/.test(q))return {kind:'micStatus'};
 if(/^(?:what did you hear|what did i say|did you hear me|what was my last (?:instruction|command))$/.test(q))return {kind:'heardStatus'};
 if(/^(?:why (?:havent|arent|didnt) you (?:responded|responding|respond|answering|answer)|(?:what|whats) wrong with (?:your|the) (?:audio|microphone|voice)|sound status|audio status)$/.test(q))return {kind:'voiceStatus'};
 if(/^(?:help|what can (?:you|i) (?:do|say|ask)(?: you)?|show (?:me )?(?:your )?commands|how do i use (?:you|george))$/.test(q))return {kind:'help'};
 if(/^(?:stop|turn off|disable) (?:the |your )?(?:microphone|mic|listening)$/.test(q))return {kind:'micOff'};
 if(dialog?.type==='chooseDelay'||dialog?.type==='chooseRecipe'){
   const ordinal=q.match(/^(?:the )?(?:option )?(first|second|third|fourth|one|two|three|four|[1-4])(?: option| one)?$/);
   const ord=ordinal?({first:0,second:1,third:2,fourth:3,one:0,two:1,three:2,four:3,'1':0,'2':1,'3':2,'4':3}[ordinal[1]]):null;
   let candidates=dialog.choices||[];
   if(ord!==null&&candidates[ord])return {kind:'choice',value:candidates[ord]};
   if(dialog.type==='chooseRecipe'&&dish&&candidates.includes(dish)&&!n&&q.split(' ').length<=6&&!/\b(?:not|no|and|or|maybe|unsure|start|stop|done|finished|complete|delay|time|late|need|skip)\b/.test(q))return {kind:'choice',value:dish};
   if(dialog.type==='chooseDelay'&&!/\b(?:not|no|and|or|maybe|unsure|done|complete|finished|start|skip)\b/.test(q)){
     const stageWords={blanch:'blanch',blanching:'blanch',boiling:'blanch',fry:'fry',frying:'fry',prep:'prep',preparation:'prep',peeling:'peel',turn:'turn',turning:'turn',mash:'mash',roasting:'roast',basting:'bast'};
     let v=id&&candidates.includes(id)?id:null;
     if(!v&&stageWords[q]){let m=candidates.filter(x=>intentNorm(by[x].title).includes(stageWords[q]));if(m.length===1)v=m[0]}
     if(v&&!n)return {kind:'choice',value:v};
   }
 }

 if(/^(stop|stop talking|stop speaking|stop playback|silence|be quiet|skip that)$/.test(q))return {kind:'stop'}
 if(/^(pause|pause that|pause reading|pause playback)$/.test(q))return {kind:'pause'}
 if(/^(continue|resume|carry on|resume reading|continue reading)$/.test(q))return {kind:'resume'}
 if(/^(repeat|repeat that|say that again|say it again|repeat that please)$/.test(q))return {kind:'repeat'}
 if(/^(yes|yes please|yes thats right|thats right|yes thats correct|thats correct|yes go ahead|correct|confirm|confirm that|confirm it|yes confirm|confirm the change|go ahead|affirmative|okay|ok)$/.test(q))return {kind:'confirm'}
 if(/^(cancel|cancel that|forget it|no|no thanks|dont confirm|do not confirm)$/.test(q))return {kind:'cancel'}
 if(/^(?:actually|make that|no i meant|i meant|sorry i meant)\b/.test(q)&&dialog){if(n&&dialog.type==='confirm'&&['delay','timer','warning'].includes(dialog.cmd.action))return {kind:'correctDuration',n};if(id&&dialog.type==='delay')return {kind:'correctTask',id,n}}
 if(dialog?.type==='overdueChoice'){
  if(/^(?:yes )?(?:finished|completed|done|its done|it is done|im finished|i am finished|i have finished|task complete|yes it is finished|yes its finished)$/.test(q))return {kind:'choice',value:'overdue-finish'};
  if(/^(?:i )?need (?:some )?(?:more|extra|additional) time$/.test(q)||/^(?:more|extra|additional) time(?: please)?$/.test(q))return {kind:'choice',value:'overdue-more'};
 }
 if(['delay','overdueChoice'].includes(dialog?.type)){
  const d=q.match(/^(?:(?:another|about|approximately|around|just|give me|i need|make that|it will take|i need another)\s+)?(\d{1,2}|(?:twenty|thirty|forty|fifty)(?: (?:one|two|three|four|five|six|seven|eight|nine))?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|sixty)(?:\s+(?:extra|more|additional))?(?:\s+(?:minutes?|mins?|min)(?:\s+(?:please|extra|more|late))?)?$/);
  if(d){const v=minutes(d[1]+' minutes');if(v&&!/\b(?:not|dont|no|maybe|unsure|or|and)\b/.test(q))return {kind:'durationAnswer',n:v}}
 }
 if(dialog?.type==='delay'&&id&&exactTask(q))return {kind:'correctTask',id}
 if(dialog?.type==='arrival'&&/^(?:(?:safely )?(hot|chilled|cold)|unsafe|unknown|not sure)$/.test(q))return {kind:'arrivalAnswer',arg:/unsafe|unknown|not sure/.test(q)?'unsafe':/chilled|cold/.test(q)?'chilled':'hot'};
 const namedDelay=q.match(/^(?:i need|give me|allow me) (?:some )?(?:extra|more|additional) time for (?:the )?(.+)$/);
 if(namedDelay){const named=exactTask(namedDelay[1]);if(named)return {kind:'askDelay',id:named,dish:null}}
 // Canonical action grammar covers every milestone. Questions are read only.
 let m=q.match(/^(?:please )?(mark|complete|start|skip|details for|detail for|instructions for|tell me the instructions for|show me the instructions for|status of|what is the status of|when is) (.+?)(?: complete)?$/);
 if(m){
   const verb=m[1],name=m[2],found=exactTask(name);
   if(found){if(['details for','detail for','instructions for','tell me the instructions for','show me the instructions for'].includes(verb))return {kind:'detail',id:found};if(['status of','what is the status of','when is'].includes(verb))return {kind:verb==='when is'?'duration':'taskStatus',id:found};if(['mark','complete','start','skip'].includes(verb))return {kind:'action',action:verb==='mark'?'complete':verb,id:found}}
 }
 if(/\b(?:undo|reverse my last)\b/.test(q))return {kind:'action',action:'undo'}
 if(/\bnext (?:three|3|tasks)\b/.test(q))return {kind:'nextThree'}
 if(/\b(?:overwhelmed|kitchen status|what.*ongoing|what.*outstanding|what have i missed|what.*tasks.*have|what.*(?:tasks|steps|actions|checks).*(?:attention|due|priority|urgent|need doing|need to do)|what.*(?:needs|requires).*attention|what.*(?:left|still).*do|what.*happening|what is cooking|what.*remaining)\b/.test(q)&&!dish)return {kind:'status'}
 if(/\b(?:what.*comes after|what.*next|what.*should i be doing|what.*do i do now|current task|what.*do now)\b/.test(q))return {kind:'next',after:id,dish}
 if(/\b(?:what.*(?:oven|temperature)|which oven|oven status|oven occupancy)\b/.test(q)&&!dish)return {kind:'ovens'}
 if(/\b(?:what time.*service|when.*serve|service time|on schedule|are we late|service forecast|when.*(?:dinner|meal).*ready|how far behind|are we running behind)\b/.test(q))return {kind:'forecast'}
 if(/\b(?:recipes?|ingredients|what goes|what do i need|quantit(?:y|ies)|how much|how (?:do|should) i (?:make|cook|prepare)|how to (?:make|cook|prepare)|talk me through (?:making|cooking|preparing))\b/.test(q)&&dish)return {kind:'recipe',dish,ingredients:/\b(?:ingredients|what goes|what do i need|quantit(?:y|ies)|how much)\b/.test(q),id:id==='bed'?'bed':null}
 if(/\b(?:remind me|what goes|ingredients)\b/.test(q)&&id==='bed')return {kind:'detail',id}
 if(/\btimer\b/.test(q)&&/\b(?:how long|what.*left|remaining|what time|is.*running)\b/.test(q)&&!n&&(dish||timerLabel(q,dish)!=='Custom'))return {kind:'timerStatus',label:timerLabel(q,dish)};
 if(/\b(?:how long|when|what time|time remaining|countdown)\b/.test(q)&&!(/\b(?:set|give|want|need a)\b/.test(q)&&n))return {kind:'duration',id,dish}
 if(/\b(?:timer|timers|countdown)\b/.test(q)&&/\b(?:what|list|running|left|remaining)\b/.test(q)&&!n)return {kind:'timers'}
 if(/\b(?:warning|warn|advance reminder|completion warning)\b/.test(q)&&n&&/\b(?:set|give|want|need|can you)\b/.test(q))return {kind:'action',action:'warning',n}
 if(/\b(?:set|start|give me|can you set)\b/.test(q)&&/\b(?:timer|countdown)\b/.test(q)&&n){let label=timerLabel(q,dish);return {kind:'action',action:'timer',label,n,...(dish&&!['potatoes','stuffingBoth'].includes(dish)?{dishId:dish}:{})}}
 if(/^cancel (?:the )?.*timer$/.test(q)){return {kind:'action',action:'cancelTimer',label:timerLabel(q,dish),...(dish&&!['potatoes','stuffingBoth'].includes(dish)?{dishId:dish}:{})}}
 if(/\b(?:running late|overrunning|overrun|late finishing|will be late|behind schedule|need (?:some |a bit of |a little )?(?:more|extra|additional) time|(?:take|taking) longer|(?:give|allow) me (?:some |a bit of )?(?:more|extra|additional) time|forgot.*extra|forgot.*minutes|need another|another .*minutes|extra .*minutes|minutes late)\b/.test(q)){
   if(/\b(?:not running late|dont need|no extra|not sure|maybe|might|wondering|dont give)\b/.test(q)||/^(?:how|when|what|why|do i|will i|is there)\b/.test(q))return {kind:'uncertain'};
   return n?{kind:'action',action:'delay',id,n,dish}:{kind:'askDelay',id,dish}
 }
 if(id&&['gamarrival','stuffarrival'].includes(id)&&/\b(?:arrived|arrival)\b/.test(q)&&!/^when|^has|^did/.test(q)){
   let arg=/unsafe|unknown|not sure/.test(q)?'unsafe':/\bchilled|\bcold/.test(q)?'chilled':/\bhot\b/.test(q)?'hot':null;return arg?{kind:'action',action:'complete',id,arg}:{kind:'askArrival',id}
 }
 if(/\b(?:holding|held)\b/.test(q)&&dish&&/\b(?:unsafe|uncertain|below|safe|confirmed)\b/.test(q))return {kind:'action',action:'hold',id:dish,arg:/unsafe|uncertain|below/.test(q)?'unsafe':'ok'}
 if(/^(?:are|is|have|has|did|should|can|could|would|do|does|am|what|how|when|which)\b/.test(q)){
   if(dish)return {kind:'dishStatus',dish};
   if(id)return {kind:'taskStatus',id};return {kind:'unknown'}
 }
 if(/\b(?:not|never|havent|hasnt|didnt|dont|cant|cannot|isnt|arent|unsure|uncertain|maybe|might|think|forgot|i will|going to|about to|need to)\b/.test(q))return {kind:'uncertain'}
 if(/\b(?:ready|cooked)\b/.test(q)&&dish&&!/\b(?:prepared|prep|temperature confirmed|safe check)\b/.test(q)&&id!=='blanchwater')return {kind:'dishStatus',dish}
 // Stage-specific physical reports; no blanket "food done" interpretation.
 if(/\bturkey\b/.test(q)&&/\b(?:in (?:the )?oven|loaded|went into)\b/.test(q))id='turkeyin';
 if(/\b(?:poultry station|poultry preparation station|raw poultry station|poultry worktop)\b/.test(q)&&/\b(?:complete|cleaned|finished|done|clean)\b/.test(q))id='clean';
 if(/\bparsnips?\b/.test(q)&&/\b(?:peeled|chopped|prepared|finished|done)\b/.test(q)&&!id){if(!s||!K.done(s.k,'parsnipprep'))id='parsnipprep';else return {kind:'ambiguous',dish}}
 if(/\b(?:potatoes|potato|roasties)\b/.test(q)&&/\b(?:peeled|chopped|prepared|peeling)\b/.test(q)&&!id)id='potprep';
 if(/\bsprouts?\b/.test(q)&&/\bgarlic\b/.test(q)&&/\b(?:done|finished|prepared|ready|complete)\b/.test(q))id='sproutprep';
 if(/\b(?:ice bath|ice water|iced water)\b/.test(q)&&/\b(?:ready|done|finished|prepared|complete)\b/.test(q))return {kind:'action',action:'substep',id:'blanchwater',step:'ice'};
 if(/\b(?:blanching water|pan of water)\b/.test(q)&&/\b(?:boiling|boiled|ready)\b/.test(q))return {kind:'action',action:'substep',id:'blanchwater',step:'boil'};
 if(/\b(?:sprouts|broccoli)\b/.test(q)&&/\b(?:boiling|blanching|in boiling water)\b/.test(q))return {kind:'action',action:'start',id:/broccoli/.test(q)?'brocblanch':'sproutblanch'};
 if(/\b(?:sprouts|broccoli)\b/.test(q)&&/\b(?:cooled|drained|refrigerated)\b/.test(q))id=/broccoli/.test(q)?'brocblanch':'sproutblanch';
 if(/\b(?:basted|covered)\b/.test(q)&&/\bturkey\b/.test(q))id='foil';
 if(/\b(?:and|also|then)\b/.test(q)&&new Set(allAliases.filter(x=>(' '+q+' ').includes(' '+x.a+' ')).map(x=>x.id)).size>1)return {kind:'multiple'};
 if(id&&/\b(?:start|starting|i am preparing|im preparing|begun)\b/.test(q))return {kind:'action',action:'start',id}
 if(id&&/\b(?:done|complete|completed|finished|prepared|peeled|chopped|cleaned|ready|loaded|in (?:the )?oven|basted|covered|drained|served|confirmed|turned|removed|set)\b/.test(q))return {kind:'action',action:'complete',id}
 if(dish&&/\b(?:finished|done|ready|complete)\b/.test(q))return {kind:'ambiguous',dish}
 if(id&&/\b(?:remind|detail|instruction|method)\b/.test(q))return {kind:'detail',id}
 return {kind:'unknown'}
}

return {parse,cleanText,dishFrom};
};
