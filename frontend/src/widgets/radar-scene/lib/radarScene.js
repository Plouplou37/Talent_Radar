/**
 * The "talent radar": a pitch seen as a radar disc, a sweep beam turning
 * around its centre, and players as points that ping when the beam passes.
 *
 * Plain three.js, handed in as `THREE` so that this module stays tiny and the
 * library itself is loaded on demand (see ../ui/RadarCanvas.jsx). Everything
 * the beam does to the points is computed on the GPU from one uniform, the
 * angle of the beam: no per-frame work on the CPU besides the camera.
 */

const TAU = Math.PI * 2;

// Theme colours (app/styles/index.css).
const VOLT = 0xc8f542;
const MUTED = 0x7e8a9b;
const BLUE = 0x8ab4ff;

const SWEEP_PERIOD = 7.5; // seconds per turn: calm, not a game
const CAMERA = { fov: 30, distance: 4.5, elevation: 0.8, azimuth: 0 };

// A small deterministic generator: the same field of players on every visit.
const random = seed => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const SHADER_COMMON = /* glsl */ `
  #define TAU 6.28318530718
  uniform float uSweep;
  float behindBeam(float angle) {
    return mod(uSweep - angle, TAU);
  }
`;

// --- The disc: rings, ticks and the pitch, as one set of line segments -----

const buildLines = THREE => {
  const positions = [];
  const colors = [];
  const tint = new THREE.Color();
  const add = (a, b, color, strength) => {
    positions.push(a[0], 0, a[1], b[0], 0, b[1]);
    // Full colour, and the strength as alpha: blends over the page.
    tint.set(color);
    colors.push(tint.r, tint.g, tint.b, strength, tint.r, tint.g, tint.b, strength);
  };
  const circle = (radius, color, strength, segments = 160) => {
    for (let i = 0; i < segments; i += 1) {
      const a0 = (i / segments) * TAU;
      const a1 = ((i + 1) / segments) * TAU;
      add(
        [Math.cos(a0) * radius, Math.sin(a0) * radius],
        [Math.cos(a1) * radius, Math.sin(a1) * radius],
        color,
        strength
      );
    }
  };
  const rect = (x0, z0, x1, z1, color, strength) => {
    add([x0, z0], [x1, z0], color, strength);
    add([x1, z0], [x1, z1], color, strength);
    add([x1, z1], [x0, z1], color, strength);
    add([x0, z1], [x0, z0], color, strength);
  };

  // Radar rings, brighter towards the rim.
  circle(0.25, MUTED, 0.12);
  circle(0.5, MUTED, 0.14);
  circle(0.75, MUTED, 0.16);
  circle(1.0, MUTED, 0.3);
  circle(1.075, MUTED, 0.1, 200);

  // Bearing ticks on the rim: every 5 degrees, longer every 30.
  for (let deg = 0; deg < 360; deg += 5) {
    const a = (deg / 360) * TAU;
    const long = deg % 30 === 0;
    const r1 = long ? 1.055 : 1.03;
    add(
      [Math.cos(a), Math.sin(a)],
      [Math.cos(a) * r1, Math.sin(a) * r1],
      MUTED,
      long ? 0.32 : 0.16
    );
  }

  // Faint bearing spokes every 30 degrees, from the centre circle to the rim.
  for (let deg = 0; deg < 360; deg += 30) {
    const a = (deg / 360) * TAU;
    add(
      [Math.cos(a) * 0.15, Math.sin(a) * 0.15],
      [Math.cos(a) * 0.985, Math.sin(a) * 0.985],
      MUTED,
      0.05
    );
  }

  // The pitch, as on the logo: halfway line and centre circle, then the
  // touchlines and the boxes, fainter. Long axis left to right.
  const pitch = { x: 0.82, z: 0.53 };
  add([0, -pitch.z], [0, pitch.z], VOLT, 0.16);
  circle(0.15, VOLT, 0.16, 96);
  rect(-pitch.x, -pitch.z, pitch.x, pitch.z, VOLT, 0.075);
  for (const side of [-1, 1]) {
    const goalLine = side * pitch.x;
    rect(goalLine, -0.31, goalLine - side * 0.26, 0.31, VOLT, 0.06);
    rect(goalLine, -0.14, goalLine - side * 0.09, 0.14, VOLT, 0.05);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.LineSegments(geometry, material);
};

// --- The floor of the dish and the sweep beam, one disc each ----------------

const discVertex = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vXZ = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const buildFloor = THREE => {
  const geometry = new THREE.CircleGeometry(1.12, 128);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(BLUE) } },
    vertexShader: discVertex,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vXZ;
      void main() {
        float r = length(vXZ);
        float glow = (1.0 - smoothstep(0.0, 1.1, r)) * 0.045;
        gl_FragColor = vec4(uColor, glow);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Mesh(geometry, material);
};

