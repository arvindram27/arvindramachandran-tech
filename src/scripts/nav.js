(function () {
  var top = document.querySelector('.top');
  if (!top) return;
  var nav = top.querySelector('.nav');
  if (!nav) return;

  var root = document.documentElement;
  var mq = window.matchMedia('(max-width: 900px)');
  var TOP_SHOW = 4, MIN_DELTA = 4, HIDE_AFTER = 80;
  var lastY = window.scrollY, ticking = false;

  function measure() {
    if (!mq.matches) return;
    root.style.setProperty('--brand-h', top.getBoundingClientRect().height.toFixed(2) + 'px');
    root.style.setProperty('--nav-h', nav.getBoundingClientRect().height.toFixed(2) + 'px');
  }
  function show() { top.dataset.tucked = 'false'; nav.removeAttribute('inert'); }
  function tuck() { top.dataset.tucked = 'true'; nav.setAttribute('inert', ''); }

  function update() {
    ticking = false;
    if (!mq.matches) { show(); lastY = window.scrollY; return; }
    var y = window.scrollY;
    if (y <= TOP_SHOW) { show(); lastY = y; return; }
    var delta = y - lastY;
    if (Math.abs(delta) < MIN_DELTA) return;
    if (delta > 0 && y > HIDE_AFTER) { tuck(); } else { show(); }
    lastY = y;
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }

  measure();
  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); update(); });
  window.addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if (mq.addEventListener) mq.addEventListener('change', function () { measure(); update(); });
})();
