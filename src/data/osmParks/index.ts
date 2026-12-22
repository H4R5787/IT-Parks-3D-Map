import itplData from './itpl.json';
import manyataData from './manyata.json';
import ecityData from './ecity.json';
import hitecData from './hitec.json';
import hinjewadiData from './hinjewadi.json';
import siruseriData from './siruseri.json';
import type { OsmParkDataset } from '../../types/osmPark';

export const OSM_PARK_DATA: Record<string, OsmParkDataset> = {
  'itpl-bangalore': itplData as unknown as OsmParkDataset,
  'manyata-bangalore': manyataData as unknown as OsmParkDataset,
  'electronic-city-bangalore': ecityData as unknown as OsmParkDataset,
  'hitec-city-hyderabad': hitecData as unknown as OsmParkDataset,
  'hinjewadi-pune': hinjewadiData as unknown as OsmParkDataset,
  'sipcot-siruseri-chennai': siruseriData as unknown as OsmParkDataset,
};

export interface VerifiedParkMeta {
  id: string;
  name: string;
  shortName: string;
  city: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  brandColor: string;
  description: string;
  verifiedCompanies: string[];
  dataNote: string;
}

export const REAL_IT_PARKS: VerifiedParkMeta[] = [
  {
    id: 'itpl-bangalore',
    name: 'ITPL — International Tech Park Bangalore',
    shortName: 'ITPL Whitefield',
    city: 'Bengaluru',
    area: 'Whitefield',
    address: 'Whitefield Main Rd, Pattandur Agrahara, Bengaluru 560066',
    lat: 12.9854,
    lng: 77.7366,
    brandColor: '#0e7490',
    description:
      'CapitaLand’s flagship 69-acre Whitefield tech park rendered directly over real satellite imagery using exact OpenStreetMap building footprints, floor heights, internal roads, walkways, Park Square Mall, Vivanta Bengaluru, and Pattandur Agrahara Metro Station.',
    verifiedCompanies: [
      'TCS',
      'Applied Materials',
      'HCLTech',
      'Mu Sigma',
      'Conduent',
      'Société Générale',
      'ExxonMobil (Inventor)',
      'Sabre (Navigator)',
    ],
    dataNote:
      'Footprints & street geometry from OpenStreetMap; floor configs & NLA from CapitaLand; tenant floors verified via company sites & Zaubacorp (2026-12-22). Google & Wipro offices appear in nearby Whitefield outside core ITPL blocks.',
  },
  {
    id: 'manyata-bangalore',
    name: 'Manyata Embassy Business Park',
    shortName: 'Manyata Tech Park',
    city: 'Bengaluru',
    area: 'Nagavara / Outer Ring Road',
    address: 'Outer Ring Road, Nagavara, Bengaluru 560045',
    lat: 13.046,
    lng: 77.6203,
    brandColor: '#1d4ed8',
    description:
      'Real-footprint 3D map of Embassy Manyata Business Park along Bengaluru’s Outer Ring Road featuring Aspen, Banyan, Cedar, Cypress, Ebony, Elm, Eucalyptus (ANZ), Gulmohar, Hazel, Hubs 1–4, and Hilton hotels.',
    verifiedCompanies: ['ANZ', 'IBM', 'Cognizant', 'Philips', 'Target', 'Nokia'],
    dataNote:
      'Footprints, building names, heights, and internal road network sourced directly from OpenStreetMap.',
  },
  {
    id: 'electronic-city-bangalore',
    name: 'Electronic City Phase 1',
    shortName: 'Electronic City',
    city: 'Bengaluru',
    area: 'Hosur Road',
    address: 'Hosur Road, Electronic City Phase 1, Bengaluru 560100',
    lat: 12.8466,
    lng: 77.6638,
    brandColor: '#0369a1',
    description:
      'Real-footprint 3D layout of Electronic City Phase 1 along Hosur Road covering Infosys campus blocks, Lotus Food Court, ELCIA, IIIT Bangalore, and surrounding IT towers.',
    verifiedCompanies: ['Infosys', 'Wipro', 'Tech Mahindra', 'HPE', 'Siemens'],
    dataNote:
      'Footprints, building names, and road network sourced directly from OpenStreetMap.',
  },
  {
    id: 'hitec-city-hyderabad',
    name: 'HITEC City & Mindspace Park',
    shortName: 'HITEC City HYD',
    city: 'Hyderabad',
    area: 'Madhapur / Raheja Mindspace',
    address: 'Mindspace Madhapur Rd, HITEC City, Hyderabad 500081',
    lat: 17.445,
    lng: 78.3788,
    brandColor: '#15803d',
    description:
      'Real-footprint 3D map of Raheja Mindspace IT Park in Madhapur, Hyderabad including Buildings 1A–9, Building 21, Cyber Pearl I & II, Deloitte, HSBC, and Avasa.',
    verifiedCompanies: ['Deloitte', 'HSBC', 'Amazon', 'Qualcomm', 'Accenture', 'TCS'],
    dataNote:
      'Footprints, building names, and road network sourced directly from OpenStreetMap.',
  },
  {
    id: 'hinjewadi-pune',
    name: 'Hinjewadi Rajiv Gandhi Infotech Park',
    shortName: 'Hinjewadi Pune',
    city: 'Pune',
    area: 'Phase III',
    address: 'Rajiv Gandhi Infotech Park Phase III, Hinjewadi, Pune 411057',
    lat: 18.5804,
    lng: 73.6908,
    brandColor: '#b45309',
    description:
      'Real-footprint 3D map of Hinjewadi Phase III in western Pune featuring TCS Sahyadri Park 2, Rajgad, Tower 2, Maan & Maan MIDC Metro stations, Bharati Bazaar, and the surrounding 20–36 floor Phase III high-rise skyline.',
    verifiedCompanies: ['Tech Mahindra', 'Infosys', 'TCS', 'Wipro', 'Capgemini', 'Cognizant'],
    dataNote:
      'Footprints & street geometry from OpenStreetMap; TCS Sahyadri Park height (up to 9 storeys) from public project filings. Where OSM lacked building:levels tags (defaulting towers to 3 floors), Hinjawadi Phase III residential high-rises and corporate blocks use clearly labeled estimated heights (20–36 fl; broader Hinjawadi reaches 32–43 fl).',
  },
  {
    id: 'sipcot-siruseri-chennai',
    name: 'SIPCOT IT Park — Siruseri & OMR',
    shortName: 'SIPCOT Siruseri',
    city: 'Chennai',
    area: 'OMR IT Corridor',
    address: 'SIPCOT IT Park, Siruseri, OMR, Chennai 603103',
    lat: 12.8267,
    lng: 80.2195,
    brandColor: '#0f766e',
    description:
      'Real-footprint 3D map of SIPCOT Siruseri along Chennai’s OMR corridor including EB1–EB6, Aspire Systems, Nxtra Data Chennai, TCS Industrial Canteen, and CMI campus.',
    verifiedCompanies: ['TCS', 'Aspire Systems', 'Nxtra Data', 'Cognizant', 'HCLTech'],
    dataNote:
      'Footprints, building names, and road network sourced directly from OpenStreetMap.',
  },
];
