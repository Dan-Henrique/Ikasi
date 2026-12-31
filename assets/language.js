"use strict";
(function(){
const LANG = document.body.dataset.lang || "en";
const LANGS = {en:"Inglês",es:"Espanhol",ko:"Coreano"};
const CATEGORIES = ["Conversas do dia a dia","Planos e compromissos","Comida, cafés e compras","Trabalho e mensagens","Ajuda e imprevistos"];
/* Trilhas por objetivo: seleção transparente sobre os cards oficiais.
   Quatro trilhas são uma categoria inteira; Viagem e Morar fora juntam
   cards de várias categorias por palavras-chave na situação/tradução.
   Cards pessoais não entram nas trilhas oficiais. */
const TRAILS = [
  {id:"viagem",name:"Viagem",desc:"Aeroporto, transporte, hotel, direções e se virar numa cidade nova.",
   keywords:/(aeroporto|estacao|taxi|onibus|trem|metro|hotel|viagem|viajar|voo|passagem|bilhete|mala|bagagem|mapa|perdid|direcao|caminho|endereco|embarque|passeio|ferias|cidade nova|hospedagem|destino|turista|bilheteria)/},
  {id:"restaurante-compras",name:"Restaurante e compras",desc:"Pedir comida, pagar, provar, trocar e comprar sem travar.",
   category:"Comida, cafés e compras"},
  {id:"trabalho",name:"Trabalho",desc:"Reuniões, mensagens, prazos e conversa profissional do dia a dia.",
   category:"Trabalho e mensagens"},
  {id:"morar-fora",name:"Morar fora",desc:"Casa, documentos, banco, saúde, serviços e vida prática no país.",
   keywords:/(morar|aluguel|apartamento|vizinho|bairro|contrato|documento|banco|chave|internet|entrega|encomenda|correio|mudanca|medico|consulta|farmacia|escola|curso|condominio|imobiliaria|encanador|eletricista|conta de luz)/},
  {id:"conversa",name:"Conversa do dia a dia",desc:"Cumprimentar, contar da rotina, opinar e manter a conversa andando.",
   category:"Conversas do dia a dia"},
  {id:"imprevistos",name:"Imprevistos",desc:"Pedir ajuda, explicar problemas e resolver urgências com calma.",
   category:"Ajuda e imprevistos"}
];
const GOAL_TRAILS = {"Viagem":"viagem","Trabalho":"trabalho","Morar fora":"morar-fora","Conversa do dia a dia":"conversa"};
const LEVELS = {
  A1:{name:"Iniciante",desc:"Necessidades imediatas e pedidos simples."},
  A2:{name:"Básico",desc:"Rotina, horários, compras e assuntos familiares."},
  B1:{name:"Intermediário",desc:"Explicar problemas, contar experiências e opinar."},
  B2:{name:"Intermediário avançado",desc:"Argumentar, negociar e falar com espontaneidade."},
  C1:{name:"Avançado",desc:"Nuances, tom, implícitos e diplomacia."},
  C2:{name:"Proficiente",desc:"Precisão, sutileza, humor e reformulação."}
};
const EXAMPLES = {
  en:{front:"Você vai chegar depois do horário combinado. Como avisar?",phrase:"I'm running late.",translation:"Estou atrasado / vou me atrasar.",explain:"Use para avisar que vai chegar depois do combinado."},
  es:{front:"Você quer pedir a conta no restaurante. Como dizer?",phrase:"¿Nos trae la cuenta, por favor?",translation:"A conta, por favor.",explain:"Forma educada e comum em restaurantes."},
  ko:{front:"Você quer agradecer de forma educada. Como dizer?",phrase:"감사합니다.",translation:"Muito obrigado(a).",explain:"Forma educada e segura para a maioria das situações."}
};
const KEYS = {
  extra:"flashcards_extra_v1", progress:"ikasi_progress_v2", oldProgress:"flashcards_progress_v1",
  favorites:"ikasi_favorites_v1", prefs:"ikasi_prefs_v1", activity:"ikasi_activity_v1",
  session:"ikasi_session_"+LANG+"_v2", oldSession:"ikasi_session_v1"
};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const DAY = 24*60*60*1000;
let baseCards=[], extraCards=[], allCards=[], session=null, editingId=null, reportCard=null;
let favorites = new Set(Ikasi.loadJSON(KEYS.favorites,[]));
let prefsAll = Ikasi.loadJSON(KEYS.prefs,{});
let activity = Ikasi.loadJSON(KEYS.activity,{dates:{},sessions:0});
let progress = migrateProgress();
let state = Object.assign({level:"A1",category:"Todas",mode:"say",size:5}, prefsAll[LANG] || {});
if(!LEVELS[state.level]) state.level="A1";
if(state.category!=="Todas" && !CATEGORIES.includes(state.category)) state.category="Todas";
if(!["say","understand","listen","type","speak"].includes(state.mode)) state.mode="say";
if(![5,10,20].includes(state.size)) state.size=5;

function migrateProgress(){
  const current = Ikasi.loadJSON(KEYS.progress,null);
  if(current && typeof current==="object") return current;
  const old = Ikasi.loadJSON(KEYS.oldProgress,{});
  const migrated={}; const now=Date.now();
  for(const [id,value] of Object.entries(old)){
    if(value==="known") migrated[id]={status:"known",reps:1,lapses:0,interval:7,last:now,due:now+7*DAY};
    else if(value==="review") migrated[id]={status:"review",reps:1,lapses:1,interval:1,last:now-DAY,due:now};
  }
  Ikasi.saveJSON(KEYS.progress,migrated);
  return migrated;
}
function saveProgress(){ Ikasi.saveJSON(KEYS.progress,progress); }
function saveFavorites(){ Ikasi.saveJSON(KEYS.favorites,[...favorites]); }
function savePrefs(){
  prefsAll=Ikasi.loadJSON(KEYS.prefs,{});
  if(!prefsAll||typeof prefsAll!=="object")prefsAll={};
  prefsAll[LANG]={level:state.level,category:state.category,mode:state.mode,size:state.size};
  prefsAll.lastLang=LANG;
  Ikasi.saveJSON(KEYS.prefs,prefsAll);
}
function todayKey(date=new Date()){
  const y=date.getFullYear(), m=String(date.getMonth()+1).padStart(2,"0"), d=String(date.getDate()).padStart(2,"0");
  return `${y}-${m}-${d}`;
}
function normalize(c){
  const card=Object.assign({},c);
  card.idioma=LANGS[card.idioma]?card.idioma:LANG;
  card.nivel=LEVELS[card.nivel]?card.nivel:"A1";
  card.categoria=CATEGORIES.includes(card.categoria)?card.categoria:CATEGORIES[0];
  card.situacao=card.situacao||card.frente||"";
  card.frase=card.frase||card.verso||"";
  card.traducao=card.traducao||"";
  card.frente=card.frente||card.situacao;
  card.verso=card.verso||(card.frase+(card.traducao?" — "+card.traducao:""));
  card.explicacao=card.explicacao||"";
  card.dialogo=Array.isArray(card.dialogo)?card.dialogo:[];
  card.tom=card.tom||"neutro";
  card.alternativa=card.alternativa||"";
  card.nota=card.nota||"";
  return card;
}
function mergeCards(){
  const seen=new Set(); allCards=[];
  for(const raw of [...baseCards,...extraCards]){
    const card=normalize(raw);
    if(card.idioma!==LANG || !card.id || seen.has(card.id)) continue;
    seen.add(card.id); allCards.push(card);
  }
}
async function loadCards(){
  extraCards=Ikasi.loadJSON(KEYS.extra,[]);
  $("loadError").classList.add("hidden"); $("retryWrap").classList.add("hidden");
  $("totalInfo").textContent="Carregando cards…";
  try{
    const res=await fetch(`./data/cards-${LANG}.json`);
    if(!res.ok) throw new Error("HTTP "+res.status);
    const data=await res.json();
    baseCards=Array.isArray(data)?data:(data.cards||[]);
  }catch(e){
    baseCards=[];
    const el=$("loadError");
    el.classList.remove("hidden"); $("retryWrap").classList.remove("hidden");
    el.innerHTML="<strong>Não consegui carregar os cards agora.</strong> Confira sua conexão e tente de novo. Seus cards pessoais e seu progresso continuam salvos neste navegador.";
  }
  cardsReady=true;
  mergeCards(); renderAll(); renderResume(); maybeAutoStart();
}
let cardsReady=false, authReady=false, autoStartDone=false;
function maybeAutoStart(){
  if(autoStartDone||!cardsReady||!authReady||!allCards.length)return;
  const params=new URLSearchParams(location.search);
  const guided=params.get("inicio")==="guiado";
  const review=params.get("revisar")==="hoje";
  if(!guided&&!review)return;
  autoStartDone=true;
  history.replaceState(null,"",location.pathname+location.hash);
  if(review){
    const due=dueCards().slice(0,20);
    if(due.length){startSession(due,`${LANGS[LANG]} · revisar hoje`);return;}
    Ikasi.toast("Nada vencido para revisar agora. Começando uma sessão normal.");
  }
  if(guided){
    const prefs=Ikasi.getPrefs?Ikasi.getPrefs():{};
    const trailId=prefs&&prefs.onboarding?GOAL_TRAILS[prefs.onboarding.goal]:null;
    if(trailId&&trailCards(trailById(trailId)).length){startTrail(trailId);return;}
  }
  startSession();
}
document.addEventListener("ikasi:auth-state",event=>{
  authReady=Boolean(event.detail&&event.detail.signedIn&&event.detail.verified);
  maybeAutoStart();
});
function cardsFor(level,category){
  return allCards.filter(c=>(!level||c.nivel===level)&&(!category||category==="Todas"||c.categoria===category));
}
function plainTrailText(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function isPersonalCard(c){return Boolean(c.pessoal)||String(c.id||"").startsWith("pessoal-");}
function trailById(id){return TRAILS.find(t=>t.id===id)||null;}
function trailCards(trail){
  if(!trail)return [];
  return allCards.filter(c=>{
    if(isPersonalCard(c))return false;
    if(trail.category)return c.categoria===trail.category;
    return trail.keywords.test(plainTrailText(c.situacao+" "+c.traducao));
  });
}
function trailStats(trail){
  const pool=trailCards(trail); let known=0,due=0,studied=0;
  for(const c of pool){const p=progress[c.id]; if(!p)continue; studied++; if(p.status==="known")known++; if(isDue(c))due++;}
  return {total:pool.length,known,due,studied};
}
function buildTrailQueue(trail){
  const pool=trailCards(trail);
  const levelOrder=Object.keys(LEVELS);
  const due=pool.filter(isDue).sort((a,b)=>(progress[a.id].due||0)-(progress[b.id].due||0));
  const unseen=pool.filter(c=>!progress[c.id])
    .sort((a,b)=>levelOrder.indexOf(a.nivel)-levelOrder.indexOf(b.nivel));
  const later=pool.filter(c=>progress[c.id]&&!isDue(c)).sort((a,b)=>(progress[a.id].due||0)-(progress[b.id].due||0));
  const seen=new Set(); const queue=[];
  for(const c of [...due,...unseen,...later]){ if(seen.has(c.id))continue; seen.add(c.id); queue.push(c); }
  return queue.slice(0,Math.min(state.size,pool.length));
}
function startTrail(trailId){
  const trail=trailById(trailId); if(!trail)return;
  const queue=buildTrailQueue(trail);
  if(!queue.length){Ikasi.toast("Não há cards nesta trilha agora.");return;}
  startSession(queue,`${LANGS[LANG]} · trilha ${trail.name} · ${modeName(state.mode)}`,trail.id);
}
function renderTrails(){
  const wrap=$("trails"); if(!wrap)return;
  const prefs=Ikasi.getPrefs?Ikasi.getPrefs():prefsAll;
  const goalTrailId=prefs&&prefs.onboarding?GOAL_TRAILS[prefs.onboarding.goal]:null;
  const note=$("trailGoalNote");
  if(note){
    const goalTrail=trailById(goalTrailId);
    note.textContent=goalTrail
      ? `Seu objetivo no início guiado foi “${prefs.onboarding.goal}”: a trilha ${goalTrail.name} está marcada para você.`
      : "";
  }
  wrap.innerHTML=TRAILS.map(trail=>{
    const s=trailStats(trail);
    const pct=s.total?Math.round(s.known/s.total*100):0;
    return `<article class="trail-card${trail.id===goalTrailId?" trail-goal":""}">
      <h3>${esc(trail.name)}${trail.id===goalTrailId?' <span class="badge accent">Seu objetivo</span>':""}</h3>
      <p class="note">${esc(trail.desc)}</p>
      <p class="trail-count">${s.total} cards · ${s.studied} estudados · ${s.known} já sei · ${s.due} para revisar hoje</p>
      <div class="bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
      <button class="btn accent" type="button" data-trail="${trail.id}" ${s.total?"":"disabled"}>Estudar a trilha ${esc(trail.name)}</button>
    </article>`;
  }).join("");
  wrap.querySelectorAll("[data-trail]").forEach(btn=>btn.addEventListener("click",()=>startTrail(btn.dataset.trail)));
}
function isDue(card){ const p=progress[card.id]; return !!(p&&p.due&&p.due<=Date.now()); }
function dueCards(){ return allCards.filter(isDue).sort((a,b)=>(progress[a.id].due||0)-(progress[b.id].due||0)); }
function levelStats(level){
  const pool=cardsFor(level,"Todas"); let known=0,review=0,due=0,studied=0;
  for(const c of pool){ const p=progress[c.id]; if(!p)continue; studied++; if(p.status==="known")known++; if(p.status==="review")review++; if(isDue(c))due++; }
  return {total:pool.length,known,review,due,studied};
}
function languageStats(){
  let known=0,review=0,due=0,studied=0;
  for(const c of allCards){ const p=progress[c.id]; if(!p)continue; studied++; if(p.status==="known")known++; if(p.status==="review")review++; if(isDue(c))due++; }
  return {total:allCards.length,known,review,due,studied,favorites:allCards.filter(c=>favorites.has(c.id)).length};
}
function streak(){
  let count=0; const cursor=new Date();
  if(!activity.dates[todayKey(cursor)]) cursor.setDate(cursor.getDate()-1);
  while(activity.dates[todayKey(cursor)]>0){ count++; cursor.setDate(cursor.getDate()-1); }
  return count;
}
function renderAll(){
  const personalHere=extraCards.filter(c=>normalize(c).idioma===LANG).length;
  $("totalInfo").textContent=allCards.length
    ? `${allCards.length.toLocaleString("pt-BR")} cards de ${LANGS[LANG].toLowerCase()} disponíveis${personalHere?` (${personalHere} pessoais na sua conta)`:""}. Sessões curtas, com progresso sincronizado.`
    : "Nenhum card carregado ainda.";
  renderStats(); renderLevels(); renderCategories(); renderModes(); renderSizes(); updatePoolInfo(); renderTrails(); renderPersonal(); renderSearch();
}
function renderStats(){
  const s=languageStats(); const today=activity.dates[todayKey()]||0; const goal=Ikasi.dailyGoal?Ikasi.dailyGoal():10;
  $("statDue").textContent=s.due;
  $("statKnown").textContent=s.known;
  $("statStudied").textContent=s.studied;
  $("statStreak").textContent=streak();
  $("goalText").textContent=`Meta de hoje: ${Math.min(today,goal)} de ${goal} cards`;
  $("goalBar").style.width=Math.min(100,today/goal*100)+"%";
  $("goalBarWrap").setAttribute("aria-valuemax",String(goal));
  $("goalBarWrap").setAttribute("aria-valuenow",String(Math.min(today,goal)));
  $("dueBtn").disabled=s.due===0;
  $("dueBtn").textContent=s.due?`Revisar ${Math.min(s.due,20)} de hoje`:"Nada para revisar hoje";
  $("favoritesBtn").disabled=s.favorites===0;
  $("favoritesBtn").textContent=s.favorites?`Estudar ${Math.min(s.favorites,20)} favoritos`:"Sem favoritos ainda";
  updateQuickStart();
  if(allCards.length)renderTrails();
}
function modeName(mode){ return {say:"Como dizer?",understand:"Entender",listen:"Escutar",type:"Digitar",speak:"Falar"}[mode]||"Como dizer?"; }
function updateQuickStart(){
  $("quickStart").textContent=`Começar: ${LANGS[LANG]} · ${state.level} · ${state.category} · ${state.size} cards`;
  $("quickStart").disabled=allCards.length===0;
}
function renderLevels(){
  $("levels").innerHTML=Object.keys(LEVELS).map(lv=>{
    const p=levelStats(lv); const pct=p.total?Math.round(p.known/p.total*100):0;
    return `<button class="level" data-level="${lv}" aria-pressed="${state.level===lv}" type="button">
      <div class="code">${lv}</div><div class="name">${LEVELS[lv].name}</div>
      <div class="desc">${LEVELS[lv].desc}</div>
      <div class="meta"><span>${p.total} cards</span><span>${p.known} sei · ${p.due} para hoje</span></div>
      <div class="bar" aria-hidden="true"><i style="width:${pct}%"></i></div></button>`;
  }).join("");
  document.querySelectorAll(".level").forEach(b=>b.addEventListener("click",()=>{
    state.level=b.dataset.level; savePrefs(); renderLevels(); renderCategories(); updatePoolInfo();
  }));
}
function renderCategories(){
  $("categories").innerHTML=["Todas",...CATEGORIES].map(c=>{
    const n=cardsFor(state.level,c).length;
    return `<button class="chip" data-cat="${esc(c)}" aria-pressed="${state.category===c}" type="button">${esc(c)} (${n})</button>`;
  }).join("");
  document.querySelectorAll("#categories .chip").forEach(b=>b.addEventListener("click",()=>{
    state.category=b.dataset.cat; savePrefs(); renderCategories(); updatePoolInfo();
  }));
}
function renderModes(){
  document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===state.mode)));
}
function renderSizes(){
  document.querySelectorAll("[data-size]").forEach(b=>b.setAttribute("aria-pressed",String(parseInt(b.dataset.size,10)===state.size)));
}
function updatePoolInfo(){
  const pool=cardsFor(state.level,state.category); const n=Math.min(state.size,pool.length);
  $("poolInfo").textContent=pool.length
    ? `${LANGS[LANG]} · ${state.level} · ${state.category} · ${modeName(state.mode)}: sessão de ${n} card${n>1?"s":""}.`
    : "Nenhum card nesta seleção. Escolha outro nível ou categoria.";
  $("startBtn").disabled=pool.length===0;
  updateQuickStart();
}
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{
  state.mode=b.dataset.mode; savePrefs(); renderModes(); updatePoolInfo();
}));
document.querySelectorAll("[data-size]").forEach(b=>b.addEventListener("click",()=>{
  state.size=parseInt(b.dataset.size,10); savePrefs(); renderSizes(); updatePoolInfo();
}));

