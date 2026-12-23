import type { OsmBuildingProps } from '../types/osmPark';
import type { FacadeArchetype } from '../three/osmFacadeTextures';

export type BuildingRoofForm =
  | 'flat_parapet'
  | 'tiered_tower'
  | 'podium_tower'
  | 'barrel_vault'
  | 'pitched_gable'
  | 'dome_classical'
  | 'atrium_skylight'
  | 'open_deck'
  | 'hipped_house';

export type BuildingTypology =
  | 'skyscraper'
  | 'it_office'
  | 'campus_institutional'
  | 'retail_mall'
  | 'hotel'
  | 'apartments'
  | 'house'
  | 'industrial'
  | 'data_center'
  | 'parking'
  | 'transit_station'
  | 'convention_hall'
  | 'civic_landmark';

export interface BuildingStructureProfile {
  typology: BuildingTypology;
  facadeArchetype: FacadeArchetype;
  roofForm: BuildingRoofForm;
  hasHelipad: boolean;
  hasCrownFins: boolean;
  hasPodiumLedge: boolean;
  hasSolar: boolean;
  hasChillers: boolean;
  hasSkylight: boolean;
  allowsFlatRoofUnits: boolean;
  parapetHeightM: number;
  floorToFloorM: number;
  roofTint: string;
}

/**
 * Computes the true principal axis angle (radians in XZ East/North plane) and aligned
 * length/width of a building polygon so pitched roofs, barrel vaults, skylights, and
 * helipads orient cleanly to the building's actual real-world footprint angle.
 */
export function computeFootprintPrincipalAxis(
  ring: Array<{ x: number; z: number }>
): { angle: number; lengthM: number; widthM: number; cx: number; cz: number } {
  if (ring.length < 3) return { angle: 0, lengthM: 12, widthM: 10, cx: 0, cz: 0 };

  let bestEdgeLen = 0;
  let bestAngle = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    cx += a.x;
    cz += a.z;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len > bestEdgeLen) {
      bestEdgeLen = len;
      bestAngle = Math.atan2(b.z - a.z, b.x - a.x);
    }
  }
  cx /= ring.length;
  cz /= ring.length;

  const cosA = Math.cos(-bestAngle);
  const sinA = Math.sin(-bestAngle);
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const p of ring) {
    const dx = p.x - cx;
    const dz = p.z - cz;
    const u = dx * cosA - dz * sinA;
    const v = dx * sinA + dz * cosA;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  let lengthM = Math.max(4, maxU - minU);
  let widthM = Math.max(4, maxV - minV);
  let angle = bestAngle;
  // Always orient angle along the longer axis
  if (widthM > lengthM) {
    angle += Math.PI * 0.5;
    const tmp = lengthM;
    lengthM = widthM;
    widthM = tmp;
  }
  return { angle, lengthM, widthM, cx: (minU + maxU) * 0.5 * Math.cos(bestAngle) - (minV + maxV) * 0.5 * Math.sin(bestAngle) + cx, cz: (minU + maxU) * 0.5 * Math.sin(bestAngle) + (minV + maxV) * 0.5 * Math.cos(bestAngle) + cz };
}

/**
 * Classifies any real OpenStreetMap building across India into its realistic architectural
 * typology, facade material archetype, 3D roof form, and structural accents.
 */
