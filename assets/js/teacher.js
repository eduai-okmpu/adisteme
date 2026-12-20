/* teacher.js — жергілікті «Мұғалім панелі»: сынып журналдары, оқушылардың
   нәтиже кодтарын қосу, сынып коды арқылы қосылу, CSV/басып шығару.
   Деректер localStorage-та (sea_v4_teacher); сервер қажет емес. */
(function () {
  "use strict";

  const KEY = "sea_v4_teacher";
  const CODE_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const Teacher = {};
  let activeId = null;
  let creating = false;
  let mounted = false;

  /* ---------- қойма ---------- */
  function blank() { return { classes: [] }; }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || "null");
      if (d && Array.isArray(d.classes)) return d;
    } catch (e) { /* ignore */ }
    return blank();
  }
  function save(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
  }
  function uid() {
    return "c" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  }
  function normCode(c) { return String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function genCode(classes) {
    const used = new Set(classes.map((c) => c.code));
    let code;
    do {
      code = "K";
      for (let i = 0; i < 5; i++) code += CODE_ALPHA[Math.floor(Math.random() * CODE_ALPHA.length)];
    } while (used.has(code));
    return code;
  }
  function str(v, max) {
    return String(v == null ? "" : v).trim().replace(/\s+/g, " ").slice(0, max || 60);
  }
  function snapshotFields(snap) {
    return {
      name: str(snap.name, 60),
      pct: Math.max(0, Math.min(100, Math.round(Number(snap.pct) || 0))),
      sec: Math.max(0, Math.round(Number(snap.sec) || 0)),
      totalSec: Math.max(0, Math.round(Number(snap.totalSec) || 0)),
      q: Math.max(0, Math.round(Number(snap.q) || 0)),
      qdone: Math.max(0, Math.round(Number(snap.qdone) || 0)),
      qtotal: Math.max(0, Math.round(Number(snap.qtotal) || 0)),
      pr: Math.max(0, Math.round(Number(snap.pr) || 0)),
      totalProb: Math.max(0, Math.round(Number(snap.totalProb) || 0)),
      date: Number(snap.date) || Date.now(),
    };
  }
  function findClass(d, id) { return d.classes.find((c) => c.id === id) || null; }

  /* ---------- API ---------- */
  Teacher.getClass = function (id) {
    const d = load();
    return findClass(d, id) || d.classes[0] || null;
  };
  Teacher.createClass = function (name) {
    const nm = str(name, 60);
    if (nm.length < 2) return { ok: false, error: "Сынып атауы кемінде 2 таңба болуы керек (мысалы, «1-топ» немесе «МЕ-21»)." };
    const d = load();
    const cls = { id: uid(), name: nm, code: genCode(d.classes), created: Date.now(), students: [] };
    d.classes.push(cls);
    save(d);
    activeId = cls.id;
    return { ok: true, cls };
  };
  Teacher.removeClass = function (id) {
    const d = load();
    d.classes = d.classes.filter((c) => c.id !== id);
    save(d);
    if (activeId === id) activeId = d.classes[0] ? d.classes[0].id : null;
  };

  function upsert(cls, fields, opts) {
    opts = opts || {};
    const nameLc = fields.name.toLowerCase();
    let st = null;
    if (opts.key) st = cls.students.find((s) => s.key === opts.key) || null;
    if (!st) st = cls.students.find((s) => s.name.toLowerCase() === nameLc) || null;
    let updated = false;
    if (st) {
      Object.assign(st, fields, { manual: false, source: opts.source || "code" });
      delete st.key;
      if (opts.key) st.key = opts.key;
      updated = true;
    } else {
      st = Object.assign({
        id: "s" + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36),
        added: Date.now(), manual: false, source: opts.source || "code",
      }, fields);
      if (opts.key) st.key = opts.key;
      cls.students.push(st);
    }
    return { student: st, updated };
  }

  Teacher.importCode = function (classId, raw) {
    const d = load();
    const cls = findClass(d, classId);
    if (!cls) return { ok: false, error: "Сынып табылмады." };
    const snap = Results.decodeCode(raw);
    if (!snap) return { ok: false, error: "Нәтиже коды дұрыс емес немесе бүлінген. Оқушыдан кодты қайта көшіруді сұраңыз (ол SEA4. деп басталуы керек)." };
    const res = upsert(cls, snapshotFields(snap), { source: "code" });
    save(d);
    return { ok: true, student: res.student, updated: res.updated };
  };

  Teacher.addManual = function (classId, name, pct) {
    const d = load();
    const cls = findClass(d, classId);
    if (!cls) return { ok: false, error: "Сынып табылмады." };
    const nm = str(name, 60);
    if (nm.length < 2) return { ok: false, error: "Оқушының аты-жөнін енгізіңіз." };
    let p = pct === "" || pct == null ? null : Number(pct);
    if (p != null && (!isFinite(p) || p < 0 || p > 100)) return { ok: false, error: "Прогресс 0 мен 100 аралығында болуы керек." };
    if (cls.students.some((s) => s.name.toLowerCase() === nm.toLowerCase())) {
      return { ok: false, error: "Бұл атаумен оқушы журналда бар." };
    }
    cls.students.push({
      id: "s" + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36),
      name: nm, pct: p == null ? null : Math.round(p), manual: true, source: "manual",
      added: Date.now(), date: Date.now(),
    });
    save(d);
    return { ok: true };
  };

  Teacher.removeStudent = function (classId, sid) {
    const d = load();
    const cls = findClass(d, classId);
    if (!cls) return;
    cls.students = cls.students.filter((s) => s.id !== sid);
    save(d);
  };

  /* Оқушы «Сынып кодын» енгізгенде осы құрылғыдағы журналға нәтижесін жазады */
  Teacher.joinClass = function (code, snap, key) {
    const d = load();
    const c = normCode(code);
    const cls = d.classes.find((x) => x.code === c);
    if (!cls) return { ok: false, error: "Бұл сынып коды осы құрылғыда табылмады. Кодты тексеріңіз немесе мұғалімнен «нәтиже кодын» сұраңыз." };
    const f = snapshotFields(snap);
    if (f.name.length < 2) return { ok: false, error: "Алдымен аты-жөніңізді енгізіңіз." };
    const res = upsert(cls, f, { key: key || "g:" + f.name.toLowerCase(), source: "class" });
    save(d);
    activeId = cls.id;
    return { ok: true, cls, updated: res.updated, student: res.student };
  };

  Teacher.classStats = function (cls) {
    const st = cls.students || [];
    const withPct = st.filter((s) => typeof s.pct === "number");
    const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);
    const quizPct = st.filter((s) => !s.manual && s.qtotal > 0).map((s) => (s.q / s.qtotal) * 100);
    return {
      n: st.length,
      avgPct: avg(withPct.map((s) => s.pct)),
      avgQuiz: avg(quizPct),
      done: st.filter((s) => typeof s.pct === "number" && s.pct >= 80).length,
    };
  };

  /* ---------- CSV / басып шығару ---------- */
  function csvCell(v) {
    const s = String(v == null ? "" : v);
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  Teacher.toCSV = function (cls) {
    const head = ["№", "Аты-жөні", "Прогресс (%)", "Оқылған параграфтар", "Дұрыс тест жауаптары", "Тест сұрағы", "Қолданбалы есептер", "Күні", "Көзі"];
    const rows = cls.students.map((s, i) => {
      const m = s.manual;
      return [
        i + 1, s.name,
        m && s.pct == null ? "" : s.pct,
        m ? "" : s.sec + "/" + s.totalSec,
        m ? "" : s.q,
        m ? "" : s.qdone + "/" + s.qtotal,
        m ? "" : s.pr + "/" + s.totalProb,
        Results.formatShort(s.date),
        s.source === "manual" ? "қолмен" : s.source === "class" ? "сынып коды" : "нәтиже коды",
      ].map(csvCell).join(";");
    });
    return "\uFEFF" + [head.map(csvCell).join(";")].concat(rows).join("\r\n") + "\r\n";
  };

  Teacher.downloadCSV = function (cls) {
    const blob = new Blob([Teacher.toCSV(cls)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "synyp-" + cls.code + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  function printHtml(html) {
    let area = document.getElementById("print-area");
    if (!area) {
      area = document.createElement("div");
      area.id = "print-area";
      area.setAttribute("aria-hidden", "true");
      document.body.appendChild(area);
    }
    area.innerHTML = html;
    document.documentElement.classList.add("printing-doc");
    const done = () => {
      document.documentElement.classList.remove("printing-doc");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => { try { window.print(); } catch (e) { /* ignore */ } }, 80);
  }

  Teacher.printClass = function (cls) {
    const st = Teacher.classStats(cls);
    const rows = cls.students.map((s, i) => {
      const m = s.manual;
      return `<tr>
        <td style="text-align:center">${i + 1}</td>
        <td style="text-align:left">${U.esc(s.name)}</td>
        <td style="text-align:center">${m && s.pct == null ? "—" : s.pct + "%"}</td>
        <td style="text-align:center">${m ? "—" : s.sec + " / " + s.totalSec}</td>
        <td style="text-align:center">${m ? "—" : s.q + " / " + s.qtotal}</td>
        <td style="text-align:center">${m ? "—" : s.pr + " / " + s.totalProb}</td>
        <td style="text-align:center">${Results.formatShort(s.date)}</td>
      </tr>`;
    }).join("");
    const html = `<div style="font-family:'PT Serif',Georgia,serif;color:#17202C;padding:6mm 2mm;-webkit-print-color-adjust:exact;print-color-adjust:exact">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #A98548;padding-bottom:8px;margin-bottom:14px">
        <div>
          <div style="font-family:'PT Sans',Arial,sans-serif;font-size:10px;letter-spacing:.16em;color:#8E6C36;font-weight:700">САНДЫҚ ЕСЕПТЕУ ӘДІСТЕРІ · 4-НҰСҚА</div>
          <div style="font-size:24px;font-weight:700;margin-top:3px">${U.esc(cls.name)} — оқу журналы</div>
        </div>
        <div style="font-family:'PT Sans',Arial,sans-serif;font-size:11px;color:#6B7785;text-align:right">
          Сынып коды: <b>${U.esc(cls.code)}</b><br>${Results.formatDate(Date.now())}
        </div>
      </div>
      <div style="font-family:'PT Sans',Arial,sans-serif;font-size:11px;color:#33404E;margin-bottom:10px">
        Оқушылар: <b>${st.n}</b> · Орташа прогресс: <b>${st.avgPct}%</b> · Орташа тест нәтижесі: <b>${st.avgQuiz}%</b> · 80%-дан жоғары: <b>${st.done}</b>
      </div>
      <table style="width:100%;border-collapse:collapse;font-family:'PT Sans',Arial,sans-serif;font-size:11px">
        <thead><tr style="background:#17202C;color:#FCFBF7">
          <th style="padding:7px 5px;font-size:10px">№</th>
          <th style="padding:7px 5px;text-align:left;font-size:10px">Аты-жөні</th>
          <th style="padding:7px 5px;font-size:10px">Прогресс</th>
          <th style="padding:7px 5px;font-size:10px">Параграфтар</th>
          <th style="padding:7px 5px;font-size:10px">Тест</th>
          <th style="padding:7px 5px;font-size:10px">Есептер</th>
          <th style="padding:7px 5px;font-size:10px">Күні</th>
        </tr></thead>
        <tbody>${rows || `<tr><td colspan="7" style="padding:14px;text-align:center;color:#6B7785">Оқушылар әлі қосылмаған</td></tr>`}</tbody>
      </table>
      <div style="margin-top:14px;font-family:'PT Sans',Arial,sans-serif;font-size:9.5px;color:#6B7785">
        Журнал «Сандық есептеу әдістері» сайтының Мұғалім панелінде автоматты түрде құрылды · eduai-okmpu.github.io/adisteme
      </div>
    </div>
    <style>tbody td{border-bottom:1px solid #EAE4D8;padding:6px 5px} tbody tr:nth-child(even){background:#F6F2E9}</style>`;
    printHtml(html);
  };

  /* ---------- интерфейс ---------- */
  function flash(text, ok) {
    if (!text) return "";
    return `<div class="t-flash${ok ? " ok" : " err"}" role="status">${U.esc(text)}</div>`;
  }

  function render() {
    const app = document.getElementById("teacher-app");
    if (!app) return;
    const d = load();
    if (activeId && !findClass(d, activeId)) activeId = null;
    if (!activeId && d.classes.length) activeId = d.classes[0].id;
    const cls = activeId ? findClass(d, activeId) : null;
    const msg = render._msg; render._msg = null;

    const createForm = `
      <div class="t-create${d.classes.length ? " inline" : ""}">
        <label class="t-field"><span>${d.classes.length ? "Жаңа сынып атауы" : "Сынып немесе топ атауы"}</span>
          <input id="t-new-name" type="text" maxlength="60" placeholder="Мысалы, МЕ-21 тобы" autocomplete="off">
        </label>
        <button id="t-create-btn" class="btn primary" type="button">${d.classes.length ? "Сынып қосу" : "Сынып құру"}</button>
        ${d.classes.length ? `<button id="t-create-cancel" class="btn ghost" type="button">Болдырмау</button>` : ""}
      </div>`;

    let html = "";
    if (!d.classes.length) {
      html += `<div class="t-empty">
        <div class="t-empty-ico" aria-hidden="true">▤</div>
        <h2>Әзірге сынып журналы жоқ</h2>
        <p>Сынып (топ) құрыңыз — сайт оған 6 таңбалы <b>сынып коды</b> береді. Оқушылар «Сертификат» бетіндегі «Нәтиже кодын» көшіріп әкелсе, журналға бірден қосылады: прогресс, тест нәтижелері және есептер көрсетіледі.</p>
        ${createForm}
        ${flash(msg && msg.text, msg && msg.ok)}
        <p class="t-note">Барлық журнал деректері тек осы браузерде сақталады (сервер жоқ). Басқа құрылғыдан нәтиже қосу үшін оқушының «нәтиже кодын» осы компьютерде енгізіңіз.</p>
      </div>`;
      app.innerHTML = html;
      wireCommon(app);
      return;
    }

    const chips = d.classes.map((c) => `<button type="button" class="t-chipbtn${c.id === activeId ? " on" : ""}" data-class="${U.esc(c.id)}">${U.esc(c.name)} <span>${c.students.length}</span></button>`).join("");
    const st = Teacher.classStats(cls);
    const rows = cls.students.map((s, i) => {
      const m = s.manual;
      const pv = m && s.pct == null ? "—" : s.pct + "%";
      return `<tr data-sid="${U.esc(s.id)}">
        <td class="t-num">${i + 1}</td>
        <td class="t-name">${U.esc(s.name)}${s.source === "class" ? `<span class="t-tag" title="Осы құрылғыда сынып коды арқылы қосылды">сынып коды</span>` : ""}</td>
        <td class="t-pct"><span class="t-bar"><i style="width:${typeof s.pct === "number" ? s.pct : 0}%"></i></span><b>${pv}</b></td>
        <td>${m ? "—" : `${s.sec}/${s.totalSec}`}</td>
        <td>${m ? "—" : `${s.q}/${s.qtotal}`}</td>
        <td>${m ? "—" : `${s.pr}/${s.totalProb}`}</td>
        <td class="t-date">${Results.formatShort(s.date)}</td>
        <td><button type="button" class="t-del" data-del="${U.esc(s.id)}" title="Оқушыны журналдан алып тастау" aria-label="Оқушыны алып тастау">×</button></td>
      </tr>`;
    }).join("");

    html += `
      <div class="t-bar-top">
        <div class="t-chips" role="tablist" aria-label="Сыныптар">${chips}<button type="button" class="t-chipadd${creating ? " on" : ""}" id="t-toggle-create">+ Жаңа сынып</button></div>
        ${creating ? `<div class="t-create-box">${createForm}</div>` : ""}
      </div>
      ${flash(msg && msg.text, msg && msg.ok)}
      <div class="t-class">
        <div class="t-class-head">
          <div class="t-class-title">
            <p class="t-kicker">Сынып журналы</p>
            <h2>${U.esc(cls.name)}</h2>
            <p class="t-code-line">Сынып коды: <code class="t-code" id="t-code-val">${U.esc(cls.code)}</code>
              <button type="button" class="btn small" id="t-copy-code">Кодты көшіру</button></p>
            <p class="t-code-hint">Оқушылар бұл кодты «Сертификат» бетіндегі «Сынып журналына қосылу» өрісіне енгізеді (осы құрылғыда ашылған сайтта).</p>
          </div>
          <div class="t-class-actions">
            <button type="button" class="btn" id="t-print">Журналды басып шығару</button>
            <button type="button" class="btn" id="t-csv">CSV жүктеу</button>
            <button type="button" class="btn ghost danger" id="t-del-class">Сыныпты жою</button>
          </div>
        </div>
        <div class="t-stats">
          <div class="t-stat"><div class="k">Оқушылар</div><div class="v">${st.n}</div></div>
          <div class="t-stat"><div class="k">Орташа прогресс</div><div class="v">${st.avgPct}%</div></div>
          <div class="t-stat"><div class="k">Орташа тест нәтижесі</div><div class="v">${st.avgQuiz}%</div></div>
          <div class="t-stat"><div class="k">80%-дан жоғары</div><div class="v">${st.done}</div></div>
        </div>
        <div class="t-import">
          <h3>Оқушы нәтижесін қосу</h3>
          <p>Оқушы «Сертификат» бетінде <b>«Нәтиже кодын алу»</b> түймесін басып, кодты көшіріп береді (код <code>SEA4.</code> деп басталады). Кодты төменге қойыңыз — оқушының аты-жөні, прогресі, тест және есеп нәтижелері журналға түседі.</p>
          <textarea id="t-code" class="t-codearea no-type" rows="2" placeholder="SEA4.…" spellcheck="false" autocomplete="off"></textarea>
          <div class="t-import-row">
            <button type="button" class="btn primary" id="t-import">Кодты қосу</button>
            <details class="t-manual-det"><summary>Қолмен қосу (кодсыз)</summary>
              <div class="t-manual">
                <input id="t-m-name" type="text" maxlength="60" placeholder="Оқушының аты-жөні" autocomplete="off">
                <input id="t-m-pct" type="number" min="0" max="100" placeholder="Прогресс, %" inputmode="numeric">
                <button type="button" class="btn" id="t-m-add">Қосу</button>
              </div>
            </details>
          </div>
        </div>
        <div class="t-table-wrap">
          <table class="t-table">
            <thead><tr><th>№</th><th>Аты-жөні</th><th>Прогресс</th><th>Параграфтар</th><th>Тест</th><th>Есептер</th><th>Күні</th><th></th></tr></thead>
            <tbody>${rows || `<tr class="t-empty-row"><td colspan="8">Әзірге оқушы қосылмаған. Оқушының «нәтиже кодын» жоғарыдағы өріске қойыңыз.</td></tr>`}</tbody>
          </table>
        </div>
      </div>
      <p class="t-note">Барлық журнал деректері тек осы браузерде (localStorage) сақталады, серверге жіберілмейді. Басқа құрылғыдағы оқушының нәтижесін қосу үшін оның «нәтиже кодын» осында енгізіңіз.</p>`;

    app.innerHTML = html;
    app._ctx = { cls };
    wireCommon(app);
  }

  function wireCommon(app) {
    const getCls = () => (app._ctx && app._ctx.cls) || null;

    const createBtn = U.qs("#t-create-btn", app);
    if (createBtn) createBtn.onclick = () => {
      const inp = U.qs("#t-new-name", app);
      const res = Teacher.createClass(inp ? inp.value : "");
      if (!res.ok) { render._msg = { text: res.error, ok: false }; }
      else { creating = false; render._msg = { text: `«${res.cls.name}» сыныбы құрылды. Сынып коды: ${res.cls.code}`, ok: true }; U.toast("Сынып құрылды: " + res.cls.code); }
      render();
    };
    const cancelBtn = U.qs("#t-create-cancel", app);
    if (cancelBtn) cancelBtn.onclick = () => { creating = false; render(); };
    const toggleBtn = U.qs("#t-toggle-create", app);
    if (toggleBtn) toggleBtn.onclick = () => { creating = !creating; render(); const i = U.qs("#t-new-name", app); if (i) i.focus(); };
    const nmInp = U.qs("#t-new-name", app);
    if (nmInp) nmInp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const b = U.qs("#t-create-btn", app); if (b) b.click(); } });

    U.qsa(".t-chipbtn", app).forEach((b) => { b.onclick = () => { activeId = b.dataset.class; creating = false; render(); }; });

    const cls = getCls();
    if (!cls) return;

    const copyBtn = U.qs("#t-copy-code", app);
    if (copyBtn) copyBtn.onclick = () => U.copyText(cls.code, "Сынып коды көшірілді: " + cls.code);
    const printBtn = U.qs("#t-print", app);
    if (printBtn) printBtn.onclick = () => Teacher.printClass(cls);
    const csvBtn = U.qs("#t-csv", app);
    if (csvBtn) csvBtn.onclick = () => { Teacher.downloadCSV(cls); U.toast("CSV файлы жүктелді"); };
    const delCls = U.qs("#t-del-class", app);
    if (delCls) delCls.onclick = () => {
      if (!window.confirm(`«${cls.name}» сыныбын және оның журналын (${cls.students.length} оқушы) біржола жоясыз ба?`)) return;
      Teacher.removeClass(cls.id);
      U.toast("Сынып жойылды");
      render();
    };

    const importBtn = U.qs("#t-import", app);
    if (importBtn) importBtn.onclick = () => {
      const ta = U.qs("#t-code", app);
      const res = Teacher.importCode(cls.id, ta ? ta.value : "");
      if (!res.ok) render._msg = { text: res.error, ok: false };
      else {
        render._msg = { text: res.updated ? `${res.student.name}: нәтиже жаңартылды (${res.student.pct}%).` : `${res.student.name} журналға қосылды (${res.student.pct}%).`, ok: true };
        U.toast(res.updated ? "Нәтиже жаңартылды" : "Оқушы қосылды");
      }
      render();
    };
    const ta = U.qs("#t-code", app);
    if (ta) ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); importBtn.click(); } });

    const mAdd = U.qs("#t-m-add", app);
    if (mAdd) mAdd.onclick = () => {
      const res = Teacher.addManual(cls.id, (U.qs("#t-m-name", app) || {}).value, (U.qs("#t-m-pct", app) || {}).value);
      if (!res.ok) render._msg = { text: res.error, ok: false };
      else { render._msg = { text: "Оқушы журналға қолмен қосылды.", ok: true }; U.toast("Оқушы қосылды"); }
      render();
    };

    U.qsa("[data-del]", app).forEach((b) => {
      b.onclick = () => {
        const s = cls.students.find((x) => x.id === b.dataset.del);
        if (!s) return;
        if (!window.confirm(`«${s.name}» оқушысын журналдан алып тастайсыз ба?`)) return;
        Teacher.removeStudent(cls.id, s.id);
        U.toast("Оқушы алып тасталды");
        render();
      };
    });
  }

  Teacher.pageHtml = function () {
    return `<div class="page tool-page" style="--accent:var(--slate)">
      <header class="page-head">
        <p class="kicker">Оқытушыға арналған құрал</p>
        <h1 class="page-title">Мұғалім панелі</h1>
        <p class="page-sub">Сынып журналын құрып, оқушылардың оқу прогресін, тест нәтижелерін және қолданбалы есептерін бір кестеде бақылаңыз. Журналды басып шығаруға және CSV-ге жүктеуге болады.</p>
        <div class="rule-gold"></div>
      </header>
      <div id="teacher-app" class="teacher-app no-type"></div>
    </div>`;
  };

  Teacher.mount = function (view) {
    mounted = true;
    const app = U.qs("#teacher-app", view);
    if (app) render();
  };

  Teacher._render = render;
  window.Teacher = Teacher;
})();
