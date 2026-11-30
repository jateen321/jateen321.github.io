/* =========================================================================
   Ask the Pipeline — walks a question through Gyaan Sarthi's retrieval
   steps: Rewrite → Search (vector + BM25) → Fuse (RRF, computed here) →
   Rerank → Answer with numbered citations. Uses the SAMPLE library in
   SITE.ragDocs / SITE.ragQuestions.
   ========================================================================= */
(function () {
  "use strict";
  var S = window.SITE, PF = window.PF;
  var qBox = document.getElementById("rag-questions");
  var track = document.getElementById("rag-track");
  var stepsBox = document.getElementById("rag-steps");
  var ansBox = document.getElementById("rag-answer");
  if (!qBox || !track || !stepsBox || !ansBox || !S || !PF || !S.ragQuestions) return;

  var DOCS = S.ragDocs || {};
  var QS = S.ragQuestions;
  var RRF_K = 60;
  var STEP_MS = 900;
  var TYPE_MS = 2400;      // target typing time for any answer
  var TICK_MS = 28;
  var el = PF.el;

  /* -------------------------------------------------------- pure logic */

  // Reciprocal Rank Fusion: score(d) = Σ over lists of 1 / (k + rank), rank 1-based.
  // Ties broken by best single rank, then by first appearance (vector list first).
  function rrf(lists, k) {
    var map = {}, order = 0;
    lists.forEach(function (list, li) {
      list.forEach(function (pair, i) {
        var id = pair[0], rank = i + 1;
        var d = map[id];
        if (!d) d = map[id] = { id: id, score: 0, ranks: [], best: Infinity, first: order++ };
        d.score += 1 / (k + rank);
        d.ranks[li] = rank;
        d.best = Math.min(d.best, rank);
      });
    });
    return Object.keys(map).map(function (id) { return map[id]; }).sort(function (a, b) {
      return (b.score - a.score) || (a.best - b.best) || (a.first - b.first);
    });
  }

  function norm(t) {
    return String(t || "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
  }

  // Walk the fused order and mark later passages whose text matches an earlier one.
  function dedupe(fused, docs) {
    var seen = {}, n = 0;
    return fused.map(function (d) {
      var key = norm(docs[d.id] && docs[d.id].text);
      var out = { id: d.id, score: d.score, ranks: d.ranks };
      if (key && seen[key]) { out.dupOf = seen[key].id; out.dupOfN = seen[key].n; }
      else { out.n = ++n; seen[key] = { id: d.id, n: n }; }
      return out;
    });
  }

  // Split "text {a}{b} more {a}" into parts; citations numbered by first appearance.
  function parseAnswer(text) {
    var parts = [], order = [], idx = {}, re = /\{([^{}]+)\}/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parts.push({ t: text.slice(last, m.index) });
      var id = m[1];
      if (!(id in idx)) { order.push(id); idx[id] = order.length; }
      parts.push({ cite: id, n: idx[id] });
      last = re.lastIndex;
    }
    if (last < text.length) parts.push({ t: text.slice(last) });
    return { parts: parts, sources: order };
  }

  function graphemes(s) {
    if (window.Intl && Intl.Segmenter) {
      var seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
      return Array.from(seg.segment(s), function (x) { return x.segment; });
    }
    return Array.from(s);
  }

  // expose for tests / curiosity
  window.RAGDemo = { rrf: rrf, dedupe: dedupe, parseAnswer: parseAnswer, norm: norm };

  /* ---------------------------------------------------------- helpers */
  function doc(id) { return DOCS[id] || { title: id, text: "" }; }
  function fmt(n, d) { return Number(n).toFixed(d); }

  var runId = 0, timers = [], started = false, autoTimer = 0;
  function later(fn, ms, id) {
    var t = setTimeout(function () { if (id === runId) fn(); }, ms);
    timers.push(t);
  }
  function cancel() {
    runId++;
    timers.forEach(clearTimeout); timers = [];
    clearTimeout(autoTimer);
  }

  function setTrack(active) {
    Array.prototype.forEach.call(track.querySelectorAll("li"), function (li) {
      var s = +li.getAttribute("data-step");
      li.classList.toggle("is-done", s < active);
      li.classList.toggle("is-active", s === active);
      if (s === active) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  }

  function card(n, name, meta, caption, body) {
    return el("article", { class: "rstep", "aria-label": "Step " + n + ": " + name }, [
      el("header", { class: "rstep__head" }, [
        el("span", { class: "rstep__num", text: "0" + n }),
        el("span", { class: "rstep__name", text: name }),
        meta ? el("span", { class: "rstep__meta", text: meta }) : null,
      ]),
      caption ? el("p", { class: "rstep__cap", text: caption }) : null,
      body,
    ]);
  }

  function docRow(id, score, extra) {
    var d = doc(id);
    return el("li", { class: "rdoc" }, [
      el("span", { class: "rdoc__main" }, [
        el("span", { class: "rdoc__t", text: d.title }),
        el("span", { class: "rdoc__x", text: d.text }),
      ]),
      extra || null,
      el("span", { class: "rdoc__s", text: score }),
    ]);
  }

  /* ------------------------------------------------------------ steps */
  function stepRewrite(q) {
    var body = el("div", { class: "rw" }, [
      q.context ? el("p", { class: "rw__ctx" }, [el("span", { class: "rw__ctxicon", "aria-hidden": "true", text: "↩" }), q.context]) : null,
      el("p", { class: "rw__from" }, [el("span", { class: "sr-only", text: "Original question: " }), el("s", { text: q.q })]),
      el("p", { class: "rw__arrow", "aria-hidden": "true", text: "↓" }),
      el("p", { class: "rw__to" }, [el("span", { class: "sr-only", text: "Rewritten query: " }), q.rewrite]),
      el("p", { class: "rw__note", text: q.rewriteNote }),
    ]);
    return card(1, "Rewrite", null, null, body);
  }

  function stepSearch(q) {
    function col(h, sub, list, dp) {
      return el("div", { class: "rcol" }, [
        el("p", { class: "rcol__h" }, [h, " ", el("span", { class: "rcol__sub", text: sub })]),
        el("ol", { class: "rlist" }, list.map(function (p) { return docRow(p[0], fmt(p[1], dp)); })),
      ]);
    }
    var body = el("div", { class: "rcols" }, [
      col("Meaning", "(vector)", q.vector, 2),
      col("Keywords", "(BM25)", q.keyword, 1),
    ]);
    return card(2, "Search", q.vector.length + " + " + q.keyword.length + " hits",
      "Two searches run side by side: one by meaning, one by matching words.", body);
  }

  function stepFuse(q, rows, reduced, id) {
    var list = el("ol", { class: "rlist rlist--fuse" });
    var dupRows = [];
    rows.forEach(function (r) {
      var tags = el("span", { class: "rdoc__tags" }, [
        r.ranks[0] ? el("span", { class: "tag", title: "Rank " + r.ranks[0] + " in the meaning search", text: "V" + r.ranks[0] }) : null,
        r.ranks[1] ? el("span", { class: "tag", title: "Rank " + r.ranks[1] + " in the keyword search", text: "K" + r.ranks[1] }) : null,
      ]);
      var row = docRow(r.id, fmt(r.score, 4), tags);
      row.insertBefore(el("span", { class: "rdoc__n", text: r.n ? String(r.n) : "–" }), row.firstChild);
      if (r.dupOf) {
        var note = el("span", { class: "rdoc__dup", text: "duplicate removed · same passage as #" + r.dupOfN });
        row.querySelector(".rdoc__main").appendChild(note);
        row.setAttribute("aria-label", doc(r.id).title + ": duplicate removed, same passage as number " + r.dupOfN);
        dupRows.push(row);
      }
      list.appendChild(row);
    });
    var dups = dupRows.length;
    var formula = el("p", { class: "rfuse__f" }, [
      el("span", { class: "rfuse__eq" }, ["score = Σ 1 / (", el("b", { text: String(RRF_K) }), " + rank)"]),
      el("span", { class: "rfuse__key", text: "V = meaning rank · K = keyword rank" }),
    ]);
    var c = card(3, "Fuse", dups ? dups + " duplicate" + (dups > 1 ? "s" : "") + " removed" : "no duplicates",
      "Reciprocal Rank Fusion merges both lists, then identical passages are dropped.", el("div", null, [formula, list]));
    function strike() { dupRows.forEach(function (r) { r.classList.add("is-dup"); }); }
    if (reduced) strike(); else later(strike, 450, id);
    return c;
  }

  function stepRerank(q, uniqueCount) {
    var list = el("ol", { class: "rlist rlist--rr" }, q.rerank.map(function (p, i) {
      var d = doc(p[0]);
      var bar = el("span", { class: "rbar" }, [el("span", { class: "rbar__fill", style: "width:" + Math.max(2, Math.min(100, p[1] * 100)) + "%;animation-delay:" + (i * 0.12) + "s" })]);
      return el("li", { class: "rr" }, [
        el("div", { class: "rr__top" }, [
          el("span", { class: "rr__n", text: String(i + 1) }),
          el("span", { class: "rr__t", text: d.title }),
          el("span", { class: "rdoc__s", text: fmt(p[1], 2) }),
        ]),
        el("span", { class: "rr__x", text: d.text }),
        bar,
      ]);
    }));
    return card(4, "Rerank", "top " + q.rerank.length + " of " + uniqueCount,
      "A reranker re-reads each passage against the query and scores how well it answers it.", list);
  }

  /* ----------------------------------------------------------- answer */
  var pinned = null;
  function hot(n, on) {
    Array.prototype.forEach.call(ansBox.querySelectorAll('[data-src="' + n + '"]'), function (x) {
      x.classList.toggle("is-hot", on);
    });
  }
  function bindHot(node, n) {
    node.addEventListener("mouseenter", function () { hot(n, true); });
    node.addEventListener("mouseleave", function () { if (pinned !== n) hot(n, false); });
    node.addEventListener("focus", function () { hot(n, true); });
    node.addEventListener("blur", function () { if (pinned !== n) hot(n, false); });
  }
  function pin(n, scrollTo) {
    if (pinned !== null && pinned !== n) hot(pinned, false);
    pinned = n; hot(n, true);
    if (scrollTo) {
      var src = ansBox.querySelector('.src[data-src="' + n + '"]');
      if (src && src.scrollIntoView) src.scrollIntoView({ block: "nearest", behavior: PF.reduced() ? "auto" : "smooth" });
    }
  }
  document.addEventListener("click", function (e) {
    if (pinned === null) return;
    if (e.target.closest && e.target.closest(".cite, .src")) return;
    hot(pinned, false); pinned = null;
  });

  function citeBtn(id, n) {
    var b = el("button", {
      type: "button", class: "cite", "data-src": String(n),
      "aria-label": "Source " + n + ": " + doc(id).title, text: String(n),
    });
    bindHot(b, n);
    b.addEventListener("click", function () { pin(n, true); });
    return b;
  }

  function sourcesList(ids) {
    return el("ol", { class: "srcs", "aria-label": "Sources" }, ids.map(function (id, i) {
      var n = i + 1, d = doc(id);
      var li = el("li", { class: "src", "data-src": String(n), tabindex: "0" }, [
        el("span", { class: "src__n", text: String(n) }),
        el("span", { class: "src__body" }, [
          el("span", { class: "src__t", text: d.title }),
          el("span", { class: "src__x", text: d.text }),
        ]),
      ]);
      bindHot(li, n);
      li.addEventListener("click", function () { pin(n, false); });
      return li;
    }));
  }

  // Computed from the data only.
  function takeaway(q, rows, cited) {
    var vIds = q.vector.map(function (p) { return p[0]; });
    var kIds = q.keyword.map(function (p) { return p[0]; });
    for (var i = 0; i < cited.length; i++) {
      var id = cited[i], inV = vIds.indexOf(id) >= 0, inK = kIds.indexOf(id) >= 0;
      if (inV !== inK) {
        return "Source " + (i + 1) + " (" + doc(id).title + ") was found only by the " +
          (inV ? "meaning" : "keyword") + " search. Running both searches catches what one alone would miss.";
      }
    }
    var dup = rows.filter(function (r) { return r.dupOf; })[0];
    if (dup) {
      return doc(dup.id).title + " repeats a passage already in the list, so fusion dropped it before reranking. It can't take a slot twice.";
    }
    return null;
  }

  function renderAnswer(q, rows, reduced, id) {
    var parsed = parseAnswer(q.answer);
    pinned = null;
    ansBox.innerHTML = "";
    ansBox.classList.remove("is-idle");
    var text = el("p", { class: "ans__text" });
    var head = el("p", { class: "ans__label" }, [el("span", { class: "ans__dot", "aria-hidden": "true" }), "Answer"]);
    var foot = el("div", { class: "ans__foot" });
    ansBox.appendChild(el("p", { class: "ans__q" }, [el("span", { class: "sr-only", text: "Question: " }), q.q]));
    ansBox.appendChild(el("div", { class: "ans__bubble" }, [head, text]));
    ansBox.appendChild(foot);

    function finish() {
      var caret = text.querySelector(".caret");
      if (caret) caret.remove();
      ansBox.removeAttribute("aria-busy");
      head.lastChild.textContent = "Answer · " + parsed.sources.length + " source" + (parsed.sources.length === 1 ? "" : "s");
      foot.appendChild(el("p", { class: "srcs__h", text: "Sources" }));
      foot.appendChild(sourcesList(parsed.sources));
      var t = takeaway(q, rows, parsed.sources);
      if (t) foot.appendChild(el("div", { class: "insight rag__insight" }, [
        el("p", { class: "insight__label", text: "What happened" }), el("p", { text: t }),
      ]));
      setTrack(5);
    }

    if (reduced) {
      parsed.parts.forEach(function (p) {
        text.appendChild(p.cite ? citeBtn(p.cite, p.n) : document.createTextNode(p.t));
      });
      finish();
      return;
    }

    // typing: flatten into a queue of graphemes and citation tokens
    var queue = [];
    parsed.parts.forEach(function (p) {
      if (p.cite) queue.push(p);
      else graphemes(p.t).forEach(function (g) { queue.push(g); });
    });
    var per = Math.max(1, Math.ceil(queue.length / (TYPE_MS / TICK_MS)));
    var caret = el("span", { class: "caret", "aria-hidden": "true" });
    text.appendChild(caret);
    ansBox.setAttribute("aria-busy", "true");
    var i = 0, node = null;
    (function tick() {
      for (var c = 0; c < per && i < queue.length; c++, i++) {
        var item = queue[i];
        if (typeof item === "string") {
          if (!node) { node = document.createTextNode(""); text.insertBefore(node, caret); }
          node.data += item;
        } else {
          text.insertBefore(citeBtn(item.cite, item.n), caret);
          node = null;
        }
      }
      if (i < queue.length) later(tick, TICK_MS, id);
      else later(finish, 250, id);
    })();
  }

  /* -------------------------------------------------------------- run */
  var chips = [];
  function run(qi, fromUser) {
    if (fromUser) started = true;
    cancel();
    var id = runId;
    var q = QS[qi];
    var reduced = PF.reduced();
    chips.forEach(function (b, i) { b.setAttribute("aria-pressed", String(i === qi)); });

    stepsBox.innerHTML = "";
    ansBox.innerHTML = "";
    ansBox.removeAttribute("aria-busy");
    ansBox.classList.remove("is-idle");
    ansBox.appendChild(el("p", { class: "ans__q" }, [el("span", { class: "sr-only", text: "Question: " }), q.q]));
    ansBox.appendChild(el("p", { class: "rag__thinking" }, [el("span", { class: "dots", "aria-hidden": "true" }, [el("i"), el("i"), el("i")]), " Retrieving passages…"]));

    var rows = dedupe(rrf([q.vector, q.keyword], RRF_K), DOCS);
    var unique = rows.filter(function (r) { return !r.dupOf; }).length;
    var steps = [
      function () { stepsBox.appendChild(stepRewrite(q)); },
      function () { stepsBox.appendChild(stepSearch(q)); },
      function () { stepsBox.appendChild(stepFuse(q, rows, reduced, id)); },
      function () { stepsBox.appendChild(stepRerank(q, unique)); },
      function () { renderAnswer(q, rows, reduced, id); },
    ];

    if (reduced) {
      steps.forEach(function (fn) { fn(); });
      setTrack(5);
      return;
    }
    steps.forEach(function (fn, s) {
      later(function () { setTrack(s); fn(); }, s * STEP_MS, id);
    });
  }

  function placeholder() {
    stepsBox.innerHTML = "";
    stepsBox.appendChild(el("div", { class: "rag__ghost", "aria-hidden": "true" }, [
      el("span"), el("span"), el("span"),
    ]));
    ansBox.innerHTML = "";
    ansBox.classList.add("is-idle");
    ansBox.appendChild(el("div", { class: "rag__placeholder" }, [
      el("span", { class: "rag__placeholder-icon", "aria-hidden": "true", text: "?" }),
      el("p", { class: "rag__placeholder-h", text: "Pick a question above" }),
      el("p", { class: "rag__placeholder-p", text: "You'll see it rewritten, searched two ways, merged, reranked and answered with sources." }),
    ]));
    setTrack(-1);
  }

  /* ------------------------------------------------------------ setup */
  qBox.innerHTML = "";
  QS.forEach(function (q, i) {
    var b = el("button", { type: "button", class: "qchip", "aria-pressed": "false" }, [
      el("span", { class: "qchip__lang", text: q.label }),
      el("span", { class: "qchip__q", text: q.q }),
    ]);
    b.addEventListener("click", function () { run(i, true); });
    qBox.appendChild(b);
    chips.push(b);
  });
  placeholder();

  // Auto-run the first question once, the first time the demo scrolls into view.
  if (!PF.reduced()) {
    PF.onVisible(track, function () {
      if (started) return;
      started = true;
      autoTimer = setTimeout(function () { run(0, false); }, 500);
    }, function () {});
  }
})();
