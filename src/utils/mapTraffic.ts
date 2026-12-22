import type { OsmLineFeature } from '../types/osmPark';

export type VehicleKind = 'car' | 'taxi' | 'bus' | 'two_wheeler';

export interface RoadPath {
  coords: Array<[number, number]>; // [lng, lat]
  cumDistM: number[];
  totalM: number;
  kind?: string;
  name?: string;
}

export interface MapVehicle {
  id: number;
  roadIdx: number;
  distM: number;
  dir: 1 | -1;
  speedMps: number;
  isBus: boolean;
  kind: VehicleKind;
  color: string;
  lon: number;
  lat: number;
  bearingRad: number; // angle in east-north plane from +X (east)
}

export interface MapPedestrian {
  id: number;
  pathIdx: number;
  distM: number;
  dir: 1 | -1;
  speedMps: number;
  color: string;
  lon: number;
  lat: number;
  bearingRad: number; // angle in east-north plane from +X (east)
}

function seededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function segDistMeters(a: [number, number], b: [number, number], refLat: number): number {
  const mPerLat = 111132.92;
  const mPerLon = 111412.84 * Math.cos((refLat * Math.PI) / 180);
  return Math.hypot((b[0] - a[0]) * mPerLon, (b[1] - a[1]) * mPerLat);
}

/**
 * Converts OpenStreetMap road/walkway LineString features into pre-measured
 * navigable paths in meters for smooth constant-speed traffic movement.
 */
export function buildRoadPaths(
  features: OsmLineFeature[],
  refLat: number,
  minLengthM = 45
): RoadPath[] {
  const paths: RoadPath[] = [];
  for (const feat of features) {
    const raw = feat.geometry?.coordinates;
    if (!raw || raw.length < 2) continue;
    const coords: Array<[number, number]> = raw.map((c) => [c[0], c[1]]);
    const cumDistM: number[] = [0];
    let total = 0;
    for (let i = 1; i < coords.length; i++) {
      total += segDistMeters(coords[i - 1], coords[i], refLat);
      cumDistM.push(total);
    }
    if (total >= minLengthM) {
      paths.push({
        coords,
        cumDistM,
        totalM: total,
        kind: feat.properties.kind,
        name: feat.properties.name,
      });
    }
  }
  return paths;
}

/**
 * Samples exact interpolated [lon, lat] and heading angle along a RoadPath,
 * with optional lateral offset (left-hand traffic offset in India) in meters.
 */
export function samplePath(
  path: RoadPath,
  distM: number,
  dir: 1 | -1,
  refLat: number,
  lateralLeftM = 0
): { lon: number; lat: number; bearingRad: number } {
  const clamped = Math.max(0, Math.min(path.totalM, distM));
  const mPerLat = 111132.92;
  const mPerLon = 111412.84 * Math.cos((refLat * Math.PI) / 180);

  let idx = 0;
  while (idx < path.cumDistM.length - 2 && path.cumDistM[idx + 1] < clamped) {
    idx++;
  }
  const a = path.coords[idx];
  const b = path.coords[idx + 1];
  const segLen = Math.max(0.001, path.cumDistM[idx + 1] - path.cumDistM[idx]);
  const t = Math.max(0, Math.min(1, (clamped - path.cumDistM[idx]) / segLen));
  let lon = a[0] + (b[0] - a[0]) * t;
  let lat = a[1] + (b[1] - a[1]) * t;
  const dx = (b[0] - a[0]) * mPerLon * dir;
  const dy = (b[1] - a[1]) * mPerLat * dir;
  const bearingRad = Math.atan2(dy, dx);

  if (lateralLeftM !== 0) {
    // Left-hand normal in East/North plane is (-sin(theta), cos(theta))
    const leftX = -Math.sin(bearingRad) * lateralLeftM;
    const leftY = Math.cos(bearingRad) * lateralLeftM;
    lon += leftX / mPerLon;
    lat += leftY / mPerLat;
  }

  return { lon, lat, bearingRad };
}

const CAR_COLORS = ['#eef2f6', '#94a3b8', '#475569', '#1e293b', '#991b1b', '#1e40af', '#0f766e', '#d6d3d1'];
const TAXI_COLORS = ['#f59e0b', '#eab308'];
const BUS_COLORS = ['#0369a1', '#0f766e', '#1d4ed8', '#b91c1c'];
const BIKE_COLORS = ['#18181b', '#7f1d1d', '#0c4a6e', '#d4d4d8'];
const PERSON_COLORS = ['#f1f5f9', '#3b82f6', '#1e3a8a', '#334155', '#0f766e', '#9a3412', '#6d28d9', '#b45309'];

function laneOffsetFor(kind: VehicleKind): number {
  // India drives on the LEFT side of the road centerline
  if (kind === 'bus') return 1.85;
  if (kind === 'two_wheeler') return 2.85;
  return 1.75;
}

