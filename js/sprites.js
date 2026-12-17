// High-Density 2x Stardew Valley-Inspired Pixel-Art Sprite Generator for Soyokaze Island
// Logical tile = 16px, Sprite resolution = 32x32 (PIXEL_RATIO = 2) for crisp Retina pixel art!
window.Sprites = (function () {
  const PIXEL_RATIO = 2;
  const S = 32;

  function makeCanvas(w = S, h = S) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function px(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // 手描きドット絵マトリクス描画ヘルパー（精密な輪郭・可愛いプロポーション用）
  function drawGrid(ctx, rows, pal, ox = 0, oy = 0, scale = 1) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
        }
      }
    }
  }

  // Deterministic pseudo-random for organic pixel art texture
  function hash2(x, y, seed = 0) {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }

  // Crisp non-antialiased pixel ellipse
  function pixelEllipse(ctx, cx, cy, rx, ry, col) {
    ctx.fillStyle = col;
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      const dy = (y - cy) / ry;
      const dy2 = dy * dy;
      if (dy2 > 1) continue;
      const span = Math.floor(rx * Math.sqrt(1 - dy2));
      const lx = Math.round(cx - span);
      const w = Math.max(1, Math.round(cx + span) - lx + 1);
      ctx.fillRect(lx, y, w, 1);
    }
  }

  // Organic multi-blob shape with automatic 1px Sel-out colored outline!
  function drawBlobCluster(ctx, blobs, outlineCol, fillCol) {
    if (outlineCol) {
      blobs.forEach(([cx, cy, rx, ry]) => pixelEllipse(ctx, cx, cy, rx + 1, ry + 1, outlineCol));
    }
    if (fillCol) {
      blobs.forEach(([cx, cy, rx, ry]) => pixelEllipse(ctx, cx, cy, rx, ry, fillCol));
    }
  }

  // Dithered pixel texture inside a rectangle
  function ditherRect(ctx, x, y, w, h, col, step = 2, offset = 0) {
    ctx.fillStyle = col;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        if ((xx + yy + offset) % step === 0) {
          ctx.fillRect(x + xx, y + yy, 1, 1);
        }
      }
    }
  }

  // Rustic wooden clapboard / vertical plank wall with grain & nails
  function woodWall(ctx, x, y, w, h, cols, vertical = false, plankSize = 6) {
    px(ctx, x, y, w, h, cols.base);
    if (vertical) {
      for (let xx = x; xx < x + w; xx += plankSize) {
        px(ctx, xx, y, 1, h, cols.seam);
        if (xx + 1 < x + w) px(ctx, xx + 1, y, 1, h, cols.hi);
        // Subtle wood grain streaks
        for (let yy = y + 2; yy < y + h - 2; yy += 5) {
          const r = hash2(xx, yy, 7);
          if (r > 0.45 && xx + 3 < x + w) px(ctx, xx + 2 + (r > 0.7 ? 1 : 0), yy, 1, 3, cols.grain);
        }
      }
    } else {
      for (let yy = y; yy < y + h; yy += plankSize) {
        px(ctx, x, yy + plankSize - 1, w, 1, cols.seam);
        px(ctx, x, yy, w, 1, cols.hi);
        for (let xx = x + 3; xx < x + w - 4; xx += 7) {
          if (hash2(xx, yy, 11) > 0.5) px(ctx, xx, yy + 2, 3, 1, cols.grain);
        }
      }
    }
  }

  // Layered Stardew-style scalloped shingle roof row
  function drawShingleRow(ctx, x, y, w, h, cols, rowIdx = 0) {
    px(ctx, x, y, w, h, cols.base);
    px(ctx, x, y, w, 1, cols.hi);
    px(ctx, x, y + h - 1, w, 1, cols.shadow);
    const shift = (rowIdx % 2) * 3;
    for (let sx = x + shift; sx < x + w - 1; sx += 6) {
      px(ctx, sx, y + 1, 1, h - 1, cols.seam);
      if (sx + 2 < x + w) px(ctx, sx + 1, y + 1, 3, 1, cols.spark || cols.hi);
      if (sx + 4 < x + w) px(ctx, sx + 2, y + h - 2, 2, 1, cols.dark || cols.shadow);
    }
  }

  // Cobblestone / brick masonry fill
  function stoneMasonry(ctx, x, y, w, h, cols, rowH = 5) {
    px(ctx, x, y, w, h, cols.mortar);
    let row = 0;
    for (let yy = y; yy < y + h; yy += rowH) {
      const sh = Math.min(rowH - 1, y + h - yy);
      if (sh <= 0) break;
      const offset = (row % 2) * 4;
      for (let xx = x - offset; xx < x + w; xx += 8) {
        const bx = Math.max(x, xx + 1);
        const bw = Math.min(x + w, xx + 8) - bx;
        if (bw <= 1) continue;
        const r = hash2(xx, yy, 31);
        const tone = r > 0.66 ? cols.hi : r > 0.33 ? cols.mid : cols.dark;
        px(ctx, bx, yy, bw, sh, tone);
        px(ctx, bx, yy, bw, 1, cols.edgeHi);
        if (sh > 2) px(ctx, bx, yy + sh - 1, bw, 1, cols.edgeSh);
      }
      row++;
    }
  }

  // Rich Hue-Shifted Stardew Seasonal Palettes (0=Spring, 1=Summer, 2=Autumn, 3=Winter)
  const SEASON_PALETTES = [
    {
      // Spring: sunlit golden-lime meadows & soft blossom greens
      base: '#7bb544', base2: '#73ad3e', mid: '#649c36', dark: '#4f822b', deep: '#3c6622', hi: '#96cc57', spark: '#b2df6d',
      flower1: '#fff2f5', flower1Sh: '#f7b8cb', flower2: '#ffe478', flower2Sh: '#e5a935', flowerCenter: '#d97236',
      treeOut: '#1c3b1e', treeDeep: '#244d26', treeDark: '#336b2e', treeMid: '#4c9138', treeLight: '#6eb846', treeHi: '#9ad65c', treeSpark: '#bee87a',
      trunkOut: '#331c10', trunkDeep: '#4d2b18', trunkDark: '#693c21', trunkMid: '#8a5430', trunkHi: '#ad6e42',
      shore: '#d4a66a', shoreMid: '#bd8d52', shoreDark: '#8f6336',
      waterDeep: '#246696', waterMid: '#3184b8', waterLight: '#49a1d4', waterHi: '#85d0f2', waterFoam: '#e4f7ff'
    },
    {
      // Summer: lush deep emerald meadows & warm sunlit ocean
      base: '#60a640', base2: '#579c39', mid: '#498b32', dark: '#397327', deep: '#2b591e', hi: '#7ec252', spark: '#9fd968',
      flower1: '#ff8a6b', flower1Sh: '#d4553d', flower2: '#ffe159', flower2Sh: '#d9a426', flowerCenter: '#9c2d1f',
      treeOut: '#14331c', treeDeep: '#1d4724', treeDark: '#29632e', treeMid: '#3b8538', treeLight: '#5aad48', treeHi: '#84cf5d', treeSpark: '#aee87b',
      trunkOut: '#301a0e', trunkDeep: '#4a2916', trunkDark: '#663a20', trunkMid: '#85502d', trunkHi: '#a6683e',
      shore: '#d9ad6e', shoreMid: '#bf9154', shoreDark: '#916638',
      waterDeep: '#1b6499', waterMid: '#2684bf', waterLight: '#3fa3db', waterHi: '#7ad4f5', waterFoam: '#e6faff'
    },
    {
      // Autumn: iconic Stardew warm amber ochre & fiery red-gold maples
      base: '#c9933c', base2: '#bf8935', mid: '#ae792c', dark: '#916122', deep: '#734a19', hi: '#dfa94e', spark: '#f2c56b',
      flower1: '#e85d35', flower1Sh: '#a8331a', flower2: '#f7c948', flower2Sh: '#c98e20', flowerCenter: '#6b2714',
      treeOut: '#421810', treeDeep: '#632215', treeDark: '#8f341b', treeMid: '#c45221', treeLight: '#e37e29', treeHi: '#f5ab3d', treeSpark: '#ffd166',
      trunkOut: '#2e180e', trunkDeep: '#472716', trunkDark: '#613820', trunkMid: '#7d4b2c', trunkHi: '#9e623c',
      shore: '#c49458', shoreMid: '#a87b45', shoreDark: '#7d562d',
      waterDeep: '#265c7d', waterMid: '#34769c', waterLight: '#4c91b8', waterHi: '#84bdd9', waterFoam: '#dff0f7'
    },
    {
      // Winter: crisp cerulean snowfields & frosted evergreen pines
      base: '#dcecf5', base2: '#d2e4f0', mid: '#bfd6e6', dark: '#a3bfd4', deep: '#82a3bd', hi: '#eef7fc', spark: '#ffffff',
      flower1: '#9ed2fa', flower1Sh: '#6ba5d6', flower2: '#e6f4ff', flower2Sh: '#b3d4eb', flowerCenter: '#4b82b0',
      treeOut: '#213342', treeDeep: '#2e475c', treeDark: '#41637a', treeMid: '#5b829c', treeLight: '#9bc0d6', treeHi: '#d4e8f5', treeSpark: '#f7fcff',
      trunkOut: '#291b14', trunkDeep: '#402c22', trunkDark: '#593e30', trunkMid: '#735240', trunkHi: '#8f6954',
      shore: '#9bb4c4', shoreMid: '#809bad', shoreDark: '#5f798c',
      waterDeep: '#235073', waterMid: '#316a94', waterLight: '#4a88b5', waterHi: '#82badb', waterFoam: '#e8f5fc'
    }
  ];

  // --- 32x32 HD Ground Tiles ---
  function createGrass(season = 0, variant = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, S, S, p.base);

    // Soft organic meadow patches & subtle dither
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        const r = hash2(x, y, variant * 17 + season * 5);
        if (r < 0.22) px(ctx, x, y, 2, 2, p.base2);
        else if (r > 0.88) px(ctx, x, y, 2, 1, p.hi);
      }
    }

    // Curved Stardew-style grass blade clusters
    const clusters = variant === 0
      ? [[5, 7], [21, 10], [12, 24], [26, 25]]
      : variant === 1
        ? [[8, 5], [24, 15], [5, 22], [18, 27]]
        : [[6, 13], [23, 6], [15, 25], [27, 20]];
    clusters.forEach(([x, y], idx) => {
      px(ctx, x, y + 2, 3, 1, p.deep);
      px(ctx, x - 1, y, 1, 2, p.dark);
      px(ctx, x + 1, y - 1, 1, 3, p.mid);
      px(ctx, x + 3, y, 1, 2, p.dark);
      px(ctx, x + 1, y - 2, 1, 1, p.hi);
      if (idx % 2 === 0) px(ctx, x - 1, y - 1, 1, 1, p.hi);
    });

    // Delicate wildflowers & clover only on variant 2
    if (variant === 2) {
      const drawBlossom = (fx, fy, petal, shade) => {
        px(ctx, fx - 1, fy + 2, 3, 1, p.deep);
        px(ctx, fx, fy + 1, 1, 2, p.dark);
        px(ctx, fx - 2, fy, 2, 1, petal);
        px(ctx, fx + 1, fy, 2, 1, petal);
        px(ctx, fx, fy - 2, 1, 2, petal);
        px(ctx, fx, fy + 1, 1, 1, shade);
        px(ctx, fx - 1, fy + 1, 1, 1, shade);
        px(ctx, fx + 1, fy + 1, 1, 1, shade);
        px(ctx, fx, fy, 1, 1, p.flowerCenter);
      };
      drawBlossom(11, 12, p.flower1, p.flower1Sh);
      drawBlossom(23, 21, p.flower2, p.flower2Sh);
    }
    return c;
  }

  function createPath() {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, S, S, '#d4a363');
    // Subtle dappled sandy gravel
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        const r = hash2(x, y, 101);
        if (r < 0.24) px(ctx, x, y, 2, 2, '#c59253');
        else if (r > 0.80) px(ctx, x, y, 2, 1, '#e5bd82');
        else if (r > 0.72 && r <= 0.76) px(ctx, x, y, 1, 1, '#f0d29c');
      }
    }
    // Rounded flat stepping pebbles with top highlight & bottom shadow
    const pebbles = [[5, 6, 4, 2], [20, 9, 5, 3], [9, 19, 5, 2], [23, 24, 4, 2], [14, 27, 3, 2]];
    pebbles.forEach(([x, y, w, h]) => {
      px(ctx, x, y + h, w, 1, '#9c6c39');
      px(ctx, x, y, w, h, '#c99c65');
      px(ctx, x + 1, y, w - 2, 1, '#edd09e');
    });
    return c;
  }

  function createPlazaTile() {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    stoneMasonry(ctx, 0, 0, S, S, {
      mortar: '#8f7b65',
      hi: '#e6d8c0',
      mid: '#d8c7ab',
      dark: '#cbb89b',
      edgeHi: '#f5ecda',
      edgeSh: '#b39e82'
    }, 8);
    return c;
  }

  function createSoil(watered = false) {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const rimOut = watered ? '#331a0d' : '#663c1d';
    const rimHi  = watered ? '#693d24' : '#be8349';
    const base   = watered ? '#542f19' : '#a46936';
    const furrow = watered ? '#3d1f10' : '#804d24';
    const ridge  = watered ? '#6d4127' : '#c4884d';
    const speck  = watered ? '#7d4f32' : '#d9a166';

    // Rounded pillowed tilled earth mound
    px(ctx, 2, 4, 28, 24, rimOut);
    px(ctx, 4, 2, 24, 28, rimOut);
    px(ctx, 3, 3, 26, 26, rimOut);
    px(ctx, 4, 4, 24, 24, base);
    px(ctx, 4, 4, 24, 2, rimHi);

    // 4 finely shaded horizontal furrows
    for (let y = 7; y <= 25; y += 6) {
      px(ctx, 4, y - 1, 24, 2, ridge);
      px(ctx, 4, y + 1, 24, 2, furrow);
      for (let x = 5; x < 26; x += 5) {
        if (hash2(x, y, watered ? 9 : 4) > 0.4) px(ctx, x, y - 1, 2, 1, speck);
        if (hash2(x + 2, y, 13) > 0.55) px(ctx, x + 2, y + 2, 2, 1, rimOut);
      }
    }
    return c;
  }

  function createWater(frame = 0, season = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, S, S, p.waterMid);
    // Gentle layered depth waves
    px(ctx, 0, 0, S, 5, p.waterDeep);
    ditherRect(ctx, 0, 5, S, 2, p.waterDeep, 2, 0);
    px(ctx, 0, 16, S, 5, p.waterDeep);
    ditherRect(ctx, 0, 21, S, 2, p.waterDeep, 2, 1);

    const shift = frame * 6;
    const drawRipple = (rx, ry, len) => {
      const x = ((rx % S) + S) % S;
      px(ctx, x, ry, len, 2, p.waterLight);
      px(ctx, x + 1, ry, Math.max(2, len - 3), 1, p.waterHi);
      px(ctx, x + 2, ry, Math.max(1, len - 6), 1, p.waterFoam);
      if (x + len > S) {
        const over = x + len - S;
        px(ctx, 0, ry, over, 2, p.waterLight);
        px(ctx, 0, ry, Math.max(1, over - 1), 1, p.waterHi);
      }
    };
    drawRipple(4 + shift, 8, 10);
    drawRipple(18 - shift, 23, 10);
    drawRipple(12 + shift, 14, 6);
    if (frame === 1) px(ctx, 25, 4, 3, 1, p.waterFoam);
    if (frame === 2) px(ctx, 7, 28, 3, 1, p.waterFoam);
    return c;
  }

  function createBridge(built = true) {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.drawImage(createWater(0, 0), 0, 0);
    if (!built) {
      // Weathered broken wooden bridge stubs
      px(ctx, 0, 4, 8, 24, '#381e0e');
      woodWall(ctx, 0, 6, 7, 20, { base: '#9b6333', seam: '#593418', hi: '#c78c52', grain: '#7a4a24' }, true, 4);
      px(ctx, 24, 4, 8, 24, '#381e0e');
      woodWall(ctx, 25, 6, 7, 20, { base: '#9b6333', seam: '#593418', hi: '#c78c52', grain: '#7a4a24' }, true, 4);
      return c;
    }
    // Water cast shadow under bridge
    px(ctx, 0, 27, S, 4, 'rgba(14, 38, 62, 0.42)');
    px(ctx, 0, 3, S, 25, '#381e0e');
    // Planks with wood grain
    woodWall(ctx, 0, 7, S, 18, { base: '#b57b45', seam: '#5e361a', hi: '#d9a268', grain: '#945d2f' }, true, 6);
    // Top & bottom timber guardrails with bevels
    px(ctx, 0, 3, S, 4, '#6e3e1e');
    px(ctx, 0, 3, S, 1, '#c99056');
    px(ctx, 0, 6, S, 1, '#381e0e');
    px(ctx, 0, 24, S, 4, '#5e351a');
    px(ctx, 0, 24, S, 1, '#b57b45');
    // Corner balustrade posts
    [2, 26].forEach(x => {
      px(ctx, x, 1, 4, 6, '#381e0e'); px(ctx, x + 1, 2, 2, 4, '#c99056');
      px(ctx, x, 22, 4, 6, '#381e0e'); px(ctx, x + 1, 23, 2, 4, '#b57b45');
    });
    return c;
  }

  function createPier() {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.drawImage(createWater(0, 0), 0, 0);
    px(ctx, 0, 26, 30, 4, 'rgba(14, 38, 62, 0.45)');
    px(ctx, 0, 5, 30, 22, '#381e0e');
    woodWall(ctx, 0, 7, 28, 18, { base: '#bc834c', seam: '#63391c', hi: '#dfb17a', grain: '#966031' }, true, 5);
    // Mooring posts with wrapped rope
    [[23, 3], [23, 23]].forEach(([x, y]) => {
      px(ctx, x, y, 7, 7, '#381e0e');
      px(ctx, x + 1, y + 1, 5, 5, '#8a542b');
      px(ctx, x + 1, y + 1, 5, 2, '#c9925c');
      px(ctx, x + 1, y + 4, 5, 1, '#e6cb9a'); // rope coil
    });
    return c;
  }

  function createFence() {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 27, 13, 3, 'rgba(24, 18, 8, 0.28)');
    // Two horizontal rails
    [11, 21].forEach(ry => {
      px(ctx, 0, ry, S, 5, '#3b2110');
      px(ctx, 0, ry + 1, S, 3, '#a66d3a');
      px(ctx, 0, ry + 1, S, 1, '#d49d64');
    });
    // Rounded cedar fence posts
    [4, 21].forEach(x => {
      px(ctx, x, 3, 7, 25, '#3b2110');
      px(ctx, x + 1, 2, 5, 26, '#3b2110');
      px(ctx, x + 1, 4, 5, 23, '#9c6334');
      px(ctx, x + 1, 3, 5, 3, '#d9a46c');
      px(ctx, x + 2, 3, 2, 2, '#f0c58c');
      px(ctx, x + 4, 6, 2, 21, '#754621');
    });
    return c;
  }

  function createRock() {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 26, 12, 4, 'rgba(22, 22, 18, 0.3)');
    drawBlobCluster(ctx, [
      [13, 18, 9, 8], [20, 19, 8, 7], [16, 14, 8, 6]
    ], '#2c3038', '#6f7782');
    // Faceted rock planes
    pixelEllipse(ctx, 14, 14, 7, 4, '#959fa8');
    pixelEllipse(ctx, 13, 12, 4, 2, '#c5cdd6');
    px(ctx, 11, 11, 3, 1, '#e3e8ed');
    // Shadow facet & fracture crack
    pixelEllipse(ctx, 21, 21, 5, 4, '#545c66');
    px(ctx, 16, 16, 1, 5, '#3b414a');
    px(ctx, 17, 20, 2, 2, '#3b414a');
    // Soft moss tuft on corner
    px(ctx, 7, 21, 4, 2, '#4e8530');
    px(ctx, 8, 20, 2, 1, '#7cc04d');
    return c;
  }

  // --- 56x76 Iconic Stardew Valley Oak/Maple/Pine Tree! ---
  function createTree(season = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    const c = makeCanvas(56, 76);
    const ctx = c.getContext('2d');

    // Broad dappled elliptical shadow on ground
    pixelEllipse(ctx, 28, 68, 22, 6, 'rgba(18, 30, 14, 0.22)');
    pixelEllipse(ctx, 28, 68, 16, 4, 'rgba(18, 30, 14, 0.16)');

    // Rooted trunk with flared roots & textured bark
    px(ctx, 22, 42, 12, 26, p.trunkOut);
    px(ctx, 19, 62, 18, 7, p.trunkOut);
    px(ctx, 17, 65, 22, 4, p.trunkOut);
    // Main bark fill
    px(ctx, 23, 43, 10, 25, p.trunkMid);
    px(ctx, 20, 63, 16, 5, p.trunkMid);
    px(ctx, 18, 66, 20, 2, p.trunkDark);
    // Left highlight + right shadow + vertical bark grooves
    px(ctx, 23, 44, 3, 23, p.trunkHi);
    px(ctx, 30, 44, 3, 24, p.trunkDark);
    px(ctx, 32, 46, 1, 22, p.trunkDeep);
    px(ctx, 26, 48, 1, 8, p.trunkDark);
    px(ctx, 28, 55, 1, 9, p.trunkDeep);
    px(ctx, 22, 64, 3, 3, p.trunkHi);
    // Under-canopy cast shadow on upper trunk
    px(ctx, 23, 42, 10, 5, p.trunkDeep);

    // Rich multi-lobed Stardew foliage silhouette (Sel-out dark green/maroon outline!)
    const canopyBlobs = [
      [28, 22, 18, 16],
      [15, 31, 12, 11],
      [41, 31, 12, 11],
      [28, 36, 17, 11],
      [20, 15, 11, 10],
      [36, 15, 11, 10],
      [28, 10, 12, 8]
    ];
    drawBlobCluster(ctx, canopyBlobs, p.treeOut, p.treeDeep);

    // Layer 2: dark foliage volume
    [
      [28, 21, 17, 14], [15, 30, 11, 10], [41, 30, 11, 10],
      [28, 34, 15, 9], [20, 14, 10, 9], [36, 14, 10, 9], [28, 9, 11, 7]
    ].forEach(([cx, cy, rx, ry]) => pixelEllipse(ctx, cx, cy, rx, ry, p.treeDark));

    // Layer 3: lush mid leaf puffs
    [
      [28, 18, 15, 12], [15, 28, 9, 8], [41, 28, 9, 8],
      [22, 13, 9, 8], [34, 13, 9, 8], [28, 8, 9, 6], [28, 29, 12, 7]
    ].forEach(([cx, cy, rx, ry]) => pixelEllipse(ctx, cx, cy, rx, ry, p.treeMid));

    // Layer 4: sunlit upper-left leaf clusters
    [
      [22, 12, 8, 6], [33, 13, 7, 5], [14, 26, 7, 5], [27, 7, 7, 4],
      [26, 20, 9, 6], [39, 25, 6, 4]
    ].forEach(([cx, cy, rx, ry]) => pixelEllipse(ctx, cx, cy, rx, ry, p.treeLight));

    // Layer 5: bright crown highlights & sunlit leaf tips
    [
      [21, 10, 5, 3], [27, 6, 5, 2], [13, 24, 4, 2], [25, 18, 5, 3], [33, 11, 4, 2]
    ].forEach(([cx, cy, rx, ry]) => pixelEllipse(ctx, cx, cy, rx, ry, p.treeHi));

    // Sunlit sparkles & interior leaf depth notches (breaks up smoothness into crisp pixel art!)
    [[20, 9], [26, 5], [28, 5], [12, 23], [24, 17], [32, 10]].forEach(([x, y]) => px(ctx, x, y, 2, 1, p.treeSpark));
    [[18, 33], [24, 37], [33, 36], [39, 32], [22, 24], [32, 23], [28, 15]].forEach(([x, y]) => {
      px(ctx, x, y, 3, 2, p.treeDeep);
      px(ctx, x + 1, y - 1, 2, 1, p.treeDark);
    });
    return c;
  }

  // --- 32x32 Shipping Bin (Closed & Open) ---
  function createShippingBin(open = false) {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 28, 13, 3, 'rgba(20, 14, 6, 0.32)');
    if (open) {
      px(ctx, 2, 1, 28, 8, '#381e0e');
      woodWall(ctx, 4, 2, 24, 6, { base: '#cf8f52', seam: '#7a4822', hi: '#ecc086', grain: '#b0723b' }, false, 3);
      px(ctx, 2, 9, 28, 20, '#381e0e');
      px(ctx, 4, 10, 24, 6, '#261309');
      woodWall(ctx, 4, 16, 24, 11, { base: '#9e6231', seam: '#633818', hi: '#c2834c', grain: '#824e24' }, true, 6);
    } else {
      px(ctx, 2, 5, 28, 24, '#381e0e');
      woodWall(ctx, 4, 12, 24, 15, { base: '#9e6231', seam: '#633818', hi: '#c2834c', grain: '#824e24' }, true, 6);
      px(ctx, 4, 12, 24, 2, '#593317'); // shadow under overhanging lid
      // Slanted overhanging lid
      px(ctx, 1, 4, 30, 9, '#381e0e');
      woodWall(ctx, 3, 5, 26, 7, { base: '#d19254', seam: '#824e24', hi: '#efc489', grain: '#b5773f' }, false, 3);
    }
    // Forged iron corner straps & gleaming brass clasp
    [[3, 13], [25, 13], [3, 24], [25, 24]].forEach(([x, y]) => {
      px(ctx, x, y, 4, 3, '#2d3138');
      px(ctx, x + 1, y + 1, 2, 1, '#7a828f');
    });
    const cy = open ? 14 : 10;
    px(ctx, 13, cy, 6, 6, '#381e0e');
    px(ctx, 14, cy + 1, 4, 4, '#e5a92b');
    px(ctx, 14, cy + 1, 4, 1, '#fff09c');
    return c;
  }

  // --- 32x40 Cobblestone Well ---
  function createWell() {
    const c = makeCanvas(32, 40);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 36, 13, 3, 'rgba(20, 18, 14, 0.3)');
    px(ctx, 3, 20, 26, 17, '#32353b');
    stoneMasonry(ctx, 4, 22, 24, 14, {
      mortar: '#4a4f57', hi: '#b5bcc4', mid: '#8f96a0', dark: '#737a85', edgeHi: '#d4dae0', edgeSh: '#5c626b'
    }, 5);
    // Shimmering water inside rim
    px(ctx, 6, 20, 20, 4, '#1f5a85');
    px(ctx, 7, 21, 18, 2, '#3a91c2');
    px(ctx, 9, 21, 7, 1, '#8fd3f4');
    // Timber posts, crossbar & bucket rope
    [6, 22].forEach(x => {
      px(ctx, x, 9, 4, 13, '#3b2110');
      px(ctx, x + 1, 10, 2, 11, '#9e6231');
      px(ctx, x + 1, 10, 1, 11, '#c98c53');
    });
    px(ctx, 10, 12, 12, 3, '#6e3f1e');
    px(ctx, 15, 12, 2, 9, '#e0c694'); // rope
    // Shingled gabled well roof
    px(ctx, 1, 5, 30, 7, '#3b1910');
    px(ctx, 5, 1, 22, 6, '#3b1910');
    drawShingleRow(ctx, 6, 2, 20, 4, { base: '#c45238', hi: '#e67c5c', shadow: '#802b1b', seam: '#6b2215' }, 0);
    drawShingleRow(ctx, 3, 6, 26, 5, { base: '#a63e29', hi: '#c95c40', shadow: '#6b2215', seam: '#591b10' }, 1);
    return c;
  }

  // --- 64x52 Pelican-Style Market Shop Stall ---
  function createShopStall() {
    const c = makeCanvas(64, 52);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 32, 47, 28, 4, 'rgba(20, 16, 10, 0.28)');

    // Lower wooden counter body
    px(ctx, 4, 26, 56, 22, '#381e0e');
    woodWall(ctx, 6, 30, 52, 16, { base: '#9e6030', seam: '#5e3518', hi: '#c4834b', grain: '#7d4922' }, true, 7);
    // Decorative counter front sign
    px(ctx, 22, 33, 20, 10, '#381e0e');
    px(ctx, 24, 35, 16, 6, '#f5dca0');
    px(ctx, 26, 37, 12, 2, '#8c4422');
    // Thick counter slab
    px(ctx, 3, 25, 58, 6, '#381e0e');
    px(ctx, 5, 26, 54, 4, '#d99e60');
    px(ctx, 5, 26, 54, 1, '#f2c88f');

    // Display produce crates (red apples, fresh greens, golden seeds)
    const drawCrate = (cx, colMain, colHi, colSh) => {
      px(ctx, cx, 18, 12, 9, '#3b2110');
      px(ctx, cx + 1, 21, 10, 5, '#8c5328');
      px(ctx, cx + 2, 19, 8, 4, colSh);
      px(ctx, cx + 2, 18, 3, 3, colMain); px(ctx, cx + 6, 18, 3, 3, colMain);
      px(ctx, cx + 4, 17, 4, 3, colMain);
      px(ctx, cx + 3, 18, 1, 1, colHi); px(ctx, cx + 5, 17, 2, 1, colHi);
    };
    drawCrate(9, '#e04132', '#ff8c7d', '#9e2319');
    drawCrate(26, '#58ad42', '#9ce06c', '#2d6e26');
    drawCrate(43, '#f0be43', '#fff09c', '#b57b1b');

    // Sturdy canopy posts
    [6, 54].forEach(x => {
      px(ctx, x, 13, 4, 14, '#381e0e');
      px(ctx, x + 1, 14, 2, 12, '#a86b3a');
      px(ctx, x + 1, 14, 1, 12, '#d49a60');
    });

    // Scalloped red & cream striped awning
    px(ctx, 1, 2, 62, 15, '#3b1812');
    for (let x = 2; x < 62; x += 6) {
      const red = ((x - 2) / 6) % 2 === 0;
      const main = red ? '#c93e2e' : '#f7ead2';
      const hi   = red ? '#e66450' : '#fffdf5';
      const sh   = red ? '#91261b' : '#d6c19e';
      px(ctx, x, 3, 6, 11, main);
      px(ctx, x, 3, 6, 2, hi);
      px(ctx, x, 11, 6, 3, sh);
      // Scalloped curved valance edge
      px(ctx, x + 1, 14, 4, 2, sh);
      px(ctx, x + 2, 16, 2, 1, '#3b1812');
    }
    return c;
  }

  // --- 96x104 Stardew Valley Signature Farmhouse (Customizable Roof!) ---
  function createHouse(roofId = 'terracotta') {
    const c = makeCanvas(96, 104);
    const ctx = c.getContext('2d');

    const ROOF_PALETTES = {
      terracotta: {
        outline: '#3b1810', ridgeHi: '#f5b084', canopy: '#b5492b',
        tones: [
          { base: '#cf613e', hi: '#eb8760', shadow: '#943a22', seam: '#752a17', spark: '#f5a57d' },
          { base: '#c25434', hi: '#de7852', shadow: '#87331d', seam: '#6b2413', spark: '#eb946e' },
          { base: '#b5492b', hi: '#d16a45', shadow: '#7a2b17', seam: '#611f10' },
          { base: '#a63f24', hi: '#c25d3b', shadow: '#6e2412', seam: '#541a0d' },
          { base: '#96361d', hi: '#b35132', shadow: '#611e0e', seam: '#4a1509' },
          { base: '#872e18', hi: '#a3462a', shadow: '#52180b', seam: '#3d1107' }
        ]
      },
      forest: {
        outline: '#16301b', ridgeHi: '#9ee0a0', canopy: '#346e3c',
        tones: [
          { base: '#4c9455', hi: '#74bd7c', shadow: '#2f6636', seam: '#214a26', spark: '#96db9c' },
          { base: '#43874b', hi: '#68b070', shadow: '#295c30', seam: '#1d4222', spark: '#86cf8c' },
          { base: '#3b7a44', hi: '#5ea366', shadow: '#24522a', seam: '#193a1e' },
          { base: '#346e3c', hi: '#54965c', shadow: '#1f4725', seam: '#15331a' },
          { base: '#2c6134', hi: '#4b8a52', shadow: '#1a3d1f', seam: '#122b16' },
          { base: '#25542c', hi: '#427d49', shadow: '#153319', seam: '#0e2411' }
        ]
      },
      ocean: {
        outline: '#152740', ridgeHi: '#9cd6f7', canopy: '#2d6299',
        tones: [
          { base: '#4786c4', hi: '#70ade6', shadow: '#2b5d8f', seam: '#1f446b', spark: '#99ccf5' },
          { base: '#3f7ab5', hi: '#66a1db', shadow: '#265482', seam: '#1b3d61', spark: '#8cc2f0' },
          { base: '#356ea8', hi: '#5a94cf', shadow: '#204a75', seam: '#173657' },
          { base: '#2e6299', hi: '#5188c2', shadow: '#1c4269', seam: '#142f4d' },
          { base: '#27568a', hi: '#477cb5', shadow: '#18395c', seam: '#102942' },
          { base: '#214b7a', hi: '#3e70a6', shadow: '#143150', seam: '#0d2238' }
        ]
      },
      lavender: {
        outline: '#2b1840', ridgeHi: '#dec2f7', canopy: '#6e4991',
        tones: [
          { base: '#8c65b3', hi: '#b18cd6', shadow: '#614182', seam: '#492e63', spark: '#cdaef0' },
          { base: '#815ba8', hi: '#a681cc', shadow: '#583a78', seam: '#412859', spark: '#c2a2e8' },
          { base: '#75509c', hi: '#9a75c2', shadow: '#4f336e', seam: '#3a2252' },
          { base: '#6a468f', hi: '#8e69b5', shadow: '#472d63', seam: '#331d47' },
          { base: '#5e3c82', hi: '#825ea8', shadow: '#3e2659', seam: '#2c1840' },
          { base: '#533475', hi: '#76539c', shadow: '#36204f', seam: '#251436' }
        ]
      }
    };
    const rp = ROOF_PALETTES[roofId] || ROOF_PALETTES.terracotta;

    // Soft broad foundation shadow
    pixelEllipse(ctx, 48, 97, 43, 6, 'rgba(18, 24, 12, 0.28)');

    // Stone masonry foundation
    px(ctx, 9, 83, 78, 15, '#2e2e33');
    stoneMasonry(ctx, 11, 85, 74, 11, {
      mortar: '#4a4845', hi: '#aba69e', mid: '#8c8780', dark: '#706c66', edgeHi: '#c9c4bc', edgeSh: '#595652'
    }, 5);

    // Clapboard cream walls with timber corner beams
    px(ctx, 9, 43, 78, 42, '#3b2110');
    woodWall(ctx, 13, 45, 70, 39, { base: '#ebd0a4', seam: '#c7a06c', hi: '#f7e5c3', grain: '#dbb884' }, false, 6);
    // Deep under-eave cast shadow
    px(ctx, 13, 45, 70, 5, 'rgba(84, 44, 18, 0.35)');
    // Sturdy timber corner posts
    [10, 80].forEach(bx => {
      px(ctx, bx, 44, 6, 41, '#4a2914');
      px(ctx, bx + 1, 45, 4, 39, '#855028');
      px(ctx, bx + 1, 45, 2, 39, '#ab6d3b');
    });

    // Tall brick/stone Chimney on right roof slope
    px(ctx, 65, 3, 16, 32, '#2e2c30');
    stoneMasonry(ctx, 67, 5, 12, 28, {
      mortar: '#474340', hi: '#a69e97', mid: '#878079', dark: '#6b6560', edgeHi: '#c4bdb6', edgeSh: '#544f4b'
    }, 5);
    px(ctx, 63, 2, 20, 5, '#2e2c30');
    px(ctx, 65, 3, 16, 3, '#b5aea6');
    px(ctx, 65, 3, 16, 1, '#dbd5ce');

    // Layered Shingled Roof (themed)
    const roofSpec = [
      [25, 4,  46, 7],
      [18, 10, 60, 8],
      [12, 17, 72, 8],
      [7,  24, 82, 8],
      [3,  31, 90, 8],
      [1,  38, 94, 8]
    ];
    roofSpec.forEach(([x, y, w, h]) => px(ctx, x - 1, y - 1, w + 2, h + 2, rp.outline));
    roofSpec.forEach(([x, y, w, h], idx) => drawShingleRow(ctx, x, y, w, h, rp.tones[idx], idx));
    // Roof ridge beam & eave trim
    px(ctx, 24, 3, 48, 3, rp.outline);
    px(ctx, 25, 4, 46, 1, rp.ridgeHi);
    px(ctx, 2, 44, 92, 4, '#4a2612');
    px(ctx, 4, 45, 88, 2, '#a36535');

    // Front Wooden Door with recessed panels, brass knob & porch steps
    px(ctx, 38, 59, 20, 29, '#3b2110');
    px(ctx, 40, 61, 16, 26, '#8f5529');
    px(ctx, 42, 63, 12, 23, '#ad6d3b');
    px(ctx, 44, 65, 8, 8, '#7a4620'); px(ctx, 45, 66, 6, 6, '#965a2e');
    px(ctx, 44, 76, 8, 8, '#7a4620'); px(ctx, 45, 77, 6, 6, '#965a2e');
    // Brass knob
    px(ctx, 52, 74, 3, 3, '#3b2110');
    px(ctx, 52, 74, 2, 2, '#f7cf54');
    // Small door canopy & porch steps
    px(ctx, 35, 56, 26, 4, '#3b2110');
    px(ctx, 36, 57, 24, 2, rp.canopy);
    px(ctx, 34, 88, 28, 10, '#3b2110');
    px(ctx, 36, 89, 24, 3, '#d99e60'); px(ctx, 36, 89, 24, 1, '#f2c88f');
    px(ctx, 36, 93, 24, 3, '#bd8348'); px(ctx, 36, 93, 24, 1, '#dba469');

    // Warm Porch Lantern
    px(ctx, 32, 63, 5, 8, '#2d2d34');
    px(ctx, 33, 65, 3, 4, '#ffcf5c');
    px(ctx, 34, 66, 1, 2, '#fff9cc');

    // Cottage Windows with Forest-Green Shutters, Glass Shine & Blooming Flower Boxes
    const drawWindow = (wx, wy) => {
      // Louvered green shutters
      [wx - 5, wx + 16].forEach(sx => {
        px(ctx, sx, wy, 5, 16, '#1e3b1e');
        px(ctx, sx + 1, wy + 1, 3, 14, '#3d7036');
        for (let sy = wy + 3; sy < wy + 14; sy += 3) px(ctx, sx + 1, sy, 3, 1, '#2a5226');
      });
      // Outer wood frame & glass
      px(ctx, wx, wy, 16, 16, '#3b2110');
      px(ctx, wx + 1, wy + 1, 14, 14, '#f5e8ce');
      px(ctx, wx + 2, wy + 2, 12, 12, '#69b3d6');
      px(ctx, wx + 2, wy + 2, 6, 6, '#9cd8f2');
      px(ctx, wx + 3, wy + 3, 3, 2, '#ffffff');
      px(ctx, wx + 8, wy + 9, 4, 3, '#4c94b8');
      // Cross mullions
      px(ctx, wx + 7, wy + 2, 2, 12, '#5c3318');
      px(ctx, wx + 2, wy + 7, 12, 2, '#5c3318');
      // Terracotta flower box with red & yellow blossoms
      px(ctx, wx - 2, wy + 16, 20, 6, '#3b2110');
      px(ctx, wx - 1, wy + 17, 18, 4, '#9e5d30');
      px(ctx, wx - 1, wy + 17, 18, 1, '#c7814c');
      // Lush leaves + blossoms
      px(ctx, wx, wy + 14, 16, 3, '#36782c');
      px(ctx, wx + 2, wy + 13, 12, 2, '#5cb043');
      px(ctx, wx + 2, wy + 13, 3, 2, '#e84848'); px(ctx, wx + 3, wy + 13, 1, 1, '#ffa8a8');
      px(ctx, wx + 10, wy + 13, 3, 2, '#ffd94a'); px(ctx, wx + 11, wy + 13, 1, 1, '#fff8c4');
    };
    drawWindow(20, 58);
    drawWindow(60, 58);
    return c;
  }

  // --- 96x80 Iconic Red Stardew Barn! ---
  function createBarn() {
    const c = makeCanvas(96, 80);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 48, 73, 44, 6, 'rgba(18, 18, 10, 0.28)');

    // Stone base
    px(ctx, 6, 65, 84, 9, '#2e2e33');
    stoneMasonry(ctx, 8, 67, 80, 6, {
      mortar: '#4a4845', hi: '#a8a39b', mid: '#8a857e', dark: '#6e6a64', edgeHi: '#c7c2ba', edgeSh: '#575450'
    }, 4);

    // Classic Red Vertical-Plank Barn Wall
    px(ctx, 6, 30, 84, 37, '#3d1312');
    woodWall(ctx, 8, 32, 80, 34, { base: '#b83228', seam: '#7d1e18', hi: '#d44c3f', grain: '#9c271f' }, true, 6);
    px(ctx, 8, 32, 80, 4, 'rgba(61, 14, 12, 0.4)');

    // Crisp White Corner Trims
    px(ctx, 8, 32, 4, 34, '#f2e8d5');
    px(ctx, 84, 32, 4, 34, '#f2e8d5');

    // Double Sliding X-Braced Barn Doors
    px(ctx, 30, 40, 36, 28, '#3d1312');
    px(ctx, 32, 42, 32, 25, '#f2e8d5');
    px(ctx, 35, 45, 26, 22, '#8c221b');
    px(ctx, 46, 45, 4, 22, '#f2e8d5');
    for (let i = 0; i < 10; i++) {
      px(ctx, 36 + i, 46 + i * 2, 2, 2, '#f2e8d5');
      px(ctx, 58 - i, 46 + i * 2, 2, 2, '#f2e8d5');
    }

    // Two-Pitch Gambrel Cedar Roof
    const gambrel = [
      [25, 2,  46, 8],
      [11, 9,  74, 11],
      [3,  19, 90, 12]
    ];
    gambrel.forEach(([x, y, w, h]) => px(ctx, x - 1, y - 1, w + 2, h + 2, '#2b160c'));
    drawShingleRow(ctx, 26, 3,  44, 7, { base: '#9e683b', hi: '#c78c56', shadow: '#6b4222', seam: '#543218' }, 0);
    drawShingleRow(ctx, 12, 10, 72, 10, { base: '#87552f', hi: '#ad7344', shadow: '#59361b', seam: '#472913' }, 1);
    drawShingleRow(ctx, 4,  20, 88, 10, { base: '#6e4323', hi: '#915c34', shadow: '#472812', seam: '#381e0d' }, 0);

    // Gable Hayloft Window with Peeking Golden Hay
    px(ctx, 40, 14, 16, 14, '#3d1312');
    px(ctx, 42, 16, 12, 10, '#f2e8d5');
    px(ctx, 44, 18, 8, 6, '#361f12');
    px(ctx, 44, 21, 8, 3, '#e5b33e');
    px(ctx, 45, 21, 4, 1, '#fff09c');
    return c;
  }

  // --- 72x72 Stardew Mountain Mine Entrance ---
  function createMine() {
    const c = makeCanvas(72, 72);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 36, 65, 32, 6, 'rgba(18, 18, 18, 0.3)');

    // Layered cliff rock blobs with Sel-out dark slate outline
    drawBlobCluster(ctx, [
      [36, 40, 31, 24], [22, 46, 18, 18], [50, 46, 18, 18],
      [36, 22, 24, 16], [26, 28, 16, 14], [46, 28, 16, 14]
    ], '#29272b', '#5e5a57');
    drawBlobCluster(ctx, [
      [36, 24, 21, 13], [27, 29, 13, 10], [45, 29, 13, 10], [36, 16, 16, 8]
    ], null, '#7d7771');
    pixelEllipse(ctx, 34, 15, 13, 5, '#9e978f');
    pixelEllipse(ctx, 32, 13, 8, 2, '#bdb6ad');

    // Lush mossy patches atop cliff
    pixelEllipse(ctx, 25, 12, 8, 3, '#4c8733');
    pixelEllipse(ctx, 46, 15, 7, 3, '#3f732a');
    px(ctx, 22, 11, 5, 1, '#7bc04d');

    // Deep pitch-black tunnel mouth
    px(ctx, 22, 30, 28, 35, '#121014');
    pixelEllipse(ctx, 36, 30, 14, 7, '#121014');

    // Heavy timber tunnel frame with grain
    [18, 49].forEach(x => {
      px(ctx, x, 26, 6, 39, '#361e0e');
      px(ctx, x + 1, 27, 4, 37, '#8f562b');
      px(ctx, x + 1, 27, 2, 37, '#b57642');
    });
    px(ctx, 16, 22, 40, 7, '#361e0e');
    woodWall(ctx, 18, 23, 36, 5, { base: '#a36535', seam: '#63391a', hi: '#cf9159', grain: '#824c24' }, false, 4);

    // Iron Minecart Rails emerging from cave
    px(ctx, 28, 55, 2, 14, '#8d96a3'); px(ctx, 42, 55, 2, 14, '#8d96a3');
    [58, 62, 66].forEach(ry => px(ctx, 25, ry, 22, 2, '#6e4222'));

    // Hanging glowing lantern + sparkling gems inside dark tunnel
    px(ctx, 35, 29, 2, 3, '#4a4e57');
    px(ctx, 33, 31, 6, 7, '#381e0e');
    px(ctx, 34, 32, 4, 5, '#ffbe38');
    px(ctx, 35, 33, 2, 3, '#fff6b8');
    // Glowing blue quartz & purple amethyst inside
    px(ctx, 27, 46, 3, 4, '#38bdf8'); px(ctx, 28, 45, 1, 2, '#e0f7ff');
    px(ctx, 43, 42, 3, 4, '#c084fc'); px(ctx, 44, 41, 1, 2, '#f5d0fe');
    return c;
  }

  // --- 32x44 Help Wanted Bulletin Board ---
  function createBoard() {
    const c = makeCanvas(32, 44);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 39, 12, 3, 'rgba(20, 18, 12, 0.28)');
    // Posts
    [6, 21].forEach(x => {
      px(ctx, x, 26, 5, 14, '#381e0e');
      px(ctx, x + 1, 27, 3, 12, '#965c2e');
      px(ctx, x + 1, 27, 1, 12, '#bf8049');
    });
    // Framed cork/wood notice board
    px(ctx, 2, 7, 28, 22, '#381e0e');
    px(ctx, 4, 9, 24, 18, '#875027');
    px(ctx, 6, 11, 20, 14, '#ba814a');
    // Pinned parchment papers with red/blue pins
    px(ctx, 8, 13, 8, 10, '#fff7dc'); px(ctx, 11, 12, 2, 2, '#d93829');
    px(ctx, 9, 16, 5, 1, '#9c734b'); px(ctx, 9, 18, 6, 1, '#9c734b'); px(ctx, 9, 20, 4, 1, '#9c734b');
    px(ctx, 18, 14, 7, 9, '#f7e5b5'); px(ctx, 21, 13, 2, 2, '#2b80ad');
    px(ctx, 19, 17, 5, 1, '#9c734b'); px(ctx, 19, 19, 4, 1, '#9c734b');
    // Little gabled shingle roof cap
    px(ctx, 0, 3, 32, 6, '#3b1810');
    drawShingleRow(ctx, 2, 4, 28, 4, { base: '#c25434', hi: '#e37b56', shadow: '#7d2c19', seam: '#632010' }, 0);
    return c;
  }

  // --- 64x64 Mystical Forest Spirit Shrine (Junimo-inspired!) ---
  function createShrine(frame = 0) {
    const c = makeCanvas(64, 64);
    const ctx = c.getContext('2d');
    const bob = frame ? -2 : 0;
    pixelEllipse(ctx, 32, 57, 26, 6, 'rgba(16, 28, 14, 0.28)');

    // Stone pedestal
    px(ctx, 8, 43, 48, 15, '#2d3138');
    stoneMasonry(ctx, 10, 45, 44, 11, {
      mortar: '#4a4f57', hi: '#b8c0c8', mid: '#9299a3', dark: '#757c87', edgeHi: '#dbe0e6', edgeSh: '#5e646e'
    }, 5);
    // Mossy stone arch pillars
    [12, 42].forEach(x => {
      px(ctx, x, 19, 10, 26, '#2d3138');
      stoneMasonry(ctx, x + 1, 20, 8, 24, {
        mortar: '#4a4f57', hi: '#b8c0c8', mid: '#9299a3', dark: '#757c87', edgeHi: '#dbe0e6', edgeSh: '#5e646e'
      }, 6);
    });
    // Rounded mossy stone roof arch
    drawBlobCluster(ctx, [[32, 16, 24, 9], [32, 11, 18, 7]], '#2d3138', '#969da6');
    pixelEllipse(ctx, 32, 11, 16, 5, '#b8c0c8');
    // Growing moss & blossoms on the shrine
    pixelEllipse(ctx, 18, 12, 7, 3, '#4c9438');
    pixelEllipse(ctx, 44, 14, 8, 3, '#5cb043');
    px(ctx, 16, 10, 3, 2, '#ffe066'); px(ctx, 45, 12, 3, 2, '#ffa6c1');
    px(ctx, 11, 45, 7, 3, '#4c9438'); px(ctx, 46, 46, 7, 3, '#4c9438');

    // Glowing emerald inner sanctuary
    px(ctx, 22, 22, 20, 23, '#224026');
    px(ctx, 24, 24, 16, 19, '#325c36');
    pixelEllipse(ctx, 32, 35, 7, 6, 'rgba(130, 245, 115, 0.25)');

    // Adorable bouncing Forest Spirit (Junimo-style!)
    pixelEllipse(ctx, 32, 35 + bob, 7, 6, '#1a4220');
    pixelEllipse(ctx, 32, 35 + bob, 6, 5, '#6ce05a');
    pixelEllipse(ctx, 31, 33 + bob, 3, 2, '#b8ff94');
    // Leaf antenna & tiny arms/eyes
    px(ctx, 31, 26 + bob, 2, 4, '#2d7a2b');
    px(ctx, 33, 25 + bob, 3, 2, '#7ce866');
    px(ctx, 29, 35 + bob, 2, 2, '#182b18');
    px(ctx, 34, 35 + bob, 2, 2, '#182b18');
    px(ctx, 29, 35 + bob, 1, 1, '#ffffff');
    px(ctx, 34, 35 + bob, 1, 1, '#ffffff');
    return c;
  }

  // --- 32x52 Wooden Lamppost ---
  function createLamp(lit = false) {
    const c = makeCanvas(32, 52);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 47, 7, 2, 'rgba(20, 18, 12, 0.3)');
    // Timber post with bevel
    px(ctx, 12, 18, 8, 30, '#381e0e');
    px(ctx, 14, 19, 4, 28, '#8f562b');
    px(ctx, 14, 19, 2, 28, '#ba7a44');
    px(ctx, 10, 44, 12, 4, '#381e0e');
    px(ctx, 11, 45, 10, 2, '#7d4923');
    // Wrought-iron lantern housing
    px(ctx, 8, 6, 16, 14, '#272830');
    px(ctx, 11, 3, 10, 4, '#272830');
    px(ctx, 12, 4, 8, 2, '#545866');
    // Glowing lantern glass
    px(ctx, 10, 8, 12, 10, lit ? '#ffcf54' : '#8ecae6');
    px(ctx, 12, 9, 8, 8, lit ? '#fff0a6' : '#c8ebfa');
    px(ctx, 13, 10, 4, 4, lit ? '#ffffff' : '#f0faff');
    // Iron mullion bars
    px(ctx, 15, 8, 2, 10, '#272830');
    return c;
  }

  // --- 32x32 Sprinklers ---
  function createSprinkler(quality = false) {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 26, 9, 3, 'rgba(20, 18, 12, 0.3)');
    // 4-way spray arms
    px(ctx, 6, 15, 20, 4, '#2d2926');
    px(ctx, 14, 6, 4, 20, '#2d2926');
    px(ctx, 7, 16, 18, 2, quality ? '#a8b8c9' : '#87919c');
    // Central metal housing
    pixelEllipse(ctx, 16, 17, 7, 7, '#2d2926');
    pixelEllipse(ctx, 16, 17, 6, 6, quality ? '#b8c6d6' : '#b86c36');
    pixelEllipse(ctx, 15, 15, 4, 4, quality ? '#e2ebf5' : '#e09352');
    // Gold/iron top jewel nozzle
    pixelEllipse(ctx, 16, 13, 4, 3, quality ? '#e5a92b' : '#5e6670');
    px(ctx, 15, 12, 2, 2, quality ? '#fff5b8' : '#b8c0c8');
    // Bright cyan water tip glints
    px(ctx, 15, 5, 2, 2, '#62ccf5');
    px(ctx, 5, 16, 2, 2, '#62ccf5');
    px(ctx, 25, 16, 2, 2, '#62ccf5');
    return c;
  }

  // --- 32x36 Artisan Processing Machines ---
  function createMachine(type, working = false) {
    const c = makeCanvas(32, 36);
    const ctx = c.getContext('2d');
    const j = working ? -2 : 0;
    pixelEllipse(ctx, 16, 31, 11, 3, 'rgba(20, 18, 12, 0.3)');
    if (type === 'mayo') {
      // Creamy egg-shaped mayonnaise churner
      pixelEllipse(ctx, 16, 17 + j, 10, 12, '#3b2416');
      pixelEllipse(ctx, 16, 17 + j, 9, 11, '#f4ebd8');
      pixelEllipse(ctx, 13, 14 + j, 4, 7, '#ffffff');
      px(ctx, 7, 22 + j, 18, 8, '#3b2416');
      px(ctx, 9, 23 + j, 14, 6, '#9e6030');
      px(ctx, 12, 4 + j, 8, 5, '#3b2416');
      px(ctx, 13, 5 + j, 6, 3, '#e09352');
    } else if (type === 'cheese') {
      // Wooden press with iron screw crank & golden wheel
      px(ctx, 5, 11 + j, 22, 20, '#381e0e');
      woodWall(ctx, 7, 13 + j, 18, 16, { base: '#b57b46', seam: '#6e4220', hi: '#d9a268', grain: '#945d2f' }, false, 4);
      px(ctx, 9, 18 + j, 14, 8, '#e5a92b');
      px(ctx, 10, 19 + j, 12, 3, '#ffe885');
      px(ctx, 14, 4 + j, 4, 9, '#32353b');
      px(ctx, 9, 4 + j, 14, 3, '#2d3036');
      px(ctx, 10, 5 + j, 12, 1, '#b8c0c8');
    } else {
      // Oak wine / preserves barrel with iron hoops
      pixelEllipse(ctx, 16, 19 + j, 11, 13, '#381e0e');
      pixelEllipse(ctx, 16, 19 + j, 10, 12, '#a86532');
      woodWall(ctx, 8, 9 + j, 16, 20, { base: '#a86532', seam: '#663818', hi: '#cf8b52', grain: '#874e24' }, true, 4);
      px(ctx, 6, 13 + j, 20, 3, '#3c414d'); px(ctx, 7, 14 + j, 18, 1, '#7d8594');
      px(ctx, 6, 23 + j, 20, 3, '#3c414d'); px(ctx, 7, 24 + j, 18, 1, '#7d8594');
      px(ctx, 14, 18 + j, 4, 4, '#c9382b');
    }
    return c;
  }

  // --- 32x32 Swaying Meadow Tall Grass ---
  function createTallGrass(season = 0, sway = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const s = sway ? 2 : 0;
    const blades = [[6, 16, 11], [12, 14, 13], [18, 15, 12], [24, 17, 10]];
    blades.forEach(([x, y, h], idx) => {
      px(ctx, x, y + h - 4, 3, 4, p.deep);
      px(ctx, x + Math.round(s * 0.5), y + 4, 3, h - 7, idx % 2 === 0 ? p.dark : p.mid);
      px(ctx, x + s, y, 2, 5, p.hi);
      px(ctx, x + s, y - 1, 1, 2, p.spark);
    });
    return c;
  }

  // --- 32x32 Tool Swing Sprites ---
  function createToolSwing(tool) {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    if (tool === 'water') {
      px(ctx, 8, 12, 16, 12, '#243440');
      px(ctx, 10, 14, 12, 8, '#4e96c9');
      px(ctx, 11, 14, 6, 4, '#9cd8f7');
      px(ctx, 22, 10, 7, 6, '#243440');
      px(ctx, 23, 11, 5, 4, '#88cef5');
      px(ctx, 4, 14, 5, 8, '#243440');
    } else {
      for (let i = 0; i < 16; i++) {
        px(ctx, 5 + i, 24 - i, 3, 3, '#3b2010');
        px(ctx, 6 + i, 24 - i, 1, 2, '#d49556');
      }
      px(ctx, 18, 4, 10, 8, '#2c3038');
      px(ctx, 19, 5, 8, 5, '#aeb6bf');
      px(ctx, 20, 5, 5, 2, '#eef2f5');
    }
    return c;
  }

  // --- 32x32 Plump, Richly Shaded Stardew Crops ---
  function createCropSprite(cropId, stage) {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    if (stage === 0) {
      [[8, 12], [20, 10], [14, 20], [22, 22], [9, 23]].forEach(([x, y]) => {
        px(ctx, x, y + 2, 3, 1, '#4a2b14');
        px(ctx, x, y, 3, 2, '#f5d99c');
        px(ctx, x, y, 1, 1, '#fff5d6');
      });
      return c;
    }
    if (stage === 1) {
      pixelEllipse(ctx, 16, 25, 6, 2, 'rgba(20, 26, 14, 0.25)');
      drawBlobCluster(ctx, [[12, 16, 4, 3], [20, 16, 4, 3], [16, 20, 2, 5]], '#1d401a', '#4da33b');
      pixelEllipse(ctx, 12, 15, 3, 2, '#83d65c');
      pixelEllipse(ctx, 20, 15, 3, 2, '#6dc24a');
      px(ctx, 11, 14, 2, 1, '#b6f086');
      return c;
    }
    if (stage === 2) {
      pixelEllipse(ctx, 16, 26, 10, 3, 'rgba(20, 26, 14, 0.25)');
      drawBlobCluster(ctx, [
        [16, 18, 9, 7], [10, 16, 6, 5], [22, 16, 6, 5], [16, 12, 6, 5]
      ], '#1b3d18', '#337d2d');
      pixelEllipse(ctx, 16, 15, 7, 5, '#54ad40');
      pixelEllipse(ctx, 14, 12, 5, 3, '#82d45b');
      px(ctx, 13, 11, 3, 1, '#b5f086');
      return c;
    }

    // Stage 3: Full Harvestable Plump Stardew Produce!
    pixelEllipse(ctx, 16, 27, 11, 3, 'rgba(20, 24, 12, 0.28)');
    if (cropId === 'turnip') {
      drawBlobCluster(ctx, [[12, 7, 5, 4], [20, 7, 5, 4], [16, 6, 5, 4]], '#1c4019', '#49a33b');
      pixelEllipse(ctx, 14, 5, 4, 2, '#85d663');
      drawBlobCluster(ctx, [[16, 19, 9, 8], [16, 24, 5, 4]], '#472245', '#f7f0e2');
      pixelEllipse(ctx, 16, 15, 8, 4, '#c472e0');
      pixelEllipse(ctx, 14, 14, 5, 2, '#e4b3f7');
      pixelEllipse(ctx, 19, 22, 4, 4, '#dfd2bc');
      px(ctx, 12, 18, 2, 4, '#ffffff');
    } else if (cropId === 'potato') {
      drawBlobCluster(ctx, [[16, 11, 10, 6], [10, 10, 6, 4], [22, 10, 6, 4]], '#1b3d18', '#449438');
      pixelEllipse(ctx, 14, 8, 6, 3, '#7cd15c');
      drawBlobCluster(ctx, [[11, 21, 6, 5], [21, 22, 6, 5]], '#4a2b14', '#c98e46');
      pixelEllipse(ctx, 10, 19, 4, 2, '#ebb973');
      pixelEllipse(ctx, 20, 20, 4, 2, '#e0ac63');
      px(ctx, 10, 22, 1, 1, '#6e4220'); px(ctx, 22, 23, 1, 1, '#6e4220');
    } else if (cropId === 'strawberry') {
      drawBlobCluster(ctx, [[16, 15, 11, 9], [10, 14, 6, 6], [22, 14, 6, 6]], '#1a3d18', '#3c8f35');
      pixelEllipse(ctx, 14, 11, 7, 4, '#6ec452');
      [[10, 19], [21, 20], [16, 12]].forEach(([bx, by]) => {
        drawBlobCluster(ctx, [[bx, by, 4, 5]], '#5e1418', '#e03138');
        px(ctx, bx - 1, by - 2, 2, 2, '#ff8588');
        px(ctx, bx + 1, by + 1, 1, 1, '#ffe899');
        px(ctx, bx - 1, by + 2, 1, 1, '#ffe899');
      });
    } else if (cropId === 'tomato') {
      drawBlobCluster(ctx, [[16, 15, 11, 10], [10, 13, 6, 6], [22, 14, 6, 6]], '#1a3d18', '#398732');
      pixelEllipse(ctx, 15, 10, 6, 4, '#64ba4c');
      [[10, 19], [22, 20], [16, 13]].forEach(([bx, by]) => {
        pixelEllipse(ctx, bx, by, 5, 5, '#5c1414');
        pixelEllipse(ctx, bx, by, 4, 4, '#e03128');
        px(ctx, bx - 2, by - 2, 2, 2, '#ff9c8f');
        px(ctx, bx, by - 3, 2, 1, '#2d7a2b');
      });
    } else if (cropId === 'corn') {
      drawBlobCluster(ctx, [[16, 15, 5, 12], [8, 16, 5, 4], [24, 17, 5, 4]], '#1c4019', '#499e3a');
      drawBlobCluster(ctx, [[16, 13, 5, 9]], '#78480d', '#eda024');
      pixelEllipse(ctx, 15, 12, 3, 7, '#ffe052');
      for (let ky = 8; ky <= 18; ky += 3) px(ctx, 13, ky, 6, 1, '#c97b12');
      px(ctx, 15, 7, 2, 6, '#fff8b8');
    } else if (cropId === 'melon') {
      // Iconic plump Stardew Melon with net-rib pattern!
      drawBlobCluster(ctx, [[16, 23, 12, 5]], '#1c4019', '#3f8a34');
      drawBlobCluster(ctx, [[16, 16, 10, 9]], '#2e4a14', '#7dc442');
      pixelEllipse(ctx, 15, 15, 8, 7, '#9ee05a');
      pixelEllipse(ctx, 13, 13, 5, 4, '#c7f285');
      px(ctx, 12, 12, 3, 2, '#edffc4');
      // Curved melon ribs
      [11, 16, 21].forEach(rx => px(ctx, rx, 9, 1, 14, '#5a962b'));
      px(ctx, 15, 4, 2, 4, '#477320'); px(ctx, 12, 4, 8, 2, '#5a8f28');
    } else if (cropId === 'pumpkin') {
      px(ctx, 14, 3, 4, 6, '#233b11'); px(ctx, 15, 4, 2, 4, '#62942c');
      drawBlobCluster(ctx, [[16, 18, 12, 9], [10, 18, 7, 8], [22, 18, 7, 8]], '#4f1e0a', '#d95814');
      pixelEllipse(ctx, 16, 18, 10, 8, '#eb721e');
      pixelEllipse(ctx, 16, 18, 5, 8, '#f79538');
      pixelEllipse(ctx, 15, 16, 3, 5, '#ffba61');
      px(ctx, 11, 11, 1, 14, '#a83c0c'); px(ctx, 21, 11, 1, 14, '#a83c0c');
    } else if (cropId === 'yam') {
      drawBlobCluster(ctx, [[16, 10, 10, 6]], '#1c4019', '#499c3c');
      pixelEllipse(ctx, 14, 8, 6, 3, '#7cd15c');
      drawBlobCluster(ctx, [[11, 21, 6, 5], [21, 22, 6, 5]], '#361347', '#8b32a8');
      pixelEllipse(ctx, 10, 19, 4, 2, '#c575e0');
      pixelEllipse(ctx, 20, 20, 4, 2, '#b362cf');
    } else if (cropId === 'winterherb') {
      drawBlobCluster(ctx, [[16, 18, 9, 8], [16, 11, 5, 6]], '#163850', '#2d8cc4');
      pixelEllipse(ctx, 16, 16, 7, 6, '#6dc8f2');
      px(ctx, 15, 6, 2, 10, '#e8f9ff');
      px(ctx, 10, 13, 4, 3, '#d8f4ff');
      px(ctx, 18, 13, 4, 3, '#d8f4ff');
    }
    return c;
  }

  // --- 32x32 Wild Herbs & Secret Woods Forage ---
  function createHerb(type) {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    if (type === 'truffle') {
      pixelEllipse(ctx, 16, 26, 9, 3, 'rgba(20, 18, 12, 0.28)');
      drawBlobCluster(ctx, [[16, 19, 9, 7], [11, 20, 5, 5], [21, 20, 5, 5]], '#2b1b14', '#5c3b28');
      pixelEllipse(ctx, 14, 16, 5, 3, '#85583c');
      px(ctx, 18, 18, 2, 2, '#3d2417');
      px(ctx, 12, 21, 2, 2, '#3d2417');
      px(ctx, 15, 14, 2, 1, '#a87856');
      return c;
    }
    if (type === 'forest_berry') {
      pixelEllipse(ctx, 16, 26, 9, 3, 'rgba(20, 26, 14, 0.25)');
      drawBlobCluster(ctx, [[16, 20, 10, 7], [10, 20, 5, 5], [22, 20, 5, 5]], '#183820', '#2e6e3c');
      drawBlobCluster(ctx, [[12, 17, 3, 3], [19, 16, 3, 3], [16, 21, 3, 3]], '#1e1645', '#5244b8');
      px(ctx, 11, 16, 1, 1, '#b8b2ff');
      px(ctx, 18, 15, 1, 1, '#b8b2ff');
      px(ctx, 15, 20, 1, 1, '#b8b2ff');
      return c;
    }
    const out = type === 'blue_herb' ? '#162c59' : type === 'red_herb' ? '#591224' : '#13422e';
    const col = type === 'blue_herb' ? '#3674d9' : type === 'red_herb' ? '#db355a' : '#26a668';
    const hi  = type === 'blue_herb' ? '#85bcff' : type === 'red_herb' ? '#ff8ca4' : '#7ef0b8';
    pixelEllipse(ctx, 16, 26, 9, 3, 'rgba(20, 26, 14, 0.25)');
    drawBlobCluster(ctx, [[16, 22, 6, 4]], '#1c4019', '#3b8c34');
    drawBlobCluster(ctx, [[16, 15, 9, 7], [10, 17, 5, 4], [22, 17, 5, 4]], out, col);
    pixelEllipse(ctx, 13, 13, 5, 3, hi);
    px(ctx, 20, 14, 3, 2, hi);
    if (type === 'heart_herb') {
      pixelEllipse(ctx, 16, 9, 3, 2, '#fff08a');
    }
    return c;
  }

  // --- HD Plump Animals ---
  function createChicken(frame = 0) {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    const bob = frame ? -2 : 0;
    pixelEllipse(ctx, 16, 27, 9, 3, 'rgba(20, 20, 12, 0.28)');
    // Feet
    px(ctx, 12, 24, 2, 4, '#d97706'); px(ctx, 18, 24, 2, 4, '#d97706');
    // Plump feathered body
    drawBlobCluster(ctx, [[15, 18 + bob, 9, 7], [19, 13 + bob, 6, 5]], '#3b2b22', '#fdf7ec');
    pixelEllipse(ctx, 15, 21 + bob, 7, 3, '#e0d4be');
    pixelEllipse(ctx, 13, 18 + bob, 5, 3, '#ede2ce'); // cute wing
    // Red comb & wattle
    drawBlobCluster(ctx, [[19, 7 + bob, 3, 2], [22, 8 + bob, 2, 2]], '#4a1414', '#db352c');
    // Beak & expressive eye
    px(ctx, 24, 13 + bob, 4, 3, '#3b2b22');
    px(ctx, 25, 14 + bob, 3, 2, '#f59e0b');
    px(ctx, 21, 12 + bob, 2, 2, '#241a14');
    px(ctx, 21, 12 + bob, 1, 1, '#ffffff');
    return c;
  }

  function createCow(frame = 0) {
    const c = makeCanvas(44, 36);
    const ctx = c.getContext('2d');
    const bob = frame ? -2 : 0;
    pixelEllipse(ctx, 22, 31, 16, 3, 'rgba(20, 20, 12, 0.28)');
    [9, 15, 25, 31].forEach(lx => {
      px(ctx, lx, 24, 4, 8, '#2d2622');
      px(ctx, lx + 1, 24, 2, 5, '#f7f1e3');
    });
    // Plump white body with spots
    drawBlobCluster(ctx, [[19, 17 + bob, 14, 9]], '#2d2622', '#faf4e8');
    pixelEllipse(ctx, 19, 22 + bob, 12, 3, '#dfd4be');
    pixelEllipse(ctx, 13, 15 + bob, 5, 4, '#363230');
    pixelEllipse(ctx, 24, 18 + bob, 5, 4, '#363230');
    // Cute head, pink snout, ears & horns
    drawBlobCluster(ctx, [[33, 14 + bob, 7, 7]], '#2d2622', '#faf4e8');
    pixelEllipse(ctx, 36, 18 + bob, 5, 3, '#f79eb0');
    px(ctx, 35, 18 + bob, 1, 2, '#b85c6c'); px(ctx, 38, 18 + bob, 1, 2, '#b85c6c');
    px(ctx, 31, 12 + bob, 2, 2, '#241a14'); px(ctx, 36, 12 + bob, 2, 2, '#241a14');
    px(ctx, 31, 12 + bob, 1, 1, '#ffffff'); px(ctx, 36, 12 + bob, 1, 1, '#ffffff');
    px(ctx, 29, 6 + bob, 2, 4, '#d4a373'); px(ctx, 36, 6 + bob, 2, 4, '#d4a373');
    return c;
  }

  function createDog(frame = 0) {
    const c = makeCanvas(36, 32);
    const ctx = c.getContext('2d');
    const wag = frame ? 2 : 0;
    pixelEllipse(ctx, 18, 27, 11, 3, 'rgba(20, 20, 12, 0.28)');
    // Wagging tail
    px(ctx, 3, 12 - wag, 6, 7, '#3d220e');
    px(ctx, 4, 13 - wag, 4, 5, '#e09138');
    // Body & paws
    drawBlobCluster(ctx, [[15, 19, 9, 6]], '#3d220e', '#e3943b');
    pixelEllipse(ctx, 15, 22, 8, 2, '#bd6e22');
    px(ctx, 9, 23, 4, 5, '#3d220e'); px(ctx, 10, 24, 2, 3, '#b86a1f');
    px(ctx, 19, 23, 4, 5, '#3d220e'); px(ctx, 20, 24, 2, 3, '#b86a1f');
    // Head, floppy ear, red collar & snout
    drawBlobCluster(ctx, [[25, 13, 7, 6]], '#3d220e', '#f2a94b');
    pixelEllipse(ctx, 21, 14, 3, 5, '#8f4d18');
    px(ctx, 19, 18, 9, 2, '#d63333');
    px(ctx, 26, 11, 2, 2, '#241a14'); px(ctx, 26, 11, 1, 1, '#ffffff');
    px(ctx, 31, 14, 2, 2, '#241a14');
    return c;
  }

  function createCat(frame = 0) {
    const c = makeCanvas(36, 32);
    const ctx = c.getContext('2d');
    const wag = frame ? 2 : 0;
    pixelEllipse(ctx, 18, 27, 10, 3, 'rgba(20, 20, 12, 0.28)');
    // Curved calico tail
    px(ctx, 4, 10 - wag, 4, 10, '#3d2416');
    px(ctx, 5, 11 - wag, 2, 8, '#f5f0e4');
    px(ctx, 5, 11 - wag, 2, 3, '#d97b34');
    // Calico body
    drawBlobCluster(ctx, [[16, 20, 8, 5]], '#3d2416', '#f7f2e8');
    pixelEllipse(ctx, 14, 18, 4, 3, '#d97b34');
    pixelEllipse(ctx, 19, 21, 3, 2, '#4a3a30');
    px(ctx, 10, 23, 3, 5, '#3d2416'); px(ctx, 11, 24, 1, 3, '#f7f2e8');
    px(ctx, 19, 23, 3, 5, '#3d2416'); px(ctx, 20, 24, 1, 3, '#f7f2e8');
    // Head + pointy ears + red bell collar
    drawBlobCluster(ctx, [[25, 14, 6, 5]], '#3d2416', '#f7f2e8');
    px(ctx, 21, 7, 3, 4, '#3d2416'); px(ctx, 22, 8, 1, 2, '#d97b34');
    px(ctx, 26, 7, 3, 4, '#3d2416'); px(ctx, 27, 8, 1, 2, '#4a3a30');
    px(ctx, 20, 18, 8, 2, '#d64545');
    px(ctx, 25, 19, 2, 2, '#f5cc45');
    px(ctx, 26, 13, 2, 2, '#2b4a26'); px(ctx, 26, 13, 1, 1, '#ffffff');
    px(ctx, 30, 15, 2, 1, '#f29ea6');
    return c;
  }

  function createTurtle(frame = 0) {
    const c = makeCanvas(36, 32);
    const ctx = c.getContext('2d');
    const step = frame ? 1 : 0;
    pixelEllipse(ctx, 18, 27, 11, 3, 'rgba(20, 20, 12, 0.28)');
    // Legs
    px(ctx, 9 + step, 22, 4, 5, '#2b3d1e'); px(ctx, 10 + step, 23, 2, 3, '#72a854');
    px(ctx, 20 - step, 22, 4, 5, '#2b3d1e'); px(ctx, 21 - step, 23, 2, 3, '#72a854');
    // Domed shell
    drawBlobCluster(ctx, [[16, 19, 10, 7]], '#2b3d1e', '#4f7a38');
    pixelEllipse(ctx, 16, 17, 7, 4, '#6ea34e');
    px(ctx, 13, 15, 6, 1, '#3b5c29');
    px(ctx, 11, 19, 10, 1, '#3b5c29');
    px(ctx, 16, 14, 1, 7, '#3b5c29');
    px(ctx, 8, 22, 16, 2, '#d4b876');
    // Head peeking out
    drawBlobCluster(ctx, [[27, 18 - step, 5, 4]], '#2b3d1e', '#7db55c');
    px(ctx, 28, 17 - step, 2, 2, '#1f2618'); px(ctx, 28, 17 - step, 1, 1, '#ffffff');
    return c;
  }

  // --- 32x44 本家スタバレ風ドット絵キャラクター（外側白目＋内側色付き虹彩＋自然な頭身） ---
  function createPerson(opts, dir = 'down', frame = 0) {
    const c = makeCanvas(32, 44);
    const ctx = c.getContext('2d');
    const walk = frame === 1;
    const bob = walk ? -1 : 0;

    // 左向きは右向きを左右反転して美しく対称に描画
    if (dir === 'left') {
      const tmp = createPerson(opts, 'right', frame);
      ctx.save();
      ctx.translate(32, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
      return c;
    }

    const pal = {
      O: opts.outline || '#472816', // キャラごとの濃い同系色輪郭（黒禁止）
      u: opts.skinO || '#875438',   // 肌まわりのやさしいセルアウト輪郭
      S: opts.skin || '#f2c9a0',    // 肌A/B/C
      s: opts.skinSh || '#d19a6e',  // 肌影
      h: opts.skinHi || '#ffe9c9',  // 肌ハイライト
      E: '#3d2315', // 上まぶた・まつ毛ライン
      W: '#f5f2ea', // 自然なオフホワイト白目
      I: opts.eyeColor || '#2e4a68', // キャラごとの色付き虹彩
      F: opts.beard ? (opts.hair || '#6b4a2e') : (opts.skinSh || '#d19a6e'), // ゴランの自然な顎ひげ
      H: opts.hair || '#6b4a2e',
      L: opts.hairHi || '#965c34',
      D: opts.hairSh || '#472612',
      C: opts.shirt || '#d44b38',
      c: opts.shirtSh || '#962b1d',
      T: opts.collar || '#fff6e4',
      P: opts.pants || '#426ea8',
      p: opts.pantsSh || '#284875',
      G: '#f7d259',
      K: '#784627',
      k: '#4f2b16',
      A: opts.hat || opts.hair || '#e6bc58',
      a: opts.hatHi || opts.hairHi || '#fae48c',
      d: opts.hatSh || '#b58430',
      R: opts.ribbon || opts.shirt || '#c94032'
    };

    // 足元のやわらかい落陰影
    pixelEllipse(ctx, 16, 40, 8, 2.4, 'rgba(0, 0, 0, 0.22)');

    const ox = 4;
    const oy = 6 + bob;
    const hatStyle = opts.hatStyle || (opts.hat ? 'straw' : null);
    const outfit = opts.outfit || (opts.overalls ? 'overalls' : 'tunic');

    // 帽子・頭頂部の共通グリッド（24列）
    const topRows = hatStyle === 'straw' ? [
      '........................',
      '........OOOOOOOO........',
      '......OOAAaaaaAAOO......',
      '.....OAAaaaaaaaaAAO.....',
      '.....OAAAAAAAAAAAAO.....',
      '....OORRRRRRRRRRRROO....',
      '...OAAARRRRRRRRRRAAAO...',
      '..OAAAAaaaaaaaaaaAAAAO..',
      '..OddddddddddddddddddO..'
    ] : hatStyle === 'cap' ? [
      '........................',
      '........................',
      '.......OOOOOOOOOO.......',
      '.....OOAAAaaaaAAAOO.....',
      '....OAAaaaaaaaaaaAAO....',
      '....OAAAAAAAAAAAAAAO....',
      '....OAAARRRGGRRRAAAO....',
      '...OAAAAAAAAAAAAAAAAO...',
      '...OddddddddddddddddO...'
    ] : [
      '........................',
      '........................',
      '........OOOOOOOO........',
      '......OOHHLLLLHHOO......',
      '.....OHHLLLLLLLLHHO.....',
      '....OHHLLHHHHHHLLHHO....',
      '...OHHHHHHHHHHHHHHHHO...',
      '...OHHHHLLHHHHLLHHHHO...',
      '...OHHDHHHHHHHHHHDHHO...'
    ];

    if (dir === 'down') {
      // ロングヘアの背後ボリューム
      if (opts.longHair) {
        drawGrid(ctx, [
          '...OOHH..........HHOO...',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '..OHHDH..........HDHHO..',
          '...OHDH..........HDHO...',
          '...OHDH..........HDHO...',
          '....OO............OO....'
        ], pal, ox, oy + 10);
      }

      // 胴体（衣装バリエーション）
      const bodyRows = outfit === 'overalls' ? [
        '......OOCCTTTTCCOO......',
        '.....OCCCCTTTTCCCCO.....',
        '....OCCOPCCCCCCPOCCO....',
        '....OCCOGPPPPPPGOCCO....',
        '....OCCOPPPPPPPPOCCO....',
        '....OSSOPPPPPPPPOSSO....',
        '.....OOOPPPPPPPPOOO.....',
        '.......OPPPppPPPO.......',
        '.......OPPPppPPPO.......'
      ] : outfit === 'apron' ? [
        '......OOCCTTTTCCOO......',
        '.....OCCCCTTTTCCCCO.....',
        '....OCCOCCTTTTCCOCCO....',
        '....OCCOCCCCCCCCOCCO....',
        '....OCCOCCTTTTCCOCCO....',
        '....OSSOPTTTTTTPOSSO....',
        '.....OOOPTTTTTTPOOO.....',
        '......OPPPTTTTPPPO......',
        '......OPppTTTTppPO......'
      ] : outfit === 'sailor' ? [
        '......OOCCTTTTCCOO......',
        '.....OCCCCTTTTCCCCO.....',
        '....OCCOTTTTTTTTOCCO....',
        '....OCCOCCTTTTCCOCCO....',
        '....OCCOCCCRRCCCOCCO....',
        '....OSSOCCCTTTTCOSSO....',
        '.....OOOPPPPPPPPOOO.....',
        '......OPPPPPPPPPPO......',
        '......OPpPPppPPpPO......'
      ] : [
        '......OOCCTTTTCCOO......',
        '.....OCCCCTTTTCCCCO.....',
        '....OCCOCCTTTTCCOCCO....',
        '....OCCOCCCGGCCCOCCO....',
        '....OCCOCCCCCCCCOCCO....',
        '....OSSOccGGGGccOSSO....',
        '.....OOOPPPPPPPPOOO.....',
        '.......OPPPppPPPO.......',
        '.......OPPPppPPPO.......'
      ];
      drawGrid(ctx, bodyRows, pal, ox, oy + 19);

      // 脚と可愛い小さなブーツ（歩行時は片足ずつトコトコ）
      const legRows = walk ? [
        '.......OPpOOOpPPO.......',
        '.......OKkOOOpPPO.......',
        '.......OkkOOOKKkO.......',
        '........OO..OkkkO.......',
        '.............OOO........'
      ] : [
        '.......OPpOOOpPPO.......',
        '.......OKkOOOkKKO.......',
        '.......OKkOOOkKKO.......',
        '.......OkkOOOkKkO.......',
        '........OOO..OOO........'
      ];
      drawGrid(ctx, legRows, pal, ox, 6 + 28);

      // 正面の顔（本家スタバレ仕様：前髪落ち影＋外側白目＆内側色付き虹彩＋すっきり顎）
      const faceRows = [
        '....OOHHHHLLLLHHHHOO....',
        '....OHHHDHHLLHHDHHHO....',
        '....OHDHsshhhhssHDHO....',
        '....uHSEEESSSSEEESHu....',
        '....uHSWIISSSSIIWSHu....',
        '....uHSWIISSSSIIWSHu....',
        '.....uSSSSSSSSSSSSu.....',
        '.....uSsSSSSSSSSsSu.....',
        '......uSssSSSSssSu......',
        '.......uuFFFFFFuu.......'
      ];
      drawGrid(ctx, faceRows, pal, ox, oy + 9);
      drawGrid(ctx, topRows, pal, ox, oy);

      // チェンさんのスリムなメガネ表現
      if (opts.glasses) {
        px(ctx, ox + 6, oy + 20, 5, 1, '#5e3c24');
        px(ctx, ox + 13, oy + 20, 5, 1, '#5e3c24');
        px(ctx, ox + 11, oy + 21, 2, 1, '#5e3c24');
      }
      // ミラベルさんの可愛いリボンアクセ
      if (!hatStyle && opts.ribbon) {
        px(ctx, ox + 15, oy + 4, 4, 3, pal.O);
        px(ctx, ox + 16, oy + 5, 2, 1, pal.R);
        px(ctx, ox + 17, oy + 4, 1, 2, pal.G);
      }

    } else if (dir === 'up') {
      // 後ろ向きの胴体
      const backBody = outfit === 'overalls' ? [
        '......OOCCCCCCCCOO......',
        '.....OCCCCCCCCCCCCO.....',
        '....OCCOPCCCCCCPOCCO....',
        '....OCCOPPPPPPPPOCCO....',
        '....OCCOPPPPPPPPOCCO....',
        '....OSSOPPPPPPPPOSSO....',
        '.....OOOPPPPPPPPOOO.....',
        '.......OPPPppPPPO.......',
        '.......OPPPppPPPO.......'
      ] : outfit === 'apron' ? [
        '......OOCCCCCCCCOO......',
        '.....OCCCCCCCCCCCCO.....',
        '....OCCOCCCCCCCCOCCO....',
        '....OCCOCCTTTTCCOCCO....',
        '....OCCOCCTTTCCCOCCO....',
        '....OSSOPPPPPPPPOSSO....',
        '.....OOOPPPPPPPPOOO.....',
        '......OPPPPPPPPPPO......',
        '......OPppPPPPppPO......'
      ] : outfit === 'sailor' ? [
        '......OOTTTTTTTTOO......',
        '.....OOTTTTTTTTTTOO.....',
        '....OCCOTTTTTTTTOCCO....',
        '....OCCOCCCCCCCCOCCO....',
        '....OCCOCCCCCCCCOCCO....',
        '....OSSOPPPPPPPPOSSO....',
        '.....OOOPPPPPPPPOOO.....',
        '......OPPPPPPPPPPO......',
        '......OPpPPppPPpPO......'
      ] : [
        '......OOCCCCCCCCOO......',
        '.....OCCCCCCCCCCCCO.....',
        '....OCCOCCCCCCCCOCCO....',
        '....OCCOCCCCCCCCOCCO....',
        '....OCCOCCCCCCCCOCCO....',
        '....OSSOccccccCcOSSO....',
        '.....OOOPPPPPPPPOOO.....',
        '.......OPPPppPPPO.......',
        '.......OPPPppPPPO.......'
      ];
      drawGrid(ctx, backBody, pal, ox, oy + 19);

      const legRows = walk ? [
        '.......OPpOOOpPPO.......',
        '.......OPpOOOKkKO.......',
        '.......OKkOOOkKkO.......',
        '.......OkkO..OOO........',
        '........OO..............'
      ] : [
        '.......OPpOOOpPPO.......',
        '.......OKkOOOkKKO.......',
        '.......OKkOOOkKKO.......',
        '.......OkkOOOkKkO.......',
        '........OOO..OOO........'
      ];
      drawGrid(ctx, legRows, pal, ox, 6 + 28);

      // 後ろ頭（ふんわり丸い髪）
      const backHead = [
        '...OOHHHHLLLLLLHHHHOO...',
        '...OHHHLLLLLLLLLLHHHO...',
        '...OHHHHHHHHHHHHHHHHO...',
        '...OHHHLHHHHHHHHHLHHO...',
        '...OHHHHHHHHHHHHHHHHO...',
        '...OHHDHHHHHHHHHHDHHO...',
        '....OHDDHHHHHHHHDDHO....',
        '.....OODDDDDDDDDDOO.....',
        '.......OOOOOOOOOO.......'
      ];
      drawGrid(ctx, backHead, pal, ox, oy + 9);
      if (opts.longHair) {
        drawGrid(ctx, [
          '...OHHHLHHHHHHHHHLHHO...',
          '...OHHDHHHHHHHHHHDHHO...',
          '...OHDDHHHHHHHHHHDDHO...',
          '....OOHDDHHHHHHDDHOO....',
          '......OODDDDDDDDOO......',
          '........OOOOOOOO........'
        ], pal, ox, oy + 17);
      }
      drawGrid(ctx, topRows, pal, ox, oy);

    } else {
      // 横向き（右向き）：本家スタバレ風横顔（後ろ側白目＋前側色付き虹彩）
      const sideBody = walk ? [
        '........OOCCTTTCCO......',
        '.......OCCCCTTTCCCO.....',
        '......OCCCCOPPPPCCO.....',
        '.....OCCCOCcOGPPPPO.....',
        '.....OCCCOCCOPPPPPO.....',
        '......OSSOCcOPPPPPO.....',
        '.......OOOOPPPPPPPO.....',
        '........OPPPppPPPPPO....',
        '.......OPPP..ppPPPO.....'
      ] : [
        '........OOCCTTTCCO......',
        '.......OCCCCTTTCCCO.....',
        '.......OCCCOPPPPPPO.....',
        '.......OCcCOGPPPPPO.....',
        '.......OCCOOPPPPPPO.....',
        '.......OSSOOPPPPPPO.....',
        '........OOOPPPPPPPO.....',
        '........OPPPppPPPPO.....',
        '........OPPPppPPPPO.....'
      ];
      drawGrid(ctx, sideBody, pal, ox, oy + 19);

      const sideLegs = walk ? [
        '......OPppO..OpPPO......',
        '.....OKkkO....OKKkO.....',
        '.....OkkkO....OkkkO.....',
        '......OOO......OOO......',
        '........................'
      ] : [
        '........OPpOOOpPO.......',
        '........OKkOOOKkO.......',
        '........OKkOOOKkO.......',
        '........OkkOOOkkO.......',
        '.........OOO..OO........'
      ];
      drawGrid(ctx, sideLegs, pal, ox, 6 + 28);

      // スタバレ風のすっきりした横顔
      const sideHead = [
        '....OOHHHHLLLLHHHO......',
        '....OHHHLLHHHHHSShu.....',
        '...OHHHLHHHHHHSShhu.....',
        '...OHHHHHHHHHSSEEEu.....',
        '...OHDHHHHHHHSSWIIu.....',
        '...OHDHHHSHHHSSWIIu.....',
        '....OOHHHDDHHSSSSSu.....',
        '.....OOHDDHHsSSSSSu.....',
        '.......OOuHssSSSSu......',
        '.........uuFFFFFu.......'
      ];
      drawGrid(ctx, sideHead, pal, ox, oy + 9);

      if (opts.longHair) {
        drawGrid(ctx, [
          '..OHHDH.................',
          '..OHHDHH................',
          '..OHHDDH................',
          '...OHDDH................',
          '...OODDO................',
          '....OOO.................'
        ], pal, ox, oy + 16);
      }

      // 横向き帽子（キャップはツバが右へ伸びる）
      const sideTop = hatStyle === 'cap' ? [
        '........................',
        '........................',
        '.......OOOOOOOOOO.......',
        '.....OOAAAaaaaAAAOO.....',
        '....OAAaaaaaaaaaaAAO....',
        '....OAAAAAAAAAAAAAAO....',
        '....OAAAAAAAAARRRRAAO...',
        '...OAAAAAAAAAAAAAAAAAO..',
        '...OdddddddddddddddddO..'
      ] : topRows;
      drawGrid(ctx, sideTop, pal, ox, oy);
    }

    // 固有シルエット要素（仕様書 3-4：シルエットだけで誰か判別できる小物）
    if (opts.prop && dir === 'down') {
      const O2 = pal.O;
      if (opts.prop === 'belt') {
        // ゴラン：腰の道具ベルト＋黄色い巻尺
        px(ctx, 10, 29 + bob, 12, 3, O2);
        px(ctx, 11, 30 + bob, 10, 1, '#5e3b1f');
        px(ctx, 19, 29 + bob, 4, 4, O2);
        px(ctx, 20, 30 + bob, 2, 2, '#facc15');
      } else if (opts.prop === 'pack') {
        // チェン：左右にはみ出す大きな行商人背負い袋
        px(ctx, 2, 19 + bob, 5, 11, O2);
        px(ctx, 3, 20 + bob, 3, 9, '#b57b3c');
        px(ctx, 25, 19 + bob, 5, 11, O2);
        px(ctx, 26, 20 + bob, 3, 9, '#b57b3c');
        px(ctx, 3, 21 + bob, 2, 3, '#e8bc72');
      } else if (opts.prop === 'bucket') {
        // ミラ：手に持ったミルクバケツ
        px(ctx, 23, 28 + bob, 6, 7, O2);
        px(ctx, 24, 29 + bob, 4, 5, '#cbd5e1');
        px(ctx, 24, 29 + bob, 4, 2, '#fffdf5');
      } else if (opts.prop === 'rod') {
        // リリィ：肩から斜めに伸びる釣竿
        for (let i = 0; i < 11; i++) {
          px(ctx, 22 + Math.floor(i * 0.6), 24 - i + bob, 2, 2, O2);
          px(ctx, 22 + Math.floor(i * 0.6), 24 - i + bob, 1, 1, '#d9a452');
        }
        px(ctx, 28, 14 + bob, 1, 8, '#e0f2fe');
      } else if (opts.prop === 'staff') {
        // リリア：森の薬草師の細い魔法の杖＋光る葉宝石
        px(ctx, 25, 15 + bob, 3, 22, O2);
        px(ctx, 26, 16 + bob, 1, 20, '#8f623d');
        px(ctx, 24, 12 + bob, 5, 5, O2);
        px(ctx, 25, 13 + bob, 3, 3, '#6ee7b7');
        px(ctx, 26, 13 + bob, 1, 1, '#ecfdf5');
      } else if (opts.prop === 'forge') {
        // レン：前掛けの赤い炎マーク
        px(ctx, 14, 28 + bob, 4, 5, O2);
        px(ctx, 15, 29 + bob, 2, 3, '#f97316');
        px(ctx, 15, 30 + bob, 2, 1, '#fef08a');
      }
    }

    return c;
  }

  // --- 24x24 Crisp Stardew Pixel-Art UI Icons ---
  function createUIIcon(id) {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d');
    const O = '#381c0c';
    if (id === 'hoe') {
      for (let i = 0; i < 13; i++) {
        px(ctx, 3 + i, 18 - i, 3, 3, O);
        px(ctx, 4 + i, 18 - i, 1, 2, '#d49556');
      }
      px(ctx, 12, 2, 9, 7, O);
      px(ctx, 13, 3, 7, 5, '#aeb6bf');
      px(ctx, 14, 3, 4, 2, '#f0f4f7');
    } else if (id === 'water') {
      px(ctx, 6, 9, 12, 10, O);
      px(ctx, 7, 10, 10, 8, '#468ec4');
      px(ctx, 8, 10, 5, 4, '#9cd8f7');
      px(ctx, 17, 7, 5, 5, O); px(ctx, 18, 8, 3, 3, '#9cd8f7');
      px(ctx, 3, 10, 4, 7, O); px(ctx, 4, 11, 2, 5, '#76bae8');
      px(ctx, 19, 3, 3, 3, '#62ccf5');
    } else if (id === 'seed') {
      px(ctx, 4, 5, 16, 16, O);
      px(ctx, 6, 6, 12, 14, '#d9a868');
      px(ctx, 6, 6, 12, 3, '#f2cd94');
      px(ctx, 7, 3, 10, 3, O); px(ctx, 8, 4, 8, 1, '#c49152');
      pixelEllipse(ctx, 12, 14, 4, 4, '#398a32');
      pixelEllipse(ctx, 11, 12, 2, 2, '#8ae065');
    } else if (id === 'fertilizer') {
      px(ctx, 4, 5, 16, 16, O);
      px(ctx, 6, 6, 12, 14, '#e0a534');
      px(ctx, 7, 7, 10, 12, '#f5cf5b');
      px(ctx, 11, 8, 2, 8, '#fffce0');
      px(ctx, 8, 11, 8, 2, '#fffce0');
    } else if (id === 'bag') {
      px(ctx, 4, 6, 16, 15, O);
      px(ctx, 7, 3, 10, 4, O);
      px(ctx, 6, 7, 12, 13, '#c73e2e');
      px(ctx, 6, 7, 12, 5, '#e35c4b');
      px(ctx, 7, 14, 10, 5, '#96281c');
      px(ctx, 10, 11, 4, 4, '#f7d154');
    } else if (id === 'coin') {
      pixelEllipse(ctx, 12, 12, 9, 9, O);
      pixelEllipse(ctx, 12, 12, 8, 8, '#e59c24');
      pixelEllipse(ctx, 11, 11, 6, 6, '#f7cf54');
      pixelEllipse(ctx, 10, 9, 3, 3, '#fff5b8');
      px(ctx, 11, 7, 2, 10, '#c27512');
    } else if (id === 'heart') {
      drawBlobCluster(ctx, [[8, 9, 4, 4], [16, 9, 4, 4], [12, 14, 6, 5]], O, '#e0353b');
      px(ctx, 6, 8, 3, 2, '#ff9c9e');
    } else if (id === 'food') {
      drawBlobCluster(ctx, [[12, 14, 8, 7], [12, 9, 5, 5]], O, '#fffdf5');
      px(ctx, 8, 15, 8, 5, '#223026');
    } else if (id === 'craft') {
      px(ctx, 3, 11, 18, 6, O); px(ctx, 6, 17, 12, 4, O);
      px(ctx, 4, 12, 16, 4, '#858e99'); px(ctx, 7, 17, 10, 3, '#5c626b');
      px(ctx, 8, 3, 8, 6, O); px(ctx, 9, 4, 6, 4, '#de8f49');
      px(ctx, 11, 8, 2, 4, '#c4864b');
    } else if (id === 'dev') {
      for (let i = 0; i < 12; i++) { px(ctx, 4 + i, 18 - i, 3, 3, O); px(ctx, 5 + i, 18 - i, 1, 2, '#d49556'); }
      px(ctx, 10, 3, 11, 6, O); px(ctx, 11, 4, 9, 4, '#5fa3de');
    } else if (id === 'shop') {
      px(ctx, 3, 4, 18, 17, O);
      px(ctx, 5, 12, 14, 7, '#c4864b');
      for (let x = 5; x < 19; x += 3) px(ctx, x, 6, 3, 6, ((x - 5) / 3) % 2 === 0 ? '#d93829' : '#fff6dc');
    } else if (id === 'cook') {
      pixelEllipse(ctx, 10, 12, 7, 7, O);
      pixelEllipse(ctx, 10, 12, 6, 6, '#4a505c');
      px(ctx, 16, 15, 6, 4, O); px(ctx, 17, 16, 4, 2, '#9e6030');
      pixelEllipse(ctx, 10, 12, 4, 4, '#fffdf5');
      pixelEllipse(ctx, 11, 12, 2, 2, '#f5c84b');
    } else if (id === 'book') {
      px(ctx, 3, 3, 18, 18, O);
      px(ctx, 4, 4, 16, 16, '#8f4422');
      px(ctx, 6, 6, 12, 12, '#f8e6b8');
      px(ctx, 11, 6, 2, 12, '#b87c3c');
      px(ctx, 7, 9, 3, 1, '#5c341a'); px(ctx, 14, 9, 3, 1, '#5c341a');
      px(ctx, 7, 13, 3, 1, '#5c341a'); px(ctx, 14, 13, 3, 1, '#5c341a');
    } else if (id === 'map') {
      px(ctx, 3, 4, 18, 16, O);
      px(ctx, 5, 6, 14, 12, '#edd59c');
      px(ctx, 6, 7, 5, 10, '#62a842'); px(ctx, 11, 7, 3, 10, '#3a91c2'); px(ctx, 14, 7, 4, 10, '#7cb548');
      px(ctx, 9, 11, 3, 3, '#d93829');
    } else if (id === 'bgm') {
      px(ctx, 9, 3, 10, 4, O); px(ctx, 9, 6, 3, 11, O); px(ctx, 16, 6, 3, 10, O);
      pixelEllipse(ctx, 8, 17, 3, 2, O); pixelEllipse(ctx, 15, 16, 3, 2, O);
      px(ctx, 7, 16, 2, 2, '#4ba3db'); px(ctx, 14, 15, 2, 2, '#4ba3db');
      px(ctx, 10, 4, 8, 2, '#7bc8f2');
    } else if (id === 'board') {
      px(ctx, 3, 3, 18, 18, O); px(ctx, 5, 5, 14, 14, '#b57b46');
      px(ctx, 7, 7, 10, 10, '#fff7dc'); px(ctx, 11, 6, 2, 2, '#d93829');
    } else if (id === 'shrine') {
      pixelEllipse(ctx, 12, 14, 6, 6, '#1a4220');
      pixelEllipse(ctx, 12, 14, 5, 5, '#72e35e');
      pixelEllipse(ctx, 11, 12, 2, 2, '#c8ff9e');
      px(ctx, 11, 5, 2, 4, '#3c8c35');
      px(ctx, 10, 14, 1, 2, '#182b18'); px(ctx, 14, 14, 1, 2, '#182b18');
    } else if (id === 'tv') {
      px(ctx, 3, 6, 18, 14, O); px(ctx, 5, 8, 14, 10, '#7d4d2c');
      px(ctx, 6, 9, 10, 8, '#5eb5e6'); px(ctx, 7, 10, 4, 3, '#d4f2ff');
      px(ctx, 8, 3, 2, 3, '#575c63'); px(ctx, 14, 3, 2, 3, '#575c63');
    } else if (id === 'pickaxe') {
      for (let i = 0; i < 12; i++) { px(ctx, 4 + i, 18 - i, 3, 3, O); px(ctx, 5 + i, 18 - i, 1, 2, '#d49556'); }
      px(ctx, 9, 3, 12, 4, O); px(ctx, 16, 4, 4, 9, O);
      px(ctx, 10, 4, 10, 2, '#b8c0c8'); px(ctx, 17, 5, 2, 7, '#b8c0c8');
    }
    return c;
  }

  // --- 64x64 ネイティブ解像度・斜め向き（3/4アングル）スタバレ風住人ポートレート（5表情差分対応） ---
  function createPortrait(id, mood = 'normal') {
    const c = makeCanvas(64, 64);
    const ctx = c.getContext('2d');

    const cfg = {
      goran: {
        bgTop: '#dcebc6', bgBot: '#bfd4a1', bgGlow: '#f2f7e4',
        shirt: '#7a4a2e', shirtHi: '#a36844', shirtSh: '#4f2e1b', collar: '#d9c2a3', suspenders: '#3e2a1a',
        hair: '#6b4a2e', hairHi: '#966b47', hairSh: '#472e1a',
        irisDark: '#59361c', irisLight: '#9e6835',
        hat: '#5d753b', hatHi: '#85a356', hatSh: '#3d4f25', ribbon: '#4a2e19',
        hatStyle: 'cap', beard: true
      },
      chen: {
        bgTop: '#f8ebd0', bgBot: '#e3ca9b', bgGlow: '#fff7e6',
        shirt: '#c9a15e', shirtHi: '#e6c380', shirtSh: '#8f6c34', collar: '#3b2416',
        hair: '#2e2620', hairHi: '#574a40', hairSh: '#1a140f',
        irisDark: '#473624', irisLight: '#856746',
        hat: '#a84a3e', hatHi: '#cf6b5d', hatSh: '#752d24', ribbon: '#f5cc53',
        hatStyle: 'cap', glasses: true
      },
      mirabelle: {
        bgTop: '#dcf2e6', bgBot: '#b2dec7', bgGlow: '#f0fbf5',
        shirt: '#3f6b5a', shirtHi: '#5e947f', shirtSh: '#26473a', collar: '#fff7e8',
        hair: '#a8763e', hairHi: '#d49f61', hairSh: '#734d22',
        irisDark: '#266140', irisLight: '#5ab87c',
        ribbon: '#f56e98', hatStyle: null, longHair: true, lashes: true, rosy: true
      },
      lily: {
        bgTop: '#d9effc', bgBot: '#b0d8f2', bgGlow: '#edf8ff',
        shirt: '#3e5a7a', shirtHi: '#6083ab', shirtSh: '#253952', collar: '#ffffff',
        hair: '#c9a15e', hairHi: '#ebd094', hairSh: '#947034',
        irisDark: '#24588a', irisLight: '#5ea9e6',
        hat: '#f7f2e6', hatHi: '#ffffff', hatSh: '#cfc4ad', ribbon: '#3e5a7a',
        hatStyle: 'straw', longHair: true, lashes: true, rosy: true
      },
      lilia: {
        bgTop: '#ebe3f7', bgBot: '#cabce6', bgGlow: '#f7f3fc',
        shirt: '#8a6ba0', shirtHi: '#ad8ec4', shirtSh: '#593f6e', collar: '#e8f7e4',
        hair: '#7a6a9a', hairHi: '#a796c9', hairSh: '#4e406b',
        irisDark: '#4f367d', irisLight: '#9774d4',
        ribbon: '#f2a2c4', hatStyle: null, longHair: true, lashes: true, rosy: true
      },
      ren: {
        bgTop: '#f5e2de', bgBot: '#d9bab4', bgGlow: '#fcf2f0',
        shirt: '#a84a3e', shirtHi: '#cf6b5d', shirtSh: '#6e2a22', collar: '#3b2416',
        hair: '#8a3e2e', hairHi: '#b85c48', hairSh: '#592318',
        irisDark: '#7a4a2e', irisLight: '#c4804d',
        ribbon: '#a84a3e', hatStyle: null
      }
    }[id] || {
      bgTop: '#f8ebd0', bgBot: '#e3ca9b', bgGlow: '#fff7e6',
      shirt: '#d44b38', shirtHi: '#eb705e', shirtSh: '#962b1d', collar: '#fff7e8',
      hair: '#693d20', hairHi: '#965c34', hairSh: '#472612',
      irisDark: '#2f547d', irisLight: '#5e8fc2',
      hat: '#e6bc58', hatHi: '#fae48c', hatSh: '#b58430', ribbon: '#c94032',
      hatStyle: 'straw'
    };

    const O = '#4f2c19';     // 温かみのある焦げ茶アウトライン
    const skinO = '#7d4b30'; // 肌専用の自然な輪郭色
    const skin = '#f5c79c';
    const skinHi = '#ffe3c4';
    const skinSh = '#dfa275';
    const skinDeep = '#c48156';

    // スパン配列から滑らかな1px輪郭＋塗りを描画するヘルパー
    function fillSpans(startY, spans, col) {
      ctx.fillStyle = col;
      for (let i = 0; i < spans.length; i++) {
        const [x0, x1] = spans[i];
        ctx.fillRect(x0, startY + i, x1 - x0 + 1, 1);
      }
    }
    function outlineSpans(startY, spans, col) {
      ctx.fillStyle = col;
      for (let i = 0; i < spans.length; i++) {
        const [x0, x1] = spans[i];
        const y = startY + i;
        ctx.fillRect(x0 - 1, y, 1, 1);
        ctx.fillRect(x1 + 1, y, 1, 1);
        if (i === 0) ctx.fillRect(x0, y - 1, x1 - x0 + 1, 1);
        if (i === spans.length - 1) ctx.fillRect(x0, y + 1, x1 - x0 + 1, 1);
        if (i > 0) {
          const [px0, px1] = spans[i - 1];
          if (x0 < px0) ctx.fillRect(x0, y - 1, px0 - x0, 1);
          if (x1 > px1) ctx.fillRect(px1 + 1, y - 1, x1 - px1, 1);
        }
        if (i < spans.length - 1) {
          const [nx0, nx1] = spans[i + 1];
          if (x0 < nx0) ctx.fillRect(x0, y + 1, nx0 - x0, 1);
          if (x1 > nx1) ctx.fillRect(nx1 + 1, y + 1, x1 - nx1, 1);
        }
      }
    }

    // 1. やさしい背景グラデーション＋やわらかい光
    px(ctx, 0, 0, 64, 34, cfg.bgTop);
    ditherRect(ctx, 0, 28, 64, 10, cfg.bgBot, 2, 0);
    px(ctx, 0, 36, 64, 28, cfg.bgBot);
    pixelEllipse(ctx, 32, 26, 22, 18, cfg.bgGlow);
    px(ctx, 0, 0, 64, 1, 'rgba(255,252,240,0.45)');
    px(ctx, 0, 0, 1, 64, 'rgba(255,252,240,0.45)');

    // 2. ロングヘアの後ろ髪（3/4アングルで両肩に流れるシルエット）
    if (cfg.longHair) {
      const backHair = [
        [15, 45], [14, 46], [13, 47], [13, 48], [12, 48], [12, 49], [12, 49], [12, 49],
        [12, 49], [13, 49], [13, 49], [13, 48], [13, 48], [14, 48], [14, 48], [14, 48],
        [14, 48], [15, 47], [15, 47], [15, 47], [15, 46], [16, 46], [16, 45], [16, 45],
        [16, 44], [17, 44], [17, 43], [18, 43], [18, 42], [19, 41], [20, 40], [21, 39]
      ];
      outlineSpans(18, backHair, O);
      fillSpans(18, backHair, cfg.hair);
      // 髪の流れハイライト＆シャドウ
      px(ctx, 14, 24, 3, 22, cfg.hairSh);
      px(ctx, 17, 22, 2, 20, cfg.hairHi);
      px(ctx, 44, 24, 3, 18, cfg.hairHi);
      px(ctx, 46, 28, 2, 16, cfg.hairSh);
    }

    // 3. 肩・胴体（3/4アングルの自然な傾斜）
    const bodySpans = [
      [21, 41], [18, 44], [16, 46], [14, 48], [13, 49], [12, 50],
      [11, 51], [10, 52], [10, 52], [9, 53], [9, 53], [9, 54],
      [8, 54], [8, 54], [8, 55], [8, 55], [8, 55], [8, 55]
    ];
    outlineSpans(46, bodySpans, O);
    fillSpans(46, bodySpans, cfg.shirt);
    // 左（背面側）シェーディング＆右（光側）ハイライト
    px(ctx, 10, 51, 8, 13, cfg.shirtSh);
    px(ctx, 18, 49, 4, 15, cfg.shirtSh);
    px(ctx, 35, 49, 10, 14, cfg.shirtHi);
    px(ctx, 46, 52, 6, 12, cfg.shirtSh);

    // 襟・スカーフ・サスペンダー
    px(ctx, 21, 46, 20, 6, O);
    px(ctx, 22, 47, 18, 4, cfg.collar);
    px(ctx, 27, 51, 10, 4, cfg.collar);
    px(ctx, 29, 54, 6, 3, cfg.collar);
    if (cfg.suspenders) {
      px(ctx, 19, 49, 4, 15, cfg.suspenders);
      px(ctx, 40, 49, 4, 15, cfg.suspenders);
      px(ctx, 20, 56, 2, 2, '#f5d259');
      px(ctx, 41, 56, 2, 2, '#f5d259');
    }

    // 4. 首（顎の落ち影つき）
    const neckSpans = [
      [25, 36], [25, 36], [25, 36], [25, 36], [26, 36], [26, 37], [27, 37], [28, 36]
    ];
    outlineSpans(41, neckSpans, skinO);
    fillSpans(41, neckSpans, skin);
    px(ctx, 25, 41, 12, 3, skinDeep);
    px(ctx, 25, 44, 11, 2, skinSh);

    // 5. 左側の耳（3/4アングルで自然に見える耳）
    const earSpans = [[17, 20], [16, 20], [16, 20], [17, 20], [17, 20], [18, 20]];
    outlineSpans(28, earSpans, skinO);
    fillSpans(28, earSpans, skin);
    px(ctx, 18, 30, 2, 3, skinSh);

    // 6. 顔（滑らかな3/4アングル輪郭＋4段階の肌シェーディング）
    const faceSpans = [
      [22, 42], // y=17
      [21, 43], // y=18
      [20, 44], // y=19
      [20, 44], // y=20
      [20, 44], // y=21
      [20, 44], // y=22
      [20, 44], // y=23
      [20, 44], // y=24
      [20, 43], // y=25
      [20, 43], // y=26
      [20, 44], // y=27
      [20, 44], // y=28
      [20, 44], // y=29
      [20, 44], // y=30
      [21, 43], // y=31
      [21, 43], // y=32
      [22, 42], // y=33
      [22, 42], // y=34
      [23, 41], // y=35
      [24, 41], // y=36
      [25, 40], // y=37
      [26, 39], // y=38
      [27, 38], // y=39
      [28, 37], // y=40
      [30, 36], // y=41
      [32, 35]  // y=42
    ];
    outlineSpans(17, faceSpans, skinO);
    fillSpans(17, faceSpans, skin);

    // 肌の内側シェーディング（輪郭からはみ出さないよう faceSpans で厳密にクリップ）
    for (let i = 0; i < faceSpans.length; i++) {
      const y = 17 + i;
      const [x0, x1] = faceSpans[i];
      // 左（背面側）の立体影
      if (y >= 22 && y <= 41) {
        px(ctx, x0, y, Math.min(3, x1 - x0), 1, skinSh);
      }
      // 顎下のやわらかい影
      if (y >= 40) {
        px(ctx, x0, y, x1 - x0 + 1, 1, skinSh);
      }
      // 前髪の落ち影
      if (y === 20 || y === 21) {
        px(ctx, x0 + 1, y, x1 - x0 - 1, 1, skinSh);
      }
    }
    // 額・頬・鼻筋のあたたかいハイライト
    px(ctx, 27, 22, 10, 2, skinHi);
    px(ctx, 24, 30, 5, 3, skinHi);
    px(ctx, 39, 30, 3, 2, skinHi);
    px(ctx, 34, 30, 1, 2, skinHi);

    // 頬の赤み（blush/happy はあたたかく強調）
    ctx.fillStyle = mood === 'blush'
      ? 'rgba(235, 105, 130, 0.48)'
      : mood === 'happy'
        ? 'rgba(235, 125, 138, 0.34)'
        : cfg.rosy ? 'rgba(235, 125, 138, 0.26)' : 'rgba(225, 125, 118, 0.16)';
    ctx.fillRect(24, 31, 5, 2);
    ctx.fillRect(38, 31, 4, 2);
    if (mood === 'blush') {
      ctx.fillStyle = 'rgba(244, 114, 150, 0.35)';
      ctx.fillRect(25, 32, 3, 2);
      ctx.fillRect(38, 32, 3, 2);
    }

    // 7. 眉＆スタバレ風の表情ゆたかな目（5表情差分：normal / happy / blush / angry / sad）
    if (mood === 'angry') {
      px(ctx, 24, 22, 4, 1, cfg.hairSh); px(ctx, 28, 23, 3, 1, cfg.hairSh);
      px(ctx, 36, 23, 3, 1, cfg.hairSh); px(ctx, 39, 22, 3, 1, cfg.hairSh);
    } else if (mood === 'sad') {
      px(ctx, 24, 23, 3, 1, cfg.hairSh); px(ctx, 27, 22, 3, 1, cfg.hairSh);
      px(ctx, 36, 22, 3, 1, cfg.hairSh); px(ctx, 39, 23, 3, 1, cfg.hairSh);
    } else {
      px(ctx, 24, 22, 6, 1, cfg.hairSh);
      px(ctx, 25, 23, 5, 1, cfg.hair);
      px(ctx, 36, 22, 5, 1, cfg.hairSh);
      px(ctx, 36, 23, 5, 1, cfg.hair);
    }

    if (mood === 'happy') {
      // にっこりアーチ目
      px(ctx, 24, 27, 2, 1, '#422314'); px(ctx, 26, 26, 3, 1, '#422314'); px(ctx, 29, 27, 2, 1, '#422314');
      px(ctx, 36, 27, 2, 1, '#422314'); px(ctx, 38, 26, 2, 1, '#422314'); px(ctx, 40, 27, 2, 1, '#422314');
    } else {
      // 左（手前）の目 (x=24..30, y=25..29)
      px(ctx, 24, 25, 7, 1, '#422314');
      px(ctx, 24, 26, 7, 3, '#f7f4ec');
      px(ctx, 26, 26, 4, 3, cfg.irisDark);
      px(ctx, 27, 27, 2, 1, '#261712');
      px(ctx, 26, 28, 4, 1, cfg.irisLight);
      px(ctx, 26, 26, 1, 1, '#ffffff');
      px(ctx, 25, 29, 5, 1, skinSh);

      // 右（奥）の目 (x=36..41, y=25..29)
      px(ctx, 36, 25, 6, 1, '#422314');
      px(ctx, 36, 26, 6, 3, '#f7f4ec');
      px(ctx, 37, 26, 4, 3, cfg.irisDark);
      px(ctx, 38, 27, 2, 1, '#261712');
      px(ctx, 37, 28, 4, 1, cfg.irisLight);
      px(ctx, 37, 26, 1, 1, '#ffffff');
      px(ctx, 37, 29, 4, 1, skinSh);

      if (cfg.lashes) {
        px(ctx, 23, 25, 1, 1, '#422314');
        px(ctx, 23, 26, 1, 1, '#6e3f27');
        px(ctx, 42, 25, 1, 1, '#422314');
      }
    }

    // 8. 繊細な3/4アングルの鼻＆表情別の口
    px(ctx, 35, 32, 1, 1, skinDeep);
    px(ctx, 34, 33, 2, 1, skinSh);
    if (mood === 'angry' || mood === 'sad') {
      px(ctx, 30, 37, 6, 1, '#a85644');
      px(ctx, 29, 38, 1, 1, '#c97e68');
      px(ctx, 36, 38, 1, 1, '#c97e68');
    } else if (mood === 'happy' || mood === 'blush') {
      px(ctx, 28, 35, 1, 1, '#c97e68');
      px(ctx, 29, 36, 2, 1, '#a85644');
      px(ctx, 31, 37, 5, 1, '#a85644');
      px(ctx, 36, 36, 2, 1, '#a85644');
      px(ctx, 38, 35, 1, 1, '#c97e68');
      px(ctx, 31, 38, 5, 1, '#ebb294');
    } else {
      px(ctx, 29, 36, 1, 1, '#c97e68');
      px(ctx, 30, 37, 7, 1, '#a85644');
      px(ctx, 37, 36, 1, 1, '#c97e68');
      px(ctx, 32, 38, 4, 1, '#ebb294');
      px(ctx, 32, 39, 3, 1, skinSh);
    }

    // 9. ゴランさんの自然なスタバレ風あごひげ＆口ひげ（笑顔が見える！）
    if (cfg.beard) {
      // やわらかな顎ひげ（頬から顎にかけて自然に馴染む）
      const beardSpans = [
        [23, 26], [24, 27], [25, 40], [26, 39], [27, 38], [28, 37], [30, 36], [32, 35]
      ];
      for (let i = 0; i < beardSpans.length; i++) {
        const y = 35 + i;
        const [bx0, bx1] = beardSpans[i];
        if (i < 2) {
          px(ctx, bx0, y, bx1 - bx0 + 1, 1, cfg.hair);
          px(ctx, 39 - i, y, 2, 1, cfg.hair);
        } else if (i === 2) {
          // 笑顔の左右からつながる髭ライン（口元は開けて明るく）
          px(ctx, 25, y, 4, 1, cfg.hair);
          px(ctx, 38, y, 3, 1, cfg.hair);
        } else {
          px(ctx, bx0, y, bx1 - bx0 + 1, 1, cfg.hair);
          if (i >= 4 && i <= 6) px(ctx, bx0 + 2, y, Math.max(2, bx1 - bx0 - 3), 1, cfg.hairHi);
        }
      }
      // さりげない口ひげ（笑顔の上）
      px(ctx, 29, 35, 9, 1, cfg.hair);
      px(ctx, 31, 35, 5, 1, cfg.hairHi);
      // 明るい笑顔を口ひげの下にくっきりキープ
      px(ctx, 30, 37, 7, 1, '#f5e4d2');
      px(ctx, 29, 36, 1, 1, '#8c4b35');
      px(ctx, 37, 36, 1, 1, '#8c4b35');
    }

    // 10. チェンさんの繊細な1px細フレーム眼鏡（ハーヴィー風）
    if (cfg.glasses) {
      const drawLens = (lx, ly, lw, lh) => {
        px(ctx, lx, ly, lw, 1, '#5e3c24');
        px(ctx, lx, ly + lh - 1, lw, 1, '#5e3c24');
        px(ctx, lx, ly, 1, lh, '#5e3c24');
        px(ctx, lx + lw - 1, ly, 1, lh, '#5e3c24');
        px(ctx, lx + 1, ly + 1, lw - 2, lh - 2, 'rgba(220, 245, 255, 0.16)');
        px(ctx, lx + 1, ly + 1, 2, 1, 'rgba(255, 255, 255, 0.55)');
      };
      drawLens(22, 24, 10, 7);
      drawLens(35, 24, 9, 7);
      px(ctx, 32, 26, 3, 1, '#5e3c24');
      px(ctx, 19, 26, 3, 1, '#5e3c24');
    }

    // 11. 前髪＆もみあげ（自然で立体的な毛束）
    const bangsSpans = [
      [21, 43], [19, 44], [18, 45], [18, 45], [18, 45], [18, 45]
    ];
    outlineSpans(15, bangsSpans, O);
    fillSpans(15, bangsSpans, cfg.hair);
    // 額に落ちる自然な前髪の束
    px(ctx, 19, 20, 5, 8, cfg.hair);
    px(ctx, 19, 21, 2, 7, cfg.hairSh);
    px(ctx, 24, 19, 4, 4, cfg.hair);
    px(ctx, 29, 19, 3, 3, cfg.hair);
    px(ctx, 35, 19, 4, 3, cfg.hair);
    px(ctx, 41, 19, 4, 6, cfg.hair);
    px(ctx, 43, 20, 2, 5, cfg.hairSh);
    // つややかなハイライトの毛束
    px(ctx, 23, 17, 14, 2, cfg.hairHi);
    px(ctx, 26, 16, 9, 1, cfg.hairHi);
    px(ctx, 21, 20, 2, 5, cfg.hairHi);

    // 12. 帽子 or ふんわり豊かな髪トップ
    if (cfg.hatStyle === 'cap') {
      const capCrown = [
        [24, 40], [21, 42], [19, 44], [18, 45], [17, 45], [17, 45], [17, 46]
      ];
      outlineSpans(9, capCrown, O);
      fillSpans(9, capCrown, cfg.hat);
      px(ctx, 22, 11, 16, 2, cfg.hatHi);
      px(ctx, 25, 10, 10, 1, cfg.hatHi);
      px(ctx, 18, 14, 27, 2, cfg.ribbon);
      px(ctx, 30, 13, 5, 3, '#f7d259'); // フロントエンブレム
      // 3/4アングルで右寄りに伸びるツバ
      const visor = [[16, 48], [17, 50], [20, 49]];
      outlineSpans(16, visor, O);
      fillSpans(16, visor, cfg.hat);
      px(ctx, 22, 16, 24, 1, cfg.hatHi);
      px(ctx, 18, 18, 30, 1, cfg.hatSh);
    } else if (cfg.hatStyle === 'straw') {
      const strawCrown = [
        [24, 39], [22, 41], [20, 43], [19, 44], [19, 44], [18, 45]
      ];
      outlineSpans(8, strawCrown, O);
      fillSpans(8, strawCrown, cfg.hat);
      px(ctx, 23, 10, 14, 2, cfg.hatHi);
      px(ctx, 19, 13, 26, 2, cfg.ribbon);
      // やさしくカーブした麦わら・セーラー帽のつば
      const brim = [[13, 50], [11, 52], [13, 51], [17, 48]];
      outlineSpans(15, brim, O);
      fillSpans(15, brim, cfg.hat);
      px(ctx, 14, 15, 34, 1, cfg.hatHi);
      px(ctx, 15, 17, 33, 1, cfg.hatSh);
    } else {
      // ミラベルさん：豊かな栗色ヘアトップ＋耳元のピンク花リボン
      const hairTop = [
        [25, 39], [22, 42], [19, 44], [18, 45], [17, 46], [17, 46]
      ];
      outlineSpans(10, hairTop, O);
      fillSpans(10, hairTop, cfg.hair);
      px(ctx, 23, 12, 14, 2, cfg.hairHi);
      px(ctx, 26, 11, 8, 1, cfg.hairHi);
      // 耳元の可愛いピンクの花飾り
      px(ctx, 16, 24, 6, 5, O);
      px(ctx, 17, 25, 4, 3, cfg.ribbon);
      px(ctx, 18, 26, 2, 1, '#fff3a8');
    }

    return c;
  }

  // --- わが家（室内）用 2x HD ドット絵スプライト（模様替え対応！） ---
  function createHouseFloor(floorId = 'oak') {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    if (floorId === 'stone') {
      px(ctx, 0, 0, 32, 32, '#b8b2a6');
      for (let y = 0; y < 32; y += 16) {
        const off = (y / 16) % 2 === 0 ? 0 : 8;
        for (let x = -8; x < 32; x += 16) {
          px(ctx, x + off, y, 16, 16, '#878177');
          px(ctx, x + off + 1, y + 1, 14, 14, '#c4beb2');
          px(ctx, x + off + 1, y + 1, 14, 2, '#ded9ce');
        }
      }
      return c;
    }
    const fp = {
      oak:    { base: '#c89158', hi: '#e0ab70', seam: '#996535', grain: '#b57b44', nail: '#7a4d24' },
      walnut: { base: '#855736', hi: '#9e6c47', seam: '#59361e', grain: '#6e4527', nail: '#3d2210' },
      birch:  { base: '#e3c496', hi: '#f5dcb5', seam: '#ba9765', grain: '#d4b17f', nail: '#8f6c3e' }
    }[floorId] || { base: '#c89158', hi: '#e0ab70', seam: '#996535', grain: '#b57b44', nail: '#7a4d24' };
    px(ctx, 0, 0, 32, 32, fp.base);
    for (let y = 0; y < 32; y += 8) {
      px(ctx, 0, y, 32, 1, fp.hi);
      px(ctx, 0, y + 7, 32, 1, fp.seam);
      const seamX = ((y / 8) % 2 === 0) ? 14 : 26;
      px(ctx, seamX, y, 1, 8, fp.seam);
      px(ctx, seamX + 1, y + 1, 1, 6, fp.hi);
      px(ctx, (seamX + 6) % 28, y + 3, 5, 1, fp.grain);
      px(ctx, seamX - 2, y + 2, 1, 1, fp.nail);
      px(ctx, seamX - 2, y + 5, 1, 1, fp.nail);
    }
    return c;
  }

  function createHouseRug(rugId = 'terracotta') {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    const rp = {
      terracotta: { edge: '#6e3422', main: '#c75a38', cream: '#f5e1b8', deep: '#b84a2d', mid: '#d97848', dith: '#c96738', center: '#e89d58', centerD: '#d98542' },
      forest:     { edge: '#1f4a28', main: '#3f8a4c', cream: '#eef5d8', deep: '#2f6e3b', mid: '#58a662', dith: '#489452', center: '#82c778', centerD: '#6cb362' },
      ocean:      { edge: '#1c3e5e', main: '#3b7fb5', cream: '#e8f4fc', deep: '#2b6494', mid: '#589cd1', dith: '#498bc2', center: '#7fc0eb', centerD: '#68add9' },
      rose:       { edge: '#69243d', main: '#c9577c', cream: '#fce8ef', deep: '#a83d61', mid: '#de789a', dith: '#cf6789', center: '#f2a2bc', centerD: '#e38ca8' }
    }[rugId] || { edge: '#6e3422', main: '#c75a38', cream: '#f5e1b8', deep: '#b84a2d', mid: '#d97848', dith: '#c96738', center: '#e89d58', centerD: '#d98542' };

    for (let y = 6; y < 122; y += 6) {
      px(ctx, 1, y, 5, 3, '#f5e2ba');
      px(ctx, 1, y + 2, 5, 1, '#c9ab78');
      px(ctx, 122, y, 5, 3, '#f5e2ba');
      px(ctx, 122, y + 2, 5, 1, '#c9ab78');
    }
    px(ctx, 6, 4, 116, 120, rp.edge);
    px(ctx, 8, 6, 112, 116, rp.main);
    px(ctx, 12, 10, 104, 108, rp.cream);
    px(ctx, 16, 14, 96, 100, rp.deep);
    px(ctx, 20, 18, 88, 92, rp.mid);
    ditherRect(ctx, 20, 18, 88, 92, rp.dith, 4, 0);
    [[24, 22], [92, 22], [24, 94], [92, 94]].forEach(([cx, cy]) => {
      px(ctx, cx, cy, 12, 12, rp.cream);
      px(ctx, cx + 3, cy + 3, 6, 6, rp.deep);
    });
    px(ctx, 42, 42, 44, 44, rp.cream);
    px(ctx, 46, 46, 36, 36, rp.center);
    ditherRect(ctx, 46, 46, 36, 36, rp.centerD, 3, 1);
    px(ctx, 56, 56, 16, 16, rp.cream);
    px(ctx, 61, 61, 6, 6, rp.main);
    return c;
  }

  function createHouseWall(lower = false, wallId = 'cream') {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    const wp = {
      cream:  { base: '#f5e3be', trim: '#e3ca98', dith: '#edd6a8', wainscot: '#a86e3b', wainHi: '#c4874d', wainSeam: '#7d4c24' },
      sky:    { base: '#d9effc', trim: '#badcf2', dith: '#cae6f7', wainscot: '#8fa9bf', wainHi: '#abc4d9', wainSeam: '#688299' },
      sakura: { base: '#fce6ee', trim: '#f0cbd8', dith: '#f7d7e2', wainscot: '#bd8a98', wainHi: '#d6a3b1', wainSeam: '#946270' },
      mint:   { base: '#dff5e6', trim: '#bfe3cb', dith: '#cfedd9', wainscot: '#7fa88b', wainHi: '#9cc4a7', wainSeam: '#5a8266' }
    }[wallId] || { base: '#f5e3be', trim: '#e3ca98', dith: '#edd6a8', wainscot: '#a86e3b', wainHi: '#c4874d', wainSeam: '#7d4c24' };

    if (!lower) {
      px(ctx, 0, 0, 32, 32, wp.base);
      px(ctx, 0, 0, 32, 6, '#6e4022');
      px(ctx, 0, 5, 32, 2, '#4a2812');
      px(ctx, 0, 1, 32, 2, '#8f5732');
      px(ctx, 0, 6, 2, 26, wp.trim);
      px(ctx, 30, 6, 2, 26, wp.trim);
      ditherRect(ctx, 2, 8, 28, 24, wp.dith, 4, 1);
    } else {
      px(ctx, 0, 0, 32, 32, wp.wainscot);
      px(ctx, 0, 0, 32, 3, '#6e4022');
      px(ctx, 0, 3, 32, 2, wp.wainHi);
      for (let x = 0; x < 32; x += 8) {
        px(ctx, x, 5, 1, 23, wp.wainSeam);
        px(ctx, x + 1, 5, 1, 23, wp.wainHi);
      }
      px(ctx, 0, 28, 32, 4, '#593319');
      px(ctx, 0, 28, 32, 1, '#8a542d');
    }
    return c;
  }

  function createHouseWindow() {
    const c = makeCanvas(64, 48);
    const ctx = c.getContext('2d');
    const O = '#4a2814';
    // 木の窓枠（ガラス部分は透明にして室内描画で外空・雨・夜を表示！）
    px(ctx, 4, 4, 56, 40, O);
    px(ctx, 6, 6, 52, 36, '#9c6032');
    px(ctx, 8, 8, 48, 32, '#c4834b');
    ctx.clearRect(10, 10, 44, 28);
    // 十字の桟
    px(ctx, 30, 10, 4, 28, '#9c6032');
    px(ctx, 10, 22, 44, 4, '#9c6032');
    px(ctx, 31, 10, 2, 28, '#d49a60');
    px(ctx, 10, 23, 44, 2, '#d49a60');
    // 可愛いチェック柄のカーテン（左右）
    px(ctx, 10, 10, 8, 26, '#e6757e');
    px(ctx, 12, 10, 2, 26, '#f7adb4');
    px(ctx, 16, 10, 2, 20, '#c4525c');
    px(ctx, 46, 10, 8, 26, '#e6757e');
    px(ctx, 50, 10, 2, 26, '#f7adb4');
    px(ctx, 46, 10, 2, 20, '#c4525c');
    // 窓台
    px(ctx, 2, 40, 60, 6, O);
    px(ctx, 4, 41, 56, 4, '#b87640');
    px(ctx, 4, 41, 56, 1, '#e0a56b');
    return c;
  }

  function createHousePainting() {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    px(ctx, 3, 4, 26, 22, '#4a2814');
    px(ctx, 5, 6, 22, 18, '#b57b3c');
    px(ctx, 7, 8, 18, 14, '#7ac6f0'); // 青空
    px(ctx, 20, 9, 3, 3, '#fff3a8');  // 太陽
    px(ctx, 7, 15, 18, 7, '#64ad45'); // 緑の丘
    px(ctx, 10, 13, 6, 4, '#478730'); // 木
    px(ctx, 15, 16, 10, 6, '#4898c9'); // 海
    return c;
  }

  function createHouseFireplace(frame = 0) {
    const c = makeCanvas(64, 56);
    const ctx = c.getContext('2d');
    const O = '#3d2010';
    // レンガ本体
    px(ctx, 4, 8, 56, 46, O);
    px(ctx, 6, 10, 52, 42, '#a84d32');
    for (let y = 12; y < 50; y += 6) {
      px(ctx, 6, y + 5, 52, 1, '#78321e');
      const off = ((y / 6) % 2) * 8;
      for (let x = 8 + off; x < 56; x += 14) {
        px(ctx, x, y, 1, 5, '#78321e');
        px(ctx, x + 2, y + 1, 8, 2, '#c46445');
      }
    }
    // 木のマントルピース棚＋小物
    px(ctx, 2, 6, 60, 8, O);
    px(ctx, 4, 7, 56, 6, '#9c5f32');
    px(ctx, 4, 7, 56, 2, '#cc8b52');
    // 棚の上の小さなキャンドルと小瓶
    px(ctx, 12, 1, 4, 6, '#fff8e1'); px(ctx, 13, 0, 2, 2, '#ffd447');
    px(ctx, 48, 2, 6, 5, '#5ca86e'); px(ctx, 50, 0, 2, 3, '#8be08b');
    // 炉の開口部
    px(ctx, 16, 26, 32, 24, O);
    px(ctx, 18, 28, 28, 22, '#241612');
    // 薪
    px(ctx, 21, 43, 22, 5, '#6e3d1e');
    px(ctx, 23, 44, 18, 2, '#8f542d');
    // パチパチ燃える炎（アニメ2フレーム）
    const shift = frame ? 2 : 0;
    drawBlobCluster(ctx, [
      [32, 39, 9, 7],
      [27 + shift, 35, 5, 6],
      [37 - shift, 36, 5, 5]
    ], '#d9481c', '#f58426');
    pixelEllipse(ctx, 32, 39, 6, 5, '#ffd447');
    pixelEllipse(ctx, 32 + (frame ? 1 : -1), 40, 3, 3, '#fff7c2');
    // 炉前の石タイル
    px(ctx, 8, 50, 48, 5, O);
    px(ctx, 10, 51, 44, 3, '#968b80');
    return c;
  }

  function createHouseBed() {
    const c = makeCanvas(64, 64);
    const ctx = c.getContext('2d');
    const O = '#452412';
    // 床のやわらかな影
    px(ctx, 8, 58, 48, 4, 'rgba(30, 18, 8, 0.28)');
    // ヘッドボード（木の背板）
    px(ctx, 8, 4, 48, 18, O);
    px(ctx, 10, 6, 44, 14, '#8f5329');
    px(ctx, 12, 8, 40, 4, '#b8743e');
    px(ctx, 8, 2, 8, 16, O); px(ctx, 10, 4, 4, 12, '#a86534');
    px(ctx, 48, 2, 8, 16, O); px(ctx, 50, 4, 4, 12, '#a86534');
    // ベッド本体フレーム
    px(ctx, 8, 16, 48, 42, O);
    px(ctx, 10, 18, 44, 38, '#fff7e8'); // シーツ
    // ふかふか枕
    px(ctx, 14, 19, 36, 11, '#d9ccb2');
    px(ctx, 15, 19, 34, 9, '#fffdf7');
    px(ctx, 17, 20, 30, 3, '#ffffff');
    // 温かいパッチワーク掛け布団（赤×クリーム）
    px(ctx, 10, 30, 44, 24, '#c94134');
    px(ctx, 10, 30, 44, 4, '#f7e6c4'); // 折り返しシーツ
    px(ctx, 10, 34, 44, 2, '#e36454');
    // パッチワーク模様
    px(ctx, 14, 38, 10, 8, '#e36454');
    px(ctx, 27, 38, 10, 8, '#f0a848');
    px(ctx, 40, 38, 10, 8, '#e36454');
    px(ctx, 14, 48, 36, 4, '#9e2d22');
    // フットボード
    px(ctx, 8, 52, 48, 8, O);
    px(ctx, 10, 53, 44, 5, '#8f5329');
    px(ctx, 10, 53, 44, 2, '#b8743e');
    return c;
  }

  function createHouseKitchen() {
    const c = makeCanvas(96, 48);
    const ctx = c.getContext('2d');
    const O = '#452412';
    // カウンター本体
    px(ctx, 2, 12, 92, 34, O);
    px(ctx, 4, 24, 88, 20, '#a36535');
    // 扉パネル（3列）
    [8, 36, 66].forEach(dx => {
      px(ctx, dx, 27, 22, 14, '#7d4a22');
      px(ctx, dx + 2, 29, 18, 10, '#bd7b46');
      px(ctx, dx + 16, 33, 2, 2, '#f5d259');
    });
    // 天板
    px(ctx, 4, 14, 88, 10, '#e8cfa0');
    px(ctx, 4, 14, 88, 2, '#fff5db');
    // 左：コンロ＆コトコトお鍋
    px(ctx, 8, 15, 22, 8, '#3f454f');
    px(ctx, 11, 16, 16, 6, '#272b33');
    px(ctx, 13, 6, 14, 12, O);
    px(ctx, 15, 8, 10, 8, '#c74838');
    px(ctx, 16, 8, 8, 3, '#eb7565');
    px(ctx, 18, 4, 4, 2, '#e3e8ed'); // 湯気
    // 中央：まな板＆新鮮なカブ
    px(ctx, 37, 16, 20, 7, '#c78c52');
    px(ctx, 39, 17, 16, 5, '#e3ad74');
    pixelEllipse(ctx, 46, 18, 3, 3, '#fffdf5');
    px(ctx, 45, 13, 3, 3, '#52a840');
    // 右：シンク＆蛇口
    px(ctx, 64, 15, 24, 8, '#8fa3b3');
    px(ctx, 66, 16, 20, 6, '#5c7c99');
    px(ctx, 75, 10, 4, 6, '#d6dee6');
    px(ctx, 73, 10, 4, 2, '#d6dee6');
    return c;
  }

  function createHouseTV() {
    const c = makeCanvas(32, 44);
    const ctx = c.getContext('2d');
    const O = '#3d2010';
    // アンテナ
    px(ctx, 10, 2, 2, 8, '#6b7280');
    px(ctx, 20, 2, 2, 8, '#6b7280');
    px(ctx, 9, 1, 3, 3, '#d9483b');
    px(ctx, 20, 1, 3, 3, '#d9483b');
    // 木のテレビ本体
    px(ctx, 2, 8, 28, 24, O);
    px(ctx, 4, 10, 24, 20, '#8f542a');
    px(ctx, 4, 10, 24, 3, '#ba7641');
    // 画面（明るいブルー＋ハイライト）
    px(ctx, 6, 13, 15, 13, '#2d4559');
    px(ctx, 7, 14, 13, 11, '#5ec2f0');
    px(ctx, 8, 15, 5, 3, '#c7f0ff');
    px(ctx, 14, 21, 5, 2, '#fff5a8');
    // ダイヤルつまみ
    px(ctx, 23, 14, 3, 3, '#e8cfa0');
    px(ctx, 23, 19, 3, 3, '#e8cfa0');
    px(ctx, 23, 24, 3, 2, '#d9483b');
    // テレビ台
    px(ctx, 4, 31, 24, 11, O);
    px(ctx, 6, 33, 20, 7, '#a36535');
    px(ctx, 8, 35, 16, 3, '#7d4a22');
    return c;
  }

  function createHouseTable() {
    const c = makeCanvas(64, 40);
    const ctx = c.getContext('2d');
    const O = '#452412';
    // 影＆脚
    px(ctx, 8, 34, 48, 4, 'rgba(30, 18, 8, 0.25)');
    px(ctx, 10, 24, 6, 13, O); px(ctx, 11, 25, 4, 10, '#7d4923');
    px(ctx, 48, 24, 6, 13, O); px(ctx, 49, 25, 4, 10, '#7d4923');
    // 天板
    px(ctx, 4, 6, 56, 20, O);
    px(ctx, 6, 8, 52, 16, '#bd7d44');
    px(ctx, 6, 8, 52, 4, '#dba063');
    // テーブルランナー
    px(ctx, 24, 8, 16, 16, '#fff4dc');
    px(ctx, 26, 8, 12, 16, '#f5d8a8');
    // 花瓶＆お花＋ティーカップ
    px(ctx, 29, 9, 6, 8, '#5ca3cc');
    px(ctx, 30, 10, 4, 6, '#87ccf0');
    pixelEllipse(ctx, 32, 6, 4, 3, '#f77996');
    px(ctx, 31, 5, 2, 2, '#ffe066');
    px(ctx, 14, 13, 6, 5, '#ffffff');
    px(ctx, 15, 14, 4, 2, '#c97836');
    return c;
  }

  function createHouseDiary() {
    const c = makeCanvas(32, 44);
    const ctx = c.getContext('2d');
    const O = '#452412';
    // 机本体
    px(ctx, 2, 12, 28, 30, O);
    px(ctx, 4, 14, 24, 10, '#c7874c');
    px(ctx, 4, 24, 24, 16, '#8f542a');
    px(ctx, 6, 26, 20, 6, '#a86938');
    px(ctx, 14, 28, 4, 2, '#f5d259');
    // 開いた日記帳＋羽ペン
    px(ctx, 6, 14, 16, 10, O);
    px(ctx, 7, 15, 7, 8, '#fff8e1');
    px(ctx, 15, 15, 6, 8, '#f5e6be');
    px(ctx, 9, 17, 4, 1, '#7a5436');
    px(ctx, 9, 19, 4, 1, '#7a5436');
    px(ctx, 16, 17, 4, 1, '#7a5436');
    // 小さな卓上ランプ
    px(ctx, 22, 6, 6, 8, '#f5cf5b');
    px(ctx, 23, 7, 4, 5, '#fff5b8');
    px(ctx, 24, 14, 2, 4, '#6e4526');
    return c;
  }

  function createHousePlant() {
    const c = makeCanvas(32, 44);
    const ctx = c.getContext('2d');
    const O = '#3d2010';
    pixelEllipse(ctx, 16, 40, 8, 2.5, 'rgba(30,18,8,0.25)');
    // テラコッタ鉢
    px(ctx, 9, 26, 14, 14, O);
    px(ctx, 11, 28, 10, 10, '#c7643c');
    px(ctx, 7, 23, 18, 6, O);
    px(ctx, 9, 24, 14, 4, '#de7a4e');
    // ふんわり観葉植物の葉
    drawBlobCluster(ctx, [
      [16, 16, 8, 7],
      [10, 19, 5, 5],
      [22, 19, 5, 5],
      [16, 10, 5, 5]
    ], '#214d1c', '#4fa340');
    pixelEllipse(ctx, 14, 13, 4, 3, '#88d663');
    return c;
  }

  function createHouseExitMat() {
    const c = makeCanvas(64, 32);
    const ctx = c.getContext('2d');
    const O = '#4a2914';
    px(ctx, 4, 4, 56, 24, O);
    px(ctx, 6, 6, 52, 20, '#c98849');
    px(ctx, 8, 8, 48, 16, '#e6b173');
    ditherRect(ctx, 8, 8, 48, 16, '#d49959', 3, 0);
    // やさしい「外へ出る」下向き矢印アクセント
    px(ctx, 30, 11, 4, 6, '#7d461d');
    px(ctx, 26, 16, 12, 2, '#7d461d');
    px(ctx, 28, 18, 8, 2, '#7d461d');
    px(ctx, 30, 20, 4, 2, '#7d461d');
    return c;
  }

  // キャラメイク用カラー＆スタイルプリセット（仕様書 3-2 / 3-5 準拠・旧セーブ完全互換）
  const APPEARANCE_PRESETS = {
    skin: [
      { id: 'light',  label: '肌A(明)',  skin: '#f2c9a0', skinSh: '#d19a6e', skinHi: '#ffe9c9', skinO: '#875438' },
      { id: 'normal', label: '肌B(標準)', skin: '#e0a877', skinSh: '#b57d4f', skinHi: '#f6d3a7', skinO: '#734529' },
      { id: 'tan',    label: '肌C(日焼)', skin: '#c68a5a', skinSh: '#96603a', skinHi: '#e3b083', skinO: '#5c341d' }
    ],
    hairStyle: [
      { id: 'h1', label: 'ショート', longHair: false },
      { id: 'h2', label: 'ロング',   longHair: true },
      { id: 'h3', label: 'ポニテ',   longHair: true },
      { id: 'h4', label: 'おかっぱ', longHair: true },
      { id: 'h5', label: '三つ編み', longHair: true },
      { id: 'h6', label: '短め',     longHair: false },
      { id: 'h7', label: 'ボブ',     longHair: true },
      { id: 'h8', label: 'スパイキー', longHair: false }
    ],
    hair: [
      { id: 'chestnut', label: '茶',   hair: '#6b4a2e', hairHi: '#966b47', hairSh: '#472e1a' },
      { id: 'dark',     label: '黒茶', hair: '#2e2620', hairHi: '#574a40', hairSh: '#1a140f' },
      { id: 'lightbr',  label: '明茶', hair: '#a8763e', hairHi: '#d49f61', hairSh: '#734d22' },
      { id: 'blonde',   label: '亜麻', hair: '#c9a15e', hairHi: '#ebd094', hairSh: '#947034' },
      { id: 'auburn',   label: '赤茶', hair: '#8a3e2e', hairHi: '#b85c48', hairSh: '#592318' },
      { id: 'bluegray', label: '青灰', hair: '#4a5a7a', hairHi: '#7588ad', hairSh: '#2e384f' },
      { id: 'sakura',   label: '薄紫', hair: '#7a6a9a', hairHi: '#a796c9', hairSh: '#4e406b' },
      { id: 'silver',   label: '白銀', hair: '#b8b8b0', hairHi: '#e0e0d8', hairSh: '#7d7d76' }
    ],
    outfit: [
      { id: 'overalls', label: '作業着',   outfit: 'overalls' },
      { id: 'apron',    label: 'エプロン', outfit: 'apron' },
      { id: 'tunic',    label: 'ジャケット', outfit: 'tunic' },
      { id: 'robe',     label: 'ローブ',   outfit: 'apron' },
      { id: 'sailor',   label: '前掛け',   outfit: 'sailor' },
      { id: 'advent',   label: 'チュニック', outfit: 'tunic' }
    ],
    shirt: [
      { id: 'red',    label: '朱',     shirt: '#a84a3e', shirtSh: '#6e2a22', ribbon: '#a84a3e' },
      { id: 'brown',  label: 'こげ茶', shirt: '#7a4a2e', shirtSh: '#4f2e1b', ribbon: '#7a4a2e' },
      { id: 'green',  label: '深緑',   shirt: '#3f6b5a', shirtSh: '#26473a', ribbon: '#3f6b5a' },
      { id: 'blue',   label: '紺青',   shirt: '#3e5a7a', shirtSh: '#253952', ribbon: '#3e5a7a' },
      { id: 'purple', label: '藤',     shirt: '#8a6ba0', shirtSh: '#593f6e', ribbon: '#8a6ba0' },
      { id: 'yellow', label: '芥子',   shirt: '#c9a15e', shirtSh: '#8f6c34', ribbon: '#c9a15e' }
    ],
    eye: [
      { id: 'brown',  label: '茶',   eyeColor: '#4a3626' },
      { id: 'blue',   label: '青',   eyeColor: '#2e4a68' },
      { id: 'green',  label: '緑',   eyeColor: '#3f5a2e' },
      { id: 'violet', label: '紫',   eyeColor: '#6b4a78' },
      { id: 'amber',  label: '琥珀', eyeColor: '#7a4a2e' }
    ],
    hat: [
      { id: 'straw',   label: '麦わら帽',   hatStyle: 'straw', hat: '#e6bc58', hatHi: '#fae48c', hatSh: '#b58430' },
      { id: 'cap',     label: 'てっちゃん帽', hatStyle: 'cap',   hat: '#4f7a42', hatHi: '#78ab63', hatSh: '#335229' },
      { id: 'hood',    label: '頭巾',       hatStyle: 'cap',   hat: '#8a6ba0', hatHi: '#b091c7', hatSh: '#593f6e' },
      { id: 'bandana', label: 'バンダナ',   hatStyle: 'cap',   hat: '#a84a3e', hatHi: '#d16b5e', hatSh: '#6e2a22' },
      { id: 'none',    label: 'なし',       hatStyle: null,    hat: null,      hatHi: null,      hatSh: null }
    ]
  };

  function resolvePlayerStyle(appearance) {
    const ap = appearance || {};
    const sk = APPEARANCE_PRESETS.skin.find(x => x.id === ap.skin) || APPEARANCE_PRESETS.skin[0];
    const hs = APPEARANCE_PRESETS.hairStyle.find(x => x.id === ap.hairStyle) || APPEARANCE_PRESETS.hairStyle[0];
    const h = APPEARANCE_PRESETS.hair.find(x => x.id === ap.hair) || APPEARANCE_PRESETS.hair[0];
    const of = APPEARANCE_PRESETS.outfit.find(x => x.id === ap.outfit) || APPEARANCE_PRESETS.outfit[0];
    const s = APPEARANCE_PRESETS.shirt.find(x => x.id === ap.shirt) || APPEARANCE_PRESETS.shirt[0];
    const e = APPEARANCE_PRESETS.eye.find(x => x.id === ap.eye) || APPEARANCE_PRESETS.eye[0];
    const ht = APPEARANCE_PRESETS.hat.find(x => x.id === ap.hat) || APPEARANCE_PRESETS.hat[0];
    return {
      skin: sk.skin, skinSh: sk.skinSh, skinHi: sk.skinHi, skinO: sk.skinO,
      shirt: s.shirt, shirtSh: s.shirtSh, collar: '#fff6e4',
      pants: '#3e5a7a', pantsSh: '#253952',
      outfit: of.outfit, overalls: of.outfit === 'overalls',
      hair: h.hair, hairHi: h.hairHi, hairSh: h.hairSh, longHair: hs.longHair,
      eyeColor: e.eyeColor,
      hat: ht.hat, hatHi: ht.hatHi, hatSh: ht.hatSh,
      hatStyle: ht.hatStyle, ribbon: s.ribbon
    };
  }

  function buildPlayerSet(appearance) {
    const st = resolvePlayerStyle(appearance);
    return {
      down:  [createPerson(st, 'down', 0),  createPerson(st, 'down', 1)],
      up:    [createPerson(st, 'up', 0),    createPerson(st, 'up', 1)],
      left:  [createPerson(st, 'left', 0),  createPerson(st, 'left', 1)],
      right: [createPerson(st, 'right', 0), createPerson(st, 'right', 1)]
    };
  }

  const playerStyle = resolvePlayerStyle();

  const uiIconIds = ['hoe', 'water', 'seed', 'fertilizer', 'bag', 'coin', 'heart', 'food', 'craft', 'dev', 'shop', 'cook', 'book', 'map', 'bgm', 'board', 'shrine', 'tv', 'pickaxe'];
  const uiIcons = {};
  const uiIconUrls = {};
  uiIconIds.forEach(id => {
    uiIcons[id] = createUIIcon(id);
    uiIconUrls[id] = uiIcons[id].toDataURL();
  });

  // --- Phase 2 MOD Pack Sprites (Mailbox, Auto-Chest, Minecart, Hot Spring, Big Log) ---
  function createMailbox() {
    const c = makeCanvas(32, 40);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 36, 8, 3, 'rgba(20, 20, 12, 0.28)');
    // Wooden post
    px(ctx, 13, 18, 6, 18, '#3b2110');
    px(ctx, 14, 19, 4, 16, '#966136');
    px(ctx, 15, 19, 1, 16, '#bd8352');
    // Red Stardew-style curved mailbox head
    px(ctx, 6, 6, 20, 15, '#3b2110');
    px(ctx, 7, 7, 18, 13, '#c9382c');
    px(ctx, 8, 7, 16, 3, '#eb5d4e');
    px(ctx, 7, 17, 18, 3, '#942119');
    // Mail slot & white flag
    px(ctx, 10, 11, 12, 3, '#4a1814');
    px(ctx, 11, 12, 10, 1, '#fff5d6');
    px(ctx, 25, 8, 4, 6, '#3b2110');
    px(ctx, 26, 9, 2, 4, '#ffd447');
    return c;
  }

  function createAutoChest() {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 28, 12, 3, 'rgba(20, 18, 12, 0.3)');
    // Sturdy Automate chest with brass bands & green status gem
    px(ctx, 4, 7, 24, 21, '#361f10');
    px(ctx, 5, 8, 22, 19, '#9e6231');
    px(ctx, 6, 9, 20, 6, '#c48349');
    px(ctx, 5, 15, 22, 2, '#4a2b16');
    // Gold/brass corner straps
    px(ctx, 7, 8, 3, 19, '#d9a438');
    px(ctx, 22, 8, 3, 19, '#d9a438');
    px(ctx, 8, 8, 1, 19, '#ffe078');
    px(ctx, 23, 8, 1, 19, '#ffe078');
    // Glowing emerald automate core clasp
    px(ctx, 13, 13, 6, 7, '#361f10');
    px(ctx, 14, 14, 4, 5, '#4ade80');
    px(ctx, 15, 15, 2, 2, '#dcfce7');
    return c;
  }

  function createMinecart() {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    // Rail ties & steel tracks
    for (let rx = 2; rx <= 26; rx += 6) {
      px(ctx, rx, 22, 3, 8, '#5c381f');
    }
    px(ctx, 0, 23, 32, 2, '#8b95a3');
    px(ctx, 0, 27, 32, 2, '#646d7a');
    // Iron minecart body
    px(ctx, 4, 8, 24, 15, '#262930');
    px(ctx, 5, 9, 22, 13, '#57606e');
    px(ctx, 6, 10, 20, 3, '#8894a6');
    px(ctx, 5, 18, 22, 3, '#3b424d');
    // Golden lantern / ore sparkle inside cart
    px(ctx, 11, 7, 10, 4, '#262930');
    px(ctx, 12, 8, 8, 3, '#e8a838');
    px(ctx, 14, 8, 4, 2, '#fff08a');
    // Wheels
    px(ctx, 7, 22, 5, 5, '#262930'); px(ctx, 8, 23, 3, 3, '#9aa5b5');
    px(ctx, 20, 22, 5, 5, '#262930'); px(ctx, 21, 23, 3, 3, '#9aa5b5');
    return c;
  }

  function createHotSpring(frame = 0) {
    const c = makeCanvas(64, 64);
    const ctx = c.getContext('2d');
    // Natural stone rim surrounding warm turquoise spring water
    drawBlobCluster(ctx, [
      [32, 34, 28, 22], [14, 24, 10, 8], [50, 24, 10, 8], [16, 46, 10, 8], [48, 46, 10, 8]
    ], '#3d3934', '#8f877d');
    drawBlobCluster(ctx, [
      [14, 22, 7, 5], [50, 22, 7, 5], [32, 16, 12, 5]
    ], '#57514b', '#b5ada1');
    // Warm glowing turquoise bath water
    pixelEllipse(ctx, 32, 35, 22, 15, '#29809e');
    pixelEllipse(ctx, 32, 34, 20, 13, '#4ec5db');
    pixelEllipse(ctx, 28, 31, 13, 6, '#8ee8f5');
    // Wooden bathhouse sign ("♨")
    px(ctx, 48, 8, 12, 14, '#3b2110');
    px(ctx, 49, 9, 10, 10, '#f5e3be');
    px(ctx, 51, 11, 6, 6, '#d9483b');
    px(ctx, 52, 12, 4, 4, '#f5e3be');
    px(ctx, 53, 19, 2, 7, '#6e4222');
    // Rising steam wisps (animated 2 frames)
    const sy = frame ? -3 : 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    px(ctx, 20, 20 + sy, 4, 6, 'rgba(255, 255, 255, 0.72)');
    px(ctx, 32, 16 - sy, 5, 7, 'rgba(255, 255, 255, 0.78)');
    px(ctx, 42, 22 + sy, 4, 5, 'rgba(255, 255, 255, 0.68)');
    return c;
  }

  function createBigLog() {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    pixelEllipse(ctx, 16, 26, 14, 4, 'rgba(20, 18, 12, 0.3)');
    // Thick fallen mossy log blocking Secret Woods
    px(ctx, 2, 10, 28, 16, '#361f10');
    px(ctx, 3, 11, 26, 14, '#7d4a26');
    px(ctx, 4, 12, 24, 4, '#a6693a');
    px(ctx, 3, 21, 26, 4, '#593318');
    // Cut end rings on right
    pixelEllipse(ctx, 26, 18, 4, 6, '#d9b07e');
    pixelEllipse(ctx, 26, 18, 2, 3, '#a67646');
    // Moss patches on top
    px(ctx, 7, 10, 6, 3, '#3b8c34');
    px(ctx, 16, 11, 5, 3, '#52b046');
    return c;
  }

  const portraitUrls = {};
  ['goran', 'chen', 'mirabelle', 'lily', 'lilia', 'ren'].forEach(id => {
    portraitUrls[id] = createPortrait(id).toDataURL();
  });

  const lib = {
    PIXEL_RATIO,
    APPEARANCE_PRESETS,
    palettes: SEASON_PALETTES,
    grassBySeason: [0, 1, 2, 3].map(s => [createGrass(s, 0), createGrass(s, 1), createGrass(s, 0), createGrass(s, 1), createGrass(s, 2)]),
    tallGrassBySeason: [0, 1, 2, 3].map(s => [createTallGrass(s, 0), createTallGrass(s, 1)]),
    treeBySeason: [0, 1, 2, 3].map(s => createTree(s)),
    waterBySeason: [0, 1, 2, 3].map(s => [createWater(0, s), createWater(1, s), createWater(2, s)]),
    path: createPath(),
    plaza: createPlazaTile(),
    soilDry: createSoil(false),
    soilWet: createSoil(true),
    water: [createWater(0, 0), createWater(1, 0), createWater(2, 0)],
    bridgeBuilt: createBridge(true),
    bridgeBroken: createBridge(false),
    pier: createPier(),
    fence: createFence(),
    rock: createRock(),
    shippingBin: createShippingBin(false),
    shippingBinOpen: createShippingBin(true),
    board: createBoard(),
    shrine: [createShrine(0), createShrine(1)],
    lampDay: createLamp(false),
    lampLit: createLamp(true),
    mailbox: createMailbox(),
    autoChest: createAutoChest(),
    minecart: createMinecart(),
    hotSpring: [createHotSpring(0), createHotSpring(1)],
    bigLog: createBigLog(),
    sprinkler: createSprinkler(false),
    qualitySprinkler: createSprinkler(true),
    machines: {
      mayo:   [createMachine('mayo', false),   createMachine('mayo', true)],
      cheese: [createMachine('cheese', false), createMachine('cheese', true)],
      jar:    [createMachine('jar', false),    createMachine('jar', true)]
    },
    toolSwing: {
      hoe: createToolSwing('hoe'),
      water: createToolSwing('water')
    },
    well: createWell(),
    shopStall: createShopStall(),
    house: createHouse(),
    houseInterior: {
      floor: createHouseFloor(),
      rug: createHouseRug(),
      wallTop: createHouseWall(false),
      wallBot: createHouseWall(true),
      window: createHouseWindow(),
      painting: createHousePainting(),
      fireplace: [createHouseFireplace(0), createHouseFireplace(1)],
      bed: createHouseBed(),
      kitchen: createHouseKitchen(),
      tv: createHouseTV(),
      table: createHouseTable(),
      diary: createHouseDiary(),
      plant: createHousePlant(),
      exitMat: createHouseExitMat()
    },
    barn: createBarn(),
    mine: createMine(),
    herbs: {
      blue_herb: createHerb('blue_herb'),
      red_herb: createHerb('red_herb'),
      heart_herb: createHerb('heart_herb'),
      forest_berry: createHerb('forest_berry'),
      truffle: createHerb('truffle')
    },
    animals: {
      chicken: [createChicken(0), createChicken(1)],
      cow: [createCow(0), createCow(1)],
      dog: [createDog(0), createDog(1)],
      cat: [createCat(0), createCat(1)],
      turtle: [createTurtle(0), createTurtle(1)]
    },
    villagers: {
      goran:     createPerson({ outline: '#3e2a1a', skin: '#e0a877', skinSh: '#b57d4f', skinHi: '#f6d3a7', shirt: '#7a4a2e', shirtSh: '#4f2e1b', collar: '#d9c2a3', pants: '#4f3e2e', pantsSh: '#33271d', hair: '#6b4a2e', hairHi: '#966b47', hairSh: '#472e1a', eyeColor: '#5c381f', hat: '#5f783c', hatHi: '#88a856', hatSh: '#405226', ribbon: '#3b2416', hatStyle: 'cap', outfit: 'overalls', overalls: true, beard: true, prop: 'belt' }, 'down', 0),
      chen:      createPerson({ outline: '#1a140f', skin: '#c68a5a', skinSh: '#96603a', skinHi: '#e3b083', shirt: '#c9a15e', shirtSh: '#8f6c34', collar: '#3b2416', pants: '#5e3b1f', pantsSh: '#3d2411', hair: '#2e2620', hairHi: '#574a40', hairSh: '#1a140f', eyeColor: '#4a3626', hat: '#a84a3e', hatHi: '#cf6b5d', hatSh: '#752d24', ribbon: '#f5cc53', hatStyle: 'cap', outfit: 'tunic', glasses: true, prop: 'pack' }, 'down', 0),
      mirabelle: createPerson({ outline: '#5a3a20', skin: '#f2c9a0', skinSh: '#d19a6e', skinHi: '#ffe9c9', shirt: '#3f6b5a', shirtSh: '#26473a', collar: '#fff7e8', pants: '#2c4d40', pantsSh: '#1b332a', hair: '#a8763e', hairHi: '#d49f61', hairSh: '#734d22', eyeColor: '#3f5a2e', hat: null, hatStyle: null, ribbon: '#f56e98', outfit: 'apron', longHair: true, prop: 'bucket' }, 'down', 0),
      lily:      createPerson({ outline: '#5a4a2e', skin: '#e0a877', skinSh: '#b57d4f', skinHi: '#f6d3a7', shirt: '#3e5a7a', shirtSh: '#253952', collar: '#ffffff', pants: '#273852', pantsSh: '#182436', hair: '#c9a15e', hairHi: '#ebd094', hairSh: '#947034', eyeColor: '#2e4a68', hat: '#f7f2e6', hatHi: '#ffffff', hatSh: '#cfc5b0', ribbon: '#3e5a7a', hatStyle: 'straw', outfit: 'sailor', longHair: false, prop: 'rod' }, 'down', 0),
      lilia:     createPerson({ outline: '#4a3a5e', skin: '#f2c9a0', skinSh: '#d19a6e', skinHi: '#ffe9c9', shirt: '#8a6ba0', shirtSh: '#593f6e', collar: '#e8f7e4', pants: '#523c66', pantsSh: '#342442', hair: '#7a6a9a', hairHi: '#a796c9', hairSh: '#4e406b', eyeColor: '#6b4a78', hat: null, hatStyle: null, ribbon: '#f2a2c4', outfit: 'apron', longHair: true, prop: 'staff' }, 'down', 0),
      ren:       createPerson({ outline: '#4a1e14', skin: '#e0a877', skinSh: '#b57d4f', skinHi: '#f6d3a7', shirt: '#a84a3e', shirtSh: '#6e2a22', collar: '#3b2416', pants: '#2c303b', pantsSh: '#1a1c24', hair: '#8a3e2e', hairHi: '#b85c48', hairSh: '#592318', eyeColor: '#7a4a2e', hat: null, hatStyle: null, ribbon: '#a84a3e', outfit: 'sailor', longHair: true, prop: 'forge' }, 'down', 0)
    },
    crops: {},
    uiIcons,
    uiIconUrl(id) { return uiIconUrls[id] || ''; },
    portraitUrl(id, mood = 'normal') {
      const m = mood || 'normal';
      if (m === 'normal' && portraitUrls[id]) return portraitUrls[id];
      const key = `${id}_${m}`;
      if (!portraitUrls[key]) {
        portraitUrls[key] = createPortrait(id, m).toDataURL();
      }
      return portraitUrls[key];
    },
    player: buildPlayerSet(),
    applyPlayerAppearance(appearance) {
      lib.player = buildPlayerSet(appearance);
      return lib.player;
    },
    playerPreviewUrl(appearance) {
      return createPerson(resolvePlayerStyle(appearance), 'down', 0).toDataURL();
    },
    applyHomeDecor(decor) {
      const d = decor || {};
      lib.house = createHouse(d.roof || 'terracotta');
      lib.houseInterior.floor = createHouseFloor(d.floor || 'oak');
      lib.houseInterior.rug = createHouseRug(d.rug || 'terracotta');
      lib.houseInterior.wallTop = createHouseWall(false, d.wall || 'cream');
      lib.houseInterior.wallBot = createHouseWall(true, d.wall || 'cream');
    },
    portraitCanvas(id) {
      if (!lib._portraitCache) lib._portraitCache = {};
      if (!lib._portraitCache[id]) lib._portraitCache[id] = createPortrait(id, 'normal');
      return lib._portraitCache[id];
    }
  };

  ['turnip', 'potato', 'strawberry', 'tomato', 'corn', 'melon', 'pumpkin', 'yam', 'winterherb'].forEach(id => {
    lib.crops[id] = [0, 1, 2, 3].map(st => createCropSprite(id, st));
  });

  lib.cropIconUrl = function (cropId) {
    return lib.crops[cropId] ? lib.crops[cropId][3].toDataURL() : '';
  };

  // Clear Glasses × HD-2D ハイブリッド 2x 超解像アップスケーラー（1pxの目・ハイライトを保護しつつ斜めジャギーのみ55%面取り）
  const clearSpriteCache = typeof WeakMap !== 'undefined' ? new WeakMap() : new Map();

  function upscaleClearHybrid(src) {
    const w = src.width, h = src.height;
    const sCtx = src.getContext('2d');
    const sData = sCtx.getImageData(0, 0, w, h).data;
    const dw = w * 2, dh = h * 2;
    const dst = makeCanvas(dw, dh);
    const dCtx = dst.getContext('2d');
    const outImg = dCtx.createImageData(dw, dh);
    const dData = outImg.data;

    const idxOf = (x, y) => {
      const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
      const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
      return (cy * w + cx) * 4;
    };

    const same = (i, j) => {
      const ai = sData[i + 3], aj = sData[j + 3];
      if (ai < 180 || aj < 180) return false;
      const diff = Math.abs(sData[i] - sData[j]) + Math.abs(sData[i + 1] - sData[j + 1]) + Math.abs(sData[i + 2] - sData[j + 2]);
      return diff <= 30;
    };

    const writeSub = (dx, dy, r, g, b, a) => {
      const o = (dy * dw + dx) * 4;
      dData[o] = r;
      dData[o + 1] = g;
      dData[o + 2] = b;
      dData[o + 3] = a;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        const pr = sData[p], pg = sData[p + 1], pb = sData[p + 2], pa = sData[p + 3];
        const n = y > 0 ? ((y - 1) * w + x) * 4 : p;
        const s = y < h - 1 ? ((y + 1) * w + x) * 4 : p;
        const wl = x > 0 ? (y * w + (x - 1)) * 4 : p;
        const e = x < w - 1 ? (y * w + (x + 1)) * 4 : p;

        const dx0 = x * 2, dy0 = y * 2;
        writeSub(dx0, dy0, pr, pg, pb, pa);
        writeSub(dx0 + 1, dy0, pr, pg, pb, pa);
        writeSub(dx0, dy0 + 1, pr, pg, pb, pa);
        writeSub(dx0 + 1, dy0 + 1, pr, pg, pb, pa);

        if (pa < 32) {
          // 外周シルエットの階段ジャギーを滑らかに補間（54%アルファのサブピクセル面取り）
          if (y > 0 && x > 0 && same(n, wl) && sData[idxOf(x + 1, y) + 3] < 180 && sData[idxOf(x, y + 1) + 3] < 180) {
            writeSub(dx0, dy0, (sData[n] + sData[wl]) >> 1, (sData[n + 1] + sData[wl + 1]) >> 1, (sData[n + 2] + sData[wl + 2]) >> 1, 138);
          }
          if (y > 0 && x < w - 1 && same(n, e) && sData[idxOf(x - 1, y) + 3] < 180 && sData[idxOf(x, y + 1) + 3] < 180) {
            writeSub(dx0 + 1, dy0, (sData[n] + sData[e]) >> 1, (sData[n + 1] + sData[e + 1]) >> 1, (sData[n + 2] + sData[e + 2]) >> 1, 138);
          }
          if (y < h - 1 && x > 0 && same(s, wl) && sData[idxOf(x + 1, y) + 3] < 180 && sData[idxOf(x, y - 1) + 3] < 180) {
            writeSub(dx0, dy0 + 1, (sData[s] + sData[wl]) >> 1, (sData[s + 1] + sData[wl + 1]) >> 1, (sData[s + 2] + sData[wl + 2]) >> 1, 138);
          }
          if (y < h - 1 && x < w - 1 && same(s, e) && sData[idxOf(x - 1, y) + 3] < 180 && sData[idxOf(x, y - 1) + 3] < 180) {
            writeSub(dx0 + 1, dy0 + 1, (sData[s] + sData[e]) >> 1, (sData[s + 1] + sData[e + 1]) >> 1, (sData[s + 2] + sData[e + 2]) >> 1, 138);
          }
          continue;
        }

        // 1px単独ディテール（瞳・白目・ハイライト・ボタン等）は100%クッキリ保護する
        const isolatedDetail = !same(p, n) && !same(p, s) && !same(p, wl) && !same(p, e);
        if (isolatedDetail) continue;

        const blendCorner = (c1, c2, subX, subY) => {
          const mr = (sData[c1] + sData[c2]) * 0.5;
          const mg = (sData[c1 + 1] + sData[c2 + 1]) * 0.5;
          const mb = (sData[c1 + 2] + sData[c2 + 2]) * 0.5;
          // 55%ブレンドでドットの芯を残しつつジャギーを滑らかに整える
          writeSub(
            subX, subY,
            Math.round(pr * 0.45 + mr * 0.55),
            Math.round(pg * 0.45 + mg * 0.55),
            Math.round(pb * 0.45 + mb * 0.55),
            pa
          );
        };

        if (same(n, wl) && !same(p, n) && !same(n, e) && !same(wl, s)) blendCorner(n, wl, dx0, dy0);
        if (same(n, e) && !same(p, n) && !same(n, wl) && !same(e, s)) blendCorner(n, e, dx0 + 1, dy0);
        if (same(s, wl) && !same(p, s) && !same(s, e) && !same(wl, n)) blendCorner(s, wl, dx0, dy0 + 1);
        if (same(s, e) && !same(p, s) && !same(s, wl) && !same(e, n)) blendCorner(s, e, dx0 + 1, dy0 + 1);
      }
    }

    dCtx.putImageData(outImg, 0, 0);
    return dst;
  }

  lib.getClearSprite = function (spr) {
    if (!spr || !spr.getContext) return spr;
    let cached = clearSpriteCache.get(spr);
    if (!cached) {
      cached = upscaleClearHybrid(spr);
      clearSpriteCache.set(spr, cached);
    }
    return cached;
  };

  return lib;
})();