/* ---------- Sessões e revisão inteligente ---------- */
function shuffle(a){ const x=[...a]; for(let i=x.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [x[i],x[j]]=[x[j],x[i]]; } return x; }
function buildQueue(){
  const pool=cardsFor(state.level,state.category);
  const due=pool.filter(isDue).sort((a,b)=>(progress[a.id].due||0)-(progress[b.id].due||0));
  const unseen=shuffle(pool.filter(c=>!progress[c.id]));
  const later=pool.filter(c=>progress[c.id]&&!isDue(c)).sort((a,b)=>(progress[a.id].due||0)-(progress[b.id].due||0));
  return [...due,...unseen,...later].slice(0,Math.min(state.size,pool.length));
}
function startSession(queueOverride,label,trailId){
  const queue=queueOverride||buildQueue();
  if(!queue.length){ Ikasi.toast("Não há cards para esta sessão."); return; }
  session={queue,idx:0,known:0,review:0,counts:{again:0,hard:0,good:0,easy:0},evaluated:0,requeued:{},attempt:null,reviewCards:[],revealed:false,history:[],trail:trailId||null,label:label||`${LANGS[LANG]} · ${state.level} · ${state.category} · ${modeName(state.mode)}`,startedAt:Date.now()};
  saveSessionState(); showStudy(); showCard();
}
function showStudy(){
  $("homeView").classList.add("hidden"); $("summaryView").classList.add("hidden"); $("studyView").classList.remove("hidden");
  $("sessionInfo").textContent=session.label;
  window.scrollTo({top:0,behavior:"smooth"});
}
function badges(c){
  return `<div class="badges"><span class="badge accent">${esc(c.nivel)}</span><span class="badge">${esc(c.categoria)}</span><span class="badge">${esc(LANGS[c.idioma])}</span>${c.pessoal?'<span class="badge personal">Card pessoal</span>':""}${isDue(c)?'<span class="badge">Revisão de hoje</span>':""}</div>`;
}
function sayThis(c){
  if(!c.traducao)return "";
  return `<div class="say-this"><span class="say-label">Diga</span> <span class="say-text">${esc(c.traducao)}</span></div>`;
}
function translationHint(c){
  if(!c.traducao)return "";
  return `<div class="hint-translation"><button class="btn ghost small" type="button" data-hint aria-expanded="false">Ver tradução (dica)</button><div class="hidden" data-hint-text>${sayThis(c)}</div></div>`;
}
function favoriteButton(c){
  const fav=favorites.has(c.id);
  return `<button class="btn ghost small" type="button" data-favorite="${esc(c.id)}" aria-pressed="${fav}">${fav?"Favorito":"Favoritar"}</button>`;
}
function bindCardButtons(card){
  document.querySelectorAll("[data-favorite]").forEach(btn=>btn.addEventListener("click",()=>{
    toggleFavorite(btn.dataset.favorite);
    if(session) showCard(session.revealed);
    renderStats(); renderSearch();
  }));
  document.querySelectorAll("[data-report]").forEach(btn=>btn.addEventListener("click",()=>openReport(card)));
  document.querySelectorAll("[data-hint]").forEach(btn=>btn.addEventListener("click",()=>{const box=btn.parentElement.querySelector("[data-hint-text]");const open=box.classList.toggle("hidden")===false;btn.setAttribute("aria-expanded",String(open));btn.textContent=open?"Esconder tradução":"Ver tradução (dica)";}));
  document.querySelectorAll("[data-speak]").forEach(btn=>btn.addEventListener("click",()=>speakCard(card,btn.dataset.speak,btn)));
}
function toggleFavorite(id){
  if(favorites.has(id)){ favorites.delete(id); Ikasi.toast("Removido dos favoritos."); }
  else{ favorites.add(id); Ikasi.toast("Adicionado aos favoritos."); }
  saveFavorites();
}
function showCard(keepRevealed=false){
  const c=session.queue[session.idx]; if(!c)return;
  session.revealed=!!keepRevealed;
  const total=session.queue.length;
  $("progressText").textContent=`Card ${session.idx+1} de ${total}`;
  const pct=Math.round(session.idx/total*100);
  $("progressPct").textContent=pct+"%";
  $("progressBar").style.width=pct+"%";
  $("progressBarWrap").setAttribute("aria-valuenow",String(pct));
  $("undoBtn").disabled=session.history.length===0;
  if(!session.revealed){
    $("evalBtns").classList.add("hidden");
    $("flipBtn").classList.toggle("hidden",state.mode==="type"||state.mode==="speak");
    let front="";
    if(state.mode==="say"){
      front=`${badges(c)}<p class="section-label">Situação</p><p class="front-text">${esc(c.situacao||c.frente)}</p>
        ${sayThis(c)}
        <p class="note">Pense ou fale em voz alta como você diria isso em ${LANGS[LANG].toLowerCase()}. Depois veja a resposta.</p>
        <div class="card-actions">${favoriteButton(c)}</div>`;
    }else if(state.mode==="understand"){
      front=`${badges(c)}<p class="section-label">O que isso significa?</p><p class="phrase-main">${esc(c.frase)}</p>
        ${c.idioma==="ko"&&c.nota?`<p class="romanization">${esc(c.nota.split("·")[0])}</p>`:""}
        <p class="note">Contexto: ${esc(c.categoria.toLowerCase())}. Tente entender antes de ver a resposta. Se travar, use a dica.</p>
        ${translationHint(c)}
        <div class="card-actions"><button class="btn ghost small" type="button" data-speak="normal">Ouvir</button>${favoriteButton(c)}</div>`;
    }else if(state.mode==="type"){
      front=`${badges(c)}<p class="section-label">Situação</p><p class="front-text">${esc(c.situacao||c.frente)}</p>
        ${sayThis(c)}
        <label for="typeInput">Digite a frase em ${LANGS[LANG].toLowerCase()}</label>
        <input class="type-input" id="typeInput" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Escreva do seu jeito; acentos e pontuação não precisam ser perfeitos">
        <p class="note">Confira com Enter ou no botão. Se houver uma forma natural alternativa no card, ela também é aceita.</p>
        <div class="card-actions"><button class="btn accent" type="button" data-check-type>Conferir</button>
        <button class="btn ghost" type="button" data-show-answer>Não sei, ver resposta</button>${favoriteButton(c)}</div>
        <p class="note" data-type-status role="status"></p>`;
    }else if(state.mode==="speak"){
      const srSupported=Boolean(window.SpeechRecognition||window.webkitSpeechRecognition);
      const recordSupported=Boolean(window.MediaRecorder&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
      front=`${badges(c)}<p class="section-label">Situação</p><p class="front-text">${esc(c.situacao||c.frente)}</p>
        ${sayThis(c)}
        <p class="note">Fale a frase em ${LANGS[LANG].toLowerCase()} em voz alta. O microfone só é pedido quando você tocar em falar ou gravar.</p>
        ${srSupported?`<div class="card-actions"><button class="btn accent" type="button" data-speak-start>Falar agora</button>
        ${recordSupported?'<button class="btn ghost" type="button" data-record-start>Gravar e ouvir minha voz</button>':""}
        <button class="btn ghost" type="button" data-show-answer>Ver resposta</button>${favoriteButton(c)}</div>`
        :`<div class="feedback feedback-close"><strong>Este navegador não oferece reconhecimento de voz.</strong><br>Você ainda pode gravar e ouvir sua própria voz para comparar, ou continuar em outro modo sem travar a sessão.</div>
        <div class="card-actions">${recordSupported?'<button class="btn accent" type="button" data-record-start>Gravar e ouvir minha voz</button>':""}
        <button class="btn ghost" type="button" data-switch-mode="say">Continuar em Como dizer?</button>
        <button class="btn ghost" type="button" data-switch-mode="type">Continuar em Digitar</button>
        <button class="btn ghost" type="button" data-show-answer>Ver resposta</button>${favoriteButton(c)}</div>`}
        <p class="note" data-speak-status role="status"></p>
        <div data-record-area></div>
        <p class="note">Privacidade: o reconhecimento de voz é do seu navegador/aparelho e pode enviar o áudio ao serviço do navegador para transcrever. O Izuna não guarda gravações nem transcrições na sua conta.</p>`;
    }else{
      front=`${badges(c)}<p class="section-label">Escute e tente entender</p><p class="front-text">Ouça a frase sem ler.</p>
        <p class="note">Contexto: ${esc(c.categoria.toLowerCase())}. Você pode ouvir quantas vezes quiser. Se travar, use a dica.</p>
        ${translationHint(c)}
        <div class="card-actions"><button class="btn accent" type="button" data-speak="normal">Ouvir frase</button>
        <button class="btn ghost" type="button" data-speak="slow">Ouvir devagar</button>${favoriteButton(c)}</div>`;
    }
    $("cardBox").innerHTML=front;
  }else{
    renderBack(c);
  }
  bindCardButtons(c);
  bindAttemptControls(c);
}
function renderBack(c){
  $("flipBtn").classList.add("hidden"); $("evalBtns").classList.remove("hidden");
  updateGradeButtons(c);
  const dialogue=c.dialogo.length?`<p class="section-label">Minidiálogo</p><div class="dialogue">${c.dialogo.map(d=>`<p>${esc(d[0])}<br><span class="tr">${esc(d[1]||"")}</span></p>`).join("")}</div>`:"";
  $("cardBox").innerHTML=`${badges(c)}${feedbackHTML(c)}
    <p class="phrase-main">${esc(c.frase)}</p>
    ${c.idioma==="ko"&&c.nota?`<p class="romanization">${esc(c.nota.split("·")[0])}</p>`:""}
    ${c.traducao?`<p class="translation-main">${esc(c.traducao)}</p>`:""}
    <div class="card-actions">
      <button class="btn ghost small" type="button" data-speak="normal">Ouvir</button>
      <button class="btn ghost small" type="button" data-speak="slow">Ouvir devagar</button>
      ${c.dialogo.length?'<button class="btn ghost small" type="button" data-speak="dialogue">Ouvir diálogo</button>':""}
      ${favoriteButton(c)}
      <button class="btn ghost small" type="button" data-report="${esc(c.id)}">Reportar erro</button>
    </div>
    ${c.explicacao?`<p class="section-label">Quando usar</p><p>${esc(c.explicacao)}</p>`:""}
    <details class="more">
      <summary>Ver minidiálogo e detalhes</summary>
      ${dialogue}
      <p class="section-label">Tom</p><p>${esc(c.tom)}</p>
      ${c.alternativa?`<p class="section-label">Também dá para dizer</p><p>${esc(c.alternativa)}</p>`:""}
      ${c.nota?`<p class="section-label">Observação</p><p>${esc(c.nota)}</p>`:""}
      <p class="note">Código do card: ${esc(c.id)}</p>
    </details>`;
}
function flip(){
  if(!session||session.revealed)return;
  stopAttemptMedia();
  session.attempt=null;
  session.revealed=true; showCard(true);
}

/* ---------- Comparação tolerante (Digitar e Falar) ---------- */
const CONTRACTIONS={
  "i'm":"i am","you're":"you are","he's":"he is","she's":"she is","it's":"it is","we're":"we are","they're":"they are",
  "i've":"i have","you've":"you have","we've":"we have","they've":"they have","i'll":"i will","you'll":"you will",
  "we'll":"we will","they'll":"they will","i'd":"i would","you'd":"you would","we'd":"we would","they'd":"they would",
  "don't":"do not","doesn't":"does not","didn't":"did not","can't":"cannot","couldn't":"could not","won't":"will not",
  "wouldn't":"would not","shouldn't":"should not","isn't":"is not","aren't":"are not","wasn't":"was not","weren't":"were not",
  "haven't":"have not","hasn't":"has not","hadn't":"had not","that's":"that is","there's":"there is","here's":"here is",
  "what's":"what is","let's":"let us","ain't":"is not","gonna":"going to","wanna":"want to"
};
function normalizeAnswer(text){
  let t=String(text||"").toLowerCase().replace(/[’‘]/g,"'");
  t=t.normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  for(const [from,to] of Object.entries(CONTRACTIONS)){
    t=t.replace(new RegExp("\\b"+from+"\\b","g"),to);
    const bare=from.replace("'","");
    if(bare!==from)t=t.replace(new RegExp("\\b"+bare+"\\b","g"),to);
  }
  t=t.replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();
  if(LANG==="ko")t=t.replace(/\s+/g,"");
  return t;
}
function expectedAnswers(card){
  const out=[];
  for(const raw of [card.frase,card.alternativa]){
    let value=String(raw||"").trim();
    if(!value)continue;
    if(card.traducao&&value.endsWith("— "+card.traducao))value=value.slice(0,-(card.traducao.length+2)).trim();
    else if(card.traducao&&value.endsWith("- "+card.traducao))value=value.slice(0,-(card.traducao.length+2)).trim();
    if(value&&!out.includes(value))out.push(value);
  }
  return out;
}
function editDistance(a,b){
  const m=a.length,n=b.length;
  if(!m)return n; if(!n)return m;
  let prev=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){
    const cur=[i];
    for(let j=1;j<=n;j++){
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    }
    prev=cur;
  }
  return prev[n];
}
function similarity(a,b){
  if(!a||!b)return 0;
  if(a===b)return 1;
  const ratio=1-editDistance(a,b)/Math.max(a.length,b.length);
  const tokensA=new Set(a.split(" ").filter(Boolean)),tokensB=new Set(b.split(" ").filter(Boolean));
  let overlap=0;
  if(LANG!=="ko"&&tokensA.size&&tokensB.size){
    let hits=0; tokensA.forEach(t=>{if(tokensB.has(t))hits++;});
    overlap=hits/Math.max(tokensA.size,tokensB.size);
  }
  return Math.max(ratio,overlap);
}
function compareAnswer(input,card){
  const heard=normalizeAnswer(input);
  const expected=expectedAnswers(card);
  if(!heard)return {result:"empty",score:0,matched:null,alternative:false};
  let best={result:"different",score:0,matched:expected[0]||"",alternative:false};
  expected.forEach((candidate,index)=>{
    const norm=normalizeAnswer(candidate);
    const score=similarity(heard,norm);
    if(heard===norm){
      best={result:"exact",score:1,matched:candidate,alternative:index>0};
    }else if(best.result!=="exact"&&score>best.score){
      best={result:score>=0.8?"close":"different",score,matched:candidate,alternative:index>0};
    }
  });
  return best;
}
function feedbackHTML(card){
  const attempt=session&&session.attempt;
  if(!attempt)return "";
  if(attempt.kind==="record"){
    return `<div class="feedback feedback-close"><strong>Ouça sua gravação e compare.</strong><br>
      <span class="note">A frase de referência está logo abaixo; use o botão Ouvir para comparar com a voz escolhida. A gravação fica só nesta tela e some ao sair do card.</span></div>`;
  }
  const verb=attempt.kind==="speak"?"O navegador entendeu":"Você escreveu";
  if(attempt.result==="exact"){
    return `<div class="feedback feedback-good"><strong>Acertou.</strong> ${attempt.alternative?"Sua forma também é natural e está aceita neste card.":"É isso mesmo."}<br>
      <span class="note">${verb}: “${esc(attempt.input)}”</span></div>`;
  }
  if(attempt.result==="close"){
    return `<div class="feedback feedback-close"><strong>Quase lá.</strong> Compare com a frase abaixo e veja o detalhe que faltou; variação natural não é erro grave.<br>
      <span class="note">${verb}: “${esc(attempt.input)}”</span></div>`;
  }
  return `<div class="feedback feedback-different"><strong>Compare com a frase.</strong> Sua tentativa foi um bom começo; veja a forma natural abaixo e tente de novo na revisão.<br>
    <span class="note">${verb}: “${esc(attempt.input)}”</span></div>`;
}
function revealWithAttempt(attempt){
  if(!session||session.revealed)return;
  stopAttemptMedia();
  session.attempt=attempt;
  session.revealed=true;
  showCard(true);
}

