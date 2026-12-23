import type { OsmRailLine, ParkTransitData, TransitMode } from '../types/osmPark';

export interface TransitCorridor {
  id: string;
  name: string;
  mode: TransitMode;
  elevated: boolean;
  elevationM: number;
  accentColor: string;
  coords: Array<[number, number]>; // clipped [lng, lat] near park
  cumDistM: number[];
  totalM: number;
}

export interface TrainCarPose {
  lon: number;
  lat: number;
  bearingRad: number;
  isFront: boolean;
  isRear: boolean;
}

export interface MapTrain {
  id: number;
  corridorIdx: number;
  mode: TransitMode;
  elevated: boolean;
  elevationM: number;
  accentColor: string;
  lineName: string;
  distM: number;
  dir: 1 | -1;
  speedMps: number;
  carCount: number;
  carLengthM: number;
  carGapM: number;
  lateralOffsetM?: number;
  cars: TrainCarPose[];
}

const M_PER_LAT = 111132.92;
function mPerLon(refLat: number): number {
  return 111412.84 * Math.cos((refLat * Math.PI) / 180);
}

function segDistM(a: [number, number], b: [number, number], refLat: number): number {
  const mpl = mPerLon(refLat);
  return Math.hypot((b[0] - a[0]) * mpl, (b[1] - a[1]) * M_PER_LAT);
}

/**
 * Picks an authentic Indian metro / rail livery accent stripe color from the OSM line name.
 */
export function resolveLineColor(name: string, mode: TransitMode): string {
  const low = name.toLowerCase();
  if (low.includes('reach 1') || low.includes('reach 2') || low.includes('purple')) return '#7e22ce';
  if (low.includes('violet')) return '#7c3aed';
  if (low.includes('magenta')) return '#c026d3';
  if (low.includes('yellow') || low.includes('dahisar') || low.includes('mandale')) return '#eab308';
  if (low.includes('blue') || low.includes('line 3 (blue)')) return '#0284c7';
  if (low.includes('aqua')) return '#0891b2';
  if (low.includes('monorail')) return '#10b981';
  if (low.includes('pink') || low.includes('line 3 (shivajinagar') || low.includes('pune')) return '#db2777';
  if (low.includes('line 7') || low.includes('red')) return '#dc2626';
  if (low.includes('rapid')) return '#0ea5e9';
  if (low.includes('green') || low.includes('east-west')) return '#16a34a';
  if (low.includes('mrts')) return '#0f766e';
  if (mode === 'metro') return '#0284c7';
  if (mode === 'tram') return '#059669';
  return '#b91c1c';
}

/**
 * Clips a potentially multi-kilometer railway polyline to the contiguous sub-path
 * within `maxRadiusM` of the IT park center so viaducts and animated trains stay
 * visible right around the park & nearby station.
 */
export function clipPolylineToRadius(
  coords: Array<[number, number]>,
  centerLng: number,
  centerLat: number,
  maxRadiusM = 950
): Array<[number, number]> {
  if (coords.length < 2) return [];
  const mpl = mPerLon(centerLat);
  const toXY = (p: [number, number]) => ({
    x: (p[0] - centerLng) * mpl,
    y: (p[1] - centerLat) * M_PER_LAT,
  });

  // Sample densely when segments are long (>120m) so clipping is accurate
  const dense: Array<[number, number]> = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    const len = segDistM(a, b, centerLat);
    const steps = Math.max(1, Math.ceil(len / 80));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  dense.push(coords[coords.length - 1]);

  let bestRun: Array<[number, number]> = [];
  let curRun: Array<[number, number]> = [];
  for (const pt of dense) {
    const d = toXY(pt);
    if (Math.hypot(d.x, d.y) <= maxRadiusM) {
      curRun.push(pt);
    } else if (curRun.length > 0) {
      if (curRun.length > bestRun.length) bestRun = curRun;
      curRun = [];
    }
  }
  if (curRun.length > bestRun.length) bestRun = curRun;
  return bestRun.length >= 2 ? bestRun : [];
}

