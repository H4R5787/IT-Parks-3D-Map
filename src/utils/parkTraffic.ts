import type { ITPark, ParkBuilding } from '../data/itParks';

export interface SimVehicle {
  id: number;
  x: number;
  z: number;
  heading: number; // radians, 0 = +X, PI/2 = +Z
  speed: number;
  color: string;
  isBus: boolean;
  state: 'driving' | 'entering' | 'parked' | 'exiting';
  stateTimer: number;
  routePoints: Array<{ x: number; z: number }>;
  segmentIndex: number;
  targetBuildingId: string;
  laneOffset: number;
}

export interface SimPedestrian {
  id: number;
  x: number;
  z: number;
  heading: number;
  speed: number;
  shirtColor: string;
  state: 'walking' | 'inside';
  stateTimer: number;
  phase: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  targetBuildingId: string;
}

function seededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const CAR_COLORS = ['#e2e8f0', '#334155', '#b91c1c', '#1d4ed8', '#0f766e', '#d97706', '#64748b', '#f8fafc'];
const BUS_COLORS = ['#0369a1', '#0f766e', '#f59e0b'];
const SHIRT_COLORS = ['#ef4444', '#2563eb', '#0d9488', '#f59e0b', '#7c3aed', '#0f172a', '#e11d48', '#15803d', '#ffffff'];

/**
 * Generates initial animated cars and corporate shuttle buses driving along the
 * park boulevard grid and looping into building drop-off driveways.
 */
export function createInitialVehicles(park: ITPark, seed = 42): SimVehicle[] {
  const rng = seededRng(seed);
  const vehicles: SimVehicle[] = [];
  const hRoad = park.roads.find((r) => r.id.includes('south-main') || r.axisCoord === 28) ?? park.roads[0];
  const nRoad = park.roads.find((r) => r.id.includes('north-main') || r.axisCoord === -28) ?? park.roads[1];
  const wRoad = park.roads.find((r) => r.orientation === 'vertical' && r.axisCoord < 0 && r.axisCoord > -45) ?? park.roads[3];
  const eRoad = park.roads.find((r) => r.orientation === 'vertical' && r.axisCoord > 0 && r.axisCoord < 45) ?? park.roads[4];

  const outerZ = park.roads.find((r) => r.orientation === 'horizontal' && r.axisCoord > 45)?.axisCoord ?? hRoad.axisCoord + 30;

  const baseLoop = (clockwise: boolean, lane: number) => {
    const pts = clockwise
      ? [
          { x: wRoad.axisCoord - lane, z: outerZ - lane },
          { x: eRoad.axisCoord + lane, z: outerZ - lane },
          { x: eRoad.axisCoord + lane, z: hRoad.axisCoord + lane },
          { x: eRoad.axisCoord + lane, z: nRoad.axisCoord + lane },
          { x: wRoad.axisCoord - lane, z: nRoad.axisCoord - lane },
          { x: wRoad.axisCoord - lane, z: hRoad.axisCoord - lane },
        ]
      : [
          { x: -72, z: outerZ + lane },
          { x: 72, z: outerZ + lane },
          { x: 72, z: hRoad.axisCoord - lane },
          { x: -72, z: hRoad.axisCoord - lane },
        ];
    return pts;
  };

  for (let i = 0; i < park.vehicleCount; i++) {
    const isBus = i % 7 === 0;
    const clockwise = i % 2 === 0;
    const laneOffset = 1.9;
    const route = baseLoop(clockwise, laneOffset);
    const seg = Math.floor(rng() * route.length);
    const nextSeg = (seg + 1) % route.length;
    const t = rng();
    const a = route[seg];
    const b = route[nextSeg];
    const targetBld = park.buildings[Math.floor(rng() * park.buildings.length)];

    vehicles.push({
      id: i,
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      heading: Math.atan2(b.z - a.z, b.x - a.x),
      speed: isBus ? 7.5 + rng() * 2.0 : 10.5 + rng() * 4.2,
      color: isBus ? BUS_COLORS[i % BUS_COLORS.length] : CAR_COLORS[i % CAR_COLORS.length],
      isBus,
      state: 'driving',
      stateTimer: 4 + rng() * 10,
      routePoints: route,
      segmentIndex: nextSeg,
      targetBuildingId: targetBld.id,
      laneOffset,
    });
  }

  return vehicles;
}

/**
 * Generates initial walking commuters strolling on sidewalks, crossing central
 * park plazas, entering building lobbies, and emerging back outside.
 */
export function createInitialPedestrians(park: ITPark, seed = 99): SimPedestrian[] {
  const rng = seededRng(seed);
  const people: SimPedestrian[] = [];

  for (let i = 0; i < park.pedestrianCount; i++) {
    const fromBld = park.buildings[i % park.buildings.length];
    const toBld = park.buildings[(i + 1 + Math.floor(rng() * (park.buildings.length - 1))) % park.buildings.length];
    const goToPark = rng() > 0.55;
    const tx = goToPark ? park.centralPark.x + (rng() - 0.5) * (park.centralPark.width * 0.72) : toBld.entranceX;
    const tz = goToPark ? park.centralPark.z + (rng() - 0.5) * (park.centralPark.depth * 0.72) : toBld.entranceZ;
    const t = rng();
    const x = fromBld.entranceX + (tx - fromBld.entranceX) * t;
    const z = fromBld.entranceZ + (tz - fromBld.entranceZ) * t;

    people.push({
      id: i,
      x,
      z,
      heading: Math.atan2(tz - fromBld.entranceZ, tx - fromBld.entranceX),
      speed: 2.3 + rng() * 1.4,
      shirtColor: SHIRT_COLORS[i % SHIRT_COLORS.length],
      state: 'walking',
      stateTimer: 0,
      phase: rng() * Math.PI * 2,
      startX: fromBld.entranceX,
      startZ: fromBld.entranceZ,
      targetX: tx,
      targetZ: tz,
      targetBuildingId: toBld.id,
    });
  }

  return people;
}

