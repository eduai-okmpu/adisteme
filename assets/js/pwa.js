/* pwa.js — офлайн режим (Service Worker), орнату шақыруы және желі күйі. */
(function () {
  "use strict";

  const PWA = {};
  let deferredPrompt = null;
  let swReady = false;
  let swSupported = false;
  let listenersBound = false;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || "");

  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }
  function isSecureCtx() {
    return location.protocol === "https:" || /^localhost$|^127\.0\.0\.1$|^\[::1\]$/.test(location.hostname);
  }

  PWA.statusText = function () {
    const parts = [];
    if (!navigator.onLine) parts.push("Қазір офлайн: сайт кэштен ашылып тұр.");
    else parts.push("Желіге қосылған.");
    if (swReady) parts.push("Офлайн кэш дайын: сайт интернетсіз де жұмыс істейді.");
    else if (swSupported) parts.push("Офлайн кэш дайындалуда…");
    else if (!isSecureCtx()) parts.push("Офлайн кэш тек HTTPS арқылы қосылады.");
    else parts.push("Бұл браузер Service Worker-ді қолдамайды.");
    if (isStandalone()) parts.push("Сайт қосымша ретінде ашылып тұр.");
    return parts.join(" ");
  };

  PWA.updateUI = function () {
    U.qsa("[data-pwa-status]").forEach((el) => { el.textContent = PWA.statusText(); });
    const top = document.getElementById("install-btn");
    if (top) {
      const show = !!deferredPrompt || (isIOS && !isStandalone());
      top.hidden = !show;
    }
    document.documentElement.classList.toggle("offline", !navigator.onLine);
  };

  PWA.install = async function () {
    if (isStandalone()) { U.toast("Сайт қазірдің өзінде қосымша ретінде ашылып тұр"); return; }
    if (deferredPrompt) {
      const ev = deferredPrompt;
      deferredPrompt = null;
      try {
        ev.prompt();
        const choice = await ev.userChoice;
        if (choice && choice.outcome === "accepted") U.toast("Сайт қосымша ретінде орнатылуда…");
        else U.toast("Орнатудан бас тартылды. Кейін қайта көруге болады.");
      } catch (e) {
        U.toast("Орнату терезесін ашу мүмкін болмады");
      }
      PWA.updateUI();
      return;
    }
    if (isIOS) U.toast("Safari мәзіріндегі «Бөлісу» → «Экранға қосу» түймесін таңдаңыз");
    else U.toast("Браузер мәзірінен «Қосымша ретінде орнату» немесе «Орнату» түймесін таңдаңыз");
  };

  PWA.register = function () {
    if (!("serviceWorker" in navigator) || !isSecureCtx()) return;
    swSupported = true;
    const reg = () => {
      navigator.serviceWorker.register("sw.js", { scope: "./" }).then((registration) => {
        if (navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(() => { swReady = true; PWA.updateUI(); });
        if (registration.waiting) registration.waiting.addEventListener("statechange", PWA.updateUI);
        registration.addEventListener("updatefound", () => {
          const nw = registration.installing;
          if (nw) nw.addEventListener("statechange", () => { if (nw.state === "activated") { swReady = true; PWA.updateUI(); } });
        });
      }).catch((err) => {
        swSupported = false;
        console.warn("Service Worker тіркелмеді:", err && err.message);
        PWA.updateUI();
      });
    };
    if (document.readyState === "complete") reg();
    else window.addEventListener("load", reg, { once: true });
  };

  PWA.mount = function (view) {
    const box = view && view.querySelector("#pwa-box");
    if (!box) return;
    const installed = isStandalone();
    box.innerHTML = `<div class="pwa-card">
      <div class="pwa-ico" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M12 3v11m0 0 4-4m-4 4-4-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 16.5v2A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
      </div>
      <div class="pwa-body">
        <h3>Қосымша ретінде орнату және офлайн оқу</h3>
        <p>Сайтты телефонға немесе компьютерге қосымша ретінде орнатыңыз: ол жеке терезеде ашылып, интернетсіз де кітаптың мәтіні, интерактивті суреттер, тесттер және барлық беттер жергілікті кэштен жүктеледі.</p>
        <p class="pwa-status" data-pwa-status role="status">${U.esc(PWA.statusText())}</p>
        <div class="pwa-actions">
          <button class="btn primary" type="button" data-pwa-install>${installed ? "Қосымша ретінде ашылып тұр" : "Орнату"}</button>
          <span class="pwa-hint">iPhone/iPad: Safari → «Бөлісу» → «Экранға қосу». Android/Chrome: мәзір → «Қосымша ретінде орнату».</span>
        </div>
      </div>
    </div>`;
  };

  PWA.init = function () {
    PWA.register();
    if (!listenersBound) {
      listenersBound = true;
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredPrompt = e;
        PWA.updateUI();
      });
      window.addEventListener("appinstalled", () => {
        deferredPrompt = null;
        PWA.updateUI();
        U.toast("Сайт қосымша ретінде орнатылды");
      });
      window.addEventListener("online", () => { PWA.updateUI(); U.toast("Желі қосылды"); });
      window.addEventListener("offline", () => { PWA.updateUI(); U.toast("Офлайн режим: сайт кэштен жұмыс істеп тұр"); });
      document.addEventListener("click", (e) => {
        const b = e.target.closest("[data-pwa-install]");
        if (b) { e.preventDefault(); PWA.install(); }
      });
    }
    PWA.updateUI();
  };

  window.PWA = PWA;
})();
