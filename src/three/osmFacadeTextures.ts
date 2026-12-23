import * as THREE from 'three';

export interface ArchitecturalFacadeSet {
  colorMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  dispose: () => void;
}

export type FacadeArchetype =
  | 'it_blue'
  | 'it_teal'
  | 'office_stone'
  | 'retail_glass'
  | 'lobby'
  | 'itpl_phase1'
  | 'itpl_victor'
  | 'itpl_sez_silver'
  | 'itpl_vivanta'
  | 'itpl_retail'
  | 'red_sandstone'
  | 'google_emerald'
  | 'amazon_slate'
  | 'oracle_charcoal'
  | 'apartments_warm'
  | 'industrial_metal'
  | 'data_center'
  | 'institutional'
  | 'parking_deck'
  | 'station_canopy'
  | 'sky_glass_dark';

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Creates a crisp procedural curtain-wall architectural texture where every single pane
 * paints realistic window framing, aluminum mullions, floor spandrel bands, subtle venetian
 * blinds, sky sheen, AND interior office room depth (ceilings, desks, lit conference bays)
 * matched to real-life ITPL / Bengaluru corporate building materials.
 *
 * Tile covers 4–6 horizontal bays (~12m) x 2 vertical floors (~7.8m).
 */
export function createArchitecturalFacade(
  archetype: FacadeArchetype,
  maxAnisotropy = 4,
  seed = 1
): ArchitecturalFacadeSet {
  const w = 512;
  const h = 512;

  const palette = {
    // Classic RSP Architects Phase 1 (Discoverer, Innovator, Creator, Explorer):
    // Cream/light-grey precast granite bands alternating with cool silver-blue reflective ribbon glass
    itpl_phase1: {
      glassTop: '#9fc0d4',
      glassMid: '#517a99',
      glassBot: '#294860',
      spandrel: '#d6d1c6',
      mullion: '#9ea7af',
      interiorWall: '#e7edf2',
      interiorCeil: '#f5f7f9',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.34,
      glassAlpha: 0.78,
    },
    // Real-life Victor building (Edifice Consultants): Saint-Gobain Nano Twilight Blue glass + orange lacquered fins
    itpl_victor: {
      glassTop: '#7cb4e0',
      glassMid: '#2a6a9c',
      glassBot: '#183f61',
      spandrel: '#dde1e5',
      mullion: '#6f8194',
      interiorWall: '#e2ecf5',
      interiorCeil: '#f4f8fc',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.24,
      glassAlpha: 0.76,
    },
    // CapitaLand SEZ towers (Aviator, Voyager, Pioneer, Anchor): reflective silver-grey & light-blue tinted glass
    itpl_sez_silver: {
      glassTop: '#b6cddb',
      glassMid: '#648ca8',
      glassBot: '#355269',
      spandrel: '#cfd6dc',
      mullion: '#a4b0ba',
      interiorWall: '#e5ebf0',
      interiorCeil: '#f4f7fa',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.24,
      glassAlpha: 0.76,
    },
    // Vivanta Bengaluru Whitefield (WOW Architects): raw architectural concrete + warm wood slats + colored balcony accents
    itpl_vivanta: {
      glassTop: '#a2bfcc',
      glassMid: '#4c7388',
      glassBot: '#284556',
      spandrel: '#92908a',
      mullion: '#6f6c66',
      interiorWall: '#ece5d9',
      interiorCeil: '#f6f2ea',
      cols: 4,
      rows: 2,
      spandrelRatio: 0.36,
      glassAlpha: 0.7,
    },
    // Park Square Mall: modern crisp white/charcoal retail frontage with warm copper-terracotta trim & bright storefronts
    itpl_retail: {
      glassTop: '#c4dbe8',
      glassMid: '#789eb5',
      glassBot: '#3c5f76',
      spandrel: '#dcd9d2',
      mullion: '#5a636d',
      interiorWall: '#f7ebd8',
      interiorCeil: '#fff8ee',
      cols: 4,
      rows: 2,
      spandrelRatio: 0.26,
      glassAlpha: 0.6,
    },
    it_blue: {
      glassTop: '#96bed8',
      glassMid: '#4b7fa8',
      glassBot: '#264b6b',
      spandrel: '#526375',
      mullion: '#8294a6',
      interiorWall: '#e2ecf5',
      interiorCeil: '#f4f9fd',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.24,
      glassAlpha: 0.74,
    },
    it_teal: {
      glassTop: '#90c7c9',
      glassMid: '#3a7e85',
      glassBot: '#1f4f55',
      spandrel: '#465d63',
      mullion: '#728e94',
      interiorWall: '#e0f2f2',
      interiorCeil: '#f3fbfb',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.24,
      glassAlpha: 0.74,
    },
    office_stone: {
      glassTop: '#aec4d6',
      glassMid: '#5a7891',
      glassBot: '#324a5e',
      spandrel: '#ccc5b8',
      mullion: '#9b9588',
      interiorWall: '#f2ece1',
      interiorCeil: '#faf7f1',
      cols: 4,
      rows: 2,
      spandrelRatio: 0.32,
      glassAlpha: 0.7,
    },
    retail_glass: {
      glassTop: '#bdd6e6',
      glassMid: '#7098b3',
      glassBot: '#35566e',
      spandrel: '#57626e',
      mullion: '#94a3b8',
      interiorWall: '#f7ead6',
      interiorCeil: '#fff8ec',
      cols: 4,
      rows: 2,
      spandrelRatio: 0.2,
      glassAlpha: 0.58,
    },
    lobby: {
      glassTop: '#d2e2ec',
      glassMid: '#86a5b8',
      glassBot: '#465c6e',
      spandrel: '#5c5852',
      mullion: '#7b7873',
      interiorWall: '#f3e5ce',
      interiorCeil: '#fff6e6',
      cols: 4,
      rows: 1,
      spandrelRatio: 0.14,
      glassAlpha: 0.46,
    },
    red_sandstone: {
      glassTop: '#8aaec2',
      glassMid: '#486d80',
      glassBot: '#29404d',
      spandrel: '#b35c44',
      mullion: '#8f4632',
      interiorWall: '#f0dfd4',
      interiorCeil: '#f9f2ec',
      cols: 5,
      rows: 2,
      spandrelRatio: 0.38,
      glassAlpha: 0.72,
    },
    google_emerald: {
      glassTop: '#b7ddd6',
      glassMid: '#4e9183',
      glassBot: '#2c5b53',
      spandrel: '#eef2f3',
      mullion: '#9eb2b0',
      interiorWall: '#edf4f2',
      interiorCeil: '#f7fbfa',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.24,
      glassAlpha: 0.74,
    },
    amazon_slate: {
      glassTop: '#9fb4c7',
      glassMid: '#49647c',
      glassBot: '#283847',
      spandrel: '#cfd6dc',
      mullion: '#7d8a96',
      interiorWall: '#e6ebf0',
      interiorCeil: '#f5f7f9',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.28,
      glassAlpha: 0.78,
    },
    oracle_charcoal: {
      glassTop: '#9bb1c9',
      glassMid: '#3c5a78',
      glassBot: '#23364a',
      spandrel: '#e2e6eb',
      mullion: '#6d7a87',
      interiorWall: '#e5ebf2',
      interiorCeil: '#f4f7fa',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.26,
      glassAlpha: 0.78,
    },
    // Warm cream/terracotta plaster apartments with horizontal balcony bands & sliding doors
    apartments_warm: {
      glassTop: '#b8cdd9',
      glassMid: '#5f7e91',
      glassBot: '#324857',
      spandrel: '#dfd3c3',
      mullion: '#b8aa97',
      interiorWall: '#f5ece0',
      interiorCeil: '#faf6ef',
      cols: 4,
      rows: 2,
      spandrelRatio: 0.42,
      glassAlpha: 0.86,
    },
    // Corrugated steel/aluminum industrial warehouse & factory cladding with high-bay clerestory windows
    industrial_metal: {
      glassTop: '#c6d5e0',
      glassMid: '#7d92a3',
      glassBot: '#4c5b69',
      spandrel: '#aeb7c0',
      mullion: '#7d8894',
      interiorWall: '#d6dce2',
      interiorCeil: '#e6eaee',
      cols: 8,
      rows: 2,
      spandrelRatio: 0.62,
      glassAlpha: 0.96,
    },
    // Sleek hyperscale data center insulated slate panels & silver ventilation louvers
    data_center: {
      glassTop: '#566575',
      glassMid: '#3c4854',
      glassBot: '#28313a',
      spandrel: '#475569',
      mullion: '#64748b',
      interiorWall: '#334155',
      interiorCeil: '#475569',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.56,
      glassAlpha: 0.98,
    },
    // Sandstone / ivory precast institutional schools, colleges, hospitals & classical halls
    institutional: {
      glassTop: '#afc6d6',
      glassMid: '#5c7c94',
      glassBot: '#344c5e',
      spandrel: '#e2d9c8',
      mullion: '#c2b7a3',
      interiorWall: '#f5f1e8',
      interiorCeil: '#fcfaf5',
      cols: 5,
      rows: 2,
      spandrelRatio: 0.4,
      glassAlpha: 0.84,
    },
    // Open-deck multi-level concrete car park (MLCP) with horizontal barrier bands
    parking_deck: {
      glassTop: '#334155',
      glassMid: '#1f2937',
      glassBot: '#0f172a',
      spandrel: '#cbd5e1',
      mullion: '#94a3b8',
      interiorWall: '#1e293b',
      interiorCeil: '#334155',
      cols: 3,
      rows: 2,
      spandrelRatio: 0.46,
      glassAlpha: 0.94,
    },
    // Bright steel-truss transit station & exhibition hall glazed concourse
    station_canopy: {
      glassTop: '#d4e6f1',
      glassMid: '#85a8bf',
      glassBot: '#46677d',
      spandrel: '#dde3ea',
      mullion: '#64748b',
      interiorWall: '#eef4f8',
      interiorCeil: '#f8fbfd',
      cols: 5,
      rows: 2,
      spandrelRatio: 0.28,
      glassAlpha: 0.72,
    },
    // Ultra-modern high-rise Grade-A sapphire-slate curtain wall skyscraper glass
    sky_glass_dark: {
      glassTop: '#7aa7cc',
      glassMid: '#264b6e',
      glassBot: '#132a40',
      spandrel: '#374759',
      mullion: '#6e8399',
      interiorWall: '#dce7f2',
      interiorCeil: '#eef4fa',
      cols: 6,
      rows: 2,
      spandrelRatio: 0.18,
      glassAlpha: 0.78,
    },
  }[archetype];

  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cctx = cCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const ectx = eCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rctx = rCanvas.getContext('2d')!;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const actx = aCanvas.getContext('2d')!;

  // Base solid spandrel / aluminum background
  cctx.fillStyle = palette.spandrel;
  cctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // High roughness for mullions/spandrels
  rctx.fillStyle = '#cccccc';
  rctx.fillRect(0, 0, w, h);

  // Full opaque alpha for spandrels & mullions
  actx.fillStyle = '#ffffff';
  actx.fillRect(0, 0, w, h);

  const cols = palette.cols;
  const rows = palette.rows;
  const cw = w / cols;
  const rh = h / rows;

  const topCol = new THREE.Color(palette.glassTop);
  const midCol = new THREE.Color(palette.glassMid);
  const botCol = new THREE.Color(palette.glassBot);
  const glassGray = Math.round(palette.glassAlpha * 255);

  for (let r = 0; r < rows; r++) {
    const spandrelH = Math.round(rh * palette.spandrelRatio);
    const wy = r * rh + spandrelH;
    const wh = rh - spandrelH;

    // Subtle concrete/aluminum horizontal groove reveal on spandrel band
    cctx.fillStyle = 'rgba(255,255,255,0.12)';
    cctx.fillRect(0, r * rh + 2, w, 3);
    cctx.fillStyle = 'rgba(15,23,42,0.42)';
    cctx.fillRect(0, wy - 4, w, 5);

    // Subtle metallic sill flashing line right at bottom of glass
    cctx.fillStyle = 'rgba(226,232,240,0.45)';
    cctx.fillRect(0, (r + 1) * rh - 3, w, 3);

    for (let c = 0; c < cols; c++) {
      const rand = hash2d(c, r, seed);
      const px = c * cw;
      const mullionW = archetype === 'lobby' ? 8 : 6;
      const gx = px + mullionW;
      const gw = cw - mullionW * 2;
      const gy = wy + 3;
      const gh = wh - 7;

      // Subtle glass tint + sky reflection gradient
      const tintShift = (rand - 0.5) * 0.08;
      const gTop = topCol.clone().offsetHSL(0, 0.02, tintShift);
      const gMid = midCol.clone().offsetHSL(0, 0, tintShift * 0.6);
      const gBot = botCol.clone().offsetHSL(0, 0, tintShift * 0.4);

      const grad = cctx.createLinearGradient(gx, gy, gx, gy + gh);
      grad.addColorStop(0, '#' + gTop.getHexString());
      grad.addColorStop(0.55, '#' + gMid.getHexString());
      grad.addColorStop(1, '#' + gBot.getHexString());
      cctx.fillStyle = grad;
      cctx.fillRect(gx, gy, gw, gh);

      // Painted interior room hint behind the glass (ceiling band, workstation silhouette, blinds)
      const roomLit = archetype === 'lobby' || archetype === 'retail_glass' || rand > 0.25;
      if (roomLit) {
        // Interior illuminated ceiling soffit visible at upper portion of window
        cctx.fillStyle = archetype === 'lobby' ? 'rgba(255, 240, 205, 0.44)' : 'rgba(235, 244, 255, 0.26)';
        cctx.fillRect(gx + 2, gy + 2, gw - 4, Math.max(8, gh * 0.16));

        // Subtle recessed LED ceiling light strip rectangles
        cctx.fillStyle = 'rgba(255, 252, 232, 0.42)';
        const stripW = Math.max(10, gw * 0.28);
        cctx.fillRect(gx + gw * 0.14, gy + 6, stripW, 4);
        cctx.fillRect(gx + gw * 0.58, gy + 6, stripW, 4);

        // Interior partition / workstation silhouette along lower third
        cctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        const deskH = Math.max(10, gh * 0.18);
        cctx.fillRect(gx + 4, gy + gh - deskH - 2, gw * 0.42, deskH);
        if (rand > 0.42) {
          cctx.fillRect(gx + gw * 0.54, gy + gh - deskH * 0.85 - 2, gw * 0.36, deskH * 0.85);
        }

        // Occasional subtle venetian blinds pulled partway down
        if (archetype !== 'lobby' && rand > 0.68) {
          const blindH = gh * (0.2 + (rand - 0.68) * 0.7);
          cctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
          for (let by = gy + 4; by < gy + blindH; by += 6) {
            cctx.fillRect(gx + 2, by, gw - 4, 2);
          }
        }
      }

      // Crisp diagonal sky reflection highlight
      if (rand > 0.2) {
        cctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        cctx.beginPath();
        cctx.moveTo(gx, gy + gh * 0.08);
        cctx.lineTo(gx + gw * 0.52, gy + gh * 0.08);
        cctx.lineTo(gx + gw * 0.18, gy + gh * 0.68);
        cctx.lineTo(gx, gy + gh * 0.68);
        cctx.closePath();
        cctx.fill();
      }

      // Glossy low roughness on glass panes
      rctx.fillStyle = '#181818';
      rctx.fillRect(gx, gy, gw, gh);

      // Semi-transparent alpha inside glass so real 3D interior floors & cores peek through!
      actx.fillStyle = `rgb(${glassGray},${glassGray},${glassGray})`;
      actx.fillRect(gx, gy, gw, gh);

      // Signature real-world architectural accents matched to actual ITPL photography
      if (archetype === 'itpl_victor' && ((c + r * 2) % 4 === 1)) {
        // Victor (Edifice Consultants): signature Saint-Gobain custom orange lacquered glass accent fins
        cctx.fillStyle = '#e0661e';
        cctx.fillRect(px + mullionW + 1, r * rh + 4, Math.max(8, (cw - mullionW * 2) * 0.3), rh - 8);
        cctx.fillStyle = 'rgba(255, 224, 190, 0.25)';
        cctx.fillRect(px + mullionW + 1, r * rh + 4, 3, rh - 8);
        ectx.fillStyle = 'rgba(255, 160, 90, 0.22)';
        ectx.fillRect(px + mullionW + 1, r * rh + 4, Math.max(8, (cw - mullionW * 2) * 0.3), rh - 8);
      } else if (archetype === 'itpl_vivanta') {
        // Vivanta Bengaluru Whitefield: warm wood slats + subtle blue/green mosaic balcony frames
        if ((c + r) % 2 === 0) {
          cctx.fillStyle = '#996f48';
          cctx.fillRect(gx - 2, gy - 4, 8, gh + 4);
        }
        const accentColors = ['#2e8b8a', '#3b7ea1', '#5a8f5e', '#c97b3e'];
        cctx.fillStyle = accentColors[(c + r * 3) % accentColors.length];
        cctx.fillRect(gx, gy + gh - 5, gw, 5);
      } else if (archetype === 'itpl_retail' && r === 0) {
        // Park Square Mall: warm terracotta/copper architectural band along upper retail fascia
        cctx.fillStyle = '#b4653c';
        cctx.fillRect(px, r * rh + 6, cw, 14);
      }

      // Vertical mullion frame bar
      cctx.fillStyle = palette.mullion;
      cctx.fillRect(px, r * rh, mullionW, rh);
      cctx.fillRect(px + cw - mullionW, r * rh, mullionW, rh);
      // Secondary thin transom bar at mid-pane height for office realism
      if (archetype !== 'lobby') {
        cctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
        cctx.fillRect(gx, gy + gh * 0.66, gw, 2);
      }

      // Extra real-world facade details for new architectural archetypes
      if (archetype === 'apartments_warm') {
        // Horizontal projecting balcony rail slab line
        cctx.fillStyle = '#bfb19d';
        cctx.fillRect(px, (r + 1) * rh - 18, cw, 16);
        cctx.fillStyle = 'rgba(241,245,249,0.55)';
        cctx.fillRect(gx + 2, (r + 1) * rh - 30, gw - 4, 12);
      } else if (archetype === 'industrial_metal') {
        // Corrugated vertical steel ribs across cladding
        cctx.fillStyle = 'rgba(15,23,42,0.12)';
        for (let rx = px; rx < px + cw; rx += 8) {
          cctx.fillRect(rx, r * rh, 2, spandrelH);
        }
        // Subtle roller shutter bay stripe on ground row
        if (r === 1 && c % 4 === 0) {
          cctx.fillStyle = '#64748b';
          cctx.fillRect(px + 6, r * rh + spandrelH * 0.45, cw * 0.85, rh * 0.55);
        }
      } else if (archetype === 'data_center') {
        // Crisp horizontal acoustic intake louver slats
        cctx.fillStyle = 'rgba(15,23,42,0.55)';
        for (let ly = gy + 4; ly < gy + gh - 4; ly += 7) {
          cctx.fillRect(gx + 2, ly, gw - 4, 3);
        }
      } else if (archetype === 'parking_deck') {
        // Subtle vertical concrete column & dark open car-bay shadows
        cctx.fillStyle = '#cbd5e1';
        cctx.fillRect(px, r * rh, 12, rh);
        cctx.fillStyle = 'rgba(255,255,255,0.22)';
        cctx.fillRect(px, wy - 14, cw, 3);
      }
      // Night interior illumination mask (disabled for industrial/data/parking exterior shells!)
      const litRoll = hash2d(c + 19, r + 11, seed + 3.1);
      if (archetype === 'data_center') {
        if (c === 0 && r === 0) {
          ectx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ectx.fillRect(gx + 6, gy + 6, 8, 8);
        }
      } else if (archetype === 'industrial_metal' || archetype === 'parking_deck') {
        if (r === 0 && litRoll > 0.55) {
          ectx.fillStyle = 'rgba(254, 243, 199, 0.28)';
          ectx.fillRect(gx + 4, gy + 4, gw - 8, gh * 0.5);
        }
      } else if (archetype === 'lobby') {
        ectx.fillStyle = 'rgba(255, 224, 158, 0.96)';
        ectx.fillRect(gx + 3, gy + 3, gw - 6, gh - 6);
        ectx.fillStyle = 'rgba(255, 248, 220, 0.8)';
        ectx.fillRect(gx + 8, gy + 8, gw - 16, 12);
      } else if (archetype === 'retail_glass' || archetype === 'itpl_retail' || litRoll > 0.30) {
        const isWarm = litRoll > 0.52 || archetype === 'retail_glass' || archetype === 'itpl_retail' || archetype === 'itpl_vivanta' || archetype === 'apartments_warm';
        const intensity = archetype === 'apartments_warm' ? 0.38 : 0.56 + Math.min(0.42, (litRoll - 0.3) * 0.72);
        ectx.fillStyle = isWarm
          ? `rgba(255, 218, 138, ${intensity.toFixed(2)})`
          : `rgba(164, 214, 255, ${(intensity * 0.88).toFixed(2)})`;
        ectx.fillRect(gx + 4, gy + 4, gw - 8, gh - 8);
        ectx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ectx.fillRect(gx + 4, gy + 4, gw - 8, 8);
        ectx.fillRect(gx + 8, gy + gh - 20, gw * 0.38, 16);
      }
    }
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const alphaMap = new THREE.CanvasTexture(aCanvas);
  alphaMap.wrapS = THREE.RepeatWrapping;
  alphaMap.wrapT = THREE.RepeatWrapping;
  alphaMap.anisotropy = maxAnisotropy;

  return {
    colorMap,
    emissiveMap,
    roughnessMap,
    alphaMap,
    dispose: () => {
      colorMap.dispose();
      emissiveMap.dispose();
      roughnessMap.dispose();
      alphaMap.dispose();
    },
  };
}

/**
 * Picks the real-life verified exterior facade archetype matching actual building materials
 * (used consistently across both the Real Map 3D campus and the Exact 3D Building Studio).
 */
export function pickBuildingFacadeArchetype(props: {
  name: string;
  btype: string;
  levels: number;
  isCore?: boolean;
  color?: string;
}): FacadeArchetype {
  const n = (props.name || '').toLowerCase();
  const bt = (props.btype || '').toLowerCase();
  const lv = Math.max(1, props.levels || 1);
  if (n.includes('victor')) return 'itpl_victor';
  if (n.includes('vivanta')) return 'itpl_vivanta';
  if (n.includes('park square')) return 'itpl_retail';
  if (
    n.includes('discoverer') ||
    n.includes('innovator') ||
    n.includes('creator') ||
    n.includes('explorer')
  ) {
    return 'itpl_phase1';
  }
  if (
    n.includes('aviator') ||
    n.includes('voyager') ||
    n.includes('pioneer') ||
    n.includes('anchor') ||
    n.includes('inventor') ||
    n.includes('navigator')
  ) {
    return 'itpl_sez_silver';
  }
  if (n.includes('gec2') || n.includes('gec 2') || /school|college|university|hospital|temple|church|mosque|fire_station|civic|public/.test(bt)) {
    return 'institutional';
  }
  if (bt === 'train_station' || bt === 'transportation' || /\b(hall\s*\d+|exhibition|convention|station)\b/.test(n)) {
    return n.includes('biswa bangla') ? 'sky_glass_dark' : 'station_canopy';
  }
  if (/data\s*cent|datacenter|nxtra|yotta|colt data|sify data/.test(n)) return 'data_center';
  if (/industrial|warehouse|shed|factory|stable|carport/.test(bt) || /\b(dairy|plant|factory|warehouse|godown)\b/.test(n)) {
    return 'industrial_metal';
  }
  if (/parking|garage/.test(bt) || /\b(mlcp|parking|srr\d+)\b/.test(n)) return 'parking_deck';
  if (n.includes('garima') || (props.color && /b35c44|c97a5e/i.test(props.color))) return 'red_sandstone';
  if (n.includes('ananta') || n.includes('google') || n.includes('divyasree omega')) return 'google_emerald';
  if (n.includes('amazon') || n.includes('hyd13')) return 'amazon_slate';
  if (n.includes('oracle') || n.includes('elnath') || n.includes('electra')) return 'oracle_charcoal';
  if (props.btype === 'retail' || n.includes('mall') || n.includes('concourse') || n.includes('avenue of stars')) return 'retail_glass';
  if (/hotel|taj|den|hilton|marriott|hyatt/.test(bt + ' ' + n)) return lv >= 14 ? 'sky_glass_dark' : 'office_stone';
  if (/residential|apartments|dormitory|house|detached|bungalow|villa/.test(bt)) {
    return n.includes('lodha world') ? 'sky_glass_dark' : 'apartments_warm';
  }
  if (props.color && /0d9488|0f766e|14b8a6|10b981|2e7d|1f6e|16a34a/i.test(props.color)) return 'it_teal';
  if (!props.isCore) return lv >= 14 ? 'sky_glass_dark' : lv >= 6 ? 'itpl_sez_silver' : 'office_stone';
  return lv >= 16 ? 'sky_glass_dark' : 'it_blue';
}

/**
 * Generates a realistic raised-access office carpet / tile floor plate texture
 * with subtle grid tiles and walkway circulation paths for building interiors.
 */
export function createInteriorFloorTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dde4ec';
  ctx.fillRect(0, 0, size, size);

  const tiles = 8;
  const step = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const checker = (x + y) % 2 === 0;
      const n = hash2d(x, y, 7.3);
      ctx.fillStyle = checker
        ? `rgb(${216 + Math.round(n * 8)}, ${223 + Math.round(n * 8)}, ${231 + Math.round(n * 8)})`
        : `rgb(${205 + Math.round(n * 8)}, ${213 + Math.round(n * 8)}, ${222 + Math.round(n * 8)})`;
      ctx.fillRect(x * step + 1, y * step + 1, step - 2, step - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a dark blue photovoltaic solar panel grid texture for IT park rooftops.
 */
export function createSolarPanelTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f2544';
  ctx.fillRect(0, 0, size, size);

  const cols = 6;
  const rows = 4;
  const cw = size / cols;
  const rh = size / rows;
  ctx.strokeStyle = '#6b94c4';
  ctx.lineWidth = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const grad = ctx.createLinearGradient(c * cw, r * rh, c * cw + cw, r * rh + rh);
      grad.addColorStop(0, '#14335c');
      grad.addColorStop(1, '#0b1e38');
      ctx.fillStyle = grad;
      ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      ctx.strokeRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a textured architectural roof membrane / precast concrete pattern.
 */
export function createRoofMembraneTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cdd5dd';
  ctx.fillRect(0, 0, size, size);

  const strips = 4;
  const sw = size / strips;
  for (let i = 0; i < strips; i++) {
    const shade = i % 2 === 0 ? 204 : 196;
    ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 12})`;
    ctx.fillRect(i * sw + 1, 0, sw - 2, size);
    ctx.fillStyle = 'rgba(71, 85, 105, 0.25)';
    ctx.fillRect(i * sw, 0, 2, size);
  }
  for (let j = 0; j < 260; j++) {
    const px = hash2d(j, 1, 2.7) * size;
    const py = hash2d(1, j, 5.1) * size;
    ctx.fillStyle = j % 2 === 0 ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.09)';
    ctx.fillRect(px, py, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an authentic circular rooftop helipad decal texture with yellow aiming circle and white 'H'.
 */
export function createHelipadTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size * 0.5;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(c, c, 114, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(c, c, 94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(c - 42, c - 52, 18, 104);
  ctx.fillRect(c + 24, c - 52, 18, 104);
  ctx.fillRect(c - 42, c - 10, 84, 20);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a concrete multi-level car park (MLCP) rooftop deck texture with parking bay lines.
 */
export function createParkingDeckTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 4;
  for (let x = 24; x < size; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 96);
    ctx.moveTo(x, 160);
    ctx.lineTo(x, 244);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(size, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

