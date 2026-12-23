import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Sunset,
} from 'lucide-react';
import type { LightingPreset } from '../types/campus';
import type { OsmBuildingFeature } from '../types/osmPark';
import type { VerifiedParkMeta } from '../data/osmParks';
import {
  buildExactOsmBuildingModel,
  type BuiltExactOsmModel,
  type ExactBuildingViewMode,
} from '../three/osmExactBuildingBuilder';
import { buildGoogleMapsUrl, computeCameraDistanceForBuilding } from '../utils/campusUtils';
import { detectSoftwareWebGL } from '../utils/webglEnv';

type StudioCamPreset = 'hero' | 'inside' | 'plan' | 'lobby' | 'side' | 'roof';

interface OsmBuilding3DStudioProps {
  feature: OsmBuildingFeature;
  parkMeta: VerifiedParkMeta;
  onBackToMap: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  hideBackButton?: boolean;
  extraHeaderAction?: React.ReactNode;
}

const LIGHT_CFG: Record<
  LightingPreset,
  { bg: string; ground: string; hemiSky: string; hemiGround: string; hemiI: number; keyCol: string; keyI: number; keyPos: [number, number, number]; rimCol: string; rimI: number; exp: number }
> = {
  daylight: {
    bg: '#b9cadb',
    ground: '#96a5b5',
    hemiSky: '#e8f3ff',
    hemiGround: '#546478',
    hemiI: 0.86,
    keyCol: '#fff4e0',
    keyI: 1.78,
    keyPos: [95, 118, -78],
    rimCol: '#9bc4ee',
    rimI: 0.68,
    exp: 1.02,
  },
  golden: {
    bg: '#e6d0bb',
    ground: '#bfaea0',
    hemiSky: '#ffd3a3',
    hemiGround: '#5f5552',
    hemiI: 0.75,
    keyCol: '#ffbc75',
    keyI: 1.98,
    keyPos: [120, 48, -50],
    rimCol: '#7b9ac4',
    rimI: 0.72,
    exp: 1.02,
  },
  night: {
    bg: '#0b1220',
    ground: '#0f172a',
    hemiSky: '#2e415e',
    hemiGround: '#0b1220',
    hemiI: 0.62,
    keyCol: '#8ebdf8',
    keyI: 0.85,
    keyPos: [76, 88, -68],
    rimCol: '#60a5fa',
    rimI: 0.72,
    exp: 1.15,
  },
};

function getPresetPose(
  preset: StudioCamPreset,
  m: BuiltExactOsmModel,
  sliceFloor: number | null,
  explodeFactor = 0.46
): { pos: [number, number, number]; target: [number, number, number] } {
  const maxSpan = Math.max(m.widthM, m.depthM);
  const maxGap = m.levels >= 20 ? 3.2 : Math.max(7.2, m.floorHeightM * 2.1);
  const gap = sliceFloor !== null && sliceFloor === 0 ? 0 : explodeFactor * maxGap;
  const effectiveLevels = sliceFloor !== null ? Math.min(m.levels, sliceFloor + 1) : m.levels;
  const effectiveHeight = m.heightM * (effectiveLevels / Math.max(1, m.levels)) + Math.max(0, effectiveLevels - 1) * gap;
  const dist = Math.max(
    computeCameraDistanceForBuilding(m.widthM, m.depthM, effectiveHeight),
    maxSpan * 1.38 + effectiveHeight * 0.45,
    effectiveHeight * 1.56
  );
  const focusY =
    sliceFloor !== null
      ? Math.min(effectiveHeight, (sliceFloor * m.floorHeightM + m.lobbyHeightM * 0.5) + sliceFloor * gap)
      : Math.max(8, effectiveHeight * 0.48);
  switch (preset) {
    case 'plan':
      return {
        pos: [0.01, Math.max(maxSpan * 1.72, focusY + 55), 0.01],
        target: [0, focusY * 0.55, 0],
      };
    case 'lobby':
      return {
        pos: [m.widthM * 0.62 + 18, m.lobbyHeightM * 1.2 + 4, -(m.depthM * 0.62 + 18)],
        target: [0, m.lobbyHeightM * 0.5, 0],
      };
    case 'inside':
      return {
        pos: [m.corePos.x + Math.min(36, m.widthM * 0.36), Math.max(10, focusY + 12), m.corePos.z - Math.min(42, m.depthM * 0.42)],
        target: [m.corePos.x, Math.max(2, focusY - 2), m.corePos.z],
      };
    case 'side':
      return {
        pos: [dist * 1.15, focusY + dist * 0.14, 4],
        target: [0, focusY, 0],
      };
    case 'roof':
      return {
        pos: [dist * 0.58, effectiveHeight + dist * 0.52, -(dist * 0.58)],
        target: [0, effectiveHeight * 0.85, 0],
      };
    case 'hero':
    default:
      return {
        pos: [dist * 0.66, focusY + dist * (m.levels >= 20 ? 0.34 : 0.6), -(dist * 0.72)],
        target: [0, focusY * (m.levels >= 20 ? 0.96 : 0.88), 0],
      };
  }
}

