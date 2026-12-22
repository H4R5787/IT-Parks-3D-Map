import type { OsmParkDataset } from '../../types/osmPark';

export interface ParkOsmStats {
  buildings: number;
  named: number;
  roads: number;
  walkways: number;
  greens: number;
}

export interface LazyParkEntry {
  stats: ParkOsmStats;
  load: () => Promise<OsmParkDataset>;
}

export const LAZY_OSM_PARKS: Record<string, LazyParkEntry> = {
  'embassy-techvillage-blr': {
    stats: { buildings: 366, named: 22, roads: 210, walkways: 64, greens: 25 },
    load: () => import('./embassy-techvillage.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'embassy-golflinks-blr': {
    stats: { buildings: 181, named: 22, roads: 123, walkways: 21, greens: 17 },
    load: () => import('./embassy-golflinks.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'bagmane-tech-park-blr': {
    stats: { buildings: 626, named: 9, roads: 181, walkways: 11, greens: 7 },
    load: () => import('./bagmane-tech-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'prestige-tech-park-blr': {
    stats: { buildings: 208, named: 21, roads: 144, walkways: 22, greens: 37 },
    load: () => import('./prestige-tech-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'rmz-ecoworld-blr': {
    stats: { buildings: 617, named: 22, roads: 245, walkways: 72, greens: 30 },
    load: () => import('./rmz-ecoworld.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'cessna-business-park-blr': {
    stats: { buildings: 147, named: 22, roads: 203, walkways: 32, greens: 15 },
    load: () => import('./cessna-business-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'global-village-blr': {
    stats: { buildings: 291, named: 22, roads: 186, walkways: 102, greens: 14 },
    load: () => import('./global-village.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-cyber-city-hyd': {
    stats: { buildings: 94, named: 22, roads: 71, walkways: 68, greens: 10 },
    load: () => import('./dlf-cyber-city-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'waverock-hyd': {
    stats: { buildings: 329, named: 22, roads: 171, walkways: 14, greens: 9 },
    load: () => import('./waverock-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'magarpatta-pune': {
    stats: { buildings: 233, named: 22, roads: 179, walkways: 97, greens: 111 },
    load: () => import('./magarpatta-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'eon-free-zone-pune': {
    stats: { buildings: 1407, named: 6, roads: 232, walkways: 0, greens: 1 },
    load: () => import('./eon-free-zone-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'mindspace-airoli': {
    stats: { buildings: 562, named: 22, roads: 118, walkways: 35, greens: 3 },
    load: () => import('./mindspace-airoli.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'nesco-mumbai': {
    stats: { buildings: 80, named: 15, roads: 173, walkways: 2, greens: 5 },
    load: () => import('./nesco-mumbai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tidel-park-chennai': {
    stats: { buildings: 143, named: 10, roads: 155, walkways: 21, greens: 5 },
    load: () => import('./tidel-park-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-ramapuram-chennai': {
    stats: { buildings: 107, named: 6, roads: 142, walkways: 0, greens: 5 },
    load: () => import('./dlf-ramapuram-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-cyber-city-ggn': {
    stats: { buildings: 384, named: 20, roads: 239, walkways: 76, greens: 33 },
    load: () => import('./dlf-cyber-city-ggn.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'advant-navis-noida': {
    stats: { buildings: 44, named: 5, roads: 137, walkways: 21, greens: 3 },
    load: () => import('./advant-navis-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'hcl-it-city-lucknow': {
    stats: { buildings: 5, named: 5, roads: 50, walkways: 0, greens: 0 },
    load: () => import('./hcl-it-city-lucknow.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-it-park-kolkata': {
    stats: { buildings: 581, named: 15, roads: 154, walkways: 11, greens: 10 },
    load: () => import('./dlf-it-park-kolkata.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'technopark-tvm': {
    stats: { buildings: 270, named: 19, roads: 169, walkways: 6, greens: 6 },
    load: () => import('./technopark-tvm.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infopark-kochi': {
    stats: { buildings: 227, named: 21, roads: 135, walkways: 1, greens: 9 },
    load: () => import('./infopark-kochi.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'gift-city-gujarat': {
    stats: { buildings: 20, named: 6, roads: 109, walkways: 24, greens: 19 },
    load: () => import('./gift-city-gujarat.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'rgctp-chandigarh': {
    stats: { buildings: 2, named: 1, roads: 79, walkways: 21, greens: 3 },
    load: () => import('./rgctp-chandigarh.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infocity-bhubaneswar': {
    stats: { buildings: 1043, named: 1, roads: 200, walkways: 1, greens: 0 },
    load: () => import('./infocity-bhubaneswar.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'crystal-it-park-indore': {
    stats: { buildings: 363, named: 2, roads: 80, walkways: 2, greens: 8 },
    load: () => import('./crystal-it-park-indore.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'mahindra-world-city-jaipur': {
    stats: { buildings: 0, named: 0, roads: 60, walkways: 0, greens: 0 },
    load: () => import('./mahindra-world-city-jaipur.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'millennium-tower-vizag': {
    stats: { buildings: 44, named: 16, roads: 111, walkways: 15, greens: 19 },
    load: () => import('./millennium-tower-vizag.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
};
