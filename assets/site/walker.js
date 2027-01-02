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
  // The back button can bring this page back with the menu still on the language they left for.
  window.addEventListener("pageshow", function () {
    $$("[data-lang-menu]").forEach(function (menu) {
      $$("option", menu).forEach(function (opt) { if (opt.defaultSelected) { menu.value = opt.value; } });
    });
  });

  $$("[data-lang-link]").forEach(function (link) {
    link.addEventListener("click", function () {
      try { localStorage.setItem("lang", link.getAttribute("data-lang-link")); } catch (e) { /* private mode */ }
    });
  });

  /* ───────── Nav background on scroll ───────── */
  var nav = $("[data-nav]");
  var onScroll = function () { nav.classList.toggle("is-scrolled", window.scrollY > 24); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.requestAnimationFrame(onScroll);

  /* ───────── Section links that don't fit ─────────
     Some languages' links are too long for one line on narrower desktops, so
     the nav switches to the phone menu (.is-compact) whenever it overflows. */
  var navInner = $(".nav-inner"), navLinks = $(".nav-links");
  var fitNav = function () {
    if (!navInner || !navLinks) { return; }
    var wasOpen = nav.classList.contains("is-open");
    nav.classList.remove("is-compact");
    if (window.innerWidth > 880 && (navInner.scrollWidth > navInner.clientWidth || navLinks.offsetHeight > 48)) {
      nav.classList.add("is-compact");
    } else if (wasOpen && window.innerWidth > 880) {
      nav.classList.remove("is-open");
      var btn = $("[data-nav-menu]"); if (btn) { btn.setAttribute("aria-expanded", "false"); }
    }
  };
  fitNav();
  window.addEventListener("resize", fitNav);
  // The web fonts load from stylesheets applied after the page, so remeasure whenever any font finishes loading.
  if (document.fonts) {
    if (document.fonts.ready) { document.fonts.ready.then(fitNav); }
    if (document.fonts.addEventListener) { document.fonts.addEventListener("loadingdone", fitNav); }
  }

  /* ───────── Walker Pro ad ─────────
     Its own typeface is only worth downloading once someone scrolls near it. */
  var proAd = $("#pro");
  if (proAd) {
    if ("IntersectionObserver" in window) {
      var proIO = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { proAd.classList.add("pro-fonts"); proIO.disconnect(); }
      }, { rootMargin: "800px 0px" });
      proIO.observe(proAd);
    } else {
      proAd.classList.add("pro-fonts");
    }
  }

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

  /* ───────── Setup guide: pick your watch, see only its steps ─────────
     README.md has one "####" section per family of watches that share the same menus, each after an
     <a name="install-<family>"> marker; _data/install_watches.yml says which watches use which family. */
  var guide = $("[data-guide]");
  var guideSource = $("[data-guide-source]");
  var watchData = $("[data-guide-watches]");
  if (guide && guideSource && watchData) {
    var familyWatches = {};
    try { familyWatches = JSON.parse(watchData.textContent) || {}; } catch (e) { /* leave the plain guide */ }
    var guideFamilies = [], cur = null, pendingAnchors = [], extras = [];
    Array.prototype.slice.call(guideSource.children).forEach(function (el) {
      var anchors = $$("a[name]", el);
      if (el.tagName === "P" && anchors.length && !el.textContent.trim()) {
        anchors.forEach(function (a) { pendingAnchors.push(a.getAttribute("name")); });
        return;
      }
      if (el.tagName === "H4") {
        var key = null;
        pendingAnchors.forEach(function (n) {
          var k = n.replace(/^install-/, "");
          if (!key && familyWatches[k]) { key = k; }
        });
        cur = { key: key, title: el.innerHTML, nodes: [], anchors: pendingAnchors };
        pendingAnchors = [];
        guideFamilies.push(cur);
        return;
      }
      if (el.tagName === "OL" && cur && !cur.nodes.length) { cur.nodes.push(el); return; }
      // Anything after a family's steps (the phone note, the tip) is shown under the list.
      cur = null;
      if (pendingAnchors.length) { el.id = el.id || pendingAnchors[0]; pendingAnchors = []; }
      extras.push(el);
    });

    if (guideFamilies.length > 1) {
      var STORE_KEY = "walker.watch";
      var label = function (name, fallback) { return guide.getAttribute("data-pick-" + name) || fallback; };
      var familyOf = {};
      Object.keys(familyWatches).forEach(function (k) {
        familyWatches[k].forEach(function (w) { familyOf[w] = k; });
      });

      var pick = document.createElement("div");
      pick.className = "guide-pick";
      var pickLabel = document.createElement("label");
      pickLabel.htmlFor = "guide-watch";
      pickLabel.textContent = label("label", "Your watch");
      var pickSelect = document.createElement("select");
      pickSelect.id = "guide-watch";
      var promptOpt = document.createElement("option");
      promptOpt.value = "";
      promptOpt.textContent = label("prompt", "Choose your watch");
      pickSelect.appendChild(promptOpt);
      // Watches sorted by name and grouped by series ("fēnix 7 Pro" goes under fēnix).
      var names = Object.keys(familyOf).sort(function (a, b) {
        return a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });
      });
      var groups = [], byKey = {};
      names.forEach(function (n) {
        var series = n.split(" ")[0];
        var k = series.toLowerCase();
        if (!byKey[k]) { byKey[k] = { label: series, list: [] }; groups.push(byKey[k]); }
        byKey[k].list.push(n);
      });
      var option = function (n) { var o = document.createElement("option"); o.value = n; o.textContent = n; return o; };
      groups.forEach(function (g) {
        if (g.list.length === 1) { pickSelect.appendChild(option(g.list[0])); return; }
        var og = document.createElement("optgroup");
        og.label = g.label;
        g.list.forEach(function (n) { og.appendChild(option(n)); });
        pickSelect.appendChild(og);
      });
      var result = document.createElement("p");
      result.className = "guide-result";
      result.setAttribute("aria-live", "polite");
      pick.appendChild(pickLabel); pick.appendChild(pickSelect); pick.appendChild(result);

      var list = document.createElement("div");
      list.className = "guide-families";
      guideFamilies.forEach(function (f) {
        var d = document.createElement("details");
        d.className = "guide-family";
        if (f.key) { d.setAttribute("data-guide-family", f.key); }
        // Keep the README anchors (#install-va4, #othermodels…) alive as targets.
        if (f.anchors.length) { d.id = f.anchors[0]; }
        f.anchors.slice(1).forEach(function (n) { var a = document.createElement("a"); a.id = n; d.appendChild(a); });
        var s = document.createElement("summary");
        s.innerHTML = "<span>" + f.title + "</span>";
        var plus = document.createElement("span");
        plus.className = "guide-plus";
        plus.setAttribute("aria-hidden", "true");
        s.appendChild(plus);
        d.appendChild(s);
        f.nodes.forEach(function (n) { d.appendChild(n); });
        f.el = d;
        list.appendChild(d);
      });

      var show = function (name) {
        var family = familyOf[name];
        guideFamilies.forEach(function (f) {
          var mine = !!family && f.key === family;
          f.el.hidden = !!family && !mine;
          f.el.open = mine;
        });
        result.textContent = family ? label("result", "These are the steps for your %watch%.").replace("%watch%", name) : "";
        guide.classList.toggle("is-chosen", !!family);
      };

      pickSelect.addEventListener("change", function () {
        try {
          if (pickSelect.value) { localStorage.setItem(STORE_KEY, pickSelect.value); }
          else { localStorage.removeItem(STORE_KEY); }
        } catch (e) { /* private mode */ }
        show(pickSelect.value);
      });

      guideSource.innerHTML = "";
      guideSource.appendChild(pick);
      guideSource.appendChild(list);
      extras.forEach(function (el) { el.classList.add("guide-note"); guideSource.appendChild(el); });
      guideSource.classList.add("is-enhanced");

      var saved = null;
      try { saved = localStorage.getItem(STORE_KEY); } catch (e) { /* private mode */ }
      if (saved && familyOf[saved]) { pickSelect.value = saved; show(saved); }

      // Links to a family's old anchor (#install-va4) open that family's steps.
      var fromHash = function () {
        var h = location.hash.slice(1);
        try { h = decodeURIComponent(h); } catch (e) { /* leave malformed fragments as-is */ }
        for (var i = 0; i < guideFamilies.length; i++) {
          if (guideFamilies[i].anchors.indexOf(h) !== -1) {
            if (guideFamilies[i].el.hidden) { pickSelect.value = ""; show(""); }
            guideFamilies[i].el.open = true;
            guideFamilies[i].el.scrollIntoView({ block: "start" });
            return;
          }
        }
      };
      fromHash();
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
    // How people write watches: "fenix7", "venu3s", "fr965", "Garmin fenix 8".
    var wordsOf = function (s) {
      return fold(s).replace(/\bfr(?=\s?\d)/g, "forerunner ").replace(/([a-z]{3,})(?=\d)/g, "$1 ").split(" ")
        .filter(function (w) { return w && w !== "garmin"; });
    };
    // A word finds what it starts, but "4" on its own is a model, never the size in "47mm".
    var starts = function (token, word) { return token.indexOf(word) === 0 && !(word.length === 1 && /^\d+mm$/.test(token)); };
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
      var typed = !!search.value.trim(), words = wordsOf(search.value);
      deviceList.classList.toggle("is-collapsed", !expanded && !typed);
      var any = false;
      families.forEach(function (fam) {
        var famHit = 0;
        fam.items.forEach(function (it) {
          // Every search word must start one of the words in "family model".
          var tokens = (fam.name + " " + it.text).split(" ");
          var hit = words.length > 0 && words.every(function (w) {
            return tokens.some(function (t) { return starts(t, w); });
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

  /* ───────── Usage statistics opt-out ─────────
     The analytics script (i.unreasonablypopular.com/s.js) handles the clicks itself; this
     only shows which state the visitor is in. When that script is blocked,
     nothing is counted, so there is nothing to opt out of. */
  var privacy = $("[data-privacy]");
  if (privacy) {
    var showPrivacy = function () {
      var usage = window.usage, out = !usage || usage.isOptedOut();
      $("[data-privacy-out]", privacy).hidden = out;
      $("[data-privacy-in]", privacy).hidden = !usage || !out;
    };
    privacy.addEventListener("click", function (e) {
      if (e.target.closest("a[data-analytics-opt-out], a[data-analytics-opt-in]")) { e.preventDefault(); showPrivacy(); }
    });
    showPrivacy();
  }
})();
