const cacheName = 'dobivka-' + self.registration.scope + '-v23';
const files = ['./','index.html','app.js','brands.json','banners/dinev-4u-2026.webp','banners/dobra-voda-island-2026.webp','banners/maggi-germanija-2026.webp','banners/master-dobivka-2026.webp','banners/milka-xmas-2026.webp','banners/tikves-2026.webp','style.css','campaigns.json','discoveries.json','manifest.webmanifest','icon-192.png','icon-512.png'];
files.push('support-sq.html','terms-sq.html','privacy-sq.html','welcome.mjs','ui.mjs','runtime.mjs','profile.mjs','backup.mjs','scan.mjs','wallet.mjs','connect.mjs','personal.mjs','language.mjs','planner.mjs','search.mjs','preferences.js','privacy.html','support.html','terms.html','logos.json','bootstrap-nav.css','lottery.css','lottery.js','draws.json',
  ...[39,37,25,38,9,24,31,33,30,22].flatMap(id => ['tickets/'+id+'.webp','backs/'+id+'.webp']));
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files))));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !files.some(path => new URL(path,self.registration.scope).href === event.request.url.split('#')[0])) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(event.request);
      if (response.status >= 500) throw Error();
      if (!response.ok) return response;
      await cache.put(event.request,response.clone());
      return response;
    } catch { return await cache.match(event.request) || Response.error(); }
  })());
});
self.addEventListener('push',event=>{
 const g=event.data?.json();
 if(g?.id)event.waitUntil(self.registration.showNotification('Добивка',{body:g.title,tag:g.id,data:g.id,icon:'icon-192.png'}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow(self.registration.scope+'#game/'+encodeURIComponent(event.notification.data)));
});

self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>
 Promise.all(keys.filter(k=>k.startsWith('dobivka-'+self.registration.scope+'-v')&&k!==cacheName).map(k=>caches.delete(k)))
)));
