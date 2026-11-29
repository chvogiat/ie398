(function () {
  "use strict";
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* theme ---------------------------------------------------------------- */
  $("#theme-btn").addEventListener("click", function () {
    var dark = root.dataset.theme === "dark" ||
      (!root.dataset.theme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.theme = dark ? "light" : "dark";
    localStorage.setItem("ie398-theme", root.dataset.theme);
  });
  if (!root.dataset.theme && window.matchMedia("(prefers-color-scheme: dark)").matches) root.dataset.theme = "dark";

  /* mobile menu ---------------------------------------------------------- */
  var side = $("#sidebar"), scrim = $("#scrim");
  function menu(open) { side.classList.toggle("open", open); scrim.classList.toggle("open", open); }
  $("#menu-btn").addEventListener("click", function () { menu(!side.classList.contains("open")); });
  scrim.addEventListener("click", function () { menu(false); });
  var cur = $(".sidebar [aria-current]");
  if (cur) cur.scrollIntoView({ block: "center" });

  /* slide toggles -------------------------------------------------------- */
  function setSlide(btn, open) {
    var frame = btn.closest(".frame"), body = $(".frame-body", frame);
    var fig = $(":scope > figure.slide-inline", body);
    if (open && !fig) {
      fig = document.createElement("figure");
      fig.className = "slide slide-inline";
      fig.innerHTML = '<img src="' + btn.dataset.src + '" alt="Slide ' + btn.dataset.n + '" loading="lazy">' +
        "<figcaption>Slide " + btn.dataset.n + "</figcaption>";
      body.insertBefore(fig, body.firstChild);
    }
    if (fig) fig.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  $$(".slide-toggle").forEach(function (b) {
    b.addEventListener("click", function () { setSlide(b, b.getAttribute("aria-expanded") !== "true"); });
  });
  function allSlides(on) {
    root.dataset.slides = on ? "all" : "";
    localStorage.setItem("ie398-slides", on ? "all" : "");
    $$(".slide-toggle").forEach(function (b) { setSlide(b, on); });
  }
  $("#slides-btn").addEventListener("click", function () { allSlides(root.dataset.slides !== "all"); });
  if (root.dataset.slides === "all") allSlides(true);

  /* lightbox ------------------------------------------------------------- */
  var lb = $("#lightbox"), lbImg = $("img", lb);
  document.addEventListener("click", function (e) {
    var img = e.target.closest("figure.slide img");
    if (img) { lbImg.src = img.src; lbImg.alt = img.alt; lb.hidden = false; }
  });
  lb.addEventListener("click", function () { lb.hidden = true; });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { lb.hidden = true; closeSearch(); menu(false); }
  });

  /* re-scroll to the anchor once math has been typeset (layout shifts) */
  if (location.hash) {
    var fix = function () { var el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el) el.scrollIntoView(); };
    var wait = setInterval(function () {
      if (window.MathJax && MathJax.startup && MathJax.startup.promise) {
        clearInterval(wait); MathJax.startup.promise.then(fix);
      }
    }, 100);
    setTimeout(function () { clearInterval(wait); }, 8000);
  }

  /* scrollspy for "On this page" ----------------------------------------- */
  var links = $$(".toc a");
  if (links.length && "IntersectionObserver" in window) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var targets = Object.keys(map).map(function (id) { return document.getElementById(id); }).filter(Boolean);
    var active = null;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          if (active) active.classList.remove("active");
          active = map[en.target.id];
          active.classList.add("active");
          var box = active.closest(".toc");
          var r = active.getBoundingClientRect(), br = box.getBoundingClientRect();
          if (r.top < br.top + 40 || r.bottom > br.bottom - 40) box.scrollTop += r.top - br.top - br.height / 2;
        }
      });
    }, { rootMargin: "-70px 0px -70% 0px" });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* search --------------------------------------------------------------- */
  var input = $("#search"), out = $("#search-results"), data = null, sel = -1;
  function load(cb) {
    if (data) return cb();
    var s = document.createElement("script");
    s.src = "assets/search-index.js";
    s.onload = function () { data = window.IE398_SEARCH; cb(); };
    document.head.appendChild(s);
  }
  function esc(t) { return t.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function norm(t) { return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function snippet(text, terms) {
    var n = norm(text), i = -1;
    for (var k = 0; k < terms.length && i < 0; k++) i = n.indexOf(terms[k]);
    var start = Math.max(0, i - 60), s = text.slice(start, start + 180);
    var h = esc((start ? "…" : "") + s + (start + 180 < text.length ? "…" : ""));
    terms.forEach(function (t) {
      if (t.length < 3) return;
      h = h.replace(new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
    });
    return h;
  }
  function closeSearch() { out.classList.remove("open"); sel = -1; }
  function search() {
    var q = norm(input.value.trim());
    if (q.length < 2) { closeSearch(); return; }
    var terms = q.split(/\s+/).filter(Boolean);
    var res = [];
    data.items.forEach(function (it) {
      var t = norm(it.t), x = norm(it.x), score = 0;
      for (var k = 0; k < terms.length; k++) {
        var inT = t.indexOf(terms[k]) >= 0, inX = x.indexOf(terms[k]) >= 0;
        if (!inT && !inX) return;
        score += inT ? 5 : 1;
      }
      if (t.indexOf(q) >= 0) score += 10;
      res.push([score, it]);
    });
    res.sort(function (a, b) { return b[0] - a[0] || a[1].c - b[1].c; });
    res = res.slice(0, 30);
    if (!res.length) { out.innerHTML = '<div class="sr-empty">No matches in the notes.</div>'; out.classList.add("open"); return; }
    out.innerHTML = res.map(function (r) {
      var it = r[1], ch = data.chapters[it.c];
      return '<a href="' + ch.slug + ".html#" + it.id + '"><div class="sr-ch">Chapter ' + it.c + " · " + esc(ch.title) +
        '</div><div class="sr-t">' + esc(it.t || "(untitled slide)") + '</div><div class="sr-x">' + snippet(it.x, terms) + "</div></a>";
    }).join("");
    sel = -1;
    out.classList.add("open");
  }
  var timer;
  input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { load(search); }, 120); });
  input.addEventListener("focus", function () { load(function () { if (input.value) search(); }); });
  input.addEventListener("keydown", function (e) {
    var items = $$("a", out);
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (sel >= 0) items[sel].classList.remove("active");
      sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[sel].classList.add("active");
      items[sel].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      (items[sel] || items[0]).click();
    }
  });
  document.addEventListener("click", function (e) { if (!e.target.closest(".search")) closeSearch(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== input && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault(); input.focus();
    }
  });
})();