/* ---------- Falar: reconhecimento e gravação ---------- */
let activeRecognition=null,activeRecorder=null,activeStream=null,activeAudioUrl=null;
function stopAttemptMedia(){
  if(activeRecognition){try{activeRecognition.abort();}catch(e){} activeRecognition=null;}
  if(activeRecorder&&activeRecorder.state!=="inactive"){try{activeRecorder.stop();}catch(e){}}
  activeRecorder=null;
  if(activeStream){activeStream.getTracks().forEach(t=>t.stop());activeStream=null;}
  if(activeAudioUrl){URL.revokeObjectURL(activeAudioUrl);activeAudioUrl=null;}
}
function recognitionLocale(){
  return LANG==="es"?"es-MX":Ikasi.defaultLocale(LANG);
}
function bindAttemptControls(card){
  if(!session||session.revealed)return;
  const typeInput=$("typeInput");
  if(typeInput){
    const check=()=>{
      const value=typeInput.value.trim();
      if(!value){
        const st=document.querySelector("[data-type-status]");
        if(st)st.textContent="Digite uma tentativa ou toque em “Não sei, ver resposta”.";
        typeInput.focus(); return;
      }
      const cmp=compareAnswer(value,card);
      revealWithAttempt({kind:"type",input:value,result:cmp.result,alternative:cmp.alternative});
    };
    const btn=document.querySelector("[data-check-type]");
    if(btn)btn.addEventListener("click",check);
    typeInput.addEventListener("keydown",e=>{
      if(e.key==="Enter"){e.preventDefault();check();}
    });
    setTimeout(()=>{if(document.contains(typeInput))typeInput.focus();},60);
  }
  document.querySelectorAll("[data-show-answer]").forEach(b=>b.addEventListener("click",flip));
  document.querySelectorAll("[data-switch-mode]").forEach(b=>b.addEventListener("click",()=>{
    state.mode=b.dataset.switchMode; savePrefs(); renderModes(); updatePoolInfo();
    session.attempt=null; showCard(false);
  }));
  const speakBtn=document.querySelector("[data-speak-start]");
  if(speakBtn)speakBtn.addEventListener("click",()=>startRecognition(card,speakBtn,false));
  const recordBtn=document.querySelector("[data-record-start]");
  if(recordBtn)recordBtn.addEventListener("click",()=>toggleRecording(card,recordBtn));
}
function startRecognition(card,button,retried){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  const status=document.querySelector("[data-speak-status]");
  const setStatus=t=>{if(status)status.textContent=t;};
  if(!SR){
    setStatus("Este navegador não oferece reconhecimento de voz. Grave e ouça sua voz, ou continue em Como dizer?/Digitar.");
    return;
  }
  if(activeRecognition){try{activeRecognition.stop();}catch(e){} return;}
  let recognition;
  try{recognition=new SR();}catch(e){
    setStatus("Não consegui iniciar o reconhecimento de voz neste navegador. Grave e ouça sua voz, ou continue em outro modo.");
    return;
  }
  activeRecognition=recognition;
  recognition.lang=retried&&LANG==="es"?"es-419":recognitionLocale();
  recognition.interimResults=true;
  recognition.maxAlternatives=3;
  recognition.continuous=false;
  let finalText="",alternatives=[],settled=false,errored=false;
  const original=button.textContent;
  button.textContent="Ouvindo… toque para parar";
  button.setAttribute("aria-pressed","true");
  setStatus("Ouvindo. Fale a frase agora.");
  recognition.onresult=event=>{
    let interim="";
    for(let i=event.resultIndex;i<event.results.length;i++){
      const result=event.results[i];
      if(result.isFinal){
        finalText+=result[0].transcript;
        for(let j=0;j<result.length;j++)alternatives.push(result[j].transcript);
      }else interim+=result[0].transcript;
    }
    if(interim)setStatus("Ouvindo: “"+interim+"”");
  };
  recognition.onerror=event=>{
    errored=true;
    const code=event.error||"";
    if(code==="language-not-supported"&&LANG==="es"&&!retried){
      activeRecognition=null;
      button.textContent=original; button.removeAttribute("aria-pressed");
      startRecognition(card,button,true);
      return;
    }
    const messages={
      "not-allowed":"O microfone foi bloqueado. Permita o microfone nas configurações do navegador ou grave/continue em outro modo.",
      "service-not-allowed":"O navegador bloqueou o reconhecimento de voz. Grave e ouça sua voz, ou continue em Como dizer?/Digitar.",
      "no-speech":"Não ouvi nada. Toque em Falar agora e tente de novo, um pouco mais perto do microfone.",
      "audio-capture":"Não encontrei um microfone disponível. Confira o aparelho ou continue em outro modo.",
      "network":"O reconhecimento de voz precisa de internet neste navegador e a conexão falhou. Grave e ouça sua voz, ou continue em outro modo.",
      "aborted":"Reconhecimento interrompido. Toque em Falar agora para tentar de novo."
    };
    setStatus(messages[code]||"O reconhecimento de voz falhou agora. Grave e ouça sua voz, ou continue em Como dizer?/Digitar.");
  };
  recognition.onend=()=>{
    if(activeRecognition===recognition)activeRecognition=null;
    button.textContent=original; button.removeAttribute("aria-pressed");
    if(settled)return; settled=true;
    const candidates=[finalText,...alternatives].map(t=>String(t||"").trim()).filter(Boolean);
    if(candidates.length){
      let best=null;
      for(const candidate of candidates){
        const cmp=compareAnswer(candidate,card);
        if(!best||cmp.score>best.cmp.score)best={candidate,cmp};
      }
      revealWithAttempt({kind:"speak",input:best.candidate,result:best.cmp.result,alternative:best.cmp.alternative});
    }else if(!errored){
      setStatus("Não ouvi uma frase completa. Toque em Falar agora e tente de novo, ou grave e ouça sua voz.");
    }
  };
  try{recognition.start();}
  catch(e){
    activeRecognition=null;
    button.textContent=original; button.removeAttribute("aria-pressed");
    setStatus("Não consegui iniciar o reconhecimento de voz. Grave e ouça sua voz, ou continue em outro modo.");
  }
}
async function toggleRecording(card,button){
  const status=document.querySelector("[data-speak-status]");
  const area=document.querySelector("[data-record-area]");
  const setStatus=t=>{if(status)status.textContent=t;};
  if(activeRecorder&&activeRecorder.state!=="inactive"){
    activeRecorder.stop();
    return;
  }
  if(!window.MediaRecorder||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
    setStatus("Este navegador não oferece gravação de voz aqui. Continue em Como dizer? ou Digitar.");
    return;
  }
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
  }catch(e){
    setStatus("O microfone foi bloqueado ou não está disponível. Permita o microfone nas configurações do navegador ou continue em Como dizer?/Digitar.");
    return;
  }
  activeStream=stream;
  const chunks=[];
  let recorder;
  try{recorder=new MediaRecorder(stream);}
  catch(e){
    stream.getTracks().forEach(t=>t.stop()); activeStream=null;
    setStatus("Não consegui gravar neste navegador. Continue em Como dizer? ou Digitar.");
    return;
  }
  activeRecorder=recorder;
  const original=button.textContent;
  button.textContent="Parar gravação";
  button.setAttribute("aria-pressed","true");
  setStatus("Gravando. Fale a frase e toque em Parar gravação.");
  recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
  recorder.onstop=()=>{
    button.textContent=original; button.removeAttribute("aria-pressed");
    if(activeStream){activeStream.getTracks().forEach(t=>t.stop());activeStream=null;}
    if(activeRecorder===recorder)activeRecorder=null;
    if(!area||!document.contains(area))return;
    if(activeAudioUrl)URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType||"audio/webm"}));
    area.innerHTML=`<p class="section-label">Sua voz</p>
      <audio class="record-playback" controls src="${activeAudioUrl}"></audio>
      <div class="card-actions"><button class="btn accent" type="button" data-record-compare>Ver resposta e comparar</button></div>`;
    const compareBtn=area.querySelector("[data-record-compare]");
    if(compareBtn)compareBtn.addEventListener("click",()=>{
      const url=activeAudioUrl; activeAudioUrl=null;
      revealWithAttempt({kind:"record",input:"",result:"recorded",alternative:false});
      const box=$("cardBox");
      if(box&&url){
        const div=document.createElement("div");
        div.innerHTML=`<p class="section-label">Sua gravação</p><audio class="record-playback" controls src="${url}"></audio>`;
        box.appendChild(div);
        activeAudioUrl=url;
      }
    });
    setStatus("Gravação pronta. Ouça sua voz e depois compare com a resposta.");
  };
  recorder.start();
}

