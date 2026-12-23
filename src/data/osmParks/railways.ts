import rawRailways from './railways.json';
import type { ParkTransitData } from '../../types/osmPark';

const TRANSIT_MAP = rawRailways as unknown as Record<string, ParkTransitData>;

export function getParkTransitData(parkId: string): ParkTransitData {
  return TRANSIT_MAP[parkId] ?? { lines: [], stations: [] };
}

export function hasNearbyRailOrMetro(parkId: string): boolean {
  const data = TRANSIT_MAP[parkId];
  return Boolean(data && (data.lines.length > 0 || data.stations.length > 0));
}
