/* =========================================================================
   risk-demo.js: "Risk assessment in one click" (Tecnod8.AI).
   Pick a work step -> staged pipeline status -> hazards appear one by one
   with a citation chip, controls and a deterministic L x S score.
   Export downloads a real CSV of the current result.
   ========================================================================= */
(function () {
  "use strict";
  var S = window.SITE, PF = window.PF;
  var stepsBox = document.getElementById("risk-steps");
  var statusEl = document.getElementById("risk-status");
  var table = document.getElementById("risk-table");
  var exportBtn = document.getElementById("risk-export");
  if (!S || !PF || !S.risk || !stepsBox || !statusEl || !table || !exportBtn) return;

  var el = PF.el;
  var DATA = S.risk;
  var FILE = "risk-assessment-sample.csv";

  /* ------------------------------------------------------ pure helpers */
  function band(score) {
    if (score >= 15) return { key: "high", label: "High" };
    if (score >= 7) return { key: "med", label: "Medium" };
    return { key: "low", label: "Low" };
  }

  function csvCell(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }

  function buildCSV(step) {
    var rows = [["Step", "Hazard", "Controls", "L", "S", "Risk", "Residual L", "Residual S", "Residual risk", "Source"]];
    step.hazards.forEach(function (h) {
      rows.push([step.step, h.hazard, h.controls.join("; "), h.L, h.S, h.L * h.S, h.rL, h.rS, h.rL * h.rS, h.cite]);
    });
    return "﻿" + rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
  }

  function topHazard(step) {
    var best = null;
    step.hazards.forEach(function (h) { if (!best || h.L * h.S > best.L * best.S) best = h; });
    return best;
  }

  /* ------------------------------------------------------- step picker */
  var current = -1;   // index of the selected step
  var ready = false;  // the run for `current` has finished
  var runId = 0;
  var timers = [];

  var radios = DATA.map(function (s, i) {
    var b = el("button", {
      type: "button", class: "risk__step", role: "radio",
      "aria-checked": "false", tabindex: i === 0 ? "0" : "-1",
    }, [
      el("span", { class: "risk__step-num", text: "0" + (i + 1), "aria-hidden": "true" }),
      el("span", { class: "risk__step-text", text: s.step }),
      el("span", { class: "risk__step-meta", text: s.hazards.length + " hazards", "aria-hidden": "true" }),
    ]);
    b.addEventListener("click", function () { select(i, false); });
    b.addEventListener("keydown", function (e) {
      var k = e.key, n = DATA.length, to = -1;
      if (k === "ArrowRight" || k === "ArrowDown") to = (i + 1) % n;
      else if (k === "ArrowLeft" || k === "ArrowUp") to = (i - 1 + n) % n;
      else if (k === "Home") to = 0;
      else if (k === "End") to = n - 1;
      if (to < 0) return;
      e.preventDefault();
      select(to, true);
    });
    stepsBox.appendChild(b);
    return b;
  });

  function select(i, moveFocus) {
    radios.forEach(function (r, j) {
      r.setAttribute("aria-checked", String(j === i));
      r.tabIndex = j === i ? 0 : -1;
    });
    if (moveFocus) radios[i].focus();
    if (i === current) return; // already showing (or drafting) this one
    current = i;
    run(DATA[i]);
  }

  /* ------------------------------------------------------------ status */
  function setStatus(text, done) {
    statusEl.textContent = "";
    statusEl.classList.toggle("is-busy", !done);
    if (done) {
      statusEl.appendChild(el("span", { class: "risk__ok", text: text }));
    } else {
      statusEl.appendChild(el("span", { class: "risk__spin", "aria-hidden": "true" }));
      statusEl.appendChild(document.createTextNode(text));
    }
  }

  function emptyState() {
    table.textContent = "";
    table.appendChild(el("div", { class: "risk__empty" }, [
      el("span", { class: "risk__empty-icon", "aria-hidden": "true", text: "⌁" }),
      el("span", { text: "Your risk assessment will appear here: hazards, controls, scores and the rule behind each line." }),
    ]));
  }

  /* -------------------------------------------------------------- rows */
  var uid = 0;

  function scoreChip(l, s, small) {
    var v = l * s, b = band(v);
    return el("span", { class: "rk" + (small ? " rk--res" : "") }, [
      el("span", { class: "rk__f", text: l + " × " + s + " =" }),
      el("span", { class: "score score--" + b.key }, [
        el("b", { text: String(v) }),
        el("span", { text: b.label }),
      ]),
    ]);
  }

  function hazardRow(h, animate) {
    var id = "risk-snip-" + (++uid);
    var chip = el("button", {
      type: "button", class: "hz__cite", "aria-expanded": "false", "aria-controls": id,
    }, [el("span", { class: "hz__cite-ico", "aria-hidden": "true", text: "§" }), h.cite]);
    var snip = el("blockquote", { class: "hz__snippet", id: id }, [
      el("span", { class: "hz__snippet-lbl", text: "Sample standard says" }),
      el("span", { text: "“" + h.snippet + "”" }),
    ]);
    chip.addEventListener("click", function () {
      var open = chip.getAttribute("aria-expanded") !== "true";
      chip.setAttribute("aria-expanded", String(open));
      snip.classList.toggle("is-open", open);
    });

    return el("div", { class: "hz" + (animate ? " is-new" : ""), role: "listitem" }, [
      el("div", { class: "hz__main" }, [
        el("p", { class: "hz__name", text: h.hazard }),
        chip,
        snip,
      ]),
      el("ul", { class: "hz__controls", "aria-label": "Controls" }, h.controls.map(function (c) {
        return el("li", {}, [el("span", { class: "hz__tick", "aria-hidden": "true", text: "✓" }), c]);
      })),
      el("div", { class: "hz__scores" }, [
        el("span", { class: "hz__lbl", text: "Before" }),
        scoreChip(h.L, h.S, false),
        el("span", { class: "hz__lbl", text: "After controls" }),
        scoreChip(h.rL, h.rS, true),
      ]),
    ]);
  }

  function head() {
    return el("div", { class: "risk__formula" }, [
      el("p", { class: "risk__eq" }, [
        el("b", { text: "Risk = Likelihood × Severity" }),
        el("span", { class: "muted", text: " (each 1–5). Same inputs, same score, every time." }),
      ]),
      el("p", { class: "risk__legend", "aria-label": "Bands: High 15 and above, Medium 7 to 14, Low 6 and below" }, [
        el("span", { class: "score score--high", text: "High ≥ 15" }),
        el("span", { class: "score score--med", text: "Medium 7–14" }),
        el("span", { class: "score score--low", text: "Low ≤ 6" }),
      ]),
    ]);
  }

  function colHead() {
    return el("div", { class: "hz__head", "aria-hidden": "true" }, [
      el("span", { text: "Hazard · source" }),
      el("span", { text: "Controls" }),
      el("span", { text: "Score (L × S)" }),
    ]);
  }

  function insight(step) {
    var h = topHazard(step);
    var a = h.L * h.S, b = h.rL * h.rS;
    var cut = Math.round((1 - b / a) * 100);
    return el("div", { class: "insight risk__insight" + (PF.reduced() ? "" : " is-new") }, [
      el("p", { class: "insight__label", text: "Highest risk" }),
      el("p", { class: "risk__insight-main" }, [
        el("span", { text: h.hazard + ": " }),
        el("b", { text: a + " → " + b }),
        el("span", { text: " after controls (" + cut + "% lower)" }),
      ]),
    ]);
  }

  /* --------------------------------------------------------------- run */
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function run(step) {
    var my = ++runId;
    clearTimers();
    ready = false;
    exportBtn.disabled = true;
    table.textContent = "";

    var list = el("div", { class: "hz__list", role: "list", "aria-label": "Hazards for: " + step.step });
    var n = step.hazards.length;
    var doneText = "Done: " + n + " hazards, every line cited ✓";

    function finish() {
      table.appendChild(insight(step));
      setStatus(doneText, true);
      ready = true;
      exportBtn.disabled = false;
    }

    if (PF.reduced()) {
      table.appendChild(head());
      table.appendChild(colHead());
      table.appendChild(list);
      step.hazards.forEach(function (h) { list.appendChild(hazardRow(h, false)); });
      finish();
      return;
    }

    var t = 0;
    function at(ms, fn) {
      t += ms;
      timers.push(setTimeout(function () { if (my === runId) fn(); }, t));
    }

    setStatus("Reading the method statement…", false);
    at(650, function () { setStatus("Finding matching safety rules…", false); });
    at(700, function () {
      setStatus("Scoring risks…", false);
      table.appendChild(head());
      table.appendChild(colHead());
      table.appendChild(list);
    });
    step.hazards.forEach(function (h, i) {
      at(i === 0 ? 300 : 420, function () { list.appendChild(hazardRow(h, true)); });
    });
    at(450, finish);
  }

  /* ------------------------------------------------------------ export */
  exportBtn.addEventListener("click", function () {
    if (!ready || current < 0) return;
    var blob = new Blob([buildCSV(DATA[current])], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = el("a", { href: url, download: FILE, hidden: "" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  /* -------------------------------------------------------------- init */
  statusEl.textContent = "Pick a job above to draft its risk assessment.";
  emptyState();
})();
