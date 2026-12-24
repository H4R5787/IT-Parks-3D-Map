import type { OsmBuildingFeature, OsmParkDataset } from '../types/osmPark';

export type JourneyAct = 'exit' | 'travel' | 'enter';

export interface JourneyEndpoints {
  fromCompany: string;
  fromParkId: string;
  fromParkName: string;
  fromCity: string;
  fromLngLat: [number, number];
  toCompany: string;
  toParkId: string;
  toParkName: string;
  toCity: string;
  toLngLat: [number, number];
  fromFixedLpa?: number;
  toFixedLpa?: number;
  hikePct?: number;
  label?: string;
}

export interface BuildingWalkSegment {
  buildingName: string;
  buildingId: string | null;
  roofAnchorLngLat: [number, number];
  insideDoorLngLat: [number, number];
  doorLngLat: [number, number];
  gateLngLat: [number, number];
  bearingDeg: number;
  buildingHeightM: number;
}

export interface JourneyMetrics {
  distanceKm: number;
  isInterCity: boolean;
  isSamePark: boolean;
  mode: 'walk' | 'drive' | 'flight';
  arcCoords: Array<[number, number]>;
  travelLabel: string;
}

export interface JourneyFrame {
  act: JourneyAct;
  actProgress: number; // 0..1 inside active act
  position: [number, number];
  headingDeg: number;
  speech: string;
  avatarMode: 'walk-out' | 'drive' | 'fly' | 'walk-in';
  avatarScale: number; // 0.25..1 (emerge out of door / step inside door)
  avatarOpacity: number; // 0.2..1
  doorState: 'closed' | 'exit-open' | 'enter-open' | 'inside';
}

const EARTH_RADIUS_KM = 6371;

export function haversineDistanceKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h))) * 10) / 10;
}

export function computeBearingDeg(from: [number, number], to: [number, number]): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const y = Math.sin(toRad(to[0] - from[0])) * Math.cos(toRad(to[1]));
  const x =
    Math.cos(toRad(from[1])) * Math.sin(toRad(to[1])) -
    Math.sin(toRad(from[1])) * Math.cos(toRad(to[1])) * Math.cos(toRad(to[0] - from[0]));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Generate a smooth quadratic Bezier arc between two [lng, lat] points.
 * Longer distances (inter-city flights) arch higher; city drives stay gently curved.
 */
export function buildCurvedArc(
  start: [number, number],
  end: [number, number],
  segments = 64,
  curvature = 0.16
): Array<[number, number]> {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return [start, end];

  const nx = -dy / dist;
  const ny = dx / dist;
  const sign = dy < 0 ? 1 : -1;
  const midLng = (start[0] + end[0]) / 2 + nx * dist * curvature * sign;
  const midLat = (start[1] + end[1]) / 2 + Math.abs(ny * dist * curvature) + dist * curvature * 0.18;

  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    const lng = u * u * start[0] + 2 * u * t * midLng + t * t * end[0];
    const lat = u * u * start[1] + 2 * u * t * midLat + t * t * end[1];
    pts.push([lng, lat]);
  }
  return pts;
}

