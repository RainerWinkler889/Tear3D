import * as THREE from 'three';
import { SPR001_MB_SCREW_XZ } from '../data/rigs/spr001-rig';

export interface ProceduralTexturePack {
  shellRoughness: THREE.CanvasTexture;
  shellBump: THREE.CanvasTexture;
  batteryLabel: THREE.CanvasTexture;
  pcbDiffuse: THREE.CanvasTexture;
  pcbBump: THREE.CanvasTexture;
  pcbRoughness: THREE.CanvasTexture;
  lcdGlassDiffuse: THREE.CanvasTexture;
  lcdBackplateDiffuse: THREE.CanvasTexture;
  lcdBackplateBump: THREE.CanvasTexture;
  digitizerDiffuse: THREE.CanvasTexture;
  kaptonDiffuse: THREE.CanvasTexture;
  kaptonBump: THREE.CanvasTexture;
  rubberDiscDiffuse: THREE.CanvasTexture;
  rubberDiscBump: THREE.CanvasTexture;
  metalBrushedBump: THREE.CanvasTexture;
}

let cachedPack: ProceduralTexturePack | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options?: { colorSpace?: THREE.ColorSpace; repeat?: [number, number]; anisotropy?: number; clamp?: boolean }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options?.colorSpace ?? THREE.SRGBColorSpace;
  tex.wrapS = options?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (options?.repeat) {
    tex.repeat.set(options.repeat[0], options.repeat[1]);
  }
  tex.anisotropy = options?.anisotropy ?? 8;
  tex.needsUpdate = true;
  return tex;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createShellMaps(): { roughness: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [rc, rctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rng = mulberry32(1337);
  const rImg = rctx.createImageData(256, 256);
  const bImg = bctx.createImageData(256, 256);

  for (let i = 0; i < 256 * 256; i++) {
    const n = rng();
    const rVal = Math.floor(116 + n * 48);
    const bVal = Math.floor(110 + n * 36);
    const o = i * 4;
    rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = rVal;
    rImg.data[o + 3] = 255;
    bImg.data[o] = bImg.data[o + 1] = bImg.data[o + 2] = bVal;
    bImg.data[o + 3] = 255;
  }
  rctx.putImageData(rImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  return {
    roughness: finalizeTexture(rc, { colorSpace: THREE.NoColorSpace, repeat: [4, 4] }),
    bump: finalizeTexture(bc, { colorSpace: THREE.NoColorSpace, repeat: [4, 4] }),
  };
}

function createBatteryLabelTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(640, 384);
  // Matte black/charcoal SPR-003 label matching real iFixit #25071 Step 3 photo
  const grad = ctx.createLinearGradient(0, 0, 640, 384);
  grad.addColorStop(0, '#1e222b');
  grad.addColorStop(1, '#14181f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 384);

  // Outer silver/grey label border
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 600, 344);

  // Top specification bar
  ctx.fillStyle = '#e5ebf5';
  ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Nintendo', 42, 62);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 40, 108, 30);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 21px ui-monospace, Menlo, monospace';
  ctx.fillText('SPR-003   3.7V 1750mAh 6.5Wh', 162, 62);

  // Divider line
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, 82);
  ctx.lineTo(604, 82);
  ctx.stroke();

  // Left-edge terminal polarity indicator (+ T -) matching left-side contacts
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 102, 54, 152);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 18px ui-monospace, Menlo, monospace';
  ctx.fillText('+', 57, 134);
  ctx.fillText('T', 57, 184);
  ctx.fillText('-', 57, 234);

  // Center battery spec copy
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 20px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('RECHARGEABLE BATTERY PACK', 112, 130);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 16px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Li-ion Battery · 3.7V 1750mAh', 112, 162);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 13.5px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('CAUTION: Use plastic opening tool at right notch.', 112, 198);
  ctx.fillText('Do not puncture, crush, incinerate, or short terminals.', 112, 222);
  ctx.fillText('BATTERIE RECHARGEABLE · SPR-A-BPAA-C0', 112, 250);

  // Distinctive blue Li-ion recycling emblem on the right (just like real SPR-003 photo!)
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(496, 104, 104, 104);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(496, 104, 104, 104);
  ctx.fillStyle = '#f0f9ff';
  ctx.font = '800 22px ui-monospace, Menlo, monospace';
  ctx.fillText('Li-ion', 509, 154);
  ctx.font = '700 16px ui-monospace, Menlo, monospace';
  ctx.fillText('00', 536, 184);

  // Bottom edge markings + right pry-notch arrow cue
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 15px ui-monospace, Menlo, monospace';
  ctx.fillText('Nintendo Co., Ltd.  Made in China', 42, 326);
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'right';
  ctx.fillText('PRY NOTCH ▸', 600, 326);

  return finalizeTexture(canvas, { colorSpace: THREE.SRGBColorSpace, clamp: true });
}