/* ---------- Revisão em quatro avaliações ---------- */
const GRADES=["again","hard","good","easy"];
const GRADE_LABELS={again:"Errei",hard:"Difícil",good:"Bom",easy:"Fácil"};
function scheduleFor(previous,grade){
  const cur=previous&&Number(previous.interval)>0?Number(previous.interval):0;
  if(grade==="again")return 0;
  if(grade==="hard"){
    if(cur<=1)return 1;
    return Math.min(60,Math.max(2,Math.round(cur*1.2)));
  }
  const steps=[1,3,7,14,30,60];
  let good=steps.find(step=>step>cur);
  if(good===undefined)good=Math.min(90,Math.round(cur*1.5));
  if(!previous||cur===0)good=3;
  if(grade==="good")return good;
  return Math.min(120,Math.max(good+1,Math.round(cur*2.5),previous&&cur>0?0:7));
}
function gradeWhenLabel(interval){
  if(interval<=0)return "hoje de novo";
  if(interval===1)return "amanhã";
  return "em "+interval+" dias";
}
function updateGradeButtons(card){
  document.querySelectorAll("[data-grade]").forEach(btn=>{
    const grade=btn.dataset.grade;
    const when=btn.querySelector("[data-grade-when]");
    if(when)when.textContent=gradeWhenLabel(scheduleFor(progress[card.id]||null,grade));
  });
}
window.IkasiLanguageTest={normalizeAnswer,compareAnswer,scheduleFor,gradeWhenLabel,expectedAnswers,TRAILS,trailById,trailCards,trailStats,buildTrailQueue,reportSpamState};

