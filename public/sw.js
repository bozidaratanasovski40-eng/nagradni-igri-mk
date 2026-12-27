const cacheName = 'dobivka-' + self.registration.scope + '-v2';
const files = ['./','index.html','app.js','style.css','campaigns.json','discoveries.json','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files))));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !files.some(path => new URL(path,self.registration.scope).href === event.request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(event.request);
      if (!response.ok) throw Error();
      await cache.put(event.request,response.clone());
      return response;
    } catch { return await cache.match(event.request) || Response.error(); }
  })());
});
