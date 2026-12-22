import fs from 'node:fs';
import path from 'node:path';

// Parse campuses from src/data/campuses.ts by splitting on each campus object block
function parseCampuses() {
  const txt = fs.readFileSync('src/data/campuses.ts', 'utf8');
  const start = txt.indexOf('export const CAMPUSES: Campus[] = [');
  const end = txt.indexOf('export const CAMPUS_BY_ID');
  const body = txt.slice(start, end);
  const blocks = body.split(/\n  \{\n    id: '/).slice(1);
  return blocks.map((b) => {
    const id = b.slice(0, b.indexOf("'"));
    const str = (key) => {
      const m = b.match(new RegExp(`${key}:\\s*'([^']*)'`));
      return m ? m[1] : '';
    };
    const num = (key) => {
      const m = b.match(new RegExp(`${key}:\\s*(-?[0-9.]+)`));
      return m ? Number(m[1]) : 0;
    };
    const color = (key) => {
      const m = b.match(new RegExp(`${key}:\\s*'(#[^']+)'`));
      return m ? m[1] : '#3b739c';
    };
    return {
      id,
      name: str('name'),
      shortLabel: str('shortLabel'),
      company: str('company'),
      city: str('city'),
      address: str('address'),
      lat: num('lat'),
      lng: num('lng'),
      floors: num('floors'),
      height: num('height'),
      frameColor: color('frame'),
      glassColor: color('glass'),
      accentColor: color('accent'),
    };
  });
}

function unescapeXml(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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

function parseOsmXml(xml, campus) {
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
      let heightSource = 'Estimated from surrounding context';
      const parsedLvl = parseFloat((t['building:levels'] || '').replace(/[^\d.]/g, ''));
      const parsedH = parseFloat((t.height || '').replace(/[^\d.]/g, ''));
      if (Number.isFinite(parsedLvl) && parsedLvl >= 1 && parsedLvl <= 60) {
        levels = Math.round(parsedLvl);
        heightSource = 'OpenStreetMap building:levels';
      } else if (Number.isFinite(parsedH) && parsedH >= 3 && parsedH <= 260) {
        levels = Math.max(1, Math.min(60, Math.round(parsedH / 3.8)));
        heightSource = 'OpenStreetMap height tag';
      } else {
        // Sensible height estimate based on building footprint & type
        if (t.building === 'commercial' || t.building === 'office') {
          levels = st.areaSqM > 2000 ? 8 : st.areaSqM > 900 ? 6 : 4;
        } else if (t.building === 'apartments') {
          levels = st.areaSqM > 800 ? 10 : 6;
        } else if (t.building === 'parking' || t.building === 'garage') {
          levels = 4;
        } else if (t.building === 'house' || t.building === 'shed' || t.building === 'roof') {
          levels = 1;
        } else {
          levels = st.areaSqM > 2500 ? 6 : st.areaSqM > 1000 ? 4 : 2;
        }
      }
      const height = Number.isFinite(parsedH) && parsedH >= 3 ? +parsedH.toFixed(1) : +(levels * 3.8).toFixed(1);
      buildings.push({
        type: 'Feature',
        properties: {
          id: `osm-w${w.id}`,
          name: t.name || t['addr:housename'] || '',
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
          isCore: false,
          color: st.areaSqM > 1200 ? '#cbd5e1' : '#d6dce4',
          tenants: [],
          note: t.name ? `${t.building} (${st.areaSqM.toLocaleString()} m²)` : '',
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

  // Pick the hero building closest to the campus pin (boosting name matches and large office blocks)
  const companyLower = campus.company.toLowerCase();
  const shortTokens = campus.shortLabel
    .toLowerCase()
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !['the', 'park', 'tech', 'india', 'hub', 'hq', 'blr', 'hyd', 'omr', 'pune'].includes(tok));

  let bestIdx = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < buildings.length; i++) {
    const p = buildings[i].properties;
    const dist = haversineM(campus.lat, campus.lng, p.cy, p.cx);
    if (dist > 340) continue;
    const nm = p.name.toLowerCase();
    let score = Math.min(2400, p.areaSqM) / 14 - dist * 0.9;
    if (nm.includes(companyLower) || (companyLower === 'tech mahindra' && nm.includes('tech m'))) {
      score += 420;
    }
    if (shortTokens.some((tok) => nm.includes(tok))) score += 260;
    if (p.areaSqM >= 600) score += 120;
    if (p.btype === 'office' || p.btype === 'commercial') score += 90;
    if (['shed', 'house', 'hut', 'kiosk', 'security', 'toilet', 'roof', 'parking'].includes(p.btype)) score -= 350;
    if (/canteen|metro|station|convention|panchayat|police|community center|saki naka/i.test(nm)) score -= 900;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx >= 0) {
    const hero = buildings[bestIdx].properties;
    const origName = hero.name;
    hero.isCore = true;
    hero.name = origName ? `${origName} · ${campus.shortLabel}` : campus.shortLabel;
    hero.btype = 'office';
    hero.color = campus.frameColor || campus.accentColor || '#cbd5e1';
    hero.tenants = [campus.company];
    if (hero.source === 'Estimated from surrounding context') {
      hero.levels = campus.floors;
      hero.height = campus.height;
      hero.source = 'OpenStreetMap footprint · Campus height est.';
    } else {
      hero.source = `OpenStreetMap (${hero.source})`;
    }
    hero.note = `${campus.address} — real OpenStreetMap building polygon (${hero.widthM}×${hero.depthM}m, ${hero.areaSqM.toLocaleString()} m²).`;
  }

  // Mark up to 6 other large nearby named buildings as core labels for rich context
  const extraNamed = buildings
    .map((f, idx) => ({ f, idx, dist: haversineM(campus.lat, campus.lng, f.properties.cy, f.properties.cx) }))
    .filter(({ f, idx, dist }) => idx !== bestIdx && f.properties.name && dist < 320 && f.properties.areaSqM > 250)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 6);
  for (const { f } of extraNamed) {
    f.properties.isCore = true;
  }

  const center =
    bestIdx >= 0
      ? [buildings[bestIdx].properties.cx, buildings[bestIdx].properties.cy]
      : [+campus.lng.toFixed(6), +campus.lat.toFixed(6)];

  return {
    dataset: {
      key: campus.id,
      id: campus.id,
      center,
      zoom: 17.1,
      pitch: 58,
      bearing: 24,
      buildings: { type: 'FeatureCollection', features: buildings },
      roads: { type: 'FeatureCollection', features: roads },
      walkways: { type: 'FeatureCollection', features: walkways },
      greens: { type: 'FeatureCollection', features: greens },
      pois,
    },
    heroBuildingId: bestIdx >= 0 ? buildings[bestIdx].properties.id : null,
    buildingCount: buildings.length,
    roadCount: roads.length,
    heroName: bestIdx >= 0 ? buildings[bestIdx].properties.name : null,
    heroArea: bestIdx >= 0 ? buildings[bestIdx].properties.areaSqM : 0,
  };
}

function sliceExistingPark(parkData, parkKey, campus) {
  const maxDistM = 360;
  const buildings = parkData.buildings.features
    .filter((f) => haversineM(campus.lat, campus.lng, f.properties.cy, f.properties.cx) <= maxDistM)
    .map((f) => ({ ...f, properties: { ...f.properties } }));

  if (buildings.length < 2) return null;

  const companyLower = campus.company.toLowerCase();
  const shortTokens = campus.shortLabel.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
  let bestIdx = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < buildings.length; i++) {
    const p = buildings[i].properties;
    const dist = haversineM(campus.lat, campus.lng, p.cy, p.cx);
    let score = Math.min(2400, p.areaSqM) / 14 - dist * 0.9;
    if (p.tenants?.some((t) => t.toLowerCase().includes(companyLower))) score += 450;
    if (p.name.toLowerCase().includes(companyLower)) score += 420;
    if (shortTokens.some((tok) => p.name.toLowerCase().includes(tok))) score += 260;
    if (p.isCore) score += 100;
    if (/canteen|metro|station|food court|hostel/i.test(p.name || '')) score -= 900;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  if (bestIdx < 0) return null;
  const hero = buildings[bestIdx].properties;
  hero.isCore = true;
  if (!hero.name) hero.name = campus.shortLabel;
  if (!hero.tenants?.includes(campus.company)) {
    hero.tenants = [campus.company, ...(hero.tenants || [])];
  }

  const lineInRange = (f) =>
    f.geometry.coordinates.some(([lng, lat]) => haversineM(campus.lat, campus.lng, lat, lng) <= maxDistM + 60);
  const polyInRange = (f) =>
    f.geometry.coordinates[0]?.some(([lng, lat]) => haversineM(campus.lat, campus.lng, lat, lng) <= maxDistM + 60);

  return {
    dataset: {
      key: campus.id,
      id: campus.id,
      center: [hero.cx, hero.cy],
      zoom: 17.0,
      pitch: 58,
      bearing: 24,
      buildings: { type: 'FeatureCollection', features: buildings },
      roads: { type: 'FeatureCollection', features: parkData.roads.features.filter(lineInRange) },
      walkways: { type: 'FeatureCollection', features: parkData.walkways.features.filter(lineInRange) },
      greens: { type: 'FeatureCollection', features: parkData.greens.features.filter(polyInRange) },
      pois: [],
    },
    heroBuildingId: hero.id,
    buildingCount: buildings.length,
    roadCount: parkData.roads.features.filter(lineInRange).length,
    heroName: `${hero.name} (from ${parkKey})`,
    heroArea: hero.areaSqM,
  };
}

async function fetchOsm(lat, lng, retries = 3) {
  const dLat = 0.0032; // ~355m radius N/S
  const dLng = 0.0035; // ~360m radius E/W
  const bbox = `${(lng - dLng).toFixed(5)},${(lat - dLat).toFixed(5)},${(lng + dLng).toFixed(5)},${(lat + dLat).toFixed(5)}`;
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Campus3DAtlas/1.0 (https://campus3d.local)' },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
}

async function main() {
  const outDir = 'src/data/campusMaps';
  fs.mkdirSync(outDir, { recursive: true });

  const campuses = parseCampuses();
  console.log(`Parsed ${campuses.length} campuses`);

  const parkKeys = ['itpl', 'manyata', 'ecity', 'hitec', 'hinjewadi', 'siruseri'];
  const parks = parkKeys.map((key) => ({
    key,
    data: JSON.parse(fs.readFileSync(`src/data/osmParks/${key}.json`, 'utf8')),
  }));

  const manifest = [];
  for (const c of campuses) {
    const outFile = path.join(outDir, `${c.id}.json`);
    let result = null;
    // Reuse existing curated park JSON where possible
    for (const p of parks) {
      const [plng, plat] = p.data.center;
      const distKm = haversineM(c.lat, c.lng, plat, plng) / 1000;
      if (distKm < 0.72) {
        result = sliceExistingPark(p.data, p.key, c);
        if (result) break;
      }
    }

    if (!result) {
      try {
        const xml = await fetchOsm(c.lat, c.lng);
        result = parseOsmXml(xml, c);
        // polite pacing for OSM API
        await new Promise((r) => setTimeout(r, 450));
      } catch (err) {
        console.error(`FAILED ${c.id}: ${err.message}`);
        continue;
      }
    }

    fs.writeFileSync(outFile, JSON.stringify(result.dataset));
    manifest.push({
      id: c.id,
      heroBuildingId: result.heroBuildingId,
      buildingCount: result.buildingCount,
      roadCount: result.roadCount,
      heroArea: result.heroArea,
    });
    console.log(
      `${c.id.padEnd(23)} blds=${String(result.buildingCount).padStart(3)} roads=${String(result.roadCount).padStart(3)} hero=${result.heroName || 'NONE'} (${result.heroArea}m²)`
    );
  }

  // Generate lazy-loader index.ts
  const lines = [
    `import type { OsmParkDataset } from '../../types/osmPark';`,
    ``,
    `export interface CampusOsmEntry {`,
    `  heroBuildingId: string | null;`,
    `  buildingCount: number;`,
    `  roadCount: number;`,
    `  load: () => Promise<OsmParkDataset>;`,
    `}`,
    ``,
    `export const CAMPUS_OSM_MAPS: Record<string, CampusOsmEntry> = {`,
  ];
  for (const m of manifest) {
    lines.push(`  '${m.id}': {`);
    lines.push(`    heroBuildingId: ${m.heroBuildingId ? `'${m.heroBuildingId}'` : 'null'},`);
    lines.push(`    buildingCount: ${m.buildingCount},`);
    lines.push(`    roadCount: ${m.roadCount},`);
    lines.push(`    load: () => import('./${m.id}.json').then((mod) => mod.default as unknown as OsmParkDataset),`);
    lines.push(`  },`);
  }
  lines.push(`};`);
  lines.push(``);
  fs.writeFileSync(path.join(outDir, 'index.ts'), lines.join('\n'));
  console.log(`\nWrote ${manifest.length}/${campuses.length} campus real OSM datasets!`);
}

main();
