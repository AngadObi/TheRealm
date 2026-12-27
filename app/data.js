/* The Realm, campaigns edition: the data. No screens in here.
   Same store as every version before it: localStorage "sirreg.v1", Firestore users/{uid}/state/main.
   Rule: this app only touches campaigns, their cards and its own fields. Old to-dos, ideas, plans and
   anything it does not recognise are carried along untouched. They are still reachable in /classic/. */
'use strict';
const $=(s,r)=>(r||document).querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const z2=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+z2(d.getMonth()+1)+'-'+z2(d.getDate());
const today=()=>ymd(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return ymd(d);};
const diffDays=(a,b)=>Math.round((new Date(a+'T12:00:00')-new Date(b+'T12:00:00'))/864e5);
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtDay=s=>{const d=new Date(s+'T12:00:00');return DOW[d.getDay()]+' '+d.getDate()+' '+MON[d.getMonth()]+(d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'');};
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
/* the screens fill these in */
const ui={changed(){},conflict(){}};

/* ---------- storage ---------- */
const KEY='sirreg.v1',FIRST='sirreg.before-hall';
function defaultHalls(){return [{id:'scriptorium',name:'The Scriptorium',icon:'study',pal:0},{id:'hearth',name:'The Hearth',icon:'home',pal:2},{id:'yard',name:'The Training Yard',icon:'fitness',pal:1},{id:'tavern',name:'The Tavern',icon:'social',pal:3}];}
/* a brand new device starts empty. "sample" keeps it from ever pushing itself over real data. */
function blank(){return {v:1,rev:0,cats:[['work','Work','work'],['health','Health','health'],['home','Home','home'],['money','Personal','admin'],['shopping','Shopping','shopping'],['social','Social','social'],['travel','Travel','travel']].map((c,i)=>({id:c[0],name:c[1],icon:c[2],pal:i})),tasks:[],plans:{},quests:[],ideas:[],halls:defaultHalls(),cplans:{},kw:{},last:'work',shut:{},settings:{mute:false},sample:true,logq:[]};}
let S,memOnly=false,unreadable=null;
function load(){
  let j=null;try{j=localStorage.getItem(KEY);}catch(e){memOnly=true;}
  if(j){
    /* before this version does anything at all, keep the store exactly as it was found */
    try{if(!localStorage.getItem(FIRST))localStorage.setItem(FIRST,j);}catch(e){}
    try{const o=JSON.parse(j);if(o&&o.v===1&&o.cats&&o.tasks)return o;}catch(e){}
    unreadable=j;
  }
  return blank();
}
function save(noPush){
  if(unreadable){try{localStorage.setItem(KEY+'.unreadable',unreadable);unreadable=null;}catch(e){return;}}
  if(!noPush){S.rev=Date.now();S.quests.forEach((q,i)=>{if(q.dye===undefined)q.dye=dyeOf(q,i);});}
  const j=JSON.stringify(S);
  try{localStorage.setItem(KEY,j);memOnly=false;}catch(e){
    /* storage full: older automatic backups give way first, the live data and the first copy never do */
    try{localStorage.setItem(BKEY,JSON.stringify(localBks().slice(0,1)));localStorage.setItem(KEY,j);}catch(x){memOnly=true;}
  }
  if(!noPush)pushSoon();
}
S=load();S.logq=S.logq||[];S.quests=S.quests||[];S.ideas=S.ideas||[];S.halls=S.halls||defaultHalls();S.cplans=S.cplans||{};S.settings=S.settings||{};S.rev=S.rev||0;

/* ---------- activity log, kept from earlier versions so "Rebuild from history" keeps working ---------- */
let DB=null,flushing=false;
async function flush(){
  if(!DB||flushing||!S.logq.length)return;flushing=true;
  try{while(S.logq.length){const e=S.logq[0];await DB.collection('log').doc(e.id).set(e);S.logq.shift();save(true);}}catch(err){}
  flushing=false;
}
function logEv(ev,t,extra){
  if(!t||t.s)return;const k=S.cats.find(c=>c.id===t.cat);
  S.logq.push(Object.assign({id:uid(),ev,title:t.title,cat:k?k.name:'',date:t.date||'',time:t.time||'',dur:t.dur||0,moves:t.moves||0,tags:t.tags||[],at:new Date().toISOString()},extra||{}));
  if(S.logq.length>1000)S.logq.splice(0,S.logq.length-1000);
  save();flush();
}
/* once per account: the cloud copy as it was before this version, under a name the clean-up never deletes */
async function firstCloudCopy(){
  try{const r=DB.doc('backups/z-before-hall'),h=await r.get({source:'server'});if(h.exists)return;
    const s=await DB.doc('state/main').get({source:'server'});if(s.exists)await r.set({at:new Date().toISOString(),why:'before the banner hall',json:s.data().json});}catch(e){}
}

