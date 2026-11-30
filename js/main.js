/* =========================================================================
   main.js — shared helpers, nav, theme, hero animation, about, contact.
   Exposes window.PF helpers used by the playground scripts.
   ========================================================================= */
(function () {
  "use strict";
  var S = window.SITE;
  var root = document.documentElement;

  /* ------------------------------------------------------ shared helpers */
  var reducedMQ = window.matchMedia("(prefers-reduced-motion: reduce)");

  function css(name) {
    return getComputedStyle(root).getPropertyValue(name).trim();
  }

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") n.textContent = attrs[k];
      else if (k === "html") n.innerHTML = attrs[k];
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }

  // Calls onShow / onHide as the element scrolls in and out of view
  // (and when the tab is hidden). Used to pause animation loops.
  function onVisible(node, onShow, onHide) {
    var inView = false;
    function update() {
      if (inView && !document.hidden) onShow(); else onHide();
    }
    if (!("IntersectionObserver" in window)) { inView = true; update(); return; }
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting; update();
    }, { threshold: 0.05 }).observe(node);
    document.addEventListener("visibilitychange", update);
  }

  // A requestAnimationFrame loop that can be started/stopped and clamps dt.
  function loop(step) {
    var raf = 0, last = 0;
    function frame(t) {
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      step(dt);
      raf = requestAnimationFrame(frame);
    }
    return {
      start: function () { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } },
      stop: function () { cancelAnimationFrame(raf); raf = 0; },
      get running() { return !!raf; },
    };
  }

  // Sizes a canvas to its CSS box at device pixel ratio. Returns {w,h,ctx}.
  function fitCanvas(canvas) {
    var r = canvas.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: r.width, h: r.height, ctx: ctx };
  }

  var themeListeners = [];
  window.PF = {
    reduced: function () { return reducedMQ.matches; },
    css: css, el: el, onVisible: onVisible, loop: loop, fitCanvas: fitCanvas,
    onTheme: function (fn) { themeListeners.push(fn); },
    ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-ext"/></svg>',
    gh: '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-github"/></svg>',
  };

  /* ----------------------------------------------------------- links */
  document.querySelectorAll("[data-link]").forEach(function (a) {
    var key = a.getAttribute("data-link");
    var url = key === "resume" ? S.resume : S.links[key];
    if (url) a.href = url; else a.remove();
  });

  document.querySelectorAll(".links[data-project]").forEach(function (box) {
    var p = S.projects[box.getAttribute("data-project")] || {};
    if (p.live) box.appendChild(el("a", { class: "btn btn--hot btn--sm", href: p.live, target: "_blank", rel: "noopener", html: "Try the real thing " + PF.ext }));
    if (p.github) box.appendChild(el("a", { class: "btn btn--sm", href: p.github, target: "_blank", rel: "noopener", html: PF.gh + " Code" }));
  });

  /* ------------------------------------------------------------- nav */
  var nav = document.getElementById("nav");
  var menuBtn = document.getElementById("menu-toggle");
  function onScroll() { nav.classList.toggle("is-scrolled", window.scrollY > 20); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("is-open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  document.querySelectorAll(".nav__links a").forEach(function (a) {
    a.addEventListener("click", function () { nav.classList.remove("is-open"); menuBtn.setAttribute("aria-expanded", "false"); });
  });

  // highlight the section in view
  var sectionLinks = {
    arena: "#play", rag: "#play", classcam: "#play", risk: "#play",
    toolbox: "#toolbox", about: "#about", contact: "#contact",
  };
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var href = sectionLinks[e.target.id];
        document.querySelectorAll(".nav__links a").forEach(function (a) {
          a.classList.toggle("is-active", a.getAttribute("href") === href);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(sectionLinks).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
    spy.observe(document.getElementById("top"));
  }

  /* ----------------------------------------------------------- theme */
  var themeBtn = document.getElementById("theme-toggle");
  function themeIcon() {
    var dark = root.dataset.theme === "dark";
    themeBtn.querySelector("use").setAttribute("href", dark ? "#i-sun" : "#i-theme");
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#0a0a0c" : "#ffffff");
  }
  themeIcon();
  themeBtn.addEventListener("click", function () {
    var next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
    themeIcon();
    themeListeners.forEach(function (fn) { fn(next); });
  });

  /* ---------------------------------------------------------- reveal */
  if ("IntersectionObserver" in window) {
    var rev = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); rev.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    document.querySelectorAll(".reveal").forEach(function (n, i) {
      if (n.closest(".hero")) n.style.transitionDelay = (i * 0.12) + "s";
      rev.observe(n);
    });
  } else {
    document.querySelectorAll(".reveal").forEach(function (n) { n.classList.add("is-in"); });
  }

  /* ------------------------------------------------------------ hero */
  (function hero() {
    var canvas = document.getElementById("hero-canvas");
    var W = 0, H = 0, ctx, cores = [], dots = [], colors;

    function readColors() {
      colors = { a: css("--g1"), b: css("--g2"), c: css("--g3"), line: css("--line-strong") };
    }
    function layout() {
      var f = fitCanvas(canvas); W = f.w; H = f.h; ctx = f.ctx;
      var narrow = W < 760;
      var cx = narrow ? W * 0.86 : W * 0.84;
      var ys = narrow ? [0.76, 0.84, 0.92] : [0.34, 0.5, 0.66];
      cores = ys.map(function (y, i) { return { x: cx, y: H * y, pulse: 0, col: i }; });
      var n = narrow ? 16 : 30;
      dots = [];
      for (var i = 0; i < n; i++) dots.push(spawn(Math.random()));
    }
    function spawn(t) {
      var core = cores[(Math.random() * 3) | 0];
      return {
        sx: -20, sy: Math.random() * H,
        cx: W * (0.3 + Math.random() * 0.35), cy: Math.random() * H,
        core: core, t: t || 0,
        speed: 0.12 + Math.random() * 0.18,
        r: Math.random() < 0.3 ? 3.2 : 2,
      };
    }
    function pos(d, t) {
      var u = 1 - t;
      return {
        x: u * u * d.sx + 2 * u * t * d.cx + t * t * d.core.x,
        y: u * u * d.sy + 2 * u * t * d.cy + t * t * d.core.y,
      };
    }
    var palette = function (i) { return [colors.a, colors.b, colors.c][i]; };

    function draw(dt) {
      ctx.clearRect(0, 0, W, H);
      var light = root.dataset.theme === "light";
      ctx.globalAlpha = W < 760 ? 0.55 : 1;
      // streaks
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        d.t += d.speed * dt;
        if (d.t >= 1) { d.core.pulse = 1; dots[i] = spawn(0); continue; }
        var p = pos(d, d.t), q = pos(d, Math.max(0, d.t - 0.06));
        var g = ctx.createLinearGradient(q.x, q.y, p.x, p.y);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, palette(d.core.col));
        ctx.strokeStyle = g; ctx.lineWidth = d.r; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = light ? palette(d.core.col) : "#fff";
        ctx.beginPath(); ctx.arc(p.x, p.y, d.r * 0.75, 0, 6.283); ctx.fill();
      }
      // cores
      cores.forEach(function (c) {
        c.pulse = Math.max(0, c.pulse - dt * 2.2);
        var col = palette(c.col);
        ctx.strokeStyle = col; ctx.lineWidth = 2;
        ctx.globalAlpha = (W < 760 ? 0.55 : 1) * (0.35 + c.pulse * 0.65);
        ctx.beginPath(); ctx.arc(c.x, c.y, 18 + c.pulse * 10, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = W < 760 ? 0.55 : 1;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(c.x, c.y, 7 + c.pulse * 3, 0, 6.283); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    readColors(); layout();
    var l = loop(draw);
    if (PF.reduced()) {
      // still frame: spread dots along their paths
      dots.forEach(function (d) { d.t = Math.random() * 0.9; });
      draw(0);
    } else {
      onVisible(canvas, l.start, l.stop);
    }
    var rt;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(function () { layout(); if (!l.running) draw(0); }, 150);
    });
    PF.onTheme(function () { readColors(); if (!l.running) draw(0); });
  })();

  /* ----------------------------------------------------------- about */
  var photo = document.getElementById("about-photo");
  if (S.photo) photo.appendChild(el("img", { src: S.photo, alt: "Photo of " + S.name }));
  else photo.appendChild(el("span", { text: "JY", "aria-hidden": "true" }));

  var about = document.getElementById("about-text");
  S.about.forEach(function (p) { about.appendChild(el("p", { text: p })); });
  var now = document.getElementById("now-list");
  S.now.forEach(function (p) { now.appendChild(el("li", { text: p })); });

  /* --------------------------------------------------------- contact */
  var emailBtn = document.getElementById("copy-email");
  var hint = document.getElementById("copy-hint");
  document.getElementById("email-text").textContent = S.email;
  emailBtn.addEventListener("click", function () {
    function done(ok) {
      emailBtn.classList.toggle("is-copied", ok);
      hint.textContent = ok ? "Copied! ✓" : "Opening your email app…";
      if (!ok) window.location.href = "mailto:" + S.email;
      setTimeout(function () { hint.textContent = "Click to copy"; emailBtn.classList.remove("is-copied"); }, 2200);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(S.email).then(function () { done(true); }, function () { done(false); });
    } else {
      done(false);
    }
  });

  document.getElementById("year").textContent = new Date().getFullYear();
})();
