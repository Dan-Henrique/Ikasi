"use strict";
window.Ikasi = window.Ikasi || {};
(function(){
  const THEME_KEY = "ikasi_theme";
  function toast(message){
    let el = document.getElementById("toast");
    if(!el){
      el = document.createElement("div");
      el.id = "toast"; el.className = "toast"; el.setAttribute("role","status"); el.setAttribute("aria-live","polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(()=>el.classList.remove("show"), 3200);
  }
  Ikasi.toast = toast;
  Ikasi.loadJSON = function(key, fallback){
    try{ const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
    catch(e){ return fallback; }
  };
  Ikasi.saveJSON = function(key, value){
    try{
      localStorage.setItem(key, JSON.stringify(value));
      document.dispatchEvent(new CustomEvent("ikasi:local-data-changed", {detail:{key}}));
      return true;
    }
    catch(e){ return false; }
  };
  function syncTheme(){
    const dark = document.documentElement.dataset.theme !== "light";
    document.querySelectorAll("[data-theme-toggle]").forEach(btn=>{
      btn.textContent = dark ? "☀️ Tema claro" : "🌙 Tema escuro";
      btn.setAttribute("aria-label", dark ? "Usar tema claro" : "Usar tema escuro");
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if(meta) meta.setAttribute("content", dark ? "#0d1915" : "#f3f6f1");
  }
  document.querySelectorAll("[data-theme-toggle]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try{ localStorage.setItem(THEME_KEY,next); }catch(e){}
      document.dispatchEvent(new CustomEvent("ikasi:local-data-changed", {detail:{key:THEME_KEY}}));
      syncTheme();
    });
  });
  syncTheme();

  document.querySelectorAll("[data-share]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const data = {title:document.title, text:"Estude inglês, espanhol e coreano com flashcards práticos no Ikasi.", url:location.href.split("#")[0]};
      try{
        if(navigator.share){ await navigator.share(data); }
        else if(navigator.clipboard){ await navigator.clipboard.writeText(data.url); toast("Link copiado. É só colar onde quiser compartilhar."); }
        else toast(data.url);
      }catch(e){ if(e && e.name !== "AbortError") toast("Não consegui compartilhar agora."); }
    });
  });

  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", event=>{
    event.preventDefault(); installPrompt = event;
    document.querySelectorAll("[data-install]").forEach(btn=>btn.classList.remove("hidden"));
  });
  document.querySelectorAll("[data-install]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      if(!installPrompt){ toast("Use o menu do navegador e escolha “Adicionar à tela inicial”."); return; }
      installPrompt.prompt();
      try{ await installPrompt.userChoice; }catch(e){}
      installPrompt = null;
      document.querySelectorAll("[data-install]").forEach(x=>x.classList.add("hidden"));
    });
  });

  if("serviceWorker" in navigator && location.protocol.startsWith("http")){
    window.addEventListener("load",()=>{
      navigator.serviceWorker.register("./sw.js").then(registration=>{
        registration.update().catch(()=>{});
        registration.addEventListener("updatefound",()=>{
          const worker = registration.installing;
          if(!worker) return;
          worker.addEventListener("statechange",()=>{
            if(worker.state === "installed" && navigator.serviceWorker.controller){
              toast("Nova versão do Ikasi disponível. Recarregue a página para atualizar.");
            }
          });
        });
      }).catch(()=>{});
    });
  }
})();