export function classifyBuildingStructure(
  props: Pick<OsmBuildingProps, 'name' | 'btype' | 'levels' | 'areaSqM'> &
    Partial<Pick<OsmBuildingProps, 'isCore' | 'color'>>
): BuildingStructureProfile {
  const n = (props.name || '').toLowerCase();
  const bt = (props.btype || '').toLowerCase();
  const lv = Math.max(1, props.levels || 1);
  const area = Math.max(20, props.areaSqM || 200);

  // 1. Named real-life ITPL / landmark overrides
  if (n.includes('victor')) {
    return {
      typology: 'it_office',
      facadeArchetype: 'itpl_victor',
      roofForm: 'podium_tower',
      hasHelipad: false,
      hasCrownFins: true,
      hasPodiumLedge: true,
      hasSolar: true,
      hasChillers: true,
      hasSkylight: false,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.5,
      floorToFloorM: 3.9,
      roofTint: '#cbd5e1',
    };
  }
  if (n.includes('vivanta')) {
    return {
      typology: 'hotel',
      facadeArchetype: 'itpl_vivanta',
      roofForm: 'atrium_skylight',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: true,
      hasSolar: true,
      hasChillers: true,
      hasSkylight: true,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.2,
      floorToFloorM: 3.6,
      roofTint: '#bdb6a9',
    };
  }
  if (n.includes('park square')) {
    return {
      typology: 'retail_mall',
      facadeArchetype: 'itpl_retail',
      roofForm: 'atrium_skylight',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: true,
      hasSolar: true,
      hasChillers: true,
      hasSkylight: true,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.4,
      floorToFloorM: 4.5,
      roofTint: '#c8c4bc',
    };
  }
  if (
    n.includes('discoverer') ||
    n.includes('innovator') ||
    n.includes('creator') ||
    n.includes('explorer')
  ) {
    return {
      typology: 'it_office',
      facadeArchetype: 'itpl_phase1',
      roofForm: 'podium_tower',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: true,
      hasSolar: true,
      hasChillers: true,
      hasSkylight: false,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.35,
      floorToFloorM: 3.9,
      roofTint: '#cbc7be',
    };
  }
  if (
    n.includes('aviator') ||
    n.includes('voyager') ||
    n.includes('pioneer') ||
    n.includes('anchor') ||
    n.includes('inventor') ||
    n.includes('navigator')
  ) {
    return {
      typology: lv >= 16 ? 'skyscraper' : 'it_office',
      facadeArchetype: 'itpl_sez_silver',
      roofForm: lv >= 16 ? 'tiered_tower' : 'podium_tower',
      hasHelipad: lv >= 20 && area >= 800,
      hasCrownFins: lv >= 14,
      hasPodiumLedge: true,
      hasSolar: true,
      hasChillers: true,
      hasSkylight: false,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.5,
      floorToFloorM: 3.95,
      roofTint: '#cbd5e1',
    };
  }

  // 2. Iconic domed / classical / religious landmarks (GEC2 Mysuru, temples, churches, mosques)
  if (
    n.includes('gec2') ||
    n.includes('gec 2') ||
    n === 'multiplex' ||
    (n.includes('multiplex') && n.includes('infosys')) ||
    /\b(temple|mandir|mosque|masjid|church|cathedral|gurudwara|dome|capitol|vidhan)\b/.test(n) ||
    /temple|mosque|church|place_of_worship|chapel/.test(bt)
  ) {
    return {
      typology: 'civic_landmark',
      facadeArchetype: 'institutional',
      roofForm: 'dome_classical',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: true,
      hasSolar: false,
      hasChillers: false,
      hasSkylight: false,
      allowsFlatRoofUnits: false,
      parapetHeightM: 1.1,
      floorToFloorM: 4.5,
      roofTint: '#d8d0c0',
    };
  }

  // 3. Train stations & Metro stations -> curved barrel-vault station canopy
  if (
    bt === 'train_station' ||
    bt === 'transportation' ||
    /\b(metro station|railway station|train station|rail station)\b/.test(n) ||
    /^(airoli|turbhe|lower parel|currey road|pattandur|guindy|thiruvanmyur|ghatkesar|kalyani nagar|nehru place metro|kalkaji mandir)/.test(n)
  ) {
    return {
      typology: 'transit_station',
      facadeArchetype: 'station_canopy',
      roofForm: 'barrel_vault',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: false,
      hasSolar: false,
      hasChillers: false,
      hasSkylight: false,
      allowsFlatRoofUnits: false,
      parapetHeightM: 0.7,
      floorToFloorM: 4.8,
      roofTint: '#cfd8e3',
    };
  }

  // 4. Data Centers -> sleek louvered dark metallic facade (no fake bright office desks!)
  if (/data\s*cent|datacenter|nxtra|yotta|colt data|sify data|ctrls|stt gdc/.test(n)) {
    return {
      typology: 'data_center',
      facadeArchetype: 'data_center',
      roofForm: 'flat_parapet',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: false,
      hasSolar: true,
      hasChillers: true,
      hasSkylight: false,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.6,
      floorToFloorM: 5.0,
      roofTint: '#64748b',
    };
  }

  // 5. Exhibition halls, convention centres, auditoriums, stadiums -> sweeping barrel vault
  if (
    bt === 'sports_centre' ||
    bt === 'grandstand' ||
    /\b(hall\s*\d+|exhibition|convention|auditorium|gymnatorium|stadium|arena|pavilion)\b/.test(n)
  ) {
    return {
      typology: 'convention_hall',
      facadeArchetype: n.includes('biswa bangla') ? 'sky_glass_dark' : 'station_canopy',
      roofForm: lv >= 10 ? 'atrium_skylight' : 'barrel_vault',
      hasHelipad: false,
      hasCrownFins: lv >= 10,
      hasPodiumLedge: true,
      hasSolar: false,
      hasChillers: true,
      hasSkylight: true,
      allowsFlatRoofUnits: false,
      parapetHeightM: 1.2,
      floorToFloorM: 4.4,
      roofTint: '#c2cdd9',
    };
  }

  // 6. Industrial warehouses, factories, sheds, dairy plants -> pitched gable metal roof
  if (
    /industrial|warehouse|shed|factory|manufacture|hangar|stable/.test(bt) ||
    /\b(dairy|plant|factory|warehouse|foundry|godown|workshop|substation|depot|hangar|industrial estate|logistics)\b/.test(n)
  ) {
    return {
      typology: 'industrial',
      facadeArchetype: 'industrial_metal',
      roofForm: 'pitched_gable',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: false,
      hasSolar: area >= 1000,
      hasChillers: false,
      hasSkylight: false,
      allowsFlatRoofUnits: false,
      parapetHeightM: 0.45,
      floorToFloorM: 5.2,
      roofTint: '#9aa5b1',
    };
  }

  // 7. Multi-level Car Parks (MLCP / parking decks)
  if (
    /parking|garage|carport/.test(bt) ||
    /\b(mlcp|multi[- ]?level.*park|car\s*park|parking|srr\d+)\b/.test(n)
  ) {
    return {
      typology: 'parking',
      facadeArchetype: 'parking_deck',
      roofForm: 'open_deck',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: false,
      hasSolar: false,
      hasChillers: false,
      hasSkylight: false,
      allowsFlatRoofUnits: false,
      parapetHeightM: 1.05,
      floorToFloorM: 3.1,
      roofTint: '#9ca3af',
    };
  }

  // 8. Low-rise houses, bungalows, villas, security kiosks
  if (
    /house|detached|bungalow|villa|kiosk|toilets|hut|cabin/.test(bt) ||
    (lv <= 2 && area <= 380 && !props.isCore && bt !== 'retail' && bt !== 'office')
  ) {
    return {
      typology: 'house',
      facadeArchetype: 'apartments_warm',
      roofForm: lv <= 2 && area <= 420 ? 'hipped_house' : 'flat_parapet',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: false,
      hasSolar: false,
      hasChillers: false,
      hasSkylight: false,
      allowsFlatRoofUnits: false,
      parapetHeightM: 0.65,
      floorToFloorM: 3.2,
      roofTint: '#b8725a',
    };
  }

  // 9. Residential apartments, hostels, dormitories
  if (
    /apartments|residential|dormitory/.test(bt) ||
    /\b(apartments|chs|housing|residency|enclave|meadows|gardens|hostel|pg|co-?living|lodha world)\b/.test(n)
  ) {
    return {
      typology: lv >= 20 ? 'skyscraper' : 'apartments',
      facadeArchetype: n.includes('lodha world') ? 'sky_glass_dark' : 'apartments_warm',
      roofForm: lv >= 18 ? 'tiered_tower' : 'flat_parapet',
      hasHelipad: lv >= 30 && area >= 550,
      hasCrownFins: lv >= 20,
      hasPodiumLedge: lv >= 14,
      hasSolar: lv <= 16,
      hasChillers: lv >= 12,
      hasSkylight: false,
      allowsFlatRoofUnits: true,
      parapetHeightM: lv >= 16 ? 1.5 : 1.0,
      floorToFloorM: 3.15,
      roofTint: '#c8bfb0',
    };
  }

  // 10. Shopping malls, retail, concourses, cinemas
  if (
    bt === 'retail' ||
    /\b(mall|concourse|cinema|marketcity|phoenix avenue|shopping|supermarket|retail|food\s*court|bazaar|gallery|arcade)\b/.test(n)
  ) {
    return {
      typology: 'retail_mall',
      facadeArchetype: 'retail_glass',
      roofForm: area >= 900 ? 'atrium_skylight' : 'flat_parapet',
      hasHelipad: false,
      hasCrownFins: false,
      hasPodiumLedge: area >= 1500,
      hasSolar: true,
      hasChillers: true,
      hasSkylight: true,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.35,
      floorToFloorM: 4.5,
      roofTint: '#cfd4da',
    };
  }

  // 11. Hotels & Hospitality
  if (
    bt === 'hotel' ||
    /\b(hotel|taj|hilton|den|marriott|hyatt|radisson|novotel|sheraton|westin|trident|orchid|ibis|lemon tree|fairfield|courtyard|four seasons|itc)\b/.test(n)
  ) {
    return {
      typology: 'hotel',
      facadeArchetype: lv >= 14 ? 'sky_glass_dark' : 'office_stone',
      roofForm: lv >= 16 ? 'tiered_tower' : lv >= 6 ? 'podium_tower' : 'atrium_skylight',
      hasHelipad: lv >= 22 && area >= 550,
      hasCrownFins: lv >= 12,
      hasPodiumLedge: true,
      hasSolar: true,
      hasChillers: true,
      hasSkylight: true,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.3,
      floorToFloorM: 3.55,
      roofTint: '#c9c2b5',
    };
  }

  // 12. Schools, Colleges, Universities, Hospitals, Government/Civic
  if (
    /school|college|university|kindergarten|hospital|public|civic|government|fire_station|goverment_office/.test(bt) ||
    /\b(school|college|university|academy|hospital|clinic|institute|iiit|cdac|fire station|clubhouse|canteen|cafeteria|police|recreation(?:al)?\s*cent(?:er|re))\b/.test(n)
  ) {
    return {
      typology: 'campus_institutional',
      facadeArchetype: 'institutional',
      roofForm: area >= 4000 ? 'atrium_skylight' : 'flat_parapet',
      hasHelipad: /hospital/.test(bt + ' ' + n) && lv >= 8 && area >= 800,
      hasCrownFins: false,
      hasPodiumLedge: area >= 2000,
      hasSolar: area >= 800,
      hasChillers: true,
      hasSkylight: area >= 4000,
      allowsFlatRoofUnits: true,
      parapetHeightM: 1.0,
      floorToFloorM: 3.8,
      roofTint: '#d6d0c4',
    };
  }

  // 13. Corporate brand-matched facades & Grade-A IT towers / skyscrapers
  let facadeArchetype: FacadeArchetype = lv >= 16 ? 'sky_glass_dark' : 'it_blue';
  if (n.includes('garima') || (props.color && /b35c44|c97a5e/i.test(props.color))) {
    facadeArchetype = 'red_sandstone';
  } else if (n.includes('ananta') || n.includes('google') || n.includes('divyasree omega')) {
    facadeArchetype = 'google_emerald';
  } else if (n.includes('amazon') || n.includes('hyd13')) {
    facadeArchetype = 'amazon_slate';
  } else if (n.includes('oracle') || n.includes('elnath') || n.includes('electra')) {
    facadeArchetype = 'oracle_charcoal';
  } else if (props.color && /0d9488|0f766e|14b8a6|10b981|2e7d|1f6e|16a34a/i.test(props.color)) {
    facadeArchetype = 'it_teal';
  } else if (!props.isCore) {
    facadeArchetype = lv >= 14 ? 'sky_glass_dark' : lv >= 6 ? 'itpl_sez_silver' : 'office_stone';
  }

  const isSkyscraper = lv >= 16;
  const isLargeTower = lv >= 10 && area >= 1200;

  return {
    typology: isSkyscraper ? 'skyscraper' : 'it_office',
    facadeArchetype,
    roofForm: isSkyscraper ? 'tiered_tower' : isLargeTower ? 'podium_tower' : 'flat_parapet',
    hasHelipad: lv >= 22 && area >= 600,
    hasCrownFins: lv >= 14,
    hasPodiumLedge: lv >= 8 && area >= 1000,
    hasSolar: area >= 550,
    hasChillers: lv >= 4 || area >= 800,
    hasSkylight: false,
    allowsFlatRoofUnits: true,
    parapetHeightM: isSkyscraper ? 1.65 : props.isCore ? 1.35 : 0.85,
    floorToFloorM: isSkyscraper ? 4.0 : 3.85,
    roofTint: '#cbd5e1',
  };
}

/**
 * Calibrates realistic floor count and height (meters) for buildings whose OSM tag is missing
 * or clearly broken, strictly respecting real-life typology.
 */
export function estimateTypologyLevels(
  name: string,
  btype: string,
  areaSqM: number
): { levels: number; heightM: number } {
  const n = (name || '').toLowerCase();
  const bt = (btype || '').toLowerCase();

  if (bt === 'train_station' || bt === 'transportation' || /\b(station|turbhe|airoli)\b/.test(n)) {
    return { levels: 2, heightM: 10.5 };
  }
  if (/fire_station/.test(bt) || /fire station|clubhouse|canteen|cafeteria/.test(n)) {
    return { levels: 2, heightM: 8.4 };
  }
  if (/recreation(?:al)?\s*cent(?:er|re)/.test(n)) {
    return { levels: 3, heightM: 12.6 };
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