export const OsmBuilding3DStudio: React.FC<OsmBuilding3DStudioProps> = ({
  feature,
  parkMeta,
  onBackToMap,
  isExpanded = false,
  onToggleExpand,
  hideBackButton = false,
  extraHeaderAction,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<ExactBuildingViewMode>('cutaway');
  const [lighting, setLighting] = useState<LightingPreset>('daylight');
  const [explode, setExplode] = useState<number>(feature.properties.levels >= 20 ? 0 : 0.46);
  const [sliceFloor, setSliceFloor] = useState<number | null>(null);
  const [camPreset, setCamPreset] = useState<StudioCamPreset>('hero');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [stats, setStats] = useState({ desks: 0, rooms: 0, roof: 0, levels: feature.properties.levels });
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [mountKey, setMountKey] = useState<number>(0);
  const [notice, setNotice] = useState('');

  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    hemi: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    groundMat: THREE.MeshStandardMaterial;
    model: BuiltExactOsmModel | null;
    isSoftwareGl: boolean;
    maxAniso: number;
    requestRender: () => void;
    targetPos: THREE.Vector3 | null;
    targetLook: THREE.Vector3 | null;
    currentExplode: number;
    desiredExplode: number;
    disposeModel: () => void;
  } | null>(null);

  const initialFeatureRef = useRef(feature);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    setContextLost(false);

    const scene = new THREE.Scene();
    const lc = LIGHT_CFG.daylight;
    scene.background = new THREE.Color(lc.bg);
    scene.fog = new THREE.Fog(lc.bg, 420, 1200);

    const w = Math.max(200, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.5, 1600);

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
    renderer.toneMappingExposure = lc.exp;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const groundGeo = new THREE.CircleGeometry(650, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({ color: lc.ground, roughness: 0.94, metalness: 0.02 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.18;
    ground.receiveShadow = true;
    scene.add(ground);

    const hemi = new THREE.HemisphereLight(lc.hemiSky, lc.hemiGround, lc.hemiI);
    const keyLight = new THREE.DirectionalLight(lc.keyCol, lc.keyI);
    keyLight.position.set(...lc.keyPos);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -140;
    keyLight.shadow.camera.right = 140;
    keyLight.shadow.camera.top = 140;
    keyLight.shadow.camera.bottom = -140;
    const rimLight = new THREE.DirectionalLight(lc.rimCol, lc.rimI);
    rimLight.position.set(-90, 56, 86);
    scene.add(hemi, keyLight, rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 12;
    controls.maxDistance = 900;
    controls.maxPolarAngle = Math.PI * 0.49;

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
        let followUp = false;
        if (eng) {
          if (Math.abs(eng.currentExplode - eng.desiredExplode) > 0.002) {
            if (eng.isSoftwareGl) {
              eng.currentExplode = eng.desiredExplode;
            } else {
              eng.currentExplode = THREE.MathUtils.lerp(eng.currentExplode, eng.desiredExplode, 0.18);
              followUp = true;
            }
            eng.model?.setExplode(eng.currentExplode);
          }
          if (eng.targetPos && eng.targetLook) {
            if (eng.isSoftwareGl) {
              camera.position.copy(eng.targetPos);
              controls.target.copy(eng.targetLook);
              eng.targetPos = null;
              eng.targetLook = null;
            } else {
              camera.position.lerp(eng.targetPos, 0.16);
              controls.target.lerp(eng.targetLook, 0.16);
              if (camera.position.distanceTo(eng.targetPos) < 0.35) {
                camera.position.copy(eng.targetPos);
                controls.target.copy(eng.targetLook);
                eng.targetPos = null;
                eng.targetLook = null;
              } else {
                followUp = true;
              }
            }
          }
        }
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty || followUp) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const onStart = () => {
      if (engineRef.current) {
        engineRef.current.targetPos = null;
        engineRef.current.targetLook = null;
      }
    };
    const onChange = () => requestRender();
    controls.addEventListener('start', onStart);
    controls.addEventListener('change', onChange);

    const disposeModel = () => {
      const m = engineRef.current?.model;
      if (m) {
        scene.remove(m.root);
        m.dispose();
        if (engineRef.current) engineRef.current.model = null;
      }
    };

    const initExplode = initialFeatureRef.current.properties.levels >= 20 ? 0 : 0.46;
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
      maxAniso,
      requestRender,
      targetPos: null,
      targetLook: null,
      currentExplode: initExplode,
      desiredExplode: initExplode,
      disposeModel,
    };

    const first = buildExactOsmBuildingModel(initialFeatureRef.current, maxAniso);
    first.setViewMode('cutaway');
    first.setExplode(initExplode);
    first.setLighting('daylight');
    scene.add(first.root);
    engineRef.current.model = first;
    setExplode(initExplode);
    setStats({
      desks: first.deskCountPerFloor,
      rooms: first.meetingRoomCount,
      roof: first.roofUnitCount,
      levels: first.levels,
    });
    const pose = getPresetPose('hero', first, null, initExplode);
    camera.position.set(...pose.pos);
    controls.target.set(...pose.target);
    controls.update();

    requestRender();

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

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nw = Math.max(120, Math.floor(entry.contentRect.width));
        const nh = Math.max(120, Math.floor(entry.contentRect.height));
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
        requestRender();
      }
    });
    ro.observe(container);

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('change', onChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      disposeModel();
      groundGeo.dispose();
      groundMat.dispose();
      envTex.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      engineRef.current = null;
    };
  }, [mountKey]);

  // Rebuild model when switching selected building
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.disposeModel();
    const built = buildExactOsmBuildingModel(feature, eng.maxAniso);
    const nextExplode = built.levels >= 20 ? 0 : 0.46;
    built.setViewMode(viewMode);
    built.setLighting(lighting);
    built.setSliceFloor(null);
    built.setExplode(nextExplode);
    eng.scene.add(built.root);
    eng.model = built;
    eng.currentExplode = nextExplode;
    eng.desiredExplode = nextExplode;
    setExplode(nextExplode);
    setSliceFloor(null);
    setStats({
      desks: built.deskCountPerFloor,
      rooms: built.meetingRoomCount,
      roof: built.roofUnitCount,
      levels: built.levels,
    });
    const pose = getPresetPose('hero', built, null, nextExplode);
    eng.targetPos = new THREE.Vector3(...pose.pos);
    eng.targetLook = new THREE.Vector3(...pose.target);
    eng.requestRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feature.properties.id]);

  // Sync view mode
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !eng.model) return;
    const isBP = viewMode === 'blueprint';
    const lc = LIGHT_CFG[lighting];
    const bgHex = isBP ? '#0a1b33' : lc.bg;
    eng.scene.background = new THREE.Color(bgHex);
    eng.scene.fog = new THREE.Fog(bgHex, 420, 1200);
    eng.groundMat.color.set(isBP ? '#071426' : lc.ground);
    eng.model.setViewMode(viewMode);
    eng.requestRender();
  }, [viewMode, lighting]);

  // Sync lighting
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const lc = LIGHT_CFG[lighting];
    const isBP = viewMode === 'blueprint';
    const bgHex = isBP ? '#0a1b33' : lc.bg;
    eng.scene.background = new THREE.Color(bgHex);
    eng.scene.fog = new THREE.Fog(bgHex, 420, 1200);
    eng.groundMat.color.set(isBP ? '#071426' : lc.ground);
    eng.hemi.color.set(lc.hemiSky);
    eng.hemi.groundColor.set(lc.hemiGround);
    eng.hemi.intensity = lc.hemiI;
    eng.keyLight.color.set(lc.keyCol);
    eng.keyLight.intensity = lc.keyI;
    eng.keyLight.position.set(...lc.keyPos);
    eng.rimLight.color.set(lc.rimCol);
    eng.rimLight.intensity = lc.rimI;
    eng.renderer.toneMappingExposure = lc.exp;
    eng.model?.setLighting(lighting);
    eng.requestRender();
  }, [lighting, viewMode]);

  // Sync explode
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.desiredExplode = explode;
    eng.requestRender();
  }, [explode]);

  // Sync floor slicer
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !eng.model) return;
    eng.model.setSliceFloor(sliceFloor);
    eng.requestRender();
  }, [sliceFloor]);

  const handleCam = (preset: StudioCamPreset) => {
    setCamPreset(preset);
    const eng = engineRef.current;
    if (!eng || !eng.model) return;
    if (preset === 'plan' && sliceFloor === null && eng.model.levels >= 2) {
      // Automatically peel top half off in Plan view so you immediately see inside the desks!
      setSliceFloor(Math.min(1, eng.model.levels - 1));
      setExplode(0);
    }
    const nextSlice = preset === 'plan' && sliceFloor === null && eng.model.levels >= 2 ? 1 : sliceFloor;
    const nextExplode = preset === 'plan' && sliceFloor === null && eng.model.levels >= 2 ? 0 : explode;
    const pose = getPresetPose(preset, eng.model, nextSlice, nextExplode);
    eng.targetPos = new THREE.Vector3(...pose.pos);
    eng.targetLook = new THREE.Vector3(...pose.target);
    eng.requestRender();
  };

  const handleSnapshot = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.renderer.render(eng.scene, eng.camera);
    const url = eng.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(feature.properties.name || 'building').toLowerCase().replace(/\s+/g, '-')}-interior-3d.png`;
    a.click();
    setNotice('Saved PNG snapshot');
    window.setTimeout(() => setNotice(''), 2200);
  };

  const props = feature.properties;
  const isDark = lighting === 'night' || viewMode === 'blueprint';

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-slate-900 select-none"
      data-testid="osm-building-3d-studio"
      data-building={props.id}
      data-view-mode={viewMode}
    >
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/92 p-6 text-center text-white backdrop-blur-sm">
          <div className="max-w-xs space-y-3">
            <p className="text-sm font-semibold tracking-tight">3D viewport paused</p>
            <p className="text-xs leading-relaxed text-slate-300">
              Your browser reclaimed the graphics context while rendering multiple 3D views. Restore the building studio to continue.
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

      {/* Non-overlapping Top Overlay Bar */}
      <div className="pointer-events-none absolute inset-x-3 top-3 sm:inset-x-4 sm:top-4 z-10 flex items-start justify-between gap-2">
        {/* Top-Left Building Spec Badge */}
        <div
          className={`pointer-events-none min-w-0 max-w-sm rounded-xl border px-3.5 py-2.5 backdrop-blur-md shadow-xl transition-colors duration-200 ${
            isDark
              ? 'border-white/14 bg-slate-950/76 text-slate-50'
              : 'border-slate-900/10 bg-white/90 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: props.color }}
              aria-hidden="true"
            />
            <h2 className="truncate text-[13.5px] font-semibold tracking-tight whitespace-nowrap">
              {Array.from(
                new Set(
                  (props.name || 'Mapped Building')
                    .split(' · ')
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              ).join(' · ')}{' '}
              · 3D Interior
            </h2>
          </div>
          <p className={`mt-0.5 truncate text-[10.5px] font-mono-tabular ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {props.widthM}×{props.depthM}m · {stats.levels} fl · {stats.desks} desks/fl · {stats.rooms} rooms · {stats.roof} roof units
          </p>
        </div>

        {/* Top-Right Studio Actions */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          {extraHeaderAction}

          {!hideBackButton && (
            <button
              type="button"
              onClick={onBackToMap}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-950/90 px-3 text-[11px] font-medium text-white border border-white/14 backdrop-blur-md shadow-xl transition-colors hover:bg-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to map
            </button>
          )}

          <button
            type="button"
            onClick={handleSnapshot}
            aria-label="Export 3D building snapshot"
            className={`hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium backdrop-blur-md shadow-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDark
                ? 'border-white/14 bg-slate-950/76 text-slate-100 hover:bg-slate-900'
                : 'border-slate-900/10 bg-white/90 text-slate-800 hover:bg-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            Snapshot
          </button>

          <a
            href={buildGoogleMapsUrl(props.cy, props.cx, `${props.name} ${parkMeta.shortName}`)}
            target="_blank"
            rel="noopener noreferrer"
            className={`hidden md:inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium backdrop-blur-md shadow-xl transition-colors whitespace-nowrap shrink-0 ${
              isDark
                ? 'border-white/14 bg-slate-950/76 text-slate-100 hover:bg-slate-900'
                : 'border-slate-900/10 bg-white/90 text-slate-800 hover:bg-white'
            }`}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Google Maps
          </a>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={isExpanded ? 'Exit full screen' : 'Expand 3D interior'}
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium backdrop-blur-md shadow-xl transition-colors shrink-0 cursor-pointer ${
                isDark
                  ? 'border-white/14 bg-slate-950/76 text-slate-100 hover:bg-slate-900'
                  : 'border-slate-900/10 bg-white/90 text-slate-800 hover:bg-white'
              }`}
            >
              {isExpanded ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div role="status" className="pointer-events-none absolute top-16 right-4 z-20 rounded-md border border-white/12 bg-slate-950/88 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md shadow-lg">
          {notice}
        </div>
      )}

      {/* Single-Row Collapsible Bottom Control Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((p) => !p)}
          aria-expanded={dockOpen}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 rounded-md border border-white/12 bg-slate-950/72 px-2.5 py-0.5 text-[10.5px] font-medium text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-900 hover:text-white cursor-pointer"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" /> Hide controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" /> Controls
            </>
          )}
        </button>

        {dockOpen && (
          <div className="no-scrollbar pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-white/14 bg-slate-950/82 px-2 py-1 text-slate-100 shadow-2xl backdrop-blur-md">
            {/* Explode Floors */}
            <label className="flex shrink-0 items-center gap-1 text-[10px] font-medium text-slate-200 whitespace-nowrap">
              <Layers className="h-3 w-3 text-sky-400" aria-hidden="true" />
              <span className="hidden sm:inline">Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={explode}
                onChange={(e) => setExplode(parseFloat(e.target.value))}
                aria-label="Explode building floors"
                className="studio-slider w-11"
              />
              <span className="w-6 text-right font-mono-tabular text-[10px] text-slate-300">
                {Math.round(explode * 100)}%
              </span>
            </label>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            {/* Floor Slicer */}
            <label className="flex shrink-0 items-center gap-1 text-[10px] font-medium text-slate-200 whitespace-nowrap">
              <span>Fl</span>
              <select
                aria-label="Slice building up to floor"
                value={sliceFloor === null ? 'all' : String(sliceFloor)}
                onChange={(e) => {
                  const v = e.target.value;
                  setSliceFloor(v === 'all' ? null : parseInt(v, 10));
                }}
                className="rounded-md bg-white/8 px-1 py-1 text-[10px] text-slate-100 focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-slate-900 text-white">All ({stats.levels})</option>
                <option value="0" className="bg-slate-900 text-white">Lobby</option>
                {Array.from({ length: Math.max(0, stats.levels - 1) }).map((_, i) => (
                  <option key={i + 1} value={String(i + 1)} className="bg-slate-900 text-white">
                    F1–{i + 2}
                  </option>
                ))}
              </select>
            </label>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            {/* Facade / Interior View Mode */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Building facade view">
              {(
                [
                  { id: 'cutaway', label: 'Cut' },
                  { id: 'glass', label: 'Glass' },
                  { id: 'xray', label: 'X-Ray' },
                  { id: 'blueprint', label: 'BP' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`rounded-md px-1.5 py-1 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === m.id ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            {/* Lighting */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Lighting">
              <button
                type="button"
                onClick={() => setLighting('daylight')}
                aria-label="Daylight"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  lighting === 'daylight' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="h-3 w-3" aria-hidden="true" /> Day
              </button>
              <button
                type="button"
                onClick={() => setLighting('golden')}
                aria-label="Golden hour"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  lighting === 'golden' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sunset className="h-3 w-3" aria-hidden="true" /> Gold
              </button>
              <button
                type="button"
                onClick={() => setLighting('night')}
                aria-label="Night"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  lighting === 'night' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="h-3 w-3" aria-hidden="true" /> Night
              </button>
            </div>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            {/* Camera Angles */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Camera angle">
              {(
                [
                  { id: 'hero', label: 'Hero' },
                  { id: 'inside', label: 'In' },
                  { id: 'lobby', label: 'Lobby' },
                  { id: 'plan', label: 'Plan' },
                  { id: 'roof', label: 'Roof' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCam(c.id)}
                  className={`rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    camPreset === c.id ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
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
