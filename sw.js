// The release suffix prevents old installed PWAs combining an old module with new HTML.
const VERSION='20261226-2b';
const CACHE='gestao-restaurante-cadastro-'+VERSION+'-cadastros-semiautomaticos-1';
const FILES=['./css/app.css','./css/temas.css','./js/app.js','./js/auth.js','./js/cloud.js','./js/importar.js','./js/config.js','./js/theme.js','./js/money.js','./js/progresso.js','./js/perfil-operacional.js','./js/vinculos-cadastro.js','./js/fechamento.js','./js/fechamento-cloud.js','./js/fechamento-ui.js','./js/comprovantes.js','./js/rotina.js','./js/rotina-ui.js','./js/rotina-cloud.js','./js/rotina-importar.js','./manifest.webmanifest'];
const STATIC=['./index.html',...FILES.map(p=>p+'?v='+VERSION),'./icons/icon-192.png','./icons/icon-512.png'];
const url=p=>new URL(p,self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await c.addAll(STATIC.map(p=>new Request(url(p),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('gestao-restaurante')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(e.request.mode==='navigate'){
  e.respondWith(fetch(e.request,{cache:'no-store'}).catch(()=>caches.open(CACHE).then(c=>c.match(url('./index.html')))));
 }else if(STATIC.some(p=>url(p)===u.href)){
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request).then(r=>r||fetch(e.request,{cache:'reload'}))));
 }
});
