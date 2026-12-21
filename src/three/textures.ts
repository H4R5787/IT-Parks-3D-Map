import * as THREE from 'three';

export interface FacadeTextureSet {
  colorMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates crisp procedural curtain-wall glass albedo, night emissive mask,
 * and roughness map for realistic multi-story office facades.
 */
export function createFacadeTextureSet(
  glassHex: string,
  frameHex: string,
  maxAnisotropy: number,
  seed = 1
): FacadeTextureSet {
  const w = 512;
  const h = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cctx = colorCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = w;
  emissiveCanvas.height = h;
  const ectx = emissiveCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;

  // Base fill
  cctx.fillStyle = glassHex;
  cctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  rctx.fillStyle = '#222222'; // Low roughness for glossy glass
  rctx.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 2;
  const cw = w / cols;
  const rh = h / rows;

  const baseColor = new THREE.Color(glassHex).multiplyScalar(0.76);

  for (let r = 0; r < rows; r++) {
    // Crisp architectural spandrel band between floors
    const spandrelH = rh * 0.22;
    cctx.fillStyle = frameHex;
    cctx.fillRect(0, r * rh, w, spandrelH);

    // Deeper shadow strip right under spandrel for depth
    cctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    cctx.fillRect(0, r * rh + spandrelH, w, 6);

    // Spandrel is rougher (matte/satin aluminum or precast)
    rctx.fillStyle = '#bcbcbc';
    rctx.fillRect(0, r * rh, w, spandrelH);

    for (let c = 0; c < cols; c++) {
      const rand = hash2d(c, r, seed);
      const px = c * cw;
      const py = r * rh + spandrelH;
      const pw = cw;
      const ph = rh - spandrelH;

      // Subtle tint variation across panes so curtain wall reads as real glass
      const paneColor = baseColor.clone().offsetHSL(0, (rand - 0.5) * 0.05, (rand - 0.5) * 0.12);
      const grad = cctx.createLinearGradient(px, py, px, py + ph);
      grad.addColorStop(0, '#' + paneColor.clone().offsetHSL(0, 0.03, 0.1).getHexString());
      grad.addColorStop(0.5, '#' + paneColor.getHexString());
      grad.addColorStop(1, '#' + paneColor.clone().offsetHSL(0, 0.04, -0.09).getHexString());
      cctx.fillStyle = grad;
      cctx.fillRect(px + 3, py + 2, pw - 6, ph - 3);

      // Crisp sky reflection diagonal band inside glass
      if (rand > 0.3) {
        cctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
        cctx.fillRect(px + 4, py + ph * 0.14, pw - 8, ph * 0.22);
      }

      // Vertical mullion
      cctx.fillStyle = frameHex;
      cctx.fillRect(px, r * rh, 6, rh);
      rctx.fillStyle = '#888888';
      rctx.fillRect(px, r * rh, 6, rh);

      // Night interior illumination mask
      const litChance = hash2d(c + 13, r + 7, seed + 2.3);
      if (litChance > 0.28) {
        const warm = litChance > 0.54;
        const alpha = 0.55 + (litChance - 0.28) * 0.7;
        ectx.fillStyle = warm
          ? `rgba(255, 218, 140, ${Math.min(0.98, alpha).toFixed(2)})`
          : `rgba(176, 219, 255, ${Math.min(0.9, alpha * 0.85).toFixed(2)})`;
        ectx.fillRect(px + 7, py + 6, pw - 14, ph - 12);
        // Subtle dark ceiling strip inside room
        ectx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ectx.fillRect(px + 7, py + 6, pw - 14, 10);
      }
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return {
    colorMap,
    emissiveMap,
    roughnessMap,
    dispose: () => {
      colorMap.dispose();
      emissiveMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates a subtle travertine / granite plaza paving texture with clean
 * architectural joints for outdoor campus courts.
 */
export function createPlazaTexture(baseHex: string, maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const base = new THREE.Color(baseHex);
  cctx.fillStyle = baseHex;
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#d0d0d0';
  bctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const r = hash2d(x, y, 4.1);
      const tileColor = base.clone().offsetHSL(0, 0, (r - 0.5) * 0.05);
      cctx.fillStyle = '#' + tileColor.getHexString();
      cctx.fillRect(x * step + 1, y * step + 1, step - 2, step - 2);
      // Slight grain speck
      cctx.fillStyle = 'rgba(0,0,0,0.03)';
      for (let i = 0; i < 14; i++) {
        const sx = x * step + hash2d(i, x, y) * step;
        const sy = y * step + hash2d(i + 5, y, x) * step;
        cctx.fillRect(sx, sy, 2, 2);
      }
      // Subtle groove lines on bump map
      bctx.strokeStyle = '#606060';
      bctx.lineWidth = 2;
      bctx.strokeRect(x * step, y * step, step, step);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 8);
  bumpMap.anisotropy = maxAnisotropy;

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates a soft radial shadow disc texture placed underneath the hero
 * campus complex for grounded visual weight.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
