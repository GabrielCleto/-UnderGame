// =====================================================================
//  MUNDO & MAPA
// =====================================================================
const TS = 48;
const COLS = 50, ROWS = 38;
const WORLD = { w: COLS * TS, h: ROWS * TS };
const ground = document.createElement('canvas');
let trees = [], solidTrees = [], rocks = [], ponds = [], props = [];
let dirtPatches = [];
let worldSeed = 4201;
const _expGridBuf = [];
let groundDecor = [];
const BIOME_DECOR_SPEC = [
  // 0: Floresta Ancestral
  [
    { key: 'decor_flower_white', w: 28, h: 28, weight: 3 },
    { key: 'decor_flower_yellow', w: 28, h: 28, weight: 3 },
    { key: 'decor_flower_purple', w: 28, h: 28, weight: 2 },
    { key: 'decor_pebbles', w: 28, h: 28, weight: 2 },
    { key: 'decor_rock_grass', w: 32, h: 32, weight: 2 },
    { key: 'decor_bush', w: 34, h: 34, weight: 2 },
    { key: 'decor_stump_green', w: 32, h: 32, weight: 1 },
    { key: 'decor_fern', w: 46, h: 42, weight: 3 },
    { key: 'decor_signpost', w: 30, h: 30, weight: 1 },
  ],
  // 1: Cidadela de Magma
  [
    { key: 'decor_rock_dark', w: 32, h: 32, weight: 3 },
    { key: 'decor_pebbles_dark', w: 28, h: 28, weight: 3 },
    { key: 'decor_stump_burned', w: 32, h: 32, weight: 2 },
    { key: 'decor_banner_red', w: 32, h: 32, weight: 1 },
    { key: 'decor_torch', w: 30, h: 30, weight: 1 },
    { key: 'decor_crate', w: 28, h: 28, weight: 1 },
  ],
  // 2: Abismo do Vazio
  [
    { key: 'decor_rock_dark', w: 32, h: 32, weight: 2 },
    { key: 'decor_pebbles_dark', w: 28, h: 28, weight: 2 },
    { key: 'decor_flower_purple', w: 28, h: 28, weight: 2 },
    { key: 'decor_pillar_dark', w: 32, h: 32, weight: 2 },
    { key: 'decor_banner_blue', w: 32, h: 32, weight: 1 },
    { key: 'decor_stained_glass', w: 26, h: 44, weight: 1 },
  ],
  // 3: Crepúsculo Sombrio
  [
    { key: 'decor_grave_cross', w: 32, h: 32, weight: 2 },
    { key: 'decor_grave_round', w: 30, h: 30, weight: 2 },
    { key: 'decor_grave_double', w: 32, h: 32, weight: 1 },
    { key: 'decor_flower_purple', w: 26, h: 26, weight: 2 },
    { key: 'decor_rock_dark', w: 30, h: 30, weight: 2 },
    { key: 'decor_banner_blue', w: 32, h: 32, weight: 1 },
    { key: 'decor_fern', w: 40, h: 36, weight: 1 },
    { key: 'decor_stained_glass', w: 26, h: 44, weight: 1 },
  ],
];

function blocked(x, y, r) {
  if (x < 60 || y < 80 || x > WORLD.w - 60 || y > WORLD.h - 40) return true;
  for (let i = 0; i < solidTrees.length; i++) {
    const t = solidTrees[i];
    if (Math.hypot(x - t.x, y - t.y) < r + t.r + 10) return true;
  }
  for (let i = 0; i < rocks.length; i++) {
    const t = rocks[i];
    if (Math.hypot(x - t.x, y - t.y) < r + t.r + 6) return true;
  }
  for (let i = 0; i < props.length; i++) {
    const t = props[i];
    if (t.noCollide || t.dead) continue;
    if (Math.hypot(x - t.x, y - t.y) < r + t.r + 6) return true;
  }
  for (let i = 0; i < ponds.length; i++) {
    const p = ponds[i];
    if (x > p.x - r && x < p.x + p.w + r && y > p.y - r && y < p.y + p.h + r) return true;
  }
  return false;
}

function bulletBlocked(x, y, r = 4) {
  if (x < 24 || y < 32 || x > WORLD.w - 24 || y > WORLD.h - 12) return true;
  for (let i = 0; i < rocks.length; i++) {
    const o = rocks[i];
    if (Math.hypot(x - o.x, y - o.y) < r + o.r) return true;
  }
  for (let i = 0; i < props.length; i++) {
    const o = props[i];
    if (o.solid && !o.dead && Math.hypot(x - o.x, y - o.y) < r + o.r) return true;
  }
  return false;
}

function safeSpawnNear(cx, cy, minR, maxR, r = 20) {
  const lo = Math.min(minR, maxR);
  const hi = Math.max(minR, maxR);
  for (let i = 0; i < 28; i++) {
    const a = rand(0, Math.PI * 2);
    const d = rand(lo, hi);
    const x = clamp(cx + Math.cos(a) * d, 70, WORLD.w - 70);
    const y = clamp(cy + Math.sin(a) * d, 110, WORLD.h - 50);
    if (!blocked(x, y, r)) return { x, y };
  }
  const centerX = WORLD.w / 2, centerY = WORLD.h / 2;
  for (let step = 1; step <= 10; step++) {
    const t = step / 10;
    const x = clamp(cx + (centerX - cx) * t, 70, WORLD.w - 70);
    const y = clamp(cy + (centerY - cy) * t, 110, WORLD.h - 50);
    if (!blocked(x, y, r) && (!player || Math.hypot(x - player.x, y - player.y) > 90)) return { x, y };
  }
  for (let i = 0; i < 40; i++) {
    const x = rand(80, WORLD.w - 80);
    const y = rand(120, WORLD.h - 60);
    if (!blocked(x, y, r) && (!player || Math.hypot(x - player.x, y - player.y) > 120)) return { x, y };
  }
  return { x: centerX, y: centerY };
}

