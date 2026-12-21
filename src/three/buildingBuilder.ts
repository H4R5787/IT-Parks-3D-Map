import * as THREE from 'three';
import type { Campus, LightingPreset, ModelMaterialStyle } from '../types/campus';
import { calculateFloorElevation } from '../utils/campusUtils';
import {
  createContactShadowTexture,
  createFacadeTextureSet,
  createPlazaTexture,
} from './textures';

export interface ExplodeLayer {
  object: THREE.Object3D;
  baseY: number;
  floorIndex: number;
  baseFloorHeight: number;
  totalFloors: number;
}

export interface BuiltCampusModel {
  root: THREE.Group;
  explodeLayers: ExplodeLayer[];
  windowMaterials: THREE.MeshStandardMaterial[];
  lampBulbMaterial: THREE.MeshStandardMaterial;
  blueprintEdges: THREE.LineSegments[];
  footprintSize: { width: number; depth: number; height: number };
  applyLighting: (preset: LightingPreset, style: ModelMaterialStyle) => void;
  applyStyle: (style: ModelMaterialStyle, lighting: LightingPreset) => void;
  setExplode: (explodeFactor: number) => void;
  dispose: () => void;
}

interface StyleMaterialBundle {
  glass: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  podium: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  lawn: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  lampPole: THREE.MeshStandardMaterial;
  context: THREE.MeshStandardMaterial;
  treeTrunk: THREE.MeshStandardMaterial;
  treeFoliage: THREE.MeshStandardMaterial;
  terraceGreen: THREE.MeshStandardMaterial;
  slabEdge: THREE.MeshStandardMaterial;
  origColors: Map<THREE.MeshStandardMaterial, { color: number; roughness: number; metalness: number; opacity: number; transparent: boolean; hasMap: boolean }>;
}

const SCALE = 0.42; // Converts real-world meters to compact studio units (~30-60 units)

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true,
  edgeList?: THREE.LineSegments[],
  edgeMat?: THREE.LineBasicMaterial
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  if (edgeList && edgeMat) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 22), edgeMat);
    edges.position.copy(m.position);
    edges.rotation.copy(m.rotation);
    edges.visible = false;
    parent.add(edges);
    edgeList.push(edges);
  }
  return m;
}

/**
 * Populates instanced architectural trees (trunks + layered crowns) around the
 * campus perimeter and courtyards with subtle scale & color variation.
 */
