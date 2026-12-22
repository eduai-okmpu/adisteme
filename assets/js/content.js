/* content.js — кітаптың барлық блоктарын веб-компоненттерге рендерлейді */
(function () {
  "use strict";

  const Content = {};
  const LET = ["а", "б", "в", "г"];

  /* ======================================================================
     Көмекшілер
     ====================================================================== */
  function splitCaption(cap) {
    const m = /^(\d+(?:\.\d+)?-(?:сурет|кесте)\.)\s*([\s\S]*)$/.exec(cap || "");
    return m ? [m[1], m[2]] : ["", cap || ""];
  }
  function trim(s) { return String(s).trim(); }
  function anchorAttr(id) { return id ? ` id="${id}"` : ""; }

  function sectionBlocks(blocks, startRe) {
    const out = [];
    let on = false;
    for (const b of blocks) {
      if (b.t === "h2") {
        if (startRe.test(b.text || "")) { on = true; out.push(b); continue; }
        if (on) break;
      }
      if (on) out.push(b);
    }
    return out;
  }

  /* ======================================================================
     Блоктар
     ====================================================================== */
  function renderFormula(b) {
    const lines = String(b.tex).split("\n").filter((s) => s.trim());
    const body = lines.map((l) => `<div class="fline">${U.tex(l.trim(), true)}</div>`).join("");
    const num = b.num ? `<div class="fnum">${U.esc(b.num)}</div>` : "";
    const copy = `<button class="copy-tex" type="button" data-tex="${U.esc(b.tex)}" title="LaTeX формуласын көшіру" aria-label="LaTeX формуласын көшіру">⧉ LaTeX</button>`;
    return `<div class="formula"${anchorAttr(b.id)}>${copy}<div class="fbody">${body}</div>${num}</div>`;
  }

  /* Интерактивті сурет: виджет қабықшасы; нақты SVG/Canvas көрінісін
     Figures.mount() салады. Егер виджет табылмаса — статикалық сурет. */
  function renderFig(b) {
    const [label, rest] = splitCaption(b.cap);
    const cap = label
      ? `<span class="capnum">${U.rich(label)}</span> ${U.rich(rest)}`
      : U.rich(b.cap);
    const key = b.key || "";
    const alt = U.plain(rest) || "Сурет";
    return `<figure class="fig fig-inter"${anchorAttr(b.id)} data-figkey="${U.esc(key)}" data-figsrc="${U.esc(b.src)}" data-alt="${U.esc(alt)}" data-num="${U.esc(label)}">
      <div class="fig-stage"></div>
      <figcaption>${cap}</figcaption>
    </figure>`;
  }

  function renderTable(b) {
    const [label, rest] = splitCaption(b.cap);
    const cap = label
      ? `<span class="capnum">${U.rich(label)}</span> ${U.rich(rest)}`
      : U.rich(b.cap);
    const aligns = b.align || [];
    const head = b.head.map((h, j) =>
      `<th class="${aligns[j] || "c"}">${U.rich(h)}</th>`).join("");
    const rows = b.rows.map((r) =>
      `<tr>${r.map((c, j) => `<td class="${aligns[j] || "c"}">${U.rich(c)}</td>`).join("")}</tr>`
    ).join("");
    const table = `<div class="tblwrap"${b.head[0] === "Қазақша" ? "" : anchorAttr(b.id)}>
      ${b.cap ? `<div class="tcap">${cap}</div>` : ""}
      <table class="tbl"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>
    </div>`;

    if (b.head[0] === "Қазақша") {
      return `<div class="glossary"${anchorAttr(b.id)}>
        <div class="glossary-filter">
          <input type="search" placeholder="Термин іздеу — қазақша, орысша, ағылшынша…" aria-label="Термин іздеу">
          <span class="glossary-count">${b.rows.length} термин</span>
        </div>
        ${table}
      </div>`;
    }
    if (b.collapsed) {
      return `<details class="tbl-details">
        <summary>${U.esc(b.collapsed_title || "Ашу")}</summary>
        ${table}
      </details>`;
    }
    return table;
  }

  function renderBox(b) {
    const kindClass = {
      "Анықтама": "def", "Теорема": "thm", "Мысал": "exp", "Ескерту": "note",
      "Негізгі ойлар": "thm", "Тарихи дерек": "def", "Жиі кездесетін қателер": "note",
    }[b.kind] || "def";
    // blocks — қорап ішіндегі абзацтар, формулалар, тізімдер мен кестелер
    const paras = b.blocks
      ? b.blocks.map((x) => (x.t === "p" || x.t === "p0" ? `<p>${U.rich(x.text)}</p>` : renderBlock(x, 0))).join("")
      : b.paras.map((p) =>
        `<p class="${/^\d+\.\s/.test(p) ? "enum" : ""}">${U.rich(p)}</p>`).join("");
    return `<div class="box ${kindClass}">
      <div class="box-head"><span class="chip">${U.rich(b.kind)}</span>${b.title ? `<span class="box-title">${U.rich(b.title)}</span>` : ""}</div>
      <div class="box-body">${paras}</div>
    </div>`;
  }

  function renderAlg(b) {
    const items = b.items.map((it) =>
      `<li>${U.rich(it.replace(/^\d+\.\s*/, ""))}</li>`).join("");
    return `<div class="alg">
      <div class="alg-head"><span class="alab">АЛГОРИТМ</span><span class="atitle">${U.rich(b.title)}</span></div>
      <ol>${items}</ol>
    </div>`;
  }

  function renderList(b) {
    const tag = b.t === "ol" ? "ol" : "ul";
    return `<${tag} class="list">${b.items.map((i) => `<li>${U.rich(i)}</li>`).join("")}</${tag}>`;
  }

  function renderQuestions(b) {
    return `<div class="questions">
      <div class="qhead"><span class="qmark">?</span>Бақылау сұрақтары</div>
      <ol>${b.items.map((i) => `<li>${U.rich(i)}</li>`).join("")}</ol>
    </div>`;
  }

  function renderExercises(b) {
    return `<div class="exercises">
      <div class="bar">Жаттығулар мен есептер</div>
      <ol>${b.items.map((i) => `<li>${U.rich(i)}</li>`).join("")}</ol>
    </div>`;
  }

  function renderAnswers(b) {
    return `<details class="answers">
      <summary><div class="bar">Жауаптар мен нұсқаулар</div></summary>
      <ol>${b.items.map((i) => `<li>${U.rich(i)}</li>`).join("")}</ol>
    </details>`;
  }

  function renderH2(b) {
    const m = /^(§\s*\d+(?:\.\d+)?\.)\s*([\s\S]*)$/.exec(b.text);
    const inner = m
      ? `<span class="sec-num">${U.rich(m[1])}</span> <span>${U.rich(m[2])}</span>`
      : U.rich(b.text);
    return `<h2 class="sec"${anchorAttr(b.anchor)}>${inner}</h2>`;
  }

  function renderQuizSlot(b, quizIndex) {
    return `<div class="quiz-slot" data-quiz-index="${quizIndex}"></div>`;
  }

  /* ---------- Қолданбалы есептер: карточкалар, жауабы жасырылған ---------- */
  function problemCard(p, seq) {
    return `<article class="prob" id="${U.esc(p.id)}" data-prob="${p.n}">
      <div class="prob-head">
        <span class="prob-num">${p.n}-есеп</span>
        <span class="prob-ch">${U.esc(p.chapter)}</span>
      </div>
      <div class="prob-q">${U.rich(p.q)}</div>
      <div class="prob-actions">
        <button class="btn prob-toggle" type="button" aria-expanded="false" aria-controls="${U.esc(p.id)}-a">
          Жауапты көрсету
        </button>
      </div>
      <div class="prob-a" id="${U.esc(p.id)}-a" hidden><span class="prob-a-lbl">Жауап</span>${U.rich(p.a)}</div>
    </article>`;
  }

  function problemsHtml(list, opts) {
    const items = list || window.PROBLEMS || [];
    const o = opts || {};
    let html = "";
    let curCh = null;
    let seq = 0;
    items.forEach((p) => {
      if (o.byChapter && p.chapter !== curCh) {
        if (curCh !== null) html += `</div>`;
        curCh = p.chapter;
        seq = 0;
        html += `<div class="prob-group"><h3 class="prob-group-title">${U.esc(p.title || p.chapter)}</h3>`;
      }
      seq += 1;
      html += problemCard(p, seq);
    });
    if (o.byChapter && curCh !== null) html += `</div>`;
    return `<div class="problems${o.compact ? " compact" : ""}">${html}</div>`;
  }

  function renderProblems(b) {
    return problemsHtml(window.PROBLEMS || [], { byChapter: true });
  }

  function renderBlock(b, quizIndex) {
    switch (b.t) {
      case "h1": return "";
      case "h2": return renderH2(b);
      case "h3": return `<h3 class="sub"${anchorAttr(b.anchor)}>${U.rich(b.text)}</h3>`;
      case "p": return `<p class="p-block">${U.rich(b.text)}</p>`;
      case "p0": return `<p class="p-block p0">${U.rich(b.text)}</p>`;
      case "formula": return renderFormula(b);
      case "fig": return renderFig(b);
      case "table": return renderTable(b);
      case "box": return renderBox(b);
      case "alg": return renderAlg(b);
      case "ul":
      case "ol": return renderList(b);
      case "questions": return renderQuestions(b);
      case "exercises": return renderExercises(b);
      case "answers": return renderAnswers(b);
      case "quiz": return renderQuizSlot(b, quizIndex);
      case "problems": return renderProblems(b);
      default: return "";
    }
  }

  Content.blocks = function (blocks) {
    let q = 0;
    return blocks.map((b) => {
      const html = renderBlock(b, q);
      if (b.t === "quiz") q++;
      return html;
    }).join("");
  };

  /* Есеп карточкаларының жауабын ашу/жасыру */
  function mountProblems(root) {
    U.qsa(".prob-toggle", root).forEach((btn) => {
      if (btn._mounted) return;
      btn._mounted = true;
      btn.addEventListener("click", () => {
        const card = btn.closest(".prob");
        const ans = card && card.querySelector(".prob-a");
        if (!ans) return;
        const open = ans.hidden;
        ans.hidden = !open;
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.textContent = open ? "Жауапты жасыру" : "Жауапты көрсету";
        card.classList.toggle("open", open);
        if (open && window.Progress) Progress.onProblem(card.dataset.prob);
      });
    });
  }

  /* Тест слоттарын, интерактивті суреттерді және есеп карточкаларын жандандыру */
  Content.hydrate = function (root, blocks) {
    const quizzes = blocks.filter((b) => b.t === "quiz");
    U.qsa(".quiz-slot", root).forEach((slot) => {
      const q = quizzes[Number(slot.dataset.quizIndex)];
      if (q) slot.replaceWith(Quiz.block(q));
    });
    U.qsa(".fig-inter", root).forEach((fig) => {
      const stage = fig.querySelector(".fig-stage");
      const key = fig.dataset.figkey;
      const src = fig.dataset.figsrc;
      const alt = fig.dataset.alt || "";
      let ok = false;
      if (window.Figures && Figures.has(key)) {
        try {
          Figures.mount(stage, key, { src, alt, num: fig.dataset.num || "" });
          ok = true;
        } catch (err) {
          console.error("Figures.mount:", key, err);
        }
      }
      if (!ok) {
        stage.innerHTML = `<img src="${U.esc(src)}" alt="${U.esc(alt)}" loading="lazy">`;
      }
    });
    mountProblems(root);
  };

  /* ======================================================================
     Беттер
     ====================================================================== */
  function prose(html) { return `<div class="prose">${html}</div>`; }

  Content.home = function () {
    const meta = BOOK.meta;
    const st = BOOK.stats || { chapters: 6, sections: 21, figures: 25, tests: 24, problems: 21 };
    const cards = BOOK.chapters.map((ch) => `
      <a class="card" href="#/ch/${ch.num}" style="--accent:${ch.accent}">
        <div class="card-top"><span class="card-num">${String(ch.num).padStart(2, "0")}</span><span class="card-kind">${ch.sections.length} параграф</span></div>
        <div class="card-title">${U.esc(ch.title)}</div>
        <div class="card-meta">${U.esc(ch.subtitle)}</div>
      </a>`).join("");

    const html = `
      <div class="home-hero">
        <p class="home-kicker">${U.esc(meta.kicker)}</p>
        <h1 class="home-title">${U.esc(meta.title)}</h1>
        <p class="home-sub">${U.esc(meta.subtitle)}</p>
        <div class="hero-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="hero-meta">
          <span><i></i>${U.esc(meta.kind)} · ${U.esc(meta.edition || "7-нұсқа")}</span>
          <span><i></i>2026</span>
          <span><i></i>${st.chapters} тарау · ${st.sections} параграф</span>
          <span><i></i>${st.figures} интерактивті сурет</span>
        </div>
      </div>

      <div class="home-section">
        <h2>Оқуды жалғастыру</h2>
        <div id="home-progress" class="home-progress"></div>
      </div>

      <div class="home-section">
        <h2>Тараулар</h2>
        <div class="cards">${cards}</div>
      </div>

      <div class="home-section">
        <h2>Интерактивті құралдар</h2>
        <div class="cards">
          <a class="card tool" href="#/lab">
            <div class="card-top"><span class="card-num">⚗ Зертхана</span><span class="card-kind">интерактив</span></div>
            <div class="card-title">Әдістер калькуляторлары</div>
            <div class="card-meta">Қақ бөлу, хорда, Ньютон, комбинациялық, Якоби, Зейдель — қадам-қадам кестемен және жинақтылық графигімен.</div>
          </a>
          <a class="card tool" href="#/quiz">
            <div class="card-top"><span class="card-num">✓ Тест</span><span class="card-kind">${st.tests} сұрақ</span></div>
            <div class="card-title">Білімін тексеру</div>
            <div class="card-meta">Кітаптағы өзін-өзі тексеру тесттері: жауап бірден тексеріледі, ұпай автоматты есептеледі, нәтиже сақталады.</div>
          </a>
          <a class="card tool" href="#/problems">
            <div class="card-top"><span class="card-num">∑ Есептер</span><span class="card-kind">${st.problems} есеп</span></div>
            <div class="card-title">Қолданбалы есептер банкі</div>
            <div class="card-meta">Әр тарауға арналған қолданбалы есептер; жауап пен нұсқау «Жауапты көрсету» түймесімен ашылады.</div>
          </a>
          <a class="card tool" href="#/glossary">
            <div class="card-top"><span class="card-num">Aa Сөздік</span><span class="card-kind">3 тілде</span></div>
            <div class="card-title">Терминдер сөздігі</div>
            <div class="card-meta">Негізгі ұғымдардың қазақша, орысша және ағылшынша баламалары — іздеумен және сүзгімен.</div>
          </a>
          <a class="card tool" href="#/formulas">
            <div class="card-top"><span class="card-num">ƒ(x) Формулалар</span><span class="card-kind">жиынтық</span></div>
            <div class="card-title">Формулалар парағы</div>
            <div class="card-meta">Қателіктерді бағалау, сызықтық емес теңдеулер және САТЖ-ге арналған барлық негізгі формулалар бір парақта.</div>
          </a>
          <a class="card tool" href="#/appendix" style="--accent:var(--slate)">
            <div class="card-top"><span class="card-num">Қ Қосымшалар</span><span class="card-kind">толық</span></div>
            <div class="card-title">Қосымшалар бөлімі</div>
            <div class="card-meta">Терминдер сөздігі, қолданбалы есептер, тесттер және жиынтық формулалар парағы.</div>
          </a>
          <a class="card tool" href="#/preface" style="--accent:var(--teal)">
            <div class="card-top"><span class="card-num">◱ Алғы сөз</span><span class="card-kind">кіріспе</span></div>
            <div class="card-title">Кітаппен жұмыс істеу тәртібі</div>
            <div class="card-meta">Шартты белгілер кестесі және оқырманға арналған нұсқаулық.</div>
          </a>
          <a class="card tool" href="#/account" style="--accent:var(--gold-deep)">
            <div class="card-top"><span class="card-num">◉ Аккаунт</span><span class="card-kind">тіркелу</span></div>
            <div class="card-title">Тіркелу және жеке профиль</div>
            <div class="card-meta">Аккаунт ашып кіріңіз: оқу прогресі, тест нәтижелері мен есептер белгілері сізге жеке сақталады.</div>
          </a>
          <a class="card tool" href="#/generator" style="--accent:var(--teal)">
            <div class="card-top"><span class="card-num">⟳ Генератор</span><span class="card-kind">шексіз жаттығу</span></div>
            <div class="card-title">Есеп генераторы</div>
            <div class="card-meta">Кездейсоқ коэффициенттермен жаңа есептер: қателіктер, қақ бөлу, Ньютон, хордалар және Якоби шарты. Жауап бірден тексеріледі.</div>
          </a>
          <a class="card tool" href="#/certificate" style="--accent:var(--gold-deep)">
            <div class="card-top"><span class="card-num">✦ Сертификат</span><span class="card-kind">PDF</span></div>
            <div class="card-title">Сертификат және нәтиже есебі</div>
            <div class="card-meta">Оқу прогресіңіз бойынша сертификат пен толық нәтиже есебін PDF болып жүктеңіз немесе басып шығарыңыз.</div>
          </a>
          <a class="card tool" href="#/teacher" style="--accent:var(--slate)">
            <div class="card-top"><span class="card-num">▤ Мұғалім</span><span class="card-kind">журнал</span></div>
            <div class="card-title">Мұғалім панелі</div>
            <div class="card-meta">Сынып журналын құрып, оқушылардың нәтиже кодтарын қосыңыз: прогресс, тесттер, есептер, CSV және басып шығару.</div>
          </a>
        </div>
      </div>

      <div class="home-section">
        <h2>Толық интерактивті веб-нұсқа</h2>
        <div class="qr-card">
          <a class="qr-img" href="${U.esc(meta.qr)}" target="_blank" rel="noopener" aria-label="QR кодты үлкейтіп ашу">
            <img src="${U.esc(meta.qr)}" alt="Толық интерактивті веб-нұсқаға апаратын QR код" width="176" height="176">
          </a>
          <div class="qr-text">
            <p class="qr-title">Кітапты телефоннан оқыңыз</p>
            <p>Осы беттің мекенжайы — кітаптағы QR кодқа сілтейтін толық интерактивті веб-нұсқа.
            Барлық ${st.figures} сурет интерактивті: параметрлерді жылжытып, қисықтарды сүйреп, графиктерді
            үлкейтіп зерттеуге болады. ${st.tests} тест, ${st.problems} қолданбалы есеп, глоссарий,
            формулалар парағы, есеп генераторы, сертификат пен мұғалім панелі — бір сайтта. Сайтты
            қосымша ретінде орнатып, интернетсіз де оқуға болады.</p>
            <p class="qr-url-line"><a class="qr-link" href="${U.esc(meta.url)}" target="_blank" rel="noopener">${U.esc(meta.url)}</a></p>
            <p class="qr-actions"><a class="btn" href="#/qr">QR бетін ашу</a></p>
          </div>
        </div>
      </div>`;

    return {
      title: "Басты бет", html,
      after(view) { Progress.renderHome(view); },
    };
  };

  function simplePage(sec, opts) {
    const accent = sec.accent || "#2A465B";
    const head = `
      <header class="page-head" style="--accent:${accent}">
        <p class="kicker">${U.esc(opts.kind || "Кітап бөлімі")}</p>
        <h1 class="page-title">${U.esc(sec.kicker)}</h1>
        ${sec.sub ? `<p class="page-sub">${U.esc(sec.sub)}</p>` : ""}
        <div class="rule-gold" style="background:${accent}"></div>
      </header>`;
    return {
      title: sec.kicker,
      html: `<div class="page" style="--accent:${accent}">${head}${prose(Content.blocks(sec.blocks))}</div>`,
      blocks: sec.blocks,
    };
  }

  Content.preface = function () { return simplePage(BOOK.preface, { kind: "Кіріспе бөлім" }); };
  Content.appendix = function () { return simplePage(BOOK.appendix, { kind: "Анықтамалық бөлім" }); };
  Content.lit = function () { return simplePage(BOOK.lit, { kind: "Қорытынды бөлім" }); };

  /* ---------- Дербес құрал беттері ---------- */
  function toolPage(blocks, opts) {
    return {
      title: opts.title,
      html: `<div class="page tool-page" style="--accent:${opts.accent || "var(--gold-deep)"}">
        <header class="page-head">
          <p class="kicker">${U.esc(opts.kicker)}</p>
          <h1 class="page-title">${U.esc(opts.title)}</h1>
          <p class="page-sub">${U.esc(opts.sub)}</p>
          ${opts.extraHead || ""}
          <div class="rule-gold" style="background:${opts.accent || "var(--gold)"}"></div>
        </header>
        ${prose(Content.blocks(blocks))}
      </div>`,
      blocks,
      after: opts.after,
    };
  }

  Content.glossary = function () {
    const bl = sectionBlocks(BOOK.appendix.blocks, /^А\./);
    return toolPage(bl, {
      kicker: "Анықтамалық бөлім · А қосымшасы",
      title: "Терминдер сөздігі",
      sub: "Кітапта кездесетін негізгі ұғымдардың қазақша, орысша және ағылшынша баламалары. Терминді іздеу жолымен немесе үш тілдің кез келгенінде сүзгілеуге болады.",
      accent: "#2A465B",
    });
  };

  Content.formulas = function () {
    const bl = sectionBlocks(BOOK.appendix.blocks, /^В\./);
    return toolPage(bl, {
      kicker: "Анықтамалық бөлім · В қосымшасы",
      title: "Жиынтық формулалар парағы",
      sub: "Қателіктерді бағалауға, сызықтық емес теңдеулерді және сызықтық алгебралық теңдеулер жүйесін итерациялық әдістермен шешуге арналған негізгі формулалар.",
      accent: "#A98548",
    });
  };

  Content.problems = function () {
    const items = window.PROBLEMS || [];
    const html = `<div class="page tool-page" style="--accent:var(--teal)">
      <header class="page-head">
        <p class="kicker">Анықтамалық бөлім · Ә қосымшасы</p>
        <h1 class="page-title">Қолданбалы есептер банкі</h1>
        <p class="page-sub">Әр тараудың теориясын нақты қолданбалы жағдайда қолдануға арналған ${items.length} есеп. Әр есептің жауабы мен нұсқауы «Жауапты көрсету» түймесімен ашылады.</p>
        <div class="prob-toolbar">
          <span class="prob-total">Барлығы: <b>${items.length}</b> есеп</span>
          <button class="btn" type="button" id="prob-show-all">Барлық жауапты көрсету</button>
          <button class="btn ghost" type="button" id="prob-hide-all">Барлығын жасыру</button>
        </div>
        <div class="rule-gold"></div>
      </header>
      ${prose(problemsHtml(items, { byChapter: true }))}
    </div>`;
    return {
      title: "Қолданбалы есептер",
      html,
      after(view) {
        mountProblems(view);
        const setAll = (open) => {
          U.qsa(".prob", view).forEach((card) => {
            const ans = card.querySelector(".prob-a");
            const btn = card.querySelector(".prob-toggle");
            if (!ans || !btn) return;
            ans.hidden = !open;
            btn.setAttribute("aria-expanded", open ? "true" : "false");
            btn.textContent = open ? "Жауапты жасыру" : "Жауапты көрсету";
            card.classList.toggle("open", open);
            if (open && window.Progress) Progress.onProblem(card.dataset.prob);
          });
        };
        const a = U.qs("#prob-show-all", view), h = U.qs("#prob-hide-all", view);
        if (a) a.addEventListener("click", () => setAll(true));
        if (h) h.addEventListener("click", () => setAll(false));
      },
    };
  };

  Content.qr = function () {
    const meta = BOOK.meta;
    return {
      title: "QR код · толық интерактивті веб-нұсқа",
      html: `<div class="page tool-page" style="--accent:var(--gold)">
        <header class="page-head">
          <p class="kicker">Кітап пен веб-нұсқа байланысы</p>
          <h1 class="page-title">Толық интерактивті<br>веб-нұсқа</h1>
          <p class="page-sub">Осы QR код кітаптың «Қосымшалар» бөлімінде, Г қосымшасында басылған. Телефон камерасымен сканерлеңіз — кітаптың толық интерактивті нұсқасы ашылады.</p>
          <div class="rule-gold"></div>
        </header>
        <div class="qr-card qr-card-page">
          <a class="qr-img" href="${U.esc(meta.qr)}" target="_blank" rel="noopener" aria-label="QR кодты үлкейтіп ашу">
            <img src="${U.esc(meta.qr)}" alt="Толық интерактивті веб-нұсқаға апаратын QR код" width="260" height="260">
          </a>
          <div class="qr-text">
            <p class="qr-title">Телефон камерасымен сканерлеңіз</p>
            <p class="qr-url-line"><a class="qr-link" href="${U.esc(meta.url)}" target="_blank" rel="noopener">${U.esc(meta.url)}</a></p>
            <p>Сайтта: алғы сөз, 6 тарау, қосымшалар мен әдебиеттердің толық мәтіні; барлық 25 суреттің интерактивті нұсқалары (параметрлерді жылжыту, қисықтарды сүйру, zoom/pan, нүктелерді бақылау); 24 интерактивті тест; 21 қолданбалы есеп; глоссарий; формулалар парағы; іздеу; оқу прогресі; түнгі режим; скроллдағы жазу әсері; жергілікті аккаунт; сертификат және нәтиже PDF; мұғалім панелі (сынып журналы); есеп генераторы; офлайн режим мен орнату (PWA).</p>
            <p class="qr-actions"><a class="btn primary" href="#/">Басты бетке өту</a> <a class="btn" href="#/account">Аккаунт және орнату</a></p>
          </div>
        </div>
      </div>`,
    };
  };

  Content.progressPage = function () {
    return {
      title: "Оқу прогресі",
      html: `<div class="page tool-page" style="--accent:var(--gold-deep)">
        <header class="page-head">
          <p class="kicker">Жеке оқу күнделігі</p>
          <h1 class="page-title">Оқу прогресі</h1>
          <p class="page-sub">Қай параграфтарды оқып шыққаныңыз, тесттердегі және қолданбалы есептердегі нәтижелеріңіз осы құрылғыда сақталады.</p>
          <div class="rule-gold"></div>
        </header>
        <div id="progress-dash"></div>
      </div>`,
      after(view) { Progress.renderDashboard(view); },
    };
  };

  Content.account = function () {
    return {
      title: "Аккаунт",
      html: Account.pageHtml(),
      after(view) { Account.mount(view); if (window.PWA) PWA.mount(view); },
    };
  };

  Content.certificate = function () {
    return {
      title: "Сертификат және нәтиже PDF",
      html: Results.pageHtml(),
      after(view) { Results.mount(view); },
    };
  };

  Content.generator = function () {
    return {
      title: "Есеп генераторы",
      html: Generator.pageHtml(),
      after(view) { Generator.mount(view); },
    };
  };

  Content.teacher = function () {
    return {
      title: "Мұғалім панелі",
      html: Teacher.pageHtml(),
      after(view) { Teacher.mount(view); },
    };
  };

  Content.chapter = function (num) {
    const ch = BOOK.chapters.find((c) => String(c.num) === String(num));
    if (!ch) return null;
    const chips = ch.sections.map((s) => {
      const m = /^(§\s*\d+)/.exec(s.title);
      const label = m ? m[1].replace(/\s+/g, " ") : s.title;
      return `<a class="ch-chip" href="#/ch/${ch.num}/${s.anchor}">${U.esc(label)}</a>`;
    }).join("");
    const figCount = ch.blocks.filter((b) => b.t === "fig").length;
    const html = `
      <div class="page" style="--accent:${ch.accent}">
        <header class="ch-hero">
          <div class="ch-hero-top">
            <div class="ch-hero-main">
              <p class="ch-kicker">${ch.num}-ТАРАУ</p>
              <h1>${U.esc(ch.title)}</h1>
              <p class="ch-sub">${U.esc(ch.subtitle)}</p>
            </div>
            <div class="ch-num" aria-hidden="true">${String(ch.num).padStart(2, "0")}</div>
          </div>
          ${ch.epigraph ? `<p class="ch-epigraph">${U.esc(ch.epigraph)}</p>` : ""}
          <div class="ch-chips">${chips}</div>
          <div class="ch-meta">
            <span>${ch.sections.length} параграф</span>
            <span>${figCount} интерактивті сурет</span>
            <span class="ch-prog" data-ch="${ch.num}">Оқылды: 0%</span>
          </div>
        </header>
        ${prose(Content.blocks(ch.blocks))}
      </div>`;
    return { title: `${ch.num}-тарау. ${ch.title}`, html, blocks: ch.blocks };
  };

  Content.quiz = function () {
    const quizBlocks = BOOK.appendix.blocks.filter((b) => b.t === "quiz");
    const totalQ = quizBlocks.length ? (window.QUIZ || []).reduce((s, t) => s + t.questions.length, 0) : 24;
    const html = `
      <div class="page" style="--accent:var(--teal)">
        <header class="page-head">
          <p class="kicker">Интерактивті тест</p>
          <h1 class="page-title">Біліміңізді тексеріңіз</h1>
          <p class="page-sub">Кітаптағы ${totalQ} өзін-өзі тексеру сұрағы. Жауапты таңдағанда бірден тексеріледі, ал дұрыс емес жауапта дұрыс нұсқа көрсетіледі. Нәтиже браузерде сақталады.</p>
          <div class="rule-gold"></div>
        </header>
        <div class="lab-card" id="quiz-global">
          <h4>Жалпы нәтиже <span class="tag">барлық тараулар</span></h4>
          <div class="lab-stats">
            <div class="stat"><div class="k">Дұрыс жауап</div><div class="v" id="quiz-global-score">0 / ${totalQ}</div></div>
            <div class="stat"><div class="k">Орындалды</div><div class="v" id="quiz-global-done">0 / ${totalQ}</div></div>
            <div class="stat"><div class="k">Пайыз</div><div class="v" id="quiz-global-pct">0%</div></div>
          </div>
        </div>
        ${Content.blocks(quizBlocks)}
      </div>`;
    return {
      title: "Тест", html, blocks: quizBlocks,
      after(view) {
        const update = () => {
          const { ok, total } = Quiz.globalScore(view);
          let done = 0;
          U.qsa(".quiz", view).forEach((qz) => {
            done += U.qsa(".quiz-q", qz).filter((li) => li.querySelector(".q-opt:disabled")).length;
          });
          const pct = total ? Math.round(ok / total * 100) : 0;
          const set = (id, txt) => { const el = U.qs(id, view); if (el) el.textContent = txt; };
          set("#quiz-global-score", `${ok} / ${total}`);
          set("#quiz-global-done", `${done} / ${total}`);
          set("#quiz-global-pct", `${pct}%`);
          if (window.Progress) Progress.updatePill();
        };
        view.addEventListener("quiz-update", update);
        update();
      },
    };
  };

  Content.lab = function () {
    const html = `
      <div class="page" style="--accent:var(--gold-deep)">
        <header class="page-head">
          <p class="kicker">Интерактивті зертхана</p>
          <h1 class="page-title">Әдістерді қолданып көру</h1>
          <p class="page-sub">Теңдеуді немесе жүйені енгізіп, кітаптағы әдістердің қадамдық кестесін, жинақтылық графигін және нақты шешіммен салыстыруын көруге болады.</p>
          <div class="rule-gold"></div>
        </header>
        <div class="lab-tabs" role="tablist" aria-label="Зертхана тақырыптары">
          <button class="lab-tab active" data-tab="nonlinear" role="tab" aria-selected="true">Сызықтық емес теңдеулер</button>
          <button class="lab-tab" data-tab="slae" role="tab" aria-selected="false">САТЖ — Якоби және Зейдель</button>
        </div>
        <section class="lab-panel" id="panel-nonlinear" role="tabpanel">${LabNL.html()}</section>
        <section class="lab-panel" id="panel-slae" role="tabpanel" hidden>${LabSLAE.html()}</section>
      </div>`;
    return {
      title: "Зертхана", html,
      after(view) {
        LabNL.mount(U.qs("#panel-nonlinear", view));
        LabSLAE.mount(U.qs("#panel-slae", view));
        U.qsa(".lab-tab", view).forEach((tab) => {
          tab.addEventListener("click", () => {
            U.qsa(".lab-tab", view).forEach((t) => {
              t.classList.toggle("active", t === tab);
              t.setAttribute("aria-selected", t === tab ? "true" : "false");
            });
            U.qsa(".lab-panel", view).forEach((p) => { p.hidden = p.id !== "panel-" + tab.dataset.tab; });
          });
        });
      },
    };
  };

  Content.notFound = function () {
    return {
      title: "Табылмады",
      html: `<div class="page"><header class="page-head">
        <p class="kicker">Қате</p>
        <h1 class="page-title">Бет табылмады</h1>
        <p class="page-sub">Бұл сілтеме бойынша мазмұн жоқ. Басты бетке оралыңыз.</p>
        <p><a href="#/">← Басты бет</a></p>
      </header></div>`,
    };
  };

  Content.toc = function () {
    const row = (href, title, num, accent, sub, extra) => `
      <a class="toc-row${sub ? " sub" : ""}" href="${href}">
        <span class="toc-num" style="${accent ? `background:${accent};color:#fff` : ""}">${U.esc(num)}</span>
        <span class="toc-title">${U.esc(title)}</span>
        ${extra || ""}
        <span class="toc-dots" aria-hidden="true"></span>
        <span class="toc-go" aria-hidden="true">→</span>
      </a>`;
    const parts = [];
    parts.push(`<div class="toc-group"><div class="side-group-label">Алғы сөз</div>`);
    parts.push(row("#/preface", "Алғы сөз", "А", "#296A64", false));
    parts.push(`</div>`);
    BOOK.chapters.forEach((ch) => {
      parts.push(`<div class="toc-group"><div class="side-group-label">${ch.num}-тарау</div>`);
      parts.push(row(`#/ch/${ch.num}`, ch.title, ch.num, ch.accent));
      ch.sections.forEach((s) => parts.push(row(`#/ch/${ch.num}/${s.anchor}`, s.title, "§", "", true,
        `<span class="toc-read" data-toc-read="${s.anchor}" title="Оқылды"></span>`)));
      parts.push(`</div>`);
    });
    parts.push(`<div class="toc-group"><div class="side-group-label">Қосымшалар</div>`);
    parts.push(row("#/appendix", "Қосымшалар", "Қ", "#2A465B"));
    parts.push(row("#/glossary", "А. Терминдер сөздігі", "А", "", true));
    parts.push(row("#/problems", `Ә. Қолданбалы есептер банкі (${BOOK.stats.problems} есеп)`, "Ә", "", true));
    parts.push(row("#/quiz", "Б. Өзін-өзі тексеру тесттері (24 сұрақ)", "Б", "", true));
    parts.push(row("#/formulas", "В. Жиынтық формулалар парағы", "В", "", true));
    parts.push(row("#/lit", "Әдебиеттер тізімі", "≡", "#2A465B"));
    parts.push(`</div>`);
    parts.push(`<div class="toc-group"><div class="side-group-label">Құралдар</div>`);
    parts.push(row("#/lab", "Зертхана — әдістер калькуляторлары", "⚗", "", true));
    parts.push(row("#/progress", "Оқу прогресі", "◔", "", true));
    parts.push(row("#/account", "Аккаунт — тіркелу және жеке профиль", "◉", "", true));
    parts.push(row("#/generator", "Есеп генераторы — кездейсоқ есептер", "⟳", "", true));
    parts.push(row("#/certificate", "Сертификат және нәтиже PDF", "✦", "", true));
    parts.push(row("#/teacher", "Мұғалім панелі — сынып журналы", "▤", "", true));
    parts.push(row("#/qr", "QR код · толық интерактивті веб-нұсқа", "▦", "", true));
    parts.push(`</div>`);
    return {
      title: "Мазмұны",
      html: `<div class="page">
        <header class="page-head">
          <p class="kicker">Кітаптың мазмұны</p>
          <h1 class="page-title">Мазмұны</h1>
          <p class="page-sub">Алғы сөз, алты тарау, қосымшалар, әдебиеттер тізімі және интерактивті құралдар.</p>
          <div class="rule-gold"></div>
        </header>
        <div class="toc">${parts.join("")}</div>
      </div>`,
      after(view) { if (window.Progress) Progress.markToc(view); },
    };
  };

  /* Кітап беттерінің реті (пейджерлер үшін) */
  Content.ORDER = [
    { path: "/preface", label: "Алғы сөз" },
    ...BOOK.chapters.map((ch) => ({ path: "/ch/" + ch.num, label: `${ch.num}-тарау. ${ch.title}` })),
    { path: "/appendix", label: "Қосымшалар" },
    { path: "/lit", label: "Әдебиеттер тізімі" },
  ];

  Content.problemsHtml = problemsHtml;

  window.Content = Content;
})();
