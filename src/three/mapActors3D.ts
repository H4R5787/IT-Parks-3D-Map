import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LightingPreset } from '../types/campus';
import type { MapPedestrian, MapVehicle, VehicleKind } from '../utils/mapTraffic';

function normGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map(normGeo);
  const merged = mergeGeometries(normalized, false);
  parts.forEach((p) => p.dispose());
  normalized.forEach((p) => p.dispose());
  if (!merged) {
    throw new Error('Failed to merge 3D actor geometry parts');
  }
  return merged;
}

/**
 * Shared procedural geometries & materials for realistic multi-part 3D vehicles
 * (sedan car, Bengaluru yellow taxi, Volvo AC shuttle bus, two-wheeler with rider)
 * and articulated walking human figures with swinging legs & arms.
 *
 * Local convention for every model:
 *   +X = Forward travel direction
 *   +Y = Up (bottom of tires / shoes rests flush at Y = 0)
 *   +Z = Left side
 */
export interface SharedActorAssets {
  shadowGeo: THREE.CircleGeometry;
  shadowMat: THREE.MeshBasicMaterial;
  tireMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  trimDarkMat: THREE.MeshStandardMaterial;
  busRoofMat: THREE.MeshStandardMaterial;
  taxiSignMat: THREE.MeshStandardMaterial;
  busBannerMat: THREE.MeshStandardMaterial;
  skinMats: THREE.MeshStandardMaterial[];
  hairMat: THREE.MeshStandardMaterial;
  pantMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  backpackMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshStandardMaterial;
  paintMatCache: Map<string, THREE.MeshPhysicalMaterial>;
  shirtMatCache: Map<string, THREE.MeshStandardMaterial>;

  // Sedan geometry (car & taxi)
  carBodyGeo: THREE.BufferGeometry;
  carGlassGeo: THREE.BufferGeometry;
  carTireGeo: THREE.BufferGeometry;
  carRimGeo: THREE.BufferGeometry;
  carHeadlightGeo: THREE.BufferGeometry;
  carTaillightGeo: THREE.BufferGeometry;
  carTrimGeo: THREE.BufferGeometry;
  taxiSignGeo: THREE.BufferGeometry;

  // Shuttle bus geometry (Volvo AC city / tech-park shuttle)
  busBodyGeo: THREE.BufferGeometry;
  busRoofGeo: THREE.BufferGeometry;
  busGlassGeo: THREE.BufferGeometry;
  busTireGeo: THREE.BufferGeometry;
  busRimGeo: THREE.BufferGeometry;
  busHeadlightGeo: THREE.BufferGeometry;
  busTaillightGeo: THREE.BufferGeometry;
  busBannerGeo: THREE.BufferGeometry;
  busTrimGeo: THREE.BufferGeometry;

  // Two-wheeler + seated rider geometry
  bikeBodyGeo: THREE.BufferGeometry;
  bikeTireGeo: THREE.BufferGeometry;
  bikeRimGeo: THREE.BufferGeometry;
  bikeTrimGeo: THREE.BufferGeometry;
  bikeHeadlightGeo: THREE.BufferGeometry;
  bikeTaillightGeo: THREE.BufferGeometry;
  riderTorsoGeo: THREE.BufferGeometry;
  riderHelmetGeo: THREE.BufferGeometry;
  riderLegGeo: THREE.BufferGeometry;

  // Articulated walking human geometries (pivoted at joints so limbs swing cleanly!)
  humanTorsoGeo: THREE.BufferGeometry;
  humanHeadGeo: THREE.BufferGeometry;
  humanHairGeo: THREE.BufferGeometry;
  humanArmGeo: THREE.BufferGeometry;
  humanLegGeo: THREE.BufferGeometry;
  humanShoeGeo: THREE.BufferGeometry;
  humanBackpackGeo: THREE.BufferGeometry;

  dispose: () => void;
}

function buildWheelPair(
  xPositions: number[],
  halfTrackZ: number,
  wheelR: number,
  width: number
): { tires: THREE.BufferGeometry; rims: THREE.BufferGeometry } {
  const tireParts: THREE.BufferGeometry[] = [];
  const rimParts: THREE.BufferGeometry[] = [];

  for (const wx of xPositions) {
    for (const side of [-1, 1]) {
      const wz = side * halfTrackZ;
      const tire = new THREE.CylinderGeometry(wheelR, wheelR, width, 12);
      tire.rotateX(Math.PI / 2); // align axle along Z
      tire.translate(wx, wheelR, wz);
      tireParts.push(tire);

      const rim = new THREE.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, width + 0.04, 10);
      rim.rotateX(Math.PI / 2);
      rim.translate(wx, wheelR, wz);
      rimParts.push(rim);
    }
  }
  return { tires: mergeParts(tireParts), rims: mergeParts(rimParts) };
}