function getTreeSpriteKey(t, biomeIdx = 0) {
  const b = ((biomeIdx | 0) % 4 + 4) % 4;
  const sp = (t && typeof t.speciesIdx === 'number') ? t.speciesIdx : ((t && t.v) || 0);
  if (b === 1 || b === 2) return 'tree_dead';
  if (b === 3) return ['tree_autumn', 'tree_pine', 'tree_dead'][Math.abs(sp) % 3];
  return ['tree_oak', 'tree_pine', 'tree_tall_pine'][Math.abs(sp) % 3];
}

function paintBiomeGround(biomeIdx = 0) {
  const b = ((biomeIdx | 0) % 4 + 4) % 4;
  ground.width = WORLD.w; ground.height = WORLD.h;
  const g = ground.getContext('2d');
  g.imageSmoothingEnabled = false;

  const rng = typeof mulberry32 === 'function' ? mulberry32((worldSeed | 0) + b * 131) : Math.random;
  const rInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
  const rFloat = (min, max) => min + rng() * (max - min);
  const rPick = (arr) => arr[Math.floor(rng() * arr.length)];
  const hasImg = (im) => Boolean(im && im.complete && im.naturalWidth > 0);
  const tile = (img, tx, ty, dx, dy) => {
    if (hasImg(img)) g.drawImage(img, tx * 32, ty * 32, 32, 32, dx, dy, TS, TS);
  };
  const drawTileImg = (img, dx, dy, w = TS, h = TS) => {
    if (hasImg(img)) g.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, dx, dy, w, h);
  };
  const block = (img, bx, by, bw, bh, interiorVariants, altTiles) => {
    for (let j = 0; j < bh; j++) {
      for (let i = 0; i < bw; i++) {
        const dx = (bx + i) * TS;
        const dy = (by + j) * TS;
        const tx = i === 0 ? 0 : i === bw - 1 ? 2 : 1;
        const ty = j === 0 ? 2 : j === bh - 1 ? 4 : 3;
        if (tx === 1 && ty === 3 && altTiles && altTiles.length && rng() < 0.35) {
          drawTileImg(rPick(altTiles), dx, dy);
        } else if (tx === 1 && ty === 3 && interiorVariants && rng() < 0.35) {
          tile(img, rInt(0, 2), 5, dx, dy);
        } else {
          tile(img, tx, ty, dx, dy);
        }
      }
    }
  };

  const cx = COLS / 2, cy = ROWS / 2;
  const centerX = cx * TS, centerY = cy * TS;
  const baseColors = ['#225526', '#241717', '#161224', '#1d292d'];
  g.fillStyle = baseColors[b];
  g.fillRect(0, 0, WORLD.w, WORLD.h);

  // 1. Piso base por bioma
  if (b === 0) {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const r = rng(), dx = x * TS, dy = y * TS;
        if (r < 0.44) tile(IMG.grass, 1, 3, dx, dy);
        else if (r < 0.68) tile(IMG.grassalt, 1, 3, dx, dy);
        else if (r < 0.80) drawTileImg(IMG.tile_grass_1, dx, dy);
        else if (r < 0.90) drawTileImg(IMG.tile_grass_2, dx, dy);
        else tile(IMG.grass, rInt(0, 2), 5, dx, dy);
      }
    }
  } else if (b === 1) {
    const darkTiles = [IMG.tile_dungeon_dark_1, IMG.tile_dungeon_dark_2].filter(hasImg);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const dx = x * TS, dy = y * TS;
        if (darkTiles.length) drawTileImg(rPick(darkTiles), dx, dy);
        else {
          g.fillStyle = (x + y) % 2 === 0 ? '#271919' : '#211515';
          g.fillRect(dx, dy, TS, TS);
        }
      }
    }
    g.fillStyle = 'rgba(38, 14, 12, 0.38)';
    g.fillRect(0, 0, WORLD.w, WORLD.h);
    // Fissuras sutis de brasa sem saturação excessiva
    g.save();
    for (let i = 0; i < 65; i++) {
      const fx = rFloat(40, WORLD.w - 40), fy = rFloat(40, WORLD.h - 40);
      const ang = rFloat(0, Math.PI * 2), len = rFloat(14, 34);
      const mx = fx + Math.cos(ang) * len * 0.5 + rFloat(-5, 5);
      const my = fy + Math.sin(ang) * len * 0.5 + rFloat(-5, 5);
      const ex = fx + Math.cos(ang) * len;
      const ey = fy + Math.sin(ang) * len;
      g.strokeStyle = '#7c230f';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(mx, my); g.lineTo(ex, ey); g.stroke();
      g.strokeStyle = 'rgba(255, 95, 20, 0.28)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(mx, my); g.lineTo(ex, ey); g.stroke();
    }
    g.restore();
  } else if (b === 2) {
    const darkTiles = [IMG.tile_dungeon_dark_1, IMG.tile_dungeon_dark_2].filter(hasImg);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const dx = x * TS, dy = y * TS;
        if (darkTiles.length) drawTileImg(rPick(darkTiles), dx, dy);
        else {
          g.fillStyle = (x + y) % 2 === 0 ? '#181329' : '#141022';
          g.fillRect(dx, dy, TS, TS);
        }
      }
    }
    g.fillStyle = 'rgba(20, 12, 46, 0.50)';
    g.fillRect(0, 0, WORLD.w, WORLD.h);
  } else {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const r = rng(), dx = x * TS, dy = y * TS;
        if (r < 0.42) tile(IMG.grass, 1, 3, dx, dy);
        else if (r < 0.68) tile(IMG.grassalt, 1, 3, dx, dy);
        else if (r < 0.84) drawTileImg(IMG.tile_grass_1, dx, dy);
        else drawTileImg(IMG.tile_grass_2, dx, dy);
      }
    }
    g.fillStyle = 'rgba(18, 30, 38, 0.48)';
    g.fillRect(0, 0, WORLD.w, WORLD.h);
  }

  // 2. Manchas de terra / cinza por bioma
  const dirtAlts = [IMG.tile_dirt_1, IMG.tile_dirt_2].filter(hasImg);
  for (let i = 0; i < dirtPatches.length; i++) {
    const dp = dirtPatches[i];
    if (b === 0) {
      if (hasImg(IMG.dirt)) block(IMG.dirt, dp.bx, dp.by, dp.bw, dp.bh, true, dirtAlts);
      else if (dirtAlts.length) {
        for (let py = 0; py < dp.bh; py++)
          for (let px = 0; px < dp.bw; px++)
            drawTileImg(rPick(dirtAlts), (dp.bx + px) * TS, (dp.by + py) * TS);
      }
    } else {
      for (let py = 0; py < dp.bh; py++) {
        for (let px = 0; px < dp.bw; px++) {
          const dx = (dp.bx + px) * TS, dy = (dp.by + py) * TS;
          if (dirtAlts.length) drawTileImg(rPick(dirtAlts), dx, dy);
          else {
            g.fillStyle = b === 1 ? '#291a19' : b === 2 ? '#1b142d' : '#242c33';
            g.fillRect(dx, dy, TS, TS);
          }
        }
      }
      g.fillStyle = b === 1 ? 'rgba(26, 12, 11, 0.62)' : b === 2 ? 'rgba(22, 14, 44, 0.65)' : 'rgba(18, 25, 32, 0.48)';
      g.fillRect(dp.bx * TS, dp.by * TS, dp.bw * TS, dp.bh * TS);
    }
  }

  // 3. Praça Central 7x5 + 4 estradas de lajotas (N/S/L/O) até ~420px
  const flagstones = [IMG.tile_flagstone_1, IMG.tile_flagstone_2, IMG.tile_flagstone_3].filter(hasImg);
  const drawFlagTile = (fx, fy) => {
    g.fillStyle = b === 1 ? 'rgba(28, 18, 18, 0.72)' : b === 2 ? 'rgba(22, 15, 40, 0.72)' : b === 3 ? 'rgba(30, 38, 46, 0.68)' : 'rgba(42, 38, 52, 0.58)';
    g.fillRect(fx - 2, fy - 2, TS + 4, TS + 4);
    if (flagstones.length) {
      drawTileImg(rPick(flagstones), fx, fy, TS, TS);
    } else {
      g.fillStyle = '#5c576b';
      g.fillRect(fx, fy, TS, TS);
    }
    if (b === 1) {
      g.fillStyle = 'rgba(36, 15, 13, 0.52)';
      g.fillRect(fx, fy, TS, TS);
    } else if (b === 2) {
      g.fillStyle = 'rgba(26, 14, 52, 0.50)';
      g.fillRect(fx, fy, TS, TS);
    } else if (b === 3) {
      g.fillStyle = 'rgba(130, 155, 180, 0.16)';
      g.fillRect(fx, fy, TS, TS);
    }
  };

  // Estradas L/O e N/S (até ~420px a partir do centro)
  for (let distPx = Math.round(3.5 * TS); distPx <= 420; distPx += TS) {
    drawFlagTile(centerX + distPx, centerY - TS);
    drawFlagTile(centerX + distPx, centerY);
    drawFlagTile(centerX - distPx - TS, centerY - TS);
    drawFlagTile(centerX - distPx - TS, centerY);
  }
  for (let distPx = Math.round(2.5 * TS); distPx <= 420; distPx += TS) {
    drawFlagTile(centerX - TS, centerY + distPx);
    drawFlagTile(centerX, centerY + distPx);
    drawFlagTile(centerX - TS, centerY - distPx - TS);
    drawFlagTile(centerX, centerY - distPx - TS);
  }

  // Praça Central 7x5 com borda de pedra
  const plazaX = centerX - 3.5 * TS;
  const plazaY = centerY - 2.5 * TS;
  const plazaW = 7 * TS;
  const plazaH = 5 * TS;
  g.fillStyle = b === 1 ? '#2e1d1b' : b === 2 ? '#23193b' : b === 3 ? '#3b4754' : '#4a4559';
  g.fillRect(plazaX - 6, plazaY - 6, plazaW + 12, plazaH + 12);
  g.strokeStyle = b === 1 ? '#703824' : b === 2 ? '#613ca8' : b === 3 ? '#7c91a6' : '#8b839e';
  g.lineWidth = 3;
  g.strokeRect(plazaX - 4, plazaY - 4, plazaW + 8, plazaH + 8);
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 7; i++) {
      drawFlagTile(plazaX + i * TS, plazaY + j * TS);
    }
  }

  // Anéis concêntricos e 8 runas da praça central
  const ringCol = b === 1 ? '#c46425' : b === 2 ? '#8a4fff' : b === 3 ? '#98aec4' : '#8b839e';
  const ringInnerCol = b === 1 ? 'rgba(217, 118, 42, 0.55)' : b === 2 ? 'rgba(138, 79, 255, 0.65)' : b === 3 ? 'rgba(165, 190, 215, 0.65)' : 'rgba(139, 131, 158, 0.72)';
  const runeOuterCol = b === 1 ? '#a8531e' : b === 2 ? '#6d35db' : b === 3 ? '#7b91a8' : '#9f96b8';
  const runeCoreCol = b === 1 ? '#ff9b38' : b === 2 ? '#d0b3ff' : b === 3 ? '#e2eefc' : '#e4dcff';
  g.save();
  g.fillStyle = b === 1 ? 'rgba(40, 18, 14, 0.36)' : b === 2 ? 'rgba(24, 12, 48, 0.42)' : b === 3 ? 'rgba(28, 38, 48, 0.36)' : 'rgba(45, 42, 58, 0.32)';
  g.beginPath(); g.arc(centerX, centerY, 138, 0, Math.PI * 2); g.fill();
  g.strokeStyle = ringCol;
  g.lineWidth = 4;
  g.beginPath(); g.arc(centerX, centerY, 136, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = ringInnerCol;
  g.lineWidth = 2;
  g.beginPath(); g.arc(centerX, centerY, 96, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(centerX, centerY, 52, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI * 2) / 8;
    const rx = centerX + Math.cos(a) * 116;
    const ry = centerY + Math.sin(a) * 116;
    g.fillStyle = runeOuterCol;
    g.fillRect(rx - 5, ry - 5, 10, 10);
    g.fillStyle = runeCoreCol;
    g.fillRect(rx - 2, ry - 2, 4, 4);
  }
  g.restore();

  // 4. Lagos / Poços de Lava / Lagos Abissais / Água Crepuscular
  for (let pi = 0; pi < ponds.length; pi++) {
    const pd = ponds[pi];
    if (b === 0) {
      if (hasImg(IMG.water) && pd.bx !== undefined) {
        block(IMG.water, pd.bx, pd.by, pd.bw, pd.bh, true);
      } else {
        g.fillStyle = '#2462a6';
        g.fillRect(pd.x, pd.y, pd.w, pd.h);
      }
      if (hasImg(IMG.tile_water_rock)) {
        const rockCnt = rInt(1, 3);
        for (let rk = 0; rk < rockCnt; rk++) {
          const rx = pd.x + rFloat(12, Math.max(16, pd.w - 40));
          const ry = pd.y + rFloat(10, Math.max(14, pd.h - 36));
          drawTileImg(IMG.tile_water_rock, rx, ry, 30, 30);
        }
      }
      // Píeres / decks de madeira em até 2 margens de lago
      if (pi < 2 && (hasImg(IMG.tile_bridge_h) || hasImg(IMG.tile_bridge_v))) {
        const horiz = pi % 2 === 0;
        if (horiz && hasImg(IMG.tile_bridge_h)) {
          const pyDeck = Math.round(pd.y + pd.h * 0.5 - 16);
          const startX = Math.round(pd.x - 14);
          for (let seg = 0; seg < 3; seg++) {
            drawTileImg(IMG.tile_bridge_h, startX + seg * 30, pyDeck, 32, 32);
          }
        } else if (hasImg(IMG.tile_bridge_v)) {
          const pxDeck = Math.round(pd.x + pd.w * 0.5 - 16);
          const startY = Math.round(pd.y - 14);
          for (let seg = 0; seg < 3; seg++) {
            drawTileImg(IMG.tile_bridge_v, pxDeck, startY + seg * 30, 32, 32);
          }
        }
      }
    } else if (b === 1) {
      // Poço de lava incandescente
      g.fillStyle = '#1b1110';
      g.fillRect(pd.x - 10, pd.y - 10, pd.w + 20, pd.h + 20);
      g.fillStyle = '#38201c';
      g.fillRect(pd.x - 5, pd.y - 5, pd.w + 10, pd.h + 10);
      g.fillStyle = '#8f1e0c';
      g.fillRect(pd.x, pd.y, pd.w, pd.h);
      g.fillStyle = '#d94a14';
      g.fillRect(pd.x + 8, pd.y + 8, Math.max(8, pd.w - 16), Math.max(8, pd.h - 16));
      g.save();
      g.strokeStyle = '#ff9b38';
      g.lineWidth = 2.5;
      for (let v = 0; v < 4; v++) {
        const vx = pd.x + rFloat(12, Math.max(16, pd.w - 16));
        const vy = pd.y + rFloat(12, Math.max(16, pd.h - 16));
        g.beginPath();
        g.moveTo(vx - 16, vy + rFloat(-6, 6));
        g.lineTo(vx, vy + rFloat(-8, 8));
        g.lineTo(vx + 18, vy + rFloat(-6, 6));
        g.stroke();
      }
      g.restore();
      if (hasImg(IMG.tile_water_rock)) {
        drawTileImg(IMG.tile_water_rock, pd.x + 6, pd.y + 4, 28, 28);
        g.fillStyle = 'rgba(28, 12, 10, 0.55)';
        g.fillRect(pd.x + 6, pd.y + 4, 28, 28);
      }
    } else if (b === 2) {
      // Lago abissal roxo
      g.fillStyle = '#100a1f';
      g.fillRect(pd.x - 10, pd.y - 10, pd.w + 20, pd.h + 20);
      g.fillStyle = '#1f0c3a';
      g.fillRect(pd.x, pd.y, pd.w, pd.h);
      g.fillStyle = '#4b1a7a';
      g.fillRect(pd.x + 10, pd.y + 10, Math.max(8, pd.w - 20), Math.max(8, pd.h - 20));
      g.strokeStyle = 'rgba(138, 79, 255, 0.55)';
      g.lineWidth = 2;
      g.strokeRect(pd.x + 6, pd.y + 6, Math.max(8, pd.w - 12), Math.max(8, pd.h - 12));
    } else {
      // Água prateada sombria
      g.fillStyle = '#0d1824';
      g.fillRect(pd.x - 8, pd.y - 8, pd.w + 16, pd.h + 16);
      g.fillStyle = '#142538';
      g.fillRect(pd.x, pd.y, pd.w, pd.h);
      g.fillStyle = '#1e3650';
      g.fillRect(pd.x + 8, pd.y + 8, Math.max(8, pd.w - 16), Math.max(8, pd.h - 16));
      if (hasImg(IMG.tile_water_rock)) {
        drawTileImg(IMG.tile_water_rock, pd.x + 8, pd.y + 8, 26, 26);
      }
    }
  }

  // 5. Detalhes e pedrinhas apropriados ao bioma
  const inPondGround = (x, y, pad = 10) => ponds.some(pd => x > pd.x - pad && x < pd.x + pd.w + pad && y > pd.y - pad && y < pd.y + pd.h + pad);
  const inPlazaGround = (x, y) => Math.abs(x - centerX) < 185 && Math.abs(y - centerY) < 140;
  for (let i = 0; i < 200; i++) {
    const x = rFloat(40, WORLD.w - 40), y = rFloat(60, WORLD.h - 40);
    if (inPondGround(x, y, 12) || inPlazaGround(x, y)) continue;
    if ((b === 0 || b === 3) && rng() < 0.55 && hasImg(IMG.grass)) {
      g.drawImage(IMG.grass, 0, rng() < 0.5 ? 0 : 32, 32, 32, x, y, TS, TS);
      if (b === 3) {
        g.fillStyle = 'rgba(18, 30, 38, 0.45)';
        g.fillRect(x, y, TS, TS);
      }
    } else if (hasImg(IMG.rock)) {
      const p = rPick([[35, 0, 16, 9], [43, 11, 18, 15], [34, 13, 10, 6]]);
      g.drawImage(IMG.rock, p[0], p[1], p[2], p[3], x, y, p[2] * 1.5, p[3] * 1.5);
    }
  }

  if (b === 0) {
    const flowerCols = ['#ffd84a', '#ff6b9d', '#7ee8ff', '#ffffff'];
    for (let i = 0; i < 220; i++) {
      const fx = rFloat(40, WORLD.w - 40), fy = rFloat(60, WORLD.h - 40);
      if (Math.hypot(fx - centerX, fy - centerY) < 180) continue;
      if (inPondGround(fx, fy, 10)) continue;
      g.fillStyle = '#1f4d20';
      g.fillRect(fx - 2, fy + 1, 5, 3);
      g.fillStyle = rPick(flowerCols);
      g.fillRect(fx - 2, fy - 2, 4, 4);
      g.fillStyle = '#fff9d6';
      g.fillRect(fx - 1, fy - 1, 2, 2);
    }
  }
}

