(function () {
  if (!document.documentElement.classList.contains("motion")) return;

  var panel = document.querySelector("[data-typing]");
  if (!panel || !("IntersectionObserver" in window)) return;
  var queries = panel.querySelectorAll(".q[data-type]");
  var rows = panel.querySelectorAll(".r");
  if (!queries.length) return;
  var full = [];
  for (var q = 0; q < queries.length; q++) {
    full.push(queries[q].getAttribute("data-type"));
  }
  for (var r = 0; r < rows.length; r++) {
    rows[r].style.opacity = "0";
  }

  var ready = false, started = false, cancelled = false, done = false, vio = null;

  // Reserve each query line at its final height first, so typing can never
  // reflow the panel or shift anything below it, at any width.
  function reserve() {
    for (var i = 0; i < queries.length; i++) {
      queries[i].textContent = full[i];
      queries[i].style.minHeight = queries[i].offsetHeight + "px";
    }
    for (var k = 0; k < queries.length; k++) {
      queries[k].textContent = "";
    }
    ready = true;
    if (started) run();
  }

  // If the panel leaves the viewport mid reveal, finish it in one go: no work
  // runs off screen, and it is never left half typed for the next visit.
  function finish() {
    if (done) return;
    done = true;
    cancelled = true;
    for (var i = 0; i < queries.length; i++) {
      queries[i].textContent = full[i];
    }
    for (var r = 0; r < rows.length; r++) {
      rows[r].style.transition = "none";
      rows[r].style.opacity = "1";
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
      if (cancelled || index >= queries.length) return;
      var el = queries[index];
      typeLine(el, full[index], function () {
        if (cancelled) return;
        var row = el.nextElementSibling;
        if (row) {
          row.style.transition = "opacity .3s ease";
          row.style.opacity = "1";
        }
        index++;
        setTimeout(next, 200);
      });
    })();
  }

  var pio = new IntersectionObserver(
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
    document.fonts.ready.then(reserve);
  } else {
    reserve();
  }
})();
