/* The Realm, campaigns edition: the ledge with Sir Reg, the boards, cards, notes and menu. */
'use strict';
const VERSION='5.5';
const calmly=matchMedia('(prefers-reduced-motion: reduce)');
const wide=()=>innerWidth>860;
const mk=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const typing=()=>/INPUT|TEXTAREA/.test((document.activeElement||{}).tagName||'');
const remember={get(k,d){try{const v=JSON.parse(localStorage.getItem('sirreg.ui.'+k));return v==null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem('sirreg.ui.'+k,JSON.stringify(v));}catch(e){}}};

/* ---------- layers: the phone's back gesture closes whatever is on top ---------- */
const stack=[];let afterBack=null;
try{history.replaceState({d:0},'');}catch(e){}
function layer(close){stack.push(close);history.pushState({d:stack.length},'');}
function back(n,then){if(!stack.length){then&&then();return;}afterBack=then||null;history.go(-Math.min(n||1,stack.length));}
addEventListener('popstate',e=>{const d=(e.state&&e.state.d)||0;while(stack.length>d)stack.pop()();const f=afterBack;afterBack=null;f&&f();});

/* ---------- toast ---------- */
let toastT=0;
function toast(text,undo){const t=$('#toast');t.replaceChildren();const s=mk('span');s.textContent=text;t.append(s);if(undo){const b=mk('button','','Undo');b.onclick=()=>{t.classList.remove('on');undo();};t.append(b);}t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),undo?6500:3200);}

/* ---------- Sir Reg on his ledge ---------- */
const poke=$('.poke');let face=1,sayT=0;
poke.innerHTML=[1,2,3,4,5,6,7,8,9,10].map(f=>`<img src="app/reg/${f}.webp" alt="" width="232" height="237" ${f===1?'':'hidden'} data-f="${f}">`).join('');
const wear=f=>poke.querySelectorAll('img').forEach(i=>{i.hidden=+i.dataset.f!==f;});
function speak(line,acts,hold){
  acts=acts||[];face=line[1];wear(face);const quiet=S.settings.mute&&!acts.length;
  $('#say p').textContent=quiet?'':line[0];
  $('#say div').replaceChildren(...acts.map((a,i)=>{const b=mk('button',a[2]||(i?'line':'solid'));b.textContent=a[0];b.onclick=a[1];return b;}));$('#say div').scrollLeft=0;
  clearTimeout(sayT);if(hold)sayT=setTimeout(usual,hold);
}
const said=(k,v,hold)=>speak(regLine(k,v),[],hold||6500);
setInterval(()=>{if(calmly.matches||document.hidden||stack.length||[5,6,7].includes(face))return;wear(5);setTimeout(()=>wear(face),130);},5200);
poke.onclick=()=>{said('knock');if(!calmly.matches)poke.animate([{transform:'none'},{transform:'translateY(3px) rotate(-1.200deg)'},{transform:'none'}],{duration:180,easing:'ease-out'});};
const dismissed=new Set();
/* the one thing worth saying right now */
function usual(){
  const td=today(),qs=flying();
  if(!qs.length){
    if(syncState==='wait'){speak(['I am waiting for your laptop. Open the Realm there, and I shall bring everything over.',5]);return;}
    const out=syncState==='out'&&!S.quests.some(mine);
    speak(out?['If your campaigns live on another device, sign in and I shall fetch them.',5]:regLine('none'),out?[['Sign in',doSignIn],['Start fresh',newCampaign]]:[['Hang a campaign',newCampaign]]);return;
  }
  if(syncState==='out'&&!dismissed.has('out')){speak(['You are signed out on this device. What you do here stays here until you sign in.',4],[['Sign in',doSignIn],['Not now',()=>{dismissed.add('out');usual();}]]);return;}
  if(syncState==='wait'&&!dismissed.has('wait')){speak(['I am waiting for your laptop. Open the Realm there, and I shall bring its version over.',5],[['Fine',()=>{dismissed.add('wait');usual();},'line']]);return;}
  const j=(S.jots||[]).find(x=>!dismissed.has(x.id));if(j){askWhere(j,'jot');return;}
  const dated=S.tasks.filter(t=>t.q&&t.date&&!t.done&&!dismissed.has(t.id+t.date)&&qs.some(q=>q.id===t.q)).sort((a,b)=>a.date<b.date?-1:1);
  const pick=dated.find(t=>t.date===td)||dated.find(t=>t.date<td)||dated.find(t=>t.date===addDays(td,1));
  const no=k=>['Not now',()=>{dismissed.add(k);usual();}];
  if(pick){const k=pick.date===td?'today':pick.date<td?'overdue':'tomorrow';speak(regLine(k,{t:pick.title,d:whenWas(pick.date)}),[['Show me',()=>goCard(pick)],no(pick.id+pick.date)]);return;}
  const dl=qs.filter(q=>q.due&&q.due>=td&&diffDays(q.due,td)<=7&&!dismissed.has(q.id+q.due)).sort((a,b)=>a.due<b.due?-1:1)[0];
  if(dl){const n=diffDays(dl.due,td);speak(regLine('deadline',{c:dl.title,d:n===0?'today':n===1?'tomorrow':'on '+DOWL[new Date(dl.due+'T12:00:00').getDay()]}),[['Show me',()=>openCampaign(dl.id)],no(dl.id+dl.due)]);return;}
  const left=remember.get('left',{}),sl=qs.filter(q=>asleep(q)&&!q.rest&&!(left[q.id]>Date.now()-10*864e5))[0];
  if(sl){speak(regLine('asleep',{c:sl.title}),[['Unroll it',()=>rollCampaign(sl.id,true)],['Leave it be',()=>{left[sl.id]=Date.now();remember.set('left',left);said('idle');}]]);return;}
  if(remember.get('hint',0)<3&&!dismissed.has('hint')){dismissed.add('hint');remember.set('hint',remember.get('hint',0)+1);speak(regLine('hintUp',{way:wide()?'upwards':'to the left'}),[],9000);return;}
  const h=new Date().getHours(),dow=new Date().getDay();
  const k=h>=23||h<5?'late':Math.random()<.45?'idle':h<10?'morning':dow===1&&h<14?'monday':dow===5&&h>13?'friday':h>=18?'evening':qs.every(q=>!asleep(q))&&qs.length>1&&Math.random()<.5?'flying':'idle';
  speak(regLine(k));
}
const DOWL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const whenWas=d=>{const n=diffDays(today(),d);return n===1?'yesterday':n>1&&n<7?DOWL[new Date(d+'T12:00:00').getDay()]:fmtDay(d).replace(/^\w+ /,'');};

/* ---------- write it down now, sort it later ---------- */
$('#log').onsubmit=e=>{
  e.preventDefault();const i=$('#jot'),v=i.value.trim();if(!v)return;i.value='';if(!wide())i.blur();
  const j={id:uid(),title:cap(v),at:Date.now()};S.jots=S.jots||[];S.jots.push(j);if(S.sample&&!hasUser(S))S.sample=false;save();
  if(flying().length)askWhere(j,'jotted');else speak(['Written down. It can live on my ledge until there is a campaign for it.',5],[],6500);
};
function guessQuest(text){
  const w=text.toLowerCase().split(/[^a-z\u00e0-\u00ff0-9]+/).filter(x=>x.length>3);let best=null,bs=0;
  flying().forEach(q=>{const hay=(q.title+' '+(q.kw||[]).join(' ')+' '+tpsOf(q).filter(t=>!t.loose).map(t=>t.name).join(' ')).toLowerCase();const s=w.filter(x=>hay.includes(x)).length;if(s>bs){bs=s;best=q;}});return best;
}
function askWhere(j,k){
  const g=guessQuest(j.title),qs=flying().filter(q=>q!==g).sort((a,b)=>lastTouched(b)-lastTouched(a));if(g)qs.unshift(g);
  speak(regLine(k,{t:j.title}),qs.map(q=>[q.title,()=>fileJot(j.id,q.id),q===g?'solid':'line']).concat([['Later',()=>{dismissed.add(j.id);usual();},'text'],['Forget it',()=>{const i=S.jots.findIndex(x=>x.id===j.id);if(i<0)return;const [x]=S.jots.splice(i,1);save();usual();toast('Forgotten.',()=>{S.jots.push(x);save();usual();});},'text']]));
}
function fileJot(id,qid){
  const i=(S.jots||[]).findIndex(x=>x.id===id),q=questOf(qid);if(i<0||!q)return;const [j]=S.jots.splice(i,1);
  const t=newCard(q,looseOf(q),j.title);touch(q);save();logEv('added',t,{raw:j.title,viaLog:true});Hall.sync();speak(regLine('filed',{c:q.title}),[],5000);
}

