import type { OsmParkDataset } from '../../types/osmPark';

export interface CampusOsmEntry {
  heroBuildingId: string | null;
  buildingCount: number;
  roadCount: number;
  load: () => Promise<OsmParkDataset>;
}

export const CAMPUS_OSM_MAPS: Record<string, CampusOsmEntry> = {
  'tcs-siruseri': {
    heroBuildingId: 'osm-556023117',
    buildingCount: 28,
    roadCount: 54,
    load: () => import('./tcs-siruseri.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'wipro-sarjapur': {
    heroBuildingId: 'osm-w609934581',
    buildingCount: 624,
    roadCount: 130,
    load: () => import('./wipro-sarjapur.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-mysuru': {
    heroBuildingId: 'osm-w146489261',
    buildingCount: 20,
    roadCount: 40,
    load: () => import('./infosys-mysuru.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'hcl-noida': {
    heroBuildingId: 'osm-w351597209',
    buildingCount: 27,
    roadCount: 29,
    load: () => import('./hcl-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'techm-pune': {
    heroBuildingId: 'osm-w359536417',
    buildingCount: 115,
    roadCount: 83,
    load: () => import('./techm-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'accenture-bengaluru': {
    heroBuildingId: 'osm-w122701311',
    buildingCount: 183,
    roadCount: 191,
    load: () => import('./accenture-bengaluru.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-banyan-park': {
    heroBuildingId: 'osm-w1456254868',
    buildingCount: 119,
    roadCount: 94,
    load: () => import('./tcs-banyan-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'wipro-electronic-city': {
    heroBuildingId: 'osm-w231409628',
    buildingCount: 114,
    roadCount: 106,
    load: () => import('./wipro-electronic-city.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-ecity': {
    heroBuildingId: 'osm-264102980',
    buildingCount: 90,
    roadCount: 97,
    load: () => import('./infosys-ecity.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-gitanjali-park': {
    heroBuildingId: 'osm-w637092810',
    buildingCount: 35,
    roadCount: 63,
    load: () => import('./tcs-gitanjali-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-deccan-park': {
    heroBuildingId: 'osm-68883415',
    buildingCount: 100,
    roadCount: 190,
    load: () => import('./tcs-deccan-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'ibm-manyata': {
    heroBuildingId: 'osm-208960417',
    buildingCount: 83,
    roadCount: 130,
    load: () => import('./ibm-manyata.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'google-hyderabad': {
    heroBuildingId: 'osm-w342064508',
    buildingCount: 147,
    roadCount: 129,
    load: () => import('./google-hyderabad.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'hcl-chennai': {
    heroBuildingId: 'osm-w1067566342',
    buildingCount: 19,
    roadCount: 116,
    load: () => import('./hcl-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'cognizant-chennai': {
    heroBuildingId: 'osm-w355003061',
    buildingCount: 599,
    roadCount: 153,
    load: () => import('./cognizant-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'capgemini-pune': {
    heroBuildingId: 'osm-1483818715',
    buildingCount: 8,
    roadCount: 6,
    load: () => import('./capgemini-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-hinjewadi': {
    heroBuildingId: 'osm-w359527355',
    buildingCount: 53,
    roadCount: 63,
    load: () => import('./infosys-hinjewadi.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-pocharam': {
    heroBuildingId: 'osm-w1163525857',
    buildingCount: 3,
    roadCount: 40,
    load: () => import('./infosys-pocharam.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-mangaluru': {
    heroBuildingId: 'osm-w771558654',
    buildingCount: 1,
    roadCount: 13,
    load: () => import('./infosys-mangaluru.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-chandigarh': {
    heroBuildingId: 'osm-w332362085',
    buildingCount: 4,
    roadCount: 46,
    load: () => import('./infosys-chandigarh.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-sahyadri-park': {
    heroBuildingId: 'osm-1235732359',
    buildingCount: 4,
    roadCount: 44,
    load: () => import('./tcs-sahyadri-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-olympus': {
    heroBuildingId: 'osm-w925591591',
    buildingCount: 42,
    roadCount: 102,
    load: () => import('./tcs-olympus.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-garima-park': {
    heroBuildingId: 'osm-w547617465',
    buildingCount: 8,
    roadCount: 92,
    load: () => import('./tcs-garima-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-synergy-park': {
    heroBuildingId: 'osm-w356268430',
    buildingCount: 36,
    roadCount: 83,
    load: () => import('./tcs-synergy-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'google-ananta': {
    heroBuildingId: 'osm-w1087930060',
    buildingCount: 174,
    roadCount: 151,
    load: () => import('./google-ananta.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'microsoft-hyderabad': {
    heroBuildingId: 'osm-w543748702',
    buildingCount: 35,
    roadCount: 78,
    load: () => import('./microsoft-hyderabad.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'amazon-hyd13': {
    heroBuildingId: 'osm-w859668203',
    buildingCount: 107,
    roadCount: 115,
    load: () => import('./amazon-hyd13.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'wipro-gachibowli': {
    heroBuildingId: 'osm-w356238001',
    buildingCount: 48,
    roadCount: 96,
    load: () => import('./wipro-gachibowli.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'oracle-bengaluru': {
    heroBuildingId: 'osm-w466082614',
    buildingCount: 128,
    roadCount: 110,
    load: () => import('./oracle-bengaluru.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'ltimindtree-powai': {
    heroBuildingId: 'osm-w1284789987',
    buildingCount: 51,
    roadCount: 101,
    load: () => import('./ltimindtree-powai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
};