function buildSedanGeometries() {
  // Sculpted side profile (+X forward, +Y up, extruded along Z centered at 0)
  const w = 1.88;
  const shape = new THREE.Shape();
  shape.moveTo(-2.22, 0.34);
  shape.lineTo(-2.28, 0.62);
  shape.lineTo(-2.14, 0.96); // rear trunk edge
  shape.lineTo(-1.42, 1.02); // trunk lid
  shape.lineTo(-0.82, 1.52); // C-pillar / rear window slope
  shape.lineTo(0.42, 1.54); // roof crown
  shape.lineTo(1.12, 1.02); // A-pillar / windshield slope
  shape.lineTo(2.08, 0.88); // hood slope
  shape.lineTo(2.26, 0.64); // nose
  shape.lineTo(2.22, 0.34); // lower bumper
  shape.closePath();

  const carBodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: w - 0.14,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 1,
  });
  carBodyGeo.translate(0, 0, -(w - 0.14) * 0.5);

  // Wrap-around dark tinted greenhouse cabin glass slightly wider along Z
  const gShape = new THREE.Shape();
  gShape.moveTo(-1.26, 1.04);
  gShape.lineTo(-0.78, 1.47);
  gShape.lineTo(0.38, 1.49);
  gShape.lineTo(1.02, 1.04);
  gShape.closePath();
  const sideGlass = new THREE.ExtrudeGeometry(gShape, {
    depth: w + 0.03,
    bevelEnabled: false,
  });
  sideGlass.translate(0, 0, -(w + 0.03) * 0.5);

  // Slightly proud front windshield & rear glass bands for crisp catchlights
  const frontGlass = new THREE.BoxGeometry(0.14, 0.48, w - 0.2);
  frontGlass.rotateZ(0.84);
  frontGlass.translate(0.76, 1.27, 0);
  const rearGlass = new THREE.BoxGeometry(0.14, 0.46, w - 0.24);
  rearGlass.rotateZ(-0.92);
  rearGlass.translate(-1.08, 1.25, 0);
  const carGlassGeo = mergeParts([sideGlass, frontGlass, rearGlass]);

  const { tires: carTireGeo, rims: carRimGeo } = buildWheelPair([-1.36, 1.38], w * 0.46, 0.35, 0.28);

  // Headlights (front +X)
  const hlL = new THREE.BoxGeometry(0.12, 0.17, 0.38);
  hlL.translate(2.26, 0.72, 0.62);
  const hlR = new THREE.BoxGeometry(0.12, 0.17, 0.38);
  hlR.translate(2.26, 0.72, -0.62);
  const carHeadlightGeo = mergeParts([hlL, hlR]);

  // Taillights (rear -X)
  const tlL = new THREE.BoxGeometry(0.12, 0.16, 0.42);
  tlL.translate(-2.27, 0.78, 0.6);
  const tlR = new THREE.BoxGeometry(0.12, 0.16, 0.42);
  tlR.translate(-2.27, 0.78, -0.6);
  const carTaillightGeo = mergeParts([tlL, tlR]);

  // Front grille, side mirrors, bumpers
  const grille = new THREE.BoxGeometry(0.12, 0.22, 0.86);
  grille.translate(2.26, 0.56, 0);
  const mirrorL = new THREE.BoxGeometry(0.18, 0.12, 0.22);
  mirrorL.translate(0.72, 1.02, w * 0.54);
  const mirrorR = new THREE.BoxGeometry(0.18, 0.12, 0.22);
  mirrorR.translate(0.72, 1.02, -w * 0.54);
  const bF = new THREE.BoxGeometry(0.16, 0.18, w - 0.1);
  bF.translate(2.24, 0.38, 0);
  const bR = new THREE.BoxGeometry(0.16, 0.18, w - 0.1);
  bR.translate(-2.24, 0.38, 0);
  const carTrimGeo = mergeParts([grille, mirrorL, mirrorR, bF, bR]);

  // Classic taxi roof dome sign
  const taxiSignGeo = new THREE.BoxGeometry(0.28, 0.22, 0.72);
  taxiSignGeo.translate(-0.08, 1.66, 0);

  return {
    carBodyGeo,
    carGlassGeo,
    carTireGeo,
    carRimGeo,
    carHeadlightGeo,
    carTaillightGeo,
    carTrimGeo,
    taxiSignGeo,
  };
}

