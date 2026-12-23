import * as THREE from 'three';
import type { LightingPreset } from '../types/campus';
import type { OsmBuildingFeature } from '../types/osmPark';
import {
  computeBuildingInteriorLayout,
  type EdgeSegment,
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
} from './osmFacadeTextures';

export type ExactBuildingViewMode = 'glass' | 'cutaway' | 'xray' | 'blueprint';

export interface BuiltExactOsmModel {
  root: THREE.Group;
  levels: number;
  widthM: number;
  depthM: number;
  heightM: number;
  lobbyHeightM: number;
  floorHeightM: number;
  corePos: Vec2;
  deskCountPerFloor: number;
  meetingRoomCount: number;
  roofUnitCount: number;
  setExplode: (t: number) => void;
  setSliceFloor: (floorIndex: number | null) => void; // null=all, 0=lobby, k=up to floor k, levels=roof
  setViewMode: (mode: ExactBuildingViewMode) => void;
  setLighting: (preset: LightingPreset) => void;
  dispose: () => void;
}

function createPolygonShape(ring: Vec2[]): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(ring[0].x, -ring[0].z);
  for (let i = 1; i < ring.length; i++) {
    shape.lineTo(ring[i].x, -ring[i].z);
  }
  shape.closePath();
  return shape;
}

function createSlabGeo(ring: Vec2[], thickness: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(createPolygonShape(ring), {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
  });
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / 14, uv.getY(i) / 14);
    }
  }
  return g;
}