const buildSweep = (THREE, uniforms) => {
  const geometry = new THREE.CircleGeometry(1, 192);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uColor: { value: new THREE.Color(VOLT) } },
    vertexShader: discVertex,
    fragmentShader: /* glsl */ `
      ${SHADER_COMMON}
      uniform vec3 uColor;
      varying vec2 vXZ;
      void main() {
        float r = length(vXZ);
        float d = behindBeam(atan(vXZ.y, vXZ.x));
        // The tail: bright at the beam, fading over a third of a turn.
        float tail = pow(1.0 - clamp(d / 2.1, 0.0, 1.0), 3.2) * 0.12;
        // The leading edge: a thin line of constant width along the radius.
        float edge = exp(-(d * r) * 55.0) * 0.34;
        // The rings catch the light under the tail.
        float rr = r * 4.0;
        float w = fwidth(rr) * 1.25;
        float ring = 1.0 - smoothstep(0.0, w, abs(fract(rr + 0.5) - 0.5));
        float rings = ring * pow(1.0 - clamp(d / 1.2, 0.0, 1.0), 2.0) * 0.35;
        float fade = smoothstep(1.0, 0.9, r) * smoothstep(0.0, 0.12, r);
        float hub = exp(-r * r * 90.0) * 0.35;
        gl_FragColor = vec4(uColor, (tail + edge + rings) * fade + hub);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Mesh(geometry, material);
};

// --- The players: dots that flare, and the rings they send out --------------

const buildPlayers = (THREE, uniforms, count, talents) => {
  const next = random(20260517);
  const positions = new Float32Array(count * 3);
  const angles = new Float32Array(count);
  const sizes = new Float32Array(count);
  const isTalent = new Float32Array(count);
  const ringFlags = new Float32Array(count);

  // The talents are spread around the disc, not clustered.
  const talentSlots = new Set();
  for (let i = 0; i < talents; i += 1) talentSlots.add(Math.floor((i + 0.5) * (count / talents)));

  for (let i = 0; i < count; i += 1) {
    const talent = talentSlots.has(i);
    const angle = next() * TAU;
    const radius = talent ? 0.35 + next() * 0.55 : 0.13 + Math.sqrt(next()) * 0.83;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = 0.004;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    angles[i] = Math.atan2(positions[i * 3 + 2], positions[i * 3]);
    sizes[i] = talent ? 0.09 : 0.06 + next() * 0.025;
    isTalent[i] = talent ? 1 : 0;
    // Only some players send a ring: enough to read as a ping, not a storm.
    ringFlags[i] = talent || next() < 0.3 ? 1 : 0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aTalent', new THREE.BufferAttribute(isTalent, 1));
  geometry.setAttribute('aRing', new THREE.BufferAttribute(ringFlags, 1));

  const shared = {
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  };

  const dots = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      ...shared,
      uniforms: {
        ...uniforms,
        uIdle: { value: new THREE.Color(MUTED) },
        uLit: { value: new THREE.Color(VOLT) },
      },
      vertexShader: /* glsl */ `
        ${SHADER_COMMON}
        uniform float uScale;
        attribute float aAngle;
        attribute float aSize;
        attribute float aTalent;
        varying float vPing;
        varying float vTalent;
        void main() {
          float d = behindBeam(aAngle);
          // A quick flare for everyone; the talents hold the light longer.
          float ping = mix(exp(-d * 5.5) * 0.85, exp(-d * 1.1), aTalent);
          vPing = ping;
          vTalent = aTalent;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float size = aSize * (1.0 + ping * mix(0.8, 1.6, aTalent));
          gl_PointSize = size * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uIdle;
        uniform vec3 uLit;
        varying float vPing;
        varying float vTalent;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(p, p);
          if (r2 > 1.0) discard;
          float core = exp(-r2 * 26.0);
          float halo = exp(-r2 * 6.0) * (0.12 + vTalent * 0.28) * vPing;
          vec3 color = mix(uIdle, uLit, smoothstep(0.0, 0.6, vPing));
          color = mix(color, vec3(1.0), vTalent * vPing * 0.35 * core);
          float idle = 0.55 + vTalent * 0.1;
          float alpha = core * (idle + (1.0 - idle) * vPing) + halo;
          gl_FragColor = vec4(color, alpha * (1.0 - smoothstep(0.7, 1.0, r2)));
        }
      `,
    })
  );

  const rings = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      ...shared,
      uniforms: { ...uniforms, uColor: { value: new THREE.Color(VOLT) } },
      vertexShader: /* glsl */ `
        ${SHADER_COMMON}
        uniform float uScale;
        attribute float aAngle;
        attribute float aTalent;
        attribute float aRing;
        varying float vProgress;
        varying float vTalent;
        void main() {
          float d = behindBeam(aAngle);
          float span = mix(0.75, 1.7, aTalent);
          vProgress = d / span;
          vTalent = aTalent;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float size = mix(0.15, 0.28, aTalent);
          gl_PointSize = vProgress < 1.0 && aRing > 0.5 ? size * uScale / -mv.z : 0.0;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uSquash;
        varying float vProgress;
        varying float vTalent;
        void main() {
          if (vProgress >= 1.0) discard;
          // Squashed into an ellipse, so the ring lies flat on the disc.
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          p.y /= uSquash;
          float r = length(p);
          float t = 1.0 - pow(1.0 - vProgress, 2.0);
          float radius = 0.12 + t * 0.85;
          float width = 0.05 + vTalent * 0.03;
          float band = 1.0 - smoothstep(0.0, width, abs(r - radius));
          float alpha = band * pow(1.0 - vProgress, 1.6) * mix(0.26, 0.5, vTalent);
          if (alpha <= 0.002) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    })
  );

  return [dots, rings];
};

