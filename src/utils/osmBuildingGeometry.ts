import type { OsmBuildingFeature } from '../types/osmPark';

export interface Vec2 {
  x: number; // East meters relative to reference origin
  z: number; // North meters relative to reference origin
}

export interface EdgeSegment {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  len: number;
  nx: number; // Outward unit normal X (East)
  nz: number; // Outward unit normal Z (North)
  angle: number; // Heading angle in XZ plane
}

export interface CoreBlock {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface DeskPlacement {
  x: number;
  z: number;
  rotY: number;
  clusterId: number;
}

export interface MeetingRoomPlacement {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface RoofUnitPlacement {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  kind: 'hvac' | 'solar' | 'skylight' | 'cooling_tower' | 'penthouse';
  rotY: number;
}

export interface CanopyPlacement {
  x: number;
  z: number;
  width: number;
  depth: number;
  nx: number;
  nz: number;
  rotY: number;
}

export interface BuildingInteriorLayout {
  ring: Vec2[];
  areaSqM: number;
  widthM: number;
  depthM: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  levels: number;
  totalHeight: number;
  lobbyHeight: number;
  floorHeight: number;
  edges: EdgeSegment[];
  core: CoreBlock;
  columns: Vec2[];
  desks: DeskPlacement[];
  meetingRooms: MeetingRoomPlacement[];
  reception: CanopyPlacement | null;
  roofUnits: RoofUnitPlacement[];
  canopy: CanopyPlacement | null;
}

function seededRng(seed: number): () => number {
  let s = Math.abs(Math.floor(seed)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Converts a [lon, lat] pair into local East (x) / North (z) meters relative to ref origin.
 */
export function lonLatToLocalMeters(
  lon: number,
  lat: number,
  refLon: number,
  refLat: number
): Vec2 {
  const mPerLat = 111132.92;
  const mPerLon = 111412.84 * Math.cos((refLat * Math.PI) / 180);
  return {
    x: (lon - refLon) * mPerLon,
    z: (lat - refLat) * mPerLat,
  };
}

/**
 * Computes signed polygon area in 2D (x=East, z=North). Positive = CCW.
 */
export function signedArea2D(ring: Vec2[]): number {
  let sum = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    sum += a.x * b.z - b.x * a.z;
  }
  return sum * 0.5;
}

/**
 * Removes duplicate consecutive vertices and closing duplicate, ensuring CCW winding.
 */
export function ensureCCW(rawRing: Vec2[]): Vec2[] {
  const cleaned: Vec2[] = [];
  for (let i = 0; i < rawRing.length; i++) {
    const p = rawRing[i];
    if (
      cleaned.length === 0 ||
      Math.hypot(p.x - cleaned[cleaned.length - 1].x, p.z - cleaned[cleaned.length - 1].z) > 0.08
    ) {
      cleaned.push({ x: p.x, z: p.z });
    }
  }
  if (
    cleaned.length > 2 &&
    Math.hypot(
      cleaned[0].x - cleaned[cleaned.length - 1].x,
      cleaned[0].z - cleaned[cleaned.length - 1].z
    ) < 0.08
  ) {
    cleaned.pop();
  }
  if (cleaned.length < 3) return cleaned;
  if (signedArea2D(cleaned) < 0) {
    cleaned.reverse();
  }
  return cleaned;
}

/**
 * Exact ray-casting point-in-polygon test (handles concave U-shapes, L-shapes, curved wings).
 */
export function pointInPolygon2D(px: number, pz: number, ring: Vec2[]): boolean {
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i].x;
    const zi = ring[i].z;
    const xj = ring[j].x;
    const zj = ring[j].z;
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Minimum Euclidean distance from point (px, pz) to any edge segment of the polygon ring.
 */
export function distanceToPolygonEdge2D(px: number, pz: number, ring: Vec2[]): number {
  let minD = Infinity;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const lenSq = vx * vx + vz * vz;
    let t = 0;
    if (lenSq > 1e-8) {
      t = Math.max(0, Math.min(1, ((px - a.x) * vx + (pz - a.z) * vz) / lenSq));
    }
    const cx = a.x + t * vx;
    const cz = a.z + t * vz;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Returns true if all 4 corners and center of an axis-aligned rectangle lie strictly inside
 * the polygon with at least `marginM` clearance from every exterior wall.
 */
export function rectStrictlyInsidePolygon(
  cx: number,
  cz: number,
  w: number,
  d: number,
  ring: Vec2[],
  marginM = 1.0
): boolean {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const pts: Vec2[] = [
    { x: cx, z: cz },
    { x: cx - hw, z: cz - hd },
    { x: cx + hw, z: cz - hd },
    { x: cx + hw, z: cz + hd },
    { x: cx - hw, z: cz + hd },
  ];
  for (const p of pts) {
    if (!pointInPolygon2D(p.x, p.z, ring)) return false;
    if (marginM > 0 && distanceToPolygonEdge2D(p.x, p.z, ring) < marginM) return false;
  }
  return true;
}

/**
 * Computes outward-pointing wall segments for a CCW polygon ring in (East, North) space.
 */
export function buildEdgeSegments(ring: Vec2[]): EdgeSegment[] {
  const edges: EdgeSegment[] = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.08) continue;
    // CCW in (East, North) => outward normal is right-hand perpendicular (+dz, -dx)
    edges.push({
      x0: a.x,
      z0: a.z,
      x1: b.x,
      z1: b.z,
      len,
      nx: dz / len,
      nz: -dx / len,
      angle: Math.atan2(dz, dx),
    });
  }
  return edges;
}

function getBounds(ring: Vec2[]) {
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
  return { minX, maxX, minZ, maxZ, widthM: maxX - minX, depthM: maxZ - minZ };
}

/**
 * Finds the deepest interior point (pole of inaccessibility approximation via multi-scale grid)
 * so central elevator cores & rooftop penthouses always sit naturally inside concave buildings.
 */
export function findDeepestInteriorPoint(ring: Vec2[]): { point: Vec2; clearance: number } {
  const b = getBounds(ring);
  let best: Vec2 = { x: (b.minX + b.maxX) * 0.5, z: (b.minZ + b.maxZ) * 0.5 };
  let bestClear = pointInPolygon2D(best.x, best.z, ring)
    ? distanceToPolygonEdge2D(best.x, best.z, ring)
    : -1;

  const steps = 16;
  const dx = Math.max(0.5, b.widthM / steps);
  const dz = Math.max(0.5, b.depthM / steps);
  for (let ix = 1; ix < steps; ix++) {
    for (let iz = 1; iz < steps; iz++) {
      const px = b.minX + ix * dx;
      const pz = b.minZ + iz * dz;
      if (!pointInPolygon2D(px, pz, ring)) continue;
      const clr = distanceToPolygonEdge2D(px, pz, ring);
      if (clr > bestClear) {
        bestClear = clr;
        best = { x: px, z: pz };
      }
    }
  }

  // Refine locally around best
  const rStep = Math.max(0.4, Math.min(dx, dz) * 0.35);
  for (let ox = -2; ox <= 2; ox++) {
    for (let oz = -2; oz <= 2; oz++) {
      const px = best.x + ox * rStep;
      const pz = best.z + oz * rStep;
      if (!pointInPolygon2D(px, pz, ring)) continue;
      const clr = distanceToPolygonEdge2D(px, pz, ring);
      if (clr > bestClear) {
        bestClear = clr;
        best = { x: px, z: pz };
      }
    }
  }

  return { point: best, clearance: Math.max(0, bestClear) };
}

/**
 * Generates a complete, deterministic architectural exterior + interior layout
 * strictly fitted inside any real OpenStreetMap building polygon.
 */
export function computeBuildingInteriorLayout(feature: OsmBuildingFeature): BuildingInteriorLayout {
  const props = feature.properties;
  const rawCoords = feature.geometry.coordinates[0] ?? [];
  const rawPts = rawCoords.map(([lon, lat]) => lonLatToLocalMeters(lon, lat, props.cx, props.cy));
  const ring = ensureCCW(rawPts);
  const bounds = getBounds(ring);
  const edges = buildEdgeSegments(ring);
  const areaSqM = Math.max(20, Math.abs(signedArea2D(ring)));

  const levels = Math.max(1, Math.min(60, props.levels || 1));
  const isMallOrHotel = props.btype === 'retail' || props.btype === 'hotel' || /mall|concourse|taj|den/i.test(props.name);
  const rawTotalH = Math.max(3.6, props.height || levels * 3.9);
  const lobbyHeight =
    levels >= 4 ? Math.min(5.6, Math.max(4.4, rawTotalH / levels * 1.32)) : Math.min(rawTotalH, isMallOrHotel ? 4.8 : 4.0);
  const upperLevels = Math.max(0, levels - 1);
  const floorHeight =
    upperLevels > 0 ? Math.max(3.1, (rawTotalH - lobbyHeight) / upperLevels) : lobbyHeight;
  const totalHeight = lobbyHeight + upperLevels * floorHeight;

  const rng = seededRng(hashString(props.id || props.name || 'osm-bldg'));

  // 1. Place central elevator/stair core at deepest point inside footprint
  const deepest = findDeepestInteriorPoint(ring);
  const maxCoreW = Math.min(18, Math.max(3.4, deepest.clearance * 0.72));
  const maxCoreD = Math.min(14, Math.max(3.4, deepest.clearance * 0.62));
  const core: CoreBlock = {
    x: deepest.point.x,
    z: deepest.point.z,
    width: Math.min(maxCoreW, Math.max(3.6, bounds.widthM * 0.14)),
    depth: Math.min(maxCoreD, Math.max(3.6, bounds.depthM * 0.14)),
  };

  const inCore = (x: number, z: number, pad = 2.0) =>
    Math.abs(x - core.x) < core.width * 0.5 + pad &&
    Math.abs(z - core.z) < core.depth * 0.5 + pad;

  // 2. Structural columns on architectural ~9m grid inside polygon
  const columns: Vec2[] = [];
  const colStep = Math.max(7.5, Math.min(12.0, Math.min(bounds.widthM, bounds.depthM) / 4));
  const colMargin = 2.2;
  for (let x = bounds.minX + colMargin; x <= bounds.maxX - colMargin; x += colStep) {
    for (let z = bounds.minZ + colMargin; z <= bounds.maxZ - colMargin; z += colStep) {
      if (inCore(x, z, 1.4)) continue;
      if (pointInPolygon2D(x, z, ring) && distanceToPolygonEdge2D(x, z, ring) >= colMargin) {
        columns.push({ x, z });
      }
    }
  }

  // 3. Glass-walled conference/meeting rooms tucked cleanly away from exterior glass & core
  const meetingRooms: MeetingRoomPlacement[] = [];
  const targetMeetings = areaSqM > 4000 ? 6 : areaSqM > 1500 ? 4 : areaSqM > 450 ? 2 : 1;
  const mCandidates: Vec2[] = [];
  const mStep = Math.max(9, Math.min(18, Math.max(bounds.widthM, bounds.depthM) / 7));
  for (let x = bounds.minX + 5; x <= bounds.maxX - 5; x += mStep) {
    for (let z = bounds.minZ + 5; z <= bounds.maxZ - 5; z += mStep) {
      if (inCore(x, z, 4.5)) continue;
      if (rectStrictlyInsidePolygon(x, z, 7.2, 5.0, ring, 2.2)) {
        mCandidates.push({ x, z });
      }
    }
  }
  // Spread meeting rooms evenly across all wings using farthest-point selection
  while (meetingRooms.length < targetMeetings && mCandidates.length > 0) {
    let pickIdx = 0;
    if (meetingRooms.length === 0) {
      // Start near the farthest corner from core
      let maxD = -1;
      for (let i = 0; i < mCandidates.length; i++) {
        const d = Math.hypot(mCandidates[i].x - core.x, mCandidates[i].z - core.z);
        if (d > maxD) {
          maxD = d;
          pickIdx = i;
        }
      }
    } else {
      let bestScore = -1;
      for (let i = 0; i < mCandidates.length; i++) {
        const c = mCandidates[i];
        let minDist = Infinity;
        for (const m of meetingRooms) {
          const d = Math.hypot(c.x - m.x, c.z - m.z);
          if (d < minDist) minDist = d;
        }
        if (minDist > bestScore) {
          bestScore = minDist;
          pickIdx = i;
        }
      }
      if (bestScore < 14) break;
    }
    const chosen = mCandidates.splice(pickIdx, 1)[0];
    meetingRooms.push({ x: chosen.x, z: chosen.z, width: 6.8, depth: 4.8 });
  }

  const inMeeting = (x: number, z: number, pad = 1.8) =>
    meetingRooms.some(
      (m) => Math.abs(x - m.x) < m.width * 0.5 + pad && Math.abs(z - m.z) < m.depth * 0.5 + pad
    );

  // 4. Open-plan office workstation desk clusters evenly distributed across ALL wings
  const desks: DeskPlacement[] = [];
  const deskStepX = 4.8;
  const deskStepZ = 5.6;
  const maxDesks =
    areaSqM > 8000 ? 210 : areaSqM > 5000 ? 180 : areaSqM > 1800 ? 112 : areaSqM > 600 ? 60 : 28;
  const deskCandidates: Vec2[] = [];
  for (let z = bounds.minZ + 3.8; z <= bounds.maxZ - 3.8; z += deskStepZ) {
    for (let x = bounds.minX + 3.8; x <= bounds.maxX - 3.8; x += deskStepX) {
      if (inCore(x, z, 2.8)) continue;
      if (inMeeting(x, z, 1.4)) continue;
      if (rectStrictlyInsidePolygon(x, z, 3.0, 1.6, ring, 2.1)) {
        deskCandidates.push({ x, z });
      }
    }
  }
  const targetDesks = Math.min(maxDesks, deskCandidates.length);
  for (let i = 0; i < targetDesks; i++) {
    const idx =
      targetDesks === deskCandidates.length
        ? i
        : Math.floor((i * deskCandidates.length) / targetDesks);
    const cand = deskCandidates[idx];
    desks.push({
      x: cand.x,
      z: cand.z,
      rotY: i % 2 === 0 ? 0 : Math.PI,
      clusterId: Math.floor(i / 2),
    });
  }

  // 5. Find longest clean facade segment for main entrance canopy + lobby reception desk
  let longestEdge: EdgeSegment | null = null;
  for (const e of edges) {
    if (!longestEdge || e.len > longestEdge.len) {
      longestEdge = e;
    }
  }
  let canopy: CanopyPlacement | null = null;
  let reception: CanopyPlacement | null = null;
  if (longestEdge && longestEdge.len >= 10) {
    const mx = (longestEdge.x0 + longestEdge.x1) * 0.5;
    const mz = (longestEdge.z0 + longestEdge.z1) * 0.5;
    const cw = Math.min(18, Math.max(8, longestEdge.len * 0.34));
    const cd = Math.min(6.0, Math.max(3.6, cw * 0.38));
    // Facing outward normal in local (East, North)
    const rotY = Math.atan2(longestEdge.nx, -longestEdge.nz);
    canopy = {
      x: mx + longestEdge.nx * (cd * 0.5),
      z: mz + longestEdge.nz * (cd * 0.5),
      width: cw,
      depth: cd,
      nx: longestEdge.nx,
      nz: longestEdge.nz,
      rotY,
    };
    const rx = mx - longestEdge.nx * 5.0;
    const rz = mz - longestEdge.nz * 5.0;
    if (pointInPolygon2D(rx, rz, ring) && !inCore(rx, rz, 1.2)) {
      reception = {
        x: rx,
        z: rz,
        width: Math.min(7.5, cw * 0.55),
        depth: 1.6,
        nx: longestEdge.nx,
        nz: longestEdge.nz,
        rotY,
      };
    }
  }

  // 6. Rooftop architecture (penthouse, HVAC chillers, cooling towers, solar PV, skylight)
  const roofUnits: RoofUnitPlacement[] = [];
  // Main elevator overrun / mechanical penthouse directly over core
  if (rectStrictlyInsidePolygon(core.x, core.z, core.width * 1.05, core.depth * 1.05, ring, 1.0)) {
    roofUnits.push({
      x: core.x,
      z: core.z,
      width: Math.min(16, core.width * 1.02),
      depth: Math.min(12, core.depth * 1.02),
      height: levels >= 6 ? 3.8 : 2.6,
      kind: 'penthouse',
      rotY: 0,
    });
  }

  // Skylight on malls, hotels, concourse, or very wide IT wings
  if (isMallOrHotel && deepest.clearance >= 6) {
    const sx = core.x + (rng() > 0.5 ? 1 : -1) * Math.min(12, core.width * 0.9);
    const sz = core.z;
    if (rectStrictlyInsidePolygon(sx, sz, 11, 7, ring, 2.2)) {
      roofUnits.push({ x: sx, z: sz, width: 11, depth: 7, height: 2.1, kind: 'skylight', rotY: 0 });
    }
  }

  // Place HVAC chillers & solar PV arrays evenly across all roof wings strictly inside polygon
  const roofStep = Math.max(9.5, Math.min(16, Math.max(bounds.widthM, bounds.depthM) / 8));
  const roofCandidates: Vec2[] = [];
  for (let z = bounds.minZ + 4.5; z <= bounds.maxZ - 4.5; z += roofStep) {
    for (let x = bounds.minX + 4.5; x <= bounds.maxX - 4.5; x += roofStep) {
      if (inCore(x, z, 5.2)) continue;
      const overlaps = roofUnits.some(
        (u) => Math.abs(x - u.x) < (u.width + 8.5) * 0.5 && Math.abs(z - u.z) < (u.depth + 6.5) * 0.5
      );
      if (overlaps) continue;
      if (rectStrictlyInsidePolygon(x, z, 7.2, 4.8, ring, 2.4)) {
        roofCandidates.push({ x, z });
      }
    }
  }
  const maxHvac = areaSqM > 4000 ? 6 : areaSqM > 1200 ? 4 : 2;
  const maxSolar = areaSqM > 3000 ? 10 : areaSqM > 900 ? 6 : 2;
  const targetRoof = Math.min(maxHvac + maxSolar, roofCandidates.length);
  let hvacCount = 0;
  let solarCount = 0;
  for (let i = 0; i < targetRoof; i++) {
    const idx =
      targetRoof === roofCandidates.length
        ? i
        : Math.floor((i * roofCandidates.length) / targetRoof);
    const { x, z } = roofCandidates[idx];
    if (hvacCount < maxHvac && (hvacCount <= solarCount * 0.5 || rng() < 0.35)) {
      roofUnits.push({
        x,
        z,
        width: 4.8,
        depth: 3.0,
        height: 1.7 + rng() * 0.6,
        kind: hvacCount % 3 === 0 && levels >= 6 ? 'cooling_tower' : 'hvac',
        rotY: 0,
      });
      hvacCount++;
    } else if (solarCount < maxSolar) {
      roofUnits.push({
        x,
        z,
        width: 6.4,
        depth: 3.8,
        height: 0.55,
        kind: 'solar',
        rotY: 0,
      });
      solarCount++;
    }
  }

  return {
    ring,
    areaSqM,
    widthM: bounds.widthM,
    depthM: bounds.depthM,
    minX: bounds.minX,
    maxX: bounds.maxX,
    minZ: bounds.minZ,
    maxZ: bounds.maxZ,
    levels,
    totalHeight,
    lobbyHeight,
    floorHeight,
    edges,
    core,
    columns,
    desks,
    meetingRooms,
    reception,
    roofUnits,
    canopy,
  };
}