/* ---------- campaigns: topics, stages, cards (same model as Realm 3 and 4) ---------- */
const questOf=id=>S.quests.find(q=>q.id===id);
const taskOf=id=>S.tasks.find(t=>t.id===id);
const TPLS={
 board:{name:'Standard board',sub:'Backlog, Doing, Blocked, Done',icon:'list',cols:[['Backlog'],['Doing'],['Blocked'],['Done',1]]},
 research:{name:'Research',sub:'To look into, Researching, Done, Revisit',icon:'compass',cols:[['To look into'],['Researching'],['Done',1],['Revisit']]},
 own:{name:'My own',sub:'You set the stages inside the topic',icon:'pen',cols:[['To do'],['Done',1]]}
};
const DEFCOLS=()=>[{id:'ideas',name:'Ideas'},{id:'todo',name:'To do'},{id:'doing',name:'Doing'},{id:'blocked',name:'Blocked'},{id:'done',name:'Done',done:true}];
function mkCols(k){return (TPLS[k]||TPLS.board).cols.map(([n,d])=>d?{id:'c'+uid(),name:n,done:true}:{id:'c'+uid(),name:n});}
function tpsOf(q){if(!q.topics)q.topics=[];return q.topics;}
function looseOf(q){
  let l=tpsOf(q).find(x=>x.loose);
  if(!l){
    const old=q.cols&&q.cols.length?q.cols:(S.tasks.some(t=>t.q===q.id)?DEFCOLS():[{id:'loose',name:'Unsorted'},{id:'done',name:'Done',done:true}]);
    l={id:'loose',qid:q.id,name:'Loose ends',desc:'Quick log. Sort these into topics when you feel like it.',loose:true,tpl:'own',cols:old};
    q.topics.push(l);
  }
  return l;
}
const asTp=x=>x.name!==undefined?x:looseOf(x);
function topicOf(q,id){return tpsOf(q).find(x=>x.id===id);}
function tpOfTask(t,q){q=q||questOf(t.q);return (t.topic&&topicOf(q,t.topic))||looseOf(q);}
function colsOf(x){const tp=asTp(x);if(!tp.cols||!tp.cols.length)tp.cols=mkCols('board');return tp.cols;}
function startCol(x){const cs=colsOf(x);return (cs.find(c=>c.id==='todo')||cs.find(c=>!c.done)||cs[0]).id;}
function doneCol(x){const cs=colsOf(x);return (cs.find(c=>c.done)||cs[cs.length-1]).id;}
function colOfTask(t,q){const tp=tpOfTask(t,q),cs=colsOf(tp);if(t.col&&cs.some(c=>c.id===t.col))return t.col;return t.done?doneCol(tp):startCol(tp);}
function tpTasks(q,tp){return S.tasks.filter(t=>t.q===q.id&&tpOfTask(t,q)===tp);}
function cardsOf(q,id,tp){
  tp=tp||looseOf(q);
  const ts=tpTasks(q,tp).filter(t=>colOfTask(t,q)===id);
  const miss=ts.filter(t=>typeof t.ord!=='number').sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
  let m=Math.max(-10,...ts.filter(t=>typeof t.ord==='number').map(t=>t.ord));
  miss.forEach(t=>{m+=10;t.ord=m;});
  return ts.sort((a,b)=>a.ord-b.ord);
}
function endOrd(q,col,except,tp){
  const ts=cardsOf(q,col,tp).filter(t=>t!==except);
  return ts.length?ts[ts.length-1].ord+10:0;
}
function syncCol(t){
  if(!t.q)return;const q=questOf(t.q);if(!q)return;
  const tp=tpOfTask(t,q),cur=colsOf(tp).find(c=>c.id===t.col);
  if(t.done){if(!cur||!cur.done){t.col=doneCol(tp);t.ord=endOrd(q,t.col,t,tp);}}
  else if(!cur||cur.done){t.col=startCol(tp);t.ord=endOrd(q,t.col,t,tp);}
}
function assignCol(t,colId){
  if(!t.q){delete t.col;delete t.ord;delete t.topic;return;}
  const q=questOf(t.q);if(!q)return;const tp=tpOfTask(t,q),cs=colsOf(tp);
  const id=cs.some(c=>c.id===colId)?colId:(cs.some(c=>c.id===t.col)?t.col:(t.done?doneCol(tp):startCol(tp)));
  if(t.col!==id){t.col=id;t.ord=endOrd(q,id,t,tp);}
  const c=cs.find(x=>x.id===id);
  if(c.done&&!t.done){t.done=true;t.doneAt=Date.now();(t.steps||[]).forEach(s=>s.done=true);}
  else if(!c.done&&t.done){t.done=false;t.doneAt=null;}
}