function buildBusGeometries() {
  // Authentic Bengaluru Volvo AC / ITPL shuttle bus (~10.8m x 2.55m x 3.2m)
  const w = 2.55;
  const shape = new THREE.Shape();
  shape.moveTo(-5.25, 0.44);
  shape.lineTo(-5.32, 2.75);
  shape.lineTo(-5.1, 3.06);
  shape.lineTo(4.95, 3.06);
  shape.lineTo(5.28, 2.78); // curved front brow
  shape.lineTo(5.38, 1.4); // tall vertical coach windshield face
  shape.lineTo(5.34, 0.44);
  shape.closePath();

  const busBodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: w - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 1,
  });
  busBodyGeo.translate(0, 0, -(w - 0.16) * 0.5);

  // Silver/white roof cap + dual AC HVAC condenser pods
  const roofCap = new THREE.BoxGeometry(9.9, 0.18, w - 0.18);
  roofCap.translate(-0.1, 3.16, 0);
  const ac1 = new THREE.BoxGeometry(2.2, 0.36, 1.55);
  ac1.translate(1.4, 3.38, 0);
  const ac2 = new THREE.BoxGeometry(1.9, 0.32, 1.45);
  ac2.translate(-2.0, 3.36, 0);
  const busRoofGeo = mergeParts([roofCap, ac1, ac2]);

  // Continuous panoramic tinted side windows + front coach windshield + rear window
  const sideBand = new THREE.BoxGeometry(9.45, 1.18, w + 0.05);
  sideBand.translate(-0.18, 2.15, 0);
  const frontShield = new THREE.BoxGeometry(0.18, 1.62, w - 0.24);
  frontShield.translate(5.34, 1.96, 0);
  const rearWin = new THREE.BoxGeometry(0.18, 1.0, w - 0.36);
  rearWin.translate(-5.32, 2.22, 0);
  const busGlassGeo = mergeParts([sideBand, frontShield, rearWin]);

  // Front LED route destination header strip
  const busBannerGeo = new THREE.BoxGeometry(0.16, 0.24, 1.42);
  busBannerGeo.translate(5.32, 2.86, 0);

  // 4 wheel hubs (rear twin axle spacing for realistic long coach feel)
  const { tires: busTireGeo, rims: busRimGeo } = buildWheelPair([-3.35, -2.05, 3.35], w * 0.45, 0.52, 0.38);

  const hlL = new THREE.BoxGeometry(0.14, 0.24, 0.46);
  hlL.translate(5.38, 0.88, 0.82);
  const hlR = new THREE.BoxGeometry(0.14, 0.24, 0.46);
  hlR.translate(5.38, 0.88, -0.82);
  const busHeadlightGeo = mergeParts([hlL, hlR]);

  const tlL = new THREE.BoxGeometry(0.14, 0.48, 0.28);
  tlL.translate(-5.36, 1.08, 0.94);
  const tlR = new THREE.BoxGeometry(0.14, 0.48, 0.28);
  tlR.translate(-5.36, 1.08, -0.94);
  const busTaillightGeo = mergeParts([tlL, tlR]);

  // Dark window pillar mullions, lower skirt bumper, wing mirrors
  const trimParts: THREE.BufferGeometry[] = [];
  for (let mx = -4.2; mx <= 4.0; mx += 1.65) {
    const pillar = new THREE.BoxGeometry(0.16, 1.24, w + 0.08);
    pillar.translate(mx, 2.15, 0);
    trimParts.push(pillar);
  }
  const fBumper = new THREE.BoxGeometry(0.24, 0.34, w + 0.02);
  fBumper.translate(5.35, 0.52, 0);
  const rBumper = new THREE.BoxGeometry(0.24, 0.34, w + 0.02);
  rBumper.translate(-5.35, 0.52, 0);
  const mirL = new THREE.BoxGeometry(0.24, 0.36, 0.16);
  mirL.translate(5.42, 2.12, w * 0.55);
  const mirR = new THREE.BoxGeometry(0.24, 0.36, 0.16);
  mirR.translate(5.42, 2.12, -w * 0.55);
  trimParts.push(fBumper, rBumper, mirL, mirR);
  const busTrimGeo = mergeParts(trimParts);

  return {
    busBodyGeo,
    busRoofGeo,
    busGlassGeo,
    busTireGeo,
    busRimGeo,
    busHeadlightGeo,
    busTaillightGeo,
    busBannerGeo,
    busTrimGeo,
  };
}

