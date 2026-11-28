(() => {
  const COLS = 14;
  const ROWS = 16;
  const CELL = 1.0;
  const MAX_CELLS = COLS * ROWS;

  // Difficulty Physics Profiles
  const MODES = {
    easy: {
      v0: 4.0,
      vMax: 7.4,
      alpha: 0.015,
      burstV: 0.6,
      burstDecay: 2.8,
      torqueScale: 0.016,
      zeta: 0.55,
      omega0: 6.5,
      yukawaK: 0.0,
      yukawaMu: 0.5,
      repulseRadius: 0.0,
      dodgeCooldown: 99.0,
      halfLife: 999.0,
      minHalfLife: 999.0,
      maxHazards: 0,
      entropyGamma: 0.0,
      coriolisScale: 0.012,
      scoreBase: 14
    },
    medium: {
      v0: 5.0,
      vMax: 10.2,
      alpha: 0.02,
      burstV: 1.2,
      burstDecay: 2.3,
      torqueScale: 0.032,
      zeta: 0.42,
      omega0: 7.2,
      yukawaK: 1.6,
      yukawaMu: 0.35,
      repulseRadius: 2.4,
      dodgeCooldown: 4.5,
      halfLife: 13.0,
      minHalfLife: 6.5,
      maxHazards: 2,
      entropyGamma: 0.2,
      coriolisScale: 0.022,
      scoreBase: 22
    },
    hard: {
      v0: 6.0,
      vMax: 12.8,
      alpha: 0.025,
      burstV: 2.0,
      burstDecay: 1.9,
      torqueScale: 0.048,
      zeta: 0.3,
      omega0: 8.0,
      yukawaK: 2.8,
      yukawaMu: 0.25,
      repulseRadius: 3.0,
      dodgeCooldown: 2.9,
      halfLife: 9.5,
      minHalfLife: 4.2,
      maxHazards: 5,
      entropyGamma: 0.55,
      coriolisScale: 0.034,
      scoreBase: 32
    },
    extreme: {
      v0: 7.0,
      vMax: 15.6,
      alpha: 0.032,
      burstV: 3.0,
      burstDecay: 1.5,
      torqueScale: 0.068,
      zeta: 0.22,
      omega0: 8.8,
      yukawaK: 4.1,
      yukawaMu: 0.18,
      repulseRadius: 3.5,
      dodgeCooldown: 1.9,
      halfLife: 7.4,
      minHalfLife: 3.0,
      maxHazards: 8,
      entropyGamma: 0.95,
      coriolisScale: 0.046,
      scoreBase: 46
    }
  };

  const DIRS = {
    UP: { x: 0, z: -1 },
    DOWN: { x: 0, z: 1 },
    LEFT: { x: -1, z: 0 },
    RIGHT: { x: 1, z: 0 }
  };

  // DOM Elements
  const canvas = document.getElementById("canvas3d");
  const hudSpd = document.getElementById("hud-spd");
  const hudG = document.getElementById("hud-g");
  const hudOrb = document.getElementById("hud-orb");
  const scoreVal = document.getElementById("score-val");
  const bestVal = document.getElementById("best-val");
  const overlay = document.getElementById("overlay");
  const menuTitle = document.getElementById("menu-title");
  const endSummary = document.getElementById("end-summary");
  const endScore = document.getElementById("end-score");
  const endLen = document.getElementById("end-len");
  const endG = document.getElementById("end-g");
  const btnPlay = document.getElementById("btn-play");
  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");
  const diffBtns = document.querySelectorAll(".diff-btn");
  const padBtns = document.querySelectorAll(".pad-btn");

  // Procedural WebAudio Synth
  let audioCtx = null;
  function beep(freq, dur, type = "sine", vol = 0.05, endFreq = null) {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, audioCtx.currentTime + dur);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  // Procedural Realistic Viper Scale Textures (Diffuse + Bump + Roughness)
  function buildSnakeTextures() {
    const size = 512;
    const diffC = document.createElement("canvas");
    const bumpC = document.createElement("canvas");
    const roughC = document.createElement("canvas");
    diffC.width = bumpC.width = roughC.width = size;
    diffC.height = bumpC.height = roughC.height = size;

    const dCtx = diffC.getContext("2d");
    const bCtx = bumpC.getContext("2d");
    const rCtx = roughC.getContext("2d");

    // Base dark under-skin
    dCtx.fillStyle = "#1d0402";
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#181818";
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "#c8c8c8";
    rCtx.fillRect(0, 0, size, size);

    const cols = 12;
    const rows = 16;
    const sw = size / cols;
    const sh = size / rows;

    for (let row = -1; row <= rows + 1; row++) {
      const xShift = (row % 2) * (sw * 0.5);
      for (let col = -1; col <= cols + 1; col++) {
        const cx = col * sw + xShift;
        const cy = row * sh;

        // Circumferential coordinate u in [0, 1]; top dorsal is near 0.5, belly near 0 / 1
        const uNorm = ((cx % size) + size) % size / size;
        const dorsalFactor = Math.sin(uNorm * Math.PI); // 1 on top back, 0 on belly

        // Draw overlapping almond/diamond reptile scale
        const drawScalePath = (ctx) => {
          ctx.beginPath();
          ctx.moveTo(cx, cy - sh * 0.62);
          ctx.quadraticCurveTo(cx + sw * 0.54, cy - sh * 0.12, cx + sw * 0.44, cy + sh * 0.42);
          ctx.quadraticCurveTo(cx, cy + sh * 0.72, cx - sw * 0.44, cy + sh * 0.42);
          ctx.quadraticCurveTo(cx - sw * 0.54, cy - sh * 0.12, cx, cy - sh * 0.62);
          ctx.closePath();
        };

        // Diffuse scale shading (Nokia crimson-orange dorsal + dark burnt belly)
        drawScalePath(dCtx);
        const dg = dCtx.createRadialGradient(cx, cy - sh * 0.12, sw * 0.05, cx, cy, sw * 0.64);
        if (dorsalFactor > 0.28) {
          const isStripe = Math.abs(uNorm - 0.5) < 0.14;
          dg.addColorStop(0.0, isStripe ? "#ffd18a" : "#ff9b4a");
          dg.addColorStop(0.38, isStripe ? "#ff5b22" : "#e83c14");
          dg.addColorStop(0.82, "#8c1306");
          dg.addColorStop(1.0, "#240402");
        } else {
          // Darker scaly belly plates
          dg.addColorStop(0.0, "#6e2918");
          dg.addColorStop(0.65, "#3a1008");
          dg.addColorStop(1.0, "#140402");
        }
        dCtx.fillStyle = dg;
        dCtx.fill();

        // Central keel ridge highlight on dorsal scales
        if (dorsalFactor > 0.35) {
          dCtx.strokeStyle = "rgba(255, 210, 150, 0.28)";
          dCtx.lineWidth = 1.6;
          dCtx.beginPath();
          dCtx.moveTo(cx, cy - sh * 0.42);
          dCtx.lineTo(cx, cy + sh * 0.42);
          dCtx.stroke();
        }

        dCtx.strokeStyle = "#190301";
        dCtx.lineWidth = 2.2;
        dCtx.stroke();

        // Bump map (bright center ridge, dark scale seams)
        drawScalePath(bCtx);
        const bg = bCtx.createRadialGradient(cx, cy - sh * 0.08, sw * 0.04, cx, cy, sw * 0.58);
        bg.addColorStop(0.0, "#ffffff");
        bg.addColorStop(0.55, "#b0b0b0");
        bg.addColorStop(0.9, "#323232");
        bg.addColorStop(1.0, "#0a0a0a");
        bCtx.fillStyle = bg;
        bCtx.fill();

        // Roughness map (glossy smooth scale crowns, rougher matte crevices)
        drawScalePath(rCtx);
        const rg = rCtx.createRadialGradient(cx, cy, sw * 0.05, cx, cy, sw * 0.55);
        rg.addColorStop(0.0, "#383838");
        rg.addColorStop(0.75, "#787878");
        rg.addColorStop(1.0, "#dcdcdc");
        rCtx.fillStyle = rg;
        rCtx.fill();
      }
    }

    const wrap = (c, srgb = false) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (srgb) t.encoding = THREE.sRGBEncoding;
      return t;
    };

    return {
      map: wrap(diffC, true),
      bumpMap: wrap(bumpC, false),
      roughnessMap: wrap(roughC, false)
    };
  }

  // Three.js Renderer Setup (Adaptive Mobile/PC Optimization)
  const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 820;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileDevice ? 1.75 : 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0x020305, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 140);

  // Studio Lighting for Realistic Specular Scales
  const hemiLight = new THREE.HemisphereLight(0xdce8ff, 0x160a08, 0.55);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe6d2, 1.35);
  keyLight.position.set(10, 24, 12);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x3ba8ff, 0.65);
  rimLight.position.set(-12, 14, -14);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xff5a28, 0.32);
  fillLight.position.set(0, 6, 16);
  scene.add(fillLight);

  // Arena Container (Driven by 2D Damped Harmonic Oscillator)
  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  const boardW = COLS * CELL;
  const boardH = ROWS * CELL;
  const halfW = boardW / 2;
  const halfH = boardH / 2;

  // Matte Obsidian Nokia Playfield
  const floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(boardW, 0.44, boardH),
    new THREE.MeshStandardMaterial({
      color: 0x050609,
      roughness: 0.68,
      metalness: 0.18
    })
  );
  floorMesh.position.y = -0.22;
  arenaGroup.add(floorMesh);

  // Subtle Etched Micro-Grid
  const gridVerts = [];
  for (let i = 0; i <= COLS; i++) {
    const x = -halfW + i * CELL;
    gridVerts.push(x, 0.004, -halfH, x, 0.004, halfH);
  }
  for (let j = 0; j <= ROWS; j++) {
    const z = -halfH + j * CELL;
    gridVerts.push(-halfW, 0.004, z, halfW, 0.004, z);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridVerts, 3));
  arenaGroup.add(
    new THREE.LineSegments(
      gridGeo,
      new THREE.LineBasicMaterial({ color: 0x181f2e, transparent: true, opacity: 0.52 })
    )
  );

  // Sleek Beveled Nokia Metallic Frame
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x161b26,
    roughness: 0.34,
    metalness: 0.72
  });
  const wallH = 0.42;
  const wallT = 0.26;

  const wallN = new THREE.Mesh(new THREE.BoxGeometry(boardW + wallT * 2, wallH, wallT), frameMat);
  wallN.position.set(0, wallH * 0.5 - 0.04, -halfH - wallT * 0.5);
  const wallS = wallN.clone();
  wallS.position.z = halfH + wallT * 0.5;

  const wallW = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, boardH), frameMat);
  wallW.position.set(-halfW - wallT * 0.5, wallH * 0.5 - 0.04, 0);
  const wallE = wallW.clone();
  wallE.position.x = halfW + wallT * 0.5;
  arenaGroup.add(wallN, wallS, wallW, wallE);

  // Crisp Crimson-Orange Inner Rail Accent
  const railGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(boardW + 0.04, 0.04, boardH + 0.04));
  const railMat = new THREE.LineBasicMaterial({ color: 0xff4c1e, transparent: true, opacity: 0.58 });
  const railLine = new THREE.LineSegments(railGeo, railMat);
  railLine.position.y = 0.03;
  arenaGroup.add(railLine);

  // Shared Snake PBR Material
  const snakeTextures = buildSnakeTextures();
  const snakeBodyMat = new THREE.MeshStandardMaterial({
    map: snakeTextures.map,
    bumpMap: snakeTextures.bumpMap,
    bumpScale: 0.045,
    roughnessMap: snakeTextures.roughnessMap,
    roughness: 0.46,
    metalness: 0.14,
    emissive: 0x350902,
    emissiveIntensity: 0.38
  });

  // =========================================================================
  // PROCEDURAL SINGLE-DRAW-CALL CONTINUOUS 3D SNAKE BODY GEOMETRY
  // =========================================================================
  const MAX_RINGS = 260;
  const RADIAL_SEGS = 12;
  const VERTS_PER_RING = RADIAL_SEGS + 1;
  const TOTAL_VERTS = (MAX_RINGS + 1) * VERTS_PER_RING;

  const tubePositions = new Float32Array(TOTAL_VERTS * 3);
  const tubeNormals = new Float32Array(TOTAL_VERTS * 3);
  const tubeUVs = new Float32Array(TOTAL_VERTS * 2);
  const tubeIndices = new Uint32Array(MAX_RINGS * RADIAL_SEGS * 6);

  let idxPtr = 0;
  for (let r = 0; r < MAX_RINGS; r++) {
    for (let s = 0; s < RADIAL_SEGS; s++) {
      const a = r * VERTS_PER_RING + s;
      const b = (r + 1) * VERTS_PER_RING + s;
      const c = (r + 1) * VERTS_PER_RING + (s + 1);
      const d = r * VERTS_PER_RING + (s + 1);
      tubeIndices[idxPtr++] = a;
      tubeIndices[idxPtr++] = b;
      tubeIndices[idxPtr++] = d;
      tubeIndices[idxPtr++] = b;
      tubeIndices[idxPtr++] = c;
      tubeIndices[idxPtr++] = d;
    }
  }

  const snakeTubeGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(tubePositions, 3);
  const normAttr = new THREE.BufferAttribute(tubeNormals, 3);
  const uvAttr = new THREE.BufferAttribute(tubeUVs, 2);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  uvAttr.setUsage(THREE.DynamicDrawUsage);

  snakeTubeGeo.setAttribute("position", posAttr);
  snakeTubeGeo.setAttribute("normal", normAttr);
  snakeTubeGeo.setAttribute("uv", uvAttr);
  snakeTubeGeo.setIndex(new THREE.BufferAttribute(tubeIndices, 1));
  snakeTubeGeo.setDrawRange(0, 0);

  const snakeTubeMesh = new THREE.Mesh(snakeTubeGeo, snakeBodyMat);
  snakeTubeMesh.frustumCulled = false;
  arenaGroup.add(snakeTubeMesh);

  // =========================================================================
  // SCULPTED REALISTIC 3D VIPER HEAD (+Z Forward)
  // =========================================================================
  function buildViperHead() {
    const group = new THREE.Group();

    // Cranium (broad rear viper skull tapering to snout)
    const craniumGeo = new THREE.SphereGeometry(0.42, 18, 14);
    const pos = craniumGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      // Elongate snout forward (+Z) and widen temporal jaw muscles behind
      if (z > 0) {
        const t = z / 0.42;
        x *= 1.0 - 0.44 * t;
        y *= 0.72 - 0.22 * t;
        z *= 1.55;
      } else {
        const t = -z / 0.42;
        x *= 1.0 + 0.14 * Math.sin(t * Math.PI);
        y *= 0.72;
        z *= 1.05;
      }
      if (y < 0) y *= 0.62; // Flat lower jaw
      pos.setXYZ(i, x, y, z);
    }
    craniumGeo.computeVertexNormals();
    const cranium = new THREE.Mesh(craniumGeo, snakeBodyMat);
    group.add(cranium);

    // Lower Jaw Plate
    const jawMat = new THREE.MeshStandardMaterial({
      color: 0x3b1208,
      roughness: 0.55,
      metalness: 0.1
    });
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), jawMat);
    jaw.scale.set(0.95, 0.34, 1.5);
    jaw.position.set(0, -0.1, 0.12);
    group.add(jaw);

    // Raised Supraorbital Brow Ridges
    const browGeo = new THREE.SphereGeometry(0.11, 10, 8);
    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(browGeo, snakeBodyMat);
      brow.scale.set(0.85, 0.55, 1.9);
      brow.position.set(side * 0.24, 0.14, 0.15);
      brow.rotation.y = side * -0.25;
      group.add(brow);
    });

    // Realistic Amber Eyes with Vertical Slit Pupils
    const eyeCanvas = document.createElement("canvas");
    eyeCanvas.width = 64;
    eyeCanvas.height = 64;
    const eCtx = eyeCanvas.getContext("2d");
    const eg = eCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    eg.addColorStop(0.0, "#fff4a8");
    eg.addColorStop(0.55, "#ffae19");
    eg.addColorStop(1.0, "#8a2b00");
    eCtx.fillStyle = eg;
    eCtx.fillRect(0, 0, 64, 64);
    eCtx.fillStyle = "#040404";
    eCtx.beginPath();
    eCtx.ellipse(32, 32, 5.5, 24, 0, 0, Math.PI * 2);
    eCtx.fill();
    // Specular eye glint
    eCtx.fillStyle = "#ffffff";
    eCtx.beginPath();
    eCtx.arc(24, 22, 3.5, 0, Math.PI * 2);
    eCtx.fill();

    const eyeTex = new THREE.CanvasTexture(eyeCanvas);
    eyeTex.encoding = THREE.sRGBEncoding;
    const eyeMat = new THREE.MeshStandardMaterial({
      map: eyeTex,
      emissive: 0xff8800,
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.1
    });

    const eyeGeo = new THREE.SphereGeometry(0.095, 12, 12);
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.255, 0.085, 0.18);
      eye.rotation.y = side * (Math.PI * 0.36);
      group.add(eye);
    });

    // Nostrils
    const nostrilGeo = new THREE.SphereGeometry(0.028, 8, 8);
    const nostrilMat = new THREE.MeshBasicMaterial({ color: 0x090202 });
    [-1, 1].forEach((side) => {
      const n = new THREE.Mesh(nostrilGeo, nostrilMat);
      n.position.set(side * 0.11, 0.04, 0.54);
      group.add(n);
    });

    // Animated Forked Tongue
    const tongueGroup = new THREE.Group();
    const tongueMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.016, 0.28), tongueMat);
    stem.position.set(0, -0.05, 0.14);
    const forkL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.15), tongueMat);
    forkL.position.set(-0.045, -0.05, 0.32);
    forkL.rotation.y = -0.42;
    const forkR = forkL.clone();
    forkR.position.x = 0.045;
    forkR.rotation.y = 0.42;
    tongueGroup.add(stem, forkL, forkR);
    tongueGroup.position.set(0, 0, 0.52);
    group.add(tongueGroup);

    // Warm subtle under-head point light to illuminate nearby floor scales
    const headGlow = new THREE.PointLight(0xff521c, 0.65, 3.6);
    headGlow.position.set(0, 0.4, 0.3);
    group.add(headGlow);

    group.userData.tongue = tongueGroup;
    group.visible = false;
    return group;
  }

  const viperHead = buildViperHead();
  arenaGroup.add(viperHead);

  // =========================================================================
  // ELECTRIC BLUE FOOD ORB (Matches Nokia Blue Dot)
  // =========================================================================
  const foodGroup = new THREE.Group();
  const foodCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 24, 24),
    new THREE.MeshStandardMaterial({
      color: 0x1ea8ff,
      emissive: 0x0b80ff,
      emissiveIntensity: 1.35,
      roughness: 0.12,
      metalness: 0.1
    })
  );
  const foodShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 16, 16),
    new THREE.MeshBasicMaterial({
      color: 0x56c8ff,
      transparent: true,
      opacity: 0.22,
      wireframe: true
    })
  );
  const foodHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.54, 28),
    new THREE.MeshBasicMaterial({
      color: 0x2eb6ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55
    })
  );
  foodHalo.rotation.x = -Math.PI / 2;
  foodHalo.position.y = -0.34;

  const foodLight = new THREE.PointLight(0x1ea6ff, 1.9, 6.0);
  foodLight.position.y = 0.55;

  foodGroup.add(foodCore, foodShell, foodHalo, foodLight);
  foodGroup.visible = false;
  arenaGroup.add(foodGroup);

  // Repulsion Shockwave Ring
  const waveRing = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.48, 30),
    new THREE.MeshBasicMaterial({ color: 0x6ad4ff, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  waveRing.rotation.x = -Math.PI / 2;
  waveRing.position.y = 0.05;
  arenaGroup.add(waveRing);
  let waveAnim = 0;

  // Singularity Entropy Hazards Pool (Gravitational Wells)
  const hazardPool = [];
  const hazardGeo = new THREE.IcosahedronGeometry(0.37, 1);
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0x22042e,
    emissive: 0xc2185b,
    emissiveIntensity: 1.05,
    roughness: 0.22,
    metalness: 0.78
  });
  const hazardRingGeo = new THREE.RingGeometry(0.42, 0.52, 20);
  const hazardRingMat = new THREE.MeshBasicMaterial({
    color: 0xff2e7a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65
  });

  for (let i = 0; i < 10; i++) {
    const hg = new THREE.Group();
    const core = new THREE.Mesh(hazardGeo, hazardMat);
    const ring = new THREE.Mesh(hazardRingGeo, hazardRingMat);
    ring.rotation.x = Math.PI * 0.35;
    hg.add(core, ring);
    hg.visible = false;
    arenaGroup.add(hg);
    hazardPool.push(hg);
  }

  // Coordinate Conversion
  function gridToWorld(gx, gz) {
    return {
      x: (gx - (COLS - 1) * 0.5) * CELL,
      z: (gz - (ROWS - 1) * 0.5) * CELL
    };
  }

  // =========================================================================
  // GAME & PHYSICS STATE
  // =========================================================================
  let selectedMode = "medium";
  let cfg = MODES[selectedMode];
  let running = false;
  let paused = false;
  let score = 0;
  let bestScore = Number(localStorage.getItem("snake3d_nokia_best") || 0);
  bestVal.textContent = `BEST ${bestScore}`;

  let snake = [];
  let prevSnake = [];
  let dir = DIRS.UP;
  let inputQueue = [];
  let growPending = 0;
  let grewLastStep = false;

  let food = { x: 7, z: 3 };
  let foodAge = 0;
  let foodEnergy = 1.0;
  let repulsionCharge = 0;
  let dodgeCooldown = 0;

  let hazards = [];
  let boluses = []; // Peristaltic food bulges traveling down snake spine

  let stepAccum = 0;
  let currentVel = cfg.v0;
  let kineticBurst = 0;
  let currentG = 0;
  let peakG = 0;

  // Damped Harmonic Oscillator State
  let tiltX = 0;
  let tiltZ = 0;
  let velTiltX = 0;
  let velTiltZ = 0;

  // Camera Base + Coriolis Sway State
  let camBasePos = new THREE.Vector3(0, 22, 11);
  let camBaseTarget = new THREE.Vector3(0, 0, 0);
  let coriolisOffset = new THREE.Vector2(0, 0);
  let coriolisTarget = new THREE.Vector2(0, 0);

  // Exact Responsive Camera Framing for PC & Mobile (Portrait + Landscape)
  function fitCamera() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;

    const isTouchLayout = w <= 820 || window.matchMedia("(hover: none)").matches;
    const isPortrait = h > w;

    // Reserve clean visual margin for HUD top bar & mobile bottom D-pad
    const padW = isTouchLayout ? 1.8 : 2.6;
    const padH = isTouchLayout ? (isPortrait ? 6.2 : 3.2) : 2.8;
    const spanW = boardW + padW;
    const spanH = boardH + padH;

    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const distV = spanH / (2 * Math.tan(vFov * 0.5));
    const distH = spanW / (2 * Math.tan(vFov * 0.5) * camera.aspect);
    const dist = Math.max(distV, distH) * (isTouchLayout && isPortrait ? 1.06 : 1.04);

    // Steeper overhead angle on narrow mobile for precision; cinematic angle on PC
    const pitchDeg = isTouchLayout && isPortrait ? 20 : 27;
    const pitch = THREE.MathUtils.degToRad(pitchDeg);

    // Shift lookAt downward in world Z on mobile portrait so board sits cleanly above D-pad & score
    const zShift = isTouchLayout && isPortrait ? 1.85 : 0.3;

    camBaseTarget.set(0, 0, zShift);
    camBasePos.set(0, Math.cos(pitch) * dist, Math.sin(pitch) * dist + zShift);
    camera.position.copy(camBasePos);
    camera.lookAt(camBaseTarget);
    camera.updateProjectionMatrix();
  }

  window.addEventListener("resize", fitCamera);
  window.addEventListener("orientationchange", () => setTimeout(fitCamera, 120));
  fitCamera();

  // Occupancy & BFS Reachability Helpers
  function isOccupied(gx, gz, ignoreTail = false) {
    const limit = ignoreTail ? snake.length - 1 : snake.length;
    for (let i = 0; i < limit; i++) {
      if (snake[i].x === gx && snake[i].z === gz) return true;
    }
    for (let i = 0; i < hazards.length; i++) {
      if (hazards[i].x === gx && hazards[i].z === gz) return true;
    }
    return false;
  }

  function computeReachableCells() {
    const visited = new Uint8Array(MAX_CELLS);
    const blocked = new Uint8Array(MAX_CELLS);
    for (let i = 1; i < snake.length - 1; i++) {
      blocked[snake[i].z * COLS + snake[i].x] = 1;
    }
    for (let i = 0; i < hazards.length; i++) {
      blocked[hazards[i].z * COLS + hazards[i].x] = 1;
    }

    const head = snake[0];
    const queue = [{ x: head.x, z: head.z, d: 0 }];
    visited[head.z * COLS + head.x] = 1;
    const reachable = [];
    let qIdx = 0;

    while (qIdx < queue.length) {
      const cur = queue[qIdx++];
      if (cur.d > 0 && !isOccupied(cur.x, cur.z, false)) {
        // Local neighbor wall/body crowding score for Boltzmann entropy weighting
        let blockedNeighbors = 0;
        const nbs = [
          [cur.x + 1, cur.z],
          [cur.x - 1, cur.z],
          [cur.x, cur.z + 1],
          [cur.x, cur.z - 1]
        ];
        for (const [nx, nz] of nbs) {
          if (nx < 0 || nx >= COLS || nz < 0 || nz >= ROWS || blocked[nz * COLS + nx]) {
            blockedNeighbors++;
          }
        }
        reachable.push({ x: cur.x, z: cur.z, d: cur.d, crowd: blockedNeighbors });
      }

      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ];
      for (const [dx, dz] of dirs) {
        const nx = cur.x + dx;
        const nz = cur.z + dz;
        if (nx < 0 || nx >= COLS || nz < 0 || nz >= ROWS) continue;
        const idx = nz * COLS + nx;
        if (!visited[idx] && !blocked[idx]) {
          visited[idx] = 1;
          queue.push({ x: nx, z: nz, d: cur.d + 1 });
        }
      }
    }
    return reachable;
  }

  // Boltzmann Entropy Distribution Food Spawn: P_i ~ exp(gamma * E_i)
  function spawnFood() {
    let candidates = computeReachableCells();
    if (candidates.length === 0) {
      for (let x = 0; x < COLS; x++) {
        for (let z = 0; z < ROWS; z++) {
          if (!isOccupied(x, z, false)) candidates.push({ x, z, d: 1, crowd: 0 });
        }
      }
    }
    if (candidates.length === 0) {
      endGame(true);
      return;
    }

    let chosen = candidates[0];
    if (cfg.entropyGamma > 0) {
      let totalW = 0;
      const weights = new Float64Array(candidates.length);
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const energy = c.crowd * 0.75 + Math.min(c.d, 10) * 0.12;
        const w = Math.exp(cfg.entropyGamma * energy);
        weights[i] = w;
        totalW += w;
      }
      let r = Math.random() * totalW;
      for (let i = 0; i < candidates.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          chosen = candidates[i];
          break;
        }
      }
    } else {
      chosen = candidates[Math.floor(Math.random() * candidates.length)];
    }

    food = { x: chosen.x, z: chosen.z };
    foodAge = 0;
    foodEnergy = 1.0;
    repulsionCharge = 0;
    foodGroup.visible = true;
  }

  function spawnSingularity(gx, gz) {
    if (cfg.maxHazards <= 0) return;
    const head = snake[0];
    if (Math.abs(head.x - gx) + Math.abs(head.z - gz) <= 2) return;
    if (hazards.length >= cfg.maxHazards) hazards.shift();
    hazards.push({ x: gx, z: gz, ttl: 14.0 });
    beep(155, 0.16, "sawtooth", 0.05, 82);
  }

  // Physics Formula 1: Asymptotic Velocity + Decaying Kinetic Impulse
  function updateVelocity(dt) {
    if (kineticBurst > 0) {
      kineticBurst *= Math.exp(-cfg.burstDecay * dt);
      if (kineticBurst < 0.01) kineticBurst = 0;
    }
    const growthFactor = 1 - Math.exp(-cfg.alpha * Math.max(0, snake.length - 4));
    return cfg.v0 + (cfg.vMax - cfg.v0) * growthFactor + kineticBurst;
  }

  // Physics Formula 2: Centripetal Torque + 2D Damped Harmonic Board Tilt + Coriolis Camera Sway
  function applyTurnPhysics(oldDir, newDir) {
    const gForce = (currentVel * currentVel) / 26.0;
    currentG = gForce;
    if (gForce > peakG) peakG = gForce;

    const dVx = newDir.x - oldDir.x;
    const dVz = newDir.z - oldDir.z;
    velTiltZ -= dVx * gForce * cfg.torqueScale * 3.9;
    velTiltX += dVz * gForce * cfg.torqueScale * 3.9;

    // Cross-product Coriolis impulse for subtle camera banking
    const crossY = oldDir.x * newDir.z - oldDir.z * newDir.x;
    coriolisTarget.x = THREE.MathUtils.clamp(coriolisTarget.x + crossY * gForce * cfg.coriolisScale * 2.2, -0.75, 0.75);
    coriolisTarget.y = THREE.MathUtils.clamp(coriolisTarget.y + dVz * gForce * cfg.coriolisScale * 1.4, -0.5, 0.5);
  }

  function updateOscillatorAndCamera(dt) {
    const c = 2 * cfg.zeta * cfg.omega0;
    const k = cfg.omega0 * cfg.omega0;

    const accX = -c * velTiltX - k * tiltX;
    const accZ = -c * velTiltZ - k * tiltZ;
    velTiltX += accX * dt;
    velTiltZ += accZ * dt;
    tiltX = THREE.MathUtils.clamp(tiltX + velTiltX * dt, -0.32, 0.32);
    tiltZ = THREE.MathUtils.clamp(tiltZ + velTiltZ * dt, -0.32, 0.32);

    arenaGroup.rotation.x = tiltX;
    arenaGroup.rotation.z = tiltZ;

    currentG *= Math.exp(-4.2 * dt);

    // Smooth Coriolis relaxation
    coriolisTarget.multiplyScalar(Math.exp(-3.2 * dt));
    coriolisOffset.lerp(coriolisTarget, Math.min(1, dt * 8));
    camera.position.set(
      camBasePos.x + coriolisOffset.x,
      camBasePos.y,
      camBasePos.z + coriolisOffset.y
    );
    camera.lookAt(camBaseTarget);
  }

  // Physics Formula 3: Yukawa Screened Repulsive Potential F(r) = k * e^(-mu*r) * (mu/r + 1/r^2)
  function updateYukawaRepulsion(dt) {
    if (cfg.yukawaK <= 0) return;
    if (dodgeCooldown > 0) {
      dodgeCooldown -= dt;
      return;
    }

    const head = snake[0];
    const dx = food.x - head.x;
    const dz = food.z - head.z;
    const r = Math.hypot(dx, dz);

    if (r <= cfg.repulseRadius && r > 0.55) {
      const f = cfg.yukawaK * Math.exp(-cfg.yukawaMu * r) * (cfg.yukawaMu / r + 1.0 / (r * r + 0.25));
      repulsionCharge += f * dt;
    } else {
      repulsionCharge = Math.max(0, repulsionCharge - 1.8 * dt);
    }

    if (repulsionCharge >= 1.0) {
      const neighbors = [
        { x: food.x + 1, z: food.z },
        { x: food.x - 1, z: food.z },
        { x: food.x, z: food.z + 1 },
        { x: food.x, z: food.z - 1 }
      ].filter((n) => n.x >= 0 && n.x < COLS && n.z >= 0 && n.z < ROWS && !isOccupied(n.x, n.z, false));

      if (neighbors.length > 0) {
        let best = neighbors[0];
        let maxDist = -1;
        for (const n of neighbors) {
          const d = Math.hypot(n.x - head.x, n.z - head.z);
          if (d > maxDist) {
            maxDist = d;
            best = n;
          }
        }
        const wp = gridToWorld(food.x, food.z);
        waveRing.position.set(wp.x, 0.05, wp.z);
        waveAnim = 1.0;

        food = best;
        repulsionCharge = 0;
        dodgeCooldown = cfg.dodgeCooldown;
        beep(580, 0.08, "sine", 0.05, 920);
      } else {
        repulsionCharge = 0;
        dodgeCooldown = 1.1;
      }
    }
  }

  // Physics Formula 4: Radioactive Decay Law N(t) = N0 * e^(-lambda * t)
  function updateDecayAndHazards(dt) {
    if (cfg.halfLife < 500) {
      foodAge += dt;
      const effHalfLife = Math.max(cfg.minHalfLife, cfg.halfLife - snake.length * 0.04);
      const lambda = Math.LN2 / effHalfLife;
      foodEnergy = Math.exp(-lambda * foodAge);

      if (foodEnergy <= 0.12) {
        const collapsed = { x: food.x, z: food.z };
        spawnSingularity(collapsed.x, collapsed.z);
        spawnFood();
      }
    } else {
      foodEnergy = 1.0;
    }

    for (let i = hazards.length - 1; i >= 0; i--) {
      hazards[i].ttl -= dt;
      if (hazards[i].ttl <= 0) hazards.splice(i, 1);
    }

    // Advance Gaussian Peristaltic Swallow Bulges down the body
    for (let i = boluses.length - 1; i >= 0; i--) {
      boluses[i].s += dt * 4.8;
      if (boluses[i].s > snake.length + 1.5) boluses.splice(i, 1);
    }
  }

  // Discrete Grid Tick
  function stepGrid() {
    prevSnake = snake.map((p) => ({ x: p.x, z: p.z }));

    if (inputQueue.length > 0) {
      const next = inputQueue.shift();
      if (next.x !== -dir.x || next.z !== -dir.z) {
        if (next.x !== dir.x || next.z !== dir.z) {
          applyTurnPhysics(dir, next);
          beep(190, 0.025, "triangle", 0.028);
        }
        dir = next;
      }
    }

    const head = snake[0];
    const nx = head.x + dir.x;
    const nz = head.z + dir.z;

    if (nx < 0 || nx >= COLS || nz < 0 || nz >= ROWS) {
      endGame(false);
      return;
    }

    const willEat = nx === food.x && nz === food.z;
    const ignoreTail = !willEat && growPending === 0;

    if (isOccupied(nx, nz, ignoreTail)) {
      endGame(false);
      return;
    }

    snake.unshift({ x: nx, z: nz });

    if (willEat) {
      growPending += 1;
      kineticBurst = Math.min(cfg.burstV * 1.45, kineticBurst + cfg.burstV);
      boluses.push({ s: 0.4 });

      const mult = (currentVel / cfg.v0) * (0.5 + foodEnergy * 0.85);
      score += Math.max(10, Math.round(cfg.scoreBase * mult));
      scoreVal.textContent = String(score);

      if (score > bestScore) {
        bestScore = score;
        localStorage.setItem("snake3d_nokia_best", String(bestScore));
        bestVal.textContent = `BEST ${bestScore}`;
      }

      beep(660, 0.075, "square", 0.055, 1020);
      spawnFood();
    }

    if (growPending > 0) {
      growPending--;
      grewLastStep = true;
    } else {
      snake.pop();
      grewLastStep = false;
    }

    if (snake.length >= MAX_CELLS) {
      endGame(true);
    }
  }

  // =========================================================================
  // REALISTIC CONTINUOUS SNAKE MESH UPDATE (HIROSE SERPENOID + GAUSSIAN BULGE)
  // =========================================================================
  const spinePts = [];
  const sampledPts = [];

  function updateSnakeGeometry(alpha, timeSec) {
    if (snake.length < 2) {
      snakeTubeGeo.setDrawRange(0, 0);
      viperHead.visible = false;
      return;
    }

    // 1. Build exact smooth polyline from interpolated head -> locked grid corners -> interpolated tail
    spinePts.length = 0;

    const hPrev = prevSnake[0] || snake[0];
    const hCurr = snake[0];
    const hx = THREE.MathUtils.lerp(hPrev.x, hCurr.x, alpha);
    const hz = THREE.MathUtils.lerp(hPrev.z, hCurr.z, alpha);
    spinePts.push(gridToWorld(hx, hz));

    const cornerStart = alpha > 0.02 ? 1 : 2;
    for (let i = cornerStart; i < snake.length; i++) {
      spinePts.push(gridToWorld(snake[i].x, snake[i].z));
    }

    if (!grewLastStep && prevSnake.length > 0) {
      const tPrev = prevSnake[prevSnake.length - 1];
      const tCurr = snake[snake.length - 1];
      const tx = THREE.MathUtils.lerp(tPrev.x, tCurr.x, alpha);
      const tz = THREE.MathUtils.lerp(tPrev.z, tCurr.z, alpha);
      const tailW = gridToWorld(tx, tz);
      const last = spinePts[spinePts.length - 1];
      if (Math.hypot(tailW.x - last.x, tailW.z - last.z) > 0.02) {
        spinePts.push(tailW);
      }
    }

    // 2. Compute cumulative arc length
    const cumLen = [0];
    for (let i = 1; i < spinePts.length; i++) {
      const d = Math.hypot(spinePts[i].x - spinePts[i - 1].x, spinePts[i].z - spinePts[i - 1].z);
      cumLen.push(cumLen[i - 1] + d);
    }
    const totalLen = cumLen[cumLen.length - 1];
    if (totalLen < 0.1) return;

    // 3. Resample smoothly along arc length with quadratic corner filleting
    const ringCount = Math.min(MAX_RINGS, Math.max(18, Math.round(totalLen * 4.5)));
    sampledPts.length = 0;

    let segIdx = 0;
    for (let r = 0; r <= ringCount; r++) {
      const targetS = (r / ringCount) * totalLen;
      while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < targetS) {
        segIdx++;
      }
      const segStart = cumLen[segIdx];
      const segLen = Math.max(1e-5, cumLen[segIdx + 1] - segStart);
      const t = THREE.MathUtils.clamp((targetS - segStart) / segLen, 0, 1);

      const pA = spinePts[segIdx];
      const pB = spinePts[segIdx + 1];

      // Subtle Catmull-Rom smoothing across interior vertices to curve corners organically
      const p0 = spinePts[Math.max(0, segIdx - 1)];
      const p3 = spinePts[Math.min(spinePts.length - 1, segIdx + 2)];

      const t2 = t * t;
      const t3 = t2 * t;
      const tension = 0.34;
      const m0x = (pB.x - p0.x) * tension;
      const m0z = (pB.z - p0.z) * tension;
      const m1x = (p3.x - pA.x) * tension;
      const m1z = (p3.z - pA.z) * tension;

      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;

      sampledPts.push({
        x: h00 * pA.x + h10 * m0x + h01 * pB.x + h11 * m1x,
        z: h00 * pA.z + h10 * m0z + h01 * pB.z + h11 * m1z,
        s: targetS
      });
    }

    // 4. Apply Hirose Serpenoid Lateral Undulation & Build Cylindrical Cross-Sections
    const waveFreq = currentVel * 1.45;
    let vPtr = 0;
    let uvPtr = 0;

    for (let r = 0; r <= ringCount; r++) {
      const p = sampledPts[r];
      const pPrev = sampledPts[Math.max(0, r - 1)];
      const pNext = sampledPts[Math.min(ringCount, r + 1)];

      // Tangent pointing from head toward tail
      let tx = pNext.x - pPrev.x;
      let tz = pNext.z - pPrev.z;
      const tMag = Math.hypot(tx, tz) || 1;
      tx /= tMag;
      tz /= tMag;

      // Lateral right-hand normal in XZ plane
      const rx = -tz;
      const rz = tx;

      // Serpenoid lateral sway (0 at head & smoothly fades at tight ends)
      const uLen = r / ringCount;
      const swayEnvelope = Math.sin(Math.min(1, uLen * 4.0) * Math.PI * 0.5) * (1 - uLen * 0.25);
      const serpenoid = 0.068 * swayEnvelope * Math.sin(p.s * 2.15 - timeSec * waveFreq);

      const cx = p.x + rx * serpenoid;
      const cz = p.z + rz * serpenoid;

      // Organic anatomical radius profile: slender neck -> muscular body -> sharp tapering tail
      let rad = 0.36;
      if (uLen < 0.07) {
        rad = THREE.MathUtils.lerp(0.27, 0.36, uLen / 0.07);
      } else if (uLen > 0.72) {
        const tailT = (uLen - 0.72) / 0.28;
        rad = THREE.MathUtils.lerp(0.36, 0.045, Math.pow(tailT, 1.35));
      }

      // Gaussian Peristaltic Swallow Bulges
      for (let b = 0; b < boluses.length; b++) {
        const ds = p.s - boluses[b].s;
        rad += 0.11 * Math.exp(-(ds * ds) / 0.42);
      }

      const radX = rad * 1.08;
      const radY = rad * 0.78;
      const centerY = radY * 0.92 + 0.02 + 0.018 * Math.sin(p.s * 1.9 - timeSec * waveFreq);

      const vCoord = p.s * 0.62;

      for (let s = 0; s <= RADIAL_SEGS; s++) {
        const uFrac = s / RADIAL_SEGS;
        // Start angle at -PI/2 (bottom belly) -> +PI/2 (top dorsal ridge) -> +3PI/2 (belly)
        const angle = -Math.PI * 0.5 + uFrac * Math.PI * 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        const lx = rx * (cosA * radX);
        const ly = sinA * radY;
        const lz = rz * (cosA * radX);

        tubePositions[vPtr] = cx + lx;
        tubePositions[vPtr + 1] = Math.max(0.015, centerY + ly);
        tubePositions[vPtr + 2] = cz + lz;

        // Analytic outward normal
        let nx = rx * (cosA / radX);
        let ny = sinA / radY;
        let nz = rz * (cosA / radX);
        const nMag = Math.hypot(nx, ny, nz) || 1;
        tubeNormals[vPtr] = nx / nMag;
        tubeNormals[vPtr + 1] = ny / nMag;
        tubeNormals[vPtr + 2] = nz / nMag;

        tubeUVs[uvPtr] = uFrac;
        tubeUVs[uvPtr + 1] = vCoord;

        vPtr += 3;
        uvPtr += 2;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    uvAttr.needsUpdate = true;
    snakeTubeGeo.setDrawRange(0, ringCount * RADIAL_SEGS * 6);

    // 5. Align Sculpted 3D Viper Head to Leading Spine Tangent
    const p0 = sampledPts[0];
    const p1 = sampledPts[Math.min(2, sampledPts.length - 1)];
    const fdx = p0.x - p1.x;
    const fdz = p0.z - p1.z;

    viperHead.visible = true;
    viperHead.position.set(p0.x, 0.31, p0.z);
    viperHead.rotation.y = Math.atan2(fdx, fdz);
    viperHead.rotation.z = -tiltZ * 0.35;

    // Flick forked tongue faster when closing in on the blue orb
    const distToFood = Math.hypot(food.x - snake[0].x, food.z - snake[0].z);
    const tongue = viperHead.userData.tongue;
    const flickCycle = (timeSec * (distToFood < 3.5 ? 2.8 : 1.1)) % 1;
    if (flickCycle < 0.24) {
      const extend = Math.sin((flickCycle / 0.24) * Math.PI);
      tongue.visible = true;
      tongue.scale.set(1, 1, 0.2 + extend * 1.15);
      tongue.rotation.x = Math.sin(timeSec * 42) * 0.22;
    } else {
      tongue.visible = false;
    }
  }

  function updateWorldProps(timeSec) {
    // Food Orb Visuals
    const fw = gridToWorld(food.x, food.z);
    const pulseRate = 4.5 + (1 - foodEnergy) * 15;
    const scale = (0.56 + 0.48 * foodEnergy) * (1 + 0.07 * Math.sin(timeSec * pulseRate));

    foodGroup.position.set(fw.x, 0.42 + 0.07 * Math.sin(timeSec * 4.2), fw.z);
    foodCore.scale.setScalar(scale);
    foodShell.scale.setScalar(scale * 1.05);
    foodShell.rotation.y = timeSec * 1.8;
    foodShell.rotation.x = timeSec * 1.1;

    foodHalo.scale.setScalar(0.85 + 0.38 * repulsionCharge);
    foodHalo.material.opacity = 0.3 + 0.65 * repulsionCharge;

    // Yukawa Dodge Shockwave
    if (waveAnim > 0) {
      waveAnim = Math.max(0, waveAnim - 0.048);
      const s = 1 + (1 - waveAnim) * 3.1;
      waveRing.scale.set(s, s, 1);
      waveRing.material.opacity = waveAnim * 0.85;
    } else {
      waveRing.material.opacity = 0;
    }

    // Gravitational Singularity Hazards
    for (let i = 0; i < hazardPool.length; i++) {
      const hg = hazardPool[i];
      if (i < hazards.length) {
        const h = hazards[i];
        const pos = gridToWorld(h.x, h.z);
        const fade = Math.min(1, h.ttl / 2.2);
        hg.visible = true;
        hg.position.set(pos.x, 0.4 + 0.06 * Math.sin(timeSec * 4.8 + i), pos.z);
        hg.rotation.y = timeSec * 2.5 + i;
        hg.scale.setScalar(0.88 * fade);
      } else {
        hg.visible = false;
      }
    }
  }

  function updateHUD() {
    hudSpd.textContent = currentVel.toFixed(1);
    hudG.textContent = currentG.toFixed(2);
    hudOrb.textContent = cfg.halfLife < 500 ? `${Math.round(foodEnergy * 100)}%` : "∞";
  }

  // Lifecycle Controls
  function startGame() {
    cfg = MODES[selectedMode];
    running = true;
    paused = false;
    score = 0;
    currentG = 0;
    peakG = 0;
    kineticBurst = 0;
    stepAccum = 0;
    growPending = 0;
    grewLastStep = false;
    hazards = [];
    boluses = [];
    inputQueue = [];
    tiltX = 0;
    tiltZ = 0;
    velTiltX = 0;
    velTiltZ = 0;
    coriolisOffset.set(0, 0);
    coriolisTarget.set(0, 0);
    arenaGroup.rotation.set(0, 0, 0);

    const cx = Math.floor(COLS * 0.5);
    const cz = Math.floor(ROWS * 0.5) + 2;
    snake = [
      { x: cx, z: cz },
      { x: cx, z: cz + 1 },
      { x: cx, z: cz + 2 },
      { x: cx, z: cz + 3 }
    ];
    prevSnake = snake.map((p) => ({ x: p.x, z: p.z }));
    dir = DIRS.UP;
    currentVel = cfg.v0;

    scoreVal.textContent = "0";
    btnPause.textContent = "II";
    endSummary.classList.add("hidden");
    overlay.classList.remove("open");

    spawnFood();
    updateSnakeGeometry(0, performance.now() * 0.001);
    updateHUD();
    beep(420, 0.075, "square", 0.05, 720);
  }

  function endGame(won) {
    running = false;
    paused = false;
    menuTitle.textContent = won ? "YOU WIN" : "GAME OVER";
    endScore.textContent = String(score);
    endLen.textContent = String(snake.length);
    endG.textContent = peakG.toFixed(2);
    endSummary.classList.remove("hidden");
    btnPlay.textContent = "PLAY AGAIN";
    overlay.classList.add("open");
    beep(won ? 880 : 210, 0.3, "sawtooth", 0.07, won ? 1320 : 62);
  }

  function togglePause() {
    if (!running) return;
    paused = !paused;
    btnPause.textContent = paused ? "▶" : "II";
    if (paused) {
      menuTitle.textContent = "PAUSED";
      endSummary.classList.add("hidden");
      btnPlay.textContent = "RESUME";
      overlay.classList.add("open");
    } else {
      overlay.classList.remove("open");
    }
  }

  function queueDir(key) {
    if (!running || paused) return;
    const next = DIRS[key];
    if (!next) return;
    const ref = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : dir;
    if (next.x === ref.x && next.z === ref.z) return;
    if (next.x === -ref.x && next.z === -ref.z) return;
    if (inputQueue.length < 2) inputQueue.push(next);
  }

  // UI & Input Listeners
  diffBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      diffBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedMode = btn.dataset.mode;
    });
  });

  btnPlay.addEventListener("click", () => {
    if (running && paused) {
      togglePause();
    } else {
      startGame();
    }
  });

  btnPause.addEventListener("click", togglePause);
  btnRestart.addEventListener("click", startGame);

  window.addEventListener("keydown", (e) => {
    const keyMap = {
      ArrowUp: "UP",
      KeyW: "UP",
      ArrowDown: "DOWN",
      KeyS: "DOWN",
      ArrowLeft: "LEFT",
      KeyA: "LEFT",
      ArrowRight: "RIGHT",
      KeyD: "RIGHT"
    };
    if (keyMap[e.code]) {
      e.preventDefault();
      queueDir(keyMap[e.code]);
    } else if (e.code === "Space") {
      e.preventDefault();
      if (running) togglePause();
    } else if (e.code === "KeyR") {
      startGame();
    }
  });

  padBtns.forEach((btn) => {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      queueDir(btn.dataset.dir);
    });
  });

  // Mobile Swipe Detection
  let touchX = 0;
  let touchY = 0;
  canvas.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) {
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", (e) => {
    if (!running || paused || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchX;
    const dy = e.touches[0].clientY - touchY;
    if (Math.hypot(dx, dy) > 24) {
      if (Math.abs(dx) > Math.abs(dy)) {
        queueDir(dx > 0 ? "RIGHT" : "LEFT");
      } else {
        queueDir(dy > 0 ? "DOWN" : "UP");
      }
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    }
  }, { passive: true });

  // Auto-pause on background tab switch
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running && !paused) {
      togglePause();
    }
  });

  // Seed Attractive Idle Preview Snake on Initial Load
  (function initShowcase() {
    snake = [
      { x: 7, z: 5 },
      { x: 7, z: 6 },
      { x: 7, z: 7 },
      { x: 6, z: 7 },
      { x: 5, z: 7 },
      { x: 5, z: 8 },
      { x: 5, z: 9 },
      { x: 6, z: 9 },
      { x: 7, z: 9 }
    ];
    prevSnake = snake.map((p) => ({ x: p.x, z: p.z }));
    food = { x: 7, z: 3 };
    foodGroup.visible = true;
    updateSnakeGeometry(0, 0);
  })();

  // Main Animation Loop (Clamped dt for Rock-Solid Physics Stability)
  let lastTime = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) * 0.001, 0.05);
    lastTime = now;
    const tSec = now * 0.001;

    if (running && !paused) {
      currentVel = updateVelocity(dt);
      const stepTime = 1.0 / currentVel;

      updateOscillatorAndCamera(dt);
      updateYukawaRepulsion(dt);
      updateDecayAndHazards(dt);

      stepAccum += dt;
      while (stepAccum >= stepTime && running) {
        stepAccum -= stepTime;
        stepGrid();
      }

      const alpha = Math.min(1, stepAccum / stepTime);
      updateSnakeGeometry(alpha, tSec);
      updateWorldProps(tSec);
      updateHUD();
    } else {
      if (!running) {
        arenaGroup.rotation.x = Math.sin(tSec * 0.55) * 0.045;
        arenaGroup.rotation.z = Math.cos(tSec * 0.45) * 0.045;
      }
      updateSnakeGeometry(0, tSec);
      updateWorldProps(tSec);
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(loop);
})();