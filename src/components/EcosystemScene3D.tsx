import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';

export interface TwinTelemetry {
  productionPct: number;
  demandPct: number;
  supplierCostPct: number;
  pricePct: number;
  profitPositive: boolean;
}

interface EcosystemScene3DProps {
  variant?: 'ecosystem' | 'twin';
  telemetry?: TwinTelemetry;
  className?: string;
  heightClass?: string;
}

interface AgentSpec {
  key: string;
  label: string;
  role: string;
  color: number;
  orbitRadius: number;
  orbitSpeed: number;
  orbitTilt: number;
  phase: number;
}

const AGENT_SPECS: AgentSpec[] = [
  {
    key: 'orchestrator',
    label: 'Decision Core',
    role: 'Coordinates all 8 specialists & enforces owner sign-off',
    color: 0xe85d4a,
    orbitRadius: 0,
    orbitSpeed: 0,
    orbitTilt: 0,
    phase: 0,
  },
  {
    key: 'inventory',
    label: 'Inventory Watch',
    role: 'Tracks stock thresholds & expiry alerts before shortages hit',
    color: 0xe85d4a,
    orbitRadius: 2.35,
    orbitSpeed: 0.42,
    orbitTilt: 0.24,
    phase: 0,
  },
  {
    key: 'finance',
    label: 'Finance Guard',
    role: 'Monitors margins, expenses & customer dues in real time',
    color: 0xd4a34a,
    orbitRadius: 2.35,
    orbitSpeed: 0.42,
    orbitTilt: 0.24,
    phase: Math.PI * 0.5,
  },
  {
    key: 'orders',
    label: 'Order Flow',
    role: 'Links incoming customer orders directly to stock & delivery',
    color: 0x26734d,
    orbitRadius: 2.35,
    orbitSpeed: 0.42,
    orbitTilt: 0.24,
    phase: Math.PI,
  },
  {
    key: 'suppliers',
    label: 'Supplier Link',
    role: 'Compares local dairy, grain & textile cooperatives',
    color: 0xe85d4a,
    orbitRadius: 2.35,
    orbitSpeed: 0.42,
    orbitTilt: 0.24,
    phase: Math.PI * 1.5,
  },
  {
    key: 'prediction',
    label: 'Forecast Engine',
    role: 'Projects 14-day demand curves from ledger history',
    color: 0xd4a34a,
    orbitRadius: 3.15,
    orbitSpeed: -0.29,
    orbitTilt: -0.28,
    phase: 0.4,
  },
  {
    key: 'customers',
    label: 'Customer Care',
    role: 'Tracks repeat buyers & polite payment follow-ups',
    color: 0x26734d,
    orbitRadius: 3.15,
    orbitSpeed: -0.29,
    orbitTilt: -0.28,
    phase: 0.4 + Math.PI * 0.5,
  },
  {
    key: 'growth',
    label: 'Growth Twin',
    role: 'Simulates expansion & seasonal hampers risk-free',
    color: 0xe85d4a,
    orbitRadius: 3.15,
    orbitSpeed: -0.29,
    orbitTilt: -0.28,
    phase: 0.4 + Math.PI,
  },
  {
    key: 'sustainability',
    label: 'Eco Ledger',
    role: 'Measures packaging reuse & clean local sourcing',
    color: 0x1f6e4a,
    orbitRadius: 3.15,
    orbitSpeed: -0.29,
    orbitTilt: -0.28,
    phase: 0.4 + Math.PI * 1.5,
  },
];

type CameraPreset = 'overview' | 'core' | 'top';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [5.4, 3.3, 6.2], target: [0, 0.55, 0] },
  core: { pos: [3.1, 1.8, 3.6], target: [0, 0.85, 0] },
  top: { pos: [0.2, 7.2, 3.1], target: [0, 0.3, 0] },
};