function buildTwoWheelerGeometries() {
  const deck = new THREE.BoxGeometry(1.1, 0.18, 0.42);
  deck.translate(0, 0.42, 0);
  const rearBody = new THREE.BoxGeometry(0.86, 0.42, 0.48);
  rearBody.translate(-0.42, 0.68, 0);
  const frontFairing = new THREE.BoxGeometry(0.32, 0.72, 0.44);
  frontFairing.rotateZ(-0.22);
  frontFairing.translate(0.56, 0.82, 0);
  const bikeBodyGeo = mergeParts([deck, rearBody, frontFairing]);

  const fTire = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 10);
  fTire.rotateX(Math.PI / 2);
  fTire.translate(0.72, 0.28, 0);
  const rTire = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10);
  rTire.rotateX(Math.PI / 2);
  rTire.translate(-0.68, 0.28, 0);
  const bikeTireGeo = mergeParts([fTire, rTire]);

  const fRim = new THREE.CylinderGeometry(0.15, 0.15, 0.18, 8);
  fRim.rotateX(Math.PI / 2);
  fRim.translate(0.72, 0.28, 0);
  const rRim = new THREE.CylinderGeometry(0.15, 0.15, 0.2, 8);
  rRim.rotateX(Math.PI / 2);
  rRim.translate(-0.68, 0.28, 0);
  const bikeRimGeo = mergeParts([fRim, rRim]);

  const bar = new THREE.BoxGeometry(0.1, 0.08, 0.78);
  bar.translate(0.46, 1.18, 0);
  const seat = new THREE.BoxGeometry(0.68, 0.12, 0.36);
  seat.translate(-0.34, 0.9, 0);
  const bikeTrimGeo = mergeParts([bar, seat]);

  const bikeHeadlightGeo = new THREE.BoxGeometry(0.12, 0.14, 0.18);
  bikeHeadlightGeo.translate(0.72, 0.98, 0);
  const bikeTaillightGeo = new THREE.BoxGeometry(0.08, 0.1, 0.2);
  bikeTaillightGeo.translate(-0.88, 0.78, 0);

  // Seated commuter rider (slightly leaning toward handlebars)
  const riderTorso = new THREE.BoxGeometry(0.32, 0.62, 0.44);
  riderTorso.rotateZ(-0.16);
  riderTorso.translate(-0.16, 1.32, 0);
  const armL = new THREE.BoxGeometry(0.56, 0.12, 0.12);
  armL.rotateZ(0.28);
  armL.translate(0.18, 1.36, 0.22);
  const armR = new THREE.BoxGeometry(0.56, 0.12, 0.12);
  armR.rotateZ(0.28);
  armR.translate(0.18, 1.36, -0.22);
  const riderTorsoGeo = mergeParts([riderTorso, armL, armR]);

  const riderHelmetGeo = new THREE.SphereGeometry(0.2, 10, 8);
  riderHelmetGeo.translate(-0.08, 1.78, 0);

  const legL = new THREE.BoxGeometry(0.48, 0.2, 0.16);
  legL.rotateZ(-0.32);
  legL.translate(0.05, 0.76, 0.22);
  const legR = new THREE.BoxGeometry(0.48, 0.2, 0.16);
  legR.rotateZ(-0.32);
  legR.translate(0.05, 0.76, -0.22);
  const riderLegGeo = mergeParts([legL, legR]);

  return {
    bikeBodyGeo,
    bikeTireGeo,
    bikeRimGeo,
    bikeTrimGeo,
    bikeHeadlightGeo,
    bikeTaillightGeo,
    riderTorsoGeo,
    riderHelmetGeo,
    riderLegGeo,
  };
}

