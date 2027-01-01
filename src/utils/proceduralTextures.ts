import * as THREE from 'three';

export interface ProceduralTexturePack {
  shellRoughness: THREE.CanvasTexture;
  shellBump: THREE.CanvasTexture;
  batteryLabel: THREE.CanvasTexture;
  pcbDiffuse: THREE.CanvasTexture;
  pcbBump: THREE.CanvasTexture;
  pcbRoughness: THREE.CanvasTexture;
  lcdGlassDiffuse: THREE.CanvasTexture;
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
  options?: { colorSpace?: THREE.ColorSpace; repeat?: [number, number]; anisotropy?: number }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options?.colorSpace ?? THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options?.repeat) {
    tex.repeat.set(options.repeat[0], options.repeat[1]);
  }
  tex.anisotropy = options?.anisotropy ?? 8;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random for consistent micro-grain textures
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
    const rVal = Math.floor(118 + n * 48); // matte satin range ~0.46–0.65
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
  const [canvas, ctx] = makeCanvas(512, 384);
  // Matte charcoal cell body
  const grad = ctx.createLinearGradient(0, 0, 512, 384);
  grad.addColorStop(0, '#222731');
  grad.addColorStop(1, '#181c24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);

  // Subtle metallic border frame
  ctx.strokeStyle = '#3f4a5d';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 348);

  // Top dark accent band
  ctx.fillStyle = '#2d3545';
  ctx.fillRect(24, 24, 464, 68);

  // Brand + Model header
  ctx.fillStyle = '#e5ebf5';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Nintendo', 42, 68);

  ctx.fillStyle = '#93c5fd';
  ctx.font = '700 26px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('SPR-003', 470, 68);

  // Main electrical spec
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 21px ui-monospace, Menlo, monospace';
  ctx.fillText('3.7V  1750mAh  6.5Wh', 42, 138);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Li-ion Battery Pack · Rechargeable', 42, 174);

  // Divider
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 198);
  ctx.lineTo(470, 198);
  ctx.stroke();

  // Safety & recycling markings
  ctx.fillStyle = '#7c8aa0';
  ctx.font = '500 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('CAUTION: Do not puncture, crush, or heat above 60°C.', 42, 230);
  ctx.fillText('Use plastic spudger only — never pry with metal tools.', 42, 254);

  // CE / Li-ion badge box
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 282, 92, 46);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 17px ui-monospace, Menlo, monospace';
  ctx.fillText('Li-ion', 56, 311);

  ctx.strokeRect(148, 282, 74, 46);
  ctx.fillText('CE', 171, 311);

  // Gold contact pad indicator bar at top-left edge
  const padX = [330, 372, 414];
  for (const x of padX) {
    ctx.fillStyle = '#d4a336';
    ctx.fillRect(x, 286, 28, 42);
    ctx.strokeStyle = '#f5d47a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2, 288, 24, 38);
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 14px ui-monospace, Menlo, monospace';
  ctx.fillText('+   T   -', 338, 348);

  const tex = finalizeTexture(canvas, { colorSpace: THREE.SRGBColorSpace });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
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

  // Base authentic Nintendo deep teal-green solder mask (#0f4c3a)
  const bg = dctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0d4736');
  bg.addColorStop(0.5, '#10533f');
  bg.addColorStop(1, '#0b3e2f');
  dctx.fillStyle = bg;
  dctx.fillRect(0, 0, W, H);

  bctx.fillStyle = '#686868';
  bctx.fillRect(0, 0, W, H);

  // Semi-glossy solder mask roughness (~0.34 -> 88/255)
  rctx.fillStyle = '#5a5a5a';
  rctx.fillRect(0, 0, W, H);

  // Ground plane pour patches (subtle lighter emerald-teal copper under solder mask)
  dctx.fillStyle = 'rgba(27, 118, 89, 0.42)';
  dctx.fillRect(42, 42, 320, 210);
  dctx.fillRect(390, 260, 280, 230);
  dctx.fillRect(700, 70, 260, 390);

  // Procedural 45-degree copper trace buses
  const drawTrace = (pts: [number, number][], width = 2.5) => {
    dctx.strokeStyle = '#1b7a5d';
    dctx.lineWidth = width;
    dctx.lineCap = 'round';
    dctx.lineJoin = 'round';
    dctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? dctx.moveTo(x, y) : dctx.lineTo(x, y)));
    dctx.stroke();

    bctx.strokeStyle = '#9c9c9c';
    bctx.lineWidth = width + 0.5;
    bctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? bctx.moveTo(x, y) : bctx.lineTo(x, y)));
    bctx.stroke();
  };

  // Horizontal & diagonal data buses across CPU / Cart / ZIF regions
  for (let i = 0; i < 14; i++) {
    const off = i * 9;
    drawTrace([
      [140 + off * 0.4, 310 + off],
      [340 + off * 0.4, 310 + off],
      [390 + off * 0.4, 260 + off],
      [620, 260 + off],
    ], 2.2);
  }
  for (let i = 0; i < 10; i++) {
    const off = i * 8;
    drawTrace([
      [480 + off, 95],
      [480 + off, 210],
      [530 + off, 260],
      [760, 260 + off * 0.7],
    ], 2.0);
  }
  for (let i = 0; i < 9; i++) {
    const off = i * 10;
    drawTrace([
      [85, 110 + off],
      [250, 110 + off],
      [310, 170 + off],
      [460, 170 + off],
    ], 2.0);
  }
  for (let i = 0; i < 8; i++) {
    const off = i * 9;
    drawTrace([
      [650 + off, 380],
      [650 + off, 490],
      [880, 490 - off],
    ], 2.0);
  }

  // Gold plated vias & test points
  const rng = mulberry32(4242);
  for (let i = 0; i < 150; i++) {
    const vx = 48 + rng() * (W - 96);
    const vy = 48 + rng() * (H - 96);
    dctx.fillStyle = '#d4a63a';
    dctx.beginPath();
    dctx.arc(vx, vy, 3.2, 0, Math.PI * 2);
    dctx.fill();

    dctx.fillStyle = '#08261c';
    dctx.beginPath();
    dctx.arc(vx, vy, 1.4, 0, Math.PI * 2);
    dctx.fill();

    rctx.fillStyle = '#242424'; // metallic low roughness on gold pads
    rctx.beginPath();
    rctx.arc(vx, vy, 3.5, 0, Math.PI * 2);
    rctx.fill();
  }

  // SMD capacitor/resistor arrays (tiny beige/black chips with silver endcaps)
  for (let i = 0; i < 95; i++) {
    const sx = 58 + rng() * (W - 116);
    const sy = 58 + rng() * (H - 116);
    const horiz = rng() > 0.5;
    const cw = horiz ? 12 : 6;
    const ch = horiz ? 6 : 12;
    dctx.fillStyle = '#cbd5e1';
    dctx.fillRect(sx, sy, cw, ch);
    dctx.fillStyle = rng() > 0.4 ? '#8c6738' : '#181c24';
    if (horiz) dctx.fillRect(sx + 3, sy, cw - 6, ch);
    else dctx.fillRect(sx, sy + 3, cw, ch - 6);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(sx, sy, cw, ch);
  }

  // Gold-plated mounting hole rings matching the 10 motherboard screw positions
  const screwCoordsNorm: [number, number][] = [
    [0.064, 0.09],
    [0.314, 0.065],
    [0.671, 0.065],
    [0.935, 0.12],
    [0.057, 0.5],
    [0.8, 0.54],
    [0.085, 0.91],
    [0.371, 0.92],
    [0.635, 0.92],
    [0.9, 0.91],
  ];
  for (const [nx, ny] of screwCoordsNorm) {
    const x = nx * W;
    const y = ny * H;
    dctx.fillStyle = '#dfb243';
    dctx.beginPath();
    dctx.arc(x, y, 16, 0, Math.PI * 2);
    dctx.fill();

    dctx.fillStyle = '#071b14';
    dctx.beginPath();
    dctx.arc(x, y, 8, 0, Math.PI * 2);
    dctx.fill();

    rctx.fillStyle = '#1e1e1e';
    rctx.beginPath();
    rctx.arc(x, y, 16, 0, Math.PI * 2);
    rctx.fill();
  }

  // Crisp white silkscreen boxes, borders & Nintendo markings
  dctx.strokeStyle = 'rgba(235, 245, 240, 0.72)';
  dctx.lineWidth = 2;
  dctx.strokeRect(24, 24, W - 48, H - 48);
  dctx.strokeRect(435, 36, 210, 175); // Game card footprint
  dctx.strokeRect(220, 265, 160, 145); // SoC silkscreen box
  dctx.strokeRect(64, 330, 128, 138); // SD cage silkscreen

  dctx.fillStyle = 'rgba(238, 248, 244, 0.86)';
  dctx.font = '700 20px ui-monospace, Menlo, monospace';
  dctx.fillText('Nintendo  C/SPR-CPU-01', 64, 62);
  dctx.font = '600 13px ui-monospace, Menlo, monospace';
  dctx.fillText('U1 CPU-LGR', 232, 286);
  dctx.fillText('SLOT-1', 450, 58);
  dctx.fillText('CN-SD', 78, 352);
  dctx.fillText('P10 ZIF-W', 345, 212);
  dctx.fillText('P11 ZIF-B', 330, 395);
  dctx.fillText('TP14  TP15  TP16', 710, 520);

  return {
    diffuse: finalizeTexture(dc, { colorSpace: THREE.SRGBColorSpace }),
    bump: finalizeTexture(bc, { colorSpace: THREE.NoColorSpace }),
    roughness: finalizeTexture(rc, { colorSpace: THREE.NoColorSpace }),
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

  // Subtle dark display active area border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 340);

  // Very subtle diagonal anti-glare sheen
  const sheen = ctx.createLinearGradient(0, 0, 512, 384);
  sheen.addColorStop(0, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(0.58, 'rgba(147,197,253,0.04)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(24, 24, 464, 336);

  return finalizeTexture(canvas, { colorSpace: THREE.SRGBColorSpace });
}

function createDigitizerTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 384);
  // Translucent clear glass center
  ctx.fillStyle = 'rgba(205, 232, 255, 0.16)';
  ctx.fillRect(0, 0, 512, 384);

  // Thin dark perimeter adhesive gasket border
  ctx.strokeStyle = 'rgba(25, 34, 48, 0.85)';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 490, 362);

  // Thin inner copper-silver electrode trace ring
  ctx.strokeStyle = 'rgba(196, 152, 92, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(25, 25, 462, 334);

  // Subtle resistive touch micro-dot matrix
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let y = 44; y < 344; y += 22) {
    for (let x = 44; x < 470; x += 22) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  return finalizeTexture(canvas, { colorSpace: THREE.SRGBColorSpace });
}

function createKaptonMaps(): { diffuse: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [dc, dctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);

  // Translucent amber/copper polyimide
  const grad = dctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c97816');
  grad.addColorStop(0.5, '#d98a1f');
  grad.addColorStop(1, '#a95c0c');
  dctx.fillStyle = grad;
  dctx.fillRect(0, 0, 256, 256);

  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, 256, 256);

  // Fine parallel copper flex traces
  for (let x = 14; x < 246; x += 12) {
    dctx.fillStyle = 'rgba(245, 196, 98, 0.42)';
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

  // Subtle concentric thumb-grip grooves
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
    digitizerDiffuse: createDigitizerTexture(),
    kaptonDiffuse: kapton.diffuse,
    kaptonBump: kapton.bump,
    rubberDiscDiffuse: rubber.diffuse,
    rubberDiscBump: rubber.bump,
    metalBrushedBump: createBrushedMetalBump(),
  };
  return cachedPack;
}
