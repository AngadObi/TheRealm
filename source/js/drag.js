/* ---------- Today: hold and drag a task to another section, or to a new place in its section ---------- */
let tdg=null;
function tdScroller(el){let n=el;while(n&&n!==document.body){const o=getComputedStyle(n).overflowY;if((o==='auto'||o==='scroll')&&n.scrollHeight>n.clientHeight)return n;n=n.parentElement;}return document.querySelector('.scroll');}
function tdLift(){
  if(!tdg||tdg.on)return;tdg.on=true;sw=null;
  const row=tdg.rw.querySelector('.row')||tdg.rw;row.style.transform='';
  const r=row.getBoundingClientRect(),g=row.cloneNode(true);g.classList.add('kghost');g.style.width=r.width+'px';g.style.left=r.left+'px';g.style.top=r.top+'px';
  document.body.appendChild(g);tdg.ghost=g;tdg.cx=tdg.x;tdg.cy=tdg.y;
  tdg.rw.classList.add('ph');tdg.sc=tdScroller(tdg.rw);
  if(navigator.vibrate)try{navigator.vibrate(12);}catch(x){}
  tdg.loop=setInterval(tdTick,16);
}
function tdTick(){
  if(!tdg||!tdg.on)return;
  const sc=tdg.sc;if(sc){const r=sc.getBoundingClientRect();if(tdg.cy<r.top+70)sc.scrollTop-=12;else if(tdg.cy>r.bottom-70)sc.scrollTop+=12;}
  tdPlace();
}
function tdPlace(){
  if(!tdg||!tdg.on)return;
  tdg.ghost.style.transform='translate('+(tdg.cx-tdg.x)+'px,'+(tdg.cy-tdg.y)+'px)';
  tdg.ghost.style.visibility='hidden';const at=document.elementFromPoint(tdg.cx,tdg.cy);tdg.ghost.style.visibility='';
  const sec=at&&at.closest&&at.closest('section.cat[data-sec]');if(!sec)return;
  document.querySelectorAll('section.cat.hot').forEach(c=>{if(c!==sec)c.classList.remove('hot');});sec.classList.add('hot');
  const rows=[...sec.querySelectorAll('.rw:not(.ph)')];
  let before=null;for(const c of rows){const r=c.getBoundingClientRect();if(tdg.cy<r.top+r.height/2){before=c;break;}}
  if(before){if(tdg.rw.nextSibling!==before||tdg.rw.parentNode!==sec)sec.insertBefore(tdg.rw,before);}
  else if(sec.lastElementChild!==tdg.rw)sec.appendChild(tdg.rw);
}
function tdEnd(drop){
  if(!tdg)return;const d=tdg;tdg=null;clearTimeout(d.t);if(!d.on)return;
  clearInterval(d.loop);d.ghost.remove();d.rw.classList.remove('ph');document.querySelectorAll('section.cat.hot').forEach(c=>c.classList.remove('hot'));
  suppress=Date.now()+400;
  const sec=d.rw.closest('section.cat[data-sec]'),t=S.tasks.find(x=>x.id===d.id);
  if(!drop||!sec||!t){render();return;}
  const k=sec.dataset.sec,was={pri:t.pri,date:t.date,start:t.start,end:t.end,dayDone:t.dayDone,tord:t.tord},oldK=priOf(t);
  const ordWas=[];
  [...sec.querySelectorAll('.rw')].forEach((c,i)=>{const x=S.tasks.find(y=>y.id===c.dataset.id);if(x){ordWas.push([x,x.tord]);x.tord=i*10;}});
  let msg=null;
  if(k!==oldK){
    t.pri=k;
    if(k==='o'){t.date='';t.start=today();t.end=addDays(today(),7);t.dayDone=null;msg='Now ongoing for a week. Tap it to set the dates.';}
    else{if(oldK==='o'){t.date=today();delete t.start;delete t.end;delete t.dayDone;}msg='Moved to '+(PRIS.find(p=>p[0]===k)||[0,''])[1]+'.';}
  }
  save();
  const undo=()=>{ordWas.forEach(([x,o])=>{if(o===undefined)delete x.tord;else x.tord=o;});['pri','date','start','end','dayDone'].forEach(f=>{if(was[f]===undefined)delete t[f];else t[f]=was[f];});save();render();};
  render();
  if(msg)toast({face:5,text:msg},undo);
}
document.addEventListener('pointerdown',e=>{
  if(U.view!=='list'||U.sheet||U.menu||U.council||U.camp||U.pg)return;
  const rw=e.target.closest('.rw');if(!rw||e.target.closest('.cb,button'))return;
  if(!rw.closest('section.cat[data-sec]'))return;
  tdg={rw,id:rw.dataset.id,x:e.clientX,y:e.clientY,pid:e.pointerId,on:false,mouse:e.pointerType==='mouse'};
  if(!tdg.mouse)tdg.t=setTimeout(tdLift,260);
});
document.addEventListener('pointermove',e=>{
  if(!tdg||e.pointerId!==tdg.pid)return;
  if(!tdg.on){
    const dx=e.clientX-tdg.x,dy=e.clientY-tdg.y;
    if(tdg.mouse){if(Math.abs(dy)>6&&Math.abs(dy)>Math.abs(dx))tdLift();else return;}
    else{if(Math.abs(dx)>9||Math.abs(dy)>9){clearTimeout(tdg.t);tdg=null;}return;}
  }
  tdg.cx=e.clientX;tdg.cy=e.clientY;tdPlace();
});
document.addEventListener('pointerup',e=>{if(tdg&&e.pointerId===tdg.pid){if(tdg.on)tdEnd(true);else{clearTimeout(tdg.t);tdg=null;}}});
document.addEventListener('pointercancel',e=>{if(tdg&&e.pointerId===tdg.pid){if(tdg.on)tdEnd(false);else{clearTimeout(tdg.t);tdg=null;}}});
document.addEventListener('touchmove',e=>{if(tdg&&tdg.on)e.preventDefault();},{passive:false});
document.addEventListener('contextmenu',e=>{if(tdg&&tdg.on)e.preventDefault();});
