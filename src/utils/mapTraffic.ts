import type { OsmLineFeature } from '../types/osmPark';

export interface RoadPath {
  coords: Array<[number, number]>; // [lng, lat]
  cumDistM: number[];
  totalM: number;
}

export interface MapVehicle {
  id: number;
  roadIdx: number;
  distM: number;
  dir: 1 | -1;
  speedMps: number;
  isBus: boolean;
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
      paths.push({ coords, cumDistM, totalM: total });
    }
  }
  return paths;
}

/**
 * Samples exact interpolated [lon, lat] and heading angle along a RoadPath.
 */
export function samplePath(
  path: RoadPath,
  distM: number,
  dir: 1 | -1,
  refLat: number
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
  const lon = a[0] + (b[0] - a[0]) * t;
  const lat = a[1] + (b[1] - a[1]) * t;
  const dx = (b[0] - a[0]) * mPerLon * dir;
  const dy = (b[1] - a[1]) * mPerLat * dir;
  return { lon, lat, bearingRad: Math.atan2(dy, dx) };
}

const CAR_COLORS = ['#f1f5f9', '#334155', '#dc2626', '#2563eb', '#0f766e', '#e11d48', '#d97706'];
const BUS_COLORS = ['#0284c7', '#0f766e', '#f59e0b'];
const PERSON_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#0f172a', '#ec4899'];

export function createInitialMapTraffic(
  roadPaths: RoadPath[],
  walkPaths: RoadPath[],
  refLat: number,
  vehicleCount = 42,
  pedestrianCount = 64,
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
      const isBus = i % 7 === 0;
      const pos = samplePath(path, distM, dir, refLat);
      vehicles.push({
        id: i,
        roadIdx,
        distM,
        dir,
        speedMps: isBus ? 6.2 + rng() * 1.6 : 9.0 + rng() * 4.5,
        isBus,
        color: isBus ? BUS_COLORS[i % BUS_COLORS.length] : CAR_COLORS[i % CAR_COLORS.length],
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
      const pos = samplePath(path, distM, dir, refLat);
      pedestrians.push({
        id: i,
        pathIdx,
        distM,
        dir,
        speedMps: 1.5 + rng() * 0.7,
        color: PERSON_COLORS[i % PERSON_COLORS.length],
        lon: pos.lon,
        lat: pos.lat,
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
      const pos = samplePath(path, v.distM, v.dir, refLat);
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
      const pos = samplePath(path, p.distM, p.dir, refLat);
      p.lon = pos.lon;
      p.lat = pos.lat;
    }
  }
}

/**
 * Generates rotated 3D rectangular footprint polygon for a vehicle in real lng/lat meters
 * so MapLibre extrudes cars and buses directly onto the real satellite road surface.
 */
export function buildVehiclePolygon(v: MapVehicle, refLat: number): number[][] {
  const halfLen = v.isBus ? 5.2 : 2.5;
  const halfWid = v.isBus ? 1.5 : 1.15;
  const cos = Math.cos(v.bearingRad);
  const sin = Math.sin(v.bearingRad);
  const mPerLat = 111132.92;
  const mPerLon = 111412.84 * Math.cos((refLat * Math.PI) / 180);

  const corners: Array<[number, number]> = [
    [-halfLen, -halfWid],
    [halfLen, -halfWid],
    [halfLen, halfWid],
    [-halfLen, halfWid],
    [-halfLen, -halfWid],
  ];
  return corners.map(([lx, ly]) => {
    const eastM = lx * cos - ly * sin;
    const northM = lx * sin + ly * cos;
    return [v.lon + eastM / mPerLon, v.lat + northM / mPerLat];
  });
}

/**
 * Generates a small hexagon footprint (~1.1m radius) for an extruded walking person.
 */
export function buildPersonPolygon(p: MapPedestrian, refLat: number): number[][] {
  const r = 1.25;
  const mPerLat = 111132.92;
  const mPerLon = 111412.84 * Math.cos((refLat * Math.PI) / 180);
  const pts: number[][] = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i * Math.PI) / 3;
    pts.push([p.lon + (Math.cos(a) * r) / mPerLon, p.lat + (Math.sin(a) * r) / mPerLat]);
  }
  return pts;
}