function evaluate(grade){
  if(!session||!session.revealed||!GRADES.includes(grade))return;
  stopAttemptMedia();
  const c=session.queue[session.idx];
  const previous=progress[c.id]?Object.assign({},progress[c.id]):null;
  session.history.push({
    idx:session.idx,known:session.known,review:session.review,
    counts:Object.assign({},session.counts),evaluated:session.evaluated,
    queueIds:session.queue.map(x=>x.id),requeued:Object.assign({},session.requeued),
    reviewIds:session.reviewCards.map(x=>x.id),cardId:c.id,previous,date:todayKey(),
    attempt:session.attempt?Object.assign({},session.attempt):null
  });
  const interval=scheduleFor(previous,grade); const now=Date.now();
  progress[c.id]={
    status:(grade==="good"||grade==="easy")?"known":"review",
    grade,
    reps:(previous&&previous.reps?previous.reps:0)+1,
    lapses:(previous&&previous.lapses?previous.lapses:0)+(grade==="again"?1:0),
    interval,last:now,due:grade==="again"?now+10*60*1000:now+interval*DAY
  };
  saveProgress();
  activity.dates[todayKey()]=(activity.dates[todayKey()]||0)+1;
  Ikasi.saveJSON(KEYS.activity,activity);
  session.counts[grade]++;
  session.evaluated++;
  if(grade==="good"||grade==="easy")session.known++;
  else{
    session.review++;
    if(!session.reviewCards.some(x=>x.id===c.id))session.reviewCards.push(c);
  }
  session.attempt=null;
  session.idx++;
  if(grade==="again"&&!session.requeued[c.id]){
    session.requeued[c.id]=1;
    const insertAt=Math.min(session.queue.length,session.idx+3);
    session.queue.splice(insertAt,0,c);
  }
  saveSessionState(); renderStats();
  if(session.idx>=session.queue.length)endSession(); else showCard();
}
function undo(){
  if(!session||!session.history.length)return;
  stopAttemptMedia();
  const snap=session.history.pop();
  if(snap.previous)progress[snap.cardId]=snap.previous; else delete progress[snap.cardId];
  saveProgress();
  if(activity.dates[snap.date]>0)activity.dates[snap.date]--;
  Ikasi.saveJSON(KEYS.activity,activity);
  const byId=new Map(allCards.map(c=>[c.id,c]));
  if(Array.isArray(snap.queueIds)){
    const queue=snap.queueIds.map(id=>byId.get(id)).filter(Boolean);
    if(queue.length)session.queue=queue;
  }
  session.idx=snap.idx; session.known=snap.known; session.review=snap.review;
  session.counts=snap.counts||{again:snap.review||0,hard:0,good:snap.known||0,easy:0};
  session.evaluated=typeof snap.evaluated==="number"?snap.evaluated:(snap.known||0)+(snap.review||0);
  session.requeued=snap.requeued||{};
  session.attempt=snap.attempt||null;
  session.reviewCards=snap.reviewIds.map(id=>byId.get(id)).filter(Boolean);
  saveSessionState(); renderStats(); showCard(true);
  Ikasi.toast("Avaliação desfeita.");
}
function endSession(){
  stopAttemptMedia();
  try{localStorage.removeItem(KEYS.session);}catch(e){}
  activity.sessions=(activity.sessions||0)+1; Ikasi.saveJSON(KEYS.activity,activity);
  $("studyView").classList.add("hidden");
  const s=$("summaryView"); s.classList.remove("hidden");
  const total=session.evaluated||session.queue.length; const minutes=Math.max(1,Math.round((Date.now()-session.startedAt)/60000));
  const counts=session.counts||{again:session.review||0,hard:0,good:session.known||0,easy:0};
  const recommendation=session.review===0
    ? "Você foi bem em tudo nesta sessão. Que tal tentar outra categoria, o próximo nível ou os modos Digitar e Falar?"
    : session.review>=Math.ceil(total/2)
      ? "Vale repetir os cards marcados como Errei ou Difícil agora, enquanto eles estão frescos na memória."
      : "Bom ritmo. Cada card volta na data combinada com a sua avaliação: Errei hoje, Difícil mais cedo, Bom e Fácil mais espaçados.";
  const goal=Ikasi.dailyGoal?Ikasi.dailyGoal():10; const todayCount=activity.dates[todayKey()]||0;
  const trail=session.trail?trailById(session.trail):null;
  s.innerHTML=`<h2 tabindex="-1" id="summaryTitle">Sessão concluída</h2>
    ${trail?`<p class="note">Trilha ${esc(trail.name)} · ${esc(modeName(state.mode))}</p>`:""}
    <p class="note">Meta de hoje: ${Math.min(todayCount,goal)} de ${goal} cards${todayCount>=goal?" · meta batida":""} · sequência de ${streak()} dia${streak()===1?"":"s"}.</p>
    <div class="nums"><div class="num"><b>${total}</b>estudados</div><div class="num"><b>${counts.again}</b>errei</div><div class="num"><b>${counts.hard}</b>difícil</div><div class="num"><b>${counts.good}</b>bom</div><div class="num"><b>${counts.easy}</b>fácil</div><div class="num"><b>${minutes}</b>min aprox.</div></div>
    <p>${recommendation}</p>
    ${session.reviewCards.length?`<h3>Para revisar desta sessão</h3><div class="review-list">${session.reviewCards.map(c=>`<div><strong>${esc(c.frase)}</strong><br><span class="note">${esc(c.traducao)} · ${esc(c.nivel)} · ${esc(c.categoria)}</span></div>`).join("")}</div>`:""}
    <div class="row">
      ${session.reviewCards.length?`<button class="btn blue" id="repeatReview" type="button">Repetir os ${session.reviewCards.length} desta sessão</button>`:""}
      <button class="btn" id="againBtn" type="button">Nova sessão</button>
      <button class="btn ghost" id="homeBtn" type="button">Voltar às opções</button>
    </div>`;
  const rc=[...session.reviewCards];
  if(rc.length)$("repeatReview").addEventListener("click",()=>startSession(shuffle(rc),`${LANGS[LANG]} · revisão desta sessão`));
  const finishedTrail=session.trail;
  $("againBtn").addEventListener("click",()=>{ if(finishedTrail)startTrail(finishedTrail); else startSession(); });
  $("homeBtn").addEventListener("click",goHome);
  renderAll(); window.scrollTo({top:0,behavior:"smooth"});
  const title=$("summaryTitle"); if(title)title.focus({preventScroll:true});
}
function goHome(){
  stopAttemptMedia();
  session=null;
  $("studyView").classList.add("hidden"); $("summaryView").classList.add("hidden"); $("homeView").classList.remove("hidden");
  renderAll(); renderResume(); window.scrollTo({top:0,behavior:"smooth"});
}
function saveSessionState(){
  if(!session)return;
  Ikasi.saveJSON(KEYS.session,{
    ids:session.queue.map(c=>c.id),idx:session.idx,known:session.known,review:session.review,
    counts:session.counts,evaluated:session.evaluated,requeued:session.requeued,
    reviewIds:session.reviewCards.map(c=>c.id),label:session.label,trail:session.trail||null,
    level:state.level,category:state.category,mode:state.mode,size:state.size
  });
}
function renderResume(){
  const banner=$("resumeBanner");
  let saved=Ikasi.loadJSON(KEYS.session,null);
  if(!saved){
    const old=Ikasi.loadJSON(KEYS.oldSession,null);
    if(old&&old.lang===LANG)saved=old;
  }
  if(!saved||!Array.isArray(saved.ids)||saved.idx>=saved.ids.length){banner.classList.add("hidden");banner.innerHTML="";return;}
  banner.classList.remove("hidden");
  banner.innerHTML=`<div class="row spread"><div><strong>Você tem uma sessão em andamento</strong><br>
    <span class="note">${esc(saved.label||LANGS[LANG])} — parou no card ${saved.idx+1} de ${saved.ids.length}.</span></div>
    <div class="row"><button class="btn" id="resumeBtn" type="button">Continuar</button>
    <button class="btn ghost" id="discardBtn" type="button">Descartar</button></div></div>`;
  $("resumeBtn").addEventListener("click",()=>{
    const byId=new Map(allCards.map(c=>[c.id,c]));
    const queue=saved.ids.map(id=>byId.get(id)).filter(Boolean);
    if(!queue.length||saved.idx>=queue.length){try{localStorage.removeItem(KEYS.session);}catch(e){}renderResume();return;}
    if(saved.level&&LEVELS[saved.level])state.level=saved.level;
    if(saved.category)state.category=saved.category;
    if(saved.mode&&["say","understand","listen","type","speak"].includes(saved.mode))state.mode=saved.mode;
    if(saved.size)state.size=saved.size;
    savePrefs(); renderAll();
    const savedCounts=saved.counts&&typeof saved.counts==="object"
      ? {again:Number(saved.counts.again||0),hard:Number(saved.counts.hard||0),good:Number(saved.counts.good||0),easy:Number(saved.counts.easy||0)}
      : {again:saved.review||0,hard:0,good:saved.known||0,easy:0};
    session={queue,idx:saved.idx,known:saved.known||0,review:saved.review||0,counts:savedCounts,
      evaluated:typeof saved.evaluated==="number"?saved.evaluated:(saved.known||0)+(saved.review||0),
      requeued:saved.requeued&&typeof saved.requeued==="object"?saved.requeued:{},attempt:null,
      reviewCards:(saved.reviewIds||[]).map(id=>byId.get(id)).filter(Boolean),revealed:false,history:[],trail:saved.trail&&trailById(saved.trail)?saved.trail:null,label:saved.label||LANGS[LANG],startedAt:Date.now()};
    showStudy(); showCard();
  });
  $("discardBtn").addEventListener("click",()=>{try{localStorage.removeItem(KEYS.session);}catch(e){}renderResume();});
}
$("quickStart").addEventListener("click",()=>startSession());
$("startBtn").addEventListener("click",()=>startSession());
$("dueBtn").addEventListener("click",()=>startSession(dueCards().slice(0,20),`${LANGS[LANG]} · revisar hoje`));
$("favoritesBtn").addEventListener("click",()=>startSession(shuffle(allCards.filter(c=>favorites.has(c.id))).slice(0,20),`${LANGS[LANG]} · favoritos`));
$("quitBtn").addEventListener("click",goHome);
$("flipBtn").addEventListener("click",flip);
document.querySelectorAll("[data-grade]").forEach(btn=>btn.addEventListener("click",()=>evaluate(btn.dataset.grade)));
$("undoBtn").addEventListener("click",undo);
$("retryLoad").addEventListener("click",loadCards);
document.addEventListener("ikasi:goal-changed",()=>renderStats());
document.addEventListener("keydown",e=>{
  const tag=document.activeElement&&document.activeElement.tagName;
  const typing=["INPUT","TEXTAREA","SELECT"].includes(tag);
  if(e.key==="Escape"){ closeModal($("addOverlay")); closeModal($("reportOverlay")); return; }
  if($("studyView").classList.contains("hidden")||typing)return;
  if((e.key===" "||e.key==="Enter")&&tag!=="BUTTON"&&state.mode!=="type"&&state.mode!=="speak"){e.preventDefault();flip();}
  else if(e.key==="1")evaluate("again");
  else if(e.key==="2")evaluate("hard");
  else if(e.key==="3")evaluate("good");
  else if(e.key==="4")evaluate("easy");
  else if(e.key.toLowerCase()==="u"||e.key==="Backspace"){e.preventDefault();undo();}
});