export function computeJourneyMetrics(endpoints: JourneyEndpoints): JourneyMetrics {
  const distanceKm = haversineDistanceKm(endpoints.fromLngLat, endpoints.toLngLat);
  const isSamePark = endpoints.fromParkId === endpoints.toParkId;
  const isInterCity =
    !isSamePark && endpoints.fromCity.toLowerCase() !== endpoints.toCity.toLowerCase();

  let mode: JourneyMetrics['mode'] = 'drive';
  if (isSamePark || distanceKm < 2.2) {
    mode = 'walk';
  } else if (isInterCity && distanceKm >= 85) {
    mode = 'flight';
  } else {
    mode = 'drive';
  }

  const curvature = mode === 'flight' ? 0.18 : mode === 'drive' ? 0.12 : 0.04;
  const arcCoords = buildCurvedArc(endpoints.fromLngLat, endpoints.toLngLat, 72, curvature);

  let travelLabel = `${Math.max(1, Math.round(distanceKm))} km across ${endpoints.toCity}`;
  if (mode === 'walk') {
    travelLabel = `Walking inside ${endpoints.toParkName}`;
  } else if (mode === 'flight') {
    travelLabel = `${Math.round(distanceKm).toLocaleString('en-IN')} km flight · ${endpoints.fromCity} → ${endpoints.toCity}`;
  } else if (isInterCity) {
    travelLabel = `${Math.round(distanceKm).toLocaleString('en-IN')} km drive · ${endpoints.fromCity} → ${endpoints.toCity}`;
  }

  return { distanceKm, isInterCity, isSamePark, mode, arcCoords, travelLabel };
}

function getPolygonBoundsAndCentroid(feature: OsmBuildingFeature): {
  center: [number, number];
  minLng: number;
  maxLng: number;
  minLat: number;
  maxLat: number;
  southEdgeMidLng: number;
} {
  const ring = feature.geometry.coordinates[0] ?? [];
  if (ring.length === 0) {
    const c: [number, number] = [feature.properties.cx, feature.properties.cy];
    return {
      center: c,
      minLng: c[0] - 0.0002,
      maxLng: c[0] + 0.0002,
      minLat: c[1] - 0.0002,
      maxLat: c[1] + 0.0002,
      southEdgeMidLng: c[0],
    };
  }
  let sumLng = 0;
  let sumLat = 0;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const pt of ring) {
    sumLng += pt[0];
    sumLat += pt[1];
    if (pt[0] < minLng) minLng = pt[0];
    if (pt[0] > maxLng) maxLng = pt[0];
    if (pt[1] < minLat) minLat = pt[1];
    if (pt[1] > maxLat) maxLat = pt[1];
  }
  // Average lng of points near the southernmost front face so the door sits centered on the visible front wall
  const southThreshold = minLat + (maxLat - minLat) * 0.25;
  const frontPts = ring.filter((pt) => pt[1] <= southThreshold);
  const southEdgeMidLng =
    frontPts.length > 0
      ? frontPts.reduce((acc, p) => acc + p[0], 0) / frontPts.length
      : sumLng / ring.length;

  return {
    center: [sumLng / ring.length, sumLat / ring.length],
    minLng,
    maxLng,
    minLat,
    maxLat,
    southEdgeMidLng,
  };
}

/**
 * Pick a real OSM building inside the IT park for a company and place:
 *  - roofAnchorLngLat: center/top of the building for the pin badge (clear of the boy!)
 *  - insideDoorLngLat: threshold on the front south edge of the building wall
 *  - doorLngLat: cleanly OUTSIDE the building footprint (~14m in front of facade)
 *  - gateLngLat: well out along the open street/walkway (~110m south-east/south-west)
 */
