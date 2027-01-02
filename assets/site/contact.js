/* The "Get in touch" form in the Support section. It posts to the contact Worker (contact-worker/ in this repo,
   at walker-api.unreasonablypopular.com), which checks the Cloudflare Turnstile token and emails the message and attachments to
   walker@unreasonablypopular.com. Turnstile is invisible: its script loads only when the form comes near the screen or is
   touched, and its check runs when Send is pressed. Every word shown comes from #contact-messages, so it is in
   the page's language. */
(function () {
  "use strict";

  var form = document.getElementById("contact-form");
  if (!form || !window.fetch || !window.FormData) { return; }

  var ENDPOINT = "https://walker-api.unreasonablypopular.com/contact";
  var EMAIL = /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:]{2,}$/;
  var SITE_KEY = "0x4AAAAAAGnwbzVOeuitJWCA";
  // Cloudflare's test key, which always passes, for previews on this computer (the real key only works on the site)
  var TEST_SITE_KEY = "1x00000000000000000000AA";
  var LOCAL = ["localhost", "127.0.0.1"].indexOf(location.hostname) !== -1;
  var MAX_FILES = 5;
  var MAX_BYTES = 10 * 1024 * 1024;
  var EXTENSIONS = /\.(jpe?g|png|gif|webp|heic|heif|bmp|tiff?|mp4|mov|m4v|webm|pdf|txt|log|csv|json|fit|gpx|tcx|zip)$/i;
  var WATCH_KEY = "walker.watch"; // shared with the setup guide's "Your watch" picker in walker.js

  var $ = function (id) { return document.getElementById(id); };
  var sent = $("contact-sent");
  var errorBox = $("contact-error");
  var sendButton = $("contact-send");
  var fileInput = $("contact-files");
  var fileList = $("contact-file-list");
  var drop = form.querySelector(".drop");
  var watchSelect = $("contact-watch");
  var messages = $("contact-messages");
  var say = function (key) {
    var el = messages.querySelector('[data-msg="' + key + '"]');
    return el ? el.textContent : key;
  };

  var files = [];
  var widgetId = null;
  var pendingToken = null;

  /* ───────── Watches ─────────
     The same list as the setup guide's picker, sorted and grouped by series. The watch chosen there is preselected. */
  var touched = false;
  (function () {
    var data = document.querySelector("[data-guide-watches]");
    var families = {};
    try { families = JSON.parse(data.textContent) || {}; } catch (e) { return; }
    var names = [];
    Object.keys(families).forEach(function (k) {
      families[k].forEach(function (w) { if (names.indexOf(w) === -1) { names.push(w); } });
    });
    names.sort(function (a, b) { return a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }); });
    var groups = [], byKey = {};
    names.forEach(function (n) {
      var series = n.split(" ")[0], k = series.toLowerCase();
      if (!byKey[k]) { byKey[k] = { label: series, list: [] }; groups.push(byKey[k]); }
      byKey[k].list.push(n);
    });
    var option = function (n) { var o = document.createElement("option"); o.value = n; o.textContent = n; return o; };
    var other = watchSelect.querySelector("[data-other]");
    groups.forEach(function (g) {
      if (g.list.length === 1) { watchSelect.insertBefore(option(g.list[0]), other); return; }
      var og = document.createElement("optgroup");
      og.label = g.label;
      g.list.forEach(function (n) { og.appendChild(option(n)); });
      watchSelect.insertBefore(og, other);
    });
  })();
  function preselect(name) {
    if (touched || !name) { return; }
    for (var i = 0; i < watchSelect.options.length; i++) {
      if (watchSelect.options[i].value === name) { watchSelect.selectedIndex = i; return; }
    }
  }
  function preselectSaved() {
    try { preselect(localStorage.getItem(WATCH_KEY)); } catch (e) { /* private mode */ }
  }
  preselectSaved();
  watchSelect.addEventListener("change", function () { touched = true; });
  document.addEventListener("change", function (event) {
    if (event.target && event.target.id === "guide-watch") { preselect(event.target.value); }
  });

  /* ───────── Attachments ─────────
     Chosen with the button or dropped on it, listed with a Remove button each. */
  function formatSize(bytes) {
    return bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + " KB" : (bytes / 1024 / 1024).toFixed(1) + " MB";
  }

  function renderFiles() {
    fileList.innerHTML = "";
    files.forEach(function (file, index) {
      var li = document.createElement("li");
      var name = document.createElement("span");
      name.className = "file-name";
      name.dir = "auto"; // a Latin file name on a right-to-left page still cuts off at its end
      name.textContent = file.name;
      var size = document.createElement("span");
      size.className = "file-size";
      size.dir = "ltr";
      size.textContent = formatSize(file.size);
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "file-remove";
      remove.setAttribute("aria-label", say("remove") + " " + file.name);
      remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      remove.addEventListener("click", function () {
        files.splice(index, 1);
        renderFiles();
        fileInput.focus();
      });
      li.appendChild(name); li.appendChild(size); li.appendChild(remove);
      fileList.appendChild(li);
    });
    fileList.hidden = files.length === 0;
  }

  function addFiles(list) {
    var incoming = Array.prototype.filter.call(list, function (f) {
      return !files.some(function (g) { return g.name === f.name && g.size === f.size; });
    });
    if (incoming.some(function (f) { return !EXTENSIONS.test(f.name); })) { return showError("type"); }
    var next = files.concat(incoming);
    var total = next.reduce(function (sum, f) { return sum + f.size; }, 0);
    if (next.length > MAX_FILES || total > MAX_BYTES) { return showError("too_big"); }
    hideError();
    files = next;
    renderFiles();
  }

  fileInput.addEventListener("change", function () {
    addFiles(fileInput.files);
    fileInput.value = "";
  });
  ["dragenter", "dragover"].forEach(function (type) {
    drop.addEventListener(type, function (event) { event.preventDefault(); drop.classList.add("is-over"); });
  });
  ["dragleave", "drop"].forEach(function (type) {
    drop.addEventListener(type, function () { drop.classList.remove("is-over"); });
  });
  drop.addEventListener("drop", function (event) {
    event.preventDefault();
    addFiles(event.dataTransfer.files);
  });

  // A field marked as missing is cleared as soon as it's filled in
  form.addEventListener("input", function (event) {
    var el = event.target;
    if (el.hasAttribute("aria-invalid") && el.value.trim()) { el.removeAttribute("aria-invalid"); }
  });

  function showError(key) {
    errorBox.textContent = say(key);
    errorBox.hidden = false;
  }
  function hideError() { errorBox.hidden = true; }

  /* ───────── Turnstile ───────── */
  var turnstileReady = null, patience = null;
  function refuse() {
    if (pendingToken) { pendingToken.reject(new Error("captcha")); }
    return true;
  }
  function loadTurnstile() {
    if (turnstileReady) { return turnstileReady; }
    turnstileReady = new Promise(function (resolve, reject) {
      window.onWalkerTurnstile = resolve;
      var script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onWalkerTurnstile";
      script.async = true;
      script.onerror = function () { reject(new Error("turnstile")); };
      document.head.appendChild(script);
    }).then(function () {
      widgetId = window.turnstile.render("#contact-turnstile", {
        sitekey: LOCAL ? TEST_SITE_KEY : SITE_KEY,
        action: "contact",
        execution: "execute",
        appearance: "interaction-only",
        language: document.documentElement.lang || "auto",
        callback: function (token) { if (pendingToken) { pendingToken.resolve(token); } },
        "error-callback": refuse,
        "timeout-callback": refuse,
        "unsupported-callback": refuse,
        // It wants a click after all, so they take as long as they need
        "before-interactive-callback": function () { clearTimeout(patience); },
        "expired-callback": function () { window.turnstile.reset(widgetId); },
      });
    });
    turnstileReady.catch(function () { turnstileReady = null; });
    return turnstileReady;
  }
  var warm = function () { loadTurnstile().catch(function () { /* retried on Send */ }); };
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { warm(); io.disconnect(); }
    }, { rootMargin: "400px" });
    io.observe(form);
  }
  form.addEventListener("focusin", warm, { once: true });

  function getToken() {
    // Some blockers leave the check loading for ever: give up on it, so the form can say so
    var tooLong = new Promise(function (resolve, reject) {
      patience = setTimeout(function () { reject(new Error("captcha")); }, 30000);
    });
    return Promise.race([tooLong, loadTurnstile().then(function () {
      var existing = window.turnstile.getResponse(widgetId);
      if (existing && !window.turnstile.isExpired(widgetId)) { return existing; }
      return new Promise(function (resolve, reject) {
        pendingToken = { resolve: resolve, reject: reject };
        window.turnstile.execute("#contact-turnstile");
      });
    })]).finally(function () { clearTimeout(patience); pendingToken = null; });
  }

  /* ───────── Sending ─────────
     Both labels sit in the button all the time, one hidden, so it keeps its width while sending. */
  var idle = sendButton.querySelector(".send-idle"), busyLabel = sendButton.querySelector(".send-busy");
  function setBusy(busy) {
    sendButton.disabled = busy;
    sendButton.classList.toggle("is-busy", busy);
    idle.setAttribute("aria-hidden", String(busy));
    busyLabel.setAttribute("aria-hidden", String(!busy));
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    hideError();
    var data = new FormData(form);
    var missing = false;
    Array.prototype.forEach.call(form.querySelectorAll("[required]"), function (field) {
      var empty = !field.value.trim();
      if (empty) { field.setAttribute("aria-invalid", "true"); missing = true; } else { field.removeAttribute("aria-invalid"); }
    });
    if (missing) {
      showError("required");
      form.querySelector("[aria-invalid]").focus();
      return;
    }
    var emailField = $("contact-email");
    // Same rule as the Worker (contact-worker/src/index.js), which also wants a dot in the domain
    if (!emailField.checkValidity() || !EMAIL.test(emailField.value.trim())) {
      emailField.setAttribute("aria-invalid", "true");
      showError("email");
      emailField.focus();
      return;
    }

    setBusy(true);
    getToken().then(function (token) {
      data.set("cf-turnstile-response", token);
      data.set("page", location.href);
      files.forEach(function (file) { data.append("attachment", file, file.name); });
      return fetch(ENDPOINT, { method: "POST", body: data }).then(function (response) {
        return response.json().catch(function () { return { ok: false, error: "failed" }; });
      }, function () { return { ok: false, error: "offline" }; });
    }, function () {
      return { ok: false, error: "captcha" };
    }).then(function (result) {
      var known = { captcha: "captcha", too_big: "too_big", rate: "rate", invalid: "required", offline: "offline" };
      if (window.usage) { window.usage.track("form_submit", { form: "contact", outcome: result.ok ? "sent" : known[result.error] ? result.error : "failed" }); }
      if (!result.ok) {
        showError(known[result.error] || "failed");
        return;
      }
      form.reset();
      touched = false;
      preselectSaved();
      files = [];
      renderFiles();
      form.hidden = true;
      sent.hidden = false;
      sent.focus();
    }).finally(function () {
      setBusy(false);
      if (widgetId != null) { window.turnstile.reset(widgetId); }
    });
  });

  $("contact-again").addEventListener("click", function () {
    sent.hidden = true;
    form.hidden = false;
    $("contact-message").focus();
  });
})();
