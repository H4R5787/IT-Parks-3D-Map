import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Sunset,
} from 'lucide-react';
import type {
  CameraViewPreset,
  Campus,
  LightingPreset,
  ModelMaterialStyle,
} from '../types/campus';
import { buildCampusModel, type BuiltCampusModel } from '../three/buildingBuilder';
import { computeCameraDistanceForBuilding } from '../utils/campusUtils';
import { detectSoftwareWebGL } from '../utils/webglEnv';

interface Campus3DViewerProps {
  campus: Campus;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  extraHeaderAction?: React.ReactNode;
}

const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    bg: string;
    fog: string;
    fogNear: number;
    fogFar: number;
    ground: string;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    keyColor: string;
    keyIntensity: number;
    keyPos: [number, number, number];
    rimColor: string;
    rimIntensity: number;
    rimPos: [number, number, number];
    exposure: number;
  }
> = {
  daylight: {
    bg: '#d4e1ee',
    fog: '#d4e1ee',
    fogNear: 120,
    fogFar: 290,
    ground: '#bcc8d4',
    hemiSky: '#dfedfa',
    hemiGround: '#6c7c8c',
    hemiIntensity: 0.72,
    keyColor: '#fff2de',
    keyIntensity: 1.65,
    keyPos: [62, 74, 52],
    rimColor: '#9fc5ee',
    rimIntensity: 0.62,
    rimPos: [-56, 36, -48],
    exposure: 0.98,
  },
  golden: {
    bg: '#e5cfba',
    fog: '#e5cfba',
    fogNear: 110,
    fogFar: 270,
    ground: '#bfaea0',
    hemiSky: '#ffd3a3',
    hemiGround: '#5f5552',
    hemiIntensity: 0.7,
    keyColor: '#ffba73',
    keyIntensity: 1.95,
    keyPos: [84, 34, 40],
    rimColor: '#7b9ac4',
    rimIntensity: 0.72,
    rimPos: [-60, 28, -44],
    exposure: 1.0,
  },
  night: {
    bg: '#0b1220',
    fog: '#0b1220',
    fogNear: 100,
    fogFar: 260,
    ground: '#0f172a',
    hemiSky: '#2e415e',
    hemiGround: '#0b1220',
    hemiIntensity: 0.58,
    keyColor: '#8ebdf8',
    keyIntensity: 0.78,
    keyPos: [48, 66, 46],
    rimColor: '#5b9cf2',
    rimIntensity: 0.68,
    rimPos: [-52, 32, -46],
    exposure: 1.12,
  },
};

function getCameraOffset(preset: CameraViewPreset, dist: number, height: number): [number, number, number] {
  const targetY = Math.max(4, height * 0.38);
  switch (preset) {
    case 'aerial':
      return [dist * 0.52, dist * 0.92, dist * 0.64];
    case 'front':
      return [0, targetY + dist * 0.14, dist * 1.05];
    case 'side':
      return [dist * 1.08, targetY + dist * 0.18, dist * 0.12];
    case 'hero':
    default:
      return [dist * 0.74, targetY + dist * 0.38, dist * 0.78];
  }
}

