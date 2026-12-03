import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { OVERVIEW_CAMERA } from '../data/telemetry.js';

const THEMES = {
  night: {
    bg: 0x050b18,
    fog: 0x061022,
    fogDensity: 0.0068,
    hemiSky: 0x3b82f6,
    hemiGround: 0x091324,
    hemiInt: 0.9,
    sunColor: 0x8cc8ff,
    sunInt: 1.55,
    sunPos: [45, 58, 35],
    rimColor: 0x00f0ff,
    rimInt: 1.0,
    groundColor: 0x0a1528,
    emissiveBoost: 1.0
  },
  dusk: {
    bg: 0x161228,
    fog: 0x221933,
    fogDensity: 0.006,
    hemiSky: 0xff9e68,
    hemiGround: 0x1d2540,
    hemiInt: 1.05,
    sunColor: 0xffa05c,
    sunInt: 2.1,
    sunPos: [-55, 28, 38],
    rimColor: 0x38bdf8,
    rimInt: 0.75,
    groundColor: 0x141b2e,
    emissiveBoost: 0.85
  },
  day: {
    bg: 0x9ec5e8,
    fog: 0xb7d5ef,
    fogDensity: 0.0042,
    hemiSky: 0xe6f4ff,
    hemiGround: 0x4b627a,
    hemiInt: 1.35,
    sunColor: 0xfff8eb,
    sunInt: 2.35,
    sunPos: [50, 75, 42],
    rimColor: 0x60a5fa,
    rimInt: 0.4,
    groundColor: 0x223349,
    emissiveBoost: 0.45
  }
};

export class DigitalTwinScene {
  constructor(container, assets, callbacks = {}) {
    this.container = container;
    this.assets = assets;
    this.callbacks = callbacks;

    this.interactables = [];
    this.assetGroups = {};
    this.originalMaterials = new Map();
    this.xrayMaterials = new Map();

    // Animated entities
    this.turbines = [];
    this.agvs = [];
    this.energyPulses = [];
    this.steamParticles = null;
    this.steamPositions = null;
    this.radarRing = null;
    this.hqHoloRing = null;
    this.selectionRing = null;
    this.bessLedBars = [];
    this.c2CoreMesh = null;
    this.b1Beacon = null;

    // Layer states
    this.layers = {
      labels: true,
      flow: true,
      heatmap: false,
      xray: false,
      patrol: false
    };

    // Twin controls synced from UI
    this.controlState = {
      ai_eco: true,
      radar_boost: false,
      line_overdrive: false,
      agv_boost: false,
      bess_charge: false,
      cooling_boost: false,
      turbine_boost: false
    };

    this.selectedAssetId = null;
    this.hoveredAssetId = null;
    this.currentTheme = 'night';

    // Camera transition state
    this.cameraAnim = null;
    this.patrolIndex = 0;
    this.patrolTimer = 0;
    this.patrolKeys = ['overview', 'A1', 'B1', 'B2', 'C1', 'C2', 'D1'];

    // FPS tracking
    this.fpsFrames = 0;
    this.fpsLastTime = performance.now();

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._initEnvironment();
    this._buildFacilities();
    this._buildRoadsAndAGVs();
    this._buildEnergyFlows();
    this._buildSelectionHighlight();
    this._bindEvents();
  }