/* ---------- the hall ---------- */
function rollCampaign(id,up){const q=questOf(id);if(!q)return;if(up)touch(q);else q.rest=Date.now();save();Hall.roll(id,up);said(up?'wake':'sleep',{c:q.title});}
let draughtAt=0;
Hall.start({
  open:id=>{const q=questOf(id);if(!q)return;if(asleep(q))rollCampaign(id,true);else openCampaign(id);},
  add:()=>newCampaign(),
  roll:rollCampaign,
  order:ids=>{const w=new Set(ids),l=ids.map(questOf).filter(Boolean),old=S.quests;if(l.length!==ids.length){Hall.sync(true);return;}let i=0;const n=old.map(q=>w.has(q.id)?l[i++]:q);if(n.some((q,k)=>q!==old[k])){S.quests=n;save();}if(later)ui.changed();},
  stir:()=>{if(!stack.length&&!$('#say div').children.length)said('draught');}
});

/* ---------- the board ---------- */
const board=$('#board');
const V={q:null,tab:null,notes:false,note:null,edit:false,ns:'',nf:'',add:null,fold:{}};
const curQ=()=>questOf(V.q),curT=()=>{const q=curQ();return q&&(topicOf(q,V.tab)||tpsOf(q).find(x=>!x.loose)||looseOf(q));};
function openCampaign(id,then){
  const q=questOf(id);if(!q)return;looseOf(q);notesOf(q);
  /* cards ticked in a topic that has no done stage, from before 5.5 */
  if(tpsOf(q).filter(tp=>!canTick(tp)).reduce((n,tp)=>n+stageRules(q,tp),0))save();
  const last=remember.get('tab',{})[id];V.q=id;V.tab=last&&topicOf(q,last)?last:(tpsOf(q).find(x=>!x.loose&&tpTasks(q,x).length)||tpsOf(q).find(x=>!x.loose)||looseOf(q)).id;V.notes=false;V.note=null;V.add=null;V.fold={};
  drawBoard();board.scrollTop=0;board.classList.add('open');board.inert=false;$('#hall').inert=true;layer(closeCampaign);
  $('.back',board).focus({preventScroll:true});setTimeout(()=>{if(V.q===id)Hall.show(false);},540);then&&then();
}
function closeCampaign(){const id=V.q;V.q=null;Hall.show(true);board.classList.remove('open');board.inert=true;$('#hall').inert=false;Hall.sync();const q=questOf(id);if(q&&!q.done)Hall.focus(id);if(!$('#say div').children.length||!q)usual();else if(!q.done)usual();}
function goCard(t){const q=questOf(t.q);if(!q)return;openCampaign(q.id,()=>{V.tab=tpOfTask(t,q).id;drawBoard();cardSheet(t.id);});}
const HEM=c=>`<svg class="hem" viewBox="0 0 1280 14" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H1280V7C1180 13 1090 2 980 8 860 14 760 3 640 8 520 13 420 2 300 8 200 13 90 3 0 8Z" fill="${c}"/><path d="M1280 7C1180 13 1090 2 980 8 860 14 760 3 640 8 520 13 420 2 300 8 200 13 90 3 0 8" fill="none" stroke="#1A1511" stroke-width="3.500" vector-effect="non-scaling-stroke"/></svg>`;
const PEN=(on)=>`<svg viewBox="0 0 152 80" preserveAspectRatio="none" aria-hidden="true"><path d="M2 -4H150V78L76 60 2 78Z" fill="${on?'#F0C46C':'#1A1511'}" fill-opacity="${on?1:.72}" stroke="#1A1511" stroke-width="4" vector-effect="non-scaling-stroke"/></svg>`;
function drawBoard(){
  const q=curQ();if(!q)return;const [c,f]=DYES[dyeOf(q)];board.style.setProperty('--c',c);board.style.setProperty('--f',f);
  const sc=board.scrollTop,cs=$('#cols')?$('#cols').scrollLeft:0,ns=$('nav',board)?$('nav',board).scrollLeft:0;
  const meta=[q.desc?linkify(q.desc):'',q.done?'Finished':q.due?'By '+esc(fmtDay(q.due)):''].filter(Boolean).join('</p><p>');
  board.innerHTML=`<header><button class="back ib" data-a="back" aria-label="${V.notes?'Back to the board':'Back to the hall'}">${ico('chevr',28,'currentColor',2.6)}</button><div class="ttl"><h1>${esc(q.title)}</h1>${meta?`<p>${meta}</p>`:''}</div>
  ${V.notes?'':`<button class="line hb" data-a="notes">Notes</button>`}<button class="ib hb" data-a="editQ" aria-label="Campaign settings">${ico('pen',22,'currentColor',2)}</button>${HEM(c)}</header>`
  +(V.notes?`<div class="notes">${V.note?noteHTML(q):notesHTML(q)}</div>`:topicsHTML(q));
  board.scrollTop=sc;if($('#cols'))$('#cols').scrollLeft=cs;const nv=$('nav',board);if(nv){nv.scrollLeft=ns;const on=$('[aria-current=true]',nv);if(on&&(on.offsetLeft<nv.scrollLeft||on.offsetLeft+on.offsetWidth>nv.scrollLeft+nv.clientWidth))nv.scrollLeft=on.offsetLeft-20;}
}
function topicsHTML(q){
  const tp=curT(),tabs=tpsOf(q).filter(x=>!x.loose).concat([looseOf(q)]),cs=colsOf(tp);V.tab=tp.id;
  return `<nav aria-label="Topics">${tabs.map(t=>`<button data-a="tab" data-id="${t.id}" aria-current="${t===tp}">${PEN(t===tp)}<b>${esc(t.name)}</b></button>`).join('')}<button class="tnew" data-a="newTopic" aria-label="Add a topic">${ico('plus',22,'currentColor',2.6)}</button></nav>
  <div class="tline"><p>${tp.desc&&!(tp.loose&&/^Quick log/.test(tp.desc))?linkify(tp.desc):tp.loose?'Things without a topic yet. Drag one onto a pennant to give it a home.':''}</p><button class="text" data-a="editTopic">${tp.loose?'Edit stages':'Edit topic'}</button></div>
  <div id="cols" style="--n:${cs.length}">${cs.map(c=>colHTML(q,tp,c)).join('')}</div>`;
}
function colHTML(q,tp,c){
  const cards=cardsOf(q,c.id,tp),many=c.done&&cards.length>6&&!V.fold[c.id],list=c.done?cards.slice().sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)):cards;
  return `<section class="col ${cards.length?'':'bare'}" data-col="${c.id}"><div class="ch"><h2>${esc(c.name)}</h2><button class="ib" data-a="addIn" data-id="${c.id}" aria-label="Add a card to ${esc(c.name)}">${ico('plus',20,'currentColor',2.6)}</button></div>
  <div class="cb"><div class="cards">${(many?list.slice(0,5):list).map(t=>cardHTML(t,canTick(tp))).join('')}</div>${many?`<button class="text" data-a="unfold" data-id="${c.id}">Show the older ones</button>`:''}
  ${V.add===c.id?`<form class="addf" data-col="${c.id}"><input maxlength="300" enterkeyhint="done" autocomplete="off" autocapitalize="sentences" placeholder="What needs doing?" aria-label="New card in ${esc(c.name)}"><button class="ib" aria-label="Add">${ico('check',20,'currentColor',2.8)}</button></form>`:''}</div></section>`;
}
const DYE='<span class="dye" aria-hidden="true"><svg viewBox="0 0 200 18" preserveAspectRatio="none"><path d="M0 10C20 2 38 2 56 9S94 16 116 8 158 1 176 8 194 12 200 9V18H0Z" fill="currentColor"/></svg></span>';
function cardHTML(t,box){
  const m=[],st=t.steps||[];if(t.date)m.push(esc(fmtDay(t.date)+(t.time?' '+t.time:'')));(t.lab||[]).forEach(l=>m.push(`<i>${esc(l)}</i>`));if(t.rep)m.push('repeats');if(st.length)m.push(st.every(s=>s.done)?'steps done':'has steps');if(t.note)m.push('has a note');
  return `<div class="card ${box?t.done?'on':'':'plain'}" data-id="${t.id}">${DYE}${box?`<button class="box" data-a="tick" data-id="${t.id}" aria-pressed="${!!t.done}" aria-label="${t.done?'Not done after all':'Done'}: ${esc(t.title)}">${ico('check',18,'currentColor',3)}</button>`:''}<button class="tx" data-a="card" data-id="${t.id}"><b>${esc(t.title)}</b>${t.desc?`<span>${esc(t.desc)}</span>`:''}${m.length?`<small>${m.join(' <em></em> ')}</small>`:''}</button></div>`;
}
function linkify(s){return esc(s).replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+)/g,m=>{const u=m.replace(/[.,;:!?)]+$/,''),tail=m.slice(u.length);return `<a href="${u.startsWith('www.')?'https://'+u:u}" target="_blank" rel="noopener">${u}</a>${tail}`;}).replace(/\n/g,'<br>');}