function createMotherboardMaps(): {
  diffuse: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const W = 1024;
  const H = 560;
  const [dc, dctx] = makeCanvas(W, H);
  const [bc, bctx] = makeCanvas(W, H);
  const [rc, rctx] = makeCanvas(W, H);

  // Authentic bright Nintendo SPR-CPU-01 emerald-green solder mask (matching iFixit #25071 photos)
  const bg = dctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#136b3e');
  bg.addColorStop(0.5, '#177c48');
  bg.addColorStop(1, '#105c35');
  dctx.fillStyle = bg;
  dctx.fillRect(0, 0, W, H);

  bctx.fillStyle = '#686868';
  bctx.fillRect(0, 0, W, H);

  // Semi-glossy solder mask
  rctx.fillStyle = '#5c5c5c';
  rctx.fillRect(0, 0, W, H);

  // Copper plane pours under solder mask
  dctx.fillStyle = 'rgba(34, 152, 92, 0.36)';
  dctx.fillRect(34, 34, 290, 220);
  dctx.fillRect(330, 270, 330, 240);
  dctx.fillRect(685, 295, 275, 210);

  // Dense copper test-point grid in the battery-bay window region (iconic look from step_05/08!)
  for (let gx = 365; gx < 640; gx += 16) {
    for (let gy = 310; gy < 500; gy += 16) {
      dctx.fillStyle = 'rgba(130, 215, 165, 0.42)';
      dctx.beginPath();
      dctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      dctx.fill();
    }
  }

  // Procedural 45-degree copper trace buses
  const drawTrace = (pts: [number, number][], width = 2.2) => {
    dctx.strokeStyle = '#25995d';
    dctx.lineWidth = width;
    dctx.lineCap = 'round';
    dctx.lineJoin = 'round';
    dctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? dctx.moveTo(x, y) : dctx.lineTo(x, y)));
    dctx.stroke();

    bctx.strokeStyle = '#9e9e9e';
    bctx.lineWidth = width + 0.5;
    bctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? bctx.moveTo(x, y) : bctx.lineTo(x, y)));
    bctx.stroke();
  };

  for (let i = 0; i < 14; i++) {
    const off = i * 8;
    drawTrace([
      [110 + off * 0.3, 270 + off],
      [340 + off * 0.3, 270 + off],
      [385 + off * 0.3, 225 + off],
      [660, 225 + off],
    ], 2.0);
  }
  for (let i = 0; i < 10; i++) {
    const off = i * 7;
    drawTrace([
      [635 + off, 70],
      [635 + off, 215],
      [680 + off, 260],
      [810, 260 + off * 0.7],
    ], 1.8);
  }
  for (let i = 0; i < 10; i++) {
    const off = i * 9;
    drawTrace([
      [75, 95 + off],
      [250, 95 + off],
      [300, 145 + off],
      [420, 145 + off],
    ], 1.8);
  }

  // Gold plated vias & test points
  const rng = mulberry32(4242);
  for (let i = 0; i < 190; i++) {
    const vx = 42 + rng() * (W - 84);
    const vy = 42 + rng() * (H - 84);
    dctx.fillStyle = '#e0b84c';
    dctx.beginPath();
    dctx.arc(vx, vy, 3.0, 0, Math.PI * 2);
    dctx.fill();

    dctx.fillStyle = '#072415';
    dctx.beginPath();
    dctx.arc(vx, vy, 1.3, 0, Math.PI * 2);
    dctx.fill();

    rctx.fillStyle = '#202020';
    rctx.beginPath();
    rctx.arc(vx, vy, 3.3, 0, Math.PI * 2);
    rctx.fill();
  }

  // Dense SMD resistor/capacitor clusters around Game Card cage, Toshiba NAND, and ZIF ports
  for (let i = 0; i < 140; i++) {
    const sx = 54 + rng() * (W - 108);
    const sy = 50 + rng() * (H - 100);
    // Keep clear of Circle Pad cutout on right
    if (sx > 805 && sy > 135 && sy < 310) continue;
    const horiz = rng() > 0.5;
    const cw = horiz ? 11 : 5;
    const ch = horiz ? 5 : 11;
    dctx.fillStyle = '#cbd5e1';
    dctx.fillRect(sx, sy, cw, ch);
    dctx.fillStyle = rng() > 0.45 ? '#9c713c' : '#181c24';
    if (horiz) dctx.fillRect(sx + 2.5, sy, cw - 5, ch);
    else dctx.fillRect(sx, sy + 2.5, cw, ch - 5);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(sx, sy, cw, ch);
  }

  // Exact brass/gold annular screw mounting rings matching SPR001_MB_SCREW_XZ
  // Plane is 13.8 cm wide (-6.9..+6.9) x 7.45 cm tall (-3.725..+3.725)
  for (const [bx, bz] of SPR001_MB_SCREW_XZ) {
    const x = ((bx + 6.9) / 13.8) * W;
    const y = ((bz + 3.725) / 7.45) * H;
    dctx.fillStyle = '#e6c052';
    dctx.beginPath();
    dctx.arc(x, y, 14, 0, Math.PI * 2);
    dctx.fill();

    dctx.strokeStyle = '#ffffff';
    dctx.lineWidth = 1.6;
    dctx.beginPath();
    dctx.arc(x, y, 17, 0, Math.PI * 2);
    dctx.stroke();

    dctx.fillStyle = '#071b11';
    dctx.beginPath();
    dctx.arc(x, y, 7, 0, Math.PI * 2);
    dctx.fill();

    rctx.fillStyle = '#1a1a1a';
    rctx.beginPath();
    rctx.arc(x, y, 15, 0, Math.PI * 2);
    rctx.fill();
  }

  // Authentic white Nintendo silkscreen outlines & labels matching real SPR-001 PCB
  dctx.strokeStyle = 'rgba(242, 250, 245, 0.78)';
  dctx.lineWidth = 2;
  dctx.strokeRect(20, 20, W - 40, H - 40);
  // Game card slot silkscreen (top-center)
  dctx.strokeRect(365, 28, 258, 232);
  // SD reader silkscreen (lower-left)
  dctx.strokeRect(62, 316, 170, 168);
  // Toshiba NAND silkscreen with gold perimeter
  dctx.fillStyle = '#e5c158';
  dctx.fillRect(674, 198, 108, 108);
  dctx.fillStyle = '#136b3e';
  dctx.fillRect(682, 206, 92, 92);

  // Nintendo oval badge + board revision silkscreen (center, directly below Game Card cage!)
  dctx.strokeStyle = 'rgba(245, 252, 248, 0.92)';
  dctx.lineWidth = 2.2;
  dctx.beginPath();
  dctx.roundRect(386, 288, 114, 28, 14);
  dctx.stroke();
  dctx.fillStyle = 'rgba(245, 252, 248, 0.94)';
  dctx.font = '700 18px -apple-system, BlinkMacSystemFont, sans-serif';
  dctx.fillText('Nintendo', 402, 308);

  dctx.font = '700 14px ui-monospace, Menlo, monospace';
  dctx.fillText('PWB/CPU/AU-C/SPR-01  E253117', 462, 354);
  dctx.font = '600 12px ui-monospace, Menlo, monospace';
  dctx.fillText('Side B1-1', 530, 372);
  dctx.fillText('P23', 626, 66);
  dctx.fillText('P7', 832, 62);
  dctx.fillText('P9', 918, 104);
  dctx.fillText('P10', 760, 496);
  dctx.fillText('P12', 828, 434);
  dctx.fillText('C291 SD-CARD', 74, 340);

  return {
    diffuse: finalizeTexture(dc, { colorSpace: THREE.SRGBColorSpace, clamp: true }),
    bump: finalizeTexture(bc, { colorSpace: THREE.NoColorSpace, clamp: true }),
    roughness: finalizeTexture(rc, { colorSpace: THREE.NoColorSpace, clamp: true }),
  };
}

function createLcdGlassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 384);
  const grad = ctx.createLinearGradient(0, 0, 512, 384);
  grad.addColorStop(0, '#0c111b');
  grad.addColorStop(0.45, '#070a10');
  grad.addColorStop(1, '#101725');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 340);

  const sheen = ctx.createLinearGradient(0, 0, 512, 384);
  sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(0.58, 'rgba(147,197,253,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(24, 24, 464, 336);

  return finalizeTexture(canvas, { colorSpace: THREE.SRGBColorSpace, clamp: true });
}

/**
 * Realistic SPR-001 Lower LCD Backside texture (matching iFixit #25071 Step 23 photo):
 * Brushed-steel perimeter rim, black foam gasket border, translucent golden-amber Kapton insulation
 * over brushed aluminum backplate, twin white cutout windows, and stamped factory serial number.
 */
function createLcdBackplateMaps(): { diffuse: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const W = 640;
  const H = 480;
  const [dc, dctx] = makeCanvas(W, H);
  const [bc, bctx] = makeCanvas(W, H);
  const rng = mulberry32(25071);

  // Outer brushed steel bezel edge
  dctx.fillStyle = '#adb8c6';
  dctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  // Black closed-cell foam gasket frame around the perimeter
  dctx.fillStyle = '#181c24';
  dctx.fillRect(10, 10, W - 20, H - 20);
  bctx.fillStyle = '#555555';
  bctx.fillRect(10, 10, W - 20, H - 20);

  // Brushed metallic golden-amber Kapton insulated steel backplate (exact look of real SPR-001 LCD rear!)
  const plateGrad = dctx.createLinearGradient(22, 22, W - 22, H - 22);
  plateGrad.addColorStop(0, '#b59220');
  plateGrad.addColorStop(0.42, '#cba62b');
  plateGrad.addColorStop(0.75, '#a8841a');
  plateGrad.addColorStop(1, '#c49d26');
  dctx.fillStyle = plateGrad;
  dctx.fillRect(22, 22, W - 44, H - 44);

  // Subtle horizontal brushed-metal micro-grain across the golden insulation film
  for (let y = 24; y < H - 24; y += 2) {
    const a = 0.03 + rng() * 0.07;
    dctx.fillStyle = rng() > 0.5 ? `rgba(255,244,190,${a})` : `rgba(60,42,8,${a})`;
    dctx.fillRect(24, y, W - 48, 1.5);
    const bv = Math.floor(110 + rng() * 38);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(24, y, W - 48, 2);
  }

  // Subtle metallic stamped seam lines
  dctx.strokeStyle = 'rgba(72, 54, 14, 0.45)';
  dctx.lineWidth = 2;
  dctx.strokeRect(24, 24, W - 48, H - 48);

  // Two authentic white rectangular cutout windows near top-center (clearly visible in iFixit Step 22/23!)
  dctx.fillStyle = '#edf2f7';
  dctx.fillRect(224, 86, 46, 36);
  dctx.fillRect(298, 52, 68, 86);
  dctx.strokeStyle = 'rgba(40, 45, 55, 0.35)';
  dctx.lineWidth = 2;
  dctx.strokeRect(224, 86, 46, 36);
  dctx.strokeRect(298, 52, 68, 86);

  // Subtle stamped factory serial text along bottom edge (matching real SPR-001 photo)
  dctx.fillStyle = 'rgba(26, 22, 12, 0.72)';
  dctx.font = '700 17px ui-monospace, Menlo, monospace';
  dctx.fillText('L0042010V46P  2926L  D8D015500TFD', 44, H - 40);

  // Small quality stamp square at lower-right
  dctx.strokeStyle = 'rgba(30, 26, 16, 0.5)';
  dctx.strokeRect(W - 96, H - 62, 48, 22);
  dctx.font = '600 11px ui-monospace, Menlo, monospace';
  dctx.fillText('QC OK', W - 90, H - 47);

  return {
    diffuse: finalizeTexture(dc, { colorSpace: THREE.SRGBColorSpace, clamp: true }),
    bump: finalizeTexture(bc, { colorSpace: THREE.NoColorSpace, clamp: true }),
  };
}

function createDigitizerTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 384);
  ctx.fillStyle = 'rgba(205, 232, 255, 0.16)';
  ctx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = 'rgba(25, 34, 48, 0.85)';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 490, 362);

  ctx.strokeStyle = 'rgba(196, 152, 92, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(25, 25, 462, 334);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let y = 44; y < 344; y += 22) {
    for (let x = 44; x < 470; x += 22) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  return finalizeTexture(canvas, { colorSpace: THREE.SRGBColorSpace, clamp: true });
}

function createKaptonMaps(): { diffuse: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [dc, dctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);

  const grad = dctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c97816');
  grad.addColorStop(0.5, '#d98a1f');
  grad.addColorStop(1, '#a95c0c');
  dctx.fillStyle = grad;
  dctx.fillRect(0, 0, 256, 256);

  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, 256, 256);

  for (let x = 14; x < 246; x += 12) {
    dctx.fillStyle = 'rgba(245, 196, 98, 0.44)';
    dctx.fillRect(x, 0, 5, 256);
    bctx.fillStyle = '#a8a8a8';
    bctx.fillRect(x, 0, 5, 256);
  }

  return {
    diffuse: finalizeTexture(dc, { colorSpace: THREE.SRGBColorSpace }),
    bump: finalizeTexture(bc, { colorSpace: THREE.NoColorSpace }),
  };
}