/* ---------- Áudio ---------- */
let speakingButton=null;
function chooseVoice(){
  return Ikasi.chooseVoice(LANG);
}
const VOICE_TEST_PHRASES={
  en:"Hi! This is the voice you will hear while you study.",
  es:"Hola. Esta es la voz que vas a escuchar mientras estudias.",
  ko:"안녕하세요. 공부할 때 듣게 될 목소리예요."
};
function renderVoiceSelector(){
  const select=$("voiceSelect"); if(!select)return;
  const voices=Ikasi.listVoices(LANG);
  const chosen=chooseVoice();
  if(!voices.length){
    select.innerHTML='<option value="">Nenhuma voz deste idioma encontrada neste aparelho</option>';
    select.disabled=true;
    $("voiceTest").disabled=true;
    $("voiceNote").textContent="Este aparelho ou navegador não ofereceu uma voz de "+LANGS[LANG].toLowerCase()+" agora. Tente outro navegador ou instale uma voz deste idioma nas configurações do aparelho.";
    return;
  }
  select.disabled=false;
  $("voiceTest").disabled=false;
  select.innerHTML=voices.map((voice,index)=>{
    const tags=[];
    if(index===0)tags.push("recomendada");
    if(/natural|neural|online|premium|enhanced/i.test(voice.name))tags.push("natural");
    const label=voice.name+" · "+voice.lang+(tags.length?" · "+tags.join(" · "):"");
    return `<option value="${esc(voice.voiceURI||voice.name)}"${chosen&&(voice.voiceURI===chosen.voiceURI||voice.name===chosen.name)?" selected":""}>${esc(label)}</option>`;
  }).join("");
  $("voiceNote").textContent=chosen
    ? "Voz atual: "+chosen.name+" ("+chosen.lang+"). A lista coloca primeiro as vozes femininas e naturais conhecidas."
    : "";
}
function speakCard(card,kind,button){
  if(!("speechSynthesis" in window)||typeof SpeechSynthesisUtterance==="undefined"){
    Ikasi.toast("Este navegador não oferece leitura em voz alta."); return;
  }
  if(speechSynthesis.speaking&&speakingButton===button){
    speechSynthesis.cancel(); resetSpeakButton(); Ikasi.toast("Áudio parado."); return;
  }
  speechSynthesis.cancel(); resetSpeakButton();
  const text=kind==="dialogue"?card.dialogo.map(d=>d[0]).join(" "):card.frase;
  if(!text){Ikasi.toast("Este card não tem texto para ouvir.");return;}
  const utterance=new SpeechSynthesisUtterance(text);
  const voice=chooseVoice();
  if(voice){utterance.voice=voice;utterance.lang=voice.lang;}
  else utterance.lang=Ikasi.defaultLocale(LANG);
  utterance.rate=kind==="slow"?0.62:0.92;
  utterance.pitch=1;
  speakingButton=button;
  const original=button.textContent;
  button.dataset.originalText=original;
  button.textContent="Parar áudio";
  button.setAttribute("aria-pressed","true");
  utterance.onend=()=>{resetSpeakButton();};
  utterance.onerror=()=>{resetSpeakButton();Ikasi.toast("Não consegui tocar o áudio. Talvez falte uma voz deste idioma no aparelho.");};
  speechSynthesis.speak(utterance);
  setTimeout(()=>{if(speakingButton===button&&!speechSynthesis.speaking&&!speechSynthesis.pending)resetSpeakButton();},1200);
}
function resetSpeakButton(){
  if(!speakingButton)return;
  speakingButton.textContent=speakingButton.dataset.originalText||"Ouvir";
  speakingButton.removeAttribute("aria-pressed");
  speakingButton=null;
}
if("speechSynthesis" in window){
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener("voiceschanged",renderVoiceSelector);
}
if($("voiceSelect"))$("voiceSelect").addEventListener("change",event=>{
  const value=event.target.value;
  Ikasi.updatePrefs(prefs=>{
    prefs.voices=Object.assign({},prefs.voices||{});
    if(value)prefs.voices[LANG]=value; else delete prefs.voices[LANG];
  });
  renderVoiceSelector();
  Ikasi.toast("Voz de "+LANGS[LANG].toLowerCase()+" salva na sua conta.");
});
if($("voiceTest"))$("voiceTest").addEventListener("click",event=>{
  Ikasi.speakText(VOICE_TEST_PHRASES[LANG],LANG);
});
renderVoiceSelector();