function buildHumanGeometries() {
  // Realistic ~2.0m tall human proportions (slightly legible from aerial map views without looking chunky)
  // Upper torso / shoulders (rounded capsule-like chest)
  const chest = new THREE.CylinderGeometry(0.24, 0.19, 0.68, 8);
  chest.scale(0.84, 1, 1.32); // narrower front-to-back (+X), broader shoulder-to-shoulder (+Z)
  chest.translate(0, 1.32, 0);
  const humanTorsoGeo = normGeo(chest);

  const head = new THREE.SphereGeometry(0.185, 10, 8);
  head.translate(0.02, 1.86, 0);
  const humanHeadGeo = normGeo(head);

  const hair = new THREE.SphereGeometry(0.195, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hair.translate(-0.01, 1.89, 0);
  const humanHairGeo = normGeo(hair);

  // Arm pivoted at shoulder joint (0, 0, 0) extending downward along -Y
  const arm = new THREE.CylinderGeometry(0.068, 0.054, 0.58, 7);
  arm.translate(0, -0.29, 0);
  const humanArmGeo = normGeo(arm);

  // Leg pivoted at hip joint (0, 0, 0) extending downward along -Y
  const leg = new THREE.CylinderGeometry(0.095, 0.072, 0.88, 7);
  leg.translate(0, -0.44, 0);
  const humanLegGeo = normGeo(leg);

  // Shoe positioned relative to hip pivot (bottom rests at Y = -0.96 -> flush at world Y = 0)
  const shoe = new THREE.BoxGeometry(0.26, 0.1, 0.13);
  shoe.translate(0.06, -0.9, 0);
  const humanShoeGeo = normGeo(shoe);

  // Slim commuter laptop backpack
  const humanBackpackGeo = new THREE.BoxGeometry(0.18, 0.44, 0.34);
  humanBackpackGeo.translate(-0.24, 1.34, 0);

  return {
    humanTorsoGeo,
    humanHeadGeo,
    humanHairGeo,
    humanArmGeo,
    humanLegGeo,
    humanShoeGeo,
    humanBackpackGeo,
  };
}

export function createSharedActorAssets(): SharedActorAssets {
  const sedan = buildSedanGeometries();
  const bus = buildBusGeometries();
  const bike = buildTwoWheelerGeometries();
  const human = buildHumanGeometries();

  const shadowGeo = new THREE.CircleGeometry(1, 14);
  shadowGeo.rotateX(-Math.PI / 2);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#090d16',
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: '#16191f',
    roughness: 0.9,
    metalness: 0.04,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.32,
    metalness: 0.28,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1e354d',
    roughness: 0.16,
    metalness: 0.22,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: new THREE.Color('#fef3c7'),
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.1,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#b91c1c',
    emissive: new THREE.Color('#ef4444'),
    emissiveIntensity: 0.7,
    roughness: 0.25,
    metalness: 0.1,
  });

  const trimDarkMat = new THREE.MeshStandardMaterial({
    color: '#1e242c',
    roughness: 0.6,
    metalness: 0.25,
  });

  const busRoofMat = new THREE.MeshStandardMaterial({
    color: '#e6ebf0',
    roughness: 0.55,
    metalness: 0.18,
  });

  const taxiSignMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: new THREE.Color('#fbbf24'),
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });

  const busBannerMat = new THREE.MeshStandardMaterial({
    color: '#1e1b18',
    emissive: new THREE.Color('#fb923c'),
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });

  const skinMats = [
    new THREE.MeshStandardMaterial({ color: '#d7a27d', roughness: 0.75, metalness: 0.0 }),
    new THREE.MeshStandardMaterial({ color: '#c48a62', roughness: 0.75, metalness: 0.0 }),
    new THREE.MeshStandardMaterial({ color: '#9c6644', roughness: 0.75, metalness: 0.0 }),
    new THREE.MeshStandardMaterial({ color: '#e5bc9c', roughness: 0.75, metalness: 0.0 }),
  ];

  const hairMat = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.85, metalness: 0.05 });
  const pantMat = new THREE.MeshStandardMaterial({ color: '#263241', roughness: 0.82, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#171717', roughness: 0.78, metalness: 0.05 });
  const backpackMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.84, metalness: 0.04 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.22, metalness: 0.32 });

  const paintMatCache = new Map<string, THREE.MeshPhysicalMaterial>();
  const shirtMatCache = new Map<string, THREE.MeshStandardMaterial>();

  return {
    shadowGeo,
    shadowMat,
    tireMat,
    rimMat,
    glassMat,
    headlightMat,
    taillightMat,
    trimDarkMat,
    busRoofMat,
    taxiSignMat,
    busBannerMat,
    skinMats,
    hairMat,
    pantMat,
    shoeMat,
    backpackMat,
    helmetMat,
    paintMatCache,
    shirtMatCache,
    ...sedan,
    ...bus,
    ...bike,
    ...human,
    dispose: () => {
      [
        shadowGeo,
        sedan.carBodyGeo,
        sedan.carGlassGeo,
        sedan.carTireGeo,
        sedan.carRimGeo,
        sedan.carHeadlightGeo,
        sedan.carTaillightGeo,
        sedan.carTrimGeo,
        sedan.taxiSignGeo,
        bus.busBodyGeo,
        bus.busRoofGeo,
        bus.busGlassGeo,
        bus.busTireGeo,
        bus.busRimGeo,
        bus.busHeadlightGeo,
        bus.busTaillightGeo,
        bus.busBannerGeo,
        bus.busTrimGeo,
        bike.bikeBodyGeo,
        bike.bikeTireGeo,
        bike.bikeRimGeo,
        bike.bikeTrimGeo,
        bike.bikeHeadlightGeo,
        bike.bikeTaillightGeo,
        bike.riderTorsoGeo,
        bike.riderHelmetGeo,
        bike.riderLegGeo,
        human.humanTorsoGeo,
        human.humanHeadGeo,
        human.humanHairGeo,
        human.humanArmGeo,
        human.humanLegGeo,
        human.humanShoeGeo,
        human.humanBackpackGeo,
      ].forEach((g) => g.dispose());
      [
        shadowMat,
        tireMat,
        rimMat,
        glassMat,
        headlightMat,
        taillightMat,
        trimDarkMat,
        busRoofMat,
        taxiSignMat,
        busBannerMat,
        hairMat,
        pantMat,
        shoeMat,
        backpackMat,
        helmetMat,
        ...skinMats,
      ].forEach((m) => m.dispose());
      paintMatCache.forEach((m) => m.dispose());
      shirtMatCache.forEach((m) => m.dispose());
    },
  };
}

function getPaintMat(assets: SharedActorAssets, hex: string): THREE.MeshPhysicalMaterial {
  let m = assets.paintMatCache.get(hex);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: 0.32,
      metalness: 0.28,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      side: THREE.DoubleSide,
    });
    assets.paintMatCache.set(hex, m);
  }
  return m;
}

function getShirtMat(assets: SharedActorAssets, hex: string): THREE.MeshStandardMaterial {
  let m = assets.shirtMatCache.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.8,
      metalness: 0.02,
    });
    assets.shirtMatCache.set(hex, m);
  }
  return m;
}

