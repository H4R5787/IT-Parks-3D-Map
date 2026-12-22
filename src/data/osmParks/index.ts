import itplData from './itpl.json';
import manyataData from './manyata.json';
import ecityData from './ecity.json';
import hitecData from './hitec.json';
import hinjewadiData from './hinjewadi.json';
import siruseriData from './siruseri.json';
import { LAZY_OSM_PARKS, type ParkOsmStats } from './loaders';
import type { OsmParkDataset } from '../../types/osmPark';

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
  const loaded = await lazy.load();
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
];
