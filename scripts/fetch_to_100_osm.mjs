import fs from 'node:fs';
import path from 'node:path';

const PARKS_TO_100 = [
  // Telangana — Hyderabad (3 new → 10 total in Hyderabad!)
  { id: 'raheja-mindspace-pocharam-hyd', file: 'raheja-mindspace-pocharam-hyd.json', lat: 17.4475, lng: 78.6732, dLat: 0.0046, dLng: 0.0052, zoom: 16.1, color: '#0e7490', companies: ['TCS', 'Infosys', 'Raheja IT/ITeS Units'] },
  { id: 'phoenix-centaurus-hyd', file: 'phoenix-centaurus-hyd.json', lat: 17.4262, lng: 78.3411, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#1d4ed8', companies: ['Microsoft', 'Amazon', 'Qualcomm', 'Phoenix Tech Units'] },
  { id: 'meenakshi-tech-park-hyd', file: 'meenakshi-tech-park-hyd.json', lat: 17.4436, lng: 78.3693, dLat: 0.0038, dLng: 0.0042, zoom: 16.5, color: '#0f766e', companies: ['Deloitte', 'TCS', 'Tech Mahindra', 'Meenakshi Units'] },
  // Maharashtra — Pune (5 new), Navi Mumbai (1), Thane (2), Mumbai (2)
  { id: 'wtc-kharadi-pune', file: 'wtc-kharadi-pune.json', lat: 18.5519, lng: 73.9486, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#b45309', companies: ['ZS Associates', 'Hyundai Motor India', 'POSCO', 'WeWork', 'ICICI Bank', 'HDFC Bank'] },
  { id: 'giga-space-pune', file: 'giga-space-pune.json', lat: 18.5635, lng: 73.9182, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#c2410c', companies: ['GlobalLogic', 'Tech Mahindra', 'Nielsen India', 'Evosys', 'Danieli'] },
  { id: 'cerebrum-it-park-pune', file: 'cerebrum-it-park-pune.json', lat: 18.5446, lng: 73.9106, dLat: 0.0038, dLng: 0.0042, zoom: 16.5, color: '#ea580c', companies: ['Capgemini', 'Johnson Controls', 'Cybage', 'IntraEdge', 'EFC'] },
  { id: 'commerzone-yerawada-pune', file: 'commerzone-yerawada-pune.json', lat: 18.5620, lng: 73.8840, dLat: 0.0042, dLng: 0.0046, zoom: 16.3, color: '#d97706', companies: ['UBS', 'NVIDIA', 'BNY Mellon', 'TCS', 'Barclays', 'BP', 'Cadence', 'John Deere'] },
  { id: 'panchshil-balewadi-pune', file: 'panchshil-balewadi-pune.json', lat: 18.5608, lng: 73.7792, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#9a3412', companies: ['Cummins India', 'Veritas', 'Qualys', 'T-Systems', 'Siemens', 'Nutanix', 'Marvell'] },
  { id: 'rupa-renaissance-navi-mumbai', file: 'rupa-renaissance-navi-mumbai.json', lat: 19.0758, lng: 73.0163, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#4338ca', companies: ['Regus', 'Capgemini', 'MNC IT/ITeS Units'] },
  { id: 'gcorp-tech-park-thane', file: 'gcorp-tech-park-thane.json', lat: 19.2662, lng: 72.9818, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#4f46e5', companies: ['TCS', 'Wipro', 'IT/BFSI Corporate Units'] },
  { id: 'ashar-it-park-thane', file: 'ashar-it-park-thane.json', lat: 19.1983, lng: 72.9539, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#6366f1', companies: ['Software & BPM Units', 'Wagle Estate Tech Firms'] },
  { id: 'bkc-mumbai', file: 'bkc-mumbai.json', lat: 19.0602, lng: 72.8550, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#1e40af', companies: ['Apple', 'Google', 'Amazon', 'J.P. Morgan', 'Citi', 'ICICI', 'Reliance', 'NSE'] },
  { id: 'peninsula-corporate-mumbai', file: 'peninsula-corporate-mumbai.json', lat: 18.9989, lng: 72.8292, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#1d4ed8', companies: ['Microsoft', 'Meta', 'Goldman Sachs', 'EY', 'PwC', 'Axis Bank'] },
  // Uttar Pradesh — Noida & Greater Noida (4 new)
  { id: 'dlf-tech-park-noida', file: 'dlf-tech-park-noida.json', lat: 28.5989, lng: 77.3441, dLat: 0.0042, dLng: 0.0046, zoom: 16.3, color: '#0284c7', companies: ['TCS', 'Infosys', 'IT/ITeS Units'] },
  { id: 'embassy-oxygen-noida', file: 'embassy-oxygen-noida.json', lat: 28.5100, lng: 77.4383, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#0369a1', companies: ['MetLife', 'EXL', 'Optum', 'NTT Data', 'GlobalLogic'] },
  { id: 'candor-sec135-noida', file: 'candor-sec135-noida.json', lat: 28.4782, lng: 77.3931, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#0ea5e9', companies: ['TCS', 'Accenture', 'Cognizant', 'Genpact', 'Airtel'] },
  { id: 'wtc-greater-noida', file: 'wtc-greater-noida.json', lat: 28.4760, lng: 77.5080, dLat: 0.0046, dLng: 0.0052, zoom: 16.0, color: '#0284c7', companies: ['Wipro', 'IT/ITeS Units', 'Techzone Start-ups'] },
  // Haryana — Gurugram & Panchkula (5 new)
  { id: 'two-horizon-center-ggn', file: 'two-horizon-center-ggn.json', lat: 28.4508, lng: 77.0966, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#1e3a8a', companies: ['WeWork', 'Standard Chartered', 'Apple', 'EY', 'American Express'] },
  { id: 'dlf-downtown-ggn', file: 'dlf-downtown-ggn.json', lat: 28.5020, lng: 77.0910, dLat: 0.0042, dLng: 0.0046, zoom: 16.3, color: '#1e40af', companies: ['Executive Centre', 'GCC Tech Units', 'Global Consulting'] },
  { id: 'candor-sec21-ggn', file: 'candor-sec21-ggn.json', lat: 28.5134, lng: 77.0723, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#2563eb', companies: ['Aricent', 'Cognizant', 'Sapient', 'Genpact', 'Fidelity'] },
  { id: 'spaze-itech-park-ggn', file: 'spaze-itech-park-ggn.json', lat: 28.4133, lng: 77.0434, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#3b82f6', companies: ['Mid-size IT/ITeS Firms', 'Digital Agencies'] },
  { id: 'hsiidc-it-park-panchkula', file: 'hsiidc-it-park-panchkula.json', lat: 30.6921, lng: 76.8798, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#1d4ed8', companies: ['IT/ITeS Units', 'Tricity Software Hubs'] },
  // Delhi (NEW UT — 3 parks)
  { id: 'nehru-place-delhi', file: 'nehru-place-delhi.json', lat: 28.5472, lng: 77.2508, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#b91c1c', companies: ['IT Hardware & Software Hub', 'HP', 'Dell', 'Lenovo', 'Corporate Offices'] },
  { id: 'okhla-cyber-park-delhi', file: 'okhla-cyber-park-delhi.json', lat: 28.5546, lng: 77.2647, dLat: 0.0040, dLng: 0.0044, zoom: 16.4, color: '#dc2626', companies: ['NSIC Tech Hub', 'IT/ITeS Units', 'Electronics Firms'] },
  { id: 'mohan-coop-delhi', file: 'mohan-coop-delhi.json', lat: 28.5093, lng: 77.2991, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#991b1b', companies: ['TCS', 'IBM', 'Samsung', 'Microsoft Partner Units'] },
  // Tamil Nadu — Chennai, Madurai & Trichy (3 new → 10 total in TN!)
  { id: 'ambattur-it-park-chennai', file: 'ambattur-it-park-chennai.json', lat: 13.0922, lng: 80.1633, dLat: 0.0042, dLng: 0.0046, zoom: 16.3, color: '#0f766e', companies: ['HCLTech', 'TCS', 'Tata Communications', 'RBS', 'KocharTech'] },
  { id: 'elcot-madurai', file: 'elcot-madurai.json', lat: 9.9286, lng: 78.1828, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#0d9488', companies: ['HCLTech', 'Honeywell', 'ELCOT IT Units'] },
  { id: 'elcot-trichy', file: 'elcot-trichy.json', lat: 10.7353, lng: 78.7662, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#115e59', companies: ['VDart', 'Omega Healthcare', 'ELCOT IT Units'] },
  // Karnataka — Mangaluru & Hubballi (2 new, keeping Bengaluru strictly Top 10!)
  { id: 'infosys-mangaluru', file: 'infosys-mangaluru.json', lat: 12.8032, lng: 74.9634, dLat: 0.0048, dLng: 0.0054, zoom: 16.0, color: '#0369a1', companies: ['Infosys'] },
  { id: 'aryabhatta-tech-park-hubballi', file: 'aryabhatta-tech-park-hubballi.json', lat: 15.3647, lng: 75.1240, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#0284c7', companies: ['North Karnataka IT/ITeS Units', 'Startups'] },
  // Gujarat — Ahmedabad & Vadodara (2 new)
  { id: 'pinnacle-ahmedabad', file: 'pinnacle-ahmedabad.json', lat: 23.0208, lng: 72.5175, dLat: 0.0042, dLng: 0.0046, zoom: 16.3, color: '#b45309', companies: ['Corporate Rd IT/BFSI Firms', 'Vodafone', 'Pinnacle Units'] },
  { id: 'lt-knowledge-city-vadodara', file: 'lt-knowledge-city-vadodara.json', lat: 22.3070, lng: 73.2557, dLat: 0.0046, dLng: 0.0052, zoom: 16.1, color: '#d97706', companies: ['L&T Technology Services', 'IBM', 'Schneider Electric'] },
  // West Bengal — Kolkata (1 new)
  { id: 'candor-new-town-kolkata', file: 'candor-new-town-kolkata.json', lat: 22.5833, lng: 88.4764, dLat: 0.0042, dLng: 0.0046, zoom: 16.3, color: '#0d9488', companies: ['Accenture', 'Capgemini', 'TCS', 'Cognizant', 'Genpact'] },
  // Odisha — Bhubaneswar (1 new)
  { id: 'infovalley-bhubaneswar', file: 'infovalley-bhubaneswar.json', lat: 20.2342, lng: 85.7078, dLat: 0.0048, dLng: 0.0054, zoom: 16.0, color: '#1d4ed8', companies: ['Infosys', 'IT/EMC Park Units'] },
  // Madhya Pradesh — Bhopal (1 new)
  { id: 'it-park-bhopal', file: 'it-park-bhopal.json', lat: 23.2847, lng: 77.3889, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#7c3aed', companies: ['MPSEDC', 'STPI', 'Regional IT Units'] },
  // Punjab — Mohali (1 new)
  { id: 'infosys-it-city-mohali', file: 'infosys-it-city-mohali.json', lat: 30.6338, lng: 76.7317, dLat: 0.0046, dLng: 0.0052, zoom: 16.0, color: '#4338ca', companies: ['Infosys', 'Mohali IT City Units'] },
  // Bihar — Patna (NEW STATE)
  { id: 'stpi-patna', file: 'stpi-patna.json', lat: 25.6167, lng: 85.1167, dLat: 0.0042, dLng: 0.0046, zoom: 16.3, color: '#ea580c', companies: ['STPI Patna', 'Regional IT/ITeS Units'] },
  // Jharkhand — Ranchi (NEW STATE)
  { id: 'stpi-ranchi', file: 'stpi-ranchi.json', lat: 23.3515, lng: 85.3770, dLat: 0.0044, dLng: 0.0048, zoom: 16.2, color: '#047857', companies: ['STPI Ranchi', 'Regional Software Units'] },
  // Chhattisgarh — Raipur (NEW STATE)
  { id: 'naya-raipur-it-park', file: 'naya-raipur-it-park.json', lat: 21.1625, lng: 81.7825, dLat: 0.0046, dLng: 0.0052, zoom: 16.1, color: '#0891b2', companies: ['Naya Raipur IT SEZ', 'Regional IT Units'] },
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
  let latSum = 0, lngSum = 0;
  const n = ring.length - 1;
  for (let i = 0; i < n; i++) { lngSum += ring[i][0]; latSum += ring[i][1]; }
  const cy = latSum / n, cx = lngSum / n;
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((cy * Math.PI) / 180);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, area2 = 0;
  for (let i = 0; i < n; i++) {
    const x0 = (ring[i][0] - cx) * mPerDegLng, y0 = (ring[i][1] - cy) * mPerDegLat;
    const x1 = (ring[i + 1][0] - cx) * mPerDegLng, y1 = (ring[i + 1][1] - cy) * mPerDegLat;
    area2 += x0 * y1 - x1 * y0;
    if (x0 < minX) minX = x0; if (x0 > maxX) maxX = x0;
    if (y0 < minY) minY = y0; if (y0 > maxY) maxY = y0;
  }
  const areaSqM = Math.abs(area2) * 0.5;
  return { cx: +cx.toFixed(6), cy: +cy.toFixed(6), widthM: Math.max(4, Math.round(maxX - minX)), depthM: Math.max(4, Math.round(maxY - minY)), areaSqM: Math.round(areaSqM), areaSqFt: Math.round(areaSqM * 10.7639) };
}
function parseOsmXml(xml, park) {
  const nodes = new Map();
  const nodeRe = /<node\s+id="(\d+)"[^>]*lat="([0-9.-]+)"[^>]*lon="([0-9.-]+)"/g;
  let m;
  while ((m = nodeRe.exec(xml))) nodes.set(m[1], [Number(m[3]), Number(m[2])]);
  const ways = [];
  const wayRe = /<way\s+id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g;
  while ((m = wayRe.exec(xml))) {
    const nds = [];
    const ndRe = /<nd\s+ref="(\d+)"/g;
    let nm;
    while ((nm = ndRe.exec(m[2]))) { const pt = nodes.get(nm[1]); if (pt) nds.push(pt); }
    const tags = {};
    const tagRe = /<tag\s+k="([^"]+)"\s+v="([^"]*)"/g;
    let tm;
    while ((tm = tagRe.exec(m[2]))) tags[unescapeXml(tm[1])] = unescapeXml(tm[2]);
    if (nds.length >= 2) ways.push({ id: m[1], coords: nds, tags });
  }
  const buildings = [], roads = [], walkways = [], greens = [], pois = [];
  const ROAD_TYPES = new Set(['motorway','trunk','primary','secondary','tertiary','unclassified','residential','service','living_street','primary_link','secondary_link','tertiary_link']);
  const WALK_TYPES = new Set(['footway','path','pedestrian','steps','cycleway']);
  for (const w of ways) {
    const t = w.tags;
    const isClosed = w.coords.length >= 4 && w.coords[0][0] === w.coords[w.coords.length - 1][0] && w.coords[0][1] === w.coords[w.coords.length - 1][1];
    if (t.building && t.building !== 'no' && isClosed) {
      const st = polygonStats(w.coords);
      if (!st || st.areaSqM < 45) continue;
      let levels = 0, heightSource = 'Estimated from footprint & zone';
      const parsedLvl = parseFloat((t['building:levels'] || '').replace(/[^\d.]/g, ''));
      const parsedH = parseFloat((t.height || '').replace(/[^\d.]/g, ''));
      if (Number.isFinite(parsedLvl) && parsedLvl >= 1 && parsedLvl <= 65) { levels = Math.round(parsedLvl); heightSource = 'OpenStreetMap building:levels'; }
      else if (Number.isFinite(parsedH) && parsedH >= 3 && parsedH <= 300) { levels = Math.max(1, Math.min(65, Math.round(parsedH / 3.8))); heightSource = 'OpenStreetMap height tag'; }
      else {
        if (t.building === 'commercial' || t.building === 'office') levels = st.areaSqM > 2800 ? 11 : st.areaSqM > 1400 ? 9 : st.areaSqM > 600 ? 6 : 4;
        else if (t.building === 'apartments') levels = st.areaSqM > 800 ? 12 : 7;
        else if (t.building === 'parking' || t.building === 'garage') levels = 4;
        else if (t.building === 'house' || t.building === 'shed' || t.building === 'roof') levels = 1;
        else levels = st.areaSqM > 3200 ? 9 : st.areaSqM > 1400 ? 6 : st.areaSqM > 600 ? 4 : 2;
      }
      const height = Number.isFinite(parsedH) && parsedH >= 3 ? +parsedH.toFixed(1) : +(levels * 3.8).toFixed(1);
      const bName = t.name || t['addr:housename'] || '';
      const isNamedMajor = Boolean(bName && st.areaSqM >= 260);
      const matchedTenants = [];
      if (bName) {
        const bLow = bName.toLowerCase();
        for (const co of park.companies) {
          const token = co.toLowerCase().split(/\s+/)[0];
          if (token.length >= 3 && bLow.includes(token)) matchedTenants.push(co);
        }
      }
      buildings.push({
        type: 'Feature',
        properties: { id: `osm-w${w.id}`, name: bName, btype: t.building === 'yes' ? (st.areaSqM > 1200 ? 'office' : 'building') : t.building, levels, height, base: 0, areaSqM: st.areaSqM, areaSqFt: st.areaSqFt, widthM: st.widthM, depthM: st.depthM, cx: st.cx, cy: st.cy, isCore: isNamedMajor, color: isNamedMajor ? park.color : st.areaSqM > 1400 ? '#94a3b8' : '#cbd5e1', tenants: matchedTenants, note: bName ? `${bName} (${st.widthM}×${st.depthM}m, ${st.areaSqM.toLocaleString()} m²).` : `${t.building} footprint (${st.areaSqM.toLocaleString()} m²).`, source: heightSource },
        geometry: { type: 'Polygon', coordinates: [w.coords.map((c) => [+c[0].toFixed(6), +c[1].toFixed(6)])] },
      });
    } else if (t.highway && ROAD_TYPES.has(t.highway)) {
      roads.push({ type: 'Feature', properties: { id: `r-${w.id}`, kind: t.highway, name: t.name || '', oneway: t.oneway === 'yes' }, geometry: { type: 'LineString', coordinates: w.coords.map((c) => [+c[0].toFixed(6), +c[1].toFixed(6)]) } });
    } else if (t.highway && WALK_TYPES.has(t.highway)) {
      walkways.push({ type: 'Feature', properties: { id: `wk-${w.id}`, kind: t.highway }, geometry: { type: 'LineString', coordinates: w.coords.map((c) => [+c[0].toFixed(6), +c[1].toFixed(6)]) } });
    } else if (isClosed && (['park','garden','pitch','playground'].includes(t.leisure || '') || ['grass','meadow','forest','recreation_ground'].includes(t.landuse || '') || ['wood','grassland','scrub'].includes(t.natural || ''))) {
      greens.push({ type: 'Feature', properties: { id: `g-${w.id}`, kind: t.leisure || t.landuse || t.natural || 'park' }, geometry: { type: 'Polygon', coordinates: [w.coords.map((c) => [+c[0].toFixed(6), +c[1].toFixed(6)])] } });
    }
  }
  const namedCore = buildings.filter((f) => f.properties.isCore && f.properties.name).sort((a, b) => b.properties.areaSqM - a.properties.areaSqM);
  if (namedCore.length > 22) for (const f of namedCore.slice(22)) f.properties.isCore = false;
  return {
    dataset: { key: park.id, id: park.id, center: [+park.lng.toFixed(6), +park.lat.toFixed(6)], zoom: park.zoom, pitch: 56, bearing: 18, buildings: { type: 'FeatureCollection', features: buildings }, roads: { type: 'FeatureCollection', features: roads }, walkways: { type: 'FeatureCollection', features: walkways }, greens: { type: 'FeatureCollection', features: greens }, pois },
    stats: { buildings: buildings.length, named: buildings.filter((f) => f.properties.isCore).length, roads: roads.length, walkways: walkways.length, greens: greens.length },
  };
}
async function fetchOsm(park, retries = 3) {
  const bbox = `${(park.lng - park.dLng).toFixed(5)},${(park.lat - park.dLat).toFixed(5)},${(park.lng + park.dLng).toFixed(5)},${(park.lat + park.dLat).toFixed(5)}`;
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Campus3DAtlas/1.2 (https://campus3d.local)' }, signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 1400 * attempt));
    }
  }
}
async function main() {
  const outDir = 'src/data/osmParks';
  const results = [];
  // Fetch politely in pairs to keep runtime fast (~25-35s)
  for (let i = 0; i < PARKS_TO_100.length; i += 2) {
    const batch = PARKS_TO_100.slice(i, i + 2);
    await Promise.all(batch.map(async (park) => {
      try {
        const xml = await fetchOsm(park);
        const { dataset, stats } = parseOsmXml(xml, park);
        fs.writeFileSync(path.join(outDir, park.file), JSON.stringify(dataset));
        results.push({ id: park.id, file: park.file, ...stats });
        console.log(`${park.id.padEnd(32)} blds=${String(stats.buildings).padStart(4)} named=${String(stats.named).padStart(2)} roads=${String(stats.roads).padStart(3)} greens=${String(stats.greens).padStart(2)}`);
      } catch (err) {
        console.error(`FAILED ${park.id}: ${err.message}`);
      }
    }));
    await new Promise((r) => setTimeout(r, 350));
  }
  fs.writeFileSync('/tmp/parks_to_100_stats.json', JSON.stringify(results, null, 2));
  console.log(`\nFetched ${results.length}/${PARKS_TO_100.length} OSM datasets -> /tmp/parks_to_100_stats.json`);
}
main();
