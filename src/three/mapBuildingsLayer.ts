import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as maplibregl from 'maplibre-gl';
import type { LightingPreset } from '../types/campus';
import type { OsmBuildingFeature, OsmParkDataset } from '../types/osmPark';
import {
  computeBuildingInteriorLayout,
  ensureCCW,
  pointInPolygon2D,
  type Vec2,
} from '../utils/osmBuildingGeometry';
import {
  classifyBuildingStructure,
  computeFootprintPrincipalAxis,
} from '../utils/buildingStructure';
import {
  createArchitecturalFacade,
  createHelipadTexture,
  createInteriorFloorTexture,
  createParkingDeckTexture,
  createRoofMembraneTexture,
  createSolarPanelTexture,
  type ArchitecturalFacadeSet,
  type FacadeArchetype,
} from './osmFacadeTextures';
import {
  applyActorLighting,
  applyTrainLighting,
  createHumanRig,
  createSharedActorAssets,
  createTrainCoachAssets,
  createTrainCoachMesh,
  createVehicleMesh,
  orientVehicleMesh,
  updateHumanWalkPose,
  type ArticulatedHumanRig,
  type SharedActorAssets,
  type TrainCoachAssets,
} from './mapActors3D';
import type { MapPedestrian, MapVehicle } from '../utils/mapTraffic';
import type { MapTrain, TransitCorridor } from '../utils/mapTransit';

export type MapFacadeMode = 'glass' | 'cutaway' | 'xray';

const ALL_FACADE_ARCHETYPES: FacadeArchetype[] = [
  'it_blue',
  'it_teal',
  'office_stone',
  'retail_glass',
  'lobby',
  'itpl_phase1',
  'itpl_victor',
  'itpl_sez_silver',
  'itpl_vivanta',
  'itpl_retail',
  'red_sandstone',
  'google_emerald',
  'amazon_slate',
  'oracle_charcoal',
  'apartments_warm',
  'industrial_metal',
  'data_center',
  'institutional',
  'parking_deck',
  'station_canopy',
  'sky_glass_dark',
];

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Keep only position, normal, uv so mergeGeometries never mismatches attributes
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function safeMerge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (geos.length === 0) return null;
  if (geos.length === 1) return geos[0];
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged;
}

function createWallBandGeometry(
  edges: ReturnType<typeof computeBuildingInteriorLayout>['edges'],
  y0: number,
  y1: number,
  tileU = 13.0,
  tileV = 7.8,
  outsetM = 0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const h = y1 - y0;
  const vTop = h / tileV;

  for (const e of edges) {
    const ox = e.nx * outsetM;
    const oz = e.nz * outsetM;
    const ax = e.x0 + ox;
    const az = e.z0 + oz;
    const bx = e.x1 + ox;
    const bz = e.z1 + oz;
    const uEnd = e.len / tileU;

    // Outward-facing CCW quad in local (East, Up, North)
    // Tri 1: A, D, C
    positions.push(
      ax, y0, az,
      ax, y1, az,
      bx, y1, bz
    );
    // Tri 2: A, C, B
    positions.push(
      ax, y0, az,
      bx, y1, bz,
      bx, y0, bz
    );
    for (let i = 0; i < 6; i++) {
      normals.push(e.nx, 0, e.nz);
    }
    uvs.push(
      0, 0,
      0, vTop,
      uEnd, vTop,
      0, 0,
      uEnd, vTop,
      uEnd, 0
    );
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

function createSlabShape(ring: Vec2[]): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(ring[0].x, -ring[0].z);
  for (let i = 1; i < ring.length; i++) {
    shape.lineTo(ring[i].x, -ring[i].z);
  }
  shape.closePath();
  return shape;
}

function createExtrudedSlab(ring: Vec2[], y0: number, thickness: number): THREE.BufferGeometry {
  const shape = createSlabShape(ring);
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  const norm = g.attributes.normal;
  if (norm) {
    const pos = g.attributes.position;
    const midY = y0 + thickness * 0.5;
    for (let i = 0; i < norm.count; i++) {
      // Ensure top cap vertices always point upward (+Y) so roofs catch direct daylight!
      if (Math.abs(norm.getY(i)) > 0.7 && pos.getY(i) >= midY) {
        norm.setXYZ(i, 0, 1, 0);
      }
    }
    norm.needsUpdate = true;
  }
  // Scale UVs in real meters (~16m repeat)
  const uv = g.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / 16, uv.getY(i) / 16);
    }
  }
  return normalizeForMerge(g);
}

function createTranslatedBox(
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, yBottom + h * 0.5, z);
  return normalizeForMerge(g);
}

/**
 * Builds an oriented triangular gable roof prism along the building's true principal axis.
 */
function createGableRoofGeo(
  cx: number,
  cz: number,
  yBase: number,
  lengthM: number,
  widthM: number,
  ridgeH: number,
  angle: number
): THREE.BufferGeometry {
  const halfW = widthM * 0.52;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(0, ridgeH);
  shape.lineTo(halfW, 0);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: lengthM, bevelEnabled: false, steps: 1 });
  // Center extrusion along Z, then rotate so ridge runs along X (principal axis angle)
  g.translate(0, 0, -lengthM * 0.5);
  g.rotateY(Math.PI * 0.5 - angle);
  g.translate(cx, yBase, cz);
  return normalizeForMerge(g);
}

/**
 * Builds an oriented curved barrel-vault roof for train stations, exhibition halls & arenas.
 */
function createBarrelVaultGeo(
  cx: number,
  cz: number,
  yBase: number,
  lengthM: number,
  widthM: number,
  archH: number,
  angle: number
): THREE.BufferGeometry {
  const halfW = widthM * 0.5;
  const segs = 12;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  for (let i = 1; i <= segs; i++) {
    const theta = Math.PI - (i / segs) * Math.PI;
    shape.lineTo(Math.cos(theta) * halfW, Math.sin(theta) * archH);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: lengthM, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -lengthM * 0.5);
  g.rotateY(Math.PI * 0.5 - angle);
  g.translate(cx, yBase, cz);
  return normalizeForMerge(g);
}

/**
 * Builds a low hipped/pyramid roof for residential houses, villas & low-rise structures.
 */
function createHippedRoofGeo(
  cx: number,
  cz: number,
  yBase: number,
  lengthM: number,
  widthM: number,
  ridgeH: number,
  angle: number
): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(Math.max(lengthM, widthM) * 0.62, ridgeH, 4);
  g.rotateY(Math.PI * 0.25);
  const scaleX = lengthM / Math.max(lengthM, widthM);
  const scaleZ = widthM / Math.max(lengthM, widthM);
  g.scale(scaleX * 1.12, 1, scaleZ * 1.12);
  g.rotateY(-angle);
  g.translate(cx, yBase + ridgeH * 0.5, cz);
  return normalizeForMerge(g);
}

interface BuildingPickRecord {
  feature: OsmBuildingFeature;
  mesh: THREE.Mesh;
  ring: Vec2[];
  originX: number;
  originZ: number;
  height: number;
}

/**
 * Custom MapLibre GL 3D layer powered by Three.js that renders EVERY mapped OpenStreetMap
 * building directly on top of real Satellite/Street imagery with proper multi-floor glass
 * curtain-wall windows, aluminum mullions, recessed ground lobbies, horizontal slab bands,
 * visible interior floor plates & elevator cores, and detailed rooftops (parapets, HVAC
 * chillers, penthouses, solar arrays & skylights).
 */
export class MapBuildingsCustomLayer implements maplibregl.CustomLayerInterface {
  id = 'real-buildings-3d-three';
  type: 'custom' = 'custom';
  renderingMode: '3d' = '3d';

