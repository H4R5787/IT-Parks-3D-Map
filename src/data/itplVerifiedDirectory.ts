export interface VerifiedTenantRecord {
  company: string;
  buildingName: string;
  buildingId: string | null; // null if OSM polygon label is not confirmed
  floors: string;
  sector: string;
  website?: string;
  sourceName: string;
  sourceUrl?: string;
  verificationStatus: 'verified' | 'estimated' | 'unmatched_polygon';
  lastVerified: string;
  note?: string;
}

export interface VerifiedBuildingSpec {
  buildingId: string | null;
  name: string;
  structure: string; // e.g. "2B+G+13 (14 above-ground floors)"
  nlaSqFt: number | null;
  avgFloorPlateSqFt: number | null;
  architectureNote: string;
  parkingNote: string;
  status: 'verified' | 'approximate' | 'unavailable';
  sourceName: string;
  sourceUrl?: string;
  lastVerified: string;
}

export interface VerifiedCampusFacility {
  name: string;
  category: 'gate' | 'transit' | 'parking' | 'retail' | 'hotel';
  coordinatesNote: string;
  lngLat: [number, number] | null; // Strictly from real OSM POIs/buildings when known
  sourceName: string;
}

export const ITPL_LAST_VERIFIED = '2026-12-22';

export const ITPL_VERIFIED_SPECS: Record<string, VerifiedBuildingSpec> = {
  Discoverer: {
    buildingId: 'osm-150212371',
    name: 'Discoverer',
    structure: 'G + 13 (14 floors)',
    nlaSqFt: 201000,
    avgFloorPlateSqFt: 20000,
    architectureNote: 'High-rise blue/teal glass curtain-wall office tower in the original ITPL central cluster. Exterior facade texture is an architectural approximation matched to footprint & floor count.',
    parkingNote: 'Shared podium & basement parking access via internal campus ring road.',
    status: 'verified',
    sourceName: 'CapitaLand & OpenStreetMap',
    sourceUrl: 'https://www.capitaland.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  Innovator: {
    buildingId: 'osm-255778134',
    name: 'Innovator',
    structure: 'G + 11 (12 floors)',
    nlaSqFt: 296000,
    avgFloorPlateSqFt: 40000,
    architectureNote: 'Elongated commercial tower between Explorer and Discoverer. Approximate curtain-wall exterior reconstructed from real OSM footprint.',
    parkingNote: 'Shared central campus parking.',
    status: 'verified',
    sourceName: 'CapitaLand & OpenStreetMap',
    sourceUrl: 'https://www.capitaland.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  Creator: {
    buildingId: 'osm-130510409',
    name: 'Creator',
    structure: 'G + 5 (6 floors)',
    nlaSqFt: 311000,
    avgFloorPlateSqFt: 60000,
    architectureNote: 'Wide low-rise deep floor-plate block south of Discoverer designed for large engineering teams.',
    parkingNote: 'Adjacent surface & podium parking zones.',
    status: 'verified',
    sourceName: 'CapitaLand & OpenStreetMap',
    sourceUrl: 'https://www.capitaland.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  Explorer: {
    buildingId: 'osm-130510408',
    name: 'Explorer',
    structure: 'G + 11 (12 floors)',
    nlaSqFt: 213000,
    avgFloorPlateSqFt: 33000,
    architectureNote: 'Distinctive curved multi-wing U-shaped office complex (79-vertex OSM footprint, 164×131m) on the west side of ITPL.',
    parkingNote: 'Internal courtyard drop-off and basement access along west perimeter road.',
    status: 'verified',
    sourceName: 'CapitaLand & OpenStreetMap',
    sourceUrl: 'https://www.capitaland.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  Voyager: {
    buildingId: 'osm-354223326',
    name: 'Voyager',
    structure: 'G + 13 (14 floors)',
    nlaSqFt: 538000,
    avgFloorPlateSqFt: 40000,
    architectureNote: 'Modern rectangular SEZ glass office tower in the south ITPL cluster.',
    parkingNote: 'Integrated SEZ basement parking.',
    status: 'verified',
    sourceName: 'CapitaLand & Société Générale',
    sourceUrl: 'https://www.societegenerale.in/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  Aviator: {
    buildingId: 'osm-462494800',
    name: 'Aviator',
    structure: '2B + G + 13 (14 above-ground floors)',
    nlaSqFt: 601000,
    avgFloorPlateSqFt: 45000,
    architectureNote: 'Twin-unit SEZ office tower with large glass curtain wall overlooking the south-east campus road.',
    parkingNote: '2 dedicated basement levels.',
    status: 'verified',
    sourceName: 'CapitaLand, Mu Sigma & Zaubacorp',
    sourceUrl: 'https://www.mu-sigma.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  Victor: {
    buildingId: 'osm-490156675',
    name: 'Victor',
    structure: '2B + G + 13 (14 above-ground floors)',
    nlaSqFt: 620000,
    avgFloorPlateSqFt: 45000,
    architectureNote: 'One of the largest floor-plate towers in the ITPL SEZ cluster, positioned north of Aviator.',
    parkingNote: '2 dedicated basement levels.',
    status: 'verified',
    sourceName: 'CapitaLand & OpenStreetMap',
    sourceUrl: 'https://www.capitaland.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  Anchor: {
    buildingId: 'osm-1072344840',
    name: 'Anchor',
    structure: '2B + G + 12 (13 above-ground floors)',
    nlaSqFt: 516000,
    avgFloorPlateSqFt: 40000,
    architectureNote: 'Dedicated large-format SEZ tower in the eastern ITPL zone.',
    parkingNote: '2 dedicated basement levels.',
    status: 'verified',
    sourceName: 'CapitaLand & Wikipedia',
    sourceUrl: 'https://en.wikipedia.org/wiki/International_Tech_Park_Bangalore',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  'Anchor Annex': {
    buildingId: 'osm-1084458395',
    name: 'Anchor Annex',
    structure: '2B + G + 15 (16 above-ground floors)',
    nlaSqFt: 684000,
    avgFloorPlateSqFt: 51000,
    architectureNote: 'Tallest core SEZ office tower inside the verified ITPL extract (16 above-ground floors).',
    parkingNote: '2 dedicated basement levels.',
    status: 'verified',
    sourceName: 'CapitaLand & Wikipedia',
    sourceUrl: 'https://en.wikipedia.org/wiki/International_Tech_Park_Bangalore',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  Pioneer: {
    buildingId: 'osm-150212370',
    name: 'Pioneer',
    structure: 'G + 12 (13 floors estimated from OSM)',
    nlaSqFt: null,
    avgFloorPlateSqFt: null,
    architectureNote: 'Legacy ITPL office block positioned north-west of Voyager.',
    parkingNote: 'Unavailable — shared campus parking.',
    status: 'approximate',
    sourceName: 'Wikipedia & OpenStreetMap',
    sourceUrl: 'https://en.wikipedia.org/wiki/International_Tech_Park_Bangalore',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  'Park Square Mall': {
    buildingId: 'osm-124394941',
    name: 'Park Square Mall',
    structure: '3B + G + 4 (4 retail levels above ground)',
    nlaSqFt: 413000,
    avgFloorPlateSqFt: null,
    architectureNote: 'Integrated lifestyle retail & food-court complex serving ITPL on the northern edge near Whitefield Main Rd.',
    parkingNote: '3 basement parking levels.',
    status: 'verified',
    sourceName: 'CapitaLand & OpenStreetMap',
    sourceUrl: 'https://www.capitaland.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  'Vivanta Bengaluru (Whitefield)': {
    buildingId: 'osm-122618822',
    name: 'Vivanta Bengaluru (Whitefield)',
    structure: 'G + 7 (8 floors estimated from OSM)',
    nlaSqFt: null,
    avgFloorPlateSqFt: null,
    architectureNote: 'Curved luxury business hotel integrated into the northeast ITPL ecosystem adjacent to Park Square Mall.',
    parkingNote: 'Hotel valet & basement parking.',
    status: 'approximate',
    sourceName: 'OpenStreetMap & IHCL',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  'Pattandur Agrahara Metro': {
    buildingId: 'osm-458951608',
    name: 'Pattandur Agrahara Metro',
    structure: 'Elevated station (3 levels)',
    nlaSqFt: null,
    avgFloorPlateSqFt: null,
    architectureNote: 'Namma Metro Purple Line station directly linked across Whitefield Main Rd to ITPL and Park Square Mall.',
    parkingNote: 'Public transit hub.',
    status: 'verified',
    sourceName: 'OpenStreetMap',
    lastVerified: ITPL_LAST_VERIFIED,
  },
};

export const ITPL_UNMATCHED_CAPITALAND_BLOCKS: VerifiedBuildingSpec[] = [
  {
    buildingId: null,
    name: 'Inventor',
    structure: 'G + 8 (9 floors)',
    nlaSqFt: 280000,
    avgFloorPlateSqFt: 31000,
    architectureNote: 'Verified CapitaLand ITPL block; not explicitly tagged by name in the current OpenStreetMap polygon extract.',
    parkingNote: 'Shared campus parking.',
    status: 'unavailable',
    sourceName: 'CapitaLand, Hindustan Times & SEMI',
    sourceUrl: 'https://www.capitaland.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  {
    buildingId: null,
    name: 'Navigator',
    structure: 'G + 11 (12 floors)',
    nlaSqFt: 407000,
    avgFloorPlateSqFt: 34000,
    architectureNote: 'Verified CapitaLand ITPL block; not explicitly tagged by name in the current OpenStreetMap polygon extract.',
    parkingNote: 'Shared campus parking.',
    status: 'unavailable',
    sourceName: 'CapitaLand, Sabre & Zaubacorp',
    sourceUrl: 'https://www.capitaland.com/',
    lastVerified: ITPL_LAST_VERIFIED,
  },
];

export const ITPL_VERIFIED_TENANTS: VerifiedTenantRecord[] = [
  {
    company: 'Applied Materials',
    buildingName: 'Explorer',
    buildingId: 'osm-130510408',
    floors: 'Unit 5, 3rd Floor (also Inventor G Floor Units 4 & 5)',
    sector: 'Semiconductor Engineering',
    website: 'https://www.appliedmaterials.com/',
    sourceName: 'OSM, Justdial & SEMI',
    verificationStatus: 'verified',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  {
    company: 'Tata Consultancy Services (TCS)',
    buildingName: 'Discoverer / Creator / Explorer / Pioneer / Anchor / Anchor Annex',
    buildingId: 'osm-1084458395',
    floors: 'Multi-building campus footprint',
    sector: 'IT Services & Consulting',
    website: 'https://www.tcs.com/',
    sourceName: 'Wikipedia (ITPB)',
    sourceUrl: 'https://en.wikipedia.org/wiki/International_Tech_Park_Bangalore',
    verificationStatus: 'verified',
    lastVerified: ITPL_LAST_VERIFIED,
    note: 'Primary anchor occupant across multiple ITPL blocks including Anchor, Anchor Annex, Pioneer, Discoverer, Creator & Explorer.',
  },
  {
    company: 'HCLTech',
    buildingName: 'Aviator',
    buildingId: 'osm-462494800',
    floors: 'Unit-B, 5th & 8th Floors',
    sector: 'IT Services',
    website: 'https://www.hcltech.com/',
    sourceName: 'Zaubacorp & Public Job Listings',
    verificationStatus: 'verified',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  {
    company: 'Mu Sigma',
    buildingName: 'Aviator',
    buildingId: 'osm-462494800',
    floors: '7th–14th Floors (Global Innovation Center)',
    sector: 'Data Analytics & Decision Sciences',
    website: 'https://www.mu-sigma.com/',
    sourceName: 'Mu Sigma Official Site',
    sourceUrl: 'https://www.mu-sigma.com/',
    verificationStatus: 'verified',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  {
    company: 'Conduent',
    buildingName: 'Aviator',
    buildingId: 'osm-462494800',
    floors: 'Unit A, 5th Floor',
    sector: 'Business Process Services',
    website: 'https://www.conduent.com/',
    sourceName: 'Zaubacorp & Tracxn',
    verificationStatus: 'verified',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  {
    company: 'Société Générale GSC',
    buildingName: 'Voyager',
    buildingId: 'osm-354223326',
    floors: 'G, 6th, 7A, 7B, 8th, 10th, 11th, 12th & 13th Floors',
    sector: 'Global Banking Tech Center',
    website: 'https://www.societegenerale.in/',
    sourceName: 'Société Générale India Official',
    sourceUrl: 'https://www.societegenerale.in/',
    verificationStatus: 'verified',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  {
    company: 'ExxonMobil Services & Technology',
    buildingName: 'Inventor (unlabeled OSM block)',
    buildingId: null,
    floors: '1st, 2nd, 3rd, 4th, 6th, 7th & 8th Floors',
    sector: 'Energy Technology & Engineering',
    website: 'https://corporate.exxonmobil.com/',
    sourceName: 'Hindustan Times & SSF Global',
    verificationStatus: 'unmatched_polygon',
    lastVerified: ITPL_LAST_VERIFIED,
    note: 'Verified in Inventor building (G+8); polygon name tag pending in OSM extract.',
  },
  {
    company: 'Sabre Global Capability Center',
    buildingName: 'Navigator (unlabeled OSM block)',
    buildingId: null,
    floors: 'Unit 1 & 2, 1st Floor',
    sector: 'Travel Technology',
    website: 'https://www.sabre.com/',
    sourceName: 'Sabre Official Site',
    sourceUrl: 'https://www.sabre.com/',
    verificationStatus: 'unmatched_polygon',
    lastVerified: ITPL_LAST_VERIFIED,
    note: 'Verified in Navigator building (G+11); polygon name tag pending in OSM extract.',
  },
  {
    company: 'HDFC Bank / Thomas Cook',
    buildingName: 'Concourse',
    buildingId: 'osm-1435267179',
    floors: 'Ground Retail Arcade',
    sector: 'Banking & Travel Services',
    sourceName: 'OpenStreetMap',
    verificationStatus: 'verified',
    lastVerified: ITPL_LAST_VERIFIED,
  },
  {
    company: 'PVR Cinemas / Starbucks / Decathlon',
    buildingName: 'Park Square Mall',
    buildingId: 'osm-124394941',
    floors: 'Ground to 4th Level',
    sector: 'Retail & Entertainment',
    sourceName: 'CapitaLand & OpenStreetMap',
    verificationStatus: 'verified',
    lastVerified: ITPL_LAST_VERIFIED,
  },
];

export const ITPL_FACILITIES: VerifiedCampusFacility[] = [
  {
    name: 'ITPL Main Gate (Whitefield Rd)',
    category: 'gate',
    coordinatesNote: 'Mapped along north Whitefield Main Rd frontage',
    lngLat: [77.73612, 12.98744],
    sourceName: 'OpenStreetMap road network',
  },
  {
    name: 'Pattandur Agrahara Metro Plaza',
    category: 'transit',
    coordinatesNote: 'Purple Line station directly north-east of Park Square Mall',
    lngLat: [77.73772, 12.98757],
    sourceName: 'OpenStreetMap',
  },
  {
    name: 'West Access (Pattandur Agrahara Rd)',
    category: 'gate',
    coordinatesNote: 'West road corridor beside Explorer',
    lngLat: [77.73368, 12.98557],
    sourceName: 'OpenStreetMap road network',
  },
  {
    name: 'Park Square Mall Parking (3B)',
    category: 'parking',
    coordinatesNote: '3 basement levels underneath Park Square Mall',
    lngLat: [77.73656, 12.98693],
    sourceName: 'CapitaLand',
  },
];

export const PLATFORM_SOURCES_AND_LIMITATIONS = {
  dataSources: [
    'OpenStreetMap (OSM) — building footprints, internal roads, walkways, green zones & Pattandur Agrahara Metro',
    'Esri World Imagery / OpenStreetMap / CARTO — real-world satellite & street basemap tiles',
    'CapitaLand ITPB official directories — verified building names, floor configurations (B+G+N) & NLA sq ft',
    'Official company sites & corporate registries (Société Générale, Mu Sigma, Sabre, Zaubacorp, Hindustan Times, SEMI)',
  ],
  technologies: [
    'MapLibre GL JS v6 (WebGL geospatial camera, pitch, rotation & real-world Mercator projection)',
    'Three.js CustomLayerInterface (merged PBR curtain-wall buildings, mullions, rooftop HVAC/solar, instanced trees & streetlights)',
    'Three.js Exact-Footprint Interior Studio (cutaway, glass, X-ray, blueprint, explode & floor slicer per real OSM polygon)',
    'React 19 + TypeScript + Tailwind CSS + procedural Canvas textures',
  ],
  limitations: [
    'Google Maps Platform 3D/JS API is kept disabled per earlier workspace preference; direct "Open in Google Maps" and "Street View" links are provided on every park and building.',
    'Custom 3D models run inside this web application over real satellite/street imagery and are not injected into the native Google Maps website or mobile app.',
    'Vehicles (cars, taxis, buses, two-wheelers) and pedestrians are procedural simulations moving along real OSM road/walkway paths — not live employee or traffic tracking.',
    'Building interiors and facade window patterns are clearly marked architectural approximations, not authentic scans of private offices.',
    'CapitaLand blocks Inventor (G+8) and Navigator (G+11) are documented in the company directory but are not yet uniquely labeled by name inside the current OSM polygon extract.',
    'Google and Wipro offices appearing in broader Whitefield POIs sit outside core ITPL building blocks and are intentionally not assigned to core ITPL towers.',
  ],
};