/**
 * Builds the scene on a canvas.
 *
 * @param {Object} THREE - The three.js module
 * @param {Object} options
 * @param {HTMLCanvasElement} options.canvas
 * @param {boolean} options.compact - Fewer players, for small screens
 * @returns {{ resize: Function, frame: Function, setPointer: Function, dispose: Function }}
 */
export const createRadarScene = (THREE, { canvas, compact = false }) => {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 20);

  // Shared by every material: the same objects, so one write updates all.
  const uniforms = {
    uSweep: { value: 0 },
    uScale: { value: 1 },
    uSquash: { value: Math.sin(CAMERA.elevation) },
  };

  const disc = new THREE.Group();
  disc.add(buildFloor(THREE));
  disc.add(buildLines(THREE));
  disc.add(buildSweep(THREE, uniforms));
  disc.add(...buildPlayers(THREE, uniforms, compact ? 64 : 140, compact ? 4 : 7));
  scene.add(disc);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let time = 0;

  const placeCamera = () => {
    const drift = Math.sin(time * 0.11) * 0.035;
    const azimuth = CAMERA.azimuth + drift + pointer.x * 0.09;
    const elevation = CAMERA.elevation + Math.cos(time * 0.08) * 0.012 - pointer.y * 0.045;
    camera.position.set(
      Math.sin(azimuth) * Math.cos(elevation) * CAMERA.distance,
      Math.sin(elevation) * CAMERA.distance,
      Math.cos(azimuth) * Math.cos(elevation) * CAMERA.distance
    );
    camera.lookAt(0, 0, 0);
    uniforms.uSquash.value = Math.sin(elevation);
  };

  const resize = (width, height) => {
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Device pixels per world unit at distance 1: sizes the points.
    const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
    uniforms.uScale.value = buffer.y / (2 * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)));
  };

  /**
   * Draws one frame. `dt` in seconds; 0 draws the scene where it stands
   * (the still frame for reduced motion, or after a resize).
   */
  const frame = (dt = 0) => {
    time += dt;
    const ease = 1 - Math.exp(-dt * 2.5);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    // The beam starts pointing to the front left: a nice still frame too.
    uniforms.uSweep.value = (2.3 + (time / SWEEP_PERIOD) * TAU) % TAU;
    placeCamera();
    renderer.render(scene, camera);
  };

  // `x` and `y` from -1 to 1 across the viewport.
  const setPointer = (x, y) => {
    pointer.tx = x;
    pointer.ty = y;
  };

  const dispose = () => {
    scene.traverse(object => {
      object.geometry?.dispose();
      if (object.material) {
        for (const material of [].concat(object.material)) material.dispose();
      }
    });
    renderer.dispose();
    renderer.forceContextLoss();
  };

  return { resize, frame, setPointer, dispose };
};