function moveCard(t,q,tp,col,before){
  /* put a card in a stage, in front of another card or at the end */
  const list=cardsOf(q,col,tp).filter(x=>x!==t),i=before?list.indexOf(before):-1;list.splice(i<0?list.length:i,0,t);
  t.topic=tp.id;t.col=col;list.forEach((x,k)=>{x.ord=k*10;});
  const d=!!colsOf(tp).find(c=>c.id===col).done;if(d!==!!t.done){t.done=d;t.doneAt=d?Date.now():null;if(d)(t.steps||[]).forEach(s=>s.done=true);}
}
function newCard(q,tp,title,extra){
  const col=startCol(tp),t=Object.assign({id:uid(),title:title[0].toUpperCase()+title.slice(1),cat:S.last||S.cats[0].id,date:'',time:'',dur:30,done:false,moves:0,createdAt:Date.now(),rep:'',q:q.id,topic:tp.id,col,ord:endOrd(q,col,null,tp)},extra||{});
  S.tasks.push(t);return t;
}
function newQuest(title,o){
  const q=Object.assign({id:uid(),title,icon:'flag',due:'',created:Date.now(),topics:[]},o||{});
  q.topics.push({id:'loose',qid:q.id,name:'Loose ends',desc:'Quick log. Sort these into topics when you feel like it.',loose:true,tpl:'own',cols:[{id:'loose',name:'Unsorted'},{id:'done',name:'Done',done:true}]});
  if(S.sample&&!hasUser(S))S.sample=false;S.quests.push(q);return q;
}
/* what the hall shows. Demo campaigns from old versions never count as his. */
const mine=q=>!q.s||!S.sample;
const flying=()=>S.quests.filter(q=>!q.done&&mine(q));
/* dye: 0 madder, 1 woad, 2 weld, 3 slate, 4 mulberry, 5 moss, 6 rust, 7 violet */
const DYES=[['#B23F30','#F8F1DF'],['#2F5573','#F8F1DF'],['#DBA63F','#1A1511'],['#5D727C','#FFFFFF'],['#7A5E69','#FFFFFF'],['#3E6B55','#F8F1DF'],['#94512D','#F8F1DF'],['#574878','#F8F1DF']];
const dyeOf=(q,i)=>q.dye!==undefined&&DYES[q.dye]?q.dye:(i===undefined?S.quests.indexOf(q):i)%DYES.length;
/* a campaign rolls itself up after three quiet weeks. Nothing counts as quiet before this version arrived. */
const QUIET=21*864e5,ARRIVED=Date.parse('2026-12-28T00:00:00Z');
function lastTouched(q){let m=Math.max(q.touched||0,q.created||0,ARRIVED);S.tasks.forEach(t=>{if(t.q===q.id)m=Math.max(m,t.createdAt||0,t.doneAt||0);});(q.notes||[]).forEach(n=>{m=Math.max(m,n.at||0);});return m;}
const asleep=q=>!!q.rest||Date.now()-lastTouched(q)>QUIET;
const touch=q=>{if(q){q.touched=Date.now();delete q.rest;}};
/* the next step: whatever is being done, else the first thing waiting. Topics in their own order. */
function nextOf(q){
  const tps=tpsOf(q).filter(x=>!x.loose).concat([looseOf(q)]);let first=null,doing=null,any=false;
  for(const tp of tps)for(const [i,c] of colsOf(tp).entries()){const cs=cardsOf(q,c.id,tp);if(cs.length)any=true;if(c.done||/block|wait|hold|revisit/i.test(c.name))continue;const o=cs.find(t=>!t.done);if(!o)continue;if(i>0&&!doing)doing=o;if(!first)first=o;}
  const t=doing||first;return {card:t,text:t?t.title:any?'Nothing left to do':'Add the first step'};
}