function measureLine(coords: Array<[number, number]>, refLat: number): { cumDistM: number[]; totalM: number } {
  const cumDistM: number[] = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += segDistM(coords[i - 1], coords[i], refLat);
    cumDistM.push(total);
  }
  return { cumDistM, totalM: total };
}

/**
 * Deduplicates and clips OSM railway/metro features around the park center into
 * ready-to-render elevated viaducts & ground rail corridors.
 */
export function buildTransitCorridors(
  transit: ParkTransitData | null | undefined,
  centerLng: number,
  centerLat: number,
  maxRadiusM = 950
): TransitCorridor[] {
  if (!transit || !transit.lines || transit.lines.length === 0) return [];
  const corridors: TransitCorridor[] = [];

  for (const line of transit.lines as OsmRailLine[]) {
    const clipped = clipPolylineToRadius(line.coords, centerLng, centerLat, maxRadiusM);
    if (clipped.length < 2) continue;
    const { cumDistM, totalM } = measureLine(clipped, centerLat);
    if (totalM < 110) continue;

    // Slight vertical stagger if multiple elevated tracks exist so decks sit clean
    const elevated = line.elevated || line.mode === 'metro';
    const elevationM = elevated ? 9.4 : 0.35;

    corridors.push({
      id: line.id,
      name: line.name,
      mode: line.mode,
      elevated,
      elevationM,
      accentColor: resolveLineColor(line.name, line.mode),
      coords: clipped,
      cumDistM,
      totalM,
    });
  }

  return corridors.sort((a, b) => b.totalM - a.totalM);
}

/**
 * Samples exact [lon, lat] and heading angle along a TransitCorridor.
 */
export function sampleCorridor(
  corridor: TransitCorridor,
  distM: number,
  dir: 1 | -1,
  refLat: number,
  lateralLeftM = 0
): { lon: number; lat: number; bearingRad: number } {
  const clamped = Math.max(0, Math.min(corridor.totalM, distM));
  const mpl = mPerLon(refLat);

  let idx = 0;
  while (idx < corridor.cumDistM.length - 2 && corridor.cumDistM[idx + 1] < clamped) {
    idx++;
  }
  const a = corridor.coords[idx];
  const b = corridor.coords[idx + 1];
  const segLen = Math.max(0.001, corridor.cumDistM[idx + 1] - corridor.cumDistM[idx]);
  const t = Math.max(0, Math.min(1, (clamped - corridor.cumDistM[idx]) / segLen));

  let lon = a[0] + (b[0] - a[0]) * t;
  let lat = a[1] + (b[1] - a[1]) * t;
  const dx = (b[0] - a[0]) * mpl * dir;
  const dy = (b[1] - a[1]) * M_PER_LAT * dir;
  const bearingRad = Math.atan2(dy, dx);

  if (lateralLeftM !== 0) {
    const leftX = -Math.sin(bearingRad) * lateralLeftM;
    const leftY = Math.cos(bearingRad) * lateralLeftM;
    lon += leftX / mpl;
    lat += leftY / M_PER_LAT;
  }

  return { lon, lat, bearingRad };
}

function updateTrainCars(train: MapTrain, corridor: TransitCorridor, refLat: number): void {
  // Single-track lines run going/coming trains slightly offset laterally so opposing trains never collide visually
  const lateralOffset = train.lateralOffsetM ?? 0;
  const pitch = train.carLengthM + train.carGapM;
  const cars: TrainCarPose[] = [];
  for (let c = 0; c < train.carCount; c++) {
    // Car 0 is lead nose car (+dir), car N-1 trails behind
    const carDist = train.distM - train.dir * c * pitch;
    const clampedDist = Math.max(0, Math.min(corridor.totalM, carDist));
    const pose = sampleCorridor(corridor, clampedDist, train.dir, refLat, lateralOffset);
    cars.push({
      lon: pose.lon,
      lat: pose.lat,
      bearingRad: pose.bearingRad,
      isFront: c === 0,
      isRear: c === train.carCount - 1,
    });
  }
  train.cars = cars;
}

