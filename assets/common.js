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

  /* Menu do topo no celular: conta, novidades, tema, compartilhar,
     instalar e sincronização ficam no painel; idiomas seguem visíveis. */
  (function(){
    const btn = document.querySelector("[data-menu-button]");
    const topbar = document.querySelector(".topbar");
    const panel = document.getElementById("menuTopo");
    if(!btn || !topbar || !panel) return;
    function setOpen(open){
      topbar.classList.toggle("menu-open", open);
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    }
    btn.addEventListener("click", ()=>{
      setOpen(!topbar.classList.contains("menu-open"));
    });
    document.addEventListener("click", event=>{
      if(!topbar.classList.contains("menu-open")) return;
      if(!topbar.contains(event.target)) setOpen(false);
    });
    document.addEventListener("keydown", event=>{
      if(event.key === "Escape" && topbar.classList.contains("menu-open")){
        setOpen(false);
        setTimeout(()=>btn.focus(), 0);
      }
    });
    panel.addEventListener("click", event=>{
      if(event.target.closest("a, button")) setOpen(false);
    });
  })();

  document.querySelectorAll("[data-share]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const data = {title:document.title, text:"Sua nova vida fala outro idioma. Estude inglês, espanhol e coreano com flashcards práticos no Izuna.", url:location.href.split("#")[0]};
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
              toast("Nova versão do Izuna disponível. Recarregue a página para atualizar.");
            }
          });
        });
      }).catch(()=>{});
    });
  }
})();

