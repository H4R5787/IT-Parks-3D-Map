import * as THREE from 'three';
import type { ITPark, ParkBuilding } from '../data/itParks';
import type { LightingPreset } from '../types/campus';
import { createFacadeTextureSet } from './textures';
import {
  createInitialPedestrians,
  createInitialVehicles,
  stepPedestrian,
  stepVehicle,
  type SimPedestrian,
  type SimVehicle,
} from '../utils/parkTraffic';

export interface BuiltITPark {
  root: THREE.Group;
  interactables: THREE.Object3D[];
  selectionRing: THREE.Mesh;
  buildingsMap: Map<string, ParkBuilding>;
  applyLighting: (preset: LightingPreset) => void;
  setSelectedBuilding: (buildingId: string | null) => void;
  step: (dt: number, speedMultiplier: number) => void;
  dispose: () => void;
}

/**
 * Generates a razor-sharp CanvasTexture rooftop sign plate showing the company
 * name on top of each building in the 3D IT Park.
 */
function createCompanySignTexture(label: string, brandColor: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = brandColor;
  ctx.fillRect(0, 0, 26, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 58px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const shortText = label.length > 14 ? label.slice(0, 14) : label;
  ctx.fillText(shortText, 266, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an asphalt road texture with crisp double center dashes.
 */
function createRoadTexture(horizontal: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = horizontal ? 256 : 128;
  canvas.height = horizontal ? 128 : 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#39424e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 160; i++) {
    ctx.fillRect((i * 53) % canvas.width, (i * 97) % canvas.height, 2, 2);
  }

  // White dashed center lane marking
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 4;
  ctx.setLineDash([22, 18]);
  ctx.beginPath();
  if (horizontal) {
    ctx.moveTo(0, 64);
    ctx.lineTo(256, 64);
  } else {
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 256);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// Reusable math objects outside animation loop (zero GC pressure)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function buildITParkScene(park: ITPark, maxAnisotropy: number): BuiltITPark {
  const root = new THREE.Group();
  root.name = `it-park-${park.id}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const interactables: THREE.Object3D[] = [];
  const buildingsMap = new Map<string, ParkBuilding>();
  const windowMaterials: THREE.MeshStandardMaterial[] = [];

  // Shared materials
  const baseGroundMat = new THREE.MeshStandardMaterial({ color: '#c8d1da', roughness: 0.94, metalness: 0.02 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#d7dce1', roughness: 0.88, metalness: 0.02 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#5f9458', roughness: 0.94, metalness: 0.0 });
  const waterMat = new THREE.MeshStandardMaterial({ color: '#2b82a3', roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.9 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.7 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3cc', emissive: '#ffd27a', emissiveIntensity: 0.0, roughness: 0.2 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.95 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 });
  const contextMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.88, metalness: 0.04 });
  const doorGlowMat = new THREE.MeshStandardMaterial({ color: '#dbeafe', emissive: '#ffd996', emissiveIntensity: 0.35, roughness: 0.2 });
  const crosswalkMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.8 });
  const benchMat = new THREE.MeshStandardMaterial({ color: '#8f6542', roughness: 0.82 });
  const vehicleBodyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.42 });
  const vehicleCabinMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.14, metalness: 0.65 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: '#fff8db', emissive: '#ffe9a8', emissiveIntensity: 0.15, roughness: 0.2 });
  const personTorsoMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 });
  const personHeadMat = new THREE.MeshStandardMaterial({ color: '#e8c4a0', roughness: 0.8 });
  const roadTexH = createRoadTexture(true, maxAnisotropy);
  const roadTexV = createRoadTexture(false, maxAnisotropy);
  roadTexH.repeat.set(8, 1);
  roadTexV.repeat.set(1, 7);
  const roadMatH = new THREE.MeshStandardMaterial({ map: roadTexH, roughness: 0.9 });
  const roadMatV = new THREE.MeshStandardMaterial({ map: roadTexV, roughness: 0.9 });
  const drivewayMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });

  textures.push(roadTexH, roadTexV);
  materials.push(
    baseGroundMat, sidewalkMat, lawnMat, waterMat, poleMat, bulbMat, trunkMat,
    foliageMat, contextMat, doorGlowMat, crosswalkMat, benchMat,
    vehicleBodyMat, vehicleCabinMat, headlightMat, personTorsoMat, personHeadMat,
    roadMatH, roadMatV, drivewayMat
  );

  // Main campus plinth slab (flush on y = 0)
  const plinthGeo = new THREE.BoxGeometry(park.sizeX, 0.3, park.sizeZ);
  geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, baseGroundMat);
  plinth.position.y = 0.15;
  plinth.receiveShadow = true;
  root.add(plinth);

  // --- Roads & Sidewalks ---
  park.roads.forEach((road) => {
    const len = Math.abs(road.end - road.start);
    const mid = (road.start + road.end) * 0.5;
    const isH = road.orientation === 'horizontal';
    const w = isH ? len : road.width;
    const d = isH ? road.width : len;
    const x = isH ? mid : road.axisCoord;
    const z = isH ? road.axisCoord : mid;

    // Raised sidewalk apron beneath road edges
    const swGeo = new THREE.BoxGeometry(w + (isH ? 2 : 3.4), 0.08, d + (isH ? 3.4 : 2));
    geometries.push(swGeo);
    const sw = new THREE.Mesh(swGeo, sidewalkMat);
    sw.position.set(x, 0.31, z);
    sw.receiveShadow = true;
    root.add(sw);

    // Asphalt road surface slightly elevated to eliminate Z-fighting
    const rGeo = new THREE.BoxGeometry(w, 0.06, d);
    geometries.push(rGeo);
    const rMesh = new THREE.Mesh(rGeo, isH ? roadMatH : roadMatV);
    rMesh.position.set(x, 0.36, z);
    rMesh.receiveShadow = true;
    root.add(rMesh);
  });

  // Zebra crosswalk strips near central park intersections
  const stripeGeo = new THREE.BoxGeometry(0.65, 0.03, 3.2);
  geometries.push(stripeGeo);
  const crossCorners = [
    { x: -32, z: 24 },
    { x: 32, z: 24 },
    { x: -32, z: -24 },
    { x: 32, z: -24 },
  ];
  crossCorners.forEach((c) => {
    for (let s = -2; s <= 2; s++) {
      const st = new THREE.Mesh(stripeGeo, crosswalkMat);
      st.position.set(c.x + s * 1.4, 0.4, c.z);
      root.add(st);
    }
  });

  // --- 3D Central Landscaped Park + Fountain + Walkways ---
  const cp = park.centralPark;
  const cpLawnGeo = new THREE.BoxGeometry(cp.width, 0.14, cp.depth);
  geometries.push(cpLawnGeo);
  const cpLawn = new THREE.Mesh(cpLawnGeo, lawnMat);
  cpLawn.position.set(cp.x, 0.36, cp.z);
  cpLawn.receiveShadow = true;
  root.add(cpLawn);

  // Cross walkways through the 3D park
  const walkHGeo = new THREE.BoxGeometry(cp.width + 6, 0.16, 3.8);
  const walkVGeo = new THREE.BoxGeometry(3.8, 0.16, cp.depth + 6);
  const plazaRingGeo = new THREE.CylinderGeometry(7.2, 7.5, 0.2, 24);
  const fountainBasinGeo = new THREE.CylinderGeometry(4.2, 4.5, 0.55, 24);
  const fountainWaterGeo = new THREE.CylinderGeometry(3.8, 3.8, 0.45, 24);
  const fountainSpireGeo = new THREE.CylinderGeometry(0.4, 0.85, 2.8, 12);
  geometries.push(walkHGeo, walkVGeo, plazaRingGeo, fountainBasinGeo, fountainWaterGeo, fountainSpireGeo);

  const walkH = new THREE.Mesh(walkHGeo, sidewalkMat);
  walkH.position.set(cp.x, 0.37, cp.z);
  walkH.receiveShadow = true;
  const walkV = new THREE.Mesh(walkVGeo, sidewalkMat);
  walkV.position.set(cp.x, 0.37, cp.z);
  walkV.receiveShadow = true;
  const plaza = new THREE.Mesh(plazaRingGeo, sidewalkMat);
  plaza.position.set(cp.x, 0.39, cp.z);
  plaza.receiveShadow = true;
  const basin = new THREE.Mesh(fountainBasinGeo, sidewalkMat);
  basin.position.set(cp.x, 0.6, cp.z);
  const water = new THREE.Mesh(fountainWaterGeo, waterMat);
  water.position.set(cp.x, 0.72, cp.z);
  const spire = new THREE.Mesh(fountainSpireGeo, poleMat);
  spire.position.set(cp.x, 1.85, cp.z);
  root.add(walkH, walkV, plaza, basin, water, spire);

  // Subtle park benches around fountain plaza
  const benchGeo = new THREE.BoxGeometry(2.6, 0.45, 0.65);
  geometries.push(benchGeo);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const b = new THREE.Mesh(benchGeo, benchMat);
    b.position.set(cp.x + Math.cos(angle) * 6.0, 0.68, cp.z + Math.sin(angle) * 6.0);
    b.rotation.y = -angle + Math.PI / 2;
    root.add(b);
  }

  // Animated fountain spray droplets ring
  const sprayGeo = new THREE.SphereGeometry(0.28, 6, 6);
  const sprayMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.75 });
  geometries.push(sprayGeo);
  materials.push(sprayMat);
  const sprayCount = 14;
  const sprayMesh = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayCount);
  root.add(sprayMesh);

  // --- Buildings inside the IT Park ---
  const treePositions: Array<{ x: number; z: number; scale: number }> = [];
  // Central park perimeter shade trees
  const cpOffsets = [
    [-14, -10], [-14, 10], [14, -10], [14, 10],
    [-8, -10.5], [8, -10.5], [-8, 10.5], [8, 10.5],
  ];
  cpOffsets.forEach(([ox, oz], idx) => {
    treePositions.push({ x: cp.x + ox, z: cp.z + oz, scale: 0.9 + (idx % 3) * 0.14 });
  });

  // Main avenue trees
  for (let tx = -66; tx <= 66; tx += 16) {
    if (Math.abs(tx) < 16 || Math.abs(Math.abs(tx) - 32) < 8) continue;
    treePositions.push({ x: tx, z: 22.5, scale: 0.8 });
    treePositions.push({ x: tx, z: -22.5, scale: 0.8 });
  }

  park.buildings.forEach((bld, idx) => {
    buildingsMap.set(bld.id, bld);
    const group = new THREE.Group();
    group.position.set(bld.x, 0.3, bld.z);
    group.name = `building-${bld.id}`;

    // Driveway apron connecting building door to nearest road
    const dwX = Math.max(2.6, Math.abs(bld.entranceX - bld.drivewayX) + 3.8);
    const dwZ = Math.max(2.6, Math.abs(bld.entranceZ - bld.drivewayZ) + 3.8);
    const driveGeo = new THREE.BoxGeometry(dwX, 0.08, dwZ);
    geometries.push(driveGeo);
    const drive = new THREE.Mesh(driveGeo, drivewayMat);
    drive.position.set((bld.entranceX + bld.drivewayX) * 0.5, 0.35, (bld.entranceZ + bld.drivewayZ) * 0.5);
    drive.receiveShadow = true;
    root.add(drive);

    // Building facade texture set
    const texSet = createFacadeTextureSet(bld.glassHex, bld.frameHex, maxAnisotropy, idx * 2.1 + 1.3);
    textures.push(texSet.colorMap, texSet.emissiveMap, texSet.roughnessMap);
    texSet.colorMap.repeat.set(2, Math.max(1, Math.round(bld.floors / 3)));
    texSet.emissiveMap.repeat.set(2, Math.max(1, Math.round(bld.floors / 3)));
    texSet.roughnessMap.repeat.set(2, Math.max(1, Math.round(bld.floors / 3)));

    const glassMat = new THREE.MeshStandardMaterial({
      color: '#e2edf7',
      map: texSet.colorMap,
      roughnessMap: texSet.roughnessMap,
      emissive: '#ffd996',
      emissiveMap: texSet.emissiveMap,
      emissiveIntensity: 0.05,
      roughness: 0.16,
      metalness: 0.42,
      envMapIntensity: 0.85,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: bld.frameHex, roughness: 0.55, metalness: 0.3 });
    const accentMat = new THREE.MeshStandardMaterial({ color: bld.brandColor, roughness: 0.35, metalness: 0.45 });
    windowMaterials.push(glassMat);
    materials.push(glassMat, frameMat, accentMat);

    // Base plinth under building
    const podGeo = new THREE.BoxGeometry(bld.width + 1.6, 0.7, bld.depth + 1.6);
    geometries.push(podGeo);
    const pod = new THREE.Mesh(podGeo, sidewalkMat);
    pod.position.y = 0.35;
    pod.receiveShadow = true;
    group.add(pod);

    // Architectural silhouette massing per style
    if (bld.style === 'twin') {
      const tw = bld.width * 0.42;
      const tGeo = new THREE.BoxGeometry(tw, bld.height, bld.depth);
      const brGeo = new THREE.BoxGeometry(bld.width * 0.3, 3.0, bld.depth * 0.45);
      geometries.push(tGeo, brGeo);
      const t1 = new THREE.Mesh(tGeo, glassMat);
      t1.position.set(-bld.width * 0.28, bld.height * 0.5 + 0.6, 0);
      t1.castShadow = true;
      t1.receiveShadow = true;
      const t2 = new THREE.Mesh(tGeo, glassMat);
      t2.position.set(bld.width * 0.28, bld.height * 0.46 + 0.6, 0);
      t2.scale.y = 0.92;
      t2.castShadow = true;
      t2.receiveShadow = true;
      const br = new THREE.Mesh(brGeo, frameMat);
      br.position.set(0, bld.height * 0.62, 0);
      group.add(t1, t2, br);
    } else if (bld.style === 'stepped') {
      const baseH = bld.height * 0.58;
      const topH = bld.height * 0.42;
      const b1Geo = new THREE.BoxGeometry(bld.width, baseH, bld.depth);
      const b2Geo = new THREE.BoxGeometry(bld.width * 0.72, topH, bld.depth * 0.82);
      geometries.push(b1Geo, b2Geo);
      const m1 = new THREE.Mesh(b1Geo, glassMat);
      m1.position.y = baseH * 0.5 + 0.6;
      m1.castShadow = true;
      m1.receiveShadow = true;
      const m2 = new THREE.Mesh(b2Geo, glassMat);
      m2.position.set(-bld.width * 0.08, baseH + topH * 0.5 + 0.6, -0.5);
      m2.castShadow = true;
      m2.receiveShadow = true;
      const trimGeo = new THREE.BoxGeometry(bld.width + 0.6, 0.55, bld.depth + 0.6);
      geometries.push(trimGeo);
      const trim = new THREE.Mesh(trimGeo, frameMat);
      trim.position.y = baseH + 0.6;
      group.add(m1, m2, trim);
    } else if (bld.style === 'curved') {
      const cylGeo = new THREE.CylinderGeometry(bld.width * 0.36, bld.width * 0.38, bld.height, 20);
      cylGeo.scale(1.22, 1, bld.depth / (bld.width * 0.78));
      geometries.push(cylGeo);
      const body = new THREE.Mesh(cylGeo, glassMat);
      body.position.y = bld.height * 0.5 + 0.6;
      body.castShadow = true;
      body.receiveShadow = true;
      const crownGeo = new THREE.CylinderGeometry(bld.width * 0.37, bld.width * 0.37, 0.9, 20);
      crownGeo.scale(1.22, 1, bld.depth / (bld.width * 0.78));
      geometries.push(crownGeo);
      const crown = new THREE.Mesh(crownGeo, frameMat);
      crown.position.y = bld.height + 0.9;
      group.add(body, crown);
    } else {
      const boxGeo = new THREE.BoxGeometry(bld.width, bld.height, bld.depth);
      const capGeo = new THREE.BoxGeometry(bld.width + 0.6, 0.7, bld.depth + 0.6);
      geometries.push(boxGeo, capGeo);
      const main = new THREE.Mesh(boxGeo, glassMat);
      main.position.y = bld.height * 0.5 + 0.6;
      main.castShadow = true;
      main.receiveShadow = true;
      const cap = new THREE.Mesh(capGeo, frameMat);
      cap.position.y = bld.height + 0.9;
      group.add(main, cap);
    }

    // Grounded architectural slate roof deck + thin brand-color trim collar
    const deckMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88, metalness: 0.1 });
    materials.push(deckMat);
    const deckOffsetX = bld.style === 'stepped' ? -bld.width * 0.08 : bld.style === 'twin' ? -bld.width * 0.28 : 0;
    const deckOffsetZ = bld.style === 'stepped' ? -0.5 : 0;
    if (bld.style === 'curved') {
      const bandGeo = new THREE.CylinderGeometry(bld.width * 0.375, bld.width * 0.375, 0.42, 20);
      bandGeo.scale(1.22, 1, bld.depth / (bld.width * 0.78));
      const deckGeo = new THREE.CylinderGeometry(bld.width * 0.33, bld.width * 0.33, 0.5, 20);
      deckGeo.scale(1.22, 1, bld.depth / (bld.width * 0.78));
      geometries.push(bandGeo, deckGeo);
      const band = new THREE.Mesh(bandGeo, accentMat);
      band.position.set(deckOffsetX, bld.height + 0.85, deckOffsetZ);
      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.set(deckOffsetX, bld.height + 1.05, deckOffsetZ);
      group.add(band, deck);
    } else {
      const deckGeo = new THREE.BoxGeometry(
        bld.style === 'stepped' ? bld.width * 0.66 : bld.style === 'twin' ? bld.width * 0.36 : bld.width * 0.9,
        0.5,
        bld.style === 'stepped' ? bld.depth * 0.74 : bld.depth * 0.88
      );
      const bandGeo = new THREE.BoxGeometry(
        bld.style === 'stepped' ? bld.width * 0.73 : bld.style === 'twin' ? bld.width * 0.44 : bld.width + 0.7,
        0.42,
        bld.style === 'stepped' ? bld.depth * 0.83 : bld.depth + 0.7
      );
      geometries.push(deckGeo, bandGeo);
      const band = new THREE.Mesh(bandGeo, accentMat);
      band.position.set(deckOffsetX, bld.height + 0.85, deckOffsetZ);
      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.set(deckOffsetX, bld.height + 1.05, deckOffsetZ);
      group.add(band, deck);
    }

    // Clean single post-mounted rooftop company signboard (no intersecting flat decal)
    const signTex = createCompanySignTexture(bld.company, bld.brandColor, maxAnisotropy);
    textures.push(signTex);
    const signFaceMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signHousingMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.5 });
    materials.push(signFaceMat, signHousingMat);
    const signGroup = new THREE.Group();
    signGroup.position.set(deckOffsetX, bld.height + 1.3, deckOffsetZ);
    signGroup.rotation.y = bld.entranceSide === 'east' ? Math.PI / 2 : bld.entranceSide === 'west' ? -Math.PI / 2 : 0;

    const postGeo = new THREE.BoxGeometry(0.28, 1.5, 0.28);
    const panelGeo = new THREE.BoxGeometry(11.4, 2.7, 0.36);
    geometries.push(postGeo, panelGeo);
    const postL = new THREE.Mesh(postGeo, poleMat);
    postL.position.set(-3.4, 0.75, 0);
    const postR = new THREE.Mesh(postGeo, poleMat);
    postR.position.set(3.4, 0.75, 0);
    const signBoard = new THREE.Mesh(panelGeo, [
      signHousingMat,
      signHousingMat,
      signHousingMat,
      signHousingMat,
      signFaceMat,
      signFaceMat,
    ]);
    signBoard.position.set(0, 2.25, 0);
    signGroup.add(postL, postR, signBoard);
    group.add(signGroup);

    // Illuminated entrance door lobby canopy facing the road
    const localDoorX = bld.entranceX - bld.x;
    const localDoorZ = bld.entranceZ - bld.z;
    const isEastWest = bld.entranceSide === 'east' || bld.entranceSide === 'west';
    const canopyGeo = new THREE.BoxGeometry(isEastWest ? 2.6 : 6.4, 0.35, isEastWest ? 6.4 : 2.6);
    const lobbyGeo = new THREE.BoxGeometry(isEastWest ? 0.6 : 5.2, 2.8, isEastWest ? 5.2 : 0.6);
    geometries.push(canopyGeo, lobbyGeo);
    const canopy = new THREE.Mesh(canopyGeo, frameMat);
    canopy.position.set(localDoorX, 3.3, localDoorZ);
    const lobby = new THREE.Mesh(lobbyGeo, doorGlowMat);
    lobby.position.set(localDoorX * 0.94, 1.8, localDoorZ * 0.94);
    group.add(canopy, lobby);

    // Invisible simplified hitbox mesh for crisp fast raycast clicking
    const hitGeo = new THREE.BoxGeometry(bld.width + 1.5, bld.height + 4.5, bld.depth + 1.5);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    geometries.push(hitGeo);
    materials.push(hitMat);
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = (bld.height + 4.5) * 0.5;
    hitMesh.userData = { buildingId: bld.id };
    group.add(hitMesh);
    interactables.push(hitMesh);

    root.add(group);
  });

  // Selection highlight frame placed flush around active building
  const selGeo = new THREE.RingGeometry(1, 1.12, 4);
  selGeo.rotateX(-Math.PI / 2);
  selGeo.rotateY(Math.PI / 4);
  const selMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  geometries.push(selGeo);
  materials.push(selMat);
  const selectionRing = new THREE.Mesh(selGeo, selMat);
  selectionRing.visible = false;
  selectionRing.position.y = 0.44;
  root.add(selectionRing);

  // --- Instanced Trees ---
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6);
  trunkGeo.translate(0, 1.1, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.75, 1);
  crownGeo.scale(1, 0.85, 1);
  crownGeo.translate(0, 3.1, 0);
  geometries.push(trunkGeo, crownGeo);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, foliageMat, treePositions.length);
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  treePositions.forEach((p, idx) => {
    _dummy.position.set(p.x, 0.34, p.z);
    _dummy.rotation.set(0, idx * 1.1, 0);
    _dummy.scale.setScalar(p.scale);
    _dummy.updateMatrix();
    trunks.setMatrixAt(idx, _dummy.matrix);
    crowns.setMatrixAt(idx, _dummy.matrix);
    _color.setHSL(0.28 + ((idx % 5) - 2) * 0.015, 0.38, 0.34 + (idx % 4) * 0.04);
    crowns.setColorAt(idx, _color);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  root.add(trunks, crowns);

  // --- Street Lamps ---
  const lampPositions: Array<[number, number]> = [];
  for (let x = -64; x <= 64; x += 24) {
    lampPositions.push([x, 36.2], [x, -36.2]);
  }
  const lpGeo = new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6);
  const lbGeo = new THREE.SphereGeometry(0.32, 8, 6);
  geometries.push(lpGeo, lbGeo);
  const lampPoles = new THREE.InstancedMesh(lpGeo, poleMat, lampPositions.length);
  const lampBulbs = new THREE.InstancedMesh(lbGeo, bulbMat, lampPositions.length);
  lampPositions.forEach(([x, z], i) => {
    _dummy.position.set(x, 2.4, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    lampPoles.setMatrixAt(i, _dummy.matrix);
    _dummy.position.set(x, 4.6, z);
    _dummy.updateMatrix();
    lampBulbs.setMatrixAt(i, _dummy.matrix);
  });
  lampPoles.instanceMatrix.needsUpdate = true;
  lampBulbs.instanceMatrix.needsUpdate = true;
  lampPoles.computeBoundingSphere();
  lampBulbs.computeBoundingSphere();
  root.add(lampPoles, lampBulbs);

  // --- Low-Contrast Surrounding City Context Buildings ---
  const ctxGeo = new THREE.BoxGeometry(1, 1, 1);
  geometries.push(ctxGeo);
  const ctxCount = 26;
  const ctxMesh = new THREE.InstancedMesh(ctxGeo, contextMat, ctxCount);
  for (let i = 0; i < ctxCount; i++) {
    const angle = (i / ctxCount) * Math.PI * 2;
    const rad = 112 + (i % 4) * 18;
    const bh = 8 + (i % 5) * 6;
    _dummy.position.set(Math.cos(angle) * rad, bh * 0.5, Math.sin(angle) * (rad * 0.85));
    _dummy.rotation.set(0, ((i % 2) * Math.PI) / 2, 0);
    _dummy.scale.set(14 + (i % 3) * 6, bh, 12 + (i % 2) * 6);
    _dummy.updateMatrix();
    ctxMesh.setMatrixAt(i, _dummy.matrix);
  }
  ctxMesh.instanceMatrix.needsUpdate = true;
  ctxMesh.computeBoundingSphere();
  root.add(ctxMesh);

  // --- Live Animated Vehicles (Cars + Corporate Shuttle Buses) ---
  const vehicles: SimVehicle[] = createInitialVehicles(park);
  const carBodyGeo = new THREE.BoxGeometry(1, 1, 1);
  const carCabinGeo = new THREE.BoxGeometry(1, 1, 1);
  const hlGeo = new THREE.BoxGeometry(0.28, 0.24, 1.0);
  geometries.push(carBodyGeo, carCabinGeo, hlGeo);

  const carBodies = new THREE.InstancedMesh(carBodyGeo, vehicleBodyMat, vehicles.length);
  const carCabins = new THREE.InstancedMesh(carCabinGeo, vehicleCabinMat, vehicles.length);
  const carLights = new THREE.InstancedMesh(hlGeo, headlightMat, vehicles.length);
  carBodies.frustumCulled = false;
  carCabins.frustumCulled = false;
  carLights.frustumCulled = false;
  carBodies.castShadow = true;

  vehicles.forEach((v, i) => {
    _color.set(v.color);
    carBodies.setColorAt(i, _color);
  });
  if (carBodies.instanceColor) carBodies.instanceColor.needsUpdate = true;
  root.add(carBodies, carCabins, carLights);

  // --- Live Animated Pedestrians (People Walking Streets & Entering Buildings) ---
  const people: SimPedestrian[] = createInitialPedestrians(park);
  const torsoGeo = new THREE.CylinderGeometry(0.26, 0.34, 1.05, 6);
  const headGeo = new THREE.SphereGeometry(0.24, 7, 6);
  geometries.push(torsoGeo, headGeo);

  const personTorsos = new THREE.InstancedMesh(torsoGeo, personTorsoMat, people.length);
  const personHeads = new THREE.InstancedMesh(headGeo, personHeadMat, people.length);
  personTorsos.frustumCulled = false;
  personHeads.frustumCulled = false;

  people.forEach((p, i) => {
    _color.set(p.shirtColor);
    personTorsos.setColorAt(i, _color);
  });
  if (personTorsos.instanceColor) personTorsos.instanceColor.needsUpdate = true;
  root.add(personTorsos, personHeads);

  let elapsed = 0;

  const syncInstances = () => {
    // Sync vehicles
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const len = v.isBus ? 5.4 : 3.1;
      const wid = v.isBus ? 2.0 : 1.5;
      const hgt = v.isBus ? 1.85 : 0.78;
      const y = 0.42 + hgt * 0.5;

      _dummy.position.set(v.x, y, v.z);
      _dummy.rotation.set(0, -v.heading, 0);
      _dummy.scale.set(len, hgt, wid);
      _dummy.updateMatrix();
      carBodies.setMatrixAt(i, _dummy.matrix);

      // Cabin/glass roof
      _dummy.position.set(v.x, y + (v.isBus ? 0.25 : 0.46), v.z);
      _dummy.scale.set(v.isBus ? len * 0.88 : len * 0.54, v.isBus ? 0.65 : 0.56, wid * 0.88);
      _dummy.updateMatrix();
      carCabins.setMatrixAt(i, _dummy.matrix);

      // Front headlights bar
      const cosH = Math.cos(v.heading);
      const sinH = Math.sin(v.heading);
      _dummy.position.set(v.x + cosH * (len * 0.51), 0.78, v.z + sinH * (len * 0.51));
      _dummy.scale.set(0.6, 0.9, wid * 0.78);
      _dummy.updateMatrix();
      carLights.setMatrixAt(i, _dummy.matrix);
    }
    carBodies.instanceMatrix.needsUpdate = true;
    carCabins.instanceMatrix.needsUpdate = true;
    carLights.instanceMatrix.needsUpdate = true;

    // Sync pedestrians
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (p.state === 'inside') {
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        personTorsos.setMatrixAt(i, _dummy.matrix);
        personHeads.setMatrixAt(i, _dummy.matrix);
      } else {
        const bob = Math.abs(Math.sin(p.phase)) * 0.14;
        _dummy.position.set(p.x, 0.92 + bob, p.z);
        _dummy.rotation.set(0, -p.heading, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        personTorsos.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(p.x, 1.66 + bob, p.z);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        personHeads.setMatrixAt(i, _dummy.matrix);
      }
    }
    personTorsos.instanceMatrix.needsUpdate = true;
    personHeads.instanceMatrix.needsUpdate = true;

    // Fountain animated spray ring
    for (let s = 0; s < sprayCount; s++) {
      const a = (s / sprayCount) * Math.PI * 2 + elapsed * 0.6;
      const t = (elapsed * 1.4 + s * 0.25) % 1;
      const r = 0.5 + t * 2.8;
      const y = 2.6 + Math.sin(t * Math.PI) * 1.8 - t * 1.4;
      _dummy.position.set(cp.x + Math.cos(a) * r, y, cp.z + Math.sin(a) * r);
      _dummy.scale.setScalar(1 - t * 0.4);
      _dummy.updateMatrix();
      sprayMesh.setMatrixAt(s, _dummy.matrix);
    }
    sprayMesh.instanceMatrix.needsUpdate = true;
  };

  // Run initial instance sync so frame 1 is bustling immediately
  syncInstances();

  const step = (dt: number, speedMultiplier: number) => {
    const safeDt = Math.min(0.1, Math.max(0, dt));
    elapsed += safeDt * speedMultiplier;
    for (let i = 0; i < vehicles.length; i++) {
      stepVehicle(vehicles[i], safeDt, park.buildings, speedMultiplier);
    }
    for (let i = 0; i < people.length; i++) {
      stepPedestrian(people[i], safeDt, park.buildings, park.centralPark, speedMultiplier);
    }
    syncInstances();
  };

  const applyLighting = (preset: LightingPreset) => {
    const isNight = preset === 'night';
    const isGolden = preset === 'golden';
    windowMaterials.forEach((m) => {
      m.emissiveIntensity = isNight ? 1.55 : isGolden ? 0.35 : 0.05;
    });
    bulbMat.emissiveIntensity = isNight ? 2.5 : isGolden ? 0.9 : 0.0;
    headlightMat.emissiveIntensity = isNight ? 3.2 : isGolden ? 1.2 : 0.12;
    doorGlowMat.emissiveIntensity = isNight ? 1.8 : 0.35;
    baseGroundMat.color.set(isNight ? '#1e293b' : isGolden ? '#c4b8aa' : '#c8d1da');
    sidewalkMat.color.set(isNight ? '#334155' : isGolden ? '#cfc5b8' : '#d7dce1');
    contextMat.color.set(isNight ? '#1e293b' : '#cbd5e1');
  };

  const setSelectedBuilding = (buildingId: string | null) => {
    if (!buildingId) {
      selectionRing.visible = false;
      return;
    }
    const bld = buildingsMap.get(buildingId);
    if (!bld) {
      selectionRing.visible = false;
      return;
    }
    selectionRing.visible = true;
    selectionRing.position.set(bld.x, 0.48, bld.z);
    selectionRing.scale.set(bld.width * 0.72, 1, bld.depth * 0.78);
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    interactables,
    selectionRing,
    buildingsMap,
    applyLighting,
    setSelectedBuilding,
    step,
    dispose,
  };
}