  private map: maplibregl.Map | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera();
  private worldGroup = new THREE.Group();
  private pickGroup = new THREE.Group();
  private highlightGroup = new THREE.Group();
  private actorsGroup = new THREE.Group();
  private transitGroup = new THREE.Group();
  private trainsGroup = new THREE.Group();
  private actorAssets: SharedActorAssets | null = null;
  private trainAssets: TrainCoachAssets | null = null;
  private vehicleMeshes = new Map<number, THREE.Group>();
  private humanRigs = new Map<number, ArticulatedHumanRig>();
  private trainMeshes = new Map<string, THREE.Group>();
  private pendingVehicles: MapVehicle[] = [];
  private pendingPeds: MapPedestrian[] = [];
  private pendingTrains: MapTrain[] = [];
  private transitCorridors: TransitCorridor[] = [];

  private refLng: number;
  private refLat: number;
  private refMerc: maplibregl.MercatorCoordinate;
  private meterScale: number;

  private facades: Partial<Record<FacadeArchetype, ArchitecturalFacadeSet>> | null = null;
  private floorTex: THREE.CanvasTexture | null = null;
  private roofTex: THREE.CanvasTexture | null = null;
  private solarTex: THREE.CanvasTexture | null = null;
  private helipadTex: THREE.CanvasTexture | null = null;
  private parkingDeckTex: THREE.CanvasTexture | null = null;

  private facadeMats: Partial<Record<FacadeArchetype, THREE.MeshStandardMaterial>> = {};
  private interiorSlabMat: THREE.MeshStandardMaterial | null = null;
  private coreMat: THREE.MeshStandardMaterial | null = null;
  private slabTrimMat: THREE.MeshStandardMaterial | null = null;
  private roofMat: THREE.MeshStandardMaterial | null = null;
  private metalRoofMat: THREE.MeshStandardMaterial | null = null;
  private terracottaRoofMat: THREE.MeshStandardMaterial | null = null;
  private domeMat: THREE.MeshStandardMaterial | null = null;
  private parkingRoofMat: THREE.MeshStandardMaterial | null = null;
  private helipadMat: THREE.MeshStandardMaterial | null = null;
  private crownFinMat: THREE.MeshStandardMaterial | null = null;
  private hvacMat: THREE.MeshStandardMaterial | null = null;
  private solarMat: THREE.MeshStandardMaterial | null = null;
  private skylightMat: THREE.MeshStandardMaterial | null = null;
  private treeTrunkMat: THREE.MeshStandardMaterial | null = null;
  private treeCrownMat: THREE.MeshStandardMaterial | null = null;
  private poleMat: THREE.MeshStandardMaterial | null = null;
  private lampMat: THREE.MeshStandardMaterial | null = null;
  private viaductMat: THREE.MeshStandardMaterial | null = null;
  private pierMat: THREE.MeshStandardMaterial | null = null;
  private parapetMat: THREE.MeshStandardMaterial | null = null;
  private ballastMat: THREE.MeshStandardMaterial | null = null;
  private railMat: THREE.MeshStandardMaterial | null = null;
  private highlightMat: THREE.MeshBasicMaterial | null = null;

  private hemiLight = new THREE.HemisphereLight('#e6f2ff', '#4b5563', 0.92);
  private keyLight = new THREE.DirectionalLight('#fff4e0', 1.45);
  private rimLight = new THREE.DirectionalLight('#93c5fd', 0.55);

  private dataset: OsmParkDataset;
  private lighting: LightingPreset = 'daylight';
  private facadeMode: MapFacadeMode = 'glass';
  private selectedId: string | null = null;

  private lastLocalMvp = new THREE.Matrix4();
  private pickRecords: BuildingPickRecord[] = [];
  private disposed = false;

  constructor(dataset: OsmParkDataset, lighting: LightingPreset, facadeMode: MapFacadeMode) {
    this.dataset = dataset;
    this.lighting = lighting;
    this.facadeMode = facadeMode;
    this.refLng = dataset.center[0];
    this.refLat = dataset.center[1];
    this.refMerc = maplibregl.MercatorCoordinate.fromLngLat([this.refLng, this.refLat], 0);
    this.meterScale = this.refMerc.meterInMercatorCoordinateUnits();

    this.camera.matrixAutoUpdate = false;
    this.camera.matrixWorld.identity();
    this.camera.matrixWorldInverse.identity();

    this.keyLight.position.set(190, 260, -140);
    this.rimLight.position.set(-160, 140, 180);
    this.scene.add(this.hemiLight, this.keyLight, this.rimLight);
    this.scene.add(this.worldGroup);
    this.scene.add(this.transitGroup);
    this.scene.add(this.actorsGroup);
    this.scene.add(this.trainsGroup);
    this.scene.add(this.highlightGroup);
  }

