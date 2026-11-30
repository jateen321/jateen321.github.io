/* =========================================================================
   Load Balancer Arena — a simplified, in-browser simulation of the C load
   balancer's three scheduling strategies. Requests arrive at a router and
   are queued on one of three cores. Quick requests cost ~1 unit of work,
   slow ones ~7. Each core does WORK_RATE units per second.
   ========================================================================= */
(function () {
  "use strict";
  var canvas = document.getElementById("arena-canvas");
  if (!canvas) return;

  var CAP = 10;            // ring buffer slots per core
  var WORK_RATE = 4;       // units of work per second per core
  var HEAVY_P = 0.2;       // share of slow requests
  var HEAVY_COST = 9, LIGHT_COST = 1;
  var EMA_ALPHA = 0.3;
  var WINDOW = 8;          // seconds of history for the meters
  var SPIKE_LEN = 3, SPIKE_X = 2.2;

  var strategy = "ema";
  var rate = 3.8;
  var W, H, ctx, D, lanes = [], qx0, qx1, sw, rHeavy, rLight, laneH, small;
  var reqs = [], workers = [], rrNext = 0, nextArrival = 0, spikeLeft = 0;
  var ema = { light: 3, heavy: 3 };
  var now = 0, resetAt = 0, done = [], waits = [], dropped = 0;
  var colors, userPaused = false, visible = false, meterT = 0;

  function readColors() {
    colors = {
      light: PF.css("--light-req"), heavy: PF.css("--heavy-req"),
      line: PF.css("--line-strong"), faint: PF.css("--line"), text: PF.css("--text"),
      muted: PF.css("--muted"), surface: PF.css("--surface"), g1: PF.css("--g1"),
      g2: PF.css("--g2"), g3: PF.css("--g3"), ok: PF.css("--ok"), warn: PF.css("--warn"), bad: PF.css("--bad"),
    };
  }

  function layout() {
    var f = PF.fitCanvas(canvas); W = f.w; H = f.h; ctx = f.ctx;
    small = W < 560;
    D = { x: W * (small ? 0.1 : 0.13), y: H * 0.5 };
    qx0 = W * (small ? 0.24 : 0.27);
    qx1 = W * (small ? 0.76 : 0.8);
    sw = (qx1 - qx0) / CAP;
    laneH = small ? 30 : 40;
    rHeavy = Math.max(5, Math.min(10, sw * 0.42));
    rLight = rHeavy * 0.55;
    var cx = W * (small ? 0.89 : 0.9);
    lanes = [0.22, 0.5, 0.78].map(function (p) { return { y: H * p, cx: cx }; });
    reqs.forEach(place);
  }

  function reset() {
    reqs = []; rrNext = 0; nextArrival = 0; spikeLeft = 0;
    ema = { light: 3, heavy: 3 };
    workers = [0, 1, 2].map(function () { return { q: [], cur: null, pulse: 0 }; });
    resetMeters();
  }
  function resetMeters() { resetAt = now; done = []; waits = []; dropped = 0; }

  /* ------------------------------------------------------------ routing */
  function predicted(w) {
    var s = 0;
    w.q.forEach(function (r) { s += ema[r.type]; });
    if (w.cur) s += ema[w.cur.type] * (1 - w.cur.prog);
    return s;
  }
  function pick() {
    if (strategy === "rr") { var i = rrNext; rrNext = (rrNext + 1) % 3; return i; }
    var best = 0, bestV = Infinity;
    workers.forEach(function (w, i) {
      if (w.q.length >= CAP) return; // smart strategies skip full ring buffers
      var v = strategy === "ll" ? w.q.length + (w.cur ? 1 : 0) : predicted(w);
      if (v < bestV - 1e-9) { bestV = v; best = i; }
    });
    return best;
  }

  /* --------------------------------------------------------- simulation */
  function spawn() {
    var heavy = Math.random() < HEAVY_P;
    var base = heavy ? HEAVY_COST : LIGHT_COST;
    reqs.push({
      type: heavy ? "heavy" : "light",
      cost: base * (0.8 + Math.random() * 0.4),
      x: -12, y: D.y + (Math.random() - 0.5) * H * 0.5,
      state: "in", w: -1, prog: 0, alpha: 1, vy: 0,
    });
  }

  function place(r) {
    // target position for a request depending on its state
    if (r.state === "in") { r.tx = D.x; r.ty = D.y; }
    else if (r.state === "q") {
      var lane = lanes[r.w], idx = workers[r.w].q.indexOf(r);
      r.tx = qx1 - sw * (idx + 0.5); r.ty = lane.y;
    } else if (r.state === "run") { r.tx = lanes[r.w].cx; r.ty = lanes[r.w].y; }
    else if (r.state === "out") { r.tx = W + 30; r.ty = lanes[r.w].y; }
  }

  function moveTo(r, speed, dt) {
    var dx = r.tx - r.x, dy = r.ty - r.y, d = Math.hypot(dx, dy);
    var step = speed * dt;
    if (d <= step) { r.x = r.tx; r.y = r.ty; return true; }
    r.x += dx / d * step; r.y += dy / d * step;
    return false;
  }

  function update(dt) {
    now += dt;
    if (spikeLeft > 0) spikeLeft -= dt;
    var lambda = rate * (spikeLeft > 0 ? SPIKE_X : 1);
    nextArrival -= dt;
    while (nextArrival <= 0) { spawn(); nextArrival += -Math.log(1 - Math.random()) / lambda; }

    var speed = Math.max(380, W * 0.9);
    for (var i = reqs.length - 1; i >= 0; i--) {
      var r = reqs[i];
      place(r);
      if (r.state === "in") {
        if (moveTo(r, speed, dt)) {
          var wi = pick(), w = workers[wi];
          r.w = wi;
          if (w.q.length >= CAP) { r.state = "drop"; r.vy = -60; dropped++; }
          else { r.state = "q"; r.enq = now; w.q.push(r); }
        }
      } else if (r.state === "q" || r.state === "run") {
        moveTo(r, speed * 0.8, dt);
      } else if (r.state === "out") {
        r.alpha -= dt * 2.2;
        moveTo(r, speed * 0.6, dt);
        if (r.alpha <= 0) reqs.splice(i, 1);
      } else if (r.state === "drop") {
        r.vy += 500 * dt; r.y += r.vy * dt; r.x += 30 * dt; r.alpha -= dt * 1.4;
        if (r.alpha <= 0) reqs.splice(i, 1);
      }
    }

    workers.forEach(function (w, wi) {
      w.pulse = Math.max(0, w.pulse - dt * 3);
      if (!w.cur && w.q.length) {
        w.cur = w.q.shift(); w.cur.state = "run";
        waits.push([now, now - w.cur.enq]);
      }
      if (w.cur) {
        var c = w.cur;
        c.prog += WORK_RATE * dt / c.cost;
        if (c.prog >= 1) {
          c.state = "out"; c.prog = 1; w.cur = null; w.pulse = 1;
          ema[c.type] = EMA_ALPHA * c.cost + (1 - EMA_ALPHA) * ema[c.type];
          done.push(now);
        }
      }
    });

    var cut = now - WINDOW;
    while (done.length && done[0] < cut) done.shift();
    while (waits.length && waits[0][0] < cut) waits.shift();
  }

  /* ------------------------------------------------------------ drawing */
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function heat(f) { return f < 0.5 ? colors.ok : f < 0.8 ? colors.warn : colors.bad; }
  var coreCols = function (i) { return [colors.g1, colors.g2, colors.g3][i]; };

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var fs = small ? 10 : 11;
    ctx.font = "600 " + fs + "px 'JetBrains Mono', monospace";
    ctx.textBaseline = "middle";

    // legend
    ctx.fillStyle = colors.light; ctx.beginPath(); ctx.arc(14, 16, rLight, 0, 6.283); ctx.fill();
    ctx.fillStyle = colors.muted; ctx.textAlign = "left"; ctx.fillText("quick", 24, 16);
    ctx.fillStyle = colors.heavy; ctx.beginPath(); ctx.arc(small ? 78 : 86, 16, rHeavy * 0.8, 0, 6.283); ctx.fill();
    ctx.fillStyle = colors.muted; ctx.fillText("slow", (small ? 78 : 86) + 12, 16);
    if (spikeLeft > 0) { ctx.fillStyle = colors.bad; ctx.textAlign = "right"; ctx.fillText("⚡ TRAFFIC SPIKE", W - 12, 16); }

    // router → lanes
    lanes.forEach(function (l, i) {
      ctx.strokeStyle = colors.faint; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(D.x, D.y);
      ctx.bezierCurveTo(D.x + (qx0 - D.x) * 0.6, D.y, D.x + (qx0 - D.x) * 0.4, l.y, qx0 - 6, l.y);
      ctx.stroke();

      var w = workers[i], fill = w.q.length / CAP;
      rr(qx0 - 6, l.y - laneH / 2, qx1 - qx0 + 12, laneH, 10);
      ctx.fillStyle = colors.surface; ctx.fill();
      ctx.strokeStyle = colors.faint; ctx.lineWidth = 1; ctx.stroke();
      if (fill > 0) {
        ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = heat(fill);
        rr(qx1 + 6 - (qx1 - qx0 + 12) * fill, l.y - laneH / 2, (qx1 - qx0 + 12) * fill, laneH, 10); ctx.fill();
        ctx.restore();
      }
      // slot ticks
      ctx.strokeStyle = colors.faint;
      for (var s = 1; s < CAP; s++) {
        var x = qx0 + sw * s;
        ctx.beginPath(); ctx.moveTo(x, l.y + laneH / 2 - 5); ctx.lineTo(x, l.y + laneH / 2 - 1); ctx.stroke();
      }

      // what the strategy sees, above each lane
      var label;
      if (strategy === "rr") label = rrNext === i ? "▶ next in line" : "";
      else if (strategy === "ll") label = (w.q.length + (w.cur ? 1 : 0)) + " requests";
      else label = "≈ " + predicted(w).toFixed(1) + " units of work";
      ctx.textAlign = "left"; ctx.fillStyle = strategy === "rr" && rrNext === i ? colors.g2 : colors.muted;
      ctx.fillText(label, qx0 - 4, l.y - laneH / 2 - 9);
      ctx.textAlign = "right"; ctx.fillStyle = heat(fill);
      ctx.fillText(w.q.length + "/" + CAP, qx1 + 4, l.y - laneH / 2 - 9);

      // core
      var cr = small ? 16 : 22, col = coreCols(i);
      ctx.save();
      ctx.globalAlpha = 0.25 + w.pulse * 0.6;
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(l.cx, l.y, cr + 4 + w.pulse * 8, 0, 6.283); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = colors.surface; ctx.strokeStyle = colors.line; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(l.cx, l.y, cr, 0, 6.283); ctx.fill(); ctx.stroke();
      if (w.cur) {
        ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(l.cx, l.y, cr, -Math.PI / 2, -Math.PI / 2 + w.cur.prog * 6.283); ctx.stroke();
      }
      ctx.fillStyle = colors.muted; ctx.textAlign = "center";
      ctx.fillText("core " + (i + 1), l.cx, l.y + cr + 12);
    });

    // router
    ctx.fillStyle = colors.surface; ctx.strokeStyle = colors.g1; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(D.x, D.y, small ? 13 : 17, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = colors.muted; ctx.textAlign = "center";
    ctx.fillText("router", D.x, D.y + (small ? 26 : 30));

    // requests
    reqs.forEach(function (r) {
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.fillStyle = r.state === "drop" ? colors.bad : r.type === "heavy" ? colors.heavy : colors.light;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.type === "heavy" ? rHeavy : rLight, 0, 6.283); ctx.fill();
      if (r.state === "drop") { ctx.fillStyle = colors.bad; ctx.textAlign = "center"; ctx.fillText("✕", r.x, r.y - 14); }
    });
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------- meters */
  var mDone = document.getElementById("m-done"), mWait = document.getElementById("m-wait"),
      mDrop = document.getElementById("m-drop"), mThink = document.getElementById("m-think");
  function meters() {
    var span = Math.max(1, Math.min(WINDOW, now - resetAt));
    mDone.textContent = (done.length / span).toFixed(1);
    var avg = 0; waits.forEach(function (w) { avg += w[1]; });
    mWait.textContent = (waits.length ? avg / waits.length : 0).toFixed(1);
    mDrop.textContent = dropped;
    var t;
    if (strategy === "rr") t = "Next request goes to core " + (rrNext + 1) + ". It takes turns, no matter how busy each core is.";
    else if (strategy === "ll") {
      var best = pick();
      t = "Fewest requests right now: core " + (best + 1) + ". It counts requests, but can't tell a slow one from a quick one.";
    } else {
      var b = pick();
      t = "Learned from finished requests: quick ≈ " + ema.light.toFixed(1) + ", slow ≈ " + ema.heavy.toFixed(1) +
          " units. Least predicted work: core " + (b + 1) + ".";
    }
    mThink.textContent = t;
  }

  /* -------------------------------------------------------------- wiring */
  var l = PF.loop(function (dt) {
    update(dt); draw();
    meterT -= dt; if (meterT <= 0) { meters(); meterT = 0.25; }
  });
  function sync() { if (visible && !userPaused && !document.hidden) l.start(); else l.stop(); }

  var stratBtns = document.querySelectorAll("#arena-strategy button");
  stratBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      strategy = b.dataset.s;
      stratBtns.forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
      resetMeters(); meters(); if (!l.running) draw();
    });
  });
  document.getElementById("arena-rate").addEventListener("input", function (e) { rate = +e.target.value; });
  document.getElementById("arena-spike").addEventListener("click", function () {
    spikeLeft = SPIKE_LEN;
    if (userPaused) { setPaused(false); }
  });
  var pauseBtn = document.getElementById("arena-pause");
  var playOverlay = document.getElementById("arena-play");
  function setPaused(p) {
    userPaused = p;
    pauseBtn.textContent = p ? "Resume" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(p));
    playOverlay.hidden = !p;
    sync();
  }
  pauseBtn.addEventListener("click", function () { setPaused(!userPaused); });
  playOverlay.addEventListener("click", function () { setPaused(false); });

  readColors(); layout(); reset();
  // warm up so the first frame already shows a busy system
  for (var i = 0; i < 240; i++) update(1 / 60);
  resetMeters();
  draw(); meters();

  if (PF.reduced()) setPaused(true);
  PF.onVisible(canvas, function () { visible = true; sync(); }, function () { visible = false; sync(); });

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt); rt = setTimeout(function () { layout(); draw(); }, 150);
  });
  PF.onTheme(function () { readColors(); draw(); });
})();
