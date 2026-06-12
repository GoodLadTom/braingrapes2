/* ==========================================================================
   BRAINGRAPES — scene.js
   The 3D marble bust with a brain of grapes (Three.js, loaded via CDN).
   A stylised, sculptural take on the logo: an open-cranium marble head,
   grapes assembling inside it, walking with you through the gallery.
   Swap-in point for a scanned classical bust: replace buildHead() below.
   ========================================================================== */

(function () {
  "use strict";

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canvas = document.getElementById("scene");
  var renderer;

  // ?noscene disables the 3D layer (handy for layout checks / weak devices)
  if (typeof THREE === "undefined" || location.search.indexOf("noscene") > -1) {
    document.body.classList.add("no-webgl");
    return;
  }

  /* ---------- Renderer (with graceful no-WebGL fallback) ---------- */
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
  } catch (e) {
    document.body.classList.add("no-webgl");
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 820 ? 1.25 : 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;          // truer colour
  renderer.toneMapping = THREE.ACESFilmicToneMapping;    // soft highlight rolloff
  renderer.toneMappingExposure = 1.0;

  /* ---------- Scene & camera ---------- */
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 50);
  camera.position.set(0, 0.6, 7.5);

  /* ---------- Lighting: bright gallery daylight + violet rim ---------- */
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b0d8, 0.55));

  var key = new THREE.DirectionalLight(0xfff6ea, 1.3);
  key.position.set(4, 6, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  var rim = new THREE.PointLight(0x8b75c9, 10, 20);
  rim.position.set(-5, 2, 2);
  scene.add(rim);

  /* ---------- Materials ---------- */
  var marble = new THREE.MeshStandardMaterial({
    color: 0xe9e5f2, roughness: 0.58, metalness: 0.04, side: THREE.DoubleSide
  });
  var grapeMat = new THREE.MeshStandardMaterial({
    color: 0x4d3492, roughness: 0.32, metalness: 0.1,
    emissive: 0x1d1240, emissiveIntensity: 0.3
  });

  /* ---------- Group hierarchy ----------
     scrollGroup : driven by the scroll timeline (position / rotation / scale)
     mouseGroup  : driven by pointer parallax + idle bob
  -------------------------------------- */
  var scrollGroup = new THREE.Group();
  var mouseGroup = new THREE.Group();
  scrollGroup.add(mouseGroup);
  scene.add(scrollGroup);

  /* ---------- The bust ----------
     Primary: real photoscanned Greek-style marble bust (CC0, Poly Haven),
     embedded in assets/bust/bust-data.js. Fallback: stylised procedural head.
  ------------------------------- */
  var grapesCluster = null;   // set in buildGrapes(); repositioned once bust loads

  function placeGrapes(x, topY, z, scale) {
    if (!grapesCluster) return;
    grapesCluster.position.set(x, topY, z);
    grapesCluster.scale.setScalar(scale);
  }

  function loadScannedBust() {
    if (!window.BUST_GLTF || typeof THREE.GLTFLoader === "undefined") return false;
    try {
      new THREE.GLTFLoader().parse(JSON.stringify(window.BUST_GLTF), "", function (gltf) {
        var bust = gltf.scene;
        var normalMap = null;

        bust.traverse(function (o) {
          if (o.isMesh) {
            if (o.material && o.material.normalMap) { normalMap = o.material.normalMap; }
            var m = marble.clone();
            m.side = THREE.FrontSide;
            if (normalMap) { m.normalMap = normalMap; m.normalScale = new THREE.Vector2(1.1, 1.1); }
            o.material = m;
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });

        // Normalise: scale to ~3.3 world units tall and centre on the origin
        var box = new THREE.Box3().setFromObject(bust);
        var size = new THREE.Vector3(); box.getSize(size);
        var s = 3.3 / size.y;
        bust.scale.setScalar(s);
        box.setFromObject(bust);
        var centre = new THREE.Vector3(); box.getCenter(centre);
        bust.position.sub(centre);
        bust.position.y -= 0.25;            // sit a touch lower in frame

        mouseGroup.add(bust);
        // Crown of grapes: sunk into the top of the scanned head so the
        // lowest ring disappears into the marble — the brain emerging.
        // x/z offsets centre the cluster on the skull (the bbox centre sits
        // forward of the head because the chest juts out).
        placeGrapes(-0.12, box.max.y - centre.y - 0.72, -0.12, 0.85);
        if (reducedMotion) { render(); }    // static mode: repaint now it's loaded
      }, function () {
        mouseGroup.add(buildHead());        // parse failed — procedural fallback
        if (reducedMotion) { render(); }
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  function buildHead() {
    var head = new THREE.Group();

    // Cranium: a sphere with the top left open — the vessel for the grapes
    var cranium = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 64, 48, 0, Math.PI * 2, 0.5, Math.PI - 0.5),
      marble
    );
    cranium.scale.set(1, 1.12, 0.95);
    cranium.position.y = 0.45;
    cranium.castShadow = true;
    head.add(cranium);

    // A subtle classical nose — keeps the silhouette readable as a face
    var nose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), marble);
    nose.rotation.x = Math.PI / 2.3;
    nose.position.set(0, 0.32, 1.32);
    head.add(nose);

    // Neck and shoulders, tapering into the plinth
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.72, 1.1, 32), marble);
    neck.position.y = -0.95;
    neck.castShadow = true;
    head.add(neck);

    var shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.45, 0.8, 48), marble);
    shoulders.position.y = -1.75;
    shoulders.castShadow = true;
    head.add(shoulders);

    var plinth = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.35, 1.7), marble);
    plinth.position.y = -2.3;
    plinth.receiveShadow = true;
    head.add(plinth);

    return head;
  }

  if (!loadScannedBust()) { mouseGroup.add(buildHead()); }

  /* ---------- The grapes: the brain, assembling on load ---------- */
  var grapes = [];
  (function buildGrapes() {
    var cluster = new THREE.Group();
    // Layered rings, widest at the top — a bunch nested in the open cranium
    var layers = [
      { y: 0.00, r: 0.52, n: 8,  s: 0.21 },
      { y: 0.34, r: 0.44, n: 7,  s: 0.20 },
      { y: 0.64, r: 0.30, n: 5,  s: 0.18 },
      { y: 0.88, r: 0.12, n: 2,  s: 0.16 },
      { y: 1.04, r: 0.00, n: 1,  s: 0.15 }
    ];
    layers.forEach(function (L, li) {
      for (var i = 0; i < L.n; i++) {
        var a = (i / L.n) * Math.PI * 2 + li * 0.5;
        var g = new THREE.Mesh(new THREE.SphereGeometry(L.s, 24, 18), grapeMat);
        g.position.set(Math.cos(a) * L.r, L.y, Math.sin(a) * L.r);
        g.castShadow = true;
        g.userData.base = g.position.clone();
        g.userData.phase = Math.random() * Math.PI * 2;
        g.scale.setScalar(0.001);            // start invisible; assembled by GSAP
        cluster.add(g);
        grapes.push(g);
      }
    });
    cluster.position.y = 1.45;               // default; repositioned for the scan
    grapesCluster = cluster;
    mouseGroup.add(cluster);
  })();

  /* ---------- Entrance: grapes pop in one by one after the loader lifts ---------- */
  if (!reducedMotion && window.gsap) {
    grapes.forEach(function (g, i) {
      gsap.to(g.scale, {
        x: 1, y: 1, z: 1,
        duration: 0.7, ease: "back.out(2.5)",
        delay: 2.2 + i * 0.045
      });
    });
  } else {
    grapes.forEach(function (g) { g.scale.setScalar(1); });
  }

  /* ---------- Scroll choreography: the bust walks the gallery with you ----------
     Hero      : stands right of the headline, three-quarter turn
     Problem   : retreats left into profile while you inspect the artefacts
     Craft     : crosses to the right, looking back at the two wings
     Proof     : small, distant, observing the collection
     Invitation: returns centre stage and faces you directly
  ------------------------------------------------------------------------------ */
  scrollGroup.position.set(2.2, 0.1, 0);
  scrollGroup.rotation.y = -0.5;
  scrollGroup.scale.setScalar(0.82);

  if (!reducedMotion && window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    var tl = gsap.timeline({
      scrollTrigger: { trigger: "#main", start: "top top", end: "bottom bottom", scrub: 1.2 },
      defaults: { ease: "none" }
    });

    tl.to(scrollGroup.position, { x: -3.6, y: 0.4 }, 0)
      .to(scrollGroup.rotation, { y: -1.5 }, 0)
      .to(scrollGroup.scale,    { x: 0.8, y: 0.8, z: 0.8 }, 0)

      .to(scrollGroup.position, { x: 3.2, y: 0.1 }, 1)
      .to(scrollGroup.rotation, { y: 0.6 }, 1)
      .to(scrollGroup.scale,    { x: 0.9, y: 0.9, z: 0.9 }, 1)

      .to(scrollGroup.position, { x: -3.4, y: 0.6 }, 2)
      .to(scrollGroup.rotation, { y: -0.4 }, 2)
      .to(scrollGroup.scale,    { x: 0.55, y: 0.55, z: 0.55 }, 2)

      .to(scrollGroup.position, { x: 0, y: -0.1 }, 3)
      .to(scrollGroup.rotation, { y: 0 }, 3)
      .to(scrollGroup.scale,    { x: 1.05, y: 1.05, z: 1.05 }, 3);
  }

  /* ---------- Pointer parallax ---------- */
  var mouse = { x: 0, y: 0 };
  if (!reducedMotion) {
    window.addEventListener("mousemove", function (e) {
      mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
    });
  }

  /* ---------- Render loop ---------- */
  var clock = new THREE.Clock();
  function render() {
    var t = clock.getElapsedTime();

    if (!reducedMotion) {
      // The head leans gently toward the pointer and breathes
      mouseGroup.rotation.y += (mouse.x * 0.3 - mouseGroup.rotation.y) * 0.04;
      mouseGroup.rotation.x += (mouse.y * 0.12 - mouseGroup.rotation.x) * 0.04;
      mouseGroup.position.y = Math.sin(t * 0.8) * 0.06;

      // Each grape floats on its own rhythm — the brain is alive
      for (var i = 0; i < grapes.length; i++) {
        var g = grapes[i];
        g.position.y = g.userData.base.y + Math.sin(t * 1.4 + g.userData.phase) * 0.03;
      }
    }

    renderer.render(scene, camera);
    if (!reducedMotion) requestAnimationFrame(render);
  }

  if (reducedMotion) {
    // Static, dignified, museum-still — render once when ready
    scrollGroup.position.set(2.4, 0.2, 0);
    render();
    window.addEventListener("resize", render);
  } else {
    requestAnimationFrame(render);
  }

  /* ---------- Resize ---------- */
  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
