/* COSMOS project page: image slider, Visual Deduction chain, quiz, results table.
   All data comes from the JSON in #site-data; nothing is fetched, so the page works from file://. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var QUESTIONS = [["anomaly", "Anomaly"], ["law", "Law"], ["form", "Form"]];
  var data = null;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function $(id) { return document.getElementById(id); }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  /* ---------- Header: the mirrored orbits ---------- */
  var orbits = $("orbits"), band = $("band");
  /* Centre the orbits on the slider and cut holes in them where the header text is, so that they run only through the free parts of the band and behind the slider. */
  function placeOrbits() {
    if (!orbits || !band) return;
    var frame = $("slider-frame");
    if (!frame.offsetWidth) return;
    /* Positions in the band from the layout, which the entrance animations, the tilt and the scroll depth leave alone */
    function box(node) {
      var x = 0, y = 0;
      for (var n = node; n && n !== band; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      return { x: x, y: y, w: node.offsetWidth, h: node.offsetHeight };
    }
    var f = box(frame);
    var svg = orbits.firstElementChild;
    var left = f.x + f.w / 2 - 1100, top = f.y + f.h / 2 - 450;
    svg.style.left = left + "px";
    svg.style.top = top + "px";
    var holes = $("orbit-holes");
    while (holes.firstChild) holes.removeChild(holes.firstChild);
    function hole(r, pad) {
      var rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", r.x - left - pad);
      rect.setAttribute("y", r.y - top - pad);
      rect.setAttribute("width", r.w + 2 * pad);
      rect.setAttribute("height", r.h + 2 * pad);
      rect.setAttribute("rx", 12);
      holes.appendChild(rect);
    }
    hole(box(document.querySelector(".hero")), 22);
  }
  /* Most of each orbit lies outside the band or behind the header text and the slider, so start the planets at the
     first moment one of them is in sight on this screen. */
  function showPlanets(svg) {
    if (!svg.setCurrentTime || !band) return;
    var b = band.getBoundingClientRect(), f = $("slider-frame").getBoundingClientRect();
    var h = document.querySelector(".hero").getBoundingClientRect();
    function inside(x, y, r, pad) { return x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad; }
    function seen(p) {
      var r = p.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      return inside(x, y, b, -10) && x > 0 && x < window.innerWidth && !inside(x, y, f, 6) && !inside(x, y, h, 22);
    }
    var planets = svg.querySelectorAll(".planet");
    for (var t = 0; t < 45; t += 0.5) {
      svg.setCurrentTime(t);
      if (seen(planets[0]) || seen(planets[1])) return;
    }
    svg.setCurrentTime(0);
  }
  function initOrbits() {
    var svg = orbits && orbits.firstElementChild;
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    if (svg && svg.pauseAnimations && still && still.matches) svg.pauseAnimations();
    window.addEventListener("resize", placeOrbits);
    /* The SVG animation clock starts with the page load; seek it just after */
    window.addEventListener("load", function () { placeOrbits(); if (svg) setTimeout(function () { showPlanets(svg); }, 60); });
    placeOrbits();
  }

  /* ---------- The split slider ---------- */
  function initSlider() {
    var root = $("slider"), frame = $("slider-frame"), handle = $("slider-handle");
    var real = $("slider-real"), cf = $("slider-cf");
    var gtReal = root.querySelector(".gt-real"), gtCf = root.querySelector(".gt-cf");
    real.src = data.hero.real;
    cf.src = data.hero.counterfactual;
    real.addEventListener("load", function () {
      if (real.naturalWidth) { frame.style.aspectRatio = real.naturalWidth + " / " + real.naturalHeight; frame.style.setProperty("--ar", real.naturalWidth / real.naturalHeight); }
      placeOrbits();
    });
    root.hidden = false;

    var chipReal = root.querySelector(".chip-real"), chipCf = root.querySelector(".chip-cf");
    var pos = 50;
    /* Each side's chip and law label sit beside the divider and move with it; a label fades out when its side is
       too narrow to hold it. */
    function follow(x, w) {
      var gap = 12, left = x - gap, right = w - x - gap;
      chipReal.style.left = "auto"; chipCf.style.right = "auto";
      gtReal.style.left = "auto"; gtReal.style.textAlign = "right"; gtCf.style.right = "auto"; gtCf.style.textAlign = "left";
      chipReal.style.right = (w - x + gap) + "px";
      chipReal.style.opacity = left >= chipReal.offsetWidth + gap ? 1 : 0;
      chipCf.style.left = (x + gap) + "px";
      chipCf.style.opacity = right >= chipCf.offsetWidth + gap ? 1 : 0;
      gtReal.style.right = (w - x + gap) + "px";
      gtReal.style.maxWidth = Math.max(0, left - gap) + "px";
      gtReal.style.opacity = left >= 150 ? 1 : 0;
      gtCf.style.left = (x + gap) + "px";
      gtCf.style.maxWidth = Math.max(0, right - gap) + "px";
      gtCf.style.opacity = right >= 150 ? 1 : 0;
    }
    function set(p) {
      pos = Math.max(0, Math.min(100, p));
      frame.style.setProperty("--pos", pos + "%");
      handle.setAttribute("aria-valuenow", String(Math.round(pos)));
      handle.setAttribute("aria-valuetext", Math.round(pos) + "% real image");
      gtReal.classList.toggle("on", pos >= 50);
      gtCf.classList.toggle("on", pos <= 50);
      var w = frame.clientWidth;
      if (w) follow(w * pos / 100, w);
    }
    window.addEventListener("resize", function () { set(pos); });
    real.addEventListener("load", function () { set(pos); });
    function fromEvent(e) {
      var r = frame.getBoundingClientRect();
      set((e.clientX - r.left) / r.width * 100);
    }
    var dragging = false;
    frame.addEventListener("pointerdown", function (e) {
      dragging = true;
      try { frame.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ }
      handle.focus({ preventScroll: true });
      fromEvent(e);
    });
    frame.addEventListener("pointermove", function (e) { if (dragging) fromEvent(e); });
    function stop() { dragging = false; }
    frame.addEventListener("pointerup", stop);
    frame.addEventListener("pointercancel", stop);
    handle.addEventListener("keydown", function (e) {
      var step = e.shiftKey ? 10 : 2, k = e.key;
      if (k === "ArrowLeft" || k === "ArrowDown") set(pos - step);
      else if (k === "ArrowRight" || k === "ArrowUp") set(pos + step);
      else if (k === "Home") set(0);
      else if (k === "End") set(100);
      else return;
      e.preventDefault();
    });
    set(50);

    /* One short sweep when the slider first scrolls into view, so that the visitor sees that it moves. */
    if (!reduceMotion && "IntersectionObserver" in window) {
      var seen = false;
      new IntersectionObserver(function (entries, obs) {
        if (seen || !entries[0].isIntersecting) return;
        seen = true;
        obs.disconnect();
        var t0 = null;
        function frameStep(t) {
          if (dragging) return;
          if (t0 === null) t0 = t;
          var k = Math.min(1, (t - t0) / 1400);
          set(50 + 18 * Math.sin(k * Math.PI * 2));
          if (k < 1) requestAnimationFrame(frameStep); else set(50);
        }
        /* after the first screen has assembled itself */
        setTimeout(function () { requestAnimationFrame(frameStep); }, Math.max(0, 1500 - (window.performance ? performance.now() : 0)));
      }, { threshold: 0.6 }).observe(frame);
    }
  }

  /* ---------- Visual Deduction: law, light and image, one chain ---------- */
  /* One number, the slope s of the refractive index of water against wavelength, drives the three parts in turn:
     +1 violet bends most (the real world), 0 every color bends equally, -1 red bends most. */
  var SPECTRUM = ["#F0402F", "#FF8A1F", "#EDC20C", "#2FB863", "#14A9DB", "#4467F2", "#8A4FF0"]; /* red to violet */
  var RAYS = 28;
  /* The index of water runs from about 1.331 (red) to 1.343 (violet); the spread is exaggerated so that the fan shows. */
  var N_MID = 1.355, N_HALF = 0.025;
  function nOf(t, s) { return N_MID + s * N_HALF * (2 * t - 1); } /* t = 0 red, 1 violet */
  /* The minimum-deviation ray of the primary bow through a unit drop, sunlight travelling in +x (y up). */
  function primaryRay(n) {
    var i = Math.acos(Math.sqrt((n * n - 1) / 3));
    var r = Math.asin(Math.sin(i) / n);
    var a1 = Math.PI - i, a2 = a1 - (Math.PI - 2 * r), a3 = a2 - (Math.PI - 2 * r);
    function pt(a) { return { x: Math.cos(a), y: Math.sin(a) }; }
    return { p1: pt(a1), p2: pt(a2), p3: pt(a3), theta: 4 * r - 2 * i, n: n };
  }
  /* The part of the internal ray that leaves through the back surface instead of reflecting (Snell's law). */
  function transmitted(p1, p2, n) {
    var len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    var d = { x: (p2.x - p1.x) / len, y: (p2.y - p1.y) / len };
    var c1 = d.x * p2.x + d.y * p2.y;
    var c2 = Math.sqrt(1 - n * n * (1 - c1 * c1));
    return { x: n * d.x - (n * c1 - c2) * p2.x, y: n * d.y - (n * c1 - c2) * p2.y };
  }
  function hexRgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function colorAt(t) {
    var f = t * (SPECTRUM.length - 1), i = Math.min(SPECTRUM.length - 2, Math.floor(f)), k = f - i;
    var a = hexRgb(SPECTRUM[i]), b = hexRgb(SPECTRUM[i + 1]);
    return "rgb(" + a.map(function (v, j) { return Math.round(v + (b[j] - v) * k); }).join(",") + ")";
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  /* How much s reads as each state: violet bends most, all equal, red bends most. */
  function forms(s, edge, width) {
    var dec = clamp01((s - edge) / width), inc = clamp01((-s - edge) / width);
    return [dec, 1 - dec - inc, inc];
  }

  function initDeduction() {
    var root = $("vd");
    var p = data.playground && data.playground[0];
    if (!root || !p) return;
    var NS = "http://www.w3.org/2000/svg";
    function se(tag, attrs, parent) {
      var n = document.createElementNS(NS, tag);
      for (var k in attrs) n.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(n);
      return n;
    }
    function set(id, attrs) { var n = $(id); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
    function ptsOf(a) { return a.map(function (q) { return q.x.toFixed(1) + "," + q.y.toFixed(1); }).join(" "); }

    /* The photograph: the three released images, cross-faded by s. */
    function byMod(m) { return p.images.filter(function (i) { return i.modification === m; })[0]; }
    var imReal = p.images.filter(function (i) { return i.role === "real"; })[0];
    var imFlat = byMod("Flattening"), imRev = byMod("Reversal");
    var iReal = $("vd-img-real"), iFlat = $("vd-img-flat"), iRev = $("vd-img-rev"), frame = $("vd-frame");
    iReal.src = imReal.src; iReal.alt = p.phenomenon + ", real image";
    iFlat.src = imFlat.src; iFlat.alt = p.phenomenon + ", counterfactual image, " + imFlat.modification.toLowerCase();
    iRev.src = imRev.src; iRev.alt = p.phenomenon + ", counterfactual image, " + imRev.modification.toLowerCase();
    var edgesReal = root.querySelectorAll(".vd-edge-real"), edgesRev = root.querySelectorAll(".vd-edge-rev");

    /* 1 The law ---------------------------------------------------- */
    var LW = 320, X0 = 26, X1 = 310, YTOP = 36, YBOT = 286;
    var specGrad = $("vdl-spectrum"), alongGrad = $("vdl-along");
    for (var i = 0; i < SPECTRUM.length; i++) {
      /* the axis runs from violet (left) to red (right) */
      var c = SPECTRUM[SPECTRUM.length - 1 - i], off = i / (SPECTRUM.length - 1);
      se("stop", { offset: off, "stop-color": c }, specGrad);
      se("stop", { offset: off, "stop-color": c }, alongGrad);
    }
    alongGrad.setAttribute("x1", X0 + 14); alongGrad.setAttribute("x2", X1 - 14);
    set("vdl-axis", { x1: X0, x2: X0, y1: YTOP, y2: YBOT });
    set("vdl-bar", { x: X0, y: YBOT, width: X1 - X0, height: 4 });
    set("vdl-yl", { x: X0, y: YTOP - 14 });
    set("vdl-xv", { x: X0, y: YBOT + 26 });
    set("vdl-xm", { x: (X0 + X1) / 2, y: YBOT + 26 });
    set("vdl-xr", { x: X1, y: YBOT + 26 });
    var stateSpans = $("vd-state").children;
    function renderLaw(s) {
      var hi = YTOP + 22, lo = YBOT - 30, mid = (hi + lo) / 2, xa = X0 + 14, xb = X1 - 14;
      var yA = s >= 0 ? lerp(mid, hi, s) : lerp(mid, lo, -s);
      var yB = s >= 0 ? lerp(mid, lo, s) : lerp(mid, hi, -s);
      var cx = s >= 0 ? X0 + (X1 - X0) * 0.3 : X1 - (X1 - X0) * 0.3;
      var cy = lerp(mid, lo - 12, Math.abs(s));
      var d = "M " + xa + " " + yA + " Q " + cx + " " + cy + " " + xb + " " + yB;
      ["vdl-halo-p", "vdl-main", "vdl-hi"].forEach(function (id) { $(id).setAttribute("d", d); });
      set("vdl-dv", { cx: xa, cy: yA, fill: SPECTRUM[6] });
      set("vdl-dr", { cx: xb, cy: yB, fill: SPECTRUM[0] });
      var w = forms(s, 0.45, 0.1);
      for (var k = 0; k < 3; k++) stateSpans[k].style.opacity = w[k];
    }

    /* 2 The light: a raindrop in cross-section --------------------- */
    var CX = 103, CY = 164, R = 74, SUN_LEN = 114, EXIT_LEN = 132, PHI = 25 * Math.PI / 180;
    function M(v) { var x = -v.x; return { x: x * Math.cos(PHI) - v.y * Math.sin(PHI), y: x * Math.sin(PHI) + v.y * Math.cos(PHI) }; }
    function P(v) { var m = M(v); return { x: CX + m.x * R, y: CY - m.y * R }; }
    function Dir(v) { var m = M(v); return { x: m.x, y: -m.y }; }
    var SUN = Dir({ x: 1, y: 0 });
    var sunBeam = $("vdd-sunbeam"), inside = $("vdd-inside"), fan = $("vdd-fan"), fanGlow = $("vdd-fanglow"), whiteG = $("vdd-white");
    ["vd-beam-glow", "vd-beam-edge", "vd-beam-core"].forEach(function (c) { se("path", { "class": c }, sunBeam); });
    ["vd-beam-glow", "vd-beam-edge", "vd-beam-core"].forEach(function (c) { se("path", { "class": c }, whiteG); });
    var inPaths = [], quads = [], quadsG = [];
    for (var k = 0; k < RAYS; k++) {
      inPaths.push(se("path", { fill: "none", "stroke-width": 1.8, "stroke-linecap": "round", opacity: 0.55, stroke: colorAt(k / (RAYS - 1)) }, inside));
      if (k < RAYS - 1) {
        var col = colorAt((k + 0.5) / (RAYS - 1));
        quadsG.push(se("polygon", { fill: col, opacity: 0.6 }, fanGlow));
        quads.push(se("polygon", { fill: col, stroke: col, "stroke-width": 0.7, opacity: 0.92 }, fan));
      }
    }
    set("vdd-body", { cx: CX, cy: CY, r: R });
    set("vdd-shadec", { cx: CX, cy: CY, r: R });
    set("vdd-rim", { cx: CX, cy: CY, r: R });
    set("vdd-lab-drop", { x: CX - R * 0.45, y: CY + R + 18 });
    var sx = CX - SUN.x * R * 0.42, sy = CY - SUN.y * R * 0.42 - R * 0.12;
    set("vdd-spec", { cx: sx, cy: sy, rx: R * 0.3, ry: R * 0.13, transform: "rotate(" + (Math.atan2(-SUN.y, -SUN.x) * 180 / Math.PI + 90) + " " + sx + " " + sy + ")" });
    set("vdd-dot", { cx: CX - SUN.x * R * 0.6, cy: CY - SUN.y * R * 0.6 + R * 0.16, r: R * 0.035 });
    var labR = $("vdd-lab-r"), labV = $("vdd-lab-v");
    function renderLight(s) {
      var rays = [];
      for (var k = 0; k < RAYS; k++) rays.push(primaryRay(nOf(k / (RAYS - 1), s)));
      var red = rays[0], violet = rays[RAYS - 1], mid = rays[RAYS >> 1];
      var white = Math.max(0, 1 - Math.abs(s) * 6);
      function end(r, t) { var a = P(r.p3), dd = Dir({ x: -Math.cos(r.theta), y: -Math.sin(r.theta) }); return { x: a.x + dd.x * EXIT_LEN * t, y: a.y + dd.y * EXIT_LEN * t }; }
      var entry = P(red.p1);
      var sun = { x: entry.x - SUN.x * SUN_LEN, y: entry.y - SUN.y * SUN_LEN };
      var dBeam = "M " + sun.x + " " + sun.y + " L " + entry.x + " " + entry.y;
      Array.prototype.forEach.call(sunBeam.children, function (n) { n.setAttribute("d", dBeam); });
      set("vdd-sunglow", { cx: sun.x, cy: sun.y });
      for (var k = 0; k < RAYS; k++) {
        var a = P(rays[k].p1), b = P(rays[k].p2), c = P(rays[k].p3);
        inPaths[k].setAttribute("d", "M " + a.x + " " + a.y + " L " + b.x + " " + b.y + " L " + c.x + " " + c.y);
        if (k < RAYS - 1) {
          var pts = ptsOf([P(rays[k].p3), P(rays[k + 1].p3), end(rays[k + 1], 1), end(rays[k], 1)]);
          quads[k].setAttribute("points", pts);
          quadsG[k].setAttribute("points", pts);
        }
      }
      inside.setAttribute("opacity", 1 - white);
      fan.setAttribute("opacity", 1 - white);
      fanGlow.setAttribute("opacity", 1 - white);
      var m1 = P(mid.p1), m2 = P(mid.p2), m3 = P(mid.p3);
      set("vdd-in-white", { d: "M " + m1.x + " " + m1.y + " L " + m2.x + " " + m2.y + " L " + m3.x + " " + m3.y, opacity: white });
      var tr = Dir(transmitted(mid.p1, mid.p2, mid.n));
      set("vdd-partial", { d: "M " + m2.x + " " + m2.y + " L " + (m2.x + tr.x * R * 0.42) + " " + (m2.y + tr.y * R * 0.42) });
      var e = end(mid, 1), dW = "M " + m3.x + " " + m3.y + " L " + e.x + " " + e.y;
      whiteG.setAttribute("opacity", white);
      Array.prototype.forEach.call(whiteG.children, function (n) { n.setAttribute("d", dW); });
      set("vdd-bl", { cx: m3.x, cy: m3.y, r: R * 0.34, opacity: white * 0.8 });
      /* The labels sit beyond each tip of the fan, on its outer side. */
      var redOuter = red.theta > violet.theta;
      function label(node, r, other, name, outer) {
        var t = end(r, 1), o = end(other, 1), len = Math.hypot(t.x - o.x, t.y - o.y) || 1;
        var ax = (t.x - o.x) / len, ay = (t.y - o.y) / len;
        var x = t.x + ax * 12, y = t.y + ay * 12 + (ay < 0 ? -22 : 15);
        var xc = Math.max(40, Math.min(280, x));
        node.setAttribute("opacity", white < 1 ? clamp01(1 - white) : 0);
        node.firstChild.textContent = name;
        node.firstChild.setAttribute("x", xc); node.firstChild.setAttribute("y", y);
        node.lastChild.textContent = outer ? "outer edge" : "inner edge";
        node.lastChild.setAttribute("x", xc); node.lastChild.setAttribute("dy", 15);
      }
      label(labR, red, violet, "red", redOuter);
      label(labV, violet, red, "violet", !redOuter);
    }

    /* 3 The image: the real image, the flattening, the reversal ---- */
    function renderPhoto(s) {
      iFlat.style.opacity = s >= 0 ? 1 - s : 1;
      iRev.style.opacity = s < 0 ? -s : 0;
      var f = forms(s, 0.3, 0.4);
      Array.prototype.forEach.call(edgesReal, function (n) { n.style.opacity = f[0]; });
      Array.prototype.forEach.call(edgesRev, function (n) { n.style.opacity = f[2]; });
      frame.classList.toggle("is-cf", s < 0.5);
    }

    /* The chain: the law follows the slider at once, the light 0.25 s later, the image 0.5 s after the light. */
    var DELAY = 250, SMOOTH = 70, SETTLE = 160;
    var range = $("vd-range"), stops = root.querySelectorAll(".vd-stops button");
    var target = 1, sLaw = 1, hist = [], shown = [null, null, null], liveUntil = [0, 0, 0], raf = 0, last = 0, token = 0;
    var parts = [$("vd-law"), $("vd-light"), $("vd-photo")];
    var renderers = [renderLaw, renderLight, renderPhoto];
    function at(t) {
      for (var i = hist.length - 1; i >= 0; i--) if (hist[i].t <= t) {
        var a = hist[i], b = hist[i + 1];
        return b ? lerp(a.s, b.s, (t - a.t) / (b.t - a.t)) : a.s;
      }
      return hist.length ? hist[0].s : sLaw;
    }
    function stateName(s) { return s > 0.45 ? "Violet bends most" : s < -0.45 ? "Red bends most" : "All colors bend equally"; }
    function frameStep(now) {
      raf = 0;
      var dt = last ? now - last : 16;
      last = now;
      sLaw = reduceMotion ? target : lerp(sLaw, target, 1 - Math.exp(-dt / SMOOTH));
      if (Math.abs(sLaw - target) < 0.0004) sLaw = target;
      hist.push({ t: now, s: sLaw });
      while (hist.length > 2 && hist[1].t < now - 2 * DELAY - 100) hist.shift();
      var vals = reduceMotion ? [sLaw, sLaw, sLaw] : [sLaw, at(now - DELAY), at(now - 2 * DELAY)];
      var moving = false, anyLive = false;
      for (var i = 0; i < 3; i++) {
        if (shown[i] === null || Math.abs(vals[i] - shown[i]) > 0.0003) {
          if (shown[i] !== null && !reduceMotion) liveUntil[i] = now + SETTLE;
          shown[i] = vals[i];
          renderers[i](vals[i]);
        }
        var live = now < liveUntil[i];
        parts[i].classList.toggle("is-live", live);
        anyLive = anyLive || live;
        if (Math.abs(vals[i] - target) > 0.0003) moving = true;
      }
      root.classList.toggle("has-live", anyLive);
      range.style.setProperty("--thumb", sLaw > 0.5 ? "var(--real)" : "var(--cf)");
      range.setAttribute("aria-valuetext", stateName(target));
      if (moving || anyLive) raf = requestAnimationFrame(frameStep);
      else {
        last = 0;
        /* At rest every part is at full strength. */
        root.classList.remove("has-live");
        parts.forEach(function (n) { n.classList.remove("is-live"); });
      }
    }
    function go(s) { target = s; if (!raf) raf = requestAnimationFrame(frameStep); }
    function sOf(v) { return 1 - v / 100; }

    /* Glide the slider and the chain together, for the stops and for the first play. */
    function glide(to, dur, done) {
      var my = ++token, from = sOf(Number(range.value)), t0 = null;
      if (reduceMotion || dur <= 0) { range.value = String(100 * (1 - to)); go(to); if (done) done(); return; }
      function step(t) {
        if (my !== token) return;
        if (t0 === null) t0 = t;
        var k = Math.min(1, (t - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        var s = lerp(from, to, e);
        range.value = String(100 * (1 - s));
        go(s);
        if (k < 1) requestAnimationFrame(step); else if (done) done();
      }
      requestAnimationFrame(step);
    }
    range.addEventListener("input", function () { token++; go(sOf(Number(range.value))); });
    Array.prototype.forEach.call(stops, function (b) {
      b.addEventListener("click", function () { glide(sOf(Number(b.getAttribute("data-v"))), 600); });
    });

    renderPhoto(1); renderLaw(1); renderLight(1);
    shown = [1, 1, 1];
    range.setAttribute("aria-valuetext", stateName(1));
    root.hidden = false;
    go(1);

    /* When the chain first scrolls into view it runs once, from the real world to the reversal and back. */
    if (!reduceMotion && "IntersectionObserver" in window) {
      var seen = false;
      new IntersectionObserver(function (entries, obs) {
        if (seen || !entries[0].isIntersecting) return;
        seen = true;
        obs.disconnect();
        var my = token + 1;
        glide(-1, 2400, function () {
          setTimeout(function () { if (token === my) glide(1, 2400); }, 900);
        });
      }, { threshold: 0.35 }).observe($("vd-chain"));
    }
  }

  /* ---------- Test: the quiz ---------- */
  var quiz, state, lastQuizSrc = "", enter = "", ctxOpen = false;

  function freshState() { return { item: 0, q: 0, answers: [], right: 0, total: 0, done: false }; }

  function countText(k) {
    return k + " of " + data.models + " VLMs answered correctly";
  }
  function optionText(item, q, letter) {
    var o = item.questions[q].options.filter(function (x) { return x.letter === letter; })[0];
    return letter + ". " + (o ? o.text : "");
  }
  /* One small dot per VLM; the first k are filled. */
  function dotRow(k) {
    var row = el("span", "dots");
    row.setAttribute("aria-hidden", "true");
    for (var i = 0; i < data.models; i++) {
      var d = el("i", i < k ? "on" : "");
      d.style.setProperty("--i", i);
      row.appendChild(d);
    }
    return row;
  }

  function renderQuiz() {
    clear(quiz);
    quiz.className = "quiz" + (enter ? " enter-" + enter : "");
    enter = "";
    var bar = el("div", "quiz-bar");
    var steps = el("ol", "steps");
    data.quiz.forEach(function (it, i) {
      var cur = !state.done && i === state.item;
      var li = el("li", "step" + (state.done || i < state.item ? " is-done" : cur ? " is-current" : ""));
      if (cur) li.setAttribute("aria-current", "step");
      li.appendChild(el("span", "step-badge", String(i + 1)));
      var lab = el("span", "step-label");
      lab.appendChild(el("span", "step-disc", it.discipline));
      lab.appendChild(el("span", "step-name", it.phenomenon));
      li.appendChild(lab);
      steps.appendChild(li);
    });
    bar.appendChild(steps);
    var right = el("div", "bar-right");
    if (!state.done) {
      right.appendChild(el("p", "quiz-progress", "Image " + (state.item + 1) + " of " + data.quiz.length));
    }
    var score = el("p", "score");
    score.appendChild(document.createTextNode("Score "));
    score.appendChild(el("strong", null, state.right + " / " + state.total));
    right.appendChild(score);
    bar.appendChild(right);
    quiz.appendChild(bar);
    var body = el("div", "quiz-body");
    quiz.appendChild(body);
    if (state.done) renderDone(body); else renderItem(body);
  }

  function renderDone(box) {
    box.className = "quiz-body quiz-done";
    box.appendChild(el("p", "done-score", state.right + " / " + state.total));
    box.appendChild(el("p", "done-line", "You answered " + state.right + " of " + state.total + " questions correctly."));
    var grid = el("ul", "done-grid");
    data.quiz.forEach(function (it, i) {
      var li = el("li", "done-item");
      var th = el("img");
      th.src = it.images.counterfactual.src;
      th.alt = "";
      li.appendChild(th);
      li.appendChild(el("p", "done-name", it.phenomenon));
      var pips = el("p", "pips");
      QUESTIONS.forEach(function (q) {
        var r = (state.answers[i] || {})[q[0]];
        pips.appendChild(el("span", "pip" + (r && r.ok ? " is-ok" : ""), q[1]));
      });
      li.appendChild(pips);
      grid.appendChild(li);
    });
    box.appendChild(grid);
    var again = el("button", "primary", "Play again");
    again.type = "button";
    again.addEventListener("click", function () { state = freshState(); enter = "step"; renderQuiz(); focusQuiz(); });
    box.appendChild(again);
  }

  function focusQuiz() {
    var t = quiz.querySelector("[data-focus]");
    if (t) t.focus({ preventScroll: false });
  }

  /* The question keeps every word: its first sentence is set large, the rest in the text size. */
  function renderQuestion(text) {
    var qt = el("p", "quiz-question");
    var m = /^[^?]*\?/.exec(text);
    var lead = m ? m[0] : text, rest = m ? text.slice(m[0].length).replace(/^\s+/, "") : "";
    qt.appendChild(el("span", "q-lead", lead));
    if (rest) {
      var r = el("span", "q-rest");
      rest.split("\n").forEach(function (line, i) {
        if (i) r.appendChild(document.createElement("br"));
        r.appendChild(document.createTextNode(line));
      });
      qt.appendChild(r);
    }
    return qt;
  }

  function renderItem(body) {
    var item = data.quiz[state.item];
    var qname = QUESTIONS[state.q][0], qlabel = QUESTIONS[state.q][1];
    var rec = (state.answers[state.item] = state.answers[state.item] || {});
    var answered = rec[qname];
    /* Anomaly is asked on the image the item chooses; Law and Form on the counterfactual image. */
    var role = state.q === 0 ? item.shown : "counterfactual";
    var im = item.images[role];

    var card = el("div", "quiz-card");
    var stage = el("figure", "quiz-stage" + (answered || state.q > 0 ? " is-" + (role === "real" ? "real" : "cf") : ""));
    var pic = el("img");
    pic.src = im.src;
    pic.alt = item.phenomenon + ", " + item.discipline;
    if (!reduceMotion && lastQuizSrc !== im.src) pic.className = "xf";
    lastQuizSrc = im.src;
    stage.appendChild(pic);
    if (answered || state.q > 0) {
      stage.appendChild(el("span", "chip " + (role === "real" ? "chip-real" : "chip-cf"),
        role === "real" ? "Real image" : "Counterfactual image"));
    }
    card.appendChild(stage);

    var side = el("div", "quiz-side");
    var tag = el("div", "quiz-tag");
    tag.appendChild(el("span", "tag-disc", item.discipline));
    tag.appendChild(el("span", "tag-name", item.phenomenon));
    side.appendChild(tag);
    var ctxCard = el("div", "context-card");
    ctxCard.appendChild(el("p", "pg-label", "Context"));
    var ctx = el("ul", "context");
    item.context.forEach(function (s) { ctx.appendChild(el("li", null, s)); });
    ctxCard.appendChild(ctx);
    /* On a short window the context shows its first lines; the toggle opens the rest. All of it stays in the page. */
    if (item.context.length > 2) {
      if (ctxOpen) ctxCard.classList.add("is-open");
      var more = el("button", "ctx-toggle", ctxOpen ? "Hide full context" : "Show full context");
      more.type = "button";
      more.setAttribute("aria-expanded", String(ctxOpen));
      more.addEventListener("click", function () {
        ctxOpen = !ctxOpen;
        ctxCard.classList.toggle("is-open", ctxOpen);
        more.textContent = ctxOpen ? "Hide full context" : "Show full context";
        more.setAttribute("aria-expanded", String(ctxOpen));
      });
      ctxCard.appendChild(more);
    }
    side.appendChild(ctxCard);

    var qhead = el("div", "q-head");
    qhead.appendChild(el("p", "pg-label", qlabel + " question"));
    qhead.appendChild(el("p", "q-count", "Question " + (state.q + 1) + " of " + QUESTIONS.length));
    side.appendChild(qhead);
    side.appendChild(renderQuestion(item.questions[qname].question));

    var correct = im.answers[qname];
    var list = el("div", "options");
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", qlabel + " options");
    item.questions[qname].options.forEach(function (o) {
      var b = el("button", "option");
      b.type = "button";
      b.appendChild(el("span", "letter", o.letter));
      b.appendChild(el("span", "otext", o.text));
      if (answered) {
        b.disabled = true;
        if (o.letter === correct) {
          b.classList.add("is-correct");
          b.appendChild(el("span", "tag", "Correct answer"));
        }
        if (o.letter === answered.pick) b.classList.add("is-picked");
        if (o.letter === answered.pick && o.letter !== correct) b.appendChild(el("span", "tag", "Your answer"));
      } else {
        b.addEventListener("click", function () { pick(o.letter, correct, role, qname); });
      }
      list.appendChild(b);
    });
    side.appendChild(list);

    if (answered) {
      var fb = el("div", "feedback " + (answered.pick === correct ? "ok" : "no"));
      fb.setAttribute("role", "status");
      fb.appendChild(el("p", "fb-main", answered.pick === correct ? "Correct." : "Not correct. The correct answer is " + correct + "."));
      var realAns = item.images.real.answers[qname];
      if (role === "counterfactual" && answered.pick !== correct && answered.pick === realAns) {
        fb.appendChild(el("p", "fb-note", "This is the real-world answer: it is correct for the real image, not for this counterfactual image."));
      }
      side.appendChild(fb);
      var rc = item.images.real.correct, cc = item.images.counterfactual.correct;
      if (rc && cc) {
        side.appendChild(el("p", "vlm-line", "VLMs answering correctly: real image " + rc[qname] + " of " + data.models +
          " · counterfactual image " + cc[qname] + " of " + data.models));
      }

      var actions = el("div", "actions");
      var nextQ = state.q < 2;
      if (nextQ) {
        var cont = el("button", "primary", "Continue to the " + QUESTIONS[state.q + 1][1] + " question");
        cont.type = "button";
        cont.setAttribute("data-focus", "");
        cont.addEventListener("click", function () { state.q += 1; enter = "step"; renderQuiz(); scrollToQuiz(); });
        actions.appendChild(cont);
      }
      var last = state.item === data.quiz.length - 1;
      var nxt = el("button", nextQ ? "secondary" : "primary", last ? "See the result" : "Next image");
      nxt.type = "button";
      if (!nextQ) nxt.setAttribute("data-focus", "");
      nxt.addEventListener("click", function () {
        if (last) state.done = true; else { state.item += 1; state.q = 0; }
        enter = "step";
        renderQuiz();
        scrollToQuiz();
      });
      actions.appendChild(nxt);
      side.appendChild(actions);
    }
    card.appendChild(side);
    body.appendChild(card);

    if (rec.anomaly) body.appendChild(renderReveal(item, rec));
    focusQuiz();
  }

  function scrollToQuiz() {
    var top = quiz.getBoundingClientRect().top;
    if (top < 0) window.scrollBy({ top: top - 16, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function pick(letter, correct, role, qname) {
    var rec = state.answers[state.item];
    rec[qname] = { pick: letter, ok: letter === correct };
    state.total += 1;
    if (letter === correct) state.right += 1;
    enter = qname === "anomaly" ? "reveal" : "pick";
    renderQuiz();
  }

  /* The real and the counterfactual image side by side, with the correct answers of the questions answered so far */
  function renderReveal(item, rec) {
    var wrap = el("div", "reveal");
    wrap.appendChild(el("h3", null, "The real and the counterfactual image"));
    var grid = el("div", "reveal-grid");
    ["real", "counterfactual"].forEach(function (role) {
      var im = item.images[role];
      var isReal = role === "real";
      var fig = el("figure", "reveal-fig " + (isReal ? "is-real" : "is-cf"));
      var frame = el("div", "frame");
      var pic = el("img");
      pic.src = im.src;
      pic.alt = item.phenomenon + ", " + (isReal ? "real image" : "counterfactual image");
      frame.appendChild(pic);
      fig.appendChild(frame);
      var cap = el("figcaption");
      cap.appendChild(el("span", "chip " + (isReal ? "chip-real" : "chip-cf"),
        isReal ? "Real image" : "Counterfactual image" + (im.modification ? ": " + im.modification : "")));
      var dl = el("dl", "answers");
      QUESTIONS.forEach(function (q) {
        if (!rec[q[0]]) return;
        var row = el("div", "ans-row");
        row.appendChild(el("dt", null, q[1]));
        var dd = el("dd");
        dd.appendChild(el("span", "ans", optionText(item, q[0], im.answers[q[0]])));
        if (im.correct) {
          var cnt = el("span", "count");
          cnt.appendChild(dotRow(im.correct[q[0]]));
          cnt.appendChild(el("span", "count-text", countText(im.correct[q[0]])));
          dd.appendChild(cnt);
        }
        row.appendChild(dd);
        dl.appendChild(row);
      });
      cap.appendChild(dl);
      fig.appendChild(cap);
      grid.appendChild(fig);
    });
    wrap.appendChild(grid);
    return wrap;
  }

  function initQuiz() {
    quiz = $("quiz");
    state = freshState();
    quiz.hidden = false;
    renderQuiz();
    /* Do not steal the focus on page load. */
    if (document.activeElement && document.activeElement !== document.body && quiz.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }

  /* ---------- Compare: the results table ---------- */
  function initTable() {
    var table = document.querySelector("table.results");
    if (!table) return;
    var tools = $("table-tools");
    var tbody = table.tBodies[0];
    var original = Array.prototype.slice.call(tbody.rows);
    var modelRows = original.filter(function (r) { return !r.classList.contains("group"); });
    var headRows = table.tHead.rows;
    var sortCol = -1, sortDir = 1;

    /* Blue dot before Acc_real, red dot before Acc_cf; a quiet heat tint behind each accuracy value and a bar in Acc_all, both drawn from the number in the cell. */
    for (var g = 0; g < 3; g++) {
      headRows[1].cells[g * 4].classList.add("r");
      headRows[1].cells[g * 4 + 1].classList.add("c");
    }
    original.forEach(function (r) {
      if (!r.classList.contains("group")) return;
      var gl = el("span", "gl"), gt = r.cells[0];
      while (gt.firstChild) gl.appendChild(gt.firstChild);
      gt.appendChild(gl);
    });
    var starts = [1, 5, 9, 13];
    starts.forEach(function (c) { if (c < 13) headRows[1].cells[c - 1].classList.add("gs"); });
    for (var g2 = 1; g2 <= 3; g2++) headRows[0].cells[g2].classList.add("gs");
    headRows[0].cells[headRows[0].cells.length - 1].classList.add("gs");
    modelRows.forEach(function (row) {
      starts.forEach(function (c) { row.cells[c].classList.add("gs"); });
      for (var c = 1; c <= 13; c++) {
        var td = row.cells[c];
        if (td.classList.contains("delta")) continue;
        var v = parseFloat(td.textContent);
        if (isNaN(v)) continue;
        var n = el("span", "n");
        while (td.firstChild) n.appendChild(td.firstChild);
        td.appendChild(n);
        v = Math.max(0, Math.min(100, v));
        if (c === 13) td.style.setProperty("--v", String(v));
        else td.style.setProperty("--h", (0.02 + 0.15 * v / 100).toFixed(3));
      }
    });

    /* Map each header cell to its data column: the first row has Model, three groups of four, All; the second row the twelve cells. */
    var heads = [];
    var first = headRows[0].cells, second = headRows[1].cells;
    heads.push({ th: first[0], col: 0 });
    for (var i = 0; i < 12; i++) heads.push({ th: second[i], col: i + 1 });
    heads.push({ th: first[first.length - 1], col: 13 });

    heads.forEach(function (h) {
      var b = el("button", "sort");
      b.type = "button";
      while (h.th.firstChild) b.appendChild(h.th.firstChild);
      h.th.appendChild(b);
      b.addEventListener("click", function () {
        sortDir = (sortCol === h.col) ? -sortDir : (h.col === 0 ? 1 : -1);
        sortCol = h.col;
        applySort();
      });
      h.btn = b;
    });

    function cellValue(row, col) {
      var t = row.cells[col].textContent.replace("−", "-").trim();
      return col === 0 ? t.toLowerCase() : parseFloat(t);
    }
    function applySort() {
      var rows = modelRows.slice().sort(function (a, b) {
        var x = cellValue(a, sortCol), y = cellValue(b, sortCol);
        var c = x < y ? -1 : x > y ? 1 : 0;
        return c * sortDir;
      });
      original.forEach(function (r) { if (r.classList.contains("group")) r.hidden = true; });
      rows.forEach(function (r) { tbody.appendChild(r); });
      mark();
      $("paper-order").disabled = false;
    }
    function mark() {
      heads.forEach(function (h) {
        var on = h.col === sortCol;
        h.th.setAttribute("aria-sort", on ? (sortDir > 0 ? "ascending" : "descending") : "none");
        h.btn.classList.toggle("on", on);
        h.btn.dataset.dir = on ? (sortDir > 0 ? "▲" : "▼") : "";
      });
    }
    function paperOrder() {
      sortCol = -1;
      original.forEach(function (r) { r.hidden = false; tbody.appendChild(r); });
      mark();
      $("paper-order").disabled = true;
    }
    $("paper-order").addEventListener("click", paperOrder);

    function setView(v) {
      Array.prototype.forEach.call($("view-switch").children, function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-view") === v));
      });
      var overview = v === "overview";
      var shown = function (col) {
        if (col === 0 || col === 13) return true;
        if (overview) return (col - 1) % 4 < 2;
        return v === "all" || Math.ceil(col / 4) === Number(v);
      };
      Array.prototype.forEach.call(table.rows, function (row) {
        if (row.classList.contains("group")) return;
        var cells = row.cells;
        if (row.parentNode === table.tHead) {
          if (row === headRows[0]) {
            /* Model, three group headers, All */
            for (var g = 1; g <= 3; g++) {
              cells[g].hidden = !(v === "all" || overview || Number(v) === g);
              cells[g].colSpan = overview ? 2 : 4;
            }
          } else {
            for (var k = 0; k < cells.length; k++) cells[k].hidden = !shown(k + 1);
          }
        } else {
          for (var c = 0; c < cells.length; c++) cells[c].hidden = !shown(c);
        }
      });
      table.querySelectorAll("tr.group td").forEach(function (td) {
        td.colSpan = v === "all" ? 14 : overview ? 8 : 7;
      });
      if (sortCol > 0 && sortCol < 13 && !shown(sortCol)) { sortCol = 13; sortDir = -1; applySort(); }
    }
    Array.prototype.forEach.call($("view-switch").children, function (b) {
      b.addEventListener("click", function () { setView(b.getAttribute("data-view")); });
    });
    tools.hidden = false;
    /* The leaderboard opens as the Overview, best Acc_all first. */
    setView("overview");
    sortCol = 13; sortDir = -1;
    applySort();
  }


  /* ---------- Results: the findings' charts, drawn from data.results ---------- */
  var QCOL = { anomaly: 0, law: 4, form: 8 }; /* the table's first cell (Acc_real) of each question; Acc_cf follows it */
  var SERIES_COLORS = ["#1F3A5F", "#6B4FB0", "#A5651A", "#2A8579", "#5F6B76"];
  var KIND_CLASS = { "correct": "k-ok", "real-world answer": "k-real", "other wrong option": "k-other", "abstention or no answer": "k-none" };
  var KIND_LABEL = { "correct": "Correct", "real-world answer": "Real-world answer", "other wrong option": "Other wrong option", "abstention or no answer": "Abstention or no answer" };

  function num(s) { return parseFloat(String(s)); }
  function sortedModels() {
    var names = Object.keys(data.results.models);
    return names.sort(function (a, b) { return num(data.results.models[b].values[12]) - num(data.results.models[a].values[12]); });
  }
  function modelLabel(name) {
    var lab = el("span", "lab");
    var img = el("img", "icon");
    img.src = "static/images/icons/" + data.results.models[name].icon + ".svg";
    img.alt = "";
    lab.appendChild(img);
    lab.appendChild(el("span", "nm", name));
    return lab;
  }
  function axisRow(withLabel) {
    var row = el("div", "crow axis");
    row.setAttribute("aria-hidden", "true");
    row.appendChild(el("span", "lab"));
    var plot = el("div", "plot");
    [0, 25, 50, 75, 100].forEach(function (t) {
      var tk = el("span", "tick", t + "%");
      tk.style.left = t + "%";
      plot.appendChild(tk);
    });
    row.appendChild(plot);
    return row;
  }
  function switcher(box, current, onPick) {
    clear(box);
    QUESTIONS.forEach(function (q) {
      var b = el("button", null, q[1]);
      b.type = "button";
      b.setAttribute("aria-pressed", String(q[0] === current));
      b.addEventListener("click", function () {
        Array.prototype.forEach.call(box.children, function (c) { c.setAttribute("aria-pressed", String(c === b)); });
        onPick(q[0]);
      });
      box.appendChild(b);
    });
  }

  /* Finding 1: Acc_real and Acc_cf of every model, one dumbbell per model */
  function initGap() {
    var card = $("chart-gap"), chart = $("gap-chart");
    function draw(q) {
      clear(chart);
      var names = sortedModels(), qLabel = QUESTIONS.filter(function (x) { return x[0] === q; })[0][1];
      chart.setAttribute("role", "group");
      chart.setAttribute("aria-label", "Dumbbell chart of Acc_real and Acc_cf on " + qLabel + " for " + names.length + " models, from the highest Acc_all to the lowest, on a scale from 0 to 100 percent.");
      chart.appendChild(axisRow());
      names.forEach(function (name) {
        var v = data.results.models[name].values, r = num(v[QCOL[q]]), c = num(v[QCOL[q] + 1]);
        var row = el("div", "crow");
        row.setAttribute("role", "img");
        row.setAttribute("aria-label", name + ": Acc_real " + v[QCOL[q]] + ", Acc_cf " + v[QCOL[q] + 1]);
        row.appendChild(modelLabel(name));
        var plot = el("div", "plot");
        var line = el("span", "link");
        line.style.left = Math.min(r, c) + "%";
        line.style.width = Math.abs(r - c) + "%";
        line.style.transformOrigin = r >= c ? "right" : "left";
        plot.appendChild(line);
        [["real", r, v[QCOL[q]]], ["cf", c, v[QCOL[q] + 1]]].forEach(function (d) {
          var right = d[1] >= (d[0] === "real" ? c : r);
          var dot = el("span", "pt " + d[0]);
          dot.style.left = d[1] + "%";
          dot.style.setProperty("--from", r + "%");
          plot.appendChild(dot);
          var val = el("span", "pv " + d[0] + (right ? " right" : " left"), d[2]);
          val.style.left = d[1] + "%";
          plot.appendChild(val);
        });
        row.appendChild(plot);
        chart.appendChild(row);
      });
    }
    switcher($("gap-switch"), "form", draw);
    draw("form");
    card.hidden = false;
  }

  /* Finding 2 (and the human study) share one hover and focus note */
  function makeTip(card) {
    var tip = card.querySelector(".tip");
    function show(target, text) {
      tip.textContent = text;
      tip.hidden = false;
      var c = card.getBoundingClientRect(), t = target.getBoundingClientRect();
      var x = t.left - c.left + t.width / 2, w = tip.offsetWidth;
      x = Math.max(w / 2 + 6, Math.min(c.width - w / 2 - 6, x));
      tip.style.left = x + "px";
      tip.style.top = (t.top - c.top - tip.offsetHeight - 8) + "px";
    }
    function hide() { tip.hidden = true; }
    return { show: show, hide: hide };
  }

  /* Finding 2: what each model answered on the 1,002 counterfactual images of a question */
  function initBias() {
    var card = $("chart-bias"), chart = $("bias-chart"), tip = makeTip(card);
    var kinds = Object.keys(KIND_CLASS);
    var legend = $("bias-legend");
    legend.setAttribute("aria-hidden", "true");
    kinds.forEach(function (k) {
      var li = el("li");
      li.appendChild(el("i", "swatch " + KIND_CLASS[k]));
      li.appendChild(document.createTextNode(KIND_LABEL[k]));
      legend.appendChild(li);
    });
    function fits() {
      Array.prototype.forEach.call(chart.querySelectorAll(".seg"), function (seg) {
        var t = seg.firstChild;
        if (t) t.style.visibility = seg.clientWidth >= t.offsetWidth + 8 ? "visible" : "hidden";
      });
    }
    function draw(q) {
      clear(chart);
      tip.hide();
      var names = sortedModels(), qLabel = QUESTIONS.filter(function (x) { return x[0] === q; })[0][1];
      chart.setAttribute("role", "group");
      chart.setAttribute("aria-label", "Stacked bars of the answers of " + names.length + " models on the counterfactual images of " + qLabel + ", split into correct, real-world answer, other wrong option, and abstention or no answer, from the highest Acc_all to the lowest.");
      chart.appendChild(axisRow());
      names.forEach(function (name) {
        var a = data.results.answers[name][q];
        var total = kinds.reduce(function (s, k) { return s + a[k]; }, 0);
        var row = el("div", "crow");
        row.appendChild(modelLabel(name));
        var plot = el("div", "plot bars");
        kinds.forEach(function (k) {
          if (!a[k]) return;
          var text = KIND_LABEL[k] + ": " + a[k] + " of " + total.toLocaleString("en-US");
          var seg = el("span", "seg " + KIND_CLASS[k]);
          seg.style.width = (100 * a[k] / total) + "%";
          seg.dataset.count = a[k];
          seg.tabIndex = 0;
          seg.setAttribute("role", "img");
          seg.setAttribute("aria-label", name + ", " + text);
          seg.appendChild(el("span", "sl", (100 * a[k] / total).toFixed(1)));
          seg.addEventListener("mouseenter", function () { tip.show(seg, name + " · " + text); });
          seg.addEventListener("focus", function () { tip.show(seg, name + " · " + text); });
          seg.addEventListener("mouseleave", tip.hide);
          seg.addEventListener("blur", tip.hide);
          plot.appendChild(seg);
        });
        row.appendChild(plot);
        chart.appendChild(row);
      });
      fits();
    }
    switcher($("bias-switch"), "form", draw);
    card.hidden = false;
    draw("form");
    fits();
    window.addEventListener("resize", fits);
  }

  /* Finding 3: Acc_all of the ablation models with the image and with its oracle description */
  function initOracle() {
    var card = $("chart-oracle"), chart = $("oracle-chart"), wrap = $("oracle-table-wrap");
    var models = data.results.oracle;
    chart.setAttribute("role", "group");
    chart.setAttribute("aria-label", "Bars of the Acc_all of " + models.length + " ablation models with the image and with the oracle description, on a scale from 0 to 100 percent.");
    chart.appendChild(axisRow());
    models.forEach(function (m) {
      var row = el("div", "crow tall");
      row.setAttribute("role", "img");
      row.setAttribute("aria-label", m.model + ": Acc_all " + m.image[9] + " with the image, " + m.oracle[9] + " with the oracle description");
      var lab = el("span", "lab");
      var img = el("img", "icon");
      img.src = "static/images/icons/" + m.icon + ".svg";
      img.alt = "";
      lab.appendChild(img);
      lab.appendChild(el("span", "nm", m.model));
      row.appendChild(lab);
      var plot = el("div", "plot");
      [["image", m.image[9]], ["oracle", m.oracle[9]]].forEach(function (d) {
        var bar = el("span", "ob " + d[0]);
        bar.style.width = num(d[1]) + "%";
        plot.appendChild(bar);
        var val = el("span", "ov " + d[0], d[1]);
        val.style.left = num(d[1]) + "%";
        plot.appendChild(val);
      });
      row.appendChild(plot);
      chart.appendChild(row);
    });

    /* The paper's table: the image and the oracle description, three accuracies on each question and Acc_all */
    var t = el("table", "results oracle-table");
    var head = el("thead");
    head.innerHTML = '<tr><th rowspan="2" class="model">Model</th><th rowspan="2" class="variant"></th>' +
      '<th colspan="3">Anomaly</th><th colspan="3">Law</th><th colspan="3">Form</th><th rowspan="2" class="all">Acc<sub>all</sub></th></tr>' +
      '<tr>' + '<th>Acc<sub>real</sub></th><th>Acc<sub>cf</sub></th><th class="both">Acc<sub>both</sub></th>'.repeat(3) + '</tr>';
    t.appendChild(head);
    var body = el("tbody");
    models.forEach(function (m) {
      [["image", "Image"], ["oracle", "Oracle description"]].forEach(function (kind, i) {
        var tr = el("tr");
        if (i === 0) {
          var td = el("td", "model");
          td.rowSpan = 2;
          var ic = el("img", "icon");
          ic.src = "static/images/icons/" + m.icon + ".svg";
          ic.alt = "";
          td.appendChild(ic);
          td.appendChild(document.createTextNode(m.model));
          tr.appendChild(td);
        }
        tr.appendChild(el("td", "variant", kind[1]));
        m[kind[0]].forEach(function (value, j) {
          var cell = el("td", j === 9 ? "all" : j % 3 === 0 ? "gs" : "", value);
          tr.appendChild(cell);
        });
        body.appendChild(tr);
      });
    });
    t.appendChild(body);
    wrap.appendChild(t);
    var toggle = $("oracle-toggle");
    toggle.addEventListener("click", function () {
      var open = wrap.hidden;
      wrap.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    });
    card.hidden = false;
  }

  /* The human study: participants and four models on each question; the bar is multi-turn, the tick single-turn */
  function initHuman() {
    var card = $("chart-human"), chart = $("human-chart"), h = data.results.human;
    var n = $("human-n");
    if (n) n.textContent = h.questionnaires;
    var names = Object.keys(h.rows);
    var measures = [["anomaly", "Anomaly"], ["law", "Law"], ["form", "Form"], ["all", "All"]];
    var legend = $("human-legend");
    legend.setAttribute("aria-hidden", "true");
    names.forEach(function (name, i) {
      var li = el("li");
      var sw = el("i", "swatch");
      sw.style.background = SERIES_COLORS[i];
      li.appendChild(sw);
      li.appendChild(document.createTextNode(name));
      legend.appendChild(li);
    });
    var lm = el("li"); lm.appendChild(el("i", "swatch multi")); lm.appendChild(document.createTextNode("Multi-turn")); legend.appendChild(lm);
    var ls = el("li"); ls.appendChild(el("i", "swatch single")); ls.appendChild(document.createTextNode("Single-turn")); legend.appendChild(ls);

    chart.setAttribute("role", "group");
    chart.setAttribute("aria-label", "Grouped bars of Acc_both on Anomaly, Law and Form and of Acc_all for the participants and four models; each model's bar is multi-turn and the tick on it is single-turn, on a scale from 0 to 100 percent.");
    var yaxis = el("div", "yaxis");
    yaxis.setAttribute("aria-hidden", "true");
    [0, 25, 50, 75, 100].forEach(function (t) {
      var s = el("span", null, t + "%");
      s.style.bottom = t + "%";
      yaxis.appendChild(s);
    });
    var groups = el("div", "hgroups");
    var xaxis = el("div", "xaxis");
    xaxis.setAttribute("aria-hidden", "true");
    [0, 25, 50, 75, 100].forEach(function (t) {
      var s = el("span", null, t + "%");
      s.style.left = t + "%";
      xaxis.appendChild(s);
    });
    groups.appendChild(xaxis);
    measures.forEach(function (m) {
      var g = el("div", "hgroup");
      g.appendChild(el("p", "hg-title", m[1]));
      var bars = el("div", "hbars");
      names.forEach(function (name, i) {
        var person = name === "Human";
        var multi = person ? h.rows[name].person[m[0]] : h.rows[name].multi[m[0]];
        var single = person ? null : h.rows[name].single[m[0]];
        var bar = el("div", "hbar");
        bar.setAttribute("role", "img");
        bar.setAttribute("aria-label", name + ", " + m[1] + ": " + (person ? multi : "multi-turn " + multi + ", single-turn " + single));
        bar.style.setProperty("--c", SERIES_COLORS[i]);
        bar.appendChild(el("span", "hb-name", name));
        var track = el("span", "hb-track");
        var fill = el("span", "hb-fill");
        fill.style.setProperty("--v", num(multi) + "%");
        track.appendChild(fill);
        var val = el("span", "hb-val", multi);
        val.style.setProperty("--v", num(multi) + "%");
        track.appendChild(val);
        if (single !== null) {
          var tick = el("span", "hb-tick");
          tick.style.setProperty("--s", num(single) + "%");
          track.appendChild(tick);
          var sv = el("span", "hb-sv", single);
          sv.style.setProperty("--s", num(single) + "%");
          track.appendChild(sv);
        }
        bar.appendChild(track);
        bars.appendChild(bar);
      });
      g.appendChild(bars);
      groups.appendChild(g);
    });
    chart.appendChild(yaxis);
    chart.appendChild(groups);
    card.hidden = false;
    /* A single-turn value goes beside its tick, on the side that has room for it. */
    function placeSingles() {
      Array.prototype.forEach.call(chart.querySelectorAll(".hbar"), function (bar) {
        var sv = bar.querySelector(".hb-sv"), track = bar.querySelector(".hb-track");
        if (!sv || getComputedStyle(bar).display !== "grid") { if (sv) sv.classList.remove("after"); return; }
        sv.classList.remove("after");
        if (sv.getBoundingClientRect().left < track.getBoundingClientRect().left + 2) sv.classList.add("after");
      });
    }
    placeSingles();
    window.addEventListener("resize", placeSingles);
  }

  /* ---------- Header: a faint field of stars, and depth when the pointer moves or the page scrolls ---------- */
  function initSky() {
    var stars = $("stars");
    if (!band || !stars || !stars.getContext) return;
    var ctx = stars.getContext("2d"), field = [], w = 0, h = 0, dpr = 1;
    function seed() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = band.clientWidth;
      h = band.clientHeight;
      stars.width = Math.round(w * dpr);
      stars.height = Math.round(h * dpr);
      field = [];
      for (var i = Math.round(w * h / 5200); i > 0; i--) {
        field.push({ x: Math.random() * w, y: Math.random() * h, r: 0.35 + Math.pow(Math.random(), 3) * 1.2,
                     a: 0.15 + Math.random() * 0.5, s: 0.3 + Math.random() * 1.2, p: Math.random() * 6.2832 });
      }
    }
    /* Now and then a shooting star crosses the upper part of the sky */
    var meteor = null, nextMeteor = 2500;
    function paintMeteor(t) {
      if (!meteor && t > nextMeteor) {
        var angle = 0.32 + Math.random() * 0.25;
        meteor = { x: Math.random() * w * 0.7, y: Math.random() * h * 0.2, dx: Math.cos(angle), dy: Math.sin(angle), t0: t };
      }
      if (!meteor) return;
      var k = (t - meteor.t0) / 900;
      if (k >= 1) { meteor = null; nextMeteor = t + 6000 + Math.random() * 8000; return; }
      var travel = 620 * k, tail = 130 * Math.sin(Math.PI * Math.min(1, k * 1.2));
      var hx = meteor.x + meteor.dx * travel, hy = meteor.y + meteor.dy * travel;
      var g = ctx.createLinearGradient(hx, hy, hx - meteor.dx * tail, hy - meteor.dy * tail);
      g.addColorStop(0, "rgba(235, 242, 255, 0.85)");
      g.addColorStop(1, "rgba(235, 242, 255, 0)");
      ctx.globalAlpha = Math.sin(Math.PI * k);
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - meteor.dx * tail, hy - meteor.dy * tail);
      ctx.stroke();
    }
    function paint(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#DCE8FF";
      for (var i = 0; i < field.length; i++) {
        var s = field[i];
        ctx.globalAlpha = reduceMotion ? s.a : s.a * (0.55 + 0.45 * Math.sin(t / 1000 * s.s + s.p));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, 6.2832);
        ctx.fill();
      }
      if (!reduceMotion) paintMeteor(t);
    }
    function reseed() { seed(); paint(window.performance ? performance.now() : 0); }
    reseed();
    if ("ResizeObserver" in window) new ResizeObserver(reseed).observe(band);
    else window.addEventListener("resize", reseed);
    if (reduceMotion) return;

    /* Three depths: the stars move least with the pointer and lag most behind the scroll; the orbits and the header
       content move together, so that the holes in the orbits stay on the text. Only wide screens, where the first
       screen is one window tall, shift the content. */
    var grid = document.querySelector(".hero-grid"), slider = $("slider"), frame = $("slider-frame");
    var wide = window.matchMedia("(min-width: 961px)");
    var aim = { x: 0, y: 0 }, at = { x: 0, y: 0 }, tilt = { x: 0, y: 0 }, onFrame = false, held = false;
    var inView = true, running = false, last = -1000, lift = 0;
    band.addEventListener("mousemove", function (e) {
      aim.x = e.clientX / window.innerWidth - 0.5;
      aim.y = e.clientY / window.innerHeight - 0.5;
      onFrame = frame.contains(e.target);
    });
    band.addEventListener("mouseleave", function () { aim.x = 0; aim.y = 0; onFrame = false; });
    frame.addEventListener("pointerdown", function () { held = true; });
    window.addEventListener("pointerup", function () { held = false; });
    function tick(t) {
      if (!inView) { running = false; return; }
      requestAnimationFrame(tick);
      at.x += (aim.x - at.x) * 0.06;
      at.y += (aim.y - at.y) * 0.06;
      var flat = onFrame || held || !wide.matches;
      tilt.x += ((flat ? 0 : aim.x) - tilt.x) * 0.08;
      tilt.y += ((flat ? 0 : aim.y) - tilt.y) * 0.08;
      slider.style.transform = Math.abs(tilt.x) + Math.abs(tilt.y) < 0.002 ? "" :
        "rotateY(" + (tilt.x * 9).toFixed(2) + "deg) rotateX(" + (-tilt.y * 6).toFixed(2) + "deg)";
      var y = Math.min(window.pageYOffset, band.offsetHeight);
      lift = wide.matches ? y * 0.25 : 0;
      grid.style.transform = lift ? "translateY(" + lift.toFixed(1) + "px)" : "";
      if (orbits) orbits.style.transform = "translate(" + (-at.x * 18).toFixed(1) + "px," + (lift - at.y * 12).toFixed(1) + "px)";
      stars.style.transform = "translate(" + (-at.x * 8).toFixed(1) + "px," + (y * 0.45 - at.y * 6).toFixed(1) + "px)";
      if (t - last > 33) { last = t; paint(t); }
    }
    function start() { if (!running) { running = true; requestAnimationFrame(tick); } }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; if (inView) start(); }).observe(band);
    }
    start();
  }

  /* ---------- Entrances: blocks rise into place, the release totals count up and the charts draw themselves,
     each the first time it comes into view ---------- */
  var RISE = "main h2.text, main h2.text + p.text, .abstract, .vd, .quiz, main figure.wide, .stats, #table-scroll, .finding";
  function onFirstView(node, threshold, fn) {
    new IntersectionObserver(function (entries, obs) {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      fn();
    }, { threshold: threshold, rootMargin: "0px 0px -6% 0px" }).observe(node);
  }
  function initEntrances() {
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    Array.prototype.forEach.call(document.querySelectorAll(RISE), function (node) {
      node.classList.add("rise");
      onFirstView(node, 0.08, function () { node.classList.add("is-in"); });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".stats .value"), function (v) {
      var final = v.textContent, n = parseInt(final.replace(/,/g, ""), 10);
      if (!(n > 0)) return;
      v.textContent = "0";
      onFirstView(v, 0.6, function () {
        var t0 = null;
        function step(t) {
          if (t0 === null) t0 = t;
          var k = Math.min(1, (t - t0) / 1400);
          v.textContent = k < 1 ? Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString("en-US") : final;
          if (k < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".chart-card"), function (card) {
      if (card.hidden) return;
      Array.prototype.forEach.call(card.querySelectorAll(".crow:not(.axis), .hbar"), function (row, i) { row.style.setProperty("--i", i); });
      card.classList.add("pre");
      onFirstView(card, 0.25, function () {
        card.classList.add("drawing");
        requestAnimationFrame(function () { card.classList.remove("pre"); });
        setTimeout(function () { card.classList.remove("drawing"); }, 3000);
      });
    });
  }

  function initCharts() {
    if (!data.results) return;
    initGap();
    initBias();
    initOracle();
    initHuman();
  }

  initTable();
  initOrbits();
  initSky();
  try {
    data = JSON.parse($("site-data").textContent);
  } catch (error) {
    data = null;
  }
  if (data) {
    initSlider();
    initDeduction();
    initQuiz();
    initCharts();
  }
  initEntrances();
})();
