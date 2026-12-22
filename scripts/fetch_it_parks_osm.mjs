import fs from 'node:fs';
import path from 'node:path';

const NEW_PARKS = [
  // Top 10 Bengaluru IT Parks (7 new + 3 existing = 10 complete)
  {
    id: 'embassy-techvillage-blr',
    file: 'embassy-techvillage.json',
    name: 'Embassy TechVillage',
    lat: 12.9299,
    lng: 77.6947,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#2563eb',
    companies: ['Cisco Systems', 'Wells Fargo', 'Flipkart', 'Sony', 'EXL Service', "Moody's Analytics", 'CitiusTech', 'Xiaomi', 'KPMG', 'Seagate', 'Quest Global', 'WeWork'],
  },
  {
    id: 'embassy-golflinks-blr',
    file: 'embassy-golflinks.json',
    name: 'Embassy GolfLinks Business Park',
    lat: 12.9509,
    lng: 77.6396,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#0d9488',
    companies: ['IBM India', 'Microsoft', 'Goldman Sachs', 'J.P. Morgan', 'Target', 'PwC', 'Yahoo', 'Fidelity Investments', 'McAfee', 'Dell'],
  },
  {
    id: 'bagmane-tech-park-blr',
    file: 'bagmane-tech-park.json',
    name: 'Bagmane Tech Park',
    lat: 12.9786,
    lng: 77.6611,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#0284c7',
    companies: ['Oracle India', 'Texas Instruments', 'Boeing India', 'Alstom', 'Volvo Group IT', 'Qualcomm India', 'Nike India', 'Grant Thornton', 'PwC India', 'Informatica'],
  },
  {
    id: 'prestige-tech-park-blr',
    file: 'prestige-tech-park.json',
    name: 'Prestige Tech Park',
    lat: 12.9420,
    lng: 77.6904,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#4f46e5',
    companies: ['Google', 'Nutanix', 'Guidewire Software', 'Amadeus Labs', 'Radisys India', 'CoinSwitch', 'Envestnet Yodlee', 'Standard Chartered', 'PwC', 'Capgemini Engineering', 'Altair', 'ANSYS', 'Thermo Fisher'],
  },
  {
    id: 'rmz-ecoworld-blr',
    file: 'rmz-ecoworld.json',
    name: 'RMZ Ecoworld',
    lat: 12.9258,
    lng: 77.6867,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#0f766e',
    companies: ['Honeywell', 'KPMG GDC', 'Tech Mahindra', 'Standard Chartered GBS', 'Morgan Stanley', 'EPAM Systems', 'D.E. Shaw', 'SAP India', 'Optum', 'Virtusa'],
  },
  {
    id: 'cessna-business-park-blr',
    file: 'cessna-business-park.json',
    name: 'Cessna Business Park',
    lat: 12.9345,
    lng: 77.6945,
    dLat: 0.0036,
    dLng: 0.0040,
    zoom: 16.5,
    color: '#0369a1',
    companies: ['Cisco Systems', 'Juniper Networks', 'Salesforce', 'Amdocs', 'Publicis Sapient', 'Walmart Global Tech', 'InMobi', 'Sophos', 'Yokogawa'],
  },
  {
    id: 'global-village-blr',
    file: 'global-village.json',
    name: 'Sattva Global City (Global Village Tech Park)',
    lat: 12.9197,
    lng: 77.5005,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#15803d',
    companies: ['LTIMindtree', 'Mphasis', 'NTT Data Services', 'Capgemini', 'Textron India', 'Sonata Software', 'Northern Trust', 'Tietoevry'],
  },
  // Telangana — Hyderabad (2 new + 1 existing = 3)
  {
    id: 'dlf-cyber-city-hyd',
    file: 'dlf-cyber-city-hyd.json',
    name: 'DLF Cyber City Hyderabad',
    lat: 17.4359,
    lng: 78.3417,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#0e7490',
    companies: ['Genpact', 'Cognizant', 'Collins Aerospace', 'Zensar', 'FactSet'],
  },
  {
    id: 'waverock-hyd',
    file: 'waverock-hyd.json',
    name: 'WaveRock SEZ',
    lat: 17.4187,
    lng: 78.3468,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.5,
    color: '#166534',
    companies: ['Apple', 'Accenture', 'GAP', 'Qualcomm', 'TCS', 'DBS Bank', 'DuPont', 'Honeywell'],
  },
  // Maharashtra — Pune, Navi Mumbai & Mumbai (4 new + 1 existing = 5)
  {
    id: 'magarpatta-pune',
    file: 'magarpatta-pune.json',
    name: 'Magarpatta Cybercity',
    lat: 18.5157,
    lng: 73.9272,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#b45309',
    companies: ['Accenture', 'Amdocs', 'HCLTech', 'Mphasis', 'Red Hat', 'John Deere', 'Tata Elxsi'],
  },
  {
    id: 'eon-free-zone-pune',
    file: 'eon-free-zone-pune.json',
    name: 'EON Free Zone Kharadi',
    lat: 18.5515,
    lng: 73.9348,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#c2410c',
    companies: ['Barclays', 'Citigroup', 'UBS', 'Allianz', 'Deutsche Bank', 'Veritas', 'Zensar', 'Mphasis'],
  },
  {
    id: 'mindspace-airoli',
    file: 'mindspace-airoli.json',
    name: 'Mindspace Airoli East',
    lat: 19.1614,
    lng: 73.0021,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#4338ca',
    companies: ['Accenture', 'Capgemini', 'CitiusTech', 'Wipro', 'Sutherland', 'Reliance General'],
  },
  {
    id: 'nesco-mumbai',
    file: 'nesco-mumbai.json',
    name: 'NESCO IT Park Goregaon',
    lat: 19.1500,
    lng: 72.8563,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#1d4ed8',
    companies: ['KPMG', 'HSBC', 'PwC', 'BlackRock', 'MSCI', 'Ericsson', 'WeWork', 'HERE Technologies'],
  },
  // Tamil Nadu — Chennai (2 new + 1 existing = 3)
  {
    id: 'tidel-park-chennai',
    file: 'tidel-park-chennai.json',
    name: 'TIDEL Park Taramani',
    lat: 12.9896,
    lng: 80.2487,
    dLat: 0.0038,
    dLng: 0.0042,
    zoom: 16.5,
    color: '#0f766e',
    companies: ['TCS', 'Cognizant', 'HCLTech', 'Tech Mahindra', 'Infosys', 'Wipro', 'Verizon', 'Sify', 'FSS'],
  },
  {
    id: 'dlf-ramapuram-chennai',
    file: 'dlf-ramapuram-chennai.json',
    name: 'DLF Cyber City Chennai (Ramapuram)',
    lat: 13.0244,
    lng: 80.1772,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#0e7490',
    companies: ['Cognizant', 'IBM India', 'TCS', 'L&T Technology Services', 'NTT Data', 'Mphasis', 'Virtusa', 'Barclays', 'BNY Mellon', 'Sutherland', 'Boeing India', 'FourKites'],
  },
  // Haryana — Gurugram
  {
    id: 'dlf-cyber-city-ggn',
    file: 'dlf-cyber-city-ggn.json',
    name: 'DLF Cyber City Gurugram',
    lat: 28.4944,
    lng: 77.0906,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#1e40af',
    companies: ['Microsoft', 'Google', 'IBM', 'Oracle', 'SAP', 'Samsung', 'Deloitte', 'PwC', 'EY', 'KPMG', 'Accenture', 'AmEx', 'Bank of America', 'JPMorgan', 'Nokia', 'Ericsson', 'Genpact', 'Cognizant'],
  },
  // Uttar Pradesh — Noida & Lucknow
  {
    id: 'advant-navis-noida',
    file: 'advant-navis-noida.json',
    name: 'Advant Navis Business Park Noida',
    lat: 28.50085,
    lng: 77.41025,
    dLat: 0.0046,
    dLng: 0.0052,
    zoom: 16.2,
    color: '#0284c7',
    companies: ['Samsung', 'KPMG', 'IndiaMART', 'British Council', 'BHEL', 'NEC Technologies', 'WatchGuard'],
  },
  {
    id: 'hcl-it-city-lucknow',
    file: 'hcl-it-city-lucknow.json',
    name: 'HCL IT City Lucknow',
    lat: 26.79179,
    lng: 81.02400,
    dLat: 0.0048,
    dLng: 0.0054,
    zoom: 16.0,
    color: '#0369a1',
    companies: ['HCLTech'],
  },
  // West Bengal — Kolkata
  {
    id: 'dlf-it-park-kolkata',
    file: 'dlf-it-park-kolkata.json',
    name: 'DLF IT Park New Town Kolkata',
    lat: 22.5711,
    lng: 88.4682,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#0d9488',
    companies: ['IBM India', 'Tech Mahindra', 'Sify Technologies', 'ERevMax', 'Hyland Software', 'Edifixio', 'GE', 'Vodafone Idea'],
  },
  // Kerala — Thiruvananthapuram & Kochi
  {
    id: 'technopark-tvm',
    file: 'technopark-tvm.json',
    name: 'Technopark Thiruvananthapuram',
    lat: 8.5584,
    lng: 76.8813,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#15803d',
    companies: ['UST', 'TCS', 'Infosys', 'Oracle', 'Nissan Digital', 'EY', 'IBS Software', 'Tata Elxsi', 'Quest Global', 'Allianz Services', 'Envestnet'],
  },
  {
    id: 'infopark-kochi',
    file: 'infopark-kochi.json',
    name: 'Infopark Kochi Phase 1',
    lat: 10.0105,
    lng: 76.3631,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#047857',
    companies: ['Cognizant', 'TCS', 'UST', 'Wipro', 'IBS Software', 'Experian'],
  },
  // Gujarat — Gandhinagar
  {
    id: 'gift-city-gujarat',
    file: 'gift-city-gujarat.json',
    name: 'GIFT City Gandhinagar',
    lat: 23.1647,
    lng: 72.6802,
    dLat: 0.0050,
    dLng: 0.0056,
    zoom: 16.0,
    color: '#b45309',
    companies: ['JPMorgan', 'Standard Chartered', 'HSBC', 'Citibank', 'Deutsche Bank', 'Bank of America', 'SBI IFSC', 'TCS', 'Cognizant', 'HCLTech', 'Oracle', 'IndiaINX'],
  },
  // Chandigarh UT
  {
    id: 'rgctp-chandigarh',
    file: 'rgctp-chandigarh.json',
    name: 'Rajiv Gandhi Chandigarh Technology Park',
    lat: 30.7345,
    lng: 76.8295,
    dLat: 0.0050,
    dLng: 0.0058,
    zoom: 15.9,
    color: '#0f766e',
    companies: ['Infosys', 'Tech Mahindra', 'Bharti Airtel', 'Net Solutions', 'Netsmartz', 'Winshuttle', 'eClerx', 'Kays Harbor', 'FCS Software'],
  },
  // Odisha — Bhubaneswar
  {
    id: 'infocity-bhubaneswar',
    file: 'infocity-bhubaneswar.json',
    name: 'Infocity Bhubaneswar',
    lat: 20.3260,
    lng: 85.8190,
    dLat: 0.0046,
    dLng: 0.0052,
    zoom: 16.0,
    color: '#1d4ed8',
    companies: ['Infosys', 'Wipro', 'TCS', 'LTIMindtree', 'Tech Mahindra', 'Genpact'],
  },
  // Madhya Pradesh — Indore
  {
    id: 'crystal-it-park-indore',
    file: 'crystal-it-park-indore.json',
    name: 'Crystal IT Park Indore',
    lat: 22.6850,
    lng: 75.8710,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#7c3aed',
    companies: ['InfoBeans', 'YASH Technologies', 'Systango', 'Worldpay', 'Linkites', 'Hiteshi'],
  },
  // Rajasthan — Jaipur
  {
    id: 'mahindra-world-city-jaipur',
    file: 'mahindra-world-city-jaipur.json',
    name: 'Mahindra World City Jaipur (IT SEZ)',
    lat: 26.8100,
    lng: 75.6489,
    dLat: 0.0054,
    dLng: 0.0062,
    zoom: 15.8,
    color: '#be123c',
    companies: ['Infosys', 'Wipro', 'TCS', 'HCLTech', 'JCB', 'DHL'],
  },
  // Andhra Pradesh — Visakhapatnam
  {
    id: 'millennium-tower-vizag',
    file: 'millennium-tower-vizag.json',
    name: 'Millennium IT Tower (Rushikonda Hill 3)',
    lat: 17.7830,
    lng: 83.3800,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.2,
    color: '#0369a1',
    companies: ['Fintech Valley Vizag Units', 'IT/ITeS Incubation Hub'],
  },
];

