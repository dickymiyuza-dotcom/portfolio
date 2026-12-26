(() => {
  'use strict';
  const boot = () => {
  const root = document.documentElement;
  const matches = query => window.matchMedia(query).matches;
  const nav = navigator;

  // Add ?debug to the address to see why the 3D scene runs or not (useful on phones).
  const debug = /[?&]debug/.test(location.search);
  const notes = [];
  let live = '';
  let panel = null;
  const paint = () => {
    if (!debug) return;
    if (!panel) {
      panel = document.createElement('pre');
      panel.className = 'scene-debug';
      document.body.appendChild(panel);
    }
    panel.textContent = notes.join('\n') + (live ? '\n' + live : '');
  };
  const note = text => { notes.push(text); paint(); };

  const THREE = window.THREE;
  const override = root.classList.contains('motion-on');
  const systemReduced = matches('(prefers-reduced-motion: reduce)');
  const saver = !!(nav.connection && nav.connection.saveData);
  note('three.js: ' + (THREE ? 'termuat' + (usedSource ? ' (file utama tidak ditemukan, memakai cadangan: ' + usedSource + ')' : '') : 'TIDAK termuat (cek folder vendor)'));
  note('kurangi gerakan (sistem): ' + (systemReduced ? 'AKTIF' : 'tidak') + (override ? ' - dinyalakan manual' : ''));
  note('RAM: ' + (nav.deviceMemory || '?') + ' GB | hemat data: ' + (saver ? 'ya' : 'tidak'));
  note('layar: ' + window.innerWidth + 'x' + window.innerHeight + ' | piksel: ' + (window.devicePixelRatio || 1));
  if (!THREE) { note('HASIL: dimatikan (three.js tidak termuat)'); return; }
  if (systemReduced && !override) { note('HASIL: dimatikan (mode kurangi gerakan aktif)'); return; }
  if (nav.deviceMemory && nav.deviceMemory < 1) { note('HASIL: dimatikan (RAM sangat kecil)'); return; }
  // Weak phones get a lighter version instead of no 3D at all.
  const light = !!((nav.deviceMemory && nav.deviceMemory <= 2) || saver);
  const compact = matches('(max-width: 860px)') || matches('(pointer: coarse)') || light;

  const canvas = document.createElement('canvas');
  canvas.id = 'scene';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  } catch (error) { note('HASIL: dimatikan (WebGL gagal dibuat: ' + error.message + ')'); return; }
  note('WebGL: OK' + (light ? ' | mode ringan' : compact ? ' | mode HP' : ' | mode penuh'));
  renderer.setClearColor(0x000000, 0);
  document.body.prepend(canvas);
  root.classList.add('has-webgl');

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const easeOut = value => 1 - Math.pow(1 - value, 3);
  const css = name => getComputedStyle(root).getPropertyValue(name).trim();
  const readTheme = () => ({
    dark: root.dataset.theme !== 'light',
    bg: new THREE.Color(css('--bg') || '#101a15'),
    accent: new THREE.Color(css('--accent') || '#8ac5a4')
  });
  let colors = readTheme();

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(colors.bg, 0.0105);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 700);

  // The flight path (camera moves from the first point to the last as the page scrolls).
  const curve = new THREE.CatmullRomCurve3([
    [0, 0.5, 30], [1.6, 1.1, -30], [-2.2, 0, -92], [3, 1.6, -160], [0, 0, -228],
    [-3.2, 1, -298], [2.2, -0.5, -368], [0, 0.5, -436], [0, 0, -500]
  ].map(point => new THREE.Vector3(point[0], point[1], point[2])), false, 'catmullrom', 0.5);

  const blending = () => (colors.dark ? THREE.AdditiveBlending : THREE.NormalBlending);
  const tint = new THREE.Color();

  // ---- Stardust: soft twinkling points spread along the whole path
  const particleCount = light ? 800 : compact ? 1400 : 3200;
  const particleData = (() => {
    const position = new Float32Array(particleCount * 3);
    const size = new Float32Array(particleCount);
    const phase = new Float32Array(particleCount);
    const point = new THREE.Vector3();
    for (let i = 0; i < particleCount; i++) {
      curve.getPointAt(Math.random(), point);
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.5 + Math.pow(Math.random(), 1.6) * 38;
      position[i * 3] = point.x + Math.cos(angle) * radius;
      position[i * 3 + 1] = point.y + Math.sin(angle) * radius * 0.55;
      position[i * 3 + 2] = point.z + (Math.random() - 0.5) * 14;
      size[i] = 0.5 + Math.random() * 1.7;
      phase[i] = Math.random() * 6.283;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    return geometry;
  })();
  const particleMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: blending(),
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1 },
      uColor: { value: colors.accent.clone() },
      uOpacity: { value: 0.95 }
    },
    vertexShader: `
      attribute float aSize; attribute float aPhase;
      uniform float uTime; uniform float uScale;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float depth = -mv.z;
        gl_PointSize = min(aSize * uScale * (260.0 / depth), 26.0 * uScale);
        float twinkle = 0.55 + 0.45 * sin(uTime * 1.3 + aPhase);
        vAlpha = twinkle * smoothstep(280.0, 40.0, depth) * smoothstep(0.6, 7.0, depth);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(uColor, a * a * vAlpha * uOpacity);
      }`
  });
  scene.add(new THREE.Points(particleData, particleMaterial));

  // ---- Gate rings that the camera flies through
  const ringMaterial = new THREE.MeshBasicMaterial({ color: colors.accent, transparent: true, opacity: 0.5, depthWrite: false });
  const tickMaterial = new THREE.LineBasicMaterial({ color: colors.accent, transparent: true, opacity: 0.32, depthWrite: false });
  const rings = [];
  let ringBase = 0.5, tickBase = 0.32;
  const addRing = (t, radius, thick) => {
    const position = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    curve.getPointAt(t, position);
    curve.getTangentAt(t, tangent);
    const group = new THREE.Group();
    group.position.copy(position);
    group.lookAt(position.clone().add(tangent));
    const ringMat = ringMaterial.clone();
    const tickMat = tickMaterial.clone();
    group.add(new THREE.Mesh(new THREE.TorusGeometry(radius, thick, 8, 140), ringMat));
    const inner = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, thick * 0.6, 6, 110), ringMat);
    group.add(inner);
    const ticks = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const long = i % 6 === 0 ? 0.55 : 0.22;
      ticks.push(Math.cos(a) * (radius + 0.25), Math.sin(a) * (radius + 0.25), 0, Math.cos(a) * (radius + 0.25 + long), Math.sin(a) * (radius + 0.25 + long), 0);
    }
    const tickGeometry = new THREE.BufferGeometry();
    tickGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
    const tickRing = new THREE.LineSegments(tickGeometry, tickMat);
    group.add(tickRing);
    scene.add(group);
    rings.push({ group, ringMat, tickMat, inner, tickRing, speed: (rings.length % 2 ? -1 : 1) * (0.12 + (rings.length % 3) * 0.05) });
  };
  const ringCount = 17;
  for (let i = 0; i < ringCount; i++) addRing(0.012 + (i / ringCount) * 0.95, 6.2 + (i % 3) * 1.5 + Math.sin(i * 1.7) * 1.1, i % 4 === 0 ? 0.055 : 0.024);
  addRing(0.998, 15, 0.09);

  // ---- Floating wireframe crystals for depth and parallax
  const debrisMaterial = new THREE.LineBasicMaterial({ color: colors.accent, transparent: true, opacity: 0.42, depthWrite: false });
  const debris = [];
  const debrisCount = compact ? 9 : 18;
  const edgeShapes = [new THREE.IcosahedronGeometry(1, 0), new THREE.OctahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 1)].map(shape => new THREE.EdgesGeometry(shape));
  for (let i = 0; i < debrisCount; i++) {
    const mesh = new THREE.LineSegments(edgeShapes[i % edgeShapes.length], debrisMaterial);
    const point = new THREE.Vector3();
    curve.getPointAt(0.03 + (i / debrisCount) * 0.94, point);
    const side = i % 2 ? 1 : -1;
    mesh.position.set(point.x + side * (7 + Math.random() * 9), point.y + (Math.random() - 0.4) * 9, point.z + (Math.random() - 0.5) * 18);
    mesh.scale.setScalar(0.8 + Math.random() * 1.9);
    mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    scene.add(mesh);
    debris.push({ mesh, spin: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.2) });
  }

  // ---- Floor and ceiling grids
  const gridMaterial = new THREE.LineBasicMaterial({ color: colors.accent, transparent: true, opacity: 0.16, depthWrite: false });
  const makeGrid = (size, lines) => {
    const half = size / 2;
    const step = size / lines;
    const piece = 24;
    const vertices = [];
    for (let i = 0; i <= lines; i++) {
      const p = -half + i * step;
      for (let q = -half; q < half; q += piece) vertices.push(q, 0, p, q + piece, 0, p, p, 0, q, p, 0, q + piece);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    return new THREE.LineSegments(geometry, gridMaterial);
  };
  const floor = makeGrid(760, 152);
  floor.position.set(0, -9.5, -240);
  scene.add(floor);
  const ceiling = makeGrid(760, 76);
  ceiling.position.set(0, 18, -240);
  scene.add(ceiling);

  // ---- Floating years that line up with the pages of the experience book
  const labelData = [
    ['2026', 'SHOPEEFOOD'], ['2026', 'SPX EXPRESS'], ['2023–25', 'WIRAUSAHA MANDIRI'], ['2023', 'WEBSITE MAINTENANCE'], ['2020', 'MAGANG DISKOMINFO']
  ];
  const labels = labelData.map(([year, caption], index) => {
    const bitmap = document.createElement('canvas');
    bitmap.width = 1024;
    bitmap.height = 512;
    const texture = new THREE.CanvasTexture(bitmap);
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.9 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(13, 6.5), material);
    scene.add(mesh);
    const label = { year, caption, index, bitmap, texture, mesh };
    return label;
  });
  const drawLabel = label => {
    const ctx = label.bitmap.getContext('2d');
    ctx.clearRect(0, 0, 1024, 512);
    const c = colors.accent;
    const rgba = alpha => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${alpha})`;
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.font = '700 250px Manrope, "DM Sans", Arial, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = rgba(0.95);
    ctx.strokeText(label.year, 28, 300);
    ctx.fillStyle = rgba(0.1);
    ctx.fillText(label.year, 28, 300);
    ctx.fillStyle = rgba(0.9);
    ctx.fillRect(34, 338, 90, 3);
    ctx.font = '500 38px "DM Mono", "Courier New", monospace';
    ctx.fillText(label.caption, 34, 400);
    label.texture.needsUpdate = true;
  };
  const drawLabels = () => labels.forEach(drawLabel);
  drawLabels();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawLabels);

  // Place the labels along the stretch of path that matches the experience section.
  const layoutLabels = () => {
    const section = document.getElementById('pengalaman');
    const max = root.scrollHeight - window.innerHeight;
    if (!section || max <= 0) return;
    const rect = section.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const start = clamp((top - window.innerHeight * 0.1) / max, 0, 1);
    const end = clamp((top + section.offsetHeight - window.innerHeight * 0.9) / max, 0, 1);
    const position = new THREE.Vector3();
    labels.forEach(label => {
      // pages 2..6 of the book are the five jobs (cover, contents and preface come first)
      const t = clamp(start + (end - start) * ((label.index + 2.5) / 7), 0.01, 0.97);
      curve.getPointAt(t, position);
      const side = label.index % 2 ? -1 : 1;
      label.mesh.position.set(position.x + side * 9.5, position.y + 2.2, position.z - 6);
      label.mesh.rotation.set(0, -side * 0.42, 0);
    });
  };

  // ---- Theme (the site can switch between dark and light)
  const applyTheme = () => {
    colors = readTheme();
    scene.fog.color.copy(colors.bg);
    [debrisMaterial, gridMaterial].forEach(material => material.color.copy(colors.accent));
    rings.forEach(ring => { ring.ringMat.color.copy(colors.accent); ring.tickMat.color.copy(colors.accent); });
    particleMaterial.uniforms.uColor.value.copy(colors.accent);
    particleMaterial.blending = blending();
    particleMaterial.needsUpdate = true;
    const dark = colors.dark;
    ringBase = dark ? 0.5 : 0.55;
    tickBase = dark ? 0.32 : 0.4;
    debrisMaterial.opacity = dark ? 0.42 : 0.5;
    gridMaterial.opacity = dark ? 0.1 : 0.16;
    particleMaterial.uniforms.uOpacity.value = dark ? 0.95 : 0.7;
    drawLabels();
  };
  applyTheme();
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  // ---- Size
  let viewWidth = 0, viewHeight = 0, degraded = 0;
  const resize = force => {
    const width = window.innerWidth, height = window.innerHeight;
    if (!force && width === viewWidth && Math.abs(height - viewHeight) < 110) return;
    viewWidth = width;
    viewHeight = height;
    renderer.setPixelRatio(degraded ? 1 : Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    particleMaterial.uniforms.uScale.value = renderer.getPixelRatio() * height / 900;
    layoutLabels();
  };
  resize(true);
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => resize(false), 120);
  });
  window.addEventListener('load', () => { layoutLabels(); window.setTimeout(layoutLabels, 900); });
  if ('ResizeObserver' in window) new ResizeObserver(() => layoutLabels()).observe(document.body);

  // ---- Pointer parallax (mouse only)
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  if (matches('(hover: hover)')) {
    window.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      mouse.tx = (event.clientX / window.innerWidth - 0.5) * 2;
      mouse.ty = (event.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  // ---- Animation loop
  let progress = 0, target = 0, last = performance.now(), time = 0, warpStart = 0, raf = 0;
  let slowFrames = 0, frames = 0, fpsCount = 0, fpsStart = performance.now();
  const cameraPosition = new THREE.Vector3(), lookAt = new THREE.Vector3();
  const frame = now => {
    raf = window.requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    const max = root.scrollHeight - window.innerHeight;
    target = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
    const gap = target - progress;
    progress += gap * (1 - Math.pow(0.0008, dt));

    // Opening dive: the camera glides in once the title sequence has ended.
    if (!warpStart && root.classList.contains('intro-go')) warpStart = now;
    const warp = warpStart ? 1 - easeOut(clamp((now - warpStart) / 4200, 0, 1)) : 1;

    const t = clamp(progress, 0, 0.972);
    curve.getPointAt(t, cameraPosition);
    curve.getPointAt(Math.min(1, t + 0.022), lookAt);
    cameraPosition.z += 52 * warp;
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    camera.position.set(
      cameraPosition.x + Math.sin(time * 0.35) * 0.4 + mouse.x * 1.1,
      cameraPosition.y + Math.cos(time * 0.28) * 0.28 - mouse.y * 0.6,
      cameraPosition.z
    );
    camera.lookAt(lookAt.x + mouse.x * 1.4, lookAt.y - mouse.y * 0.8, lookAt.z);
    camera.rotation.z += Math.sin(time * 0.21) * 0.012 - gap * 2.4;
    const baseFov = camera.aspect < 1 ? 72 : 58;
    camera.fov = baseFov + 26 * warp + Math.min(14, Math.abs(gap) * 650);
    camera.updateProjectionMatrix();

    particleMaterial.uniforms.uTime.value = time;
    for (const ring of rings) {
      const near = clamp((ring.group.position.distanceTo(camera.position) - 5) / 22, 0, 1);
      ring.ringMat.opacity = ringBase * near;
      ring.tickMat.opacity = tickBase * near;
      ring.inner.rotation.z += ring.speed * dt;
      ring.tickRing.rotation.z -= ring.speed * 0.6 * dt;
    }
    for (const item of debris) {
      item.mesh.rotation.x += item.spin.x * dt;
      item.mesh.rotation.y += item.spin.y * dt;
      item.mesh.rotation.z += item.spin.z * dt;
    }
    renderer.render(scene, camera);

    if (debug) {
      fpsCount++;
      if (now - fpsStart >= 1000) { live = 'FPS: ' + Math.round((fpsCount * 1000) / (now - fpsStart)) + ' | partikel: ' + particleCount; fpsCount = 0; fpsStart = now; paint(); }
    }
    // Quality guard: drop resolution (then the crystals) when the device struggles.
    frames++;
    if (dt > 1 / 26) slowFrames++;
    if (frames === 90) {
      if (slowFrames > 45 && degraded < 2) {
        degraded++;
        if (degraded === 1) { renderer.setPixelRatio(1); renderer.setSize(viewWidth, viewHeight, false); particleMaterial.uniforms.uScale.value = viewHeight / 900; }
        else debris.forEach(item => { item.mesh.visible = false; });
      }
      frames = 0;
      slowFrames = 0;
    }
  };
  const start = () => { if (!raf) { last = performance.now(); raf = window.requestAnimationFrame(frame); } };
  const stop = () => { window.cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); stop(); });
  canvas.addEventListener('webglcontextrestored', start);
  start();
  };

  // three.js normally comes from vendor/three.r128.min.js (see index.html). If that file is missing,
  // try other places in turn so the 3D scene never disappears silently.
  const SOURCES = [
    'three.r128.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js'
  ];
  let usedSource = '';
  const load = index => {
    if (window.THREE || index >= SOURCES.length) { boot(); return; }
    const script = document.createElement('script');
    script.src = SOURCES[index];
    script.onload = () => { usedSource = SOURCES[index]; boot(); };
    script.onerror = () => { script.remove(); load(index + 1); };
    document.head.appendChild(script);
  };
  load(0);
})();