export function resolveBuildingWalkSegment(
  dataset: OsmParkDataset | null,
  fallbackLngLat: [number, number],
  companyName: string,
  parkName: string,
  direction: 'exit' | 'enter'
): BuildingWalkSegment {
  const target = companyName.toLowerCase().trim();
  const shortKey = target.split(/\s+/)[0];

  let picked: OsmBuildingFeature | null = null;
  if (dataset && dataset.buildings.features.length > 0) {
    const features = dataset.buildings.features;
    picked =
      features.find(
        (f) =>
          f.properties.tenants.some((t) => t.toLowerCase().includes(target)) ||
          f.properties.name.toLowerCase().includes(target)
      ) ??
      features.find(
        (f) =>
          shortKey.length >= 3 &&
          (f.properties.tenants.some((t) => t.toLowerCase().includes(shortKey)) ||
            f.properties.name.toLowerCase().includes(shortKey))
      ) ??
      features
        .filter((f) => f.properties.isCore)
        .sort((a, b) => b.properties.height - a.properties.height)[0] ??
      features[0];
  }

  const bounds = picked
    ? getPolygonBoundsAndCentroid(picked)
    : {
        center: fallbackLngLat,
        minLng: fallbackLngLat[0] - 0.00025,
        maxLng: fallbackLngLat[0] + 0.00025,
        minLat: fallbackLngLat[1] - 0.00025,
        maxLat: fallbackLngLat[1] + 0.00025,
        southEdgeMidLng: fallbackLngLat[0],
      };

  const cosLat = Math.max(0.3, Math.cos((bounds.center[1] * Math.PI) / 180));
  const latPadOutside = 0.00014; // ~15m strictly OUTSIDE southern front facade
  const insideDoorLngLat: [number, number] = [bounds.southEdgeMidLng, bounds.minLat + 0.00002];
  const doorLngLat: [number, number] = [bounds.southEdgeMidLng, bounds.minLat - latPadOutside];
  // Clear open street point south of the building (~105m away) so camera clearly shows the full walk!
  const gateLngLat: [number, number] = [
    bounds.southEdgeMidLng + (direction === 'exit' ? 0.00055 : -0.00055) / cosLat,
    bounds.minLat - 0.00098,
  ];

  // Put roof anchor on the northern back half so pin never collides with boy on the south walkway
  const roofAnchorLngLat: [number, number] = [
    bounds.center[0],
    bounds.center[1] + (bounds.maxLat - bounds.minLat) * 0.25,
  ];

  return {
    buildingName: picked?.properties.name || `${parkName} Tower`,
    buildingId: picked?.properties.id ?? null,
    roofAnchorLngLat,
    insideDoorLngLat,
    doorLngLat,
    gateLngLat,
    bearingDeg:
      direction === 'exit'
        ? computeBearingDeg(doorLngLat, gateLngLat)
        : computeBearingDeg(gateLngLat, doorLngLat),
    buildingHeightM: picked?.properties.height ?? 32,
  };
}