export function createInitialMapTraffic(
  roadPaths: RoadPath[],
  walkPaths: RoadPath[],
  refLat: number,
  vehicleCount = 52,
  pedestrianCount = 72,
  seed = 101
): { vehicles: MapVehicle[]; pedestrians: MapPedestrian[] } {
  const rng = seededRng(seed);
  const vehicles: MapVehicle[] = [];
  const pedestrians: MapPedestrian[] = [];

  if (roadPaths.length > 0) {
    for (let i = 0; i < vehicleCount; i++) {
      const roadIdx = i % roadPaths.length;
      const path = roadPaths[roadIdx];
      const distM = rng() * path.totalM;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;

      const roll = i % 10;
      const kind: VehicleKind =
        roll === 0 ? 'bus' : roll === 2 || roll === 6 ? 'taxi' : roll === 4 || roll === 8 ? 'two_wheeler' : 'car';
      const isBus = kind === 'bus';
      const speedMps =
        kind === 'bus'
          ? 5.8 + rng() * 1.4
          : kind === 'two_wheeler'
          ? 9.6 + rng() * 4.2
          : kind === 'taxi'
          ? 8.2 + rng() * 3.4
          : 8.6 + rng() * 3.8;
      const color =
        kind === 'bus'
          ? BUS_COLORS[i % BUS_COLORS.length]
          : kind === 'taxi'
          ? TAXI_COLORS[i % TAXI_COLORS.length]
          : kind === 'two_wheeler'
          ? BIKE_COLORS[i % BIKE_COLORS.length]
          : CAR_COLORS[i % CAR_COLORS.length];

      const pos = samplePath(path, distM, dir, refLat, laneOffsetFor(kind));
      vehicles.push({
        id: i,
        roadIdx,
        distM,
        dir,
        speedMps,
        isBus,
        kind,
        color,
        lon: pos.lon,
        lat: pos.lat,
        bearingRad: pos.bearingRad,
      });
    }
  }

  const walkSource = walkPaths.length > 0 ? walkPaths : roadPaths;
  if (walkSource.length > 0) {
    for (let i = 0; i < pedestrianCount; i++) {
      const pathIdx = i % walkSource.length;
      const path = walkSource[pathIdx];
      const distM = rng() * path.totalM;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const sideOffset = (i % 2 === 0 ? 1 : -1) * 0.65;
      const pos = samplePath(path, distM, dir, refLat, sideOffset);
      pedestrians.push({
        id: i,
        pathIdx,
        distM,
        dir,
        speedMps: 1.4 + rng() * 0.75,
        color: PERSON_COLORS[i % PERSON_COLORS.length],
        lon: pos.lon,
        lat: pos.lat,
        bearingRad: pos.bearingRad,
      });
    }
  }

  return { vehicles, pedestrians };
}

export function stepMapTraffic(
  vehicles: MapVehicle[],
  pedestrians: MapPedestrian[],
  roadPaths: RoadPath[],
  walkPaths: RoadPath[],
  refLat: number,
  dt: number,
  speedMultiplier = 1
): void {
  const stepDt = Math.max(0, Math.min(0.25, dt)) * speedMultiplier;
  if (roadPaths.length > 0) {
    for (const v of vehicles) {
      const path = roadPaths[v.roadIdx];
      v.distM += v.dir * v.speedMps * stepDt;
      if (v.distM >= path.totalM) {
        v.distM = path.totalM;
        v.dir = -1;
      } else if (v.distM <= 0) {
        v.distM = 0;
        v.dir = 1;
      }
      const pos = samplePath(path, v.distM, v.dir, refLat, laneOffsetFor(v.kind));
      v.lon = pos.lon;
      v.lat = pos.lat;
      v.bearingRad = pos.bearingRad;
    }
  }

  const walkSource = walkPaths.length > 0 ? walkPaths : roadPaths;
  if (walkSource.length > 0) {
    for (const p of pedestrians) {
      const path = walkSource[p.pathIdx];
      p.distM += p.dir * p.speedMps * stepDt;
      if (p.distM >= path.totalM) {
        p.distM = path.totalM;
        p.dir = -1;
      } else if (p.distM <= 0) {
        p.distM = 0;
        p.dir = 1;
      }
      const sideOffset = (p.id % 2 === 0 ? 1 : -1) * 0.65;
      const pos = samplePath(path, p.distM, p.dir, refLat, sideOffset);
      p.lon = pos.lon;
      p.lat = pos.lat;
      p.bearingRad = pos.bearingRad;
    }
  }
}

/**
 * Generates rotated 3D rectangular footprint polygon for a simulated vehicle
 * (car, taxi, shuttle bus, or two-wheeler) on the real satellite road surface.
 */
export function buildVehiclePolygon(v: MapVehicle, refLat: number): number[][] {
  const dims =
    v.kind === 'bus'
      ? { hl: 5.4, hw: 1.45 }
      : v.kind === 'two_wheeler'
      ? { hl: 1.25, hw: 0.55 }
      : { hl: 2.35, hw: 1.1 };
  const cos = Math.cos(v.bearingRad);
  const sin = Math.sin(v.bearingRad);
  const mPerLat = 111132.92;
  const mPerLon = 111412.84 * Math.cos((refLat * Math.PI) / 180);

  const corners: Array<[number, number]> = [
    [-dims.hl, -dims.hw],
    [dims.hl, -dims.hw],
    [dims.hl, dims.hw],
    [-dims.hl, dims.hw],
    [-dims.hl, -dims.hw],
  ];
  return corners.map(([lx, ly]) => {
    const eastM = lx * cos - ly * sin;
    const northM = lx * sin + ly * cos;
    return [v.lon + eastM / mPerLon, v.lat + northM / mPerLat];
  });
}

export function getVehicleHeight(kind: VehicleKind): number {
  if (kind === 'bus') return 3.3;
  if (kind === 'two_wheeler') return 1.45;
  if (kind === 'taxi') return 1.85;
  return 1.65;
}

/**
 * Generates a small hexagon footprint (~1.05m radius) for an extruded walking pedestrian.
 */
export function buildPersonPolygon(p: MapPedestrian, refLat: number): number[][] {
  const r = 1.05;
  const mPerLat = 111132.92;
  const mPerLon = 111412.84 * Math.cos((refLat * Math.PI) / 180);
  const pts: number[][] = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i * Math.PI) / 3;
    pts.push([p.lon + (Math.cos(a) * r) / mPerLon, p.lat + (Math.sin(a) * r) / mPerLat]);
  }
  return pts;
}