function buildWorld() {
  trees = []; solidTrees = []; rocks = []; ponds = []; props = [];
  dirtPatches = [];
  worldSeed = Math.floor(Math.random() * 1000000);
  const cx = COLS / 2, cy = ROWS / 2;
  const centerX = cx * TS, centerY = cy * TS;

  dirtPatches.push({ bx: cx - 4, by: cy - 3, bw: 8, bh: 6, isCenter: true });
  for (let n = 0; n < 9; n++) {
    const bw = randi(3, 6), bh = randi(3, 5);
    dirtPatches.push({ bx: randi(1, COLS - bw - 1), by: randi(1, ROWS - bh - 1), bw, bh, isCenter: false });
  }

  let tries = 0;
  while (ponds.length < 4 && tries++ < 100) {
    const bw = randi(4, 7), bh = randi(3, 5);
    const bx = randi(2, COLS - bw - 2), by = randi(2, ROWS - bh - 2);
    if (Math.abs(bx + bw / 2 - cx) < 9 && Math.abs(by + bh / 2 - cy) < 7) continue;
    const rect = { x: bx * TS + 18, y: by * TS + 22, w: bw * TS - 36, h: bh * TS - 40, bx, by, bw, bh };
    if (ponds.some(p => rect.x < p.x + p.w + 150 && rect.x + rect.w > p.x - 150 && rect.y < p.y + p.h + 150 && rect.y + rect.h > p.y - 150)) continue;
    ponds.push(rect);
  }

  const curBiome = typeof currentBiome === 'number' ? currentBiome : 0;
  paintBiomeGround(curBiome);

  tries = 0;
  while (trees.length < 55 && tries++ < 2000) {
    const t = { x: rand(70, WORLD.w - 70), y: rand(140, WORLD.h - 30), r: 20, v: randi(0, 3), speciesIdx: randi(0, 2) };
    if (Math.hypot(t.x - WORLD.w / 2, t.y - WORLD.h / 2) < 300) continue;
    if (trees.some(o => dist(o, t) < 120)) continue;
    if (blocked(t.x, t.y, 40)) continue;
    trees.push(t);
    solidTrees.push(t);
  }
  for (let x = -20; x < WORLD.w + 60; x += 70) {
    trees.push({ x: x + rand(-10, 10), y: 40 + rand(-8, 8), r: 0, v: randi(0, 3), speciesIdx: randi(0, 2), deco: true });
    trees.push({ x: x + rand(-10, 10), y: WORLD.h + 90, r: 0, v: randi(0, 3), speciesIdx: randi(0, 2), deco: true });
  }
  for (let y = 120; y < WORLD.h + 60; y += 70) {
    trees.push({ x: -10 + rand(-8, 8), y, r: 0, v: randi(0, 3), speciesIdx: randi(0, 2), deco: true });
    trees.push({ x: WORLD.w + 10 + rand(-8, 8), y, r: 0, v: randi(0, 3), speciesIdx: randi(0, 2), deco: true });
  }
  tries = 0;
  while (rocks.length < 22 && tries++ < 1000) {
    const r = { x: rand(60, WORLD.w - 60), y: rand(80, WORLD.h - 40), r: 18 };
    if (Math.hypot(r.x - WORLD.w / 2, r.y - WORLD.h / 2) < 200 || blocked(r.x, r.y, 30)) continue;
    rocks.push(r);
  }
  for (let i = 0; i < 6; i++) {
    const p = { x: rand(100, WORLD.w - 100), y: rand(120, WORLD.h - 60), r: 30, stack: true };
    if (!blocked(p.x, p.y, 50) && Math.hypot(p.x - WORLD.w / 2, p.y - WORLD.h / 2) > 250) rocks.push(p);
  }

  // Ruínas Ancestrais: 4 pilares emoldurando os cantos externos do pátio central + 8 pelo mapa
  const plazaCorners = [
    [centerX - 185, centerY - 135],
    [centerX + 185, centerY - 135],
    [centerX - 185, centerY + 135],
    [centerX + 185, centerY + 135],
  ];
  for (const [px, py] of plazaCorners) {
    if (!blocked(px, py, 24)) {
      props.push({ kind: 'pillar', x: px, y: py, r: 18, sprite: 'ruin_pillar', solid: true });
    }
  }
  tries = 0;
  while (props.filter(p => p.kind === 'pillar').length < 12 && tries++ < 600) {
    const px = rand(120, WORLD.w - 120), py = rand(140, WORLD.h - 100);
    if (blocked(px, py, 45) || Math.hypot(px - centerX, py - centerY) < 240) continue;
    props.push({ kind: 'pillar', x: px, y: py, r: 18, sprite: 'ruin_pillar', solid: true });
  }

  // Estátuas dos Campeões Caídos: 2 flanqueando o norte do pátio + 2 externas
  const statueSpots = [
    [(cx - 5) * TS, (cy - 4) * TS],
    [(cx + 5) * TS, (cy - 4) * TS],
    [(cx - 12) * TS, (cy + 8) * TS],
    [(cx + 12) * TS, (cy - 8) * TS],
  ];
  for (const [sx, sy] of statueSpots) {
    if (!blocked(sx, sy, 28)) {
      props.push({ kind: 'statue', x: sx, y: sy, r: 20, sprite: 'hero_statue', solid: true });
    }
  }

  // Geodos de Cristal Arcano Interativos: 2 perto da praça + 8 espalhados
  const nearGeodes = [
    [centerX - 235, centerY + 15],
    [centerX + 235, centerY - 15],
  ];
  for (const [gx, gy] of nearGeodes) {
    if (!blocked(gx, gy, 24)) {
      props.push({ kind: 'geode', x: gx, y: gy, r: 16, hp: 3, maxHp: 3, sprite: 'crystal_geode', hurt: 0 });
    }
  }
  tries = 0;
  while (props.filter(p => p.kind === 'geode').length < 10 && tries++ < 700) {
    const gx = rand(140, WORLD.w - 140), gy = rand(140, WORLD.h - 120);
    if (blocked(gx, gy, 45) || Math.hypot(gx - centerX, gy - centerY) < 250) continue;
    props.push({ kind: 'geode', x: gx, y: gy, r: 16, hp: 3, maxHp: 3, sprite: 'crystal_geode', hurt: 0 });
  }

  // Cogumelos Mágicos Bioluminescentes (noCollide: true para não travar movimento)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + 0.35;
    const mx = centerX + Math.cos(a) * 165;
    const my = centerY + Math.sin(a) * 130;
    if (!blocked(mx, my, 10)) {
      props.push({ kind: 'shroom', x: mx, y: my, r: 12, sprite: 'magic_mushroom', glow: Math.random(), noCollide: true });
    }
  }
  for (let i = 0; i < 22; i++) {
    const mx = rand(90, WORLD.w - 90), my = rand(100, WORLD.h - 80);
    if (!blocked(mx, my, 20)) {
      props.push({ kind: 'shroom', x: mx, y: my, r: 12, sprite: 'magic_mushroom', glow: Math.random(), noCollide: true });
    }
  }
  applyBiomeDecor(curBiome, true);
}

