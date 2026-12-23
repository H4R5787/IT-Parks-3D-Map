import fs from 'node:fs';

// Only exclude parks whose adjacent metro is explicitly NOT operational yet:
// e.g. Noida Sector 143/144/135 Aqua Line IS operational; Delhi Nehru Place/Okhla/Mohan Coop ARE operational;
// Gurugram Two Horizon (Rapid Metro), DLF Downtown (Rapid Metro), Candor Sec 21 (?),
// Mumbai BKC (Aqua Line 3 — verify!), Lower Parel (Western/Central/Monorail IS operational),
// Thane G-Corp (Line 4 under construction — exclude!), Ambattur (Chennai Suburban IS operational),
// Pune Kharadi/Viman Nagar/Kalyani Nagar (Pune Metro Aqua Line IS operational!).
const CANDIDATES = [
  { id: 'raheja-mindspace-pocharam-hyd', lat: 17.4475, lng: 78.6732 },
  { id: 'phoenix-centaurus-hyd', lat: 17.4262, lng: 78.3411 },
  { id: 'meenakshi-tech-park-hyd', lat: 17.4436, lng: 78.3693 },
  { id: 'wtc-kharadi-pune', lat: 18.5519, lng: 73.9486 },
  { id: 'giga-space-pune', lat: 18.5635, lng: 73.9182 },
  { id: 'cerebrum-it-park-pune', lat: 18.5446, lng: 73.9106 },
  { id: 'commerzone-yerawada-pune', lat: 18.5620, lng: 73.8840 },
  { id: 'panchshil-balewadi-pune', lat: 18.5608, lng: 73.7792 },
  { id: 'rupa-renaissance-navi-mumbai', lat: 19.0758, lng: 73.0163 },
  { id: 'ashar-it-park-thane', lat: 19.1983, lng: 72.9539 },
  { id: 'peninsula-corporate-mumbai', lat: 18.9989, lng: 72.8292 },
  { id: 'dlf-tech-park-noida', lat: 28.5989, lng: 77.3441 },
  { id: 'embassy-oxygen-noida', lat: 28.5100, lng: 77.4383 },
  { id: 'candor-sec135-noida', lat: 28.4782, lng: 77.3931 },
  { id: 'wtc-greater-noida', lat: 28.4760, lng: 77.5080 },
  { id: 'two-horizon-center-ggn', lat: 28.4508, lng: 77.0966 },
  { id: 'dlf-downtown-ggn', lat: 28.5020, lng: 77.0910 },
  { id: 'candor-sec21-ggn', lat: 28.5134, lng: 77.0723 },
  { id: 'spaze-itech-park-ggn', lat: 28.4133, lng: 77.0434 },
  { id: 'hsiidc-it-park-panchkula', lat: 30.6921, lng: 76.8798 },
  { id: 'nehru-place-delhi', lat: 28.5472, lng: 77.2508 },
  { id: 'okhla-cyber-park-delhi', lat: 28.5546, lng: 77.2647 },
  { id: 'mohan-coop-delhi', lat: 28.5093, lng: 77.2991 },
  { id: 'ambattur-it-park-chennai', lat: 13.0922, lng: 80.1633 },
  { id: 'elcot-madurai', lat: 9.9286, lng: 78.1828 },
  { id: 'elcot-trichy', lat: 10.7353, lng: 78.7662 },
  { id: 'infosys-mangaluru', lat: 12.8032, lng: 74.9634 },
  { id: 'aryabhatta-tech-park-hubballi', lat: 15.3647, lng: 75.1240 },
  { id: 'pinnacle-ahmedabad', lat: 23.0208, lng: 72.5175 },
  { id: 'lt-knowledge-city-vadodara', lat: 22.3070, lng: 73.2557 },
  { id: 'infovalley-bhubaneswar', lat: 20.2342, lng: 85.7078 },
  { id: 'it-park-bhopal', lat: 23.2847, lng: 77.3889 },
  { id: 'infosys-it-city-mohali', lat: 30.6338, lng: 76.7317 },
  { id: 'stpi-patna', lat: 25.6167, lng: 85.1167 },
  { id: 'stpi-ranchi', lat: 23.3515, lng: 85.3770 },
  { id: 'naya-raipur-it-park', lat: 21.1625, lng: 81.7825 },
];