/* ---------- ticking: the card soaks up the dye, then goes where finished cards live ---------- */
const NEXT=(ds,rep)=>{if(rep==='daily')return addDays(ds,1);if(rep==='weekly')return addDays(ds,7);if(rep==='monthly'){const d=new Date(ds+'T12:00:00'),k=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+1);d.setDate(Math.min(k,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return ymd(d);}if(rep==='weekdays'){let d=addDays(ds,1);while([0,6].includes(new Date(d+'T12:00:00').getDay()))d=addDays(d,1);return d;}return ds;};
function setDone(t,on){
  const q=questOf(t.q);if(!!t.done===on)return;t.done=on;t.doneAt=on?Date.now():null;if(on)(t.steps||[]).forEach(s=>s.done=true);
  if(on){const c=colOfTask(Object.assign({},t,{done:false}),q);if(!(colsOf(tpOfTask(t,q)).find(x=>x.id===c)||{}).done)t.was=c;syncCol(t);}
  else{const tp=tpOfTask(t,q);if(t.was&&colsOf(tp).some(c=>c.id===t.was&&!c.done)){t.col=t.was;t.ord=endOrd(q,t.col,t,tp);}else syncCol(t);delete t.was;}
  /* repeating cards from earlier versions still come back */
  if(on&&t.rep&&!t.spawn){const nd=NEXT(t.date&&t.date>today()?t.date:today(),t.rep),n=newCard(q,tpOfTask(t,q),t.title,{cat:t.cat,date:nd,time:t.time||'',dur:t.dur||30,rep:t.rep});if(t.note)n.note=t.note;if(t.desc)n.desc=t.desc;if(t.lab)n.lab=t.lab.slice();if((t.steps||[]).length)n.steps=t.steps.map(s=>({id:uid(),t:s.t,done:false}));t.spawn=n.id;}
  else if(!on&&t.spawn){const n=taskOf(t.spawn);if(n&&!n.done)S.tasks.splice(S.tasks.indexOf(n),1);t.spawn=null;}
  touch(q);save();if(on)logEv('done',t);
}
const settle={};
function tick(id){
  const t=taskOf(id);if(!t||!canTick(tpOfTask(t)))return;setDone(t,!t.done);const e=$(`.card[data-id="${id}"]`,board);
  if(e){e.classList.toggle('on',t.done);$('.box',e).setAttribute('aria-pressed',t.done);}
  clearTimeout(settle.t);settle.t=setTimeout(()=>glide(),t.done?620:260);
}
/* redraw, with every card gliding from where it was to where it now lives */
function glide(){
  if(!V.q||V.notes)return;if(dragging()){settle.t=setTimeout(glide,300);return;}
  const f=document.activeElement,fid=f&&f.dataset&&f.dataset.a?`[data-a="${f.dataset.a}"][data-id="${f.dataset.id}"]`:null,typed=f&&f.closest&&f.closest('.addf')?f.value:null;
  const at=new Map([...board.querySelectorAll('.card')].map(e=>[e.dataset.id,e.getBoundingClientRect()]));drawBoard();
  if(typed!==null){const i=$('.addf input',board);if(i){i.value=typed;i.focus({preventScroll:true});}}else if(fid){const n=$(fid,board);n&&n.focus({preventScroll:true});}
  if(calmly.matches)return;board.querySelectorAll('.card').forEach(e=>{const r=at.get(e.dataset.id),n=e.getBoundingClientRect();if(!r){e.animate([{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.23,1,.32,1)'});return;}const x=r.left-n.left,y=r.top-n.top;if(Math.abs(x)+Math.abs(y)>1)e.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:340,easing:'cubic-bezier(.23,1,.32,1)'});});
}
function addCard(col,txt){
  const q=curQ(),tp=curT();txt=txt.trim();if(!q||!txt)return;const c=colsOf(tp).find(x=>x.id===col);if(!c)return;
  const t=newCard(q,tp,txt);moveCard(t,q,tp,col);touch(q);save();logEv('added',t,{raw:txt,viaBoard:true});glide();const i=$('.addf input',board);if(i){i.value='';i.focus();i.scrollIntoView({block:'nearest'});}
}
function dropCard(id){const i=S.tasks.findIndex(t=>t.id===id);if(i<0)return;const [t]=S.tasks.splice(i,1);save();logEv('dropped',t);glide();toast('Card dropped.',()=>{S.tasks.splice(Math.min(i,S.tasks.length),0,t);save();if(V.q)drawBoard();});}

/* ---------- dragging: at once with a mouse, after a short hold with a finger ---------- */
let kd=null,hush=0;
board.addEventListener('pointerdown',e=>{
  if(V.notes||!e.isPrimary||e.button)return;const c=e.target.closest('.card');if(!c||e.target.closest('.box,a'))return;
  kd={e:c,id:c.dataset.id,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,pid:e.pointerId,mouse:e.pointerType==='mouse',on:false};if(!kd.mouse)kd.t=setTimeout(lift,280);
});
function lift(){
  if(!kd||kd.on)return;clearTimeout(settle.t);if(!kd.e.isConnected){kd=null;return;}kd.on=true;const r=kd.e.getBoundingClientRect(),g=kd.e.cloneNode(true);g.classList.add('ghost');g.style.cssText=`width:${r.width}px;height:${r.height}px;left:${r.left}px;top:${r.top}px`;const s=getComputedStyle(board);g.style.setProperty('--c',s.getPropertyValue('--c'));g.style.setProperty('--f',s.getPropertyValue('--f'));
  document.body.append(g);kd.g=g;kd.e.classList.add('gap');board.classList.add('dragging');try{navigator.vibrate&&!kd.mouse&&navigator.vibrate(12);}catch(x){}kd.loop=setInterval(dragStep,16);dragStep();
}
function dragStep(){
  if(!kd||!kd.on)return;kd.g.style.transform=`translate(${kd.cx-kd.x}px,${kd.cy-kd.y}px) rotate(-1.500deg)`;
  const b=board.getBoundingClientRect(),cols=$('#cols');if(kd.cy<b.top+90)board.scrollTop-=11;else if(kd.cy>b.bottom-90)board.scrollTop+=11;if(cols&&cols.scrollWidth>cols.clientWidth){const cr=cols.getBoundingClientRect();if(kd.cx<cr.left+70)cols.scrollLeft-=11;else if(kd.cx>cr.right-70)cols.scrollLeft+=11;}
  const at=document.elementFromPoint(kd.cx,kd.cy);if(!at)return;const pen=at.closest('nav button[data-a=tab]');
  board.querySelectorAll('.hot').forEach(x=>{if(x!==pen)x.classList.remove('hot');});kd.pen=null;
  if(pen&&pen.dataset.id!==V.tab){pen.classList.add('hot');kd.pen=pen.dataset.id;return;}
  const col=at.closest('.col');if(!col)return;const box=$('.cards',col);let before=null;for(const c of box.querySelectorAll('.card:not(.gap)')){const r=c.getBoundingClientRect();if(kd.cy<r.top+r.height/2){before=c;break;}}
  if(before?kd.e.nextElementSibling!==before||kd.e.parentNode!==box:box.lastElementChild!==kd.e){before?box.insertBefore(kd.e,before):box.append(kd.e);col.classList.remove('bare');}
}
addEventListener('pointermove',e=>{if(!kd||e.pointerId!==kd.pid)return;kd.cx=e.clientX;kd.cy=e.clientY;if(!kd.on){const d=Math.hypot(e.clientX-kd.x,e.clientY-kd.y);if(kd.mouse){if(d>6)lift();}else if(d>9){clearTimeout(kd.t);kd=null;}}});
function dragEnd(ok){
  if(!kd)return;const d=kd;kd=null;clearTimeout(d.t);if(!d.on)return;clearInterval(d.loop);hush=Date.now()+350;board.classList.remove('dragging');
  const gr=d.g.getBoundingClientRect();d.g.remove();const t=taskOf(d.id),q=curQ();
  if(!ok||!t||!q){drawBoard();return;}
  const keep={topic:t.topic,col:t.col,ord:t.ord,done:t.done,doneAt:t.doneAt},was=!!t.done,undo=()=>{const c=taskOf(t.id);if(!c)return;Object.assign(c,keep);save();if(V.q)drawBoard();};
  if(d.pen){const to=topicOf(q,d.pen);if(!to){drawBoard();return;}toTopic(t,q,to);touch(q);save();glide();toast('Moved to '+to.name+'.',undo);return;}
  const col=d.e.closest('.col').dataset.col,nx=d.e.nextElementSibling,cd=colsOf(curT()).find(c=>c.id===col);moveCard(t,q,curT(),col,cd.done?null:nx&&taskOf(nx.dataset.id));touch(q);save();if(t.done&&!was)logEv('done',t);
  drawBoard();const n=$(`.card[data-id="${t.id}"]`,board);if(n&&!calmly.matches){const r=n.getBoundingClientRect();n.animate([{transform:`translate(${gr.left-r.left}px,${gr.top-r.top}px)`},{transform:'none'}],{duration:200,easing:'cubic-bezier(.23,1,.32,1)'});}
}
addEventListener('pointerup',e=>{if(kd&&e.pointerId===kd.pid)dragEnd(true);});addEventListener('pointercancel',e=>{if(kd&&e.pointerId===kd.pid)dragEnd(false);});
document.addEventListener('touchmove',e=>{if(dragging())e.preventDefault();},{passive:false});
board.addEventListener('contextmenu',e=>{if(kd||pd||(e.target.closest('.card,nav')&&!wide()))e.preventDefault();});

/* pennants: drag sideways to change the order of the topics. Loose ends stays last */
let pd=null;
const dragging=()=>!!(Hall.carrying||(kd&&kd.on)||(pd&&pd.on));
const pens=()=>[...board.querySelectorAll('nav [data-a=tab]')].filter(b=>b.dataset.id!==looseOf(curQ()).id);
board.addEventListener('pointerdown',e=>{
  const b=e.target.closest('nav [data-a=tab]');if(!b||!e.isPrimary||e.button||!pens().includes(b)||pens().length<2)return;const nav=b.parentNode;
  pd={e:b,nav,pid:e.pointerId,x:e.clientX,y:e.clientY,cx:e.clientX,off:e.clientX+nav.scrollLeft-b.offsetLeft,mouse:e.pointerType==='mouse',on:false};if(!pd.mouse)pd.t=setTimeout(penLift,280);
});
function penLift(){if(!pd||pd.on)return;if(!pd.e.isConnected){pd=null;return;}pd.on=true;clearTimeout(settle.t);pd.e.classList.add('lift');board.classList.add('dragging');try{navigator.vibrate&&!pd.mouse&&navigator.vibrate(12);}catch(x){}pd.loop=setInterval(penStep,16);penStep();}
function penStep(){
  if(!pd||!pd.on)return;const {e,nav}=pd,r=nav.getBoundingClientRect();if(pd.cx<r.left+50)nav.scrollLeft-=8;else if(pd.cx>r.right-50)nav.scrollLeft+=8;
  const left=pd.cx+nav.scrollLeft-pd.off,mid=left+e.offsetWidth/2,rest=pens().filter(b=>b!==e),before=rest.find(b=>mid<b.offsetLeft+b.offsetWidth/2)||rest[rest.length-1].nextElementSibling;
  if(before!==e&&before!==e.nextElementSibling){const at=new Map(rest.map(b=>[b,b.offsetLeft]));nav.insertBefore(e,before);if(!calmly.matches)rest.forEach(b=>{const d=at.get(b)-b.offsetLeft;if(d)b.animate([{transform:`translateX(${d}px)`},{transform:'none'}],{duration:200,easing:'cubic-bezier(.23,1,.32,1)'});});}
  e.style.transform=`translateX(${left-e.offsetLeft}px)`;
}
addEventListener('pointermove',e=>{if(!pd||e.pointerId!==pd.pid)return;pd.cx=e.clientX;if(!pd.on){const d=Math.hypot(e.clientX-pd.x,e.clientY-pd.y);if(pd.mouse){if(d>6)penLift();}else if(d>9){clearTimeout(pd.t);pd=null;}}});
function orderTopics(ids){const q=curQ();if(!q)return;const rank=t=>{const i=ids.indexOf(t.id);return i<0?ids.length:i;},old=q.topics.map(t=>t.id);q.topics=q.topics.map((t,i)=>[t,i]).sort((a,b)=>(b[0].loose?1:0)-(a[0].loose?1:0)||rank(a[0])-rank(b[0])||a[1]-b[1]).map(x=>x[0]);if(q.topics.some((t,i)=>t.id!==old[i])){touch(q);save();}}
function penEnd(ok){
  if(!pd)return;const d=pd;pd=null;clearTimeout(d.t);if(!d.on)return;clearInterval(d.loop);hush=Date.now()+350;board.classList.remove('dragging');
  const x=d.e.getBoundingClientRect().left;if(ok)orderTopics(pens().map(b=>b.dataset.id));if(!V.q)return;drawBoard();
  const n=$(`nav [data-id="${d.e.dataset.id}"]`,board);if(n&&!calmly.matches)n.animate([{transform:`translateX(${x-n.getBoundingClientRect().left}px)`},{transform:'none'}],{duration:180,easing:'cubic-bezier(.23,1,.32,1)'});
}
addEventListener('pointerup',e=>{if(pd&&e.pointerId===pd.pid)penEnd(true);});addEventListener('pointercancel',e=>{if(pd&&e.pointerId===pd.pid)penEnd(false);});
/* the same by keyboard: Shift and an arrow on a pennant */
board.addEventListener('keydown',e=>{const b=e.shiftKey&&/^Arrow(Left|Right)$/.test(e.key)&&e.target.closest('nav [data-a=tab]');if(!b)return;const l=pens().map(x=>x.dataset.id),i=l.indexOf(b.dataset.id),j=i+(e.key==='ArrowLeft'?-1:1);if(i<0||j<0||j>=l.length)return;e.preventDefault();[l[i],l[j]]=[l[j],l[i]];orderTopics(l);drawBoard();const n=$(`nav [data-id="${b.dataset.id}"]`,board);n&&n.focus({preventScroll:true});});

/* ---------- sheets ---------- */
const veil=$('#veil'),sheet=$('#sheet');let sheetId=null,sheetBack=null;
/* open(html, name): one sheet at a time. Calling it again while open swaps the contents. */
function openSheet(name,html,fresh){
  const was=sheetId,sc=sheet.scrollTop;sheetId=name;sheet.dataset.kind=name.split(':')[0];sheet.innerHTML=`<div class="grip"><button class="ib" data-a="shut" aria-label="Close">${ico('x',24,'currentColor',2.4)}</button></div>`+html;sheet.setAttribute('aria-label',($('h2',sheet)||{}).textContent||name);
  if(!was){sheetBack=document.activeElement;veil.classList.add('on');sheet.classList.add('on');sheet.inert=false;$('#hall').inert=true;board.inert=true;sheet.scrollTop=0;layer(shutSheet);if(wide()||fresh){const i=$('[autofocus]',sheet);(i||$('.grip button',sheet)).focus({preventScroll:true});}}
  else sheet.scrollTop=was===name?sc:0;
}
function shutSheet(){sheetId=null;veil.classList.remove('on');sheet.classList.remove('on');sheet.inert=true;board.inert=!V.q;$('#hall').inert=!!V.q;if(V.q)glide();else Hall.sync();const b=sheetBack;sheetBack=null;if(b&&b.isConnected&&b!==document.body)b.focus({preventScroll:true});}
veil.onclick=()=>{back();};
const field=(l,h)=>`<label class="fd"><span>${l}</span>${h}</label>`,group=(l,h)=>`<div class="fd"><span>${l}</span>${h}</div>`;
const chip=(a,id,on,l)=>`<button class="chip" data-a="${a}" data-id="${esc(id)}" aria-pressed="${!!on}">${l}</button>`;

/* one card */
function cardSheet(id){
  const t=taskOf(id),q=t&&questOf(t.q);if(!t||!q)return;const tp=tpOfTask(t,q),cur=colOfTask(t,q),st=t.steps||[];
  openSheet('card:'+id,`<h2 class="vh">Card</h2><textarea id="cTitle" class="big" rows="1" maxlength="400" aria-label="Title">${esc(t.title)}</textarea><input id="cDesc" value="${esc(t.desc||'')}" placeholder="One line about it" autocomplete="off" aria-label="One line about it">
  <div class="cgrid"><div class="cside">${group('Stage',`<div class="chips">${colsOf(tp).map(c=>chip('cStage',c.id,c.id===cur,esc(c.name))).join('')}</div>`)}
  ${tpsOf(q).length>1?group('Topic',`<div class="chips">${tpsOf(q).filter(x=>!x.loose).concat([looseOf(q)]).map(x=>chip('cTopic',x.id,x===tp,esc(x.name))).join('')}</div>`):''}
  ${group('Date',`<div class="row"><input id="cDate" type="date" value="${esc(t.date||'')}" aria-label="Date">${t.date?'<button class="text" data-a="cNoDate">No date</button>':''}</div>`)}
  ${group('Labels',`<div class="chips">${(t.lab||[]).map((l,i)=>`<button class="chip lab" data-a="lDel" data-id="${i}" aria-label="Remove ${esc(l)}">${esc(l)} ${ico('x',14,'currentColor',2.6)}</button>`).join('')}<form id="lNew"><input placeholder="Add a label" enterkeyhint="done" maxlength="40" autocomplete="off" aria-label="Add a label"></form></div>`)}</div><div class="cmain">
  ${group('Steps',`<div class="steps">${st.map((s,i)=>`<div><button class="box ${s.done?'on':''}" data-a="sTick" data-id="${i}" aria-pressed="${!!s.done}" aria-label="${esc(s.t)}">${ico('check',16,'currentColor',3)}</button><input data-step="${i}" value="${esc(s.t)}" aria-label="Step" autocomplete="off"><button class="ib" data-a="sDel" data-id="${i}" aria-label="Remove step">${ico('x',18,'currentColor',2.2)}</button></div>`).join('')}<form id="sNew"><input placeholder="Add a step" enterkeyhint="done" autocomplete="off" aria-label="Add a step"></form></div>`)}
  ${field('Notes',`<textarea id="cNote" rows="4" placeholder="Details, links, who you are waiting for">${esc(t.note||'')}</textarea>`)}<div id="cLinks">${linksIn(t.note)}</div></div></div>
  <div class="foot"><button class="text" data-a="cDrop" data-id="${t.id}">Drop this card</button><button class="solid" data-a="shut">Done</button></div>`);
  grow($('#cTitle'));grow($('#cNote'));
}
const linksIn=s=>{const l=(s||'').match(/(https?:\/\/|www\.)[^\s<]+/g);return l?l.slice(0,8).map(linkCard).join(''):'';};
const grow=e=>{if(!e)return;e.style.height='auto';e.style.height=Math.min(e.scrollHeight+4,innerHeight*.6)+'px';};
const sheetCard=()=>sheetId&&sheetId.startsWith('card:')?taskOf(sheetId.slice(5)):null;

/* a campaign: new, or its settings */
let draft=null;
const looks=(dye,icon)=>group('Colour',`<div class="chips">${DYES.map((d,i)=>`<button class="sw" style="--c:${d[0]};--f:${d[1]}" data-a="dye" data-id="${i}" aria-pressed="${i===dye}" aria-label="${['Red','Blue','Gold','Slate','Mulberry','Moss','Rust','Violet'][i]}">${ico('check',18,'currentColor',3)}</button>`).join('')}</div>`)+group('Emblem',`<div class="chips em">${CATICONS.concat([['flag','Flag'],['crown','Crown'],['compass','Compass']]).map(([k,l])=>`<button class="chip" data-a="icon" data-id="${k}" aria-pressed="${k===icon}" aria-label="${l}">${ico(k,26,'currentColor',1.8)}</button>`).join('')}</div>`);
function newCampaign(){
  const used=flying().map(q=>dyeOf(q));let d=DYES.findIndex((_,i)=>!used.includes(i));if(d<0)d=S.quests.length%DYES.length;draft={title:'',desc:'',topics:'',due:'',dye:d,icon:'flag'};if(!stack.length)speak(regLine('naming'));drawNew(true);
}
function drawNew(fresh){openSheet('new',`<form id="qNew"><h2>A new banner</h2>${field('Name',`<input id="nTitle" class="big" value="${esc(draft.title)}" maxlength="60" placeholder="e.g. Job hunt" autocomplete="off" autocapitalize="sentences" enterkeyhint="next" autofocus>`)}${field('Topics, with commas between them (you can add these later)',`<input id="nTopics" value="${esc(draft.topics)}" placeholder="e.g. Applications, Portfolio, People" autocomplete="off">`)}${field('What is it about? (optional)',`<input id="nDesc" value="${esc(draft.desc)}" autocomplete="off">`)}${looks(draft.dye,draft.icon)}${field('Deadline (optional)',`<input id="nDue" type="date" value="${esc(draft.due)}">`)}<div class="foot"><span></span><button class="solid">Hang it</button></div></form>`,fresh);}
function editCampaign(){
  const q=curQ();if(!q)return;const sl=asleep(q);
  openSheet('quest',`<h2>Campaign</h2>${field('Name',`<input id="qTitle" class="big" value="${esc(q.title)}" maxlength="80" autocomplete="off">`)}${field('What is it about?',`<textarea id="qDesc" rows="2">${esc(q.desc||'')}</textarea>`)}${group('Deadline',`<div class="row"><input id="qDue" type="date" value="${esc(q.due||'')}" aria-label="Deadline">${q.due?'<button class="text" data-a="qNoDue">No deadline</button>':''}</div>`)}${looks(dyeOf(q),q.icon)}
  <div class="rows">${q.done?`<button data-a="qReopen"><b>Hang it again</b><span>Bring this campaign back to the hall</span></button>`:`<button data-a="qSleep"><b>${sl?'Wake it':'Let it sleep'}</b><span>${sl?'Unroll the banner':'Roll the banner up. Nothing is lost'}</span></button><button data-a="qFinish"><b>Finish this campaign</b><span>Take the banner down with honours. You can always look back at it</span></button>`}<button data-a="qDrop"><b>Delete it</b><span>${draft&&draft.sure===q.id?'Tap again to delete the campaign with all its cards and notes':'The campaign, its cards and its notes'}</span></button></div>
  <div class="foot"><span></span><button class="solid" data-a="shut">Done</button></div>`);
  grow($('#qDesc'));
}
/* a topic and its stages */
function topicSheet(tp){
  const q=curQ();if(!q)return;
  if(!tp){draft={tpl:'board',name:($('#tName')||{}).value||''};openSheet('topic:new',`<form id="tNew"><h2>A new topic</h2>${field('Name',`<input id="tName" class="big" value="${esc(draft.name)}" maxlength="60" placeholder="e.g. Networking" autocomplete="off" autofocus>`)}${group('Stages to start with',`<div class="rows">${Object.keys(TPLS).map(k=>`<button type="button" data-a="tTpl" data-id="${k}" aria-pressed="${k===draft.tpl}"><b>${TPLS[k].name}</b><span>${k==='own'?'To do, Done. Add your own after':TPLS[k].sub}</span></button>`).join('')}</div>`)}<div class="foot"><span></span><button class="solid">Add topic</button></div></form>`,true);return;}
  const cs=colsOf(tp);
  openSheet('topic:'+tp.id,`<h2>${tp.loose?'Loose ends':'Topic'}</h2>${tp.loose?'':field('Name',`<input id="tName" class="big" value="${esc(tp.name)}" maxlength="60" autocomplete="off">`)+field('One line about it',`<input id="tDesc" value="${esc(tp.desc||'')}" autocomplete="off">`)}
  ${group('Stages',`<div class="stages">${cs.map((c,i)=>`<div><input data-stage="${i}" value="${esc(c.name)}" maxlength="40" aria-label="Stage name" autocomplete="off"><button class="chip" data-a="gDone" data-id="${i}" aria-pressed="${!!c.done}">Counts as done</button><button class="ib up" data-a="gUp" data-id="${i}" aria-label="Move ${esc(c.name)} earlier" ${i?'':'disabled'}>${ico('chev',20,'currentColor',2.4)}</button><button class="ib" data-a="gDel" data-id="${i}" aria-label="Remove ${esc(c.name)}" ${cs.length<2?'disabled':''}>${ico('x',20,'currentColor',2.4)}</button></div>`).join('')}<form id="gNew"><input placeholder="Add a stage" maxlength="40" enterkeyhint="done" autocomplete="off" aria-label="Add a stage"></form></div>`)}
  <div class="foot">${tp.loose?'<span></span>':`<button class="text" data-a="tDrop">${draft&&draft.sure===tp.id?'Tap again. Its cards move to Loose ends':'Remove this topic'}</button>`}<button class="solid" data-a="shut">Done</button></div>`);
}
const sheetTopic=()=>{const q=curQ();return q&&sheetId&&sheetId.startsWith('topic:')?topicOf(q,sheetId.slice(6)):null;};

/* menu, dates, finished, backups, conflict */
function menu(){
  const on=!!login&&syncState!=='out',row=(a,t,s)=>`<button data-a="${a}"><b>${t}</b><span>${s}</span></button>`;
  openSheet('menu',`<h2>Behind the wall</h2><div class="rows">${row('dates','What has a date','Cards and deadlines, soonest first')}${row('won','Finished campaigns','Banners that came down with honours')}${row(on?'syncNow':'signIn','Sync across devices','<i id="syncLine">'+esc(memOnly?'This browser is not saving. Check its storage settings':syncText())+'</i>')}${row('backups','Backups','Go back to an earlier copy')}${row('mute','Sir Reg speaks',S.settings.mute?'No. He only points':'Yes. Try to stop him')}<a href="classic/"><b>The old Realm</b><span>Your old to-dos, ideas, calendar and plans, as you left them</span></a>${on?row('signOut','Sign out',esc(login.email||'')):''}</div><p class="ver">The Realm ${VERSION}</p>`);
}
function datesSheet(){
  const td=today(),a=[];flying().forEach(q=>{if(q.due)a.push({d:q.due,t:q.title,s:'Deadline',q:q.id});});S.tasks.forEach(t=>{const q=t.q&&!t.done&&t.date&&questOf(t.q);if(q&&!q.done&&mine(q))a.push({d:t.date,t:t.title,s:q.title,c:t.id,q:q.id});});a.sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);
  const part=(h,l)=>l.length?`<h3>${h}</h3><div class="rows">${l.map(x=>`<button data-a="goDate" data-id="${x.c||''}" data-q="${x.q}"><b>${esc(x.t)}</b><span>${esc(x.d===td?'Today':x.d===addDays(td,1)?'Tomorrow':fmtDay(x.d))}, ${esc(x.s)}</span></button>`).join('')}</div>`:'';
  openSheet('dates',`<h2>What has a date</h2>${part('Waiting for a new day',a.filter(x=>x.d<td))}${part('This week',a.filter(x=>x.d>=td&&diffDays(x.d,td)<7))}${part('Later',a.filter(x=>diffDays(x.d,td)>=7))}${a.length?'':'<p class="none">Nothing has a date. The calendar and I are both relieved.</p>'}`);
}
function wonSheet(){const l=S.quests.filter(q=>q.done&&mine(q)).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));openSheet('won',`<h2>Finished campaigns</h2>${l.length?`<div class="rows won">${l.map(q=>`<button data-a="openWon" data-id="${q.id}" style="--c:${DYES[dyeOf(q)][0]}"><b>${esc(q.title)}</b><span>${q.doneAt?'Finished '+esc(fmtDay(ymd(new Date(q.doneAt)))):'Finished'}</span></button>`).join('')}</div>`:'<p class="none">None yet. I have kept a shelf clear.</p>'}`);}
let bks=null;
async function backupsSheet(sure){
  if(!bks){bks={loc:localBks(),cloud:null};const f=firstCopy();if(f)bks.loc.push(f);cloudBks().then(c=>{if(bks){bks.cloud=c;if(sheetId==='backups')backupsSheet();}});}
  const row=(b,k)=>{let n='';try{n=cnt(JSON.parse(b.json));}catch(e){n='Unreadable';}return `<button data-a="restore" data-id="${k}"><b>${sure===k?'Tap again to go back to this':esc(b.first?'Before the banner hall':fmtAt(b.at))}</b><span>${esc((b.first?'':cap(b.why||'')+'. ')+n)}</span></button>`;};
  openSheet('backups',`<h2>Backups</h2><p>Going back replaces what is here and in the cloud. The current version is saved first, so you can undo it from this same list.</p><h3>On this device</h3><div class="rows">${bks.loc.map((b,i)=>row(b,'l'+i)).join('')||'<p class="none">None yet.</p>'}</div><h3>In the cloud</h3><div class="rows">${bks.cloud?bks.cloud.map((b,i)=>row(b,'c'+i)).join('')||`<p class="none">${DB?'None yet.':'Sign in to see these.'}</p>`:'<p class="none">Fetching them.</p>'}</div><h3>Last resort</h3><div class="rows"><button data-a="rebuild"><b>Rebuild from history</b><span>Bring back cards from the activity log. Nothing here is removed</span></button></div>`);
}
async function doSignIn(){const m=await signIn();if(m)toast(m);else if(login){toast('Signed in. This device stays signed in.');if(sheetId==='menu')menu();}}
/* the sync engine reports here. Only being signed out, waiting or stuck shows on the hall: a dot on the menu button */
ui.sync=turned=>{
  const l=$('#syncLine');if(l)l.textContent=memOnly?'This browser is not saving. Check its storage settings':syncText();
  $('#tray>.ib').classList.toggle('dot',/out|wait|error/.test(syncState));
  if(turned&&/out|wait|ok/.test(syncState)&&!stack.length&&!typing()&&spoke!==syncState&&(spoke||syncState!=='ok')){spoke=syncState;usual();}
};
let spoke='',keyed=0;
addEventListener('input',()=>{keyed=Date.now();},true);
ui.busy=()=>dragging()||(typing()&&Date.now()-keyed<4000);

/* ---------- notes (same notes, categories and marks as before) ---------- */
function notesOf(q){if(!q.notes)q.notes=[];if(q.note!==undefined){if(String(q.note).trim())q.notes.push({id:uid(),title:'Notes',body:q.note,cat:'',pin:false,created:q.created||Date.now(),at:Date.now()});delete q.note;save();}return q.notes;}
const ncatsOf=q=>q.ncats=q.ncats||[];
function agoStr(ms){const m=Math.floor((Date.now()-ms)/6e4);if(m<1)return 'just now';if(m<60)return m+' min ago';const h=Math.floor(m/60);if(h<24)return h+' h ago';const d=Math.floor(h/24);if(d<7)return d===1?'yesterday':d+' days ago';return fmtDay(ymd(new Date(ms)));}
function noteTitle(n){if((n.title||'').trim())return n.title.trim();const l=(n.body||'').split('\n').map(s=>s.trim()).find(Boolean);return l?l.replace(/^[-*#\s]+|^\[[ xX>]\]\s*/g,'').slice(0,60)||'Untitled':'Untitled';}
function noteSnip(n){const ls=(n.body||'').split('\n').map(s=>s.trim()).filter(Boolean);return ((n.title||'').trim()?ls:ls.slice(1)).map(s=>s.replace(/^#{1,3}\s+/,'').replace(/^[-*]\s+/,'').replace(/^\[( |x|X|>)\]\s*/,'')).join('  ').slice(0,140);}
function linkCard(u){
  const href=u.startsWith('www.')?'https://'+u:u;let host='',path='';try{const x=new URL(href);host=x.hostname.replace(/^www\./,'');path=x.pathname;}catch(e){return linkify(u);}
  let seg='';try{seg=decodeURIComponent(path).split('/').filter(s=>s&&!/^\d+$/.test(s)&&!/^[0-9a-f-]{16,}$/i.test(s)&&!/^(view|jobs|in|p|watch|wiki|pub|company|www|index|home)$/i.test(s)).pop()||'';}catch(e){}
  seg=seg.replace(/\.[a-z0-9]{2,4}$/i,'').replace(/[-_+]+/g,' ').trim();return `<a class="lcard" href="${esc(href)}" target="_blank" rel="noopener"><b>${esc(cap(seg)||host)}</b><span>${esc(host)}</span></a>`;
}
function noteBody(n){
  const out=[];(n.body||'').split('\n').forEach((ln,i)=>{const t=ln.trim();let m;if(!t){out.push('<div class="sp"></div>');return;}
    if((m=t.match(/^(?:[-*]\s+)?\[( |x|X|>)\]\s*(.*)$/))){const st=m[1].toLowerCase();out.push(`<div class="nt ${st==='x'?'on':''}"><button class="box ${st==='x'?'on':''}" data-a="nTick" data-id="${i}" aria-pressed="${st==='x'}" aria-label="${esc(m[2])}">${ico('check',16,'currentColor',3)}</button><span>${linkify(m[2])}</span>${st===' '?`<button class="text" data-a="nBoard" data-id="${i}">To the board</button>`:st==='>'?'<small>on the board</small>':''}</div>`);}
    else if((m=t.match(/^#{1,3}\s+(.*)$/)))out.push(`<h3>${linkify(m[1])}</h3>`);else if((m=t.match(/^[-*]\s+(.*)$/)))out.push(`<p class="li">${linkify(m[1])}</p>`);else if(/^(https?:\/\/|www\.)\S+$/i.test(t))out.push(linkCard(t));else out.push(`<p>${linkify(ln)}</p>`);});
  return out.join('')||'<p class="none">Empty. Tap Edit to write.</p>';
}
function notesHTML(q){
  const cats=ncatsOf(q);return `<div class="nbar"><input id="nSearch" type="search" value="${esc(V.ns)}" placeholder="Search notes" autocomplete="off" aria-label="Search notes"><button class="solid" data-a="nNew">New note</button></div>${cats.length||notesOf(q).length?`<div class="chips">${chip('nFilter','',!V.nf,'All')}${cats.map(c=>chip('nFilter',c.id,V.nf===c.id,esc(c.name))).join('')}<button class="chip" data-a="nCats">${cats.length?'Edit categories':'Add a category'}</button></div>`:''}<div id="nList">${notesList(q)}</div>`;
}
function notesList(q){
  const s=V.ns.trim().toLowerCase(),cats=ncatsOf(q),ns=notesOf(q).filter(n=>(!V.nf||n.cat===V.nf)&&(!s||((n.title||'')+' '+(n.body||'')).toLowerCase().includes(s)));
  if(!ns.length)return `<p class="none">${notesOf(q).length?'Nothing matches.':'No notes yet. A fine place for links, names and half thoughts.'}</p>`;
  const sort=a=>a.sort((x,y)=>(y.pin?1:0)-(x.pin?1:0)||y.at-x.at),card=n=>`<button class="ncard" data-a="nOpen" data-id="${n.id}"><b>${esc(noteTitle(n))}</b>${noteSnip(n)?`<span>${esc(noteSnip(n))}</span>`:''}<small>${n.pin?'Pinned, ':''}${esc(agoStr(n.at))}</small></button>`;
  const gs=cats.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>[c.name,ns.filter(n=>n.cat===c.id)]),loose=ns.filter(n=>!cats.some(c=>c.id===n.cat));if(loose.length)gs.push([cats.length?'Everything else':'',loose]);
  return gs.filter(g=>g[1].length).map(([h,l])=>(h?`<h2>${esc(h)}</h2>`:'')+`<div class="ng">${sort(l).map(card).join('')}</div>`).join('');
}
function noteHTML(q){
  const n=notesOf(q).find(x=>x.id===V.note);if(!n)return notesHTML(q);const cats=ncatsOf(q);
  return `<article class="note"><div class="nbar"><small>${esc(cap(agoStr(n.at)))}</small><button class="text" data-a="nPin">${n.pin?'Unpin':'Pin'}</button><button class="text" data-a="nDrop">Delete</button><button class="solid" data-a="nEdit">${V.edit?'Done':'Edit'}</button></div>
  ${V.edit?`<input id="nT" class="big" value="${esc(n.title||'')}" placeholder="Title" autocomplete="off" aria-label="Title">`:`<h2>${esc(noteTitle(n))}</h2>`}${V.edit||n.cat?`<div class="chips">${V.edit?chip('nCat','',!n.cat,'No category')+cats.map(c=>chip('nCat',c.id,n.cat===c.id,esc(c.name))).join('')+'<button class="chip" data-a="nCats">Edit categories</button>':`<i class="tag">${esc((cats.find(c=>c.id===n.cat)||{}).name||'')}</i>`}</div>`:''}
  ${V.edit?`<textarea id="nB" placeholder="Write freely.&#10;- a bullet&#10;[ ] a tick box&#10;# a heading&#10;A link on its own line becomes a card" aria-label="Note">${esc(n.body||'')}</textarea>`:`<div class="nbody">${noteBody(n)}</div>`}</article>`;
}
const curNote=()=>{const q=curQ();return q&&notesOf(q).find(x=>x.id===V.note);};
function openNote(id,edit){V.note=id;V.edit=!!edit;drawBoard();board.scrollTop=0;layer(()=>{const q=curQ(),n=curNote();if(q&&n&&!(n.title||'').trim()&&!(n.body||'').trim()){q.notes=q.notes.filter(x=>x!==n);save();}V.note=null;V.edit=false;drawBoard();});if(edit){const i=$('#nT');i&&i.focus();}else{const b=$('[data-a=nEdit]',board);b&&b.focus({preventScroll:true});}}
const setLine=(n,i,f)=>{const l=(n.body||'').split('\n');l[i]=f(l[i]||'');n.body=l.join('\n');n.at=Date.now();};
function catsSheet(){const q=curQ();openSheet('ncats',`<h2>Note categories</h2><div class="stages">${ncatsOf(q).map((c,i)=>`<div><input data-ncat="${i}" value="${esc(c.name)}" maxlength="40" aria-label="Category" autocomplete="off"><button class="ib" data-a="ncDel" data-id="${i}" aria-label="Remove ${esc(c.name)}">${ico('x',20,'currentColor',2.4)}</button></div>`).join('')}<form id="ncNew"><input placeholder="Add a category" maxlength="40" enterkeyhint="done" autocomplete="off" aria-label="Add a category"></form></div><p>Removing a category keeps its notes.</p><div class="foot"><span></span><button class="solid" data-a="shut">Done</button></div>`);}

/* ---------- what every button does ---------- */
const go=(a,b)=>{const q=curQ();if(q)touch(q);save();a&&a();};
const A={
  back:()=>back(),shut:()=>back(),menu,
  tab:id=>{if(id===V.tab){A.editTopic();return;}V.tab=id;V.add=null;const m=remember.get('tab',{});m[V.q]=id;remember.set('tab',m);drawBoard();const b=$(`nav [data-id="${id}"]`,board);b&&b.focus({preventScroll:true});},
  tick,card:cardSheet,addIn:id=>{V.add=V.add===id?null:id;drawBoard();const i=$('.addf input',board);if(i){i.focus();i.scrollIntoView({block:'nearest'});}},unfold:id=>{V.fold[id]=1;drawBoard();},
  notes:()=>{V.notes=true;V.note=null;V.ns='';drawBoard();board.scrollTop=0;layer(()=>{V.notes=false;drawBoard();});$('.back',board).focus({preventScroll:true});},
  editQ:()=>{draft=null;editCampaign();},newTopic:()=>topicSheet(null),editTopic:()=>{draft=null;topicSheet(curT());},
  cStage:id=>{const t=sheetCard(),q=questOf(t.q),tp=tpOfTask(t,q),was=!!t.done;moveCard(t,q,tp,id);touch(q);save();if(t.done&&!was)logEv('done',t);cardSheet(t.id);},
  cTopic:id=>{const t=sheetCard(),q=questOf(t.q),tp=topicOf(q,id);if(!tp)return;toTopic(t,q,tp);touch(q);save();cardSheet(t.id);},
  cNoDate:()=>{const t=sheetCard();t.date='';t.time='';go(()=>cardSheet(t.id));},cDrop:id=>back(1,()=>dropCard(id)),
  sTick:i=>{const t=sheetCard();t.steps[i].done=!t.steps[i].done;go(()=>cardSheet(t.id));},sDel:i=>{const t=sheetCard();t.steps.splice(i,1);if(!t.steps.length)delete t.steps;go(()=>cardSheet(t.id));},lDel:i=>{const t=sheetCard();t.lab.splice(i,1);if(!t.lab.length)delete t.lab;go(()=>cardSheet(t.id));},
  dye:i=>{if(sheetId==='new'){readNew();draft.dye=+i;drawNew();}else{curQ().dye=+i;save();drawBoard();editCampaign();}},icon:k=>{if(sheetId==='new'){readNew();draft.icon=k;drawNew();}else{curQ().icon=k;save();editCampaign();}},
  qNoDue:()=>{curQ().due='';go(editCampaign);},
  qSleep:()=>{const q=curQ(),up=asleep(q);back(2,()=>rollCampaign(q.id,up));},
  qFinish:()=>{const id=curQ().id;back(2,()=>{const q=questOf(id);if(!q)return;q.done=true;q.doneAt=Date.now();save();Hall.letFall(q.id);speak(regLine('finished',{c:q.title}),[['Undo',()=>{const q=questOf(id);if(!q)return;q.done=false;delete q.doneAt;touch(q);save();Hall.hung(q.id);usual();},'line']],14000);});},
  qReopen:()=>{const q=curQ();q.done=false;delete q.doneAt;touch(q);save();back(stack.length,()=>{Hall.hung(q.id);said('hung',{c:q.title});});},
  qDrop:()=>{const q=curQ();if(!draft||draft.sure!==q.id){draft={sure:q.id};editCampaign();return;}localBk('before deleting '+q.title);const i=S.quests.indexOf(q),cards=S.tasks.filter(t=>t.q===q.id);S.quests.splice(i,1);S.tasks=S.tasks.filter(t=>t.q!==q.id);save();back(stack.length,()=>{Hall.sync(true);usual();toast(q.title+' is gone.',()=>{S.quests.splice(i,0,q);S.tasks.push(...cards);touch(q);save();Hall.sync(true);usual();});});},
  tTpl:k=>{draft.tpl=k;sheet.querySelectorAll('[data-a=tTpl]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===k));},
  gDone:i=>{const q=curQ(),tp=sheetTopic(),c=colsOf(tp)[i];if(c.done)delete c.done;else c.done=true;stageRules(q,tp);go(()=>topicSheet(tp));},
  gUp:i=>{const tp=sheetTopic(),c=colsOf(tp);i=+i;[c[i-1],c[i]]=[c[i],c[i-1]];go(()=>topicSheet(tp));},
  gDel:i=>{const q=curQ(),tp=sheetTopic(),c=colsOf(tp),its=tpTasks(q,tp).filter(t=>colOfTask(t,q)===c[i].id);if(c.length<2)return;const [g]=c.splice(i,1),to=(its.length&&g.done?c.find(x=>x.done)||c[c.length-1]:null)||c.find(x=>!x.done)||c[0];its.forEach(t=>{t.col=to.id;t.ord=endOrd(q,to.id,t,tp);});stageRules(q,tp);go(()=>topicSheet(tp));if(its.length)toast('Its cards moved to '+to.name+'.');},
  tDrop:()=>{const q=curQ(),tp=sheetTopic();if(!draft||draft.sure!==tp.id){draft={sure:tp.id};topicSheet(tp);return;}const lo=looseOf(q);tpTasks(q,tp).forEach(t=>toTopic(t,q,lo));q.topics=q.topics.filter(x=>x!==tp);V.tab=lo.id;touch(q);save();back();},
  dates:datesSheet,won:wonSheet,backups:()=>{bks=null;backupsSheet();},
  goDate:(id,b)=>{const qid=b.dataset.q;back(stack.length,()=>{const t=id&&taskOf(id);if(t)goCard(t);else openCampaign(qid);});},openWon:id=>back(stack.length,()=>openCampaign(id)),
  signIn:doSignIn,signOut:()=>{if(!draft||draft.sure!=='out'){draft={sure:'out'};toast('Tap Sign out again to stop syncing on this device.');return;}draft=null;signOut();menu();},syncNow:async()=>{await syncNow();toast(syncText()+'.');},
  mute:()=>{S.settings.mute=!S.settings.mute;save();menu();usual();},
  restore:async(k)=>{const b=(k[0]==='l'?bks.loc:bks.cloud)[+k.slice(1)];if(!b)return;if(bks.sure!==k){bks.sure=k;backupsSheet(k);return;}try{await restoreBk(b);bks=null;back(stack.length,()=>{Hall.sync(true);usual();toast('Restored.');});}catch(e){toast('That copy could not be read. Nothing was changed.');}},
  rebuild:async()=>{if(!DB){toast('Sign in to sync first.');return;}toast('Reading the log.');try{const all=await DB.collection('log').get(),ev=[];all.forEach(d=>ev.push(d.data()));const have=S.tasks.filter(t=>!t.s),fresh=replayLog(ev).filter(t=>t.board&&!t.done&&!have.some(x=>x.title===t.title));if(!fresh.length){toast('Nothing is missing. The log and the hall agree.');return;}rebuildFrom(fresh);back(stack.length,()=>{Hall.sync(true);usual();toast('Cards are back, in a campaign called Recovered.');});}catch(e){toast('The log could not be read. Check that you are online.');}},
  nNew:()=>{const q=curQ(),n={id:uid(),title:'',body:'',cat:V.nf||'',pin:false,created:Date.now(),at:Date.now()};notesOf(q).push(n);save();openNote(n.id,true);},nOpen:id=>openNote(id),
  nEdit:()=>{const n=curNote();if(V.edit){n.title=(n.title||'').trim();n.body=(n.body||'').replace(/\s+$/,'');touch(curQ());save();}V.edit=!V.edit;drawBoard();const i=$('#nB');if(i){grow(i);i.focus();}},
  nPin:()=>{const n=curNote();n.pin=!n.pin;save();drawBoard();},nDrop:()=>{const q=curQ(),n=curNote();q.notes=q.notes.filter(x=>x!==n);save();back(1,()=>toast('Note deleted.',()=>{const w=questOf(q.id);if(!w)return;notesOf(w).push(n);save();if(V.q)drawBoard();}));},
  nFilter:id=>{V.nf=id;drawBoard();},nCat:id=>{curNote().cat=id;save();const b=$('#nB'),v=b&&b.selectionStart;drawBoard();if($('#nB')){grow($('#nB'));if(v!=null)$('#nB').setSelectionRange(v,v);}},nCats:catsSheet,
  ncDel:i=>{const q=curQ(),[c]=ncatsOf(q).splice(i,1);notesOf(q).forEach(n=>{if(n.cat===c.id)n.cat='';});if(V.nf===c.id)V.nf='';save();catsSheet();},
  nTick:i=>{const n=curNote();setLine(n,+i,l=>l.replace(/\[( |x|X)\]/,(m,c)=>c===' '?'[x]':'[ ]'));save();drawBoard();},
  nBoard:i=>{const q=curQ(),n=curNote(),old=n.body,m=(n.body.split('\n')[i]||'').trim().match(/^(?:[-*]\s+)?\[ \]\s*(.*)$/);if(!m||!m[1].trim())return;const t=newCard(q,looseOf(q),m[1].trim());setLine(n,+i,l=>l.replace('[ ]','[>]'));touch(q);save();logEv('added',t,{viaNote:true});drawBoard();toast('Sent to Loose ends.',()=>{S.tasks=S.tasks.filter(x=>x.id!==t.id);const w=questOf(q.id),m=w&&notesOf(w).find(x=>x.id===n.id);if(m)m.body=old;save();if(V.q)drawBoard();});}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;if(Date.now()<hush&&b.closest('.card,nav')){e.preventDefault();return;}const f=A[b.dataset.a];if(f)f(b.dataset.id,b);});
function readNew(){draft.title=$('#nTitle').value;draft.topics=$('#nTopics').value;draft.desc=$('#nDesc').value;draft.due=$('#nDue').value;}
document.addEventListener('submit',e=>{
  const f=e.target;if(f.id==='log')return;e.preventDefault();const i=$('input',f),v=i?i.value.trim():'';
  if(f.classList.contains('addf')){addCard(f.dataset.col,i.value);return;}
  if(f.id==='qNew'){readNew();if(!draft.title.trim()){$('#nTitle').focus();toast('It needs a name first.');return;}
    const d=draft,q=newQuest(cap(d.title.trim()),{icon:d.icon,dye:d.dye,due:d.due||''});if(d.desc.trim())q.desc=d.desc.trim();d.topics.split(',').map(x=>x.trim()).filter(Boolean).slice(0,12).forEach(n=>q.topics.push({id:'t'+uid(),qid:q.id,name:cap(n),desc:'',tpl:'board',cols:mkCols('board')}));q.touched=Date.now();draft=null;save();back(stack.length,()=>{Hall.hung(q.id);said('hung',{c:q.title},9000);});return;}
  if(f.id==='tNew'){const q=curQ();if(!v){i.focus();return;}const t={id:'t'+uid(),qid:q.id,name:cap(v),desc:'',tpl:draft.tpl,cols:mkCols(draft.tpl)};q.topics.push(t);V.tab=t.id;const own=draft.tpl==='own';draft=null;touch(q);save();if(own){drawBoard();topicSheet(t);}else back();return;}
  if(!v)return;
  if(f.id==='gNew'){const tp=sheetTopic(),c=colsOf(tp),d=c.findIndex(x=>x.done);c.splice(d<0?c.length:d,0,{id:'c'+uid(),name:cap(v)});go(()=>{topicSheet(tp);$('#gNew input').focus();});}
  else if(f.id==='sNew'){const t=sheetCard();(t.steps=t.steps||[]).push({id:uid(),t:cap(v),done:false});go(()=>{cardSheet(t.id);$('#sNew input').focus();});}
  else if(f.id==='lNew'){const t=sheetCard();t.lab=t.lab||[];if(!t.lab.some(x=>x.toLowerCase()===v.toLowerCase()))t.lab.push(v);go(()=>{cardSheet(t.id);$('#lNew input').focus();});}
  else if(f.id==='ncNew'){const q=curQ();if(!ncatsOf(q).some(c=>c.name.toLowerCase()===v.toLowerCase()))q.ncats.push({id:uid(),name:cap(v)});save();catsSheet();$('#ncNew input').focus();}
});
/* everything typed is saved as it is typed */
document.addEventListener('input',e=>{
  const i=e.target,v=i.value,t=sheetCard(),q=curQ(),d=i.dataset;
  if(t){if(i.id==='cTitle'){if(v.trim())t.title=v.replace(/\n/g,' ');grow(i);}else if(i.id==='cDesc'){if(v.trim())t.desc=v;else delete t.desc;}else if(i.id==='cNote'){if(v.trim())t.note=v;else delete t.note;grow(i);$('#cLinks').innerHTML=linksIn(v);}else if(d.step!==undefined){if(v.trim())t.steps[d.step].t=v;}else return;touch(questOf(t.q));save();return;}
  if(!q)return;const tp=sheetTopic();
  if(i.id==='qTitle'){if(v.trim())q.title=v;}else if(i.id==='qDesc'){if(v.trim())q.desc=v;else delete q.desc;grow(i);}
  else if(tp&&i.id==='tName'){if(v.trim())tp.name=v;}else if(tp&&i.id==='tDesc')tp.desc=v;else if(tp&&d.stage!==undefined){if(v.trim())colsOf(tp)[d.stage].name=v;}
  else if(d.ncat!==undefined){if(v.trim())ncatsOf(q)[d.ncat].name=v;}
  else if(i.id==='nSearch'){V.ns=v;$('#nList').innerHTML=notesList(q);return;}
  else if(i.id==='nT'||i.id==='nB'){const n=curNote();if(!n)return;if(i.id==='nT')n.title=v;else{n.body=v;grow(i);}n.at=Date.now();}
  else return;save();
});
document.addEventListener('change',e=>{const i=e.target,t=sheetCard(),q=curQ();if(i.id==='cDate'&&t){t.date=i.value||'';if(!t.date)t.time='';touch(questOf(t.q));save();cardSheet(t.id);}else if(i.id==='qDue'&&q){q.due=i.value||'';touch(q);save();editCampaign();}});
addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(kd&&kd.on){dragEnd(false);return;}if(pd&&pd.on){penEnd(false);return;}if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.addf')){V.add=null;drawBoard();return;}if(typing()&&!sheetId&&!stack.length){document.activeElement.blur();return;}back();return;}
  if(e.key==='Enter'&&e.target.id==='cTitle'){e.preventDefault();e.target.blur();}
  if(typing()||e.metaKey||e.ctrlKey||e.altKey)return;if(e.key.toLowerCase()==='n'&&!stack.length){e.preventDefault();$('#jot').focus();}
});

/* ---------- when data arrives from another device ---------- */
let later=false;
ui.changed=()=>{
  /* a note being written takes in lines that arrived from the other device */
  const a=document.activeElement,fresh=a&&(a.id==='nB'?(curNote()||{}).body:a.id==='cNote'&&sheetCard()?sheetCard().note:undefined);if(fresh!==undefined&&fresh!==a.value){const p=a.selectionStart;a.value=fresh;a.setSelectionRange(p,p);}
  if(typing()||dragging()){later=true;return;}later=false;
  if(V.q&&!curQ()){back(stack.length,()=>{Hall.sync(true);usual();});return;}
  if(V.q){const n=V.note&&!curNote();if(n)V.note=null;if(!sheetId)drawBoard();}else{Hall.sync();if(!sheetId)usual();}
};
document.addEventListener('focusout',()=>{if(later)setTimeout(()=>{if(!typing())ui.changed();},50);});
usual();
startSync();
