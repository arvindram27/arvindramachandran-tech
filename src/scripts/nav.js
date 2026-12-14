(function () {
  var root = document.documentElement;
  var mq = window.matchMedia("(max-width: 900px)");
  var TOP_SHOW = 4, MIN_DELTA = 4, HIDE_AFTER = 80;
  var top = null;
  var nav = null;
  var lastY = window.scrollY;
  var ticking = false;

  function measure() {
    if (!top || !nav || !mq.matches) return;
    root.style.setProperty("--brand-h", top.getBoundingClientRect().height.toFixed(2) + "px");
    root.style.setProperty("--nav-h", nav.getBoundingClientRect().height.toFixed(2) + "px");
  }

  function show() {
    if (!top || !nav) return;
    top.dataset.tucked = "false";
    nav.removeAttribute("inert");
  }

  function tuck() {
    if (!top || !nav) return;
    top.dataset.tucked = "true";
    nav.setAttribute("inert", "");
  }

  function update() {
    ticking = false;
    if (!top || !nav) return;
    if (!mq.matches) {
      show();
      lastY = window.scrollY;
      return;
    }
    var y = window.scrollY;
    if (y <= TOP_SHOW) {
      show();
      lastY = y;
      return;
    }
    var delta = y - lastY;
    if (Math.abs(delta) < MIN_DELTA) return;
    if (delta > 0 && y > HIDE_AFTER) {
      tuck();
    } else {
      show();
    }
    lastY = y;
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }

  function onResize() {
    measure();
    update();
  }

  function init() {
    top = document.querySelector(".top");
    nav = top ? top.querySelector(".nav") : null;
    lastY = window.scrollY;
    ticking = false;
    if (!top || !nav) return;
    measure();
    update();
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  window.addEventListener("load", measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if (mq.addEventListener) {
    mq.addEventListener("change", function () {
      measure();
      update();
    });
  }

  document.addEventListener("astro:page-load", init);
})();