export function createVehicleMesh(
  kind: VehicleKind,
  color: string,
  assets: SharedActorAssets
): THREE.Group {
  const g = new THREE.Group();
  const paintMat = getPaintMat(assets, color);

  if (kind === 'bus') {
    const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
    shadow.scale.set(5.9, 1, 1.65);
    shadow.position.y = 0.025;
    g.add(shadow);

    g.add(new THREE.Mesh(assets.busBodyGeo, paintMat));
    g.add(new THREE.Mesh(assets.busRoofGeo, assets.busRoofMat));
    g.add(new THREE.Mesh(assets.busGlassGeo, assets.glassMat));
    g.add(new THREE.Mesh(assets.busTireGeo, assets.tireMat));
    g.add(new THREE.Mesh(assets.busRimGeo, assets.rimMat));
    g.add(new THREE.Mesh(assets.busHeadlightGeo, assets.headlightMat));
    g.add(new THREE.Mesh(assets.busTaillightGeo, assets.taillightMat));
    g.add(new THREE.Mesh(assets.busBannerGeo, assets.busBannerMat));
    g.add(new THREE.Mesh(assets.busTrimGeo, assets.trimDarkMat));
  } else if (kind === 'two_wheeler') {
    const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
    shadow.scale.set(1.2, 1, 0.52);
    shadow.position.y = 0.025;
    g.add(shadow);

    g.add(new THREE.Mesh(assets.bikeBodyGeo, paintMat));
    g.add(new THREE.Mesh(assets.bikeTireGeo, assets.tireMat));
    g.add(new THREE.Mesh(assets.bikeRimGeo, assets.rimMat));
    g.add(new THREE.Mesh(assets.bikeTrimGeo, assets.trimDarkMat));
    g.add(new THREE.Mesh(assets.bikeHeadlightGeo, assets.headlightMat));
    g.add(new THREE.Mesh(assets.bikeTaillightGeo, assets.taillightMat));
    // Rider wearing crisp shirt & helmet
    const shirt = getShirtMat(assets, '#334155');
    g.add(new THREE.Mesh(assets.riderTorsoGeo, shirt));
    g.add(new THREE.Mesh(assets.riderLegGeo, assets.pantMat));
    g.add(new THREE.Mesh(assets.riderHelmetGeo, assets.helmetMat));
  } else {
    // Car or yellow Bengaluru taxi
    const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
    shadow.scale.set(2.65, 1, 1.2);
    shadow.position.y = 0.025;
    g.add(shadow);

    g.add(new THREE.Mesh(assets.carBodyGeo, paintMat));
    g.add(new THREE.Mesh(assets.carGlassGeo, assets.glassMat));
    g.add(new THREE.Mesh(assets.carTireGeo, assets.tireMat));
    g.add(new THREE.Mesh(assets.carRimGeo, assets.rimMat));
    g.add(new THREE.Mesh(assets.carHeadlightGeo, assets.headlightMat));
    g.add(new THREE.Mesh(assets.carTaillightGeo, assets.taillightMat));
    g.add(new THREE.Mesh(assets.carTrimGeo, assets.trimDarkMat));
    if (kind === 'taxi') {
      g.add(new THREE.Mesh(assets.taxiSignGeo, assets.taxiSignMat));
    }
  }

  return g;
}

export interface ArticulatedHumanRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bodyBob: THREE.Group;
}

export function createHumanRig(
  id: number,
  shirtColor: string,
  assets: SharedActorAssets
): ArticulatedHumanRig {
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
  shadow.scale.set(0.55, 1, 0.42);
  shadow.position.y = 0.08;
  group.add(shadow);

  const bodyBob = new THREE.Group();
  group.add(bodyBob);

  const shirtMat = getShirtMat(assets, shirtColor);
  const skinMat = assets.skinMats[id % assets.skinMats.length];

  bodyBob.add(new THREE.Mesh(assets.humanTorsoGeo, shirtMat));
  bodyBob.add(new THREE.Mesh(assets.humanHeadGeo, skinMat));
  bodyBob.add(new THREE.Mesh(assets.humanHairGeo, assets.hairMat));
  if (id % 2 === 0) {
    bodyBob.add(new THREE.Mesh(assets.humanBackpackGeo, assets.backpackMat));
  }

  const leftLeg = new THREE.Group();
  leftLeg.position.set(0, 0.96, 0.12);
  leftLeg.add(new THREE.Mesh(assets.humanLegGeo, assets.pantMat));
  leftLeg.add(new THREE.Mesh(assets.humanShoeGeo, assets.shoeMat));

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0, 0.96, -0.12);
  rightLeg.add(new THREE.Mesh(assets.humanLegGeo, assets.pantMat));
  rightLeg.add(new THREE.Mesh(assets.humanShoeGeo, assets.shoeMat));

  const leftArm = new THREE.Group();
  leftArm.position.set(0, 1.56, 0.28);
  leftArm.add(new THREE.Mesh(assets.humanArmGeo, shirtMat));

  const rightArm = new THREE.Group();
  rightArm.position.set(0, 1.56, -0.28);
  rightArm.add(new THREE.Mesh(assets.humanArmGeo, shirtMat));

  bodyBob.add(leftLeg, rightLeg, leftArm, rightArm);

  // Subtle natural height variation across pedestrians
  const s = 0.94 + ((id * 17) % 16) * 0.008;
  group.scale.setScalar(s);

  return { group, leftLeg, rightLeg, leftArm, rightArm, bodyBob };
}

