// Never cache API responses or RSC payloads. Cache shell dependencies on install.
const CACHE="nura-shell-v3";
self.addEventListener("install",event=>{
 self.skipWaiting();
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE),response=await fetch("/");
  if(!response.ok)return;
  await cache.put("/",response.clone());
  const html=await response.text();
  const assets=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]).filter(p=>p.startsWith("/_next/static/"));
  await cache.addAll([...new Set([...assets,"/icon.svg","/manifest.webmanifest"])]);
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("nura-shell-")&&key!==CACHE)await caches.delete(key);await self.clients.claim();})());
});
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||url.origin!==self.location.origin)return;
 const navigation=event.request.mode==="navigate"&&url.pathname==="/";
 const asset=url.pathname.startsWith("/_next/static/")||["/icon.svg","/manifest.webmanifest"].includes(url.pathname);
 if(!navigation&&!asset)return;
 const key=navigation?"/":event.request;
 event.respondWith(fetch(event.request).then(response=>{
  if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(key,copy)));}
  return response;
 }).catch(async()=>await caches.match(key)||new Response("Offline",{status:503})));
});
