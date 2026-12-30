"use strict";
(function(){
  const FIREBASE_VERSION = "13.4.0";
  const LANGS = ["en", "es", "ko"];
  const KEYS = {
    progress: "ikasi_progress_v2",
    oldProgress: "flashcards_progress_v1",
    favorites: "ikasi_favorites_v1",
    prefs: "ikasi_prefs_v1",
    activity: "ikasi_activity_v1",
    extra: "flashcards_extra_v1",
    theme: "ikasi_theme"
  };
  const settings = window.IKASI_FIREBASE || {enabled:false, config:{}};
  const config = settings.config || {};
  const configured = Boolean(settings.enabled && config.apiKey && config.authDomain && config.projectId && config.appId &&
    !String(config.apiKey).includes("COLE_") && !String(config.projectId).includes("SEU-PROJETO"));
  const isLanguagePage = Boolean(document.body && document.body.dataset && document.body.dataset.lang);

  let auth = null;
  let db = null;
  let firebase = null;
  let currentUser = null;
  let syncTimer = null;
  let syncing = false;
  let pendingSyncKeys = new Set();
  let intendedDestination = null;
  let syncState = null;
  let modal = null;
  let lastFocus = null;

  function clone(value){
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }
  function langOfId(id){
    const text = String(id || "");
    if(text.startsWith("pessoal-")) return text.split("-")[1] || "";
    return text.split("-")[0] || "";
  }
  function mergeProgress(local, cloud){
    const out = {};
    for(const source of [cloud || {}, local || {}]){
      for(const [id, value] of Object.entries(source)){
        if(!value || typeof value !== "object") continue;
        const existing = out[id];
        if(!existing || Number(value.last || 0) >= Number(existing.last || 0)) out[id] = clone(value);
      }
    }
    return out;
  }
  function mergeActivity(local, cloud){
    const a = local || {}, b = cloud || {};
    const dates = {};
    for(const source of [b.dates || {}, a.dates || {}]){
      for(const [date, count] of Object.entries(source)){
        dates[date] = Math.max(Number(dates[date] || 0), Number(count || 0));
      }
    }
    return {dates, sessions: Math.max(Number(a.sessions || 0), Number(b.sessions || 0))};
  }
  function mergePersonal(local, cloud){
    const byId = new Map();
    for(const source of [cloud || [], local || []]){
      for(const card of source){
        if(!card || !card.id) continue;
        const existing = byId.get(card.id);
        if(!existing || Number(card.updatedAt || 0) >= Number(existing.updatedAt || 0)) byId.set(card.id, clone(card));
      }
    }
    return [...byId.values()];
  }
  function mergePrefs(localPrefs, cloudPrefs){
    const local = localPrefs && typeof localPrefs === "object" ? localPrefs : {};
    const cloud = cloudPrefs && typeof cloudPrefs === "object" ? cloudPrefs : {};
    const merged = Object.assign({}, cloud, local);
    for(const lang of LANGS){
      if(cloud[lang] || local[lang]) merged[lang] = Object.assign({}, cloud[lang] || {}, local[lang] || {});
    }
    if(cloud.voices || local.voices){
      merged.voices = Object.assign({}, cloud.voices || {}, local.voices || {});
    }
    const pickNewer = (a, b)=>{
      if(!a) return b; if(!b) return a;
      return Number(a.updatedAt || 0) >= Number(b.updatedAt || 0) ? a : b;
    };
    const onboarding = pickNewer(local.onboarding, cloud.onboarding);
    if(onboarding) merged.onboarding = clone(onboarding);
    const reminder = pickNewer(local.reminder, cloud.reminder);
    if(reminder) merged.reminder = clone(reminder);
    if(local.fontSize == null && cloud.fontSize != null){ merged.fontSize = cloud.fontSize; merged.fontSizeUpdatedAt = cloud.fontSizeUpdatedAt; }
    else if(local.fontSize != null && cloud.fontSize != null &&
      Number(cloud.fontSizeUpdatedAt || 0) > Number(local.fontSizeUpdatedAt || 0)){
      merged.fontSize = cloud.fontSize;
      merged.fontSizeUpdatedAt = cloud.fontSizeUpdatedAt;
    }
    if(local.dailyGoal == null && cloud.dailyGoal != null) merged.dailyGoal = cloud.dailyGoal;
    else if(local.dailyGoal != null && cloud.dailyGoal != null &&
      Number(cloud.dailyGoalUpdatedAt || 0) > Number(local.dailyGoalUpdatedAt || 0)){
      merged.dailyGoal = cloud.dailyGoal;
      merged.dailyGoalUpdatedAt = cloud.dailyGoalUpdatedAt;
    }
    return merged;
  }
  function mergeState(local, cloud){
    return {
      progress: mergeProgress(local && local.progress, cloud && cloud.progress),
      favorites: [...new Set([...(cloud && cloud.favorites || []), ...(local && local.favorites || [])])],
      prefs: mergePrefs(local && local.prefs, cloud && cloud.prefs),
      activity: mergeActivity(local && local.activity, cloud && cloud.activity),
      personalCards: mergePersonal(local && local.personalCards, cloud && cloud.personalCards),
      theme: (local && local.theme) || (cloud && cloud.theme) || "dark",
      displayName: (cloud && cloud.displayName) || (local && local.displayName) || ""
    };
  }

  function providerIds(user){
    return (user && user.providerData || []).map(p=>p && p.providerId).filter(Boolean);
  }
  function hasPasswordProvider(user){ return providerIds(user).includes("password"); }
  function validateNewPassword(password, confirmation){
    if(String(password || "").length < 8) return "Use uma senha com pelo menos 8 caracteres.";
    if(password !== confirmation) return "A confirmação não é igual à nova senha.";
    return "";
  }
  window.IkasiAccount = {
    providerIds,
    hasPasswordProvider,
    validateNewPassword,
    configured,
    mergeProgress,
    mergeActivity,
    mergePersonal,
    mergeState,
    mergePrefs,
    get syncState(){ return syncState; },
    get user(){ return currentUser; },
    syncNow: function(){ return syncNow(true); },
    sendCardReport: async function(report){
      if(!configured || !db || !firebase){
        const error = new Error("Firebase não configurado."); error.code = "ikasi/not-configured"; throw error;
      }
      if(!currentUser){
        const error = new Error("Usuário não conectado."); error.code = "ikasi/not-signed-in"; throw error;
      }
      if(!currentUser.emailVerified){
        const error = new Error("E-mail não confirmado."); error.code = "ikasi/email-not-verified"; throw error;
      }
      const clean = (value, max)=>String(value == null ? "" : value).trim().slice(0, max);
      await firebase.addDoc(firebase.collection(db, "cardReports"), {
        schemaVersion: 1,
        uid: currentUser.uid,
        cardId: clean(report.cardId, 80),
        lang: clean(report.lang, 2),
        phrase: clean(report.phrase, 300),
        translation: clean(report.translation, 300),
        level: clean(report.level, 2),
        category: clean(report.category, 60),
        reportType: clean(report.reportType, 30),
        message: clean(report.message, 1000),
        createdAt: firebase.serverTimestamp()
      });
    }
  };

  function readJSON(key, fallback){
    try{
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : clone(fallback);
    }catch(e){ return clone(fallback); }
  }
  function writeJSON(key, value){
    try{ localStorage.setItem(key, JSON.stringify(value)); }catch(e){}
  }
  function readLocalState(){
    let progress = readJSON(KEYS.progress, null);
    if(!progress || typeof progress !== "object"){
      progress = {};
      const old = readJSON(KEYS.oldProgress, {});
      const now = Date.now();
      for(const [id, value] of Object.entries(old || {})){
        if(value === "known") progress[id] = {status:"known", reps:1, lapses:0, interval:7, last:now, due:now + 7 * 86400000};
        if(value === "review") progress[id] = {status:"review", reps:1, lapses:1, interval:1, last:now - 86400000, due:now};
      }
    }
    return {
      progress,
      favorites: readJSON(KEYS.favorites, []),
      prefs: readJSON(KEYS.prefs, {}),
      activity: readJSON(KEYS.activity, {dates:{}, sessions:0}),
      personalCards: readJSON(KEYS.extra, []),
      theme: localStorage.getItem(KEYS.theme) || document.documentElement.dataset.theme || "dark",
      displayName: ""
    };
  }
  function writeLocalState(state){
    writeJSON(KEYS.progress, state.progress || {});
    writeJSON(KEYS.favorites, state.favorites || []);
    writeJSON(KEYS.prefs, state.prefs || {});
    writeJSON(KEYS.activity, state.activity || {dates:{}, sessions:0});
    writeJSON(KEYS.extra, state.personalCards || []);
    if(state.theme === "dark" || state.theme === "light"){
      try{ localStorage.setItem(KEYS.theme, state.theme); }catch(e){}
      document.documentElement.dataset.theme = state.theme;
      document.querySelectorAll("[data-theme-toggle]").forEach(btn=>{
        const dark = state.theme !== "light";
        btn.textContent = dark ? "☀️ Tema claro" : "🌙 Tema escuro";
        btn.setAttribute("aria-label", dark ? "Usar tema claro" : "Usar tema escuro");
      });
    }
  }
  function splitByLanguage(state, lang){
    const progress = {};
    for(const [id, value] of Object.entries(state.progress || {})){
      if(langOfId(id) === lang) progress[id] = value;
    }
    return {
      schemaVersion: 1,
      progress,
      personalCards: (state.personalCards || []).filter(card => (card.idioma || langOfId(card.id)) === lang)
    };
  }
  function userDocument(state){
    return {
      schemaVersion: 1,
      displayName: String(state.displayName || currentUser && currentUser.displayName || "").slice(0, 80),
      prefs: state.prefs || {},
      activity: state.activity || {dates:{}, sessions:0},
      favorites: state.favorites || [],
      theme: state.theme === "light" ? "light" : "dark"
    };
  }
  function toast(message){
    if(window.Ikasi && Ikasi.toast) Ikasi.toast(message);
  }
  function accountButtons(){
    return [...document.querySelectorAll("[data-account]")];
  }
  function setAccountButtons(){
    const label = !configured ? "Entrar" : currentUser
      ? (currentUser.displayName || currentUser.email || "Minha conta").split("@")[0]
      : "Entrar";
    accountButtons().forEach(btn=>{
      btn.textContent = label;
      btn.title = currentUser ? `Conta: ${currentUser.email || label}` : "Entrar ou criar conta";
      btn.setAttribute("aria-label", currentUser ? `Minha conta: ${currentUser.email || label}` : "Entrar ou criar conta");
    });
  }
  function setSyncStatus(text, state){
    document.querySelectorAll("[data-sync-status]").forEach(el=>{ el.textContent = text; });
    if(state){
      syncState = state;
      document.dispatchEvent(new CustomEvent("ikasi:sync-state", {detail:{state, message:text}}));
    }
  }
  function emitAuthState(){
    document.dispatchEvent(new CustomEvent("ikasi:auth-state", {
      detail:{signedIn:Boolean(currentUser), verified:Boolean(currentUser && currentUser.emailVerified)}
    }));
  }
  function escapeHTML(value){
    return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }

  function ensureModal(){
    if(modal) return modal;
    modal = document.createElement("div");
    modal.className = "overlay hidden";
    modal.id = "accountOverlay";
    modal.innerHTML = `
      <div class="modal account-modal" role="dialog" aria-modal="true" aria-labelledby="accountTitle">
        <div class="row spread">
          <h2 id="accountTitle">Sua conta no Ikasi</h2>
          <button class="btn ghost small" type="button" data-account-close>Fechar</button>
        </div>
        <div data-account-body></div>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", event=>{
      if(event.target === modal && !modal.dataset.locked) closeModal();
    });
    modal.querySelector("[data-account-close]").addEventListener("click", closeModal);
    document.addEventListener("keydown", event=>{
      if(event.key === "Escape" && modal && !modal.classList.contains("hidden") && !modal.dataset.locked) closeModal();
    });
    return modal;
  }
  function openModal(mode){
    ensureModal();
    lastFocus = document.activeElement;
    modal.classList.remove("hidden");
    renderAccount(mode || (currentUser ? "account" : "login"));
    const first = modal.querySelector("input, button:not([data-account-close])");
    if(first) setTimeout(()=>first.focus(), 30);
  }
  function closeModal(){
    if(!modal || modal.dataset.locked) return;
    modal.classList.add("hidden");
    if(lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  function lockGate(locked){
    ensureModal();
    if(locked){
      modal.dataset.locked = "true";
      modal.querySelector("[data-account-close]").classList.add("hidden");
      modal.classList.remove("hidden");
      document.body.classList.add("auth-locked");
      const main = document.querySelector("main");
      if(main){ main.setAttribute("aria-hidden", "true"); main.inert = true; }
    }else{
      delete modal.dataset.locked;
      modal.querySelector("[data-account-close]").classList.remove("hidden");
      document.body.classList.remove("auth-locked");
      const main = document.querySelector("main");
      if(main){ main.removeAttribute("aria-hidden"); main.inert = false; }
      modal.classList.add("hidden");
    }
  }
  function authError(error){
    const code = error && error.code || "";
    const messages = {
      "auth/invalid-email": "Confira o e-mail digitado.",
      "auth/missing-password": "Digite sua senha.",
      "auth/weak-password": "Use uma senha mais forte, com pelo menos 8 caracteres.",
      "auth/email-already-in-use": "Este e-mail já tem conta. Entre ou recupere a senha.",
      "auth/invalid-credential": "E-mail ou senha incorretos.",
      "auth/user-not-found": "E-mail ou senha incorretos.",
      "auth/wrong-password": "E-mail ou senha incorretos.",
      "auth/too-many-requests": "Muitas tentativas. Aguarde um pouco e tente de novo.",
      "auth/network-request-failed": "Sem conexão com o Firebase. Confira sua internet.",
      "auth/popup-closed-by-user": "A janela do Google foi fechada antes de concluir.",
      "auth/popup-blocked": "O navegador bloqueou a janela do Google. Vou tentar pelo redirecionamento.",
      "auth/unauthorized-domain": "Este domínio ainda não foi autorizado no Firebase Authentication.",
      "auth/operation-not-allowed": "Este método de login ainda não foi ativado no Firebase.",
      "auth/requires-recent-login": "Por segurança, confirme sua identidade e tente de novo.",
      "auth/credential-already-in-use": "Esta credencial já está ligada a outra conta.",
      "auth/user-mismatch": "A confirmação não corresponde à conta conectada."
    };
    return messages[code] || "Não consegui concluir agora. Tente de novo em alguns instantes.";
  }
  function setMessage(text, success){
    const el = modal && modal.querySelector("[data-account-message]");
    if(!el) return;
    el.textContent = text || "";
    el.className = text ? `alert${success ? " success" : ""}` : "hidden";
  }
  function setBusy(busy){
    if(!modal) return;
    modal.querySelectorAll("button, input").forEach(el=>{ el.disabled = busy; });
  }

  function renderAccount(mode){
    ensureModal();
    const body = modal.querySelector("[data-account-body]");
    if(!configured){
      body.innerHTML = `
        <p class="lead">O cadastro está quase pronto.</p>
        <p>Falta conectar o projeto Firebase do Ikasi. Assim que a configuração pública for adicionada, esta tela permitirá entrar com e-mail/senha ou Google e sincronizar o progresso.</p>
        <p class="note">Nenhuma senha é salva no banco de dados do Ikasi.</p>`;
      return;
    }
    if(currentUser && !currentUser.emailVerified){
      body.innerHTML = `
        <p class="lead">Confirme seu e-mail para estudar.</p>
        <p>Enviamos um link de confirmação para <strong>${escapeHTML(currentUser.email || "")}</strong>. Depois de clicar nele, volte aqui e toque em “Já confirmei”.</p>
        <div class="hidden" data-account-message role="alert"></div>
        <div class="row" style="margin-top:18px">
          <button class="btn" type="button" data-account-refresh>Já confirmei</button>
          <button class="btn ghost" type="button" data-account-resend>Reenviar e-mail</button>
          <button class="btn ghost" type="button" data-account-signout>Sair</button>
        </div>`;
      bindAccountActions();
      return;
    }
    if(currentUser){
      body.innerHTML = `
        <p class="lead">${escapeHTML(currentUser.displayName || "Conta conectada")}</p>
        <p><strong>${escapeHTML(currentUser.email || "")}</strong></p>
        <p class="note" data-sync-status>Progresso sincronizado com sua conta.</p>
        <div class="hidden" data-account-message role="alert"></div>
        <div class="row" style="margin-top:18px">
          <button class="btn" type="button" data-account-sync>Sincronizar agora</button>
          <button class="btn ghost" type="button" data-account-export>Exportar meus dados</button>
          <button class="btn ghost" type="button" data-account-signout>Sair</button>
        </div>
        <div class="account-settings">
          <h3>Nome de exibição</h3>
          <form data-account-name-form>
            <label for="accountDisplayName">Nome que aparece no Ikasi</label>
            <input id="accountDisplayName" name="displayName" type="text" autocomplete="name" maxlength="80" value="${escapeHTML(currentUser.displayName || "")}">
            <button class="btn ghost account-submit" type="submit">Salvar nome</button>
          </form>
          <h3>Senha</h3>
          ${hasPasswordProvider(currentUser) ? `
          <form data-account-password-form>
            <label for="accountNewPassword">Nova senha</label>
            <input id="accountNewPassword" name="newPassword" type="password" autocomplete="new-password" minlength="8" required>
            <label for="accountNewPasswordConfirm">Confirme a nova senha</label>
            <input id="accountNewPasswordConfirm" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required>
            <div class="hidden" data-reauth-box>
              <p class="note">Por segurança, confirme sua senha atual para concluir a troca.</p>
              <label for="accountCurrentPassword">Senha atual</label>
              <input id="accountCurrentPassword" name="currentPassword" type="password" autocomplete="current-password">
            </div>
            <button class="btn ghost account-submit" type="submit">Trocar senha</button>
          </form>` : `
          <p class="note">Sua conta entra com o Google e não tem senha do Ikasi para trocar. Para mudar a senha, use as configurações da sua conta Google. Se um dia você também criar uma senha aqui pelo link “Esqueci minha senha”, a troca passa a aparecer nesta tela.</p>`}
          <h3>Leitura</h3>
          <div class="font-size-control" data-font-size-control></div>
          <p class="note">O tamanho da fonte fica salvo nas suas preferências e acompanha sua conta.</p>
        </div>
        <details class="more">
          <summary>Excluir conta e dados</summary>
          <p class="note">Isso apaga seu progresso, favoritos, cards pessoais e sua conta. Não dá para desfazer.</p>
          <button class="btn danger" type="button" data-account-delete>Excluir minha conta</button>
        </details>
        <p class="note"><a href="./privacidade.html">Privacidade e uso dos dados</a></p>`;
      bindAccountActions();
      return;
    }
    const signup = mode === "signup";
    body.innerHTML = `
      <p>${isLanguagePage ? "Entre para estudar e manter seu progresso salvo entre aparelhos." : "Crie sua conta para estudar e manter seu progresso salvo entre aparelhos."}</p>
      <div class="account-tabs" role="tablist" aria-label="Conta">
        <button type="button" role="tab" aria-selected="${!signup}" data-account-tab="login">Entrar</button>
        <button type="button" role="tab" aria-selected="${signup}" data-account-tab="signup">Criar conta</button>
      </div>
      <form data-account-form>
        ${signup ? `<label for="accountName">Nome (opcional)</label><input id="accountName" name="name" type="text" autocomplete="name" maxlength="80">` : ""}
        <label for="accountEmail">E-mail</label>
        <input id="accountEmail" name="email" type="email" autocomplete="email" required>
        <label for="accountPassword">Senha</label>
        <input id="accountPassword" name="password" type="password" autocomplete="${signup ? "new-password" : "current-password"}" minlength="8" required>
        <div class="hidden" data-account-message role="alert"></div>
        <button class="btn account-submit" type="submit">${signup ? "Criar conta" : "Entrar"}</button>
      </form>
      <div class="account-divider"><span>ou</span></div>
      <button class="btn ghost account-submit" type="button" data-account-google>Continuar com Google</button>
      ${signup ? "" : `<p class="note" style="text-align:center"><button class="link-button" type="button" data-account-reset>Esqueci minha senha</button></p>`}
      <p class="note">Ao continuar, você concorda com o uso dos dados descrito na <a href="./privacidade.html">página de privacidade</a>. Sua senha fica sob responsabilidade do Firebase Authentication e não é salva no banco do Ikasi.</p>`;
    body.querySelectorAll("[data-account-tab]").forEach(btn=>{
      btn.addEventListener("click", ()=>renderAccount(btn.dataset.accountTab));
    });
    body.querySelector("[data-account-form]").addEventListener("submit", event=>{
      event.preventDefault();
      submitEmailForm(signup, event.currentTarget);
    });
    body.querySelector("[data-account-google]").addEventListener("click", signInGoogle);
    const reset = body.querySelector("[data-account-reset]");
    if(reset) reset.addEventListener("click", resetPassword);
  }

  async function submitEmailForm(signup, form){
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const name = String(data.get("name") || "").trim();
    setBusy(true); setMessage("");
    try{
      if(signup){
        const credential = await firebase.createUserWithEmailAndPassword(auth, email, password);
        if(name) await firebase.updateProfile(credential.user, {displayName:name});
        await firebase.sendEmailVerification(credential.user);
        toast("Conta criada. Confirme seu e-mail para estudar.");
      }else{
        await firebase.signInWithEmailAndPassword(auth, email, password);
      }
    }catch(error){
      setMessage(authError(error));
    }finally{ setBusy(false); }
  }
  async function signInGoogle(){
    setBusy(true); setMessage("");
    try{
      const provider = new firebase.GoogleAuthProvider();
      provider.setCustomParameters({prompt:"select_account"});
      await firebase.signInWithPopup(auth, provider);
    }catch(error){
      if(error && (error.code === "auth/popup-blocked" || error.code === "auth/cancelled-popup-request")){
        try{
          const provider = new firebase.GoogleAuthProvider();
          provider.setCustomParameters({prompt:"select_account"});
          await firebase.signInWithRedirect(auth, provider);
          return;
        }catch(redirectError){ setMessage(authError(redirectError)); }
      }else{
        setMessage(authError(error));
      }
    }finally{ setBusy(false); }
  }
  async function resetPassword(){
    const input = modal.querySelector("#accountEmail");
    const email = input && input.value.trim();
    if(!email){ setMessage("Digite seu e-mail para receber o link de recuperação."); if(input) input.focus(); return; }
    setBusy(true);
    try{
      await firebase.sendPasswordResetEmail(auth, email);
      setMessage("Se este e-mail tiver conta, enviaremos um link para criar uma nova senha.", true);
    }catch(error){ setMessage(authError(error)); }
    finally{ setBusy(false); }
  }

  async function changeDisplayName(form){
    const name = String(new FormData(form).get("displayName") || "").trim().slice(0,80);
    setBusy(true); setMessage("");
    try{
      await firebase.updateProfile(currentUser, {displayName:name || null});
      currentUser = auth.currentUser;
      setAccountButtons();
      await syncNow(true).catch(()=>{});
      renderAccount("account");
      setMessage(name ? "Nome atualizado." : "Nome removido. O botão da conta mostra seu e-mail.", true);
    }catch(error){ setMessage(authError(error)); }
    finally{ setBusy(false); }
  }
  async function reauthenticate(currentPassword){
    if(hasPasswordProvider(currentUser)){
      if(!currentPassword) return false;
      const credential = firebase.EmailAuthProvider.credential(currentUser.email, currentPassword);
      await firebase.reauthenticateWithCredential(currentUser, credential);
      return true;
    }
    const provider = new firebase.GoogleAuthProvider();
    provider.setCustomParameters({prompt:"select_account"});
    await firebase.reauthenticateWithPopup(currentUser, provider);
    return true;
  }
  async function changePassword(form){
    const data = new FormData(form);
    const password = String(data.get("newPassword") || "");
    const confirmation = String(data.get("confirmPassword") || "");
    const currentPassword = String(data.get("currentPassword") || "");
    const problem = validateNewPassword(password, confirmation);
    if(problem){ setMessage(problem); return; }
    if(!hasPasswordProvider(currentUser)){
      setMessage("Sua conta entra com o Google e não tem senha do Ikasi para trocar.");
      return;
    }
    setBusy(true); setMessage("");
    try{
      try{
        await firebase.updatePassword(currentUser, password);
      }catch(error){
        if(!error || error.code !== "auth/requires-recent-login") throw error;
        const box = modal.querySelector("[data-reauth-box]");
        if(!currentPassword){
          if(box) box.classList.remove("hidden");
          const input = modal.querySelector("#accountCurrentPassword");
          if(input) input.focus();
          setMessage("Por segurança, confirme sua senha atual e toque em Trocar senha de novo.");
          return;
        }
        await reauthenticate(currentPassword);
        currentUser = auth.currentUser;
        await firebase.updatePassword(currentUser, password);
      }
      form.reset();
      setMessage("Senha trocada. Use a nova senha na próxima vez que entrar.", true);
    }catch(error){ setMessage(authError(error)); }
    finally{ setBusy(false); }
  }
  function bindAccountActions(){
    const on = (selector, handler)=>{
      const el = modal.querySelector(selector);
      if(el) el.addEventListener("click", handler);
    };
    on("[data-account-refresh]", async ()=>{
      setBusy(true);
      try{
        await currentUser.reload();
        currentUser = auth.currentUser;
        await handleUser(currentUser, true);
        if(currentUser && currentUser.emailVerified) toast("E-mail confirmado. Bons estudos.");
        else setMessage("Ainda não vi a confirmação. Clique no link do e-mail e tente de novo.");
      }catch(error){ setMessage(authError(error)); }
      finally{ setBusy(false); }
    });
    on("[data-account-resend]", async ()=>{
      setBusy(true);
      try{ await firebase.sendEmailVerification(currentUser); setMessage("E-mail de confirmação reenviado.", true); }
      catch(error){ setMessage(authError(error)); }
      finally{ setBusy(false); }
    });
    on("[data-account-signout]", async ()=>{
      await syncNow(true).catch(()=>{});
      await firebase.signOut(auth);
    });
    on("[data-account-sync]", async ()=>{
      setBusy(true);
      try{ await syncNow(true); setMessage("Progresso sincronizado.", true); }
      catch(error){ setMessage("Não consegui sincronizar agora. Seu progresso continua salvo neste aparelho."); }
      finally{ setBusy(false); }
    });
    on("[data-account-export]", exportData);
    on("[data-account-delete]", deleteAccount);
    const nameForm = modal.querySelector("[data-account-name-form]");
    if(nameForm) nameForm.addEventListener("submit", event=>{ event.preventDefault(); changeDisplayName(event.currentTarget); });
    const passwordForm = modal.querySelector("[data-account-password-form]");
    if(passwordForm) passwordForm.addEventListener("submit", event=>{ event.preventDefault(); changePassword(event.currentTarget); });
    if(window.Ikasi && Ikasi.bindFontSizeControls) Ikasi.bindFontSizeControls(modal);
  }
  function exportData(){
    const state = readLocalState();
    const backup = {
      app:"Ikasi", version:3, exportedAt:new Date().toISOString(),
      account:{email:currentUser && currentUser.email || "", displayName:currentUser && currentUser.displayName || ""},
      progress:state.progress, favorites:state.favorites, personalCards:state.personalCards,
      prefs:state.prefs, activity:state.activity, theme:state.theme
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {type:"application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ikasi-meus-dados.json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
  }
  async function deleteAccount(){
    if(!confirm("Excluir sua conta e todos os dados do Ikasi? Isso não pode ser desfeito.")) return;
    if(!confirm("Tem certeza? Seu progresso, favoritos e cards pessoais serão apagados.")) return;
    const lastSignIn = Date.parse(currentUser.metadata && currentUser.metadata.lastSignInTime || "");
    if(!lastSignIn || Date.now() - lastSignIn > 5 * 60 * 1000){
      setMessage("Por segurança, saia, entre de novo e repita a exclusão. Nada foi apagado ainda.");
      return;
    }
    setBusy(true);
    try{
      const uid = currentUser.uid;
      const batch = firebase.writeBatch(db);
      batch.delete(firebase.doc(db, "users", uid));
      for(const lang of LANGS) batch.delete(firebase.doc(db, "users", uid, "languages", lang));
      await batch.commit();
      await firebase.deleteUser(currentUser);
      for(const key of Object.values(KEYS)) try{ localStorage.removeItem(key); }catch(e){}
      toast("Conta e dados excluídos.");
      location.href = "./index.html";
    }catch(error){ setMessage(authError(error)); }
    finally{ setBusy(false); }
  }

  async function loadCloudState(uid){
    const userSnap = await firebase.getDoc(firebase.doc(db, "users", uid));
    const user = userSnap.exists() ? userSnap.data() : {};
    const progress = {};
    const personalCards = [];
    for(const lang of LANGS){
      const snap = await firebase.getDoc(firebase.doc(db, "users", uid, "languages", lang));
      if(!snap.exists()) continue;
      Object.assign(progress, snap.data().progress || {});
      personalCards.push(...(snap.data().personalCards || []));
    }
    return {
      progress,
      favorites:user.favorites || [],
      prefs:user.prefs || {},
      activity:user.activity || {dates:{}, sessions:0},
      personalCards,
      theme:user.theme || "dark",
      displayName:user.displayName || ""
    };
  }
  async function uploadState(state, keys){
    if(!currentUser || !currentUser.emailVerified) return;
    const uid = currentUser.uid;
    const changedKeys = keys instanceof Set ? keys : new Set();
    const batch = firebase.writeBatch(db);
    const all = changedKeys.size === 0;
    const userKeys = [KEYS.favorites, KEYS.prefs, KEYS.activity, KEYS.theme];
    if(all || userKeys.some(key=>changedKeys.has(key))){
      batch.set(firebase.doc(db, "users", uid), Object.assign(userDocument(state), {
        updatedAt: firebase.serverTimestamp()
      }));
    }
    const currentLang = document.body && document.body.dataset && document.body.dataset.lang;
    for(const lang of LANGS){
      const progressChanged = changedKeys.has(KEYS.progress) && (!currentLang || lang === currentLang);
      if(all || progressChanged || changedKeys.has(KEYS.extra)){
        batch.set(firebase.doc(db, "users", uid, "languages", lang), Object.assign(splitByLanguage(state, lang), {
          updatedAt: firebase.serverTimestamp()
        }));
      }
    }
    await batch.commit();
  }
  async function initialSync(){
    if(!currentUser || !currentUser.emailVerified) return;
    setSyncStatus("Sincronizando seu progresso...", navigator.onLine ? "saving" : "offline");
    const local = readLocalState();
    const cloud = await loadCloudState(currentUser.uid);
    const merged = mergeState(local, cloud);
    merged.displayName = currentUser.displayName || merged.displayName;
    const comparable = state => JSON.stringify({
      progress:state.progress, favorites:state.favorites, prefs:state.prefs,
      activity:state.activity, personalCards:state.personalCards, theme:state.theme
    });
    const before = comparable(local);
    const after = comparable(merged);
    writeLocalState(merged);
    if(comparable(cloud) !== after) await uploadState(merged, null);
    setSyncStatus("Progresso sincronizado com sua conta.", "saved");
    if(before !== after){
      const flag = `ikasi_cloud_reloaded_${currentUser.uid}_${location.pathname}`;
      if(!sessionStorage.getItem(flag)){
        sessionStorage.setItem(flag, "1");
        location.reload();
      }
    }
  }
  async function syncNow(force){
    if(!configured || !currentUser || !currentUser.emailVerified) return;
    if(syncing && !force) return;
    const keys = new Set(pendingSyncKeys);
    pendingSyncKeys.clear();
    syncing = true;
    setSyncStatus("Sincronizando...", navigator.onLine ? "saving" : "offline");
    try{
      await uploadState(readLocalState(), force ? null : keys);
      setSyncStatus("Progresso sincronizado com sua conta.", "saved");
    }catch(error){
      keys.forEach(key=>pendingSyncKeys.add(key));
      setSyncStatus("Sem sincronização agora. O progresso está salvo neste aparelho.", navigator.onLine ? "error" : "offline");
      throw error;
    }finally{ syncing = false; }
  }
  function scheduleSync(key){
    if(!configured || !currentUser || !currentUser.emailVerified) return;
    const syncKeys = [KEYS.progress, KEYS.favorites, KEYS.prefs, KEYS.activity, KEYS.extra, KEYS.theme];
    if(key && !syncKeys.includes(key)) return;
    if(key) pendingSyncKeys.add(key);
    setSyncStatus(navigator.onLine ? "Salvando..." : "Offline. O progresso está salvo neste aparelho.", navigator.onLine ? "saving" : "offline");
    clearTimeout(syncTimer);
    syncTimer = setTimeout(()=>syncNow(false).catch(()=>{}), 900);
  }

  async function handleUser(user, forceRender){
    currentUser = user || null;
    setAccountButtons();
    if(!currentUser || !currentUser.emailVerified) emitAuthState();
    if(!configured) return;
    if(isLanguagePage && (!currentUser || !currentUser.emailVerified)){
      lockGate(true);
      renderAccount(currentUser ? "account" : "login");
      return;
    }
    lockGate(false);
    if(currentUser && currentUser.emailVerified){
      try{ await initialSync(); }
      catch(error){ setSyncStatus("Não consegui sincronizar agora. O progresso local continua disponível.", navigator.onLine ? "error" : "offline"); }
      if(!intendedDestination) intendedDestination = sessionStorage.getItem("ikasi_intended_destination");
      if(intendedDestination){
        const destination = intendedDestination;
        intendedDestination = null;
        sessionStorage.removeItem("ikasi_intended_destination");
        location.href = destination;
        return;
      }
      emitAuthState();
      if(modal && !modal.classList.contains("hidden")) renderAccount("account");
    }else if(forceRender && modal && !modal.classList.contains("hidden")){
      renderAccount(currentUser ? "account" : "login");
    }
  }

  async function initFirebase(){
    if(!configured) return;
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
    const [appModule, authModule, firestoreModule] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`)
    ]);
    firebase = Object.assign({}, appModule, authModule, firestoreModule);
    const app = firebase.initializeApp(config);
    auth = firebase.getAuth(app);
    auth.languageCode = "pt-BR";
    db = firebase.getFirestore(app);
    try{ await firebase.getRedirectResult(auth); }catch(error){ toast(authError(error)); }
    firebase.onAuthStateChanged(auth, user=>{ handleUser(user, false); });
  }

  accountButtons().forEach(btn=>btn.addEventListener("click", ()=>openModal(currentUser ? "account" : "login")));
  document.addEventListener("ikasi:local-data-changed", event=>{
    scheduleSync(event.detail && event.detail.key);
  });
  window.addEventListener("online", ()=>scheduleSync(null));
  window.addEventListener("offline", ()=>{
    if(currentUser && currentUser.emailVerified){
      setSyncStatus("Offline. O progresso está salvo neste aparelho.", "offline");
    }
  });
  document.addEventListener("visibilitychange", ()=>{
    if(document.visibilityState === "hidden") syncNow(false).catch(()=>{});
  });

  if(configured && !isLanguagePage){
    document.querySelectorAll('a[href="./ingles.html"], a[href="./espanhol.html"], a[href="./coreano.html"]').forEach(link=>{
      link.addEventListener("click", event=>{
        if(currentUser && currentUser.emailVerified) return;
        event.preventDefault();
        intendedDestination = link.getAttribute("href");
        sessionStorage.setItem("ikasi_intended_destination", intendedDestination);
        openModal("login");
      });
    });
  }
  if(configured && isLanguagePage){
    document.body.classList.add("auth-loading");
    lockGate(true);
    modal.querySelector("[data-account-body]").innerHTML = '<p class="lead">Verificando sua conta...</p>';
  }
  setAccountButtons();
  initFirebase().catch(()=>{
    if(isLanguagePage && configured){
      lockGate(true);
      renderAccount("login");
      setMessage("Não consegui conectar ao Firebase. Confira sua internet e recarregue a página.");
    }
  });
})();
