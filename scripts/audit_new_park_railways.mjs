import fs from 'node:fs';
import path from 'node:path';

const NEW_PARK_COORDS = [
  { id: 'infosys-mysuru', lat: 12.3614, lng: 76.5929 },
  { id: 'divyasree-orion-hyd', lat: 17.4265, lng: 78.3779 },
  { id: 'gar-infobahn-hyd', lat: 17.4038, lng: 78.3206 },
  { id: 'tcs-synergy-park-hyd', lat: 17.4499, lng: 78.3508 },
  { id: 'infosys-pocharam-hyd', lat: 17.4485, lng: 78.6333 },
  { id: 'mindspace-malad-mumbai', lat: 19.1821, lng: 72.8354 },
  // Excluded: hiranandani-powai-mumbai (Line 6 Pink Line under construction)
  { id: 'mbp-mahape-navi-mumbai', lat: 19.1081, lng: 73.0179 },
  { id: 'panchshil-yerawada-pune', lat: 18.5536, lng: 73.8920 },
  { id: 'mihan-sez-nagpur', lat: 21.0578, lng: 79.0280 },
  { id: 'olympia-tech-park-chennai', lat: 13.0101, lng: 80.2112 },
  { id: 'rmz-millenia-chennai', lat: 12.9670, lng: 80.2440 },
  // Excluded: elcot-sholinganallur-chennai (Chennai Metro Phase 2 under construction)
  { id: 'tidel-park-coimbatore', lat: 11.0317, lng: 77.0187 },
  { id: 'candor-sec48-ggn', lat: 28.4253, lng: 77.0312 },
  { id: 'unitech-cyber-park-ggn', lat: 28.4434, lng: 77.0561 },
  { id: 'candor-sec62-noida', lat: 28.6234, lng: 77.3639 },
  { id: 'logix-cyber-park-noida', lat: 28.6092, lng: 77.3443 },
  { id: 'salt-lake-sector-v-kolkata', lat: 22.5756, lng: 88.4289 },
  // Excluded: tcs-gitanjali-kolkata (Orange Line extension under construction / not open near campus)
  { id: 'cyberpark-kozhikode', lat: 11.2550, lng: 75.8285 },
  { id: 'infocity-gandhinagar', lat: 23.1920, lng: 72.6343 },
  { id: 'super-corridor-indore', lat: 22.7558, lng: 75.8068 },
  { id: 'epip-sitapura-jaipur', lat: 26.7937, lng: 75.8459 },
  { id: 'medha-it-tower-vijayawada', lat: 16.5332, lng: 80.8016 },
  { id: 'quarkcity-mohali', lat: 30.7142, lng: 76.7083 },
  { id: 'it-park-dehradun', lat: 30.3630, lng: 78.0852 },
  { id: 'verna-it-park-goa', lat: 15.3730, lng: 73.9272 },
];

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
function clipPolylineExact(coords, centerLng, centerLat, maxRadiusM = 880) {
  if (coords.length < 2) return [];
  const mPerLat = 111132.92;
  const mpl = mPerLon(centerLat);
  const dist = (p) => Math.hypot((p[0] - centerLng) * mpl, (p[1] - centerLat) * mPerLat);
  let bestRun = [];
  let curRun = [];
  for (const p of coords) {
    if (dist(p) <= maxRadiusM) curRun.push(p);
    else {
      if (curRun.length > bestRun.length) bestRun = curRun;
      curRun = [];
    }
  }
  if (curRun.length > bestRun.length) bestRun = curRun;
  return bestRun.length >= 2 ? bestRun : [];
}
const RAIL_KINDS = new Set(['subway', 'rail', 'light_rail', 'monorail', 'tram', 'narrow_gauge']);
const SKIP_STATUS = new Set(['construction', 'proposed', 'planned', 'abandoned', 'disused', 'razed']);
function parseTags(xmlChunk) {
  const tags = {};
  const tagRe = /<tag\s+k="([^"]+)"\s+v="([^"]*)"/g;
  let tm;
  while ((tm = tagRe.exec(xmlChunk))) tags[unescapeXml(tm[1])] = unescapeXml(tm[2]);
  return tags;
}
async function fetchText(url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Campus3DAtlas/1.1 (exact-osm-transit-verify)' },
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 410 || res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
  return null;
}
async function fetchFullWay(wid) {
  const xml = await fetchText(`https://api.openstreetmap.org/api/0.6/way/${wid}/full`);
  if (!xml) return null;
  const nodes = new Map();
  const nodeRe = /<node\s+id="(\d+)"[^>]*lat="([0-9.-]+)"[^>]*lon="([0-9.-]+)"/g;
  let m;
  while ((m = nodeRe.exec(xml))) nodes.set(m[1], [+Number(m[3]).toFixed(6), +Number(m[2]).toFixed(6)]);
  const wayMatch = xml.match(/<way\s+id="\d+"[^>]*>([\s\S]*?)<\/way>/);
  if (!wayMatch) return null;
  const inner = wayMatch[1];
  const tags = parseTags(inner);
  const railTag = tags.railway;
  if (!railTag || !RAIL_KINDS.has(railTag) || SKIP_STATUS.has(railTag)) return null;
  if (tags.tunnel === 'yes' && Number(tags.layer || 0) < 0) return null;
  if (tags.location === 'underground') return null;
  if (['siding', 'spur', 'yard', 'crossover'].includes(tags.service || '')) return null;
  const coords = [];
  const ndRe = /<nd\s+ref="(\d+)"/g;
  let nm;
  while ((nm = ndRe.exec(inner))) {
    const pt = nodes.get(nm[1]);
    if (!pt) return null;
    coords.push(pt);
  }
  return coords.length >= 2 ? { wid, tags, coords } : null;
}
function mergeConnectedLines(lines, refLat) {
  const key = (pt) => `${pt[0].toFixed(5)},${pt[1].toFixed(5)}`;
  const pool = lines.map((l) => ({ ...l, coords: [...l.coords] }));
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const a = pool[i], b = pool[j];
        if (a.mode !== b.mode || a.elevated !== b.elevated || a.name !== b.name) continue;
        const aS = key(a.coords[0]), aE = key(a.coords[a.coords.length - 1]);
        const bS = key(b.coords[0]), bE = key(b.coords[b.coords.length - 1]);
        if (aE === bS) a.coords = a.coords.concat(b.coords.slice(1));
        else if (bE === aS) a.coords = b.coords.concat(a.coords.slice(1));
        else if (aE === bE) a.coords = a.coords.concat([...b.coords].reverse().slice(1));
        else if (aS === bS) a.coords = [...b.coords].reverse().concat(a.coords.slice(1));
        else continue;
        a.lengthM = Math.round(lineLengthM(a.coords, refLat));
        a.id = `${a.id}+${b.id.replace('rail-', '')}`;
        pool.splice(j, 1);
        changed = true;
        break outer;
      }
    }
  }
  return pool.filter((l) => l.lengthM >= 220).sort((a, b) => b.lengthM - a.lengthM);
}

