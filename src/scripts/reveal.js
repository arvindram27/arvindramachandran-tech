(function () {
  var observer = null;

  function init() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }

    var targets = document.querySelectorAll("[data-reveal]");
    if (!targets.length) return;
    if (!document.documentElement.classList.contains("motion")) return;

    if (!("IntersectionObserver" in window)) {
      for (var i = 0; i < targets.length; i++) {
        targets[i].classList.add("in-view");
      }
      return;
    }

    observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );

    for (var j = 0; j < targets.length; j++) {
      observer.observe(targets[j]);
    }
  }

  document.addEventListener("astro:page-load", init);
})();