/**
 * Spawns going (dir=+1) and coming (dir=-1) multi-car metro or railway trains
 * across the visible clipped transit corridors near the IT park.
 */
export function createInitialTrains(
  corridors: TransitCorridor[],
  refLat: number
): MapTrain[] {
  if (corridors.length === 0) return [];
  const trains: MapTrain[] = [];
  let nextId = 0;

  // Pick up to 4 longest corridors (so dual-track metro lines run opposing trains nicely!)
  const activeCount = Math.min(4, corridors.length);
  for (let i = 0; i < activeCount; i++) {
    const corr = corridors[i];
    const isMetro = corr.mode === 'metro';
    const carCount = corr.totalM < 220 ? 3 : isMetro ? 4 : 5;
    const carLengthM = isMetro ? 15.5 : 17.5;
    const carGapM = 1.25;
    const speedMps = isMetro ? 18.5 : 22.0;

    // On single-corridor parks (like Rapid Metro GGN or Chennai MRTS), add a second opposing return train on the parallel rail!
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const needsPairedTrack = activeCount <= 2 && corr.totalM >= 350;
    const startFrac = activeCount === 1 ? 0.25 : (i * 0.27 + 0.18) % 0.78 + 0.1;
    const t: MapTrain = {
      id: nextId++,
      corridorIdx: i,
      mode: corr.mode,
      elevated: corr.elevated,
      elevationM: corr.elevationM,
      accentColor: corr.accentColor,
      lineName: corr.name,
      distM: corr.totalM * startFrac,
      dir,
      speedMps,
      carCount,
      carLengthM,
      carGapM,
      lateralOffsetM: needsPairedTrack ? 1.85 : 0,
      cars: [],
    };
    updateTrainCars(t, corr, refLat);
    trains.push(t);

    // If there are only 1 or 2 track segments total, spawn an opposing train going the opposite way
    if (needsPairedTrack) {
      const oppDir: 1 | -1 = dir === 1 ? -1 : 1;
      const oppFrac = Math.max(0.12, Math.min(0.88, 1 - startFrac));
      const t2: MapTrain = {
        ...t,
        id: nextId++,
        distM: corr.totalM * oppFrac,
        dir: oppDir,
        speedMps: speedMps * 0.94,
        lateralOffsetM: 1.85,
        cars: [],
      };
      updateTrainCars(t2, corr, refLat);
      trains.push(t2);
    }
  }

  return trains;
}

/**
 * Advances all metro & railway trains continuously along their real tracks,
 * reversing cleanly at corridor ends so trains continuously come and go.
 */
export function stepTransitTrains(
  trains: MapTrain[],
  corridors: TransitCorridor[],
  refLat: number,
  dt: number,
  speedMultiplier = 1
): void {
  if (trains.length === 0 || corridors.length === 0) return;
  const stepDt = Math.max(0, Math.min(0.25, dt)) * speedMultiplier;

  for (const train of trains) {
    const corr = corridors[train.corridorIdx];
    if (!corr) continue;
    const trainLen = train.carCount * (train.carLengthM + train.carGapM);
    const maxDist = Math.max(10, corr.totalM - trainLen * 0.15);
    const minDist = Math.min(maxDist * 0.08, trainLen * 0.15);

    train.distM += train.dir * train.speedMps * stepDt;
    if (train.distM >= maxDist) {
      // Loop smoothly from the opposite direction so trains are visibly arriving & departing
      train.distM = maxDist;
      train.dir = -1;
    } else if (train.distM <= minDist) {
      train.distM = minDist;
      train.dir = 1;
    }
    updateTrainCars(train, corr, refLat);
  }
}
