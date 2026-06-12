/* ==========================================================================
   BRAINGRAPES — main.js
   Loader · smooth scrolling · custom cursor · scroll choreography
   Libraries: GSAP + ScrollTrigger + Lenis (all loaded from CDN in index.html)
   ========================================================================== */

(function () {
  "use strict";

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isTouch = window.matchMedia("(hover: none), (pointer: coarse)").matches;

  // Developer escape hatch #3: ?flat stacks all chapters statically
  // (no pinning / no smooth scroll) for quick layout checks
  var flatMode = location.search.indexOf("flat") > -1;
  if (flatMode) { document.body.classList.add("is-flat"); }

  gsap.registerPlugin(ScrollTrigger);

  document.getElementById("year").textContent = new Date().getFullYear();

  /* ------------------------------------------------------------------
     SMOOTH SCROLLING (Lenis) — gives the page its "inertia" glide.
     Skipped entirely for reduced-motion users and touch devices keep
     native momentum scrolling.
  ------------------------------------------------------------------ */
  var lenis = null;
  if (!reducedMotion && !flatMode && typeof Lenis !== "undefined") {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);

    // Anchor links route through Lenis so they glide rather than jump
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        var target = document.querySelector(a.getAttribute("href"));
        if (target) { e.preventDefault(); lenis.scrollTo(target, { offset: 0 }); }
      });
    });
  }

  /* ------------------------------------------------------------------
     LOADER — counts to 100 while the page (fonts, scripts, 3D) loads,
     then lifts the marble curtain and plays the hero entrance.
  ------------------------------------------------------------------ */
  var loader = document.getElementById("loader");
  var countEl = document.getElementById("loaderCount");
  var barEl = document.getElementById("loaderBar");
  var progress = { value: 0 };
  var pageLoaded = false;

  // Developer escape hatch: open index.html?noloader to skip the intro
  if (location.search.indexOf("noloader") > -1) {
    loader.style.display = "none";
    gsap.set("#idea [data-split]", { yPercent: 0 });
    gsap.set("#idea [data-reveal]", { opacity: 1, y: 0 });
  } else {

  window.addEventListener("load", function () { pageLoaded = true; });

  var counting = gsap.to(progress, {
    value: 90,
    duration: 2.4,
    ease: "power2.out",
    onUpdate: renderProgress
  });

  function renderProgress() {
    countEl.textContent = Math.round(progress.value);
    barEl.style.width = progress.value + "%";
  }

  function finishLoader() {
    counting.kill();
    gsap.to(progress, {
      value: 100, duration: 0.4, ease: "power1.in",
      onUpdate: renderProgress,
      onComplete: function () {
        gsap.to(loader, {
          yPercent: -100, duration: 0.9, ease: "power3.inOut", delay: 0.15,
          onComplete: function () {
            loader.style.display = "none";
            ScrollTrigger.refresh();
          }
        });
        playHeroEntrance();
      }
    });
  }

  // Close the loader once the page is genuinely ready (or after a safety cap)
  var loaderPoll = setInterval(function () {
    if (pageLoaded || progress.value >= 90) { clearInterval(loaderPoll); finishLoader(); }
  }, 200);
  }

  /* ------------------------------------------------------------------
     HERO ENTRANCE — headline lines rise out of their masks
  ------------------------------------------------------------------ */
  function playHeroEntrance() {
    if (reducedMotion) return;
    gsap.fromTo("#idea [data-split]",
      { yPercent: 110 },
      { yPercent: 0, duration: 1.1, ease: "power4.out", stagger: 0.12, delay: 0.5 });
    gsap.fromTo("#idea [data-reveal]",
      { opacity: 0, y: 24 },
      { opacity: 1, y: 0, duration: 1, ease: "power3.out", stagger: 0.1, delay: 0.9 });
  }

  /* ------------------------------------------------------------------
     SCROLL REVEALS — every [data-reveal] outside the hero fades up
     as it enters the viewport. Masked [data-split] lines rise.
  ------------------------------------------------------------------ */
  if (!reducedMotion && !flatMode) {
    document.querySelectorAll("section:not(#idea) [data-reveal]").forEach(function (el) {
      gsap.fromTo(el, { opacity: 0, y: 36 }, {
        opacity: 1, y: 0, duration: 1, ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 85%" }
      });
    });
    document.querySelectorAll("section:not(#idea) [data-split]").forEach(function (el) {
      gsap.fromTo(el, { yPercent: 110 }, {
        yPercent: 0, duration: 1, ease: "power4.out",
        scrollTrigger: { trigger: el, start: "top 88%" }
      });
    });
  } else {
    // Reduced motion: make sure nothing is left hidden
    gsap.set("[data-reveal], [data-split]", { opacity: 1, y: 0, yPercent: 0 });
  }

  /* ------------------------------------------------------------------
     CHAPTER 2 — pinned horizontal artefact gallery.
     The section pins while the track slides sideways, museum-walk style.
  ------------------------------------------------------------------ */
  if (!reducedMotion && !flatMode) {
    var track = document.getElementById("problemTrack");
    var pin = document.getElementById("problemPin");

    function horizontalDistance() {
      return Math.max(0, track.scrollWidth - window.innerWidth + 80);
    }

    gsap.to(track, {
      x: function () { return -horizontalDistance(); },
      ease: "none",
      scrollTrigger: {
        trigger: "#problem",
        pin: pin,
        scrub: 1,
        start: "top top",
        end: function () { return "+=" + horizontalDistance(); },
        invalidateOnRefresh: true
      }
    });
  }

  /* ------------------------------------------------------------------
     NAV — gains a frosted background once you leave the hero
  ------------------------------------------------------------------ */
  var nav = document.getElementById("nav");
  ScrollTrigger.create({
    start: "top -60",
    onUpdate: function (self) {
      nav.classList.toggle("is-scrolled", self.scroll() > 60);
    }
  });

  /* ------------------------------------------------------------------
     CUSTOM CURSOR — a grape dot with a trailing ring.
     Grows over anything marked [data-hover]; shows a label
     (INSPECT / EXPLORE / VIEW) where [data-cursor] is set.
  ------------------------------------------------------------------ */
  if (!isTouch && !reducedMotion) {
    document.body.classList.add("has-cursor");
    var cursor = document.getElementById("cursor");
    var label = document.getElementById("cursorLabel");
    var pos = { x: innerWidth / 2, y: innerHeight / 2 };
    var ring = { x: pos.x, y: pos.y };
    var dotEl = cursor.querySelector(".cursor__dot");
    var ringEl = cursor.querySelector(".cursor__ring");

    cursor.style.opacity = "0";   // hidden until the mouse first moves
    window.addEventListener("mousemove", function (e) {
      pos.x = e.clientX; pos.y = e.clientY;
      cursor.style.opacity = "1";
    });

    gsap.ticker.add(function () {
      // Dot snaps to the pointer; ring lags behind for a fluid feel
      ring.x += (pos.x - ring.x) * 0.16;
      ring.y += (pos.y - ring.y) * 0.16;
      dotEl.style.transform = "translate(" + pos.x + "px," + pos.y + "px)";
      ringEl.style.transform = "translate(" + ring.x + "px," + ring.y + "px)" +
        (cursor.classList.contains("is-hover") ? " scale(1.6)" : "");
      label.style.transform = "translate(" + ring.x + "px," + ring.y + "px)";
    });

    document.querySelectorAll("[data-hover]").forEach(function (el) {
      el.addEventListener("mouseenter", function () {
        cursor.classList.add("is-hover");
        var text = el.getAttribute("data-cursor");
        if (text) { label.textContent = text; cursor.classList.add("has-label"); }
      });
      el.addEventListener("mouseleave", function () {
        cursor.classList.remove("is-hover", "has-label");
      });
    });
  }

  /* ------------------------------------------------------------------
     MAGNETIC BUTTONS — buttons lean gently toward the pointer
  ------------------------------------------------------------------ */
  if (!isTouch && !reducedMotion) {
    document.querySelectorAll("[data-magnetic]").forEach(function (el) {
      el.addEventListener("mousemove", function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        gsap.to(el, { x: dx * 0.25, y: dy * 0.35, duration: 0.4, ease: "power3.out" });
      });
      el.addEventListener("mouseleave", function () {
        gsap.to(el, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1, 0.4)" });
      });
    });
  }

  /* ------------------------------------------------------------------
     Developer escape hatch #2: index.html?at=craft jumps straight
     to a chapter (idea | problem | craft | proof | contact)
  ------------------------------------------------------------------ */
  var atMatch = location.search.match(/[?&]at=([\w-]+)/);
  if (atMatch) {
    var atTarget = document.getElementById(atMatch[1]);
    if (atTarget) {
      if (lenis) { lenis.destroy(); lenis = null; }  // browser-native scrolling
      // Wait for first paint before jumping (headless screenshots need this)
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        ScrollTrigger.refresh();            // ensure pin distances are laid out
        window.scrollTo(0, atTarget.getBoundingClientRect().top + window.scrollY);
        // Show everything immediately, no waiting for reveal tweens
        gsap.set("[data-reveal], [data-split]", {
          opacity: 1, y: 0, yPercent: 0, overwrite: true, clearProps: "opacity,transform"
        });
        ScrollTrigger.update();
      }); });
    }
  }

  /* ------------------------------------------------------------------
     CASE-STUDY TILT — frames tilt in 3D toward the pointer
  ------------------------------------------------------------------ */
  if (!isTouch && !reducedMotion) {
    document.querySelectorAll("[data-tilt]").forEach(function (card) {
      var frame = card.querySelector(".case__frame");
      card.addEventListener("mousemove", function (e) {
        var r = card.getBoundingClientRect();
        var rx = ((e.clientY - r.top) / r.height - 0.5) * -8;
        var ry = ((e.clientX - r.left) / r.width - 0.5) * 10;
        gsap.to(frame, { rotationX: rx, rotationY: ry, transformPerspective: 900, duration: 0.5, ease: "power2.out" });
      });
      card.addEventListener("mouseleave", function () {
        gsap.to(frame, { rotationX: 0, rotationY: 0, duration: 0.8, ease: "elastic.out(1, 0.5)" });
      });
    });
  }
})();
