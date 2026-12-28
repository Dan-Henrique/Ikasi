"use strict";
(function(){
  const LANGS = {en:{name:"Inglês",page:"ingles.html"},es:{name:"Espanhol",page:"espanhol.html"},ko:{name:"Coreano",page:"coreano.html"}};
  const prefs = Ikasi.loadJSON("ikasi_prefs_v1", {});
  const progress = Ikasi.loadJSON("ikasi_progress_v2", {});
  const oldProgress = Ikasi.loadJSON("flashcards_progress_v1", {});
  const favorites = Ikasi.loadJSON("ikasi_favorites_v1", []);
  const now = Date.now();
  function langOfId(id){
    if(id.startsWith("pessoal-")) return id.split("-")[1];
    return id.split("-")[0];
  }
  function stats(lang){
    let known=0, review=0, due=0, studied=0;
    for(const [id,value] of Object.entries(progress)){
      if(langOfId(id)!==lang) continue;
      studied++;
      if(value && value.status==="known") known++;
      if(value && value.status==="review") review++;
      if(value && value.due && value.due<=now) due++;
    }
    if(!studied){
      for(const [id,value] of Object.entries(oldProgress)){
        if(langOfId(id)!==lang) continue;
        studied++; if(value==="known") known++; if(value==="review"){review++;due++;}
      }
    }
    const fav = favorites.filter(id=>langOfId(id)===lang).length;
    return {known,review,due,studied,fav};
  }
  for(const lang of Object.keys(LANGS)){
    const s = stats(lang);
    const el = document.querySelector(`[data-home-stats="${lang}"]`);
    if(el){
      el.textContent = s.studied
        ? `${s.known} já sei · ${s.due} para revisar hoje · ${s.fav} favorito${s.fav===1?"":"s"}`
        : "600 cards · níveis A1 a C2 · 5 categorias";
    }
    const bar = document.querySelector(`[data-home-bar="${lang}"]`);
    if(bar) bar.style.width = Math.min(100, Math.round(s.known/600*100)) + "%";
  }
  const last = prefs.lastLang && LANGS[prefs.lastLang] ? prefs.lastLang : null;
  const continueBtn = document.getElementById("continueBtn");
  if(continueBtn && last){
    const s = stats(last);
    const p = prefs[last] || {};
    continueBtn.href = "./" + LANGS[last].page;
    continueBtn.textContent = s.due
      ? `Revisar ${s.due} de ${LANGS[last].name.toLowerCase()} hoje`
      : `Continuar ${LANGS[last].name.toLowerCase()}${p.level ? " · " + p.level : ""}`;
  }
  const sampleBtn = document.getElementById("sampleToggle");
  const sampleAnswer = document.getElementById("sampleAnswer");
  if(sampleBtn && sampleAnswer){
    sampleBtn.addEventListener("click",()=>{
      const open = sampleAnswer.classList.toggle("hidden") === false;
      sampleBtn.textContent = open ? "Esconder resposta" : "Ver resposta";
      sampleBtn.setAttribute("aria-expanded", String(open));
    });
  }
})();