function applyBiomeDecor(biomeIdx = 0, skipGroundPaint = false) {
  groundDecor = [];
  const idx = ((biomeIdx | 0) % BIOME_DECOR_SPEC.length + BIOME_DECOR_SPEC.length) % BIOME_DECOR_SPEC.length;
  if (!skipGroundPaint && typeof paintBiomeGround === 'function') paintBiomeGround(idx);
  const specList = BIOME_DECOR_SPEC[idx] || BIOME_DECOR_SPEC[0];
  const rng = typeof mulberry32 === 'function' ? mulberry32(9107 + idx * 997) : Math.random;
  const centerX = WORLD.w / 2, centerY = WORLD.h / 2;
  const inPond = (x, y, pad = 0) => ponds.some(p => x > p.x - pad && x < p.x + p.w + pad && y > p.y - pad && y < p.y + p.h + pad);

  let totalWeight = 0;
  for (let i = 0; i < specList.length; i++) totalWeight += (specList[i].weight || 1);
  const pickDecor = () => {
    let r = rng() * totalWeight;
    for (let i = 0; i < specList.length; i++) {
      r -= (specList[i].weight || 1);
      if (r <= 0) return specList[i];
    }
    return specList[0];
  };

  let placed = 0, tries = 0;
  while (placed < 78 && tries++ < 420) {
    const x = 55 + rng() * (WORLD.w - 110);
    const y = 75 + rng() * (WORLD.h - 125);
    if (Math.hypot(x - centerX, y - centerY) <= 165) continue;
    if (inPond(x, y, 22)) continue;
    const d = pickDecor();
    groundDecor.push({ key: d.key, x, y, w: d.w, h: d.h, flip: rng() < 0.5 });
    placed++;
  }

  let boatsPlaced = 0;
  const sortedPonds = ponds.slice().sort((a, b) => (b.w * b.h) - (a.w * a.h));
  const boatPondSet = new Set(sortedPonds.slice(0, 2));
  for (let i = 0; i < ponds.length; i++) {
    const pd = ponds[i];
    if (idx === 0) {
      for (let r = 0; r < 4; r++) {
        const side = r % 4;
        let rx, ry;
        if (side === 0) { rx = pd.x + rng() * pd.w; ry = pd.y - 4 + (rng() - 0.5) * 10; }
        else if (side === 1) { rx = pd.x + rng() * pd.w; ry = pd.y + pd.h + 4 + (rng() - 0.5) * 10; }
        else if (side === 2) { rx = pd.x - 4 + (rng() - 0.5) * 10; ry = pd.y + rng() * pd.h; }
        else { rx = pd.x + pd.w + 4 + (rng() - 0.5) * 10; ry = pd.y + rng() * pd.h; }
        groundDecor.push({ key: rng() < 0.5 ? 'decor_reeds1' : 'decor_reeds2', x: rx, y: ry, w: 32, h: 32, flip: rng() < 0.5 });
      }
      for (let l = 0; l < 3; l++) {
        const padX = Math.min(pd.w * 0.25, 22), padY = Math.min(pd.h * 0.25, 20);
        const lx = pd.x + padX + rng() * Math.max(8, pd.w - padX * 2);
        const ly = pd.y + padY + rng() * Math.max(8, pd.h - padY * 2);
        groundDecor.push({ key: 'decor_lilypad', x: lx, y: ly, w: 28, h: 28, flip: rng() < 0.5 });
      }
      if (boatsPlaced < 2 && boatPondSet.has(pd) && pd.w >= 64 && pd.h >= 64) {
        const bx = pd.x + pd.w * (0.35 + rng() * 0.3);
        const by = pd.y + pd.h * (0.35 + rng() * 0.3);
        groundDecor.push({ key: 'decor_boat', x: bx, y: by, w: 31, h: 73, flip: rng() < 0.5 });
        boatsPlaced++;
      }
    } else {
      for (let r = 0; r < 4; r++) {
        const side = r % 4;
        let rx, ry;
        if (side === 0) { rx = pd.x + rng() * pd.w; ry = pd.y - 10 - rng() * 8; }
        else if (side === 1) { rx = pd.x + rng() * pd.w; ry = pd.y + pd.h + 10 + rng() * 8; }
        else if (side === 2) { rx = pd.x - 10 - rng() * 8; ry = pd.y + rng() * pd.h; }
        else { rx = pd.x + pd.w + 10 + rng() * 8; ry = pd.y + rng() * pd.h; }
        const isRock = rng() < 0.5;
        groundDecor.push({ key: isRock ? 'decor_rock_dark' : 'decor_pebbles_dark', x: rx, y: ry, w: isRock ? 32 : 28, h: isRock ? 32 : 28, flip: rng() < 0.5 });
      }
    }
  }

  if (typeof refreshPixiBiomeVisuals === 'function') refreshPixiBiomeVisuals();
  else if (typeof rebuildPixiBiomeDecor === 'function') rebuildPixiBiomeDecor();
}

