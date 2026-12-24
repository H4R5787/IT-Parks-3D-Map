import itplData from './itpl.json';
import manyataData from './manyata.json';
import ecityData from './ecity.json';
import hitecData from './hitec.json';
import hinjewadiData from './hinjewadi.json';
import siruseriData from './siruseri.json';
import { LAZY_OSM_PARKS, type ParkOsmStats } from './loaders';
import type { OsmParkDataset } from '../../types/osmPark';
import { withChunkRetry } from '../../utils/dynamicImportRecovery';

export const OSM_PARK_DATA: Record<string, OsmParkDataset> = {
  'itpl-bangalore': itplData as unknown as OsmParkDataset,
  'manyata-bangalore': manyataData as unknown as OsmParkDataset,
  'electronic-city-bangalore': ecityData as unknown as OsmParkDataset,
  'hitec-city-hyderabad': hitecData as unknown as OsmParkDataset,
  'hinjewadi-pune': hinjewadiData as unknown as OsmParkDataset,
  'sipcot-siruseri-chennai': siruseriData as unknown as OsmParkDataset,
};

const datasetCache: Record<string, OsmParkDataset> = { ...OSM_PARK_DATA };

export function getCachedParkDataset(id: string): OsmParkDataset | null {
  return datasetCache[id] ?? null;
}

export function getParkOsmStats(id: string): ParkOsmStats {
  const eager = datasetCache[id];
  if (eager) {
    return {
      buildings: eager.buildings.features.length,
      named: eager.buildings.features.filter((f) => f.properties.isCore).length,
      roads: eager.roads.features.length,
      walkways: eager.walkways.features.length,
      greens: eager.greens.features.length,
    };
  }
  const lazy = LAZY_OSM_PARKS[id];
  if (lazy) return lazy.stats;
  return { buildings: 0, named: 0, roads: 0, walkways: 0, greens: 0 };
}

export async function loadParkDataset(id: string): Promise<OsmParkDataset> {
  if (datasetCache[id]) return datasetCache[id];
  const lazy = LAZY_OSM_PARKS[id];
  if (!lazy) {
    throw new Error(`No OSM dataset registered for park "${id}"`);
  }
  const loaded = await withChunkRetry(() => lazy.load());
  datasetCache[id] = loaded;
  return loaded;
}

export interface VerifiedParkMeta {
  id: string;
  name: string;
  shortName: string;
  state: string;
  city: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  brandColor: string;
  description: string;
  infrastructure?: string;
  verifiedCompanies: string[];
  dataNote: string;
}

