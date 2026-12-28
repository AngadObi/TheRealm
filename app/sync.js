/* The Realm: login and sync. No Firebase library while running, only plain requests to the same database.
   1. Login. The app keeps the Google login itself, in two places, and renews it itself. A hiccup never throws it away.
   2. Sync. Both sides are compared with the last version they agreed on, field by field. Nothing asks, nothing is overwritten unseen. */
'use strict';
const FB=window.REALM_FIREBASE,BKEY='sirreg.bk',BASEK='sirreg.syncbase',LOGIN='sirreg.login',STEP='sirreg.sync3';
const lget=k=>{try{return localStorage.getItem(k);}catch(e){return null;}},lset=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v);return true;}catch(e){return false;}};
const phoneApp=()=>matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=600;

/* ---------- login ---------- */
let login=null,dead='',netMsg='',lastOk=0,syncState='start';   /* start, out, ok, busy, offline, wait, error */
const idb=(mode,f)=>new Promise(ok=>{let done=false;const end=v=>{if(!done){done=true;ok(v);}};setTimeout(()=>end(null),2500);try{const o=indexedDB.open('realm-login',1);o.onupgradeneeded=()=>o.result.createObjectStore('k');o.onerror=()=>end(null);o.onsuccess=()=>{try{const t=o.result.transaction('k',mode),r=f(t.objectStore('k'));t.oncomplete=()=>{end(r&&r.result);o.result.close();};t.onerror=t.onabort=()=>end(null);}catch(e){end(null);}};}catch(e){end(null);}});
function keepLogin(){const j=JSON.stringify(login);lset(LOGIN,j);idb('readwrite',s=>s.put(j,'login'));}
/* whoever is already signed in through the old version stays signed in */
const oldLogin=()=>new Promise(async ok=>{
  const read=v=>v&&v.stsTokenManager&&v.stsTokenManager.refreshToken?{r:v.stsTokenManager.refreshToken,uid:v.uid,email:v.email||''}:null,key='firebase:authUser:'+FB.apiKey+':[DEFAULT]';
  setTimeout(()=>ok(null),2500);try{const a=read(JSON.parse(lget(key)||'null'));if(a){ok(a);return;}}catch(e){}
  try{if(indexedDB.databases){const l=await indexedDB.databases();if(!l.some(d=>d.name==='firebaseLocalStorageDb')){ok(null);return;}}
    const o=indexedDB.open('firebaseLocalStorageDb');o.onupgradeneeded=()=>{o.transaction.abort();};o.onerror=()=>ok(null);o.onsuccess=()=>{try{const r=o.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').get(key);r.onsuccess=()=>{ok(read(r.result&&r.result.value));o.result.close();};r.onerror=()=>ok(null);}catch(e){ok(null);}};}catch(e){ok(null);}
});
async function findLogin(){
  const p=j=>{try{const o=JSON.parse(j);return o&&o.r&&o.uid?o:null;}catch(e){return null;}};
  login=p(lget(LOGIN))||p(await idb('readonly',s=>s.get('login')));
  if(!login&&!lget('sirreg.signedout'))login=await oldLogin();
  if(login)keepLogin();
}
class Gone extends Error{} class Net extends Error{}
async function ask(url,o){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);
  try{const r=await fetch(url,Object.assign({signal:c.signal,cache:'no-store'},o));const txt=await r.text();let j=null;try{j=JSON.parse(txt);}catch(e){}return {ok:r.ok,status:r.status,j,why:j&&j.error?(j.error.status||j.error.message||''):'',msg:j&&j.error&&j.error.message||''};}
  catch(e){throw new Net('offline');}finally{clearTimeout(t);}
}
let renewing=null;
function renew(){
  return renewing||(renewing=(async()=>{
    const mine=login,r=await ask('https://securetoken.googleapis.com/v1/token?key='+FB.apiKey,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(mine.r)});
    if(login!==mine)throw new Gone('changed');
    if(r.ok&&r.j&&r.j.id_token){login=Object.assign({},mine,{r:r.j.refresh_token||mine.r,uid:r.j.user_id||mine.uid,t:r.j.id_token,exp:Date.now()+((+r.j.expires_in||3600)-300)*1000});dead='';keepLogin();return login.t;}
    /* only Google saying this login is finished counts. The login is still kept, and tried again next time */
    if(/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(r.msg)){dead=r.msg;throw new Gone(r.msg);}
    throw new Net(r.msg||('login '+r.status));
  })().finally(()=>{renewing=null;}));
}
const token=async()=>login.t&&login.exp>Date.now()?login.t:renew();

/* the Google window. Its library is fetched only on a device that is signed out, and forgets the login at once: we hold it */
let gauth=null,gload=null;
function readyGoogle(){
  const add=f=>new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://www.gstatic.com/firebasejs/10.12.2/'+f;s.onload=ok;s.onerror=()=>{s.remove();no(new Error('load'));};document.head.append(s);});
  return gload||(gload=add('firebase-app-compat.js').then(()=>add('firebase-auth-compat.js')).then(async()=>{const a=firebase.initializeApp(FB,'realm-door').auth();await a.setPersistence('none');gauth=a;}).catch(()=>{gload=null;}));
}
async function signIn(){
  if(!gauth){await readyGoogle();if(!gauth)return 'Google could not be reached. Check that you are online and try again.';}
  try{
    const p=new firebase.auth.GoogleAuthProvider(),h=lget('sirreg.email')||(login&&login.email);if(h)p.setCustomParameters({login_hint:h});
    const u=(await gauth.signInWithPopup(p)).user;if(login&&login.uid!==u.uid)lset(BASEK,null);
    login={r:u.refreshToken,uid:u.uid,email:u.email||''};dead='';lset('sirreg.signedout',null);lset('sirreg.email',login.email);keepLogin();opened();await syncNow();return '';
  }catch(e){const c=e&&e.code||'';return /closed-by-user|cancelled/.test(c)?'':/blocked/.test(c)?'The Google window was blocked. Allow pop-ups for this site and tap again.':'Google said no ('+(c||'unknown').replace('auth/','')+'). Nothing here was changed.';}
}
function signOut(){lset('sirreg.signedout','1');login=null;dead='';DB=null;lset(LOGIN,null);idb('readwrite',s=>s.delete('login'));setSync('out');readyGoogle();}

/* ---------- the database, by plain requests ---------- */
const enc=v=>v===null||v===undefined?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?(Number.isSafeInteger(v)?{integerValue:String(v)}:{doubleValue:v}):Array.isArray(v)?{arrayValue:{values:v.map(enc)}}:{mapValue:{fields:encO(v)}};
const encO=o=>Object.fromEntries(Object.keys(o).filter(k=>o[k]!==undefined).map(k=>[k,enc(o[k])]));
const dec=v=>'stringValue' in v?v.stringValue:'integerValue' in v?+v.integerValue:'doubleValue' in v?+v.doubleValue:'booleanValue' in v?v.booleanValue:'arrayValue' in v?(v.arrayValue.values||[]).map(dec):'mapValue' in v?decO(v.mapValue.fields||{}):'timestampValue' in v?v.timestampValue:null;
const decO=f=>Object.fromEntries(Object.entries(f||{}).map(([k,v])=>[k,dec(v)]));
async function call(method,path,q,body){
  for(let i=0;;i++){
    const t=await token(),r=await ask('https://firestore.googleapis.com/v1/projects/'+FB.projectId+'/databases/(default)/documents/users/'+encodeURIComponent(login.uid)+'/'+path+(q?'?'+q:''),{method,headers:Object.assign({Authorization:'Bearer '+t},body?{'Content-Type':'application/json'}:{}),body:body?JSON.stringify(body):undefined});
    if(r.status===401&&!i){login.exp=0;continue;}
    return r;
  }
}
const fail=r=>{throw r.status===429||r.status>=500?new Net('busy '+r.status):new Error((r.why||'error')+' '+r.status);};
const cloud={
  async get(path,mask){const r=await call('GET',path,mask?'mask.fieldPaths='+mask:'');if(r.status===404)return {exists:false,data:()=>undefined};if(!r.ok)fail(r);return {id:r.j.name.split('/').pop(),exists:true,time:r.j.updateTime,data:()=>decO(r.j.fields)};},
  /* cond: the version this write replaces (a time), or false for "must not exist yet". Returns null when somebody else was faster */
  async set(path,o,cond){const r=await call('PATCH',path,cond===undefined?'':cond===false?'currentDocument.exists=false':'currentDocument.updateTime='+encodeURIComponent(cond),{fields:encO(o)});if(r.ok)return r.j.updateTime;if(cond!==undefined&&(r.status===409||/FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED|NOT_FOUND/.test(r.why)))return null;return fail(r);},
  async del(path){const r=await call('DELETE',path);if(!r.ok&&r.status!==404)fail(r);},
  async list(path,mask){const out=[];let p='';do{const r=await call('GET',path,'pageSize='+(mask?300:20)+(mask?'&mask.fieldPaths='+mask:'')+(p?'&pageToken='+encodeURIComponent(p):''));if(!r.ok)fail(r);(r.j.documents||[]).forEach(d=>out.push({id:d.name.split('/').pop(),data:()=>decO(d.fields)}));p=r.j.nextPageToken||'';}while(p);return out;}
};
function opened(){
  const doc=p=>({get:()=>cloud.get(p),set:o=>cloud.set(p,o),delete:()=>cloud.del(p)});
  DB={doc,collection:p=>({get:()=>cloud.list(p),doc:id=>doc(p+'/'+id)})};
}

/* ---------- comparing ---------- */
function stab(o){if(o===null||typeof o!=='object')return JSON.stringify(o);if(Array.isArray(o))return '['+o.map(x=>x===undefined?'null':stab(x)).join(',')+']';return '{'+Object.keys(o).filter(k=>o[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stab(o[k])).join(',')+'}';}
function bare(o){const c=Object.assign({},o);delete c.logq;delete c.rev;delete c.sample;c.quests=c.quests||[];c.ideas=c.ideas||[];c.cplans=c.cplans||{};delete c.halls;const st=Object.assign({},c.settings||{});delete st.theme;c.settings=st;return c;}
const cj=o=>stab(bare(o));
function hasUser(o){return !!(o&&((o.tasks||[]).some(t=>!t.s)||(o.quests||[]).some(q=>!q.s)||(o.ideas||[]).some(i=>!i.s)||(o.jots||[]).length||Object.keys(o.cplans||{}).length));}
function validState(o){return !!(o&&o.v===1&&o.cats&&o.tasks);}
const getBase=()=>lget(BASEK),setBase=s=>{if(!lset(BASEK,s)){lset(BKEY,null);if(!lset(BASEK,s))lset(BASEK,null);}};

/* ---------- three-way merge: b the version both sides last agreed on, l here, r there ---------- */
const same=(a,b)=>a===b||(a===undefined||b===undefined?false:stab(a)===stab(b)),isO=x=>x&&typeof x==='object'&&!Array.isArray(x);
const byId=a=>Array.isArray(a)&&a.every(x=>isO(x)&&x.id!==undefined)&&new Set(a.map(x=>x.id)).size===a.length;
const PLACE=['topic','col','ord','done','doneAt','was'];   /* where a card stands moves as one piece */
function m3(b,l,r,ln,key){
  if(same(l,r))return l;if(same(l,b))return r;if(same(r,b))return l;
  if(l===undefined)return r;if(r===undefined)return l;               /* deleted on one side, changed on the other: keep it */
  if(Array.isArray(l)&&Array.isArray(r)){
    if(l.length+r.length&&byId(l)&&byId(r))return m3list(byId(b||[])?b||[]:[],l,r,ln,key);
    if(l.concat(r).every(x=>typeof x!=='object')){const B=Array.isArray(b)?b:[];return l.filter(x=>r.includes(x)||!B.includes(x)).concat(r.filter(x=>!l.includes(x)&&!B.includes(x)));}
    return ln?l:r;
  }
  if(isO(l)&&isO(r)){
    const B=isO(b)?b:{},o={},task=key==='tasks';let side=null;
    if(task){const p=x=>PLACE.map(k=>x[k]===undefined?null:x[k]),pl=p(l),pr=p(r),pb=p(B);side=same(pl,pb)?r:same(pr,pb)?l:ln?l:r;}
    new Set(Object.keys(l).concat(Object.keys(r))).forEach(k=>{const v=task&&PLACE.includes(k)?side[k]:m3(B[k],l[k],r[k],ln,k);if(v!==undefined)o[k]=v;});return o;
  }
  if(typeof l==='string'&&typeof r==='string'&&(key==='body'||key==='note')){
    const [n,old]=ln?[l,r]:[r,l],had=new Set(n.split('\n').concat(String(b||'').split('\n')).map(x=>x.trim())),extra=old.split('\n').filter(x=>x.trim()&&!had.has(x.trim()));return extra.length?n.replace(/\s+$/,'')+'\n\n'+extra.join('\n'):n;
  }
  return ln?l:r;
}
function m3list(b,l,r,ln,key){
  const B=new Map(b.map(x=>[x.id,x])),L=new Map(l.map(x=>[x.id,x])),R=new Map(r.map(x=>[x.id,x])),ids=a=>a.map(x=>x.id);
  const both=ids(b).filter(i=>L.has(i)),moved=!same(ids(l).filter(i=>B.has(i)),both),[lead,rest]=moved?[ids(l),ids(r)]:[ids(r),ids(l)],order=lead.slice();
  rest.forEach((id,i)=>{if(order.includes(id))return;let at=0;for(let k=i-1;k>=0;k--){const p=order.indexOf(rest[k]);if(p>=0){at=p+1;break;}}order.splice(at,0,id);});
  return order.map(id=>m3(B.get(id),L.get(id),R.get(id),ln,key)).filter(x=>x!==undefined);
}
function merge3(base,loc,rem){
  const o=m3(base||{},bare(loc),bare(rem),(loc.rev||0)>=(rem.rev||0),'');
  /* a card changed here while its campaign was deleted there brings the campaign back, never the other way round */
  const have=new Set(o.quests.map(q=>q.id));o.tasks.forEach(t=>{if(!t.q||have.has(t.q))return;const q=[loc,rem,base||{}].map(s=>(s.quests||[]).find(x=>x.id===t.q)).find(Boolean);if(q){o.quests.push(JSON.parse(JSON.stringify(q)));have.add(t.q);}});
  return o;
}

/* ---------- copies ---------- */
function plain(o){const c=Object.assign({},o);delete c.logq;return JSON.stringify(c);}
function localBk(why,o){
  o=o||S;if(!hasUser(o))return;const a=localBks();a.unshift({at:new Date().toISOString(),why,json:plain(o)});
  for(let n=Math.min(6,a.length);n>0;n--)if(lset(BKEY,JSON.stringify(a.slice(0,n))))return;
}
function localBks(){try{return JSON.parse(lget(BKEY)||'[]');}catch(e){return [];}}
async function cloudBk(json,why){
  await cloud.set('backups/b'+Date.now(),{at:new Date().toISOString(),why,json});
  const ids=(await cloud.list('backups','at')).map(d=>d.id).filter(x=>x[0]==='b').sort().reverse();for(const x of ids.slice(24))await cloud.del('backups/'+x);
}

/* ---------- the engine ---------- */
function dress(o){const lq=S.logq,th=S.settings&&S.settings.theme,ha=S.halls;S=o;S.logq=lq||[];S.settings=S.settings||{};if(th!==undefined)S.settings.theme=th;S.quests=S.quests||[];S.ideas=S.ideas||[];S.halls=S.halls||ha||defaultHalls();S.cplans=S.cplans||{};if(hasUser(S))delete S.sample;return S;}
function adopt(rem){S=dress(rem);S.rev=rem.rev||Date.now();save(true);setBase(cj(S));ui.changed();}
function setSync(s,m){netMsg=m||'';const was=syncState;syncState=s;if(s==='ok')lastOk=Date.now();if(ui.sync)ui.sync(was!==s);}
/* the stored copy is the truth: another tab, or the old Realm next door, may have written it */
let seen=null;
function reread(){if(memOnly)return;const j=lget(KEY);if(!j||j===seen||j===JSON.stringify(S)){seen=j;return;}seen=j;try{const o=JSON.parse(j);if(!validState(o))return;const l=S.logq;S=o;S.logq=o.logq||l||[];S.quests=S.quests||[];S.ideas=S.ideas||[];S.settings=S.settings||{};ui.changed();}catch(e){}}
let seenTime=null;
async function push(cond){
  const lj=cj(S),o=JSON.parse(plain(S));if(o.settings)delete o.settings.theme;delete o.sample;const json=JSON.stringify(o);
  if(json.length>1000000)throw new Error('too large');
  const t=await cloud.set('state/main',{rev:S.rev||Date.now(),json,at:new Date().toISOString()},cond);if(!t)return false;setBase(lj);seenTime=t;return true;
}
/* first time with this engine: the laptop's version is the one that counts (his decision, 28 Dec 2026) */
async function firstStep(rem,time,exists){
  const mark=await cloud.get('state/sync3');
  if(!mark.exists){
    if(phoneApp()){setSync('wait');return 'stop';}
    if(!hasUser(S)){if(rem){adopt(rem);lset(STEP,'1');}else if(!exists)lset(STEP,'1');return 'done';}
    if(exists){const k=await cloud.get('backups/z-before-sync3','at');if(!k.exists){const d=await cloud.get('state/main');await cloud.set('backups/z-before-sync3',{at:new Date().toISOString(),why:'the cloud before the laptop took over',json:d.data().json||''},false);}}
    if(!await push(exists?time:false))return 'again';
    await cloud.set('state/sync3',{at:new Date().toISOString()});lset(STEP,'1');return 'done';
  }
  if(!rem)throw new Error('no readable cloud copy');
  localBk('before taking the laptop version');adopt(rem);lset(STEP,'1');return 'done';
}
async function round(){
  reread();
  const step=lget(STEP),lj=cj(S),base=getBase();
  if(step&&seenTime&&lj===base){const m=await cloud.get('state/main','rev');if(m.exists&&m.time===seenTime)return 'done';}
  const d=await cloud.get('state/main');let rem=null;
  if(d.exists){try{rem=JSON.parse(d.data().json);}catch(e){}if(!validState(rem))rem=null;}
  if(!step)return firstStep(rem,d.time,d.exists);
  if(d.exists&&!rem)throw new Error('unreadable cloud copy');          /* never touched */
  if(!d.exists){if(!hasUser(S))return 'done';return await push(false)?'done':'again';}
  /* from here to the next await nothing can change under us */
  const now=cj(S),b=getBase(),rj=cj(rem);
  if(now===rj){setBase(rj);seenTime=d.time;return 'done';}
  if(b===now||!hasUser(S)&&(b===null||S.sample)){if(ui.busy&&ui.busy())return 'later';adopt(rem);seenTime=d.time;return 'done';}
  if(b!==rj){
    if(ui.busy&&ui.busy())return 'later';
    let B=null;try{B=b&&JSON.parse(b);}catch(e){}
    localBk('before combining');const m=merge3(B,S,rem);S=dress(m);S.rev=Date.now();save(true);ui.changed();setBase(rj);      /* both sides now start from what the cloud has */
  }
  const last=+lget('sirreg.bkat')||0;if(Date.now()-last>2*36e5){await cloudBk(d.data().json,'edit');lset('sirreg.bkat',String(Date.now()));}
  return await push(d.time)?'done':'again';
}
let running=null,againSoon=false,timer=0,backoff=0,lastDo=Date.now();
function syncNow(){
  if(running){againSoon=true;return running;}
  running=(async()=>{
    let next=0;
    try{
      if(!login){setSync('out');return;}
      if(!DB)opened();const dirty=cj(S)!==getBase();if(dirty&&syncState!=='wait'&&lget(STEP))setSync('busy');
      const work=async()=>{let r;for(let i=0;i<6;i++){r=await round();if(r!=='again')break;}return r;};
      const r=await(navigator.locks?navigator.locks.request('realm-sync',work):work());backoff=0;
      if(r==='done'){setSync('ok');flush();}else if(r==='later'||r==='again')next=3000;
    }catch(e){
      backoff=Math.min(60000,(backoff||2000)*2);next=backoff;
      if(!login)setSync('out');
      else if(e instanceof Gone){if(dead){setSync('out',dead);next=0;readyGoogle();}else next=200;}
      else if(e instanceof Net)setSync('offline',navigator.onLine===false?'':e.message);else setSync('error',e.message);
    }finally{running=null;if(againSoon){againSoon=false;next=next||50;}plan(next);}
  })();return running;
}
/* while the app is open it looks every few seconds, and at once when you come back to it. Hidden, it rests */
function plan(ms){clearTimeout(timer);if(!login||(dead&&!ms))return;if(!ms&&document.hidden)return;timer=setTimeout(syncNow,ms||(Date.now()-lastDo<120000?5000:20000));}
function pushSoon(){lastDo=Date.now();if(login)plan(500);}
['pointerdown','keydown'].forEach(n=>addEventListener(n,()=>{const idle=Date.now()-lastDo>120000;lastDo=Date.now();if(idle&&login&&!running)syncNow();},{passive:true,capture:true}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden){reread();lastDo=Date.now();dead='';if(login)syncNow();}else if(login&&cj(S)!==getBase())syncNow();});
addEventListener('online',()=>{if(login)syncNow();});addEventListener('focus',()=>{if(login&&Date.now()-lastOk>1500)syncNow();});
addEventListener('storage',e=>{if(e.key===KEY)reread();if(e.key===LOGIN){try{login=JSON.parse(e.newValue);}catch(x){login=null;}if(login){dead='';opened();syncNow();}else{DB=null;setSync('out');}}});
const syncText=()=>({start:'Checking',out:dead?'Google ended this login. Tap to sign in again':'Signed out. Nothing on this device reaches the others',ok:'In step. Last checked '+new Date(lastOk).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),busy:'Saving',offline:'No connection. Changes are kept here and go out by themselves',wait:'Waiting for the laptop. Open the Realm there and sign in',error:/too large/.test(netMsg)?'Too much for one save. Tell Claude':'Something is wrong ('+netMsg+'). Your data is safe here'})[syncState];
/* called by app.js once the screens are ready */
async function startSync(){
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});}catch(e){}
  await findLogin();if(login&&login.email)lset('sirreg.email',login.email);
  if(!login){setSync('out');readyGoogle();return;}
  opened();syncNow();
}
