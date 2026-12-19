'use strict';
const scope=self.registration.scope,cacheName='voyage-doc:'+scope;
async function fresh(){
 const response=await fetch(scope,{cache:'no-cache',redirect:'error',referrerPolicy:'no-referrer'});
 if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw Error();
 const text=await response.clone().text();
 if(!text.trim().endsWith('</html>')||!text.includes('id="gate"'))throw Error();
 try{await (await caches.open(cacheName)).put(scope,response.clone())}catch{}
 return response
}
self.addEventListener('install',e=>e.waitUntil(fresh().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.mode!=='navigate'||r.url.split('#')[0]!==scope)return;
 const cached=caches.match(scope,{cacheName}).catch(()=>null),update=fresh();
 e.waitUntil(update.then(()=>{},()=>{}));
 e.respondWith(cached.then(hit=>hit?Promise.race([update.catch(()=>hit),new Promise(ok=>setTimeout(()=>ok(hit),800))]):update))
})
