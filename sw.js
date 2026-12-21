'use strict';
const scope=self.registration.scope,cacheName='voyage-doc:'+scope;
// A cached document must not be replaced by an update that cannot boot
// offline. Package URLs are content-addressed by the existing web packer.
function program(text){
 const match=text.match(/const sources=(\{"page":"p-[a-f0-9]{24}\.bin","pageZip":"p-[a-f0-9]{24}\.bin"\});/);
 if(!match)return null;
 const files=JSON.parse(match[1]);
 return new URL(typeof DecompressionStream==='function'?files.pageZip:files.page,scope).href
}
async function stageProgram(text){
 const url=program(text);
 if(!url)throw Error('Invalid program manifest');
 const assets=await caches.open('voyage-art:'+scope);
 const cached=await assets.match(url);
 const response=cached||await fetch(url,{cache:'reload',redirect:'error',referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error('New program unavailable');
 const bytes=await response.arrayBuffer();
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 const id=Array.from(hash.subarray(0,12),v=>v.toString(16).padStart(2,'0')).join('');
 if(!url.endsWith('/p-'+id+'.bin')){
  if(cached)await assets.delete(url);
  throw Error('Incomplete program')
 }
 if(!cached)await assets.put(url,new Response(bytes))
}
async function fresh(hit){
 // Take a private copy before the 800 ms fallback hands the response to the browser.
 const previous=hit?.clone();
 const response=await fetch(scope,{cache:'no-cache',redirect:'error',referrerPolicy:'no-referrer'});
 if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw Error();
 const text=await response.clone().text();
 if(!text.trim().endsWith('</html>')||!text.includes('id="gate"'))throw Error();
 // Reuse the loader's cache. Normal visits do not redownload the program.
 if(previous&&program(text)!==program(await previous.text()))await stageProgram(text);
 try{await (await caches.open(cacheName)).put(scope,response.clone())}catch{}
 return response
}
const cachedDocument=()=>caches.match(scope,{cacheName}).catch(()=>null);
self.addEventListener('install',e=>e.waitUntil(cachedDocument().then(fresh).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.mode!=='navigate'||r.url.split('#')[0]!==scope)return;
 const cached=cachedDocument(),update=cached.then(fresh);
 e.waitUntil(update.then(()=>{},()=>{}));
 e.respondWith(cached.then(hit=>hit?Promise.race([update.catch(()=>hit),new Promise(ok=>setTimeout(()=>ok(hit),800))]):update))
})