function createEdgeWallGeo(
  edges: EdgeSegment[],
  y0: number,
  y1: number,
  tileU = 11.5,
  outset = 0,
  vTop = 1
): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  for (const e of edges) {
    const ox = e.nx * outset;
    const oz = e.nz * outset;
    const ax = e.x0 + ox;
    const az = e.z0 + oz;
    const bx = e.x1 + ox;
    const bz = e.z1 + oz;
    const uEnd = e.len / tileU;
    // Outward quad facing (nx, 0, nz)
    pos.push(ax, y0, az, ax, y1, az, bx, y1, bz);
    pos.push(ax, y0, az, bx, y1, bz, bx, y0, bz);
    for (let i = 0; i < 6; i++) norm.push(e.nx, 0, e.nz);
    uv.push(0, 0, 0, vTop, uEnd, vTop, 0, 0, uEnd, vTop, uEnd, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function createGableRoofGeometry(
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
  g.translate(0, 0, -lengthM * 0.5);
  g.rotateY(Math.PI * 0.5 - angle);
  g.translate(cx, yBase, cz);
  return g;
}

function createBarrelVaultGeometry(
  cx: number,
  cz: number,
  yBase: number,
  lengthM: number,
  widthM: number,
  archH: number,
  angle: number
): THREE.BufferGeometry {
  const halfW = widthM * 0.5;
  const segs = 14;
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
  return g;
}

function createHippedRoofGeometry(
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
  return g;
}

/**
 * Builds a complete, ultra-detailed interactive Three.js architectural 3D model from ANY
 * real OpenStreetMap building footprint — including real recessed windows, 3D aluminum mullions,
 * double-height furnished lobby, instanced workstation desks/chairs/monitors, glass-walled
 * meeting rooms, elevator core, structural columns, ceiling light panels, and rooftop HVAC,
 * cooling towers, solar PV panels & skylight — all strictly contained inside the real polygon.
 */
export function buildExactOsmBuildingModel(
  feature: OsmBuildingFeature,
  maxAnisotropy = 4
): BuiltExactOsmModel {
  const layout = computeBuildingInteriorLayout(feature);
  const root = new THREE.Group();
  root.name = `osm-building-${feature.properties.id}`;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Procedural high-resolution architectural textures matched to real-life structure profile
  const profile = classifyBuildingStructure(feature.properties);
  const arch = profile.facadeArchetype;
  const hasGlassLobby =
    profile.typology !== 'industrial' &&
    profile.typology !== 'parking' &&
    profile.typology !== 'data_center' &&
    profile.typology !== 'house' &&
    profile.typology !== 'apartments';
  const facadeTex = track(createArchitecturalFacade(arch, maxAnisotropy, 17));
  const lobbyTex = track(createArchitecturalFacade('lobby', maxAnisotropy, 29));
  const floorTex = track(createInteriorFloorTexture(maxAnisotropy));
  const roofTex = track(createRoofMembraneTexture(maxAnisotropy));
  const solarTex = track(createSolarPanelTexture(maxAnisotropy));
  const helipadTex = track(createHelipadTexture(maxAnisotropy));
  const parkingDeckTex = track(createParkingDeckTexture(maxAnisotropy));

  // Materials library
  const facadeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: facadeTex.colorMap,
      roughnessMap: facadeTex.roughnessMap,
      roughness: 0.42,
      metalness: arch === 'office_stone' ? 0.14 : 0.34,
      clearcoat: 0.76,
      clearcoatRoughness: 0.16,
      emissive: new THREE.Color('#ffdca0'),
      emissiveMap: facadeTex.emissiveMap,
      emissiveIntensity: 0.1,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const frontFacadeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: facadeTex.colorMap,
      roughnessMap: facadeTex.roughnessMap,
      roughness: 0.36,
      metalness: arch === 'office_stone' ? 0.14 : 0.32,
      clearcoat: 0.78,
      clearcoatRoughness: 0.14,
      emissive: new THREE.Color('#ffdca0'),
      emissiveMap: facadeTex.emissiveMap,
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const lobbyGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: lobbyTex.colorMap,
      roughness: 0.16,
      metalness: 0.25,
      clearcoat: 0.85,
      emissive: new THREE.Color('#ffe2a8'),
      emissiveMap: lobbyTex.emissiveMap,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const frontLobbyGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: lobbyTex.colorMap,
      roughness: 0.14,
      metalness: 0.22,
      clearcoat: 0.86,
      emissive: new THREE.Color('#ffe2a8'),
      emissiveMap: lobbyTex.emissiveMap,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const slabMat = track(
    new THREE.MeshStandardMaterial({
      color: '#a8b8cb',
      map: floorTex,
      roughness: 0.8,
      metalness: 0.08,
    })
  );

  const lobbyFloorMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ebd7b5',
      roughness: 0.26,
      metalness: 0.08,
    })
  );

  const slabTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.42,
      metalness: 0.44,
    })
  );

  const mullionMat = track(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.38,
      metalness: 0.68,
    })
  );

  const columnMat = track(
    new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.74,
      metalness: 0.12,
    })
  );

  const coreMat = track(
    new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.68,
      metalness: 0.2,
    })
  );

  const elevatorDoorMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4dde6',
      roughness: 0.22,
      metalness: 0.85,
    })
  );

  const deskTopMat = track(
    new THREE.MeshStandardMaterial({
      color: '#c98e54',
      roughness: 0.58,
      metalness: 0.06,
    })
  );

  const deskLegMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.52,
      metalness: 0.48,
    })
  );

  const monitorMat = track(
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.55,
    })
  );

  const chairMat = track(
    new THREE.MeshStandardMaterial({
      color: '#0369a1',
      roughness: 0.72,
      metalness: 0.1,
    })
  );

  const meetingGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#7dd3fc',
      roughness: 0.12,
      metalness: 0.12,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const meetingTableMat = track(
    new THREE.MeshStandardMaterial({
      color: '#6b4c35',
      roughness: 0.42,
      metalness: 0.08,
    })
  );

  const ceilingLightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: new THREE.Color('#fef3c7'),
      emissiveIntensity: 0.65,
      roughness: 0.4,
      metalness: 0,
    })
  );

  const roofMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: profile.roofForm === 'open_deck' ? parkingDeckTex : roofTex,
      roughness: 0.88,
      metalness: 0.06,
    })
  );

  const metalRoofMat = track(
    new THREE.MeshStandardMaterial({
      color: '#9aa8b8',
      roughness: 0.44,
      metalness: 0.48,
      side: THREE.DoubleSide,
    })
  );

  const terracottaRoofMat = track(
    new THREE.MeshStandardMaterial({
      color: '#b86c52',
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );

  const domeMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ede5d4',
      roughness: 0.42,
      metalness: 0.16,
      side: THREE.DoubleSide,
    })
  );

  const helipadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: helipadTex,
      roughness: 0.72,
      metalness: 0.08,
    })
  );

  const crownFinMat = track(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.38,
      metalness: 0.56,
    })
  );

  const hvacMat = track(
    new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.55,
      metalness: 0.42,
    })
  );

  const solarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: solarTex,
      roughness: 0.2,
      metalness: 0.56,
    })
  );

  const skylightMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.62,
      emissive: new THREE.Color('#fef3c7'),
      emissiveIntensity: 0.14,
      side: THREE.DoubleSide,
    })
  );

  const receptionMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.28,
      metalness: 0.12,
    })
  );

  const receptionAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: feature.properties.color || '#0284c7',
      emissive: new THREE.Color(feature.properties.color || '#0284c7'),
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.3,
    })
  );

  const sofaMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3b82f6',
      roughness: 0.85,
      metalness: 0.02,
    })
  );

  const treeTrunkMat = track(new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.9 }));
  const treeLeafMat = track(new THREE.MeshStandardMaterial({ color: '#3b7a4f', roughness: 0.82 }));
  const plazaMat = track(
    new THREE.MeshStandardMaterial({
      color: '#c9d0d8',
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  // Split exterior edges into rear shell vs front cutaway shell (facing +X/+Z or southern aspect)
  const frontEdges = layout.edges.filter((e) => e.nz < -0.25 || (e.nx > 0.35 && e.nz < 0.35));
  const rearEdges = layout.edges.filter((e) => !frontEdges.includes(e));

  // Track floor groups & cutaway facade meshes for dynamic controls
  const floorGroups: THREE.Group[] = [];
  const baseYs: number[] = [];
  const frontGlassMeshes: THREE.Object3D[] = [];
  const rearGlassMeshes: THREE.Object3D[] = [];
  const blueprintLines: THREE.LineSegments[] = [];

  // Shared micro-geometries for instancing interior furniture
  const colGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 1, 8));
  const deskTopGeo = track(new THREE.BoxGeometry(2.6, 0.08, 1.05));
  const deskLegGeo = track(new THREE.BoxGeometry(2.4, 0.72, 0.08));
  const monitorGeo = track(new THREE.BoxGeometry(0.62, 0.34, 0.05));
  const chairSeatGeo = track(new THREE.BoxGeometry(0.54, 0.08, 0.52));
  const chairBackGeo = track(new THREE.BoxGeometry(0.52, 0.54, 0.08));
  const lightStripGeo = track(new THREE.BoxGeometry(2.4, 0.06, 0.28));

  const dummy = new THREE.Object3D();

  // Outer plaza base plinth + landscaped perimeter trees grounded flush on Y=0
  const plazaGeo = track(
    new THREE.CylinderGeometry(
      Math.max(layout.widthM, layout.depthM) * 0.66,
      Math.max(layout.widthM, layout.depthM) * 0.69,
      0.16,
      40
    )
  );
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.y = -0.08;
  plaza.receiveShadow = true;
  root.add(plaza);

  // Subtle composite street trees placed outside the building walls
  const treePositions: Vec2[] = [];
  for (let i = 0; i < layout.edges.length; i += Math.max(1, Math.floor(layout.edges.length / 8))) {
    const e = layout.edges[i];
    if (e.len < 8) continue;
    const tx = (e.x0 + e.x1) * 0.5 + e.nx * 5.2;
    const tz = (e.z0 + e.z1) * 0.5 + e.nz * 5.2;
    treePositions.push({ x: tx, z: tz });
  }
  const trunkGeo = track(new THREE.CylinderGeometry(0.22, 0.32, 2.2, 6));
  const crownGeo = track(new THREE.DodecahedronGeometry(1.75, 0));
  treePositions.forEach((tp, idx) => {
    const tree = new THREE.Group();
    const s = 0.85 + ((idx * 37) % 30) * 0.01;
    const trunk = new THREE.Mesh(trunkGeo, treeTrunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    const crown = new THREE.Mesh(crownGeo, treeLeafMat);
    crown.position.y = 3.2;
    crown.scale.set(1.15, 0.9, 1.1);
    crown.castShadow = true;
    tree.add(trunk, crown);
    tree.position.set(tp.x, 0, tp.z);
    tree.scale.setScalar(s);
    root.add(tree);
  });

  // Main exterior entrance canopy overhang + columns
  if (layout.canopy) {
    const c = layout.canopy;
    const canopyGroup = new THREE.Group();
    const roofPlate = new THREE.Mesh(track(new THREE.BoxGeometry(c.width, 0.38, c.depth)), mullionMat);
    roofPlate.position.y = 4.15;
    roofPlate.castShadow = true;
    const soffit = new THREE.Mesh(track(new THREE.BoxGeometry(c.width - 0.5, 0.12, c.depth - 0.5)), ceilingLightMat);
    soffit.position.y = 3.92;
    canopyGroup.add(roofPlate, soffit);
    const legGeo = track(new THREE.CylinderGeometry(0.18, 0.2, 4.1, 8));
    [-1, 1].forEach((sx) => {
      const leg = new THREE.Mesh(legGeo, mullionMat);
      leg.position.set(sx * (c.width * 0.42), 2.05, c.depth * 0.32);
      canopyGroup.add(leg);
    });
    canopyGroup.position.set(c.x, 0, c.z);
    canopyGroup.rotation.y = c.rotY;
    root.add(canopyGroup);
  }

  // Reusable slab + mullion geometries for standard floors
  const slabThickness = 0.3;
  const floorSlabGeo = track(createSlabGeo(layout.ring, slabThickness));
  const coreGeoCache = new Map<string, THREE.BufferGeometry>();

  const buildMullions = (edges: EdgeSegment[], h: number, group: THREE.Group, targetList: THREE.Object3D[]) => {
    const pts: Array<{ x: number; z: number; rotY: number }> = [];
    for (const e of edges) {
      const count = Math.max(1, Math.floor(e.len / 4.2));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        pts.push({
          x: e.x0 + (e.x1 - e.x0) * t + e.nx * 0.08,
          z: e.z0 + (e.z1 - e.z0) * t + e.nz * 0.08,
          rotY: -e.angle,
        });
      }
    }
    if (pts.length === 0) return;
    const mGeo = track(new THREE.BoxGeometry(0.16, h, 0.24));
    const inst = new THREE.InstancedMesh(mGeo, mullionMat, pts.length);
    pts.forEach((p, idx) => {
      dummy.position.set(p.x, h * 0.5, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
    targetList.push(inst);
  };

  // Build every floor from Lobby (0) up to top floor (levels - 1)
  let runningY = 0;
  for (let lv = 0; lv < layout.levels; lv++) {
    const isLobby = lv === 0;
    const fh = isLobby ? layout.lobbyHeight : layout.floorHeight;
    const floorGroup = new THREE.Group();
    floorGroup.name = isLobby ? 'floor-lobby' : `floor-${lv + 1}`;
    floorGroup.position.y = runningY;
    baseYs.push(runningY);

    // 1. Floor slab plate matching EXACT real OSM polygon
    const slab = new THREE.Mesh(floorSlabGeo, isLobby ? lobbyFloorMat : slabMat);
    slab.receiveShadow = true;
    floorGroup.add(slab);

    // Architectural crisp slab-edge fascia rim around footprint
    const rimGeo = track(createEdgeWallGeo(layout.edges, 0, slabThickness + 0.16, 10, 0.16));
    const rim = new THREE.Mesh(rimGeo, slabTrimMat);
    floorGroup.add(rim);

    // Blueprint edge outline
    const bpGeo = track(new THREE.EdgesGeometry(floorSlabGeo, 20));
    const bpLine = new THREE.LineSegments(
      bpGeo,
      track(new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.75 }))
    );
    bpLine.visible = false;
    floorGroup.add(bpLine);
    blueprintLines.push(bpLine);

    // 2. Central Elevator & Stair Core with metallic elevator doors on each floor
    const coreKey = `${layout.core.width.toFixed(1)}-${fh.toFixed(1)}-${layout.core.depth.toFixed(1)}`;
    let cGeo = coreGeoCache.get(coreKey);
    if (!cGeo) {
      cGeo = track(new THREE.BoxGeometry(layout.core.width, fh - slabThickness * 0.5, layout.core.depth));
      coreGeoCache.set(coreKey, cGeo);
    }
    const coreMesh = new THREE.Mesh(cGeo, coreMat);
    coreMesh.position.set(layout.core.x, slabThickness + (fh - slabThickness * 0.5) * 0.5, layout.core.z);
    floorGroup.add(coreMesh);

    // Brushed-steel elevator doors facing south/north on the core
    const doorCount = layout.core.width >= 9 ? 3 : 2;
    const doorGeo = track(new THREE.BoxGeometry(1.15, Math.min(2.4, fh * 0.65), 0.12));
    for (let d = 0; d < doorCount; d++) {
      const offsetX = (d - (doorCount - 1) * 0.5) * 1.9;
      const door = new THREE.Mesh(doorGeo, elevatorDoorMat);
      door.position.set(layout.core.x + offsetX, slabThickness + Math.min(1.2, fh * 0.325), layout.core.z - layout.core.depth * 0.5 - 0.04);
      floorGroup.add(door);
    }

    // 3. Structural concrete columns on real interior grid (strictly inside polygon)
    if (layout.columns.length > 0) {
      const colInst = new THREE.InstancedMesh(colGeo, columnMat, layout.columns.length);
      layout.columns.forEach((col, idx) => {
        dummy.position.set(col.x, slabThickness + (fh - slabThickness) * 0.5, col.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, fh - slabThickness, 1);
        dummy.updateMatrix();
        colInst.setMatrixAt(idx, dummy.matrix);
      });
      colInst.instanceMatrix.needsUpdate = true;
      colInst.computeBoundingSphere();
      floorGroup.add(colInst);
    }

    if (isLobby) {
      // Double-height reception counter, accent desk front, lounge sofas, and indoor planters
      if (layout.reception) {
        const rec = layout.reception;
        const rGroup = new THREE.Group();
        const counter = new THREE.Mesh(track(new THREE.BoxGeometry(rec.width, 1.12, rec.depth)), receptionMat);
        counter.position.y = slabThickness + 0.56;
        const accent = new THREE.Mesh(track(new THREE.BoxGeometry(rec.width - 0.2, 0.55, 0.12)), receptionAccentMat);
        accent.position.set(0, slabThickness + 0.48, rec.depth * 0.5 + 0.04);
        const top = new THREE.Mesh(track(new THREE.BoxGeometry(rec.width + 0.24, 0.1, rec.depth + 0.2)), mullionMat);
        top.position.y = slabThickness + 1.15;
        rGroup.add(counter, accent, top);

        // Two lounge sofa benches framing the lobby atrium
        [-1, 1].forEach((side) => {
          const sofa = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.56, 0.95)), sofaMat);
          sofa.position.set(side * (rec.width * 0.72 + 2.0), slabThickness + 0.28, -1.6);
          const back = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.45, 0.2)), sofaMat);
          back.position.set(side * (rec.width * 0.72 + 2.0), slabThickness + 0.65, -2.0);
          rGroup.add(sofa, back);
        });
        rGroup.position.set(rec.x, 0, rec.z);
        rGroup.rotation.y = rec.rotY;
        floorGroup.add(rGroup);
      }

      // Warm lobby ceiling light rings
      layout.columns.slice(0, 12).forEach((col) => {
        const light = new THREE.Mesh(lightStripGeo, ceilingLightMat);
        light.position.set(col.x, fh - 0.12, col.z);
        floorGroup.add(light);
      });
    } else {
      // 4. Upper Office Floors: Glass-walled Conference Rooms + Instanced Workstation Pods!
      for (const m of layout.meetingRooms) {
        const mr = new THREE.Group();
        const wallH = fh - slabThickness - 0.12;
        const gBox = new THREE.Mesh(track(new THREE.BoxGeometry(m.width, wallH, m.depth)), meetingGlassMat);
        gBox.position.y = slabThickness + wallH * 0.5;
        const table = new THREE.Mesh(track(new THREE.BoxGeometry(m.width * 0.64, 0.1, m.depth * 0.46)), meetingTableMat);
        table.position.y = slabThickness + 0.76;
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(m.width * 0.4, 0.72, 0.28)), deskLegMat);
        leg.position.y = slabThickness + 0.36;
        const mLight = new THREE.Mesh(lightStripGeo, ceilingLightMat);
        mLight.position.set(0, fh - 0.14, 0);
        mr.add(gBox, table, leg, mLight);
        mr.position.set(m.x, 0, m.z);
        floorGroup.add(mr);
      }

      // Instanced workstation desks, legs, dual monitors, and office chairs (only 5 draw calls per floor!)
      if (layout.desks.length > 0) {
        const n = layout.desks.length;
        const topInst = new THREE.InstancedMesh(deskTopGeo, deskTopMat, n);
        const legInst = new THREE.InstancedMesh(deskLegGeo, deskLegMat, n);
        const monInst = new THREE.InstancedMesh(monitorGeo, monitorMat, n * 2);
        const seatInst = new THREE.InstancedMesh(chairSeatGeo, chairMat, n);
        const backInst = new THREE.InstancedMesh(chairBackGeo, chairMat, n);

        // Warm ceiling strip lights above desk clusters
        const lightCount = Math.ceil(n / 3);
        const lightInst = new THREE.InstancedMesh(lightStripGeo, ceilingLightMat, lightCount);
        let lIdx = 0;

        layout.desks.forEach((d, idx) => {
          dummy.rotation.set(0, d.rotY, 0);
          dummy.scale.set(1, 1, 1);

          dummy.position.set(d.x, slabThickness + 0.74, d.z);
          dummy.updateMatrix();
          topInst.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(d.x, slabThickness + 0.36, d.z);
          dummy.updateMatrix();
          legInst.setMatrixAt(idx, dummy.matrix);

          // Dual monitors per pod
          const dirZ = Math.cos(d.rotY);
          const dirX = Math.sin(d.rotY);
          [-0.62, 0.62].forEach((ox, mOff) => {
            dummy.position.set(d.x + ox * dirZ, slabThickness + 0.96, d.z - ox * dirX);
            dummy.updateMatrix();
            monInst.setMatrixAt(idx * 2 + mOff, dummy.matrix);
          });

          // Office chair pulled slightly back
          dummy.position.set(d.x + dirX * 0.85, slabThickness + 0.45, d.z + dirZ * 0.85);
          dummy.updateMatrix();
          seatInst.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(d.x + dirX * 1.08, slabThickness + 0.74, d.z + dirZ * 1.08);
          dummy.updateMatrix();
          backInst.setMatrixAt(idx, dummy.matrix);

          if (idx % 3 === 0 && lIdx < lightCount) {
            dummy.position.set(d.x, fh - 0.14, d.z);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            lightInst.setMatrixAt(lIdx++, dummy.matrix);
          }
        });

        [topInst, legInst, monInst, seatInst, backInst, lightInst].forEach((inst) => {
          inst.instanceMatrix.needsUpdate = true;
          inst.computeBoundingSphere();
          floorGroup.add(inst);
        });
      }
    }

    // 5. Exterior Curtain-Wall Glass & 3D Vertical Aluminum Mullions (split into Front/Rear for Cutaway!)
    const useLobbyGlass = isLobby && hasGlassLobby;
    const rearMat = useLobbyGlass ? lobbyGlassMat : facadeMat;
    const frontMat = useLobbyGlass ? frontLobbyGlassMat : frontFacadeMat;
    const vTop = useLobbyGlass ? 1 : 0.5; // Lobby texture has 1 floor row; upper facade textures have 2 floor rows per tile
    if (frontEdges.length > 0) {
      const fGeo = track(createEdgeWallGeo(frontEdges, slabThickness, fh, 12.0, 0.02, vTop));
      const fMesh = new THREE.Mesh(fGeo, frontMat);
      fMesh.renderOrder = 10;
      floorGroup.add(fMesh);
      frontGlassMeshes.push(fMesh);
      buildMullions(frontEdges, fh, floorGroup, frontGlassMeshes);
    }
    if (rearEdges.length > 0) {
      const rGeo = track(createEdgeWallGeo(rearEdges, slabThickness, fh, 12.0, 0.02, vTop));
      const rMesh = new THREE.Mesh(rGeo, rearMat);
      rMesh.renderOrder = 9;
      floorGroup.add(rMesh);
      rearGlassMeshes.push(rMesh);
      buildMullions(rearEdges, fh, floorGroup, rearGlassMeshes);
    }

    root.add(floorGroup);
    floorGroups.push(floorGroup);
    runningY += fh;
  }

  // 6. Detailed Rooftop Group (Deck + Parapet + Penthouse + HVAC + Cooling Towers + Solar PV + Skylight)
  const roofGroup = new THREE.Group();
  roofGroup.name = 'roof-assembly';
  roofGroup.position.y = runningY;
  baseYs.push(runningY);

  const roofDeck = new THREE.Mesh(track(createSlabGeo(layout.ring, 0.36)), roofMat);
  roofDeck.receiveShadow = true;
  roofGroup.add(roofDeck);

  // Stepped architectural parapet wall wrapping real roof perimeter
  const parapetH = profile.parapetHeightM;
  const parapet = new THREE.Mesh(track(createEdgeWallGeo(layout.edges, 0.3, 0.3 + parapetH, 10, 0.14)), slabTrimMat);
  roofGroup.add(parapet);

  // Real-life 3D roof silhouette matching Map view (gable, hipped, barrel vault, classical dome, atrium, tiered tower crown + helipad)
  const axis = computeFootprintPrincipalAxis(layout.ring);
  const roofForm = profile.roofForm;

  if (roofForm === 'pitched_gable') {
    const ridgeH = Math.min(8.5, Math.max(2.4, axis.widthM * 0.18));
    roofGroup.add(
      new THREE.Mesh(
        track(createGableRoofGeometry(axis.cx, axis.cz, 0.36, axis.lengthM * 0.98, axis.widthM * 0.98, ridgeH, axis.angle)),
        metalRoofMat
      )
    );
  } else if (roofForm === 'hipped_house') {
    const ridgeH = Math.min(3.4, Math.max(1.6, axis.widthM * 0.22));
    roofGroup.add(
      new THREE.Mesh(
        track(createHippedRoofGeometry(axis.cx, axis.cz, 0.36, axis.lengthM * 0.98, axis.widthM * 0.98, ridgeH, axis.angle)),
        terracottaRoofMat
      )
    );
  } else if (roofForm === 'barrel_vault') {
    const archH = Math.min(11.0, Math.max(3.2, axis.widthM * 0.2));
    roofGroup.add(
      new THREE.Mesh(
        track(createBarrelVaultGeometry(axis.cx, axis.cz, 0.36, axis.lengthM * 0.96, axis.widthM * 0.94, archH, axis.angle)),
        metalRoofMat
      )
    );
    const rib = new THREE.Mesh(
      track(new THREE.BoxGeometry(axis.lengthM * 0.88, 0.65, Math.max(1.8, axis.widthM * 0.18))),
      skylightMat
    );
    rib.rotation.y = -axis.angle;
    rib.position.set(axis.cx, 0.36 + archH - 0.1, axis.cz);
    roofGroup.add(rib);
  } else if (roofForm === 'dome_classical') {
    const domeR = Math.min(18, Math.max(4.5, Math.min(layout.core.width * 1.15, Math.min(axis.widthM, axis.lengthM) * 0.28)));
    const drumH = Math.min(5.5, Math.max(2.2, domeR * 0.34));
    const drum = new THREE.Mesh(track(new THREE.CylinderGeometry(domeR * 1.04, domeR * 1.08, drumH, 18)), domeMat);
    drum.position.set(layout.core.x, 0.36 + drumH * 0.5, layout.core.z);
    const hemi = new THREE.Mesh(track(new THREE.SphereGeometry(domeR, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5)), domeMat);
    hemi.position.set(layout.core.x, 0.36 + drumH, layout.core.z);
    const spire = new THREE.Mesh(track(new THREE.ConeGeometry(domeR * 0.1, domeR * 0.55, 8)), crownFinMat);
    spire.position.set(layout.core.x, 0.36 + drumH + domeR + domeR * 0.25, layout.core.z);
    roofGroup.add(drum, hemi, spire);
  } else if (roofForm === 'atrium_skylight') {
    const sw = Math.min(28, Math.max(9, axis.lengthM * 0.42));
    const sd = Math.min(18, Math.max(6, axis.widthM * 0.38));
    const sh = Math.min(5.2, Math.max(2.2, sd * 0.26));
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(sw + 0.8, 0.7, sd + 0.8)), crownFinMat);
    frame.rotation.y = -axis.angle;
    frame.position.set(axis.cx, 0.72, axis.cz);
    roofGroup.add(
      frame,
      new THREE.Mesh(track(createGableRoofGeometry(axis.cx, axis.cz, 0.98, sw, sd, sh, axis.angle)), skylightMat)
    );
  } else if (roofForm === 'tiered_tower') {
    const crownH = Math.min(8.5, Math.max(3.6, layout.totalHeight * 0.08));
    const cw = Math.max(6, axis.lengthM * 0.56);
    const cd = Math.max(6, axis.widthM * 0.56);
    const mechBand = new THREE.Mesh(track(new THREE.BoxGeometry(cw, crownH * 0.52, cd)), crownFinMat);
    mechBand.rotation.y = -axis.angle;
    mechBand.position.set(layout.core.x, 0.36 + crownH * 0.26, layout.core.z);
    const crownCap = new THREE.Mesh(track(new THREE.BoxGeometry(cw * 0.82, crownH * 0.58, cd * 0.82)), slabTrimMat);
    crownCap.rotation.y = -axis.angle;
    crownCap.position.set(layout.core.x, 0.36 + crownH * 0.75, layout.core.z);
    roofGroup.add(mechBand, crownCap);
    if (profile.hasCrownFins) {
      for (const sx of [-1, 1]) {
        const fin = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, crownH + 2.8, cd * 0.92)), crownFinMat);
        fin.position.set(
          layout.core.x + Math.cos(axis.angle) * sx * cw * 0.48,
          0.36 + (crownH + 2.4) * 0.5,
          layout.core.z + Math.sin(axis.angle) * sx * cw * 0.48
        );
        fin.rotation.y = -axis.angle;
        roofGroup.add(fin);
      }
    }
    if (profile.hasHelipad) {
      const padR = Math.min(9.5, Math.max(5.5, cd * 0.36));
      const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(padR, padR, 0.32, 24)), helipadMat);
      pad.position.set(layout.core.x, 0.36 + crownH * 1.06, layout.core.z);
      roofGroup.add(pad);
    }
  }

  if (profile.allowsFlatRoofUnits) {
    for (const u of layout.roofUnits) {
      if (u.kind === 'penthouse') {
        if (roofForm === 'tiered_tower') continue;
        const box = new THREE.Mesh(track(new THREE.BoxGeometry(u.width, u.height, u.depth)), hvacMat);
        box.position.set(u.x, 0.36 + u.height * 0.5, u.z);
        const cap = new THREE.Mesh(track(new THREE.BoxGeometry(u.width + 0.5, 0.28, u.depth + 0.5)), slabTrimMat);
        cap.position.set(u.x, 0.36 + u.height + 0.14, u.z);
        roofGroup.add(box, cap);
      } else if (u.kind === 'skylight') {
        if (roofForm === 'atrium_skylight') continue;
        const frame = new THREE.Mesh(track(new THREE.BoxGeometry(u.width + 0.4, 0.45, u.depth + 0.4)), mullionMat);
        frame.position.set(u.x, 0.56, u.z);
        const dome = new THREE.Mesh(track(new THREE.BoxGeometry(u.width, u.height * 0.55, u.depth)), skylightMat);
        dome.position.set(u.x, 0.8 + u.height * 0.27, u.z);
        roofGroup.add(frame, dome);
      } else if (u.kind === 'solar' && profile.hasSolar) {
        const rack = new THREE.Mesh(track(new THREE.BoxGeometry(u.width, 0.16, u.depth)), solarMat);
        rack.position.set(u.x, 0.72, u.z);
        rack.rotation.x = 0.22;
        roofGroup.add(rack);
      } else if (u.kind === 'cooling_tower' && profile.hasChillers) {
        const body = new THREE.Mesh(track(new THREE.CylinderGeometry(u.depth * 0.44, u.depth * 0.5, u.height, 14)), hvacMat);
        body.position.set(u.x, 0.36 + u.height * 0.5, u.z);
        const shroud = new THREE.Mesh(track(new THREE.CylinderGeometry(u.depth * 0.32, u.depth * 0.36, 0.4, 14)), mullionMat);
        shroud.position.set(u.x, 0.36 + u.height + 0.2, u.z);
        roofGroup.add(body, shroud);
      } else if (profile.hasChillers) {
        const unit = new THREE.Mesh(track(new THREE.BoxGeometry(u.width, u.height, u.depth)), hvacMat);
        unit.position.set(u.x, 0.36 + u.height * 0.5, u.z);
        const vent = new THREE.Mesh(track(new THREE.BoxGeometry(u.width * 0.65, 0.14, u.depth * 0.65)), mullionMat);
        vent.position.set(u.x, 0.36 + u.height + 0.07, u.z);
        roofGroup.add(unit, vent);
      }
    }
  }
  root.add(roofGroup);

  // Interactive API state setters
  const setExplode = (t: number) => {
    const maxGap = layout.levels >= 20 ? 3.2 : Math.max(7.2, layout.floorHeight * 2.1);
    const gap = Math.max(0, Math.min(1, t)) * maxGap;
    floorGroups.forEach((grp, idx) => {
      grp.position.y = baseYs[idx] + idx * gap;
    });
    roofGroup.position.y = baseYs[baseYs.length - 1] + floorGroups.length * gap;
  };

  const setSliceFloor = (floorIndex: number | null) => {
    if (floorIndex === null) {
      floorGroups.forEach((g) => {
        g.visible = true;
      });
      roofGroup.visible = true;
      return;
    }
    floorGroups.forEach((g, idx) => {
      g.visible = idx <= floorIndex;
    });
    roofGroup.visible = floorIndex >= layout.levels;
  };

  const setViewMode = (mode: ExactBuildingViewMode) => {
    const isBlueprint = mode === 'blueprint';
    blueprintLines.forEach((l) => {
      l.visible = isBlueprint;
    });

    if (mode === 'glass') {
      frontGlassMeshes.forEach((m) => { m.visible = true; });
      rearGlassMeshes.forEach((m) => { m.visible = true; });
      facadeMat.opacity = 0.72;
      frontFacadeMat.opacity = 0.68;
      lobbyGlassMat.opacity = 0.52;
      frontLobbyGlassMat.opacity = 0.48;
      facadeMat.wireframe = false;
      frontFacadeMat.wireframe = false;
      slabMat.color.set('#b8c7d8');
      slabMat.map = floorTex;
      slabMat.needsUpdate = true;
      roofMat.transparent = false;
      roofMat.opacity = 1;
    } else if (mode === 'cutaway') {
      // Keep crisp front mullions + faint reflective glass panes so the building reads as a real
      // windowed tower while exposing every desk, chair, glowing monitor & meeting room inside!
      frontGlassMeshes.forEach((m) => { m.visible = true; });
      rearGlassMeshes.forEach((m) => { m.visible = true; });
      facadeMat.opacity = 0.84;
      frontFacadeMat.opacity = 0.2;
      lobbyGlassMat.opacity = 0.6;
      frontLobbyGlassMat.opacity = 0.18;
      facadeMat.wireframe = false;
      frontFacadeMat.wireframe = false;
      slabMat.color.set('#a8b8cb');
      slabMat.map = floorTex;
      slabMat.needsUpdate = true;
      roofMat.transparent = true;
      roofMat.opacity = 0.92;
    } else if (mode === 'xray') {
      frontGlassMeshes.forEach((m) => { m.visible = true; });
      rearGlassMeshes.forEach((m) => { m.visible = true; });
      facadeMat.opacity = 0.18;
      frontFacadeMat.opacity = 0.12;
      lobbyGlassMat.opacity = 0.18;
      frontLobbyGlassMat.opacity = 0.12;
      facadeMat.wireframe = false;
      frontFacadeMat.wireframe = false;
      slabMat.color.set('#cbd8e8');
      slabMat.map = floorTex;
      slabMat.needsUpdate = true;
      roofMat.transparent = true;
      roofMat.opacity = 0.24;
    } else {
      frontGlassMeshes.forEach((m) => { m.visible = true; });
      rearGlassMeshes.forEach((m) => { m.visible = true; });
      facadeMat.opacity = 0.35;
      frontFacadeMat.opacity = 0.28;
      lobbyGlassMat.opacity = 0.3;
      frontLobbyGlassMat.opacity = 0.24;
      facadeMat.wireframe = true;
      frontFacadeMat.wireframe = true;
      slabMat.color.set('#13315c');
      slabMat.map = null;
      slabMat.needsUpdate = true;
      roofMat.transparent = true;
      roofMat.opacity = 0.4;
    }
    facadeMat.needsUpdate = true;
    frontFacadeMat.needsUpdate = true;
    lobbyGlassMat.needsUpdate = true;
    frontLobbyGlassMat.needsUpdate = true;
    roofMat.needsUpdate = true;
  };

  const setLighting = (preset: LightingPreset) => {
    if (preset === 'night') {
      facadeMat.emissiveIntensity = 0.95;
      frontFacadeMat.emissiveIntensity = 0.72;
      lobbyGlassMat.emissiveIntensity = 1.05;
      frontLobbyGlassMat.emissiveIntensity = 0.78;
      ceilingLightMat.emissiveIntensity = 1.5;
      monitorMat.emissiveIntensity = 1.2;
      skylightMat.emissiveIntensity = 0.55;
    } else if (preset === 'golden') {
      facadeMat.emissiveIntensity = 0.26;
      frontFacadeMat.emissiveIntensity = 0.18;
      lobbyGlassMat.emissiveIntensity = 0.48;
      frontLobbyGlassMat.emissiveIntensity = 0.34;
      ceilingLightMat.emissiveIntensity = 0.85;
      monitorMat.emissiveIntensity = 0.68;
      skylightMat.emissiveIntensity = 0.2;
    } else {
      facadeMat.emissiveIntensity = 0.08;
      frontFacadeMat.emissiveIntensity = 0.05;
      lobbyGlassMat.emissiveIntensity = 0.28;
      frontLobbyGlassMat.emissiveIntensity = 0.18;
      ceilingLightMat.emissiveIntensity = 0.58;
      monitorMat.emissiveIntensity = 0.52;
      skylightMat.emissiveIntensity = 0.1;
    }
  };

  return {
    root,
    levels: layout.levels,
    widthM: layout.widthM,
    depthM: layout.depthM,
    heightM: layout.totalHeight,
    lobbyHeightM: layout.lobbyHeight,
    floorHeightM: layout.floorHeight,
    corePos: { x: layout.core.x, z: layout.core.z },
    deskCountPerFloor: layout.desks.length,
    meetingRoomCount: layout.meetingRooms.length,
    roofUnitCount: layout.roofUnits.length,
    setExplode,
    setSliceFloor,
    setViewMode,
    setLighting,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
