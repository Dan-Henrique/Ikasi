"use strict";
(function(){
  const LANGS = {en:{name:"Inglês",code:"US",page:"ingles.html"},es:{name:"Espanhol",code:"ES",page:"espanhol.html"},ko:{name:"Coreano",code:"KR",page:"coreano.html"}};
  const FRASES_DO_DIA = {
    en:[
      ["I'm running a little late.","Estou um pouco atrasado."],
      ["Could we move this to tomorrow?","Podemos passar isso para amanhã?"],
      ["That works for me.","Para mim, funciona."],
      ["Let me think about it.","Deixe-me pensar sobre isso."],
      ["Could you say that again, please?","Você poderia repetir, por favor?"],
      ["I'm on my way.","Estou a caminho."],
      ["No worries at all.","Sem problema nenhum."]
    ],
    es:[
      ["¿Me puede ayudar con esto?","Você pode me ajudar com isto?"],
      ["¿Podemos cambiarlo para mañana?","Podemos mudar para amanhã?"],
      ["Para mí está bien.","Para mim, está bom."],
      ["Déjeme pensarlo.","Deixe-me pensar sobre isso."],
      ["¿Puede repetirlo, por favor?","Você poderia repetir, por favor?"],
      ["Ya voy en camino.","Já estou a caminho."],
      ["No se preocupe.","Não se preocupe."]
    ],
    ko:[
      ["조금 늦을 것 같아요.","Acho que vou me atrasar um pouco."],
      ["내일로 바꿀 수 있을까요?","Podemos mudar para amanhã?"],
      ["저는 괜찮아요.","Para mim, está bom."],
      ["생각해 볼게요.","Vou pensar sobre isso."],
      ["다시 말씀해 주시겠어요?","Você poderia repetir, por favor?"],
      ["지금 가는 중이에요.","Estou a caminho agora."],
      ["걱정하지 마세요.","Não se preocupe."]
    ]
  };
  function langOfId(id){
    if(id.startsWith("pessoal-")) return id.split("-")[1];
    return id.split("-")[0];
  }
  function readState(){
    return {
      prefs: Ikasi.loadJSON("ikasi_prefs_v1", {}),
      progress: Ikasi.loadJSON("ikasi_progress_v2", {}),
      oldProgress: Ikasi.loadJSON("flashcards_progress_v1", {}),
      favorites: Ikasi.loadJSON("ikasi_favorites_v1", [])
    };
  }
  function stats(state, lang){
    const now = Date.now();
    let known=0, review=0, due=0, studied=0;
    for(const [id,value] of Object.entries(state.progress)){
      if(langOfId(id)!==lang) continue;
      studied++;
      if(value && value.status==="known") known++;
      if(value && value.status==="review") review++;
      if(value && value.due && value.due<=now) due++;
    }
    if(!studied){
      for(const [id,value] of Object.entries(state.oldProgress)){
        if(langOfId(id)!==lang) continue;
        studied++; if(value==="known") known++; if(value==="review"){review++;due++;}
      }
    }
    const fav = state.favorites.filter(id=>langOfId(id)===lang).length;
    return {known,review,due,studied,fav};
  }
  function preferredLang(prefs){
    if(prefs.onboarding && LANGS[prefs.onboarding.lang]) return prefs.onboarding.lang;
    if(prefs.lastLang && LANGS[prefs.lastLang]) return prefs.lastLang;
    return "en";
  }
  function dayIndex(){
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    return Math.floor((now - start) / 86400000);
  }
  let fraseAtual = null;
  let verifiedUser = false;
  function renderHome(){
    const state = readState();
    const prefs = state.prefs;
    const all = {};
    for(const lang of Object.keys(LANGS)){
      const s = stats(state, lang);
      all[lang] = s;
      const el = document.querySelector(`[data-home-stats="${lang}"]`);
      if(el){
        el.textContent = verifiedUser && s.studied
          ? `${s.known} já sei · ${s.due} para revisar hoje · ${s.fav} favorito${s.fav===1?"":"s"}`
          : "600 cards · níveis A1 a C2 · 5 categorias";
      }
      const bar = document.querySelector(`[data-home-bar="${lang}"]`);
      if(bar) bar.style.width = verifiedUser ? Math.min(100, Math.round(s.known/600*100)) + "%" : "0%";
    }
    const last = prefs.lastLang && LANGS[prefs.lastLang] ? prefs.lastLang : null;
    const continueBtn = document.getElementById("continueBtn");
    if(continueBtn && !verifiedUser){
      continueBtn.href = "#idiomas";
      continueBtn.textContent = "Escolher um idioma";
    }
    if(continueBtn && verifiedUser && last){
      const s = all[last];
      const p = prefs[last] || {};
      continueBtn.href = "./" + LANGS[last].page;
      continueBtn.textContent = s.due
        ? `Revisar ${s.due} de ${LANGS[last].name.toLowerCase()} hoje`
        : `Continuar ${LANGS[last].name.toLowerCase()}${p.level ? " · " + p.level : ""}`;
    }
    renderHoje(state, all);
  }
  function renderHoje(state, all){
    const panel = document.getElementById("hoje");
    if(!panel || panel.classList.contains("hidden")) return;
    const prefs = state.prefs;
    const goal = Ikasi.dailyGoal(prefs);
    const today = Ikasi.todayCount();
    const totalDue = Object.values(all).reduce((sum,s)=>sum+s.due,0);
    const dueLang = Object.keys(LANGS).sort((a,b)=>all[b].due-all[a].due)[0];
    document.getElementById("hojeDue").textContent = totalDue;
    document.getElementById("hojeDueDetail").textContent = totalDue
      ? Object.keys(LANGS).filter(lang=>all[lang].due).map(lang=>`${LANGS[lang].code}: ${all[lang].due}`).join(" · ")
      : "Nada vencido agora. Bom momento para cards novos.";
    const reviewBtn = document.getElementById("hojeReviewBtn");
    reviewBtn.href = "./" + LANGS[totalDue ? dueLang : preferredLang(prefs)].page + (totalDue ? "?revisar=hoje" : "");
    reviewBtn.textContent = totalDue ? `Revisar ${LANGS[dueLang].name.toLowerCase()} agora` : "Estudar cards novos";
    document.getElementById("hojeGoal").textContent = `${Math.min(today,goal)} de ${goal}`;
    const goalBar = document.getElementById("hojeGoalBar");
    goalBar.style.width = Math.min(100, today/goal*100) + "%";
    const goalWrap = document.getElementById("hojeGoalBarWrap");
    goalWrap.setAttribute("aria-valuemax", String(goal));
    goalWrap.setAttribute("aria-valuenow", String(Math.min(today,goal)));
    const streak = Ikasi.streak();
    document.getElementById("hojeStreak").textContent =
      `Sequência: ${streak} dia${streak===1?"":"s"} seguido${streak===1?"":"s"}` +
      (today >= goal ? " · meta de hoje batida" : ` · faltam ${goal-today} para a meta`);
    const continueLang = prefs.lastLang && LANGS[prefs.lastLang] ? prefs.lastLang : preferredLang(prefs);
    const continueBtn = document.getElementById("hojeContinueBtn");
    continueBtn.href = "./" + LANGS[continueLang].page;
    continueBtn.textContent = `Continuar ${LANGS[continueLang].name.toLowerCase()}`;
    const fraseLang = preferredLang(prefs);
    const frases = FRASES_DO_DIA[fraseLang];
    fraseAtual = {lang:fraseLang, phrase:frases[dayIndex() % frases.length][0]};
    document.getElementById("fraseDiaLang").textContent = `${LANGS[fraseLang].code} · ${LANGS[fraseLang].name}`;
    document.getElementById("fraseDiaTexto").textContent = fraseAtual.phrase;
    document.getElementById("fraseDiaTraducao").textContent = frases[dayIndex() % frases.length][1];
    document.getElementById("hojeLangs").innerHTML = Object.keys(LANGS).map(lang=>{
      const s = all[lang];
      const pct = Math.min(100, Math.round(s.known/600*100));
      return `<div class="hoje-lang-row">
        <span class="lang-code-mini">${LANGS[lang].code}</span>
        <div class="hoje-lang-main"><strong>${LANGS[lang].name}</strong>
          <span class="note">${s.known} já sei de 600 · ${s.studied} estudados · ${s.due} para revisar</span>
          <div class="progress-mini" aria-hidden="true"><i style="width:${pct}%"></i></div>
        </div>
        <a class="btn ghost small" href="./${LANGS[lang].page}">Estudar</a>
      </div>`;
    }).join("");
  }
  const ouvirBtn = document.getElementById("fraseDiaOuvir");
  if(ouvirBtn){
    ouvirBtn.addEventListener("click", ()=>{
      if(fraseAtual) Ikasi.speakText(fraseAtual.phrase, fraseAtual.lang);
    });
  }
  document.addEventListener("ikasi:auth-state", event=>{
    const panel = document.getElementById("hoje");
    if(!panel) return;
    const verified = Boolean(event.detail && event.detail.signedIn && event.detail.verified);
    verifiedUser = verified;
    panel.classList.toggle("hidden", !verified);
    if(verified){
      document.querySelectorAll("[data-goal-reminder]").forEach(el=>Ikasi.bindGoalReminder(el));
    }
    renderHome();
  });
  document.addEventListener("ikasi:goal-changed", renderHome);
  document.addEventListener("ikasi:local-data-changed", event=>{
    if(event.detail && ["ikasi_prefs_v1","ikasi_progress_v2","ikasi_activity_v1","ikasi_favorites_v1"].includes(event.detail.key)){
      renderHome();
    }
  });
  renderHome();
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