/* ---------- sync: compares content, never clocks, and never overwrites silently ---------- */
const BKEY='sirreg.bk',BASEK='sirreg.syncbase';
let syncHold=false,syncBusy=false,syncT=0,syncRe=false;
function stab(o){if(o===null||typeof o!=='object')return JSON.stringify(o);if(Array.isArray(o))return '['+o.map(stab).join(',')+']';return '{'+Object.keys(o).filter(k=>o[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stab(o[k])).join(',')+'}';}
function cj(o){const c=Object.assign({},o);delete c.logq;delete c.rev;delete c.sample;c.quests=c.quests||[];c.ideas=c.ideas||[];c.cplans=c.cplans||{};delete c.halls;const st=Object.assign({},c.settings||{});delete st.theme;c.settings=st;return stab(c);}
function hasUser(o){return !!(o&&((o.tasks||[]).some(t=>!t.s)||(o.quests||[]).some(q=>!q.s)||(o.ideas||[]).some(i=>!i.s)||Object.keys(o.cplans||{}).length));}
function validState(o){return !!(o&&o.v===1&&o.cats&&o.tasks);}
function getBase(){try{return localStorage.getItem(BASEK);}catch(e){return null;}}
function setBase(s){try{localStorage.setItem(BASEK,s);}catch(e){}}
function plain(o){const c=Object.assign({},o);delete c.logq;return JSON.stringify(c);}
function localBk(why,o){
  o=o||S;if(!hasUser(o))return;
  let a=[];try{a=JSON.parse(localStorage.getItem(BKEY)||'[]');}catch(e){}
  a.unshift({at:new Date().toISOString(),why,json:plain(o)});a=a.slice(0,6);
  for(let n=a.length;n>0;n--){try{localStorage.setItem(BKEY,JSON.stringify(a.slice(0,n)));return;}catch(e){}}
}
function localBks(){try{return JSON.parse(localStorage.getItem(BKEY)||'[]');}catch(e){return [];}}
async function cloudBk(json,why){
  try{
    const at=new Date().toISOString(),id='b'+Date.now();
    await DB.doc('backups/'+id).set({at,why,json});
    const all=await DB.collection('backups').get();const ids=[];all.forEach(d=>ids.push(d.id));ids.sort().reverse();
    for(const x of ids.slice(24))await DB.doc('backups/'+x).delete();
  }catch(e){}
}
function merge(loc,rem){
  const o=JSON.parse(plain(loc));
  ['tasks','quests','ideas','cats','jots'].forEach(k=>{o[k]=o[k]||[];const have=new Set(o[k].map(x=>x.id));(rem[k]||[]).forEach(x=>{if(!have.has(x.id)&&!x.s)o[k].push(x);});});
  o.logq=loc.logq;return o;
}
function adoptState(o,keepRev){
  const keep={logq:S.logq,theme:S.settings&&S.settings.theme};
  S=o;S.logq=keep.logq||[];S.settings=S.settings||{};S.settings.theme=keep.theme;
  S.quests=S.quests||[];S.ideas=S.ideas||[];S.halls=S.halls||defaultHalls();S.cplans=S.cplans||{};S.rev=o.rev||Date.now();
  save(true);setBase(cj(S));ui.changed();
}
async function doPush(snap,why,backup){
  const ref=DB.doc('state/main');
  const copy=Object.assign({},S);delete copy.logq;const st=Object.assign({},S.settings);delete st.theme;copy.settings=st;
  const js=JSON.stringify(copy),lj=cj(S),prevJson=snap&&snap.exists?snap.data().json:null;
  if(prevJson&&backup){let pr=null;try{pr=JSON.parse(prevJson);}catch(e){}if(pr&&hasUser(pr)){let last=0;try{last=+localStorage.getItem('sirreg.bkat')||0;}catch(e){}if(why!=='edit'||Date.now()-last>2*36e5){await cloudBk(prevJson,why);try{localStorage.setItem('sirreg.bkat',String(Date.now()));}catch(e){}}}}
  const doc={rev:S.rev,json:js,at:new Date().toISOString()};
  if(ref.firestore&&ref.firestore.runTransaction){
    await ref.firestore.runTransaction(async tx=>{const s=await tx.get(ref);const cur=s.exists?s.data().json:null;if(cur!==prevJson)throw new Error('moved');tx.set(ref,doc);});
  }else await ref.set(doc);
  setBase(lj);
}
async function reconcile(why,force){
  if(!DB)return;
  if(syncBusy){syncRe=true;return;}
  if(syncHold&&!force)return;
  syncBusy=true;
  try{
    let snap;try{snap=await DB.doc('state/main').get({source:'server'});}catch(e){return;}
    let rem=null;
    if(snap.exists){try{rem=JSON.parse(snap.data().json);}catch(e){}if(!validState(rem))rem=null;}
    const lj=cj(S),base=getBase();
    if(!rem){
      if(snap.exists)return;           /* unreadable cloud copy: never touch it */
      if(!hasUser(S))return;           /* nothing worth uploading */
      await doPush(snap,'first',false);return;
    }
    const rj=cj(rem);
    if(rj===lj){setBase(lj);return;}
    if(force){await doPush(snap,why||'forced',true);return;}
    if(base===null){
      if(!hasUser(S)){localBk('before first sync');adoptState(rem);return;}
      if(!hasUser(rem)){await doPush(snap,'first',true);return;}
      askConflict(rem,snap);return;
    }
    const lc=lj!==base,rc=rj!==base;
    if(!lc){localBk('before taking cloud copy');adoptState(rem);return;}
    if(!rc){if(!hasUser(S)&&S.sample)return;await doPush(snap,'edit',true);return;}
    askConflict(rem,snap);
  }catch(e){}
  finally{syncBusy=false;if(syncRe){syncRe=false;syncSoon(600);}}
}
function syncSoon(ms){clearTimeout(syncT);syncT=setTimeout(()=>reconcile('edit'),ms||1500);}
function pushSoon(){syncSoon(1500);}
function askConflict(rem,snap){
  syncHold=true;ui.conflict({rem,at:snap&&snap.data?snap.data().at:''});
}
function syncInit(){
  if(!DB)return;
  try{
    DB.doc('state/main').onSnapshot({includeMetadataChanges:true},snap=>{
      if(snap.metadata&&(snap.metadata.fromCache||snap.metadata.hasPendingWrites))return;
      syncSoon(800);
    },()=>{});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSoon(500);});
    syncSoon(300);
  }catch(e){}
}
function cnt(o){const t=(o.tasks||[]).filter(x=>!x.s),q=(o.quests||[]).filter(x=>!x.s);return `${q.length} campaigns, ${t.filter(x=>x.q).length} cards, ${t.filter(x=>!x.q).length} old to-dos, ${(o.ideas||[]).filter(x=>!x.s).length} ideas`;}
function fmtAt(a){try{return new Date(a).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}
async function resolveConflict(kind,rem){
  try{
    if(kind==='cloud'){localBk('before choosing cloud');adoptState(rem);}
    else{localBk('before '+kind);if(kind==='merge'){const keep=S.logq;S=merge(S,rem);S.logq=keep;S.settings=S.settings||{};S.quests=S.quests||[];S.ideas=S.ideas||[];S.halls=S.halls||defaultHalls();S.cplans=S.cplans||{};save();}}
    syncHold=false;if(kind!=='cloud')await reconcile(kind,true);ui.changed();
  }catch(e){syncHold=false;}
}
async function cloudBks(){if(!DB)return [];try{const all=await DB.collection('backups').get(),a=[];all.forEach(d=>{const x=d.data();a.push({id:d.id,at:x.at,why:x.why,json:x.json});});return a.sort((p,q)=>String(q.at).localeCompare(String(p.at)));}catch(e){return [];}}
function firstCopy(){try{const j=localStorage.getItem(FIRST);return j?{at:'2026-12-28T00:00:00Z',why:'before the banner hall',json:j,first:true}:null;}catch(e){return null;}}
async function restoreBk(b){
  const o=JSON.parse(b.json);if(!validState(o))throw new Error('unreadable');
  localBk('before restore');o.rev=Date.now();adoptState(o);if(DB)await reconcile('restore',true);
}
/* ---------- rebuild cards from the activity log ---------- */
function replayLog(evs){
  const norm=s=>String(s||'').trim().toLowerCase();
  evs=evs.slice().sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  const arr=[],open=new Map(),cut=Date.now()-30*864e5;
  const key=e=>norm(e.title)+'|'+norm(e.cat);
  evs.forEach(e=>{
    if(!e.title)return;const k=key(e);let t=open.get(k);
    if(e.ev==='added'){
      t={title:e.title,catName:e.cat||'',date:e.date||'',time:e.time||'',dur:e.dur||30,moves:e.moves||0,at:Date.parse(e.at)||Date.now(),board:!!(e.viaBoard||e.viaLog),done:false,tags:e.tags||[]};
      arr.push(t);open.set(k,t);
    }else if(e.ev==='done'){
      if(!t){t={title:e.title,catName:e.cat||'',date:e.date||'',time:e.time||'',dur:e.dur||30,moves:e.moves||0,at:Date.parse(e.at)||Date.now(),board:false,done:false};arr.push(t);}
      t.done=true;t.doneAt=Date.parse(e.at)||Date.now();open.delete(k);
    }else if(e.ev==='dropped'){if(t){arr.splice(arr.indexOf(t),1);open.delete(k);}}
    else if(e.ev==='postponed'){if(t){if(e.date)t.date=e.date;t.moves=e.moves||t.moves;}}
  });
  return arr.filter(t=>!t.done||t.doneAt>cut);
}
function rebuildFrom(list){
  localBk('before rebuild');
  const catId=name=>{let c=S.cats.find(x=>x.name.toLowerCase()===String(name).toLowerCase());if(!c){c={id:'c'+uid(),name:name||'Recovered',icon:'admin',pal:S.cats.length%8};S.cats.push(c);}return c.id;};
  let rq=null;
  list.forEach(t=>{
    const n={id:uid(),title:t.title,cat:catId(t.catName),date:t.date,time:t.time,dur:t.dur,done:t.done,moves:t.moves,createdAt:t.at,rep:'',q:''};
    if(t.done)n.doneAt=t.doneAt;if(t.tags&&t.tags.length)n.tags=t.tags.slice();
    if(!t.date&&t.board&&!t.done){
      if(!rq){rq=S.quests.find(q=>q.title==='Recovered');if(!rq){rq={id:uid(),title:'Recovered',icon:'flag',due:'',created:Date.now(),desc:'Tasks brought back from the log. Details were not logged.',topics:[{id:'loose',qid:'',name:'Loose ends',desc:'',loose:true,tpl:'own',cols:[{id:'loose',name:'Unsorted'},{id:'done',name:'Done',done:true}]}]};rq.topics[0].qid=rq.id;S.quests.push(rq);}}
      n.q=rq.id;n.topic='loose';n.col='loose';n.ord=Date.now()+S.tasks.length;
    }
    S.tasks.push(n);
  });
  S.sample=false;S.tasks=S.tasks.filter(t=>!t.s);S.quests=S.quests.filter(q=>!q.s);
  save();
}

try{if(window.claude&&claude.use)claude.use('db').then(async d=>{DB=d;await firstCloudCopy();flush();syncInit();try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist();}catch(e){}},()=>{});}catch(e){}