// Reusable pre-allocated math objects for zero-GC render loop
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _nodePos = new THREE.Vector3();
const _tempColor = new THREE.Color();

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(18, 53, 36, 0.42)');
    grad.addColorStop(0.55, 'rgba(18, 53, 36, 0.14)');
    grad.addColorStop(1, 'rgba(18, 53, 36, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorGridTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#10291D' : '#F3EFE6';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = isDark ? 'rgba(232, 93, 74, 0.16)' : 'rgba(18, 53, 36, 0.09)';
    ctx.lineWidth = 1.5;
    for (let r = 64; r <= 240; r += 44) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = isDark ? 'rgba(250, 248, 243, 0.08)' : 'rgba(232, 93, 74, 0.12)';
    for (let a = 0; a < 8; a += 1) {
      const angle = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(256, 256);
      ctx.lineTo(256 + Math.cos(angle) * 245, 256 + Math.sin(angle) * 245);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const EcosystemScene3D: React.FC<EcosystemScene3DProps> = ({
  variant = 'ecosystem',
  telemetry,
  className = '',
  heightClass = 'min-h-[420px] lg:min-h-[460px]',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedKey, setSelectedKey] = useState<string>('orchestrator');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [autoSpin, setAutoSpin] = useState<boolean>(true);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  const selectedKeyRef = useRef<string>(selectedKey);
  const presetRef = useRef<{ preset: CameraPreset; transitionActive: boolean }>({
    preset: 'overview',
    transitionActive: false,
  });
  const autoSpinRef = useRef<boolean>(autoSpin);
  const telemetryRef = useRef<TwinTelemetry | undefined>(telemetry);

  useEffect(() => {
    selectedKeyRef.current = selectedKey;
  }, [selectedKey]);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  const handleSelectPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    presetRef.current = { preset, transitionActive: true };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Software WebGL probe (read GPU renderer string once and release probe context)
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const isDark = variant === 'twin';
    const bgHex = isDark ? 0x0f291e : 0xf5efe6;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.12 : 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(bgHex, 1);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 340);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.048);

    // Mandatory studio environment map for crisp metallic & coral clearcoat reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 10.5;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.update();

    const onControlStart = () => {
      presetRef.current.transitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    // 3-Point Warm/Cool + Coral Rim Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      isDark ? 0xd9eee2 : 0xfffaf2,
      isDark ? 0x091912 : 0x264434,
      isDark ? 0.95 : 1.05
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.1);
    keyLight.position.set(5.5, 8.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const coralRimLight = new THREE.DirectionalLight(0xe85d4a, 2.3);
    coralRimLight.position.set(-5.0, 3.2, -4.5);
    scene.add(coralRimLight);

    const fillLight = new THREE.PointLight(0xd4a34a, 2.8, 16, 1.5);
    fillLight.position.set(0, 2.4, 0);
    scene.add(fillLight);

    // Reusable Materials & Textures for clean disposal
    const disposables: Array<{ dispose: () => void }> = [envTarget];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    const contactTex = track(createContactShadowTexture());
    const floorTex = track(createFloorGridTexture(isDark));
    floorTex.anisotropy = maxAniso;

    const forestMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x123524,
        roughness: 0.34,
        metalness: 0.18,
        clearcoat: 0.65,
        clearcoatRoughness: 0.2,
      })
    );
    const coralMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe85d4a,
        roughness: 0.24,
        metalness: 0.25,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        emissive: 0x7c2015,
        emissiveIntensity: 0.22,
      })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4a34a,
        roughness: 0.22,
        metalness: 0.88,
      })
    );
    const ivoryMat = track(
      new THREE.MeshStandardMaterial({
        color: isDark ? 0xe5dfd1 : 0xfaf8f3,
        roughness: 0.45,
        metalness: 0.08,
      })
    );

    // Ground stage & radial contact shadow
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.88,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      })
    );
    const floorGeo = track(new THREE.CircleGeometry(7.2, 64));
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowPlaneMat = track(
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity: isDark ? 0.55 : 0.4,
        depthWrite: false,
      })
    );
    const shadowGeo = track(new THREE.PlaneGeometry(4.4, 4.4));
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowPlaneMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.005;
    scene.add(shadowMesh);

    // 1. Grounded Tiered Architectural Pedestal (Composite Group)
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const lathePoints = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.42, 0),
      new THREE.Vector2(1.42, 0.12),
      new THREE.Vector2(1.24, 0.2),
      new THREE.Vector2(1.06, 0.2),
      new THREE.Vector2(0.95, 0.34),
      new THREE.Vector2(0.48, 0.38),
      new THREE.Vector2(0.4, 0.48),
      new THREE.Vector2(0, 0.48),
    ];
    const plinthGeo = track(new THREE.LatheGeometry(lathePoints, 48));
    const plinthMesh = new THREE.Mesh(plinthGeo, forestMat);
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    rootGroup.add(plinthMesh);

    const trimRingGeo = track(new THREE.TorusGeometry(1.25, 0.032, 16, 64));
    const trimRing = new THREE.Mesh(trimRingGeo, coralMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.21;
    rootGroup.add(trimRing);

    const brassCollarGeo = track(new THREE.TorusGeometry(0.92, 0.025, 16, 48));
    const brassCollar = new THREE.Mesh(brassCollarGeo, goldMat);
    brassCollar.rotation.x = Math.PI / 2;
    brassCollar.position.y = 0.35;
    rootGroup.add(brassCollar);

    const spindleGeo = track(new THREE.CylinderGeometry(0.06, 0.09, 0.56, 20));
    const spindleMesh = new THREE.Mesh(spindleGeo, goldMat);
    spindleMesh.position.y = 0.72;
    spindleMesh.castShadow = true;
    rootGroup.add(spindleMesh);

    // 2. Central Decision Orchestrator Gyroscope (Composite Group)
    const gyroGroup = new THREE.Group();
    gyroGroup.position.y = 1.48;
    rootGroup.add(gyroGroup);

    const outerRingGeo = track(new THREE.TorusGeometry(1.02, 0.042, 20, 72));
    const outerRing = new THREE.Mesh(outerRingGeo, forestMat);
    outerRing.castShadow = true;
    gyroGroup.add(outerRing);

    const coralRingGeo = track(new THREE.TorusGeometry(0.8, 0.036, 20, 64));
    const coralRing = new THREE.Mesh(coralRingGeo, coralMat);
    coralRing.rotation.x = Math.PI / 3;
    coralRing.castShadow = true;
    gyroGroup.add(coralRing);

    const innerGoldRingGeo = track(new THREE.TorusGeometry(0.58, 0.028, 16, 56));
    const innerGoldRing = new THREE.Mesh(innerGoldRingGeo, goldMat);
    innerGoldRing.rotation.y = Math.PI / 4;
    gyroGroup.add(innerGoldRing);

    const coreIcoGeo = track(new THREE.IcosahedronGeometry(0.32, 1));
    const coreMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe85d4a,
        roughness: 0.16,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        emissive: 0xc94433,
        emissiveIntensity: 0.45,
      })
    );
    const coreMesh = new THREE.Mesh(coreIcoGeo, coreMat);
    coreMesh.castShadow = true;
    coreMesh.userData = { agentKey: 'orchestrator' };
    coreMesh.layers.enable(1);
    gyroGroup.add(coreMesh);

    const coreHaloGeo = track(new THREE.OctahedronGeometry(0.42, 0));
    const coreHaloMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfaf8f3,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      })
    );
    const coreHalo = new THREE.Mesh(coreHaloGeo, coreHaloMat);
    gyroGroup.add(coreHalo);

    // 3. Adaptive MSME Sector Columns (InstancedMesh around plinth perimeter)
    const pillarCount = 32;
    const pillarGeo = track(new THREE.BoxGeometry(0.14, 1, 0.14));
    pillarGeo.translate(0, 0.5, 0);
    const pillarMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.42,
        metalness: 0.18,
      })
    );
    const pillarMesh = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCount);
    pillarMesh.castShadow = true;
    pillarMesh.receiveShadow = true;

    const pillarBaseHeights: number[] = [];
    for (let i = 0; i < pillarCount; i += 1) {
      const angle = (i / pillarCount) * Math.PI * 2;
      const radius = 3.75 + (i % 2) * 0.35;
      const baseH = 0.22 + ((i * 37) % 10) * 0.045;
      pillarBaseHeights.push(baseH);

      _dummyObj.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      _dummyObj.rotation.set(0, -angle, 0);
      _dummyObj.scale.set(1, baseH, 1);
      _dummyObj.updateMatrix();
      pillarMesh.setMatrixAt(i, _dummyObj.matrix);

      if (i % 4 === 0) _tempColor.setHex(0xe85d4a);
      else if (i % 4 === 1) _tempColor.setHex(0xd4a34a);
      else _tempColor.setHex(isDark ? 0x26734d : 0x123524);
      pillarMesh.setColorAt(i, _tempColor);
    }
    pillarMesh.instanceMatrix.needsUpdate = true;
    if (pillarMesh.instanceColor) pillarMesh.instanceColor.needsUpdate = true;
    pillarMesh.computeBoundingSphere();
    rootGroup.add(pillarMesh);

    // 4. 8 Orbiting AI Specialist Satellites (Composite 3-part Groups + Raycasting Layer 1)
    const clickableMeshes: THREE.Object3D[] = [coreMesh];
    const satelliteRefs: Array<{
      spec: AgentSpec;
      group: THREE.Group;
      bodyMat: THREE.MeshPhysicalMaterial;
      beaconMat: THREE.MeshStandardMaterial;
      linkLine: THREE.Line;
      linePositions: Float32Array;
    }> = [];

    const satPodGeo = track(new THREE.CylinderGeometry(0.14, 0.17, 0.24, 6));
    const satCollarGeo = track(new THREE.TorusGeometry(0.18, 0.024, 12, 24));
    const satBeaconGeo = track(new THREE.OctahedronGeometry(0.085, 0));

    for (const spec of AGENT_SPECS.slice(1)) {
      const satGroup = new THREE.Group();
      const bodyMat = track(
        new THREE.MeshPhysicalMaterial({
          color: spec.color,
          roughness: 0.28,
          metalness: 0.26,
          clearcoat: 0.75,
        })
      );
      const beaconMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xfaf8f3,
          emissive: spec.color,
          emissiveIntensity: 0.55,
          roughness: 0.2,
        })
      );

      const pod = new THREE.Mesh(satPodGeo, bodyMat);
      pod.castShadow = true;
      pod.userData = { agentKey: spec.key };
      pod.layers.enable(1);
      satGroup.add(pod);

      const collar = new THREE.Mesh(satCollarGeo, ivoryMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.02;
      satGroup.add(collar);

      const beacon = new THREE.Mesh(satBeaconGeo, beaconMat);
      beacon.position.y = 0.2;
      satGroup.add(beacon);

      clickableMeshes.push(pod);
      rootGroup.add(satGroup);

      // Dynamic spline connection line to center
      const linePositions = new Float32Array(6);
      const lineGeo = track(new THREE.BufferGeometry());
      lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
      const lineMat = track(
        new THREE.LineBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: isDark ? 0.45 : 0.35,
        })
      );
      const linkLine = new THREE.Line(lineGeo, lineMat);
      rootGroup.add(linkLine);

      satelliteRefs.push({ spec, group: satGroup, bodyMat, beaconMat, linkLine, linePositions });
    }

    // 5. Rising Coral & Gold Pulse Particles (InstancedMesh)
    const particleCount = 44;
    const particleGeo = track(new THREE.SphereGeometry(0.032, 10, 10));
    const particleMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
      })
    );
    const particles = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    particles.frustumCulled = false;

    const particleMeta = Array.from({ length: particleCount }, (_, i) => ({
      angle: (i / particleCount) * Math.PI * 2,
      radius: 1.4 + (i % 7) * 0.34,
      speed: 0.16 + (i % 5) * 0.05,
      yOffset: (i % 11) * 0.22,
    }));

    for (let i = 0; i < particleCount; i += 1) {
      _tempColor.setHex(i % 2 === 0 ? 0xe85d4a : 0xd4a34a);
      particles.setColorAt(i, _tempColor);
    }
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    rootGroup.add(particles);

    // Raycasting setup (Layer 1 only, throttled pointermove)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let hoveredKey: string | null = null;
    let lastRaycastMs = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastMs < 55) return;
      lastRaycastMs = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      hoveredKey = hits[0]?.object?.userData?.agentKey || null;
      renderer.domElement.style.cursor = hoveredKey ? 'pointer' : 'grab';
    };

    const onClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitKey = hits[0]?.object?.userData?.agentKey;
      if (hitKey) {
        setSelectedKey(hitKey);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 340);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let elapsed = 0;
    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const tData = telemetryRef.current;
      const prodBoost = tData ? 1 + Math.max(-0.4, tData.productionPct / 100) * 0.8 : 1;
      const demandScale = tData ? 1 + Math.max(-0.3, tData.demandPct / 100) * 0.5 : 1;

      if (!prefersReducedMotion) {
        elapsed += delta * prodBoost;
      }

      // Smooth exponential camera preset transition
      if (presetRef.current.transitionActive) {
        const presetCfg = CAMERA_PRESETS[presetRef.current.preset];
        _targetCamPos.set(...presetCfg.pos);
        _targetLookAt.set(...presetCfg.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 4.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 4.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 4.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 4.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 4.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 4.5, delta);

        if (camera.position.distanceTo(_targetCamPos) < 0.03) {
          presetRef.current.transitionActive = false;
        }
      }

      if (autoSpinRef.current && !prefersReducedMotion && !isSoftwareGl) {
        rootGroup.rotation.y += delta * 0.14;
      }

      // Gyroscope rotations
      outerRing.rotation.y = elapsed * 0.45;
      outerRing.rotation.x = Math.sin(elapsed * 0.35) * 0.25;
      coralRing.rotation.z = -elapsed * 0.62;
      coralRing.rotation.y = elapsed * 0.3;
      innerGoldRing.rotation.x = elapsed * 0.78;
      coreMesh.rotation.y = elapsed * 0.6;
      coreHalo.rotation.y = -elapsed * 0.42;
      coreHalo.rotation.z = elapsed * 0.22;

      const selected = selectedKeyRef.current;
      coreMat.emissiveIntensity = selected === 'orchestrator' || hoveredKey === 'orchestrator' ? 0.95 : 0.45;
      const coreScale = THREE.MathUtils.damp(
        coreMesh.scale.x,
        selected === 'orchestrator' ? 1.15 : 1.0,
        6,
        delta
      );
      coreMesh.scale.setScalar(coreScale);

      // Animate 8 specialist nodes + tether lines
      for (const sat of satelliteRefs) {
        const a = sat.spec.phase + elapsed * sat.spec.orbitSpeed;
        const x = Math.cos(a) * sat.spec.orbitRadius;
        const z = Math.sin(a) * sat.spec.orbitRadius;
        const y =
          1.45 +
          Math.sin(a) * sat.spec.orbitRadius * Math.sin(sat.spec.orbitTilt) +
          Math.cos(elapsed * 1.4 + sat.spec.phase) * 0.08;

        sat.group.position.set(x, y, z);
        sat.group.rotation.y = -a;

        const isActive = selected === sat.spec.key || hoveredKey === sat.spec.key;
        const nextScale = THREE.MathUtils.damp(sat.group.scale.x, isActive ? 1.28 : 1.0, 8, delta);
        sat.group.scale.setScalar(nextScale);
        sat.beaconMat.emissiveIntensity = isActive ? 1.5 : 0.55;
        sat.bodyMat.emissive.setHex(isActive ? 0xe85d4a : 0x000000);
        sat.bodyMat.emissiveIntensity = isActive ? 0.35 : 0;

        _nodePos.set(x, y, z);
        sat.linePositions[0] = 0;
        sat.linePositions[1] = 1.48;
        sat.linePositions[2] = 0;
        sat.linePositions[3] = _nodePos.x;
        sat.linePositions[4] = _nodePos.y;
        sat.linePositions[5] = _nodePos.z;
        const posAttr = sat.linkLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.needsUpdate = true;
      }

      // Animate MSME capacity pillars smoothly
      for (let i = 0; i < pillarCount; i += 1) {
        const angle = (i / pillarCount) * Math.PI * 2;
        const radius = 3.75 + (i % 2) * 0.35;
        const wave = 1 + Math.sin(elapsed * 1.5 + i * 0.4) * 0.16;
        const h = Math.max(0.14, pillarBaseHeights[i] * demandScale * wave);
        _dummyObj.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        _dummyObj.rotation.set(0, -angle, 0);
        _dummyObj.scale.set(1, h, 1);
        _dummyObj.updateMatrix();
        pillarMesh.setMatrixAt(i, _dummyObj.matrix);
      }
      pillarMesh.instanceMatrix.needsUpdate = true;

      // Animate rising particles
      for (let i = 0; i < particleCount; i += 1) {
        const meta = particleMeta[i];
        const y = ((meta.yOffset + elapsed * meta.speed) % 2.4) + 0.15;
        const r = meta.radius - y * 0.18;
        const ang = meta.angle + elapsed * 0.2;
        _dummyObj.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
        _dummyObj.rotation.set(0, 0, 0);
        const s = 0.7 + Math.sin((y / 2.55) * Math.PI) * 0.55;
        _dummyObj.scale.setScalar(s);
        _dummyObj.updateMatrix();
        particles.setMatrixAt(i, _dummyObj.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  const activeSpec = AGENT_SPECS.find((a) => a.key === selectedKey) || AGENT_SPECS[0];
  const isDark = variant === 'twin';

  if (webglFailed) {
    return (
      <div
        className={`relative rounded-2xl border overflow-hidden flex flex-col items-center justify-center p-8 text-center ${
          isDark
            ? 'bg-[#0F291E] border-[#26543D] text-[#FAF8F3]'
            : 'bg-gradient-to-br from-[#FAF8F3] via-[#F3EFE6] to-[#FFF1EE] border-[#E5E0D5] text-[#123524]'
        } ${heightClass} ${className}`}
      >
        <Sparkles className="w-8 h-8 text-[#E85D4A] mb-3" />
        <p className="font-display text-xl font-semibold">AABE 2036 Adaptive Core</p>
        <p className="text-sm opacity-80 max-w-sm mt-1">
          8 specialist MSME agents orchestrated around your live business ledger.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-2xl border overflow-hidden select-none ${
        isDark ? 'border-[#25523B] bg-[#0F291E]' : 'border-[#D4CEC1] bg-[#F5EFE6]'
      } ${heightClass} ${className}`}
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal Top Readout (No backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-10 flex items-start justify-between gap-3">
        <div
          className={`pointer-events-auto rounded-xl px-3.5 py-2.5 border max-w-xs ${
            isDark
              ? 'bg-[#0C2118]/92 border-[#2A5C43] text-[#FAF8F3]'
              : 'bg-[#FAF8F3]/92 border-[#D4CEC1] text-[#18221D]'
          }`}
        >
          <p className="text-[11px] font-semibold tracking-wide text-[#E85D4A]">
            {variant === 'twin' ? '3D Digital Twin Simulation' : 'Interactive 3D Orchestrator'}
          </p>
          <p className="font-display text-sm font-semibold mt-0.5">{activeSpec.label}</p>
          <p className={`text-xs mt-0.5 leading-snug ${isDark ? 'text-[#CBE0D4]' : 'text-[#526058]'}`}>
            {activeSpec.role}
          </p>
        </div>

        <span
          className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium border ${
            isDark
              ? 'bg-[#0C2118]/90 border-[#2A5C43] text-[#D5E1DA]'
              : 'bg-[#FAF8F3]/90 border-[#D4CEC1] text-[#526058]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-[#E85D4A]" />
          Drag to orbit · Click any node
        </span>
      </div>

      {/* Collapsible Bottom Control Dock (Zero viewport occlusion) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[calc(100%-24px)] max-w-[540px] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg text-[11px] font-semibold border border-b-0 cursor-pointer ${
            isDark
              ? 'bg-[#0C2118]/95 border-[#2A5C43] text-[#FAF8F3]'
              : 'bg-[#FAF8F3]/95 border-[#D4CEC1] text-[#123524]'
          }`}
        >
          {dockOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          {dockOpen ? 'Hide Controls' : 'Show 3D Controls'}
        </button>

        {dockOpen && (
          <div
            className={`w-full rounded-xl px-3 py-2.5 border flex flex-wrap items-center justify-between gap-2 ${
              isDark
                ? 'bg-[#0C2118]/95 border-[#2A5C43] text-[#FAF8F3]'
                : 'bg-[#FAF8F3]/95 border-[#D4CEC1] text-[#18221D]'
            }`}
          >
            {/* Camera Presets */}
            <div className="flex items-center gap-1">
              {(['overview', 'core', 'top'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === preset
                      ? 'bg-[#E85D4A] text-white'
                      : isDark
                        ? 'text-[#CBE0D4] hover:bg-[#1A4230]'
                        : 'text-[#526058] hover:bg-[#EFEAE0]'
                  }`}
                >
                  {preset === 'overview' ? 'Ecosystem' : preset === 'core' ? 'Core Focus' : 'Orbit View'}
                </button>
              ))}
            </div>

            {/* Agent Focus Shortcuts */}
            <div className="flex items-center gap-1 overflow-x-auto max-w-full">
              {['orchestrator', 'inventory', 'finance', 'prediction'].map((k) => {
                const spec = AGENT_SPECS.find((a) => a.key === k)!;
                const active = selectedKey === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSelectedKey(k)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer border ${
                      active
                        ? 'border-[#E85D4A] text-[#E85D4A] bg-[#E85D4A]/10'
                        : isDark
                          ? 'border-transparent text-[#CBE0D4] hover:border-[#2A5C43]'
                          : 'border-transparent text-[#526058] hover:border-[#D4CEC1]'
                    }`}
                  >
                    {spec.label.split(' ')[0]}
                  </button>
                );
              })}
            </div>

            {/* Spin & Reset */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                aria-label={autoSpin ? 'Pause orbit' : 'Resume orbit'}
                className={`p-1.5 rounded-md cursor-pointer ${
                  isDark ? 'hover:bg-[#1A4230] text-[#FAF8F3]' : 'hover:bg-[#EFEAE0] text-[#123524]'
                }`}
              >
                {autoSpin ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedKey('orchestrator');
                  handleSelectPreset('overview');
                }}
                aria-label="Reset 3D view"
                className={`p-1.5 rounded-md cursor-pointer ${
                  isDark ? 'hover:bg-[#1A4230] text-[#FAF8F3]' : 'hover:bg-[#EFEAE0] text-[#123524]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
