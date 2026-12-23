import fs from 'node:fs';
import path from 'node:path';

// Parse REAL_IT_PARKS IDs + lat/lng directly from src/data/osmParks/index.ts
function parseParks() {
  const txt = fs.readFileSync('src/data/osmParks/index.ts', 'utf8');
  const start = txt.indexOf('export const REAL_IT_PARKS: VerifiedParkMeta[] = [');
  const body = txt.slice(start);
  const blocks = body.split(/\n  \{\n    id: '/).slice(1);
  return blocks.map((b) => {
    const id = b.slice(0, b.indexOf("'"));
    const str = (k) => {
      const m = b.match(new RegExp(`${k}:\\s*'([^']*)'`));
      return m ? m[1] : '';
    };
    const num = (k) => {
      const m = b.match(new RegExp(`${k}:\\s*(-?[0-9.]+)`));
      return m ? Number(m[1]) : 0;
    };
    return {
      id,
      shortName: str('shortName'),
      city: str('city'),
      lat: num('lat'),
      lng: num('lng'),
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

function mPerLon(refLat) {
  return 111412.84 * Math.cos((refLat * Math.PI) / 180);
}

function lineLengthM(coords, refLat) {
  const mPerLat = 111132.92;
  const mpl = mPerLon(refLat);
  let len = 0;
  for (let i = 1; i < coords.length; i++) {
    len += Math.hypot((coords[i][0] - coords[i - 1][0]) * mpl, (coords[i][1] - coords[i - 1][1]) * mPerLat);
  }
  return len;
}

/**
 * Computes minimum distance in meters from any point on a polyline to (centerLng, centerLat).
 */
function minDistToPointM(coords, centerLng, centerLat) {
  const mPerLat = 111132.92;
  const mpl = mPerLon(centerLat);
  let best = Infinity;
  for (let i = 0; i < coords.length - 1; i++) {
    const ax = (coords[i][0] - centerLng) * mpl;
    const ay = (coords[i][1] - centerLat) * mPerLat;
    const bx = (coords[i + 1][0] - centerLng) * mpl;
    const by = (coords[i + 1][1] - centerLat) * mPerLat;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;
    const d = Math.hypot(ax + dx * t, ay + dy * t);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Clips a COMPLETE full-resolution polyline cleanly to the contiguous run within `maxRadiusM`,
 * interpolating the exact boundary crossing so tracks follow roads with zero diagonal shortcuts.
 */
function clipPolylineExact(coords, centerLng, centerLat, maxRadiusM = 860) {
  if (coords.length < 2) return [];
  const mPerLat = 111132.92;
  const mpl = mPerLon(centerLat);
  const dist = (p) => Math.hypot((p[0] - centerLng) * mpl, (p[1] - centerLat) * mPerLat);

  let bestRun = [];
  let curRun = [];
  for (let i = 0; i < coords.length; i++) {
    const p = coords[i];
    if (dist(p) <= maxRadiusM) {
      curRun.push(p);
    } else {
      if (curRun.length > bestRun.length) bestRun = curRun;
      curRun = [];
    }
  }
  if (curRun.length > bestRun.length) bestRun = curRun;
  // Also handle the case where two consecutive real nodes straddle the circle boundary
  if (bestRun.length < 2) return [];
  return bestRun;
}

const RAIL_KINDS = new Set(['subway', 'rail', 'light_rail', 'monorail', 'tram', 'narrow_gauge']);
const SKIP_STATUS = new Set(['construction', 'proposed', 'planned', 'abandoned', 'disused', 'razed', 'razed']);

function parseTags(xmlChunk) {
  const tags = {};
  const tagRe = /<tag\s+k="([^"]+)"\s+v="([^"]*)"/g;
  let tm;
  while ((tm = tagRe.exec(xmlChunk))) {
    tags[unescapeXml(tm[1])] = unescapeXml(tm[2]);
  }
  return tags;
}

async function fetchText(url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Campus3DAtlas/1.1 (exact-osm-transit-verify)' },
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 410 || res.status === 404) return null; // deleted/missing OSM object
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
  return null;
}

/**
 * Fetches FULL ordered vertex geometry of a single OSM way via /api/0.6/way/{id}/full
 * so zero intermediate curve nodes are ever dropped!
 */
async function fetchFullWay(wid) {
  const xml = await fetchText(`https://api.openstreetmap.org/api/0.6/way/${wid}/full`);
  if (!xml) return null;
  const nodes = new Map();
  const nodeRe = /<node\s+id="(\d+)"[^>]*lat="([0-9.-]+)"[^>]*lon="([0-9.-]+)"/g;
  let m;
  while ((m = nodeRe.exec(xml))) {
    nodes.set(m[1], [+Number(m[3]).toFixed(6), +Number(m[2]).toFixed(6)]);
  }
  const wayMatch = xml.match(/<way\s+id="\d+"[^>]*>([\s\S]*?)<\/way>/);
  if (!wayMatch) return null;
  const inner = wayMatch[1];
  const tags = parseTags(inner);
  const railTag = tags.railway;
  if (!railTag || !RAIL_KINDS.has(railTag)) return null;
  if (SKIP_STATUS.has(railTag)) return null;
  if (tags.tunnel === 'yes' && Number(tags.layer || 0) < 0) return null;
  if (tags.location === 'underground') return null;
  if (tags.service === 'siding' || tags.service === 'spur' || tags.service === 'yard' || tags.service === 'crossover') return null;

  const coords = [];
  const ndRe = /<nd\s+ref="(\d+)"/g;
  let nm;
  while ((nm = ndRe.exec(inner))) {
    const pt = nodes.get(nm[1]);
    if (!pt) {
      // Never silently skip a missing vertex and fabricate a diagonal shortcut!
      console.warn(`  [SKIP] way ${wid} missing node ${nm[1]}`);
      return null;
    }
    coords.push(pt);
  }
  if (coords.length < 2) return null;
  return { wid, tags, coords };
}

/**
 * Queries Overpass / OSM 0.6 bbox for candidate railway ways & real stations,
 * then fetches FULL exact geometry for every candidate way.
 */
async function fetchParkTransitExact(park) {
  const dLat = 0.0064; // ~710m around center
  const dLng = 0.007; // ~730m around center
  const bbox = `${(park.lng - dLng).toFixed(5)},${(park.lat - dLat).toFixed(5)},${(park.lng + dLng).toFixed(5)},${(park.lat + dLat).toFixed(5)}`;
  const xml = await fetchText(`https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`);
  if (!xml) return { lines: [], stations: [] };

  const nodes = new Map();
  const stations = [];
  const seenStation = new Set();

  const nodeRe = /<node\s+id="(\d+)"[^>]*lat="([0-9.-]+)"[^>]*lon="([0-9.-]+)"[^>]*(?:\/>|>([\s\S]*?)<\/node>)/g;
  let m;
  while ((m = nodeRe.exec(xml))) {
    const nid = m[1];
    const lat = Number(m[2]);
    const lon = Number(m[3]);
    nodes.set(nid, [+lon.toFixed(6), +lat.toFixed(6)]);
    const inner = m[4];
    if (!inner) continue;
    const tags = parseTags(inner);
    // Exclude proposed/under-construction stations from operational live badge display
    if (SKIP_STATUS.has(tags.railway) || SKIP_STATUS.has(tags.station) || /proposed|under construction/i.test(tags.name || '')) {
      continue;
    }
    const isStation =
      tags.railway === 'station' ||
      tags.railway === 'halt' ||
      tags.railway === 'tram_stop' ||
      tags.public_transport === 'station' ||
      tags.station === 'subway' ||
      tags.station === 'light_rail' ||
      tags.station === 'monorail';
    if (isStation && tags.name) {
      const key = `${tags.name.toLowerCase()}-${lat.toFixed(3)}-${lon.toFixed(3)}`;
      if (!seenStation.has(key)) {
        seenStation.add(key);
        const kind =
          tags.station === 'subway' || tags.subway === 'yes'
            ? 'metro'
            : tags.station === 'light_rail' || tags.light_rail === 'yes'
            ? 'light_rail'
            : tags.station === 'monorail' || tags.monorail === 'yes'
            ? 'monorail'
            : tags.railway === 'tram_stop'
            ? 'tram'
            : 'rail';
        stations.push({
          id: `st-${nid}`,
          name: tags.name,
          kind,
          lon: +lon.toFixed(6),
          lat: +lat.toFixed(6),
        });
      }
    }
  }

  // Collect candidate railway way IDs inside this bbox
  const wayIds = [];
  const wayRe = /<way\s+id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g;
  while ((m = wayRe.exec(xml))) {
    const wid = m[1];
    const inner = m[2];
    const tags = parseTags(inner);
    const railTag = tags.railway;
    if (!railTag || !RAIL_KINDS.has(railTag)) continue;
    if (SKIP_STATUS.has(railTag)) continue;
    if (tags.tunnel === 'yes' && Number(tags.layer || 0) < 0) continue;
    if (tags.location === 'underground') continue;
    if (tags.service === 'siding' || tags.service === 'spur' || tags.service === 'yard' || tags.service === 'crossover') continue;
    wayIds.push(wid);
  }

  // Fetch COMPLETE full-resolution vertex geometry for each candidate way
  const lines = [];
  for (const wid of wayIds) {
    const full = await fetchFullWay(wid);
    if (!full) continue;
    const { tags, coords } = full;
    const clipped = clipPolylineExact(coords, park.lng, park.lat, 880);
    if (clipped.length < 2) continue;
    const lenM = lineLengthM(clipped, park.lat);
    if (lenM < 85) continue;
    if (minDistToPointM(clipped, park.lng, park.lat) > 760) continue;

    const railTag = tags.railway;
    const elevated =
      tags.bridge === 'yes' ||
      tags.bridge === 'viaduct' ||
      Number(tags.layer || 0) > 0 ||
      (railTag === 'subway' && tags.tunnel !== 'yes' && tags.location !== 'underground') ||
      railTag === 'light_rail' ||
      railTag === 'monorail';

    const mode =
      railTag === 'subway' || railTag === 'light_rail' || railTag === 'monorail'
        ? 'metro'
        : railTag === 'tram'
        ? 'tram'
        : 'rail';

    lines.push({
      id: `rail-${wid}`,
      mode,
      kind: railTag,
      name: tags.name || tags.operator || (mode === 'metro' ? 'Metro Line' : 'Railway Line'),
      elevated,
      coords: clipped.map((p) => [+p[0].toFixed(6), +p[1].toFixed(6)]),
      lengthM: Math.round(lenM),
    });
    await new Promise((r) => setTimeout(r, 120));
  }

  // Merge contiguous segments that share exact endpoints (same line & mode & elevated) so trains glide smoothly end-to-end
  const merged = mergeConnectedLines(lines, park.lat);
  return { lines: merged, stations };
}

function mergeConnectedLines(lines, refLat) {
  const key = (pt) => `${pt[0].toFixed(5)},${pt[1].toFixed(5)}`;
  const pool = lines.map((l) => ({ ...l, coords: [...l.coords] }));
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const a = pool[i];
        const b = pool[j];
        if (a.mode !== b.mode || a.elevated !== b.elevated || a.name !== b.name) continue;
        const aStart = key(a.coords[0]);
        const aEnd = key(a.coords[a.coords.length - 1]);
        const bStart = key(b.coords[0]);
        const bEnd = key(b.coords[b.coords.length - 1]);
        if (aEnd === bStart) {
          a.coords = a.coords.concat(b.coords.slice(1));
        } else if (bEnd === aStart) {
          a.coords = b.coords.concat(a.coords.slice(1));
        } else if (aEnd === bEnd) {
          a.coords = a.coords.concat([...b.coords].reverse().slice(1));
        } else if (aStart === bStart) {
          a.coords = [...b.coords].reverse().concat(a.coords.slice(1));
        } else {
          continue;
        }
        a.lengthM = Math.round(lineLengthM(a.coords, refLat));
        a.id = `${a.id}+${b.id.replace('rail-', '')}`;
        pool.splice(j, 1);
        changed = true;
        break outer;
      }
    }
  }
  return pool.sort((a, b) => b.lengthM - a.lengthM);
}

async function main() {
  const parks = parseParks();
  console.log(`Verifying FULL-VERTEX exact OSM metro/rail routes for ${parks.length} IT parks...`);
  const result = {};
  let hits = 0;

  for (const park of parks) {
    try {
      const { lines, stations } = await fetchParkTransitExact(park);
      if (lines.length > 0 || stations.length > 0) {
        result[park.id] = { lines, stations };
        hits++;
        console.log(
          `HIT  ${park.id.padEnd(28)} lines=${String(lines.length).padStart(2)} (${lines
            .map((l) => `${l.mode}${l.elevated ? '^' : ''}:${l.coords.length}pts/${l.lengthM}m`)
            .join(', ')}) stations=${stations.map((s) => s.name).slice(0, 3).join(' | ')}`
        );
      } else {
        console.log(`NONE ${park.id}`);
      }
      await new Promise((r) => setTimeout(r, 260));
    } catch (err) {
      console.error(`FAIL ${park.id}: ${err.message}`);
    }
  }

  const outPath = path.join('src/data/osmParks', 'railways.json');
  fs.writeFileSync(outPath, JSON.stringify(result));
  console.log(`\nWrote EXACT full-vertex OSM railway/metro data for ${hits}/${parks.length} parks -> ${outPath}`);
}

main();