export const Campus3DViewer: React.FC<Campus3DViewerProps> = ({
  campus,
  isExpanded = false,
  onToggleExpand,
  extraHeaderAction,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [lighting, setLighting] = useState<LightingPreset>('daylight');
  const [materialStyle, setMaterialStyle] = useState<ModelMaterialStyle>('realistic');
  const [explode, setExplode] = useState<number>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraViewPreset>('hero');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [mountKey, setMountKey] = useState<number>(0);
  const [snapshotNotice, setSnapshotNotice] = useState<string>('');

  // Store reactive refs so WebGLRenderer mounts once and never tears down on HUD updates
  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    hemi: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    groundMat: THREE.MeshStandardMaterial;
    model: BuiltCampusModel | null;
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    requestRender: () => void;
    targetCamPos: THREE.Vector3 | null;
    targetLookAt: THREE.Vector3 | null;
    currentExplode: number;
    desiredExplode: number;
    lighting: LightingPreset;
    style: ModelMaterialStyle;
    disposeModel: () => void;
  } | null>(null);

  const initialCampusRef = useRef<Campus>(campus);

  // Mount Three.js WebGL stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    setContextLost(false);

    const scene = new THREE.Scene();
    const initLight = LIGHTING_CONFIGS.daylight;
    scene.background = new THREE.Color(initLight.bg);
    scene.fog = new THREE.Fog(initLight.fog, initLight.fogNear, initLight.fogFar);

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 500);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'default',
        preserveDrawingBuffer: false,
      });
    } catch {
      setContextLost(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initLight.exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Procedural studio reflection map for crisp architectural glass and brushed aluminum
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Extended infinite-feel ground plane that fades smoothly into horizon fog
    const groundGeo = new THREE.CircleGeometry(360, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initLight.ground),
      roughness: 0.94,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle drafting grid layered slightly above ground for scale reference
    const gridHelper = new THREE.GridHelper(220, 44, 0x94a3b8, 0xcbd5e1);
    gridHelper.position.y = 0.01;
    const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.22;
      m.depthWrite = false;
    });
    scene.add(gridHelper);

    // Warm/cool 3-point lighting rig (1 shadow caster only)
    const hemi = new THREE.HemisphereLight(
      initLight.hemiSky,
      initLight.hemiGround,
      initLight.hemiIntensity
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(initLight.keyColor, initLight.keyIntensity);
    keyLight.position.set(...initLight.keyPos);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -75;
    keyLight.shadow.camera.right = 75;
    keyLight.shadow.camera.top = 75;
    keyLight.shadow.camera.bottom = -75;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 220;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.04;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initLight.rimColor, initLight.rimIntensity);
    rimLight.position.set(...initLight.rimPos);
    scene.add(rimLight);

    // OrbitControls tuned for architecture inspection
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 16;
    controls.maxDistance = 210;
    controls.maxPolarAngle = Math.PI * 0.485;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 70);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const eng = engineRef.current;
        let needsFollowUp = false;

        if (eng) {
          // Smoothly damp explode slider transitions
          if (Math.abs(eng.currentExplode - eng.desiredExplode) > 0.002) {
            if (eng.isSoftwareGl) {
              eng.currentExplode = eng.desiredExplode;
            } else {
              eng.currentExplode = THREE.MathUtils.lerp(eng.currentExplode, eng.desiredExplode, 0.16);
              needsFollowUp = true;
            }
            eng.model?.setExplode(eng.currentExplode);
          }

          // Smoothly damp camera preset transitions unless user grabbed controls
          if (eng.targetCamPos && eng.targetLookAt) {
            if (eng.isSoftwareGl) {
              camera.position.copy(eng.targetCamPos);
              controls.target.copy(eng.targetLookAt);
              eng.targetCamPos = null;
              eng.targetLookAt = null;
            } else {
              camera.position.lerp(eng.targetCamPos, 0.14);
              controls.target.lerp(eng.targetLookAt, 0.14);
              if (
                camera.position.distanceTo(eng.targetCamPos) < 0.25 &&
                controls.target.distanceTo(eng.targetLookAt) < 0.2
              ) {
                camera.position.copy(eng.targetCamPos);
                controls.target.copy(eng.targetLookAt);
                eng.targetCamPos = null;
                eng.targetLookAt = null;
              } else {
                needsFollowUp = true;
              }
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsFollowUp) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    // Cancel any scripted camera transition immediately when the user drags/zooms
    const handleControlStart = () => {
      if (engineRef.current) {
        engineRef.current.targetCamPos = null;
        engineRef.current.targetLookAt = null;
      }
    };
    const handleControlChange = () => requestRender();
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // WebGL context loss safety
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const disposeModel = () => {
      const current = engineRef.current?.model;
      if (current) {
        scene.remove(current.root);
        current.dispose();
        if (engineRef.current) engineRef.current.model = null;
      }
    };

    engineRef.current = {
      scene,
      camera,
      renderer,
      controls,
      hemi,
      keyLight,
      rimLight,
      groundMat,
      model: null,
      isSoftwareGl,
      maxAnisotropy,
      requestRender,
      targetCamPos: null,
      targetLookAt: null,
      currentExplode: 0,
      desiredExplode: 0,
      lighting: 'daylight',
      style: 'realistic',
      disposeModel,
    };

    // Build initial campus model
    const firstModel = buildCampusModel(initialCampusRef.current, maxAnisotropy);
    scene.add(firstModel.root);
    engineRef.current.model = firstModel;
    firstModel.applyStyle('realistic', 'daylight');

    const initDist = computeCameraDistanceForBuilding(
      firstModel.footprintSize.width,
      firstModel.footprintSize.depth,
      firstModel.footprintSize.height
    );
    const [cx, cy, cz] = getCameraOffset('hero', initDist, firstModel.footprintSize.height);
    camera.position.set(cx, cy, cz);
    controls.target.set(0, Math.max(4, firstModel.footprintSize.height * 0.36), 0);
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    // Observe container resize so split/full-screen toggles resize crisply
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(120, Math.floor(entry.contentRect.width));
        const h = Math.max(120, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    ro.observe(container);

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      disposeModel();
      groundGeo.dispose();
      groundMat.dispose();
      gridHelper.geometry.dispose();
      gridMats.forEach((m) => m.dispose());
      envTex.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, [mountKey]);

  // Swap 3D building geometry when the selected campus changes
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    eng.disposeModel();
    const built = buildCampusModel(campus, eng.maxAnisotropy);
    eng.scene.add(built.root);
    eng.model = built;
    eng.currentExplode = 0;
    eng.desiredExplode = 0;
    setExplode(0);
    built.applyStyle(eng.style, eng.lighting);
    built.setExplode(0);

    const dist = computeCameraDistanceForBuilding(
      built.footprintSize.width,
      built.footprintSize.depth,
      built.footprintSize.height
    );
    const [cx, cy, cz] = getCameraOffset(cameraPreset, dist, built.footprintSize.height);
    eng.targetCamPos = new THREE.Vector3(cx, cy, cz);
    eng.targetLookAt = new THREE.Vector3(0, Math.max(4, built.footprintSize.height * 0.36), 0);
    eng.requestRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campus.id]);

  // Apply lighting preset and background/fog harmony
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.lighting = lighting;

    const cfg = LIGHTING_CONFIGS[lighting];
    const isBlueprint = materialStyle === 'blueprint';
    const bgHex = isBlueprint ? '#0b1d36' : cfg.bg;
    const groundHex = isBlueprint ? '#09182e' : cfg.ground;

    eng.scene.background = new THREE.Color(bgHex);
    eng.scene.fog = new THREE.Fog(bgHex, cfg.fogNear, cfg.fogFar);
    eng.groundMat.color.set(groundHex);
    eng.hemi.color.set(cfg.hemiSky);
    eng.hemi.groundColor.set(cfg.hemiGround);
    eng.hemi.intensity = isBlueprint ? 1.15 : cfg.hemiIntensity;
    eng.keyLight.color.set(cfg.keyColor);
    eng.keyLight.intensity = isBlueprint ? 1.4 : cfg.keyIntensity;
    eng.keyLight.position.set(...cfg.keyPos);
    eng.rimLight.color.set(cfg.rimColor);
    eng.rimLight.intensity = cfg.rimIntensity;
    eng.rimLight.position.set(...cfg.rimPos);
    eng.renderer.toneMappingExposure = cfg.exposure;

    eng.model?.applyLighting(lighting, materialStyle);
    eng.requestRender();
  }, [lighting, materialStyle]);

  // Apply model material style (Realistic / Maquette / Blueprint)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.style = materialStyle;
    eng.model?.applyStyle(materialStyle, lighting);
    eng.requestRender();
  }, [materialStyle, lighting]);

  // Apply floor explode slider
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.desiredExplode = explode;
    eng.requestRender();
  }, [explode]);

  // Move camera to selected preset
  const handleSelectCamera = (preset: CameraViewPreset) => {
    setCameraPreset(preset);
    const eng = engineRef.current;
    if (!eng || !eng.model) return;
    const dist = computeCameraDistanceForBuilding(
      eng.model.footprintSize.width,
      eng.model.footprintSize.depth,
      eng.model.footprintSize.height
    );
    const [cx, cy, cz] = getCameraOffset(preset, dist, eng.model.footprintSize.height);
    eng.targetCamPos = new THREE.Vector3(cx, cy, cz);
    eng.targetLookAt = new THREE.Vector3(0, Math.max(4, eng.model.footprintSize.height * 0.36), 0);
    eng.requestRender();
  };

  // Export crisp PNG snapshot of current 3D view
  const handleSnapshot = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.renderer.render(eng.scene, eng.camera);
    const dataUrl = eng.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${campus.id}-3d-model.png`;
    a.click();
    setSnapshotNotice('Saved PNG snapshot');
    window.setTimeout(() => setSnapshotNotice(''), 2200);
  };

  // Keyboard shortcut 'H' to toggle controls dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isDarkStage = lighting === 'night' || materialStyle === 'blueprint';

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-slate-200 select-none"
      data-testid="campus-3d-viewer"
      data-campus={campus.id}
      data-lighting={lighting}
      data-style={materialStyle}
    >
      {/* Isolated WebGL canvas host */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* WebGL context lost graceful fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/92 p-6 text-center text-white backdrop-blur-sm">
          <div className="max-w-xs space-y-3">
            <p className="text-sm font-semibold tracking-tight">3D viewport paused</p>
            <p className="text-xs leading-relaxed text-slate-300">
              Your browser reclaimed the graphics context while rendering multiple 3D views. Restore the viewport to continue.
            </p>
            <button
              type="button"
              onClick={() => setMountKey((k) => k + 1)}
              className="inline-flex h-8 items-center justify-center rounded-md bg-sky-500 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
            >
              Restore 3D view
            </button>
          </div>
        </div>
      )}

      {/* Collision-Free Top Overlay Bar */}
      <div className="pointer-events-none absolute inset-x-3 top-3 sm:inset-x-4 sm:top-4 z-10 flex items-start justify-between gap-2">
        <div
          className={`pointer-events-none min-w-0 max-w-sm rounded-xl border px-3.5 py-2.5 backdrop-blur-md shadow-xl transition-colors duration-200 ${
            isDarkStage
              ? 'border-white/14 bg-slate-950/76 text-slate-50'
              : 'border-slate-900/10 bg-white/90 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: campus.brandColor }}
              aria-hidden="true"
            />
            <h2 className="truncate text-[13.5px] font-semibold tracking-tight whitespace-nowrap">
              {campus.shortLabel}
            </h2>
          </div>
          <p
            className={`mt-0.5 truncate text-[10.5px] font-mono-tabular ${
              isDarkStage ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            {campus.dimensions.floors} floors · {campus.dimensions.height}m · {campus.dimensions.wings} {campus.dimensions.wings === 1 ? 'tower' : 'wings'}
          </p>
        </div>

        {/* Top-Right Compact Stage Actions */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          {extraHeaderAction}

          <button
            type="button"
            onClick={handleSnapshot}
            aria-label="Export 3D model snapshot"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium backdrop-blur-md shadow-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDarkStage
                ? 'border-white/14 bg-slate-950/76 text-slate-100 hover:bg-slate-900'
                : 'border-slate-900/10 bg-white/90 text-slate-800 hover:bg-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Snapshot</span>
          </button>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={isExpanded ? 'Return to split view' : 'Expand 3D studio'}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium backdrop-blur-md shadow-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkStage
                  ? 'border-white/14 bg-slate-950/76 text-slate-100 hover:bg-slate-900'
                  : 'border-slate-900/10 bg-white/90 text-slate-800 hover:bg-white'
              }`}
            >
              {isExpanded ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isExpanded ? 'Exit' : 'Expand'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Transient confirmation notice */}
      {snapshotNotice && (
        <div
          role="status"
          className="pointer-events-none absolute top-16 right-4 z-20 rounded-md border border-white/12 bg-slate-950/88 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md shadow-lg"
        >
          {snapshotNotice}
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          aria-expanded={dockOpen}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 rounded-md border border-white/12 bg-slate-950/72 px-2.5 py-0.5 text-[10.5px] font-medium text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-900 hover:text-white cursor-pointer"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
              Hide controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
              Controls
            </>
          )}
        </button>

        {dockOpen && (
          <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-2 overflow-x-auto rounded-xl border border-white/14 bg-slate-950/82 px-2.5 py-1.5 text-slate-100 shadow-2xl backdrop-blur-md flex-nowrap">
            {/* Exploded Floors Slider */}
            <label className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-200 whitespace-nowrap shrink-0">
              <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={explode}
                onChange={(e) => setExplode(parseFloat(e.target.value))}
                aria-label="Explode building floors"
                className="studio-slider w-16"
              />
              <span className="w-7 text-right font-mono-tabular text-[10px] text-slate-300">
                {Math.round(explode * 100)}%
              </span>
            </label>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            {/* Material Style Switch */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Model finish">
              {(
                [
                  { id: 'realistic', label: 'Glass' },
                  { id: 'maquette', label: 'Maquette' },
                  { id: 'blueprint', label: 'Blueprint' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMaterialStyle(item.id)}
                  className={`rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    materialStyle === item.id
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            {/* Lighting Presets */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Lighting preset">
              <button
                type="button"
                onClick={() => setLighting('daylight')}
                aria-label="Daylight lighting"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lighting === 'daylight'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="h-3 w-3" aria-hidden="true" />
                Day
              </button>
              <button
                type="button"
                onClick={() => setLighting('golden')}
                aria-label="Golden hour lighting"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lighting === 'golden'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sunset className="h-3 w-3" aria-hidden="true" />
                Golden
              </button>
              <button
                type="button"
                onClick={() => setLighting('night')}
                aria-label="Night lighting"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lighting === 'night'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="h-3 w-3" aria-hidden="true" />
                Night
              </button>
            </div>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            {/* Camera Angle Presets */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Camera angle">
              {(
                [
                  { id: 'hero', label: 'Hero' },
                  { id: 'aerial', label: 'Aerial' },
                  { id: 'front', label: 'Front' },
                  { id: 'side', label: 'Side' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => handleSelectCamera(v.id)}
                  className={`rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === v.id
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