async function main() {
  const existingPath = path.join('src/data/osmParks', 'railways.json');
  const existing = JSON.parse(fs.readFileSync(existingPath, 'utf8'));
  const added = {};

  for (const park of NEW_PARK_COORDS) {
    const dLat = 0.0064, dLng = 0.007;
    const bbox = `${(park.lng - dLng).toFixed(5)},${(park.lat - dLat).toFixed(5)},${(park.lng + dLng).toFixed(5)},${(park.lat + dLat).toFixed(5)}`;
    try {
      const xml = await fetchText(`https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`);
      if (!xml) continue;
      const stations = [];
      const seenStation = new Set();
      const nodeRe = /<node\s+id="(\d+)"[^>]*lat="([0-9.-]+)"[^>]*lon="([0-9.-]+)"[^>]*(?:\/>|>([\s\S]*?)<\/node>)/g;
      let m;
      while ((m = nodeRe.exec(xml))) {
        if (!m[4]) continue;
        const tags = parseTags(m[4]);
        if (SKIP_STATUS.has(tags.railway) || SKIP_STATUS.has(tags.station) || /proposed|under construction/i.test(tags.name || '')) continue;
        const isStation = ['station', 'halt', 'tram_stop'].includes(tags.railway || '') || tags.public_transport === 'station' || ['subway', 'light_rail', 'monorail'].includes(tags.station || '');
        if (isStation && tags.name) {
          const lat = Number(m[2]), lon = Number(m[3]);
          const k = `${tags.name.toLowerCase()}-${lat.toFixed(3)}-${lon.toFixed(3)}`;
          if (!seenStation.has(k)) {
            seenStation.add(k);
            const kind = tags.station === 'subway' || tags.subway === 'yes' ? 'metro' : tags.station === 'light_rail' || tags.light_rail === 'yes' ? 'light_rail' : tags.station === 'monorail' || tags.monorail === 'yes' ? 'monorail' : tags.railway === 'tram_stop' ? 'tram' : 'rail';
            stations.push({ id: `st-${m[1]}`, name: tags.name, kind, lon: +lon.toFixed(6), lat: +lat.toFixed(6) });
          }
        }
      }
      const wayIds = [];
      const wayRe = /<way\s+id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g;
      while ((m = wayRe.exec(xml))) {
        const tags = parseTags(m[2]);
        if (!tags.railway || !RAIL_KINDS.has(tags.railway) || SKIP_STATUS.has(tags.railway)) continue;
        if (tags.tunnel === 'yes' && Number(tags.layer || 0) < 0) continue;
        if (tags.location === 'underground') continue;
        if (['siding', 'spur', 'yard', 'crossover'].includes(tags.service || '')) continue;
        wayIds.push(m[1]);
      }
      const lines = [];
      for (const wid of wayIds) {
        const full = await fetchFullWay(wid);
        if (!full) continue;
        const clipped = clipPolylineExact(full.coords, park.lng, park.lat, 880);
        if (clipped.length < 2) continue;
        const lenM = lineLengthM(clipped, park.lat);
        if (lenM < 85 || minDistToPointM(clipped, park.lng, park.lat) > 760) continue;
        const railTag = full.tags.railway;
        const elevated = full.tags.bridge === 'yes' || full.tags.bridge === 'viaduct' || Number(full.tags.layer || 0) > 0 || (railTag === 'subway' && full.tags.tunnel !== 'yes' && full.tags.location !== 'underground') || railTag === 'light_rail' || railTag === 'monorail';
        const mode = ['subway', 'light_rail', 'monorail'].includes(railTag) ? 'metro' : railTag === 'tram' ? 'tram' : 'rail';
        lines.push({
          id: `rail-${wid}`,
          mode,
          kind: railTag,
          name: full.tags.name || full.tags.operator || (mode === 'metro' ? 'Metro Line' : 'Railway Line'),
          elevated,
          coords: clipped.map((p) => [+p[0].toFixed(6), +p[1].toFixed(6)]),
          lengthM: Math.round(lenM),
        });
        await new Promise((r) => setTimeout(r, 80));
      }
      const merged = mergeConnectedLines(lines, park.lat);
      if (merged.length > 0) {
        added[park.id] = { lines: merged, stations };
        console.log(`HIT  ${park.id.padEnd(28)} lines=${merged.length} (${merged.map(l => `${l.mode}${l.elevated ? '^' : ''}:${l.name}:${l.coords.length}pts/${l.lengthM}m`).join(' | ')}) stns=${stations.map(s => s.name).join(', ')}`);
      } else {
        console.log(`NONE ${park.id}`);
      }
      await new Promise((r) => setTimeout(r, 200));
    } catch (err) {
      console.error(`FAIL ${park.id}: ${err.message}`);
    }
  }

  fs.writeFileSync('/tmp/new_park_railways_audit.json', JSON.stringify(added, null, 2));
  console.log(`\nAudit wrote ${Object.keys(added).length} parks with real tracks to /tmp/new_park_railways_audit.json (existing railways.json NOT overwritten yet).`);
}

main();