/* ---------- Fase 1: meta, lembrete, sincronização, vozes e início guiado ---------- */
(function(){
  const PREFS_KEY = "ikasi_prefs_v1";
  const ACTIVITY_KEY = "ikasi_activity_v1";
  const LANG_PAGES = {en:"ingles.html", es:"espanhol.html", ko:"coreano.html"};
  const LANG_NAMES = {en:"Inglês", es:"Espanhol", ko:"Coreano"};
  const LANG_CODES = {en:"US", es:"ES", ko:"KR"};

  Ikasi.getPrefs = function(){
    const prefs = Ikasi.loadJSON(PREFS_KEY, {});
    return prefs && typeof prefs === "object" ? prefs : {};
  };
  Ikasi.updatePrefs = function(mutator){
    const prefs = Ikasi.getPrefs();
    mutator(prefs);
    Ikasi.saveJSON(PREFS_KEY, prefs);
    return prefs;
  };
  const FONT_SIZES = ["normal","large","xlarge"];
  Ikasi.fontSize = function(prefs){
    const size = (prefs || Ikasi.getPrefs()).fontSize;
    return FONT_SIZES.includes(size) ? size : "normal";
  };
  Ikasi.applyFontSize = function(){
    const size = Ikasi.fontSize();
    if(size === "normal") delete document.documentElement.dataset.fontSize;
    else document.documentElement.dataset.fontSize = size;
    document.querySelectorAll("[data-font-size-choice]").forEach(btn=>{
      btn.setAttribute("aria-pressed", String(btn.dataset.fontSizeChoice === size));
    });
    return size;
  };
  Ikasi.bindFontSizeControls = function(root){
    (root || document).querySelectorAll("[data-font-size-control]").forEach(box=>{
      if(box.dataset.bound) return;
      box.dataset.bound = "1";
      box.innerHTML = '<span class="font-label">Tamanho da fonte</span> ' +
        '<button type="button" data-font-size-choice="normal" aria-pressed="false">Padrão</button> ' +
        '<button type="button" data-font-size-choice="large" aria-pressed="false">Grande</button> ' +
        '<button type="button" data-font-size-choice="xlarge" aria-pressed="false">Muito grande</button>';
      box.querySelectorAll("[data-font-size-choice]").forEach(btn=>{
        btn.addEventListener("click", ()=>{
          Ikasi.updatePrefs(prefs=>{
            prefs.fontSize = btn.dataset.fontSizeChoice;
            prefs.fontSizeUpdatedAt = Date.now();
          });
          Ikasi.applyFontSize();
        });
      });
    });
    Ikasi.applyFontSize();
  };
  document.addEventListener("ikasi:local-data-changed", event=>{
    if(event.detail && event.detail.key === PREFS_KEY) Ikasi.applyFontSize();
  });
  Ikasi.dailyGoal = function(prefs){
    const goal = Number((prefs || Ikasi.getPrefs()).dailyGoal);
    return [5,10,20].includes(goal) ? goal : 10;
  };
  Ikasi.todayKey = function(date){
    const d = date || new Date();
    return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
  };
  Ikasi.todayCount = function(){
    const activity = Ikasi.loadJSON(ACTIVITY_KEY, {dates:{}});
    return Number(activity && activity.dates && activity.dates[Ikasi.todayKey()] || 0);
  };
  Ikasi.streak = function(){
    const activity = Ikasi.loadJSON(ACTIVITY_KEY, {dates:{}});
    const dates = activity && activity.dates || {};
    let count = 0; const cursor = new Date();
    if(!dates[Ikasi.todayKey(cursor)]) cursor.setDate(cursor.getDate()-1);
    while(dates[Ikasi.todayKey(cursor)] > 0){ count++; cursor.setDate(cursor.getDate()-1); }
    return count;
  };

  /* ----- Vozes: preferência por vozes femininas naturais do aparelho ----- */
  const FEMALE_NAMES = {
    en:["aria","jenny","ana","samantha","zira","susan","catherine","karen","moira","tessa","fiona","allison","ava","serena","joanna","salli","ivy","kendra","kimberly","emma","amy","nicole","michelle","elizabeth"],
    es:["dalia","paloma","sabina","helena","paulina","monica","mónica","lucia","lucía","elvira","conchita","penelope","penélope","mia","mía","lupe","camila","sofia","sofía","valentina"],
    ko:["sunhi","sun-hi","heami","yuna","seoyeon","sora","jiyoung","ji-young","narae","seohyeon"]
  };
  const MALE_NAMES = {
    en:["david","guy","christopher","eric","roger","brian","daniel","alex","fred","george","ryan","justin","matthew","joey","kevin","thomas","arthur","rishi"],
    es:["jorge","diego","raul","raúl","pablo","carlos","miguel","enrique","andres","andrés","mateo","pedro","juan","alvaro","álvaro"],
    ko:["injoon","in-joon","hyunsu","minjun","seojun","jihoon","taehyun","kyung"]
  };
  const LOCALE_PREFS = {
    en:["en-us","en"],
    es:["es-419","es-mx","es-us","es-co","es-ar","es-cl","es-pe","es-es","es"],
    ko:["ko-kr","ko"]
  };
  const DEFAULT_LOCALE = {en:"en-US", es:"es-419", ko:"ko-KR"};
  Ikasi.defaultLocale = function(lang){ return DEFAULT_LOCALE[lang] || "en-US"; };
  Ikasi.voiceScore = function(voice, lang){
    if(!voice || !voice.lang) return -999;
    const voiceLang = String(voice.lang).toLowerCase().replace("_","-");
    if(!voiceLang.startsWith(lang)) return -999;
    const name = String(voice.name || "").toLowerCase();
    let score = 0;
    const prefs = LOCALE_PREFS[lang] || [lang];
    let localeScore = 0;
    prefs.forEach((pref, index)=>{
      if(voiceLang === pref) localeScore = Math.max(localeScore, 100 - index*8);
      else if(voiceLang.startsWith(pref + "-")) localeScore = Math.max(localeScore, 92 - index*8);
    });
    score += localeScore || 20;
    if((FEMALE_NAMES[lang] || []).some(n=>name.includes(n))) score += 70;
    if(name.includes("female") || name.includes("feminina") || name.includes("femenina")) score += 55;
    if((MALE_NAMES[lang] || []).some(n=>name.includes(n))) score -= 90;
    if(/\bmale\b/.test(name) || name.includes("masculina") || name.includes("masculino")) score -= 80;
    ["natural","neural","online","premium","enhanced","wavenet","studio","expressive"].forEach(word=>{
      if(name.includes(word)) score += 35;
    });
    if(name.includes("google")){
      score += 30;
      if(lang === "en" && name.includes("us english")) score += 45;
      if(lang === "es" && (name.includes("español") || name.includes("espanol"))) score += 45;
      if(lang === "ko" && (name.includes("한국") || name.includes("korean"))) score += 45;
    }
    if(name.includes("microsoft")) score += 8;
    if(voice.default) score += 4;
    return score;
  };
  Ikasi.listVoices = function(lang){
    if(!("speechSynthesis" in window)) return [];
    return speechSynthesis.getVoices()
      .filter(voice=>voice.lang && String(voice.lang).toLowerCase().startsWith(lang))
      .sort((a,b)=>Ikasi.voiceScore(b, lang) - Ikasi.voiceScore(a, lang));
  };
  Ikasi.chooseVoice = function(lang){
    const voices = Ikasi.listVoices(lang);
    if(!voices.length) return null;
    const saved = Ikasi.getPrefs().voices && Ikasi.getPrefs().voices[lang];
    if(saved){
      const chosen = voices.find(v=>v.voiceURI === saved || v.name === saved);
      if(chosen) return chosen;
    }
    return voices[0];
  };
  Ikasi.speakText = function(text, lang, options){
    options = options || {};
    if(!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined"){
      Ikasi.toast("Este navegador não oferece leitura em voz alta.");
      return false;
    }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = Ikasi.chooseVoice(lang);
    if(voice){ utterance.voice = voice; utterance.lang = voice.lang; }
    else utterance.lang = Ikasi.defaultLocale(lang);
    utterance.rate = options.rate || 0.92;
    utterance.pitch = 1;
    if(options.onend) utterance.onend = options.onend;
    if(options.onerror) utterance.onerror = options.onerror;
    speechSynthesis.speak(utterance);
    return true;
  };

  /* ----- Indicador de sincronização (estado real vindo de account.js) ----- */
  const SYNC_LABELS = {
    saving:"Salvando…",
    saved:"Salvo na conta",
    offline:"Offline",
    error:"Erro ao sincronizar"
  };
  let signedIn = false;
  let lastSyncState = null;
  let syncPill = null;
  function ensureSyncPill(){
    if(syncPill) return syncPill;
    const actions = document.querySelector(".top-actions");
    if(!actions) return null;
    syncPill = document.createElement("span");
    syncPill.className = "sync-pill hidden";
    syncPill.setAttribute("role","status");
    syncPill.setAttribute("aria-live","polite");
    actions.appendChild(syncPill);
    return syncPill;
  }
  Ikasi.setSyncState = function(state){
    lastSyncState = state;
    const pill = ensureSyncPill();
    if(!pill) return;
    if(!signedIn || !SYNC_LABELS[state]){
      pill.classList.add("hidden");
      pill.textContent = "";
      return;
    }
    pill.textContent = SYNC_LABELS[state];
    pill.title = state === "offline" ? "Offline: o progresso está salvo neste aparelho e sincroniza quando a conexão voltar." : SYNC_LABELS[state];
    pill.dataset.state = state;
    pill.classList.remove("hidden");
  };
  document.addEventListener("ikasi:sync-state", event=>{
    Ikasi.setSyncState(event.detail && event.detail.state);
  });
  document.addEventListener("ikasi:auth-state", event=>{
    signedIn = Boolean(event.detail && event.detail.signedIn && event.detail.verified);
    if(signedIn) setTimeout(checkReminder, 1200);
    if(!signedIn) Ikasi.setSyncState(null);
    else if(!navigator.onLine) Ikasi.setSyncState("offline");
    else if(lastSyncState) Ikasi.setSyncState(lastSyncState);
  });
  window.addEventListener("offline", ()=>{ if(signedIn) Ikasi.setSyncState("offline"); });
  window.addEventListener("online", ()=>{ if(signedIn && lastSyncState === "offline") Ikasi.setSyncState("saving"); });
  ensureSyncPill();

  /* ----- Meta diária e lembrete opcional ----- */
  let binderSeq = 0;
  Ikasi.bindGoalReminder = function(root){
    if(!root) return;
    const prefs = Ikasi.getPrefs();
    const goal = Ikasi.dailyGoal(prefs);
    const reminder = prefs.reminder || {};
    const uid = "goal-reminder-" + (++binderSeq);
    const notifSupported = "Notification" in window;
    const permission = () => notifSupported ? Notification.permission : "unsupported";
    root.innerHTML =
      '<div class="goal-reminder">' +
        '<div><strong>Meta diária</strong><div class="chips" role="group" aria-label="Meta diária em cards">' +
          [5,10,20].map(n=>'<button class="chip" type="button" data-goal-choice="' + n + '" aria-pressed="' + (goal===n) + '">' + n + ' cards</button>').join("") +
        '</div></div>' +
        '<div><label class="reminder-toggle" for="' + uid + '-on"><input type="checkbox" id="' + uid + '-on" data-reminder-on' + (reminder.enabled ? " checked" : "") + '> Lembrete diário</label>' +
        '<label for="' + uid + '-time">Horário do lembrete</label>' +
        '<input type="time" id="' + uid + '-time" data-reminder-time value="' + (reminder.time || "19:00") + '">' +
        '<p class="note" data-reminder-note></p></div>' +
      '</div>';
    const note = root.querySelector("[data-reminder-note]");
    function renderNote(){
      const current = Ikasi.getPrefs().reminder || {};
      let text = "O lembrete aparece dentro do Izuna quando ele estiver aberto ou instalado neste aparelho. Sem um servidor de notificações, não prometemos aviso com o site totalmente fechado.";
      if(current.enabled && notifSupported && permission() === "granted") text += " Notificações do navegador permitidas: também avisaremos por elas quando o navegador deixar.";
      else if(current.enabled && notifSupported && permission() === "denied") text += " As notificações do navegador estão bloqueadas, então o aviso fica só dentro do site.";
      else if(current.enabled && !notifSupported) text += " Este navegador não oferece notificações, então o aviso fica só dentro do site.";
      note.textContent = text;
    }
    renderNote();
    root.querySelectorAll("[data-goal-choice]").forEach(btn=>{
      btn.addEventListener("click", ()=>{
        const value = Number(btn.dataset.goalChoice);
        Ikasi.updatePrefs(p=>{ p.dailyGoal = value; p.dailyGoalUpdatedAt = Date.now(); });
        document.querySelectorAll("[data-goal-reminder]").forEach(el=>Ikasi.bindGoalReminder(el));
        document.dispatchEvent(new CustomEvent("ikasi:goal-changed", {detail:{goal:value}}));
        Ikasi.toast("Meta diária ajustada para " + value + " cards.");
      });
    });
    const onInput = root.querySelector("[data-reminder-on]");
    const timeInput = root.querySelector("[data-reminder-time]");
    function saveReminder(){
      Ikasi.updatePrefs(p=>{
        p.reminder = Object.assign({}, p.reminder || {}, {
          enabled: onInput.checked,
          time: timeInput.value || "19:00",
          updatedAt: Date.now()
        });
      });
      renderNote();
    }
    onInput.addEventListener("change", async ()=>{
      if(onInput.checked && notifSupported && Notification.permission === "default"){
        try{ await Notification.requestPermission(); }catch(e){}
      }
      saveReminder();
      Ikasi.toast(onInput.checked ? "Lembrete ativado para as " + (timeInput.value || "19:00") + "." : "Lembrete desativado.");
    });
    timeInput.addEventListener("change", saveReminder);
  };
  document.querySelectorAll("[data-goal-reminder]").forEach(el=>Ikasi.bindGoalReminder(el));

  function checkReminder(){
    if(!signedIn) return;
    const prefs = Ikasi.getPrefs();
    const reminder = prefs.reminder || {};
    if(!reminder.enabled || !reminder.time) return;
    const today = Ikasi.todayKey();
    if(reminder.lastNotified === today) return;
    const parts = String(reminder.time).split(":");
    const due = new Date(); due.setHours(Number(parts[0]) || 19, Number(parts[1]) || 0, 0, 0);
    if(Date.now() < due.getTime()) return;
    if(Ikasi.todayCount() >= Ikasi.dailyGoal(prefs)) return;
    Ikasi.updatePrefs(p=>{
      p.reminder = Object.assign({}, p.reminder || {}, {lastNotified: today});
    });
    const lang = prefs.lastLang && LANG_PAGES[prefs.lastLang] ? prefs.lastLang : "en";
    const main = document.querySelector("main");
    if(main && !document.querySelector(".reminder-banner")){
      const banner = document.createElement("div");
      banner.className = "panel reminder-banner";
      banner.setAttribute("role","status");
      banner.innerHTML = "<strong>Hora de estudar um pouco?</strong> " +
        '<span class="note">Sua meta de hoje ainda não foi batida. Uma sessão curta já conta.</span> ' +
        '<a class="btn small" href="./' + LANG_PAGES[lang] + '">Estudar ' + LANG_NAMES[lang].toLowerCase() + "</a> " +
        '<button class="btn ghost small" type="button" data-reminder-dismiss>Agora não</button>';
      main.insertBefore(banner, main.firstChild);
      banner.querySelector("[data-reminder-dismiss]").addEventListener("click", ()=>banner.remove());
    }
    Ikasi.toast("Lembrete do Izuna: sua meta de hoje ainda está aberta.");
    if("Notification" in window && Notification.permission === "granted"){
      try{ new Notification("Izuna", {body:"Sua meta de estudo de hoje ainda está aberta. Que tal uma sessão curta?"}); }catch(e){}
    }
  }
  setTimeout(checkReminder, 1500);
  setInterval(checkReminder, 60000);
  document.addEventListener("visibilitychange", ()=>{
    if(document.visibilityState === "visible") checkReminder();
  });

  /* ----- Início guiado ----- */
  const GUIDED_QUESTIONS = {
    en:[
      {phrase:"I'm running late.", options:["Estou atrasado.","Estou correndo no parque.","Cheguei cedo."], answer:0},
      {phrase:"Could we move this to tomorrow?", options:["Você pode vir amanhã?","Podemos passar isso para amanhã?","Isso ficou para ontem."], answer:1},
      {phrase:"I'd rather not commit until I've seen the details.", options:["Prefiro não me comprometer até ver os detalhes.","Não vi detalhe nenhum.","Quero me comprometer agora mesmo."], answer:0}
    ],
    es:[
      {phrase:"¿Cuánto cuesta?", options:["Onde fica?","Quanto custa?","Que horas são?"], answer:1},
      {phrase:"¿Podemos cambiarlo para mañana?", options:["Podemos mudar para amanhã?","Você vem amanhã?","Isso era para ontem."], answer:0},
      {phrase:"Preferiría no comprometerme hasta ver los detalles.", options:["Não vi detalhe nenhum.","Quero me comprometer agora.","Preferiria não me comprometer até ver os detalhes."], answer:2}
    ],
    ko:[
      {phrase:"얼마예요? (eolmayeyo?)", options:["Onde fica?","Quanto custa?","Que horas são?"], answer:1},
      {phrase:"내일로 바꿀 수 있을까요? (naeillo bakkul su isseulkkayo?)", options:["Você vem amanhã?","Isso era para ontem.","Podemos mudar para amanhã?"], answer:2},
      {phrase:"자세한 내용을 보기 전에는 약속하고 싶지 않아요.", options:["Preferiria não me comprometer até ver os detalhes.","Quero prometer agora mesmo.","Não entendi os detalhes."], answer:0}
    ]
  };
  const GUIDED_GOALS = ["Conversa do dia a dia","Viagem","Trabalho","Morar fora","Estudos"];
  let guidedOverlay = null;
  let guidedLastFocus = null;

  Ikasi.openGuidedStart = function(){
    const prefs = Ikasi.getPrefs();
    const previous = prefs.onboarding || {};
    const state = {
      lang: LANG_PAGES[previous.lang] ? previous.lang : (LANG_PAGES[prefs.lastLang] ? prefs.lastLang : "en"),
      goal: GUIDED_GOALS.includes(previous.goal) ? previous.goal : GUIDED_GOALS[0],
      minutes: [5,10,20].includes(previous.minutes) ? previous.minutes : Ikasi.dailyGoal(prefs),
      answers: [null,null,null],
      level: previous.level || "A1",
      levelManual: false
    };
    if(guidedOverlay) guidedOverlay.remove();
    guidedLastFocus = document.activeElement;
    guidedOverlay = document.createElement("div");
    guidedOverlay.className = "overlay guided-overlay";
    guidedOverlay.innerHTML =
      '<div class="modal guided-modal" role="dialog" aria-modal="true" aria-labelledby="guidedTitle">' +
        '<div class="row spread"><h2 id="guidedTitle">Vamos montar seu começo</h2>' +
        '<button class="btn ghost small" type="button" data-guided-skip>Pular por agora</button></div>' +
        '<p class="note">Quatro escolhas rápidas e sua primeira sessão fica pronta. Nada fica bloqueado: você pode mudar idioma, nível e meta quando quiser.</p>' +
        '<div data-guided-body></div>' +
      '</div>';
    document.body.appendChild(guidedOverlay);
    const body = guidedOverlay.querySelector("[data-guided-body]");

    function suggestedLevel(){
      const answered = state.answers.filter(a=>a !== null);
      if(answered.length < 3) return null;
      const score = state.answers.reduce((sum, a, i)=>sum + (a === GUIDED_QUESTIONS[state.lang][i].answer ? 1 : 0), 0);
      return ["A1","A2","B1","B2"][score];
    }
    function closeGuided(){
      if(guidedOverlay){ guidedOverlay.remove(); guidedOverlay = null; }
      if(guidedLastFocus && document.contains(guidedLastFocus)) guidedLastFocus.focus();
    }
    function skip(){
      Ikasi.updatePrefs(p=>{
        p.onboarding = Object.assign({}, p.onboarding || {}, {done:true, skipped:true, updatedAt:Date.now()});
      });
      closeGuided();
      Ikasi.toast("Sem problema. Você pode refazer o início guiado no painel Hoje.");
    }
    function render(focusSelector){
      const suggestion = suggestedLevel();
      if(suggestion && !state.levelManual) state.level = suggestion;
      const questions = GUIDED_QUESTIONS[state.lang].map((q, qi)=>
        '<div class="guided-question"><p><strong>' + (qi+1) + '. O que significa?</strong><br><span class="guided-phrase">' + q.phrase + '</span></p>' +
        '<div class="chips" role="group" aria-label="Respostas da pergunta ' + (qi+1) + '">' +
        q.options.map((option, oi)=>'<button class="chip" type="button" data-guided-answer="' + qi + ':' + oi + '" aria-pressed="' + (state.answers[qi]===oi) + '">' + option + '</button>').join("") +
        '</div></div>'
      ).join("");
      body.innerHTML =
        '<h3>1. Qual idioma você quer estudar primeiro?</h3><div class="chips" role="group" aria-label="Idioma">' +
          Object.keys(LANG_PAGES).map(lang=>'<button class="chip" type="button" data-guided-lang="' + lang + '" aria-pressed="' + (state.lang===lang) + '">' + LANG_CODES[lang] + ' · ' + LANG_NAMES[lang] + '</button>').join("") +
        '</div>' +
        '<h3 style="margin-top:22px">2. Qual é seu objetivo?</h3><div class="chips" role="group" aria-label="Objetivo">' +
          GUIDED_GOALS.map(goal=>'<button class="chip" type="button" data-guided-goal="' + goal + '" aria-pressed="' + (state.goal===goal) + '">' + goal + '</button>').join("") +
        '</div>' +
        '<h3 style="margin-top:22px">3. Quanto tempo por dia?</h3><div class="chips" role="group" aria-label="Tempo por dia">' +
          [5,10,20].map(n=>'<button class="chip" type="button" data-guided-minutes="' + n + '" aria-pressed="' + (state.minutes===n) + '">' + n + ' minutos · ' + n + ' cards</button>').join("") +
        '</div><p class="note">Isso vira sua meta diária. Dá para ajustar depois no painel Hoje.</p>' +
        '<h3 style="margin-top:22px">4. Teste rápido de nível</h3>' +
        '<p class="note">Três frases, sem nota e sem bloqueio. É só uma estimativa para sugerir por onde começar.</p>' +
        questions +
        '<label for="guidedLevel">Nível para começar</label>' +
        '<select id="guidedLevel">' + ["A1","A2","B1","B2","C1","C2"].map(lv=>'<option' + (state.level===lv ? " selected" : "") + '>' + lv + '</option>').join("") + '</select>' +
        '<p class="note" data-guided-result>' + (suggestion
          ? "Pelo teste rápido, sugerimos começar no " + suggestion + ". Você pode trocar acima e nenhum nível fica bloqueado."
          : "Responda às três frases para receber uma sugestão, ou escolha o nível você mesmo.") + '</p>' +
        '<div class="row" style="margin-top:18px"><button class="btn" type="button" data-guided-finish>Começar minha primeira sessão</button>' +
        '<button class="btn ghost" type="button" data-guided-skip2>Pular por agora</button></div>';
      body.querySelectorAll("[data-guided-lang]").forEach(btn=>btn.addEventListener("click", ()=>{
        state.lang = btn.dataset.guidedLang; state.answers = [null,null,null]; state.levelManual = false; render("[data-guided-lang=\"" + state.lang + "\"]");
      }));
      body.querySelectorAll("[data-guided-goal]").forEach(btn=>btn.addEventListener("click", ()=>{
        state.goal = btn.dataset.guidedGoal; render("[data-guided-goal=\"" + state.goal + "\"]");
      }));
      body.querySelectorAll("[data-guided-minutes]").forEach(btn=>btn.addEventListener("click", ()=>{
        state.minutes = Number(btn.dataset.guidedMinutes); render("[data-guided-minutes=\"" + state.minutes + "\"]");
      }));
      body.querySelectorAll("[data-guided-answer]").forEach(btn=>btn.addEventListener("click", ()=>{
        const parts = btn.dataset.guidedAnswer.split(":");
        state.answers[Number(parts[0])] = Number(parts[1]);
        render("[data-guided-answer=\"" + btn.dataset.guidedAnswer + "\"]");
      }));
      body.querySelector("#guidedLevel").addEventListener("change", event=>{
        state.level = event.target.value; state.levelManual = true; render("#guidedLevel");
      });
      body.querySelector("[data-guided-finish]").addEventListener("click", ()=>{
        Ikasi.updatePrefs(p=>{
          p.onboarding = {done:true, skipped:false, lang:state.lang, goal:state.goal, minutes:state.minutes, level:state.level, updatedAt:Date.now()};
          p.lastLang = state.lang;
          p.dailyGoal = state.minutes;
          p.dailyGoalUpdatedAt = Date.now();
          const existing = p[state.lang] && typeof p[state.lang] === "object" ? p[state.lang] : {};
          p[state.lang] = Object.assign({}, existing, {
            level: state.level,
            category: existing.category || "Todas",
            mode: existing.mode || "say",
            size: state.minutes
          });
        });
        closeGuided();
        location.href = "./" + LANG_PAGES[state.lang] + "?inicio=guiado";
      });
      body.querySelector("[data-guided-skip2]").addEventListener("click", skip);
      if(focusSelector){
        const target = body.querySelector(focusSelector);
        if(target) target.focus();
      }
    }
    guidedOverlay.querySelector("[data-guided-skip]").addEventListener("click", skip);
    guidedOverlay.addEventListener("click", event=>{ if(event.target === guidedOverlay) skip(); });
    guidedOverlay.addEventListener("keydown", event=>{
      if(event.key === "Escape"){ event.preventDefault(); skip(); return; }
      if(event.key !== "Tab") return;
      const focusable = [...guidedOverlay.querySelectorAll('button:not([disabled]),input,select,textarea,a[href]')].filter(el=>el.offsetParent !== null);
      if(!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length-1];
      if(event.shiftKey && document.activeElement === first){ event.preventDefault(); last.focus(); }
      else if(!event.shiftKey && document.activeElement === last){ event.preventDefault(); first.focus(); }
    });
    render();
    const first = guidedOverlay.querySelector("[data-guided-lang]");
    if(first) setTimeout(()=>first.focus(), 30);
  };
  document.querySelectorAll("[data-guided-start]").forEach(btn=>{
    btn.addEventListener("click", ()=>Ikasi.openGuidedStart());
  });
  document.addEventListener("ikasi:auth-state", event=>{
    if(!(event.detail && event.detail.signedIn && event.detail.verified)) return;
    const isHome = location.pathname.endsWith("/") || location.pathname.endsWith("index.html");
    if(!isHome) return;
    setTimeout(()=>{
      const prefs = Ikasi.getPrefs();
      if(prefs.onboarding && prefs.onboarding.done) return;
      const progress = Ikasi.loadJSON("ikasi_progress_v2", {});
      const activity = Ikasi.loadJSON(ACTIVITY_KEY, {dates:{}, sessions:0});
      const personal = Ikasi.loadJSON("flashcards_extra_v1", []);
      const hasHistory = (progress && Object.keys(progress).length > 0) ||
        (activity && (Number(activity.sessions || 0) > 0 ||
          Object.values(activity.dates || {}).some(count=>Number(count) > 0))) ||
        (Array.isArray(personal) && personal.length > 0);
      if(hasHistory){
        Ikasi.updatePrefs(p=>{
          p.onboarding = Object.assign({}, p.onboarding || {}, {done:true, skipped:true, existingUser:true, updatedAt:Date.now()});
        });
        return;
      }
      if(document.querySelector(".guided-overlay")) return;
      const openOverlay = [...document.querySelectorAll(".overlay")].some(el=>!el.classList.contains("hidden"));
      if(openOverlay) return;
      Ikasi.openGuidedStart();
    }, 700);
  });
})();

(function(){ if(window.Ikasi && Ikasi.bindFontSizeControls) Ikasi.bindFontSizeControls(document); })();
