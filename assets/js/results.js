/* results.js — оқу нәтижелері: сертификат пен есепті Canvas-қа салу,
   клиенттік PDF (JPEG→PDF) құру, басып шығару, мұғалімге «нәтиже коды». */
(function () {
  "use strict";

  const R = {};
  const W = 1240, H = 1754;
  const COL = {
    paper: "#FCFBF7", card: "#FFFDF9", soft: "#F6F2E9", hair: "#DDD5C6",
    ink: "#17202C", ink2: "#33404E", muted: "#6B7785", gold: "#A98548",
    goldD: "#8E6C36", teal: "#2F6F68", terra: "#A65A3A", slate: "#2C4A5E",
  };
  const SERIF = '"PT Serif", Georgia, "Times New Roman", serif';
  const SANS = '"PT Sans", "Helvetica Neue", Arial, sans-serif';
  const MONTHS = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым",
    "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];

  /* ---------- көмекшілер ---------- */
  function fmtDate(ts) {
    const d = new Date(ts || Date.now());
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} ж.`;
  }
  function fmtShort(ts) {
    const d = new Date(ts || Date.now());
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
  }
  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function clampInt(v, mn, mx) {
    v = Math.round(Number(v));
    if (!isFinite(v)) return mn;
    return Math.max(mn, Math.min(mx, v));
  }

  /* ---------- нәтиже суреттемесі ---------- */
  R.snapshot = function (nameOverride) {
    const acct = window.Account && Account.current ? Account.current() : null;
    const s = window.Progress && Progress.summary ? Progress.summary() : null;
    const p = s ? s.p : { sec: 0, q: { ok: 0, done: 0, total: 24 }, pr: 0, pct: 0 };
    const nm = String(nameOverride || (acct && acct.name) || "").trim() || "Оқырман";
    const totalSec = s ? s.totalSec : 0;
    const totalProb = s ? s.totalProb : 0;
    const now = Date.now();
    return {
      v: 1,
      name: nm,
      pct: p.pct,
      sec: p.sec, totalSec,
      q: p.q.ok, qdone: p.q.done, qtotal: p.q.total,
      pr: p.pr, totalProb,
      chapters: s ? s.chapters : [],
      quiz: s ? s.quiz : [],
      date: now,
      serial: "№ " + new Date(now).getFullYear() + "-" +
        hashStr(nm + "|" + p.pct + "|" + new Date(now).toDateString()).toString(36).toUpperCase().padStart(6, "0").slice(0, 6),
      account: acct ? { name: acct.name, email: acct.email, id: acct.id } : null,
    };
  };

  /* ---------- «нәтиже коды»: SEA4.<base64url(JSON)> ---------- */
  function b64u(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64u(str) {
    let s = String(str).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  R.encodeCode = function (snap) {
    const payload = {
      v: 1, n: snap.name, p: snap.pct,
      s: snap.sec, S: snap.totalSec,
      q: snap.q, d: snap.qdone, t: snap.qtotal,
      r: snap.pr, R: snap.totalProb, e: snap.date,
    };
    const json = JSON.stringify(payload);
    let bytes;
    if (window.TextEncoder) bytes = new TextEncoder().encode(json);
    else {
      const esc = unescape(encodeURIComponent(json));
      bytes = new Uint8Array(esc.length);
      for (let i = 0; i < esc.length; i++) bytes[i] = esc.charCodeAt(i);
    }
    return "SEA4." + b64u(bytes);
  };
  R.decodeCode = function (raw) {
    try {
      const s = String(raw || "").trim().replace(/\s+/g, "");
      if (!/^SEA4\.[A-Za-z0-9_-]{8,}$/.test(s)) return null;
      const bytes = unb64u(s.slice(5));
      let json;
      if (window.TextDecoder) json = new TextDecoder().decode(bytes);
      else {
        let bin = "";
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        json = decodeURIComponent(escape(bin));
      }
      const d = JSON.parse(json);
      if (!d || d.v !== 1) return null;
      const name = String(d.n || "").trim().slice(0, 60);
      if (name.length < 2) return null;
      return {
        v: 1, name,
        pct: clampInt(d.p, 0, 100),
        sec: clampInt(d.s, 0, 1000), totalSec: clampInt(d.S, 0, 1000),
        q: clampInt(d.q, 0, 1000), qdone: clampInt(d.d, 0, 1000), qtotal: clampInt(d.t, 0, 1000),
        pr: clampInt(d.r, 0, 1000), totalProb: clampInt(d.R, 0, 1000),
        date: Number(d.e) || Date.now(),
        code: s,
      };
    } catch (e) { return null; }
  };

  /* ---------- Canvas: жалпы ---------- */
  async function readyFonts() {
    if (!document.fonts || !document.fonts.ready) return;
    try { await document.fonts.ready; } catch (e) { /* ignore */ }
    try {
      await Promise.all([
        document.fonts.load('700 58px "PT Serif"', "Аа"),
        document.fonts.load('400 26px "PT Serif"', "Аа"),
        document.fonts.load('italic 400 26px "PT Serif"', "Аа"),
        document.fonts.load('700 24px "PT Sans"', "Аа"),
        document.fonts.load('400 24px "PT Sans"', "Аа"),
      ]);
    } catch (e) { /* ignore */ }
  }
  function makeCanvas() {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.fillStyle = COL.paper;
    x.fillRect(0, 0, W, H);
    return { c, x };
  }
  function rr(x, px, py, w, h, r) {
    x.beginPath();
    if (x.roundRect) { x.roundRect(px, py, w, h, r); return; }
    x.moveTo(px + r, py);
    x.arcTo(px + w, py, px + w, py + h, r);
    x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r);
    x.arcTo(px, py, px + w, py, r);
    x.closePath();
  }
  function T(x, text, px, py, o) {
    o = o || {};
    const size = o.size || 24;
    const weight = o.weight || 400;
    const fam = o.family || SANS;
    const style = o.style || "";
    x.font = `${style} ${weight} ${size}px ${fam}`.trim();
    x.fillStyle = o.fill || COL.ink;
    x.textAlign = o.align || "left";
    x.textBaseline = o.baseline || "alphabetic";
    if (o.spacing != null && "letterSpacing" in x) x.letterSpacing = o.spacing;
    x.fillText(String(text), px, py);
    if (o.spacing != null && "letterSpacing" in x) x.letterSpacing = "0px";
  }
  function fitSize(x, text, maxW, start, min, weight, fam, style) {
    let s = start;
    const pre = style ? style + " " : "";
    x.font = `${pre} ${weight} ${s}px ${fam}`.trim();
    while (x.measureText(String(text)).width > maxW && s > min) {
      s -= 2;
      x.font = `${pre} ${weight} ${s}px ${fam}`.trim();
    }
    return s;
  }
  function drawBars(x, px, py, scale) {
    const bars = [
      [0, 30, COL.ink], [12, 42, COL.slate], [24, 56, COL.teal], [36, 38, COL.terra], [48, 20, COL.gold],
    ];
    bars.forEach(([dx, h, col]) => {
      x.fillStyle = col;
      rr(x, px + dx * scale, py + (60 - h) * scale, 9 * scale, h * scale, 2 * scale);
      x.fill();
    });
  }
  function drawFrame(x) {
    x.strokeStyle = COL.gold; x.lineWidth = 3;
    rr(x, 58, 58, W - 116, H - 116, 10); x.stroke();
    x.strokeStyle = COL.ink; x.lineWidth = 1;
    rr(x, 76, 76, W - 152, H - 152, 6); x.stroke();
    /* бұрыштық белгілер */
    x.fillStyle = COL.gold;
    [[58, 58], [W - 58, 58], [58, H - 58], [W - 58, H - 58]].forEach(([px, py]) => {
      x.beginPath(); x.arc(px, py, 6, 0, Math.PI * 2); x.fill();
    });
  }
  function roundRectPath(x, px, py, w, h, r) { rr(x, px, py, w, h, r); }

  /* ---------- Сертификат ---------- */
  R.buildCertificate = async function (snap) {
    await readyFonts();
    const { c, x } = makeCanvas();
    drawFrame(x);

    /* жоғарғы бренд жолағы */
    drawBars(x, 112, 108, 0.72);
    T(x, "САНДЫҚ ЕСЕПТЕУ ӘДІСТЕРІ", 164, 134, { size: 19, weight: 700, fill: COL.ink, spacing: "2.4px" });
    T(x, "ОҚУ ҚҰРАЛЫ · 4-НҰСҚА", 164, 160, { size: 14, weight: 400, fill: COL.muted, spacing: "2px" });
    T(x, snap.serial, W - 112, 132, { size: 17, family: SERIF, fill: COL.muted, align: "right" });
    T(x, fmtDate(snap.date), W - 112, 158, { size: 14, fill: COL.muted, align: "right" });

    /* тақырып */
    T(x, "ОҚУ ЖЕТІСТІКТЕРІ ТУРАЛЫ", W / 2, 262, { size: 19, weight: 700, fill: COL.goldD, align: "center", spacing: "5px" });
    T(x, "СЕРТИФИКАТ", W / 2, 362, { size: 100, weight: 700, family: SERIF, fill: COL.ink, align: "center", spacing: "4px" });
    T(x, "Сандық есептеу әдістері оқу құралы бойынша", W / 2, 414, { size: 24, fill: COL.muted, align: "center", family: SERIF, style: "italic" });
    x.strokeStyle = COL.gold; x.lineWidth = 2;
    x.beginPath(); x.moveTo(W / 2 - 90, 444); x.lineTo(W / 2 + 90, 444); x.stroke();

    /* иеленуші */
    T(x, "Осы сертификат", W / 2, 514, { size: 23, fill: COL.muted, align: "center", family: SERIF, style: "italic" });
    const name = snap.name || "Оқырман";
    const nameSize = fitSize(x, name, 980, 60, 30, 700, SERIF);
    T(x, name, W / 2, 590, { size: nameSize, weight: 700, family: SERIF, fill: COL.ink, align: "center" });
    x.strokeStyle = COL.hair; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(220, 620); x.lineTo(W - 220, 620); x.stroke();
    T(x, "оқу бағдарламасы бойынша жүйелі жұмыс жасап, келесі нәтижелерге қол жеткізгені үшін", W / 2, 666, { size: 21, fill: COL.ink2, align: "center", family: SERIF });
    T(x, "марапатталады", W / 2, 700, { size: 21, fill: COL.ink2, align: "center", family: SERIF, style: "italic" });

    /* көрсеткіштер */
    const stats = [
      { v: snap.pct + "%", k: "Жалпы оқу прогресі" },
      { v: snap.sec + " / " + snap.totalSec, k: "Оқылған параграфтар" },
      { v: snap.q + " / " + snap.qtotal, k: "Дұрыс тест жауаптары" },
      { v: snap.pr + " / " + snap.totalProb, k: "Қолданбалы есептер" },
    ];
    const bx = 112, bw = 244, gap = 13, by = 752, bh = 150;
    stats.forEach((s, i) => {
      const px = bx + i * (bw + gap);
      x.fillStyle = COL.soft; rr(x, px, by, bw, bh, 14); x.fill();
      x.strokeStyle = COL.hair; x.lineWidth = 1.5; rr(x, px, by, bw, bh, 14); x.stroke();
      x.fillStyle = [COL.terra, COL.teal, COL.slate, COL.goldD][i];
      rr(x, px + 22, by + 20, 34, 4, 2); x.fill();
      T(x, s.v, px + 22, by + 84, { size: 40, weight: 700, family: SERIF, fill: COL.ink });
      T(x, s.k, px + 22, by + 120, { size: 15, fill: COL.muted });
    });

    /* тараулар бойынша оқу */
    T(x, "Тараулар бойынша оқу", W / 2, 972, { size: 19, weight: 700, fill: COL.goldD, align: "center", spacing: "1.6px" });
    const chs = snap.chapters || [];
    const colX = [112, 640], colW = 488, rowH = 54, y0 = 1002;
    chs.forEach((ch, i) => {
      const col = i < 3 ? 0 : 1;
      const row = i % 3;
      const px = colX[col], py = y0 + row * rowH;
      T(x, ch.num + "-тарау", px, py + 17, { size: 17, weight: 700, fill: COL.ink });
      T(x, ch.read + "/" + ch.total + " § · " + ch.pct + "%", px + colW, py + 17, { size: 15, fill: COL.muted, align: "right" });
      x.fillStyle = "#EAE4D8"; rr(x, px, py + 27, colW, 9, 4.5); x.fill();
      x.fillStyle = [COL.terra, COL.teal, COL.goldD, COL.slate, COL.ink, COL.teal][i % 6];
      if (ch.pct > 0) { rr(x, px, py + 27, Math.max(9, colW * ch.pct / 100), 9, 4.5); x.fill(); }
    });

    /* қорытынды сөз */
    x.strokeStyle = COL.hair; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(W / 2 - 250, 1250); x.lineTo(W / 2 + 250, 1250); x.stroke();
    T(x, "Осы сертификат оқу прогресінің ағымдағы деңгейін растайды және", W / 2, 1296, { size: 20, fill: COL.ink2, align: "center", family: SERIF });
    T(x, "оқу құралын толық меңгеруге бағыттайды.", W / 2, 1328, { size: 20, fill: COL.ink2, align: "center", family: SERIF });

    /* төменгі жолақ */
    x.strokeStyle = COL.hair; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(112, 1560); x.lineTo(W - 112, 1560); x.stroke();
    drawBars(x, 112, 1584, 0.5);
    T(x, "Сандық есептеу әдістері", 152, 1610, { size: 19, weight: 700, family: SERIF, fill: COL.ink });
    T(x, "Оқу құралы · 4-нұсқа · 2026", 152, 1634, { size: 14, fill: COL.muted });
    T(x, "eduai-okmpu.github.io/adisteme", W - 112, 1610, { size: 16, weight: 700, fill: COL.goldD, align: "right" });
    T(x, "Толық интерактивті веб-нұсқа", W - 112, 1634, { size: 14, fill: COL.muted, align: "right" });
    return c;
  };

  /* ---------- Нәтиже есебі ---------- */
  R.buildReport = async function (snap) {
    await readyFonts();
    const { c, x } = makeCanvas();
    drawFrame(x);

    drawBars(x, 112, 106, 0.66);
    T(x, "САНДЫҚ ЕСЕПТЕУ ӘДІСТЕРІ", 160, 130, { size: 17, weight: 700, fill: COL.ink, spacing: "2.2px" });
    T(x, "ОҚУ ҚҰРАЛЫ · 4-НҰСҚА", 160, 154, { size: 13, fill: COL.muted, spacing: "2px" });
    T(x, snap.serial, W - 112, 128, { size: 16, family: SERIF, fill: COL.muted, align: "right" });
    T(x, fmtDate(snap.date), W - 112, 152, { size: 13, fill: COL.muted, align: "right" });

    T(x, "Оқу нәтижелері туралы есеп", 112, 232, { size: 50, weight: 700, family: SERIF, fill: COL.ink });
    x.strokeStyle = COL.gold; x.lineWidth = 2;
    x.beginPath(); x.moveTo(112, 256); x.lineTo(252, 256); x.stroke();

    const info = [];
    if (snap.account) info.push(["Оқушы", snap.name], ["Аккаунт", snap.account.email]);
    else info.push(["Оқушы", snap.name], ["Аккаунт", "қонақ режимі (тіркелмеген)"]);
    info.forEach((row, i) => {
      const px = 112 + i * 520;
      T(x, row[0].toUpperCase(), px, 298, { size: 12, weight: 700, fill: COL.goldD, spacing: "1.6px" });
      const sz = fitSize(x, row[1], 480, 22, 14, 700, SERIF);
      T(x, row[1], px, 328, { size: sz, weight: 700, family: SERIF, fill: COL.ink });
    });

    /* жиынтық көрсеткіштер */
    const stats = [
      { v: snap.pct + "%", k: "Жалпы оқу прогресі" },
      { v: snap.sec + " / " + snap.totalSec, k: "Оқылған параграфтар" },
      { v: snap.q + " / " + snap.qtotal, k: "Дұрыс тест жауаптары" },
      { v: snap.pr + " / " + snap.totalProb, k: "Қолданбалы есептер" },
    ];
    const bx = 112, bw = 244, gap = 13, by = 362, bh = 126;
    stats.forEach((s, i) => {
      const px = bx + i * (bw + gap);
      x.fillStyle = COL.soft; rr(x, px, by, bw, bh, 12); x.fill();
      x.strokeStyle = COL.hair; x.lineWidth = 1.4; rr(x, px, by, bw, bh, 12); x.stroke();
      T(x, s.v, px + 20, by + 66, { size: 36, weight: 700, family: SERIF, fill: COL.ink });
      T(x, s.k, px + 20, by + 98, { size: 14, fill: COL.muted });
    });

    /* 1-кесте: тараулар */
    function table(title, cols, rows, yTop) {
      T(x, title, 112, yTop, { size: 20, weight: 700, fill: COL.ink });
      const hy = yTop + 14, hh = 38, rowH = 46;
      x.fillStyle = COL.ink; rr(x, 112, hy, W - 224, hh, 8); x.fill();
      let cx = 112;
      cols.forEach((col) => {
        T(x, col.label, cx + (col.align === "right" ? col.w - 16 : 16), hy + 25, { size: 13, weight: 700, fill: "#F6F2E9", align: col.align === "right" ? "right" : "left", spacing: "0.6px" });
        cx += col.w;
      });
      rows.forEach((r, i) => {
        const py = hy + hh + i * rowH;
        if (i % 2 === 0) { x.fillStyle = "#F6F2E9"; x.fillRect(112, py, W - 224, rowH); }
        let px = 112;
        cols.forEach((col, j) => {
          const val = String(r[j]);
          const align = col.align === "right" ? "right" : "left";
          const tx = px + (align === "right" ? col.w - 16 : 16);
          const sz = j === 0 ? fitSize(x, val, col.w - 32, 18, 13, 700, SANS) : fitSize(x, val, col.w - 32, 17, 12, 400, SANS);
          T(x, val, tx, py + 29, { size: sz, weight: j === 0 ? 700 : 400, fill: j === 0 ? COL.ink : COL.ink2, align });
          px += col.w;
        });
        x.strokeStyle = "#EAE4D8"; x.lineWidth = 1;
        x.beginPath(); x.moveTo(112, py + rowH); x.lineTo(W - 112, py + rowH); x.stroke();
      });
      return hy + hh + rows.length * rowH;
    }
    const chRows = (snap.chapters || []).map((ch) => [ch.num + "-тарау. " + ch.title, ch.read + " / " + ch.total + " §", ch.pct + "%"]);
    let yEnd = table("Тараулар бойынша оқу", [
      { label: "ТАРАУ", w: 620 }, { label: "ОҚЫЛҒАН ПАРАГРАФТАР", w: 220, align: "right" }, { label: "ПРОГРЕСС", w: 176, align: "right" },
    ], chRows, 540);

    const qRows = (snap.quiz || []).map((q) => [q.title, q.done ? q.ok + " / " + q.total : "—", q.done ? q.pct + "%" : "орындалмаған"]);
    yEnd = table("Тесттер нәтижесі", [
      { label: "ТЕСТ БЛОГЫ", w: 620 }, { label: "ДҰРЫС ЖАУАП", w: 220, align: "right" }, { label: "НӘТИЖЕ", w: 176, align: "right" },
    ], qRows, yEnd + 42);

    T(x, "Есеп оқу прогресі деректері бойынша автоматты түрде құрылды.", 112, yEnd + 46, { size: 15, fill: COL.muted, family: SERIF, style: "italic" });
    T(x, "Жалпы прогресс: оқылған параграфтар (60%), тест жауаптары (25%) және қолданбалы есептер (15%) бойынша есептеледі.", 112, yEnd + 70, { size: 14, fill: COL.muted });

    /* төменгі жолақ */
    x.strokeStyle = COL.hair; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(112, 1600); x.lineTo(W - 112, 1600); x.stroke();
    drawBars(x, 112, 1622, 0.46);
    T(x, "Сандық есептеу әдістері · 4-нұсқа", 148, 1648, { size: 17, weight: 700, family: SERIF, fill: COL.ink });
    T(x, "eduai-okmpu.github.io/adisteme", W - 112, 1648, { size: 15, weight: 700, fill: COL.goldD, align: "right" });
    return c;
  };

  /* ---------- PDF (JPEG → PDF 1.4, бет A4) ---------- */
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function strBytes(s) {
    if (window.TextEncoder) return new TextEncoder().encode(s);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
    return out;
  }
  function concatBytes(chunks) {
    let n = 0;
    chunks.forEach((c) => { n += c.length; });
    const out = new Uint8Array(n);
    let o = 0;
    chunks.forEach((c) => { out.set(c, o); o += c.length; });
    return out;
  }
  R.pdfBytes = function (canvas, quality) {
    const jpeg = b64ToBytes(canvas.toDataURL("image/jpeg", quality || 0.92).split(",")[1]);
    const pw = 595.28, ph = 841.89;
    const content = strBytes(`q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q\n`);
    const chunks = [];
    let offset = 0;
    const push = (part) => {
      const b = typeof part === "string" ? strBytes(part) : part;
      chunks.push(b); offset += b.length;
    };
    push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    const off = [];
    off[1] = offset; push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    off[2] = offset; push("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    off[3] = offset; push(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>\nendobj\n`);
    off[4] = offset; push(`4 0 obj\n<< /Length ${content.length} >>\nstream\n`); push(content); push("endstream\nendobj\n");
    off[5] = offset; push(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); push(jpeg); push("\nendstream\nendobj\n");
    const xref = offset;
    let x = "xref\n0 6\n0000000000 65535 f \n";
    for (let i = 1; i <= 5; i++) x += String(off[i]).padStart(10, "0") + " 00000 n \n";
    x += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    push(x);
    return concatBytes(chunks);
  };
  R.downloadPdf = function (canvas, filename) {
    const bytes = R.pdfBytes(canvas);
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "natiizhe.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  /* ---------- басып шығару ---------- */
  let printArea = null;
  R.printCanvas = function (canvas, title) {
    if (!printArea) {
      printArea = document.createElement("div");
      printArea.id = "print-area";
      printArea.setAttribute("aria-hidden", "true");
      document.body.appendChild(printArea);
    }
    printArea.innerHTML = `<img alt="${U.esc(title || "")}" src="${canvas.toDataURL("image/png")}">`;
    document.documentElement.classList.add("printing-doc");
    const done = () => {
      document.documentElement.classList.remove("printing-doc");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => { try { window.print(); } catch (e) { /* ignore */ } }, 80);
  };

  /* ======================================================================
     «Сертификат және нәтиже PDF» беті
     ====================================================================== */
  R.pageHtml = function () {
    return `<div class="page tool-page cert-page" style="--accent:var(--teal)">
      <header class="page-head">
        <p class="kicker">Марапат және есеп</p>
        <h1 class="page-title">Сертификат және нәтиже PDF</h1>
        <p class="page-sub">Оқу прогресіңіз бойынша сертификат пен толық нәтиже есебін дайындаңыз: экранда қараңыз, PDF болып жүктеңіз немесе басып шығарыңыз. Нәтиже кодын мұғалімге жіберіп, сынып журналына қосылуға болады.</p>
        <div class="rule-gold"></div>
      </header>
      <div id="cert-app" class="cert-app no-type">
        <div class="cert-panel">
          <label class="cert-field" for="cert-name"><span>Сертификаттағы аты-жөні</span>
            <input id="cert-name" type="text" maxlength="60" placeholder="Мысалы, Айгүл Серікқызы" autocomplete="name">
          </label>
          <button id="cert-make" class="btn primary" type="button">Сертификатты жасау</button>
        </div>
        <div id="cert-msg" class="cert-msg" role="status" aria-live="polite" hidden></div>
        <div class="cert-view-tabs" id="cert-view-tabs" hidden>
          <button type="button" class="cert-vtab on" data-cert-view="cert" aria-pressed="true">Сертификат</button>
          <button type="button" class="cert-vtab" data-cert-view="report" aria-pressed="false">Нәтиже есебі</button>
        </div>
        <div class="cert-actions" id="cert-actions" hidden>
          <button id="cert-pdf" class="btn primary" type="button">Сертификат PDF жүктеу</button>
          <button id="cert-report" class="btn" type="button">Нәтиже есебі PDF</button>
          <button id="cert-print" class="btn" type="button">Басып шығару</button>
          <button id="cert-codeshow" class="btn ghost" type="button">Нәтиже кодын алу</button>
        </div>
        <div id="cert-preview" class="cert-preview" aria-live="polite"></div>
        <div class="cert-tool-grid">
          <section class="cert-tool-card" id="cert-code-card" hidden>
            <h2>Мұғалімге нәтиже коды</h2>
            <p>Бұл қысқа кодта атыңыз, оқу прогресіңіз, тест және есеп нәтижелеріңіз бар. Оны мұғалімге жіберіңіз — ол «Мұғалім панелінде» кодты қойып, сізді сынып журналына қосады.</p>
            <textarea id="cert-code-out" class="cert-codearea no-type" readonly rows="3" aria-label="Нәтиже коды" spellcheck="false"></textarea>
            <div class="cert-row"><button id="cert-code-copy" class="btn" type="button">Кодты көшіру</button><span id="cert-code-msg" class="cert-inline-msg"></span></div>
          </section>
          <section class="cert-tool-card">
            <h2>Мұғалімнің сынып журналы</h2>
            <p>Мұғалім берген сынып кодын енгізіңіз (мысалы, <code>K7M2QX</code>). Нәтижеңіз осы құрылғыда ашылған «Мұғалім панелінің» журналына автоматты түрде жазылады.</p>
            <div class="cert-row">
              <input id="cert-class-code" class="cert-code-input" type="text" maxlength="8" placeholder="K7M2QX" autocomplete="off" spellcheck="false" aria-label="Сынып коды">
              <button id="cert-class-join" class="btn" type="button">Қосылу</button>
            </div>
            <div id="cert-class-msg" class="cert-msg" role="status" aria-live="polite" hidden></div>
          </section>
        </div>
        <p class="cert-note">Сертификат пен есеп браузерде салынып, PDF файл ретінде тікелей құрылғыңызға жүктеледі (серверге ештеңе жіберілмейді). Сертификат оқу прогресі 0%-дан жоғары болғанда қолжетімді.</p>
      </div>
    </div>`;
  };

  R.mount = function (view) {
    const app = U.qs("#cert-app", view);
    if (!app) return;
    const nameInp = U.qs("#cert-name", app);
    const makeBtn = U.qs("#cert-make", app);
    const msgBox = U.qs("#cert-msg", app);
    const tabsBox = U.qs("#cert-view-tabs", app);
    const actions = U.qs("#cert-actions", app);
    const preview = U.qs("#cert-preview", app);
    const codeCard = U.qs("#cert-code-card", app);
    const codeOut = U.qs("#cert-code-out", app);
    const codeMsg = U.qs("#cert-code-msg", app);
    const classInp = U.qs("#cert-class-code", app);
    const classBtn = U.qs("#cert-class-join", app);
    const classMsg = U.qs("#cert-class-msg", app);

    let seq = 0;
    let cur = null;        // { cert, report, snap, name }
    let viewMode = "cert";

    const acct = window.Account && Account.current ? Account.current() : null;
    const NAME_KEY = "sea_v4_cert_name";
    let initial = "";
    try { initial = localStorage.getItem(NAME_KEY) || ""; } catch (e) { /* ignore */ }
    nameInp.value = initial || (acct ? acct.name : "");
    try {
      if (classInp) classInp.value = localStorage.getItem(U.userKey("sea_v4_class")) || "";
    } catch (e) { /* ignore */ }

    function setMsg(box, text, ok) {
      if (!box) return;
      if (!text) { box.hidden = true; box.textContent = ""; return; }
      box.hidden = false;
      box.className = (box === classMsg ? "cert-msg" : "cert-msg") + (ok ? " ok" : " err");
      box.textContent = text;
    }

    function showLocked(html) {
      cur = null;
      tabsBox.hidden = true; actions.hidden = true;
      codeCard.hidden = true;
      preview.innerHTML = `<div class="cert-locked"><div class="cert-locked-ico" aria-hidden="true">▤</div>${html}</div>`;
    }

    function paintCanvas() {
      if (!cur) return;
      const box = U.qs(".cert-canvas-box", preview) || preview;
      box.innerHTML = "";
      const c = cur[viewMode];
      c.className = "cert-canvas";
      box.appendChild(c);
      U.qsa(".cert-vtab", tabsBox).forEach((b) => {
        const on = b.dataset.certView === viewMode;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }

    function studentKey(name) {
      return acct ? acct.id : "g:" + String(name || "").toLowerCase();
    }

    function syncJoinedClass(snap) {
      const code = (classInp && classInp.value || "").trim().toUpperCase();
      if (!code || !window.Teacher) return;
      let saved = "";
      try { saved = localStorage.getItem(U.userKey("sea_v4_class")) || ""; } catch (e) { /* ignore */ }
      if (saved !== code) return; // автоматты жаңарту тек бұрын қосылған сыныпқа
      const res = Teacher.joinClass(code, snap, studentKey(snap.name));
      if (res.ok) setMsg(classMsg, `${res.updated ? "Журналдағы нәтижеңіз жаңартылды" : "Сынып журналына қосылдыңыз"} («${res.cls.name}»).`, true);
    }

    async function generate(auto) {
      const p = window.Progress && Progress.parts ? Progress.parts() : { pct: 0 };
      const name = String(nameInp.value || "").trim().replace(/\s+/g, " ");
      if (p.pct <= 0) {
        if (msgBox) msgBox.hidden = true;
        showLocked(`<h3>Сертификат әзірге қолжетімсіз</h3>
          <p>Оқу прогресіңіз әзірге <b>0%</b>. Кемінде бір параграфты оқып шығыңыз немесе бір тест сұрағына жауап беріңіз — содан кейін сертификат пен нәтиже есебін осында дайындауға болады.</p>
          <p><a class="btn" href="#/preface">Оқуды бастау</a> <a class="btn ghost" href="#/quiz">Тестке өту</a></p>`);
        return;
      }
      if (name.length < 2) {
        cur = null; tabsBox.hidden = true; actions.hidden = true; codeCard.hidden = true;
        preview.innerHTML = `<div class="cert-locked"><div class="cert-locked-ico" aria-hidden="true">✎</div>
          <h3>Аты-жөніңізді енгізіңіз</h3><p>Сертификатқа жазылатын аты-жөніңізді жоғарыдағы өріске жазып, «Сертификатты жасау» түймесін басыңыз.</p></div>`;
        setMsg(msgBox, "Сертификатқа аты-жөніңізді жазыңыз (кемінде 2 таңба).", false);
        return;
      }
      try { localStorage.setItem(NAME_KEY, name); } catch (e) { /* ignore */ }
      setMsg(msgBox, "", true);
      const my = ++seq;
      preview.innerHTML = `<div class="cert-loading"><span class="cert-spin" aria-hidden="true"></span> Сертификат пен есеп дайындалуда…</div>`;
      tabsBox.hidden = true; actions.hidden = true;
      try {
        const snap = R.snapshot(name);
        const [cert, report] = await Promise.all([R.buildCertificate(snap), R.buildReport(snap)]);
        if (my !== seq) return;
        cur = { cert, report, snap, name };
        preview.innerHTML = `<div class="cert-canvas-box"></div>`;
        tabsBox.hidden = false;
        actions.hidden = false;
        paintCanvas();
        codeOut.value = R.encodeCode(snap);
        codeMsg.textContent = "";
        if (!auto) U.toast("Сертификат дайын");
        syncJoinedClass(snap);
      } catch (err) {
        if (my !== seq) return;
        preview.innerHTML = `<div class="cert-locked"><h3>Қате орын алды</h3><p>${U.esc(err && err.message ? err.message : String(err))}</p></div>`;
      }
    }

    makeBtn.addEventListener("click", () => generate(false));
    nameInp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); generate(false); }
    });
    nameInp.addEventListener("change", () => {
      if (cur && nameInp.value.trim() !== cur.name) generate(false);
    });

    U.qsa(".cert-vtab", tabsBox).forEach((b) => {
      b.addEventListener("click", () => { viewMode = b.dataset.certView; paintCanvas(); });
    });

    U.qs("#cert-pdf", app).addEventListener("click", () => {
      if (!cur) return;
      R.downloadPdf(cur.cert, "sertifikat.pdf");
      U.toast("Сертификат PDF жүктелді");
    });
    U.qs("#cert-report", app).addEventListener("click", () => {
      if (!cur) return;
      R.downloadPdf(cur.report, "natiizhe-esepti.pdf");
      U.toast("Нәтиже есебі PDF жүктелді");
    });
    U.qs("#cert-print", app).addEventListener("click", () => {
      if (!cur) return;
      R.printCanvas(cur[viewMode], viewMode === "cert" ? "Сертификат" : "Нәтиже есебі");
    });
    U.qs("#cert-codeshow", app).addEventListener("click", () => {
      if (!cur) return;
      codeOut.value = R.encodeCode(cur.snap);
      codeCard.hidden = false;
      try { codeCard.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) { /* ignore */ }
    });
    U.qs("#cert-code-copy", app).addEventListener("click", () => {
      const code = codeOut.value || (cur ? R.encodeCode(cur.snap) : "");
      if (!code) return;
      U.copyText(code, "Нәтиже коды көшірілді");
      codeMsg.textContent = "Көшірілді ✓";
    });

    classInp.addEventListener("input", () => { classInp.value = classInp.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
    classBtn.addEventListener("click", () => {
      const code = classInp.value.trim().toUpperCase();
      if (!code) { setMsg(classMsg, "Сынып кодын енгізіңіз.", false); return; }
      const name = String(nameInp.value || "").trim().replace(/\s+/g, " ");
      if (name.length < 2) { setMsg(classMsg, "Алдымен жоғарыдағы өріске аты-жөніңізді жазыңыз.", false); return; }
      if (!window.Teacher) { setMsg(classMsg, "Мұғалім панелі жүктелмеді.", false); return; }
      const snap = (cur && cur.name === name) ? cur.snap : R.snapshot(name);
      const res = Teacher.joinClass(code, snap, studentKey(name));
      if (!res.ok) { setMsg(classMsg, res.error, false); return; }
      try { localStorage.setItem(U.userKey("sea_v4_class"), res.cls.code); } catch (e) { /* ignore */ }
      classInp.value = res.cls.code;
      setMsg(classMsg, `${res.updated ? "Журналдағы нәтижеңіз жаңартылды" : "Сынып журналына қосылдыңыз"} («${res.cls.name}»). Енді оқу барысыңыз журналда көрінеді.`, true);
      setMsg(codeCard.querySelector(".cert-msg"), "", true);
      U.toast("Сынып журналына қосылдыңыз");
    });

    /* алғашқы көрініс: прогресс пен ат болса, бірден жасаймыз */
    if (nameInp.value.trim().length >= 2 && window.Progress && Progress.parts().pct > 0) generate(true);
    else generate(true);
  };

  R.formatDate = fmtDate;
  R.formatShort = fmtShort;
  window.Results = R;
})();
