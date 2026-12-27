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
    scene.add(sun, rim, new T.HemisphereLight(0xe4f6ff, 0xcbac99, 1.65));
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
      [0, 7, 0, 0.67, 0.52, 105],
      [0, 2, 0, -0.33, 1.12, 118],
      [9, 1.8, -18, -0.36, 0.86, 51],
      [-52, 1, 48, 0.78, 1.03, 312],
      [3, 0, 9, -0.74, 0.96, 224],
      [-14, 8, 14, 2.36, 1.08, 34],
    ];
    let shot, yaw, pitch, zoom, drag, pending;
    const target = new T.Vector3();
    function draw() {
      pending = false;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const distance = shots[shot][5] * Math.max(1, 1.28 / camera.aspect) / zoom;
      scene.fog.density = 0.5 / (distance + 95);
      camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance).add(target);
      camera.lookAt(target);
      renderer.render(scene, camera);
    }
    function update(dx = 0, dy = 0, factor = 1) {
      yaw += dx;
      pitch = Math.max(0.06, Math.min(1.56, pitch + dy));
      zoom = Math.max(0.72, Math.min(4, zoom * factor));
      if (!pending) pending = requestAnimationFrame(draw);
    }
    function select(i) {
      shot = i;
      const [x, y, z, angle, elevation] = shots[i];
      target.set(x, y, z);
      yaw = angle;
      pitch = elevation;
      zoom = 1;
      for (const { mesh, layer, area } of objects)
        mesh.visible = i === 3 || i === 4 || (!area && (
          i === 0 || layer === 'ground' || (i === 1 && layer === 'arches') ||
          (i === 5 && layer !== 'roof' && layer !== 'land')
        ));
      buttons.forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.shot) === i));
      renderer.shadowMap.needsUpdate = true;
      update();
    }
    buttons.forEach(b => b.onclick = () => select(Number(b.dataset.shot)));
    const moves = { left: [-0.24], right: [0.24], in: [0, 0, 1.2], out: [0, 0, 1 / 1.2] };
    root.querySelectorAll('[data-action]').forEach(b => b.onclick = () => update(...moves[b.dataset.action]));
    canvas.onkeydown = e => {
      const step = { ArrowLeft: moves.left, ArrowRight: moves.right, ArrowUp: [0, 0.12],
        ArrowDown: [0, -0.12], '+': moves.in, '-': moves.out }[e.key];
      if (step) {
        e.preventDefault();
        update(...step);
      }
    };
    canvas.onpointerdown = e => {
      canvas.setPointerCapture(e.pointerId);
      drag = e;
    };
    canvas.onpointermove = e => {
      if (drag?.pointerId !== e.pointerId) return;
      update((drag.clientX - e.clientX) * 0.009, (e.clientY - drag.clientY) * 0.008);
      drag = e;
    };
    canvas.onlostpointercapture = () => { drag = null; };
    new ResizeObserver(() => {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      update();
    }).observe(canvas);
    select(0);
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