/* ---------- Busca, favoritos e reportar ---------- */
let favoritesOnly=false;
function plainText(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function renderSearch(){
  const input=$("searchInput"); if(!input)return;
  const query=plainText(input.value.trim());
  let results=allCards.filter(c=>{
    if(favoritesOnly&&!favorites.has(c.id))return false;
    if(!query)return favoritesOnly;
    return plainText([c.frase,c.traducao,c.situacao,c.explicacao,c.categoria,c.nivel,c.alternativa].join(" ")).includes(query);
  });
  const total=results.length; results=results.slice(0,30);
  $("searchInfo").textContent=query||favoritesOnly
    ? `${total} resultado${total===1?"":"s"}${total>30?" (mostrando os 30 primeiros)":""}.`
    : "Procure por uma palavra em português ou no idioma que você está estudando.";
  $("searchResults").innerHTML=results.map(c=>`<article class="result">
    ${badges(c)}<div class="phrase">${esc(c.frase)}</div><div class="translation">${esc(c.traducao)}</div>
    <p class="note">${esc(c.situacao)}</p>
    <div class="card-actions">
      <button class="btn ghost small" type="button" data-search-speak="${esc(c.id)}">Ouvir</button>
      <button class="btn ghost small" type="button" data-search-fav="${esc(c.id)}" aria-pressed="${favorites.has(c.id)}">${favorites.has(c.id)?"Favorito":"Favoritar"}</button>
      <button class="btn accent small" type="button" data-search-study="${esc(c.id)}">Estudar este card</button>
      <button class="btn ghost small" type="button" data-search-report="${esc(c.id)}">Reportar erro</button>
    </div></article>`).join("");
  const byId=new Map(allCards.map(c=>[c.id,c]));
  document.querySelectorAll("[data-search-speak]").forEach(b=>b.addEventListener("click",()=>speakCard(byId.get(b.dataset.searchSpeak),"normal",b)));
  document.querySelectorAll("[data-search-fav]").forEach(b=>b.addEventListener("click",()=>{toggleFavorite(b.dataset.searchFav);renderStats();renderSearch();}));
  document.querySelectorAll("[data-search-study]").forEach(b=>b.addEventListener("click",()=>startSession([byId.get(b.dataset.searchStudy)],`${LANGS[LANG]} · card escolhido`)));
  document.querySelectorAll("[data-search-report]").forEach(b=>b.addEventListener("click",()=>openReport(byId.get(b.dataset.searchReport))));
}
let searchTimer=null;
$("searchInput").addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(renderSearch,140);});
$("favOnlyBtn").addEventListener("click",()=>{
  favoritesOnly=!favoritesOnly;
  $("favOnlyBtn").setAttribute("aria-pressed",String(favoritesOnly));
  $("favOnlyBtn").textContent=favoritesOnly?"Mostrar todos":"Só favoritos";
  renderSearch();
});
const REPORT_LOG_KEY="ikasi_report_log_v1";
const REPORT_MIN_INTERVAL_MS=60*1000;
const REPORT_DAILY_LIMIT=10;
function reportSpamState(now=Date.now()){
  const log=Ikasi.loadJSON(REPORT_LOG_KEY,{last:0,day:"",count:0});
  const day=todayKey(new Date(now));
  const count=log.day===day?Number(log.count||0):0;
  const waitMs=Math.max(0,REPORT_MIN_INTERVAL_MS-(now-Number(log.last||0)));
  return {count,waitMs,limit:REPORT_DAILY_LIMIT,blocked:count>=REPORT_DAILY_LIMIT||waitMs>0};
}
function registerReportSent(now=Date.now()){
  const state=reportSpamState(now);
  Ikasi.saveJSON(REPORT_LOG_KEY,{last:now,day:todayKey(new Date(now)),count:state.count+1});
}
function setReportStatus(message,kind){
  const el=$("reportStatus"); if(!el)return;
  el.textContent=message||"";
  el.className="report-status"+(kind?" report-"+kind:"");
}
function openReport(card){
  if(!card)return; reportCard=card;
  $("reportCardInfo").innerHTML=`<strong>${esc(card.frase)}</strong><br><span class="note">${esc(card.traducao)} · ${esc(card.nivel)} · ${esc(card.categoria)} · código ${esc(card.id)}</span>`;
  $("reportText").value="";
  if($("reportType"))$("reportType").value="traducao";
  setReportStatus("");
  const send=$("sendReport"); if(send)send.disabled=false;
  updateGithubReport();
  openModal($("reportOverlay"));
}
async function sendReport(){
  if(!reportCard)return;
  const message=$("reportText").value.trim();
  if(message.length<3){
    setReportStatus("Conte rapidinho o que está errado para o relato ajudar de verdade.","error");
    $("reportText").focus(); return;
  }
  if(navigator.onLine===false){
    setReportStatus("Você está sem internet agora. O relato continua aqui: copie o texto ou tente enviar de novo quando a conexão voltar.","error");
    return;
  }
  const spam=reportSpamState();
  if(spam.count>=spam.limit){
    setReportStatus("Você já enviou muitos relatos hoje neste aparelho. Obrigado pela ajuda; amanhã dá para enviar mais, ou copie este relato.","error");
    return;
  }
  if(spam.waitMs>0){
    setReportStatus(`Espere ${Math.ceil(spam.waitMs/1000)} segundos para enviar outro relato. Isso evita envios repetidos sem querer.`,"error");
    return;
  }
  if(!window.IkasiAccount||typeof IkasiAccount.sendCardReport!=="function"){
    setReportStatus("O envio direto não está disponível nesta página agora. Copie o relato ou use a sugestão no GitHub.","error");
    return;
  }
  const send=$("sendReport"); if(send)send.disabled=true;
  setReportStatus("Enviando seu relato…","");
  try{
    await IkasiAccount.sendCardReport({
      cardId:reportCard.id,lang:LANG,phrase:reportCard.frase,translation:reportCard.traducao,
      level:reportCard.nivel,category:reportCard.categoria,
      reportType:$("reportType")?$("reportType").value:"outro",
      message:message.slice(0,1000)
    });
    registerReportSent();
    setReportStatus("Relato enviado. Obrigado por ajudar a melhorar o Izuna.","success");
    Ikasi.toast("Relato enviado. Obrigado.");
    $("reportText").value="";
    updateGithubReport();
  }catch(error){
    const code=error&&error.code?String(error.code):"";
    if(code==="ikasi/not-signed-in"||code==="ikasi/email-not-verified"){
      setReportStatus("Para enviar direto, entre na sua conta com o e-mail confirmado. Você também pode copiar o relato.","error");
    }else if(code.includes("permission-denied")){
      setReportStatus("O envio direto ainda não foi liberado no servidor do Izuna. Copie o relato ou use a sugestão no GitHub por enquanto.","error");
    }else if(code.includes("unavailable")||code.includes("network")){
      setReportStatus("A conexão falhou no envio. Seu texto continua aqui: tente de novo ou copie o relato.","error");
    }else{
      setReportStatus("Não consegui enviar agora. Seu texto continua aqui: tente de novo ou copie o relato.","error");
    }
  }finally{
    if(send)send.disabled=false;
  }
}
function reportBody(){
  const note=$("reportText").value.trim();
  return `Card: ${reportCard?reportCard.id:""}\nIdioma: ${LANGS[LANG]}\nFrase: ${reportCard?reportCard.frase:""}\nTradução: ${reportCard?reportCard.traducao:""}\n\nProblema encontrado:\n${note||"(descreva aqui)"}`;
}
function updateGithubReport(){
  if(!reportCard)return;
  const title=encodeURIComponent(`[Izuna] Erro no card ${reportCard.id}`);
  const body=encodeURIComponent(reportBody());
  $("githubReport").href=`https://github.com/ikasi-flashcards/Ikasi/issues/new?title=${title}&body=${body}`;
}
$("reportText").addEventListener("input",updateGithubReport);
if($("sendReport"))$("sendReport").addEventListener("click",sendReport);
$("copyReport").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(reportBody());Ikasi.toast("Relato copiado.");}
  catch(e){$("reportText").select();Ikasi.toast("Selecione e copie o texto do relato.");}
});
$("closeReport").addEventListener("click",()=>closeModal($("reportOverlay")));
$("reportOverlay").addEventListener("click",e=>{if(e.target===$("reportOverlay"))closeModal($("reportOverlay"));});

