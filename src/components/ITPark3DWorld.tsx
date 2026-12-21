import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Sun,
  Sunset,
} from 'lucide-react';
import type { ITPark, ParkBuilding } from '../data/itParks';
import type { LightingPreset } from '../types/campus';
import { buildITParkScene, type BuiltITPark } from '../three/parkBuilder';

interface ITPark3DWorldProps {
  park: ITPark;
  selectedBuildingId: string | null;
  onSelectBuilding: (building: ParkBuilding) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

type ParkCamPreset = 'overview' | 'street' | 'aerial' | 'gate';

const LIGHTING_CFG: Record<
  LightingPreset,
  {
    bg: string;
    fogNear: number;
    fogFar: number;
    ground: string;
    hemiSky: string;
    hemiGround: string;
    hemiInt: number;
    keyColor: string;
    keyInt: number;
    keyPos: [number, number, number];
    rimColor: string;
    rimInt: number;
    exposure: number;
  }
> = {
  daylight: {
    bg: '#cfe0ee',
    fogNear: 180,
    fogFar: 420,
    ground: '#bcc8d4',
    hemiSky: '#eaf4ff',
    hemiGround: '#6f7e8e',
    hemiInt: 0.78,
    keyColor: '#fff2dc',
    keyInt: 1.75,
    keyPos: [95, 118, 86],
    rimColor: '#9fc5ee',
    rimInt: 0.6,
    exposure: 1.0,
  },
  golden: {
    bg: '#e6cfba',
    fogNear: 170,
    fogFar: 400,
    ground: '#bfaead',
    hemiSky: '#ffd3a3',
    hemiGround: '#5f5552',
    hemiInt: 0.72,
    keyColor: '#ffba73',
    keyInt: 2.0,
    keyPos: [120, 48, 65],
    rimColor: '#7b9ac4',
    rimInt: 0.72,
    exposure: 1.02,
  },
  night: {
    bg: '#0b1220',
    fogNear: 150,
    fogFar: 380,
    ground: '#0f172a',
    hemiSky: '#2e415e',
    hemiGround: '#0b1220',
    hemiInt: 0.62,
    keyColor: '#8ebdf8',
    keyInt: 0.85,
    keyPos: [76, 108, 72],
    rimColor: '#5b9cf2',
    rimInt: 0.68,
    exposure: 1.15,
  },
};

function cameraTargetForPreset(preset: ParkCamPreset): { pos: [number, number, number]; target: [number, number, number] } {
  switch (preset) {
    case 'street':
      return { pos: [26, 16, 78], target: [-10, 6, 8] };
    case 'aerial':
      return { pos: [0, 158, 46], target: [0, 0, 2] };
    case 'gate':
      return { pos: [0, 24, 98], target: [0, 6, 22] };
    case 'overview':
    default:
      return { pos: [98, 78, 114], target: [0, 4, 2] };
  }
}

export const ITPark3DWorld: React.FC<ITPark3DWorldProps> = ({
  park,
  selectedBuildingId,
  onSelectBuilding,
  isExpanded = false,
  onToggleExpand,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [lighting, setLighting] = useState<LightingPreset>('daylight');
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [camPreset, setCamPreset] = useState<ParkCamPreset>('overview');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [notice, setNotice] = useState<string>('');

  const onSelectRef = useRef(onSelectBuilding);
  onSelectRef.current = onSelectBuilding;
  const initParkRef = useRef(park);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    hemi: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    groundMat: THREE.MeshStandardMaterial;
    built: BuiltITPark | null;
    maxAnisotropy: number;
    isSoftwareGl: boolean;
    targetPos: THREE.Vector3 | null;
    targetLook: THREE.Vector3 | null;
    lighting: LightingPreset;
    disposeBuilt: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    const initL = LIGHTING_CFG.daylight;
    scene.background = new THREE.Color(initL.bg);
    scene.fog = new THREE.Fog(initL.bg, initL.fogNear, initL.fogFar);

    const w = Math.max(200, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, w / h, 1, 700);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initL.exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Extended outer ground blending seamlessly into horizon fog
    const groundGeo = new THREE.CircleGeometry(460, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({ color: initL.ground, roughness: 0.94 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    const hemi = new THREE.HemisphereLight(initL.hemiSky, initL.hemiGround, initL.hemiInt);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(initL.keyColor, initL.keyInt);
    keyLight.position.set(...initL.keyPos);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -110;
    keyLight.shadow.camera.right = 110;
    keyLight.shadow.camera.top = 110;
    keyLight.shadow.camera.bottom = -110;
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 340;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.04;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initL.rimColor, initL.rimInt);
    rimLight.position.set(-85, 50, -78);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 28;
    controls.maxDistance = 280;
    controls.maxPolarAngle = Math.PI * 0.482;

    const overview = cameraTargetForPreset('overview');
    camera.position.set(...overview.pos);
    controls.target.set(...overview.target);
    controls.update();

    const disposeBuilt = () => {
      const b = engineRef.current?.built;
      if (b) {
        scene.remove(b.root);
        b.dispose();
        if (engineRef.current) engineRef.current.built = null;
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
      built: null,
      maxAnisotropy,
      isSoftwareGl,
      targetPos: null,
      targetLook: null,
      lighting: 'daylight',
      disposeBuilt,
    };

    const first = buildITParkScene(initParkRef.current, maxAnisotropy);
    scene.add(first.root);
    engineRef.current.built = first;
    first.applyLighting('daylight');

    // Raycast click handler to pick any building directly inside the 3D IT Park
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const eng = engineRef.current;
      if (!eng?.built) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(eng.built.interactables, false);
      if (hits.length > 0) {
        const bid = hits[0].object.userData?.buildingId as string | undefined;
        if (bid) {
          const bld = eng.built.buildingsMap.get(bid);
          if (bld) onSelectRef.current(bld);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onControlStart = () => {
      if (engineRef.current) {
        engineRef.current.targetPos = null;
        engineRef.current.targetLook = null;
      }
    };
    controls.addEventListener('start', onControlStart);

    // Continuous living simulation loop paced with afterDraw on software WebGL
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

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
            frameId = window.setTimeout(cb, 85);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.12, (now - lastTime) / 1000);
      lastTime = now;

      const eng = engineRef.current;
      if (eng) {
        if (playingRef.current) {
          eng.built?.step(dt, speedRef.current);
        }
        if (eng.targetPos && eng.targetLook) {
          if (eng.isSoftwareGl) {
            camera.position.copy(eng.targetPos);
            controls.target.copy(eng.targetLook);
            eng.targetPos = null;
            eng.targetLook = null;
          } else {
            camera.position.lerp(eng.targetPos, 0.12);
            controls.target.lerp(eng.targetLook, 0.12);
            if (camera.position.distanceTo(eng.targetPos) < 0.4) {
              camera.position.copy(eng.targetPos);
              controls.target.copy(eng.targetLook);
              eng.targetPos = null;
              eng.targetLook = null;
            }
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const rw = Math.max(120, Math.floor(entry.contentRect.width));
        const rh = Math.max(120, Math.floor(entry.contentRect.height));
        camera.aspect = rw / rh;
        camera.updateProjectionMatrix();
        renderer.setSize(rw, rh);
      }
    });
    ro.observe(container);

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposeBuilt();
      groundGeo.dispose();
      groundMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      engineRef.current = null;
    };
  }, []);

  // Rebuild entire IT park when user switches parks
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.disposeBuilt();
    const next = buildITParkScene(park, eng.maxAnisotropy);
    eng.scene.add(next.root);
    eng.built = next;
    next.applyLighting(eng.lighting);
    next.setSelectedBuilding(selectedBuildingId);
    const overview = cameraTargetForPreset('overview');
    eng.targetPos = new THREE.Vector3(...overview.pos);
    eng.targetLook = new THREE.Vector3(...overview.target);
    setCamPreset('overview');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [park.id]);

  // Highlight selected building and glide camera softly if requested
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng?.built) return;
    eng.built.setSelectedBuilding(selectedBuildingId);
    if (selectedBuildingId) {
      const bld = eng.built.buildingsMap.get(selectedBuildingId);
      if (bld) {
        const dist = Math.max(58, bld.height * 2.15);
        const dirX = bld.x >= 0 ? 1 : -1;
        const dirZ = bld.z >= 0 ? 1 : 0.82;
        eng.targetPos = new THREE.Vector3(
          bld.x + dirX * dist * 0.72,
          Math.max(30, bld.height * 1.15 + 12),
          bld.z + dirZ * dist * 0.8
        );
        eng.targetLook = new THREE.Vector3(bld.x, bld.height * 0.42, bld.z);
      }
    }
  }, [selectedBuildingId]);

  // Lighting preset updates
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.lighting = lighting;
    const cfg = LIGHTING_CFG[lighting];
    eng.scene.background = new THREE.Color(cfg.bg);
    eng.scene.fog = new THREE.Fog(cfg.bg, cfg.fogNear, cfg.fogFar);
    eng.groundMat.color.set(cfg.ground);
    eng.hemi.color.set(cfg.hemiSky);
    eng.hemi.groundColor.set(cfg.hemiGround);
    eng.hemi.intensity = cfg.hemiInt;
    eng.keyLight.color.set(cfg.keyColor);
    eng.keyLight.intensity = cfg.keyInt;
    eng.keyLight.position.set(...cfg.keyPos);
    eng.rimLight.color.set(cfg.rimColor);
    eng.rimLight.intensity = cfg.rimInt;
    eng.renderer.toneMappingExposure = cfg.exposure;
    eng.scene.environmentIntensity = lighting === 'night' ? 0.25 : lighting === 'golden' ? 0.68 : 0.85;
    eng.built?.applyLighting(lighting);
  }, [lighting]);

  const handleCameraPreset = (preset: ParkCamPreset) => {
    setCamPreset(preset);
    const eng = engineRef.current;
    if (!eng) return;
    const p = cameraTargetForPreset(preset);
    eng.targetPos = new THREE.Vector3(...p.pos);
    eng.targetLook = new THREE.Vector3(...p.target);
  };

  const handleSnapshot = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.renderer.render(eng.scene, eng.camera);
    const a = document.createElement('a');
    a.href = eng.renderer.domElement.toDataURL('image/png');
    a.download = `${park.id}-3d-park.png`;
    a.click();
    setNotice('Saved PNG snapshot');
    window.setTimeout(() => setNotice(''), 2000);
  };

  const isDark = lighting === 'night';

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-slate-200 select-none"
      data-testid="it-park-3d-world"
      data-park={park.id}
      data-playing={playing ? 'true' : 'false'}
      data-lighting={lighting}
    >
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Clean Title & Live Park Summary */}
      <div
        className={`pointer-events-none absolute top-3.5 left-3.5 z-10 max-w-[calc(100%-108px)] sm:max-w-none rounded-lg border px-3 py-2 shadow-sm ${
          isDark
            ? 'border-slate-700 bg-slate-900/92 text-slate-50'
            : 'border-slate-200 bg-white/95 text-slate-900'
        }`}
      >
        <h2 className="truncate text-sm font-semibold tracking-tight whitespace-nowrap">
          {park.shortName}
        </h2>
        <p className={`mt-0.5 truncate text-[11px] font-mono-tabular ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          {park.buildings.length} buildings · {park.vehicleCount} cars · {park.pedestrianCount} people
        </p>
      </div>

      {/* Top-Right Actions */}
      <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleSnapshot}
          aria-label="Export 3D park snapshot"
          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
            isDark
              ? 'border-slate-700 bg-slate-900/92 text-slate-100 hover:bg-slate-800'
              : 'border-slate-200 bg-white/95 text-slate-800 hover:bg-slate-100'
          }`}
        >
          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Snapshot</span>
        </button>

        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Return to split view' : 'Expand 3D park'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 bg-slate-900/92 text-slate-100 hover:bg-slate-800'
                : 'border-slate-200 bg-white/95 text-slate-800 hover:bg-slate-100'
            }`}
          >
            {isExpanded ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
            <span className="hidden sm:inline">{isExpanded ? 'Exit full' : 'Expand'}</span>
          </button>
        )}
      </div>

      {notice && (
        <div role="status" className="pointer-events-none absolute top-14 right-3.5 z-20 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white">
          {notice}
        </div>
      )}

      {/* Sleek Single-Row Collapsible Bottom Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((p) => !p)}
          aria-expanded={dockOpen}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 rounded-t-md border border-slate-700/80 bg-slate-900/92 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 hover:text-white cursor-pointer"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" /> Hide controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" /> Show controls
            </>
          )}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto rounded-lg border border-slate-700/80 bg-slate-900/94 px-2.5 py-1.5 text-slate-100 shadow-lg">
            {/* Play / Pause Traffic & People */}
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause traffic and people' : 'Resume traffic and people'}
              className="inline-flex shrink-0 items-center gap-1 rounded bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
            >
              {playing ? <Pause className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
              {playing ? 'Pause' : 'Play'}
            </button>

            {/* Speed Multiplier */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-slate-800 p-0.5" role="group" aria-label="Simulation speed">
              {[0.5, 1, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded px-1.5 py-1 font-mono-tabular text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    speed === s ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>

            <span className="h-4 w-px shrink-0 bg-slate-700" aria-hidden="true" />

            {/* Lighting */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-slate-800 p-0.5" role="group" aria-label="Park lighting">
              <button
                type="button"
                onClick={() => setLighting('daylight')}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  lighting === 'daylight' ? 'bg-amber-100 text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="h-3 w-3" aria-hidden="true" /> Day
              </button>
              <button
                type="button"
                onClick={() => setLighting('golden')}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  lighting === 'golden' ? 'bg-amber-300 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sunset className="h-3 w-3" aria-hidden="true" /> Golden
              </button>
              <button
                type="button"
                onClick={() => setLighting('night')}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  lighting === 'night' ? 'bg-indigo-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="h-3 w-3" aria-hidden="true" /> Night
              </button>
            </div>

            <span className="h-4 w-px shrink-0 bg-slate-700" aria-hidden="true" />

            {/* Camera Views */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-slate-800 p-0.5" role="group" aria-label="Park camera angle">
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'street', label: 'Street' },
                  { id: 'aerial', label: 'Aerial' },
                  { id: 'gate', label: 'Gate' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCameraPreset(c.id)}
                  className={`rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    camPreset === c.id ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
