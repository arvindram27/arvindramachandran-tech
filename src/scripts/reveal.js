(function () {
  if (!document.documentElement.classList.contains("motion")) return;
  var targets = document.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window)) {
    for (var i = 0; i < targets.length; i++) {
      targets[i].classList.add("in-view");
    }
    return;
  }
  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
  );
  for (var j = 0; j < targets.length; j++) {
    io.observe(targets[j]);
  }
})();