export function applyActorLighting(assets: SharedActorAssets, preset: LightingPreset): void {
  if (preset === 'night') {
    assets.headlightMat.emissiveIntensity = 3.2;
    assets.taillightMat.emissiveIntensity = 2.6;
    assets.taxiSignMat.emissiveIntensity = 2.0;
    assets.busBannerMat.emissiveIntensity = 1.9;
    assets.shadowMat.opacity = 0.2;
  } else if (preset === 'golden') {
    assets.headlightMat.emissiveIntensity = 1.7;
    assets.taillightMat.emissiveIntensity = 1.3;
    assets.taxiSignMat.emissiveIntensity = 1.1;
    assets.busBannerMat.emissiveIntensity = 1.2;
    assets.shadowMat.opacity = 0.34;
  } else {
    assets.headlightMat.emissiveIntensity = 0.75;
    assets.taillightMat.emissiveIntensity = 0.6;
    assets.taxiSignMat.emissiveIntensity = 0.4;
    assets.busBannerMat.emissiveIntensity = 0.65;
    assets.shadowMat.opacity = 0.38;
  }
}

export function updateHumanWalkPose(rig: ArticulatedHumanRig, ped: MapPedestrian): void {
  const phase = ped.distM * 2.15 + ped.id * 1.1;
  const swing = Math.sin(phase) * 0.48;
  // Local +X is forward, +Z is left -> rotate around Z to swing legs/arms forward/backward!
  rig.leftLeg.rotation.z = swing;
  rig.rightLeg.rotation.z = -swing;
  rig.leftArm.rotation.z = -swing * 0.75;
  rig.rightArm.rotation.z = swing * 0.75;
  rig.bodyBob.position.y = Math.abs(Math.sin(phase)) * 0.06;
}

export function orientVehicleMesh(mesh: THREE.Group, v: MapVehicle): void {
  // bearingRad is angle in (East=+X, North=+Z) plane; rotation.y = -bearingRad maps +X -> (cos, 0, sin)
  mesh.rotation.y = -v.bearingRad;
}

export interface TrainCoachAssets {
  bodySilverMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  windowMat: THREE.MeshStandardMaterial;
  bogieMat: THREE.MeshStandardMaterial;
  bellowsMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  stripeMatCache: Map<string, THREE.MeshStandardMaterial>;
  dispose: () => void;
}

export function createTrainCoachAssets(): TrainCoachAssets {
  const bodySilverMat = new THREE.MeshStandardMaterial({
    color: '#edf2f7',
    roughness: 0.34,
    metalness: 0.42,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.56,
    metalness: 0.25,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#0f2940',
    roughness: 0.14,
    metalness: 0.38,
  });
  const bogieMat = new THREE.MeshStandardMaterial({
    color: '#1f2937',
    roughness: 0.85,
    metalness: 0.32,
  });
  const bellowsMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.9,
    metalness: 0.08,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#fef9c3'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: new THREE.Color('#ef4444'),
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const stripeMatCache = new Map<string, THREE.MeshStandardMaterial>();
  return {
    bodySilverMat,
    roofMat,
    windowMat,
    bogieMat,
    bellowsMat,
    headlightMat,
    taillightMat,
    stripeMatCache,
    dispose: () => {
      [bodySilverMat, roofMat, windowMat, bogieMat, bellowsMat, headlightMat, taillightMat].forEach((m) =>
        m.dispose()
      );
      stripeMatCache.forEach((m) => m.dispose());
    },
  };
}

function getStripeMat(assets: TrainCoachAssets, color: string): THREE.MeshStandardMaterial {
  let m = assets.stripeMatCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.35,
      metalness: 0.22,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.18,
    });
    assets.stripeMatCache.set(color, m);
  }
  return m;
}

/**
 * Creates a multi-part 3D metro or railway passenger coach (+X forward, +Y up, +Z left).
 * Bottom of bogie wheels rests cleanly at Y = 0 so it sits flush on top of steel rails.
 */