/* ---------- Painel, cards pessoais e backup ---------- */
let lastFocus=null;
function openModal(overlay){
  lastFocus=document.activeElement;
  overlay.classList.remove("hidden");
  const first=overlay.querySelector("button,input,select,textarea,a[href]");
  if(first)first.focus();
}
function closeModal(overlay){
  if(!overlay||overlay.classList.contains("hidden"))return;
  overlay.classList.add("hidden");
  if(overlay.id==="addOverlay"){editingId=null;$("cancelEdit").classList.add("hidden");$("manualTitle").textContent="Um card por vez";}
  if(lastFocus&&document.contains(lastFocus))lastFocus.focus();
}
document.querySelectorAll(".overlay").forEach(overlay=>{
  overlay.addEventListener("keydown",e=>{
    if(e.key!=="Tab")return;
    const focusable=[...overlay.querySelectorAll('button:not([disabled]),input,select,textarea,a[href]')].filter(el=>el.offsetParent!==null);
    if(!focusable.length)return;
    const first=focusable[0],last=focusable[focusable.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
});
function addMsg(html,ok){
  $("addMsg").innerHTML=`<div class="alert ${ok?"success":""}" role="status">${html}</div>`;
}
function switchPanel(name){
  document.querySelectorAll("[data-panel]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.panel===name)));
  for(const panel of ["one","bulk","mine","data"])$("panel-"+panel).classList.toggle("hidden",panel!==name);
}
document.querySelectorAll("[data-panel]").forEach(b=>b.addEventListener("click",()=>switchPanel(b.dataset.panel)));
function openAdd(){
  $("fLevel").value=state.level;
  $("fCat").value=state.category==="Todas"?CATEGORIES[0]:state.category;
  const ex=EXAMPLES[LANG];
  $("fFront").placeholder="Ex.: "+ex.front;
  $("fBack").placeholder="Ex.: "+ex.phrase;
  $("fTranslation").placeholder="Ex.: "+ex.translation;
  $("fExplain").placeholder="Ex.: "+ex.explain;
  renderPersonal(); updateDownloadInfo(); openModal($("addOverlay"));
}
document.querySelectorAll("[data-open-add]").forEach(b=>b.addEventListener("click",openAdd));
$("closeAdd").addEventListener("click",()=>closeModal($("addOverlay")));
$("addOverlay").addEventListener("click",e=>{if(e.target===$("addOverlay"))closeModal($("addOverlay"));});
function newId(lang){return "pessoal-"+lang+"-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7);}
function persistExtra(){
  if(!Ikasi.saveJSON(KEYS.extra,extraCards)){
    addMsg("<strong>Falha ao salvar</strong> neste navegador. Exporte um backup para não perder seus dados.",false);return false;
  }
  mergeCards(); renderAll(); updateDownloadInfo(); return true;
}
$("saveManual").addEventListener("click",()=>{
  const frente=$("fFront").value.trim(),frase=$("fBack").value.trim();
  const traducao=$("fTranslation").value.trim(),explicacao=$("fExplain").value.trim();
  const verso=frase+(traducao?" — "+traducao:"");
  if(!frente||!frase){addMsg("Preencha a <strong>situação</strong> e a <strong>frase no idioma</strong>.",false);return;}
  if(editingId){
    const i=extraCards.findIndex(c=>c.id===editingId);
    if(i>=0)extraCards[i]=Object.assign({},extraCards[i],{idioma:LANG,nivel:$("fLevel").value,categoria:$("fCat").value,frente,verso,situacao:frente,frase,traducao,explicacao,updatedAt:Date.now()});
    editingId=null;$("cancelEdit").classList.add("hidden");$("manualTitle").textContent="Um card por vez";
    if(persistExtra())addMsg("Card pessoal <strong>atualizado</strong>.",true);
  }else{
    extraCards.push(normalize({id:newId(LANG),idioma:LANG,nivel:$("fLevel").value,categoria:$("fCat").value,frente,verso,situacao:frente,frase,traducao,explicacao,pessoal:true,updatedAt:Date.now()}));
    if(persistExtra())addMsg(`Card <strong>adicionado</strong>. Ele já entra nas sessões de ${LANGS[LANG]} ${$("fLevel").value}.`,true);
  }
  $("fFront").value="";$("fBack").value="";$("fTranslation").value="";$("fExplain").value="";
});
$("cancelEdit").addEventListener("click",()=>{
  editingId=null;$("fFront").value="";$("fBack").value="";$("fTranslation").value="";$("fExplain").value="";
  $("cancelEdit").classList.add("hidden");$("manualTitle").textContent="Um card por vez";
});
function parseCSVLine(line){
  const out=[];let cur="",quoted=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(ch==='"'){
      if(quoted&&line[i+1]==='"'){cur+='"';i++;}
      else quoted=!quoted;
    }else if(ch===";"&&!quoted){out.push(cur.trim());cur="";}
    else cur+=ch;
  }
  out.push(cur.trim());return out;
}
$("saveBulk").addEventListener("click",()=>{
  const text=$("bulkText").value.trim();
  if(!text){addMsg("Cole os cards antes de adicionar.",false);return;}
  let incoming=[],errors=0;
  try{
    if(text.startsWith("[")||text.startsWith("{")){
      const data=JSON.parse(text);const arr=Array.isArray(data)?data:(data.cards||[data]);
      incoming=arr.map(o=>normalize({
        id:o.id||newId(o.idioma||LANG),idioma:o.idioma||LANG,nivel:o.nivel||$("fLevel").value,
        categoria:o.categoria||$("fCat").value,frente:o.frente||o.situacao||"",verso:o.verso||"",
        situacao:o.situacao||o.frente||"",frase:o.frase||o.verso||"",traducao:o.traducao||"",
        explicacao:o.explicacao||"",dialogo:o.dialogo||[],tom:o.tom||"neutro",
        alternativa:o.alternativa||"",nota:o.nota||"",pessoal:true,updatedAt:Number(o.updatedAt||Date.now())
      }));
    }else{
      for(const line of text.split(/\r?\n/)){
        if(!line.trim())continue;
        const p=parseCSVLine(line);
        if(p[0].toLowerCase()==="frente"&&p[1]&&p[1].toLowerCase()==="verso")continue;
        if(p.length<2||!p[0]||!p[1]){errors++;continue;}
        incoming.push(normalize({
          id:newId((p[4]||LANG).toLowerCase()),frente:p[0],verso:p[1],
          categoria:p[2]||$("fCat").value,nivel:(p[3]||$("fLevel").value).toUpperCase(),
          idioma:(p[4]||LANG).toLowerCase(),pessoal:true,updatedAt:Date.now()
        }));
      }
    }
  }catch(e){
    addMsg("<strong>Não consegui interpretar o conteúdo colado.</strong> Confira o formato e tente de novo. Nada foi adicionado.",false);return;
  }
  const existingIds=new Set([...baseCards,...extraCards].map(c=>c.id));
  const existingPhrases=new Set([...baseCards,...extraCards].map(c=>normalize(c).idioma+"|"+plainText(normalize(c).frase)));
  const fresh=incoming.filter(c=>{
    const key=c.idioma+"|"+plainText(c.frase);
    if(!c.frente||!c.verso||existingIds.has(c.id)||existingPhrases.has(key))return false;
    existingIds.add(c.id);existingPhrases.add(key);return true;
  });
  const ignored=incoming.length-fresh.length;
  extraCards.push(...fresh);
  if(persistExtra()){
    addMsg(`<strong>${fresh.length} card(s) adicionado(s)</strong>.${ignored?` ${ignored} ignorado(s) por duplicidade ou falta de frente/verso.`:""}${errors?` ${errors} linha(s) inválida(s) ignorada(s).`:""}`,fresh.length>0);
    if(fresh.length)$("bulkText").value="";
  }
});
function renderPersonal(){
  const mine=extraCards.map(normalize).filter(c=>c.idioma===LANG);
  $("personalCount").textContent=mine.length;
  $("deleteAllPersonal").disabled=mine.length===0;
  $("deleteAllNote").textContent=mine.length===0
    ?"O botão fica desativado porque você ainda não tem cards pessoais neste idioma."
    :"Apaga os cards pessoais deste idioma da sua conta. Os cards do Izuna continuam no site.";
  $("personalList").innerHTML=mine.length?mine.map(c=>`<div class="personal-item"><div><strong>${esc(c.frente)}</strong><br>
    <span class="note">${esc(c.verso)} · ${esc(c.nivel)} · ${esc(c.categoria)}</span></div>
    <div class="acts"><button class="btn ghost small" data-edit="${esc(c.id)}" type="button">Editar</button>
    <button class="btn ghost small" data-del="${esc(c.id)}" type="button">Excluir</button></div></div>`).join("")
    :'<p class="note">Nenhum card pessoal neste idioma ainda.</p>';
  document.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>{
    const c=normalize(extraCards.find(x=>x.id===b.dataset.edit)||{});
    editingId=c.id;$("fLevel").value=c.nivel;$("fCat").value=c.categoria;
    $("fFront").value=c.frente;$("fBack").value=c.frase||c.verso;
    $("fTranslation").value=c.traducao||"";$("fExplain").value=c.explicacao||"";
    $("cancelEdit").classList.remove("hidden");$("manualTitle").textContent="Editar card pessoal";
    switchPanel("one");$("fFront").focus();
  }));
  document.querySelectorAll("[data-del]").forEach(b=>b.addEventListener("click",()=>{
    const c=extraCards.find(x=>x.id===b.dataset.del);
    if(!confirm("Excluir este card pessoal?\n\n"+(c?(c.frente||""):"")))return;
    extraCards=extraCards.filter(x=>x.id!==b.dataset.del);
    if(persistExtra())addMsg("Card pessoal <strong>excluído</strong>.",true);
  }));
}
$("deleteAllPersonal").addEventListener("click",()=>{
  const mine=extraCards.map(normalize).filter(c=>c.idioma===LANG);
  if(!mine.length)return;
  if(!confirm(`Apagar todos os ${mine.length} cards pessoais de ${LANGS[LANG].toLowerCase()} da sua conta?`))return;
  extraCards=extraCards.filter(c=>normalize(c).idioma!==LANG);
  if(persistExtra())addMsg("Cards pessoais deste idioma <strong>apagados</strong>.",true);
});
$("downloadTemplate").addEventListener("click",()=>{
  const ex=EXAMPLES[LANG];
  const csv="frente;verso;categoria;nivel;idioma\n"+
    `"${ex.front}";"${ex.phrase} — ${ex.translation}";Planos e compromissos;A1;${LANG}\n`;
  downloadBlob(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),`modelo-cards-izuna-${LANG}.csv`);
});
function downloadBlob(blob,filename){
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function updateDownloadInfo(){
  $("downloadInfo").textContent=`O arquivo público terá os 1.800 cards do Izuna mais ${extraCards.length} card(s) pessoal(is) da sua conta, sem duplicados. Use isto só se quiser publicar os cards pessoais no site.`;
}
$("downloadJson").addEventListener("click",async()=>{
  try{
    const files=await Promise.all(["en","es","ko"].map(async lang=>{
      const res=await fetch(`./data/cards-${lang}.json`);if(!res.ok)throw new Error(lang);return res.json();
    }));
    const seen=new Set(),out=[];
    for(const raw of [...files.flat(),...extraCards]){
      const c=normalize(raw);if(seen.has(c.id))continue;seen.add(c.id);
      const item={id:c.id,idioma:c.idioma,nivel:c.nivel,categoria:c.categoria,frente:c.frente,verso:c.verso,situacao:c.situacao,frase:c.frase,traducao:c.traducao,explicacao:c.explicacao,dialogo:c.dialogo,tom:c.tom,alternativa:c.alternativa,nota:c.nota};
      if(c.pessoal)item.pessoal=true;out.push(item);
    }
    downloadBlob(new Blob([JSON.stringify(out,null,2)],{type:"application/json"}),"cards.json");
    addMsg("<strong>cards.json baixado</strong>.",true);
  }catch(e){addMsg("Não consegui montar o arquivo agora. Confira a conexão e tente de novo.",false);}
});
$("exportBackup").addEventListener("click",()=>{
  const backup={
    app:"Izuna",version:2,exportedAt:new Date().toISOString(),
    progress,favorites:[...favorites],personalCards:extraCards,prefs:prefsAll,activity,
    theme:document.documentElement.dataset.theme
  };
  downloadBlob(new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}),`izuna-backup-${todayKey()}.json`);
  addMsg("<strong>Backup exportado</strong>. Guarde o arquivo em um lugar seguro.",true);
});
$("importBackupBtn").addEventListener("click",()=>$("importBackupFile").click());
$("importBackupFile").addEventListener("change",async event=>{
  const file=event.target.files&&event.target.files[0];if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(!data||(data.app!=="Izuna"&&data.app!=="Ikasi")||typeof data.progress!=="object")throw new Error("formato");
    if(!confirm("Importar este backup vai substituir o progresso, favoritos e cards pessoais atuais da sua conta. Continuar?"))return;
    progress=data.progress||{};favorites=new Set(Array.isArray(data.favorites)?data.favorites:[]);
    extraCards=Array.isArray(data.personalCards)?data.personalCards:[];
    prefsAll=data.prefs&&typeof data.prefs==="object"?data.prefs:prefsAll;
    activity=data.activity&&typeof data.activity==="object"?data.activity:{dates:{},sessions:0};
    saveProgress();saveFavorites();Ikasi.saveJSON(KEYS.extra,extraCards);
    Ikasi.saveJSON(KEYS.prefs,prefsAll);Ikasi.saveJSON(KEYS.activity,activity);
    if(data.theme==="light"||data.theme==="dark"){
      document.documentElement.dataset.theme=data.theme;
      try{localStorage.setItem("ikasi_theme",data.theme);}catch(e){}
      document.dispatchEvent(new CustomEvent("ikasi:local-data-changed",{detail:{key:"ikasi_theme"}}));
    }
    mergeCards();renderAll();renderResume();
    addMsg("<strong>Backup importado</strong>. Seu progresso foi restaurado.",true);
  }catch(e){addMsg("<strong>Não consegui importar.</strong> Confira se o arquivo é um backup do Izuna.",false);}
  event.target.value="";
});
$("resetLangProgress").addEventListener("click",()=>{
  if(!confirm(`Apagar o progresso de ${LANGS[LANG].toLowerCase()} da sua conta? Os favoritos e cards pessoais serão mantidos.`))return;
  const ids=new Set(allCards.map(c=>c.id));
  for(const id of Object.keys(progress))if(ids.has(id))delete progress[id];
  saveProgress();try{localStorage.removeItem(KEYS.session);}catch(e){}
  renderAll();renderResume();addMsg(`Progresso de ${LANGS[LANG].toLowerCase()} <strong>apagado</strong>.`,true);
});
$("resetAllData").addEventListener("click",()=>{
  if(!confirm("Apagar todos os dados de estudo do Izuna da sua conta? Isso inclui progresso, favoritos, cards pessoais, preferências e sessões em andamento neste aparelho."))return;
  progress={};favorites=new Set();extraCards=[];prefsAll={};activity={dates:{},sessions:0};
  saveProgress();saveFavorites();Ikasi.saveJSON(KEYS.extra,extraCards);
  Ikasi.saveJSON(KEYS.prefs,prefsAll);Ikasi.saveJSON(KEYS.activity,activity);
  for(const lang of Object.keys(LANGS))try{localStorage.removeItem("ikasi_session_"+lang+"_v2");}catch(e){}
  mergeCards();renderAll();renderResume();addMsg("Todos os dados de estudo do Izuna foram <strong>apagados</strong>.",true);
});

/* ---------- Início ---------- */
$("fCat").innerHTML=CATEGORIES.map(c=>`<option>${esc(c)}</option>`).join("");
savePrefs();
loadCards();
})();