function addInstancedTrees(
  parent: THREE.Group,
  positions: Array<{ x: number; z: number; scale?: number }>,
  trunkMat: THREE.MeshStandardMaterial,
  foliageMat: THREE.MeshStandardMaterial,
  seed: number,
  disposables: { geometries: THREE.BufferGeometry[] }
): void {
  if (positions.length === 0) return;
  const rng = seededRandom(seed);

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.5, 6);
  trunkGeo.translate(0, 0.75, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.15, 1);
  crownGeo.scale(1, 0.85, 1);
  crownGeo.translate(0, 2.05, 0);
  disposables.geometries.push(trunkGeo, crownGeo);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, foliageMat, positions.length);
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  positions.forEach((p, idx) => {
    const s = (p.scale ?? 1) * (0.85 + rng() * 0.3);
    dummy.position.set(p.x, 0.08, p.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    const stretchY = 0.9 + rng() * 0.28;
    dummy.scale.set(s * (0.95 + rng() * 0.16), s * stretchY, s * (0.95 + rng() * 0.16));
    dummy.updateMatrix();
    crowns.setMatrixAt(idx, dummy.matrix);

    tint.setHSL(0.28 + (rng() - 0.5) * 0.06, 0.34 + rng() * 0.14, 0.32 + rng() * 0.12);
    crowns.setColorAt(idx, tint);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();

  parent.add(trunks, crowns);
}

/**
 * Adds a sleek tapered architectural lamp post along campus walkways.
 */
function addLampPost(
  parent: THREE.Group,
  x: number,
  z: number,
  poleMat: THREE.MeshStandardMaterial,
  bulbMat: THREE.MeshStandardMaterial,
  poleGeo: THREE.BufferGeometry,
  headGeo: THREE.BufferGeometry
): void {
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(x, 1.35, z);
  const head = new THREE.Mesh(headGeo, bulbMat);
  head.position.set(x, 2.75, z);
  parent.add(pole, head);
}

/**
 * Adds subtle low-contrast surrounding context city blocks far from the hero
 * building so the campus feels embedded in a real IT corridor rather than
 * floating on an empty slab.
 */
function addContextBlocks(
  parent: THREE.Group,
  clearW: number,
  clearD: number,
  mat: THREE.MeshStandardMaterial,
  seed: number,
  disposables: { geometries: THREE.BufferGeometry[] }
): void {
  const rng = seededRandom(seed + 91);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  disposables.geometries.push(boxGeo);

  const count = 28;
  const inst = new THREE.InstancedMesh(boxGeo, mat, count);
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let placed = 0;
  let attempts = 0;
  while (placed < count && attempts < 200) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const dist = Math.max(clearW, clearD) * 0.72 + 12 + rng() * 42;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (Math.abs(x) < clearW * 0.7 && Math.abs(z) < clearD * 0.7) continue;

    const bw = 7 + rng() * 14;
    const bd = 7 + rng() * 12;
    const bh = 3.5 + rng() * 14;
    dummy.position.set(x, bh * 0.5, z);
    dummy.rotation.set(0, Math.round(rng()) * (Math.PI / 2) + (rng() - 0.5) * 0.12, 0);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

/**
 * Helper to create a curved rounded wing shape (used by TCS butterfly & Infosys wings).
 */
function createCurvedWingShape(w: number, d: number, curveOffset: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w * 0.5;
  const hd = d * 0.5;
  s.moveTo(-hw, -hd * 0.6);
  s.quadraticCurveTo(0, -hd - curveOffset, hw, -hd * 0.6);
  s.quadraticCurveTo(hw + 1.8, 0, hw, hd * 0.6);
  s.quadraticCurveTo(0, hd + curveOffset * 0.4, -hw, hd * 0.6);
  s.quadraticCurveTo(-hw - 1.8, 0, -hw, -hd * 0.6);
  return s;
}

/**
 * Helper to create a chamfered rectangular tower floor plate (Accenture / Cognizant).
 */
function createChamferedShape(w: number, d: number, chamfer: number): THREE.Shape {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const c = Math.min(chamfer, hw * 0.45, hd * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + c, -hd);
  s.lineTo(hw - c, -hd);
  s.lineTo(hw, -hd + c);
  s.lineTo(hw, hd - c);
  s.lineTo(hw - c, hd);
  s.lineTo(-hw + c, hd);
  s.lineTo(-hw, hd - c);
  s.lineTo(-hw, -hd + c);
  s.closePath();
  return s;
}

/**
 * Scales ExtrudeGeometry side-wall UVs from raw world meters to normalized
 * architectural window-grid repeats so glass curtain walls render crisply.
 */
function scaleExtrudeUVs(geo: THREE.ExtrudeGeometry, uScale = 0.08, vScale = 0.35): THREE.ExtrudeGeometry {
  const uv = geo.getAttribute('uv');
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

/**
 * Builds the complete composite multi-part 3D architectural campus model for
 * any Campus record in the dataset.
 */
export function buildCampusModel(campus: Campus, maxAnisotropy: number): BuiltCampusModel {
  const root = new THREE.Group();
  root.name = `campus-${campus.id}`;

  const explodeLayers: ExplodeLayer[] = [];
  const blueprintEdges: THREE.LineSegments[] = [];
  const disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  } = { geometries: [], materials: [], textures: [] };

  const facadeTex = createFacadeTextureSet(
    campus.palette.glass,
    campus.palette.frame,
    maxAnisotropy,
    campus.id.length * 1.7 + campus.yearOpened * 0.03
  );
  const plazaTex = createPlazaTexture(campus.palette.podium, maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  disposables.textures.push(
    facadeTex.colorMap,
    facadeTex.emissiveMap,
    facadeTex.roughnessMap,
    plazaTex.map,
    plazaTex.bumpMap,
    shadowTex
  );

  // Material bundle calibrated with >=0.25 roughness separation between adjacent parts
  const glass = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dbe8f5'),
    map: facadeTex.colorMap,
    roughnessMap: facadeTex.roughnessMap,
    emissive: new THREE.Color('#ffd996'),
    emissiveMap: facadeTex.emissiveMap,
    emissiveIntensity: 0.0,
    roughness: 0.14,
    metalness: 0.38,
    envMapIntensity: 0.85,
  });

  const frame = new THREE.MeshStandardMaterial({
    color: new THREE.Color(campus.palette.frame),
    roughness: 0.42,
    metalness: 0.48,
  });

  const slabEdge = new THREE.MeshStandardMaterial({
    color: new THREE.Color(campus.palette.frame).clone().multiplyScalar(0.92),
    roughness: 0.72,
    metalness: 0.12,
  });

  const podium = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plazaTex.map,
    bumpMap: plazaTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.04,
  });

  const roof = new THREE.MeshStandardMaterial({
    color: new THREE.Color(campus.palette.roof),
    roughness: 0.82,
    metalness: 0.08,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(campus.palette.accent),
    roughness: 0.34,
    metalness: 0.52,
  });

  const water = new THREE.MeshStandardMaterial({
    color: new THREE.Color(campus.palette.water),
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });

  const lawn = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6f9664'),
    roughness: 0.94,
    metalness: 0.0,
  });

  const terraceGreen = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a874f'),
    roughness: 0.92,
    metalness: 0.0,
  });

  const road = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#475569'),
    roughness: 0.9,
    metalness: 0.02,
  });

  const lampBulb = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff5d6'),
    emissive: new THREE.Color('#ffd37a'),
    emissiveIntensity: 0.0,
    roughness: 0.2,
    metalness: 0.1,
  });

  const lampPole = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#334155'),
    roughness: 0.45,
    metalness: 0.72,
  });

  const context = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cbd5e1'),
    roughness: 0.88,
    metalness: 0.05,
  });

  const treeTrunk = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5c4632'),
    roughness: 0.95,
    metalness: 0.0,
  });

  const treeFoliage = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.88,
    metalness: 0.0,
  });

  const blueprintEdgeMat = new THREE.LineBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
  });

  const allMaterials = [
    glass, frame, slabEdge, podium, roof, accent, water, lawn, terraceGreen,
    road, lampBulb, lampPole, context, treeTrunk, treeFoliage, blueprintEdgeMat,
  ];
  disposables.materials.push(...allMaterials);

  const bundle: StyleMaterialBundle = {
    glass, frame, podium, roof, accent, water, lawn, road, lampBulb,
    lampPole, context, treeTrunk, treeFoliage, terraceGreen, slabEdge,
    origColors: new Map(),
  };

  ([
    glass, frame, podium, roof, accent, water, lawn, road,
    lampPole, context, treeTrunk, treeFoliage, terraceGreen, slabEdge,
  ] as THREE.MeshStandardMaterial[]).forEach((m) => {
    bundle.origColors.set(m, {
      color: m.color.getHex(),
      roughness: m.roughness,
      metalness: m.metalness,
      opacity: m.opacity,
      transparent: m.transparent,
      hasMap: Boolean(m.map),
    });
  });

  const bw = campus.dimensions.width * SCALE;
  const bd = campus.dimensions.depth * SCALE;
  const bh = campus.dimensions.height * SCALE;
  const floors = Math.max(4, campus.dimensions.floors);
  const floorH = bh / floors;

  // --- Shared Outdoor Campus Site ---
  const siteW = Math.max(66, bw + 26);
  const siteD = Math.max(54, bd + 24);

  // Soft radial contact shadow just above base ground plane
  const shadowPlaneGeo = new THREE.PlaneGeometry(siteW * 1.15, siteD * 1.15);
  shadowPlaneGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  disposables.geometries.push(shadowPlaneGeo);
  disposables.materials.push(shadowMat);
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowMat);
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // Podium plaza slab
  const plinthGeo = new THREE.BoxGeometry(siteW, 0.36, siteD);
  disposables.geometries.push(plinthGeo);
  addMesh(root, plinthGeo, podium, 0, 0.18, 0, false, true, blueprintEdges, blueprintEdgeMat);

  // Perimeter asphalt drive ring (slightly elevated to prevent Z-fighting)
  const driveFrontGeo = new THREE.BoxGeometry(siteW - 2, 0.06, 4.2);
  disposables.geometries.push(driveFrontGeo);
  addMesh(root, driveFrontGeo, road, 0, 0.39, siteD * 0.5 - 3.6, false, true);

  // Rear / side green lawn beds
  const lawnStripGeo = new THREE.BoxGeometry(siteW - 6, 0.08, 6.2);
  disposables.geometries.push(lawnStripGeo);
  addMesh(root, lawnStripGeo, lawn, 0, 0.4, -siteD * 0.5 + 4.4, false, true);

  // Street lamp geometry (shared)
  const lampPoleGeo = new THREE.CylinderGeometry(0.06, 0.09, 2.7, 6);
  const lampHeadGeo = new THREE.SphereGeometry(0.22, 8, 6);
  disposables.geometries.push(lampPoleGeo, lampHeadGeo);
  for (let i = -2; i <= 2; i++) {
    addLampPost(root, i * (siteW * 0.19), siteD * 0.5 - 6.6, lampPole, lampBulb, lampPoleGeo, lampHeadGeo);
  }

  // Context neighborhood massing around outer ring
  addContextBlocks(root, siteW, siteD, context, campus.yearOpened, disposables);

  // Track tree positions per archetype
  const treePositions: Array<{ x: number; z: number; scale?: number }> = [];
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) === 0 && campus.archetype !== 'pavilion_wings') continue;
    treePositions.push({ x: i * (siteW * 0.105), z: -siteD * 0.5 + 2.8, scale: 0.95 });
  }
  for (let j = -1; j <= 1; j++) {
    treePositions.push({ x: -siteW * 0.5 + 2.8, z: j * 11, scale: 1.05 });
    treePositions.push({ x: siteW * 0.5 - 2.8, z: j * 11, scale: 1.05 });
  }

  // Base elevation for building floor stack
  const baseY = 0.36;

  // --- Archetype-Specific Multi-Part Architectural Massing ---
  const buildGroup = new THREE.Group();
  root.add(buildGroup);

  const registerLayer = (object: THREE.Object3D, floorIndex: number, yPos: number) => {
    explodeLayers.push({ object, baseY: yPos, floorIndex, baseFloorHeight: floorH, totalFloors: floors });
  };

  if (campus.archetype === 'butterfly') {
    // TCS Siruseri / Banyan Park: Twin curved glass wings + vertical fins + skybridge + reflection pool
    const wingW = bw * 0.42;
    const wingD = bd * 0.72;
    const wingShape = createCurvedWingShape(wingW, wingD, 4.0);
    const wingSliceGeo = scaleExtrudeUVs(new THREE.ExtrudeGeometry(wingShape, {
      depth: floorH * 0.86,
      bevelEnabled: false,
      curveSegments: 16,
    }), 0.08, 0.36);
    wingSliceGeo.rotateX(-Math.PI / 2);
    const slabGeo = new THREE.ExtrudeGeometry(createCurvedWingShape(wingW + 0.5, wingD + 0.5, 4.05), {
      depth: floorH * 0.14,
      bevelEnabled: false,
      curveSegments: 16,
    });
    slabGeo.rotateX(-Math.PI / 2);
    const finGeo = new THREE.BoxGeometry(0.18, bh * 0.98, 0.7);
    const bridgeGeo = new THREE.BoxGeometry(bw * 0.32, floorH * 1.45, bd * 0.28);
    const poolGeo = new THREE.BoxGeometry(bw * 0.34, 0.12, bd * 0.48);
    const poolRimGeo = new THREE.BoxGeometry(bw * 0.37, 0.22, bd * 0.51);
    const coreGeo = new THREE.BoxGeometry(wingW * 0.32, bh * 1.04, wingD * 0.36);
    disposables.geometries.push(wingSliceGeo, slabGeo, finGeo, bridgeGeo, poolGeo, poolRimGeo, coreGeo);

    // Central reflection pool & stone rim
    addMesh(buildGroup, poolRimGeo, frame, 0, baseY + 0.08, bd * 0.26, false, true);
    addMesh(buildGroup, poolGeo, water, 0, baseY + 0.16, bd * 0.26, false, false);

    // Layered floor plates for smooth Explode view
    for (let f = 0; f < floors; f++) {
      const layer = new THREE.Group();
      const y = baseY + f * floorH;
      layer.position.y = y;

      // Left & Right butterfly wings
      addMesh(layer, wingSliceGeo, glass, -bw * 0.28, 0, -bd * 0.04, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, slabGeo, slabEdge, -bw * 0.28, floorH * 0.86, -bd * 0.04, true, true);
      addMesh(layer, wingSliceGeo, glass, bw * 0.28, 0, -bd * 0.04, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, slabGeo, slabEdge, bw * 0.28, floorH * 0.86, -bd * 0.04, true, true);

      // Central skybridge sits at ~62% height
      if (f === Math.floor(floors * 0.6)) {
        addMesh(layer, bridgeGeo, glass, 0, floorH * 0.1, -bd * 0.08, true, true, blueprintEdges, blueprintEdgeMat);
        const brRoof = new THREE.BoxGeometry(bw * 0.34, 0.28, bd * 0.32);
        disposables.geometries.push(brRoof);
        addMesh(layer, brRoof, frame, 0, floorH * 1.56, -bd * 0.08, true, true);
        addMesh(layer, brRoof, frame, 0, 0.0, -bd * 0.08, true, true);
      }

      // Vertical architectural fins flanking the curved front facade
      if (f === 0) {
        [-1, 1].forEach((side) => {
          const cx = side * bw * 0.28;
          for (let k = -3; k <= 3; k++) {
            const fx = cx + k * (wingW * 0.125);
            const curveZ = Math.cos((k / 3.5) * Math.PI * 0.5) * 3.8;
            addMesh(buildGroup, finGeo, frame, fx, baseY + bh * 0.49, -bd * 0.04 + wingD * 0.33 + curveZ * 0.55, true, false);
          }
        });
      }

      buildGroup.add(layer);
      registerLayer(layer, f, y);
    }

    // Rooftop skylight crowns & elevator cores
    const topLayer = new THREE.Group();
    const topY = baseY + floors * floorH;
    topLayer.position.y = topY;
    const crownGeo = new THREE.BoxGeometry(wingW * 0.55, 0.9, wingD * 0.44);
    const mastGeo = new THREE.CylinderGeometry(0.14, 0.22, 3.2, 8);
    disposables.geometries.push(crownGeo, mastGeo);
    addMesh(topLayer, crownGeo, roof, -bw * 0.28, 0.45, -bd * 0.04, true, true, blueprintEdges, blueprintEdgeMat);
    addMesh(topLayer, crownGeo, roof, bw * 0.28, 0.45, -bd * 0.04, true, true, blueprintEdges, blueprintEdgeMat);
    addMesh(topLayer, mastGeo, accent, bw * 0.28, 2.0, -bd * 0.04, false, false);
    buildGroup.add(topLayer);
    registerLayer(topLayer, floors, topY);

    // Palm / courtyard trees along pool edges
    treePositions.push(
      { x: -bw * 0.12, z: bd * 0.48, scale: 0.9 },
      { x: bw * 0.12, z: bd * 0.48, scale: 0.85 },
      { x: -bw * 0.16, z: bd * 0.24, scale: 0.72 },
      { x: bw * 0.16, z: bd * 0.24, scale: 0.72 }
    );
  } else if (campus.archetype === 'stepped_louvers') {
    // Wipro Sarjapur / Electronic City: Stepped precast white louver volumes + amphitheater + canopy
    const rearW = bw * 0.44;
    const rearD = bd * 0.76;
    const midGeo = new THREE.BoxGeometry(rearW, floorH * 0.88, rearD);
    const louverBandGeo = new THREE.BoxGeometry(rearW + 0.7, floorH * 0.16, rearD + 0.7);
    const canopyGeo = new THREE.BoxGeometry(bw * 0.28, 0.28, 5.2);
    disposables.geometries.push(midGeo, louverBandGeo, canopyGeo);

    for (let f = 0; f < floors; f++) {
      const layer = new THREE.Group();
      const y = baseY + f * floorH;
      layer.position.y = y;

      // Right tall rear block runs full height
      addMesh(layer, midGeo, glass, bw * 0.22, floorH * 0.44, -bd * 0.08, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, louverBandGeo, frame, bw * 0.22, floorH * 0.88, -bd * 0.08, true, true);

      // Left stepped front wing tapers back every 2 floors
      const stepTier = Math.floor(f / 2);
      const leftW = bw * (0.48 - stepTier * 0.06);
      const leftD = bd * (0.64 - stepTier * 0.11);
      const leftZ = bd * 0.06 - stepTier * 1.4;
      const lwGeo = new THREE.BoxGeometry(leftW, floorH * 0.86, leftD);
      const lSlabGeo = new THREE.BoxGeometry(leftW + 0.9, floorH * 0.18, leftD + 0.9);
      disposables.geometries.push(lwGeo, lSlabGeo);
      addMesh(layer, lwGeo, glass, -bw * 0.19, floorH * 0.43, leftZ, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, lSlabGeo, frame, -bw * 0.19, floorH * 0.88, leftZ, true, true);

      // Green terrace strip revealed at each setback step
      if (f > 0 && f % 2 === 0) {
        const gTerrGeo = new THREE.BoxGeometry(leftW + 0.4, 0.18, 2.2);
        disposables.geometries.push(gTerrGeo);
        addMesh(layer, gTerrGeo, terraceGreen, -bw * 0.19, 0.09, leftZ + leftD * 0.5 + 0.9, false, true);
      }

      // Vertical precast fins along front of stepped block
      const finCount = 6;
      const finG = new THREE.BoxGeometry(0.28, floorH * 0.96, 0.65);
      disposables.geometries.push(finG);
      for (let i = 0; i < finCount; i++) {
        const fx = -bw * 0.19 - leftW * 0.42 + (i / (finCount - 1)) * (leftW * 0.84);
        addMesh(layer, finG, frame, fx, floorH * 0.48, leftZ + leftD * 0.5 + 0.25, true, false);
      }

      // Cantilevered steel entrance canopy on ground floor
      if (f === 0) {
        addMesh(layer, canopyGeo, frame, -bw * 0.19, floorH * 0.95, leftZ + leftD * 0.5 + 2.8, true, true);
        const cg = new THREE.BoxGeometry(bw * 0.26, 0.14, 4.9);
        disposables.geometries.push(cg);
        addMesh(layer, cg, glass, -bw * 0.19, floorH * 1.02, leftZ + leftD * 0.5 + 2.8, false, false);
      }

      buildGroup.add(layer);
      registerLayer(layer, f, y);
    }

    // Landscaped semicircular amphitheater steps in right courtyard
    for (let r = 0; r < 4; r++) {
      const ampGeo = new THREE.CylinderGeometry(4.2 + r * 1.4, 4.5 + r * 1.4, 0.28, 18, 1, false, 0, Math.PI);
      disposables.geometries.push(ampGeo);
      const step = addMesh(buildGroup, ampGeo, r % 2 === 0 ? terraceGreen : podium, bw * 0.2, baseY + 0.14 + r * 0.18, bd * 0.42, false, true);
      step.rotation.y = Math.PI;
    }

    // Mechanical penthouse roof crown
    const crownLayer = new THREE.Group();
    const topY = baseY + floors * floorH;
    crownLayer.position.y = topY;
    const pentGeo = new THREE.BoxGeometry(rearW * 0.62, 1.4, rearD * 0.48);
    disposables.geometries.push(pentGeo);
    addMesh(crownLayer, pentGeo, roof, bw * 0.22, 0.7, -bd * 0.08, true, true, blueprintEdges, blueprintEdgeMat);
    buildGroup.add(crownLayer);
    registerLayer(crownLayer, floors, topY);

    treePositions.push(
      { x: bw * 0.36, z: bd * 0.38, scale: 0.9 },
      { x: bw * 0.04, z: bd * 0.44, scale: 0.8 },
      { x: -bw * 0.42, z: bd * 0.32, scale: 1.0 }
    );
  } else if (campus.archetype === 'pavilion_wings') {
    // Infosys Mysuru / E-City: Inclined oval glass-and-steel pavilion + curved white wings + lake
    const lakeGeo = new THREE.CylinderGeometry(bw * 0.24, bw * 0.24, 0.12, 28);
    const lakeRimGeo = new THREE.CylinderGeometry(bw * 0.255, bw * 0.26, 0.18, 28);
    disposables.geometries.push(lakeGeo, lakeRimGeo);
    addMesh(buildGroup, lakeRimGeo, podium, bw * 0.16, baseY + 0.05, bd * 0.2, false, true);
    addMesh(buildGroup, lakeGeo, water, bw * 0.16, baseY + 0.11, bd * 0.2, false, false);

    // Sweeping back wing floor stack (explodable)
    const wingW = bw * 0.84;
    const wingD = bd * 0.32;
    const wingShape = createCurvedWingShape(wingW, wingD, 4.8);
    const wingGeo = scaleExtrudeUVs(new THREE.ExtrudeGeometry(wingShape, { depth: floorH * 0.8, bevelEnabled: false, curveSegments: 22 }), 0.07, 0.36);
    wingGeo.rotateX(-Math.PI / 2);
    const slabGeo = new THREE.ExtrudeGeometry(createCurvedWingShape(wingW + 0.8, wingD + 0.8, 4.9), { depth: floorH * 0.2, bevelEnabled: false, curveSegments: 22 });
    slabGeo.rotateX(-Math.PI / 2);
    disposables.geometries.push(wingGeo, slabGeo);

    for (let f = 0; f < floors; f++) {
      const layer = new THREE.Group();
      const y = baseY + f * floorH;
      layer.position.y = y;
      addMesh(layer, wingGeo, glass, -bw * 0.04, 0, -bd * 0.2, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, slabGeo, frame, -bw * 0.04, floorH * 0.8, -bd * 0.2, true, true);
      buildGroup.add(layer);
      registerLayer(layer, f, y);
    }

    // Iconic inclined oval glass-and-steel pavilion rising from the lake edge
    const pavilionGroup = new THREE.Group();
    const pavBaseY = baseY;
    pavilionGroup.position.set(bw * 0.14, pavBaseY, bd * 0.18);
    const pavShellGeo = new THREE.CylinderGeometry(4.6, 5.4, bh * 0.92, 24, 6);
    const pavCapGeo = new THREE.SphereGeometry(4.6, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45);
    disposables.geometries.push(pavShellGeo, pavCapGeo);
    const pavShell = addMesh(pavilionGroup, pavShellGeo, glass, 0, bh * 0.42, 0, true, true, blueprintEdges, blueprintEdgeMat);
    pavShell.rotation.z = -0.24;
    const pavCap = addMesh(pavilionGroup, pavCapGeo, glass, 1.05, bh * 0.82, 0, true, false);
    pavCap.rotation.z = -0.24;
    // Diagrid steel rings wrapping the tilted pavilion
    const ringGeo = new THREE.TorusGeometry(5.05, 0.2, 8, 28);
    disposables.geometries.push(ringGeo);
    for (let r = 0; r < 5; r++) {
      const ring = new THREE.Mesh(ringGeo, frame);
      ring.rotation.x = Math.PI / 2;
      ring.rotation.y = 0.24;
      ring.position.set(r * 0.65 - 0.6, 1.8 + r * (bh * 0.17), 0);
      ring.scale.setScalar(1.04 - r * 0.03);
      pavilionGroup.add(ring);
    }
    buildGroup.add(pavilionGroup);
    registerLayer(pavilionGroup, floors, pavBaseY);

    // Colonnade arcade columns framing the waterfront promenade
    const colGeo = new THREE.BoxGeometry(0.42, 4.0, 0.42);
    const beamGeo = new THREE.BoxGeometry(bw * 0.48, 0.42, 1.6);
    disposables.geometries.push(colGeo, beamGeo);
    for (let c = 0; c < 8; c++) {
      addMesh(buildGroup, colGeo, frame, -bw * 0.36 + c * (bw * 0.068), baseY + 2.0, bd * 0.26, true, true);
    }
    addMesh(buildGroup, beamGeo, frame, -bw * 0.12, baseY + 4.1, bd * 0.26, true, true);

    treePositions.push(
      { x: -bw * 0.36, z: bd * 0.42, scale: 1.05 },
      { x: -bw * 0.26, z: bd * 0.44, scale: 0.9 },
      { x: -bw * 0.42, z: bd * 0.16, scale: 0.95 }
    );
  } else if (campus.archetype === 'diagrid_cantilever') {
    // HCLTech Noida / Chennai: Angular sapphire blocks + diagonal white steel diagrid + cantilevered sky-lobby
    const leftW = bw * 0.42;
    const rightW = bw * 0.4;
    const wingD = bd * 0.62;
    const leftGeo = new THREE.BoxGeometry(leftW, floorH * 0.9, wingD);
    const rightGeo = new THREE.BoxGeometry(rightW, floorH * 0.9, wingD * 0.85);
    const slabGeoL = new THREE.BoxGeometry(leftW + 0.35, floorH * 0.1, wingD + 0.35);
    const slabGeoR = new THREE.BoxGeometry(rightW + 0.35, floorH * 0.1, wingD * 0.85 + 0.35);
    const cantGeo = new THREE.BoxGeometry(bw * 0.64, floorH * 1.9, bd * 0.38);
    disposables.geometries.push(leftGeo, rightGeo, slabGeoL, slabGeoR, cantGeo);

    for (let f = 0; f < floors; f++) {
      const layer = new THREE.Group();
      const y = baseY + f * floorH;
      layer.position.y = y;

      if (f < floors - 1) {
        addMesh(layer, leftGeo, glass, -bw * 0.24, floorH * 0.45, -bd * 0.06, true, true, blueprintEdges, blueprintEdgeMat);
        addMesh(layer, slabGeoL, slabEdge, -bw * 0.24, floorH * 0.92, -bd * 0.06, true, true);
      }
      addMesh(layer, rightGeo, glass, bw * 0.25, floorH * 0.45, -bd * 0.02, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, slabGeoR, slabEdge, bw * 0.25, floorH * 0.92, -bd * 0.02, true, true);

      // Dramatic cantilevered sky-lobby projecting forward across the entry court
      if (f === Math.floor(floors * 0.55)) {
        const cant = addMesh(layer, cantGeo, glass, 0.5, floorH * 0.85, bd * 0.22, true, true, blueprintEdges, blueprintEdgeMat);
        cant.rotation.y = 0.08;
        const cTop = new THREE.BoxGeometry(bw * 0.66, 0.35, bd * 0.4);
        disposables.geometries.push(cTop);
        const cap = addMesh(layer, cTop, frame, 0.5, floorH * 1.85, bd * 0.22, true, true);
        cap.rotation.y = 0.08;
        const baseCap = addMesh(layer, cTop, frame, 0.5, -0.05, bd * 0.22, true, true);
        baseCap.rotation.y = 0.08;
      }

      buildGroup.add(layer);
      registerLayer(layer, f, y);
    }

    // Exposed diagonal white steel diagrid X-bracing across the front glass facade
    const strutLen = Math.hypot(wingD * 0.3, bh * 0.5);
    const strutGeo = new THREE.BoxGeometry(0.32, strutLen, 0.36);
    disposables.geometries.push(strutGeo);
    for (let i = 0; i < 3; i++) {
      const gx = -bw * 0.38 + i * (leftW * 0.34);
      const s1 = addMesh(buildGroup, strutGeo, frame, gx, baseY + bh * 0.42, wingD * 0.5 - bd * 0.06 + 0.2, true, false);
      s1.rotation.z = 0.46;
      const s2 = addMesh(buildGroup, strutGeo, frame, gx, baseY + bh * 0.42, wingD * 0.5 - bd * 0.06 + 0.2, true, false);
      s2.rotation.z = -0.46;
    }
    for (let i = 0; i < 2; i++) {
      const gx = bw * 0.16 + i * (rightW * 0.44);
      const s1 = addMesh(buildGroup, strutGeo, frame, gx, baseY + bh * 0.48, wingD * 0.42 - bd * 0.02 + 0.2, true, false);
      s1.rotation.z = 0.44;
      const s2 = addMesh(buildGroup, strutGeo, frame, gx, baseY + bh * 0.48, wingD * 0.42 - bd * 0.02 + 0.2, true, false);
      s2.rotation.z = -0.44;
    }

    // Sculpted architectural concrete planters with greenery
    const planterRimGeo = new THREE.BoxGeometry(5.6, 0.65, 2.5);
    const planterSoilGeo = new THREE.BoxGeometry(4.9, 0.72, 1.85);
    disposables.geometries.push(planterRimGeo, planterSoilGeo);
    addMesh(buildGroup, planterRimGeo, frame, -bw * 0.18, baseY + 0.32, bd * 0.44, false, true);
    addMesh(buildGroup, planterSoilGeo, terraceGreen, -bw * 0.18, baseY + 0.36, bd * 0.44, false, true);
    addMesh(buildGroup, planterRimGeo, frame, bw * 0.22, baseY + 0.32, bd * 0.44, false, true);
    addMesh(buildGroup, planterSoilGeo, terraceGreen, bw * 0.22, baseY + 0.36, bd * 0.44, false, true);
  } else if (campus.archetype === 'biophilic_terraces') {
    // Tech Mahindra / Capgemini: Stepped cedar louvers + cascading green sky terraces + sunken pond
    const pondGeo = new THREE.BoxGeometry(bw * 0.42, 0.12, bd * 0.34);
    disposables.geometries.push(pondGeo);
    addMesh(buildGroup, pondGeo, water, 0, baseY + 0.08, bd * 0.22, false, false);

    for (let f = 0; f < floors; f++) {
      const layer = new THREE.Group();
      const y = baseY + f * floorH;
      layer.position.y = y;

      const shrink = f * 0.065;
      const mainW = bw * (0.94 - shrink);
      const mainD = bd * (0.46 - f * 0.025);
      const rearZ = -bd * 0.2 - f * 0.85;

      const glassBox = new THREE.BoxGeometry(mainW, floorH * 0.72, mainD);
      const louverTray = new THREE.BoxGeometry(mainW + 1.6, floorH * 0.28, mainD + 2.2);
      const greenEdge = new THREE.BoxGeometry(mainW + 0.9, 0.22, 1.5);
      disposables.geometries.push(glassBox, louverTray, greenEdge);

      addMesh(layer, glassBox, glass, 0, floorH * 0.36, rearZ, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, louverTray, frame, 0, floorH * 0.86, rearZ + 0.6, true, true);
      addMesh(layer, greenEdge, terraceGreen, 0, floorH * 1.03, rearZ + mainD * 0.5 + 0.85, false, true);

      // Side wings wrap around the courtyard pond on lower 4 floors
      if (f < Math.max(3, Math.floor(floors * 0.65))) {
        const armD = bd * (0.48 - f * 0.06);
        const armW = bw * 0.18;
        const armGeo = new THREE.BoxGeometry(armW, floorH * 0.72, armD);
        const armBand = new THREE.BoxGeometry(armW + 1.0, floorH * 0.28, armD + 1.0);
        disposables.geometries.push(armGeo, armBand);
        [-1, 1].forEach((side) => {
          const ax = side * (mainW * 0.5 - armW * 0.5);
          addMesh(layer, armGeo, glass, ax, floorH * 0.36, rearZ + mainD * 0.5 + armD * 0.5 - 0.5, true, true, blueprintEdges, blueprintEdgeMat);
          addMesh(layer, armBand, frame, ax, floorH * 0.86, rearZ + mainD * 0.5 + armD * 0.5 - 0.5, true, true);
        });
      }

      buildGroup.add(layer);
      registerLayer(layer, f, y);
    }

    treePositions.push(
      { x: -bw * 0.26, z: bd * 0.38, scale: 0.9 },
      { x: bw * 0.26, z: bd * 0.38, scale: 0.9 },
      { x: 0, z: bd * 0.48, scale: 0.8 }
    );
  } else if (campus.archetype === 'chamfered_tower') {
    // Accenture / Cognizant: Tall crystalline chamfered tower + stone arcade podium + glowing crown
    const podW = bw * 1.05;
    const podD = bd * 1.02;
    const podH = floorH * 2;
    const podGeo = new THREE.BoxGeometry(podW, podH, podD);
    const podGlassGeo = new THREE.BoxGeometry(podW * 0.88, podH * 0.85, podD * 0.88);
    disposables.geometries.push(podGeo, podGlassGeo);

    // Podium layer with colonnade arcade columns
    const podLayer = new THREE.Group();
    podLayer.position.y = baseY;
    addMesh(podLayer, podGlassGeo, glass, 0, podH * 0.48, 0, true, true, blueprintEdges, blueprintEdgeMat);
    const colGeo = new THREE.BoxGeometry(0.95, podH, 0.95);
    const podRoofGeo = new THREE.BoxGeometry(podW + 0.6, 0.48, podD + 0.6);
    disposables.geometries.push(colGeo, podRoofGeo);
    for (let i = -3; i <= 3; i++) {
      addMesh(podLayer, colGeo, frame, i * (podW * 0.148), podH * 0.5, podD * 0.48, true, true);
      addMesh(podLayer, colGeo, frame, i * (podW * 0.148), podH * 0.5, -podD * 0.48, true, true);
    }
    addMesh(podLayer, podRoofGeo, roof, 0, podH + 0.15, 0, true, true);
    buildGroup.add(podLayer);
    registerLayer(podLayer, 0, baseY);

    // Chamfered tapering tower floors
    for (let f = 2; f < floors; f++) {
      const layer = new THREE.Group();
      const y = baseY + f * floorH;
      layer.position.y = y;

      const t = (f - 2) / Math.max(1, floors - 2);
      const scaleW = 1 - t * 0.16;
      const shape = createChamferedShape(bw * 0.78 * scaleW, bd * 0.74 * scaleW, 2.8);
      const sliceGeo = scaleExtrudeUVs(new THREE.ExtrudeGeometry(shape, { depth: floorH * 0.84, bevelEnabled: false }), 0.09, 0.38);
      sliceGeo.rotateX(-Math.PI / 2);
      const bandShape = createChamferedShape(bw * 0.8 * scaleW, bd * 0.76 * scaleW, 2.85);
      const bandGeo = new THREE.ExtrudeGeometry(bandShape, { depth: floorH * 0.16, bevelEnabled: false });
      bandGeo.rotateX(-Math.PI / 2);
      disposables.geometries.push(sliceGeo, bandGeo);

      addMesh(layer, sliceGeo, glass, 0, 0, 0, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, bandGeo, frame, 0, floorH * 0.84, 0, true, true);

      buildGroup.add(layer);
      registerLayer(layer, f - 1, y);
    }

    // Illuminated crown lantern at roof
    const crownLayer = new THREE.Group();
    const topY = baseY + floors * floorH;
    crownLayer.position.y = topY;
    const crownShape = createChamferedShape(bw * 0.62, bd * 0.58, 2.2);
    const crownGeo = new THREE.ExtrudeGeometry(crownShape, { depth: 1.8, bevelEnabled: false });
    crownGeo.rotateX(-Math.PI / 2);
    disposables.geometries.push(crownGeo);
    addMesh(crownLayer, crownGeo, frame, 0, 0, 0, true, true, blueprintEdges, blueprintEdgeMat);
    const finMast = new THREE.BoxGeometry(0.45, 3.8, 0.45);
    disposables.geometries.push(finMast);
    addMesh(crownLayer, finMast, accent, 0, 3.6, 0, false, false);
    buildGroup.add(crownLayer);
    registerLayer(crownLayer, floors, topY);
  } else if (campus.archetype === 'twin_bridge') {
    // IBM Manyata / TCS Gitanjali: Asymmetric twin slabs joined by dual sky-bridges
    const slabW = bw * 0.34;
    const slabD = bd * 0.76;
    const slabGlass = new THREE.BoxGeometry(slabW, floorH * 0.84, slabD);
    const slabTrim = new THREE.BoxGeometry(slabW + 0.4, floorH * 0.16, slabD + 0.4);
    const bridgeGeo = new THREE.BoxGeometry(bw * 0.34, floorH * 1.15, bd * 0.24);
    disposables.geometries.push(slabGlass, slabTrim, bridgeGeo);

    for (let f = 0; f < floors; f++) {
      const layer = new THREE.Group();
      const y = baseY + f * floorH;
      layer.position.y = y;

      if (f < floors - 1) {
        addMesh(layer, slabGlass, glass, -bw * 0.28, floorH * 0.42, -1.2, true, true, blueprintEdges, blueprintEdgeMat);
        addMesh(layer, slabTrim, frame, -bw * 0.28, floorH * 0.9, -1.2, true, true);
      }
      addMesh(layer, slabGlass, glass, bw * 0.28, floorH * 0.42, 1.2, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, slabTrim, frame, bw * 0.28, floorH * 0.9, 1.2, true, true);

      // Two staggered skybridges
      if (f === Math.floor(floors * 0.38) || f === Math.floor(floors * 0.72)) {
        addMesh(layer, bridgeGeo, glass, 0, floorH * 0.46, f > floors * 0.5 ? -2.0 : 2.0, true, true, blueprintEdges, blueprintEdgeMat);
      }

      buildGroup.add(layer);
      registerLayer(layer, f, y);
    }

    // Dual rooftop mechanical caps
    const topLayer = new THREE.Group();
    const topY = baseY + floors * floorH;
    topLayer.position.y = topY;
    const capGeo = new THREE.BoxGeometry(slabW * 0.65, 1.2, slabD * 0.42);
    disposables.geometries.push(capGeo);
    addMesh(topLayer, capGeo, roof, bw * 0.28, 0.6, 1.2, true, true);
    buildGroup.add(topLayer);
    registerLayer(topLayer, floors, topY);
  } else {
    // courtyard_quad: Google Kondapur / TCS Deccan Park — porous quad ring + garden court + solar pergola
    const outerW = bw * 0.9;
    const outerD = bd * 0.86;
    const ringThick = Math.min(outerW, outerD) * 0.22;

    const ringShape = new THREE.Shape();
    ringShape.moveTo(-outerW * 0.5, -outerD * 0.5);
    ringShape.lineTo(outerW * 0.5, -outerD * 0.5);
    ringShape.lineTo(outerW * 0.5, outerD * 0.5);
    ringShape.lineTo(-outerW * 0.5, outerD * 0.5);
    ringShape.closePath();

    const hole = new THREE.Path();
    const iw = outerW * 0.5 - ringThick;
    const id = outerD * 0.5 - ringThick;
    hole.moveTo(-iw, -id);
    hole.lineTo(iw, -id);
    hole.lineTo(iw, id);
    hole.lineTo(-iw, id);
    hole.closePath();
    ringShape.holes.push(hole);

    const glassGeo = scaleExtrudeUVs(new THREE.ExtrudeGeometry(ringShape, { depth: floorH * 0.82, bevelEnabled: false }), 0.08, 0.36);
    glassGeo.rotateX(-Math.PI / 2);
    const trimGeo = new THREE.ExtrudeGeometry(ringShape, { depth: floorH * 0.18, bevelEnabled: false });
    trimGeo.rotateX(-Math.PI / 2);
    disposables.geometries.push(glassGeo, trimGeo);

    // Lush inner courtyard lawn & reflection basin
    const courtLawnGeo = new THREE.BoxGeometry(iw * 1.9, 0.16, id * 1.9);
    const courtPondGeo = new THREE.BoxGeometry(iw * 0.72, 0.18, id * 0.72);
    disposables.geometries.push(courtLawnGeo, courtPondGeo);
    addMesh(buildGroup, courtLawnGeo, lawn, 0, baseY + 0.08, 0, false, true);
    addMesh(buildGroup, courtPondGeo, water, 0, baseY + 0.12, 0, false, false);

    for (let f = 0; f < floors; f++) {
      const layer = new THREE.Group();
      const y = baseY + f * floorH;
      layer.position.y = y;
      addMesh(layer, glassGeo, glass, 0, 0, 0, true, true, blueprintEdges, blueprintEdgeMat);
      addMesh(layer, trimGeo, frame, 0, floorH * 0.82, 0, true, true);
      buildGroup.add(layer);
      registerLayer(layer, f, y);
    }

    // Overhead rooftop solar pergola louvers
    const pergolaLayer = new THREE.Group();
    const topY = baseY + floors * floorH;
    pergolaLayer.position.y = topY;
    const beamGeo = new THREE.BoxGeometry(outerW + 1.2, 0.35, 0.9);
    disposables.geometries.push(beamGeo);
    for (let i = -3; i <= 3; i++) {
      addMesh(pergolaLayer, beamGeo, accent, 0, 1.4, i * (outerD * 0.13), true, false);
    }
    const postGeo = new THREE.BoxGeometry(0.45, 1.4, 0.45);
    disposables.geometries.push(postGeo);
    [-1, 1].forEach((sx) => {
      [-1, 1].forEach((sz) => {
        addMesh(pergolaLayer, postGeo, frame, sx * (outerW * 0.44), 0.7, sz * (outerD * 0.42), true, false);
      });
    });
    buildGroup.add(pergolaLayer);
    registerLayer(pergolaLayer, floors, topY);

    treePositions.push(
      { x: -iw * 0.55, z: -id * 0.52, scale: 0.78 },
      { x: iw * 0.55, z: -id * 0.52, scale: 0.78 },
      { x: -iw * 0.55, z: id * 0.52, scale: 0.78 },
      { x: iw * 0.55, z: id * 0.52, scale: 0.78 }
    );
  }

  addInstancedTrees(root, treePositions, treeTrunk, treeFoliage, campus.yearOpened, disposables);

  // --- Dynamic Lighting & Material Style Updaters ---
  const applyStyle = (style: ModelMaterialStyle, lighting: LightingPreset) => {
    const isNight = lighting === 'night';
    const isBlueprint = style === 'blueprint';
    const isMaquette = style === 'maquette';

    blueprintEdges.forEach((e) => {
      e.visible = isBlueprint;
    });

    if (isBlueprint) {
      glass.map = null;
      glass.emissiveMap = null;
      glass.color.set('#0f2d56');
      glass.emissive.set('#1e4b87');
      glass.emissiveIntensity = 0.25;
      glass.roughness = 0.3;
      glass.metalness = 0.2;
      glass.transparent = true;
      glass.opacity = 0.72;

      frame.color.set('#7dd3fc');
      frame.roughness = 0.4;
      frame.metalness = 0.1;
      slabEdge.color.set('#38bdf8');
      roof.color.set('#1e3a5f');
      accent.color.set('#7dd3fc');
      podium.map = null;
      podium.color.set('#0c213f');
      lawn.color.set('#0d2b4e');
      terraceGreen.color.set('#123a63');
      road.color.set('#08172b');
      water.color.set('#0ea5e9');
      context.color.set('#173154');
      treeFoliage.color.set('#38bdf8');
      treeTrunk.color.set('#0c4a6e');
      glass.needsUpdate = true;
      podium.needsUpdate = true;
    } else if (isMaquette) {
      glass.map = null;
      glass.emissiveMap = null;
      glass.color.set('#dbe2ea');
      glass.emissive.set('#ffe4b5');
      glass.emissiveIntensity = isNight ? 0.18 : 0.0;
      glass.roughness = 0.28;
      glass.metalness = 0.15;
      glass.transparent = false;
      glass.opacity = 1;

      frame.color.set('#f8fafc');
      frame.roughness = 0.78;
      frame.metalness = 0.05;
      slabEdge.color.set('#e2e8f0');
      roof.color.set('#f1f5f9');
      accent.color.set('#c7b59d'); // Warm basswood accent
      podium.map = null;
      podium.color.set('#e7dfd3');
      lawn.color.set('#d9d4c9');
      terraceGreen.color.set('#c9d1c2');
      road.color.set('#d2cabf');
      water.color.set('#b8cdd9');
      context.color.set('#e2e8f0');
      treeFoliage.color.set('#eef0ec');
      treeTrunk.color.set('#c2b5a3');
      glass.needsUpdate = true;
      podium.needsUpdate = true;
    } else {
      // Realistic architectural glass & PBR palette
      bundle.origColors.forEach((orig, mat) => {
        mat.color.setHex(orig.color);
        mat.roughness = orig.roughness;
        mat.metalness = orig.metalness;
        mat.opacity = orig.opacity;
        mat.transparent = orig.transparent;
      });
      glass.map = facadeTex.colorMap;
      glass.emissiveMap = facadeTex.emissiveMap;
      glass.emissive.set('#ffd996');
      glass.emissiveIntensity = isNight ? 1.55 : lighting === 'golden' ? 0.35 : 0.05;
      podium.map = plazaTex.map;
      glass.needsUpdate = true;
      podium.needsUpdate = true;
    }

    lampBulb.emissiveIntensity = isNight ? 2.4 : lighting === 'golden' ? 0.8 : 0.0;
  };

  const applyLighting = (preset: LightingPreset, style: ModelMaterialStyle) => {
    applyStyle(style, preset);
  };

  const setExplode = (explodeFactor: number) => {
    const clamped = Math.max(0, Math.min(1, explodeFactor));
    explodeLayers.forEach((layer) => {
      if (clamped <= 0.001) {
        layer.object.position.y = layer.baseY;
      } else {
        layer.object.position.y =
          baseY + calculateFloorElevation(layer.floorIndex, layer.baseFloorHeight, clamped, layer.totalFloors);
      }
    });
  };

  const dispose = () => {
    disposables.geometries.forEach((g) => g.dispose());
    disposables.materials.forEach((m) => m.dispose());
    disposables.textures.forEach((t) => t.dispose());
    root.traverse((obj) => {
      if (obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
      }
    });
  };

  return {
    root,
    explodeLayers,
    windowMaterials: [glass],
    lampBulbMaterial: lampBulb,
    blueprintEdges,
    footprintSize: { width: bw, depth: bd, height: bh },
    applyLighting,
    applyStyle,
    setExplode,
    dispose,
  };
}
