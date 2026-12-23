import fs from 'node:fs';
import path from 'node:path';

const PARKS_DIR = path.resolve('src/data/osmParks');
const LOADERS_PATH = path.resolve('src/data/osmParks/loaders.ts');

const BOGUS_BTYPES = new Set([
  'farm_land',
  'farmland',
  'bridge',
  'meadow',
  'forest',
  'park',
  'water',
  'river',
  'road',
  'pitch',
  'grass',
  'basin',
  'reservoir',
  'landfill',
  'quarry',
  'garden',
  'playground',
]);

// Verified real-world landmark overrides (file -> array of matcher + verified floors/height)
const LANDMARK_OVERRIDES = {
  'peninsula-corporate-mumbai.json': [
    { match: /lodha world/i, levels: 9, height: 34.2, source: 'Complex podium base (World One/Crest towers rise separately)' },
  ],
  'waverock-hyd.json': [
    { match: /google hyderabad/i, levels: 23, height: 92.0, source: 'Verified public floor count' },
  ],
  'dlf-cyber-city-ggn.json': [
    { match: /\bepitome\b/i, levels: 22, height: 83.6, source: 'Verified public floor count' },
    { match: /infinity tower/i, levels: 12, height: 45.6, source: 'Verified public floor count' },
  ],
  'two-horizon-center-ggn.json': [
    { match: /two horizon/i, levels: 23, height: 96.6, source: 'Verified public height (4.2m/fl)' },
  ],
  'advant-navis-noida.json': [
    { match: /advant navis/i, levels: 15, height: 61.5, source: 'Verified public floor count (G+15)' },
  ],
  'panchshil-yerawada-pune.json': [
    { match: /bluegrass/i, levels: 14, height: 54.6, source: 'Verified public floor count' },
  ],
  'candor-new-town-kolkata.json': [
    { match: /biswa bangla convention/i, levels: 18, height: 57.6, source: 'Verified public height' },
  ],
  'tidel-park-chennai.json': [
    { match: /tidel park/i, levels: 13, height: 51.7, source: 'Verified public height' },
  ],
  'ambattur-it-park-chennai.json': [
    { match: /ambit park tower/i, levels: 11, height: 42.9, source: 'Verified public floor count (G+10)' },
  ],
  'elcot-sholinganallur-chennai.json': [
    { match: /futura/i, levels: 9, height: 35.1, source: 'Verified public floor count (G+8)' },
  ],
  'infopark-kochi.json': [
    { match: /smartcity kochi/i, levels: 7, height: 27.3, source: 'Verified public floor count (G+6)' },
  ],
  'tcs-gitanjali-kolkata.json': [
    { match: /dlf it park ii|dlf 2/i, levels: 12, height: 46.8, source: 'Verified public floor count (G+11)' },
  ],
  'infosys-mysuru.json': [
    { match: /gec\s*2/i, levels: 3, height: 13.5, source: 'Verified classical domed training center' },
  ],
  'technopark-tvm.json': [
    { match: /^nila\b/i, levels: 6, height: 23.4, source: 'Verified public floor count' },
  ],
  'wtc-kharadi-pune.json': [
    { match: /eon free zone/i, levels: 7, height: 27.3, source: 'Verified EON Phase I floor count' },
  ],
  'divyasree-orion-hyd.json': [
    { match: /salapuria sattva knowledge park|sattva knowledge park/i, levels: 21, height: 81.9, source: 'Verified public floor count' },
  ],
  'gift-city-gujarat.json': [
    { match: /pragya phase 1/i, levels: 21, height: 88.2, source: 'Verified G+20 (4.2m/fl)' },
  ],
  'giga-space-pune.json': [
    { match: /gaia apex/i, levels: 5, height: 19.5, source: 'Verified 5-storey commercial building' },
    { match: /^build 1$/i, levels: 4, height: 15.2, source: 'Normalized broken OSM height ratio' },
  ],
  'nesco-mumbai.json': [
    { match: /parsi panchayat complex/i, levels: 5, height: 17.5, source: 'Normalized broken OSM height ratio' },
  ],
  'mindspace-airoli.json': [
    { match: /pratibha chs/i, levels: 3, height: 9.6, source: 'Normalized broken OSM height ratio' },
  ],
};

