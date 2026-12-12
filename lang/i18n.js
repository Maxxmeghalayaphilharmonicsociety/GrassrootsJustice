/* Grassroots Justice: language switcher.
   English is the page itself. Khasi, Hindi, Bengali and Manipuri (Meiteilon in Latin script) live in lang/kha.js, lang/hi.js, lang/bn.js and lang/mni.js,
   each a map from a key (the data-i18n attribute on an element) to that element's translated HTML.
   A key missing from a language falls back to English, so a translation can be fixed one line at a time.
   The choice is saved in localStorage; ?lang=kha|hi|bn|mni|en in the URL also sets it. */
(function () {
  var LANGS = { en: "English", kha: "Khasi", hi: "हिन्दी", bn: "বাংলা", mni: "Manipuri" };
  var SHORT = { en: "EN", kha: "KHA", hi: "हिं", bn: "বাং", mni: "MNI" };
  var HTML_LANG = { en: "en", kha: "kha", hi: "hi", bn: "bn", mni: "mni-Latn" };
  var KEY = "gj-lang";
  var dict = {};        // dict[lang][key] -> HTML
  var en = {};          // English for keys registered by the page script (GJT)
  var root = document.documentElement;
  var lang = "en";

  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function saved() {
    var q = /[?&]lang=([a-z]+)/.exec(location.search);
    if (q && LANGS[q[1]]) { store(q[1]); return q[1]; }
    try { var v = localStorage.getItem(KEY); if (v && LANGS[v]) return v; } catch (e) {}
    return "en";
  }
  function fill(str, vars) {
    return vars ? str.replace(/\{([\w-]+)\}/g, function (m, k) { return k in vars ? vars[k] : m; }) : str;
  }

  // Used by the page script for text it writes itself (errors, tree labels, toasts).
  window.GJT = function (key, english, vars) {
    if (!(key in en)) en[key] = english;
    var d = dict[lang];
    return fill((d && d[key] != null) ? d[key] : english, vars);
  };

  // English source of an element, with elements that scripts update (by id) kept as {id} slots.
  function source(el) {
    if (el._gjEn == null) {
      var k = el.getAttribute("data-i18n");
      if (k in en) { el._gjEn = en[k]; el._gjSlots = {}; }
      else {
        var slots = {}, c = el.cloneNode(true);
        Array.prototype.forEach.call(c.querySelectorAll("[id]"), function (n) {
          var live = el.querySelector("#" + CSS.escape(n.id));
          slots[n.id] = live;
          n.replaceWith(document.createTextNode("{" + n.id + "}"));
        });
        el._gjEn = c.innerHTML; el._gjSlots = slots;
      }
    }
    return el._gjEn;
  }
  function render(el, html) {
    var slots = el._gjSlots || {}, ids = Object.keys(slots);
    if (!ids.length) { if (el.innerHTML !== html) el.innerHTML = html; return; }
    el.innerHTML = html.replace(/\{([\w-]+)\}/g, function (m, id) {
      return slots[id] ? '<i data-gj-slot="' + id + '"></i>' : m;
    });
    ids.forEach(function (id) {
      var ph = el.querySelector('[data-gj-slot="' + id + '"]');
      if (ph) ph.replaceWith(slots[id]);
    });
  }
  function attr(el, name, data) {
    var k = el.getAttribute(data), store = "_gj_" + name;
    if (el[store] == null) el[store] = (k in en) ? en[k] : el.getAttribute(name);
    var d = dict[lang], v = (d && d[k] != null) ? d[k] : el[store];
    el.setAttribute(name, v);
  }

  function apply() {
    var d = dict[lang] || {};
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n]"), function (el) {
      var src = source(el), k = el.getAttribute("data-i18n");
      render(el, (lang !== "en" && d[k] != null) ? d[k] : src);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n-aria]"), function (el) { attr(el, "aria-label", "data-i18n-aria"); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n-title]"), function (el) { attr(el, "title", "data-i18n-title"); });
    if (document._gjTitle == null) document._gjTitle = document.title;
    document.title = (lang !== "en" && d["meta.title"]) || document._gjTitle;
    var badge = document.querySelector(".tree-badge"), scene = document.querySelector(".tree-scene");
    if (badge && scene) badge.textContent = scene.getAttribute("data-state") === "bloom"
      ? GJT("js.badgeBloom", "Shared by formula") : GJT("js.badgeDry", "Decided in Shillong");
    root.lang = HTML_LANG[lang];
    root.setAttribute("data-lang", lang);
    var sel = document.getElementById("lang-select"), cur = document.getElementById("lang-current");
    if (sel) sel.value = lang;
    if (cur) { cur.textContent = LANGS[lang]; cur.setAttribute("data-short", SHORT[lang]); }
    try { dispatchEvent(new Event("gj:lang")); } catch (e) {}
    root.classList.remove("gj-loading");
  }

  var loading = {};
  function load(l, done) {
    if (l === "en" || dict[l]) return done();
    if (loading[l]) return loading[l].push(done);
    loading[l] = [done];
    var s = document.createElement("script");
    s.src = "lang/" + l + ".js?v=1";
    s.onerror = function () { root.classList.remove("gj-loading"); loading[l] = null; };
    document.head.appendChild(s);
  }
  // Called by each language file.
  window.GJ_I18N = {
    add: function (l, map) {
      dict[l] = map;
      var q = loading[l] || []; loading[l] = null;
      q.forEach(function (f) { f(); });
    }
  };

  function set(l) {
    if (!LANGS[l]) l = "en";
    store(l);
    load(l, function () { lang = l; if (ready) apply(); });
  }

  var ready = false;
  var initial = saved();
  if (initial !== "en") {
    root.classList.add("gj-loading");               // hide the English flash for a returning reader
    setTimeout(function () { root.classList.remove("gj-loading"); }, 2500);
    load(initial, function () { lang = initial; if (ready) apply(); });
  }
  root.lang = HTML_LANG[initial];

  function init() {
    ready = true;
    var sel = document.getElementById("lang-select");
    if (sel) sel.addEventListener("change", function () { set(sel.value); });
    if (lang !== "en" || initial === "en") apply();
  }
  // Run after the page script (a module, which runs before DOMContentLoaded) has drawn the tree.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
