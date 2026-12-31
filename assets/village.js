// Coordinates are in metres, relative to the lake surface and the tee house.
window.createVillage = (T, canvas, { names, pieces }, postView) => {
  const { waterLevel } = window.villageTerrain;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.25, 850);
  scene.fog = new T.FogExp2(0xc0d9dc, 0.009);
  const weather = !postView && window.createVillageWeather(T, scene);
  const chimneys = [],
    rotors = [];
  const world = new T.Group();
  world.scale.x = -1;
  scene.add(world);
  let seed = 391;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const shapes = {
    box: new T.BoxGeometry(),
    round: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    cone: new T.ConeGeometry(0.5, 1, 8),
    rock: new T.IcosahedronGeometry(0.5),
  };
  const batches = new Map(),
    tmp = new T.Object3D(),
    frame = new T.Matrix4(),
    lights = [];
  let area = 0,
    layer = 'land';
  const timber = 0x784226,
    oak = 0xa76031,
    trim = 0x462421,
    gold = 0xd79c4f,
    iron = 0x36404b,
    slate = 0x344c5b,
    stone = 0x92918a;
  function part(color, x, y, z, w, h, d, rx = 0, rz = 0, shape = 'box', material = 'matte', ry = 0) {
    if (
      material === 'matte' &&
      (color === stone || color === 0x938577 || color === slate || color === 0xb2aba0)
    )
      material = 'masonry';
    if (material === 'matte' && (color === iron || color === gold)) material = 'metal';
    tmp.position.set(x, y, z);
    tmp.rotation.set(rx, ry, rz);
    tmp.scale.set(w, h, d);
    tmp.updateMatrix();
    const key = [shape, material, layer, area].join('/');
    if (!batches.has(key)) batches.set(key, { shape, material, layer, area, parts: [] });
    batches
      .get(key)
      .parts.push([
        tmp.matrix.clone().premultiply(frame),
        new T.Color(color).multiplyScalar(0.72 + random() * 0.46),
      ]);
  }
  function wood(...args) {
    const [c, x, y, z, w, h, d, rx, rz] = args;
    part(c, x, y, z, w, h, d, rx, rz, 'box', 'wood');
  }
  function barrel(c, x, y, z, d, h) {
    part(c, x, y, z, d, h, d, 0, 0, 'round');
  }
  function pine(x, y, z, h) {
    barrel(trim, x, y + h * 0.26, z, h * 0.055, h * 0.53);
    for (let j = 0; j < 4; j++) {
      const d = h * (0.52 - j * 0.085);
      part(
        [0x183f3b, 0x21544a, 0x306653, 0x477960][j],
        x,
        y + h * (0.37 + j * 0.16),
        z,
        d,
        h * 0.46,
        d,
        0,
        0,
        'cone',
      );
    }
  }
  function glow(x, y, z, size) {
    const p = new T.Vector3(x, y, z).applyMatrix4(frame);
    lights.push([p, size, layer]);
    part(0xffcc66, x, y, z, 0.27 * size, 0.44 * size, 0.27 * size, 0, 0, 'round', 'light');
  }
  // The camp is made up of individual saved structures, including partial huts.
  function campPiece(k) {
    const hide = 0xb47c48, straw = 0xb49656, bone = 0xe2d2a3;
    if (k.startsWith('goblin_roof')) {
      if (k.endsWith('cap')) {
        part(straw, 0, 0.45, 0, 3.2, 1.65, 3.2, 0, 0, 'cone');
        barrel(trim, 0, 1.36, 0, 0.17, 0.8);
      } else {
        const corner = k.endsWith('corner');
        for (let j = 0; j < 8; j++) {
          const z = (j + 0.5) / 4 - 1;
          const width = corner ? z + 1.05 : 2.12;
          part(j % 3 ? straw : hide, (2.12 - width) / 2, -z, z, width, 0.19, 0.49, Math.PI / 4);
          if (corner) part(straw, z, -z, (2.12 - width) / 2, 0.49, 0.19, width, 0, -Math.PI / 4);
        }
        wood(trim, 0, -0.96, 1, 2.2, 0.14, 0.16);
      }
    } else if (k.startsWith('goblin_woodwall')) {
      const h = k.endsWith('1m') ? 1 : 2;
      for (let j = 0; j < 7; j++)
        wood(j % 2 ? timber : hide, (j - 3) * 0.285, 0, 0, 0.28, h, 0.16);
      for (const sign of [-1, 1]) wood(trim, 0, sign * h * 0.34, 0, 2.1, 0.12, 0.25);
      if (k.endsWith('ribs')) for (let i = -2; i <= 2; i++)
        part(bone, i * 0.39, 0.2, 0.17, 0.09, 1.6, 0.09, 0, -i * 0.14, 'round');
    } else if (k === 'goblin_fence' || k === 'piece_sharpstakes') {
      for (let j = -2; j <= 2; j++) {
        const h = 1.35 + random() * 0.55;
        barrel(timber, j * 0.4, h / 2 - 0.18, 0, 0.24, h);
        part(hide, j * 0.4, h, 0, 0.24, 0.43, 0.24, 0, 0, 'cone');
      }
      wood(trim, 0, 0.72, 0, 2.15, 0.14, 0.31);
    } else if (k.startsWith('goblin_pole') || k === 'goblin_totempole') {
      const h = k.endsWith('small') ? 2 : 4;
      barrel(trim, 0, 0, 0, 0.25, h);
      for (const y of [-0.38, 0.38]) barrel(hide, 0, h * y, 0, 0.31, 0.21);
      if (k.endsWith('totempole')) {
        part(bone, 0, 1.7, 0, 1.16, 1.22, 0.88, 0, 0, 'rock');
        for (const side of [-1, 1]) part(bone, side * 0.7, 2.1, 0, 0.4, 1.2, 0.4, 0, -side, 'cone');
      }
    } else if (k === 'bonfire' || k === 'fire_pit') {
      const r = k === 'bonfire' ? 1.65 : 0.68;
      for (let j = 0; j < 10; j++) {
        const a = j * Math.PI / 5;
        part(stone, r * Math.cos(a), 0.12, r * Math.sin(a), r * 0.7, 0.45, r * 0.7, 0, a, 'rock');
        part(timber, r * 0.36 * Math.sin(a), r * 0.62, r * 0.36 * Math.cos(a),
          0.19, r * 1.65, 0.19, -0.55, 0, 'round', 'wood', a);
      }
      part(0xff9827, 0, r, 0, r, 1.92 * r, r, 0, 0, 'cone', 'light');
    } else if (k === 'wood_wall_log') {
      for (let j = -1; j <= 1; j++) part(timber, 0, j * 0.28, 0, 0.32, 2, 0.32, 0, Math.PI / 2, 'round');
    } else if (k === 'Pickable_Barley_Wild') {
      for (let j = -2; j <= 2; j++) part(0xd8b056, j * 0.12, 0.5, 0, 0.11, 1, 0.1, 0, -j * 0.15, 'cone');
    } else return false;
    return true;
  }
  function villagePiece(k) {
    const grey = 0x938577,
      ash = 0x69352a;
    if (k === 'Piece_flametal_pillar' || k === 'Piece_flametal_beam') {
      const beam = k.endsWith('beam');
      part(iron, 0, 0, 0, beam ? 2 : 0.28, beam ? 0.28 : 2, 0.28);
      for (const end of [-0.88, 0.88])
        part(0xc06946, beam ? end : 0, beam ? 0 : end, 0, beam ? 0.14 : 0.36, beam ? 0.36 : 0.14, 0.36);
    } else if (k === 'blackmarble_base_1') {
      part(0x302e3a, 0, 0, 0, 1, 0.9, 1);
      part(0x50495a, 0, 0.4, 0, 1.24, 0.18, 1.24);
    } else if (k === 'blackmarble_2x2x2') {
      part(0x302e3a, 0, 0, 0, 1.99, 1.98, 1.99);
      part(0x494654, 0, 0.99, 0, 1.97, 0.04, 1.97);
    } else if (k === 'wood_stepladder' || k === 'goblin_stepladder') {
      for (const x of [-0.46, 0.46]) wood(trim, x, 0, 0, 0.12, 2.83, 0.13, -Math.PI / 4);
      for (let j = -2; j <= 2; j++) wood(oak, 0, j * 0.4, -j * 0.4, 1, 0.1, 0.34);
    } else if (k === 'piece_banner01' || k === 'goblin_banner') {
      wood(trim, 0, 0, 0, 1.4, 0.08, 0.08);
      part(0x8c3328, 0, -1, 0, 1.19, 2, 0.045);
    } else if (k === 'blackmarble_2x1x1') {
      part(0x363344, 0, 0, 0, 1.99, 0.99, 0.99);
    } else if (k === 'ashwood_pole_1m') {
      wood(ash, 0, 0, 0, 0.24, 1, 0.24);
    } else if (k === 'Piece_grausten_pillarbeam_small') {
      part(grey, 0, 0, 0, 1, 0.35, 0.36);
    } else if (k.startsWith('Piece_grausten_floor')) {
      const w = k.endsWith('4x4') ? 4 : 2;
      part(grey, 0, 0, 0, w - 0.01, 0.48, w - 0.01);
      for (let x = 0.5 - w / 2; x < w / 2; x++)
        for (let z = 0.5 - w / 2; z < w / 2; z++) part(0xb9ac9f, x, 0.24, z, 0.977, 0.04, 0.977);
    } else if (k === 'Piece_grausten_wall_arch') {
      // Opposite rotations form the two halves of each vaulted opening.
      for (let j = 0; j < 10; j++) {
        const f = (j + 0.5) / 10;
        const height = 2 - 1.66 * Math.sqrt(1 - f ** 2);
        part(grey, 2 * f - 1, 1 - height / 2, 0, 0.202, height, 0.5);
      }
    } else if (k === 'Piece_grausten_wall_1x2') {
      part(grey, 0, 0, 0, 0.99, 1.98, 0.5);
    } else if (k === 'Piece_grausten_pillarbeam_medium') {
      part(grey, 0, 0, 0, 0.995, 0.58, 0.68);
      part(0xb4a799, 0, 0.28, 0, 1, 0.12, 0.83);
    } else if (k.startsWith('Piece_grausten_pillarbase')) {
      const width = k.endsWith('tapered') ? 0.64 : 0.84;
      part(grey, 0, 0, 0, width, 1, width);
      part(0xbab0a6, 0, 0.44, 0, width + 0.1, 0.12, width + 0.1);
    } else if (k === 'ashwood_stair') {
      for (let j = 0; j < 6; j++) wood(ash, 0, j / 6 - 0.4, 0.83 - j / 3, 1, 0.18, 0.36);
    } else if (k === 'ashwood_floor_1x1') {
      for (let j = -1; j <= 1; j++) wood(ash, 0, 0, j / 3, 1, 0.14, 0.326);
    } else if (k === 'piece_cauldron' || k === 'piece_MeadCauldron') {
      barrel(iron, 0, 0.28, 0, 0.94, 0.56);
      barrel(k === 'piece_cauldron' ? 0x98472a : gold, 0, 0.56, 0, 0.83, 0.03);
      for (const x of [-0.55, 0.55]) barrel(trim, x, 0.64, 0, 0.08, 1.28);
      wood(trim, 0, 1.26, 0, 1.22, 0.1, 0.1);
    } else if (k === 'treasure_stack' || k === 'treasure_pile') {
      for (let j = 0; j < 4; j++) barrel(gold, 0, j * 0.09, 0, 0.83 - j * 0.16, 0.12);
    } else if (k === 'crystal_wall_1x1' || k === 'Piece_grausten_window_2x2') {
      const size = k.startsWith('crystal') ? 1 : 2;
      for (const side of [-1, 1]) {
        part(grey, side * (size - 0.1) / 2, 0, 0, 0.1, size, 0.16);
        part(grey, 0, side * (size - 0.1) / 2, 0, size, 0.1, 0.16);
      }
      part(0x82bdcc, 0, 0, 0, 0.06, size, 0.06, 0, 0.65);
    } else if (k === 'ashwood_floor_2x2') {
      for (let j = -2; j <= 2; j++) wood(ash, 0, 0, j * 0.4, 2, 0.14, 0.394);
    } else if (k === 'ashwood_arch_big') {
      for (let j = 0; j < 12; j++) {
        const t = ((j + 0.5) * Math.PI) / 12;
        wood(ash, 1.85 * Math.cos(t), 1.85 * Math.sin(t), 0, 0.51, 0.23, 0.26, 0, Math.PI / 2 + t);
      }
    } else if (k === 'piece_chest_grausten') {
      part(grey, 0, 0.47, 0, 1.85, 0.94, 1);
      part(0xc3b7a5, 0, 0.93, 0, 1.95, 0.19, 1.09);
      part(gold, 0, 0.74, 0.54, 0.22, 0.38, 0.09);
    } else if (k === 'piece_Lavalantern') {
      barrel(iron, 0, 0.08, 0, 0.48, 0.16);
      part(0xff6026, 0, 0.42, 0, 0.35, 0.58, 0.35, 0, 0, 'round', 'light');
      barrel(trim, 0, 0.75, 0, 0.42, 0.11);
      lights.push([new T.Vector3(0, 0.42, 0).applyMatrix4(frame), 1.3, layer]);
    } else if (k === 'fire_pit_iron') {
      barrel(iron, 0, 0.24, 0, 1.5, 0.48);
      barrel(iron, 0, 0.49, 0, 1.65, 0.1);
      glow(0, 0.66, 0, 1);
    } else if (k === 'blackforge_ext4_gemcutter') {
      part(iron, 0, 0.45, 0, 1.3, 0.9, 0.7);
      barrel(gold, 0, 0.95, 0, 0.62, 0.1);
      part(0x54a59c, 0, 1.14, 0, 0.28, 0.28, 0.28, Math.PI / 4);
    } else if (k === 'blackforge_ext3_metalcutter') {
      part(iron, 0, 0.48, 0, 1.4, 0.95, 0.76);
      part(0x899195, 0, 1, 0, 0.87, 0.12, 0.87, Math.PI / 2, 0, 'round');
    } else if (k.startsWith('stone_wall') || k.includes('grausten_wall')) {
      const large = k.endsWith('4x2'),
        width = large ? 4 : k.endsWith('2x1') ? 2 : 1;
      const color = k.startsWith('stone') ? stone : 0x847673;
      for (let j = 0; j < (large ? 2 : 1); j++) {
        const count = width === 4 ? 2 + j : width;
        for (let i = 0; i < count; i++)
          part(
            color,
            width * ((i + 0.5) / count - 0.5),
            j - (large ? 0.5 : 0),
            0,
            width / count - 0.016,
            0.99,
            0.99,
          );
      }
    } else if (k === 'blackmarble_floor') {
      part(0x282837, 0, 0, 0, 2, 0.96, 2);
      part(0x474250, 0, 0.49, 0, 1.975, 0.05, 1.975);
    } else if (k === 'stone_pillar' || k.includes('pillarbase')) {
      part(stone, 0, 0, 0, 1, 2, 1);
      for (const y of [-0.88, 0.88]) part(0xbab4ac, 0, y, 0, 1.16, 0.22, 1.16);
    } else if (k.startsWith('Piece_grausten_pillar_arch')) {
      const scale = k.endsWith('small') ? 0.5 : 1;
      for (let j = 0; j < 8; j++) {
        const t = ((j + 0.5) * Math.PI) / 16;
        part(grey, scale * (1.8 * Math.cos(t) - 2), scale * (1.8 * Math.sin(t) - 1), 0, 0.36 * scale, 0.46 * scale, 0.82 * scale, 0, t - Math.PI / 2);
      }
    } else if (k === 'stone_arch') {
      for (let j = 0; j < 6; j++) {
        const t = ((j + 0.5) * Math.PI) / 12;
        part(stone, 1 - 1.6 * Math.cos(t), 1.6 * Math.sin(t) - 1, 0, 0.44, 0.74, 1, 0, Math.PI / 2 - t);
      }
    } else if (k === 'stone_pile') {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3 - j; i++)
          part(stone, (i - 1 + j / 2) * 0.62, j * 0.46 + 0.23, 0, 0.88, 0.68, 1.36, 0, 0, 'rock');
    } else if (k.startsWith('portal_')) {
      for (let j = 0; j < 20; j++) {
        const t = (j * Math.PI) / 10;
        const arc = (r, c, w, d, m) =>
          part(c, r * Math.cos(t), 1.65 + r * Math.sin(t), 0, w, 0.49, d, 0, t, 'box', m);
        arc(1.47, timber, 0.34, 0.43);
        arc(1.24, 0x52e6f4, 0.12, 0.17, 'portal');
        if (!(j % 2)) arc(1.47, 0xffbb60, 0.095, 0.47, 'light');
      }
    } else if (k === 'windmill') {
      barrel(stone, 0, 0.6, 0, 3.8, 1.2);
      barrel(timber, 0, 3.4, 0, 2.9, 5.4);
      part(slate, 0, 6.8, 0, 3.9, 2, 3.9, 0, 0, 'cone');
      const mount = new T.Group();
      mount.applyMatrix4(frame);
      const rotor = new T.Group();
      rotor.position.set(0, 5, 1.98);
      mount.add(rotor);
      world.add(mount);
      rotors.push(rotor);
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2;
        for (const [r, w, h, z, c] of [
          [2.3, 4.6, 0.18, 0, trim],
          [2.85, 3.37, 0.78, -0.12, 0xf6d8a2],
        ]) {
          const blade = new T.Mesh(shapes.box, new T.MeshStandardMaterial({ color: c }));
          blade.position.set(r * Math.cos(a), r * Math.sin(a), z);
          blade.scale.set(w, h, 0.16);
          blade.rotation.z = a;
          rotor.add(blade);
        }
      }
      part(gold, 0, 5, 2.14, 0.6, 0.6, 0.36);
    } else if (k === 'incinerator') {
      part(iron, 0, 0.75, 0, 1.6, 1.5, 1.35);
      part(gold, 0, 1.5, 0, 1.7, 0.12, 1.45);
      barrel(iron, 0, 2.8, 0, 0.12, 2.6);
      barrel(gold, 0, 4.1, 0, 0.22, 0.25);
    } else if (['smelter', 'blastfurnace', 'charcoal_kiln', 'eitrrefinery', 'piece_oven'].includes(k)) {
      const kiln = k === 'charcoal_kiln',
        h = k === 'blastfurnace' ? 5 : 3.3;
      if (kiln) part(0x514848, 0, 1, 0, 4.6, 4.2, 4.6, 0, 0, 'rock');
      else {
        barrel(stone, 0, h * 0.4, 0, 2.55, h * 0.8);
        barrel(iron, 0, h * 0.9, 0, 1.38, h * 0.35);
        for (const y of [0.24, h * 0.72]) barrel(iron, 0, y, 0, 2.66, 0.23);
      }
      if (k === 'smelter' || k === 'blastfurnace' || kiln)
        chimneys.push(new T.Vector3(0, h, 0).applyMatrix4(frame));
      part(0xff8234, 0, 0.76, kiln ? 1.98 : 1.26, 0.88, 0.58, 0.13, 0, 0, 'box', 'light');
    } else if (k.includes('spiralstair')) {
      barrel(iron, 0, 0.5, 0, 0.17, 1);
      for (let j = 0; j < 5; j++) {
        const t = (j * Math.PI) / 10;
        part(iron, 0.54 * Math.cos(t), j / 5, 0.54 * Math.sin(t), 1.14, 0.14, 0.38, 0, 0, 'box', 'matte', -t);
      }
    } else if (k === 'wood_floor_1x1' || k === 'iron_floor_2x2') {
      const d = k.startsWith('iron') ? 2 : 1;
      for (let i = 0; i < 6; i++)
        part(d === 2 ? iron : oak, 0, 0, d * ((i + 0.5) / 6 - 0.5), d, 0.13, d / 6 - 0.02);
    } else if (k.includes('metal_wall') || k.startsWith('iron_wall') || k === 'iron_grate') {
      const d = k.endsWith('1x1') ? 1 : 2;
      for (let j = 0; j <= 4; j++) part(iron, d * (j / 4 - 0.5), 0, 0, 0.065, d, 0.1);
      for (const y of [-0.47, 0.47]) part(iron, 0, y * d, 0, d, 0.12, 0.1);
    } else if (k === 'fermenter' || k === 'piece_beehive') {
      barrel(oak, 0, 0.79, 0, 1.4, 1.58);
      for (const y of [0.2, 1.32]) barrel(iron, 0, y, 0, 1.46, 0.13);
    } else if (k === 'piece_bench01') {
      wood(oak, 0, 0.52, 0, 2, 0.13, 0.48);
      for (const x of [-0.76, 0.76]) wood(trim, x, 0.25, 0, 0.17, 0.5, 0.44);
    } else if (
      k.startsWith('itemstand') ||
      k.includes('_ext') ||
      k.includes('arland') ||
      k.includes('mistletoe') ||
      k.includes('crown')
    ) {
      part(gold, 0, 0.1, 0, 0.41, 0.19, 0.41);
    } else return false;
    return true;
  }

  function roof(k) {
    if (k.endsWith('67')) {
      wood(slate, 0, 0.03, 0, 2.06, 0.22, 2.29, Math.atan(2));
      for (let j = 0; j < 4; j++)
        part(slate, 0, 0.92 - j * 0.5, (j - 1.5) / 4, 2.04, 0.13, 0.62, Math.atan(2));
      return;
    }
    const slope = k.endsWith('45') ? 1 : 0.5,
      tilt = Math.atan(slope),
      len = Math.hypot(1, slope);
    const corner = k.includes('corner'),
      inner = k.includes('icorner');
    // Clip the shingle rows along the valley or hip diagonal.
    for (let row = 0; row < 6; row++) {
      const z = (row + 0.5) / 3 - 1;
      for (let col = 0; col < 6; col++) {
        const x = (col + 0.5) / 3 - 1;
        const across = corner && (inner ? x < z : x > z);
        const y = -slope * (across ? x : z);
        part(
          slate,
          x,
          y + 0.185 + random() * 0.023,
          z,
          across ? len * 0.39 : 0.331,
          0.105,
          across ? 0.331 : len * 0.39,
          across ? 0 : tilt,
          across ? -tilt : 0,
        );
      }
    }
    if (!corner) wood(trim, 0, -0.08, 0, 2, 0.14, 2 * len, tilt);
    wood(timber, 0, -slope + 0.04, 1, 2.04, 0.18, 0.16);
  }
  function furniture(k) {
    if (k.includes('lantern') || k.includes('torch')) {
      glow(0, -0.15, 0, 1.3);
      for (const y of [0.18, -0.46]) barrel(iron, 0, y, 0, 0.49, 0.1);
      for (const x of [-0.17, 0.17]) part(iron, x, -0.15, 0, 0.04, 0.65, 0.04);
    } else if (k === 'hearth' || k.includes('forge')) {
      part(stone, 0, 0.31, 0, 2.6, 0.64, 1.55);
      part(iron, 0, 0.65, 0, 2, 0.09, 1.2);
      for (let j = -1; j <= 1; j++) glow(j * 0.46, 0.9, 0, 1.1);
    } else if (k.includes('bathtub')) {
      barrel(timber, 0, 0.54, 0, 2.4, 1.08);
      barrel(0x5ca7a7, 0, 1.08, 0, 2.16, 0.025);
      for (const y of [0.2, 0.88]) barrel(iron, 0, y, 0, 2.44, 0.095);
    } else if (k.includes('bed')) {
      wood(trim, 0, 0.23, 0, 1.7, 0.45, 2.6);
      part(0xa44232, 0, 0.53, 0, 1.62, 0.24, 2.55);
      part(0xffe6c6, 0, 0.71, 0.88, 1.43, 0.2, 0.55);
    } else if (k.startsWith('rug_')) part(0xbfa07a, 0, 0.045, 0, 2, 0.075, 2.6, 0, 0, 'rock');
    else if (k.includes('chest')) {
      if (k === 'piece_chest_blackmetal') {
        part(0x26373e, 0, 0.5, 0, 2.1, 1, 1);
        for (const y of [0.12, 0.78]) part(0x81a99b, 0, y, 0, 2.16, 0.09, 1.04);
      } else wood(oak, 0, 0.46, 0, 1.64, 0.92, 0.93);
      for (const x of [-0.6, 0.6]) part(iron, x, 0.46, 0, 0.13, 0.98, 1);
      part(gold, 0, 0.54, 0.48, 0.2, 0.22, 0.07);
    } else if (k === 'piece_xmastree') pine(0, 0, 0, 3.8);
    else if (k === 'sign') {
      wood(oak, 0, 0, 0, 1.5, 0.6, 0.1);
    } else if (k === 'ArmorStand' || k.includes('shieldgenerator')) {
      barrel(iron, 0, 0.9, 0, 0.48, 1.8);
      barrel(gold, 0, 1.55, 0, 0.68, 0.2);
      part(iron, 0, 1.3, 0, 1.2, 0.26, 0.45);
    } else {
      const seat = k.includes('chair') || k.includes('throne'),
        w = seat ? 0.86 : 1.9,
        h = seat ? 0.52 : 1;
      if (k.endsWith('round')) barrel(oak, 0, h, 0, w, 0.14);
      else wood(oak, 0, h, 0, w, 0.14, 1);
      for (const x of [-w * 0.32, w * 0.32])
        for (const z of [-0.32, 0.32]) wood(timber, x, h / 2, z, 0.12, h, 0.12);
      if (seat) wood(timber, 0, 1, -0.42, w, 1.3, 0.16);
    }
  }
  for (const [id, x, y, z, a] of pieces) {
    area = x >= 118 ? 2 : x > 23 && x < 43 && z < -406 && z > -426 ? 3 : 1;
    const k = names[id];
    frame.makeRotationY((a * Math.PI) / 180).setPosition(x - 136, y - waterLevel, z + 350);
    layer = k.includes('wood_roof') || k.includes('wall_roof') || k.includes('beam_45') ? 'roof' : 'house';
    if (layer === 'house' && y >= 36.4) layer = 'upper';
    if (postView) {
      frame.setPosition(x, y, z);
      area = Math.abs(x) > 51 || Math.abs(z) > 45 ? 1 : 0;
      layer = y >= 10 || k.includes('roof') ? 'roof' : y >= 5.9 ? 'upper' : y >= 2.85 ? 'arches' : 'ground';
    }
    if (postView && campPiece(k)) continue;
    if (villagePiece(k)) continue;
    if (k.startsWith('darkwood_roof_top')) {
      for (const side of [-1, 1]) wood(slate, 0, 0, side * 0.5, 2, 0.14, 1.44, side * Math.PI / 4);
      wood(trim, 0, 0.5, 0, 2.04, 0.17, 0.2);
    } else if (k === 'piece_brazierceiling01') {
      barrel(iron, 0, -0.8, 0, 0.88, 0.22);
      barrel(iron, 0, -0.4, 0, 0.05, 0.8);
      glow(0, -0.54, 0, 1.2);
    } else if (k === 'piece_gift2') {
      part(0x9a3228, 0, 0.25, 0, 0.6, 0.5, 0.6);
      part(gold, 0, 0.25, 0, 0.09, 0.52, 0.62);
    } else if (k.includes('wood_roof')) {
      roof(k);
      if (x > 118 && y > 45 && a === 0) {
        wood(trim, 0, 1.22, -1, 2.05, 0.34, 0.45);
        part(gold, 0, 1.22, -1, 0.095, 0.37, 0.48);
      }
    } else if (k === 'stone_floor_2x2') {
      part(stone, 0, -0.55, 0, 1.995, 2, 1.995);
      for (const i of [-0.5, 0.5]) for (const j of [-0.5, 0.5]) part(0xb2aba0, i, 0.44, j, 0.986, 0.1, 0.986);
    } else if (k === 'stone_fence') {
      for (const i of [-0.8, 0, 0.8]) part(stone, i, 0.42, 0, 0.26, 0.87, 0.32);
      part(0xbbb4a5, 0, 0.93, 0, 2, 0.16, 0.42);
    } else if (k === 'wood_floor') {
      for (let j = -2; j <= 2; j++) wood(oak, 0, 0, j * 0.4, 2, 0.14, 0.394);
    } else if (k === 'darkwood_arch') {
      for (let j = 0; j < 10; j++) {
        const t = ((j + 0.5) * Math.PI) / 20;
        wood(timber, 2 - 2 * Math.cos(t), 2 * Math.sin(t), 0, 0.36, 0.19, 0.24, 0, Math.PI / 2 - t);
      }
      wood(trim, 1, 1.96, 0, 2, 0.17, 0.28);
    } else if (k.includes('pole')) {
      const h = k.endsWith('4') ? 4 : k === 'wood_pole' ? 1 : 2;
      wood(k.includes('iron') ? trim : timber, 0, 0, 0, 0.31, h, 0.31);
      for (const side of [-1, 1]) {
        part(iron, 0, side * (h / 2 - 0.16), 0, 0.37, 0.24, 0.37);
        part(gold, 0, side * (h / 2 - 0.16), 0, 0.38, 0.045, 0.38);
      }
    } else if (k.includes('beam')) {
      const slope = k.endsWith('67') ? 2 : k.endsWith('45') ? 1 : k.endsWith('26') ? 0.5 : 0;
      wood(
        timber,
        0,
        0,
        0,
        k.endsWith('4') ? 4 : (k.endsWith('_1') || k === 'ashwood_beam_1m') ? 1 : (slope === 2 ? 1 : 2) * Math.hypot(1, slope),
        0.33,
        0.33,
        0,
        Math.atan(slope),
      );
    } else if (k.includes('stair')) {
      for (let j = 0; j < 6; j++) part(k === 'stone_stair' ? stone : oak, 0, j / 6, 1 - j / 3, 2, 0.2, 0.36);
    } else if (k.includes('decowall')) {
      for (const side of [-1, 1]) {
        wood(trim, 0, side * 0.88, 0, 2, 0.18, 0.13);
        for (let j = -1; j <= 1; j++) wood(oak, j * 0.58, 0, 0, 0.084, 1.84, 0.1, 0, side * 0.35);
      }
    } else if (k.includes('wall') || k.includes('gate')) {
      const gate = k.includes('gate'),
        w = gate ? 2.9 : 2,
        h = gate ? 3 : k.endsWith('half') ? 1 : k.endsWith('quarter') ? 0.5 : 2;
      for (let j = 0; j < 8; j++) {
        const rise = k.includes('roof') ? (j + 0.5) / 4 : h;
        wood(
          gate ? trim : oak,
          w * ((j + 0.5) / 8 - 0.5),
          (gate ? h / 2 : 0) + ((k.endsWith('upsidedown') ? -1 : 1) * (rise - h)) / 2,
          0,
          w / 8 - 0.005,
          rise,
          0.16,
        );
      }
      if (gate) for (const b of [0.35, 2.6]) part(iron, 0, b, 0, w, 0.16, 0.23);
    } else furniture(k);
  }
  area = 0;
  frame.identity();
  layer = 'land';
  // Orient the terrain exactly like the construction pieces, including their mirrored X axis.
  const { xs, zs, heights, paint, kinds, objects: plants } = postView
    ? window.decodeTerrain(window.POSTEN_TERRAIN)
    : window.villageTerrain;
  // Posten uses local building coordinates relative to the marble floor.
  const originX = postView ? 0.33 : 136,
    originZ = postView ? -0.09 : -350,
    floor = postView ? 31.47 : waterLevel;
  const cols = xs.length,
    rows = zs.length;
  // Local contact shading under foliage, stone foundations and walls.
  const cover = new Float32Array(cols * rows);
  const xIndex = new Map(xs.map((x, i) => [x, i])),
    zIndex = new Map(zs.map((z, i) => [z, i]));
  function shadeAt(x, z, r, opacity) {
    const u = xIndex.get(Math.round(x)),
      v = zIndex.get(Math.round(z));
    if (u === undefined || v === undefined) return;
    for (let j = Math.max(0, v - r); j <= Math.min(v + r, rows - 1); j++)
      for (let i = Math.max(0, u - r); i <= Math.min(u + r, cols - 1); i++) {
        const n = j * cols + i;
        cover[n] = Math.max(cover[n], opacity * Math.max(0, 1 - Math.hypot(xs[i] - x, zs[j] - z) / r));
      }
  }
  for (const [id, x, y, z] of plants) if (id < 9 || kinds[id].endsWith('_aut')) shadeAt(x, z, kinds[id].includes('small') ? 2 : 5, 0.43);
  for (const [id, x, y, z] of pieces)
    if (y < (postView ? 1.53 : 33) && /floor|wall|pillar|pole|forge|stair/.test(names[id])) shadeAt(x, z, 3, 0.56);
  const ground = new T.PlaneGeometry(1, 1, cols - 1, rows - 1);
  const position = ground.attributes.position,
    colors = position.clone();
  const palette = [0x799049, 0x92704e, 0x654934, 0x9a9289];
  const shore = document.createElement('canvas');
  shore.width = shore.height = 448;
  const shoreCtx = shore.getContext('2d');
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const n = j * cols + i,
        x = xs[i],
        z = zs[j],
        y = heights[n] - waterLevel;
      position.setXYZ(n, x - originX, heights[n] - floor, z - originZ);
      const slope = Math.hypot(heights[n] - heights[i ? n - 1 : n], heights[n] - heights[j ? n - cols : n]);
      let col = palette[paint[n]];
      if (!paint[n]) {
        if (y < 0.45) col = 0xb3a47e;
        else if (slope > 1.05) col = 0x81796a;
        else if (y > 9) col = 0x536e3d;
      }
      const shade = 0.91 + 0.105 * Math.sin(x * 0.31) * Math.cos(z * 0.27) + 0.14 * random();
      const c = new T.Color(col).multiplyScalar(shade * (1 - cover[n]));
      colors.setXYZ(n, c.r, c.g, c.b);
      if (!postView && i < cols - 1 && j < rows - 1) {
        const value = Math.round(255 * Math.exp(-Math.abs(y) * 0.6));
        shoreCtx.fillStyle = 'rgb(' + value + ',0,0)';
        shoreCtx.fillRect(x - xs[0], zs[rows - 1] - zs[j + 1], xs[i + 1] - x, zs[j + 1] - z);
      }
    }
  ground.setAttribute('color', colors);
  ground.computeVertexNormals();
  const land = new T.Mesh(ground, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }));
  land.receiveShadow = true;
  world.add(land);
  // Positions and species are saved. Crown shapes, trunk widths and rock outlines are illustrative.
  // Sparse meadow tufts, omitted from paths, shore and constructed ground.
  for (let j = 1; j < rows - 1; j++)
    for (let i = 1; i < cols - 1; i++) {
      const n = j * cols + i,
        x = xs[i],
        z = zs[j],
        y = heights[n] - waterLevel;
      if (
        paint[n] ||
        cover[n] > 0.1 ||
        y < 0.45 ||
        y > 8 ||
        Math.abs(x - (postView ? 35 : 65)) > 115 ||
        Math.abs(z - (postView ? 40 : -360)) > 90 ||
        random() > 0.105
      )
        continue;
      const h = 0.14 + random() * 0.23;
      for (let k = -1; k <= 1; k++)
        part(0x8caa4e, x - originX + k * 0.1, heights[n] - floor + h * 0.32, z - originZ, 0.14, h, 0.11, 0.14, k * -0.48, 'cone');
      if (random() < 0.19)
        part(random() < 0.5 ? 0xffcc45 : 0xfff0cf, x - originX, heights[n] - floor + h, z - originZ, 0.14, 0.12, 0.14, 0, 0, 'rock');
    }
  for (const [id, x, y, z] of plants) {
    const kind = kinds[id];
    frame.makeTranslation(x - originX, y - floor, z - originZ);
    const size = 0.82 + random() * 0.36;
    if (kind.startsWith('Rock') || kind.startsWith('rock')) {
      const r = { Rock_3: 1.75, Rock_4_plains: 1.1, Rock_4: 0.9, Rock_7: 3.1, rock4_coast: 4.2 }[kind] * size;
      part(0x85877f, 0, 0, 0, r, r * 0.86, r * 1.23, 0.25, random(), 'rock');
    } else if (kind.includes('Stub') || kind === 'stubbe') {
      barrel(0x67452e, 0, 0.24, 0, 0.8, 0.68);
    } else if (kind.includes('Bush') || kind.startsWith('shrub_')) {
      part(0x527037, 0, 0.55, 0, 2 * size, 1.9 * size, 1.8 * size, 0, 0.2, 'rock');
    } else if (kind.startsWith('Fir') || kind.startsWith('Pine')) {
      pine(0, -0.25, 0, (kind === 'FirTree_small' ? 4.5 : kind === 'FirTree' ? 16 : 21) * size);
    } else {
      const small = kind.includes('small'),
        oakTree = kind === 'Oak1',
        birch = kind.startsWith('Birch');
      const h = (small ? 3.5 : oakTree ? 15 : birch ? 12 : 13) * size,
        w = h * (oakTree ? 0.82 : birch ? 0.39 : 0.54);
      barrel(
        birch ? 0xd4cab0 : 0x604028,
        0,
        h * 0.3 - 0.22,
        0,
        h * (oakTree ? 0.098 : 0.044),
        h * 0.67 + 0.5,
      );
      const leaf = kind.endsWith('_aut') ? 0xda9534 : birch ? 0x99a743 : oakTree ? 0x4c6c30 : 0x668233;
      for (let j = 0; j < (small ? 1 : 4); j++) {
        const a = j * 2.094 + x,
          higher = j === 3 || small;
        const r = higher ? 0 : w * (0.2 + random() * 0.13);
        if (!small && !higher) {
          part(
            0x604028,
            r * 0.5 * Math.cos(a),
            h * 0.49,
            r * 0.5 * Math.sin(a),
            0.24,
            h * 0.35,
            0.24,
            0,
            -0.52,
            'round',
            'matte',
            -a,
          );
          part(
            leaf,
            r * 1.52 * Math.cos(a),
            h * 0.64,
            r * 1.52 * Math.sin(a),
            w * 0.48,
            h * 0.27,
            w * 0.49,
            a,
            0.37,
            'rock',
          );
        }
        part(
          leaf,
          r * Math.cos(a),
          h * (higher ? 0.79 : 0.61),
          r * Math.sin(a),
          w * 0.88,
          h * 0.52,
          w * 0.93,
          0.12,
          a,
          'rock',
        );
      }
    }
  }
  if (postView) return postView({ T, renderer, scene, camera, world, batches, shapes, ground });
  frame.identity();
  function texture(size, paint) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    paint(c.getContext('2d'));
    return new T.CanvasTexture(c);
  }
  const grain = texture(128, (c) => {
    c.fillStyle = '#eee';
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 390; i++) {
      c.fillStyle = 'rgba(60,30,10,' + random() * 0.32 + ')';
      c.fillRect(random() * 128, random() * 128, random() * 66, random() * 2);
    }
  });
  const grit = texture(128, (c) => {
    c.fillStyle = '#eee';
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 3600; i++) {
      c.fillStyle = 'rgba(65,47,37,' + random() * 0.36 + ')';
      c.fillRect(random() * 128, random() * 128, 1 + random() * 3, 1 + random() * 2);
    }
    c.strokeStyle = '#57473666';
    c.lineWidth = 3;
    c.strokeRect(0, 0, 128, 128);
  });
  const materials = {
    masonry: new T.MeshStandardMaterial({ map: grit, bumpMap: grit, bumpScale: 0.035, roughness: 0.93 }),
    metal: new T.MeshStandardMaterial({ metalness: 0.34, roughness: 0.38 }),
    portal: new T.MeshBasicMaterial(),
    matte: new T.MeshStandardMaterial({ flatShading: true }),
    wood: new T.MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 0.025 }),
    light: new T.MeshBasicMaterial(),
  };
  for (const mat of [land.material, materials.matte, materials.wood, materials.masonry, materials.metal])
    weather.mist(mat);
  const objects = [];
  for (const { shape, material, layer, area, parts } of batches.values()) {
    const mesh = new T.InstancedMesh(shapes[shape], materials[material], parts.length);
    parts.forEach(([matrix, col], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, col);
    });
    mesh.receiveShadow = true;
    mesh.castShadow = material !== 'light';
    world.add(mesh);
    objects.push({ mesh, layer, area });
  }
  const halo = texture(64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.24, '#ffb23a88');
    g.addColorStop(1, '#ff991100');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const flare = new T.SpriteMaterial({ map: halo, blending: T.AdditiveBlending, depthWrite: false });
  const upperLights = [];
  for (const [p, size, level] of lights) {
    const sprite = new T.Sprite(flare);
    sprite.position.copy(p);
    sprite.scale.setScalar(size * (size === 1.3 ? 2.5 : 1.5));
    world.add(sprite);
    if (level === 'upper') upperLights.push(sprite);
  }
  const smokeTex = texture(64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, '#ffffffaa');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const plumes = [];
  for (const base of chimneys)
    for (let i = 0; i < 5; i++) {
      const puff = new T.Sprite(
        new T.SpriteMaterial({ map: smokeTex, color: 0xbbc5c6, depthWrite: false, transparent: true }),
      );
      world.add(puff);
      plumes.push({ base, puff, phase: i / 5 + base.x * 0.14 });
    }
  const lamps = lights
    .filter(([, size]) => size === 1.3)

    .map(([p, , level]) => {
      const l = new T.PointLight(0xff9f43, 25, 9, 1.5);
      l.position.copy(p);
      world.add(l);
      if (level === 'upper') upperLights.push(l);
      return l;
    });
  const sun = new T.DirectionalLight(),
    sky = new T.HemisphereLight();
  sun.position.set(30, 46, 24);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -33, right: 33, top: 33, bottom: -33, near: 1, far: 105 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.00015;
  scene.add(sun, sun.target, sky);
  const reflection = new T.WebGLRenderTarget(640, 384);
  const water = new T.Mesh(
    new T.PlaneGeometry(850, 850),
    new T.ShaderMaterial({
      uniforms: {
        clockTime: weather.uniforms.clockTime,
        mist: weather.uniforms.haze,
        sunDir: weather.uniforms.azimuth,
        sunTint: weather.uniforms.disc,
        skyTint: { value: scene.fog.color },
        shoreMap: { value: new T.CanvasTexture(shore) },
        lake: { value: reflection.texture },
        tint: { value: new T.Color() },
      },
      vertexShader: `varying vec4 screen;varying vec2 p;
 void main(){p=position.xy;screen=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=screen;}`,
      fragmentShader: `uniform float clockTime,mist;uniform vec3 sunDir,sunTint;uniform vec3 skyTint; uniform sampler2D shoreMap; uniform sampler2D lake;uniform vec3 tint;varying vec4 screen;varying vec2 p;
 void main(){
 vec2 uv=screen.xy/screen.w*.5+.5;
 float t=clockTime;
 float wave=sin(p.y*12.+sin(p.x*2.+t)-t*1.8)+sin(p.y*6.+p.x+t)+.7*sin(p.y*21.-p.x*2.-t*2.1);
 vec3 reflected=texture2D(lake,vec2(uv.x,1.-uv.y+wave*.004)).rgb;
 vec2 coord=vec2(296.-p.x,226.-p.y)/448.;
 float shallow=texture2D(shoreMap,coord).r;
 vec3 lakeColor=tint*(.85+shallow*1.12);
 float reflectionStrength=mix(.37,.105,smoothstep(55.,185.,screen.w));
 float horizon=smoothstep(180.,220.,max(abs(p.x-72.),abs(p.y-2.)));
 vec3 surface=mix(lakeColor,reflected,reflectionStrength)+tint*.25*smoothstep(1.7,2.7,wave);
 vec3 eye=normalize(cameraPosition-vec3(p.x,0.,-p.y));
 vec3 normal=normalize(vec3(.045*sin(p.x*5.+t),1.,wave*.065));
 float glint=pow(max(0.,dot(reflect(-eye,normal),sunDir)),76.)*(1.-smoothstep(28.,95.,screen.w));
 float foam=smoothstep(.73,.995,shallow)*smoothstep(.15,.83,sin(p.x*.8+p.y*1.2-t*1.8+wave*.35));
 surface+=sunTint*glint*.48+vec3(.17,.21,.21)*foam;
 surface=mix(surface,skyTint,mist*smoothstep(12.,140.,screen.w)*.8);
 gl_FragColor=vec4(mix(surface,skyTint,horizon),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  let previous = '',
    lastCamera = '',
    mood;
  return ({ W, H, angle, pitch, zoom, light, time, tour, roof, inside, view, dragging }) => {
    const moving = tour !== null;
    const state = [view, light, roof, inside, moving].join();
    const cameraKey = [Math.floor(time / 2), state, W, H, angle, pitch, zoom, dragging, tour].join();
    weather.uniforms.clockTime.value = time;
    if (state !== previous) {
      previous = state;
      mood = weather.apply(light);
      const extent = [108, 56, 33, 25][view],
        cx = [68, 101, 0, 103][view],
        cz = [-6, -27, 0, -67][view];
      sun.target.position.set(cx, 0, cz);
      sun.position
        .copy(weather.uniforms.azimuth.value)
        .multiplyScalar(extent * 2)
        .add(sun.target.position);
      Object.assign(sun.shadow.camera, {
        left: -extent,
        right: extent,
        top: extent,
        bottom: -extent,
        far: extent * 4,
      });
      sun.shadow.camera.updateProjectionMatrix();
      for (const light of upperLights) light.visible = !inside;
      for (const entry of objects) {
        const { mesh, layer } = entry;
        mesh.visible =
          (!view || !entry.area || view === entry.area || (view === 1 && entry.area === 3)) &&
          (layer !== 'roof' || roof) &&
          (!inside || layer !== 'upper');
      }
      scene.fog.density = mood.fog * (moving ? 0.52 : [0.26, 0.53, 1, 1][view]);
      sky.color.set(mood.ambient);
      sky.groundColor.set(mood.bounce);
      sky.intensity = mood.sky;
      sun.color.set(mood.sun);
      sun.intensity = mood.power;
      const nearest = lamps
        .filter((l) => !inside || !upperLights.includes(l))
        .sort((a, b) => Math.abs(a.position.x + cx) - Math.abs(b.position.x + cx))
        .slice(0, 6);
      lamps.forEach((l) => {
        l.visible = nearest.includes(l);
        l.intensity = mood.light;
      });

      water.material.uniforms.tint.value.set(mood.water);
      renderer.shadowMap.needsUpdate = true;
    }
    for (const rotor of rotors) {
      rotor.visible = view < 2 && !inside;
      rotor.rotation.z = 0.5 - time * 0.42;
    }
    const flicker = 0.94 + 0.055 * Math.sin(time * 8) + 0.035 * Math.sin(time * 17);
    flare.opacity = (0.36 + mood.light * 0.009) * flicker;
    for (const l of lamps)
      if (l.visible) l.intensity = mood.light * (flicker + 0.055 * Math.sin(l.position.z + time * 11));
    materials.light.color.setRGB(1, flicker, 0.86 * flicker);
    materials.portal.color.setRGB(0.82, 1 + 0.28 * Math.sin(time * 2.4), 1.35);
    for (const { base, puff, phase } of plumes) {
      puff.visible = view < 2 && !inside;
      if (!puff.visible) continue;
      const age = ((time * 0.19 + phase) % 1) + 1,
        f = age % 1;
      puff.position.copy(base);
      puff.position.y += f * 6;
      puff.position.x += f * f * 3;
      puff.position.z += f * 0.45 * Math.sin(time + phase);
      puff.scale.setScalar(1.3 + f * 3.8);
      puff.material.opacity = 0.31 * Math.sin(Math.PI * f);
    }
    renderer.shadowMap.autoUpdate = false;
    const ratio = dragging ? 0.8 : moving ? Math.min(1, 850 / W) : Math.min(devicePixelRatio, 1.45, 1300 / W);
    if (canvas.width !== Math.floor(W * ratio) || canvas.height !== Math.floor(H * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, H, false);
      canvas.style.height = H + 'px';
    }
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const fit = (vertical, horizontal) => Math.max(vertical, horizontal / camera.aspect);
    const radius =
      (view === 3
        ? inside
          ? fit(28, 32)
          : fit(34, 40)
        : view === 0
          ? fit(208, 316)
          : view === 1
            ? inside
              ? fit(76, 91)
              : fit(126, 183)
            : inside
              ? fit(31, 51)
              : fit(56, 76)) / zoom;
    const target =
      view === 3
        ? new T.Vector3(102.83, inside ? 3.5 : 6.5, -66.63)
        : view === 0
          ? new T.Vector3(68, 2.5, -12)
          : view === 1
            ? new T.Vector3(101, inside ? 2.5 : 6.5, -31)
            : new T.Vector3(inside ? -2 : 0, inside ? 2.6 : 5.5, inside ? -3.5 : 0);
    const theta = angle + [3.02, 3.8, -1.55, 1.25][view];
    camera.position
      .set(
        radius * Math.sin(theta) * Math.cos(pitch),
        radius * Math.sin(pitch),
        radius * Math.cos(theta) * Math.cos(pitch),
      )
      .add(target);
    if (moving) weather.tour(tour, camera.position, target, camera.aspect);
    camera.lookAt(target);
    if (!dragging && cameraKey !== lastCamera) {
      lastCamera = cameraKey;
      water.visible = false;
      // Mirror the camera across the lake before sampling the reflection in screen space.
      camera.position.y *= -1;
      camera.lookAt(target.x, -target.y, target.z);
      renderer.setRenderTarget(reflection);
      renderer.render(scene, camera);
      camera.position.y *= -1;
      camera.up.y = 1;
      camera.lookAt(target);
      water.visible = true;
      renderer.setRenderTarget(null);
    }
    renderer.render(scene, camera);
  };
};