function estimateTypologyLevels(name, btype, areaSqM) {
  const n = (name || '').toLowerCase();
  const bt = (btype || '').toLowerCase();

  if (bt === 'train_station' || bt === 'transportation' || /\b(station|turbhe|airoli)\b/.test(n)) {
    return { levels: 2, heightM: 10.5 };
  }
  if (/fire_station/.test(bt) || /fire station|clubhouse|canteen|cafeteria/.test(n)) {
    return { levels: 2, heightM: 8.4 };
  }
  if (/hall\s*\d+|exhibition/.test(n)) {
    return { levels: 2, heightM: 14.5 };
  }
  if (/data\s*cent|datacenter|colt data|yotta|nxtra/.test(n)) {
    return { levels: 3, heightM: 18.0 };
  }
  if (
    /industrial|warehouse|shed|factory|stable|carport/.test(bt) ||
    /\b(dairy|plant|factory|warehouse|godown|industrial estate)\b/.test(n)
  ) {
    return { levels: areaSqM > 8000 ? 2 : 1, heightM: areaSqM > 8000 ? 12.0 : 8.2 };
  }
  if (/parking|garage/.test(bt) || /\b(mlcp|parking|srr\d+)\b/.test(n)) {
    const lv = areaSqM > 5000 ? 6 : areaSqM > 2000 ? 5 : 4;
    return { levels: lv, heightM: +(lv * 3.1).toFixed(1) };
  }
  if (/school|college|kindergarten/.test(bt) || /\b(school|academy|cdac)\b/.test(n)) {
    const lv = areaSqM > 8000 ? 4 : 3;
    return { levels: lv, heightM: +(lv * 3.8).toFixed(1) };
  }
  if (/university/.test(bt) || /hospital/.test(bt)) {
    const lv = areaSqM > 6000 ? 6 : 4;
    return { levels: lv, heightM: +(lv * 3.9).toFixed(1) };
  }
  if (/retail/.test(bt) || /\b(mall|avenue of stars|cinema|marketcity|supermarket)\b/.test(n)) {
    const lv = areaSqM > 12000 ? 4 : areaSqM > 3000 ? 3 : 2;
    return { levels: lv, heightM: +(lv * 4.6).toFixed(1) };
  }
  if (/temple|church|mosque/.test(bt) || /\b(temple|church|mosque)\b/.test(n)) {
    return { levels: 2, heightM: 10.0 };
  }
  if (/house|detached|bungalow|villa|kiosk|toilets/.test(bt)) {
    return { levels: areaSqM > 200 ? 2 : 1, heightM: areaSqM > 200 ? 6.6 : 3.6 };
  }
  if (/apartments|residential|dormitory/.test(bt)) {
    const lv = areaSqM > 1800 ? 14 : areaSqM > 800 ? 10 : areaSqM > 400 ? 6 : 3;
    return { levels: lv, heightM: +(lv * 3.15).toFixed(1) };
  }
  if (/hotel/.test(bt)) {
    const lv = areaSqM > 3500 ? 12 : areaSqM > 1400 ? 9 : 6;
    return { levels: lv, heightM: +(lv * 3.6).toFixed(1) };
  }
  if (bt === 'commercial' || bt === 'office') {
    const lv = areaSqM > 6000 ? 13 : areaSqM > 2800 ? 11 : areaSqM > 1400 ? 8 : areaSqM > 600 ? 5 : 3;
    return { levels: lv, heightM: +(lv * 3.9).toFixed(1) };
  }
  if (bt === 'roof') {
    return { levels: 1, heightM: 5.5 };
  }
  const lv = areaSqM > 4000 ? 7 : areaSqM > 1800 ? 5 : areaSqM > 700 ? 3 : 2;
  return { levels: lv, heightM: +(lv * 3.6).toFixed(1) };
}

function defaultFloorHeight(btype) {
  const bt = (btype || '').toLowerCase();
  if (/industrial|warehouse|factory|shed/.test(bt)) return 5.2;
  if (/retail/.test(bt)) return 4.5;
  if (/residential|apartments|house|dormitory/.test(bt)) return 3.15;
  if (/parking|garage/.test(bt)) return 3.1;
  if (/hotel/.test(bt)) return 3.6;
  return 3.85;
}

const files = fs.readdirSync(PARKS_DIR).filter((f) => f.endsWith('.json') && f !== 'railways.json').sort();

let removedBogus = 0;
let fixedOverrides = 0;
let fixedRatios = 0;
let recalibratedEstimates = 0;
let modifiedFiles = 0;
const newCountsByFile = new Map();

