import fs from 'node:fs';
import path from 'node:path';

const MORE_PARKS = [
  // Karnataka — Mysuru
  {
    id: 'infosys-mysuru',
    file: 'infosys-mysuru.json',
    name: 'Infosys Global Education Center Mysuru',
    lat: 12.3614,
    lng: 76.5929,
    dLat: 0.0052,
    dLng: 0.0058,
    zoom: 15.8,
    color: '#0369a1',
    companies: ['Infosys'],
  },
  // Telangana — Hyderabad
  {
    id: 'divyasree-orion-hyd',
    file: 'divyasree-orion-hyd.json',
    name: 'Divyasree Orion & The Skyview Raidurg',
    lat: 17.4265,
    lng: 78.3779,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#0f766e',
    companies: ['Accenture', 'Wells Fargo', 'Meta', 'Qualcomm', 'DBS Bank', 'EY', 'Infor', 'Providence'],
  },
  {
    id: 'gar-infobahn-hyd',
    file: 'gar-infobahn-hyd.json',
    name: 'GAR Infobahn Kokapet',
    lat: 17.4038,
    lng: 78.3206,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#0284c7',
    companies: ['TCS', 'Honeywell', 'Amazon', 'Capgemini', 'Optum'],
  },
  {
    id: 'tcs-synergy-park-hyd',
    file: 'tcs-synergy-park-hyd.json',
    name: 'TCS Synergy Park Gachibowli',
    lat: 17.4499,
    lng: 78.3508,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#1d4ed8',
    companies: ['TCS'],
  },
  {
    id: 'infosys-pocharam-hyd',
    file: 'infosys-pocharam-hyd.json',
    name: 'Infosys SEZ Campus Pocharam',
    lat: 17.4485,
    lng: 78.6333,
    dLat: 0.0050,
    dLng: 0.0056,
    zoom: 15.9,
    color: '#0e7490',
    companies: ['Infosys'],
  },
  // Maharashtra — Mumbai, Navi Mumbai, Pune & Nagpur
  {
    id: 'mindspace-malad-mumbai',
    file: 'mindspace-malad-mumbai.json',
    name: 'Mindspace Malad West',
    lat: 19.1821,
    lng: 72.8354,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#4f46e5',
    companies: ['J.P. Morgan', 'Tech Mahindra', 'Firstsource', 'Concentrix', 'Travelex', 'Smartworks'],
  },
  {
    id: 'hiranandani-powai-mumbai',
    file: 'hiranandani-powai-mumbai.json',
    name: 'Hiranandani Business Park Powai',
    lat: 19.1184,
    lng: 72.9137,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#1e40af',
    companies: ['Deloitte', 'Nomura', 'TCS', 'CRISIL', 'ServiceNow', 'Yotta', 'Schindler'],
  },
  {
    id: 'mbp-mahape-navi-mumbai',
    file: 'mbp-mahape-navi-mumbai.json',
    name: 'Millennium Business Park Mahape',
    lat: 19.1081,
    lng: 73.0179,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#0369a1',
    companies: ['GBIM Technologies', 'Arrk Solutions', 'Hexaware', 'IT/ITeS Units'],
  },
  {
    id: 'panchshil-yerawada-pune',
    file: 'panchshil-yerawada-pune.json',
    name: 'Panchshil Tech Park One Yerawada',
    lat: 18.5536,
    lng: 73.8920,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#b45309',
    companies: ['Rocket Software', 'Workday', 'TransUnion', 'Marvell', 'Avalara'],
  },
  {
    id: 'mihan-sez-nagpur',
    file: 'mihan-sez-nagpur.json',
    name: 'MIHAN IT SEZ Nagpur',
    lat: 21.0578,
    lng: 79.0280,
    dLat: 0.0052,
    dLng: 0.0058,
    zoom: 15.8,
    color: '#c2410c',
    companies: ['TCS', 'Infosys', 'Tech Mahindra', 'HCLTech', 'Hexaware', 'GlobalLogic', 'InfoCepts'],
  },
  // Tamil Nadu — Chennai & Coimbatore
  {
    id: 'olympia-tech-park-chennai',
    file: 'olympia-tech-park-chennai.json',
    name: 'Olympia Tech Park Guindy',
    lat: 13.0101,
    lng: 80.2112,
    dLat: 0.0038,
    dLng: 0.0042,
    zoom: 16.5,
    color: '#0d9488',
    companies: ['HPE', 'Verizon', 'DXC Technology', 'Alight Solutions', 'Celestica', 'Visteon', 'CohnReznick'],
  },
  {
    id: 'rmz-millenia-chennai',
    file: 'rmz-millenia-chennai.json',
    name: 'RMZ Millenia Business Park Perungudi',
    lat: 12.9670,
    lng: 80.2440,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#0f766e',
    companies: ['Tiger Analytics', 'IndiQube', 'Innov8', 'IT/GCC Units'],
  },
  {
    id: 'elcot-sholinganallur-chennai',
    file: 'elcot-sholinganallur-chennai.json',
    name: 'ELCOT IT Park Sholinganallur',
    lat: 12.9105,
    lng: 80.2268,
    dLat: 0.0046,
    dLng: 0.0050,
    zoom: 16.1,
    color: '#0e7490',
    companies: ['Wipro', 'HCLTech', 'Cognizant', 'TCS', 'Tech Mahindra', 'PayPal'],
  },
  {
    id: 'tidel-park-coimbatore',
    file: 'tidel-park-coimbatore.json',
    name: 'TIDEL Park Coimbatore',
    lat: 11.0317,
    lng: 77.0187,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#047857',
    companies: ['Accenture', 'Bosch', 'Wipro', 'HCLTech', 'Exterro', 'Payoda', 'Skava', 'Personiv'],
  },
  // Haryana — Gurugram
  {
    id: 'candor-sec48-ggn',
    file: 'candor-sec48-ggn.json',
    name: 'Candor TechSpace Sector 48 Gurugram',
    lat: 28.4253,
    lng: 77.0312,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#1d4ed8',
    companies: ['Cognizant', 'Aon', 'Genpact', 'Evalueserve', 'Colt Technology', 'Marelli', 'Aricent'],
  },
  {
    id: 'unitech-cyber-park-ggn',
    file: 'unitech-cyber-park-ggn.json',
    name: 'Unitech Cyber Park Sector 39 Gurugram',
    lat: 28.4434,
    lng: 77.0561,
    dLat: 0.0040,
    dLng: 0.0044,
    zoom: 16.4,
    color: '#2563eb',
    companies: ['Regus', 'Awfis', 'IndiQube', 'Innov8', 'IT/ITeS Units'],
  },
  // Uttar Pradesh — Noida
  {
    id: 'candor-sec62-noida',
    file: 'candor-sec62-noida.json',
    name: 'Candor TechSpace Sector 62 Noida',
    lat: 28.6234,
    lng: 77.3639,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#0284c7',
    companies: ['Barclays', 'Amazon', 'Ericsson', 'Nagarro', 'Paytm', 'Samsung'],
  },
  {
    id: 'logix-cyber-park-noida',
    file: 'logix-cyber-park-noida.json',
    name: 'Logix Cyber Park Sector 62 Noida',
    lat: 28.6092,
    lng: 77.3443,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#0369a1',
    companies: ['Samsung', 'NEC', 'RateGain', 'DXC', 'IT/ITeS Units'],
  },
  // West Bengal — Kolkata
  {
    id: 'salt-lake-sector-v-kolkata',
    file: 'salt-lake-sector-v-kolkata.json',
    name: 'Salt Lake Sector V IT Hub (Webel)',
    lat: 22.5756,
    lng: 88.4289,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#0d9488',
    companies: ['Cognizant', 'TCS', 'Mindteck', 'Genpact', 'Webskitters', 'Pitangent'],
  },
  {
    id: 'tcs-gitanjali-kolkata',
    file: 'tcs-gitanjali-kolkata.json',
    name: 'TCS Gitanjali Park New Town',
    lat: 22.5813,
    lng: 88.4858,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#0f766e',
    companies: ['TCS'],
  },
  // Kerala — Kozhikode
  {
    id: 'cyberpark-kozhikode',
    file: 'cyberpark-kozhikode.json',
    name: 'UL CyberPark & Cyberpark Kozhikode',
    lat: 11.2550,
    lng: 75.8285,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#15803d',
    companies: ['Tata Elxsi', 'QBurst', 'Acodez', 'UL Technology Solutions', 'Netstager', 'Gritstone'],
  },
  // Gujarat — Gandhinagar
  {
    id: 'infocity-gandhinagar',
    file: 'infocity-gandhinagar.json',
    name: 'Infocity Gandhinagar',
    lat: 23.1920,
    lng: 72.6343,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#b45309',
    companies: ['TCS', 'Tata Communications', 'STPI', 'Prismetric', 'IT/ITeS Units'],
  },
  // Madhya Pradesh — Indore
  {
    id: 'super-corridor-indore',
    file: 'super-corridor-indore.json',
    name: 'Infosys & TCS Super Corridor Indore',
    lat: 22.7558,
    lng: 75.8068,
    dLat: 0.0048,
    dLng: 0.0054,
    zoom: 16.0,
    color: '#7c3aed',
    companies: ['TCS', 'Infosys'],
  },
  // Rajasthan — Jaipur
  {
    id: 'epip-sitapura-jaipur',
    file: 'epip-sitapura-jaipur.json',
    name: 'EPIP Sitapura IT Park Jaipur',
    lat: 26.7937,
    lng: 75.8459,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#be123c',
    companies: ['Metacube', 'Pratham Software', 'DSL Infosys', 'AnkTech'],
  },
  // Andhra Pradesh — Vijayawada
  {
    id: 'medha-it-tower-vijayawada',
    file: 'medha-it-tower-vijayawada.json',
    name: 'Medha IT Tower Vijayawada (Gannavaram)',
    lat: 16.5332,
    lng: 80.8016,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#0369a1',
    companies: ['HCL', 'Tech Mahindra', 'iSprout', 'Inflocuris'],
  },
  // Punjab — Mohali (NEW STATE #15)
  {
    id: 'quarkcity-mohali',
    file: 'quarkcity-mohali.json',
    name: 'QuarkCity IT SEZ Mohali',
    lat: 30.7142,
    lng: 76.7083,
    dLat: 0.0044,
    dLng: 0.0048,
    zoom: 16.2,
    color: '#4338ca',
    companies: ['Infosys', 'FIS', 'Alorica', 'Emerson', 'Evry', 'Bunge', 'Maropost'],
  },
  // Uttarakhand — Dehradun (NEW STATE #16)
  {
    id: 'it-park-dehradun',
    file: 'it-park-dehradun.json',
    name: 'Doon IT Park Dehradun',
    lat: 30.3630,
    lng: 78.0852,
    dLat: 0.0042,
    dLng: 0.0046,
    zoom: 16.3,
    color: '#0f766e',
    companies: ['Ramtech Software', 'FCS Software', 'Koenig Solutions', 'Cynoteck', 'Rubico IT'],
  },
  // Goa — Verna (NEW STATE #17)
  {
    id: 'verna-it-park-goa',
    file: 'verna-it-park-goa.json',
    name: 'Verna Electronic City & IT Hub Goa',
    lat: 15.3730,
    lng: 73.9272,
    dLat: 0.0046,
    dLng: 0.0052,
    zoom: 16.0,
    color: '#047857',
    companies: ['Open Destinations', 'Smartlink', 'D-Link', 'Goa IT/Electronics Units'],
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

  const namedCore = buildings
    .filter((f) => f.properties.isCore && f.properties.name)
    .sort((a, b) => b.properties.areaSqM - a.properties.areaSqM);
  if (namedCore.length > 22) {
    for (const f of namedCore.slice(22)) f.properties.isCore = false;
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
        headers: { 'User-Agent': 'Campus3DAtlas/1.1 (https://campus3d.local)' },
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
  const results = [];

  for (const park of MORE_PARKS) {
    const outPath = path.join(outDir, park.file);
    try {
      const xml = await fetchOsm(park);
      const { dataset, stats } = parseOsmXml(xml, park);
      fs.writeFileSync(outPath, JSON.stringify(dataset));
      results.push({ id: park.id, file: park.file, ...stats });
      console.log(
        `${park.id.padEnd(30)} blds=${String(stats.buildings).padStart(4)} named=${String(stats.named).padStart(2)} roads=${String(stats.roads).padStart(3)} walks=${String(stats.walkways).padStart(3)} greens=${String(stats.greens).padStart(2)}`
      );
      await new Promise((r) => setTimeout(r, 380));
    } catch (err) {
      console.error(`FAILED ${park.id}: ${err.message}`);
    }
  }

  console.log(`\nFetched ${results.length}/${MORE_PARKS.length} new OSM IT park datasets.`);
  fs.writeFileSync('/tmp/more_parks_stats.json', JSON.stringify(results, null, 2));
}

main();