function spawnFxAnim(kind, x, y, opts = {}) {
  if (typeof FX_ANIM_DEFS === 'undefined' || !FX_ANIM_DEFS[kind] || typeof fxAnims === 'undefined') return;
  if (fxAnims.length >= 24) fxAnims.shift();
  const def = FX_ANIM_DEFS[kind];
  const fps = opts.fps || def.fps || 18;
  const dur = def.frames / fps;
  fxAnims.push({
    kind,
    x,
    y,
    t: 0,
    dur,
    size: opts.size || 0,
    scale: opts.scale || def.scale || 1.6,
    rot: opts.rot || 0,
    alpha: opts.alpha !== undefined ? opts.alpha : 1,
    blend: opts.blend || def.blend || 'add',
  });
}

function applyEventMapMutation(eventName) {
  if (!Array.isArray(props)) return;
  props = props.filter(p => !p.eventProp);

  const refX = (typeof player !== 'undefined' && player) ? player.x : WORLD.w / 2;
  const refY = (typeof player !== 'undefined' && player) ? player.y : WORLD.h / 2;

  const makeSpec = (kind) => {
    if (kind === 'noir_lamp') return { kind: 'noir_lamp', r: 14, sprite: 'noir_lamp', solid: true, eventProp: true };
    if (kind === 'blood_obelisk') return { kind: 'blood_obelisk', r: 18, hp: 3, maxHp: 3, hurt: 0, sprite: 'blood_obelisk', eventProp: true };
    if (kind === 'void_rift') return { kind: 'void_rift', r: 22, sprite: 'void_rift', noCollide: true, phase: Math.random() * 6.28, eventProp: true };
    if (kind === 'ice_spire') return { kind: 'ice_spire', r: 17, hp: 2, maxHp: 2, hurt: 0, sprite: 'ice_spire', eventProp: true };
    if (kind === 'solar_monolith') return { kind: 'solar_monolith', r: 18, hp: 3, maxHp: 3, hurt: 0, sprite: 'solar_monolith', eventProp: true };
    if (kind === 'geode') return { kind: 'geode', r: 16, hp: 3, maxHp: 3, hurt: 0, sprite: 'crystal_geode', eventProp: true };
    return { kind: 'shroom', r: 12, sprite: 'magic_mushroom', glow: Math.random(), noCollide: true, eventProp: true };
  };

  let kinds = [];
  if (eventName === 'noir') kinds = ['noir_lamp'];
  else if (eventName === 'bloodmoon') kinds = ['blood_obelisk'];
  else if (eventName === 'void_eclipse') kinds = ['void_rift'];
  else if (eventName === 'glacial') kinds = ['ice_spire'];
  else if (eventName === 'solar' || eventName === 'magma_surge') kinds = ['solar_monolith'];
  else if (eventName === 'psychedelic') kinds = ['void_rift', 'geode', 'shroom'];
  else return;

  // 4 objetos próximos ao jogador para aparecerem imediatamente na tela!
  for (let i = 0; i < 4; i++) {
    const chosenKind = kinds[i % kinds.length];
    let placed = false;
    for (let t = 0; t < 30 && !placed; t++) {
      const ang = (i * Math.PI / 2) + (Math.PI / 4) + rand(-0.35, 0.35);
      const distR = rand(170, 310);
      const px = clamp(refX + Math.cos(ang) * distR, 90, WORLD.w - 90);
      const py = clamp(refY + Math.sin(ang) * distR * 0.78, 120, WORLD.h - 70);
      if (!blocked(px, py, 22)) {
        props.push({ ...makeSpec(chosenKind), x: px, y: py });
        placed = true;
      }
    }
  }
  // Mais 5 objetos espalhados pela arena
  let extra = 0, tries = 0;
  while (extra < 5 && tries++ < 200) {
    const chosenKind = kinds[extra % kinds.length];
    const px = rand(110, WORLD.w - 110), py = rand(130, WORLD.h - 80);
    if (Math.hypot(px - refX, py - refY) < 280 || blocked(px, py, 32)) continue;
    props.push({ ...makeSpec(chosenKind), x: px, y: py });
    extra++;
  }
}

