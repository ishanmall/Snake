(() => {
  const COLS = 14;
  const ROWS = 16;
  const CELL = 1.0;
  const MAX_CELLS = COLS * ROWS;

  const MODES = {
    standard: {
      v0: 5.2,
      vMax: 12.0,
      alpha: 0.022,
      burstV: 1.6,
      burstDecay: 2.2,
      torqueScale: 0.042,
      dampingZeta: 0.34,
      omega0: 7.5,
      repulsionK: 1.9,
      repulsionRadius: 2.8,
      dodgeCooldown: 3.4,
      baseHalfLife: 10.5,
      minHalfLife: 4.5,
      maxHazards: 4
    },
    extreme: {
      v0: 6.4,
      vMax: 15.2,
      alpha: 0.028,
      burstV: 2.6,
      burstDecay: 1.7,
      torqueScale: 0.064,
      dampingZeta: 0.24,
      omega0: 8.4,
      repulsionK: 3.2,
      repulsionRadius: 3.3,
      dodgeCooldown: 2.2,
      baseHalfLife: 8.2,
      minHalfLife: 3.2,
      maxHazards: 7
    }
  };

  const DIRS = {
    UP: { x: 0, z: -1 },
    DOWN: { x: 0, z: 1 },
    LEFT: { x: -1, z: 0 },
    RIGHT: { x: 1, z: 0 }
  };

  // DOM References
  const canvas = document.getElementById("scene");
  const scoreEl = document.getElementById("score-value");
  const bestEl = document.getElementById("best-value");
  const velEl = document.getElementById("stat-vel");
  const gEl = document.getElementById("stat-g");
  const decayEl = document.getElementById("stat-decay");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlaySub = document.getElementById("overlay-sub");
  const finalStats = document.getElementById("final-stats");
  const finalScoreEl = document.getElementById("final-score");
  const finalLenEl = document.getElementById("final-len");
  const finalGEl = document.getElementById("final-g");
  const btnStart = document.getElementById("btn-start");
  const btnPause = document.getElementById("btn-pause");
  const btnRestartTop = document.getElementById("btn-restart-top");
  const modeBtns = document.querySelectorAll(".mode-btn");
  const dpadBtns = document.querySelectorAll(".dpad-btn");

  // Audio Synthesizer (Zero External Assets)
  let audioCtx = null;
  function playTone(freq, duration, type = "square", volume = 0.07, slideTo = null) {
    try {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
      }
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  // Procedural Nokia Xenzia Red-Orange Braided Scale Texture
  function createScaleTexture() {
    const texCanvas = document.createElement("canvas");
    texCanvas.width = 256;
    texCanvas.height = 256;
    const ctx = texCanvas.getContext("2d");

    ctx.fillStyle = "#1b0502";
    ctx.fillRect(0, 0, 256, 256);

    const step = 32;
    for (let y = -step; y <= 256 + step; y += step / 2) {
      for (let x = -step; x <= 256 + step; x += step) {
        const offsetX = (Math.round(y / (step / 2)) % 2) * (step / 2);
        const cx = x + offsetX;
        const cy = y;

        ctx.beginPath();
        ctx.moveTo(cx, cy - step * 0.56);
        ctx.lineTo(cx + step * 0.48, cy);
        ctx.lineTo(cx, cy + step * 0.56);
        ctx.lineTo(cx - step * 0.48, cy);
        ctx.closePath();

        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, step * 0.55);
        grad.addColorStop(0, "#ffb066");
        grad.addColorStop(0.45, "#ff511e");
        grad.addColorStop(0.85, "#a31808");
        grad.addColorStop(1, "#2a0402");
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.lineWidth = 2;
        ctx.strokeStyle = "#3a0703";
        ctx.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(texCanvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1.5, 1.5);
    return texture;
  }

  // Three.js Scene Setup
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x020204, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffdfcc, 1.05);
  keyLight.position.set(8, 22, 10);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x2d8cff, 0.45);
  rimLight.position.set(-10, 14, -12);
  scene.add(rimLight);

  // Arena Group (Subject to Damped Harmonic Oscillator Tilt)
  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  // Pure Black Nokia Floor
  const floorGeo = new THREE.BoxGeometry(COLS * CELL, 0.4, ROWS * CELL);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x050609,
    roughness: 0.72,
    metalness: 0.15
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.22;
  arenaGroup.add(floorMesh);

  // Subtle Grid Lines
  const gridPoints = [];
  const halfW = (COLS * CELL) / 2;
  const halfH = (ROWS * CELL) / 2;
  for (let i = 0; i <= COLS; i++) {
    const x = -halfW + i * CELL;
    gridPoints.push(new THREE.Vector3(x, 0.004, -halfH), new THREE.Vector3(x, 0.004, halfH));
  }
  for (let j = 0; j <= ROWS; j++) {
    const z = -halfH + j * CELL;
    gridPoints.push(new THREE.Vector3(-halfW, 0.004, z), new THREE.Vector3(halfW, 0.004, z));
  }
  const gridGeo = new THREE.BufferGeometry().setFromPoints(gridPoints);
  const gridMat = new THREE.LineBasicMaterial({ color: 0x161b26, transparent: true, opacity: 0.65 });
  arenaGroup.add(new THREE.LineSegments(gridGeo, gridMat));

  // Nokia Bezel Frame Walls
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1b2130,
    emissive: 0x090d16,
    roughness: 0.4,
    metalness: 0.65
  });
  const wallH = 0.55;
  const wallT = 0.28;
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(COLS * CELL + wallT * 2, wallH, wallT), wallMat);
  topWall.position.set(0, wallH / 2 - 0.05, -halfH - wallT / 2);
  const bottomWall = topWall.clone();
  bottomWall.position.z = halfH + wallT / 2;

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, ROWS * CELL), wallMat);
  leftWall.position.set(-halfW - wallT / 2, wallH / 2 - 0.05, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = halfW + wallT / 2;

  arenaGroup.add(topWall, bottomWall, leftWall, rightWall);

  // Glowing Edge Accent Strip
  const borderEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(COLS * CELL + 0.06, 0.08, ROWS * CELL + 0.06));
  const borderLine = new THREE.LineSegments(
    borderEdges,
    new THREE.LineBasicMaterial({ color: 0xff4c1e, transparent: true, opacity: 0.65 })
  );
  borderLine.position.y = 0.04;
  arenaGroup.add(borderLine);

  // Shared Geometries & Materials (Pooled for Zero GC Stutter)
  const scaleTexture = createScaleTexture();
  const bodyGeo = new THREE.SphereGeometry(0.46, 16, 12);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: scaleTexture,
    emissive: 0x4a1004,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.2
  });

  const headGeo = new THREE.BoxGeometry(0.84, 0.64, 0.92);
  const headMat = new THREE.MeshStandardMaterial({
    map: scaleTexture,
    emissive: 0x6e1806,
    emissiveIntensity: 0.72,
    roughness: 0.28,
    metalness: 0.25
  });

  const eyeGeo = new THREE.SphereGeometry(0.11, 10, 10);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });

  // Snake Head Mesh with Eyes
  const headGroup = new THREE.Group();
  const headCore = new THREE.Mesh(headGeo, headMat);
  headGroup.add(headCore);

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.24, 0.16, -0.34);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.24;

  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  leftPupil.position.set(-0.24, 0.17, -0.43);
  const rightPupil = leftPupil.clone();
  rightPupil.position.x = 0.24;

  headGroup.add(leftEye, rightEye, leftPupil, rightPupil);
  headGroup.visible = false;
  arenaGroup.add(headGroup);

  // Pre-allocated Body Pool
  const bodyPool = [];
  for (let i = 0; i < MAX_CELLS; i++) {
    const seg = new THREE.Mesh(bodyGeo, bodyMat);
    seg.scale.set(0.96, 0.74, 1.06);
    seg.visible = false;
    arenaGroup.add(seg);
    bodyPool.push(seg);
  }

  // Electric Blue Food Orb (Matches Nokia Blue Dot)
  const foodGroup = new THREE.Group();
  const foodOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.39, 20, 20),
    new THREE.MeshStandardMaterial({
      color: 0x1ca4ff,
      emissive: 0x0d7eff,
      emissiveIntensity: 1.1,
      roughness: 0.15,
      metalness: 0.1
    })
  );
  const foodRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.56, 24),
    new THREE.MeshBasicMaterial({ color: 0x35b8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
  );
  foodRing.rotation.x = -Math.PI / 2;
  foodRing.position.y = -0.32;

  const foodLight = new THREE.PointLight(0x1da1ff, 1.6, 5.5);
  foodLight.position.y = 0.6;

  foodGroup.add(foodOrb, foodRing, foodLight);
  foodGroup.visible = false;
  arenaGroup.add(foodGroup);

  // Repulsion Pulse Ring
  const pulseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.55, 28),
    new THREE.MeshBasicMaterial({ color: 0x52ccff, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = 0.06;
  arenaGroup.add(pulseRing);
  let pulseAnim = 0;

  // Singularity Entropy Hazards Pool
  const hazardGeo = new THREE.OctahedronGeometry(0.4, 0);
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0x7b1fa2,
    emissive: 0xc2185b,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.6
  });
  const hazardPool = [];
  for (let i = 0; i < 10; i++) {
    const h = new THREE.Mesh(hazardGeo, hazardMat);
    h.visible = false;
    arenaGroup.add(h);
    hazardPool.push(h);
  }

  // Coordinate Helpers
  function gridToWorld(gx, gz) {
    return {
      x: (gx - (COLS - 1) / 2) * CELL,
      z: (gz - (ROWS - 1) / 2) * CELL
    };
  }

  // Game & Physics State
  let selectedMode = "extreme";
  let cfg = MODES[selectedMode];
  let running = false;
  let paused = false;
  let score = 0;
  let bestScore = Number(localStorage.getItem("nokia_snake3d_best") || 0);
  bestEl.textContent = `BEST ${bestScore}`;

  let snake = [];
  let prevSnake = [];
  let dir = DIRS.UP;
  let inputQueue = [];
  let growPending = 0;

  let food = { x: 7, z: 4 };
  let foodAge = 0;
  let foodEnergy = 1.0;
  let repulsionCharge = 0;
  let dodgeCooldown = 0;

  let hazards = [];

  // Kinematics & Oscillator Variables
  let stepAccumulator = 0;
  let currentVelocity = cfg.v0;
  let kineticBurst = 0;
  let peakG = 0;
  let currentG = 0;

  // Damped Harmonic Oscillator (Board Pitch X & Roll Z)
  let tiltX = 0;
  let tiltZ = 0;
  let velTiltX = 0;
  let velTiltZ = 0;

  // Camera Responsive Framing via Exact FOV Trigonometry
  function fitCamera() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;

    const isMobile = w <= 768 || window.matchMedia("(hover: none)").matches;
    const boardSpanW = COLS * CELL + 2.6;
    const boardSpanH = ROWS * CELL + (isMobile ? 4.8 : 2.8);

    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    const distV = boardSpanH / (2 * Math.tan(vFovRad / 2));
    const distH = boardSpanW / (2 * Math.tan(vFovRad / 2) * camera.aspect);
    const dist = Math.max(distV, distH) * 1.08;

    const pitchAngle = THREE.MathUtils.degToRad(26);
    camera.position.set(0, Math.cos(pitchAngle) * dist, Math.sin(pitchAngle) * dist + (isMobile ? 1.4 : 0.4));
    camera.lookAt(0, 0, isMobile ? 1.15 : 0.25);
    camera.updateProjectionMatrix();
  }

  window.addEventListener("resize", fitCamera);
  fitCamera();

  // Cell Occupancy Check
  function isCellOccupied(gx, gz, ignoreTail = false) {
    const limit = ignoreTail ? snake.length - 1 : snake.length;
    for (let i = 0; i < limit; i++) {
      if (snake[i].x === gx && snake[i].z === gz) return true;
    }
    for (let i = 0; i < hazards.length; i++) {
      if (hazards[i].x === gx && hazards[i].z === gz) return true;
    }
    return false;
  }

  function spawnFood() {
    const freeCells = [];
    for (let x = 0; x < COLS; x++) {
      for (let z = 0; z < ROWS; z++) {
        if (!isCellOccupied(x, z, false)) {
          freeCells.push({ x, z });
        }
      }
    }
    if (freeCells.length === 0) {
      endGame(true);
      return;
    }
    const chosen = freeCells[Math.floor(Math.random() * freeCells.length)];
    food = { x: chosen.x, z: chosen.z };
    foodAge = 0;
    foodEnergy = 1.0;
    repulsionCharge = 0;
    foodGroup.visible = true;
  }

  function spawnHazardAt(gx, gz) {
    if (hazards.length >= cfg.maxHazards) {
      hazards.shift();
    }
    // Never spawn immediately adjacent to the snake head
    const head = snake[0];
    if (Math.abs(head.x - gx) + Math.abs(head.z - gz) <= 2) return;
    hazards.push({ x: gx, z: gz, ttl: 15.0 });
    playTone(150, 0.16, "sawtooth", 0.06, 90);
  }

  // Formula 1: Exponential-Logistic Velocity + Decaying Kinetic Burst
  function computeVelocity(dt) {
    if (kineticBurst > 0) {
      kineticBurst *= Math.exp(-cfg.burstDecay * dt);
      if (kineticBurst < 0.01) kineticBurst = 0;
    }
    const baseV = cfg.v0 + (cfg.vMax - cfg.v0) * (1 - Math.exp(-cfg.alpha * Math.max(0, snake.length - 4)));
    return baseV + kineticBurst;
  }

  // Formula 2: Damped Harmonic Oscillator Update for Board Tilt
  function updateBoardOscillator(dt) {
    const c = 2 * cfg.dampingZeta * cfg.omega0;
    const k = cfg.omega0 * cfg.omega0;

    const accX = -c * velTiltX - k * tiltX;
    const accZ = -c * velTiltZ - k * tiltZ;

    velTiltX += accX * dt;
    velTiltZ += accZ * dt;
    tiltX = THREE.MathUtils.clamp(tiltX + velTiltX * dt, -0.34, 0.34);
    tiltZ = THREE.MathUtils.clamp(tiltZ + velTiltZ * dt, -0.34, 0.34);

    arenaGroup.rotation.x = tiltX;
    arenaGroup.rotation.z = tiltZ;

    currentG *= Math.exp(-4.5 * dt);
  }

  function injectTurnTorque(oldDir, newDir) {
    // Centripetal Force Proxy: F_c = m * v^2 / r
    const gForce = (currentVelocity * currentVelocity) / 28.0;
    currentG = gForce;
    if (gForce > peakG) peakG = gForce;

    // Torque pushes arena opposite to lateral acceleration vector
    const dVx = newDir.x - oldDir.x;
    const dVz = newDir.z - oldDir.z;
    velTiltZ -= dVx * gForce * cfg.torqueScale * 3.8;
    velTiltX += dVz * gForce * cfg.torqueScale * 3.8;
  }

  // Formula 3: Inverse-Square Repulsive Field (Food Evasion along Gradient U = k / r)
  function updateRepulsiveField(dt) {
    if (dodgeCooldown > 0) {
      dodgeCooldown -= dt;
      return;
    }
    const head = snake[0];
    const dx = food.x - head.x;
    const dz = food.z - head.z;
    const r = Math.hypot(dx, dz);

    if (r <= cfg.repulsionRadius && r > 0.5) {
      const force = cfg.repulsionK / (r * r + 0.35);
      repulsionCharge += force * dt;
    } else {
      repulsionCharge = Math.max(0, repulsionCharge - 1.6 * dt);
    }

    if (repulsionCharge >= 1.0) {
      const candidates = [
        { x: food.x + 1, z: food.z },
        { x: food.x - 1, z: food.z },
        { x: food.x, z: food.z + 1 },
        { x: food.x, z: food.z - 1 }
      ].filter((c) => c.x >= 0 && c.x < COLS && c.z >= 0 && c.z < ROWS && !isCellOccupied(c.x, c.z, false));

      if (candidates.length > 0) {
        let bestCell = candidates[0];
        let bestDist = -1;
        for (const c of candidates) {
          const dist = Math.hypot(c.x - head.x, c.z - head.z);
          if (dist > bestDist) {
            bestDist = dist;
            bestCell = c;
          }
        }
        const prevPos = gridToWorld(food.x, food.z);
        pulseRing.position.set(prevPos.x, 0.08, prevPos.z);
        pulseAnim = 1.0;

        food = bestCell;
        repulsionCharge = 0;
        dodgeCooldown = cfg.dodgeCooldown;
        playTone(540, 0.09, "sine", 0.06, 860);
      } else {
        repulsionCharge = 0;
        dodgeCooldown = 1.0;
      }
    }
  }

  // Formula 4: Radioactive Decay Law N(t) = N0 * e^(-lambda * t)
  function updateFoodDecay(dt) {
    foodAge += dt;
    const halfLife = Math.max(cfg.minHalfLife, cfg.baseHalfLife - snake.length * 0.045);
    const lambda = Math.LN2 / halfLife;
    foodEnergy = Math.exp(-lambda * foodAge);

    if (foodEnergy <= 0.12) {
      const collapsed = { x: food.x, z: food.z };
      spawnHazardAt(collapsed.x, collapsed.z);
      spawnFood();
    }
  }

  function updateHazards(dt) {
    for (let i = hazards.length - 1; i >= 0; i--) {
      hazards[i].ttl -= dt;
      if (hazards[i].ttl <= 0) {
        hazards.splice(i, 1);
      }
    }
  }

  // Grid Step Execution
  function stepGrid() {
    prevSnake = snake.map((s) => ({ x: s.x, z: s.z }));

    if (inputQueue.length > 0) {
      const nextDir = inputQueue.shift();
      if (nextDir.x !== -dir.x || nextDir.z !== -dir.z) {
        if (nextDir.x !== dir.x || nextDir.z !== dir.z) {
          injectTurnTorque(dir, nextDir);
          playTone(210, 0.03, "triangle", 0.035);
        }
        dir = nextDir;
      }
    }

    const head = snake[0];
    const nx = head.x + dir.x;
    const nz = head.z + dir.z;

    // Wall Collision
    if (nx < 0 || nx >= COLS || nz < 0 || nz >= ROWS) {
      endGame(false);
      return;
    }

    const willEat = nx === food.x && nz === food.z;
    const ignoreTail = !willEat && growPending === 0;

    // Self & Hazard Collision
    if (isCellOccupied(nx, nz, ignoreTail)) {
      endGame(false);
      return;
    }

    snake.unshift({ x: nx, z: nz });

    if (willEat) {
      growPending += 1;
      kineticBurst = Math.min(cfg.burstV * 1.4, kineticBurst + cfg.burstV);

      // Nokia-style high 4-digit scaling using velocity & remaining decay energy
      const speedMult = currentVelocity / cfg.v0;
      const gained = Math.max(12, Math.round(28 * speedMult * (0.45 + foodEnergy)));
      score += gained;
      scoreEl.textContent = String(score);

      if (score > bestScore) {
        bestScore = score;
        localStorage.setItem("nokia_snake3d_best", String(bestScore));
        bestEl.textContent = `BEST ${bestScore}`;
      }

      playTone(620, 0.07, "square", 0.06, 980);
      spawnFood();
    }

    if (growPending > 0) {
      growPending--;
    } else {
      snake.pop();
    }

    if (snake.length >= MAX_CELLS) {
      endGame(true);
    }
  }

  // Formula 5: Sub-Tick Smooth Kinematics + Traveling Sine Wave Undulation
  function syncMeshes(alpha, timeSec) {
    if (snake.length === 0) return;

    const headPrev = prevSnake[0] || snake[0];
    const headCurr = snake[0];
    const hx = THREE.MathUtils.lerp(headPrev.x, headCurr.x, alpha);
    const hz = THREE.MathUtils.lerp(headPrev.z, headCurr.z, alpha);
    const hw = gridToWorld(hx, hz);

    headGroup.visible = true;
    headGroup.position.set(hw.x, 0.36 + 0.04 * Math.sin(timeSec * 9.0), hw.z);
    headGroup.rotation.y = Math.atan2(-dir.x, -dir.z);

    for (let i = 0; i < MAX_CELLS; i++) {
      const mesh = bodyPool[i];
      if (i < snake.length - 1) {
        const segIndex = i + 1;
        const curr = snake[segIndex];
        const prev = prevSnake[Math.min(segIndex, prevSnake.length - 1)] || curr;

        const ix = THREE.MathUtils.lerp(prev.x, curr.x, alpha);
        const iz = THREE.MathUtils.lerp(prev.z, curr.z, alpha);
        const pos = gridToWorld(ix, iz);

        // Traveling Wave Spine: y(i, t) = A * sin(k * i - omega * t)
        const waveY = 0.34 + 0.065 * Math.sin(segIndex * 0.72 - timeSec * (currentVelocity * 1.45));
        const taper = segIndex === snake.length - 1 ? 0.78 : 1.0 - Math.min(0.14, (segIndex / snake.length) * 0.14);

        mesh.visible = true;
        mesh.position.set(pos.x, waveY, pos.z);
        mesh.scale.set(0.95 * taper, 0.72 * taper, 1.06 * taper);

        const ahead = snake[segIndex - 1];
        const dx = ahead.x - curr.x;
        const dz = ahead.z - curr.z;
        if (dx !== 0 || dz !== 0) {
          mesh.rotation.y = Math.atan2(dx, dz);
        }
      } else {
        mesh.visible = false;
      }
    }

    // Food Orb Decay Visuals
    const fw = gridToWorld(food.x, food.z);
    const pulseFreq = 5 + (1 - foodEnergy) * 16;
    const orbScale = (0.58 + 0.48 * foodEnergy) * (1 + 0.08 * Math.sin(timeSec * pulseFreq));
    foodGroup.position.set(fw.x, 0.42 + 0.08 * Math.sin(timeSec * 4.5), fw.z);
    foodOrb.scale.setScalar(orbScale);
    foodRing.scale.setScalar(0.85 + 0.35 * repulsionCharge);
    foodRing.material.opacity = 0.35 + 0.65 * repulsionCharge;

    // Repulsion Shockwave Ring
    if (pulseAnim > 0) {
      pulseAnim = Math.max(0, pulseAnim - 0.045);
      const s = 1 + (1 - pulseAnim) * 3.0;
      pulseRing.scale.set(s, s, 1);
      pulseRing.material.opacity = pulseAnim * 0.85;
    } else {
      pulseRing.material.opacity = 0;
    }

    // Hazards Visuals
    for (let i = 0; i < hazardPool.length; i++) {
      const hm = hazardPool[i];
      if (i < hazards.length) {
        const h = hazards[i];
        const pos = gridToWorld(h.x, h.z);
        const fade = Math.min(1, h.ttl / 2.0);
        hm.visible = true;
        hm.position.set(pos.x, 0.42 + 0.07 * Math.sin(timeSec * 5 + i), pos.z);
        hm.rotation.y = timeSec * 2.4 + i;
        hm.rotation.x = timeSec * 1.7;
        hm.scale.setScalar(0.85 * fade);
      } else {
        hm.visible = false;
      }
    }
  }

  function updateHUD() {
    velEl.textContent = currentVelocity.toFixed(1);
    gEl.textContent = currentG.toFixed(2);
    decayEl.textContent = `${Math.round(foodEnergy * 100)}%`;
  }

  function startGame() {
    cfg = MODES[selectedMode];
    running = true;
    paused = false;
    score = 0;
    peakG = 0;
    currentG = 0;
    kineticBurst = 0;
    stepAccumulator = 0;
    growPending = 0;
    hazards = [];
    inputQueue = [];
    tiltX = 0;
    tiltZ = 0;
    velTiltX = 0;
    velTiltZ = 0;
    arenaGroup.rotation.set(0, 0, 0);

    const cx = Math.floor(COLS / 2);
    const cz = Math.floor(ROWS / 2) + 2;
    snake = [
      { x: cx, z: cz },
      { x: cx, z: cz + 1 },
      { x: cx, z: cz + 2 },
      { x: cx, z: cz + 3 }
    ];
    prevSnake = snake.map((s) => ({ x: s.x, z: s.z }));
    dir = DIRS.UP;
    currentVelocity = cfg.v0;

    scoreEl.textContent = "0";
    btnPause.textContent = "II";
    overlay.classList.remove("visible");
    finalStats.classList.add("hidden");

    spawnFood();
    playTone(380, 0.08, "square", 0.06, 680);
  }

  function endGame(won) {
    running = false;
    paused = false;
    overlayTitle.textContent = won ? "GRID CONQUERED" : "GAME OVER";
    overlaySub.textContent = won
      ? "Every cell filled — Nokia Legend!"
      : "Kinetic crash — tighten your trajectory";
    finalScoreEl.textContent = String(score);
    finalLenEl.textContent = String(snake.length);
    finalGEl.textContent = peakG.toFixed(2);
    finalStats.classList.remove("hidden");
    btnStart.textContent = "PLAY AGAIN";
    overlay.classList.add("visible");

    playTone(won ? 880 : 220, 0.32, "sawtooth", 0.08, won ? 1320 : 65);
  }

  function togglePause() {
    if (!running) return;
    paused = !paused;
    btnPause.textContent = paused ? "▶" : "II";
    if (paused) {
      overlayTitle.textContent = "PAUSED";
      overlaySub.textContent = "Physics simulation suspended";
      finalStats.classList.add("hidden");
      btnStart.textContent = "RESUME";
      overlay.classList.add("visible");
    } else {
      overlay.classList.remove("visible");
    }
  }

  function queueDirection(dirKey) {
    if (!running || paused) return;
    const nextDir = DIRS[dirKey];
    if (!nextDir) return;
    const lastPlanned = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : dir;
    if (nextDir.x === lastPlanned.x && nextDir.z === lastPlanned.z) return;
    if (nextDir.x === -lastPlanned.x && nextDir.z === -lastPlanned.z) return;
    if (inputQueue.length < 2) {
      inputQueue.push(nextDir);
    }
  }

  // Event Listeners
  btnStart.addEventListener("click", () => {
    if (running && paused) {
      togglePause();
    } else {
      startGame();
    }
  });

  btnPause.addEventListener("click", togglePause);
  btnRestartTop.addEventListener("click", startGame);

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedMode = btn.dataset.mode;
    });
  });

  window.addEventListener("keydown", (e) => {
    const map = {
      ArrowUp: "UP",
      KeyW: "UP",
      ArrowDown: "DOWN",
      KeyS: "DOWN",
      ArrowLeft: "LEFT",
      KeyA: "LEFT",
      ArrowRight: "RIGHT",
      KeyD: "RIGHT"
    };
    if (map[e.code]) {
      e.preventDefault();
      queueDirection(map[e.code]);
    } else if (e.code === "Space") {
      e.preventDefault();
      if (running) togglePause();
    } else if (e.code === "KeyR") {
      startGame();
    }
  });

  dpadBtns.forEach((btn) => {
    const handler = (e) => {
      e.preventDefault();
      queueDirection(btn.dataset.dir);
    };
    btn.addEventListener("pointerdown", handler);
  });

  // Mobile Swipe Gestures
  let touchStartX = 0;
  let touchStartY = 0;
  canvas.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", (e) => {
    if (!running || paused || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    if (Math.hypot(dx, dy) > 26) {
      if (Math.abs(dx) > Math.abs(dy)) {
        queueDirection(dx > 0 ? "RIGHT" : "LEFT");
      } else {
        queueDirection(dy > 0 ? "DOWN" : "UP");
      }
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  // Main Animation Loop (Clamped dt Prevents Tab-Switch Instability)
  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const timeSec = now * 0.001;

    if (running && !paused) {
      currentVelocity = computeVelocity(dt);
      const stepInterval = 1.0 / currentVelocity;

      updateBoardOscillator(dt);
      updateRepulsiveField(dt);
      updateFoodDecay(dt);
      updateHazards(dt);

      stepAccumulator += dt;
      while (stepAccumulator >= stepInterval && running) {
        stepAccumulator -= stepInterval;
        stepGrid();
      }

      const alpha = Math.min(1, stepAccumulator / stepInterval);
      syncMeshes(alpha, timeSec);
      updateHUD();
    } else {
      // Gentle idle showcase rotation on title screen
      if (!running) {
        arenaGroup.rotation.x = Math.sin(timeSec * 0.6) * 0.05;
        arenaGroup.rotation.z = Math.cos(timeSec * 0.5) * 0.05;
      }
      syncMeshes(1, timeSec);
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();