/* another tab (or the old Realm next door) saved something: take it, or the next save here would undo it */
addEventListener('storage',e=>{if(e.key!==KEY||!e.newValue)return;try{const o=JSON.parse(e.newValue);if(!validState(o))return;const l=S.logq;S=o;S.logq=o.logq||l||[];S.quests=S.quests||[];S.ideas=S.ideas||[];S.settings=S.settings||{};ui.changed();}catch(x){}});
addEventListener('pageshow',e=>{if(e.persisted)location.reload();});

/* ---------- emblems and small icons ---------- */
const ICONS={"work": "<path d=\"M3 8h18v2.5h-5.5L15 15h2v4H7v-4h2l.8-4.5H7.5C5 10.5 3.5 9.5 3 8z\"/>", "health": "<path d=\"M9.5 3.5h5M10.5 3.5v5L5.5 17a2 2 0 0 0 1.8 3h9.4a2 2 0 0 0 1.8-3L13.5 8.5v-5M7.5 14h9M12 15.2v3.5M10.250 17h3.5\"/>", "home": "<path d=\"M6 20V5h2.5v2h2V5h3v2h2V5H18v15zM10.5 20v-3.5a1.5 1.5 0 0 1 3 0V20M12 10v2M4 20h16\"/>", "money": "<path d=\"M10 4.5h4M10 4.5 7.5 8.5C5 11 4 13.5 4 16c0 2.5 3 4.5 8 4.5s8-2 8-4.5c0-2.5-1-5-3.5-7.5L14 4.5M8.5 7.5c2.2 1.2 4.8 1.2 7 0\"/><circle cx=\"12\" cy=\"15\" r=\"2.2\"/>", "shopping": "<path d=\"M3.5 9 5 4.5h14L20.5 9a2.1 2.1 0 0 1-4.2 0 2.1 2.1 0 0 1-4.3 0 2.1 2.1 0 0 1-4.3 0 2.1 2.1 0 0 1-4.2 0zM5 12v8M19 12v8M5 15.5h14\"/>", "family": "<path d=\"M12 3.5 5 6v6c0 4 3 7 7 8.5 4-1.5 7-4.5 7-8.5V6z\"/><path d=\"M12 16s-3-1.8-3-4a1.8 1.8 0 0 1 3-1.2A1.8 1.8 0 0 1 15 12c0 2.2-3 4-3 4z\"/>", "social": "<path d=\"M6 8h9v11a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zM15 10h2.5a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5H15M6 8c0-1.6 1-2.6 2.5-2.6.6-.9 1.6-1.2 2.5-.8C12.4 4.2 13.5 5 13.5 6.2 14.5 6.5 15 7.2 15 8\"/>", "study": "<path d=\"M6.5 4h11.5v14.5H8.5a2 2 0 0 1-2-2zM6.5 16.5a2 2 0 0 1 2-2H18M9 4v10.5M13.5 7v4M12 8.5h3\"/>", "fitness": "<path d=\"M12 2.5l1.8 2.5v9h-3.6V5zM8 14.5h8M12 14.5V19\"/><circle cx=\"12\" cy=\"20.3\" r=\"1.1\"/>", "travel": "<path d=\"M3.5 14.5h17l-2.5 4.5H6zM12 4v10.5M12 5.5c4 .5 6 3 6.5 7.5H12zM12 4l3 1.2-3 1.2M3 21.5c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0\"/>", "admin": "<path d=\"M8 4h10v12.5a3.5 3.5 0 0 1-3.5 3.5H6.5A2.5 2.5 0 0 0 9 17.5V6a2 2 0 1 0-2 2h2\"/><path d=\"M12 8h3.5M12 11h3.5\"/>", "messages": "<rect x=\"3\" y=\"6\" width=\"18\" height=\"13\" rx=\"1\"/><path d=\"M3.5 7l7.5 5M20.5 7l-7.5 5\"/><circle cx=\"12\" cy=\"13.5\" r=\"2.3\"/>", "cooking": "<path d=\"M4.5 9h15M5.5 9c-.5 4 .5 8 6.5 8s7-4 6.5-8M8 17.5 7 20M16 17.5l1 2.5M10 6c-.8-1 .8-2 0-3.5M14 6c-.8-1 .8-2 0-3.5\"/>", "pets": "<path d=\"M8.5 7c0-1.5 1.5-2.5 3.5-2.5s3.5 1 3.5 2.5v7c0 2.5-1.5 5-3.5 5s-3.5-2.5-3.5-5zM8.5 7.5C6 7 4.5 9 4.5 13c0 1.5 1 2.5 2.5 2.5 1.2 0 1.8-1 1.5-2.5M15.5 7.5C18 7 19.5 9 19.5 13c0 1.5-1 2.5-2.5 2.5-1.2 0-1.8-1-1.5-2.5M10.8 15h2.4l-1.2 1.4z\"/><circle cx=\"10.5\" cy=\"10.5\" r=\".6\"/><circle cx=\"13.5\" cy=\"10.5\" r=\".6\"/>", "garden": "<path d=\"M9.56 5.64A2.5 2.5 0 0 1 14.44 5.64A2.5 2.5 0 0 1 15.95 10.28A2.5 2.5 0 0 1 12 13.15A2.5 2.5 0 0 1 8.05 10.28A2.5 2.5 0 0 1 9.56 5.64zM12 15.8V21M12 19c-2.2-.2-3.5-1.2-4-2.8 2.2-.2 3.7.6 4 2.8z\"/><circle cx=\"12\" cy=\"9\" r=\"1.2\"/>", "creative": "<circle cx=\"9\" cy=\"15\" r=\"5\"/><circle cx=\"9\" cy=\"15\" r=\"1.3\"/><path d=\"M12.5 11.5 19 5M17.5 3.5l3 3M7 18.5h4\"/>", "car": "<path d=\"M3.5 8h12.5l-1 6.5H5zM16 11h5\"/><circle cx=\"10\" cy=\"17\" r=\"3.5\"/><path d=\"M10 13.5v7M6.5 17h7\"/>", "tech": "<circle cx=\"12\" cy=\"10.5\" r=\"6.5\"/><path d=\"M8 16.5c.5 2 .5 2.5-.5 3.5h9c-1-1-1-1.5-.5-3.5M9 8.5a3.5 3.5 0 0 1 2.5-2.5\"/>", "rest": "<path d=\"M12 3c1.8 2 2 3.5 0 5-2-1.5-1.8-3 0-5zM10 9.5h4v8h-4zM12 8v1.5M7 17.5h10l-1.5 3h-7z\"/>", "events": "<path d=\"M6.5 4h11c0 5-1.5 8-5.5 8s-5.5-3-5.5-8zM12 12v7.5M8.5 20.5h7M7.5 7.5h9\"/>", "crown": "<path d=\"M4 18h16M4 18L3 8l5 4 4-7 4 7 5-4-1 10\"/>", "flag": "<path d=\"M6 3v18M6 4.5h12l-3 4 3 4H6\"/>", "path": "<path d=\"M4 6c5 0 3 6 7 6s2.5 5 4 6\"/><path d=\"M16 15.5l4 4M20 15.5l-4 4\"/>", "sun": "<path d=\"M7.5 17a4.5 4.5 0 0 1 9 0M3 17h18M12 6v3M5.5 9.5l2 2M18.5 9.5l-2 2M6 20.5h12\"/>", "week": "<rect x=\"4\" y=\"5\" width=\"16\" height=\"15\" rx=\"1.5\"/><path d=\"M4 9.5h16M8 3v4M16 3v4M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01\"/>", "moon": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 3.5c-4.5 3-4.5 14 0 17\"/>", "wheel": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/><path d=\"M12 3.5v6M12 14.5v6M3.5 12h6M14.5 12h6\"/>", "flame": "<path d=\"M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 2 0-2 0-3 0-5z\"/>", "menu": "<path d=\"M4 7h16M4 12h16M4 17h10\"/>", "plus": "<path d=\"M12 5v14M5 12h14\"/>", "x": "<path d=\"M6 6l12 12M18 6L6 18\"/>", "list": "<path d=\"M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11\"/>", "road": "<path d=\"M12 3v18\"/><path d=\"M12 5h7l2 2.5-2 2.5h-7z\"/><path d=\"M12 12H5l-2 2.5L5 17h7z\"/>", "chev": "<path d=\"M6 9l6 6 6-6\"/>", "chevr": "<path d=\"M9 6l6 6-6 6\"/>", "pen": "<path d=\"M4 20l1-4L16 5l3 3L8 19zM14 7l3 3\"/>", "basket": "<path d=\"M4 8h16M4 8l2 11h12l2-11M9 8V5h6v3\"/>", "check": "<path d=\"M5 12.5 10 17.5 19.5 7\"/>", "compass": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M15.5 8.5l-2 5-5 2 2-5z\"/>", "steady": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2\"/>", "focus": "<path d=\"M3 19l6-10 4 6 3-4 5 8z\"/>", "bolt": "<path d=\"M13 2L5 14h6l-1 8 8-12h-6z\"/>", "easy": "<path d=\"M20 14a8 8 0 1 1-9-10 6 6 0 0 0 9 10z\"/>", "eye": "<path d=\"M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "gear": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1\"/>"};
const CATICONS=[["work", "Work"], ["health", "Health"], ["home", "Home"], ["money", "Money"], ["shopping", "Shopping"], ["family", "Family"], ["social", "Social"], ["study", "Study"], ["fitness", "Fitness"], ["travel", "Travel"], ["admin", "Admin"], ["messages", "Messages"], ["cooking", "Cooking"], ["pets", "Pets"], ["garden", "Garden"], ["creative", "Creative"], ["car", "Car"], ["tech", "Tech"], ["rest", "Rest"], ["events", "Celebrations"]];
function ico(n,s,c,w){return '<svg width="'+(s||22)+'" height="'+(s||22)+'" viewBox="0 0 24 24" fill="none" stroke="'+(c||"currentColor")+'" stroke-width="'+(w||1.7)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[n]||"")+'</svg>';}
