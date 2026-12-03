/* COSMOS project page: image slider, law playground, quiz, results table, BibTeX copy.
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
  function link(href, text) {
    var a = el("a", null, text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  /* Original image: "<title>" by <author>, <license>, source; modified. */
  function renderCredit(node, c) {
    clear(node);
    node.appendChild(document.createTextNode("Original image: “" + c.title + "” by " + c.author + ", "));
    node.appendChild(c.license_url ? link(c.license_url, c.license) : document.createTextNode(c.license));
    node.appendChild(document.createTextNode(", "));
    node.appendChild(link(c.source_url, "source"));
    node.appendChild(document.createTextNode("; modified."));
  }

  /* ---------- Header: the mirrored orbits ---------- */
  var orbits = $("orbits"), band = $("band");
  /* Centre the orbits on the slider and cut holes in them where the header text is, so that they run only through the free parts of the band and behind the slider. */
  function placeOrbits() {
    if (!orbits || !band) return;
    var frame = $("slider-frame");
    var b = band.getBoundingClientRect(), f = frame.getBoundingClientRect();
    if (!f.width) return;
    var svg = orbits.firstElementChild;
    var left = f.left - b.left + f.width / 2 - 1100, top = f.top - b.top + f.height / 2 - 450;
    svg.style.left = left + "px";
    svg.style.top = top + "px";
    var holes = $("orbit-holes");
    while (holes.firstChild) holes.removeChild(holes.firstChild);
    function hole(r, pad) {
      var rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", r.left - b.left - left - pad);
      rect.setAttribute("y", r.top - b.top - top - pad);
      rect.setAttribute("width", r.width + 2 * pad);
      rect.setAttribute("height", r.height + 2 * pad);
      rect.setAttribute("rx", 12);
      holes.appendChild(rect);
    }
    hole(document.querySelector(".hero").getBoundingClientRect(), 22);
    hole(document.querySelector(".see .kicker").getBoundingClientRect(), 10);
    var below = document.querySelector(".see .hint").getBoundingClientRect(), last = document.getElementById("hero-credit").getBoundingClientRect();
    hole({ left: Math.min(below.left, last.left), top: below.top, width: Math.max(below.width, last.width), height: last.bottom - below.top }, 10);
  }
  function initOrbits() {
    var sr = $("sat-real"), sc = $("sat-cf");
    window.addEventListener("resize", placeOrbits);
    window.addEventListener("load", placeOrbits);
    placeOrbits();
    if (reduceMotion) return;
    var a = 0;
    (function orbit() {
      a += 0.0035;
      sr.setAttribute("cx", -1040 * Math.cos(a)); sr.setAttribute("cy", -330 * Math.sin(a));
      sc.setAttribute("cx", 1040 * Math.cos(a)); sc.setAttribute("cy", -330 * Math.sin(a));
      requestAnimationFrame(orbit);
    })();
  }

  /* ---------- See: the split slider ---------- */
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
    renderCredit($("hero-credit"), data.hero.credit);
    root.hidden = false;

    var pos = 50;
    function set(p) {
      pos = Math.max(0, Math.min(100, p));
      frame.style.setProperty("--pos", pos + "%");
      handle.setAttribute("aria-valuenow", String(Math.round(pos)));
      handle.setAttribute("aria-valuetext", Math.round(pos) + "% real image");
      gtReal.classList.toggle("on", pos >= 50);
      gtCf.classList.toggle("on", pos <= 50);
    }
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
        requestAnimationFrame(frameStep);
      }, { threshold: 0.6 }).observe(frame);
    }
  }

  /* ---------- Change: the playground ---------- */
  function initPlayground() {
    var chips = $("pg-phenomena"), forms = $("pg-forms");
    var img = $("pg-image");
    var cur = 0, form = 0;

    function formLabel(im) { return im.role === "real" ? "Real" : im.modification; }

    function show() {
      var p = data.playground[cur], im = p.images[form];
      if (!reduceMotion && img.getAttribute("src")) {
        img.parentNode.style.backgroundImage = "url(\"" + img.getAttribute("src") + "\")";
        img.classList.remove("xf");
        void img.offsetWidth;
        img.classList.add("xf");
      }
      img.src = im.src;
      img.alt = p.phenomenon + ", " + (im.role === "real" ? "real image" : "counterfactual image, " + im.modification.toLowerCase());
      $("pg-question").textContent = p.question;
      var ans = $("pg-answer");
      ans.textContent = im.answer;
      ans.className = "pg-answer " + (im.role === "real" ? "is-real" : "is-cf");
      img.parentNode.className = "pg-stage " + (im.role === "real" ? "is-real" : "is-cf");
      renderCredit($("pg-credit"), p.credit);
      Array.prototype.forEach.call(forms.children, function (b, i) { b.setAttribute("aria-pressed", String(i === form)); });
    }
    function buildForms() {
      clear(forms);
      data.playground[cur].images.forEach(function (im, i) {
        var b = el("button", im.role === "real" ? "seg seg-real" : "seg seg-cf", formLabel(im));
        b.type = "button";
        b.addEventListener("click", function () { form = i; show(); });
        forms.appendChild(b);
      });
    }
    function choose(i) {
      cur = i;
      form = 0;
      Array.prototype.forEach.call(chips.children, function (b, j) { b.setAttribute("aria-pressed", String(j === i)); });
      buildForms();
      show();
    }
    data.playground.forEach(function (p, i) {
      var b = el("button", "chip-btn");
      b.type = "button";
      b.appendChild(el("span", "chip-name", p.phenomenon));
      b.appendChild(el("span", "chip-disc", p.discipline));
      b.addEventListener("click", function () { choose(i); });
      chips.appendChild(b);
    });
    $("playground").hidden = false;
    choose(0);
  }

  /* ---------- Test: the quiz ---------- */
  var quiz, state, lastQuizSrc = "", enter = "";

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
    side.appendChild(ctxCard);

    var qhead = el("div", "q-head");
    qhead.appendChild(el("p", "pg-label", qlabel + " question"));
    var marks = el("span", "q-marks");
    marks.setAttribute("aria-hidden", "true");
    QUESTIONS.forEach(function (q, i) {
      marks.appendChild(el("i", i < state.q || (i === state.q && answered) ? "done" : i === state.q ? "cur" : ""));
    });
    qhead.appendChild(marks);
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
    var credit = el("p", "credit");
    renderCredit(credit, item.credit);
    body.appendChild(credit);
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

    /* Blue for Acc_real and red for Acc_cf: tint the headings and draw a bar under each value from the number in the cell. */
    for (var g = 0; g < 3; g++) {
      headRows[1].cells[g * 4].classList.add("r");
      headRows[1].cells[g * 4 + 1].classList.add("c");
    }
    modelRows.forEach(function (row) {
      for (var g = 0; g < 3; g++) {
        [[g * 4 + 1, "bar-r"], [g * 4 + 2, "bar-c"]].forEach(function (m) {
          var td = row.cells[m[0]], v = parseFloat(td.textContent);
          if (isNaN(v)) return;
          td.classList.add("bar", m[1]);
          td.style.setProperty("--v", String(Math.max(0, Math.min(100, v))));
        });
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
        h.btn.dataset.dir = on ? (sortDir > 0 ? "↑" : "↓") : "";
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
      var shown = function (col) { return v === "all" || col === 0 || col === 13 || Math.ceil(col / 4) === Number(v); };
      Array.prototype.forEach.call(table.rows, function (row) {
        if (row.classList.contains("group")) return;
        var cells = row.cells;
        if (row.parentNode === table.tHead) {
          if (row === headRows[0]) {
            /* Model, three group headers, All */
            for (var g = 1; g <= 3; g++) cells[g].hidden = !(v === "all" || Number(v) === g);
          } else {
            for (var k = 0; k < cells.length; k++) cells[k].hidden = !shown(k + 1);
          }
        } else {
          for (var c = 0; c < cells.length; c++) cells[c].hidden = !shown(c);
        }
      });
      table.querySelectorAll("tr.group td").forEach(function (td) {
        td.colSpan = v === "all" ? 14 : 7;
      });
      if (sortCol > 0 && sortCol < 13 && !shown(sortCol)) paperOrder();
    }
    Array.prototype.forEach.call($("view-switch").children, function (b) {
      b.addEventListener("click", function () { setView(b.getAttribute("data-view")); });
    });
    tools.hidden = false;
    mark();
  }

  /* ---------- BibTeX copy ---------- */
  function initBibtex() {
    $("copy-bibtex").addEventListener("click", function () {
      var button = this;
      var entry = $("bibtex-text");
      function select() {
        var range = document.createRange();
        range.selectNodeContents(entry);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        button.textContent = "Press Ctrl+C";
      }
      try {
        navigator.clipboard.writeText(entry.textContent).then(function () { button.textContent = "Copied"; }, select);
      } catch (error) {
        select();
      }
    });
  }

  initBibtex();
  initTable();
  initOrbits();
  try {
    data = JSON.parse($("site-data").textContent);
  } catch (error) {
    data = null;
  }
  if (data) {
    initSlider();
    initPlayground();
    initQuiz();
  }
})();