function refillBarrels(n) {
  let tries = 0, made = 0;
  const cur = props.filter(p => p.kind === 'barrel' || p.kind === 'tnt' || p.kind === 'lucky').length;
  while (cur + made < n && tries++ < 300) {
    const roll = Math.random();
    const kind = roll < 0.16 ? 'lucky' : roll < 0.44 ? 'tnt' : 'barrel';
    const p = { kind, x: rand(80, WORLD.w - 80), y: rand(120, WORLD.h - 60), r: 15, hp: kind === 'barrel' ? 2 : 1, hurt: 0 };
    if (blocked(p.x, p.y, 40)) continue;
    if (player && Math.hypot(p.x - player.x, p.y - player.y) < 220) continue;
    props.push(p); made++;
  }
}

const SHRINE_TYPES = [
  { id: 'frenzy', name: 'ALTAR DO FRENESI', sub: '+Velocidade e Cadência Máxima por 10s!', col: '#ff6438', icon: 'i_S_Fire01', sprite: 'altar_frenzy' },
  { id: 'shield', name: 'ALTAR CELESTIAL', sub: '+2 Escudos Orbitais Protetores!', col: '#4fe3ff', icon: 'i_S_Buff03', sprite: 'altar_shield' },
  { id: 'fortune', name: 'ALTAR DA FORTUNA', sub: 'Chuva de Moedas + Ímã Global!', col: '#ffd23f', icon: 'i_I_GoldCoin', sprite: 'altar_fortune' },
  { id: 'storm', name: 'ALTAR DO TROVÃO', sub: 'Tempestade de Raios + Fúria!', col: '#d26bff', icon: 'i_S_Light02', sprite: 'altar_storm' },
  { id: 'pact', name: 'ALTAR DO PACTO', sub: 'Sacrifique 1 Coração por +1 NÍVEL e +1 DANO!', col: '#ff2a55', icon: 'i_I_Ruby', sprite: 'altar_pact' },
  { id: 'cursed', name: 'BAÚ DESAFIADOR', sub: 'Derrote a Emboscada de Elites por Recompensa Épica!', col: '#ff9a2e', icon: 'i_I_Chest01', sprite: 'altar_cursed' },
];