function unescapeXml(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function polygonStats(ring) {
  if (ring.length < 4) return null;
  let latSum = 0;
  let lngSum = 0;
  const n = ring.length - 1;
  for (let i = 0; i < n; i++) {
    lngSum += ring[i][0];
    latSum += ring[i][1];
  }
  const cy = latSum / n;
  const cx = lngSum / n;
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((cy * Math.PI) / 180);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let area2 = 0;
  for (let i = 0; i < n; i++) {
    const x0 = (ring[i][0] - cx) * mPerDegLng;
    const y0 = (ring[i][1] - cy) * mPerDegLat;
    const x1 = (ring[i + 1][0] - cx) * mPerDegLng;
    const y1 = (ring[i + 1][1] - cy) * mPerDegLat;
    area2 += x0 * y1 - x1 * y0;
    if (x0 < minX) minX = x0;
    if (x0 > maxX) maxX = x0;
    if (y0 < minY) minY = y0;
    if (y0 > maxY) maxY = y0;
  }
  const areaSqM = Math.abs(area2) * 0.5;
  return {
    cx: +cx.toFixed(6),
    cy: +cy.toFixed(6),
    widthM: Math.max(4, Math.round(maxX - minX)),
    depthM: Math.max(4, Math.round(maxY - minY)),
    areaSqM: Math.round(areaSqM),
    areaSqFt: Math.round(areaSqM * 10.7639),
  };
}

function parseOsmXml(xml, park) {
  const nodes = new Map();
  const nodeRe = /<node\s+id="(\d+)"[^>]*lat="([0-9.-]+)"[^>]*lon="([0-9.-]+)"/g;
  let m;
  while ((m = nodeRe.exec(xml))) {
    nodes.set(m[1], [Number(m[3]), Number(m[2])]);
  }

  const ways = [];
  const wayRe = /<way\s+id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g;
  while ((m = wayRe.exec(xml))) {
    const wid = m[1];
    const inner = m[2];
    const nds = [];
    const ndRe = /<nd\s+ref="(\d+)"/g;
    let nm;
    while ((nm = ndRe.exec(inner))) {
      const pt = nodes.get(nm[1]);
      if (pt) nds.push(pt);
    }
    const tags = {};
    const tagRe = /<tag\s+k="([^"]+)"\s+v="([^"]*)"/g;
    let tm;
    while ((tm = tagRe.exec(inner))) {
      tags[unescapeXml(tm[1])] = unescapeXml(tm[2]);
    }
    if (nds.length >= 2) ways.push({ id: wid, coords: nds, tags });
  }

  const buildings = [];
  const roads = [];
  const walkways = [];
  const greens = [];
  const pois = [];

  const ROAD_TYPES = new Set([
    'motorway', 'trunk', 'primary', 'secondary', 'tertiary',
    'unclassified', 'residential', 'service', 'living_street',
    'primary_link', 'secondary_link', 'tertiary_link',
  ]);
  const WALK_TYPES = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway']);

  for (const w of ways) {
    const t = w.tags;
    const isClosed =
      w.coords.length >= 4 &&
      w.coords[0][0] === w.coords[w.coords.length - 1][0] &&
      w.coords[0][1] === w.coords[w.coords.length - 1][1];

    if (t.building && t.building !== 'no' && isClosed) {
      const st = polygonStats(w.coords);
      if (!st || st.areaSqM < 45) continue;
      let levels = 0;
      let heightSource = 'Estimated from footprint & zone';
      const parsedLvl = parseFloat((t['building:levels'] || '').replace(/[^\d.]/g, ''));
      const parsedH = parseFloat((t.height || '').replace(/[^\d.]/g, ''));
      if (Number.isFinite(parsedLvl) && parsedLvl >= 1 && parsedLvl <= 65) {
        levels = Math.round(parsedLvl);
        heightSource = 'OpenStreetMap building:levels';
      } else if (Number.isFinite(parsedH) && parsedH >= 3 && parsedH <= 300) {
        levels = Math.max(1, Math.min(65, Math.round(parsedH / 3.8)));
        heightSource = 'OpenStreetMap height tag';
      } else {
        if (t.building === 'commercial' || t.building === 'office') {
          levels = st.areaSqM > 2800 ? 11 : st.areaSqM > 1400 ? 9 : st.areaSqM > 600 ? 6 : 4;
        } else if (t.building === 'apartments') {
          levels = st.areaSqM > 800 ? 12 : 7;
        } else if (t.building === 'parking' || t.building === 'garage') {
          levels = 4;
        } else if (t.building === 'house' || t.building === 'shed' || t.building === 'roof') {
          levels = 1;
        } else {
          levels = st.areaSqM > 3200 ? 9 : st.areaSqM > 1400 ? 6 : st.areaSqM > 600 ? 4 : 2;
        }
      }
      const height =
        Number.isFinite(parsedH) && parsedH >= 3 ? +parsedH.toFixed(1) : +(levels * 3.8).toFixed(1);
      const bName = t.name || t['addr:housename'] || '';
      const isNamedMajor = Boolean(bName && st.areaSqM >= 260);
      const isLargeOffice = !bName && (t.building === 'office' || t.building === 'commercial') && st.areaSqM >= 1800;

      // Match verified tenant names only when OSM explicitly names the building with a company
      const matchedTenants = [];
      if (bName) {
        const bLow = bName.toLowerCase();
        for (const co of park.companies) {
          const token = co.toLowerCase().split(/\s+/)[0];
          if (token.length >= 3 && bLow.includes(token)) {
            matchedTenants.push(co);
          }
        }
      }

      buildings.push({
        type: 'Feature',
        properties: {
          id: `osm-w${w.id}`,
          name: bName,
          btype: t.building === 'yes' ? (st.areaSqM > 1200 ? 'office' : 'building') : t.building,
          levels,
          height,
          base: 0,
          areaSqM: st.areaSqM,
          areaSqFt: st.areaSqFt,
          widthM: st.widthM,
          depthM: st.depthM,
          cx: st.cx,
          cy: st.cy,
          isCore: isNamedMajor || isLargeOffice,
          color: isNamedMajor ? park.color : st.areaSqM > 1400 ? '#94a3b8' : '#cbd5e1',
          tenants: matchedTenants,
          note: bName
            ? `${bName} (${st.widthM}×${st.depthM}m, ${st.areaSqM.toLocaleString()} m²).`
            : `${t.building} footprint (${st.areaSqM.toLocaleString()} m²).`,
          source: heightSource,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [w.coords.map((c) => [+c[0].toFixed(6), +c[1].toFixed(6)])],
        },
      });
    } else if (t.highway && ROAD_TYPES.has(t.highway)) {
      roads.push({
        type: 'Feature',
        properties: {
          id: `r-${w.id}`,
          kind: t.highway,
          name: t.name || '',
          oneway: t.oneway === 'yes',
        },
        geometry: {
          type: 'LineString',
          coordinates: w.coords.map((c) => [+c[0].toFixed(6), +c[1].toFixed(6)]),
        },
      });
    } else if (t.highway && WALK_TYPES.has(t.highway)) {
      walkways.push({
        type: 'Feature',
        properties: { id: `wk-${w.id}`, kind: t.highway },
        geometry: {
          type: 'LineString',
          coordinates: w.coords.map((c) => [+c[0].toFixed(6), +c[1].toFixed(6)]),
        },
      });
    } else if (
      isClosed &&
      (['park', 'garden', 'pitch', 'playground'].includes(t.leisure || '') ||
        ['grass', 'meadow', 'forest', 'recreation_ground'].includes(t.landuse || '') ||
        ['wood', 'grassland', 'scrub'].includes(t.natural || ''))
    ) {
      greens.push({
        type: 'Feature',
        properties: { id: `g-${w.id}`, kind: t.leisure || t.landuse || t.natural || 'park' },
        geometry: {
          type: 'Polygon',
          coordinates: [w.coords.map((c) => [+c[0].toFixed(6), +c[1].toFixed(6)])],
        },
      });
    }
  }

  // Cap core labels at 22 largest named buildings so map labels remain clean
  const namedCore = buildings
    .filter((f) => f.properties.isCore && f.properties.name)
    .sort((a, b) => b.properties.areaSqM - a.properties.areaSqM);
  if (namedCore.length > 22) {
    for (const f of namedCore.slice(22)) {
      f.properties.isCore = false;
    }
  }
  const unnamedCore = buildings.filter((f) => f.properties.isCore && !f.properties.name);
  for (const f of unnamedCore) f.properties.isCore = false;

  const coreCount = buildings.filter((f) => f.properties.isCore).length;

  return {
    dataset: {
      key: park.id,
      id: park.id,
      center: [+park.lng.toFixed(6), +park.lat.toFixed(6)],
      zoom: park.zoom,
      pitch: 56,
      bearing: 18,
      buildings: { type: 'FeatureCollection', features: buildings },
      roads: { type: 'FeatureCollection', features: roads },
      walkways: { type: 'FeatureCollection', features: walkways },
      greens: { type: 'FeatureCollection', features: greens },
      pois,
    },
    stats: {
      buildings: buildings.length,
      named: coreCount,
      roads: roads.length,
      walkways: walkways.length,
      greens: greens.length,
    },
  };
}

async function fetchOsm(park, retries = 3) {
  const bbox = `${(park.lng - park.dLng).toFixed(5)},${(park.lat - park.dLat).toFixed(5)},${(park.lng + park.dLng).toFixed(5)},${(park.lat + park.dLat).toFixed(5)}`;
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Campus3DAtlas/1.0 (https://campus3d.local)' },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

async function main() {
  const outDir = 'src/data/osmParks';
  fs.mkdirSync(outDir, { recursive: true });
  const manifest = [];

  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const onlySet = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;

  for (const park of NEW_PARKS) {
    const outPath = path.join(outDir, park.file);
    if (onlySet && !onlySet.has(park.id) && fs.existsSync(outPath)) {
      const existing = JSON.parse(fs.readFileSync(outPath, 'utf8'));
      const stats = {
        buildings: existing.buildings.features.length,
        named: existing.buildings.features.filter((f) => f.properties.isCore).length,
        roads: existing.roads.features.length,
        walkways: existing.walkways.features.length,
        greens: existing.greens.features.length,
      };
      manifest.push({ id: park.id, file: park.file, ...stats });
      continue;
    }
    try {
      const xml = await fetchOsm(park);
      const { dataset, stats } = parseOsmXml(xml, park);
      fs.writeFileSync(outPath, JSON.stringify(dataset));
      manifest.push({
        id: park.id,
        file: park.file,
        ...stats,
      });
      console.log(
        `${park.id.padEnd(29)} blds=${String(stats.buildings).padStart(3)} named=${String(stats.named).padStart(2)} roads=${String(stats.roads).padStart(3)} greens=${String(stats.greens).padStart(2)}`
      );
      await new Promise((r) => setTimeout(r, 450));
    } catch (err) {
      console.error(`FAILED ${park.id}: ${err.message}`);
    }
  }

  // Write lazy loaders & summary counts so sidebar renders instant counts without bundling every JSON eagerly
  const lines = [
    `import type { OsmParkDataset } from '../../types/osmPark';`,
    ``,
    `export interface ParkOsmStats {`,
    `  buildings: number;`,
    `  named: number;`,
    `  roads: number;`,
    `  walkways: number;`,
    `  greens: number;`,
    `}`,
    ``,
    `export interface LazyParkEntry {`,
    `  stats: ParkOsmStats;`,
    `  load: () => Promise<OsmParkDataset>;`,
    `}`,
    ``,
    `export const LAZY_OSM_PARKS: Record<string, LazyParkEntry> = {`,
  ];
  for (const m of manifest) {
    lines.push(`  '${m.id}': {`);
    lines.push(
      `    stats: { buildings: ${m.buildings}, named: ${m.named}, roads: ${m.roads}, walkways: ${m.walkways}, greens: ${m.greens} },`
    );
    lines.push(
      `    load: () => import('./${m.file}').then((mod) => mod.default as unknown as OsmParkDataset),`
    );
    lines.push(`  },`);
  }
  lines.push(`};`);
  lines.push(``);
  fs.writeFileSync(path.join(outDir, 'loaders.ts'), lines.join('\n'));
  console.log(`\nWrote ${manifest.length}/${NEW_PARKS.length} new real OSM IT park datasets + loaders.ts!`);
}

main();
