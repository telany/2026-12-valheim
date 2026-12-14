// Colours are specified in sRGB. Three.js converts them to linear light.
window.createVillageWeather = (T, scene) => {
  const moods = {
    dawn: {
      horizon: 0xffd5bc,
      zenith: 0x788fb9,
      ambient: 0xbac7ef,
      bounce: 0xe6b598,
      sun: 0xffb77d,
      power: 2.05,
      sky: 1.28,
      water: 0x426c78,
      fog: 0.0085,
      light: 28,
      dir: [-1, 0.38, 0.35],
    },
    day: {
      horizon: 0xc2e1ee,
      zenith: 0x397abc,
      ambient: 0xd9edff,
      bounce: 0xf8ccac,
      sun: 0xffe6be,
      power: 2.65,
      sky: 1.43,
      water: 0x105c6d,
      fog: 0.0046,
      light: 9,
      dir: [1, 1.58, 0.72],
    },
    dusk: {
      horizon: 0xffb279,
      zenith: 0x534e88,
      ambient: 0xbcbdeb,
      bounce: 0xd1907a,
      sun: 0xff9f50,
      power: 3.38,
      sky: 1.08,
      water: 0x384867,
      fog: 0.0062,
      light: 47,
      dir: [1, 0.46, -0.65],
    },
    night: {
      horizon: 0x263e65,
      zenith: 0x060c28,
      ambient: 0x8bafff,
      bounce: 0x79637e,
      sun: 0x99ccff,
      power: 1.7,
      sky: 1.72,
      water: 0x09233b,
      fog: 0.0068,
      light: 65,
      dir: [-0.6, 0.96, 1],
    },
  };
  const uniforms = {
    azimuth: { value: new T.Vector3() },
    zenith: { value: new T.Color() },
    horizon: { value: scene.fog.color },
    disc: { value: new T.Color() },
    stars: { value: 0 },
    clockTime: { value: 0 },
    haze: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      vertexShader: `varying vec3 ray;
    void main(){
      ray=vec3(position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);
      gl_Position=vec4(position.xy,1.,1.);
    }`,
      fragmentShader: `varying vec3 ray;
    uniform vec3 zenith,horizon,azimuth,disc;
    uniform float stars,clockTime;
    float hash(vec2 p){return fract(sin(dot(mod(p,512.),vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 d=normalize(ray);
      vec3 c=mix(horizon,zenith,smoothstep(-.04,.55,d.y));
      float a=max(dot(d,azimuth),0.);
      c+=disc*(pow(a,24.)*.2+pow(a,350.)*.54+smoothstep(.9991,.9993,a));
      if(stars>.5){
        vec2 st=vec2(atan(d.z,d.x),asin(d.y))*118.;
        float id=hash(floor(st));
        float pt=1.-smoothstep(.025,.19,length(fract(st)-.5));
        c+=vec3(.8,.87,1.)*pt*step(.908,id)*smoothstep(.01,.13,d.y)*(.74+.26*sin(clockTime*1.6+id*418.));
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  scene.add(sky);
  // Height-dependent haze leaves the roof ridges clear in the morning.
  function mist(material) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        'varying vec3 landscapePos;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        vec4 local=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
        #endif
        landscapePos=(modelMatrix*local).xyz;
        #include <project_vertex>`,
        );
      shader.fragmentShader =
        'varying vec3 landscapePos; uniform float haze,clockTime; uniform vec3 horizon;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float veil=haze*(1.-smoothstep(1.,11.,landscapePos.y))*smoothstep(10.,125.,distance(cameraPosition,landscapePos));
        veil*=.77+.23*sin(landscapePos.x*.09+clockTime*.15+sin(landscapePos.z*.17));
        outgoingLight=mix(outgoingLight,horizon,veil);
        #include <opaque_fragment>`,
        );
    };
  }
  function apply(key) {
    const mood = moods[key];
    uniforms.zenith.value.set(mood.zenith);
    uniforms.azimuth.value.set(...mood.dir).normalize();
    uniforms.disc.value.set(mood.sun);
    uniforms.stars.value = key === 'night' ? 1 : 0;
    uniforms.haze.value = key === 'dawn' ? 0.255 : key === 'dusk' ? 0.085 : 0;
    scene.fog.color.set(mood.horizon);
    return mood;
  }
  // Eye and target in render space, relative to the lake. Keep the route above roofs and trees.
  const path = [
    [67, 117, -141, 68, 4, -12],
    [165, 78, -70, 95, 5, -25],
    [163, 48, 42, 100, 6, -13],
    [112, 19, 97, 102, 2, 34],
    [99, 5, 61, 103, 5, 5],
    [93, 10, 26, 102, 7, -24],
    [65, 20, 10, 100, 9, -28],
    [51, 26, -32, 83, 8, -24],
    [44, 19, -7, 14, 5, -2],
    [24, 10, 23, 0, 6, -3],
    [1, 8, 42, -3, 6, 0],
    [-28, 17, 28, 0, 7, -4],
    [-33, 43, -17, 38, 5, -13],
    [12, 87, -105, 68, 4, -12],
    [67, 117, -141, 68, 4, -12],
  ];
  function tour(seconds, eye, focus, aspect) {
    const t = seconds / 48;
    const u = (path.length - 1) * (t - Math.sin(2 * Math.PI * t) * 0.095);
    const i = Math.floor(u),
      f = u - i;
    const v = path[i].map((b, j) => {
      const a = path[Math.max(0, i - 1)][j],
        c = path[Math.min(i + 1, path.length - 1)][j],
        d = path[Math.min(i + 2, path.length - 1)][j];
      return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    });
    const startEye = eye.clone(),
      startFocus = focus.clone();
    eye.set(...v.slice(0, 3));
    focus.set(...v.slice(3));
    if (aspect < 1.4)
      eye
        .sub(focus)
        .multiplyScalar(1 + 0.27 * (1.4 - aspect))
        .add(focus);
    const edge = Math.max(0, 1 - Math.min(seconds, 48 - seconds) / 5);
    const smooth = edge * edge * (3 - 2 * edge);
    eye.lerp(startEye, smooth);
    focus.lerp(startFocus, smooth);
  }
  return { apply, uniforms, mist, tour };
};
