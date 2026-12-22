/* search.js — кітап бойынша толық мәтінді іздеу (индекс клиентте құрылады) */
(function () {
  "use strict";

  const Search = {};
  let entries = [];

  function norm(s) {
    return String(s).toLowerCase().replace(/\u00a0/g, " ");
  }

  function countOcc(hay, needle) {
    let c = 0, i = 0;
    while ((i = hay.indexOf(needle, i)) !== -1) { c++; i += needle.length; }
    return c;
  }

  function blockText(b) {
    switch (b.t) {
      case "h2": case "h3": case "p": case "p0": return b.text || "";
      case "box": return [b.kind, b.title].concat(b.paras || (b.blocks || []).map(blockText)).join(" \n ");
      case "ul": case "ol": case "questions": case "exercises": case "answers": return (b.items || []).join(" \n ");
      case "alg": return [b.title].concat(b.items || []).join(" \n ");
      case "table": return (b.head || []).join(" ") + " " + (b.rows || []).map((r) => r.join(" ")).join(" ");
      case "formula": return (b.num || "") + " " + U.texPlain(b.tex || "");
      case "fig": return b.cap || "";
      default: return "";
    }
  }

  function walk(route, label, blocks) {
    let section = "";
    let sectionAnchor = "";
    blocks.forEach((b) => {
      if (b.t === "h2") {
        section = b.text || "";
        sectionAnchor = b.anchor || "";
      }
      const text = blockText(b);
      if (!text.trim()) return;
      const anchor = b.id || b.anchor || sectionAnchor || "";
      entries.push({
        route, label,
        section: section || label,
        anchor,
        text: U.plain(text),
        hay: norm(U.plain(text)),
      });
    });
  }

  Search.init = function () {
    entries = [];
    walk("/preface", "Алғы сөз", BOOK.preface.blocks);
    BOOK.chapters.forEach((ch) => walk(`/ch/${ch.num}`, `${ch.num}-тарау. ${ch.title}`, ch.blocks));
    walk("/appendix", "Қосымшалар", BOOK.appendix.blocks);
    walk("/lit", "Әдебиеттер тізімі", BOOK.lit.blocks);
    if (window.QUIZ) {
      QUIZ.forEach((t) => t.questions.forEach((q) => {
        const text = U.plain(q.q + " " + q.options.join(" "));
        entries.push({ route: "/quiz", label: "Тест", section: t.title, anchor: "", text, hay: norm(text) });
      }));
    }
  };

  Search.query = function (q, limit) {
    const words = norm(q).split(/\s+/).filter((w) => w.length >= 2);
    if (!words.length) return [];
    const out = [];
    for (const e of entries) {
      let score = 0, ok = true;
      for (const w of words) {
        const c = countOcc(e.hay, w);
        if (!c) { ok = false; break; }
        score += c;
      }
      if (ok) out.push({ e, score });
    }
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, limit || 18);
  };

  function snippet(text, words) {
    const low = norm(text);
    let pos = -1;
    words.forEach((w) => { const i = low.indexOf(w); if (i !== -1 && (pos === -1 || i < pos)) pos = i; });
    if (pos === -1) pos = 0;
    const start = Math.max(0, pos - 60);
    const end = Math.min(text.length, pos + 130);
    let s = (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
    s = U.esc(s);
    words.forEach((w) => {
      if (w.length < 2) return;
      const re = new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
      s = s.replace(re, "<mark>$1</mark>");
    });
    return s;
  }

  Search.mount = function (input, box) {
    let hits = [];
    let sel = -1;

    function close() { box.hidden = true; sel = -1; }
    function open() { if (hits.length) box.hidden = false; }

    function render() {
      const q = input.value.trim();
      if (!q) { hits = []; close(); box.innerHTML = ""; return; }
      hits = Search.query(q);
      sel = -1;
      if (!hits.length) {
        box.innerHTML = `<div class="search-empty">«${U.esc(q)}» бойынша ештеңе табылмады.</div>`;
        box.hidden = false;
        return;
      }
      const words = norm(q).split(/\s+/).filter((w) => w.length >= 2);
      box.innerHTML = hits.map((h, i) => `
        <a class="search-hit" href="${h.e.anchor ? "#/goto/" + encodeURIComponent(h.e.anchor) : "#" + h.e.route}" data-i="${i}">
          <div class="where">${U.esc(h.e.section)}</div>
          <div class="snippet">${snippet(h.e.text, words)}</div>
        </a>`).join("");
      box.hidden = false;
    }

    let timer = null;
    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(render, 110);
    });
    input.addEventListener("focus", () => { if (input.value.trim()) render(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { close(); input.blur(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!hits.length) return;
        sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length;
        U.qsa(".search-hit", box).forEach((a, i) => a.classList.toggle("sel", i === sel));
        const cur = U.qs(".search-hit.sel", box);
        if (cur) cur.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        const target = U.qs(".search-hit.sel", box) || U.qs(".search-hit", box);
        if (target) { e.preventDefault(); target.click(); }
      }
    });
    box.addEventListener("click", (e) => {
      const a = e.target.closest(".search-hit");
      if (a) { close(); input.value = ""; input.blur(); }
    });
    document.addEventListener("click", (e) => {
      if (!box.hidden && !e.target.closest(".searchbox")) close();
    });
  };

  window.Search = Search;
})();
