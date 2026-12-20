/* account.js — жергілікті аккаунт: тіркелу, кіру, жеке профиль, шығу.
   Сайт статикалық (сервер жоқ): аккаунттар мен оқу деректері браузердің
   localStorage-інде сақталады, құпиясөз тұзбен SHA-256 хэші түрінде жазылады. */
(function () {
  "use strict";

  const USERS_KEY = "sea_v4_accounts";
  const SESSION_KEY = "sea_v4_session";
  const Account = {};
  let onChange = null;

  /* ---------- қойма ---------- */
  function readUsers() {
    try {
      const a = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function writeUsers(arr) {
    try { localStorage.setItem(USERS_KEY, JSON.stringify(arr)); } catch (e) { /* ignore */ }
  }
  function readSession() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      return s && s.id ? s : null;
    } catch (e) { return null; }
  }
  function writeSession(s) {
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* ignore */ }
  }

  function current() {
    const s = readSession();
    if (!s) return null;
    return readUsers().find((u) => u.id === s.id) || null;
  }

  /* ---------- көмекшілер ---------- */
  function normEmail(e) { return String(e || "").trim().toLowerCase(); }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }

  function hex(buf) {
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function randomHex(n) {
    const a = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a);
    else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function newId() { return "u" + Date.now().toString(36) + randomHex(3); }

  async function hashPassword(password, salt) {
    const text = salt + ":" + password;
    if (window.crypto && window.crypto.subtle && window.crypto.subtle.digest) {
      try {
        const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return hex(buf);
      } catch (e) { /* құпия емес контекст — төмендегі қарапайым хэшке ауысамыз */ }
    }
    /* Желілік емес контекстке арналған қосарланған FNV-1a (тек жергілікті сақтау үшін) */
    let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
    }
    return "fnv" + h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }

  function initials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  }
  function firstName(name) { return String(name || "").trim().split(/\s+/)[0] || ""; }
  function fmtDate(ts) {
    const d = new Date(ts);
    const months = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым",
      "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  /* Бейтаныс қонақтың прогресін жаңа тіркелген аккаунтқа көшіру */
  function migrateGuest(uid) {
    ["sea_v4_progress", "sea_v4_quiz"].forEach((k) => {
      try {
        const guest = localStorage.getItem(k);
        if (guest != null && localStorage.getItem(k + "@" + uid) == null) {
          localStorage.setItem(k + "@" + uid, guest);
          localStorage.removeItem(k);
        }
      } catch (e) { /* ignore */ }
    });
  }

  /* ---------- тіркелу / кіру / шығу ---------- */
  Account.register = async function (data) {
    data = data || {};
    const name = String(data.name || "").trim().replace(/\s+/g, " ");
    const email = normEmail(data.email);
    const password = String(data.password || "");
    const password2 = data.password2 == null ? password : String(data.password2);
    if (name.length < 2) return { ok: false, error: "Аты-жөні кемінде 2 таңба болуы керек." };
    if (name.length > 60) return { ok: false, error: "Аты-жөні тым ұзын (60 таңбадан аспауы керек)." };
    if (!validEmail(email)) return { ok: false, error: "Email мекенжайын дұрыс енгізіңіз (мысалы, aty@example.com)." };
    if (password.length < 6) return { ok: false, error: "Құпиясөз кемінде 6 таңбадан тұруы керек." };
    if (password !== password2) return { ok: false, error: "Құпиясөздер сәйкес келмейді." };
    const users = readUsers();
    if (users.some((u) => u.email === email)) {
      return { ok: false, error: "Бұл email-мен аккаунт тіркелген. «Кіру» қойындысына өтіңіз." };
    }
    const salt = randomHex(12);
    const pass = await hashPassword(password, salt);
    const user = { id: newId(), name, email, salt, pass, created: Date.now() };
    users.push(user);
    writeUsers(users);
    migrateGuest(user.id);
    writeSession({ id: user.id, ts: Date.now() });
    if (onChange) onChange(user);
    return { ok: true, user };
  };

  Account.login = async function (data) {
    data = data || {};
    const email = normEmail(data.email);
    const password = String(data.password || "");
    if (!email) return { ok: false, error: "Emailді енгізіңіз." };
    if (!password) return { ok: false, error: "Құпиясөзді енгізіңіз." };
    const user = readUsers().find((u) => u.email === email);
    if (!user) return { ok: false, error: "Бұл email-мен аккаунт табылмады. Алдымен тіркеліңіз." };
    const pass = await hashPassword(password, user.salt);
    if (pass !== user.pass) return { ok: false, error: "Құпиясөз қате. Қайта көріңіз." };
    writeSession({ id: user.id, ts: Date.now() });
    if (onChange) onChange(user);
    return { ok: true, user };
  };

  Account.logout = function () {
    writeSession(null);
    if (onChange) onChange(null);
  };

  Account.remove = function () {
    const user = current();
    if (!user) return;
    writeUsers(readUsers().filter((u) => u.id !== user.id));
    writeSession(null);
    ["sea_v4_progress", "sea_v4_quiz"].forEach((k) => {
      try { localStorage.removeItem(k + "@" + user.id); } catch (e) { /* ignore */ }
    });
    if (onChange) onChange(null);
  };

  /* ---------- жоғарғы жолақ пен бүйір мәзір ---------- */
  Account.syncTopbar = function () {
    const btn = document.getElementById("account-btn");
    if (!btn) return;
    const u = current();
    const av = btn.querySelector(".acc-avatar");
    const lab = btn.querySelector(".acc-label");
    btn.classList.toggle("on", !!u);
    if (u) {
      if (av) av.textContent = initials(u.name);
      if (lab) lab.textContent = firstName(u.name);
      btn.title = `${u.name} · жеке профиль`;
      btn.setAttribute("aria-label", `${initials(u.name)}, ${u.name} — аккаунт`);
    } else {
      if (av) av.textContent = "";
      if (lab) lab.textContent = "Кіру";
      btn.title = "Кіру немесе тіркелу";
      btn.setAttribute("aria-label", "Кіру немесе тіркелу");
    }
    const sideSub = document.querySelector('.side-link[href="#/account"] .sub');
    if (sideSub) sideSub.textContent = u ? firstName(u.name) + " · профиль" : "тіркелу және профиль";
  };

  /* ---------- интерфейс ---------- */
  Account.pageHtml = function () {
    return `<div class="page tool-page account-page" style="--accent:var(--teal)">
      <header class="page-head">
        <p class="kicker">Жеке кабинет</p>
        <h1 class="page-title">Аккаунт</h1>
        <p class="page-sub">Тіркеліп кіріңіз — оқу прогресіңіз, тест нәтижелеріңіз және ашылған есептеріңіз осы аккаунтқа бекітіледі. Аккаунт осы құрылғының браузерінде сақталады.</p>
        <div class="rule-gold"></div>
      </header>
      <div id="account-box" class="account-box no-type"></div>
      <div id="pwa-box" class="pwa-box no-type"></div>
    </div>`;
  };

  function authHtml(mode) {
    const reg = mode === "register";
    return `<div class="auth-card">
      <div class="auth-tabs" role="tablist" aria-label="Аккаунт әрекеттері">
        <button type="button" class="auth-tab${reg ? "" : " on"}" data-auth-tab="login" role="tab" aria-selected="${!reg}">Кіру</button>
        <button type="button" class="auth-tab${reg ? " on" : ""}" data-auth-tab="register" role="tab" aria-selected="${reg}">Тіркелу</button>
      </div>
      <form class="auth-form" id="auth-form" novalidate autocomplete="on">
        ${reg ? `<label class="auth-field"><span>Аты-жөні</span>
          <input type="text" name="name" autocomplete="name" placeholder="Мысалы, Айгүл Серікқызы" maxlength="60" required>
        </label>` : ""}
        <label class="auth-field"><span>Email</span>
          <input type="email" name="email" autocomplete="${reg ? "email" : "username"}" placeholder="aty@example.com" inputmode="email" required>
        </label>
        <label class="auth-field"><span>Құпиясөз</span>
          <input type="password" name="password" autocomplete="${reg ? "new-password" : "current-password"}" placeholder="${reg ? "Кемінде 6 таңба" : "Құпиясөзіңіз"}" required>
        </label>
        ${reg ? `<label class="auth-field"><span>Құпиясөзді қайталау</span>
          <input type="password" name="password2" autocomplete="new-password" placeholder="Құпиясөзді қайта енгізіңіз" required>
        </label>` : ""}
        <div class="auth-msg" role="alert" aria-live="polite"></div>
        <button class="btn primary auth-submit" type="submit">${reg ? "Тіркелу" : "Кіру"}</button>
      </form>
      <p class="auth-note">${reg
        ? "Тіркелу тегін. Аккаунт тек осы браузерде сақталады (сервер жоқ), сондықтан басқа құрылғыға көшпейді. Құпиясөз тұзбен SHA-256 хэші түрінде жазылады; бұған дейінгі қонақ прогресіңіз жаңа аккаунтқа көшіріледі."
        : "Аккаунтыңыз әлі жоқ па? «Тіркелу» қойындысын таңдаңыз — бір минуттан аз уақыт алады."}</p>
    </div>`;
  }

  function mountAuth(box, mode) {
    box.innerHTML = authHtml(mode);
    U.qsa(".auth-tab", box).forEach((tab) => {
      tab.addEventListener("click", () => mountAuth(box, tab.dataset.authTab));
    });
    const form = U.qs("#auth-form", box);
    const msg = U.qs(".auth-msg", box);
    const submit = U.qs(".auth-submit", box);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const data = {
        name: fd.get("name") || "", email: fd.get("email") || "",
        password: fd.get("password") || "", password2: fd.get("password2"),
      };
      msg.className = "auth-msg"; msg.textContent = "";
      submit.disabled = true;
      const label = submit.textContent;
      submit.textContent = "Тексерілуде…";
      let res;
      try {
        res = mode === "register" ? await Account.register(data) : await Account.login(data);
      } catch (err) {
        res = { ok: false, error: "Күтпеген қате: " + (err && err.message ? err.message : err) };
      }
      if (!res.ok) {
        submit.disabled = false; submit.textContent = label;
        msg.className = "auth-msg err"; msg.textContent = res.error || "Қате орын алды.";
        return;
      }
      U.toast(mode === "register"
        ? `Қош келдіңіз, ${firstName(res.user.name)}! Аккаунт тіркелді`
        : `Қайта оралуыңызбен, ${firstName(res.user.name)}!`);
      if (!onChange) renderBox(box);
    });
  }

  function mountProfile(box, user) {
    const p = window.Progress && Progress.parts
      ? Progress.parts()
      : { sec: 0, q: { done: 0, ok: 0, total: 24 }, pr: 0, pct: 0 };
    const last = window.Progress && Progress.getLast ? Progress.getLast() : null;
    const contHref = last && last.hash ? last.hash : "#/preface";
    const contLabel = last && last.label ? "Оқуды жалғастыру: " + last.label : "Оқуды бастау";
    const totalProb = (window.PROBLEMS || []).length;
    box.innerHTML = `
      <div class="profile-card">
        <div class="profile-head">
          <div class="profile-avatar" aria-hidden="true">${U.esc(initials(user.name))}</div>
          <div class="profile-id">
            <p class="profile-kicker">Жеке профиль</p>
            <h2 class="profile-name">${U.esc(user.name)}</h2>
            <p class="profile-email">${U.esc(user.email)}</p>
            <p class="profile-since">Тіркелген күні: ${U.esc(fmtDate(user.created))}</p>
          </div>
          <button class="btn ghost profile-logout" type="button" id="acc-logout">Шығу</button>
        </div>
        <div class="profile-stats">
          <div class="pstat"><div class="pk">Жалпы оқу прогресі</div><div class="pv">${p.pct}%</div></div>
          <div class="pstat"><div class="pk">Оқылған параграфтар</div><div class="pv">${p.sec}</div></div>
          <div class="pstat"><div class="pk">Тест сұрақтары</div><div class="pv">${p.q.done} / ${p.q.total}</div><div class="ps">дұрыс: ${p.q.ok}</div></div>
          <div class="pstat"><div class="pk">Қолданбалы есептер</div><div class="pv">${p.pr} / ${totalProb}</div></div>
        </div>
        <div class="profile-actions">
          <a class="btn primary" href="${U.esc(contHref)}">${U.esc(contLabel)}</a>
          <a class="btn" href="#/progress">Толық прогрес</a>
          <a class="btn" href="#/certificate">Сертификат / PDF</a>
          <a class="btn" href="#/quiz">Тест тапсыру</a>
          <button class="btn ghost danger" type="button" id="acc-delete" title="Аккаунтты және оның деректерін біржола жою" style="margin-left:auto">Аккаунтты жою</button>
        </div>
      </div>
      <p class="auth-note">Барлық деректер (прогресс, тест жауаптары, есептер) осы аккаунтқа жеке сақталады және тек осы құрылғының браузерінде болады. Шыққан кезде деректер сақталып қалады — қайта кіргенде жалғастырасыз.</p>`;

    const out = U.qs("#acc-logout", box);
    if (out) out.addEventListener("click", () => {
      const name = firstName(user.name);
      Account.logout();
      U.toast(`${name}, сіз шықтыңыз. Деректер сақталды`);
      if (!onChange) renderBox(box);
    });
    const del = U.qs("#acc-delete", box);
    if (del) del.addEventListener("click", () => {
      if (!window.confirm(`«${user.name}» аккаунтын және оның оқу прогресін, тест нәтижелерін біржола жоясыз ба? Бұл әрекетті қайтару мүмкін емес.`)) return;
      Account.remove();
      U.toast("Аккаунт жойылды");
      if (!onChange) renderBox(box);
    });
  }

  function renderBox(box) {
    if (!box) return;
    const u = current();
    Account.syncTopbar();
    if (u) mountProfile(box, u);
    else mountAuth(box, "login");
  }

  Account.mount = function (view) {
    const box = U.qs("#account-box", view);
    if (box) renderBox(box);
  };

  Account.init = function (cb) {
    onChange = typeof cb === "function" ? cb : null;
    Account.syncTopbar();
  };

  Account.current = current;
  Account.initials = initials;
  window.Account = Account;
})();