export function createTrainCoachMesh(
  mode: 'metro' | 'rail' | 'tram',
  accentColor: string,
  isFront: boolean,
  isRear: boolean,
  lengthM: number,
  assets: TrainCoachAssets
): THREE.Group {
  const g = new THREE.Group();
  const isMetro = mode === 'metro';
  const bodyW = isMetro ? 2.95 : 3.2;
  const bodyH = isMetro ? 2.95 : 3.25;
  const baseY = 0.72;
  const stripeMat = getStripeMat(assets, accentColor);

  // Undercarriage & twin wheel bogies
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(lengthM - 0.3, 0.38, bodyW - 0.45),
    assets.bogieMat
  );
  frame.position.set(0, 0.56, 0);
  g.add(frame);

  for (const bx of [-lengthM * 0.32, lengthM * 0.32]) {
    const bogie = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.52, bodyW - 0.7),
      assets.bogieMat
    );
    bogie.position.set(bx, 0.32, 0);
    g.add(bogie);
  }

  // Main stainless/aluminum passenger saloon shell
  const shellLen = isFront || isRear ? lengthM - 0.65 : lengthM - 0.15;
  const shellShift = isFront ? -0.32 : isRear ? 0.32 : 0;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(shellLen, bodyH, bodyW),
    assets.bodySilverMat
  );
  body.position.set(shellShift, baseY + bodyH * 0.5, 0);
  g.add(body);

  // Authentic line-colored waist livery stripe (Purple / Yellow / Blue / Pink / Aqua / Rail Crimson)
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(shellLen + 0.04, 0.48, bodyW + 0.06),
    stripeMat
  );
  stripe.position.set(shellShift, baseY + 0.92, 0);
  g.add(stripe);

  // Continuous tinted passenger window band on both sides
  const winBand = new THREE.Mesh(
    new THREE.BoxGeometry(shellLen - 0.8, 0.98, bodyW + 0.08),
    assets.windowMat
  );
  winBand.position.set(shellShift, baseY + 1.88, 0);
  g.add(winBand);

  // Roof fairing + dual HVAC chiller pods
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(shellLen - 0.2, 0.24, bodyW - 0.28),
    assets.roofMat
  );
  roof.position.set(shellShift, baseY + bodyH + 0.1, 0);
  g.add(roof);

  for (const hx of [-lengthM * 0.22, lengthM * 0.22]) {
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.34, 1.55),
      assets.roofMat
    );
    hvac.position.set(hx, baseY + bodyH + 0.36, 0);
    g.add(hvac);
  }

  // Crisp line-colored roof livery band so trains read clearly from high aerial angles
  const roofStripe = new THREE.Mesh(
    new THREE.BoxGeometry(shellLen - 0.5, 0.14, 0.72),
    stripeMat
  );
  roofStripe.position.set(shellShift, baseY + bodyH + 0.25, 0);
  g.add(roofStripe);

  // Accordion rubber inter-car gangway bellows on trailing end
  if (!isRear) {
    const bellows = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, bodyH - 0.35, bodyW - 0.72),
      assets.bellowsMat
    );
    bellows.position.set(-lengthM * 0.5 - 0.45, baseY + bodyH * 0.5, 0);
    g.add(bellows);
  }

  // Sloped aerodynamic cab nose + twin glowing headlights (front)
  if (isFront) {
    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, bodyH * 0.84, bodyW - 0.16),
      assets.bodySilverMat
    );
    nose.rotation.z = -0.22;
    nose.position.set(lengthM * 0.5 - 0.35, baseY + bodyH * 0.43, 0);
    g.add(nose);

    const wind = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 1.25, bodyW - 0.42),
      assets.windowMat
    );
    wind.rotation.z = -0.22;
    wind.position.set(lengthM * 0.5 + 0.1, baseY + bodyH * 0.66, 0);
    g.add(wind);

    const noseStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.46, bodyW - 0.12),
      stripeMat
    );
    noseStripe.position.set(lengthM * 0.5 + 0.24, baseY + 0.88, 0);
    g.add(noseStripe);

    for (const sz of [-0.75, 0.75]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.44), assets.headlightMat);
      hl.position.set(lengthM * 0.5 + 0.32, baseY + 0.58, sz);
      g.add(hl);
    }
  }

  // Rear cab tailface + twin glowing red taillights (rear)
  if (isRear) {
    const rearCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, bodyH * 0.84, bodyW - 0.16),
      assets.bodySilverMat
    );
    rearCap.rotation.z = 0.2;
    rearCap.position.set(-lengthM * 0.5 + 0.32, baseY + bodyH * 0.43, 0);
    g.add(rearCap);

    for (const sz of [-0.75, 0.75]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.42), assets.taillightMat);
      tl.position.set(-lengthM * 0.5 - 0.14, baseY + 0.62, sz);
      g.add(tl);
    }
  }

  return g;
}

export function applyTrainLighting(assets: TrainCoachAssets, preset: LightingPreset): void {
  if (preset === 'night') {
    assets.headlightMat.emissiveIntensity = 4.2;
    assets.taillightMat.emissiveIntensity = 3.5;
  } else if (preset === 'golden') {
    assets.headlightMat.emissiveIntensity = 2.6;
    assets.taillightMat.emissiveIntensity = 2.2;
  } else {
    assets.headlightMat.emissiveIntensity = 1.6;
    assets.taillightMat.emissiveIntensity = 1.3;
  }
}