for (const file of files) {
  const fullPath = path.join(PARKS_DIR, file);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const features = data.buildings?.features || [];
  let changed = false;

  const filtered = [];
  for (const feat of features) {
    const p = feat.properties;
    const bt = (p.btype || '').toLowerCase();
    if (BOGUS_BTYPES.has(bt)) {
      removedBogus++;
      changed = true;
      console.log(`  [REMOVED BOGUS] ${file} | ${p.id} | btype=${p.btype} | area=${p.areaSqM}`);
      continue;
    }

    // Never touch verified ITPL CapitaLand or Manyata Tower M-G records
    const isProtectedItpl = file === 'itpl.json' && /CapitaLand|ITPL|Discoverer|Innovator|Creator|Explorer|Victor|Aviator|Voyager|Pioneer|Anchor|Inventor|Navigator|Vivanta|Park Square/i.test(`${p.source || ''} ${p.name || ''}`);
    const isProtectedManyata = file === 'manyata.json' && /^Tower [G-M]$/i.test((p.name || '').trim());

    let overrideApplied = false;
    if (!isProtectedItpl && !isProtectedManyata && LANDMARK_OVERRIDES[file]) {
      for (const rule of LANDMARK_OVERRIDES[file]) {
        if (rule.match.test(p.name || '')) {
          if (p.levels !== rule.levels || Math.abs((p.height || 0) - rule.height) > 0.2) {
            console.log(`  [OVERRIDE] ${file} | "${p.name}" | ${p.levels}fl/${p.height}m -> ${rule.levels}fl/${rule.height}m`);
            p.levels = rule.levels;
            p.height = rule.height;
            p.source = rule.source;
            fixedOverrides++;
            changed = true;
          }
          overrideApplied = true;
          break;
        }
      }
    }

    if (!overrideApplied && !isProtectedItpl && !isProtectedManyata) {
      const lv = Math.max(1, p.levels || 1);
      const h = Number(p.height || 0);
      const ratio = lv > 0 ? h / lv : 0;

      // Fix clearly broken OSM height/level ratios (e.g. 5fl / 10m, 4fl / 60m)
      if (lv >= 3 && (ratio < 2.6 || ratio > 7.5)) {
        const floorH = defaultFloorHeight(p.btype);
        const newH = +(lv * floorH).toFixed(1);
        console.log(`  [RATIO FIX] ${file} | "${p.name || p.btype}" | ${lv}fl/${h}m -> ${lv}fl/${newH}m`);
        p.height = newH;
        fixedRatios++;
        changed = true;
      } else if (p.source === 'Estimated from footprint & zone') {
        const est = estimateTypologyLevels(p.name || '', p.btype || '', p.areaSqM || 200);
        if (p.levels !== est.levels || Math.abs((p.height || 0) - est.heightM) > 0.3) {
          p.levels = est.levels;
          p.height = est.heightM;
          recalibratedEstimates++;
          changed = true;
        }
      }
    }

    filtered.push(feat);
  }

  if (changed) {
    data.buildings.features = filtered;
    const namedCount = filtered.filter((f) => (f.properties?.name || '').trim().length > 0).length;
    if (data.stats) {
      data.stats.buildings = filtered.length;
      if (typeof data.stats.named === 'number') {
        data.stats.named = Math.min(namedCount, data.stats.named > 0 ? Math.min(22, namedCount) : namedCount);
      }
    }
    fs.writeFileSync(fullPath, JSON.stringify(data));
    modifiedFiles++;
  }

  // Record exact total + named count (capped like loaders.ts if originally capped at 22)
  const namedExact = filtered.filter((f) => (f.properties?.name || '').trim().length > 0).length;
  newCountsByFile.set(file, { buildings: filtered.length, namedExact });
}

// Sync loaders.ts stats for any file whose building count changed
let loadersSrc = fs.readFileSync(LOADERS_PATH, 'utf8');
let loadersUpdated = 0;
loadersSrc = loadersSrc.replace(
  /(stats:\s*\{\s*buildings:\s*)(\d+)(,\s*named:\s*)(\d+)(,\s*roads:\s*\d+,\s*walkways:\s*\d+,\s*greens:\s*\d+\s*\},\s*load:\s*\(\)\s*=>\s*import\('\.\/([^']+)'\))/g,
  (full, pre, oldB, mid, oldN, post, jsonFile) => {
    const counts = newCountsByFile.get(jsonFile);
    if (!counts) return full;
    if (Number(oldB) !== counts.buildings) {
      const nextNamed = Math.min(Number(oldN), counts.namedExact);
      console.log(`  [LOADERS SYNC] ${jsonFile}: buildings ${oldB} -> ${counts.buildings}, named ${oldN} -> ${nextNamed}`);
      loadersUpdated++;
      return `${pre}${counts.buildings}${mid}${nextNamed}${post}`;
    }
    return full;
  }
);
if (loadersUpdated > 0) {
  fs.writeFileSync(LOADERS_PATH, loadersSrc);
}

console.log('\nSUMMARY:');
console.log({
  parkFilesScanned: files.length,
  modifiedFiles,
  removedBogus,
  fixedOverrides,
  fixedRatios,
  recalibratedEstimates,
  loadersUpdated,
});
