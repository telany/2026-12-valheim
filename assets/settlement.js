(() => {
  const root = document.querySelector('#building-view');
  const { pieces: data, names } = window.VALHEIM_BUILDINGS;
  const $ = (key) => root.querySelector('[data-control="' + key + '"]');
  const canvas = $('scene'),
    ctx = canvas.getContext('2d');
  const gl = canvas.cloneNode(false);
  gl.dataset.control = 'teahouse';
  gl.style.display = 'none';
  canvas.after(gl);
  let model,
    light = 'day',
    inside = false,
    failed = false;
  function fallback() {
    stopTour();
    failed = true;
    gl.style.display = 'none';
    canvas.style.display = '';
    redraw();
  }
  function loadModel() {
    const script = document.createElement('script');
    script.src = 'assets/three-180.min.js';
    script.onerror = fallback;
    script.onload = () => {
      try {
        model = window.createVillage(window.TeaThree, gl, window.VALHEIM_BUILDINGS);
        redraw();
      } catch (error) {
        console.warn(error);
        fallback();
      }
    };
    document.head.append(script);
  }
  gl.addEventListener('webglcontextlost', fallback);
  let map = false;
  let view = 0,
    angle = 2.48,
    pitch = 0.48,
    zoom = 1,
    panX = 0,
    panY = 0,
    W,
    H,
    scheduled = false;
  const palette = {
    stone: '#899da4',
    wood: '#b5885b',
    dark: '#735446',
    roof: '#416176',
    portal: '#68dfed',
    chest: '#d99c4b',
    fire: '#ffb36b',
    metal: '#597078',
    tree: '#486c59',
    glass: '#a6dcde',
  };
  function color(hex, f) {
    let n = parseInt(hex.slice(1), 16);
    return 'rgb(' + [16, 8, 0].map((s) => Math.min(255, Math.round(((n >> s) & 255) * f))).join(',') + ')';
  }
  let faces = [];
  // Each piece stores its type, position in metres, rotation and change since December 6.
  function build() {
    faces = [];
    for (const [id, x, y, z, rot] of data) {
      if (
        (view === 3 && (x < 23 || x > 43 || z > -406 || z < -426)) ||
        (view === 2 && (x < 118 || x > 156)) ||
        (view === 1 && x > 100)
      )
        continue;
      const k = names[id],
        a = (rot * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a);
      const pos = (u, h, v) => [x + u * c + v * s, y + h, z - u * s + v * c];
      const shade = 0.96 + 0.06 * Math.sin(x * 11 + y * 3 + z * 13);
      function face(p, mat, light = 1) {
        let col = palette[mat] || mat;
        faces.push([p, color(col, light * shade)]);
      }
      function box(w, h, d, m, u = 0, b = 0, v = 0, slope = 0) {
        let ring = (height) =>
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([i, j]) => pos(u + (i * w) / 2, b + height - (slope * j * d) / 2, v + (j * d) / 2));
        let bot = ring(-h / 2),
          top = ring(h / 2);
        if (!map)
          for (let i = 0; i < 4; i++) {
            let j = (i + 1) % 4;
            face([bot[i], bot[j], top[j], top[i]], m, [0.82, 0.62, 0.7, 0.92][i]);
          }
        face(top, m, 1.08 + Math.sin(a + 0.7) * slope * 0.22);
      }
      function cylinder(r, h, m, base = 0, taper = 1) {
        let ring = (r, b) =>
          Array.from({ length: 10 }, (_, i) => pos(r * Math.cos(i * 0.62832), b, r * Math.sin(i * 0.62832)));
        let lo = ring(r, base),
          hi = ring(r * taper, base + h);
        for (let i = 0; i < 10; i++) {
          let j = (i + 1) % 10;
          face([lo[i], lo[j], hi[j], hi[i]], m, 0.76 + 0.21 * Math.cos(i * 0.62832 + a));
        }
        face(hi, m, 1.08);
      }
      if (k === 'blackmarble_floor') box(2, 0.97, 2, 'stone');
      else if (k.includes('grausten_wall'))
        box(k.endsWith('1x2') ? 1 : k.endsWith('arch') ? 2 : 4, 2, 0.55, 'stone');
      else if (k.startsWith('Piece_grausten_pillar')) box(0.92, 1, 0.92, 'stone');
      else if (k.startsWith('Piece_grausten_floor')) {
        const w = k.endsWith('4x4') ? 4 : 2;
        box(w, 0.5, w, 'stone');
      } else if (k === 'ashwood_stair') box(1, 0.16, 2, 'wood');
      else if (k.includes('spiralstair')) cylinder(1, 1, 'metal');
      else if (k === 'stone_pile') box(2, 1.3, 1, 'stone');
      else if (k.startsWith('piece_table') || k.startsWith('piece_bench')) box(2, 0.25, 1, 'wood', 0, 0.6);
      else if (k.startsWith('darkwood_roof') || k.startsWith('wood_roof')) {
        if (!$('roof').checked) continue;
        let slope = k.endsWith('67') ? 2 : k.endsWith('45') ? 1 : 0.5;
        let depth = slope === 2 ? 1 : 2;
        box(2.07, 0.16, depth + 0.07, 'roof', 0, 0, 0, slope);
        if (!map) box(2.1, 0.12, 0.1, 'dark', 0, (-depth * slope) / 2, depth / 2);
      } else if (k.includes('floor')) {
        let w = k.includes('1x1') ? 1 : 2,
          h = k.startsWith('stone') ? 0.53 : 0.14;
        box(w, h, w, k.startsWith('stone') ? 'stone' : k.startsWith('iron') ? 'metal' : 'wood');
      } else if (k.startsWith('stone_wall')) {
        let w = k.includes('4x2') ? 4 : k.includes('2x1') ? 2 : 1;
        box(w, w === 4 ? 2 : 1, 1, 'stone');
      } else if (k === 'stone_pillar' || k === 'stone_arch') box(1, 2, 1, 'stone');
      else if (k.includes('stone_fence')) {
        box(2, 0.22, 0.35, 'stone', 0, 0.38);
        box(0.3, 1, 0.35, 'stone', -0.85);
        box(0.3, 1, 0.35, 'stone', 0.85);
      } else if (k.includes('portal_')) {
        if (map) {
          box(2.4, 0.4, 1.1, 'portal', 0, 4);
          continue;
        }
        for (let i = 0; i < 14; i++) {
          let l = (i * Math.PI) / 7,
            r = ((i + 1) * Math.PI) / 7;
          face(
            [
              [l, 1.55],
              [r, 1.55],
              [r, 1.16],
              [l, 1.16],
            ].map(([t, d]) => pos(Math.cos(t) * d, 1.55 + Math.sin(t) * d, 0)),
            'portal',
            0.78 + 0.22 * (i % 2),
          );
        }
      } else if (k.includes('chest')) {
        box(k === 'piece_chest_blackmetal' ? 2.1 : 1.75, 1, 1, 'chest', 0, 0.46);
        box(1.7, 0.12, 1.06, 'metal', 0, 0.83);
      } else if (k === 'windmill') {
        cylinder(1.6, 6, 'wood', 0, 0.57);
        cylinder(1.5, 1.2, 'roof', 6, 0.08);
        for (let i = 0; i < 4; i++) {
          let t = (i * Math.PI) / 2 + 0.5;
          face(
            [
              [0.15, -0.15],
              [4.3, -0.48],
              [4.3, 0.46],
              [0.15, 0.17],
            ].map(([r, v]) =>
              pos(r * Math.cos(t) - v * Math.sin(t), 5 + r * Math.sin(t) + v * Math.cos(t), 1.4),
            ),
            '#eed3a5',
          );
        }
      } else if (k === 'incinerator') {
        cylinder(0.9, 1.5, 'metal');
        cylinder(0.08, 2.7, 'metal', 1.5);
      } else if (['smelter', 'blastfurnace', 'charcoal_kiln', 'eitrrefinery'].includes(k)) {
        cylinder(1.35, 3.8, 'stone', 0, 0.58);
        cylinder(0.53, 0.12, 'fire', 3.8);
      } else if (k.includes('pole') || k === 'piece_dvergr_lantern_pole') {
        box(0.27, k.includes('4') ? 4 : k === 'wood_pole' ? 1 : 2, 0.27, 'dark');
      } else if (k.includes('beam') || k === 'darkwood_arch') {
        let slope = k.endsWith('_26') ? 0.5 : k.endsWith('_45') ? 1 : k.endsWith('_67') ? 2 : 0;
        let w = k.includes('4x4') ? 4 : k === 'wood_beam_1' ? 1 : 2;
        if (slope) {
          if (!$('roof').checked) continue;
          let L = slope === 2 ? 0.5 : 1;
          for (let side of [-0.09, 0.09])
            face(
              [
                pos(-L, -L * slope - 0.08, side),
                pos(L, L * slope - 0.08, side),
                pos(L, L * slope + 0.08, side),
                pos(-L, -L * slope + 0.08, side),
              ],
              'dark',
            );
        } else box(w, 0.25, 0.25, 'dark');
      } else if (k.includes('stair') || k.includes('ladder')) {
        for (let i = 0; i < 5; i++)
          box(2, 0.24, 0.41, k.startsWith('stone') ? 'stone' : 'wood', 0, i * 0.2 - 0.4, 0.8 - i * 0.4);
      } else if (k.includes('wood_wall_roof')) {
        if ($('roof').checked) face([pos(-1, -1, 0), pos(1, -1, 0), pos(1, 1, 0)], 'wood');
      } else if (k.includes('wall') || k.includes('gate')) {
        const h = k.includes('half') ? 1 : k.includes('quarter') ? 0.5 : 2;
        box(k.includes('gate') ? 2.5 : 2, h, 0.21, k.includes('metal') ? 'glass' : 'wood');
      } else if (k.includes('bed')) {
        box(1.45, 0.65, 2.4, '#c28774', 0, 0.32);
        box(1.3, 0.25, 0.5, '#ecdaba', 0, 0.72, 0.8);
      } else if (k.includes('throne')) {
        box(1.1, 0.8, 1, 'wood', 0, 0.4);
        box(1.1, 2, 0.2, 'chest', 0, 1, -0.5);
      } else if (k === 'fire_pit_iron') {
        cylinder(0.8, 0.5, 'metal');
        cylinder(0.62, 0.2, 'fire', 0.5);
      } else if (k === 'blackforge_ext4_gemcutter') {
        box(1.3, 0.9, 0.7, 'metal', 0, 0.45);
        cylinder(0.31, 0.15, 'stone', 0.9);
      } else if (k === 'hearth') {
        box(3, 0.35, 1.6, 'stone');
        box(2, 0.45, 1, 'fire', 0, 0.4);
      } else if (k.includes('lantern') || k.includes('torch')) box(0.34, 0.55, 0.34, 'fire');
      else if (k === 'piece_xmastree') {
        cylinder(1.25, 4, 'tree', 0, 0.03);
      } else if (
        k === 'piece_workbench' ||
        k === 'forge' ||
        k === 'blackforge' ||
        k === 'piece_magetable' ||
        k === 'fermenter'
      )
        box(1.85, 1.3, 1.2, 'wood', 0, 0.65);
    }
  }
  const motion = $('motion'),
    tourButton = $('tour');
  const presets = Array.from(root.querySelectorAll('[data-light]'));
  motion.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tour = null,
    elapsed = 0,
    previousTime = 0,
    timer,
    visible = false;
  function stopTour() {
    if (tour === null) return;
    tour = null;
    tourButton.textContent = '▶ Kamerafahrt';
    tourButton.setAttribute('aria-pressed', 'false');
  }
  function resume() {
    previousTime = 0;
    clearTimeout(timer);
    if (visible && !document.hidden) redraw();
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  }).observe(gl);
  document.addEventListener('visibilitychange', resume);
  presets.forEach(
    (button) =>
      (button.onclick = () => {
        light = button.dataset.light;
        presets.forEach((option) => option.setAttribute('aria-pressed', String(option === button)));
        redraw();
      }),
  );
  tourButton.onclick = () => {
    if (tour !== null) {
      stopTour();
      redraw();
      return;
    }
    $('roof').checked = true;
    selectView(0);
    tour = 0;
    previousTime = 0;
    tourButton.textContent = '■ Fahrt beenden';
    tourButton.setAttribute('aria-pressed', 'true');
  };
  motion.onchange = () => {
    if (!motion.checked) stopTour();
    resume();
  };
  root.addEventListener(
    'click',
    (e) => {
      if (
        e.target.closest(
          '[data-control="turn"],[data-control="plus"],[data-control="minus"],[data-control="inside"],[data-control="roof"]',
        )
      )
        stopTour();
    },
    true,
  );
  function draw(now) {
    clearTimeout(timer);
    const dt = previousTime ? Math.max(0, (now - previousTime) / 1000) : 0;
    previousTime = now;
    scheduled = false;
    const detailed = !!model && !failed && !map;
    gl.style.display = detailed ? 'block' : 'none';
    canvas.style.display = detailed ? 'none' : '';
    $('daylight').hidden = !detailed;
    $('inside').hidden = !detailed || view === 0;
    $('inside').setAttribute('aria-pressed', String(inside));

    if (detailed) {
      W = gl.clientWidth;
      H = Math.round(Math.min(600, Math.max(310, W * 0.63)));
      try {
        if (visible && !document.hidden) {
          if (motion.checked) elapsed += dt;
          if (tour !== null) {
            tour += dt;
            if (tour >= 48) stopTour();
          }
        }
        model({
          W,
          H,
          angle,
          pitch,
          zoom,
          light,
          time: elapsed,
          tour,
          inside,
          view,
          dragging: !!drag,
          roof: $('roof').checked,
        });
      } catch (error) {
        console.warn(error);
        fallback();
        return;
      }
    } else drawOverview();
    if (detailed && visible && !document.hidden && (motion.checked || tour !== null))
      timer = setTimeout(redraw, tour !== null ? 20 : 70);
    updateCaption(detailed);
  }
  function drawOverview() {
    W = canvas.clientWidth;
    H = Math.round(Math.min(600, Math.max(310, W * 0.63)));
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.height = H + 'px';
    ctx.scale(dpr, dpr);
    const [cx, cz, cy, span] =
      view === 3
        ? [33, -416, 36, 22]
        : view === 0
          ? [69, -349, 34, 188]
          : view === 1
            ? [32, -373, 37, 109]
            : [136, -348, 36, 55];
    const scale =
      zoom *
      Math.min(
        W / span,
        H /
          (view === 3 ? 23 : view === 0 ? (map ? 168 : 113) : view === 1 ? (map ? 113 : 72) : map ? 46 : 37),
      );
    const ca = Math.cos(angle),
      sa = Math.sin(angle),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    // Orthographic projection with the vertical axis along world Y.
    function project([x, y, z]) {
      x -= cx;
      z -= cz;
      y -= cy;
      let a = x * ca + z * sa,
        b = z * ca - x * sa;
      return [W / 2 + panX + scale * a, H / 2 + panY - scale * (b * sp + y * cp), y * sp - b * cp];
    }
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1b3341');
    grad.addColorStop(1, '#0e1e28');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    if (map) window.villageTerrain.drawPlan(ctx, project, scale);
    function path(p) {
      ctx.beginPath();
      for (let i = 0; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
    }
    ctx.strokeStyle = '#9ec6d11f';
    ctx.lineWidth = 0.65;
    for (let i = -650; i < 450; i += 10) {
      path([project([i, 28, -700]), project([i, 28, 200])]);
      ctx.stroke();
      path([project([-500, 28, i]), project([500, 28, i])]);
      ctx.stroke();
    }
    let projected = [];
    for (let [points, col] of faces) {
      let p = points.map(project);
      if (
        p.every((t) => t[0] < 0) ||
        p.every((t) => t[0] > W) ||
        p.every((t) => t[1] < 0) ||
        p.every((t) => t[1] > H)
      )
        continue;
      projected.push([p, col, p.reduce((a, t) => a + t[2], 0) / p.length]);
    }
    projected.sort((a, b) => a[2] - b[2]);
    ctx.strokeStyle = map ? '#1026308c' : '#08191f80';
    ctx.lineWidth = map ? 0.38 : 0.47;
    ctx.lineJoin = 'round';
    for (let [p, col] of projected) {
      path(p);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
    }
    function label(text, x, z, dx, dy) {
      let [u, v] = project([x, 32, z]);
      ctx.font = '500 12px system-ui';
      let w = ctx.measureText(text).width + 14;
      let tx = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, u + dx)),
        ty = Math.max(15, Math.min(H - 15, v + dy));
      if (u < 0 || u > W || v < 0 || v > H) return;
      ctx.strokeStyle = '#c6dee5';
      ctx.lineWidth = 0.85;
      path([
        [u, v],
        [tx, ty],
      ]);
      ctx.stroke();
      ctx.fillStyle = '#ffdfab';
      ctx.beginPath();
      ctx.arc(u, v, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#091922ee';
      ctx.beginPath();
      ctx.roundRect(tx - w / 2, ty - 11, w, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#f0f3ef';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx, ty);
    }
    if (map) {
      if (view === 0) {
        label('Hauptlager', 33, -377, -29, 36);
        label('Teehaus am See', 140, -353, 0, -Math.max(52, scale * 26));
        label('Windmühlen', 70, -356, 12, -Math.max(39, scale * 19));
        label('Portalring', 63, -395, 48, 42);
      }
      if (view === 1) {
        label('Graustenbau', 33, -416, -48, -18);
        label('Schwarzmarmor', -4, -377, 0, -48);
        label('Hauptlager', 32, -377, -40, 35);
        label('Schmelzen', 64, -378, 29, -32);
        label('Portale', 63, -396, 36, 39);
        label('Windmühlen', 70, -356, 0, -35);
      }
      if (view === 2) {
        label('Halle', 137, -353, -20, 42);
        label('Steg', 142, -334, -42, -23);
      }
      ctx.fillStyle = '#d5e6ed';
      ctx.font = '12px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', W - 23, 19);
      path([
        [W - 23, 29],
        [W - 28, 43],
        [W - 23, 40],
        [W - 18, 43],
      ]);
      ctx.fill();
      let m = [20, 10, 5, 2, 1].find((m) => scale * m <= W * 0.27) || 1;
      ctx.strokeStyle = '#c4d9e3';
      ctx.lineWidth = 1.5;
      path([
        [16, H - 20],
        [16, H - 15],
        [16 + scale * m, H - 15],
        [16 + scale * m, H - 20],
      ]);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText(m + ' m', 16, H - 30);
    }
  }
  let lastCaption;
  function updateCaption(detailed) {
    const key = [detailed, view, light, map].join();
    if (lastCaption === key) return;
    lastCaption = key;
    const caption =
      (detailed
        ? '<span>' +
          ['Ganzes Dorf', 'Hauptlager', 'Teehaus am See', 'Graustenbau'][view] +
          ' · ' +
          presets.find((button) => button.dataset.light === light).textContent +
          '</span><span>'
        : '<span><i style="background:#68dfed"></i>Portale</span><span>') +
      (map ? 'Ziehen zum Verschieben' : 'Ziehen zum Drehen und Neigen') +
      '</span>';
    if ($('caption').innerHTML !== caption) $('caption').innerHTML = caption;
    root
      .querySelectorAll('[data-p]')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.p === view)));
  }
  function redraw() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(draw);
    }
  }

  function selectView(next) {
    stopTour();
    if (inside) $('roof').checked = !map;
    inside = false;
    view = next;
    gl.setAttribute(
      'aria-label',
      '3D-Modell · ' + ['Ganzes Dorf', 'Hauptlager', 'Teehaus am See', 'Graustenbau'][view],
    );
    panX = panY = 0;
    zoom = 1;
    angle = map ? 0 : view === 0 ? 0.12 : view === 2 ? 2.48 : -0.61;
    pitch = map ? Math.PI / 2 : view === 2 ? 0.33 : view === 3 ? 0.48 : 0.69;
    canvas.setAttribute(
      'aria-label',
      (map ? 'Lageplan' : '3D-Modell') +
        ' · ' +
        ['Gesamte Siedlung', 'Zuhause', 'Teehaus am See', 'Graustenbau'][view],
    );
    build();
    redraw();
  }
  root.querySelectorAll('[data-mode]').forEach(
    (button) =>
      (button.onclick = () => {
        map = button.dataset.mode === 'map';
        root
          .querySelectorAll('[data-mode]')
          .forEach((option) => option.setAttribute('aria-pressed', String(option === button)));
        $('turn').hidden = map;
        $('roof').checked = !map;
        selectView(view);
      }),
  );
  root
    .querySelectorAll('[data-p]')
    .forEach((button) => (button.onclick = () => selectView(Number(button.dataset.p))));
  $('inside').onclick = () => {
    inside = !inside;
    $('roof').checked = !inside;
    pitch = inside ? 1.27 : view === 1 ? 0.69 : view === 3 ? 0.48 : 0.33;
    angle = view === 1 || view === 3 ? -0.61 : inside ? 1.55 : 2.48;
    zoom = 1;
    build();
    redraw();
  };
  $('minus').onclick = () => {
    zoom = Math.max(0.55, zoom / 1.26);
    redraw();
  };
  $('plus').onclick = () => {
    zoom = Math.min(4, zoom * 1.26);
    redraw();
  };
  $('turn').onclick = () => {
    angle += Math.PI / 4;
    redraw();
  };
  $('roof').onchange = () => {
    if (inside && $('roof').checked) return selectView(view);
    build();
    redraw();
  };
  function move(dx, dy) {
    stopTour();
    if (map) {
      panX += dx;
      panY += dy;
    } else {
      angle += dx * 0.009;
      pitch = Math.max(0.12, Math.min(1.54, pitch + dy * 0.007));
    }
    redraw();
  }
  let drag;
  canvas.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY];
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    move(e.clientX - drag[0], e.clientY - drag[1]);
    drag = [e.clientX, e.clientY];
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    redraw();
  };
  canvas.onkeydown = (e) => {
    if (e.key === 'Escape') {
      stopTour();
      redraw();
      return;
    }
    const directions = {
      ArrowLeft: [-24, 0],
      ArrowRight: [24, 0],
      ArrowDown: [0, 24],
      ArrowUp: [0, -24],
    };
    if (directions[e.key]) {
      e.preventDefault();
      move(...directions[e.key]);
    }
  };
  for (const key of ['onpointerdown', 'onpointermove', 'onlostpointercapture', 'onkeydown'])
    gl[key] = canvas[key];
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      loadModel();
      selectView(view);
      window.addEventListener('resize', redraw);
    },
    { rootMargin: '500px' },
  );
  observer.observe(canvas);
})();
