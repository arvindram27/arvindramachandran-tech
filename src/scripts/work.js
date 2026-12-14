(function () {
  var cleanups = [];

  function init() {
    for (var c = 0; c < cleanups.length; c++) cleanups[c]();
    cleanups = [];

    if (!document.documentElement.classList.contains("motion")) return;

    var panels = document.querySelectorAll("[data-typing]");
    if (!panels.length || !("IntersectionObserver" in window)) return;

    for (var p = 0; p < panels.length; p++) {
      var cleanup = initPanel(panels[p]);
      if (cleanup) cleanups.push(cleanup);
    }
  }

  function initPanel(panel) {
    var queries = panel.querySelectorAll(".q[data-type]");
    var kvRows = panel.querySelectorAll(".kv");
    var units = [];
    var i;

    if (queries.length) {
      for (i = 0; i < queries.length; i++) {
        units.push({
          typeEl: queries[i],
          revealEl: queries[i].nextElementSibling,
          measureEl: queries[i],
          full: queries[i].getAttribute("data-type"),
        });
      }
    } else if (kvRows.length) {
      for (i = 0; i < kvRows.length; i++) {
        var label = kvRows[i].querySelector(".k");
        if (!label) continue;
        units.push({
          typeEl: label,
          revealEl: kvRows[i].querySelector(".v"),
          measureEl: kvRows[i],
          full: label.textContent,
        });
      }
    }

    if (!units.length) return null;

    for (i = 0; i < units.length; i++) {
      if (units[i].revealEl) units[i].revealEl.style.opacity = "0";
    }

    var ready = false, started = false, cancelled = false, done = false, vio = null, pio = null;
    var timers = [];

    // Reserve every line or row at its final height first, so typing cannot
    // reflow the panel or shift anything below it, at any width.
    function reserve() {
      if (cancelled) return;
      for (var i = 0; i < units.length; i++) {
        units[i].typeEl.textContent = units[i].full;
        units[i].measureEl.style.minHeight = units[i].measureEl.offsetHeight + "px";
      }
      for (var k = 0; k < units.length; k++) {
        units[k].typeEl.textContent = "";
      }
      ready = true;
      if (started) run();
    }

    // If this panel leaves the viewport mid reveal, finish it in one go: no
    // work runs off screen, and it is never left half typed for the next visit.
    function finish() {
      if (done) return;
      done = true;
      cancelled = true;
      for (var i = 0; i < units.length; i++) {
        units[i].typeEl.textContent = units[i].full;
        if (units[i].revealEl) {
          units[i].revealEl.style.transition = "none";
          units[i].revealEl.style.opacity = "1";
        }
      }
      if (vio) vio.disconnect();
    }

    function typeLine(el, str, complete) {
      var shown = -1, start = 0;
      function frame(ts) {
        if (cancelled) return;
        if (!start) start = ts;
        var n = Math.min(str.length, Math.floor((ts - start) / 18));
        if (n !== shown) {
          shown = n;
          el.textContent = str.slice(0, n);
        }
        if (n < str.length) {
          requestAnimationFrame(frame);
        } else {
          complete();
        }
      }
      requestAnimationFrame(frame);
    }

    function run() {
      if (!ready || cancelled) return;
      var index = 0;
      (function next() {
        if (cancelled || index >= units.length) return;
        var unit = units[index];
        typeLine(unit.typeEl, unit.full, function () {
          if (cancelled) return;
          if (unit.revealEl) {
            unit.revealEl.style.transition = "opacity .3s ease";
            unit.revealEl.style.opacity = "1";
          }
          index++;
          timers.push(setTimeout(next, 200));
        });
      })();
    }

    pio = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !started) {
            started = true;
            pio.disconnect();
            run();
          }
        });
      },
      { threshold: 0.15 },
    );
    pio.observe(panel);

    vio = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting && started && !done) {
            finish();
          }
        });
      },
      { threshold: 0 },
    );
    vio.observe(panel);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (!cancelled) reserve();
      });
    } else {
      reserve();
    }

    return function () {
      cancelled = true;
      done = true;
      if (pio) pio.disconnect();
      if (vio) vio.disconnect();
      for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      timers = [];
    };
  }

  document.addEventListener("astro:page-load", init);
})();
