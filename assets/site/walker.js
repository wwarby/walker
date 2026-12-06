(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ───────── Language menus ─────────
     Remember the choice so automatic language detection never overrides it. */
  $$("[data-lang-menu]").forEach(function (menu) {
    menu.addEventListener("change", function () {
      var opt = menu.options[menu.selectedIndex];
      try { localStorage.setItem("lang", opt.getAttribute("data-code")); } catch (e) { /* private mode */ }
      window.location.href = menu.value + location.hash;
    });
  });

  /* ───────── Nav background on scroll ───────── */
  var nav = $("[data-nav]");
  var onScroll = function () { nav.classList.toggle("is-scrolled", window.scrollY > 24); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.requestAnimationFrame(onScroll);

  /* ───────── Phone menu for the section links ───────── */
  var menuBtn = $("[data-nav-menu]");
  if (menuBtn) {
    var setMenu = function (open) {
      nav.classList.toggle("is-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
    };
    menuBtn.addEventListener("click", function () {
      var open = menuBtn.getAttribute("aria-expanded") !== "true";
      setMenu(open);
      // The links come before the button in the markup, so move focus into them or Tab would skip them.
      if (open) { $(".nav-links a").focus({ preventScroll: true }); }
    });
    $$(".nav-links a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); menuBtn.focus(); }
    });
    document.addEventListener("click", function (e) { if (!nav.contains(e.target)) { setMenu(false); } });
  }

  /* ───────── Live watch simulation ─────────
     Mirrors the real Walker layout; numbers tick along like a walk in progress. */
  var watches = $$("[data-watch]");
  var KM_PER_MI = 1.609344;
  var state = {
    elapsed: 23 * 60 + 31,      // seconds
    distKm: (23 * 60 + 31) / 742, // gives an average of 12:22 /km
    paceSecKm: 735,             // 12:15 /km
    hr: 106,
    steps: 2331,
    stepsToday: 7490,
    stepGoal: 10000,
    cal: 135,
    calToday: 1742,
    calAcc: 0,
    stepAcc: 0,
    miles: false
  };
  var hour12 = false;
  try { hour12 = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12 === true; } catch (e) {}

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function mmss(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ":" + pad(sec % 60); }
  function clock() {
    var d = new Date(), h = d.getHours();
    var suffix = "";
    if (hour12) { suffix = h < 12 ? "am" : "pm"; h = h % 12 || 12; }
    return h + ":" + pad(d.getMinutes()) + suffix;
  }

  function render() {
    var unit = state.miles ? "mi" : "km";
    var f = state.miles ? KM_PER_MI : 1;
    var avg = state.elapsed / state.distKm * f;
    var values = {
      clock: clock(),
      avg: mmss(avg) + "/" + unit,
      dist: (state.distKm / f).toFixed(2) + unit,
      pace: mmss(state.paceSecKm * f),
      hr: String(state.hr),
      timer: mmss(state.elapsed),
      steps: String(Math.floor(state.steps)),
      stepsToday: String(Math.floor(state.stepsToday)),
      cal: String(state.cal),
      calToday: String(state.calToday)
    };
    var goalW = Math.min(1, state.stepsToday / state.stepGoal) * 260;
    watches.forEach(function (w) {
      $$("[data-v]", w).forEach(function (el) {
        var k = el.getAttribute("data-v");
        if (k === "goal") { el.setAttribute("width", goalW.toFixed(1)); }
        else if (values[k] !== undefined && el.textContent !== values[k]) { el.textContent = values[k]; }
      });
    });
  }

  function tick() {
    state.elapsed += 1;
    // Wander gently around a relaxed walking pace and heart rate.
    state.paceSecKm = Math.max(690, Math.min(780, state.paceSecKm + (Math.random() - 0.5) * 8));
    if (Math.random() < 0.3) { state.hr = Math.max(101, Math.min(112, state.hr + (Math.random() < 0.5 ? -1 : 1))); }
    state.distKm += 1 / state.paceSecKm;
    var s = 1.7 + Math.random() * 0.2; // ~108 steps per minute
    state.steps += s; state.stepsToday += s;
    state.calAcc += 1;
    if (state.calAcc >= 11) { state.calAcc = 0; state.cal += 1; state.calToday += 1; }
    render();
  }

  var simTimer = null;
  if (watches.length) {
    render();
    // Runs live unless the visitor prefers reduced motion; the Demo toggle pauses/resumes it.
    if (!reduceMotion) { simTimer = setInterval(tick, 1000); }
    else {
      var simBtn = $("[data-sim-toggle]");
      if (simBtn) { simBtn.setAttribute("aria-pressed", "true"); var sv = $(".toggle-v", simBtn); sv.textContent = sv.getAttribute("data-on"); }
    }
  }

  /* ───────── Settings toggles ───────── */
  $$("[data-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var on = btn.getAttribute("aria-pressed") !== "true";
      var key = btn.getAttribute("data-toggle");
      btn.setAttribute("aria-pressed", String(on));
      var v = $(".toggle-v", btn);
      v.textContent = v.getAttribute(on ? "data-on" : "data-off");
      if (key === "miles") { state.miles = on; render(); }
      else if (key === "paused") {
        if (on && simTimer) { clearInterval(simTimer); simTimer = null; }
        if (!on && !simTimer) { simTimer = setInterval(tick, 1000); }
      }
      else {
        var cls = key === "light" ? "is-light" : "is-zone";
        watches.forEach(function (w) { w.classList.toggle(cls, on); });
      }
    });
  });

  /* ───────── Explore: highlight a region of the screen ───────── */
  var exploreList = $("[data-explore]");
  var exploreWatch = $(".watch--explore");
  if (exploreList && exploreWatch) {
    var buttons = $$("button[data-region]", exploreList);
    var current = -1, timer = null, userTook = false;
    exploreList.parentNode.setAttribute("data-ready", "");

    var setRegion = function (i) {
      current = i;
      buttons.forEach(function (b, j) { b.classList.toggle("is-active", j === i); b.setAttribute("aria-pressed", String(j === i)); });
      var region = i >= 0 ? buttons[i].getAttribute("data-region") : null;
      exploreWatch.classList.toggle("is-focus", !!region);
      $$("[data-r]", exploreWatch).forEach(function (g) { g.classList.toggle("is-on", g.getAttribute("data-r") === region); });
    };
    var stopAuto = function () { userTook = true; if (timer) { clearInterval(timer); timer = null; } };

    buttons.forEach(function (b, i) {
      b.addEventListener("click", function () { stopAuto(); setRegion(i); });
      b.addEventListener("mouseenter", function () { if (window.matchMedia("(hover: hover)").matches) { stopAuto(); setRegion(i); } });
      b.addEventListener("focus", function () { stopAuto(); setRegion(i); });
    });

    setRegion(0);
    if (!reduceMotion && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting && !userTook && !timer) {
            timer = setInterval(function () { setRegion((current + 1) % buttons.length); }, 2600);
          } else if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
        });
      }, { threshold: 0.35 }).observe(exploreList);
    }
  }

  /* ───────── Setup guide: turn the README's per-model sections into tabs ───────── */
  var guideSource = $("[data-guide-source]");
  if (guideSource) {
    var groups = [], cur = null, pendingAnchors = [], tip = null;
    Array.prototype.slice.call(guideSource.children).forEach(function (el) {
      var anchors = $$("a[name]", el);
      if (el.tagName === "P" && anchors.length && !el.textContent.trim()) {
        anchors.forEach(function (a) { pendingAnchors.push(a.getAttribute("name")); });
        return;
      }
      if (el.tagName === "H4") {
        cur = { title: el.textContent.trim(), nodes: [el], anchors: pendingAnchors };
        pendingAnchors = [];
        groups.push(cur);
        return;
      }
      if (el.tagName === "BLOCKQUOTE") { tip = el; return; }
      if (cur) { cur.nodes.push(el); }
    });

    if (groups.length > 1) {
      var ui = document.createElement("div");
      ui.className = "guide-ui";
      var tabs = document.createElement("div");
      tabs.className = "guide-tabs";
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-orientation", "vertical");
      var panel = document.createElement("div");
      panel.className = "guide-panel";
      panel.setAttribute("role", "tabpanel");
      panel.id = "guide-panel";
      panel.tabIndex = 0;
      // Phones: a native picker in place of the tab list (CSS shows one or the other).
      var pick = document.createElement("div");
      pick.className = "guide-pick";
      var pickLabel = document.createElement("label");
      pickLabel.htmlFor = "guide-select";
      pickLabel.textContent = $("[data-guide]").getAttribute("data-label-pick") || "Your watch";
      var pickSelect = document.createElement("select");
      pickSelect.id = "guide-select";
      pick.appendChild(pickLabel); pick.appendChild(pickSelect);
      pickSelect.addEventListener("change", function () { select(Number(pickSelect.value), false); });

      ui.appendChild(pick); ui.appendChild(tabs); ui.appendChild(panel);

      var tabEls = groups.map(function (g, i) {
        var t = document.createElement("button");
        t.type = "button";
        t.className = "guide-tab";
        t.id = "guide-tab-" + i;
        t.setAttribute("role", "tab");
        t.setAttribute("aria-controls", "guide-panel");
        var label = g.title.replace(/^Option [A-Z]:\s*/i, "").replace(/^Using the\s+/i, "");
        // The phone-app method is the easiest; English marks it "(recommended)", translations don't need to.
        var rec = /\(recommended\)/i.test(label) || g.anchors.indexOf("install-phone-app") !== -1;
        label = label.replace(/\s*\(recommended\)/i, "");
        t.textContent = label;
        if (rec) { var r = document.createElement("span"); r.className = "rec"; r.textContent = $("[data-guide]").getAttribute("data-label-easiest") || "Easiest"; t.appendChild(r); }
        var opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = label;
        pickSelect.appendChild(opt);
        t.addEventListener("click", function () { select(i, true); });
        t.addEventListener("keydown", function (e) {
          var n = null;
          if (e.key === "ArrowDown" || e.key === "ArrowRight") { n = (i + 1) % groups.length; }
          if (e.key === "ArrowUp" || e.key === "ArrowLeft") { n = (i - 1 + groups.length) % groups.length; }
          if (n !== null) { e.preventDefault(); select(n, true); tabEls[n].focus(); }
        });
        tabs.appendChild(t);
        return t;
      });

      // Keep the README anchors (#install-va4, #othermodels…) alive as invisible targets.
      var anchorHost = document.createElement("div");
      groups.forEach(function (g) {
        g.anchors.forEach(function (name) { var a = document.createElement("a"); a.id = name; anchorHost.appendChild(a); });
      });

      var select = function (i, fromUser) {
        tabEls.forEach(function (t, j) {
          t.setAttribute("aria-selected", String(j === i));
          t.tabIndex = j === i ? 0 : -1;
        });
        panel.setAttribute("aria-labelledby", tabEls[i].id);
        pickSelect.value = String(i);
        panel.innerHTML = "";
        groups[i].nodes.forEach(function (n) { panel.appendChild(n.cloneNode(true)); });
        if (tip) { var tc = tip.cloneNode(true); tc.classList.add("guide-tip"); panel.appendChild(tc); }
        if (fromUser && window.matchMedia("(max-width: 860px)").matches) {
          panel.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        }
      };

      guideSource.innerHTML = "";
      guideSource.appendChild(anchorHost);
      guideSource.appendChild(ui);

      var fromHash = function () {
        var h = location.hash.slice(1);
        try { h = decodeURIComponent(h); } catch (e) { /* leave malformed fragments as-is */ }
        for (var i = 0; i < groups.length; i++) {
          if (groups[i].anchors.indexOf(h) !== -1) {
            select(i, false);
            $("[data-guide]").scrollIntoView({ block: "start" });
            return true;
          }
        }
        return false;
      };
      if (!fromHash()) { select(0, false); }
      window.addEventListener("hashchange", fromHash);
    }
  }

  /* ───────── Languages marquee pause ───────── */
  var langsPause = $("[data-langs-pause]");
  if (langsPause) {
    langsPause.addEventListener("click", function () {
      var paused = langsPause.getAttribute("aria-pressed") !== "true";
      langsPause.setAttribute("aria-pressed", String(paused));
      langsPause.textContent = langsPause.getAttribute(paused ? "data-label-play" : "data-label-pause");
      langsPause.closest(".langs").classList.toggle("is-paused", paused);
    });
  }

  /* ───────── Supported devices search ───────── */
  var search = $("[data-device-search]");
  if (search) {
    var fold = function (s) {
      return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    };
    var families = $$("[data-family]").map(function (f) {
      var name = fold(f.getAttribute("data-family"));
      return {
        el: f, name: name,
        items: $$("li", f).map(function (li) { return { el: li, text: fold(li.textContent) }; })
      };
    });
    var empty = $("[data-devices-empty]");

    // Phones: start with the list folded to a few families (CSS only folds it on narrow screens).
    var deviceList = $("[data-devices]");
    var expanded = false;
    var more = document.createElement("button");
    more.type = "button";
    more.className = "devices-more";
    more.textContent = (deviceList.getAttribute("data-label-show-all") || "Show all %count% watches").replace("%count%", $$("li", deviceList).length);
    deviceList.parentNode.insertBefore(more, deviceList.nextSibling);
    deviceList.classList.add("is-collapsed");
    more.addEventListener("click", function () { expanded = true; deviceList.classList.remove("is-collapsed"); });

    search.addEventListener("input", function () {
      var q = fold(search.value);
      deviceList.classList.toggle("is-collapsed", !expanded && !q);
      var words = q ? q.split(" ") : [];
      var any = false;
      families.forEach(function (fam) {
        var famHit = 0;
        fam.items.forEach(function (it) {
          // Every search word must start one of the words in "family model".
          var tokens = (fam.name + " " + it.text).split(" ");
          var hit = words.length > 0 && words.every(function (w) {
            return tokens.some(function (t) { return t.indexOf(w) === 0; });
          });
          it.el.classList.toggle("is-match", hit);
          it.el.hidden = words.length > 0 && !hit;
          if (hit) { famHit++; }
        });
        fam.el.hidden = words.length > 0 && famHit === 0;
        if (!words.length || famHit) { any = true; }
      });
      empty.hidden = any;
    });
  }
})();
