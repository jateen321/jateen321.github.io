/* =========================================================================
   ClassCam — "Who's in class?"
   A cartoon classroom (SVG) + a face-recognition attendance run + role-based
   views (student / TA / professor / admin). Sample data, made-up names.
   All UI colours come from CSS classes in css/classcam.css (theme-aware).
   ========================================================================= */
(function () {
  "use strict";
  var svgRoot = document.getElementById("cc-svg");
  var D = window.SITE && window.SITE.classcam;
  var PF = window.PF;
  if (!svgRoot || !D || !PF) return;

  var view = document.getElementById("cc-view");
  var takeBtn = document.getElementById("cc-take");
  var resetBtn = document.getElementById("cc-reset");
  var roleSeg = document.getElementById("cc-role");
  var el = PF.el;
  var NS = "http://www.w3.org/2000/svg";
  var TH = D.threshold;
  var takeLabel = takeBtn ? takeBtn.innerHTML : "Take attendance";

  /* ------------------------------------------------------------ model */
  var ME = "Riya";
  var seats = D.seats.map(function (p, i) {
    var kind = !p.name ? "unknown" : p.conf >= TH ? "match" : "low";
    return { p: p, i: i, kind: kind };
  });
  var named = seats.filter(function (s) { return s.p.name; }).map(function (s) { return s.p.name; });
  var enrolled = named.concat(D.absent).slice().sort();
  var unknownCount = seats.filter(function (s) { return s.kind === "unknown"; }).length;

  var state = {
    phase: "idle",        // idle | scanning | done
    role: "student",      // student | ta | prof | admin
    correction: null,     // null | pending | approved | rejected
  };

  function isPresent(name) {
    if (state.phase !== "done") return false;
    if (name === ME && state.correction === "approved") return true;
    for (var i = 0; i < seats.length; i++) if (seats[i].p.name === name) return seats[i].kind === "match";
    return false;
  }
  function presentCount() { return enrolled.filter(isPresent).length; }
  function riyaStats(forceApproved) {
    var held = D.riya.held, att = D.riya.attended;
    if (state.phase === "done") {
      held += 1;
      if (forceApproved || state.correction === "approved") att += 1;
    }
    return { att: att, held: held, pct: Math.round((att / held) * 100) };
  }

  /* ------------------------------------------------------------- svg */
  function s(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) {
      if (k === "text") n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  // Layout (viewBox 600 x 462). Rows are spaced so a two-line label above
  // a face never covers the desk of the row in front of it.
  var VB_H = 462;
  var COLS = [96, 232, 368, 504];
  var ROWS = [188, 312, 436];   // desk top edge of each row
  var SC = 0.9;                 // person/desk scale
  // Face box in person-local coords (origin = desk top centre)
  var FACE = { x: -22, y: -66, w: 44, h: 46 };

  function seatPos(r, c) { return { x: COLS[c], y: ROWS[r] }; }
  function faceBox(seat) {
    var o = seatPos(seat[0], seat[1]);
    return { x: o.x + FACE.x * SC, y: o.y + FACE.y * SC, w: FACE.w * SC, h: FACE.h * SC };
  }

  var overlay, scanG, youTag, pulse, boxes = {};

  function drawRoom() {
    svgRoot.textContent = "";
    var defs = s("defs", null, svgRoot);
    var grad = s("linearGradient", { id: "cc-scan-grad", x1: "0", x2: "1", y1: "0", y2: "0" }, defs);
    s("stop", { offset: "0", class: "cc-scan-stop", "stop-opacity": "0" }, grad);
    s("stop", { offset: "1", class: "cc-scan-stop", "stop-opacity": "0.28" }, grad);

    // room
    svgRoot.setAttribute("viewBox", "0 0 600 " + VB_H);
    s("rect", { x: 0, y: 0, width: 600, height: VB_H, class: "cc-floor" }, svgRoot);
    s("rect", { x: 0, y: 0, width: 600, height: 84, class: "cc-wall" }, svgRoot);
    s("line", { x1: 0, y1: 84, x2: 600, y2: 84, class: "cc-skirting" }, svgRoot);

    // board
    s("rect", { x: 170, y: 12, width: 260, height: 50, rx: 8, class: "cc-board" }, svgRoot);
    s("text", { x: 300, y: 42, "text-anchor": "middle", class: "cc-board-text", text: D.course }, svgRoot);
    s("rect", { x: 186, y: 64, width: 228, height: 4, rx: 2, class: "cc-tray" }, svgRoot);

    // clock
    var clock = s("g", { transform: "translate(62 40)" }, svgRoot);
    s("circle", { r: 15, class: "cc-clock" }, clock);
    s("path", { d: "M0 0V-9M0 0L6 3", class: "cc-clock-hand" }, clock);

    // camera (the ClassCam)
    var cam = s("g", { transform: "translate(524 26)" }, svgRoot);
    s("rect", { x: 22, y: -10, width: 4, height: 10, class: "cc-cam-mount" }, cam);
    s("rect", { x: 0, y: 0, width: 40, height: 22, rx: 6, class: "cc-cam" }, cam);
    s("circle", { cx: 16, cy: 11, r: 7, class: "cc-cam-lens" }, cam);
    s("circle", { cx: 16, cy: 11, r: 3, class: "cc-cam-iris" }, cam);
    s("circle", { cx: 33, cy: 6, r: 2.4, class: "cc-cam-rec" }, cam);

    // desks + people, back row first so nearer rows overlap correctly
    var taken = {};
    seats.forEach(function (st) { taken[st.p.seat.join(",")] = st; });
    for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++) {
      var o = seatPos(r, c);
      var g = s("g", { transform: "translate(" + o.x + " " + o.y + ") scale(" + SC + ")" }, svgRoot);
      var st = taken[r + "," + c];
      if (st) drawPerson(g, st);
      else s("rect", { x: -20, y: -28, width: 40, height: 30, rx: 7, class: "cc-chair" }, g);
      drawDesk(g, !!st, (r * 4 + c) % 3);
      if (st && st.p.occluded) drawBook(g, st.p);
    }

    // "you" marker under Riya's desk (student view)
    var me = seats.filter(function (x) { return x.p.name === ME; })[0];
    if (me) {
      var mp = seatPos(me.p.seat[0], me.p.seat[1]);
      // sits on the front of Riya's own desk, clear of the row behind
      youTag = s("g", { class: "cc-you", transform: "translate(" + mp.x + " " + (mp.y + 11) + ")" }, svgRoot);
      s("rect", { x: -18, y: -9, width: 36, height: 18, rx: 9, class: "cc-you-bg" }, youTag);
      s("text", { x: 0, y: 4, "text-anchor": "middle", class: "cc-you-text", text: "you" }, youTag);
    }

    // overlay for scan + boxes
    overlay = s("g", { class: "cc-overlay" }, svgRoot);
  }

  function drawDesk(g, occupied, variant) {
    s("rect", { x: -54, y: 0, width: 108, height: 22, rx: 5, class: "cc-desk" }, g);
    s("rect", { x: -54, y: 0, width: 108, height: 5, rx: 2.5, class: "cc-desk-top" }, g);
    if (!occupied) return;
    if (variant === 0) {          // laptop
      s("rect", { x: 14, y: 6, width: 26, height: 11, rx: 2, class: "cc-item" }, g);
    } else if (variant === 1) {   // notebook + pen
      s("rect", { x: -40, y: 7, width: 22, height: 10, rx: 1.5, class: "cc-item-soft" }, g);
      s("rect", { x: -14, y: 10, width: 14, height: 2.4, rx: 1.2, class: "cc-item" }, g);
    } else {                      // mug
      s("rect", { x: 26, y: 6, width: 9, height: 11, rx: 2, class: "cc-item-soft" }, g);
    }
  }

  function drawPerson(g, st) {
    var p = st.p, style = p.style;
    s("rect", { x: -26, y: -34, width: 52, height: 36, rx: 9, class: "cc-chair" }, g);
    // long hair falls behind the head and shoulders
    if (style === "long") s("rect", { x: -18, y: -60, width: 36, height: 44, rx: 13, fill: p.hair }, g);
    // shoulders + neck
    s("path", { d: "M-25 2V-12a14 14 0 0 1 14-14h22a14 14 0 0 1 14 14V2Z", class: "cc-shirt cc-shirt--" + (st.i % 4) }, g);
    s("rect", { x: -5, y: -32, width: 10, height: 9, rx: 3, fill: p.skin }, g);
    // head
    s("circle", { cx: 0, cy: -44, r: 15, fill: p.skin }, g);
    drawHair(g, p);
    // a minimal, friendly face: two dots and a small smile
    if (!p.occluded) {
      s("circle", { cx: -5.5, cy: -43, r: 1.7, fill: p.hair }, g);
      s("circle", { cx: 5.5, cy: -43, r: 1.7, fill: p.hair }, g);
      s("path", { d: "M-4 -36.5q4 3 8 0", fill: "none", stroke: p.hair, "stroke-width": 1.6, "stroke-linecap": "round" }, g);
    } else {
      s("circle", { cx: -5.5, cy: -45, r: 1.7, fill: p.hair }, g);
      s("circle", { cx: 5.5, cy: -45, r: 1.7, fill: p.hair }, g);
    }
  }

  function drawHair(g, p) {
    var h = p.hair;
    var cap = "M-15 -45a15 15 0 0 1 30 0q-6 -7 -15 -7t-15 7Z";
    if (p.style === "short") {
      s("path", { d: cap, fill: h }, g);
    } else if (p.style === "long") {
      s("path", { d: "M-15.5 -42a15.5 15.5 0 0 1 31 0q-4 -9 -13 -9q-6 0 -9 4q-4 -2 -9 5Z", fill: h }, g);
    } else if (p.style === "curly") {
      [[-13, -48], [-8, -55], [0, -58], [8, -55], [13, -48], [-4, -52], [4, -52]].forEach(function (q) {
        s("circle", { cx: q[0], cy: q[1], r: 6.2, fill: h }, g);
      });
    } else if (p.style === "bun") {
      s("circle", { cx: 0, cy: -62, r: 7, fill: h }, g);
      s("path", { d: cap, fill: h }, g);
    } else if (p.style === "cap") {
      s("path", { d: "M-15 -45a15 15 0 0 1 30 0Z", class: "cc-hat" }, g);
      s("path", { d: "M-15 -45h26a10 3.5 0 0 1 0 6h-26Z", class: "cc-hat cc-hat--brim" }, g);
      s("rect", { x: -16, y: -45, width: 4, height: 8, rx: 2, fill: h }, g);
    }
  }

  function drawBook(g, p) {
    var b = s("g", { transform: "rotate(-7 0 -30)" }, g);
    s("rect", { x: -17, y: -42, width: 34, height: 26, rx: 2.5, class: "cc-book" }, b);
    s("rect", { x: -1, y: -42, width: 2, height: 26, class: "cc-book-spine" }, b);
    s("rect", { x: -12, y: -37, width: 9, height: 2, rx: 1, class: "cc-book-title" }, b);
    s("circle", { cx: -18, cy: -26, r: 4, fill: p.skin }, b);
    s("circle", { cx: 18, cy: -26, r: 4, fill: p.skin }, b);
  }

  /* ---------------------------------------------------- scan + boxes */
  var timers = [], raf = 0, runId = 0;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function cancelRun() {
    runId++;
    timers.forEach(clearTimeout); timers = [];
    cancelAnimationFrame(raf); raf = 0;
  }

  function tone(st) {
    if (st.kind === "match") return "ok";
    if (st.kind === "unknown") return "bad";
    if (state.correction === "approved") return "ok";
    return "warn";
  }
  function labelLines(st) {
    var c = st.p.conf.toFixed(2);
    if (st.kind === "match") return [st.p.name + " " + c];
    if (st.kind === "unknown") return ["Unknown " + c, "not enrolled"];
    if (state.correction === "approved") return [st.p.name + " ✓", "approved by prof"];
    if (state.correction === "rejected") return ["? " + c, "kept absent"];
    return ["? " + c, "below " + TH.toFixed(2)];
  }

  function makeBox(st, instant) {
    var b = faceBox(st.p.seat);
    var g = s("g", { class: "cc-det cc-tone--" + tone(st) + (instant ? " is-instant" : "") }, overlay);
    var len = Math.ceil(2 * (b.w + b.h)) + 2;
    var rect = s("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 4, class: "cc-box", style: "--len:" + len }, g);
    var lab = s("g", { class: "cc-label" }, g);
    var bg = s("rect", { rx: 5, class: "cc-label-bg" }, lab);
    var tx = s("text", { class: "cc-label-text" }, lab);
    var rec = { st: st, g: g, rect: rect, lab: lab, bg: bg, tx: tx, box: b };
    boxes[st.i] = rec;
    fillLabel(rec);
    if (instant) { g.classList.add("is-drawn"); return rec; }
    // let the starting dash offset paint before transitioning
    g.getBoundingClientRect();
    raf = requestAnimationFrame(function () { raf = requestAnimationFrame(function () { g.classList.add("is-drawn"); }); });
    return rec;
  }

  function fillLabel(rec) {
    var lines = labelLines(rec.st);
    rec.tx.textContent = "";
    lines.forEach(function (t, i) {
      s("tspan", { x: 0, dy: i === 0 ? 0 : "1.15em", class: i ? "cc-label-sub" : "", text: t }, rec.tx);
    });
    layoutLabel(rec, lines);
  }

  // Sizes the label pill and keeps it inside the 600-wide viewBox.
  function layoutLabel(rec, lines) {
    lines = lines || labelLines(rec.st);
    var fs = parseFloat(getComputedStyle(rec.tx).fontSize) || 13;
    var w = 0, bb = null;
    try { bb = rec.tx.getBBox(); } catch (e) { bb = null; }
    if (bb && bb.width > 0) w = bb.width;
    else lines.forEach(function (t, i) { w = Math.max(w, t.length * fs * (i ? 0.52 : 0.62)); });
    var padX = 6, lineH = fs * 1.15;
    var h = lineH * lines.length + 6;
    var b = rec.box;
    var x = b.x + b.w / 2 - (w + padX * 2) / 2;
    x = Math.max(3, Math.min(597 - (w + padX * 2), x));
    var y = b.y - h + 1;
    rec.bg.setAttribute("x", x); rec.bg.setAttribute("y", y);
    rec.bg.setAttribute("width", w + padX * 2); rec.bg.setAttribute("height", h);
    rec.tx.setAttribute("transform", "translate(" + (x + padX) + " " + (y + 3 + fs * 0.86) + ")");
  }

  function relayoutLabels() {
    Object.keys(boxes).forEach(function (k) { layoutLabel(boxes[k]); });
  }

  function refreshRiyaBox() {
    var me = seats.filter(function (x) { return x.p.name === ME; })[0];
    var rec = me && boxes[me.i];
    if (!rec) return;
    rec.g.classList.remove("cc-tone--ok", "cc-tone--warn", "cc-tone--bad");
    rec.g.classList.add("cc-tone--" + tone(me));
    fillLabel(rec);
    if (pulse) { pulse.remove(); pulse = null; }
    if (state.correction === "approved") {
      var b = rec.box;
      pulse = s("rect", { x: b.x - 6, y: b.y - 6, width: b.w + 12, height: b.h + 12, rx: 8, class: "cc-pulse" }, overlay);
    }
  }

  function runScan() {
    if (state.phase !== "idle") return;
    state.phase = "scanning";
    var id = ++runId;
    setTake("scanning");
    svgRoot.classList.add("is-scanning");
    render();

    if (PF.reduced()) {
      seats.forEach(function (st) { makeBox(st, true); });
      finish();
      return;
    }

    scanG = s("g", { class: "cc-scan" }, overlay);
    s("rect", { x: -70, y: 84, width: 70, height: VB_H - 84, class: "cc-scan-band" }, scanG);
    s("rect", { x: -2, y: 84, width: 2, height: VB_H - 84, class: "cc-scan-line" }, scanG);
    var t0 = performance.now(), DUR = 1300;
    function step(t) {
      if (id !== runId) return;
      var k = Math.min(1, (t - t0) / DUR);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      scanG.setAttribute("transform", "translate(" + (e * 670) + " 0)");
      if (k < 1) raf = requestAnimationFrame(step);
      else { scanG.remove(); scanG = null; drawBoxes(id); }
    }
    raf = requestAnimationFrame(step);
  }

  function drawBoxes(id) {
    var order = seats.slice().sort(function (a, b) {
      return a.p.seat[0] - b.p.seat[0] || a.p.seat[1] - b.p.seat[1];
    });
    order.forEach(function (st, n) {
      later(function () { if (id === runId) makeBox(st, false); }, n * 340);
    });
    later(function () { if (id === runId) finish(); }, order.length * 340 + 500);
  }

  function finish() {
    state.phase = "done";
    svgRoot.classList.remove("is-scanning");
    setTake("done");
    render();
  }

  function reset() {
    cancelRun();
    state.phase = "idle";
    state.correction = null;
    boxes = {};
    pulse = null; scanG = null;
    if (overlay) overlay.textContent = "";
    svgRoot.classList.remove("is-scanning");
    setTake("idle");
    render();
  }

  function setTake(phase) {
    if (!takeBtn) return;
    takeBtn.disabled = phase !== "idle";
    if (phase === "idle") takeBtn.innerHTML = takeLabel;
    else takeBtn.textContent = phase === "scanning" ? "Scanning…" : "Attendance taken ✓";
  }

  /* ------------------------------------------------------------ panel */
  var LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true" class="cc-ico"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  function pill(kind, text) { return el("span", { class: "cc-pill cc-pill--" + kind, text: text }); }
  function lockNote(text) {
    var n = el("p", { class: "cc-lock", html: LOCK });
    n.appendChild(el("span", { text: text }));
    return n;
  }
  function who(letter, name, sub) {
    return el("div", { class: "cc-who" }, [
      el("span", { class: "cc-avatar", "aria-hidden": "true", text: letter }),
      el("div", null, [el("div", { class: "cc-who__name", text: name }), el("div", { class: "cc-who__sub", text: sub })]),
    ]);
  }
  function linkBtn(text, role) {
    return el("button", { type: "button", class: "btn btn--ghost btn--sm", text: text, onclick: function () { setRole(role, true); } });
  }
  function insight(label, text) {
    return el("div", { class: "insight cc-insight", "data-focus": "" }, [
      el("div", { class: "insight__label", text: label }),
      el("div", { class: "cc-insight__text", text: text }),
    ]);
  }
  function waiting(text) {
    return el("div", { class: "cc-empty" }, [
      el("div", { class: "cc-empty__icon", "aria-hidden": "true", html: '<svg viewBox="0 0 24 24" class="cc-ico"><rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l1.5-3h5L16 7"/></svg>' }),
      el("p", { text: state.phase === "scanning" ? "Scanning the room… matching faces against enrolled students." : text }),
    ]);
  }

  function studentStatus(name) {
    if (name === ME && state.correction === "pending") return ["warn", "Pending"];
    return isPresent(name) ? ["ok", "Present"] : ["bad", "Absent"];
  }

  function roster() {
    var n = presentCount();
    var head = el("div", { class: "cc-sum" }, [
      el("div", null, [
        el("span", { class: "cc-sum__big", text: n + "/" + enrolled.length }),
        el("span", { class: "cc-sum__label", text: " present today" }),
      ]),
      el("div", { class: "cc-sum__bar", "aria-hidden": "true" }, [el("span", { style: "width:" + (n / enrolled.length * 100) + "%" })]),
    ]);
    var list = el("ul", { class: "cc-roster", "aria-label": "Today's roster" }, enrolled.map(function (name) {
      var stt = studentStatus(name);
      return el("li", { class: name === ME && state.correction === "approved" ? "is-changed" : "" }, [
        el("span", { text: name }), pill(stt[0], stt[1]),
      ]);
    }));
    var frag = [head, list];
    if (unknownCount) frag.push(el("p", { class: "cc-flag" }, [
      pill("bad", unknownCount + " unknown"),
      el("span", { text: " face" + (unknownCount > 1 ? "s" : "") + " ignored: not enrolled in this course." }),
    ]));
    return frag;
  }

  function viewStudent() {
    var st = riyaStats();
    var before = { pct: Math.round(D.riya.attended / D.riya.held * 100) };
    var out = [who("R", "Riya", "Student · " + D.course)];

    out.push(el("div", { class: "cc-stat" }, [
      el("div", { class: "cc-stat__big", text: st.pct + "%" }),
      el("div", { class: "cc-stat__sub", text: st.att + " of " + st.held + " classes attended" }),
    ]));
    out.push(el("div", { class: "cc-meter", "aria-hidden": "true" }, [el("span", { style: "width:" + st.pct + "%" })]));

    var card = el("div", { class: "cc-card", "data-focus": "" });
    var top = el("div", { class: "cc-card__head" }, [el("span", { class: "cc-card__title", text: "Today's class" })]);
    card.appendChild(top);
    var body;
    if (state.phase === "idle") {
      top.appendChild(pill("idle", "Not recorded yet"));
      body = "Nothing is recorded until the professor takes attendance. Press “Take attendance” to run the camera.";
    } else if (state.phase === "scanning") {
      top.appendChild(pill("idle", "Scanning…"));
      body = "The camera is matching faces against enrolled students.";
    } else if (!state.correction) {
      top.appendChild(pill("bad", "Absent"));
      body = "Your best camera match was " + seatOf(ME).p.conf.toFixed(2) + ", below the " + TH.toFixed(2) + " threshold. A book was covering your face.";
    } else if (state.correction === "pending") {
      top.appendChild(pill("warn", "Correction pending"));
      body = "Sent to your professor. Only they can approve it.";
    } else if (state.correction === "approved") {
      top.appendChild(pill("ok", "Present · corrected"));
      body = "Your professor approved the correction.";
    } else {
      top.appendChild(pill("bad", "Absent"));
      body = "Your professor reviewed the correction and kept you absent.";
    }
    card.appendChild(el("p", { class: "cc-card__body", text: body }));
    if (state.phase === "done" && !state.correction) {
      card.appendChild(el("div", { class: "cc-actions" }, [
        el("button", { type: "button", class: "btn btn--hot btn--sm", text: "That's wrong, I was here", onclick: function () {
          state.correction = "pending"; render(true);
        } }),
      ]));
    } else if (state.correction === "pending") {
      card.appendChild(el("div", { class: "cc-actions" }, [linkBtn("Review it as Professor →", "prof")]));
    }
    out.push(card);

    if (state.correction === "approved") {
      out.push(insight("Attendance recalculated", "Riya " + riyaStatsNoApproval().pct + "% → " + st.pct + "%"));
    } else if (state.phase === "idle") {
      out.push(el("p", { class: "cc-note", text: "Before today: " + D.riya.attended + " of " + D.riya.held + " classes (" + before.pct + "%)." }));
    }
    return out;
  }
  function riyaStatsNoApproval() {
    var held = D.riya.held + (state.phase === "done" ? 1 : 0);
    return { pct: Math.round(D.riya.attended / held * 100) };
  }
  function seatOf(name) { return seats.filter(function (x) { return x.p.name === name; })[0]; }

  function viewTA() {
    var out = [who("T", "Teaching assistant", D.course + " · view roster")];
    if (state.phase !== "done") {
      out.push(waiting("No roster for today yet. Take attendance to see who's here."));
    } else {
      out = out.concat(roster());
      var pending = state.correction === "pending" ? 1 : 0;
      out.push(el("div", { class: "cc-card cc-card--row" }, [
        el("span", { class: "cc-card__title", text: "Pending corrections" }),
        pill(pending ? "warn" : "idle", String(pending)),
      ]));
    }
    out.push(lockNote("TAs can see the roster, but only the professor can approve or reject corrections."));
    return out;
  }

  function viewProf() {
    var out = [who("P", "Professor", D.course + " · owns attendance")];
    if (state.phase !== "done") {
      out.push(waiting("No attendance for today yet. Take attendance to start."));
      return out;
    }
    out = out.concat(roster());
    var me = seatOf(ME);
    var card = el("div", { class: "cc-card cc-card--req", "data-focus": "" });
    if (state.correction === "pending") {
      card.appendChild(el("div", { class: "cc-card__head" }, [
        el("span", { class: "cc-card__title", text: "Correction request" }), pill("warn", "Pending"),
      ]));
      card.appendChild(el("p", { class: "cc-card__body" }, [
        el("b", { text: "Riya: " }), el("span", { text: "“That's wrong, I was here.”" }),
      ]));
      card.appendChild(el("p", { class: "cc-card__meta", text: "Camera match " + me.p.conf.toFixed(2) + " (threshold " + TH.toFixed(2) + ") · face partly covered" }));
      card.appendChild(el("div", { class: "cc-actions" }, [
        el("button", { type: "button", class: "btn btn--hot btn--sm", text: "Approve", onclick: function () { decide("approved"); } }),
        el("button", { type: "button", class: "btn btn--ghost btn--sm", text: "Reject", onclick: function () { decide("rejected"); } }),
      ]));
    } else if (state.correction === "approved" || state.correction === "rejected") {
      var ok = state.correction === "approved";
      card.appendChild(el("div", { class: "cc-card__head" }, [
        el("span", { class: "cc-card__title", text: "Riya's correction" }), pill(ok ? "ok" : "bad", ok ? "Approved" : "Rejected"),
      ]));
      card.appendChild(el("p", { class: "cc-card__body", text: ok ? "Riya is now present for today. Her attendance and the class count were recalculated." : "Riya stays absent for today." }));
    } else {
      card.appendChild(el("div", { class: "cc-card__head" }, [
        el("span", { class: "cc-card__title", text: "Corrections" }), pill("idle", "None yet"),
      ]));
      card.appendChild(el("p", { class: "cc-card__body", text: "Riya was marked absent (match " + me.p.conf.toFixed(2) + "), but she hasn't disputed it yet." }));
      card.appendChild(el("div", { class: "cc-actions" }, [linkBtn("Dispute it as Riya →", "student")]));
    }
    out.push(card);
    if (state.correction === "approved") {
      out.push(insight("Attendance recalculated", "Riya " + riyaStatsNoApproval().pct + "% → " + riyaStats().pct + "% · class " + (presentCount() - 1) + " → " + presentCount() + " present"));
    }
    return out;
  }

  function viewAdmin() {
    var profs = 1, tas = 2;
    var out = [who("A", "Admin", "Manages courses and people")];
    out.push(el("ul", { class: "cc-admin", "aria-label": "Course administration" }, [
      el("li", null, [
        el("div", null, [el("div", { class: "cc-admin__name", text: D.course }),
          el("div", { class: "cc-admin__sub", text: profs + " professor · " + tas + " TAs · " + enrolled.length + " students" })]),
        el("span", { class: "cc-chip", text: "Active" }),
      ]),
      el("li", null, [
        el("div", null, [el("div", { class: "cc-admin__name", text: "Roles & enrolments" }),
          el("div", { class: "cc-admin__sub", text: "Assign professors and TAs per course" })]),
        el("span", { class: "cc-chip", text: "Edit" }),
      ]),
      el("li", null, [
        el("div", null, [el("div", { class: "cc-admin__name", text: "Face match threshold" }),
          el("div", { class: "cc-admin__sub", text: "Below this, a face is not counted" })]),
        el("span", { class: "cc-chip cc-chip--mono", text: TH.toFixed(2) }),
      ]),
    ]));
    out.push(lockNote("Admins can't mark or change attendance. Edits go through the course professor."));
    out.push(insight("Subject-scoped roles", "Permissions attach to a course, not a person: CS201's professor can approve CS201 corrections, and nothing else."));
    return out;
  }

  function decide(result) {
    state.correction = result;
    refreshRiyaBox();
    render(true);
  }

  function render(focus) {
    if (!view) return;
    var nodes = state.role === "student" ? viewStudent()
      : state.role === "ta" ? viewTA()
      : state.role === "prof" ? viewProf() : viewAdmin();
    view.textContent = "";
    view.setAttribute("data-role", state.role);
    nodes.forEach(function (n) { view.appendChild(n); });
    if (youTag) youTag.classList.toggle("is-on", state.role === "student");
    if (focus) {
      var f = view.querySelector(".cc-insight") || view.querySelector("[data-focus]");
      if (f) { f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
    }
  }

  /* ------------------------------------------------------------ roles */
  var roleBtns = roleSeg ? Array.prototype.slice.call(roleSeg.querySelectorAll("button[data-r]")) : [];
  function setRole(r, focusBtn) {
    state.role = r;
    roleBtns.forEach(function (b) {
      var on = b.getAttribute("data-r") === r;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focusBtn) b.focus({ preventScroll: true });
    });
    render();
  }
  roleBtns.forEach(function (b, i) {
    b.addEventListener("click", function () { setRole(b.getAttribute("data-r")); });
    b.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var nb = roleBtns[(i + d + roleBtns.length) % roleBtns.length];
      setRole(nb.getAttribute("data-r"), true);
    });
  });

  /* ------------------------------------------------------------- init */
  drawRoom();
  var initial = roleBtns.filter(function (b) { return b.getAttribute("aria-checked") === "true"; })[0];
  setRole(initial ? initial.getAttribute("data-r") : "student");
  setTake("idle");
  if (takeBtn) takeBtn.addEventListener("click", runScan);
  if (resetBtn) resetBtn.addEventListener("click", reset);

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayoutLabels);
  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(relayoutLabels, 150);
  });
})();