function unescapeXml(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
function mPerLon(refLat) { return 111412.84 * Math.cos((refLat * Math.PI) / 180); }
function lineLengthM(coords, refLat) {
  const mpl = mPerLon(refLat);
  let len = 0;
  for (let i = 1; i < coords.length; i++) len += Math.hypot((coords[i][0] - coords[i - 1][0]) * mpl, (coords[i][1] - coords[i - 1][1]) * 111132.92);
  return len;
}
function minDistToPointM(coords, centerLng, centerLat) {
  const mpl = mPerLon(centerLat);
  let best = Infinity;
  for (let i = 0; i < coords.length - 1; i++) {
    const ax = (coords[i][0] - centerLng) * mpl, ay = (coords[i][1] - centerLat) * 111132.92;
    const bx = (coords[i + 1][0] - centerLng) * mpl, by = (coords[i + 1][1] - centerLat) * 111132.92;
    const dx = bx - ax, dy = by - ay, lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;
    const d = Math.hypot(ax + dx * t, ay + dy * t);
    if (d < best) best = d;
  }
  return best;
}
function clipPolylineExact(coords, centerLng, centerLat, maxRadiusM = 880) {
  if (coords.length < 2) return [];
  const mpl = mPerLon(centerLat);
  const dist = (p) => Math.hypot((p[0] - centerLng) * mpl, (p[1] - centerLat) * 111132.92);
  let bestRun = [], curRun = [];
  for (const p of coords) {
    if (dist(p) <= maxRadiusM) curRun.push(p);
    else { if (curRun.length > bestRun.length) bestRun = curRun; curRun = []; }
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
      const res = await fetch(url, { headers: { 'User-Agent': 'Campus3DAtlas/1.2 (exact-osm-transit-verify)' }, signal: AbortSignal.timeout(25000) });
      if (res.status === 410 || res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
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
  while ((nm = ndRe.exec(inner))) { const pt = nodes.get(nm[1]); if (!pt) return null; coords.push(pt); }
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
  const added = {};
  for (let i = 0; i < CANDIDATES.length; i += 2) {
    const batch = CANDIDATES.slice(i, i + 2);
    await Promise.all(batch.map(async (park) => {
      const dLat = 0.0064, dLng = 0.007;
      const bbox = `${(park.lng - dLng).toFixed(5)},${(park.lat - dLat).toFixed(5)},${(park.lng + dLng).toFixed(5)},${(park.lat + dLat).toFixed(5)}`;
      try {
        const xml = await fetchText(`https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`);
        if (!xml) return;
        const stations = [], seen = new Set();
        const nodeRe = /<node\s+id="(\d+)"[^>]*lat="([0-9.-]+)"[^>]*lon="([0-9.-]+)"[^>]*(?:\/>|>([\s\S]*?)<\/node>)/g;
        let m;
        while ((m = nodeRe.exec(xml))) {
          if (!m[4]) continue;
          const tags = parseTags(m[4]);
          if (SKIP_STATUS.has(tags.railway) || SKIP_STATUS.has(tags.station) || /proposed|under construction|depot/i.test(tags.name || '')) continue;
          const isStn = ['station', 'halt', 'tram_stop'].includes(tags.railway || '') || tags.public_transport === 'station' || ['subway', 'light_rail', 'monorail'].includes(tags.station || '');
          if (isStn && tags.name) {
            const k = `${tags.name.trim().toLowerCase()}`;
            if (!seen.has(k)) {
              seen.add(k);
              const kind = tags.station === 'subway' || tags.subway === 'yes' ? 'metro' : tags.station === 'light_rail' || tags.light_rail === 'yes' ? 'light_rail' : tags.station === 'monorail' || tags.monorail === 'yes' ? 'monorail' : tags.railway === 'tram_stop' ? 'tram' : 'rail';
              stations.push({ id: `st-${m[1]}`, name: tags.name, kind, lon: +Number(m[3]).toFixed(6), lat: +Number(m[2]).toFixed(6) });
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
          lines.push({ id: `rail-${wid}`, mode, kind: railTag, name: full.tags.name || full.tags.operator || (mode === 'metro' ? 'Metro Line' : 'Railway Line'), elevated, coords: clipped.map((p) => [+p[0].toFixed(6), +p[1].toFixed(6)]), lengthM: Math.round(lenM) });
        }
        const merged = mergeConnectedLines(lines, park.lat);
        if (merged.length > 0) {
          added[park.id] = { lines: merged, stations };
          console.log(`HIT  ${park.id.padEnd(30)} lines=${merged.length} (${merged.map(l => `${l.mode}${l.elevated ? '^' : ''}:${l.name}:${l.coords.length}pts/${l.lengthM}m`).join(' | ')}) stns=${stations.map(s => s.name).join(', ')}`);
        }
      } catch (err) {
        console.error(`FAIL ${park.id}: ${err.message}`);
      }
    }));
    await new Promise((r) => setTimeout(r, 250));
  }
  fs.writeFileSync('/tmp/parks_to_100_railways_audit.json', JSON.stringify(added, null, 2));
  console.log(`\nAudited ${Object.keys(added).length} parks with real tracks -> /tmp/parks_to_100_railways_audit.json`);
}
main();