  private initMaterials(maxAnisotropy: number) {
    this.facades = {
      it_blue: createArchitecturalFacade('it_blue', maxAnisotropy, 11),
      it_teal: createArchitecturalFacade('it_teal', maxAnisotropy, 23),
      office_stone: createArchitecturalFacade('office_stone', maxAnisotropy, 37),
      retail_glass: createArchitecturalFacade('retail_glass', maxAnisotropy, 49),
      lobby: createArchitecturalFacade('lobby', maxAnisotropy, 61),
      itpl_phase1: createArchitecturalFacade('itpl_phase1', maxAnisotropy, 73),
      itpl_victor: createArchitecturalFacade('itpl_victor', maxAnisotropy, 89),
      itpl_sez_silver: createArchitecturalFacade('itpl_sez_silver', maxAnisotropy, 101),
      itpl_vivanta: createArchitecturalFacade('itpl_vivanta', maxAnisotropy, 113),
      itpl_retail: createArchitecturalFacade('itpl_retail', maxAnisotropy, 127),
      red_sandstone: createArchitecturalFacade('red_sandstone', maxAnisotropy, 139),
      google_emerald: createArchitecturalFacade('google_emerald', maxAnisotropy, 151),
      amazon_slate: createArchitecturalFacade('amazon_slate', maxAnisotropy, 163),
      oracle_charcoal: createArchitecturalFacade('oracle_charcoal', maxAnisotropy, 179),
      apartments_warm: createArchitecturalFacade('apartments_warm', maxAnisotropy, 191),
      industrial_metal: createArchitecturalFacade('industrial_metal', maxAnisotropy, 211),
      data_center: createArchitecturalFacade('data_center', maxAnisotropy, 223),
      institutional: createArchitecturalFacade('institutional', maxAnisotropy, 239),
      parking_deck: createArchitecturalFacade('parking_deck', maxAnisotropy, 251),
      station_canopy: createArchitecturalFacade('station_canopy', maxAnisotropy, 263),
      sky_glass_dark: createArchitecturalFacade('sky_glass_dark', maxAnisotropy, 277),
    };
    this.floorTex = createInteriorFloorTexture(maxAnisotropy);
    this.roofTex = createRoofMembraneTexture(maxAnisotropy);
    this.solarTex = createSolarPanelTexture(maxAnisotropy);
    this.helipadTex = createHelipadTexture(maxAnisotropy);
    this.parkingDeckTex = createParkingDeckTexture(maxAnisotropy);
    this.actorAssets = createSharedActorAssets();
    this.trainAssets = createTrainCoachAssets();

    ALL_FACADE_ARCHETYPES.forEach((arch) => {
      const tex = this.facades![arch];
      if (!tex) return;
      const isOpaqueMatte =
        arch === 'itpl_phase1' ||
        arch === 'itpl_vivanta' ||
        arch === 'office_stone' ||
        arch === 'apartments_warm' ||
        arch === 'industrial_metal' ||
        arch === 'institutional' ||
        arch === 'parking_deck';
      this.facadeMats[arch] = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.colorMap,
        roughnessMap: tex.roughnessMap,
        roughness: arch === 'sky_glass_dark' ? 0.36 : isOpaqueMatte ? 0.82 : 0.56,
        metalness:
          arch === 'industrial_metal' || arch === 'data_center'
            ? 0.42
            : arch === 'sky_glass_dark'
            ? 0.38
            : isOpaqueMatte
            ? 0.1
            : 0.24,
        emissive: new THREE.Color('#ffdca0'),
        emissiveMap: tex.emissiveMap,
        emissiveIntensity: 0.08,
        transparent: true,
        opacity: isOpaqueMatte ? 0.99 : 0.96,
        side: THREE.DoubleSide,
        depthWrite: true,
      });
    });

    this.interiorSlabMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.floorTex,
      roughness: 0.85,
      metalness: 0.04,
      emissive: new THREE.Color('#ffe8be'),
      emissiveIntensity: 0.05,
    });

    this.coreMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.72,
      metalness: 0.18,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.04,
    });

    this.slabTrimMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.58,
      metalness: 0.22,
    });

    this.roofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.roofTex,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    this.metalRoofMat = new THREE.MeshStandardMaterial({
      color: '#9aa8b8',
      roughness: 0.46,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });

    this.terracottaRoofMat = new THREE.MeshStandardMaterial({
      color: '#b86c52',
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    this.domeMat = new THREE.MeshStandardMaterial({
      color: '#ede5d4',
      roughness: 0.42,
      metalness: 0.16,
      side: THREE.DoubleSide,
    });

    this.parkingRoofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.parkingDeckTex,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    this.helipadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.helipadTex,
      roughness: 0.72,
      metalness: 0.08,
    });

    this.crownFinMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.38,
      metalness: 0.56,
    });

    this.hvacMat = new THREE.MeshStandardMaterial({
      color: '#9aa5b1',
      roughness: 0.62,
      metalness: 0.28,
    });

    this.solarMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.solarTex,
      roughness: 0.22,
      metalness: 0.52,
    });

    this.skylightMat = new THREE.MeshStandardMaterial({
      color: '#a8d8f0',
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.74,
      emissive: new THREE.Color('#fde68a'),
      emissiveIntensity: 0.06,
    });

    this.highlightMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      wireframe: false,
      transparent: true,
      opacity: 0.88,
    });

    this.treeTrunkMat = new THREE.MeshStandardMaterial({
      color: '#6b4f3a',
      roughness: 0.92,
      metalness: 0.02,
    });

    this.treeCrownMat = new THREE.MeshStandardMaterial({
      color: '#3f7d4c',
      roughness: 0.86,
      metalness: 0.02,
    });

    this.poleMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.45,
      metalness: 0.65,
    });

    this.lampMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: new THREE.Color('#fcd34d'),
      emissiveIntensity: 0.15,
      roughness: 0.35,
      metalness: 0.1,
    });

    this.viaductMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.82, metalness: 0.08 });
    this.pierMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.88, metalness: 0.06 });
    this.parapetMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78, metalness: 0.1 });
    this.ballastMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.96, metalness: 0.04 });
    this.railMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.72 });

    this.applyLighting(this.lighting);
    this.applyFacadeMode(this.facadeMode);
  }

  private clearGroup(grp: THREE.Group) {
    while (grp.children.length > 0) {
      const child = grp.children[0];
      grp.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
    }
  }

  private projectRingToOrigin(feat: OsmBuildingFeature): { ox: number; oz: number; ring: Vec2[] } {
    const p = feat.properties;
    const cm = maplibregl.MercatorCoordinate.fromLngLat([p.cx, p.cy], 0);
    const ox = (cm.x - this.refMerc.x) / this.meterScale;
    const oz = (this.refMerc.y - cm.y) / this.meterScale;
    const raw = (feat.geometry.coordinates[0] ?? []).map(([lon, lat]) => {
      const m = maplibregl.MercatorCoordinate.fromLngLat([lon, lat], 0);
      return {
        x: (m.x - cm.x) / this.meterScale,
        z: (cm.y - m.y) / this.meterScale,
      };
    });
    return { ox, oz, ring: ensureCCW(raw) };
  }

  private rebuildParkGeometry() {
    this.clearGroup(this.worldGroup);
    this.clearGroup(this.pickGroup);
    this.pickRecords = [];

    const facadeBuckets: Record<FacadeArchetype, THREE.BufferGeometry[]> = {
      it_blue: [],
      it_teal: [],
      office_stone: [],
      retail_glass: [],
      lobby: [],
      itpl_phase1: [],
      itpl_victor: [],
      itpl_sez_silver: [],
      itpl_vivanta: [],
      itpl_retail: [],
      red_sandstone: [],
      google_emerald: [],
      amazon_slate: [],
      oracle_charcoal: [],
      apartments_warm: [],
      industrial_metal: [],
      data_center: [],
      institutional: [],
      parking_deck: [],
      station_canopy: [],
      sky_glass_dark: [],
    };
    const trimBucket: THREE.BufferGeometry[] = [];
    const roofBucket: THREE.BufferGeometry[] = [];
    const metalRoofBucket: THREE.BufferGeometry[] = [];
    const terracottaRoofBucket: THREE.BufferGeometry[] = [];
    const domeBucket: THREE.BufferGeometry[] = [];
    const parkingRoofBucket: THREE.BufferGeometry[] = [];
    const helipadBucket: THREE.BufferGeometry[] = [];
    const crownFinBucket: THREE.BufferGeometry[] = [];
    const interiorSlabBucket: THREE.BufferGeometry[] = [];
    const coreBucket: THREE.BufferGeometry[] = [];
    const hvacBucket: THREE.BufferGeometry[] = [];
    const solarBucket: THREE.BufferGeometry[] = [];
    const skylightBucket: THREE.BufferGeometry[] = [];
    const treeTrunkBucket: THREE.BufferGeometry[] = [];
    const treeCrownBucket: THREE.BufferGeometry[] = [];
    const poleBucket: THREE.BufferGeometry[] = [];
    const lampBucket: THREE.BufferGeometry[] = [];

    const pickMat = new THREE.MeshBasicMaterial({ visible: false });

    for (const feat of this.dataset.buildings.features) {
      const { ox, oz, ring } = this.projectRingToOrigin(feat);
      if (ring.length < 3) continue;

      const layout = computeBuildingInteriorLayout(feat);
      const profile = classifyBuildingStructure(feat.properties);
      const arch = profile.facadeArchetype;
      const isCore = feat.properties.isCore;
      const lobbyH = Math.min(layout.lobbyHeight, layout.totalHeight);
      const totalH = layout.totalHeight;
      const upperLevels = Math.max(0, layout.levels - 1);
      const hasGlassLobby =
        profile.typology !== 'industrial' &&
        profile.typology !== 'parking' &&
        profile.typology !== 'data_center' &&
        profile.typology !== 'house' &&
        profile.typology !== 'apartments';

      // Helper to offset geometry to exact park Mercator origin
      const place = (g: THREE.BufferGeometry) => {
        g.translate(ox, 0, oz);
        return normalizeForMerge(g);
      };

      // 1. Ground floor: warm illuminated glass lobby for IT/retail/hotel towers; authentic facade for industrial/parking/data/residential
      if (hasGlassLobby) {
        const lobbyGeo = createWallBandGeometry(layout.edges, 0.05, lobbyH, 11.5, lobbyH, 0);
        facadeBuckets.lobby.push(place(lobbyGeo));
      } else {
        const baseGeo = createWallBandGeometry(layout.edges, 0.05, lobbyH, 12.0, Math.max(3.6, lobbyH), 0);
        facadeBuckets[arch].push(place(baseGeo));
      }

      // Ground lobby slab floor
      interiorSlabBucket.push(place(createExtrudedSlab(ring, 0.08, 0.35)));

      // 2. Upper multi-floor glass curtain-wall / typology facade
      if (upperLevels > 0 && totalH > lobbyH + 0.5) {
        const upperGeo = createWallBandGeometry(
          layout.edges,
          lobbyH,
          totalH,
          profile.typology === 'industrial' ? 16.0 : 12.5,
          layout.floorHeight * 2,
          0
        );
        facadeBuckets[arch].push(place(upperGeo));
      }

      // 3. Projecting architectural horizontal floor slab spandrel bands & podium ledges
      const bandThickness = isCore ? 0.48 : 0.36;
      if (upperLevels > 0 && profile.typology !== 'industrial') {
        const lobbyOutset = profile.hasPodiumLedge ? 0.65 : 0.28;
        trimBucket.push(place(createWallBandGeometry(layout.edges, lobbyH - 0.35, lobbyH + 0.3, 10, 1, lobbyOutset)));
        if (profile.hasPodiumLedge && layout.levels >= 8) {
          const podY = lobbyH + layout.floorHeight;
          trimBucket.push(place(createWallBandGeometry(layout.edges, podY - 0.28, podY + 0.28, 10, 1, 0.52)));
        }
        const isComplexRing = layout.edges.length > 24;
        const step = isComplexRing
          ? layout.levels > 24 ? 3 : 2
          : layout.levels <= 16 ? 1 : layout.levels <= 28 ? 2 : 3;
        const outset = isComplexRing ? 0.14 : 0.22;
        for (let lv = step; lv < layout.levels; lv += step) {
          const y = lobbyH + (lv - 1) * layout.floorHeight;
          if (y < totalH - 1.2) {
            trimBucket.push(place(createWallBandGeometry(layout.edges, y - bandThickness * 0.5, y + bandThickness * 0.5, 10, 1, outset)));
          }
        }
      }

      // 4. Interior floor plates & central elevator core (visible through glass / cutaway / X-ray!)
      if (
        (isCore || layout.areaSqM >= 350) &&
        profile.typology !== 'industrial' &&
        profile.typology !== 'house'
      ) {
        const isHighRise = layout.levels >= 12;
        const slabStep = isCore
          ? (layout.levels <= 12 ? 1 : layout.levels <= 24 ? 2 : 3)
          : isHighRise
          ? (layout.levels <= 22 ? 2 : 3)
          : Math.max(2, Math.floor(layout.levels / 3));
        for (let lv = 1; lv < layout.levels; lv += slabStep) {
          const y = lobbyH + (lv - 1) * layout.floorHeight;
          if (y > 1.2 && y < totalH - 0.8) {
            interiorSlabBucket.push(place(createExtrudedSlab(ring, y - 0.14, 0.28)));
          }
        }
        coreBucket.push(
          place(
            createTranslatedBox(
              layout.core.width,
              totalH - 0.3,
              layout.core.depth,
              layout.core.x,
              0.2,
              layout.core.z
            )
          )
        );
      }

      // 5. Real-life 3D ROOF SILHOUETTE tailored to each building's actual typology & principal axis!
      const axis = computeFootprintPrincipalAxis(layout.ring);
      const roofForm = profile.roofForm;

      if (roofForm === 'open_deck') {
        parkingRoofBucket.push(place(createExtrudedSlab(ring, totalH - 0.25, 0.35)));
      } else {
        roofBucket.push(place(createExtrudedSlab(ring, totalH - 0.25, 0.35)));
      }
      trimBucket.push(place(createWallBandGeometry(layout.edges, totalH, totalH + profile.parapetHeightM, 12, 2, 0.18)));

      if (roofForm === 'pitched_gable') {
        const ridgeH = Math.min(8.5, Math.max(2.4, axis.widthM * 0.18));
        metalRoofBucket.push(place(createGableRoofGeo(axis.cx, axis.cz, totalH + 0.05, axis.lengthM * 0.98, axis.widthM * 0.98, ridgeH, axis.angle)));
      } else if (roofForm === 'hipped_house') {
        const ridgeH = Math.min(3.4, Math.max(1.6, axis.widthM * 0.22));
        terracottaRoofBucket.push(place(createHippedRoofGeo(axis.cx, axis.cz, totalH + 0.05, axis.lengthM * 0.98, axis.widthM * 0.98, ridgeH, axis.angle)));
      } else if (roofForm === 'barrel_vault') {
        const archH = Math.min(11.0, Math.max(3.2, axis.widthM * 0.2));
        metalRoofBucket.push(place(createBarrelVaultGeo(axis.cx, axis.cz, totalH + 0.1, axis.lengthM * 0.96, axis.widthM * 0.94, archH, axis.angle)));
        // Translucent skylight rib band crowning the barrel vault center
        const rib = new THREE.BoxGeometry(axis.lengthM * 0.88, 0.65, Math.max(1.8, axis.widthM * 0.18));
        rib.rotateY(-axis.angle);
        rib.translate(axis.cx, totalH + archH - 0.1, axis.cz);
        skylightBucket.push(place(rib));
      } else if (roofForm === 'dome_classical') {
        // Stepped drum + grand classical dome + finial spire (e.g., Infosys Mysuru GEC2, temples, heritage halls)
        const domeR = Math.min(18, Math.max(4.5, Math.min(layout.core.width * 1.15, Math.min(axis.widthM, axis.lengthM) * 0.28)));
        const drumH = Math.min(5.5, Math.max(2.2, domeR * 0.34));
        const drum = new THREE.CylinderGeometry(domeR * 1.04, domeR * 1.08, drumH, 16);
        drum.translate(layout.core.x, totalH + drumH * 0.5, layout.core.z);
        domeBucket.push(place(drum));
        const hemi = new THREE.SphereGeometry(domeR, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
        hemi.translate(layout.core.x, totalH + drumH, layout.core.z);
        domeBucket.push(place(hemi));
        const spire = new THREE.ConeGeometry(domeR * 0.1, domeR * 0.55, 8);
        spire.translate(layout.core.x, totalH + drumH + domeR + domeR * 0.25, layout.core.z);
        crownFinBucket.push(place(spire));
      } else if (roofForm === 'atrium_skylight') {
        const sw = Math.min(28, Math.max(9, axis.lengthM * 0.42));
        const sd = Math.min(18, Math.max(6, axis.widthM * 0.38));
        const sh = Math.min(5.2, Math.max(2.2, sd * 0.26));
        const frame = new THREE.BoxGeometry(sw + 0.8, 0.7, sd + 0.8);
        frame.rotateY(-axis.angle);
        frame.translate(axis.cx, totalH + 0.4, axis.cz);
        crownFinBucket.push(place(frame));
        skylightBucket.push(place(createGableRoofGeo(axis.cx, axis.cz, totalH + 0.65, sw, sd, sh, axis.angle)));
      } else if (roofForm === 'tiered_tower') {
        // Skyscraper setback crown + dark mechanical louver band + vertical sky-fins!
        const crownH = Math.min(8.5, Math.max(3.6, totalH * 0.08));
        const cw = Math.max(6, axis.lengthM * 0.56);
        const cd = Math.max(6, axis.widthM * 0.56);
        const mechBand = new THREE.BoxGeometry(cw, crownH * 0.52, cd);
        mechBand.rotateY(-axis.angle);
        mechBand.translate(layout.core.x, totalH + crownH * 0.26, layout.core.z);
        crownFinBucket.push(place(mechBand));
        const crownCap = new THREE.BoxGeometry(cw * 0.82, crownH * 0.58, cd * 0.82);
        crownCap.rotateY(-axis.angle);
        crownCap.translate(layout.core.x, totalH + crownH * 0.75, layout.core.z);
        trimBucket.push(place(crownCap));
        if (profile.hasCrownFins) {
          for (const sx of [-1, 1]) {
            const fin = new THREE.BoxGeometry(0.6, crownH + 2.8, cd * 0.92);
            fin.translate(sx * cw * 0.48, 0, 0);
            fin.rotateY(-axis.angle);
            fin.translate(layout.core.x, totalH + (crownH + 2.4) * 0.5, layout.core.z);
            crownFinBucket.push(place(fin));
          }
        }
        // Iconic circular rooftop helipad 'H' on flat-topped skyscrapers >= 22 floors
        if (profile.hasHelipad) {
          const padR = Math.min(9.5, Math.max(5.5, cd * 0.36));
          const pad = new THREE.CylinderGeometry(padR, padR, 0.32, 24);
          pad.translate(layout.core.x, totalH + crownH * 1.06, layout.core.z);
          helipadBucket.push(place(pad));
        }
      }

      // 6. Detailed rooftop units strictly inside the OSM footprint (only on roofs that support flat units!)
      if (profile.allowsFlatRoofUnits) {
        for (const u of layout.roofUnits) {
          if (u.kind === 'penthouse') {
            if (roofForm === 'tiered_tower') continue; // Tiered crown replaces generic box penthouse
            hvacBucket.push(place(createTranslatedBox(u.width, u.height, u.depth, u.x, totalH + 0.08, u.z)));
            trimBucket.push(place(createTranslatedBox(u.width + 0.4, 0.32, u.depth + 0.4, u.x, totalH + u.height + 0.05, u.z)));
          } else if (u.kind === 'skylight') {
            if (roofForm === 'atrium_skylight') continue;
            skylightBucket.push(place(createTranslatedBox(u.width, u.height * 0.65, u.depth, u.x, totalH + 0.12, u.z)));
            trimBucket.push(place(createTranslatedBox(u.width + 0.4, 0.25, u.depth + 0.4, u.x, totalH + 0.08, u.z)));
          } else if (u.kind === 'solar' && profile.hasSolar) {
            solarBucket.push(place(createTranslatedBox(u.width, 0.38, u.depth, u.x, totalH + 0.25, u.z)));
          } else if (u.kind === 'cooling_tower' && profile.hasChillers) {
            const g = new THREE.CylinderGeometry(u.depth * 0.46, u.depth * 0.5, u.height, 10);
            g.translate(u.x, totalH + u.height * 0.5, u.z);
            hvacBucket.push(place(g));
          } else if (profile.hasChillers) {
            hvacBucket.push(place(createTranslatedBox(u.width, u.height, u.depth, u.x, totalH + 0.08, u.z)));
          }
        }
      }

      // 6b. Main entrance canopy overhang on core named buildings
      if (isCore && layout.canopy) {
        const c = layout.canopy;
        const deck = new THREE.BoxGeometry(c.width, 0.42, c.depth);
        deck.rotateY(c.rotY);
        deck.translate(c.x, Math.min(lobbyH - 0.15, 4.4), c.z);
        poleBucket.push(place(deck));

        const soffit = new THREE.BoxGeometry(Math.max(1.2, c.width - 0.8), 0.16, Math.max(1.2, c.depth - 0.8));
        soffit.rotateY(c.rotY);
        soffit.translate(c.x, Math.min(lobbyH - 0.4, 4.12), c.z);
        lampBucket.push(place(soffit));
      }

      // 7. Invisible lightweight proxy mesh for exact 3D raycast picking at any pitch
      const pickGeo = createExtrudedSlab(ring, 0, totalH);
      pickGeo.translate(ox, 0, oz);
      const pickMesh = new THREE.Mesh(pickGeo, pickMat);
      pickMesh.userData = { buildingId: feat.properties.id };
      this.pickGroup.add(pickMesh);
      this.pickRecords.push({
        feature: feat,
        mesh: pickMesh,
        ring,
        originX: ox,
        originZ: oz,
        height: totalH,
      });
    }

    // 8. Grounded 3D campus trees inside real OpenStreetMap green zones (capped for performance)
    let treeCount = 0;
    const maxTrees = 180;
    const toLocal = (lon: number, lat: number): Vec2 => {
      const m = maplibregl.MercatorCoordinate.fromLngLat([lon, lat], 0);
      return {
        x: (m.x - this.refMerc.x) / this.meterScale,
        z: (this.refMerc.y - m.y) / this.meterScale,
      };
    };

    for (const gfeat of this.dataset.greens.features) {
      if (treeCount >= maxTrees) break;
      const coords = gfeat.geometry?.coordinates?.[0];
      if (!coords || coords.length < 3) continue;
      const ring = ensureCCW(coords.map(([lon, lat]) => toLocal(lon, lat)));
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const p of ring) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      const step = Math.max(14, Math.min(24, Math.max(maxX - minX, maxZ - minZ) / 4));
      for (let x = minX + 4; x <= maxX - 4 && treeCount < maxTrees; x += step) {
        for (let z = minZ + 4; z <= maxZ - 4 && treeCount < maxTrees; z += step) {
          if (!pointInPolygon2D(x, z, ring)) continue;
          const jitterX = (((treeCount * 37) % 10) - 5) * 0.45;
          const jitterZ = (((treeCount * 53) % 10) - 5) * 0.45;
          const tx = x + jitterX;
          const tz = z + jitterZ;
          if (!pointInPolygon2D(tx, tz, ring)) continue;
          const scale = 0.8 + ((treeCount * 19) % 35) * 0.014;
          const trunk = new THREE.CylinderGeometry(0.28 * scale, 0.4 * scale, 3.0 * scale, 6);
          trunk.translate(tx, 1.5 * scale, tz);
          treeTrunkBucket.push(normalizeForMerge(trunk));

          const crown = new THREE.DodecahedronGeometry(2.6 * scale, 0);
          crown.scale(1.15, 0.86, 1.1);
          crown.translate(tx, 4.4 * scale, tz);
          treeCrownBucket.push(normalizeForMerge(crown));
          treeCount++;
        }
      }
    }

    // 9. Slender 3D streetlights along major internal roads & walkways (capped for fast rendering)
    let lampCount = 0;
    const maxLamps = 90;
    for (const rfeat of this.dataset.roads.features) {
      if (lampCount >= maxLamps) break;
      const coords = rfeat.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;
      const p0 = toLocal(coords[0][0], coords[0][1]);
      const p1 = toLocal(coords[coords.length - 1][0], coords[coords.length - 1][1]);
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      if (len < 65) continue;
      const nx = (p1.z - p0.z) / len;
      const nz = -(p1.x - p0.x) / len;
      const steps = Math.min(4, Math.floor(len / 52));
      for (let i = 1; i <= steps && lampCount < maxLamps; i++) {
        const t = i / (steps + 1);
        const lx = p0.x + (p1.x - p0.x) * t + nx * 5.2;
        const lz = p0.z + (p1.z - p0.z) * t + nz * 5.2;
        const pole = new THREE.CylinderGeometry(0.11, 0.14, 6.2, 6);
        pole.translate(lx, 3.1, lz);
        poleBucket.push(normalizeForMerge(pole));

        const head = new THREE.BoxGeometry(0.95, 0.25, 0.48);
        head.translate(lx, 6.3, lz);
        lampBucket.push(normalizeForMerge(head));
        lampCount++;
      }
    }

    // 10. Verified ITPL campus entrance portal pylons at real mapped road gates
    if (this.dataset.id === 'itpl-bangalore') {
      const gates: Array<{ lon: number; lat: number; rotY: number; span: number }> = [
        { lon: 77.73612, lat: 12.98744, rotY: 0.08, span: 14 }, // Main Gate (Whitefield Rd)
        { lon: 77.73368, lat: 12.98557, rotY: Math.PI / 2, span: 12 }, // West Access (Pattandur Agrahara Rd)
      ];
      for (const g of gates) {
        const pos = toLocal(g.lon, g.lat);
        const beam = new THREE.BoxGeometry(g.span, 1.0, 1.6);
        beam.rotateY(g.rotY);
        beam.translate(pos.x, 6.2, pos.z);
        poleBucket.push(normalizeForMerge(beam));

        const strip = new THREE.BoxGeometry(g.span - 0.8, 0.26, 1.72);
        strip.rotateY(g.rotY);
        strip.translate(pos.x, 5.95, pos.z);
        lampBucket.push(normalizeForMerge(strip));

        for (const side of [-1, 1]) {
          const dx = Math.cos(g.rotY) * (g.span * 0.46) * side;
          const dz = -Math.sin(g.rotY) * (g.span * 0.46) * side;
          const pillar = new THREE.BoxGeometry(1.1, 6.0, 1.4);
          pillar.rotateY(g.rotY);
          pillar.translate(pos.x + dx, 3.0, pos.z + dz);
          poleBucket.push(normalizeForMerge(pillar));
        }
      }
    }

    // Merge and mount buckets as ultra-low draw-call meshes
    const addMerged = (geos: THREE.BufferGeometry[], mat: THREE.Material | null | undefined, order = 0) => {
      if (!mat) return;
      const merged = safeMerge(geos);
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      this.worldGroup.add(mesh);
    };

    // Campus landscaping, streetlights & canopies
    addMerged(treeTrunkBucket, this.treeTrunkMat, 0);
    addMerged(treeCrownBucket, this.treeCrownMat, 0);
    addMerged(poleBucket, this.poleMat, 2);
    addMerged(lampBucket, this.lampMat, 3);

    // Interior slabs & elevator core render BEFORE semi-transparent facade windows
    addMerged(interiorSlabBucket, this.interiorSlabMat, 1);
    addMerged(coreBucket, this.coreMat, 1);
    addMerged(roofBucket, this.roofMat, 2);
    addMerged(metalRoofBucket, this.metalRoofMat, 3);
    addMerged(terracottaRoofBucket, this.terracottaRoofMat, 3);
    addMerged(domeBucket, this.domeMat, 3);
    addMerged(parkingRoofBucket, this.parkingRoofMat, 2);
    addMerged(helipadBucket, this.helipadMat, 4);
    addMerged(crownFinBucket, this.crownFinMat, 3);
    addMerged(trimBucket, this.slabTrimMat, 2);
    addMerged(hvacBucket, this.hvacMat, 3);
    addMerged(solarBucket, this.solarMat, 3);
    addMerged(skylightBucket, this.skylightMat, 4);

    (Object.keys(facadeBuckets) as FacadeArchetype[]).forEach((arch) => {
      addMerged(facadeBuckets[arch], this.facadeMats[arch], 5);
    });

    this.rebuildHighlight();
    this.map?.triggerRepaint();
  }

  private rebuildHighlight() {
    this.clearGroup(this.highlightGroup);
    if (!this.selectedId || !this.highlightMat) return;
    const rec = this.pickRecords.find((r) => r.feature.properties.id === this.selectedId);
    if (!rec) return;

    const layout = computeBuildingInteriorLayout(rec.feature);
    const totalH = layout.totalHeight;
    const crown = createWallBandGeometry(layout.edges, totalH + 0.1, totalH + 1.8, 10, 2, 0.72);
    crown.translate(rec.originX, 0, rec.originZ);
    const base = createWallBandGeometry(layout.edges, 0.15, 1.3, 10, 2, 0.85);
    base.translate(rec.originX, 0, rec.originZ);
    const cornerLinePts: number[] = [];
    for (const v of layout.ring) {
      cornerLinePts.push(v.x + rec.originX, 0.2, v.z + rec.originZ);
      cornerLinePts.push(v.x + rec.originX, totalH + 1.8, v.z + rec.originZ);
    }

    const crownMesh = new THREE.Mesh(crown, this.highlightMat);
    const baseMesh = new THREE.Mesh(base, this.highlightMat);
    this.highlightGroup.add(crownMesh, baseMesh);

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(cornerLinePts, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: '#38bdf8' });
    this.highlightGroup.add(new THREE.LineSegments(lineGeo, lineMat));
    this.map?.triggerRepaint();
  }

  private clearActors() {
    while (this.actorsGroup.children.length > 0) {
      this.actorsGroup.remove(this.actorsGroup.children[0]);
    }
    this.vehicleMeshes.clear();
    this.humanRigs.clear();
  }

  private clearTrains() {
    while (this.trainsGroup.children.length > 0) {
      this.trainsGroup.remove(this.trainsGroup.children[0]);
    }
    this.trainMeshes.clear();
  }

  private rebuildTransitTracks() {
    this.clearGroup(this.transitGroup);
    if (this.transitCorridors.length === 0) return;

    const toLocal = (lon: number, lat: number): Vec2 => {
      const m = maplibregl.MercatorCoordinate.fromLngLat([lon, lat], 0);
      return {
        x: (m.x - this.refMerc.x) / this.meterScale,
        z: (this.refMerc.y - m.y) / this.meterScale,
      };
    };

    const viaductGeos: THREE.BufferGeometry[] = [];
    const pierGeos: THREE.BufferGeometry[] = [];
    const parapetGeos: THREE.BufferGeometry[] = [];
    const ballastGeos: THREE.BufferGeometry[] = [];
    const railGeos: THREE.BufferGeometry[] = [];

    for (const corr of this.transitCorridors) {
      const deckY = corr.elevationM;
      const deckW = corr.mode === 'metro' ? 4.4 : 4.8;
      let distSincePier = 0;

      for (let i = 0; i < corr.coords.length - 1; i++) {
        const a = toLocal(corr.coords[i][0], corr.coords[i][1]);
        const b = toLocal(corr.coords[i + 1][0], corr.coords[i + 1][1]);
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 1) continue;
        const rotY = -Math.atan2(dz, dx);
        const mx = (a.x + b.x) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        const nx = -dz / segLen;
        const nz = dx / segLen;

        if (corr.elevated) {
          // Elevated concrete U-girder viaduct box deck
          const deck = new THREE.BoxGeometry(segLen + 0.8, 1.35, deckW);
          deck.rotateY(rotY);
          deck.translate(mx, deckY - 0.72, mz);
          viaductGeos.push(normalizeForMerge(deck));

          // Low acoustic / safety parapet barriers along both sides of viaduct
          for (const side of [-1, 1]) {
            const wall = new THREE.BoxGeometry(segLen + 0.6, 0.95, 0.34);
            wall.rotateY(rotY);
            wall.translate(mx + nx * side * (deckW * 0.46), deckY + 0.42, mz + nz * side * (deckW * 0.46));
            parapetGeos.push(normalizeForMerge(wall));
          }

          // Cylindrical concrete piers supporting viaduct every ~42m
          const steps = Math.max(1, Math.floor((distSincePier + segLen) / 42));
          for (let s = 1; s <= steps; s++) {
            const localDist = s * 42 - distSincePier;
            if (localDist < 0 || localDist > segLen) continue;
            const t = localDist / segLen;
            const px = a.x + dx * t;
            const pz = a.z + dz * t;
            const pier = new THREE.CylinderGeometry(1.05, 1.3, Math.max(1, deckY - 1.3), 10);
            pier.translate(px, (deckY - 1.3) * 0.5, pz);
            pierGeos.push(normalizeForMerge(pier));

            // T-cap crosshead under girder
            const cap = new THREE.BoxGeometry(2.4, 0.95, deckW + 0.6);
            cap.rotateY(rotY);
            cap.translate(px, deckY - 1.65, pz);
            pierGeos.push(normalizeForMerge(cap));
          }
          distSincePier = (distSincePier + segLen) % 42;
        } else {
          // Ground railway gravel ballast embankment bed + concrete sleepers
          const bed = new THREE.BoxGeometry(segLen + 0.8, 0.42, deckW);
          bed.rotateY(rotY);
          bed.translate(mx, 0.14, mz);
          ballastGeos.push(normalizeForMerge(bed));
        }

        // Dual gleaming steel rails (standard/broad gauge visual spacing ~1.6m)
        for (const side of [-0.82, 0.82]) {
          const rail = new THREE.BoxGeometry(segLen + 0.6, 0.24, 0.18);
          rail.rotateY(rotY);
          rail.translate(mx + nx * side, deckY + 0.08, mz + nz * side);
          railGeos.push(normalizeForMerge(rail));
        }
      }
    }

    const add = (geos: THREE.BufferGeometry[], mat: THREE.MeshStandardMaterial | null, order = 1) => {
      if (!mat) return;
      const merged = safeMerge(geos);
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      this.transitGroup.add(mesh);
    };

    add(viaductGeos, this.viaductMat, 1);
    add(pierGeos, this.pierMat, 1);
    add(parapetGeos, this.parapetMat, 2);
    add(ballastGeos, this.ballastMat, 0);
    add(railGeos, this.railMat, 2);
    this.map?.triggerRepaint();
  }

  public setTransitCorridors(corridors: TransitCorridor[]) {
    this.transitCorridors = corridors;
    this.clearTrains();
    if (this.renderer) {
      this.rebuildTransitTracks();
    }
  }

  public updateTrains(trains: MapTrain[]) {
    this.pendingTrains = trains;
    if (!this.trainAssets || this.disposed) return;

    const m = (lon: number, lat: number) => maplibregl.MercatorCoordinate.fromLngLat([lon, lat], 0);
    const activeKeys = new Set<string>();

    for (const tr of trains) {
      for (let c = 0; c < tr.cars.length; c++) {
        const key = `${tr.id}-${c}`;
        activeKeys.add(key);
        let mesh = this.trainMeshes.get(key);
        const pose = tr.cars[c];
        if (!mesh) {
          mesh = createTrainCoachMesh(
            tr.mode,
            tr.accentColor,
            pose.isFront,
            pose.isRear,
            tr.carLengthM,
            this.trainAssets
          );
          this.trainMeshes.set(key, mesh);
          this.trainsGroup.add(mesh);
        }
        const mc = m(pose.lon, pose.lat);
        mesh.position.set(
          (mc.x - this.refMerc.x) / this.meterScale,
          tr.elevationM + 0.14,
          (this.refMerc.y - mc.y) / this.meterScale
        );
        mesh.rotation.y = -pose.bearingRad;
      }
    }

    for (const [key, mesh] of this.trainMeshes.entries()) {
      if (!activeKeys.has(key)) {
        this.trainsGroup.remove(mesh);
        this.trainMeshes.delete(key);
      }
    }

    if (trains.length > 0) {
      this.map?.triggerRepaint();
    }
  }

  /**
   * Positions and animates realistic 3D cars, taxis, shuttle buses, two-wheelers &
   * articulated walking humans directly inside the real-world Three.js Mercator scene.
   */
  public updateActors(vehicles: MapVehicle[], pedestrians: MapPedestrian[]) {
    this.pendingVehicles = vehicles;
    this.pendingPeds = pedestrians;
    if (!this.actorAssets || this.disposed) return;

    const m = (lon: number, lat: number) => maplibregl.MercatorCoordinate.fromLngLat([lon, lat], 0);
    const activeV = new Set<number>();
    for (const v of vehicles) {
      activeV.add(v.id);
      let mesh = this.vehicleMeshes.get(v.id);
      if (!mesh) {
        mesh = createVehicleMesh(v.kind, v.color, this.actorAssets);
        this.vehicleMeshes.set(v.id, mesh);
        this.actorsGroup.add(mesh);
      }
      const mc = m(v.lon, v.lat);
      mesh.position.set(
        (mc.x - this.refMerc.x) / this.meterScale,
        0.04,
        (this.refMerc.y - mc.y) / this.meterScale
      );
      orientVehicleMesh(mesh, v);
    }
    for (const [id, mesh] of this.vehicleMeshes.entries()) {
      if (!activeV.has(id)) {
        this.actorsGroup.remove(mesh);
        this.vehicleMeshes.delete(id);
      }
    }

    const activeP = new Set<number>();
    for (const p of pedestrians) {
      activeP.add(p.id);
      let rig = this.humanRigs.get(p.id);
      if (!rig) {
        rig = createHumanRig(p.id, p.color, this.actorAssets);
        this.humanRigs.set(p.id, rig);
        this.actorsGroup.add(rig.group);
      }
      const mc = m(p.lon, p.lat);
      rig.group.position.set(
        (mc.x - this.refMerc.x) / this.meterScale,
        0.04,
        (this.refMerc.y - mc.y) / this.meterScale
      );
      rig.group.rotation.y = -p.bearingRad;
      updateHumanWalkPose(rig, p);
    }
    for (const [id, rig] of this.humanRigs.entries()) {
      if (!activeP.has(id)) {
        this.actorsGroup.remove(rig.group);
        this.humanRigs.delete(id);
      }
    }

    this.map?.triggerRepaint();
  }

  public setDataset(dataset: OsmParkDataset) {
    this.dataset = dataset;
    this.refLng = dataset.center[0];
    this.refLat = dataset.center[1];
    this.refMerc = maplibregl.MercatorCoordinate.fromLngLat([this.refLng, this.refLat], 0);
    this.meterScale = this.refMerc.meterInMercatorCoordinateUnits();
    this.clearActors();
    this.clearTrains();
    if (this.renderer) {
      this.rebuildParkGeometry();
      this.rebuildTransitTracks();
      if (this.pendingVehicles.length > 0 || this.pendingPeds.length > 0) {
        this.updateActors(this.pendingVehicles, this.pendingPeds);
      }
      if (this.pendingTrains.length > 0) {
        this.updateTrains(this.pendingTrains);
      }
    }
  }

  public setSelectedId(id: string | null) {
    if (this.selectedId === id) return;
    this.selectedId = id;
    this.rebuildHighlight();
  }

  public applyLighting(preset: LightingPreset) {
    this.lighting = preset;
    if (this.actorAssets) {
      applyActorLighting(this.actorAssets, preset);
    }
    if (this.trainAssets) {
      applyTrainLighting(this.trainAssets, preset);
    }
    if (preset === 'night') {
      this.hemiLight.color.set('#3b5998');
      this.hemiLight.groundColor.set('#0f172a');
      this.hemiLight.intensity = 0.68;
      this.keyLight.color.set('#7dd3fc');
      this.keyLight.intensity = 0.65;
      this.keyLight.position.set(160, 220, -140);
      this.rimLight.intensity = 0.55;
      Object.values(this.facadeMats).forEach((m) => {
        if (!m) return;
        m.emissiveIntensity = 1.08;
      });
      if (this.interiorSlabMat) this.interiorSlabMat.emissiveIntensity = 0.42;
      if (this.coreMat) this.coreMat.emissiveIntensity = 0.45;
      if (this.skylightMat) this.skylightMat.emissiveIntensity = 0.6;
      if (this.lampMat) this.lampMat.emissiveIntensity = 1.6;
      if (this.treeCrownMat) this.treeCrownMat.color.set('#1f4530');
      if (this.slabTrimMat) this.slabTrimMat.color.set('#475569');
    } else if (preset === 'golden') {
      this.hemiLight.color.set('#ffdcb5');
      this.hemiLight.groundColor.set('#5a4e48');
      this.hemiLight.intensity = 0.88;
      this.keyLight.color.set('#ffba73');
      this.keyLight.intensity = 1.75;
      this.keyLight.position.set(240, 125, -80);
      this.rimLight.color.set('#93b5e1');
      this.rimLight.intensity = 0.6;
      Object.values(this.facadeMats).forEach((m) => {
        if (!m) return;
        m.emissiveIntensity = 0.28;
      });
      if (this.interiorSlabMat) this.interiorSlabMat.emissiveIntensity = 0.14;
      if (this.coreMat) this.coreMat.emissiveIntensity = 0.08;
      if (this.skylightMat) this.skylightMat.emissiveIntensity = 0.2;
      if (this.lampMat) this.lampMat.emissiveIntensity = 0.85;
      if (this.treeCrownMat) this.treeCrownMat.color.set('#4a7542');
      if (this.slabTrimMat) this.slabTrimMat.color.set('#dfd6c8');
    } else {
      this.hemiLight.color.set('#f0f7ff');
      this.hemiLight.groundColor.set('#6b7a8c');
      this.hemiLight.intensity = 1.28;
      this.keyLight.color.set('#fff7ea');
      this.keyLight.intensity = 1.68;
      this.keyLight.position.set(190, 260, -140);
      this.rimLight.color.set('#b3d4f5');
      this.rimLight.intensity = 0.72;
      Object.values(this.facadeMats).forEach((m) => {
        if (!m) return;
        m.emissiveIntensity = 0.12;
      });
      if (this.interiorSlabMat) this.interiorSlabMat.emissiveIntensity = 0.08;
      if (this.coreMat) this.coreMat.emissiveIntensity = 0.05;
      if (this.skylightMat) this.skylightMat.emissiveIntensity = 0.1;
      if (this.lampMat) this.lampMat.emissiveIntensity = 0.12;
      if (this.treeCrownMat) this.treeCrownMat.color.set('#3f7d4c');
      if (this.slabTrimMat) this.slabTrimMat.color.set('#d8d5cd');
    }
    this.map?.triggerRepaint();
  }

  public applyFacadeMode(mode: MapFacadeMode) {
    this.facadeMode = mode;
    (Object.keys(this.facadeMats) as FacadeArchetype[]).forEach((arch) => {
      const m = this.facadeMats[arch];
      if (!m) return;
      if (mode === 'glass') {
        m.opacity = arch === 'lobby' ? 0.72 : 0.96;
        m.depthWrite = arch !== 'lobby';
        m.visible = true;
      } else if (mode === 'cutaway') {
        // Semi-transparent windows reveal EVERY interior floor slab & elevator core inside!
        m.opacity = arch === 'lobby' ? 0.34 : 0.44;
        m.depthWrite = false;
        m.visible = true;
      } else {
        // X-Ray mode: ultra-translucent glass shell showing complete structural skeleton & floors
        m.opacity = 0.18;
        m.depthWrite = false;
        m.visible = true;
      }
      m.needsUpdate = true;
    });
    const roofMats = [
      this.roofMat,
      this.metalRoofMat,
      this.terracottaRoofMat,
      this.domeMat,
      this.parkingRoofMat,
    ];
    for (const rm of roofMats) {
      if (!rm) continue;
      rm.transparent = mode !== 'glass';
      rm.opacity = mode === 'glass' ? 1 : mode === 'cutaway' ? 0.28 : 0.12;
      rm.depthWrite = mode === 'glass';
      rm.needsUpdate = true;
    }
    if (this.interiorSlabMat) {
      this.interiorSlabMat.color.set(mode === 'glass' ? '#ffffff' : '#f8e9c4');
      this.interiorSlabMat.emissiveIntensity =
        mode === 'xray' ? 0.5 : mode === 'cutaway' ? 0.34 : this.lighting === 'night' ? 0.42 : 0.08;
    }
    if (this.coreMat) {
      this.coreMat.color.set(mode === 'glass' ? '#475569' : '#0284c7');
      this.coreMat.emissiveIntensity = mode === 'xray' ? 0.6 : mode === 'cutaway' ? 0.38 : 0.05;
    }
    this.map?.triggerRepaint();
  }

  /**
   * Picks the exact real 3D building under a screen pixel coordinate using the last
   * rendered local-to-clip matrix so clicks on tall tilted buildings feel effortless.
   */
  public pickBuildingAtPoint(
    screenX: number,
    screenY: number,
    canvasW: number,
    canvasH: number
  ): OsmBuildingFeature | null {
    if (this.pickRecords.length === 0 || canvasW <= 0 || canvasH <= 0) return null;
    const ndcX = (screenX / canvasW) * 2 - 1;
    const ndcY = -(screenY / canvasH) * 2 + 1;

    const inv = this.lastLocalMvp.clone();
    if (Math.abs(inv.determinant()) < 1e-24) return null;
    inv.invert();

    const near = new THREE.Vector3(ndcX, ndcY, -1).applyMatrix4(inv);
    const far = new THREE.Vector3(ndcX, ndcY, 1).applyMatrix4(inv);
    const dir = far.sub(near).normalize();

    const raycaster = new THREE.Raycaster(near, dir, 0.1, 20000);
    const hits = raycaster.intersectObjects(this.pickGroup.children, false);
    if (hits.length === 0) return null;
    const id = hits[0].object.userData?.buildingId;
    if (!id) return null;
    const rec = this.pickRecords.find((r) => r.feature.properties.id === id);
    return rec ? rec.feature : null;
  }

  onAdd(map: maplibregl.Map, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl as WebGLRenderingContext,
      antialias: true,
    });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.initMaterials(maxAniso);
    this.rebuildParkGeometry();
    this.rebuildTransitTracks();
    if (this.pendingVehicles.length > 0 || this.pendingPeds.length > 0) {
      this.updateActors(this.pendingVehicles, this.pendingPeds);
    }
    if (this.pendingTrains.length > 0) {
      this.updateTrains(this.pendingTrains);
    }
  }

  render(gl: WebGLRenderingContext | WebGL2RenderingContext, options: maplibregl.CustomRenderMethodInput) {
    if (!this.renderer || this.disposed) return;

    const rawMatrix =
      options.defaultProjectionData?.mainMatrix ?? options.modelViewProjectionMatrix;
    const mvp = new THREE.Matrix4().fromArray(rawMatrix as unknown as number[]);
    const localToMerc = new THREE.Matrix4()
      .makeTranslation(this.refMerc.x, this.refMerc.y, 0)
      .scale(new THREE.Vector3(this.meterScale, this.meterScale, this.meterScale))
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));

    this.lastLocalMvp.multiplyMatrices(mvp, localToMerc);
    this.camera.projectionMatrix.copy(this.lastLocalMvp);
    this.camera.projectionMatrixInverse.copy(this.lastLocalMvp).invert();

    this.renderer.resetState();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    this.renderer.render(this.scene, this.camera);
    this.renderer.resetState();
  }

  onRemove() {
    this.disposed = true;
    this.clearGroup(this.worldGroup);
    this.clearGroup(this.transitGroup);
    this.clearGroup(this.pickGroup);
    this.clearGroup(this.highlightGroup);
    this.clearActors();
    this.clearTrains();
    this.actorAssets?.dispose();
    this.actorAssets = null;
    this.trainAssets?.dispose();
    this.trainAssets = null;
    if (this.facades) {
      Object.values(this.facades).forEach((f) => f?.dispose());
      this.facades = null;
    }
    this.floorTex?.dispose();
    this.roofTex?.dispose();
    this.solarTex?.dispose();
    this.helipadTex?.dispose();
    this.parkingDeckTex?.dispose();
    Object.values(this.facadeMats).forEach((m) => m?.dispose());
    this.interiorSlabMat?.dispose();
    this.coreMat?.dispose();
    this.slabTrimMat?.dispose();
    this.roofMat?.dispose();
    this.metalRoofMat?.dispose();
    this.terracottaRoofMat?.dispose();
    this.domeMat?.dispose();
    this.parkingRoofMat?.dispose();
    this.helipadMat?.dispose();
    this.crownFinMat?.dispose();
    this.hvacMat?.dispose();
    this.solarMat?.dispose();
    this.skylightMat?.dispose();
    this.treeTrunkMat?.dispose();
    this.treeCrownMat?.dispose();
    this.poleMat?.dispose();
    this.lampMat?.dispose();
    this.viaductMat?.dispose();
    this.pierMat?.dispose();
    this.parapetMat?.dispose();
    this.ballastMat?.dispose();
    this.railMat?.dispose();
    this.highlightMat?.dispose();
    this.renderer = null;
    this.map = null;
  }
}