function lerpLngLat(a: [number, number], b: [number, number], t: number): [number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function samplePolyline(
  coords: Array<[number, number]>,
  t: number
): { position: [number, number]; headingDeg: number } {
  if (coords.length === 0) return { position: [77.7366, 12.9854], headingDeg: 0 };
  if (coords.length === 1) return { position: coords[0], headingDeg: 0 };
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (coords.length - 1);
  const idx = Math.min(coords.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const a = coords[idx];
  const b = coords[idx + 1];
  return {
    position: lerpLngLat(a, b, localT),
    headingDeg: computeBearingDeg(a, b),
  };
}

/**
 * Evaluate the animated boy's exact position, act, doorway emerge/enter scale, and speech bubble
 * for normalized timeline progress p ∈ [0, 1].
 *   Act 1 (exit):   0.00 .. 0.32  (emerges from door -> walks straight out past facade to gate)
 *   Act 2 (travel): 0.32 .. 0.68  (drives across city or flies across India)
 *   Act 3 (enter):  0.68 .. 1.00  (walks from gate -> straight up to doorway -> steps INSIDE!)
 */
export function evaluateJourneyFrame(
  progress: number,
  endpoints: JourneyEndpoints,
  metrics: JourneyMetrics,
  exitWalk: BuildingWalkSegment,
  enterWalk: BuildingWalkSegment
): JourneyFrame {
  const p = Math.max(0, Math.min(1, progress));

  if (p < 0.32) {
    const rawT = p / 0.32;
    // Sub-phase 1A (0..0.28): step out of doorway threshold while scaling up cleanly
    if (rawT < 0.28) {
      const sub = easeInOutCubic(rawT / 0.28);
      return {
        act: 'exit',
        actProgress: rawT,
        position: lerpLngLat(exitWalk.insideDoorLngLat, exitWalk.doorLngLat, sub),
        headingDeg: exitWalk.bearingDeg,
        speech: `Stepping out of ${endpoints.fromCompany}...`,
        avatarMode: 'walk-out',
        avatarScale: 0.35 + sub * 0.65,
        avatarOpacity: 0.35 + sub * 0.65,
        doorState: 'exit-open',
      };
    }
    // Sub-phase 1B (0.28..1): walk briskly down open footpath toward campus gate
    const walkT = easeInOutCubic((rawT - 0.28) / 0.72);
    return {
      act: 'exit',
      actProgress: rawT,
      position: lerpLngLat(exitWalk.doorLngLat, exitWalk.gateLngLat, walkT),
      headingDeg: exitWalk.bearingDeg,
      speech:
        walkT < 0.55
          ? `Leaving ${exitWalk.buildingName} (${endpoints.fromCompany})`
          : `Goodbye ${endpoints.fromCity}! Off to ${endpoints.toCompany}`,
      avatarMode: 'walk-out',
      avatarScale: 1,
      avatarOpacity: 1,
      doorState: walkT < 0.35 ? 'exit-open' : 'closed',
    };
  }

  if (p < 0.68) {
    const rawT = (p - 0.32) / 0.36;
    const t = easeInOutCubic(rawT);
    const sample = samplePolyline(metrics.arcCoords, t);
    const avatarMode =
      metrics.mode === 'flight' ? 'fly' : metrics.mode === 'walk' ? 'walk-out' : 'drive';
    return {
      act: 'travel',
      actProgress: rawT,
      position: sample.position,
      headingDeg: sample.headingDeg,
      speech:
        metrics.mode === 'flight'
          ? `Flying to ${endpoints.toCity} for ${endpoints.toCompany}`
          : metrics.mode === 'walk'
          ? `Walking to ${enterWalk.buildingName}`
          : `Commuting to ${endpoints.toParkName}`,
      avatarMode,
      avatarScale: 1,
      avatarOpacity: 1,
      doorState: 'closed',
    };
  }

  const rawT = (p - 0.68) / 0.32;
  const hikeSuffix =
    typeof endpoints.hikePct === 'number' && endpoints.hikePct > 0
      ? ` (+${endpoints.hikePct.toFixed(1)}%)`
      : '';

  // Sub-phase 3A (0..0.68): walk visibly from campus gate straight up to the glowing front doorway
  if (rawT < 0.68) {
    const walkT = easeInOutCubic(rawT / 0.68);
    return {
      act: 'enter',
      actProgress: rawT,
      position: lerpLngLat(enterWalk.gateLngLat, enterWalk.doorLngLat, walkT),
      headingDeg: enterWalk.bearingDeg,
      speech:
        walkT < 0.55
          ? `Walking into ${endpoints.toParkName}`
          : `Entering ${enterWalk.buildingName}...`,
      avatarMode: 'walk-in',
      avatarScale: 1,
      avatarOpacity: 1,
      doorState: walkT > 0.55 ? 'enter-open' : 'closed',
    };
  }

  // Sub-phase 3B (0.68..1): step RIGHT INSIDE the building doorway (scales down into glowing portal!)
  const enterSub = easeInOutCubic((rawT - 0.68) / 0.32);
  const insideDone = rawT > 0.9;
  return {
    act: 'enter',
    actProgress: rawT,
    position: lerpLngLat(enterWalk.doorLngLat, enterWalk.insideDoorLngLat, enterSub),
    headingDeg: enterWalk.bearingDeg,
    speech: insideDone
      ? `Inside ${endpoints.toCompany}! Day 1${hikeSuffix}`
      : `Stepping into ${endpoints.toCompany}${hikeSuffix}`,
    avatarMode: 'walk-in',
    avatarScale: Math.max(0.32, 1 - enterSub * 0.68),
    avatarOpacity: Math.max(0.28, 1 - enterSub * 0.72),
    doorState: insideDone ? 'inside' : 'enter-open',
  };
}
