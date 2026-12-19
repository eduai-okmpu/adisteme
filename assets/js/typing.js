/* typing.js — скроллда мәтіннің сөз-сөз «жазылу» әсері.
   • әр абзац/тізім элементі/формула/сурет көрінгенде сөздері ретімен ашылады;
   • prefers-reduced-motion құрметтеледі; пайдаланушы қосып/өшіре алады (localStorage);
   • жеңіл: тек span-дар мен CSS transition, IntersectionObserver. */
(function () {
  "use strict";

  const KEY = "sea_v4_typing";
  const mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
  let enabled = stored === null ? !mq.matches : stored === "1";
  let observer = null;
  const seen = typeof WeakSet !== "undefined" ? new WeakSet() : null;

  /* Сөздерге бөлінетін блоктар */
  const WORD_SEL = [
    ".prose p.p-block", ".box-body > p", ".questions li", ".exercises li", ".answers li",
    "ul.list > li", "ol.list > li", ".alg li", ".quiz .q-stem", "figcaption",
    ".ch-epigraph", ".ch-sub", ".prob-q", ".prob-a", ".page-sub", ".home-sub",
    ".prob-group-title",
  ].join(",");

  /* Бүтін блок болып ашылатын нәрселер: формулалар, суреттер, кестелер, карточкалар */
  const REVEAL_SEL = [
    ".formula", ".fig-inter .fig-stage", ".tblwrap", ".quiz", ".box", ".alg",
    ".exercises", "details.answers", ".questions", ".prob", ".qr-card", ".lab-card",
    ".chips-row", ".cards .card", ".toc-group", ".glossary-filter",
  ].join(",");

  const SKIP_SEL = ".katex, .no-type, .figw, .katex-display, button, script, style, .lab-panel, .w-ctrl, .w-read, .prob-actions, .qr-img";

  function applyState() {
    document.documentElement.classList.toggle("typing-on", enabled);
    const btn = document.getElementById("typing-btn");
    if (btn) {
      btn.setAttribute("aria-pressed", enabled ? "true" : "false");
      btn.classList.toggle("on", enabled);
      btn.title = enabled ? "Жазу әсері қосулы — өшіру" : "Жазу әсері өшірулі — қосу";
    }
  }

  function save() {
    try { localStorage.setItem(KEY, enabled ? "1" : "0"); } catch (e) { /* ignore */ }
  }

  /* Текст түйінін сөздерге бөліп, әр сөзді span.w ішіне орау. */
  function wrapTextNode(node, counter) {
    const text = node.nodeValue;
    if (!text || !/\S/.test(text)) return;
    const frag = document.createDocumentFragment();
    const re = /\S+|\s+/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const tok = m[0];
      if (/^\s+$/.test(tok)) {
        frag.appendChild(document.createTextNode(tok));
      } else {
        const sp = document.createElement("span");
        sp.className = "w";
        const i = counter.n++;
        sp.style.setProperty("--i", Math.min(i, 30));
        sp.textContent = tok;
        frag.appendChild(sp);
      }
    }
    node.parentNode.replaceChild(frag, node);
  }

  function wrapWords(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !/\S/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest(SKIP_SEL)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const counter = { n: 0 };
    nodes.forEach((n) => wrapTextNode(n, counter));
    return counter.n;
  }

  function revealNow(el) {
    el.classList.add("in");
  }

  /* Бетті сканерлеп, әсерге дайындайды */
  function scan(root) {
    if (!root) return;
    if (observer) { observer.disconnect(); observer = null; }

    if (enabled) {
      /* --- сөздік блоктар --- */
      Array.from(root.querySelectorAll(WORD_SEL)).forEach((el) => {
        if (el.closest(".lab-panel, .figw, .no-type, .qr-card")) return;
        /* кесте ішіндегі .tcap жоқ; .tr ішіндегісі — ата-элементімен бірге ашылады */
        if (el.closest(".tblwrap, .fig-stage")) return;
        if (el.classList.contains("tw")) return;
        const n = wrapWords(el);
        if (!n) return;
        el.classList.add("tw");
      });
      /* --- бүтін блоктар --- */
      Array.from(root.querySelectorAll(REVEAL_SEL)).forEach((el) => {
        if (el.closest(".lab-panel, .figw, .no-type, .qr-card")) return;
        if (el.classList.contains("tr")) return;
        el.classList.add("tr");
      });
    }

    const targets = Array.from(root.querySelectorAll(".tw, .tr"));
    if (!enabled || !targets.length) return;

    if (!("IntersectionObserver" in window)) {
      targets.forEach(revealNow);
      return;
    }

    observer = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        revealNow(el);
        observer.unobserve(el);
        if (seen) seen.add(el);
      });
    }, { rootMargin: "0px 0px -4% 0px", threshold: 0.06 });

    targets.forEach((el) => {
      if (el.classList.contains("in")) return;
      const r = el.getBoundingClientRect();
      /* экраннан әлдеқашан өтіп кеткен блоктарды бірден көрсету */
      if (r.bottom < 0) { revealNow(el); return; }
      observer.observe(el);
    });
  }

  function setEnabled(v) {
    enabled = !!v;
    save();
    applyState();
    if (enabled) scan(document.getElementById("view"));
  }

  function init() {
    applyState();
    const btn = document.getElementById("typing-btn");
    if (btn) {
      btn.addEventListener("click", () => {
        setEnabled(!enabled);
        U.toast(enabled ? "Жазу әсері қосылды" : "Жазу әсері өшірілді");
      });
    }
    /* Жүйелік «қозғалысты азайту» қосулы болса және пайдаланушы таңдау жасамаса */
    const onChange = () => {
      if (stored !== null) return;
      enabled = !mq.matches;
      applyState();
      if (enabled) scan(document.getElementById("view"));
    };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  window.Typing = { scan, setEnabled, init, get enabled() { return enabled; } };
})();