function spawnShrine() {
  if (!shrines || shrines.length >= 2) return;
  for (let tries = 0; tries < 120; tries++) {
    const x = rand(180, WORLD.w - 180), y = rand(200, WORLD.h - 160);
    if (blocked(x, y, 65)) continue;
    if (player && Math.hypot(x - player.x, y - player.y) < 280) continue;
    if (shrines.some(s => Math.hypot(x - s.x, y - s.y) < 420)) continue;
    const st = pick(SHRINE_TYPES);
    shrines.push({ ...st, x, y, r: 58, prog: 0, t: 0 });
    texts.push({ x: player.x, y: player.y - 130, txt: '✦ ' + st.name + ' SURGIU!', life: 2.0, color: st.col, size: 11 });
    return;
  }
}

function triggerExplosion(x, y, radius, dmg, fromPlayer = true) {
  SFX.explode();
  shake = Math.max(shake, 7);
  if (typeof addTrauma === 'function') addTrauma(0.42);
  if (typeof GPU_FX !== 'undefined') {
    GPU_FX.shockwave(x, y, radius * 2.1, 0.048, 0.42);
    GPU_FX.chroma(0.009);
    GPU_FX.zoomPunch(0.025);
  }
  fxRings.push({ kind: 'explosion', x, y, r: 12, maxR: radius, life: 0.34, max: 0.34, col: '#ff7b24' });
  if (typeof spawnFxAnim === 'function') spawnFxAnim('explosion_r', x, y, { size: Math.max(96, radius * 1.4) });
  burst(x, y - 10, '#ff6a1a', 26, 340);
  burst(x, y - 10, '#ffe159', 16, 250);
  burst(x, y - 10, '#ffffff', 8, 160);
  const nearE = typeof enemyGrid !== 'undefined' ? enemyGrid.query(x, y, radius + 36, _expGridBuf) : enemies;
  for (let i = 0; i < nearE.length; i++) {
    const e = nearE[i];
    if (!e.dead && Math.hypot(e.x - x, e.y - y) < radius + e.r) {
      damageEnemy(e, dmg, x, y, 520, { color: '#ff7b24', noFreeze: true, silent: true, source: fromPlayer ? 'explosion' : 'hazard' });
    }
  }
  for (let i = 0; i < props.length; i++) {
    const b = props[i];
    if (!b.dead && !b.solid && (b.kind === 'barrel' || b.kind === 'tnt' || b.kind === 'lucky' || b.kind === 'crystal' || b.kind === 'geode') && b.chainDelay === undefined && Math.hypot(b.x - x, b.y - y) < radius * 0.85) {
      b.chainDelay = 0.12;
    }
  }
  if (!fromPlayer && player && Math.hypot(player.x - x, ((player.y - 20) - y) / 0.65) < radius * 0.85) {
    hurtPlayer(1, x, y, 'Explosão / Meteoro');
  }
}

