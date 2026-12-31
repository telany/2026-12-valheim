(() => {
  let library;
  window.loadThree = () => library ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'assets/three-180.min.js';
    script.onload = () => resolve(window.TeaThree);
    script.onerror = reject;
    document.head.append(script);
  });

  const root = document.querySelector('#posten');
  const canvas = root.querySelector('canvas');
  const buttons = root.querySelectorAll('[data-shot]');
  function display({ T, renderer, scene, camera, world, batches, shapes, ground }) {
    scene.background = new T.Color(0xb9d7dc);
    scene.fog = new T.FogExp2(0xb9d7dc, 0.002);
    camera.far = 2600;
    camera.near = 0.45;
    const pins = root.querySelectorAll('[data-pin]');
    const objects = [];
    for (const { shape, material, layer, area, parts } of batches.values()) {
      const luminous = material === 'portal' || material === 'light';
      const finish = luminous ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({
        roughness: material === 'metal' ? 0.46 : 0.84,
        metalness: material === 'metal' ? 0.28 : 0,
      });
      const mesh = new T.InstancedMesh(shapes[shape], finish, parts.length);
      parts.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      mesh.castShadow = mesh.receiveShadow = !luminous;
      world.add(mesh);
      objects.push({ mesh, layer, area });
    }

    const sun = new T.DirectionalLight(0xffe1b5, 3.1);
    sun.position.set(38, 68, 34);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 150 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.025;
    sun.shadow.bias = -0.00015;
    const rim = new T.DirectionalLight(0xa3deff, 1.6);
    rim.position.set(-36, 24, -45);
    scene.add(sun, sun.target, rim, new T.HemisphereLight(0xe4f6ff, 0xcbac99, 1.65));
    // Sample depth at each terrain vertex so shallow water follows the saved coastline.
    const seaLevel = -1.47;
    const sea = ground.clone();
    const { position, color } = sea.attributes;
    const deep = new T.Color(0x12435c), shoal = new T.Color(0x4ca49a);
    const tint = new T.Color();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      const depth = Math.max(0, seaLevel - position.getY(i));
      const ripple = Math.sin(2.4 * x + 0.7 * z) * Math.cos(z * 1.4 - x * 0.63);
      position.setY(i, seaLevel + 0.055 * ripple);
      tint.copy(deep).lerp(shoal, Math.exp(-depth * 0.32)).multiplyScalar(0.9 + ripple * 0.14);
      color.setXYZ(i, tint.r, tint.g, tint.b);
    }
    sea.computeVertexNormals();
    const water = new T.Mesh(sea, new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.36, metalness: 0.16, flatShading: true,
    }));
    water.receiveShadow = true;
    world.add(water);
    const horizon = new T.Mesh(new T.PlaneGeometry(1700, 1700),
      new T.MeshStandardMaterial({ color: deep, roughness: 0.36, metalness: 0.16 }));
    horizon.rotation.x = -Math.PI / 2;
    horizon.position.y = seaLevel - 0.09;
    scene.add(horizon);
    renderer.shadowMap.autoUpdate = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));

    // Targets use the same mirrored X axis as the village.
    const shots = [
      [5, 6, 2, 0.67, 0.56, 125],
      [0, 2, 0, -0.33, 1.12, 118],
      [0, 1.8, 0, -0.18, 1.12, 104],
      [-52, 1, 48, 0.78, 1.03, 312],
      [99, 2, 22, Math.PI, 1.47, 456],
      [-14, 8, 14, 2.36, 1.08, 34],
      [162, 2, -61, 2.55, 0.89, 84],
      [213, 3, 77, 3.55, 0.84, 121],
      [0, 8, 22, Math.PI, 0.99, 22],
    ];
    let shot, yaw, pitch, zoom, drag, pending, distance;
    const pan = root.querySelector('[data-pan]');
    const panning = () => pan.getAttribute('aria-pressed') === 'true';
    pan.onclick = () => pan.setAttribute('aria-pressed', !panning());
    function shift(dx, dy) {
      const scale = 2 * distance * Math.tan(camera.fov * Math.PI / 360) / canvas.clientHeight;
      const forward = dy / Math.max(0.35, Math.sin(pitch));
      target.x += (dx * Math.cos(yaw) + forward * Math.sin(yaw)) * scale;
      target.z += (forward * Math.cos(yaw) - dx * Math.sin(yaw)) * scale;
      target.x = Math.max(-180, Math.min(300, target.x));
      target.z = Math.max(-165, Math.min(220, target.z));
      update();
    }
    const target = new T.Vector3();
    function draw() {
      pending = false;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      distance = shots[shot][5] * Math.max(1, 1.28 / camera.aspect) / zoom;
      scene.fog.density = 0.5 / (distance + 95);
      camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance).add(target);
      camera.lookAt(target);
      renderer.render(scene, camera);
      const occupied = [];
      for (const pin of pins) {
        pin.hidden = shot !== 4 || zoom > 1.8;
        if (pin.hidden) continue;
        const [x, y, z] = shots[pin.dataset.pin];
        const point = new T.Vector3(x, y + 6, z).project(camera);
        const px = (point.x + 1) * w / 2, py = (1 - point.y) * h / 2;
        const half = pin.offsetWidth / 2;
        const left = Math.max(half + 4, Math.min(w - half - 4, px));
        const top = Math.max(pin.offsetHeight + 4, py - 6);
        pin.hidden = px < 0 || px > w || py < 0 || py > h ||
          occupied.some(([u, v, r]) => Math.abs(u - left) < half + r + 4 && Math.abs(v - top) < pin.offsetHeight + 4);
        if (!pin.hidden) {
          pin.style.left = left + 'px';
          pin.style.top = top + 'px';
          occupied.push([left, top, half]);
        }
      }
    }
    function update(dx = 0, dy = 0, factor = 1) {
      yaw += dx;
      pitch = Math.max(0.06, Math.min(1.56, pitch + dy));
      zoom = Math.max(0.72, Math.min(4, zoom * factor));
      if (!pending) pending = requestAnimationFrame(draw);
    }
    function select(i) {
      shot = i;
      pan.setAttribute('aria-pressed', false);
      const [x, y, z, angle, elevation] = shots[i];
      target.set(x, y, z);
      yaw = angle;
      pitch = elevation;
      zoom = 1;
      for (const { mesh, layer, area } of objects)
        mesh.visible = ![1, 2, 5, 8].includes(i) || (!area && (
          layer === 'ground' || (i === 1 && layer === 'arches') ||
          ((i === 5 || i === 8) && layer !== 'roof' && layer !== 'land')
        ));
      buttons.forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.shot) === i));
      const radius = i === 4 ? 205 : i === 3 ? 140 : 54;
      sun.target.position.set(x, 0, z);
      sun.position.set(x + radius, radius * 1.8, z + radius * 0.9);
      Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius,
        bottom: -radius, far: radius * 4 });
      sun.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
      update();
    }
    pins.forEach(b => b.onclick = () => select(Number(b.dataset.pin)));
    buttons.forEach(b => b.onclick = () => select(Number(b.dataset.shot)));
    const moves = { left: [-0.24], right: [0.24], in: [0, 0, 1.2], out: [0, 0, 1 / 1.2] };
    root.querySelectorAll('[data-action]').forEach(b => b.onclick = () => update(...moves[b.dataset.action]));
    canvas.onkeydown = e => {
      const step = { ArrowLeft: moves.left, ArrowRight: moves.right, ArrowUp: [0, 0.12],
        ArrowDown: [0, -0.12], '+': moves.in, '-': moves.out }[e.key];
      if (step) {
        e.preventDefault();
        if (panning() && e.key.startsWith('Arrow')) shift(step[0] * 120, -(step[1] || 0) * 240);
        else update(...step);
      }
    };
    canvas.onpointerdown = e => {
      canvas.setPointerCapture(e.pointerId);
      drag = e;
    };
    canvas.onpointermove = e => {
      if (drag?.pointerId !== e.pointerId) return;
      const dx = drag.clientX - e.clientX, dy = drag.clientY - e.clientY;
      if (panning()) shift(dx, dy);
      else update(dx * 0.009, -dy * 0.008);
      drag = e;
    };
    canvas.onlostpointercapture = () => { drag = null; };
    new ResizeObserver(() => {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      update();
    }).observe(canvas);
    select(4);
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    observer.disconnect();
    window.loadThree().then(T => window.createVillage(T, canvas, window.VALHEIM_POSTEN, display))
      .catch(error => {
        console.warn(error);
        canvas.style.display = 'none';
        root.querySelector('.building-toolbar').style.display = 'none';
        root.querySelector('#post-help').textContent = 'Das 3D-Modell benötigt WebGL 2. Die Ansicht konnte nicht geladen werden.';
      });
  }, { rootMargin: '400px' });
  observer.observe(canvas);
})();
