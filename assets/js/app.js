/* app.js — маршруттау, навигация, тақырып (түнгі режим), басты оқиғалар */
(function () {
  "use strict";

  const view = document.getElementById("view");
  const pager = document.getElementById("pager");
  const sidebar = document.getElementById("sidebar");
  const scrim = document.getElementById("scrim");
  const menuBtn = document.getElementById("menu-btn");
  const progress = document.getElementById("progress");

  /* ---------- якорь картасы: id → бет маршруты ---------- */
  const ID_PAGE = {};
  function mapPage(route, blocks) {
    blocks.forEach((b) => {
      if (b.id) ID_PAGE[b.id] = route;
      if (b.anchor) ID_PAGE[b.anchor] = route;
      if (b.blocks) mapPage(route, b.blocks);
    });
  }
  mapPage("/preface", BOOK.preface.blocks);
  BOOK.chapters.forEach((ch) => mapPage("/ch/" + ch.num, ch.blocks));
  mapPage("/appendix", BOOK.appendix.blocks);
  mapPage("/lit", BOOK.lit.blocks);

  const ANCHORS = new Set(Object.keys(ID_PAGE));
  U.anchorSet = ANCHORS;

  /* ---------- түнгі режим ---------- */
  const THEME_KEY = "sea_v4_theme";
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function readTheme() {
    try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
  }
  function applyTheme(theme) {
    const dark = theme === "dark";
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    const btn = document.getElementById("theme-btn");
    if (btn) {
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.title = dark ? "Күндізгі режим" : "Түнгі режим";
    }
    if (themeMeta) themeMeta.setAttribute("content", dark ? "#131A22" : "#FCFBF7");
  }
  function initTheme() {
    let t = readTheme();
    if (!t) t = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    applyTheme(t);
    const btn = document.getElementById("theme-btn");
    if (btn) btn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
      U.toast(next === "dark" ? "Түнгі режим қосылды" : "Күндізгі режим қосылды");
    });
  }

  /* ---------- навигация ---------- */
  function buildNav() {
    const nav = document.getElementById("side-nav");
    const link = (href, num, numClass, label, sub, extra, numStyle) => `
      <a class="side-link${extra || ""}" href="${href}" data-path="${href.slice(1)}">
        <span class="num ${numClass || ""}"${numStyle ? ` style="${numStyle}"` : ""}>${num}</span>
        <span class="txt">${U.esc(label)}${sub ? `<span class="sub">${U.esc(sub)}</span>` : ""}</span>
      </a>`;
    let html = `<div class="side-group"><div class="side-group-label">Кітап</div>`;
    html += link("#/", "⌂", "num-front", "Басты бет");
    html += link("#/toc", "≡", "num-front", "Мазмұны");
    html += link("#/preface", "А", "num-front", "Алғы сөз");
    BOOK.chapters.forEach((ch) => {
      html += link(`#/ch/${ch.num}`, ch.num, "", `${ch.num}-тарау`, ch.title,
        "", `background:${ch.accent};color:#fff`);
    });
    html += link("#/appendix", "Қ", "num-app", "Қосымшалар", "сөздік · есептер · тесттер · формулалар");
    html += link("#/lit", "≡", "num-lit", "Әдебиеттер тізімі");
    html += `</div><div class="side-group"><div class="side-group-label">Құралдар</div>`;
    html += link("#/lab", "⚗", "", "Зертхана", "калькуляторлар мен графиктер", " tool");
    html += link("#/quiz", "✓", "", "Тесттер", "24 сұрақ · жауабы бірден тексеріледі", " tool");
    html += link("#/problems", "∑", "", "Есептер банкі", `${BOOK.stats.problems} қолданбалы есеп`, " tool");
    html += link("#/glossary", "Aa", "", "Терминдер сөздігі", "қазақша · орысша · ағылшынша", " tool");
    html += link("#/formulas", "ƒ", "", "Формулалар парағы", "жиынтық анықтамалық", " tool");
    html += link("#/progress", "◔", "", "Оқу прогресі", "жеке күнделік", " tool");
    html += link("#/account", "◉", "", "Аккаунт", "тіркелу және профиль", " tool");
    html += link("#/generator", "⟳", "", "Есеп генераторы", "кездейсоқ есептер", " tool");
    html += link("#/certificate", "✦", "", "Сертификат және PDF", "нәтиже есебі", " tool");
    html += link("#/teacher", "▤", "", "Мұғалім панелі", "сынып журналы", " tool");
    html += `</div>`;
    nav.innerHTML = html;
  }

  function markNav(path) {
    U.qsa(".side-link").forEach((a) => {
      const p = a.dataset.path;
      const active = p === "/" ? path === "/" : (path === p || path.startsWith(p + "/"));
      a.classList.toggle("active", active);
    });
    U.qsa(".top-link").forEach((a) => {
      const p = a.getAttribute("href").slice(1);
      a.classList.toggle("active", path === p || path.startsWith(p + "/"));
    });
  }

  /* ---------- маршрут ---------- */
  function parseRoute() {
    const raw = location.hash.replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean).map(decodeURIComponent);
    if (!parts.length) return { name: "home", path: "/" };
    const [a, b, c] = parts;
    if (a === "preface") return { name: "preface", path: "/preface", anchor: b || "" };
    if (a === "appendix") return { name: "appendix", path: "/appendix", anchor: b || "" };
    if (a === "lit") return { name: "lit", path: "/lit", anchor: b || "" };
    if (a === "quiz") return { name: "quiz", path: "/quiz" };
    if (a === "lab") return { name: "lab", path: "/lab" };
    if (a === "toc") return { name: "toc", path: "/toc" };
    if (a === "problems") return { name: "problems", path: "/problems" };
    if (a === "glossary") return { name: "glossary", path: "/glossary" };
    if (a === "formulas") return { name: "formulas", path: "/formulas" };
    if (a === "qr") return { name: "qr", path: "/qr" };
    if (a === "progress") return { name: "progress", path: "/progress" };
    if (a === "account") return { name: "account", path: "/account" };
    if (a === "generator") return { name: "generator", path: "/generator" };
    if (a === "certificate") return { name: "certificate", path: "/certificate" };
    if (a === "teacher") return { name: "teacher", path: "/teacher" };
    if (a === "ch" && b) return { name: "chapter", num: b, anchor: c || "", path: "/ch/" + b };
    if (a === "goto" && b) return { name: "goto", id: b };
    return { name: "notfound", path: "/" + parts.join("/") };
  }

  function pageFor(route) {
    switch (route.name) {
      case "home": return Content.home();
      case "preface": return Content.preface();
      case "chapter": return Content.chapter(route.num) || Content.notFound();
      case "appendix": return Content.appendix();
      case "lit": return Content.lit();
      case "quiz": return Content.quiz();
      case "lab": return Content.lab();
      case "toc": return Content.toc();
      case "problems": return Content.problems();
      case "glossary": return Content.glossary();
      case "formulas": return Content.formulas();
      case "qr": return Content.qr();
      case "progress": return Content.progressPage();
      case "account": return Content.account();
      case "generator": return Content.generator();
      case "certificate": return Content.certificate();
      case "teacher": return Content.teacher();
      default: return Content.notFound();
    }
  }

  let currentPath = "/";

  function render() {
    const route = parseRoute();

    if (route.name === "goto") {
      const target = ID_PAGE[route.id];
      if (target) {
        history.replaceState(null, "", "#" + target + "/" + route.id);
        return render();
      }
      location.replace("#/");
      return;
    }

    if (window.Progress) Progress.leaveChapter();

    const page = pageFor(route);
    view.innerHTML = page.html;
    if (page.blocks) Content.hydrate(view, page.blocks);
    if (page.after) page.after(view);
    if (window.Account) Account.syncTopbar();
    if (window.PWA) PWA.updateUI();
    if (window.Typing) Typing.scan(view);
    document.title = (page.title ? page.title + " · " : "") + "Сандық есептеу әдістері";

    currentPath = route.path;
    markNav(currentPath);
    buildPager(currentPath);
    closeNav();

    if (window.Progress) {
      Progress.visit(route, page.title || "", route.anchor || "");
      if (route.name === "chapter") Progress.checkChapter(view, route.num);
    }

    const anchor = route.anchor || "";
    if (anchor) {
      const el = document.getElementById(anchor);
      if (el) { el.scrollIntoView({ block: "start" }); return; }
    }
    window.scrollTo(0, 0);
  }

  function buildPager(path) {
    const order = Content.ORDER;
    const idx = order.findIndex((o) => o.path === path);
    if (idx === -1) { pager.innerHTML = ""; return; }
    const prev = idx > 0 ? order[idx - 1] : null;
    const next = idx < order.length - 1 ? order[idx + 1] : null;
    const mk = (o, dir) => o
      ? `<a class="${dir}" href="#${o.path}">
           <span class="dir">${dir === "prev" ? "← Алдыңғы" : "Келесі →"}</span>
           <span class="ttl">${U.esc(o.label)}</span>
         </a>`
      : `<a class="${dir} disabled" aria-hidden="true"><span class="dir"> </span><span class="ttl"> </span></a>`;
    pager.innerHTML = mk(prev, "prev") + mk(next, "next");
  }

  /* ---------- мобильді мәзір ---------- */
  function openNav() {
    document.body.classList.add("nav-open");
    scrim.hidden = false;
    menuBtn.setAttribute("aria-expanded", "true");
  }
  function closeNav() {
    document.body.classList.remove("nav-open");
    scrim.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
  }
  menuBtn.addEventListener("click", () => {
    document.body.classList.contains("nav-open") ? closeNav() : openNav();
  });
  scrim.addEventListener("click", closeNav);
  sidebar.addEventListener("click", (e) => {
    if (e.target.closest("a") && window.matchMedia("(max-width: 920px)").matches) closeNav();
  });

  /* ---------- делегаттар ---------- */
  view.addEventListener("click", (e) => {
    const copyBtn = e.target.closest(".copy-tex");
    if (copyBtn) {
      U.copy(copyBtn.dataset.tex);
      const f = copyBtn.closest(".formula");
      f.classList.remove("flash");
      void f.offsetWidth;
      f.classList.add("flash");
      return;
    }
    const img = e.target.closest(".fig-orig");
    if (img && !img.closest(".fig").classList.contains("show-orig")) return;
    // статикалық суретті үлкейту тек «Түпнұсқа сурет» режимінде
    if (e.target.closest(".fig-orig")) {
      openLightbox(img.getAttribute("src"), img.getAttribute("alt") || "");
    }
  });

  view.addEventListener("input", (e) => {
    const input = e.target.closest(".glossary-filter input");
    if (!input) return;
    const wrap = input.closest(".glossary");
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    U.qsa("tbody tr", wrap).forEach((tr) => {
      const hit = !q || tr.textContent.toLowerCase().includes(q);
      tr.hidden = !hit;
      if (hit) shown++;
    });
    const count = U.qs(".glossary-count", wrap);
    if (count) count.textContent = q ? `${shown} сәйкес термин` : `${shown} термин`;
  });

  /* ---------- лайтбокс ---------- */
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = lightbox.querySelector("img");
  function openLightbox(src, alt) {
    lightboxImg.src = src;
    lightboxImg.alt = alt || "";
    lightbox.hidden = false;
  }
  function closeLightbox() { lightbox.hidden = true; lightboxImg.removeAttribute("src"); }
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox || e.target.closest(".lightbox-close")) closeLightbox();
  });

  /* ---------- пернелер ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !lightbox.hidden) closeLightbox();
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.key === "/") {
      e.preventDefault();
      const inp = document.getElementById("search-input");
      if (inp) inp.focus();
    }
  });

  /* ---------- іздеу ---------- */
  Search.init();
  Search.mount(document.getElementById("search-input"), document.getElementById("search-results"));

  /* ---------- жоғарғы оқу жолағы ---------- */
  let ticking = false;
  function updateBar() {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + "%";
  }
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateBar(); ticking = false; });
  }, { passive: true });

  /* ---------- іске қосу ---------- */
  initTheme();
  buildNav();
  if (window.Account) Account.init(() => {
    if (window.Progress) Progress.reload();
    render();
  });
  if (window.Progress) Progress.init();
  if (window.Typing) Typing.init();
  if (window.PWA) PWA.init();
  window.addEventListener("hashchange", render);
  window.addEventListener("resize", () => setTimeout(updateBar, 60));
  render();
})();