function createRubberDiscMaps(): { diffuse: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [dc, dctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);

  const rgrad = dctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  rgrad.addColorStop(0, '#6a7380');
  rgrad.addColorStop(0.75, '#7c8594');
  rgrad.addColorStop(1, '#58606d');
  dctx.fillStyle = rgrad;
  dctx.fillRect(0, 0, 256, 256);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let r = 20; r < 118; r += 8) {
    dctx.strokeStyle = 'rgba(255,255,255,0.06)';
    dctx.lineWidth = 2;
    dctx.beginPath();
    dctx.arc(128, 128, r, 0, Math.PI * 2);
    dctx.stroke();

    bctx.strokeStyle = '#9c9c9c';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.arc(128, 128, r, 0, Math.PI * 2);
    bctx.stroke();
  }

  return {
    diffuse: finalizeTexture(dc, { colorSpace: THREE.SRGBColorSpace }),
    bump: finalizeTexture(bc, { colorSpace: THREE.NoColorSpace }),
  };
}

function createBrushedMetalBump(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const rng = mulberry32(9001);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const v = Math.floor(108 + rng() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  return finalizeTexture(canvas, { colorSpace: THREE.NoColorSpace, repeat: [2, 2] });
}

export function getProceduralTextures(): ProceduralTexturePack {
  if (cachedPack) return cachedPack;
  const shell = createShellMaps();
  const pcb = createMotherboardMaps();
  const lcdBack = createLcdBackplateMaps();
  const kapton = createKaptonMaps();
  const rubber = createRubberDiscMaps();

  cachedPack = {
    shellRoughness: shell.roughness,
    shellBump: shell.bump,
    batteryLabel: createBatteryLabelTexture(),
    pcbDiffuse: pcb.diffuse,
    pcbBump: pcb.bump,
    pcbRoughness: pcb.roughness,
    lcdGlassDiffuse: createLcdGlassTexture(),
    lcdBackplateDiffuse: lcdBack.diffuse,
    lcdBackplateBump: lcdBack.bump,
    digitizerDiffuse: createDigitizerTexture(),
    kaptonDiffuse: kapton.diffuse,
    kaptonBump: kapton.bump,
    rubberDiscDiffuse: rubber.diffuse,
    rubberDiscBump: rubber.bump,
    metalBrushedBump: createBrushedMetalBump(),
  };
  return cachedPack;
}