  _initRenderer() {
    const isMobile = /iPhone|iPad|Android/i.test(navigator.userAgent);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1 : 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    const theme = THEMES.night;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(theme.bg);
    this.scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity);

    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 420);
    this.camera.position.set(...OVERVIEW_CAMERA.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...OVERVIEW_CAMERA.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minDistance = 14;
    this.controls.maxDistance = 130;
    this.controls.update();

    // Pause camera animation or patrol when user interacts manually
    this.controls.addEventListener('start', () => {
      this.cameraAnim = null;
      if (this.layers.patrol) {
        this.layers.patrol = false;
        this.callbacks.onPatrolStopped?.();
      }
    });
  }

  _initLights() {
    const theme = THEMES.night;
    this.hemiLight = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiInt);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(theme.sunColor, theme.sunInt);
    this.sunLight.position.set(...theme.sunPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 190;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(theme.rimColor, theme.rimInt);
    this.rimLight.position.set(-45, 25, -40);
    this.scene.add(this.rimLight);
  }

  _createGridTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#091426';
    ctx.fillRect(0, 0, 512, 512);

    // Fine grid
    ctx.strokeStyle = 'rgba(0, 220, 255, 0.075)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Major grid
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 512, 512);

    // Corner crosshairs
    ctx.fillStyle = 'rgba(0, 240, 255, 0.45)';
    ctx.fillRect(0, 0, 6, 6);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.anisotropy = 8;
    return tex;
  }

  _createWindowTexture(accentColor = '#00f0ff', rows = 14, cols = 8) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0c1b30';
    ctx.fillRect(0, 0, 256, 512);

    const padX = 12;
    const padY = 12;
    const cellW = (256 - padX * 2) / cols;
    const cellH = (512 - padY * 2) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = Math.random() > 0.22;
        if (lit) {
          const isAccent = Math.random() > 0.72;
          ctx.fillStyle = isAccent ? accentColor : 'rgba(155, 225, 255, 0.65)';
        } else {
          ctx.fillStyle = 'rgba(20, 42, 72, 0.55)';
        }
        ctx.fillRect(
          padX + c * cellW + 3,
          padY + r * cellH + 4,
          cellW - 6,
          cellH - 8
        );
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createHeatmapTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    // Map world [-55..55] to [0..512]
    const toPx = (v) => ((v + 55) / 110) * 512;
    const hotspots = [
      { x: 0, z: -2, r: 95, color: 'rgba(0, 240, 255, 0.65)', mid: 'rgba(16, 245, 160, 0.35)' },   // A1
      { x: -22, z: -10, r: 105, color: 'rgba(255, 140, 0, 0.75)', mid: 'rgba(255, 210, 40, 0.35)' }, // B1
      { x: -21, z: 14, r: 75, color: 'rgba(0, 200, 255, 0.55)', mid: 'rgba(0, 120, 255, 0.2)' },    // B2
      { x: 22, z: 12, r: 85, color: 'rgba(16, 245, 160, 0.72)', mid: 'rgba(0, 200, 160, 0.28)' },   // C1
      { x: 21, z: -14, r: 112, color: 'rgba(255, 55, 70, 0.85)', mid: 'rgba(255, 160, 20, 0.45)' }, // C2 hot!
      { x: 0, z: -29, r: 95, color: 'rgba(16, 245, 160, 0.65)', mid: 'rgba(0, 220, 255, 0.25)' }    // D1
    ];

    hotspots.forEach((h) => {
      const px = toPx(h.x);
      const py = toPx(h.z);
      const grad = ctx.createRadialGradient(px, py, 6, px, py, h.r);
      grad.addColorStop(0, h.color);
      grad.addColorStop(0.5, h.mid);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, h.r, 0, Math.PI * 2);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _initEnvironment() {
    // Ground Base Plane
    const gridTex = this._createGridTexture();
    const groundGeo = new THREE.PlaneGeometry(180, 180);
    this.groundMat = new THREE.MeshStandardMaterial({
      color: THEMES.night.groundColor,
      map: gridTex,
      roughness: 0.78,
      metalness: 0.22
    });
    const ground = new THREE.Mesh(groundGeo, this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Park Raised Platform Island
    const islandGeo = new THREE.BoxGeometry(92, 0.6, 86);
    const islandMat = new THREE.MeshStandardMaterial({
      color: 0x0e1c34,
      roughness: 0.65,
      metalness: 0.35
    });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.set(0, -0.28, -4);
    island.receiveShadow = true;
    this.scene.add(island);

    // Glowing Perimeter Trim
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(92.4, 0.7, 86.4));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.42
    });
    const borderLines = new THREE.LineSegments(edges, lineMat);
    borderLines.position.set(0, -0.25, -4);
    this.scene.add(borderLines);

    // Heatmap Overlay Plane (hidden by default)
    const heatGeo = new THREE.PlaneGeometry(110, 110);
    const heatMat = new THREE.MeshBasicMaterial({
      map: this._createHeatmapTexture(),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.heatmapMesh = new THREE.Mesh(heatGeo, heatMat);
    this.heatmapMesh.rotation.x = -Math.PI / 2;
    this.heatmapMesh.position.y = 0.22;
    this.heatmapMesh.visible = false;
    this.scene.add(this.heatmapMesh);

    // Expanding Cyber Radar Ring
    const radarGeo = new THREE.RingGeometry(0.8, 1.35, 64);
    const radarMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.radarRing = new THREE.Mesh(radarGeo, radarMat);
    this.radarRing.rotation.x = -Math.PI / 2;
    this.radarRing.position.set(0, 0.14, -2);
    this.scene.add(this.radarRing);

    // Stylized Ambient Trees (InstancedMesh for high performance)
    this._buildInstancedTrees();

    // Subtle Starfield / Atmospheric Data Dust
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 180;
      starPos[i * 3 + 1] = 16 + Math.random() * 55;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x6ce8ff,
      size: 0.45,
      transparent: true,
      opacity: 0.45
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.scene.add(this.stars);
  }

  _buildInstancedTrees() {
    const positions = [
      [-40, -34], [-35, -38], [-28, -39], [36, -36], [40, -28], [41, -18],
      [-41, 2], [-41, 10], [-40, 26], [-32, 32], [38, 28], [41, 20],
      [-10, 29], [8, 29], [16, 30], [-14, -36]
    ];

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.25, 1.4, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.9 });
    const crownGeo = new THREE.ConeGeometry(1.35, 3.2, 6);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0x105952,
      emissive: 0x042623,
      roughness: 0.75
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, positions.length);
    trunks.castShadow = true;
    crowns.castShadow = true;

    const dummy = new THREE.Object3D();
    positions.forEach(([x, z], i) => {
      const s = 0.85 + (i % 4) * 0.14;
      dummy.position.set(x, 0.7 * s, z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 2.5 * s, z);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    });

    this.scene.add(trunks, crowns);
  }

  _registerAssetGroup(assetId, group) {
    group.userData.assetId = assetId;
    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.assetId = assetId;
        this.interactables.push(child);

        // Cache original material & create X-Ray variant
        if (!child.userData.keepSolidInXray) {
          this.originalMaterials.set(child, child.material);
          const xrayMat = new THREE.MeshBasicMaterial({
            color: assetId === 'C2' ? 0xffb020 : 0x00e5ff,
            wireframe: true,
            transparent: true,
            opacity: 0.38
          });
          this.xrayMaterials.set(child, xrayMat);
        }
      }
    });
    this.assetGroups[assetId] = group;
    this.scene.add(group);
  }

  _buildFacilities() {
    this._buildA1ComputingHQ();
    this._buildB1ManufacturingPlant();
    this._buildB2LogisticsWarehouse();
    this._buildC1EnergyStorage();
    this._buildC2CoolingTowers();
    this._buildD1CleanEnergyArray();
  }

  _buildA1ComputingHQ() {
    const group = new THREE.Group();
    const [x, y, z] = this.assets.A1.position;
    group.position.set(x, y, z);

    const winTex = this._createWindowTexture('#00f0ff', 16, 8);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x163459,
      map: winTex,
      emissive: 0x0a3954,
      emissiveMap: winTex,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.75
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1b2c47,
      roughness: 0.35,
      metalness: 0.8
    });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 1.8,
      roughness: 0.2
    });

    // Podium
    const podium = new THREE.Mesh(new THREE.BoxGeometry(13.5, 2.2, 11.5), steelMat);
    podium.position.y = 1.1;
    podium.castShadow = true;
    podium.receiveShadow = true;
    group.add(podium);

    // Podium glowing ring strip
    const podiumTrim = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.22, 11.8), cyanGlow);
    podiumTrim.position.y = 2.15;
    group.add(podiumTrim);

    // Main Tower Tier 1
    const tower1 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 11.2, 7.6), glassMat);
    tower1.position.y = 7.8;
    tower1.castShadow = true;
    tower1.receiveShadow = true;
    group.add(tower1);

    // Upper Tier 2 (Setback)
    const tower2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 5.6), glassMat);
    tower2.position.y = 15.2;
    tower2.castShadow = true;
    group.add(tower2);

    // Internal Glowing AI Energy Core (shines dramatically in X-Ray mode!)
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 13.5, 16),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.78
      })
    );
    core.position.y = 8.4;
    core.userData.keepSolidInXray = true;
    group.add(core);

    // 4 Corner Vertical LED Fins
    const finGeo = new THREE.BoxGeometry(0.28, 12.2, 0.28);
    [[-4.68, -3.88], [4.68, -3.88], [-4.68, 3.88], [4.68, 3.88]].forEach(([fx, fz]) => {
      const fin = new THREE.Mesh(finGeo, cyanGlow);
      fin.position.set(fx, 8.2, fz);
      group.add(fin);
    });

    // Rooftop Spire & Rotating Holographic Radar
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 4.2, 8), steelMat);
    spire.position.y = 19.1;
    group.add(spire);

    const spireTip = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), cyanGlow);
    spireTip.position.y = 21.2;
    spireTip.userData.keepSolidInXray = true;
    group.add(spireTip);

    this.hqHoloRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.08, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.8 })
    );
    this.hqHoloRing.rotation.x = Math.PI / 2;
    this.hqHoloRing.position.y = 18.0;
    this.hqHoloRing.userData.keepSolidInXray = true;
    group.add(this.hqHoloRing);

    this._registerAssetGroup('A1', group);
  }

  _buildB1ManufacturingPlant() {
    const group = new THREE.Group();
    const [x, y, z] = this.assets.B1.position;
    group.position.set(x, y, z);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1c2d45,
      roughness: 0.55,
      metalness: 0.55
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x263d5c,
      roughness: 0.45,
      metalness: 0.6
    });
    const skylightMat = new THREE.MeshStandardMaterial({
      color: 0x38e8ff,
      emissive: 0x00b4d8,
      emissiveIntensity: 1.15,
      roughness: 0.2
    });

    // Base Hall
    const hall = new THREE.Mesh(new THREE.BoxGeometry(16, 6.2, 12), wallMat);
    hall.position.y = 3.1;
    hall.castShadow = true;
    hall.receiveShadow = true;
    group.add(hall);

    // Sawtooth Roof Bays (4 modules)
    for (let i = 0; i < 4; i++) {
      const rx = -5.6 + i * 3.75;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.5, 11.4), roofMat);
      ridge.position.set(rx, 6.8, 0);
      ridge.rotation.z = 0.22;
      ridge.castShadow = true;
      group.add(ridge);

      const skylight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 10.6), skylightMat);
      skylight.position.set(rx + 1.48, 7.1, 0);
      group.add(skylight);
    }

    // Side HVAC Exhaust Pipes
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x4b6584, metalness: 0.8, roughness: 0.3 });
    for (let i = 0; i < 3; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 5.4, 12), pipeMat);
      pipe.position.set(-8.5, 3.2, -3.5 + i * 3.5);
      group.add(pipe);
    }

    // Internal Glowing Production Line Core (visible in X-Ray)
    const prodLine = new THREE.Mesh(
      new THREE.BoxGeometry(12.5, 1.4, 3.6),
      new THREE.MeshBasicMaterial({ color: 0x10f5a0, transparent: true, opacity: 0.7 })
    );
    prodLine.position.y = 1.8;
    prodLine.userData.keepSolidInXray = true;
    group.add(prodLine);

    // Front Status Strip & Rooftop Beacon
    const strip = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.26, 0.2), skylightMat);
    strip.position.set(0, 5.4, 6.08);
    group.add(strip);

    this.b1Beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0x10f5a0 })
    );
    this.b1Beacon.position.set(6.8, 8.2, 4.8);
    this.b1Beacon.userData.keepSolidInXray = true;
    group.add(this.b1Beacon);

    this._registerAssetGroup('B1', group);
  }

  _buildB2LogisticsWarehouse() {
    const group = new THREE.Group();
    const [x, y, z] = this.assets.B2.position;
    group.position.set(x, y, z);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x182840,
      roughness: 0.5,
      metalness: 0.6
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: 0x2c4566,
      roughness: 0.4,
      metalness: 0.75
    });
    const dockGlow = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00c8ff,
      emissiveIntensity: 1.3
    });

    // High-Bay Body
    const main = new THREE.Mesh(new THREE.BoxGeometry(15, 7.6, 10.5), bodyMat);
    main.position.y = 3.8;
    main.castShadow = true;
    main.receiveShadow = true;
    group.add(main);

    // Structural Vertical Ribs
    for (let i = -3; i <= 3; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.9, 10.9), ribMat);
      rib.position.set(i * 2.2, 3.85, 0);
      group.add(rib);
    }

    // 4 Illuminated AGV Loading Docks on North Side (facing B1)
    for (let i = 0; i < 4; i++) {
      const dx = -4.8 + i * 3.2;
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.7, 0.25), dockGlow);
      door.position.set(dx, 1.4, -5.32);
      group.add(door);
    }

    // Internal High-Bay Racking Core (for X-Ray)
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 5.2, 6.2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    rack.position.y = 3.2;
    rack.userData.keepSolidInXray = true;
    group.add(rack);

    this._registerAssetGroup('B2', group);
  }

  _buildC1EnergyStorage() {
    const group = new THREE.Group();
    const [x, y, z] = this.assets.C1.position;
    group.position.set(x, y, z);

    const padMat = new THREE.MeshStandardMaterial({ color: 0x16243a, roughness: 0.8 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.4, 13.5), padMat);
    pad.position.y = 0.2;
    pad.receiveShadow = true;
    group.add(pad);

    const containerMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.35,
      metalness: 0.55
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1b2b42,
      roughness: 0.5,
      metalness: 0.7
    });

    // 6 Modular BESS Battery Containers (2 rows x 3 cols)
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const bx = -5.2 + c * 5.2;
        const bz = -3.0 + r * 5.4;

        const box = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 2.4), containerMat);
        box.position.set(bx, 1.8, bz);
        box.castShadow = true;
        box.receiveShadow = true;
        group.add(box);

        // Top Cooling Unit
        const ac = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 1.6), darkTrimMat);
        ac.position.set(bx, 3.4, bz);
        group.add(ac);

        // Dynamic SOC LED Status Bar
        const ledMat = new THREE.MeshBasicMaterial({ color: 0x10f5a0 });
        const led = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.14), ledMat);
        led.position.set(bx, 2.35, bz + 1.24);
        led.userData.keepSolidInXray = true;
        group.add(led);
        this.bessLedBars.push(led);
      }
    }

    // Transformer Substation Frame
    const sub = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.8, 3.6), darkTrimMat);
    sub.position.set(6.8, 2.2, 0);
    sub.castShadow = true;
    group.add(sub);

    const coilGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.6, 12),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff })
    );
    coilGlow.position.set(6.8, 4.9, 0);
    coilGlow.userData.keepSolidInXray = true;
    group.add(coilGlow);

    this._registerAssetGroup('C1', group);
  }

  _buildC2CoolingTowers() {
    const group = new THREE.Group();
    const [x, y, z] = this.assets.C2.position;
    group.position.set(x, y, z);

    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x2a3f5c,
      roughness: 0.5,
      metalness: 0.45
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xffb020,
      emissive: 0xff8c00,
      emissiveIntensity: 1.4
    });

    // Twin Cooling Towers
    [[-4.2, 0], [4.2, 0]].forEach(([tx, tz], idx) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.7, 9.6, 24, 1, false), towerMat);
      base.position.set(tx, 4.8, tz);
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.22, 10, 28), bandMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(tx, 9.5, tz);
      rim.userData.keepSolidInXray = true;
      group.add(rim);

      if (idx === 1) {
        this.c2CoreMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.4, 2.0, 7.6, 16),
          new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.8 })
        );
        this.c2CoreMesh.position.set(tx, 4.4, tz);
        this.c2CoreMesh.userData.keepSolidInXray = true;
        group.add(this.c2CoreMesh);
      }
    });

    // Pump Control House between towers
    const pumpHouse = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.0, 4.4), towerMat);
    pumpHouse.position.set(0, 1.5, 4.6);
    pumpHouse.castShadow = true;
    group.add(pumpHouse);

    // Rising Steam / Mist Particle System above twin towers
    const count = 140;
    const positions = new Float32Array(count * 3);
    this.steamOffsets = [];
    for (let i = 0; i < count; i++) {
      const towerX = i % 2 === 0 ? -4.2 : 4.2;
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 1.9;
      positions[i * 3] = towerX + Math.cos(angle) * radius;
      positions[i * 3 + 1] = 9.6 + Math.random() * 7.5;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      this.steamOffsets.push({
        towerX,
        speed: 1.4 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2
      });
    }

    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.steamMat = new THREE.PointsMaterial({
      color: 0xaeeeff,
      size: 1.2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.steamParticles = new THREE.Points(steamGeo, this.steamMat);
    this.steamPositions = positions;
    group.add(this.steamParticles);

    this._registerAssetGroup('C2', group);
  }

  _buildD1CleanEnergyArray() {
    const group = new THREE.Group();
    const [x, y, z] = this.assets.D1.position;
    group.position.set(x, y, z);

    const poleMat = new THREE.MeshStandardMaterial({
      color: 0xe6f1ff,
      roughness: 0.3,
      metalness: 0.4
    });
    const hubGlow = new THREE.MeshStandardMaterial({
      color: 0x10f5a0,
      emissive: 0x10f5a0,
      emissiveIntensity: 1.5
    });

    // 3 Wind Turbines
    [-14, 0, 14].forEach((tx, idx) => {
      const turbineGroup = new THREE.Group();
      turbineGroup.position.set(tx, 0, -4.5);

      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.72, 16.5, 16), poleMat);
      tower.position.y = 8.25;
      tower.castShadow = true;
      turbineGroup.add(tower);

      const nacelle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 2.4), poleMat);
      nacelle.position.set(0, 16.6, 0.3);
      turbineGroup.add(nacelle);

      const rotor = new THREE.Group();
      rotor.position.set(0, 16.6, 1.55);

      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.2, 12), hubGlow);
      nose.rotation.x = Math.PI / 2;
      nose.position.z = 0.45;
      nose.userData.keepSolidInXray = true;
      rotor.add(nose);

      // 3 Sleek Blades
      for (let b = 0; b < 3; b++) {
        const bladeWrap = new THREE.Group();
        bladeWrap.rotation.z = (b * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.8, 0.14), poleMat);
        blade.position.y = 3.5;
        blade.castShadow = true;
        bladeWrap.add(blade);
        rotor.add(bladeWrap);
      }

      rotor.rotation.z = idx * 0.9;
      turbineGroup.add(rotor);
      group.add(turbineGroup);
      this.turbines.push(rotor);
    });

    // Instanced Solar Panel Matrix (4 rows x 12 cols = 48 panels)
    const panelGeo = new THREE.BoxGeometry(2.3, 0.12, 1.55);
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x0d2b57,
      emissive: 0x042347,
      roughness: 0.18,
      metalness: 0.85
    });
    const panels = new THREE.InstancedMesh(panelGeo, panelMat, 48);
    panels.castShadow = true;
    panels.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 12; c++) {
        dummy.position.set(-15.5 + c * 2.82, 1.0, 2.2 + r * 2.3);
        dummy.rotation.set(0.38, 0, 0);
        dummy.updateMatrix();
        panels.setMatrixAt(idx++, dummy.matrix);
      }
    }
    group.add(panels);

    this._registerAssetGroup('D1', group);
  }

  _buildRoadsAndAGVs() {
    // Glowing Logistics Loop between B1 (-22, -10) and B2 (-21, 14) & Central Boulevard
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x0f1d33,
      roughness: 0.82,
      metalness: 0.18
    });

    const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 56), roadMat);
    mainRoad.rotation.x = -Math.PI / 2;
    mainRoad.position.set(-10.5, 0.06, 2);
    mainRoad.receiveShadow = true;
    this.scene.add(mainRoad);

    const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(58, 4.8), roadMat);
    crossRoad.rotation.x = -Math.PI / 2;
    crossRoad.position.set(0, 0.055, 2.5);
    crossRoad.receiveShadow = true;
    this.scene.add(crossRoad);

    // AGV Path Curve (closed rectangular loop connecting B1 <-> B2)
    this.agvCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-24, 0.35, -2.5),
        new THREE.Vector3(-10.5, 0.35, -2.5),
        new THREE.Vector3(-10.5, 0.35, 7.2),
        new THREE.Vector3(-24, 0.35, 7.2)
      ],
      true,
      'catmullrom',
      0.15
    );

    // Subtle AGV Guide Line
    const pathPts = this.agvCurve.getPoints(80);
    const pathGeo = new THREE.BufferGeometry().setFromPoints(pathPts);
    const pathLine = new THREE.Line(
      pathGeo,
      new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.4 })
    );
    this.scene.add(pathLine);

    // 4 Autonomous AGV Vehicles
    const agvBodyMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.6
    });
    const agvLightMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

    for (let i = 0; i < 4; i++) {
      const agv = new THREE.Group();
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.2), agvBodyMat);
      chassis.position.y = 0.28;
      chassis.castShadow = true;
      agv.add(chassis);

      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.6, 1.35),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.5 })
      );
      cargo.position.y = 0.85;
      agv.add(cargo);

      const headlight = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.1), agvLightMat);
      headlight.position.set(0, 0.32, 1.12);
      agv.add(headlight);

      this.scene.add(agv);
      this.agvs.push({ mesh: agv, progress: i * 0.25 });
    }
  }

  _buildEnergyFlows() {
    this.energyFlowGroup = new THREE.Group();

    const routes = [
      // Clean Energy D1 -> Energy Storage C1 (Emerald)
      {
        color: 0x10f5a0,
        points: [
          new THREE.Vector3(4, 1.5, -24),
          new THREE.Vector3(14, 4.5, -14),
          new THREE.Vector3(21, 3.2, 6)
        ]
      },
      // Clean Energy D1 -> AI Computing Center A1 (Emerald)
      {
        color: 0x10f5a0,
        points: [
          new THREE.Vector3(0, 1.6, -22),
          new THREE.Vector3(0, 5.2, -13),
          new THREE.Vector3(0, 3.0, -7)
        ]
      },
      // Energy Storage C1 -> AI Computing Center A1 (Cyan)
      {
        color: 0x00f0ff,
        points: [
          new THREE.Vector3(15, 1.8, 10),
          new THREE.Vector3(9, 4.8, 5),
          new THREE.Vector3(5, 2.8, 0)
        ]
      },
      // AI Computing Center A1 -> Manufacturing B1 (Cyan)
      {
        color: 0x00f0ff,
        points: [
          new THREE.Vector3(-6, 2.5, -3),
          new THREE.Vector3(-12, 5.6, -6),
          new THREE.Vector3(-15, 3.2, -9)
        ]
      },
      // Cooling C2 -> AI Computing Center A1 (Thermal Amber/Cyan)
      {
        color: 0x38bdf8,
        points: [
          new THREE.Vector3(16, 2.2, -12),
          new THREE.Vector3(10, 4.2, -8),
          new THREE.Vector3(5, 2.6, -4)
        ]
      }
    ];

    routes.forEach((route) => {
      const curve = new THREE.CatmullRomCurve3(route.points);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.14, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: route.color,
        transparent: true,
        opacity: 0.34
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      this.energyFlowGroup.add(tube);

      // 3 Glowing Photon Pulses per conduit
      for (let p = 0; p < 3; p++) {
        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 10, 10),
          new THREE.MeshBasicMaterial({ color: route.color })
        );
        this.energyFlowGroup.add(pulse);
        this.energyPulses.push({
          mesh: pulse,
          curve,
          t: p / 3,
          speed: 0.24
        });
      }
    });

    this.scene.add(this.energyFlowGroup);
  }

  _buildSelectionHighlight() {
    const ringGeo = new THREE.RingGeometry(8.2, 9.0, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.position.y = 0.24;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Ignore drag release

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactables, false);
      if (hits.length > 0) {
        const assetId = hits[0].object.userData.assetId;
        if (assetId) {
          this.selectAsset(assetId);
        }
      }
    });

    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactables, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.assetId : null;
      this.hoveredAssetId = hitId;
      dom.style.cursor = hitId ? 'pointer' : 'grab';
    });

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  flyTo(targetPos, targetLookAt, duration = 1.15) {
    this.cameraAnim = {
      startTime: performance.now(),
      duration: duration * 1000,
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(...targetPos),
      fromTarget: this.controls.target.clone(),
      toTarget: new THREE.Vector3(...targetLookAt)
    };
  }

  selectAsset(assetId) {
    this.selectedAssetId = assetId;
    if (!assetId || assetId === 'overview') {
      this.selectedAssetId = null;
      this.selectionRing.visible = false;
      this.flyTo(OVERVIEW_CAMERA.pos, OVERVIEW_CAMERA.target);
      this.callbacks.onSelectAsset?.(null);
      return;
    }

    const asset = this.assets[assetId];
    if (!asset) return;

    this.selectionRing.position.set(asset.position[0], 0.24, asset.position[2]);
    this.selectionRing.visible = true;
    this.flyTo(asset.cameraPos, asset.cameraTarget);
    this.callbacks.onSelectAsset?.(assetId);
  }

  setLayer(layerName, enabled) {
    this.layers[layerName] = enabled;

    if (layerName === 'flow') {
      this.energyFlowGroup.visible = enabled;
    } else if (layerName === 'heatmap') {
      this.heatmapMesh.visible = enabled;
    } else if (layerName === 'xray') {
      this.originalMaterials.forEach((origMat, mesh) => {
        mesh.material = enabled ? this.xrayMaterials.get(mesh) : origMat;
      });
    } else if (layerName === 'patrol' && enabled) {
      this.patrolTimer = 0;
      this.patrolIndex = 0;
    }
  }

  setTheme(themeKey) {
    const theme = THEMES[themeKey];
    if (!theme) return;
    this.currentTheme = themeKey;

    this.scene.background.setHex(theme.bg);
    this.scene.fog.color.setHex(theme.fog);
    this.scene.fog.density = theme.fogDensity;

    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiInt;

    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunInt;
    this.sunLight.position.set(...theme.sunPos);

    this.rimLight.color.setHex(theme.rimColor);
    this.rimLight.intensity = theme.rimInt;

    this.groundMat.color.setHex(theme.groundColor);
    this.stars.visible = themeKey !== 'day';
  }

  syncControls(controlState) {
    this.controlState = { ...controlState };

    // Update BESS LED bar colors (charging = cyan, discharging = emerald)
    const bessColor = controlState.bess_charge ? 0x00f0ff : 0x10f5a0;
    this.bessLedBars.forEach((led) => led.material.color.setHex(bessColor));

    // Update C2 Cooling Tower core color (boost = cool cyan, normal warm = orange)
    if (this.c2CoreMesh) {
      this.c2CoreMesh.material.color.setHex(controlState.cooling_boost ? 0x00f0ff : 0xff6b35);
    }

    // Update B1 Beacon color
    if (this.b1Beacon) {
      this.b1Beacon.material.color.setHex(controlState.line_overdrive ? 0xffb020 : 0x10f5a0);
    }
  }

  getProjectedLabels() {
    if (!this.layers.labels) return [];
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const result = [];
    const vec = new THREE.Vector3();

    Object.values(this.assets).forEach((asset) => {
      vec.set(
        asset.position[0] + asset.labelOffset[0],
        asset.position[1] + asset.labelOffset[1],
        asset.position[2] + asset.labelOffset[2]
      );
      vec.project(this.camera);

      const visible = vec.z < 1 && vec.x >= -1.15 && vec.x <= 1.15 && vec.y >= -1.15 && vec.y <= 1.15;
      result.push({
        id: asset.id,
        x: (vec.x * 0.5 + 0.5) * width,
        y: (-vec.y * 0.5 + 0.5) * height,
        visible
      });
    });

    return result;
  }

  start() {
    const animate = () => {
      this.animId = requestAnimationFrame(animate);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.getElapsedTime();

      this._updateAnimations(dt, elapsed);
      this._updateCamera(dt);

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      // Update projected 3D callouts
      this.callbacks.onFrameLabels?.(this.getProjectedLabels());

      // FPS counter
      this.fpsFrames++;
      const now = performance.now();
      if (now - this.fpsLastTime >= 1000) {
        this.callbacks.onFps?.(this.fpsFrames);
        this.fpsFrames = 0;
        this.fpsLastTime = now;
      }
    };
    animate();
  }

  _updateAnimations(dt, elapsed) {
    // 1. Wind turbines spinning
    const turbineSpeed = this.controlState.turbine_boost ? 3.2 : 1.55;
    this.turbines.forEach((rotor, i) => {
      rotor.rotation.z -= dt * (turbineSpeed + i * 0.12);
    });

    // 2. HQ Holographic Radar Ring & Ground Radar Sweep
    if (this.hqHoloRing) {
      const spinMult = this.controlState.radar_boost ? 2.4 : 0.9;
      this.hqHoloRing.rotation.z = elapsed * spinMult;
      const pulse = 1 + Math.sin(elapsed * 2.5) * 0.06;
      this.hqHoloRing.scale.set(pulse, pulse, 1);
    }

    if (this.radarRing) {
      const speed = this.controlState.radar_boost ? 0.45 : 0.24;
      const cycle = (elapsed * speed) % 1;
      const scale = 1 + cycle * 42;
      this.radarRing.scale.set(scale, scale, 1);
      this.radarRing.material.opacity = (1 - cycle) * 0.45;
    }

    // 3. Selection Ring breathing
    if (this.selectionRing && this.selectionRing.visible) {
      const s = 1 + Math.sin(elapsed * 4.2) * 0.05;
      this.selectionRing.scale.set(s, s, 1);
    }

    // 4. AGVs moving smoothly along logistics loop
    const agvSpeed = this.controlState.agv_boost ? 0.14 : 0.068;
    const nextPt = new THREE.Vector3();
    this.agvs.forEach((item) => {
      item.progress = (item.progress + dt * agvSpeed) % 1;
      const pos = this.agvCurve.getPointAt(item.progress);
      this.agvCurve.getPointAt((item.progress + 0.01) % 1, nextPt);
      item.mesh.position.copy(pos);
      item.mesh.lookAt(nextPt);
    });

    // 5. Energy Flow Photon Pulses
    if (this.energyFlowGroup.visible) {
      const flowSpeedMult = this.controlState.turbine_boost ? 1.5 : 1.0;
      this.energyPulses.forEach((p) => {
        p.t = (p.t + dt * p.speed * flowSpeedMult) % 1;
        const pos = p.curve.getPointAt(p.t);
        p.mesh.position.copy(pos);
      });
    }

    // 6. Cooling Tower Steam Plumes
    if (this.steamParticles && this.steamPositions) {
      const steamSpeedMult = this.controlState.cooling_boost ? 2.1 : 1.0;
      const posAttr = this.steamParticles.geometry.attributes.position;
      for (let i = 0; i < this.steamOffsets.length; i++) {
        const meta = this.steamOffsets[i];
        let y = this.steamPositions[i * 3 + 1] + dt * meta.speed * steamSpeedMult;
        if (y > 17.5) {
          y = 9.6;
        }
        const drift = (y - 9.6) * 0.12;
        this.steamPositions[i * 3] = meta.towerX + Math.cos(elapsed + meta.phase) * (1.2 + drift);
        this.steamPositions[i * 3 + 1] = y;
        this.steamPositions[i * 3 + 2] = Math.sin(elapsed * 0.9 + meta.phase) * (1.2 + drift);
      }
      posAttr.needsUpdate = true;
    }
  }

  _updateCamera(dt) {
    // Camera fly-to easing
    if (this.cameraAnim) {
      const t = Math.min(1, (performance.now() - this.cameraAnim.startTime) / this.cameraAnim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.cameraAnim.fromPos, this.cameraAnim.toPos, ease);
      this.controls.target.lerpVectors(this.cameraAnim.fromTarget, this.cameraAnim.toTarget, ease);
      if (t >= 1) {
        this.cameraAnim = null;
      }
    }

    // Auto-Patrol Tour
    if (this.layers.patrol) {
      this.patrolTimer += dt;
      if (this.patrolTimer >= 4.8) {
        this.patrolTimer = 0;
        this.patrolIndex = (this.patrolIndex + 1) % this.patrolKeys.length;
        const nextKey = this.patrolKeys[this.patrolIndex];
        this.selectAsset(nextKey === 'overview' ? null : nextKey);
      }
    }
  }
}
