const V='realm-hall-550';
const SHELL=['./','./index.html','./manifest.webmanifest','./firebase-config.js','./icon-192.png','./app/style.css','./app/data.js','./app/sync.js','./app/lines.js','./app/hall.js','./app/app.js',
'./app/fonts/grenze-gotisch-latin-wght-normal.woff2','./app/fonts/grenze-latin-500-normal.woff2','./app/fonts/grenze-latin-500-italic.woff2','./app/fonts/grenze-latin-600-normal.woff2'].concat([1,2,3,4,5,6,7,8,9,10].map(i=>'./app/reg/'+i+'.webp'));
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
/* only ever clears this app's own old caches: other apps live on the same address */
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('realm-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  const here=u.origin===location.origin,sdk=u.hostname==='www.gstatic.com';if((!here&&!sdk)||u.pathname.includes('/classic/'))return;
  const keep=res=>{if(res&&(res.ok||res.type==='opaque')){const c=res.clone();e.waitUntil(caches.open(V).then(x=>x.put(r,c)));}return res;};
  if(sdk||/\.(webp|woff2|png)$/.test(u.pathname)){e.respondWith(caches.match(r).then(h=>h||fetch(r).then(keep)));return;}
  e.respondWith(fetch(r,{cache:'no-cache'}).then(keep).catch(()=>caches.match(r,{ignoreSearch:true}).then(h=>h||(r.mode==='navigate'?caches.match('./index.html'):Response.error()))));
});