export const REAL_IT_PARKS: VerifiedParkMeta[] = [
  // =========================================================================
  // KARNATAKA — TOP 10 IT PARKS IN BENGALURU (10 Verified)
  // =========================================================================
  {
    id: 'itpl-bangalore',
    name: 'ITPL — International Tech Park Bangalore',
    shortName: 'ITPL Whitefield',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Whitefield',
    address: 'Whitefield Main Rd, Pattandur Agrahara, Bengaluru 560066',
    lat: 12.9854,
    lng: 77.7366,
    brandColor: '#0e7490',
    description:
      'CapitaLand’s flagship 69-acre Whitefield tech park rendered directly over real satellite imagery using exact OpenStreetMap building footprints, floor heights, internal roads, walkways, Park Square Mall, Vivanta Bengaluru, and Pattandur Agrahara Metro Station.',
    infrastructure:
      'Direct Purple Line Metro link (Pattandur Agrahara), Park Square Mall, Vivanta hotel, multi-level car parks, landscaped central plaza, and dedicated Whitefield shuttle loop.',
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
      'Footprints & street geometry from OpenStreetMap; floor configs & NLA from CapitaLand; tenant floors verified via company sites & Zaubacorp. Google & Wipro offices appear in nearby Whitefield outside core ITPL blocks.',
  },
  {
    id: 'manyata-bangalore',
    name: 'Manyata Embassy Business Park',
    shortName: 'Manyata Tech Park',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Nagavara / Outer Ring Road',
    address: 'Outer Ring Road, Nagavara, Bengaluru 560045',
    lat: 13.046,
    lng: 77.6203,
    brandColor: '#1d4ed8',
    description:
      'Real-footprint 3D map of Embassy Manyata Business Park along Bengaluru’s Outer Ring Road featuring Aspen, Banyan, Cedar, Cypress, Ebony, Elm, Eucalyptus (ANZ), Gulmohar, Hazel, Hubs 1–4, and Hilton hotels.',
    infrastructure:
      '121-acre SEZ/non-SEZ campus with Hilton Bengaluru & Convention Centre, multi-level parking decks, food courts, and direct Hebbal–ORR arterial access.',
    verifiedCompanies: ['ANZ', 'IBM', 'Cognizant', 'Philips', 'Target', 'Nokia'],
    dataNote:
      'Footprints, building names, heights, and internal road network sourced directly from OpenStreetMap.',
  },
  {
    id: 'electronic-city-bangalore',
    name: 'Electronic City Phase 1',
    shortName: 'Electronic City',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Hosur Road',
    address: 'Hosur Road, Electronic City Phase 1, Bengaluru 560100',
    lat: 12.8466,
    lng: 77.6638,
    brandColor: '#0369a1',
    description:
      'Real-footprint 3D layout of Electronic City Phase 1 along Hosur Road covering Infosys campus blocks, Lotus Food Court, ELCIA, IIIT Bangalore, and surrounding IT towers.',
    infrastructure:
      'Elevated Hosur Road Expressway access, Yellow Line Metro corridor, ELCIA smart-township utilities, campus cafeterias, and dedicated pedestrian walkways.',
    verifiedCompanies: ['Infosys', 'Wipro', 'Tech Mahindra', 'HPE', 'Siemens'],
    dataNote:
      'Footprints, building names, and road network sourced directly from OpenStreetMap.',
  },
  {
    id: 'embassy-techvillage-blr',
    name: 'Embassy TechVillage',
    shortName: 'Embassy TechVillage',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Devarabisanahalli / ORR',
    address: 'Outer Ring Road, Devarabisanahalli, Bellandur, Bengaluru 560103',
    lat: 12.9299,
    lng: 77.6947,
    brandColor: '#2563eb',
    description:
      'Major Grade-A integrated IT campus along the Marathahalli–Sarjapur Outer Ring Road corridor rendered with real OpenStreetMap building polygons, internal loops, and landscaped courtyards.',
    infrastructure:
      'Central retail & food atrium, multi-tier parking, LEED Platinum towers, landscaped sports/recreation courts, and ORR bus-bay frontage.',
    verifiedCompanies: [
      'Cisco Systems',
      'Wells Fargo',
      'Flipkart',
      'Sony',
      'EXL Service',
      "Moody's Analytics",
      'CitiusTech',
      'Xiaomi',
      'KPMG',
      'Seagate',
      'Quest Global',
      'WeWork',
    ],
    dataNote:
      'Footprints, roads, and green spaces sourced from OpenStreetMap. Heights without explicit OSM tags are estimated from footprint size and office typology.',
  },
  {
    id: 'embassy-golflinks-blr',
    name: 'Embassy GolfLinks Business Park',
    shortName: 'Embassy GolfLinks',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Domlur / Intermediate Ring Rd',
    address: 'Intermediate Ring Road, Domlur, Bengaluru 560071',
    lat: 12.9509,
    lng: 77.6396,
    brandColor: '#0d9488',
    description:
      '65-acre office park beside Karnataka Golf Association featuring curved glass office blocks, Hilton Bangalore Embassy GolfLinks, and landscaped avenues mapped from OpenStreetMap.',
    infrastructure:
      'Adjoining KGA golf course, Hilton Hotel & serviced residences, multi-level parking, pedestrian sky-plazas, and rapid access to Indiranagar & Koramangala.',
    verifiedCompanies: [
      'IBM India',
      'Microsoft',
      'Goldman Sachs',
      'J.P. Morgan',
      'Target',
      'PwC',
      'Yahoo',
      'Fidelity Investments',
      'McAfee',
      'Dell',
    ],
    dataNote:
      'Footprints, roads, and green spaces sourced from OpenStreetMap. Untapped height tags are estimated from footprint dimensions.',
  },
  {
    id: 'bagmane-tech-park-blr',
    name: 'Bagmane Tech Park',
    shortName: 'Bagmane Tech Park',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'C.V. Raman Nagar',
    address: 'Byrasandra, C.V. Raman Nagar, Bengaluru 560093',
    lat: 12.9786,
    lng: 77.6611,
    brandColor: '#0284c7',
    description:
      'Major east-central Bengaluru tech park built beside Byrasandra Lake with multiple glass towers (Laurel, Tridib, Lakeview, Olympus) captured directly from OpenStreetMap.',
    infrastructure:
      'Lakeside pedestrian frontage, internal shuttle roads, multi-level parking, food courts, and proximity to Baiyappanahalli Metro terminal.',
    verifiedCompanies: [
      'Oracle India',
      'Texas Instruments',
      'Boeing India',
      'Alstom',
      'Volvo Group IT',
      'Qualcomm India',
      'Nike India',
      'Grant Thornton',
      'PwC India',
      'Informatica',
    ],
    dataNote:
      'Footprints, roads, and lakefront greens sourced from OpenStreetMap. Heights lacking explicit OSM tags are estimated by office footprint size.',
  },
  {
    id: 'prestige-tech-park-blr',
    name: 'Prestige Tech Park',
    shortName: 'Prestige Tech Park',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Kadubeesanahalli / ORR',
    address: 'Marathahalli–Sarjapur Outer Ring Rd, Kadubeesanahalli, Bengaluru 560103',
    lat: 12.942,
    lng: 77.6904,
    brandColor: '#4f46e5',
    description:
      'Multi-phase ORR commercial hub (Jupiter, Mercury, Saturn, Neptune, and Electra blocks) rendered with exact OpenStreetMap building outlines and landscaped internal streets.',
    infrastructure:
      'Direct ORR frontage, multi-level basement & deck parking, executive lounges, WeWork/Awfis flex hubs, and central cafeteria courts.',
    verifiedCompanies: [
      'Google',
      'Nutanix',
      'Guidewire Software',
      'Amadeus Labs',
      'Radisys India',
      'CoinSwitch',
      'Envestnet Yodlee',
      'Standard Chartered',
      'PwC',
      'Capgemini Engineering',
      'Altair',
      'ANSYS',
      'Thermo Fisher',
    ],
    dataNote:
      'Footprints and internal road network sourced from OpenStreetMap. Untapped OSM height tags are estimated from footprint scale.',
  },
  {
    id: 'rmz-ecoworld-blr',
    name: 'RMZ Ecoworld',
    shortName: 'RMZ Ecoworld',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Bellandur / ORR',
    address: 'Devarabisanahalli, Bellandur, Outer Ring Rd, Bengaluru 560103',
    lat: 12.9258,
    lng: 77.6867,
    brandColor: '#0f766e',
    description:
      '80-acre Grade-A business campus along Outer Ring Road featuring The Bay retail plaza, landscaped amphitheater, and modern glass campuses over real satellite imagery.',
    infrastructure:
      'The Bay F&B retail promenade, LEED Gold buildings, EV charging bays, pedestrian-first landscaped spine, and high-capacity basement parking.',
    verifiedCompanies: [
      'Honeywell',
      'KPMG GDC',
      'Tech Mahindra',
      'Standard Chartered GBS',
      'Morgan Stanley',
      'EPAM Systems',
      'D.E. Shaw',
      'SAP India',
      'Optum',
      'Virtusa',
    ],
    dataNote:
      'Footprints, walkways, and green spaces sourced from OpenStreetMap. Building heights without OSM tags are estimated from office footprint size.',
  },
  {
    id: 'cessna-business-park-blr',
    name: 'Cessna Business Park',
    shortName: 'Cessna Business Park',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Kadubeesanahalli / ORR',
    address: 'Sarjapur–Marathahalli Outer Ring Rd, Kadubeesanahalli, Bengaluru 560103',
    lat: 12.9345,
    lng: 77.6945,
    brandColor: '#0369a1',
    description:
      'Prominent ORR IT park known for Cisco’s flagship India campus and multiple Grade-A multi-tenant towers mapped straight from OpenStreetMap.',
    infrastructure:
      'Connected skywalks, on-site hospitality & dining courts, multi-tier parking, and direct access to Bellandur–Marathahalli ORR corridor.',
    verifiedCompanies: [
      'Cisco Systems',
      'Juniper Networks',
      'Salesforce',
      'Amdocs',
      'Publicis Sapient',
      'Walmart Global Tech',
      'InMobi',
      'Sophos',
      'Yokogawa',
    ],
    dataNote:
      'Footprints and internal roads sourced from OpenStreetMap. Heights lacking explicit OSM tags are estimated from building typology.',
  },
  {
    id: 'global-village-blr',
    name: 'Sattva Global City (Global Village Tech Park)',
    shortName: 'Global Village Tech Park',
    state: 'Karnataka',
    city: 'Bengaluru',
    area: 'Kengeri / Mysore Road',
    address: 'RVCE Post, Mysore Road, Pattanagere, Bengaluru 560059',
    lat: 12.9197,
    lng: 77.5005,
    brandColor: '#15803d',
    description:
      'Expansive 120-acre south-west Bengaluru tech park adjacent to RVCE and Pattanagere Metro Station, rendered with real OpenStreetMap campus footprints and internal boulevards.',
    infrastructure:
      'Direct Purple Line Metro connectivity (Pattanagere), green pedestrian campus boulevards, multi-level parking, food courts, and IT SEZ utilities.',
    verifiedCompanies: [
      'LTIMindtree',
      'Mphasis',
      'NTT Data Services',
      'Capgemini',
      'Textron India',
      'Sonata Software',
      'Northern Trust',
      'Tietoevry',
    ],
    dataNote:
      'Footprints, roads, and green areas sourced from OpenStreetMap. Heights without explicit OSM tags are estimated from building footprints.',
  },

  // =========================================================================
  // TELANGANA — HYDERABAD (3 Verified)
  // =========================================================================
  {
    id: 'hitec-city-hyderabad',
    name: 'HITEC City & Mindspace Park',
    shortName: 'HITEC City HYD',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Madhapur / Raheja Mindspace',
    address: 'Mindspace Madhapur Rd, HITEC City, Hyderabad 500081',
    lat: 17.445,
    lng: 78.3788,
    brandColor: '#15803d',
    description:
      'Real-footprint 3D map of Raheja Mindspace IT Park in Madhapur, Hyderabad including Buildings 1A–9, Building 21, Cyber Pearl I & II, Deloitte, HSBC, and Avasa.',
    infrastructure:
      'Blue Line Metro (Raidurg & HITEC City), skywalks, hotels, landscaped circular spine road, and high-density underground parking.',
    verifiedCompanies: ['Deloitte', 'HSBC', 'Amazon', 'Qualcomm', 'Accenture', 'TCS'],
    dataNote:
      'Footprints, building names, and road network sourced directly from OpenStreetMap.',
  },
  {
    id: 'dlf-cyber-city-hyd',
    name: 'DLF Cyber City Hyderabad',
    shortName: 'DLF Cyber City HYD',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Gachibowli',
    address: 'Gachibowli–Miyapur Rd, APHB Colony, Gachibowli, Hyderabad 500032',
    lat: 17.4359,
    lng: 78.3417,
    brandColor: '#0e7490',
    description:
      'Large multi-block IT SEZ campus in Gachibowli featuring Towers 1–3, central dining plazas, and surrounding Financial District road geometry from OpenStreetMap.',
    infrastructure:
      'Direct Outer Ring Road proximity, integrated retail/food promenade, multi-level car parks, and backup district cooling.',
    verifiedCompanies: ['Genpact', 'Cognizant', 'Collins Aerospace', 'Zensar', 'FactSet'],
    dataNote:
      'Footprints and street geometry sourced from OpenStreetMap. Missing height tags are estimated from footprint scale.',
  },
  {
    id: 'waverock-hyd',
    name: 'WaveRock SEZ',
    shortName: 'WaveRock SEZ',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Nanakramguda / Financial District',
    address: 'TSIIC IT/ITES SEZ, Nanakramguda, Hyderabad 500008',
    lat: 17.4187,
    lng: 78.3468,
    brandColor: '#166534',
    description:
      'Flagship Financial District SEZ complex beside Nehru Outer Ring Road in Nanakramguda, rendered with exact OpenStreetMap building footprints and road links.',
    infrastructure:
      'Immediate ORR Exit 1 access, multi-tier parking, on-site amphitheater & dining concourse, and LEED Platinum certification.',
    verifiedCompanies: ['Apple', 'Accenture', 'GAP', 'Qualcomm', 'TCS', 'DBS Bank', 'DuPont', 'Honeywell'],
    dataNote:
      'Footprints and road geometry sourced from OpenStreetMap. Heights lacking explicit OSM tags are estimated from footprint scale.',
  },

  // =========================================================================
  // MAHARASHTRA — PUNE, NAVI MUMBAI & MUMBAI (5 Verified)
  // =========================================================================
  {
    id: 'hinjewadi-pune',
    name: 'Hinjewadi Rajiv Gandhi Infotech Park',
    shortName: 'Hinjewadi Pune',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Phase III',
    address: 'Rajiv Gandhi Infotech Park Phase III, Hinjewadi, Pune 411057',
    lat: 18.5804,
    lng: 73.6908,
    brandColor: '#b45309',
    description:
      'Real-footprint 3D map of Hinjewadi Phase III in western Pune featuring TCS Sahyadri Park 2, Rajgad, Tower 2, Maan & Maan MIDC Metro stations, Bharati Bazaar, and the surrounding 20–36 floor Phase III high-rise skyline.',
    infrastructure:
      'Pune Metro Line 3 corridor (Maan & Phase III stations), internal MIDC arterial grid, food courts, and high-rise mixed residential backdrop.',
    verifiedCompanies: ['Tech Mahindra', 'Infosys', 'TCS', 'Wipro', 'Capgemini', 'Cognizant'],
    dataNote:
      'Footprints & street geometry from OpenStreetMap; TCS Sahyadri Park height (up to 9 storeys) from public project filings. Where OSM lacked building:levels tags, Hinjawadi Phase III towers use clearly labeled estimated heights (20–36 fl).',
  },
  {
    id: 'magarpatta-pune',
    name: 'Magarpatta Cybercity',
    shortName: 'Magarpatta Cybercity',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Hadapsar',
    address: 'Magarpatta City, Hadapsar, Pune 411013',
    lat: 18.5157,
    lng: 73.9272,
    brandColor: '#b45309',
    description:
      'Integrated township IT park in eastern Pune built around Aditi Garden and 16 curved Cybercity office towers mapped directly from OpenStreetMap.',
    infrastructure:
      'Walk-to-work township grid, central 25-acre Aditi Garden, Seasons & Amanora malls nearby, dedicated cycling paths, and solar power initiatives.',
    verifiedCompanies: ['Accenture', 'Amdocs', 'HCLTech', 'Mphasis', 'Red Hat', 'John Deere', 'Tata Elxsi'],
    dataNote:
      'Footprints, park lawns, and road network sourced from OpenStreetMap. Untapped height tags are estimated from footprint scale.',
  },
  {
    id: 'eon-free-zone-pune',
    name: 'EON Free Zone Kharadi',
    shortName: 'EON Free Zone',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Kharadi',
    address: 'EON Free Zone Rd, Kharadi, Pune 411014',
    lat: 18.5515,
    lng: 73.9348,
    brandColor: '#c2410c',
    description:
      '57-acre SEZ IT hub in eastern Pune’s Kharadi corridor featuring 5 radial glass clusters mapped from OpenStreetMap.',
    infrastructure:
      'Clustered radial podiums, central courtyards, multi-level parking, proximity to Pune Airport & World Trade Center Kharadi.',
    verifiedCompanies: ['Barclays', 'Citigroup', 'UBS', 'Allianz', 'Deutsche Bank', 'Veritas', 'Zensar', 'Mphasis'],
    dataNote:
      'Footprints and street network sourced from OpenStreetMap. Heights lacking explicit OSM tags are estimated from footprint size.',
  },
  {
    id: 'mindspace-airoli',
    name: 'Mindspace Airoli East',
    shortName: 'Mindspace Airoli',
    state: 'Maharashtra',
    city: 'Navi Mumbai',
    area: 'Airoli',
    address: 'Thane–Belapur Rd, Airoli, Navi Mumbai 400708',
    lat: 19.1614,
    lng: 73.0021,
    brandColor: '#4338ca',
    description:
      'Major Navi Mumbai IT SEZ park along Thane–Belapur Road with multi-wing glass towers mapped directly from OpenStreetMap.',
    infrastructure:
      'Trans-Harbour railway access (Airoli station), Thane–Belapur Expressway frontage, landscaped internal plazas, and dedicated shuttle bus bays.',
    verifiedCompanies: ['Accenture', 'Capgemini', 'CitiusTech', 'Wipro', 'Sutherland', 'Reliance General'],
    dataNote:
      'Footprints and street geometry sourced from OpenStreetMap. Heights without OSM tags are estimated from office footprint size.',
  },
  {
    id: 'nesco-mumbai',
    name: 'NESCO IT Park Goregaon',
    shortName: 'NESCO IT Park',
    state: 'Maharashtra',
    city: 'Mumbai',
    area: 'Goregaon East',
    address: 'Western Express Hwy, Goregaon East, Mumbai 400063',
    lat: 19.15,
    lng: 72.8563,
    brandColor: '#1d4ed8',
    description:
      'Integrated IT towers and Bombay Exhibition Centre campus along Mumbai’s Western Express Highway rendered from real OpenStreetMap polygons.',
    infrastructure:
      'Western Express Highway & Red Line Metro access, multi-level parking, convention halls, food & retail pavilion, and 24/7 security perimeter.',
    verifiedCompanies: ['KPMG', 'HSBC', 'PwC', 'BlackRock', 'MSCI', 'Ericsson', 'WeWork', 'HERE Technologies'],
    dataNote:
      'Footprints and highway access roads sourced from OpenStreetMap. Untapped height tags are estimated from building footprints.',
  },

  // =========================================================================
  // TAMIL NADU — CHENNAI (3 Verified)
  // =========================================================================
  {
    id: 'sipcot-siruseri-chennai',
    name: 'SIPCOT IT Park — Siruseri & OMR',
    shortName: 'SIPCOT Siruseri',
    state: 'Tamil Nadu',
    city: 'Chennai',
    area: 'OMR IT Corridor',
    address: 'SIPCOT IT Park, Siruseri, OMR, Chennai 603103',
    lat: 12.8267,
    lng: 80.2195,
    brandColor: '#0f766e',
    description:
      'Real-footprint 3D map of SIPCOT Siruseri along Chennai’s OMR corridor including EB1–EB6, Aspire Systems, Nxtra Data Chennai, TCS Industrial Canteen, and CMI campus.',
    infrastructure:
      '1,000-acre planned IT corridor off Old Mahabalipuram Road (OMR), dedicated substation power, wide tree-lined avenues, and TCS Siruseri campus anchor.',
    verifiedCompanies: ['TCS', 'Aspire Systems', 'Nxtra Data', 'Cognizant', 'HCLTech'],
    dataNote:
      'Footprints, building names, and road network sourced directly from OpenStreetMap.',
  },
  {
    id: 'tidel-park-chennai',
    name: 'TIDEL Park Taramani',
    shortName: 'TIDEL Park Chennai',
    state: 'Tamil Nadu',
    city: 'Chennai',
    area: 'Taramani / OMR',
    address: 'No. 4, Rajiv Gandhi Salai, Taramani, Chennai 600113',
    lat: 12.9896,
    lng: 80.2487,
    brandColor: '#0f766e',
    description:
      'Chennai’s iconic gateway IT park along Rajiv Gandhi Salai (OMR), adjacent to Thiruvanmiyur MRTS and IIT Madras Research Park, mapped from OpenStreetMap.',
    infrastructure:
      '12-storey central atrium complex, auditorium, MRTS rail station adjacency, dedicated parking decks, and high-bandwidth fiber gateway.',
    verifiedCompanies: ['TCS', 'Cognizant', 'HCLTech', 'Tech Mahindra', 'Infosys', 'Wipro', 'Verizon', 'Sify', 'FSS'],
    dataNote:
      'Footprints and road geometry sourced from OpenStreetMap. Untapped height tags are estimated from footprint scale.',
  },
  {
    id: 'dlf-ramapuram-chennai',
    name: 'DLF Cyber City Chennai (Ramapuram)',
    shortName: 'DLF Cyber City CHN',
    state: 'Tamil Nadu',
    city: 'Chennai',
    area: 'Ramapuram / Manapakkam',
    address: '1/124, Shivaji Gardens, Mount-Poonamallee Rd, Ramapuram, Chennai 600089',
    lat: 13.0244,
    lng: 80.1772,
    brandColor: '#0e7490',
    description:
      '43-acre integrated IT SEZ along Mount-Poonamallee Road featuring 12 major multi-tenant blocks mapped directly from OpenStreetMap.',
    infrastructure:
      'High-capacity power plant, internal food courts, daycare & fitness centers, multi-level car parks, and Mount-Poonamallee corridor access.',
    verifiedCompanies: [
      'Cognizant',
      'IBM India',
      'TCS',
      'L&T Technology Services',
      'NTT Data',
      'Mphasis',
      'Virtusa',
      'Barclays',
      'BNY Mellon',
      'Sutherland',
      'Boeing India',
      'FourKites',
    ],
    dataNote:
      'Footprints and road geometry sourced from OpenStreetMap. Heights lacking explicit OSM tags are estimated by office footprint size.',
  },

  // =========================================================================
  // HARYANA — GURUGRAM (1 Verified)
  // =========================================================================
  {
    id: 'dlf-cyber-city-ggn',
    name: 'DLF Cyber City Gurugram',
    shortName: 'DLF Cyber City GGN',
    state: 'Haryana',
    city: 'Gurugram',
    area: 'DLF Phase 2 / NH-48',
    address: 'DLF Cyber City, Sector 24, DLF Phase 2, Gurugram 122002',
    lat: 28.4944,
    lng: 77.0906,
    brandColor: '#1e40af',
    description:
      'NCR’s premier Fortune 500 corporate district featuring CyberHub, Gateway Tower, Epitome, and Buildings 5–10 mapped from OpenStreetMap over real satellite imagery.',
    infrastructure:
      'Rapid Metro loop (Cyber City & Belvedere Towers stations), NH-48 expressway frontage, CyberHub dining precinct, and multi-tier underground parking.',
    verifiedCompanies: [
      'Microsoft',
      'Google',
      'IBM',
      'Oracle',
      'SAP',
      'Samsung',
      'Deloitte',
      'PwC',
      'EY',
      'KPMG',
      'Accenture',
      'AmEx',
      'Bank of America',
      'JPMorgan',
      'Nokia',
      'Ericsson',
      'Genpact',
      'Cognizant',
    ],
    dataNote:
      'Footprints, named towers (Gateway Tower, Epitome, 7A–9B), and road network sourced from OpenStreetMap. Heights without OSM tags are estimated.',
  },

  // =========================================================================
  // UTTAR PRADESH — NOIDA & LUCKNOW (2 Verified)
  // =========================================================================
  {
    id: 'advant-navis-noida',
    name: 'Advant Navis Business Park Noida',
    shortName: 'Advant Navis Noida',
    state: 'Uttar Pradesh',
    city: 'Noida',
    area: 'Sector 142 / Expressway',
    address: 'Plot No. 7, Sector 142, Noida–Greater Noida Expy, Noida 201305',
    lat: 28.50085,
    lng: 77.41025,
    brandColor: '#0284c7',
    description:
      'LEED Gold / IGBC Platinum Grade-A business park directly beside Noida Sector 142 Metro Station on the Noida–Greater Noida Expressway.',
    infrastructure:
      'Aqua Line Metro adjacency (Sector 142), multi-level parking, retail/dining podium, and expressway access.',
    verifiedCompanies: ['Samsung', 'KPMG', 'IndiaMART', 'British Council', 'BHEL', 'NEC Technologies', 'WatchGuard'],
    dataNote:
      'Footprints (including Advant Navis & Sector 142 Metro) and road geometry sourced from OpenStreetMap.',
  },
  {
    id: 'hcl-it-city-lucknow',
    name: 'HCL IT City Lucknow',
    shortName: 'HCL IT City Lucknow',
    state: 'Uttar Pradesh',
    city: 'Lucknow',
    area: 'Chak Gajaria / Sultanpur Rd',
    address: 'Chak Gajaria Farms, Sultanpur Rd, Mastemau, Lucknow 226002',
    lat: 26.79179,
    lng: 81.024,
    brandColor: '#0369a1',
    description:
      '100-acre anchor IT SEZ campus on Sultanpur Road near IIIT Lucknow featuring HCL Office, HCL IT-03, and HCL SDC 2 mapped straight from OpenStreetMap.',
    infrastructure:
      'Dedicated SEZ campus roads, training center, solar power generation, recreational grounds, and Sultanpur Road arterial link.',
    verifiedCompanies: ['HCLTech'],
    dataNote:
      'Core HCL campus footprints and roads sourced from OpenStreetMap. Coverage outside main blocks is sparser in OSM.',
  },

  // =========================================================================
  // WEST BENGAL — KOLKATA (1 Verified)
  // =========================================================================
  {
    id: 'dlf-it-park-kolkata',
    name: 'DLF IT Park New Town Kolkata',
    shortName: 'DLF IT Park Kolkata',
    state: 'West Bengal',
    city: 'Kolkata',
    area: 'New Town Action Area I',
    address: 'Major Arterial Rd, Block AF, Action Area I, New Town, Kolkata 700156',
    lat: 22.5711,
    lng: 88.4682,
    brandColor: '#0d9488',
    description:
      'Premier Grade-A IT/ITeS hub in New Town Rajarhat featuring Towers A, B, C and Sify data center infrastructure over real satellite imagery.',
    infrastructure:
      'Major Arterial Road (Biswa Bangla Sarani) frontage, carrier-neutral Sify data center, multi-level parking, and New Town smart-city transit.',
    verifiedCompanies: ['IBM India', 'Tech Mahindra', 'Sify Technologies', 'ERevMax', 'Hyland Software', 'Edifixio', 'GE', 'Vodafone Idea'],
    dataNote:
      'Footprints and street geometry sourced from OpenStreetMap. Untapped height tags are estimated from footprint scale.',
  },

  // =========================================================================
  // KERALA — THIRUVANANTHAPURAM & KOCHI (2 Verified)
  // =========================================================================
  {
    id: 'technopark-tvm',
    name: 'Technopark Thiruvananthapuram',
    shortName: 'Technopark TVM',
    state: 'Kerala',
    city: 'Thiruvananthapuram',
    area: 'Kazhakkoottam',
    address: 'Technopark Campus, Kazhakkoottam, Thiruvananthapuram 695581',
    lat: 8.5584,
    lng: 76.8813,
    brandColor: '#15803d',
    description:
      'India’s first and largest green-campus IT park in Kazhakkoottam featuring Thejaswini, Bhavani, Ganga, Yamuna, and UST/Infosys anchor campuses mapped from OpenStreetMap.',
    infrastructure:
      'NH-66 frontage, landscaped campus lagoons, guest houses, convention center, underground utilities, and Technopark Club facilities.',
    verifiedCompanies: [
      'UST',
      'TCS',
      'Infosys',
      'Oracle',
      'Nissan Digital',
      'EY',
      'IBS Software',
      'Tata Elxsi',
      'Quest Global',
      'Allianz Services',
      'Envestnet',
    ],
    dataNote:
      'Footprints, roads, and green spaces sourced from OpenStreetMap. Heights lacking explicit OSM tags are estimated.',
  },
  {
    id: 'infopark-kochi',
    name: 'Infopark Kochi Phase 1',
    shortName: 'Infopark Kochi',
    state: 'Kerala',
    city: 'Kochi',
    area: 'Kakkanad',
    address: 'Infopark Rd, Kakkanad, Kochi 682042',
    lat: 10.0105,
    lng: 76.3631,
    brandColor: '#047857',
    description:
      'Major waterfront Kerala IT SEZ in Kakkanad featuring Vismaya, Thapasya, Athulya, and Jyothirmaya towers over real satellite imagery.',
    infrastructure:
      'Kadambrayar riverfront campus, Seaport–Airport Road access, dedicated SEZ substation, Water Metro corridor nearby, and landscaped walking trails.',
    verifiedCompanies: ['Cognizant', 'TCS', 'UST', 'Wipro', 'IBS Software', 'Experian'],
    dataNote:
      'Footprints and internal road network sourced from OpenStreetMap. Heights without OSM tags are estimated from footprint scale.',
  },

  // =========================================================================
  // GUJARAT — GANDHINAGAR (1 Verified)
  // =========================================================================
  {
    id: 'gift-city-gujarat',
    name: 'GIFT City Gandhinagar',
    shortName: 'GIFT City IFSC',
    state: 'Gujarat',
    city: 'Gandhinagar',
    area: 'IFSC & SEZ',
    address: 'GIFT One Rd, Gujarat International Finance Tec-City, Gandhinagar 382355',
    lat: 23.1647,
    lng: 72.6802,
    brandColor: '#b45309',
    description:
      'India’s operational International Financial Services Centre (IFSC) featuring GIFT One, GIFT Two, Hiranandani Signature, Brigade Financial Centre, and Pragya Phase 1.',
    infrastructure:
      'District cooling network, automated waste collection, underground utility tunnels, Ahmedabad Metro extension, and Sabarmati riverfront access.',
    verifiedCompanies: [
      'JPMorgan',
      'Standard Chartered',
      'HSBC',
      'Citibank',
      'Deutsche Bank',
      'Bank of America',
      'SBI IFSC',
      'TCS',
      'Cognizant',
      'HCLTech',
      'Oracle',
      'IndiaINX',
    ],
    dataNote:
      'Core tower footprints (GIFT One/Two, Hiranandani Signature, Brigade Financial Centre) and roads sourced from OpenStreetMap; newer under-construction towers are not yet fully digitized in OSM.',
  },

  // =========================================================================
  // CHANDIGARH (UT) — 1 Verified
  // =========================================================================
  {
    id: 'rgctp-chandigarh',
    name: 'Rajiv Gandhi Chandigarh Technology Park',
    shortName: 'IT Park Chandigarh',
    state: 'Chandigarh',
    city: 'Chandigarh',
    area: 'Kishangarh / Phase I–II',
    address: 'RGCTP, Kishangarh, Chandigarh 160101',
    lat: 30.7345,
    lng: 76.8295,
    brandColor: '#0f766e',
    description:
      'Chandigarh’s planned IT/ITeS technology park near Sukhna Lake featuring the Infosys campus, DLF Infocity complex, and Tech Mahindra Phase II plots over real satellite imagery.',
    infrastructure:
      'Planned Sector grid road network, low-rise green campus zoning, dedicated power feeders, and proximity to Chandigarh Airport & Railway Station.',
    verifiedCompanies: [
      'Infosys',
      'Tech Mahindra',
      'Bharti Airtel',
      'Net Solutions',
      'Netsmartz',
      'Winshuttle',
      'eClerx',
      'Kays Harbor',
      'FCS Software',
    ],
    dataNote:
      'OpenStreetMap currently maps the full road network and campus lawns clearly here, while individual building polygons inside RGCTP remain sparsely digitized. Satellite imagery displays the actual built footprints.',
  },

  // =========================================================================
  // ODISHA — BHUBANESWAR (1 Verified)
  // =========================================================================
  {
    id: 'infocity-bhubaneswar',
    name: 'Infocity Bhubaneswar',
    shortName: 'Infocity Bhubaneswar',
    state: 'Odisha',
    city: 'Bhubaneswar',
    area: 'Chandaka / Patia',
    address: 'Infocity Ave, Chandaka Industrial Estate, Bhubaneswar 751024',
    lat: 20.326,
    lng: 85.819,
    brandColor: '#1d4ed8',
    description:
      'Eastern India’s major IT park hub in Patia/Chandaka anchored by Infosys, Wipro, TCS, and LTIMindtree campuses with dense real OpenStreetMap building geometry.',
    infrastructure:
      'Wide Infocity Avenue grid, SEZ power & fiber corridor, proximity to KIIT & Patia commercial district.',
    verifiedCompanies: ['Infosys', 'Wipro', 'TCS', 'LTIMindtree', 'Tech Mahindra', 'Genpact'],
    dataNote:
      'Footprints and street geometry sourced from OpenStreetMap; individual building labels are sparsely tagged inside OSM.',
  },

  // =========================================================================
  // MADHYA PRADESH — INDORE (1 Verified)
  // =========================================================================
  {
    id: 'crystal-it-park-indore',
    name: 'Crystal IT Park Indore',
    shortName: 'Crystal IT Park',
    state: 'Madhya Pradesh',
    city: 'Indore',
    area: 'Bhawarkuan / Khandwa Rd',
    address: 'Ring Rd, Khandwa Rd Junction, Indore 452001',
    lat: 22.685,
    lng: 75.871,
    brandColor: '#7c3aed',
    description:
      'MPSEDC’s flagship IT SEZ complex along Indore’s Ring Road/Khandwa Road junction mapped directly from OpenStreetMap building polygons.',
    infrastructure:
      'Ring Road arterial frontage, dedicated SEZ parking & security, fiber connectivity, and nearby Super Corridor IT expansion link.',
    verifiedCompanies: ['InfoBeans', 'YASH Technologies', 'Systango', 'Worldpay', 'Linkites', 'Hiteshi'],
    dataNote:
      'Footprints and street geometry sourced from OpenStreetMap. Untapped height tags are estimated from footprint scale.',
  },

  // =========================================================================
  // RAJASTHAN — JAIPUR (1 Verified)
  // =========================================================================
  {
    id: 'mahindra-world-city-jaipur',
    name: 'Mahindra World City Jaipur (IT SEZ)',
    shortName: 'MWC Jaipur IT SEZ',
    state: 'Rajasthan',
    city: 'Jaipur',
    area: 'Kalwara / Ajmer Rd',
    address: 'NH-48, Kalwara, Sanganer, Jaipur 302037',
    lat: 26.81,
    lng: 75.6489,
    brandColor: '#be123c',
    description:
      'Integrated multi-product SEZ off NH-48 featuring dedicated IT/ITeS zones anchored by Infosys, Wipro, TCS, and HCLTech over real satellite imagery.',
    infrastructure:
      'Direct NH-48 (Delhi–Mumbai corridor) access, planned wide arterial roads, dedicated power & water utilities, and proximity to Jaipur Ring Road.',
    verifiedCompanies: ['Infosys', 'Wipro', 'TCS', 'HCLTech', 'JCB', 'DHL'],
    dataNote:
      'OpenStreetMap currently maps the SEZ road network here while individual building polygons inside the IT SEZ remain un-digitized. Satellite imagery displays the actual campus layout.',
  },

  // =========================================================================
  // ANDHRA PRADESH — VISAKHAPATNAM (1 Verified)
  // =========================================================================
  {
    id: 'millennium-tower-vizag',
    name: 'Millennium IT Tower (Rushikonda Hill 3)',
    shortName: 'Millennium Tower Vizag',
    state: 'Andhra Pradesh',
    city: 'Visakhapatnam',
    area: 'Rushikonda IT Hill 3',
    address: 'IT SEZ Hill No. 3, Madhurawada, Rushikonda, Visakhapatnam 530048',
    lat: 17.783,
    lng: 83.38,
    brandColor: '#0369a1',
    description:
      'Coastal Andhra’s flagship IT SEZ cluster on Rushikonda Hill No. 3 overlooking the Bay of Bengal, mapped with real OpenStreetMap building polygons and hillside roads.',
    infrastructure:
      'Panoramic coastal hillside campus, IT SEZ utility corridors, Beach Road & NH-16 connectivity, and incubation suites for Fintech Valley firms.',
    verifiedCompanies: ['Fintech Valley Vizag Units', 'IT/ITeS Incubation Hub'],
    dataNote:
      'Footprints, hillside roads, and green reserves sourced from OpenStreetMap. Specific private tenant rosters inside Millennium Tower floors are not publicly enumerated.',
  },
  // =========================================================================
  // KARNATAKA — MYSURU (1 New)
  // =========================================================================
  {
    id: 'infosys-mysuru',
    name: 'Infosys Global Education Center Mysuru',
    shortName: 'Infosys Mysuru',
    state: 'Karnataka',
    city: 'Mysuru',
    area: 'Hebbal Electronic City',
    address: 'Hebbal Electronics City, Hootagalli, Mysuru 570027',
    lat: 12.3614,
    lng: 76.5929,
    brandColor: '#0369a1',
    description:
      'World’s largest corporate university and IT training campus spanning 337 acres in Hebbal Electronic City, featuring the iconic GEC2, Multiplex dome, ILI Building, and landscaped avenues mapped from OpenStreetMap.',
    infrastructure:
      'Residential hostels, employee care centers, amphitheater, multiplex auditorium, cycle fleet network, sports complex, and food courts.',
    verifiedCompanies: ['Infosys'],
    dataNote:
      'Footprints (including Multiplex, GEC2, ILI Building), walkways, and green lawns sourced from OpenStreetMap. Missing height tags are estimated from footprint scale.',
  },

  // =========================================================================
  // TELANGANA — HYDERABAD (4 New → 7 Total)
  // =========================================================================
  {
    id: 'divyasree-orion-hyd',
    name: 'Divyasree Orion & The Skyview Raidurg',
    shortName: 'Divyasree Orion',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Raidurg / Gachibowli',
    address: 'Raidurgam, Serilingampally, Hyderabad 500032',
    lat: 17.4265,
    lng: 78.3779,
    brandColor: '#0f766e',
    description:
      'Flagship Grade-A IT corridor campus cluster spanning Divyasree Orion and My Home/RMZ The Skyview along HITEC City Main Road in Raidurg.',
    infrastructure:
      'LEED Platinum towers, multi-tier parking decks, landscaped central courtyards, direct Old Mumbai Highway & Raidurg Metro corridor access.',
    verifiedCompanies: ['Accenture', 'Wells Fargo', 'Meta', 'Qualcomm', 'DBS Bank', 'EY', 'Infor', 'Providence'],
    dataNote:
      'Footprints, internal roads, and green spaces sourced from OpenStreetMap. Heights lacking explicit OSM tags are estimated from office footprint size.',
  },
  {
    id: 'gar-infobahn-hyd',
    name: 'GAR Infobahn Kokapet',
    shortName: 'GAR Infobahn',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Kokapet / Financial District',
    address: 'Kokapet Village, Gandipet Mandal, Hyderabad 500075',
    lat: 17.4038,
    lng: 78.3206,
    brandColor: '#0284c7',
    description:
      'Multi-tower SEZ IT office park (Laxmi Infobahn) in Kokapet beside Nehru Outer Ring Road in Hyderabad’s western Financial District growth corridor.',
    infrastructure:
      'Direct ORR frontage, multi-level podium parking, food courts, and high-capacity SEZ power infrastructure.',
    verifiedCompanies: ['TCS', 'Honeywell', 'Amazon', 'Capgemini', 'Optum'],
    dataNote:
      'Building footprints and access roads sourced from OpenStreetMap. Heights without explicit OSM tags are estimated.',
  },
  {
    id: 'tcs-synergy-park-hyd',
    name: 'TCS Synergy Park Gachibowli',
    shortName: 'TCS Synergy Park',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Gachibowli / Old Mumbai Hwy',
    address: 'Synergy Park Premises, Old Mumbai Hwy, Gachibowli, Hyderabad 500032',
    lat: 17.4499,
    lng: 78.3508,
    brandColor: '#1d4ed8',
    description:
      'Major TCS delivery campus and neighbouring Grade-A blocks (PSR Prime Towers) adjacent to IIIT Hyderabad and DLF Gachibowli.',
    infrastructure:
      'Dedicated campus internal streets, walkways, cafeterias, multi-level parking, and proximity to Old Mumbai Highway & ORR.',
    verifiedCompanies: ['TCS'],
    dataNote:
      'Campus footprints, pedestrian walkways, and internal roads sourced from OpenStreetMap. Heights lacking OSM tags are estimated.',
  },
  {
    id: 'infosys-pocharam-hyd',
    name: 'Infosys SEZ Campus Pocharam',
    shortName: 'Infosys Pocharam',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Pocharam / Uppal Corridor',
    address: 'Warangal Hwy, Pocharam, Ghatkesar, Hyderabad 500088',
    lat: 17.4485,
    lng: 78.6333,
    brandColor: '#0e7490',
    description:
      'Sprawling eastern Hyderabad IT SEZ campus anchored by Infosys software development blocks near the Secunderabad–Kazipet railway line.',
    infrastructure:
      '450-acre integrated SEZ zone, wide internal boulevards, food courts, employee recreation centers, and proximity to Ghatkesar rail station.',
    verifiedCompanies: ['Infosys'],
    dataNote:
      'Footprints, internal roads, and nearby operational Indian Railways main line sourced from OpenStreetMap.',
  },

  // =========================================================================
  // MAHARASHTRA — MUMBAI, NAVI MUMBAI, PUNE & NAGPUR (5 New → 10 Total)
  // =========================================================================
  {
    id: 'mindspace-malad-mumbai',
    name: 'Mindspace Malad West',
    shortName: 'Mindspace Malad',
    state: 'Maharashtra',
    city: 'Mumbai',
    area: 'Malad West / Link Rd',
    address: 'New Link Rd, Mindspace, Malad West, Mumbai 400064',
    lat: 19.1821,
    lng: 72.8354,
    brandColor: '#4f46e5',
    description:
      'Premier western suburbs commercial & IT park featuring Paradigm A & B towers and surrounding corporate complexes beside Malad West Metro Station.',
    infrastructure:
      'Direct Mumbai Metro Line 2A (Yellow Line — Malad West) access, New Link Road frontage, Inorbit Mall adjacency, and multi-tier parking.',
    verifiedCompanies: ['J.P. Morgan', 'Tech Mahindra', 'Firstsource', 'Concentrix', 'Travelex', 'Smartworks'],
    dataNote:
      'Footprints (including Paradigm A/B) and operational Line 2A Yellow Line Metro geometry sourced from OpenStreetMap.',
  },
  {
    id: 'hiranandani-powai-mumbai',
    name: 'Hiranandani Business Park Powai',
    shortName: 'Hiranandani Powai',
    state: 'Maharashtra',
    city: 'Mumbai',
    area: 'Powai / Hiranandani Gardens',
    address: 'Hiranandani Gardens, Powai, Mumbai 400076',
    lat: 19.1184,
    lng: 72.9137,
    brandColor: '#1e40af',
    description:
      'Integrated township commercial precinct featuring neoclassical Grade-A IT towers (Crisil House, Kensington, Delphi, Spectra) mapped from OpenStreetMap.',
    infrastructure:
      'Walk-to-work township boulevards, JVLR arterial access, retail high-street, hospitality, and dedicated basement parking.',
    verifiedCompanies: ['Deloitte', 'Nomura', 'TCS', 'CRISIL', 'ServiceNow', 'Yotta', 'Schindler'],
    dataNote:
      'Footprints and street grid sourced from OpenStreetMap. Mumbai Metro Line 6 (Pink Line) is under construction and excluded from live train simulation.',
  },
  {
    id: 'mbp-mahape-navi-mumbai',
    name: 'Millennium Business Park Mahape',
    shortName: 'Millennium Park Mahape',
    state: 'Maharashtra',
    city: 'Navi Mumbai',
    area: 'Mahape / Thane–Belapur Rd',
    address: 'Sector 2, Millennium Business Park, Mahape, Navi Mumbai 400710',
    lat: 19.1081,
    lng: 73.0179,
    brandColor: '#0369a1',
    description:
      'Large MIDC-developed IT/ITeS park along Navi Mumbai’s Thane–Belapur industrial and tech corridor rendered with exact OpenStreetMap building polygons.',
    infrastructure:
      'MIDC planned road grid, multi-building IT campus zones, dedicated substation power, and Thane–Belapur Road highway frontage.',
    verifiedCompanies: ['GBIM Technologies', 'Arrk Solutions', 'Hexaware', 'IT/ITeS Units'],
    dataNote:
      'Footprints and roads sourced from OpenStreetMap; individual tenant building labels are sparsely tagged in OSM.',
  },
  {
    id: 'panchshil-yerawada-pune',
    name: 'Panchshil Tech Park One Yerawada',
    shortName: 'Tech Park One Pune',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Yerawada',
    address: '191, Yerawada, Airport Rd, Pune 411006',
    lat: 18.5536,
    lng: 73.892,
    brandColor: '#b45309',
    description:
      'Grade-A commercial IT hub (Towers A–E and neighbouring IBM blocks) along Pune’s Yerawada–Airport corridor mapped directly from OpenStreetMap.',
    infrastructure:
      'Proximity to Pune International Airport & Yerawada Metro corridor, multi-level car parks, dining plazas, and LEED-certified office floors.',
    verifiedCompanies: ['Rocket Software', 'Workday', 'TransUnion', 'Marvell', 'Avalara'],
    dataNote:
      'Footprints (including Panchshil Tech Park One & IBM blocks), roads, and green areas sourced from OpenStreetMap.',
  },
  {
    id: 'mihan-sez-nagpur',
    name: 'MIHAN IT SEZ Nagpur',
    shortName: 'MIHAN SEZ Nagpur',
    state: 'Maharashtra',
    city: 'Nagpur',
    area: 'MIHAN / Wardha Rd',
    address: 'MIHAN Special Economic Zone, Khapri, Nagpur 441108',
    lat: 21.0578,
    lng: 79.028,
    brandColor: '#c2410c',
    description:
      'Central India’s flagship multi-modal Special Economic Zone anchored by TCS, Infosys, HCLTech, and Tech Mahindra campuses south of Nagpur Airport.',
    infrastructure:
      'Direct access to Dr. Babasaheb Ambedkar International Airport, NH-44 corridor, dedicated SEZ power plant, and Nagpur Metro Orange Line feeder.',
    verifiedCompanies: ['TCS', 'Infosys', 'Tech Mahindra', 'HCLTech', 'Hexaware', 'GlobalLogic', 'InfoCepts'],
    dataNote:
      'OpenStreetMap maps the SEZ arterial road grid here while individual building polygons inside MIHAN remain un-digitized. Real satellite imagery displays the actual campus layout.',
  },

  // =========================================================================
  // TAMIL NADU — CHENNAI & COIMBATORE (4 New → 7 Total)
  // =========================================================================
  {
    id: 'olympia-tech-park-chennai',
    name: 'Olympia Tech Park Guindy',
    shortName: 'Olympia Tech Park',
    state: 'Tamil Nadu',
    city: 'Chennai',
    area: 'Guindy / Kathipara',
    address: 'No. 1, SIDCO Industrial Estate, Guindy, Chennai 600032',
    lat: 13.0101,
    lng: 80.2112,
    brandColor: '#0d9488',
    description:
      'Iconic Guindy green-certified IT park cluster (Altius, Cyberspace, Fortius, and neighbouring SKCL Central Square towers) beside Guindy Metro & Suburban stations.',
    infrastructure:
      'Direct Chennai Metro Blue Line (Guindy & Little Mount) and Suburban Rail connectivity, Kathipara flyover access, and multi-level parking.',
    verifiedCompanies: ['HPE', 'Verizon', 'DXC Technology', 'Alight Solutions', 'Celestica', 'Visteon', 'CohnReznick'],
    dataNote:
      'Footprints, SKCL blocks, and operational Chennai Metro Line 1 + Suburban Rail tracks sourced directly from OpenStreetMap.',
  },
  {
    id: 'rmz-millenia-chennai',
    name: 'RMZ Millenia Business Park Perungudi',
    shortName: 'RMZ Millenia CHN',
    state: 'Tamil Nadu',
    city: 'Chennai',
    area: 'Perungudi / OMR',
    address: 'No. 143, Dr. MGR Rd, Kandanchavadi, Perungudi, Chennai 600096',
    lat: 12.967,
    lng: 80.244,
    brandColor: '#0f766e',
    description:
      'Grade-A Brookfield-managed IT campus along Chennai’s OMR corridor featuring modern multi-wing glass blocks rendered over satellite imagery.',
    infrastructure:
      'Direct Rajiv Gandhi Salai (OMR) access, food courts, managed flex-office floors, EV bays, and high-capacity basement parking.',
    verifiedCompanies: ['Tiger Analytics', 'IndiQube', 'Innov8', 'IT/GCC Units'],
    dataNote:
      'Building footprints and internal roads sourced from OpenStreetMap. Missing height tags are estimated from footprint scale.',
  },
  {
    id: 'elcot-sholinganallur-chennai',
    name: 'ELCOT IT Park Sholinganallur',
    shortName: 'ELCOT Sholinganallur',
    state: 'Tamil Nadu',
    city: 'Chennai',
    area: 'Sholinganallur / OMR',
    address: 'ELCOT IT SEZ, Sholinganallur, Chennai 600119',
    lat: 12.9105,
    lng: 80.2268,
    brandColor: '#0e7490',
    description:
      '377-acre state-promoted IT/ITeS SEZ junction along OMR anchored by Wipro, HCLTech, Cognizant, TCS, and Tech Mahindra delivery centers.',
    infrastructure:
      'Major OMR–Medavakkam arterial junction, dedicated SEZ power/water utilities, landscaped buffers, and multi-tier car parks.',
    verifiedCompanies: ['Wipro', 'HCLTech', 'Cognizant', 'TCS', 'Tech Mahindra', 'PayPal'],
    dataNote:
      'Footprints, roads, and green reserves sourced from OpenStreetMap. Chennai Metro Phase 2 is under construction and excluded from live train simulation.',
  },
  {
    id: 'tidel-park-coimbatore',
    name: 'TIDEL Park Coimbatore',
    shortName: 'TIDEL Park CBE',
    state: 'Tamil Nadu',
    city: 'Coimbatore',
    area: 'Villankurichi / ELCOT SEZ',
    address: 'ELCOT SEZ, Aerodrome Post, Vilankurichi Rd, Coimbatore 641014',
    lat: 11.0317,
    lng: 77.0187,
    brandColor: '#047857',
    description:
      'Western Tamil Nadu’s landmark multi-tenant IT/ITeS tower inside the ELCOT SEZ close to Coimbatore International Airport.',
    infrastructure:
      '8-storey central IT complex, airport proximity, fiber gateway, adjacent broad-gauge rail corridor, and auditorium/cafeteria facilities.',
    verifiedCompanies: ['Accenture', 'Bosch', 'Wipro', 'HCLTech', 'Exterro', 'Payoda', 'Skava', 'Personiv'],
    dataNote:
      'Footprints, roads, and adjacent operational Indian Railways line sourced from OpenStreetMap.',
  },

  // =========================================================================
  // HARYANA — GURUGRAM (2 New → 3 Total)
  // =========================================================================
  {
    id: 'candor-sec48-ggn',
    name: 'Candor TechSpace Sector 48 Gurugram',
    shortName: 'Candor Sec 48 GGN',
    state: 'Haryana',
    city: 'Gurugram',
    area: 'Sector 48 / Sohna Rd',
    address: 'Tikri, Sector 48, Sohna Rd, Gurugram 122018',
    lat: 28.4253,
    lng: 77.0312,
    brandColor: '#1d4ed8',
    description:
      '25+ acre campus-style IT/ITeS SEZ on Gurugram’s Sohna Road corridor managed by Brookfield India REIT and mapped from OpenStreetMap.',
    infrastructure:
      'Campus-style green plazas, sports/wellness amenities, food court atrium, dedicated shuttle services, and Sohna Road expressway frontage.',
    verifiedCompanies: ['Cognizant', 'Aon', 'Genpact', 'Evalueserve', 'Colt Technology', 'Marelli', 'Aricent'],
    dataNote:
      'Footprints and internal road network sourced from OpenStreetMap. Missing height tags are estimated from footprint scale.',
  },
  {
    id: 'unitech-cyber-park-ggn',
    name: 'Unitech Cyber Park Sector 39 Gurugram',
    shortName: 'Unitech Cyber Park',
    state: 'Haryana',
    city: 'Gurugram',
    area: 'Sector 39 / NH-48',
    address: 'Durga Colony, Sector 39, Gurugram 122003',
    lat: 28.4434,
    lng: 77.0561,
    brandColor: '#2563eb',
    description:
      'High-density multi-tower IT/ITeS commercial complex near NH-48 and Millennium City Centre surrounded by corporate offices and flex hubs.',
    infrastructure:
      'Multi-tower central plaza, basement parking, NH-48 access, and enterprise flex-workspace operators.',
    verifiedCompanies: ['Regus', 'Awfis', 'IndiQube', 'Innov8', 'IT/ITeS Units'],
    dataNote:
      'Building footprints and surrounding street network sourced from OpenStreetMap.',
  },

  // =========================================================================
  // UTTAR PRADESH — NOIDA (2 New → 4 Total)
  // =========================================================================
  {
    id: 'candor-sec62-noida',
    name: 'Candor TechSpace Sector 62 Noida',
    shortName: 'Candor Sec 62 Noida',
    state: 'Uttar Pradesh',
    city: 'Noida',
    area: 'Sector 62',
    address: 'Block B, Industrial Area, Sector 62, Noida 201309',
    lat: 28.6234,
    lng: 77.3639,
    brandColor: '#0284c7',
    description:
      'Grade-A campus IT/ITeS park in Noida’s established Sector 62 institutional & technology district, including Okaya Center, CDAC, and Tower B.',
    infrastructure:
      'Proximity to Delhi Metro Blue Line (Noida Electronic City / Sec 62), NH-24 expressway access, landscaped lawns, and food courts.',
    verifiedCompanies: ['Barclays', 'Amazon', 'Ericsson', 'Nagarro', 'Paytm', 'Samsung'],
    dataNote:
      'Footprints, named towers (Okaya Center, CDAC, Tower B), and road geometry sourced from OpenStreetMap.',
  },
  {
    id: 'logix-cyber-park-noida',
    name: 'Logix Cyber Park Sector 62 Noida',
    shortName: 'Logix Cyber Park',
    state: 'Uttar Pradesh',
    city: 'Noida',
    area: 'Sector 62 / NH-24',
    address: 'Plot C-28 & 29, Sector 62, Noida 201309',
    lat: 28.6092,
    lng: 77.3443,
    brandColor: '#0369a1',
    description:
      'Multi-tower IT/ITeS complex in Noida Sector 62 adjacent to NH-24 (Delhi–Meerut Expressway) rendered with dense real OpenStreetMap polygons.',
    infrastructure:
      'High-capacity multi-level parking, auditorium, central dining concourse, and rapid Delhi–Noida expressway connectivity.',
    verifiedCompanies: ['Samsung', 'NEC', 'RateGain', 'DXC', 'IT/ITeS Units'],
    dataNote:
      'Footprints and street geometry sourced from OpenStreetMap; individual tower names are sparsely tagged inside OSM.',
  },

  // =========================================================================
  // WEST BENGAL — KOLKATA (2 New → 3 Total)
  // =========================================================================
  {
    id: 'salt-lake-sector-v-kolkata',
    name: 'Salt Lake Sector V IT Hub (Webel)',
    shortName: 'Salt Lake Sector V',
    state: 'West Bengal',
    city: 'Kolkata',
    area: 'Bidhannagar / Sector V',
    address: 'Salt Lake Electronics Complex, Sector V, Bidhannagar, Kolkata 700091',
    lat: 22.5756,
    lng: 88.4289,
    brandColor: '#0d9488',
    description:
      'Eastern India’s historic flagship IT district featuring Webel complexes, Wipro Tower 5, PwC Office, and Meridian Capital beside Salt Lake Sector V Metro Station.',
    infrastructure:
      'Operational Kolkata Metro Green Line (East–West Metro) terminal at Salt Lake Sector V, wide grid roads, fiber exchange, and data centers.',
    verifiedCompanies: ['Cognizant', 'TCS', 'Mindteck', 'Genpact', 'Webskitters', 'Pitangent'],
    dataNote:
      'Footprints (including Wipro Tower 5, PwC Office) and operational East–West Metro Line 2 tracks sourced from OpenStreetMap.',
  },
  {
    id: 'tcs-gitanjali-kolkata',
    name: 'TCS Gitanjali Park New Town',
    shortName: 'TCS Gitanjali Park',
    state: 'West Bengal',
    city: 'Kolkata',
    area: 'New Town Action Area II',
    address: 'Action Area II, New Town, Rajarhat, Kolkata 700156',
    lat: 22.5813,
    lng: 88.4858,
    brandColor: '#0f766e',
    description:
      'Major New Town IT corridor featuring TCS Gitanjali Park alongside Mani Casadona East/West Towers and DLF IT Park II.',
    infrastructure:
      'Planned New Town smart-city boulevards, green parks, solar-integrated campus blocks, and Biswa Bangla Sarani arterial frontage.',
    verifiedCompanies: ['TCS'],
    dataNote:
      'Footprints (including Mani Casadona & DLF IT Park II) and green parks sourced from OpenStreetMap. New Town Orange Line extension is excluded until fully open adjacent to campus.',
  },

  // =========================================================================
  // KERALA — KOZHIKODE (1 New → 3 Total)
  // =========================================================================
  {
    id: 'cyberpark-kozhikode',
    name: 'UL CyberPark & Cyberpark Kozhikode',
    shortName: 'Cyberpark Kozhikode',
    state: 'Kerala',
    city: 'Kozhikode',
    area: 'Nellikode / Thondayad Bypass',
    address: 'Nellikode, Thondayad Bypass, Kozhikode 673016',
    lat: 11.255,
    lng: 75.8285,
    brandColor: '#15803d',
    description:
      'Northern Kerala’s primary IT SEZ hub along the Kozhikode Bypass featuring the LEED Gold UL CyberPark building and surrounding tech blocks.',
    infrastructure:
      'NH-66 Kozhikode Bypass frontage, SEZ fiber & backup power, convention halls, cafeteria, and proximity to Medical College corridor.',
    verifiedCompanies: ['Tata Elxsi', 'QBurst', 'Acodez', 'UL Technology Solutions', 'Netstager', 'Gritstone'],
    dataNote:
      'Footprints (including UL CyberPark) and road geometry sourced from OpenStreetMap.',
  },

  // =========================================================================
  // GUJARAT — GANDHINAGAR (1 New → 2 Total)
  // =========================================================================
  {
    id: 'infocity-gandhinagar',
    name: 'Infocity Gandhinagar',
    shortName: 'Infocity Gandhinagar',
    state: 'Gujarat',
    city: 'Gandhinagar',
    area: 'GH-0 / Sector 7',
    address: 'Infocity, Near GH-0 Circle, Gandhinagar 382007',
    lat: 23.192,
    lng: 72.6343,
    brandColor: '#b45309',
    description:
      'Gujarat’s pioneering planned IT park featuring Towers 1 & 2, Super Malls 1 & 2, Infocity Club, and direct Ahmedabad Metro Yellow Line access.',
    infrastructure:
      'Operational Ahmedabad Metro Phase 2 (Yellow Line — Infocity Station), planned sector grid, STPI center, club & resort facilities.',
    verifiedCompanies: ['TCS', 'Tata Communications', 'STPI', 'Prismetric', 'IT/ITeS Units'],
    dataNote:
      'Footprints (Tower 1, Tower 2, Infocity Club) and operational Ahmedabad Metro Yellow Line tracks sourced directly from OpenStreetMap.',
  },

  // =========================================================================
  // MADHYA PRADESH — INDORE (1 New → 2 Total)
  // =========================================================================
  {
    id: 'super-corridor-indore',
    name: 'Infosys & TCS Super Corridor Indore',
    shortName: 'Super Corridor Indore',
    state: 'Madhya Pradesh',
    city: 'Indore',
    area: 'Super Corridor',
    address: 'Super Corridor Rd, Near Airport, Indore 452005',
    lat: 22.7558,
    lng: 75.8068,
    brandColor: '#7c3aed',
    description:
      'Dedicated greenfield IT SEZ campuses of TCS and Infosys along Indore’s Super Corridor directly served by the operational Indore Metro Yellow Line.',
    infrastructure:
      'Operational Indore Metro Yellow Line (Rani Avanti Bai Lodhi Station), wide Super Corridor expressway, proximity to Indore Airport.',
    verifiedCompanies: ['TCS', 'Infosys'],
    dataNote:
      'Campus footprints and operational Indore Metro Yellow Line viaduct sourced from OpenStreetMap.',
  },

  // =========================================================================
  // RAJASTHAN — JAIPUR (1 New → 2 Total)
  // =========================================================================
  {
    id: 'epip-sitapura-jaipur',
    name: 'EPIP Sitapura IT Park Jaipur',
    shortName: 'EPIP Sitapura Jaipur',
    state: 'Rajasthan',
    city: 'Jaipur',
    area: 'Sitapura Industrial Area',
    address: 'EPIP Phase IV, Sitapura, Tonk Rd, Jaipur 302022',
    lat: 26.7937,
    lng: 75.8459,
    brandColor: '#be123c',
    description:
      'Jaipur’s major software export zone inside the Export Promotion Industrial Park (Sitapura) along Tonk Road.',
    infrastructure:
      'Tonk Road arterial access, RIICO Software Complex, dedicated industrial power feeders, and proximity to Jaipur Airport.',
    verifiedCompanies: ['Metacube', 'Pratham Software', 'DSL Infosys', 'AnkTech'],
    dataNote:
      'Footprints and street grid sourced from OpenStreetMap; individual tenant labels are sparsely tagged in OSM.',
  },

  // =========================================================================
  // ANDHRA PRADESH — VIJAYAWADA (1 New → 2 Total)
  // =========================================================================
  {
    id: 'medha-it-tower-vijayawada',
    name: 'Medha IT Tower Vijayawada (Gannavaram)',
    shortName: 'Medha IT Tower VJA',
    state: 'Andhra Pradesh',
    city: 'Vijayawada',
    area: 'Kesarapalli / Gannavaram',
    address: 'Opp. Vijayawada Intl Airport, Kesarapalli, Gannavaram 521102',
    lat: 16.5332,
    lng: 80.8016,
    brandColor: '#0369a1',
    description:
      'Landmark APIIC IT/ITeS SEZ tower directly opposite Vijayawada International Airport in Kesarapalli, serving coastal Andhra’s tech corridor.',
    infrastructure:
      'Airport frontage along NH-16, managed coworking suites (iSprout), dedicated parking, and fiber connectivity.',
    verifiedCompanies: ['HCL', 'Tech Mahindra', 'iSprout', 'Inflocuris'],
    dataNote:
      'Footprints and roads sourced from OpenStreetMap; individual building labels are sparsely tagged in OSM.',
  },

  // =========================================================================
  // PUNJAB — MOHALI (NEW STATE)
  // =========================================================================
  {
    id: 'quarkcity-mohali',
    name: 'QuarkCity IT SEZ Mohali',
    shortName: 'QuarkCity Mohali',
    state: 'Punjab',
    city: 'Mohali',
    area: 'Sector 74 / Phase VIII-B',
    address: 'A-40A, Industrial Focal Point, Phase VIII Ext, Mohali 160059',
    lat: 30.7142,
    lng: 76.7083,
    brandColor: '#4338ca',
    description:
      'Punjab’s flagship integrated IT/ITeS Special Economic Zone and Landmark Plaza township hub in Mohali’s Tricity corridor.',
    infrastructure:
      'Multi-tenant Landmark Plaza towers, SEZ power & fiber redundancy, fitness & dining concourses, and Chandigarh Airport corridor access.',
    verifiedCompanies: ['Infosys', 'FIS', 'Alorica', 'Emerson', 'Evry', 'Bunge', 'Maropost'],
    dataNote:
      'Footprints and road network sourced from OpenStreetMap; individual corporate block names are sparsely tagged in OSM.',
  },

  // =========================================================================
  // UTTARAKHAND — DEHRADUN (NEW STATE)
  // =========================================================================
  {
    id: 'it-park-dehradun',
    name: 'Doon IT Park Dehradun',
    shortName: 'IT Park Dehradun',
    state: 'Uttarakhand',
    city: 'Dehradun',
    area: 'Sahastradhara Rd',
    address: 'IT Park, Sahastradhara Rd, Kulhan, Dehradun 248013',
    lat: 30.363,
    lng: 78.0852,
    brandColor: '#0f766e',
    description:
      'SIIDCUL & STPI-promoted IT/ITeS technology park nestled along Sahastradhara Road in the Doon Valley.',
    infrastructure:
      'State STPI gateway & incubation hub, low-density green Himalayan foothill zoning, and dedicated campus road network.',
    verifiedCompanies: ['Ramtech Software', 'FCS Software', 'Koenig Solutions', 'Cynoteck', 'Rubico IT'],
    dataNote:
      'OpenStreetMap maps the IT Park road layout clearly here while individual building footprints remain un-digitized. Satellite imagery displays the actual buildings.',
  },

  // =========================================================================
  // GOA — VERNA (NEW STATE)
  // =========================================================================
  {
    id: 'verna-it-park-goa',
    name: 'Verna Electronic City & IT Hub Goa',
    shortName: 'Verna IT Hub Goa',
    state: 'Goa',
    city: 'Verna',
    area: 'Verna Industrial Estate',
    address: 'Phase IV, Verna Industrial Estate, Salcete, South Goa 403722',
    lat: 15.373,
    lng: 73.9272,
    brandColor: '#047857',
    description:
      'Goa’s premier electronics, software, and IT/ITeS industrial estate located between Panaji, Margao, and Dabolim Airport.',
    infrastructure:
      'NH-66 highway frontage, proximity to Dabolim Airport, industrial power/fiber corridors, and green plateau surroundings.',
    verifiedCompanies: ['Open Destinations', 'Smartlink', 'D-Link', 'Goa IT/Electronics Units'],
    dataNote:
      'Footprints and road geometry sourced from OpenStreetMap.',
  },

  // =========================================================================
  // TELANGANA — HYDERABAD (3 New → 10 Total)
  // =========================================================================
  {
    id: 'raheja-mindspace-pocharam-hyd',
    name: 'Raheja Mindspace IT Park Pocharam',
    shortName: 'Mindspace Pocharam',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Pocharam / Uppal Corridor',
    address: 'Pocharam Village, Ghatkesar Mandal, Medchal–Malkajgiri, Hyderabad 500088',
    lat: 17.4475,
    lng: 78.6732,
    brandColor: '#0e7490',
    description:
      'Eastern Hyderabad SEZ IT park along the Warangal Highway corridor near Infosys Pocharam and Ghatkesar railway station.',
    infrastructure:
      'Adjacent Secunderabad–Kazipet Indian Railways corridor (Ghatkesar), Warangal Highway (NH-163) access, and planned SEZ arterial grid.',
    verifiedCompanies: ['TCS', 'Infosys', 'Raheja IT/ITeS Units'],
    dataNote:
      'OpenStreetMap maps the road layout and nearby operational Indian Railways line here while individual building polygons remain un-digitized. Satellite imagery displays the actual campus.',
  },
  {
    id: 'phoenix-centaurus-hyd',
    name: 'Phoenix Centaurus & IT Corridor Nanakramguda',
    shortName: 'Phoenix Centaurus',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Nanakramguda / Financial District',
    address: 'Financial District, Nanakramguda, Hyderabad 500032',
    lat: 17.4262,
    lng: 78.3411,
    brandColor: '#1d4ed8',
    description:
      'Grade-A Financial District commercial cluster in Nanakramguda near WaveRock and the Nehru Outer Ring Road IT spine.',
    infrastructure:
      'Direct ORR frontage, LEED-certified high-rise towers, landscaped plazas, pedestrian walkways, and multi-tier basement parking.',
    verifiedCompanies: ['Microsoft', 'Amazon', 'Qualcomm', 'Phoenix Tech Units'],
    dataNote:
      'Footprints, pedestrian walkways, and green lawns sourced from OpenStreetMap. Missing height tags are estimated from footprint scale.',
  },
  {
    id: 'meenakshi-tech-park-hyd',
    name: 'Meenakshi Tech Park & Gachibowli IT Cluster',
    shortName: 'Meenakshi Tech Park',
    state: 'Telangana',
    city: 'Hyderabad',
    area: 'Gachibowli / Madhapur',
    address: 'HITEC City Rd, Gachibowli–Madhapur Corridor, Hyderabad 500081',
    lat: 17.4436,
    lng: 78.3693,
    brandColor: '#0f766e',
    description:
      'Dense IT/ITeS corporate hub between Madhapur and Gachibowli featuring multi-tenant office towers mapped directly from OpenStreetMap.',
    infrastructure:
      'Arterial IT corridor frontage, proximity to HITEC City & Raidurg Metro links, multi-level car parks, and retail dining suites.',
    verifiedCompanies: ['Deloitte', 'TCS', 'Tech Mahindra', 'Meenakshi Units'],
    dataNote:
      'Footprints and internal road geometry sourced from OpenStreetMap. Heights lacking explicit OSM tags are estimated.',
  },

  // =========================================================================
  // MAHARASHTRA — PUNE, NAVI MUMBAI, THANE & MUMBAI (10 New → 20 Total)
  // =========================================================================
  {
    id: 'wtc-kharadi-pune',
    name: 'World Trade Center Kharadi Pune',
    shortName: 'WTC Kharadi Pune',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Kharadi',
    address: 'Fountain Rd, Kharadi, Pune 411014',
    lat: 18.5519,
    lng: 73.9486,
    brandColor: '#b45309',
    description:
      'Landmark Panchshil-developed World Trade Center commercial and IT complex beside EON Free Zone in eastern Pune’s Kharadi IT corridor.',
    infrastructure:
      'Four interconnected Grade-A towers, central retail & dining boulevard, multi-level parking, and proximity to Pune Airport.',
    verifiedCompanies: ['ZS Associates', 'Hyundai Motor India', 'POSCO', 'WeWork', 'ICICI Bank', 'HDFC Bank'],
    dataNote:
      'Footprints, named towers, and street network sourced from OpenStreetMap. Missing height tags are estimated from footprint scale.',
  },
  {
    id: 'giga-space-pune',
    name: 'Giga Space IT Park Viman Nagar',
    shortName: 'Giga Space Pune',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Viman Nagar',
    address: 'Nagar Rd, Viman Nagar, Pune 411014',
    lat: 18.5635,
    lng: 73.9182,
    brandColor: '#c2410c',
    description:
      'Established multi-building IT/ITeS campus along Pune’s Viman Nagar–Ahmednagar Road corridor close to Pune International Airport.',
    infrastructure:
      'Airport proximity, Phoenix Marketcity adjacency, food courts, fitness hubs, and multi-tier basement parking.',
    verifiedCompanies: ['GlobalLogic', 'Tech Mahindra', 'Nielsen India', 'Evosys', 'Danieli'],
    dataNote:
      'Footprints, named blocks, and internal roads sourced from OpenStreetMap.',
  },
  {
    id: 'cerebrum-it-park-pune',
    name: 'Cerebrum IT Park Kalyani Nagar',
    shortName: 'Cerebrum IT Park',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Kalyani Nagar',
    address: 'Kumar City Rd, Kalyani Nagar, Pune 411014',
    lat: 18.5446,
    lng: 73.9106,
    brandColor: '#ea580c',
    description:
      'Prominent Kalyani Nagar IT campus (B1–B3 towers) near Mula–Mutha Riverfront and the operational Pune Metro Aqua Line at Kalyani Nagar.',
    infrastructure:
      'Direct Pune Metro Line 2 (Aqua Line — Kalyani Nagar) access, landscaped podiums, multi-level car parks, and retail atrium.',
    verifiedCompanies: ['Capgemini', 'Johnson Controls', 'Cybage', 'IntraEdge', 'EFC'],
    dataNote:
      'Footprints and operational Pune Metro Line 2 (Aqua Line) corridor sourced directly from OpenStreetMap.',
  },
  {
    id: 'commerzone-yerawada-pune',
    name: 'Commerzone IT Park Yerawada',
    shortName: 'Commerzone Yerawada',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Yerawada / Jail Rd',
    address: 'Samrat Ashok Path, Yerawada, Pune 411006',
    lat: 18.562,
    lng: 73.884,
    brandColor: '#d97706',
    description:
      '25-acre LEED-certified IT park in Yerawada housing global banks, semiconductor leaders, and enterprise software centres mapped from OpenStreetMap.',
    infrastructure:
      'Campus green plazas, EV charging stations, multi-level parking decks, food courts, and quick Pune Airport connectivity.',
    verifiedCompanies: ['UBS', 'NVIDIA', 'BNY Mellon', 'TCS', 'Barclays', 'BP', 'Cadence', 'John Deere'],
    dataNote:
      'Footprints, named buildings, and road geometry sourced from OpenStreetMap.',
  },
  {
    id: 'panchshil-balewadi-pune',
    name: 'Panchshil Business Park & Balewadi High Street',
    shortName: 'Balewadi Tech Park',
    state: 'Maharashtra',
    city: 'Pune',
    area: 'Balewadi / Baner',
    address: 'Balewadi High St, Baner–Balewadi, Pune 411045',
    lat: 18.5608,
    lng: 73.7792,
    brandColor: '#9a3412',
    description:
      'Western Pune’s major corporate IT hub along Balewadi High Street featuring Cummins India campus and Panchshil towers beside Pune Metro Line 3.',
    infrastructure:
      'Operational Pune Metro Line 3 (Pink Line — Balewadi Phata station, opened Nov 2026), Mumbai–Pune Expressway proximity, dining high-street, and LEED towers.',
    verifiedCompanies: ['Cummins India', 'Veritas', 'Qualys', 'T-Systems', 'Siemens', 'Nutanix', 'Marvell'],
    dataNote:
      'Dense footprints, named blocks, and operational Pune Metro Line 3 (Pink Line) corridor sourced from OpenStreetMap.',
  },
  {
    id: 'rupa-renaissance-navi-mumbai',
    name: 'Rupa Renaissance Business Park Juinagar',
    shortName: 'Rupa Renaissance',
    state: 'Maharashtra',
    city: 'Navi Mumbai',
    area: 'Juinagar / Turbhe',
    address: 'MIDC Industrial Area, Juinagar, Navi Mumbai 400705',
    lat: 19.0758,
    lng: 73.0163,
    brandColor: '#4338ca',
    description:
      'Modern Grade-A IT/ITeS tower complex near Thane–Belapur Road and the Navi Mumbai Trans-Harbour railway corridor.',
    infrastructure:
      'Operational Trans-Harbour Line railway proximity, Thane–Belapur Road frontage, multi-level podium parking, and managed workspaces.',
    verifiedCompanies: ['Regus', 'Capgemini', 'MNC IT/ITeS Units'],
    dataNote:
      'Footprints and operational Trans-Harbour Line rail corridor sourced from OpenStreetMap.',
  },
  {
    id: 'gcorp-tech-park-thane',
    name: 'G Corp Tech Park Thane',
    shortName: 'G Corp Tech Park',
    state: 'Maharashtra',
    city: 'Thane',
    area: 'Kasarvadavali / Ghodbunder Rd',
    address: 'Ghodbunder Rd, Kasarvadavali, Thane West 400615',
    lat: 19.2662,
    lng: 72.9818,
    brandColor: '#4f46e5',
    description:
      'Prominent multi-tower IT/BFSI commercial campus on Thane’s Ghodbunder Road corridor serving northern MMR tech employers.',
    infrastructure:
      'Ghodbunder Road arterial access, podium parking, backup power systems, and retail dining suites.',
    verifiedCompanies: ['TCS', 'Wipro', 'IT/BFSI Corporate Units'],
    dataNote:
      'Footprints and street geometry sourced from OpenStreetMap.',
  },
  {
    id: 'ashar-it-park-thane',
    name: 'Ashar IT Park Wagle Estate Thane',
    shortName: 'Ashar IT Park',
    state: 'Maharashtra',
    city: 'Thane',
    area: 'Wagle Estate',
    address: 'Road No. 16Z, Wagle Industrial Estate, Thane West 400604',
    lat: 19.1983,
    lng: 72.9539,
    brandColor: '#6366f1',
    description:
      'Commercial IT/ITeS hub inside Thane’s Wagle Industrial Estate mapped directly from OpenStreetMap.',
    infrastructure:
      'Proximity to Eastern Express Highway, multi-tier parking, on-site cafeterias, and dedicated fiber gateways.',
    verifiedCompanies: ['Software & BPM Units', 'Wagle Estate Tech Firms'],
    dataNote:
      'Footprints and surrounding Wagle Estate road network sourced from OpenStreetMap.',
  },
  {
    id: 'bkc-mumbai',
    name: 'Bandra Kurla Complex (BKC) Tech & Financial Hub',
    shortName: 'BKC Mumbai',
    state: 'Maharashtra',
    city: 'Mumbai',
    area: 'Bandra East / G Block',
    address: 'G Block, Bandra Kurla Complex, Bandra East, Mumbai 400051',
    lat: 19.0602,
    lng: 72.855,
    brandColor: '#1e40af',
    description:
      'Mumbai’s premier Grade-A financial and technology business district housing global tech headquarters, banks, and the National Stock Exchange.',
    infrastructure:
      'Planned G-Block boulevard grid, Jio World Centre & convention precinct, landscaped parks, and rapid Western/Eastern Express Highway links.',
    verifiedCompanies: ['Apple', 'Google', 'Amazon', 'J.P. Morgan', 'Citi', 'ICICI', 'Reliance', 'NSE'],
    dataNote:
      'Footprints, named towers, green reserves, and road network sourced from OpenStreetMap.',
  },
  {
    id: 'peninsula-corporate-mumbai',
    name: 'Peninsula Corporate Park Lower Parel',
    shortName: 'Peninsula Park Mumbai',
    state: 'Maharashtra',
    city: 'Mumbai',
    area: 'Lower Parel',
    address: 'Ganpatrao Kadam Marg, Lower Parel, Mumbai 400013',
    lat: 18.9989,
    lng: 72.8292,
    brandColor: '#1d4ed8',
    description:
      'Central Mumbai corporate & technology park surrounded by Lower Parel’s high-rise district, Western & Central railways, and Mumbai Monorail Line 1.',
    infrastructure:
      'Direct proximity to Lower Parel (Western), Currey Road (Central), and Mumbai Monorail Line 1 corridors, multi-level car parks, and retail malls.',
    verifiedCompanies: ['Microsoft', 'Meta', 'Goldman Sachs', 'EY', 'PwC', 'Axis Bank'],
    dataNote:
      'Footprints, named towers, and operational Mumbai Monorail + Western/Central suburban rail tracks sourced from OpenStreetMap.',
  },

  // =========================================================================
  // UTTAR PRADESH — NOIDA & GREATER NOIDA (4 New → 8 Total)
  // =========================================================================
  {
    id: 'dlf-tech-park-noida',
    name: 'DLF Tech Park Noida',
    shortName: 'DLF Tech Park Noida',
    state: 'Uttar Pradesh',
    city: 'Noida',
    area: 'Sector 143A / Noida Expy',
    address: 'Plot 1, Sector 143A, Noida–Greater Noida Expy, Noida 201305',
    lat: 28.5989,
    lng: 77.3441,
    brandColor: '#0284c7',
    description:
      'High-density NCR commercial and IT district along Noida’s arterial network mapped with over 650 real OpenStreetMap building footprints.',
    infrastructure:
      'Multi-block campus grid, green buffers, backup district power, and rapid expressway connectivity.',
    verifiedCompanies: ['TCS', 'Infosys', 'IT/ITeS Units'],
    dataNote:
      'Footprints, roads, and green spaces sourced from OpenStreetMap; individual tower names are sparsely tagged inside OSM.',
  },
  {
    id: 'embassy-oxygen-noida',
    name: 'Embassy Oxygen Business Park Noida',
    shortName: 'Embassy Oxygen Noida',
    state: 'Uttar Pradesh',
    city: 'Noida',
    area: 'Sector 144 / Expressway',
    address: 'Plot No. 7, Sector 144, Noida–Greater Noida Expy, Noida 201306',
    lat: 28.51,
    lng: 77.4383,
    brandColor: '#0369a1',
    description:
      'Grade-A 24.8-acre LEED Platinum IT/ITeS SEZ campus managed by Embassy REIT along the Noida–Greater Noida Expressway.',
    infrastructure:
      'Expressway frontage, central landscaped lawn, multi-level car parks, dining concourse, and dedicated shuttle services.',
    verifiedCompanies: ['MetLife', 'EXL', 'Optum', 'NTT Data', 'GlobalLogic'],
    dataNote:
      'Core SEZ footprints and road layout sourced from OpenStreetMap; internal block detail is sparser in OSM.',
  },
  {
    id: 'candor-sec135-noida',
    name: 'Candor TechSpace Sector 135 Noida',
    shortName: 'Candor Sec 135 Noida',
    state: 'Uttar Pradesh',
    city: 'Noida',
    area: 'Sector 135 / Expressway',
    address: 'Plot No. 20 & 21, Sector 135, Noida 201304',
    lat: 28.4782,
    lng: 77.3931,
    brandColor: '#0ea5e9',
    description:
      'Major Brookfield REIT-managed IT/ITeS SEZ park situated right along the Noida–Greater Noida Expressway corridor.',
    infrastructure:
      'Campus-style plaza, dedicated power & cooling, food courts, and proximity to Sector 137 / 142 Aqua Line stations.',
    verifiedCompanies: ['TCS', 'Accenture', 'Cognizant', 'Genpact', 'Airtel'],
    dataNote:
      'Core campus footprints and roads sourced from OpenStreetMap; OSM coverage of sub-blocks is sparser here.',
  },
  {
    id: 'wtc-greater-noida',
    name: 'World Trade Center Greater Noida',
    shortName: 'WTC Greater Noida',
    state: 'Uttar Pradesh',
    city: 'Greater Noida',
    area: 'Techzone / Alpha 1',
    address: 'Plot TZ-13A, Techzone, Greater Noida 201310',
    lat: 28.476,
    lng: 77.508,
    brandColor: '#0284c7',
    description:
      'Greater Noida commercial & IT hub near Alpha 1 Aqua Line Metro station with dense real OpenStreetMap building footprints.',
    infrastructure:
      'Operational Noida Metro Aqua Line (Alpha 1 station), Yamuna Expressway corridor access, and multi-building business complex.',
    verifiedCompanies: ['Wipro', 'IT/ITeS Units', 'Techzone Start-ups'],
    dataNote:
      'Footprints and operational Aqua Line Metro corridor sourced from OpenStreetMap.',
  },

  // =========================================================================
  // HARYANA — GURUGRAM & PANCHKULA (5 New → 8 Total)
  // =========================================================================
  {
    id: 'two-horizon-center-ggn',
    name: 'Two Horizon Center Golf Course Road',
    shortName: 'Two Horizon Center',
    state: 'Haryana',
    city: 'Gurugram',
    area: 'DLF Phase 5 / Golf Course Rd',
    address: 'Golf Course Rd, DLF Phase 5, Sector 43, Gurugram 122002',
    lat: 28.4508,
    lng: 77.0966,
    brandColor: '#1e3a8a',
    description:
      'Ultra-prime 25-storey LEED Platinum office tower on Gurugram’s Golf Course Road directly beside Rapid Metro Sector 53-54 station.',
    infrastructure:
      'Operational Rapid MetroRail Gurgaon (Sector 53-54), Golf Course Road signal-free corridor, curated F&B promenade, and executive parking.',
    verifiedCompanies: ['WeWork', 'Standard Chartered', 'Apple', 'EY', 'American Express'],
    dataNote:
      'Footprints, named towers, and operational Rapid Metro Gurgaon track sourced from OpenStreetMap.',
  },
  {
    id: 'dlf-downtown-ggn',
    name: 'DLF Downtown Gurugram',
    shortName: 'DLF Downtown GGN',
    state: 'Haryana',
    city: 'Gurugram',
    area: 'DLF Phase 3 / Sector 25A',
    address: 'Sector 25A, DLF Phase 3, Gurugram 122002',
    lat: 28.502,
    lng: 77.091,
    brandColor: '#1e40af',
    description:
      'Next-generation sustainable Grade-A commercial campus immediately north of DLF Cyber City beside Rapid Metro Phase 3 and Moulsari Avenue.',
    infrastructure:
      'Operational Rapid Metro loop (Cyber City, Belvedere Towers, Moulsari Avenue, Phase 3), NH-48 frontage, and LEED Platinum blocks.',
    verifiedCompanies: ['Executive Centre', 'GCC Tech Units', 'Global Consulting'],
    dataNote:
      'Footprints and operational Rapid Metro Gurgaon corridor sourced directly from OpenStreetMap.',
  },
  {
    id: 'candor-sec21-ggn',
    name: 'Candor TechSpace Sector 21 Gurugram',
    shortName: 'Candor Sec 21 GGN',
    state: 'Haryana',
    city: 'Gurugram',
    area: 'Dundahera / Sector 21',
    address: 'Old Delhi–Gurugram Rd, Sector 21, Dundahera, Gurugram 122016',
    lat: 28.5134,
    lng: 77.0723,
    brandColor: '#2563eb',
    description:
      'Large 28-acre integrated IT/ITeS SEZ campus near Delhi–Gurugram border featuring over 1,000 mapped surrounding structures in OpenStreetMap.',
    infrastructure:
      'Direct Old Delhi–Gurugram Road & NH-48 access, IGI Airport proximity, campus dining atrium, and multi-tier parking.',
    verifiedCompanies: ['Aricent', 'Cognizant', 'Sapient', 'Genpact', 'Fidelity'],
    dataNote:
      'Dense footprints and road geometry sourced from OpenStreetMap. Missing height tags are estimated from footprint scale.',
  },
  {
    id: 'spaze-itech-park-ggn',
    name: 'Spaze iTech Park Sohna Road',
    shortName: 'Spaze iTech Park',
    state: 'Haryana',
    city: 'Gurugram',
    area: 'Sector 49 / Sohna Rd',
    address: 'Sector 49, Sohna Rd, Gurugram 122018',
    lat: 28.4133,
    lng: 77.0434,
    brandColor: '#3b82f6',
    description:
      'Multi-tower commercial IT/ITeS hub along Sohna Road in southern Gurugram mapped directly from OpenStreetMap.',
    infrastructure:
      'Sohna Road arterial frontage, multi-level parking, retail/cafe podium, and proximity to SPR corridor.',
    verifiedCompanies: ['Mid-size IT/ITeS Firms', 'Digital Agencies'],
    dataNote:
      'Footprints, roads, and green spaces sourced from OpenStreetMap.',
  },
  {
    id: 'hsiidc-it-park-panchkula',
    name: 'HSIIDC IT Park Panchkula',
    shortName: 'IT Park Panchkula',
    state: 'Haryana',
    city: 'Panchkula',
    area: 'Sector 22',
    address: 'Technology Park, Sector 22, Panchkula 134109',
    lat: 30.6921,
    lng: 76.8798,
    brandColor: '#1d4ed8',
    description:
      'Haryana’s planned Tricity technology park in Sector 22 Panchkula complementary to Chandigarh RGCTP and Mohali IT City.',
    infrastructure:
      'Planned sector grid road layout, dedicated IT/ITeS zoning, Shivalik foothill environment, and NH-5 corridor access.',
    verifiedCompanies: ['IT/ITeS Units', 'Tricity Software Hubs'],
    dataNote:
      'Footprints and internal road network sourced from OpenStreetMap.',
  },

  // =========================================================================
  // DELHI (UT) — NEW (3 Verified)
  // =========================================================================
  {
    id: 'nehru-place-delhi',
    name: 'Nehru Place IT & Commercial District',
    shortName: 'Nehru Place Delhi',
    state: 'Delhi',
    city: 'New Delhi',
    area: 'Nehru Place / Kalkaji',
    address: 'Nehru Place District Centre, New Delhi 110019',
    lat: 28.5472,
    lng: 77.2508,
    brandColor: '#b91c1c',
    description:
      'North India’s iconic IT hardware, software, and enterprise district rendered with 526 real OpenStreetMap building footprints, pedestrian plazas, and Delhi Metro Violet Line.',
    infrastructure:
      'Operational Delhi Metro Violet Line (Nehru Place, Nehru Enclave, Kalkaji Mandir interchange), pedestrianized plaza core, and multi-level parking.',
    verifiedCompanies: ['IT Hardware & Software Hub', 'HP', 'Dell', 'Lenovo', 'Corporate Offices'],
    dataNote:
      'Dense building footprints, pedestrian plazas, and operational Delhi Metro Violet Line tracks sourced from OpenStreetMap.',
  },
  {
    id: 'okhla-cyber-park-delhi',
    name: 'Okhla Industrial & NSIC Tech Hub',
    shortName: 'Okhla Tech Hub Delhi',
    state: 'Delhi',
    city: 'New Delhi',
    area: 'Okhla Phase III',
    address: 'Okhla Industrial Estate Phase III, New Delhi 110020',
    lat: 28.5546,
    lng: 77.2647,
    brandColor: '#dc2626',
    description:
      'South Delhi’s technology, electronics, and NSIC incubation district served by both Delhi Metro Magenta Line and Indian Railways.',
    infrastructure:
      'Operational Delhi Metro Magenta Line (Okhla NSIC / Kalkaji Mandir) and adjacent Indian Railways corridor, Outer Ring Road access.',
    verifiedCompanies: ['NSIC Tech Hub', 'IT/ITeS Units', 'Electronics Firms'],
    dataNote:
      'Footprints, walkways, and operational Magenta Line + Indian Railways corridors sourced from OpenStreetMap.',
  },
  {
    id: 'mohan-coop-delhi',
    name: 'Mohan Co-operative IT & Industrial Estate',
    shortName: 'Mohan Co-op Delhi',
    state: 'Delhi',
    city: 'New Delhi',
    area: 'Badarpur / Mathura Rd',
    address: 'Mohan Co-operative Industrial Estate, Mathura Rd, New Delhi 110044',
    lat: 28.5093,
    lng: 77.2991,
    brandColor: '#991b1b',
    description:
      'South-east Delhi enterprise & IT corporate corridor along Mathura Road adjacent to the Delhi Metro Violet Line and main railway corridor.',
    infrastructure:
      'Operational Delhi Metro Violet Line (Tughlakabad) and main Indian Railways tracks, NH-19 (Mathura Road) arterial frontage.',
    verifiedCompanies: ['TCS', 'IBM', 'Samsung', 'Microsoft Partner Units'],
    dataNote:
      'Footprints and operational Delhi Metro Violet Line + main railway corridor sourced from OpenStreetMap.',
  },

  // =========================================================================
  // TAMIL NADU — CHENNAI, MADURAI & TRICHY (3 New → 10 Total)
  // =========================================================================
  {
    id: 'ambattur-it-park-chennai',
    name: 'Ambit & One Indiabulls IT Park Ambattur',
    shortName: 'Ambattur IT Park',
    state: 'Tamil Nadu',
    city: 'Chennai',
    area: 'Ambattur Industrial Estate',
    address: '32A & 32B, Ambattur Industrial Estate, Chennai 600058',
    lat: 13.0922,
    lng: 80.1633,
    brandColor: '#0f766e',
    description:
      'Western Chennai’s flagship IT/ITeS hub encompassing Ambit IT Park, Prince Info Park, and Kochar Jade campuses mapped from OpenStreetMap.',
    infrastructure:
      'Large multi-wing IT blocks, backup substation power, multi-tier parking, food courts, and quick Inner Ring Road access.',
    verifiedCompanies: ['HCLTech', 'TCS', 'Tata Communications', 'RBS', 'KocharTech'],
    dataNote:
      'Footprints, named IT blocks, and street geometry sourced from OpenStreetMap.',
  },
  {
    id: 'elcot-madurai',
    name: 'ELCOT IT Park Madurai (Ilandhaikulam)',
    shortName: 'ELCOT Madurai',
    state: 'Tamil Nadu',
    city: 'Madurai',
    area: 'Ilandhaikulam',
    address: 'ELCOT IT Park, Ilandhaikulam, Madurai 625020',
    lat: 9.9286,
    lng: 78.1828,
    brandColor: '#0d9488',
    description:
      'Southern Tamil Nadu’s key state-promoted IT/ITeS SEZ park anchored by HCLTech and regional software delivery centers.',
    infrastructure:
      'Planned SEZ arterial road grid, fiber connectivity, dedicated substation power, and Madurai Ring Road access.',
    verifiedCompanies: ['HCLTech', 'Honeywell', 'ELCOT IT Units'],
    dataNote:
      'Footprints and internal road network sourced from OpenStreetMap; building labels are sparsely tagged in OSM.',
  },
  {
    id: 'elcot-trichy',
    name: 'ELCOT IT Park Tiruchirappalli (Navalpattu)',
    shortName: 'ELCOT Trichy',
    state: 'Tamil Nadu',
    city: 'Tiruchirappalli',
    area: 'Navalpattu',
    address: 'ELCOT IT SEZ, Navalpattu, Tiruchirappalli 620026',
    lat: 10.7353,
    lng: 78.7662,
    brandColor: '#115e59',
    description:
      'Central Tamil Nadu’s growing IT/ITeS Special Economic Zone in Navalpattu anchored by VDart, Omega Healthcare, and new TIDEL Park development.',
    infrastructure:
      'SEZ road layout, proximity to Trichy International Airport, dedicated utility feeders, and green perimeter zoning.',
    verifiedCompanies: ['VDart', 'Omega Healthcare', 'ELCOT IT Units'],
    dataNote:
      'OpenStreetMap maps the full SEZ road grid here while most individual campus building polygons remain sparsely digitized. Satellite imagery shows the actual structures.',
  },

  // =========================================================================
  // KARNATAKA — MANGALURU & HUBBALLI (2 New → 13 Total; Bengaluru stays 10)
  // =========================================================================
  {
    id: 'infosys-mangaluru',
    name: 'Infosys SEZ Campus Mangaluru (Mudipu)',
    shortName: 'Infosys Mangaluru',
    state: 'Karnataka',
    city: 'Mangaluru',
    area: 'Mudipu / Kairangala',
    address: 'Infosys SEZ Campus, Mudipu, Mangaluru 574153',
    lat: 12.8032,
    lng: 74.9634,
    brandColor: '#0369a1',
    description:
      'Coastal Karnataka’s large greenfield Infosys software development SEZ campus set amidst the rolling hills of Mudipu near Mangaluru University.',
    infrastructure:
      'Sprawling campus ring road, green hilltop surroundings, residential/dining blocks, and dedicated power & fiber corridor.',
    verifiedCompanies: ['Infosys'],
    dataNote:
      'OpenStreetMap currently maps the campus road network while individual software block polygons remain sparsely digitized. Real satellite imagery shows the built campus.',
  },
  {
    id: 'aryabhatta-tech-park-hubballi',
    name: 'Aryabhatta Tech Park Hubballi',
    shortName: 'Aryabhatta Hubballi',
    state: 'Karnataka',
    city: 'Hubballi',
    area: 'Navanagar / Rayapur',
    address: 'IT Park, Navanagar, Hubballi 580025',
    lat: 15.3647,
    lng: 75.124,
    brandColor: '#0284c7',
    description:
      'North Karnataka’s flagship IT/ITeS technology hub along the Hubballi–Dharwad corridor adjacent to operational Indian Railways lines.',
    infrastructure:
      'Adjacent Indian Railways corridor, Hubballi–Dharwad BRTS access, startup incubation suites, and dedicated IT park grid.',
    verifiedCompanies: ['North Karnataka IT/ITeS Units', 'Startups'],
    dataNote:
      'Footprints, named structures, and nearby operational Indian Railways tracks sourced from OpenStreetMap.',
  },

  // =========================================================================
  // GUJARAT — AHMEDABAD & VADODARA (2 New → 4 Total)
  // =========================================================================
  {
    id: 'pinnacle-ahmedabad',
    name: 'Pinnacle Business Park & Corporate Road Ahmedabad',
    shortName: 'Pinnacle Ahmedabad',
    state: 'Gujarat',
    city: 'Ahmedabad',
    area: 'Prahlad Nagar / Corporate Rd',
    address: 'Corporate Rd, Prahlad Nagar, Ahmedabad 380015',
    lat: 23.0208,
    lng: 72.5175,
    brandColor: '#b45309',
    description:
      'Ahmedabad’s premier commercial & IT/BFSI boulevard along Prahlad Nagar Corporate Road featuring over 760 mapped real building footprints.',
    infrastructure:
      'SG Highway connectivity, landscaped urban gardens, multi-level car parks, and Grade-A corporate towers.',
    verifiedCompanies: ['Corporate Rd IT/BFSI Firms', 'Vodafone', 'Pinnacle Units'],
    dataNote:
      'Dense footprints, roads, and green parks sourced from OpenStreetMap.',
  },
  {
    id: 'lt-knowledge-city-vadodara',
    name: 'L&T Knowledge City Vadodara',
    shortName: 'L&T Knowledge City',
    state: 'Gujarat',
    city: 'Vadodara',
    area: 'Ajwa–Waghodia Rd',
    address: 'NH-48, Ajwa–Waghodia Crossing, Vadodara 390019',
    lat: 22.307,
    lng: 73.2557,
    brandColor: '#d97706',
    description:
      '400-acre engineering, IT, and R&D SEZ campus developed by Larsen & Toubro featuring 20+ named campus blocks and green reserves.',
    infrastructure:
      'NH-48 frontage, expansive green campus lawns, engineering labs, employee recreation complexes, and solar installations.',
    verifiedCompanies: ['L&T Technology Services', 'IBM', 'Schneider Electric'],
    dataNote:
      'Footprints, named campus blocks, and green spaces sourced directly from OpenStreetMap.',
  },

  // =========================================================================
  // WEST BENGAL — KOLKATA (1 New → 4 Total)
  // =========================================================================
  {
    id: 'candor-new-town-kolkata',
    name: 'Candor TechSpace New Town Kolkata',
    shortName: 'Candor New Town',
    state: 'West Bengal',
    city: 'Kolkata',
    area: 'New Town Action Area ID',
    address: 'Action Area ID, New Town, Rajarhat, Kolkata 700156',
    lat: 22.5833,
    lng: 88.4764,
    brandColor: '#0d9488',
    description:
      '48-acre Brookfield REIT-managed Grade-A IT/ITeS SEZ campus in New Town Rajarhat hosting major global consulting and IT delivery towers.',
    infrastructure:
      'Biswa Bangla Sarani frontage, landscaped central plazas, food court concourse, multi-tier parking, and EV charging bays.',
    verifiedCompanies: ['Accenture', 'Capgemini', 'TCS', 'Cognizant', 'Genpact'],
    dataNote:
      'Footprints, named towers, and street geometry sourced from OpenStreetMap.',
  },

  // =========================================================================
  // ODISHA — BHUBANESWAR (1 New → 2 Total)
  // =========================================================================
  {
    id: 'infovalley-bhubaneswar',
    name: 'InfoValley Bhubaneswar (IT & EMC Park)',
    shortName: 'InfoValley BBSR',
    state: 'Odisha',
    city: 'Bhubaneswar',
    area: 'Janla / InfoValley',
    address: 'InfoValley, Janla, Khordha, Bhubaneswar 752054',
    lat: 20.2342,
    lng: 85.7078,
    brandColor: '#1d4ed8',
    description:
      'Odisha’s second mega IT/ITeS SEZ and Electronics Manufacturing Cluster anchored by Infosys’s second Bhubaneswar campus.',
    infrastructure:
      'Direct NH-16 corridor access, wide planned SEZ avenues, dedicated power substation, and green buffer zones.',
    verifiedCompanies: ['Infosys', 'IT/EMC Park Units'],
    dataNote:
      'OpenStreetMap maps the planned InfoValley road network here while building polygons inside the SEZ remain un-digitized. Satellite imagery shows the actual campus layout.',
  },

  // =========================================================================
  // MADHYA PRADESH — BHOPAL (1 New → 3 Total)
  // =========================================================================
  {
    id: 'it-park-bhopal',
    name: 'IT Park Bhopal (Badwai)',
    shortName: 'IT Park Bhopal',
    state: 'Madhya Pradesh',
    city: 'Bhopal',
    area: 'Badwai / Airport Rd',
    address: 'IT Park Rd, Badwai, Bhopal 462038',
    lat: 23.2847,
    lng: 77.3889,
    brandColor: '#7c3aed',
    description:
      'MPSEDC & STPI-promoted IT park in northern Bhopal near the Bhopal–Maksi Indian Railways corridor.',
    infrastructure:
      'Adjacent operational BPL–MKC Indian Railways tracks, Airport Road connectivity, STPI incubation facilities, and multi-building tech zone.',
    verifiedCompanies: ['MPSEDC', 'STPI', 'Regional IT Units'],
    dataNote:
      'Footprints and nearby operational Indian Railways tracks sourced from OpenStreetMap; individual tenant labels are sparsely tagged in OSM.',
  },

  // =========================================================================
  // PUNJAB — MOHALI (1 New → 2 Total)
  // =========================================================================
  {
    id: 'infosys-it-city-mohali',
    name: 'Infosys & IT City Mohali (Sector 83A)',
    shortName: 'IT City Mohali',
    state: 'Punjab',
    city: 'Mohali',
    area: 'Sector 83A / Aerocity',
    address: 'Plot I-3, IT City, Sector 83A, Mohali 140306',
    lat: 30.6338,
    lng: 76.7317,
    brandColor: '#4338ca',
    description:
      '1,700-acre GMADA IT City hub beside Chandigarh International Airport anchored by Infosys’s greenfield Mohali campus.',
    infrastructure:
      'Planned wide sector grid, walkways & landscaped green belts, proximity to Airport Road (PR-7), and dedicated utility corridors.',
    verifiedCompanies: ['Infosys', 'Mohali IT City Units'],
    dataNote:
      'OpenStreetMap maps the IT City roads, walkways, and parks here while individual building polygons remain un-digitized. Satellite imagery displays the actual campus.',
  },

  // =========================================================================
  // BIHAR — PATNA (NEW STATE)
  // =========================================================================
  {
    id: 'stpi-patna',
    name: 'STPI Patna & Pataliputra Tech Hub',
    shortName: 'STPI Patna',
    state: 'Bihar',
    city: 'Patna',
    area: 'Pataliputra / Boring Rd',
    address: 'Software Technology Parks of India, Pataliputra Industrial Area, Patna 800013',
    lat: 25.6167,
    lng: 85.1167,
    brandColor: '#ea580c',
    description:
      'Bihar’s primary software export and startup incubation hub operated by STPI Patna with surrounding dense commercial footprints.',
    infrastructure:
      'STPI high-speed data gateway, incubation suites, conference facilities, and central Patna arterial access.',
    verifiedCompanies: ['STPI Patna', 'Regional IT/ITeS Units'],
    dataNote:
      'Footprints, named structures, and street network sourced from OpenStreetMap.',
  },

  // =========================================================================
  // JHARKHAND — RANCHI (NEW STATE)
  // =========================================================================
  {
    id: 'stpi-ranchi',
    name: 'STPI Ranchi (Namkum)',
    shortName: 'STPI Ranchi',
    state: 'Jharkhand',
    city: 'Ranchi',
    area: 'Namkum Industrial Area',
    address: 'Namkum Industrial Area, Namkum, Ranchi 834010',
    lat: 23.3515,
    lng: 85.377,
    brandColor: '#047857',
    description:
      'Jharkhand’s flagship STPI software export & incubation centre located in Namkum adjacent to the operational Indian Railways line.',
    infrastructure:
      'Adjacent operational Indian Railways line (Namkum), Ranchi Ring Road access, fiber gateway, and startup incubation floors.',
    verifiedCompanies: ['STPI Ranchi', 'Regional Software Units'],
    dataNote:
      'OpenStreetMap maps the road layout, sparse core blocks, and operational Indian Railways line here. Satellite imagery shows the actual surrounding campus.',
  },

  // =========================================================================
  // CHHATTISGARH — NAYA RAIPUR (NEW STATE)
  // =========================================================================
  {
    id: 'naya-raipur-it-park',
    name: 'Naya Raipur IT SEZ (Atal Nagar)',
    shortName: 'Naya Raipur IT Park',
    state: 'Chhattisgarh',
    city: 'Raipur',
    area: 'Sector 22 / Atal Nagar',
    address: 'Sector 22, Atal Nagar (Nava Raipur), Raipur 492018',
    lat: 21.1625,
    lng: 81.7825,
    brandColor: '#0891b2',
    description:
      'Planned greenfield IT/ITeS Special Economic Zone inside Chhattisgarh’s smart capital city of Atal Nagar (Nava Raipur).',
    infrastructure:
      'Wide smart-city boulevard network, pedestrian walkways, green parks, and proximity to Swami Vivekananda Airport.',
    verifiedCompanies: ['Naya Raipur IT SEZ', 'Regional IT Units'],
    dataNote:
      'OpenStreetMap maps the smart-city road layout, walkways, and greens here while most individual building polygons remain sparsely digitized. Satellite imagery displays the actual built blocks.',
  },
];
