/* =========================================================================
   toolbox.js: the toolbox as a constellation. Projects are "planets",
   every tool is a star wired (SVG lines) to the projects it was used in.
   Hover/focus/tap a star or a planet to light up its connections.
   ========================================================================= */
(function () {
  "use strict";
  var S = window.SITE, PF = window.PF;
  var sky = document.getElementById("sky");
  var svg = document.getElementById("sky-lines");
  var projBox = document.getElementById("sky-projects");
  var starBox = document.getElementById("sky-stars");
  if (!S || !PF || !S.toolbox || !sky || !svg || !projBox || !starBox) return;

  var el = PF.el;
  var SVGNS = "http://www.w3.org/2000/svg";
  var projects = S.toolbox.projects;
  var pIndex = {};
  projects.forEach(function (p, i) { pIndex[p.id] = i; });

  /* -------------------------------------------- deterministic "random" */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------- data */
  // Sort tools by the average position of their projects so each star sits
  // roughly under the planets it belongs to and lines run mostly downward.
  var tools = S.toolbox.tools
    .map(function (t, i) {
      var ids = t[1].filter(function (id) { return id in pIndex; });
      var mean = ids.reduce(function (s, id) { return s + pIndex[id]; }, 0) / (ids.length || 1);
      var r = rng(hash(t[0]));
      return { name: t[0], ids: ids, mean: mean, order: i, r: [r(), r(), r(), r()] };
    })
    .sort(function (a, b) { return a.mean - b.mean || a.order - b.order; });

  /* ---------------------------------------------------------- planets */
  var planets = {};
  projBox.textContent = "";
  projects.forEach(function (p) {
    var count = tools.filter(function (t) { return t.ids.indexOf(p.id) >= 0; }).length;
    var btn = el("button", {
      type: "button", class: "planet__btn", "aria-pressed": "false",
      "aria-label": p.label + ": show its " + count + " tools",
    }, [
      el("span", { class: "planet__orb", "aria-hidden": "true" }),
      el("span", { class: "planet__name", text: p.label }),
      el("span", { class: "planet__count", text: count + " tools", "aria-hidden": "true" }),
    ]);
    var go = el("a", { class: "planet__go", href: p.href, "aria-label": "Play with " + p.label, text: "Play ↑" });
    var card = el("div", { class: "planet" }, [btn, go]);
    projBox.appendChild(card);
    planets[p.id] = { p: p, card: card, btn: btn, count: count };
    bindItem(btn, { type: "project", id: p.id });
  });

  /* ------------------------------------------------------------ stars */
  starBox.textContent = "";
  tools.forEach(function (t, i) {
    var n = t.ids.length;
    var names = t.ids.map(function (id) { return planets[id].p.label; });
    t.dot = el("span", { class: "star__dot", "aria-hidden": "true" });
    t.label = el("span", { class: "star__label", text: t.name });
    t.btn = el("button", {
      type: "button", class: "star star--" + Math.min(3, n), "aria-pressed": "false",
      "aria-label": t.name + ": used in " + names.join(", "),
    }, [t.dot, t.label]);
    t.btn.style.setProperty("--tw", (2.6 + t.r[2] * 3).toFixed(2) + "s");
    t.btn.style.setProperty("--td", (-t.r[3] * 5).toFixed(2) + "s");
    starBox.appendChild(t.btn);
    bindItem(t.btn, { type: "tool", i: i });
  });

  var caption = el("p", { class: "sky__caption", "aria-live": "polite" });
  sky.appendChild(caption);

  /* ------------------------------------------------------------ lines */
  var links = [];
  svg.textContent = "";
  tools.forEach(function (t, i) {
    t.ids.forEach(function (id) {
      var ln = document.createElementNS(SVGNS, "line");
      svg.appendChild(ln);
      links.push({ tool: i, id: id, el: ln });
    });
  });

  /* ----------------------------------------------------------- layout */
  var lastW = -1;

  // Jittered, staggered grid filled column by column: reads as a scattered
  // star field but never overlaps and stays inside the panel at any width.
  function placeStars(force) {
    var W = starBox.clientWidth;
    if (!W || (!force && W === lastW)) return;
    lastW = W;
    var narrow = W < 520;
    var N = tools.length;
    var cols = Math.max(3, Math.min(8, Math.floor(W / 128)));
    var rows = Math.ceil(N / cols);
    cols = Math.ceil(N / rows);
    var rowH = narrow ? 50 : 68;
    var cellW = W / cols;
    var padTop = narrow ? 8 : 14;
    var stagger = rowH * 0.42;

    // pass 1: constrain label widths (writes), pass 2: measure (reads)
    tools.forEach(function (t) {
      t.btn.style.left = "0px"; // full width available while measuring
      var sz = [0, 5, 8, 11][Math.min(3, t.ids.length)];
      t.label.style.maxWidth = Math.max(40, cellW - sz - 18) + "px";
    });
    var dims = tools.map(function (t) {
      // a single long word can overflow its max-width: count that too
      var spill = Math.max(0, t.label.scrollWidth - t.label.clientWidth);
      return { w: t.btn.offsetWidth + spill, dy: t.dot.offsetTop + t.dot.offsetHeight / 2 };
    });

    // pass 3: position (writes)
    tools.forEach(function (t, i) {
      var c = Math.floor(i / rows), r = i % rows;
      var slack = Math.max(0, cellW - dims[i].w - 4);
      var x = c * cellW + t.r[0] * slack;
      x = Math.max(0, Math.min(x, W - dims[i].w));
      var y = padTop + r * rowH + rowH / 2 + (c % 2 ? stagger : 0) + (t.r[1] - 0.5) * rowH * 0.36;
      t.btn.style.left = x.toFixed(1) + "px";
      t.btn.style.top = (y - dims[i].dy).toFixed(1) + "px";
    });
    starBox.style.height = Math.ceil(padTop * 2 + rows * rowH + stagger) + "px";
  }

  function drawLines() {
    var sr = sky.getBoundingClientRect();
    var ox = sr.left + sky.clientLeft, oy = sr.top + sky.clientTop;
    var w = sky.clientWidth, h = sky.clientHeight;
    if (!w || !h) return;
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("width", w);
    svg.setAttribute("height", h);
    var anchors = {};
    Object.keys(planets).forEach(function (id) {
      var r = planets[id].card.getBoundingClientRect();
      anchors[id] = { x: r.left + r.width / 2 - ox, y: r.top + r.height / 2 - oy };
    });
    var dots = tools.map(function (t) {
      var r = t.dot.getBoundingClientRect();
      return { x: r.left + r.width / 2 - ox, y: r.top + r.height / 2 - oy };
    });
    links.forEach(function (l) {
      var a = dots[l.tool], b = anchors[l.id];
      l.el.setAttribute("x1", a.x.toFixed(1));
      l.el.setAttribute("y1", a.y.toFixed(1));
      l.el.setAttribute("x2", b.x.toFixed(1));
      l.el.setAttribute("y2", b.y.toFixed(1));
    });
  }

  var raf = 0, pendingForce = false;
  function relayout(force) {
    pendingForce = pendingForce || !!force;
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      placeStars(pendingForce);
      pendingForce = false;
      drawLines();
    });
  }

  /* ------------------------------------------------------ interaction */
  var hover = null, pinned = null;

  function same(a, b) {
    return !!a && !!b && a.type === b.type && a.id === b.id && a.i === b.i;
  }

  function bindItem(node, item) {
    node.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "mouse") { hover = item; render(); }
    });
    node.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse" && same(hover, item)) { hover = null; render(); }
    });
    // keyboard focus previews; a tap's focus is not :focus-visible, so the
    // following click alone decides whether the item gets pinned.
    node.addEventListener("focus", function () {
      var kb = true;
      try { kb = node.matches(":focus-visible"); } catch (err) {}
      if (kb) { hover = item; render(); }
    });
    node.addEventListener("blur", function () {
      if (same(hover, item)) { hover = null; render(); }
    });
    node.addEventListener("click", function () {
      pinned = same(pinned, item) ? null : item;
      if (!pinned && same(hover, item) && !node.matches(":hover")) hover = null;
      render();
    });
  }

  document.addEventListener("click", function (e) {
    if (!pinned) return;
    if (e.target.closest && e.target.closest(".star, .planet__btn")) return;
    pinned = null; render();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && (pinned || hover)) { pinned = null; hover = null; render(); }
  });

  var defaultCaption = tools.length + " tools across " + projects.length +
    " projects. Bigger, brighter stars powered more of them.";

  function render() {
    var active = hover || pinned;
    var hotTools = {}, hotProjects = {};
    if (active && active.type === "tool") {
      hotTools[active.i] = true;
      tools[active.i].ids.forEach(function (id) { hotProjects[id] = true; });
    } else if (active) {
      hotProjects[active.id] = true;
      tools.forEach(function (t, i) { if (t.ids.indexOf(active.id) >= 0) hotTools[i] = true; });
    }
    sky.classList.toggle("is-focus", !!active);

    tools.forEach(function (t, i) {
      t.btn.classList.toggle("is-hot", !!hotTools[i]);
      t.btn.setAttribute("aria-pressed", String(!!pinned && pinned.type === "tool" && pinned.i === i));
    });
    Object.keys(planets).forEach(function (id) {
      var pl = planets[id];
      pl.card.classList.toggle("is-hot", !!hotProjects[id]);
      pl.btn.setAttribute("aria-pressed", String(!!pinned && pinned.type === "project" && pinned.id === id));
    });
    var hotLines = [];
    links.forEach(function (l) {
      var hot = !!active && (active.type === "tool" ? l.tool === active.i : l.id === active.id);
      l.el.classList.toggle("is-hot", hot);
      if (hot) hotLines.push(l.el);
    });
    hotLines.forEach(function (ln) { svg.appendChild(ln); }); // draw lit lines on top

    caption.textContent = "";
    if (!active) {
      caption.textContent = defaultCaption;
    } else if (active.type === "tool") {
      var t = tools[active.i];
      caption.appendChild(el("b", { text: t.name }));
      caption.appendChild(document.createTextNode(" → " + t.ids.map(function (id) { return planets[id].p.label; }).join(", ")));
    } else {
      var pl = planets[active.id];
      var used = tools.filter(function (x) { return x.ids.indexOf(active.id) >= 0; }).map(function (x) { return x.name; });
      caption.appendChild(el("b", { text: pl.p.label }));
      caption.appendChild(document.createTextNode(": " + used.join(" · ")));
    }
  }

  /* ---------------------------------------------------- recompute hooks */
  if ("ResizeObserver" in window) {
    new ResizeObserver(function () { relayout(false); }).observe(sky);
  }
  window.addEventListener("resize", function () { relayout(false); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { relayout(true); });
  window.addEventListener("load", function () { relayout(true); });

  var seen = false;
  PF.onVisible(sky, function () {
    sky.classList.remove("is-paused");
    if (!seen) { seen = true; relayout(true); }
  }, function () {
    sky.classList.add("is-paused");
  });

  render();
  relayout(true);
})();
