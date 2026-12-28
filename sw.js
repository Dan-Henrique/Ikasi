"use strict";
const CACHE = "ikasi-v4-sem-emojis-2026-12-27";
const CORE = [
  "./", "./index.html", "./ingles.html", "./espanhol.html", "./coreano.html",
  "./assets/ikasi.css", "./assets/ikasi-logo.svg", "./assets/common.js", "./assets/home.js", "./assets/language.js",
  "./data/cards-en.json", "./data/cards-es.json", "./data/cards-ko.json",
  "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./og-image.png"
];
self.addEventListener("install", event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate", event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});
self.addEventListener("fetch", event=>{
  const request = event.request;
  if(request.method !== "GET") return;
  const url = new URL(request.url);
  if(url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(request).then(cached=>{
      const network = fetch(request).then(response=>{
        if(response && response.ok){
          const copy = response.clone();
          caches.open(CACHE).then(cache=>cache.put(request, copy));
        }
        return response;
      }).catch(()=>cached);
      return cached || network;
    })
  );
});
