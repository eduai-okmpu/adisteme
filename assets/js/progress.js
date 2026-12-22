/* progress.js — оқу прогресі: оқылған параграфтар, тест ұпайы, қолданбалы есептер,
   «Жалғастыру» нүктесі, прогрес тақтасы. Барлығы localStorage-та (sea_v4_progress). */
(function () {
  "use strict";

  const KEY = "sea_v4_progress";
  function storeKey() { return U.userKey(KEY); }
  const CHAPTERS = BOOK.chapters || [];
  const TOTAL_SECTIONS = CHAPTERS.reduce((s, c) => s + c.sections.length, 0);
  const TOTAL_PROB = (window.PROBLEMS || []).length;

  function blank() { return { read: {}, probs: {}, last: null }; }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(storeKey()) || "null");
      if (d && typeof d === "object") return Object.assign(blank(), d);
    } catch (e) { /* ignore */ }
    return blank();
  }
  let data = load();
  function save() { try { localStorage.setItem(storeKey(), JSON.stringify(data)); } catch (e) { /* ignore */ } }

  /* ---------- есептеулер ---------- */
  function sectionsRead() {
    let n = 0;
    CHAPTERS.forEach((c) => {
      const r = data.read[c.num] || [];
      n += c.sections.filter((s) => r.indexOf(s.anchor) !== -1).length;
    });
    return n;
  }
  function probsDone() {
    const ids = Object.keys(data.probs || {});
    return ids.filter((k) => data.probs[k] && Number(k) <= TOTAL_PROB).length;
  }
  function parts() {
    const sec = sectionsRead();
    const q = window.Quiz ? Quiz.overall() : { ok: 0, done: 0, total: 24 };
    const pr = probsDone();
    const pSec = TOTAL_SECTIONS ? sec / TOTAL_SECTIONS : 0;
    const pQuiz = q.total ? q.done / q.total : 0;
    const pPr = TOTAL_PROB ? pr / TOTAL_PROB : 0;
    const pct = Math.round((pSec * 0.6 + pQuiz * 0.25 + pPr * 0.15) * 100);
    return { sec, q, pr, pSec, pQuiz, pPr, pct: Math.max(0, Math.min(100, pct)) };
  }

  function updatePill() {
    const pill = document.getElementById("prog-pill");
    if (!pill) return;
    const p = parts();
    pill.querySelector(".prog-pill-num").textContent = p.pct + "%";
    pill.setAttribute("aria-label", `Оқу прогресі: ${p.pct}%`);
    pill.style.setProperty("--p", p.pct);
    pill.title = `Оқу прогресі: ${p.pct}% · § ${p.sec}/${TOTAL_SECTIONS} · тест ${p.q.done}/${p.q.total} · есеп ${p.pr}/${TOTAL_PROB}`;
    const dash = document.getElementById("progress-dash");
    if (dash && dash._refresh) dash._refresh();
  }

  /* ---------- оқу оқиғалары ---------- */
  function markSection(ch, anchor) {
    if (!ch || !anchor) return;
    const arr = data.read[ch] || (data.read[ch] = []);
    if (arr.indexOf(anchor) !== -1) return;
    arr.push(anchor);
    save();
    updatePill();
    updateChapterBadge(ch);
  }

  function updateChapterBadge(ch) {
    const el = document.querySelector(`.ch-prog[data-ch="${ch}"]`);
    if (!el) return;
    const c = CHAPTERS.find((x) => String(x.num) === String(ch));
    if (!c) return;
    const r = data.read[ch] || [];
    const n = c.sections.filter((s) => r.indexOf(s.anchor) !== -1).length;
    const pct = Math.round(n / Math.max(1, c.sections.length) * 100);
    el.innerHTML = `Оқылды: <b>${pct}%</b><span class="ch-prog-bar"><i style="width:${pct}%"></i></span>`;
  }

  function visit(route, label) {
    if (!route || !route.path) return;
    if (["/preface", "/appendix", "/lit"].indexOf(route.path) === -1 && route.name !== "chapter") return;
    data.last = { hash: "#" + route.path, label: label || "", ts: Date.now() };
    save();
  }

  function onQuiz() { updatePill(); }
  function onProblem(id) {
    if (!id) return;
    data.probs[id] = true;
    save();
    updatePill();
  }

  /* ---------- тарау бетіндегі оқуды бақылау ---------- */
  let track = null; // { ch, heads, handler }
  function leaveChapter() {
    if (track) {
      window.removeEventListener("scroll", track.handler);
      track = null;
    }
  }
  function checkChapter(view, chNum) {
    leaveChapter();
    if (!chNum) return;
    const ch = String(chNum);
    updateChapterBadge(ch);
    const heads = Array.from(view.querySelectorAll("h2.sec")).map((h) => ({ id: h.id, el: h }));
    if (!heads.length) return;
    const all = CHAPTERS.find((c) => String(c.num) === ch);
    const handler = () => {
      const y = window.scrollY + 150;
      heads.forEach((h) => {
        const top = h.el.getBoundingClientRect().top + window.scrollY;
        if (top <= y) markSection(ch, h.id);
      });
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (h > 0 && window.scrollY >= h - 30 && all) {
        all.sections.forEach((s) => markSection(ch, s.anchor));
      }
    };
    track = { ch, heads, handler };
    window.addEventListener("scroll", handler, { passive: true });
    handler();
  }

  /* ---------- толық нәтиже суреттемесі (сертификат/есеп/мұғалім панелі) ---------- */
  function summary() {
    const p = parts();
    const chapters = CHAPTERS.map((c) => {
      const r = data.read[c.num] || [];
      const n = c.sections.filter((s) => r.indexOf(s.anchor) !== -1).length;
      return {
        num: c.num, title: c.title, read: n, total: c.sections.length,
        pct: Math.round(n / Math.max(1, c.sections.length) * 100),
      };
    });
    const loaded = window.Quiz && Quiz._load ? Quiz._load() : {};
    const quiz = (window.QUIZ || []).map((t) => {
      const sel = loaded[t.title] || [];
      let ok = 0, done = 0;
      t.questions.forEach((q, i) => {
        if (sel[i] != null && sel[i] >= 0) { done++; if (sel[i] === q.correct) ok++; }
      });
      return {
        title: t.title, ok, done, total: t.questions.length,
        pct: Math.round(ok / Math.max(1, t.questions.length) * 100),
      };
    });
    return { p, chapters, quiz, totalSec: TOTAL_SECTIONS, totalProb: TOTAL_PROB };
  }

  /* ---------- басты беттегі «Жалғастыру» ---------- */
  function renderHome(view) {
    const box = U.qs("#home-progress", view);
    if (!box) return;
    const p = parts();
    const last = data.last;
    const cont = last
      ? `<a class="continue-card" href="${U.esc(last.hash)}">
           <span class="continue-ico" aria-hidden="true">▸</span>
           <span class="continue-text">
             <span class="continue-k">Соңғы ашылған бет</span>
             <span class="continue-t">${U.esc(last.label || "Оқуды жалғастыру")}</span>
           </span>
           <span class="continue-go">Жалғастыру →</span>
         </a>`
      : `<a class="continue-card start" href="#/preface">
           <span class="continue-ico" aria-hidden="true">▸</span>
           <span class="continue-text">
             <span class="continue-k">Оқуды бастау</span>
             <span class="continue-t">Алғы сөзден бастап, тараулар бойынша жүріңіз</span>
           </span>
           <span class="continue-go">Бастау →</span>
         </a>`;
    box.innerHTML = `${cont}
      <div class="mini-prog">
        <div class="mini-prog-row"><span>Оқылған параграфтар</span><b>${p.sec} / ${TOTAL_SECTIONS}</b></div>
        <div class="mini-prog-row"><span>Тест сұрақтары</span><b>${p.q.done} / ${p.q.total} (дұрыс: ${p.q.ok})</b></div>
        <div class="mini-prog-row"><span>Қолданбалы есептер</span><b>${p.pr} / ${TOTAL_PROB}</b></div>
        <div class="mini-prog-row total"><span>Жалпы оқу прогресі</span><b>${p.pct}%</b></div>
        <div class="mini-prog-bar"><i style="width:${p.pct}%"></i></div>
      </div>`;
  }

  /* ---------- прогрес тақтасы ---------- */
  function ringSvg(pct) {
    const r = 52, c = 2 * Math.PI * r, off = c * (1 - pct / 100);
    return `<svg class="prog-ring" viewBox="0 0 130 130" width="130" height="130" aria-hidden="true">
      <circle cx="65" cy="65" r="${r}" fill="none" stroke="var(--paper-3)" stroke-width="11"/>
      <circle cx="65" cy="65" r="${r}" fill="none" stroke="var(--gold)" stroke-width="11" stroke-linecap="round"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 65 65)"/>
      <text x="65" y="72" text-anchor="middle" class="prog-ring-num">${pct}%</text>
    </svg>`;
  }

  function renderDashboard(view) {
    const box = U.qs("#progress-dash", view);
    if (!box) return;

    function refresh() {
      const p = parts();
      const chRows = CHAPTERS.map((c) => {
        const r = data.read[c.num] || [];
        const n = c.sections.filter((s) => r.indexOf(s.anchor) !== -1).length;
        const pct = Math.round(n / Math.max(1, c.sections.length) * 100);
        return `<a class="ch-prog-row" href="#/ch/${c.num}" style="--accent:${c.accent}">
          <span class="ch-prog-num">${c.num}</span>
          <span class="ch-prog-title">${U.esc(c.title)}</span>
          <span class="ch-prog-bar"><i style="width:${pct}%"></i></span>
          <span class="ch-prog-val">${n}/${c.sections.length} § · ${pct}%</span>
        </a>`;
      }).join("");
      const qs = (window.QUIZ || []).map((t) => {
        const sel = (Quiz._load ? Quiz._load() : {})[t.title] || [];
        let ok = 0, done = 0;
        t.questions.forEach((q, i) => { if (sel[i] != null && sel[i] >= 0) { done++; if (sel[i] === q.correct) ok++; } });
        return `<div class="q-res-row"><span class="q-res-t">${U.esc(t.title)}</span>
          <span class="q-res-bar"><i style="width:${done ? Math.round(ok / t.questions.length * 100) : 0}%"></i></span>
          <span class="q-res-v">${done ? `${ok} / ${t.questions.length} дұрыс` : "орындалмаған"}</span>
          <a class="btn ghost small" href="#/quiz">Тестке</a></div>`;
      }).join("");
      box.innerHTML = `
        <div class="prog-top">
          <div class="prog-ring-wrap">${ringSvg(p.pct)}</div>
          <div class="prog-sum">
            <h3>Сіздің оқу нәтижеңіз</h3>
            <p class="prog-note">Жалпы прогресс: оқылған параграфтар (60%), орындалған тест сұрақтары (25%) және ашылған қолданбалы есептер (15%) бойынша есептеледі. Деректер осы құрылғының браузерінде сақталады.</p>
            <div class="prog-stats">
              <div class="stat"><div class="k">Оқылған параграфтар</div><div class="v">${p.sec} / ${TOTAL_SECTIONS}</div></div>
              <div class="stat"><div class="k">Тест сұрақтары</div><div class="v">${p.q.done} / ${p.q.total}</div></div>
              <div class="stat"><div class="k">Дұрыс жауап</div><div class="v">${p.q.ok} / ${p.q.total}</div></div>
              <div class="stat"><div class="k">Қолданбалы есептер</div><div class="v">${p.pr} / ${TOTAL_PROB}</div></div>
            </div>
            <div class="prog-actions">
              ${data.last ? `<a class="btn primary" href="${U.esc(data.last.hash)}">Оқуды жалғастыру: ${U.esc(data.last.label || "")}</a>` : `<a class="btn primary" href="#/preface">Оқуды бастау</a>`}
              <a class="btn" href="#/certificate">Сертификат / нәтиже PDF</a>
              <button class="btn ghost" type="button" id="prog-reset">Прогресті тазалау</button>
            </div>
          </div>
        </div>
        <div class="prog-block">
          <h3>Тараулар бойынша оқу</h3>
          <div class="ch-prog-list">${chRows}</div>
        </div>
        <div class="prog-block">
          <h3>Тесттер нәтижесі</h3>
          <div class="q-res-list">${qs}</div>
        </div>`;
      const rb = U.qs("#prog-reset", box);
      if (rb) rb.addEventListener("click", () => {
        if (!window.confirm("Оқу прогресі, тест нәтижелері және есептер белгілері өшіріледі. Жалғастырасыз ба?")) return;
        data = blank(); save();
        if (window.Quiz && Quiz._clear) Quiz._clear();
        updatePill(); refresh();
        U.toast("Прогресс тазаланды");
      });
    }
    box._refresh = refresh;
    refresh();
  }

  function markToc(view) {
    U.qsa(".toc-read[data-toc-read]", view).forEach((el) => {
      const a = el.dataset.tocRead;
      const read = CHAPTERS.some((c) => (data.read[c.num] || []).indexOf(a) !== -1);
      el.classList.toggle("read", read);
      el.textContent = read ? "✓" : "";
    });
  }

  window.Progress = {
    init() { data = load(); updatePill(); },
    reload() { leaveChapter(); data = load(); updatePill(); },
    visit, onQuiz, onProblem, checkChapter, leaveChapter,
    renderHome, renderDashboard, markToc, updatePill, markSection,
    parts: () => parts(),
    summary,
    getLast: () => data.last || null,
    percent: () => parts().pct,
  };
})();