/**
 * Advance a single vehicle by dt seconds along roads and into/out of building
 * drop-off driveways. Mutates in place for zero-GC 60fps animation.
 */
export function stepVehicle(
  v: SimVehicle,
  dt: number,
  buildings: ParkBuilding[],
  speedMultiplier = 1
): void {
  const stepDist = v.speed * dt * speedMultiplier;
  if (stepDist <= 0) return;

  if (v.state === 'parked') {
    v.stateTimer -= dt * speedMultiplier;
    if (v.stateTimer <= 0) {
      v.state = 'exiting';
    }
    return;
  }

  if (v.state === 'driving') {
    v.stateTimer -= dt * speedMultiplier;
    const target = v.routePoints[v.segmentIndex];
    const dx = target.x - v.x;
    const dz = target.z - v.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= stepDist || dist < 0.25) {
      v.x = target.x;
      v.z = target.z;
      v.segmentIndex = (v.segmentIndex + 1) % v.routePoints.length;
    } else {
      v.x += (dx / dist) * stepDist;
      v.z += (dz / dist) * stepDist;
      v.heading = Math.atan2(dz, dx);
    }

    // Periodically pull into a nearby building driveway
    if (v.stateTimer <= 0 && buildings.length > 0) {
      const bld = buildings.find((b) => b.id === v.targetBuildingId) ?? buildings[0];
      const bDist = Math.hypot(bld.drivewayX - v.x, bld.drivewayZ - v.z);
      if (bDist < 26) {
        v.state = 'entering';
      } else {
        v.stateTimer = 2.0;
      }
    }
    return;
  }

  const bld = buildings.find((b) => b.id === v.targetBuildingId) ?? buildings[0];
  if (!bld) {
    v.state = 'driving';
    return;
  }

  if (v.state === 'entering') {
    const dx = bld.entranceX - v.x;
    const dz = bld.entranceZ - v.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= stepDist || dist < 0.5) {
      v.x = bld.entranceX;
      v.z = bld.entranceZ;
      v.state = 'parked';
      v.stateTimer = 1.6;
    } else {
      v.x += (dx / dist) * stepDist * 0.72;
      v.z += (dz / dist) * stepDist * 0.72;
      v.heading = Math.atan2(dz, dx);
    }
    return;
  }

  if (v.state === 'exiting') {
    const dx = bld.drivewayX - v.x;
    const dz = bld.drivewayZ - v.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= stepDist || dist < 0.5) {
      v.x = bld.drivewayX;
      v.z = bld.drivewayZ;
      v.state = 'driving';
      v.stateTimer = 7 + ((v.id * 3) % 7);
      const nextIdx = (buildings.indexOf(bld) + 2) % buildings.length;
      v.targetBuildingId = buildings[nextIdx].id;
    } else {
      v.x += (dx / dist) * stepDist * 0.75;
      v.z += (dz / dist) * stepDist * 0.75;
      v.heading = Math.atan2(dz, dx);
    }
  }
}

/**
 * Advance a single pedestrian by dt seconds. Commuters walk between park plaza
 * and building entrances, briefly disappearing inside buildings before walking
 * back out. Mutates in place for zero-GC animation.
 */
export function stepPedestrian(
  p: SimPedestrian,
  dt: number,
  buildings: ParkBuilding[],
  centralPark: ITPark['centralPark'],
  speedMultiplier = 1
): void {
  const stepDist = p.speed * dt * speedMultiplier;
  if (stepDist <= 0) return;

  if (p.state === 'inside') {
    p.stateTimer -= dt * speedMultiplier;
    if (p.stateTimer <= 0) {
      p.state = 'walking';
      const nextBld = buildings[(buildings.findIndex((b) => b.id === p.targetBuildingId) + 3 + (p.id % 2)) % buildings.length];
      const goPark = p.id % 3 === 0 && Math.abs(p.x) > centralPark.width * 0.5;
      p.startX = p.x;
      p.startZ = p.z;
      p.targetX = goPark ? centralPark.x + ((p.id % 5) - 2) * 5.2 : nextBld.entranceX;
      p.targetZ = goPark ? centralPark.z + ((p.id % 3) - 1) * 4.6 : nextBld.entranceZ;
      p.targetBuildingId = nextBld.id;
    }
    return;
  }

  const dx = p.targetX - p.x;
  const dz = p.targetZ - p.z;
  const dist = Math.hypot(dx, dz);
  p.phase += dt * speedMultiplier * 8.5;

  if (dist <= stepDist || dist < 0.35) {
    p.x = p.targetX;
    p.z = p.targetZ;
    p.state = 'inside';
    p.stateTimer = 1.4 + (p.id % 4) * 0.6;
  } else {
    p.x += (dx / dist) * stepDist;
    p.z += (dz / dist) * stepDist;
    p.heading = Math.atan2(dz, dx);
  }
}

export function summarizeParkStats(park: ITPark): {
  buildingCount: number;
  companies: string[];
  totalFloors: number;
  roadCount: number;
  vehicles: number;
  pedestrians: number;
} {
  const companies = Array.from(
    new Set(park.buildings.map((b) => b.company).filter((c) => c !== 'Retail Hub' && c !== 'Commons' && c !== 'Transit'))
  );
  const totalFloors = park.buildings.reduce((sum, b) => sum + b.floors, 0);
  return {
    buildingCount: park.buildings.length,
    companies,
    totalFloors,
    roadCount: park.roads.length,
    vehicles: park.vehicleCount,
    pedestrians: park.pedestrianCount,
  };
}
