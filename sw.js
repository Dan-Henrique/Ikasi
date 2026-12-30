"use strict";
const CACHE = "ikasi-v16-botoes-avaliacao-2026-12-30";
const CORE = [
  "./", "./index.html", "./ingles.html", "./espanhol.html", "./coreano.html", "./privacidade.html", "./novidades.html", "./exemplos.html", "./exemplos-ingles.html", "./exemplos-espanhol.html", "./exemplos-coreano.html",
  "./assets/ikasi.css?v=botoes-avaliacao-20261230", "./assets/ikasi-logo.svg", "./assets/common.js?v=botoes-avaliacao-20261230", "./assets/firebase-config.js?v=botoes-avaliacao-20261230",
  "./assets/account.js?v=botoes-avaliacao-20261230", "./assets/home.js?v=botoes-avaliacao-20261230", "./assets/language.js?v=botoes-avaliacao-20261230",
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
  const firebaseSdk = url.origin === "https://www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
  if(url.origin !== self.location.origin && !firebaseSdk) return;
  const networkFirst = request.mode === "navigate" || ["document", "script", "style", "worker"].includes(request.destination) || url.pathname.endsWith(".json") || url.pathname.endsWith(".webmanifest");
  event.respondWith(
    caches.match(request).then(cached=>{
      const network = fetch(request).then(response=>{
        if(response && (response.ok || response.type === "opaque")){
          const copy = response.clone();
          caches.open(CACHE).then(cache=>cache.put(request, copy));
        }
        return response;
      }).catch(()=>cached);
      return networkFirst ? network : (cached || network);
    })
  );
});