function collideStatic(e, r) {
  for (let i = 0; i < solidTrees.length; i++) {
    const o = solidTrees[i];
    const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = r + o.r;
    if (d < m && d > 0) { e.x = o.x + dx / d * m; e.y = o.y + dy / d * m; }
  }
  for (let i = 0; i < rocks.length; i++) {
    const o = rocks[i];
    const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = r + o.r;
    if (d < m && d > 0) { e.x = o.x + dx / d * m; e.y = o.y + dy / d * m; }
  }
  for (let i = 0; i < props.length; i++) {
    const o = props[i];
    if (o.noCollide || o.dead) continue;
    const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = r + o.r;
    if (d < m && d > 0) { e.x = o.x + dx / d * m; e.y = o.y + dy / d * m; }
  }
  for (const p of ponds) {
    if (e.x > p.x - r && e.x < p.x + p.w + r && e.y > p.y - r && e.y < p.y + p.h + r) {
      const l = e.x - (p.x - r), rr = p.x + p.w + r - e.x, t = e.y - (p.y - r), b = p.y + p.h + r - e.y;
      const m = Math.min(l, rr, t, b);
      if (m === l) e.x = p.x - r; else if (m === rr) e.x = p.x + p.w + r; else if (m === t) e.y = p.y - r; else e.y = p.y + p.h + r;
    }
  }
  e.x = clamp(e.x, 40 + r, WORLD.w - 40 - r);
  e.y = clamp(e.y, 90 + r, WORLD.h - 20 - r);
}

