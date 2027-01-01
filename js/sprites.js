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
    } else if (cropId === 'daikon') {
      // 青首ダイコン：元気な緑の葉束＋ずっしり縦長の純白根（上部が爽やかな青首）
      drawBlobCluster(ctx, [[11, 7, 5, 4], [21, 7, 5, 4], [16, 5, 5, 4]], '#1c4019', '#3d9938');
      pixelEllipse(ctx, 14, 5, 4, 2, '#7cd959');
      px(ctx, 15, 4, 2, 1, '#b6f086');
      drawBlobCluster(ctx, [[16, 15, 7, 6], [16, 21, 6, 6], [16, 26, 3, 3]], '#304224', '#f5f2e6');
      pixelEllipse(ctx, 16, 13, 6, 3, '#9ed966');
      pixelEllipse(ctx, 14, 12, 4, 2, '#c8ed94');
      pixelEllipse(ctx, 18, 21, 3, 5, '#d8d2be');
      px(ctx, 12, 16, 2, 7, '#ffffff');
      px(ctx, 15, 27, 2, 2, '#d8d2be');
    }
    return c;
  }

  // --- 品種ごとの 32x32 HD-2D 作物スプライト生成（同じ品種ID＝毎回同じ姿） ---
  function hashVarietySeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'default');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function makeSeededRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 既存作物の HD-2D 5階調パレット（案B：最寄り2パレット補間用）
  const EXISTING_FRUIT_PALETTES = [
    { id: 'turnip',     h: 288, out: '#472245', dark: '#a955c7', mid: '#c472e0', hi: '#e4b3f7', spec: '#ffffff' },
    { id: 'potato',     h: 33,  out: '#4a2b14', dark: '#a66e2e', mid: '#c98e46', hi: '#ebb973', spec: '#fff1cc' },
    { id: 'strawberry', h: 358, out: '#5e1418', dark: '#bd2229', mid: '#e03138', hi: '#ff8588', spec: '#ffe899' },
    { id: 'tomato',     h: 4,   out: '#5c1414', dark: '#bd241d', mid: '#e03128', hi: '#ff9c8f', spec: '#ffd6cc' },
    { id: 'corn',       h: 42,  out: '#78480d', dark: '#c97b12', mid: '#eda024', hi: '#ffe052', spec: '#fff8b8' },
    { id: 'melon',      h: 94,  out: '#2e4a14', dark: '#5a962b', mid: '#7dc442', hi: '#9ee05a', spec: '#edffc4' },
    { id: 'pumpkin',    h: 22,  out: '#4f1e0a', dark: '#a83c0c', mid: '#d95814', hi: '#f79538', spec: '#ffba61' },
    { id: 'yam',        h: 285, out: '#361347', dark: '#6d2287', mid: '#8b32a8', hi: '#c575e0', spec: '#ebd0f5' },
    { id: 'winterherb', h: 202, out: '#163850', dark: '#226c9e', mid: '#2d8cc4', hi: '#6dc8f2', spec: '#e8f9ff' },
    { id: 'daikon',     h: 95,  out: '#304224', dark: '#8fb868', mid: '#9ed966', hi: '#e8f2d5', spec: '#ffffff' }
  ];

  const EXISTING_LEAF_PALETTES = [
    { id: 'warm',  h: 90,  out: '#233b11', dark: '#477320', mid: '#62942c', hi: '#9ee05a', spec: '#c7f285' },
    { id: 'fresh', h: 112, out: '#1c4019', dark: '#337d2d', mid: '#49a33b', hi: '#85d663', spec: '#b6f086' },
    { id: 'deep',  h: 118, out: '#1a3d18', dark: '#2d7a2b', mid: '#398732', hi: '#64ba4c', spec: '#9ee05a' },
    { id: 'frost', h: 162, out: '#163850', dark: '#1e635a', mid: '#2d8a78', hi: '#6dc8b4', spec: '#c6f2e8' }
  ];

  function hexToRgb(hx) {
    return [parseInt(hx.slice(1, 3), 16), parseInt(hx.slice(3, 5), 16), parseInt(hx.slice(5, 7), 16)];
  }
  function rgbToHex(r, g, b) {
    const cl = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return `#${cl(r)}${cl(g)}${cl(b)}`;
  }
  function mixHex(a, b, t) {
    const ra = hexToRgb(a), rb = hexToRgb(b);
    return rgbToHex(ra[0] + (rb[0] - ra[0]) * t, ra[1] + (rb[1] - ra[1]) * t, ra[2] + (rb[2] - ra[2]) * t);
  }
  function hueDistance(a, b) {
    return Math.abs((((a - b) % 360) + 540) % 360 - 180);
  }

  // 案B：既存パレットから最寄り2組を選び、色相距離＋明度差で滑らかに補間
  function pickBlendedPalette(palettes, col) {
    const targetH = ((Number(col && col.h) || 0) % 360 + 360) % 360;
    const targetL = Number.isFinite(Number(col && col.l)) ? Number(col.l) : 50;
    const ranked = palettes
      .map(p => ({ p, d: hueDistance(targetH, p.h) }))
      .sort((a, b) => a.d - b.d);
    const p1 = ranked[0].p;
    const p2 = ranked[1] ? ranked[1].p : p1;
    const denom = Math.max(1, ranked[0].d + (ranked[1] ? ranked[1].d : 1));
    const t = Math.max(0, Math.min(0.48, ranked[0].d / denom));
    // 明度差を既存パレットの dark/hi 範囲内でごく控えめ（±12%）に反映し同系品種の微差を保つ
    const lBias = Math.max(-0.12, Math.min(0.12, (targetL - 52) / 140));
    const blendKey = (k, darkK, hiK) => {
      const base = mixHex(p1[k], p2[k], t);
      if (lBias > 0.01 && hiK) return mixHex(base, mixHex(p1[hiK], p2[hiK], t), lBias);
      if (lBias < -0.01 && darkK) return mixHex(base, mixHex(p1[darkK], p2[darkK], t), -lBias);
      return base;
    };
    return {
      out:  mixHex(p1.out, p2.out, t),
      dark: blendKey('dark', 'out', 'mid'),
      mid:  blendKey('mid', 'dark', 'hi'),
      hi:   blendKey('hi', 'mid', 'spec'),
      spec: mixHex(p1.spec, p2.spec, t)
    };
  }

  function isInitialVariety(cropId, variety) {
    if (!variety || !variety.id) return true;
    return variety.generation === 0 || variety.id === `${cropId}_v0`;
  }

  function createVarietyCropSprite(cropId, stage, variety) {
    if (isInitialVariety(cropId, variety) || !window.Varieties || !window.Varieties.describeLook) {
      return createCropSprite(cropId, stage);
    }
    const look = window.Varieties.describeLook(variety, cropId);
    const seed = hashVarietySeed(`${variety.id}:${cropId}`);
    const rng = makeSeededRng(seed);
    const leaf = pickBlendedPalette(EXISTING_LEAF_PALETTES, look.leafColor || { h: 112, s: 55, l: 42 });
    const fruit = pickBlendedPalette(EXISTING_FRUIT_PALETTES, look.fruitColor || { h: 288, s: 65, l: 55 });
    const stemLift = Math.max(-3, Math.min(4, Math.round((look.stemHeight - 1.0) * 7)));
    const fruitCount = Math.max(1, Math.min(5, Math.round(look.fruitCount || 1)));
    const jx = () => Math.round((rng() - 0.5) * 2);
    const jy = () => Math.round((rng() - 0.5) * 2);

    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');

    if (stage === 0) {
      [[8, 12], [20, 10], [14, 20], [22, 22], [9, 23]].forEach(([x, y]) => {
        px(ctx, x, y + 2, 3, 1, fruit.out);
        px(ctx, x, y, 3, 2, fruit.hi);
        px(ctx, x, y, 1, 1, fruit.spec);
      });
      return c;
    }

    if (stage === 1) {
      const ly = Math.max(11, 16 - Math.round(stemLift * 0.6));
      pixelEllipse(ctx, 16, 25, 6, 2, 'rgba(20, 26, 14, 0.25)');
      drawBlobCluster(ctx, [[12, ly, 4, 3], [20, ly, 4, 3], [16, ly + 4, 2, 5 + Math.max(0, stemLift)]], leaf.out, leaf.mid);
      pixelEllipse(ctx, 12, ly - 1, 3, 2, leaf.hi);
      pixelEllipse(ctx, 20, ly - 1, 3, 2, leaf.mid);
      px(ctx, 11, ly - 2, 2, 1, leaf.spec);
      return c;
    }

    if (stage === 2) {
      const cy = Math.max(12, 18 - stemLift);
      pixelEllipse(ctx, 16, 26, 10, 3, 'rgba(20, 26, 14, 0.25)');
      drawBlobCluster(ctx, [
        [16, cy, 9, 7], [10, cy - 2, 6, 5], [22, cy - 2, 6, 5], [16, cy - 6, 6, 5]
      ], leaf.out, leaf.dark);
      pixelEllipse(ctx, 16, cy - 3, 7, 5, leaf.mid);
      pixelEllipse(ctx, 14, cy - 6, 5, 3, leaf.hi);
      px(ctx, 13, cy - 7, 3, 1, leaf.spec);
      // 蕾の色を品種の実の色でほのかに表現
      px(ctx, 15 + jx(), cy - 4, 2, 2, fruit.hi);
      return c;
    }

    // Stage 3: 品種の葉色・実色・実の数・茎の高さを反映した HD-2D 収穫ドット絵
    pixelEllipse(ctx, 16, 27, 11, 3, 'rgba(20, 24, 12, 0.28)');
    const topY = Math.max(4, 11 - stemLift);

    // 実の配置スロット（1〜5個をバランス良く＋品種シードでわずかに個性付け）
    const pickSlots = (slots, count) => slots.slice(0, count).map(([sx, sy]) => [
      Math.max(6, Math.min(26, sx + jx())),
      Math.max(6, Math.min(24, sy + jy()))
    ]);

    if (cropId === 'turnip') {
      // 葉冠（茎の高さに応じて上下）
      const leafY = Math.max(5, 8 - stemLift);
      drawBlobCluster(ctx, [[12, leafY, 5, 4], [20, leafY, 5, 4], [16, leafY - 1, 5, 4]], leaf.out, leaf.mid);
      pixelEllipse(ctx, 14, leafY - 2, 4, 2, leaf.hi);
      px(ctx, 13, leafY - 3, 2, 1, leaf.spec);
      if (fruitCount === 1) {
        drawBlobCluster(ctx, [[16, 19, 9, 8], [16, 24, 5, 4]], fruit.out, '#f7f0e2');
        pixelEllipse(ctx, 16, 15, 8, 4, fruit.mid);
        pixelEllipse(ctx, 14, 14, 5, 2, fruit.hi);
        pixelEllipse(ctx, 19, 22, 4, 4, '#dfd2bc');
        px(ctx, 12, 18, 2, 4, '#ffffff');
      } else {
        const pts = pickSlots([[16, 19], [9, 21], [23, 21], [12, 15], [20, 15]], fruitCount);
        pts.forEach(([bx, by], idx) => {
          const rx = idx === 0 ? 6 : 4;
          const ry = idx === 0 ? 6 : 4;
          drawBlobCluster(ctx, [[bx, by, rx, ry]], fruit.out, '#f7f0e2');
          pixelEllipse(ctx, bx, by - Math.max(1, ry - 3), rx - 1, Math.max(2, ry - 2), fruit.mid);
          px(ctx, bx - 1, by - Math.max(1, ry - 3), 2, 1, fruit.spec);
        });
      }
    } else if (cropId === 'daikon') {
      const leafY = Math.max(4, 7 - stemLift);
      drawBlobCluster(ctx, [[11, leafY, 5, 4], [21, leafY, 5, 4], [16, leafY - 1, 5, 4]], leaf.out, leaf.mid);
      pixelEllipse(ctx, 14, leafY - 2, 4, 2, leaf.hi);
      px(ctx, 15, leafY - 3, 2, 1, leaf.spec);
      if (fruitCount === 1) {
        drawBlobCluster(ctx, [[16, 15, 7, 6], [16, 21, 6, 6], [16, 26, 3, 3]], fruit.out, '#f5f2e6');
        pixelEllipse(ctx, 16, 13, 6, 3, fruit.mid);
        pixelEllipse(ctx, 14, 12, 4, 2, fruit.hi);
        pixelEllipse(ctx, 18, 21, 3, 5, '#d8d2be');
        px(ctx, 12, 16, 2, 7, fruit.spec);
      } else {
        const pts = pickSlots([[16, 19], [9, 20], [23, 20], [12, 16], [20, 16]], fruitCount);
        pts.forEach(([bx, by], idx) => {
          const rx = idx === 0 ? 5 : 4;
          const ry = idx === 0 ? 8 : 6;
          drawBlobCluster(ctx, [[bx, by, rx, ry]], fruit.out, '#f5f2e6');
          pixelEllipse(ctx, bx, by - Math.max(2, ry - 4), rx - 1, Math.max(2, Math.floor(ry * 0.4)), fruit.mid);
          px(ctx, bx - 1, by - Math.max(2, ry - 4), 2, 2, fruit.spec);
        });
      }
    } else if (cropId === 'potato' || cropId === 'yam') {
      drawBlobCluster(ctx, [[16, topY, 10, 6], [10, topY - 1, 6, 4], [22, topY - 1, 6, 4]], leaf.out, leaf.mid);
      pixelEllipse(ctx, 14, topY - 3, 6, 3, leaf.hi);
      px(ctx, 13, topY - 4, 2, 1, leaf.spec);
      const pts = pickSlots([[11, 21], [21, 22], [16, 18], [8, 17], [24, 18]], fruitCount);
      pts.forEach(([bx, by]) => {
        drawBlobCluster(ctx, [[bx, by, 5, 4]], fruit.out, fruit.mid);
        pixelEllipse(ctx, bx - 1, by - 2, 3, 2, fruit.hi);
        px(ctx, bx - 1, by + 1, 1, 1, fruit.dark);
      });
    } else if (cropId === 'strawberry' || cropId === 'tomato') {
      const bushY = Math.max(11, 15 - Math.round(stemLift * 0.7));
      drawBlobCluster(ctx, [[16, bushY, 11, 9], [10, bushY - 1, 6, 6], [22, bushY - 1, 6, 6]], leaf.out, leaf.dark);
      pixelEllipse(ctx, 15, bushY - 4, 7, 4, leaf.mid);
      pixelEllipse(ctx, 13, bushY - 5, 4, 2, leaf.hi);
      const pts = pickSlots([[10, 19], [21, 20], [16, 13], [8, 13], [23, 14]], fruitCount);
      pts.forEach(([bx, by]) => {
        const r = cropId === 'tomato' ? 4 : 4;
        drawBlobCluster(ctx, [[bx, by, r, cropId === 'strawberry' ? 5 : r]], fruit.out, fruit.mid);
        px(ctx, bx - 2, by - 2, 2, 2, fruit.hi);
        px(ctx, bx - 1, by - 2, 1, 1, fruit.spec);
        if (cropId === 'strawberry') {
          px(ctx, bx + 1, by + 1, 1, 1, '#ffe899');
          px(ctx, bx - 1, by + 2, 1, 1, '#ffe899');
        } else {
          px(ctx, bx, by - 3, 2, 1, leaf.mid);
        }
      });
    } else if (cropId === 'corn') {
      const stalkH = Math.min(13, 10 + Math.max(0, stemLift));
      const stalkY = Math.max(12, 16 - Math.round(stemLift * 0.5));
      drawBlobCluster(ctx, [[16, stalkY, 5, stalkH], [8, stalkY + 1, 5, 4], [24, stalkY + 2, 5, 4]], leaf.out, leaf.mid);
      pixelEllipse(ctx, 14, stalkY - 4, 3, 3, leaf.hi);
      const pts = pickSlots([[16, 13], [11, 17], [21, 17], [13, 9], [19, 10]], fruitCount);
      pts.forEach(([bx, by], idx) => {
        const rw = idx === 0 ? 4 : 3;
        const rh = idx === 0 ? 7 : 5;
        drawBlobCluster(ctx, [[bx, by, rw, rh]], fruit.out, fruit.mid);
        pixelEllipse(ctx, bx - 1, by - 1, Math.max(1, rw - 2), Math.max(2, rh - 2), fruit.hi);
        px(ctx, bx - 1, by - rh + 2, 1, 3, fruit.spec);
      });
    } else if (cropId === 'melon' || cropId === 'pumpkin') {
      const baseLeafY = Math.max(18, 22 - Math.round(stemLift * 0.5));
      drawBlobCluster(ctx, [[16, baseLeafY, 12, 5]], leaf.out, leaf.mid);
      pixelEllipse(ctx, 14, baseLeafY - 1, 8, 2, leaf.hi);
      // 茎（stemHeight で高さ変化）
      const stemTop = Math.max(2, 6 - stemLift);
      px(ctx, 14, stemTop, 4, 6, leaf.out);
      px(ctx, 15, stemTop + 1, 2, 4, leaf.hi);
      if (fruitCount === 1) {
        drawBlobCluster(ctx, [[16, 17, 10, 9]], fruit.out, fruit.mid);
        pixelEllipse(ctx, 15, 16, 8, 7, fruit.hi);
        pixelEllipse(ctx, 13, 14, 4, 3, fruit.spec);
        [11, 16, 21].forEach(rx => px(ctx, rx, 10, 1, 13, fruit.dark));
      } else {
        const pts = pickSlots([[16, 18], [9, 20], [23, 20], [11, 13], [21, 13]], fruitCount);
        pts.forEach(([bx, by], idx) => {
          const rx = idx === 0 ? 7 : 5;
          const ry = idx === 0 ? 6 : 4;
          drawBlobCluster(ctx, [[bx, by, rx, ry]], fruit.out, fruit.mid);
          pixelEllipse(ctx, bx - 1, by - 1, Math.max(2, rx - 2), Math.max(2, ry - 2), fruit.hi);
          px(ctx, bx - 2, by - 2, 2, 1, fruit.spec);
          px(ctx, bx, by - ry + 2, 1, ry * 2 - 3, fruit.dark);
        });
      }
    } else {
      // winterherb その他
      const cy = Math.max(12, 17 - Math.round(stemLift * 0.6));
      drawBlobCluster(ctx, [[16, cy + 2, 9, 7], [16, cy - 4, 5, 5]], leaf.out, leaf.mid);
      pixelEllipse(ctx, 15, cy, 6, 4, leaf.hi);
      const pts = pickSlots([[16, cy - 2], [10, cy + 1], [22, cy + 1], [12, cy - 5], [20, cy - 5]], fruitCount);
      pts.forEach(([bx, by]) => {
        drawBlobCluster(ctx, [[bx, by, 3, 4]], fruit.out, fruit.mid);
        px(ctx, bx - 1, by - 2, 2, 2, fruit.hi);
        px(ctx, bx, by - 2, 1, 1, fruit.spec);
      });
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

  // --- タスクB: 左上光源リムライト後処理（左上 dx=-1,dy=-1 透過隣接の輪郭1pxを輪郭色+白50%ブレンドに変換） ---
  function applyRimLight(canvas) {
    if (!canvas || !canvas.getContext) return canvas;
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, w, h);
    const src = new Uint8ClampedArray(img.data);
    const dst = img.data;

    const isTransparent = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return true;
      // alpha < 128 は透明ピクセルおよび足元の半透明接地影（alpha≈89）を透過背景として判定
      return src[(y * w + x) * 4 + 3] < 128;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        // 半透明の足元影自体は光らせず、不透明なスプライト輪郭のみ対象にする
        if (src[i + 3] < 200) continue;
        // 光源方向（左上: dx=-1, dy=-1）に透明ピクセルが隣接していること
        if (!isTransparent(x - 1, y - 1)) continue;

        // 3x3近傍の外向き法線（Sobel重み）で右向き斜面・靴底面を除外し、左上〜上〜左縁の輪郭1pxのみ抽出
        let nx = 0, ny = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (isTransparent(x + dx, y + dy)) {
              const wgt = (dx === 0 || dy === 0) ? 2 : 1;
              nx += dx * wgt;
              ny += dy * wgt;
            }
          }
        }
        if (nx + ny > -2 || nx > 1 || ny > 1) continue;

        // 輪郭色を50%白ブレンドした明るい同系色で上書き
        dst[i]     = (src[i] + 255) >> 1;
        dst[i + 1] = (src[i + 1] + 255) >> 1;
        dst[i + 2] = (src[i + 2] + 255) >> 1;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  // --- HD Plump Animals（リムライト＋藍色半透明接地影対応） ---
  function createChicken(frame = 0, noRim = false) {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    const bob = frame ? -2 : 0;
    pixelEllipse(ctx, 16, 27, 9, 3, 'rgba(20, 28, 60, 0.35)');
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
    return noRim ? c : applyRimLight(c);
  }

  function createCow(frame = 0, noRim = false) {
    const c = makeCanvas(44, 36);
    const ctx = c.getContext('2d');
    const bob = frame ? -2 : 0;
    pixelEllipse(ctx, 22, 31, 16, 3, 'rgba(20, 28, 60, 0.35)');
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
    return noRim ? c : applyRimLight(c);
  }

  function createDog(frame = 0, noRim = false) {
    const c = makeCanvas(36, 32);
    const ctx = c.getContext('2d');
    const wag = frame ? 2 : 0;
    pixelEllipse(ctx, 18, 27, 11, 3, 'rgba(20, 28, 60, 0.35)');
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
    return noRim ? c : applyRimLight(c);
  }

  function createCat(frame = 0, noRim = false) {
    const c = makeCanvas(36, 32);
    const ctx = c.getContext('2d');
    const wag = frame ? 2 : 0;
    pixelEllipse(ctx, 18, 27, 10, 3, 'rgba(20, 28, 60, 0.35)');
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
    return noRim ? c : applyRimLight(c);
  }

  function createTurtle(frame = 0, noRim = false) {
    const c = makeCanvas(36, 32);
    const ctx = c.getContext('2d');
    const step = frame ? 1 : 0;
    pixelEllipse(ctx, 18, 27, 11, 3, 'rgba(20, 28, 60, 0.35)');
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
    return noRim ? c : applyRimLight(c);
  }

  // --- 32x44 Octopath風2頭身チビキャラクター（案2採用：かわいい系48%／かっこいい系44%・4階調髪＆光の帯） ---
  function createPerson(opts, dir = 'down', frame = 0) {
    const c = makeCanvas(32, 44);
    const ctx = c.getContext('2d');
    const walk = frame === 1;
    const bob = walk ? -1 : 0;

    // 左向きは右向きをリムライト適用前に左右反転し、反転後に左上光源リムライトを適用
    if (dir === 'left') {
      const tmp = createPerson(Object.assign({}, opts, { _noRim: true }), 'right', frame);
      ctx.save();
      ctx.translate(32, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
      return opts._noRim ? c : applyRimLight(c);
    }

    const charId = opts.charId || null;
    const vibe = opts.vibe || (
      (charId === 'goran' || charId === 'chen' || charId === 'ren') ? 'cool'
        : (charId === 'mirabelle' || charId === 'lilia') ? 'cute'
        : 'mid'
    );
    const isCool = vibe === 'cool';
    const isCute = vibe === 'cute';

    // 虹彩の明色（2階調用）を自動導出
    const baseEye = opts.eyeColor || '#2e4a68';
    const lightenHex = (hex, amt = 46) => {
      const m = String(hex || '').replace('#', '');
      if (m.length !== 6) return '#6b8cae';
      const r = Math.min(255, parseInt(m.slice(0, 2), 16) + amt);
      const g = Math.min(255, parseInt(m.slice(2, 4), 16) + amt);
      const b = Math.min(255, parseInt(m.slice(4, 6), 16) + amt);
      return `rgb(${r},${g},${b})`;
    };

    const pal = {
      O: opts.outline || '#472816', // 濃い同系色輪郭（黒禁止）
      u: opts.skinO || '#875438',   // 肌セルアウト輪郭
      S: opts.skin || '#f2c9a0',    // 肌下地
      s: opts.skinSh || '#d19a6e',  // 肌影
      h: opts.skinHi || '#ffe9c9',  // 肌ハイライト
      B: '#f4959e',                 // 頬色
      E: '#3b2214',                 // まぶた・眉ライン
      W: '#f7f4ec',                 // 白目
      I: baseEye,                   // 虹彩濃
      i: opts.eyeLight || lightenHex(baseEye, 48), // 虹彩明
      w: '#ffffff',                 // 右上統一ハイライト
      m: '#9e5c47',                 // 口1px
      F: opts.beard ? (opts.hair || '#6b4a2e') : (opts.skinSh || '#d19a6e'),
      H: opts.hair || '#6b4a2e',    // 髪下地
      L: opts.hairHi || '#966b47',  // 髪ハイライト帯（光の横帯）
      D: opts.hairSh || '#472e1a',  // 髪影（毛先締め）
      C: opts.shirt || '#d44b38',   // 上着・主役色
      c: opts.shirtSh || '#962b1d', // 上着影
      N: opts.innerColor || '#efe3ce', // 下地シャツ・インナー層
      n: opts.innerSh || '#c9b79c', // 下地影
      V: opts.apronColor || '#7d4a26', // 前掛け・ベスト等の重ね層
      v: opts.apronSh || '#522e15',
      T: opts.collar || '#fff6e4',  // 襟（2px帯）・ショール・白エプロン
      t: opts.collarSh || '#d8c8b0',// 襟影・袖口カフス
      P: opts.pants || '#426ea8',   // ズボン
      p: opts.pantsSh || '#284875', // ズボン影
      M: opts.pantsHem || lightenHex(opts.pants || '#426ea8', 34), // ズボンの裾折り返し
      G: '#f7d259',                 // 金バックル・ブローチ（#f7d259）
      b: opts.beltColor || '#3b2212', // 腰の1px暗色ベルト帯・サスペンダー
      K: opts.bootColor || '#784627', // 色分け靴明
      k: opts.bootDark || '#472512',  // 色分け靴暗
      A: opts.hat || opts.hair || '#e6bc58',
      a: opts.hatHi || opts.hairHi || '#fae48c',
      d: opts.hatSh || '#b58430',
      R: opts.ribbon || opts.shirt || '#c94032', // リボン・ネッカチーフ
      q: opts.hatBand || opts.ribbon || '#3e5a7a', // 帽子リボン帯
      r: '#ffd1e0'
    };

    // 0-5: 足元の藍色の半透明接地影（ボトムアンカー y=40 固定）
    pixelEllipse(ctx, 16, 40, 8.2, 2.5, 'rgba(20, 28, 60, 0.35)');

    const hatStyle = opts.hatStyle !== undefined ? opts.hatStyle : (opts.hat ? 'straw' : null);
    const outfit = opts.outfit || (opts.overalls ? 'overalls' : 'tunic');
    // 髪型タイプ解決（住人6名＋主人公8プリセット対応）
    const hairKind = charId === 'goran' ? 'short_cap'
      : charId === 'chen' ? 'spiky_cap'
      : charId === 'mirabelle' ? 'ponytail'
      : charId === 'lily' ? 'outflip'
      : charId === 'lilia' ? 'center_long'
      : charId === 'ren' ? 'side_braid'
      : opts.hairStyleId === 'h2' ? 'center_long'
      : opts.hairStyleId === 'h3' ? 'ponytail'
      : opts.hairStyleId === 'h5' ? 'side_braid'
      : opts.hairStyleId === 'h7' ? 'outflip'
      : opts.hairStyleId === 'h8' ? 'spiky_cap'
      : opts.longHair ? 'center_long' : 'short';

    // 案2ベース頭身: coolは頭15px(y=7..21)+体脚19px(y=22..40)=34px(44.1%)、cute/midは頭16px(y=8..23)+体脚17px(y=24..40)=33px(48.5%)
    const headY = (isCool ? 7 : 8) + bob;
    const bodyY = (isCool ? 22 : 24) + bob;
    const ox21 = 5; // 幅21列で中央 x=15 (5..25)

    // 頭頂〜帽子グリッド（21列・4階調＋光の横帯）
    const buildCrown21 = () => {
      if (hatStyle === 'straw') {
        return [
          '.....OOOOOOOOOOO.....',
          '...OOAAAaaaaaAAAOO...',
          '..OAAaaaaaaaaaaaAAO..',
          '..OAAAqqqqqqqqqAAAO..',
          '.OAAAaaaaaaaaaaaAAAO.',
          '.OdddddddddddddddddO.'
        ];
      }
      if (hatStyle === 'cap') {
        // ゴランはキャップ縁中央に金のバックル1px(G)、チェンは金飾り帯
        const bandRow = charId === 'chen'
          ? '..OAAAqqqGGGqqqAAAO..'
          : '..OAAAbbbbGbbbbAAAO..';
        return [
          '.....OOOOOOOOOOO.....',
          '...OOAAAaaaaaAAAOO...',
          '..OAAaaaaaaaaaaaAAO..',
          bandRow,
          '.OAAAAAAAAAAAAAAAAAO.',
          '.OdddddddddddddddddO.'
        ];
      }
      if (hairKind === 'center_long') {
        // センター分けロング（中央に分け目の谷＋頭頂〜上1/3にLの光の横帯）
        return [
          '....OOOOO.OOOOO......'.slice(0, 21),
          '..OOHHHLLOHLLHHHOO...',
          '.OHHLLLLLHDLLLLLHHO..',
          '.OHHLLHHHHHHHHLLHHO..',
          '.OHHHHHHHHHHHHHHHHO..',
          '.OHHDHHHHHHHHHHDHHO..'
        ];
      }
      // 帽子なし4階調ヘアトップ（頭頂〜上1/3に2〜3pxのhairHi横帯）
      return [
        '.....OOOOOOOOOOO.....',
        '...OOHHHLLLLLHHHOO...',
        '..OHHLLLLLLLLLLLHHO..',
        '.OHHLLHHHHHHHHHLLHHO.',
        '.OHHHHHHHHHHHHHHHHHO.',
        '.OHHDHHHHHHHHHHHDHHO.'
      ];
    };

    const crownRows = buildCrown21();

    if (dir === 'down') {
      // 0. 背負い鞄（チェンの行商リュックは胴体の背面に描き、袖に収めた手ポーズを邪魔しない）
      if (opts.prop === 'pack') {
        px(ctx, 5, 20 + bob, 4, 8, pal.O);
        px(ctx, 6, 21 + bob, 2, 6, '#b57b3c');
        px(ctx, 6, 21 + bob, 2, 2, '#e8bc72');
        px(ctx, 23, 20 + bob, 4, 8, pal.O);
        px(ctx, 24, 21 + bob, 2, 6, '#9c652d');
      }

      // 1. 背面側の髪（リリアのセンター分けロング・リリィの外ハネ後部）
      if (hairKind === 'center_long') {
        drawGrid(ctx, [
          '.OHHLH.........HLHHO.',
          'OHHHDH.........HDHHHO',
          'OHHHDH.........HDHHHO',
          'OHHHDH.........HDHHHO',
          'OHHDDH.........HDDHHO',
          '.OHDDH.........HDDHO.',
          '.OHDDO.........ODDHO.',
          '..OOO...........OOO..'
        ], pal, ox21, headY + 13);
      } else if (hairKind === 'outflip') {
        // 麦わら帽下の外ハネセミロング（肩の上で外側にキュッと跳ねる4階調毛先）
        drawGrid(ctx, [
          '..OHLH.........HLHO..',
          '..OHHH.........HHHO..',
          '.OHHDH.........HDHHO.',
          'OOHDDH.........HDDHOO',
          'ODDDDO.........ODDDDO',
          '.OOOO...........OOOO.'
        ], pal, ox21, headY + 11);
      }

      // 2. タスクB-2: 服の多層構造 bodyRows（下地→上着→ベルト/サスペンダー→2px襟/スカーフ→金バックル/ブローチ1px＋立ち差分ポーズ）
      let torsoRows;
      if (charId === 'goran') {
        // ゴラン：クリーム下地シャツ(N)＋茶上着(C)＋2px襟帯(T)＋襟金ボタン1px(G)＋サスペンダー(b+G)＋腰1pxベルト(b+G)＋立ちポーズは手を腰に！
        torsoRows = walk ? [
          '...OOCCTTTTTTTCCOO...',
          '..OCCCCTTTTTTTCCCCO..',
          '.OCCcbNNNTGTNNNbcCCO.',
          '.OCCObGNNNNNNNGbOCCO.',
          '.OCCtObNNNNNNNbOtCCO.',
          '.OSSO.bbbbGbbbb.OSSO.',
          '..OO.OPPPPPPPPPO.OO..',
          '.....OPPPPpPPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ] : [
          '...OOCCTTTTTTTCCOO...',
          '..OCCCCTTTTTTTCCCCO..',
          '.OCCcbNNNTGTNNNbcCCO.',
          'OCCcObGNNNNNNNGbOcCCO',
          'OCCtO.ObNNNNNbO.OtCCO',
          '.OSSsObbbbGbbbbOsSSO.',
          '..OO.OPPPPPPPPPO.OO..',
          '.....OPPPPpPPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ];
      } else if (charId === 'chen') {
        // チェン：立たせた2pxスタンドカラー(T)＋金ブローチ留め1px(G)＋芥子外衣(C)と濃色下地(N)の2層＋腰1px帯ベルト(b+G)＋立ちポーズは手を広い袖に収める！
        torsoRows = walk ? [
          '..OOOTTTTTTTTTTTOOO..',
          '..OCCCTTTTtTTTTCCCO..',
          '.OCCccNNNTGTNNNccCCO.',
          '.OCCtOcCNNNNNNCcOtCCO',
          '.OSSO.OCCCCCCCCO.OSSO',
          '..OO..ObbbbGbbbbO.OO.',
          '....OCCNNNPNNNCCO....',
          '....OCCpPPPPPpCCO....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ] : [
          '..OOOTTTTTTTTTTTOOO..',
          '..OCCCTTTTtTTTTCCCO..',
          '.OCCccNNNTGTNNNccCCO.',
          '.OCCCcCTSsSsSTCcCCCO.',
          '..OCCCctTTTTTtcCCCO..',
          '...OObbbbbGbbbbbOO...',
          '....OCCNNNPNNNCCO....',
          '....OCCpPPPPPpCCO....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ];
      } else if (charId === 'ren') {
        // レン：濃炭下地(N)＋朱赤上着(C)＋2px襟帯(T)+金リベット1px(G)＋鍛冶革前掛け(V)＋腕まくり素腕(S)＋腰1pxベルト(b+G)
        torsoRows = [
          '...OOCCTTTTTTTCCOO...',
          '..OCCCCTTTTTTTCCCCO..',
          '.OCCTONNNTGTNNNOTCCO.',
          '.OSSsONVVVVVVVNOsSSO.',
          '.OSSsOCVVvVvVVCOsSSO.',
          '..OSSObbbbGbbbbOSSO..',
          '...OOOPPVVVVVPPOOO...',
          '.....OPPVvvvVPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ];
      } else if (charId === 'mirabelle') {
        // ミラベル：丸シルエット・深緑ワンピ(C)＋2px白丸襟(T)＋ピンクタイ(R)＆金ブローチ1px(G)＋白エプロン(T)＋下地ペチコート裾(N)＋腰1pxベルト(b+G)
        torsoRows = [
          '....OOCCTTTTTCCOO....',
          '...OCCCCTTTTTCCCCO...',
          '..OCCcCCCRGRCCCcCCO..',
          '..OCCtCCCTTTCCCtCCO..',
          '..OSSObbbbGbbbbOSSO..',
          '...OOOCTTTTTTTCOOO...',
          '...OCCCTTTTTTTCCCO...',
          '...OCCcTTTTTTTcCCO...',
          '...OCccctttttcccCO...',
          '....OOONNNNNNNOOO....'
        ];
      } else if (charId === 'lily') {
        // リリィ：紺セーラー上着(C)＋2px白セーラー襟(T)＋赤ネッカチーフ(R)＆金ブローチ1px(G)＋白インナー下地(N)＋白カフス(t)＋腰1pxベルト(b+G)＋マリン裾(M)
        torsoRows = [
          '...OOTTTTTTTTTTTOO...',
          '..OOCTTTTTTTTTTTCOO..',
          '..OCCOTTTRGRTTTOCCO..',
          '..OCCtCCNNRNNCCtCCO..',
          '..OSSObbbbGbbbbOSSO..',
          '...OOOPPPPPPPPPOOO...',
          '.....OPPPPpPPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ];
      } else if (charId === 'lilia') {
        // リリア：藤色ローブ(C)＋薄若草の肩掛けショール(T/t)＋2px襟帯＆金ブローチ1px(G)＋生成りインナー層(N)＋腰1pxベルト(b+G)
        torsoRows = [
          '....OOTTTTTTTTTOO....',
          '...OOTTTTTTTTTTTOO...',
          '..OTTTtTTRGRTTtTTTO..',
          '..OCCttCCNNNCCttCCO..',
          '..OSSObbbbGbbbbOSSO..',
          '...OOOCCCNNNCCCOOO...',
          '...OCCCCCNNNCCCCCO...',
          '...OCCcCCNNNCCcCCO...',
          '...OCcccNNNNNcccCO...',
          '....OOONNNNNNNOOO....'
        ];
      } else if (isCool) {
        torsoRows = outfit === 'overalls' ? [
          '...OOCCTTTTTTTCCOO...',
          '..OCCCCTTTTTTTCCCCO..',
          '.OCCOPCCCTGTCCCPOCCO.',
          '.OCCOGPPPPPPPPPGOCCO.',
          'OCCtO.OPPPPPPPPO.OtCC',
          'OSSO..ObbbbGbbbbO.OSS',
          '.OO...OPPPPPPPPPO..OO',
          '.....OPPPPppPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ] : outfit === 'sailor' ? [
          '...OOTTTTTTTTTTTOO...',
          '..OOCTTTTTTTTTTTCOO..',
          '.OCCOTTTRGRTTTCCOCCO.',
          '.OSSOCCPPPPPPPCCOSSO.',
          '.OcSO.OPPPPPPPPO.OScO',
          '..OO..ObbbbGbbbbO.OO.',
          '.....OPPPPPPPPPO.....',
          '.....OPPPPppPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ] : [
          '...OOCCTTTTTTTCCOO...',
          '..OCCCCTTTTTTTCCCCO..',
          '.OCCtCCNNTGTNNCCtCCO.',
          '.OCCOCCCCNNNCCCCOCCO.',
          '.OCCOCCCCNNNCCCCOCCO.',
          '.OSSObbbbGbbbbbbOSSO.',
          '..OO.OPPPPPPPPPO.OO..',
          '.....OPPPPppPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ];
      } else {
        torsoRows = outfit === 'apron' ? [
          '....OOCCTTTTTCCOO....',
          '...OCCCCTTTTTCCCCO...',
          '..OCCtCCCRGRCCCtCCO..',
          '..OCCOCCCCTTTCCOCCO..',
          '..OSSObbbbGbbbbOSSO..',
          '...OOOCTTTTTTTCOOO...',
          '...OCCCTTTTTTTCCCO...',
          '...OCCcTTTTTTTcCCO...',
          '...OCccctttttcccCO...',
          '....OOONNNNNNNOOO....'
        ] : outfit === 'sailor' ? [
          '...OOTTTTTTTTTTTOO...',
          '..OOCTTTTTTTTTTTCOO..',
          '..OCCOTTTRGRTTTOCCO..',
          '..OCCtCCNNRNNCCtCCO..',
          '..OSSObbbbGbbbbOSSO..',
          '...OOOPPPPPPPPPOOO...',
          '.....OPPPPppPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ] : outfit === 'overalls' ? [
          '....OOCCTTTTTCCOO....',
          '...OCCCCTTTTTCCCCO...',
          '..OCCOPCCCGCCCPOCCO..',
          '..OCCtGPPPPPPPGOtCO..',
          '..OCCOPPPPPPPPPOCCO..',
          '..OSSObbbbGbbbbOSSO..',
          '...OOOPPPPPPPPPOOO...',
          '.....OPPPPppPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OMMpO.OpMMO.....'
        ] : [
          '....OOCCTTTTTCCOO....',
          '...OCCCCTTTTTCCCCO...',
          '..OCCtCCNTGTNCCtCCO..',
          '..OCCOCCCNNNCCCOCCO..',
          '..OSSObbbbGbbbbOSSO..',
          '...OOOPPPPPPPPPOOO...',
          '.....OPPPPppPPPO.....',
          '.....OPPPpOpPPPO.....',
          '.....OPPpO.OpPPO.....',
          '.....OMMpO.OpMMO.....'
        ];
      }
      drawGrid(ctx, torsoRows, pal, ox21, bodyY);

      // 色分けされたブーツ・足元（ボトムアンカー y=40 に接地）
      const bootY = isCool ? 34 : 34;
      const bootRows = walk ? [
        '.....OKKkO.OpPPO.....',
        '.....OKkkO.OKKKO.....',
        '....OkkkkO.OKKkO.....',
        '....OOOOO..OKkkO.....',
        '...........OOOOO.....',
        '.....................'
      ] : [
        '.....OKKKO.OKKKO.....',
        '.....OKKkO.OkKKO.....',
        '.....OKkkO.OkkKO.....',
        '.....OkkkO.OkkkO.....',
        '....OkkkkO.OkkkkO....',
        '....OOOOO...OOOOO....'
      ];
      drawGrid(ctx, bootRows, pal, ox21, bootY);

      // 3. 顔＆前髪（5-1の系統別ルール＋前髪束分割＋4階調ヘア）
      let faceRows;
      if (isCool) {
        // かっこいい系（頭15px: crown 6行 + face 9行 = 15px）：目3x2・目間3px・斜め眉1px＋まぶた1px
        const bangTop = charId === 'goran'
          ? '.OHHLLHHhSSShHHLLHHO.' // ゴラン：額をしっかり出す短髪
          : charId === 'chen'
            ? 'OOHLHHhSShhhSShHHLHOO' // チェン：帽子下から外へ跳ねる短髪
            : '.OHHLLHHLLLLHHHDHHHO.'; // レン：精悍な斜め分け前髪
        const bangMid = charId === 'chen'
          ? 'ODHHEsshhhhhssEHHDHO.'
          : '.OHDHEsshhhhhssEHDHO.';
        faceRows = [
          bangTop,
          bangMid,
          '.uHDSsEESSSSSEEsSDHu.', // 1px斜め眉＋まぶたライン
          '.uHSSSIIwSSSIIwSSSHu.', // 目3x2・目間3px・右上ハイライト統一
          '.uHSSSWiISSSWiISSSHu.',
          '..uSSSSSSSSSSSSSSSu..',
          '..uSsSSSSSmSSSSSsSu..',
          opts.beard ? '...uSSFFFFFFFFFSSu...' : '...uSssSSSSSSSssSu...',
          '.....uuOOOOOOOuu.....'
        ];
      } else if (isCute) {
        // かわいい系（頭16px: crown 6行 + face 10行 = 16px）：目3x3低位置・目間2px・眉なし・頬色2px
        const bang1 = hairKind === 'center_long'
          ? '.OHHHDHhSSSShHDHHHO..' // リリア：綺麗なセンター分け前髪
          : '.OHHHDHHhSShHHDHHHO..'; // ミラベル：ふんわり束分割前髪
        faceRows = [
          bang1,
          '.uHDHSSShhhhSSSHDHu..',
          '.uHSSSSSSSSSSSSSSHu..', // 眉なし・目を1段下げて愛らしく
          '.uHSSSEIwSSEIwSSSHu..', // 目3x3・目間2px・右上ハイライト統一
          '.uHSSSIIiSSIIiSSSHu..',
          '.uHSSSWiiSSWiiSSSHu..',
          '.uHSBBSSSSSSSSBBSHu..', // 必須・頬色2px
          '..uSSSSSSmSSSSSSSu...',
          '...uSssSSSSSSssSu....',
          '.....uuOOOOOOuu......'
        ];
      } else {
        // 中間系（リリィ・主人公 標準 頭16px）：目3x2・目間3px・薄眉・頬色1px
        faceRows = [
          '.OHHLLHHhSShHHDHHHO..',
          '.OHDHssshhhhhsssHDHO.',
          '.uHDSSsESSSSSEsSSDHu.',
          '.uHSSSIIwSSSIIwSSSHu.', // 目3x2・右上ハイライト統一
          '.uHSSSWiISSSWiISSSHu.',
          '.uHSBSSSSSSSSSSBSSHu.', // 頬色1px
          '..uSSSSSSSSSSSSSSSu..',
          '..uSsSSSSSmSSSSSsSu..',
          '...uSssSSSSSSSssSu...',
          '.....uuOOOOOOOuu.....'
        ];
      }

      drawGrid(ctx, faceRows, pal, ox21, headY + 6);
      drawGrid(ctx, crownRows, pal, ox21, headY);

      // 4. キャラ別特徴的な髪パーツ（前面・横への張り出し）
      if (hairKind === 'spiky_cap') {
        // チェン：帽子下から左右に3本、斜めに勢いよく跳ねる短髪毛束（4階調・クシ歯にならない有機的シルエット）
        drawGrid(ctx, [
          '.OOO.',
          'OLLHO',
          '.OHDO',
          'OOHHO',
          '.ODDO',
          '..ODO',
          '...OO'
        ], pal, 2, headY + 6);
        drawGrid(ctx, [
          '.OOO.',
          'OHLLO',
          'ODHO.',
          'OHHOO',
          'ODDO.',
          'ODO..',
          'OO...'
        ], pal, 25, headY + 6);
      } else if (hairKind === 'ponytail') {
        // ミラベル：右横のシュシュ結び目＋右肩までふんわり流れる毛束＋左上の花飾り
        drawGrid(ctx, [
          '.OO...',
          'ORRO..',
          'OHLLO.',
          '.OLLO.',
          '.OHHHO',
          '.OHHHO',
          '..OHHO',
          '..OHDO',
          '..OHDO',
          '..ODDO',
          '...ODO',
          '...OO.'
        ], pal, 23, headY + 5);
        // 左上の髪飾りの花（ピンク花びら＋金芯）
        px(ctx, 7, headY + 3, 5, 5, pal.O);
        px(ctx, 8, headY + 4, 3, 3, pal.R);
        px(ctx, 8, headY + 4, 1, 1, pal.r);
        px(ctx, 9, headY + 5, 1, 1, pal.G);
      } else if (hairKind === 'side_braid') {
        // レン：片肩（向かって右肩前・鎖骨上）に垂れる太い三つ編み束（編み目の段差＋顎より下で先細り・左側はすっきり耳出しでオカッパ防止！）
        drawGrid(ctx, [
          '.OOOO.',
          'OHLLHO',
          'OHDDHO',
          '.OHLHO',
          'OHDDHO',
          '.OHHHO',
          'OHDDHO',
          '.OGGGO', // 髪留め金具
          '.OHDHO',
          '..ODDO',
          '..ODO.',
          '...OO.'
        ], pal, 19, headY + 13);
      }

      // チェンの細フレーム眼鏡
      if (opts.glasses) {
        px(ctx, ox21 + 5, headY + 9, 4, 1, '#5e3c24');
        px(ctx, ox21 + 12, headY + 9, 4, 1, '#5e3c24');
        px(ctx, ox21 + 9, headY + 10, 3, 1, '#5e3c24');
      }

    } else if (dir === 'up') {
      // 後ろ向き（案2頭身＋4階調の後ろ髪＋特徴シルエット）
      const backBody = [
        '....OOCCCCCCCCOO.....',
        '...OCCCCCCCCCCCCO....',
        '..OCCOCCCCCCCCCOCCO..',
        '..OCCOCCCCCCCCCOCCO..',
        '..OSSObbbbGbbbbOSSO..',
        '...OOOPPPPPPPPPOOO...',
        '.....OPPPPppPPPO.....',
        '.....OPPPpOpPPPO.....',
        '.....OPPpO.OpPPO.....',
        '.....OPPpO.OpPPO.....'
      ];
      drawGrid(ctx, backBody, pal, ox21, bodyY);
      const bootRows = walk ? [
        '.....OPPpO.OKKkO.....',
        '.....OKKKO.OKkkO.....',
        '.....OKKkO.OkkkkO....',
        '.....OOOOO..OOOOO....',
        '.....................'
      ] : [
        '.....OKKKO.OKKKO.....',
        '.....OKKkO.OkKKO.....',
        '.....OKkkO.OkkKO.....',
        '....OkkkkO.OkkkkO....',
        '....OOOOO...OOOOO....'
      ];
      drawGrid(ctx, bootRows, pal, ox21, 35);

      const backHead = [
        '..OOHHHLLLLLLHHHOO...',
        '.OHHHLLLLLLLLLLHHHO..',
        '.OHHLLHHHHHHHHLLHHO..',
        '.OHHHHHHHHHHHHHHHHO..',
        '.OHHHHHHHHHHHHHHHHO..',
        '.OHHDHHHHHHHHHHDHHO..',
        '..OHDDHHHHHHHHDDHO...',
        '...OODDDDDDDDDDOO....',
        '.....OOOOOOOOOO......'
      ];
      drawGrid(ctx, backHead, pal, ox21, headY + 6);
      if (hairKind === 'center_long') {
        drawGrid(ctx, [
          '.OHHLHHHHHHHHHHLHHO..',
          '.OHHDHHHHHHHHHHDHHO..',
          '..OHDDHHHHHHHHDDHO...',
          '...OODDDDDDDDDDOO....',
          '.....OOOOOOOOOO......'
        ], pal, ox21, headY + 14);
      } else if (hairKind === 'ponytail') {
        drawGrid(ctx, [
          '.......OOOOO.........',
          '......OHLLLHO........',
          '......OHHHHHO........',
          '......OHDDDHO........',
          '.......ODDDO.........',
          '........OOO..........'
        ], pal, ox21, headY + 11);
      } else if (hairKind === 'side_braid') {
        drawGrid(ctx, [
          '............OOOO.....',
          '...........OHLLHO....',
          '...........OHDDHO....',
          '............OHDHO....',
          '............ORRRO....',
          '.............ODDO....',
          '..............OO.....'
        ], pal, ox21, headY + 13);
      }
      drawGrid(ctx, crownRows, pal, ox21, headY);

    } else {
      // 横向き（右向き・案2頭身＋4階調横髪）
      const sideBody = walk ? [
        '......OOCCTTTCCO.....',
        '.....OCCCCTTTCCCO....',
        '....OCCCCOPPPPCCO....',
        '...OCCCObGPPPPPPO....',
        '....OSSO.OPPPPPPO....',
        '.....OO..OPPPPPPPO...',
        '........OPPP..pPPO...'
      ] : [
        '......OOCCTTTCCO.....',
        '.....OCCCCTTTCCCO....',
        '.....OCCCOPPPPPPO....',
        '.....OCcCbGPPPPPO....',
        '.....OSSOOPPPPPPO....',
        '......OO.OPPPPPPO....',
        '.........OPPPpPPO....'
      ];
      drawGrid(ctx, sideBody, pal, ox21, bodyY);
      const sideBoots = walk ? [
        '.....OKKkO...OKKkO...',
        '....OkkkkO...OkkkO...',
        '....OOOOO....OOOO....'
      ] : [
        '........OKKkOOKKkO...',
        '........OKkkOOkKkO...',
        '........OkkkkOkkkO...',
        '........OOOOO.OOOO...'
      ];
      drawGrid(ctx, sideBoots, pal, ox21, 35);

      const sideHead = [
        '..OOHHHLLLLLHHHO.....',
        '.OHHLLLLLHHHHSShu....',
        '.OHHLHHHHHHHSShhu....',
        '.OHHHHHHHHHSSSEEu....',
        '.OHDHHHHHHHSSIIwu....',
        '.OHDHHHSHHHSSWiIu....',
        '..OOHHDDHHHHSSSSu....',
        '...OODDDHHsSSSSSu....',
        '.....OOOOuuSSSSu.....',
        '..........uuOOOu.....'
      ];
      drawGrid(ctx, sideHead, pal, ox21, headY + 6);
      if (hairKind === 'ponytail' || hairKind === 'center_long' || hairKind === 'side_braid') {
        drawGrid(ctx, [
          'OHLHO................',
          'OHDHO................',
          'OHDDO................',
          '.ODDO................',
          '..OO.................'
        ], pal, ox21, headY + 12);
      }
      const sideCrown = hatStyle === 'cap' ? [
        '.....OOOOOOOOOOO.....',
        '...OOAAAaaaaaAAAOO...',
        '..OAAaaaaaaaaaaaAAO..',
        '..OAAAbbbbbbbbGAAAO..',
        '.OAAAAAAAAAAAAAAAAAAO',
        '.OddddddddddddddddddO'
      ] : crownRows;
      drawGrid(ctx, sideCrown, pal, ox21, headY);
    }

    // 固有シルエット小物（足元・腰位置を案2頭身＆多層衣装に最適化）
    if (opts.prop && dir === 'down') {
      const O2 = pal.O;
      if (opts.prop === 'belt') {
        // ゴランの大工腰袋（手を腰に当てたポーズと干渉しないよう右腰脇に配置）
        px(ctx, 18, 28 + bob, 4, 4, O2);
        px(ctx, 19, 29 + bob, 2, 2, '#d99b26');
        px(ctx, 19, 29 + bob, 1, 1, '#f7d259');
      } else if (opts.prop === 'bucket') {
        px(ctx, 22, 29 + bob, 6, 7, O2);
        px(ctx, 23, 30 + bob, 4, 5, '#cbd5e1');
        px(ctx, 23, 30 + bob, 4, 2, '#ffffff');
      } else if (opts.prop === 'rod') {
        for (let i = 0; i < 11; i++) {
          px(ctx, 22 + Math.floor(i * 0.55), 25 - i + bob, 2, 2, O2);
          px(ctx, 22 + Math.floor(i * 0.55), 25 - i + bob, 1, 1, '#d9a452');
        }
        px(ctx, 28, 15 + bob, 1, 8, '#e0f2fe');
      } else if (opts.prop === 'staff') {
        px(ctx, 24, 15 + bob, 3, 23, O2);
        px(ctx, 25, 16 + bob, 1, 21, '#8f623d');
        px(ctx, 23, 12 + bob, 5, 5, O2);
        px(ctx, 24, 13 + bob, 3, 3, '#6ee7b7');
        px(ctx, 25, 13 + bob, 1, 1, '#ecfdf5');
      } else if (opts.prop === 'forge') {
        // レン：鍛冶前掛けの炉紋章＋立ちポーズで腕まくりの手に握る鍛冶ハンマー（5-3）
        px(ctx, 14, 28 + bob, 4, 4, O2);
        px(ctx, 15, 29 + bob, 2, 2, '#f97316');
        px(ctx, 15, 29 + bob, 1, 1, '#fef08a');
        if (!walk) {
          // 手に握った鍛冶金槌（柄＋鋼の槌頭）
          px(ctx, 5, 25, 3, 7, O2);
          px(ctx, 6, 26, 1, 5, '#a66d38');
          px(ctx, 3, 23, 7, 4, O2);
          px(ctx, 4, 24, 5, 2, '#64748b');
          px(ctx, 4, 24, 3, 1, '#e2e8f0');
        }
      }
    }

    return opts._noRim ? c : applyRimLight(c);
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

  // --- 64x64 Octopath風住人ポートレート（4階調髪＋光の横帯・多層衣装・左上リムライト・5表情差分） ---
  function createPortrait(id, mood = 'normal', noRim = false) {
    const c = makeCanvas(64, 64);
    const bgCtx = c.getContext('2d');
    const charC = makeCanvas(64, 64);
    const ctx = charC.getContext('2d');

    const cfgMap = {
      goran: {
        outline: '#3e2a1a',
        skin: '#e5ae7d', skinHi: '#f8d7b0', skinSh: '#bd8355', skinDeep: '#9c643b', skinO: '#734529',
        bgTop: '#dcebc6', bgBot: '#bfd4a1', bgGlow: '#f2f7e4',
        shirt: '#7a4a2e', shirtHi: '#a36844', shirtSh: '#4f2e1b', collar: '#efe3ce', suspenders: '#3e2a1a',
        hair: '#6b4a2e', hairHi: '#a67953', hairSh: '#452b17',
        irisDark: '#59361c', irisLight: '#9e6835',
        hat: '#5d753b', hatHi: '#8cb058', hatSh: '#3d4f25', ribbon: '#3b2416',
        hatStyle: 'cap', capGoldBuckle: true, beard: true, hairKind: 'goran_short',
        hairTopSpans: [[24, 39], [21, 42], [19, 44], [18, 45]],
        bangsSpans: [[19, 24], [26, 30], [37, 43]], // 額を大きく出す短い分割前髪
        backHairSpans: []
      },
      chen: {
        outline: '#362418',
        skin: '#cf9363', skinHi: '#ebb98d', skinSh: '#a36b41', skinDeep: '#82502c', skinO: '#5e361e',
        bgTop: '#f8ebd0', bgBot: '#e3ca9b', bgGlow: '#fff7e6',
        shirt: '#c9a15e', shirtHi: '#e6c380', shirtSh: '#8f6c34', collar: '#3b2416',
        hair: '#362c25', hairHi: '#6b5b4f', hairSh: '#1f1814',
        irisDark: '#473624', irisLight: '#856746',
        hat: '#a84a3e', hatHi: '#d46e60', hatSh: '#752d24', ribbon: '#f5cc53',
        hatStyle: 'cap', glasses: true, hairKind: 'chen_spiky',
        hairTopSpans: [[24, 39], [21, 42], [19, 44], [18, 45]],
        bangsSpans: [[18, 25], [27, 32], [35, 44]],
        // 帽子下から左右に2〜3本ツンと跳ねる短髪スパン
        backHairSpans: [
          { y: 19, spans: [[13, 19], [14, 19], [16, 20], [11, 18], [13, 19], [15, 19], [14, 18], [16, 19]] },
          { y: 19, spans: [[44, 50], [44, 49], [43, 47], [45, 52], [44, 50], [44, 48], [45, 49], [44, 47]] }
        ]
      },
      mirabelle: {
        outline: '#5a3a20',
        skin: '#f5c9a0', skinHi: '#ffe7cb', skinSh: '#d99e72', skinDeep: '#bd7e54', skinO: '#8a5536',
        bgTop: '#dcf2e6', bgBot: '#b2dec7', bgGlow: '#f0fbf5',
        shirt: '#3f6b5a', shirtHi: '#5e947f', shirtSh: '#26473a', collar: '#fff7e8',
        hair: '#ad783e', hairHi: '#e6b273', hairSh: '#734b20',
        irisDark: '#266140', irisLight: '#5ab87c',
        ribbon: '#f56e98', hatStyle: null, lashes: true, rosy: true, hairKind: 'mirabelle_ponytail',
        hairTopSpans: [[25, 39], [22, 42], [20, 44], [19, 45], [18, 45], [18, 45], [18, 45]],
        bangsSpans: [[18, 45], [18, 45], [18, 45]],
        // 頭の右横の結び目から右肩の上までふんわり流れるポニーテール束
        backHairSpans: [
          [44, 49], [44, 51], [45, 53], [45, 54], [46, 55], [46, 56], [46, 56], [46, 56],
          [45, 56], [45, 56], [45, 55], [45, 55], [45, 54], [45, 54], [45, 53], [45, 53],
          [45, 52], [45, 52], [45, 51], [45, 51], [45, 50], [46, 50], [46, 49], [46, 49],
          [46, 48], [47, 48], [47, 47]
        ]
      },
      lily: {
        outline: '#5a4628',
        skin: '#e8b384', skinHi: '#fae0c0', skinSh: '#c48a5c', skinDeep: '#a36b40', skinO: '#784b2c',
        bgTop: '#d9effc', bgBot: '#b0d8f2', bgGlow: '#edf8ff',
        shirt: '#3e5a7a', shirtHi: '#6083ab', shirtSh: '#253952', collar: '#ffffff',
        hair: '#c9a15e', hairHi: '#f2d99c', hairSh: '#8f692c',
        irisDark: '#24588a', irisLight: '#5ea9e6',
        hat: '#f7f2e6', hatHi: '#ffffff', hatSh: '#cfc4ad', ribbon: '#3e5a7a',
        hatStyle: 'straw', lashes: true, rosy: true, hairKind: 'lily_outflip',
        hairTopSpans: [[24, 39], [22, 41], [20, 43], [19, 44]],
        bangsSpans: [[18, 45], [18, 45], [18, 45]],
        // 麦わら帽子下の外ハネセミロング（肩の上で左右外側にキュッと反り上がるスパン）
        backHairSpans: [
          [16, 47], [16, 47], [16, 47], [16, 47], [15, 48], [15, 48], [15, 48], [15, 48],
          [15, 48], [14, 49], [14, 49], [13, 50], [12, 51], [11, 52], [10, 53], [9, 54],
          [10, 53], [12, 51]
        ]
      },
      lilia: {
        outline: '#4a3860',
        skin: '#f5cb9f', skinHi: '#ffe9cf', skinSh: '#d69d72', skinDeep: '#b87d54', skinO: '#825238',
        bgTop: '#ebe3f7', bgBot: '#cabce6', bgGlow: '#f7f3fc',
        shirt: '#8a6ba0', shirtHi: '#ad8ec4', shirtSh: '#593f6e', collar: '#e8f7e4',
        hair: '#7a6a9a', hairHi: '#b4a3d9', hairSh: '#4a3b69',
        irisDark: '#4f367d', irisLight: '#9774d4',
        ribbon: '#f2a2c4', hatStyle: null, lashes: true, rosy: true, hairKind: 'lilia_center_long',
        // センター分け頭頂（中央にわずかな分け目ディップ）
        hairTopSpans: [[24, 39], [21, 42], [19, 44], [18, 45], [17, 46], [17, 46], [17, 46]],
        bangsSpans: [[17, 30], [34, 46]], // 左右対称センター分けカーテンバング
        // 左右対称に肩〜胸元へ流れるロングヘアスパン
        backHairSpans: [
          [15, 48], [14, 49], [14, 49], [13, 50], [13, 50], [13, 50], [13, 50], [12, 51],
          [12, 51], [12, 51], [12, 51], [13, 50], [13, 50], [13, 50], [13, 50], [14, 49],
          [14, 49], [14, 49], [15, 48], [15, 48], [16, 47], [16, 47], [17, 46], [18, 45],
          [19, 44], [20, 43]
        ]
      },
      ren: {
        outline: '#4a1e16',
        skin: '#e3ab7b', skinHi: '#f7d4ae', skinSh: '#ba8052', skinDeep: '#996139', skinO: '#704127',
        bgTop: '#f5e2de', bgBot: '#d9bab4', bgGlow: '#fcf2f0',
        shirt: '#a84a3e', shirtHi: '#cf6b5d', shirtSh: '#6e2a22', collar: '#3b2416',
        hair: '#8f3f2e', hairHi: '#c96a54', hairSh: '#541f15',
        irisDark: '#7a4a2e', irisLight: '#c4804d',
        ribbon: '#f5cc53', hatStyle: null, hairKind: 'ren_braid',
        hairTopSpans: [[24, 39], [21, 42], [19, 44], [18, 45], [18, 45], [18, 45], [18, 45]],
        bangsSpans: [[18, 45], [18, 45], [18, 45]],
        // 背面は左耳後ろをタイトに収めオカッパ感をゼロにし、右肩前に太い三つ編み束を垂らす
        backHairSpans: [
          { segY: 27, spans: [[42, 49], [41, 50], [41, 50], [42, 49]] },
          { segY: 31, spans: [[42, 49], [41, 50], [41, 49], [42, 48]] },
          { segY: 35, spans: [[42, 48], [41, 49], [41, 48], [42, 47]] },
          { segY: 39, spans: [[42, 47], [41, 48], [42, 47], [42, 46]] }, // 顎ライン(y=40)より下で段階的に先細り
          { segY: 43, spans: [[42, 46], [42, 46], [42, 45]] },
          { segY: 46, tie: true, spans: [[42, 45], [42, 45]] },          // 髪留め紐
          { segY: 48, tip: true, spans: [[42, 45], [42, 44], [43, 44], [43, 43]] } // 細い毛先締め
        ]
      }
    };

    const cfg = cfgMap[id] || cfgMap.goran;
    const O = cfg.outline || '#4f2c19';
    const skinO = cfg.skinO || '#7d4b30';
    const skin = cfg.skin || '#f5c79c';
    const skinHi = cfg.skinHi || '#ffe3c4';
    const skinSh = cfg.skinSh || '#dfa275';
    const skinDeep = cfg.skinDeep || '#c48156';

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

    // 1. タスクC-2: ctx.createLinearGradient による上→下グラデ背景＋拡大後光（半径+4px: rx=26, ry=22）
    const bgGrad = bgCtx.createLinearGradient(0, 0, 0, 64);
    bgGrad.addColorStop(0, cfg.bgTop);
    bgGrad.addColorStop(1, cfg.bgBot);
    bgCtx.fillStyle = bgGrad;
    bgCtx.fillRect(0, 0, 64, 64);
    bgCtx.save();
    bgCtx.globalAlpha = 0.38;
    pixelEllipse(bgCtx, 32, 28, 29, 25, cfg.bgGlow);
    bgCtx.globalAlpha = 0.88;
    pixelEllipse(bgCtx, 32, 27, 26, 22, cfg.bgGlow);
    bgCtx.restore();
    px(bgCtx, 0, 0, 64, 1, 'rgba(255,252,240,0.45)');
    px(bgCtx, 0, 0, 1, 64, 'rgba(255,252,240,0.45)');

    // 2. 背面側の髪レイヤー（backHairSpans を4階調で描画）
    if (cfg.hairKind === 'chen_spiky') {
      // チェン：帽子下から左右に2〜3本外へ跳ねる短髪（4階調）
      cfg.backHairSpans.forEach((side, sIdx) => {
        outlineSpans(side.y, side.spans, O);
        fillSpans(side.y, side.spans, cfg.hair);
        side.spans.forEach(([x0, x1], rIdx) => {
          const y = side.y + rIdx;
          if (rIdx === 0 || rIdx === 3) {
            px(ctx, sIdx === 0 ? x0 + 1 : x1 - 2, y, 2, 1, cfg.hairHi);
          }
          // 跳ねた毛先1〜2pxを hairSh で締める
          px(ctx, sIdx === 0 ? x0 : x1 - 1, y, 2, 1, cfg.hairSh);
        });
      });
    } else if (cfg.hairKind === 'mirabelle_ponytail') {
      // ミラベル：右横の結び目＋右肩を流れるポニーテール（4階調）
      const pt = cfg.backHairSpans;
      outlineSpans(17, pt, O);
      fillSpans(17, pt, cfg.hair);
      for (let i = 0; i < pt.length; i++) {
        const [x0, x1] = pt[i];
        const y = 17 + i;
        if (i >= 2 && i <= 6) {
          // ポニテ上部のツヤ光帯
          px(ctx, x0 + 2, y, Math.max(2, x1 - x0 - 3), 1, cfg.hairHi);
        } else if (i >= pt.length - 5) {
          // 毛先を hairSh で締める
          px(ctx, x0, y, x1 - x0 + 1, 1, cfg.hairSh);
        } else {
          px(ctx, x0, y, 2, 1, cfg.hairSh);
          px(ctx, x1 - 2, y, 2, 1, cfg.hairHi);
        }
      }
      // 結び目のシュシュリボン（ピンク＋金留め）
      px(ctx, 43, 17, 5, 5, O);
      px(ctx, 44, 18, 3, 3, cfg.ribbon);
      px(ctx, 45, 19, 1, 1, '#f7d259');
    } else if (cfg.hairKind === 'lily_outflip') {
      // リリィ：麦わら帽下の外ハネセミロング（肩上で左右外側にキュッと反り上がる）
      const ofSpans = cfg.backHairSpans;
      outlineSpans(22, ofSpans, O);
      fillSpans(22, ofSpans, cfg.hair);
      for (let i = 0; i < ofSpans.length; i++) {
        const [x0, x1] = ofSpans[i];
        const y = 22 + i;
        if (i >= 2 && i <= 5) {
          px(ctx, x0 + 1, y, 4, 1, cfg.hairHi);
          px(ctx, x1 - 4, y, 4, 1, cfg.hairHi);
        }
        if (i >= ofSpans.length - 4) {
          // 外ハネ先端を hairSh で締める
          px(ctx, x0, y, 4, 1, cfg.hairSh);
          px(ctx, x1 - 3, y, 4, 1, cfg.hairSh);
        } else {
          px(ctx, x0, y, 1, 1, cfg.hairSh);
          px(ctx, x1, y, 1, 1, cfg.hairSh);
        }
      }
    } else if (cfg.hairKind === 'lilia_center_long') {
      // リリア：左右対称に流れるセンター分けロング（4階調）
      const lg = cfg.backHairSpans;
      outlineSpans(20, lg, O);
      fillSpans(20, lg, cfg.hair);
      for (let i = 0; i < lg.length; i++) {
        const [x0, x1] = lg[i];
        const y = 20 + i;
        if (i >= 2 && i <= 5) {
          px(ctx, x0 + 2, y, 4, 1, cfg.hairHi);
          px(ctx, x1 - 5, y, 4, 1, cfg.hairHi);
        } else if (i >= lg.length - 5) {
          px(ctx, x0, y, x1 - x0 + 1, 1, cfg.hairSh);
        } else {
          px(ctx, x0, y, 2, 1, cfg.hairSh);
          px(ctx, x0 + 3, y, 2, 1, cfg.hairHi);
          px(ctx, x1 - 4, y, 2, 1, cfg.hairHi);
          px(ctx, x1 - 1, y, 2, 1, cfg.hairSh);
        }
      }
    }

    // 3. 肩・胴体（既適用維持：肩3px内側スリム化 ＋ タスクB-2 キャラ別多層構造＆金ブローチ/バックル）
    const bodySpans = [
      [23, 39], [20, 42], [18, 44], [16, 46], [15, 47], [14, 48],
      [13, 49], [12, 50], [12, 50], [11, 51], [11, 51], [11, 52],
      [11, 52], [11, 52], [11, 52], [11, 52], [11, 52], [11, 52]
    ];
    outlineSpans(46, bodySpans, O);
    fillSpans(46, bodySpans, cfg.shirt);
    px(ctx, 12, 51, 7, 13, cfg.shirtSh);
    px(ctx, 19, 49, 4, 15, cfg.shirtSh);
    px(ctx, 35, 49, 9, 14, cfg.shirtHi);
    px(ctx, 45, 52, 6, 12, cfg.shirtSh);

    if (id === 'goran') {
      // ゴラン：クリーム下地シャツ＋白襟＋サスペンダー＋金留め具＆襟ボタン
      px(ctx, 23, 50, 16, 14, '#e6d5b8');
      px(ctx, 22, 46, 18, 5, O);
      px(ctx, 23, 47, 16, 3, cfg.collar);
      px(ctx, 30, 50, 2, 2, '#f7d259');
      px(ctx, 19, 49, 4, 15, cfg.suspenders);
      px(ctx, 39, 49, 4, 15, cfg.suspenders);
      px(ctx, 20, 55, 2, 2, '#f7d259');
      px(ctx, 40, 55, 2, 2, '#f7d259');
    } else if (id === 'chen') {
      // チェン：立たせた濃茶スタンドカラー＋深紅インナー下地＋芥子色外衣ラペル＋胸元金ブローチ
      px(ctx, 25, 49, 12, 15, '#5e2b22');
      px(ctx, 23, 49, 3, 15, '#8f6c34');
      px(ctx, 36, 49, 3, 15, '#e6c380');
      px(ctx, 22, 44, 18, 6, O);
      px(ctx, 23, 45, 16, 4, cfg.collar);
      px(ctx, 30, 50, 3, 3, O);
      px(ctx, 31, 51, 1, 1, '#f7d259');
    } else if (id === 'mirabelle') {
      // ミラベル：深緑ワンピ＋生成り白丸襟＋白エプロン胸当て＆肩紐＋ピンクリボン＆金ブローチ
      px(ctx, 21, 50, 3, 14, cfg.collar);
      px(ctx, 38, 50, 3, 14, cfg.collar);
      px(ctx, 23, 56, 16, 8, cfg.collar);
      px(ctx, 22, 46, 18, 5, O);
      px(ctx, 23, 47, 16, 3, cfg.collar);
      px(ctx, 28, 50, 7, 3, cfg.ribbon);
      px(ctx, 31, 50, 2, 2, '#f7d259');
    } else if (id === 'lily') {
      // リリィ：紺セーラー上着＋幅広白セーラー襟（紺ライン入り）＋赤ネッカチーフ＋金留めブローチ
      px(ctx, 18, 46, 26, 8, O);
      px(ctx, 19, 47, 24, 6, '#ffffff');
      px(ctx, 20, 51, 22, 1, '#3e5a7a');
      px(ctx, 27, 50, 8, 7, '#ffffff');
      px(ctx, 28, 51, 6, 8, '#d9483b');
      px(ctx, 30, 54, 2, 6, '#b83227');
      px(ctx, 30, 52, 2, 2, '#f7d259');
    } else if (id === 'lilia') {
      // リリア：藤色ローブ＋薄若草の肩掛けショール＋胸元ローズリボン＆金ブローチ
      const shawlSpans = [
        [22, 40], [19, 43], [17, 45], [15, 47], [14, 48], [15, 47], [17, 45], [20, 42], [24, 38]
      ];
      outlineSpans(46, shawlSpans, O);
      fillSpans(46, shawlSpans, cfg.collar);
      px(ctx, 16, 51, 6, 3, '#c8e3c0');
      px(ctx, 40, 51, 6, 3, '#c8e3c0');
      px(ctx, 28, 50, 7, 3, cfg.ribbon);
      px(ctx, 30, 50, 3, 2, '#f7d259');
    } else if (id === 'ren') {
      // レン：濃炭インナー下地＋朱赤上着＋明色襟＋厚革の鍛冶前掛け肩ベルト＆金リベット
      px(ctx, 25, 49, 12, 15, '#2d313b');
      px(ctx, 22, 46, 18, 5, O);
      px(ctx, 23, 47, 16, 3, '#e8dcc8');
      px(ctx, 21, 50, 4, 14, '#784421');
      px(ctx, 37, 50, 4, 14, '#784421');
      px(ctx, 24, 56, 14, 8, '#784421');
      px(ctx, 22, 54, 2, 2, '#f7d259');
      px(ctx, 38, 54, 2, 2, '#f7d259');
    } else {
      px(ctx, 22, 46, 18, 6, O);
      px(ctx, 23, 47, 16, 4, cfg.collar);
      px(ctx, 30, 51, 2, 2, '#f7d259');
    }

    // 4. 首（既適用維持：首10px細身化 x=27..36）
    const neckSpans = [
      [27, 36], [27, 36], [27, 36], [27, 36], [27, 36], [27, 36], [28, 35]
    ];
    outlineSpans(41, neckSpans, skinO);
    fillSpans(41, neckSpans, skin);
    px(ctx, 27, 41, 10, 3, skinDeep);
    px(ctx, 27, 44, 10, 2, skinSh);

    // 5. 左側の耳
    const earSpans = [[18, 20], [17, 20], [17, 20], [18, 20], [18, 20]];
    outlineSpans(28, earSpans, skinO);
    fillSpans(28, earSpans, skin);
    px(ctx, 18, 29, 2, 3, skinSh);

    // 6. 顔（案2の2頭身バランスに合わせた引き締まった24px輪郭 y=18..41）
    const faceSpans = [
      [22, 41], // 18
      [21, 42], // 19
      [20, 43], // 20
      [20, 43], // 21
      [20, 43], // 22
      [20, 43], // 23
      [20, 43], // 24
      [20, 43], // 25
      [20, 43], // 26
      [20, 43], // 27
      [20, 43], // 28
      [20, 43], // 29
      [21, 42], // 30
      [21, 42], // 31
      [22, 42], // 32
      [22, 41], // 33
      [23, 41], // 34
      [24, 40], // 35
      [25, 39], // 36
      [26, 38], // 37
      [27, 37], // 38
      [28, 36], // 39
      [30, 35], // 40
      [31, 34]  // 41
    ];
    outlineSpans(18, faceSpans, skinO);
    fillSpans(18, faceSpans, skin);

    for (let i = 0; i < faceSpans.length; i++) {
      const y = 18 + i;
      const [x0, x1] = faceSpans[i];
      if (y >= 22 && y <= 40) px(ctx, x0, y, Math.min(2, x1 - x0), 1, skinSh);
      if (y >= 39) px(ctx, x0, y, x1 - x0 + 1, 1, skinSh);
      if (y === 20 || y === 21) px(ctx, x0 + 1, y, x1 - x0 - 1, 1, skinSh);
    }
    px(ctx, 27, 22, 9, 2, skinHi);
    px(ctx, 24, 30, 4, 2, skinHi);
    px(ctx, 38, 30, 3, 2, skinHi);
    px(ctx, 34, 30, 1, 2, skinHi);

    // タスクC-3: 前髪がかかるID（チェン・ミラベル・リリィ・リリア・レン）は眉・目位置を1px下げて表情崩れを防ぐ
    const browDrop = (id === 'goran') ? 0 : 1;
    const browY = 23 + browDrop;
    const lidY = 25 + browDrop;
    const eyeY = 26 + browDrop;

    // 頬色（5表情連動）
    ctx.fillStyle = mood === 'blush'
      ? 'rgba(238, 96, 128, 0.52)'
      : mood === 'happy'
        ? 'rgba(238, 120, 136, 0.38)'
        : cfg.rosy ? 'rgba(235, 125, 138, 0.28)' : 'rgba(225, 125, 118, 0.14)';
    ctx.fillRect(23, 30 + browDrop, 5, 2);
    ctx.fillRect(37, 30 + browDrop, 5, 2);
    if (mood === 'blush') {
      ctx.fillStyle = 'rgba(244, 104, 146, 0.42)';
      ctx.fillRect(24, 31 + browDrop, 4, 2);
      ctx.fillRect(37, 31 + browDrop, 4, 2);
      // 照れ線アクセント1px
      px(ctx, 25, 31 + browDrop, 1, 1, 'rgba(225, 72, 112, 0.62)');
      px(ctx, 39, 31 + browDrop, 1, 1, 'rgba(225, 72, 112, 0.62)');
    }

    // 7. タスクC-1 & C-3: 眉（5表情）＆ 4×3pxの精緻な目（白目 #f7f4ec・虹彩2階調・右上2px白ハイライト・まぶた幅5px以内）
    const drawBrows = () => {
      const bCol = cfg.hairSh;
      if (mood === 'angry') {
        px(ctx, 25, browY - 1, 2, 1, bCol); px(ctx, 27, browY, 2, 1, bCol);
        px(ctx, 36, browY, 2, 1, bCol);     px(ctx, 38, browY - 1, 2, 1, bCol);
      } else if (mood === 'sad') {
        px(ctx, 25, browY, 2, 1, bCol);     px(ctx, 27, browY - 1, 2, 1, bCol);
        px(ctx, 36, browY - 1, 2, 1, bCol); px(ctx, 38, browY, 2, 1, bCol);
      } else if (mood === 'happy') {
        px(ctx, 25, browY, 1, 1, bCol); px(ctx, 26, browY - 1, 2, 1, bCol); px(ctx, 28, browY, 1, 1, bCol);
        px(ctx, 36, browY, 1, 1, bCol); px(ctx, 37, browY - 1, 2, 1, bCol); px(ctx, 39, browY, 1, 1, bCol);
      } else if (mood === 'blush') {
        px(ctx, 25, browY, 3, 1, bCol);     px(ctx, 28, browY - 1, 1, 1, bCol);
        px(ctx, 36, browY - 1, 1, 1, bCol); px(ctx, 37, browY, 3, 1, bCol);
      } else if (id === 'goran' || id === 'chen' || id === 'ren') {
        // かっこいい系：内向きに1px角度を持つ精悍な眉
        px(ctx, 25, browY - 1, 2, 1, bCol); px(ctx, 27, browY, 2, 1, bCol);
        px(ctx, 36, browY, 2, 1, bCol);     px(ctx, 38, browY - 1, 2, 1, bCol);
      } else {
        px(ctx, 25, browY, 4, 1, bCol);
        px(ctx, 36, browY, 4, 1, bCol);
      }
    };
    drawBrows();

    const drawRefinedEye4x3 = (lx, isRight) => {
      // まぶたライン：基本4px、まつ毛ありでも合計5px以内を厳守
      if (mood === 'happy') {
        // 笑顔：柔らかなアーチまぶた（幅4〜5px以内）
        px(ctx, lx, lidY, 1, 1, skinO);
        px(ctx, lx + 1, lidY, 2, 1, O);
        px(ctx, lx + 3, lidY, 1, 1, skinO);
      } else {
        px(ctx, lx, lidY, 4, 1, O);
      }
      if (cfg.lashes) {
        px(ctx, isRight ? lx + 4 : lx - 1, lidY, 1, 1, O); // 合計幅5px！
      }

      // 横4×縦3px の目本体：白目 #f7f4ec ＋ 虹彩2階調（irisDark ＋ 下部1px irisLight）＋ 右上白ハイライト2px
      px(ctx, lx, eyeY, 4, 3, '#f7f4ec');
      px(ctx, lx + 1, eyeY, 3, 2, cfg.irisDark);
      px(ctx, lx + 1, eyeY + 2, 3, 1, cfg.irisLight);
      // 右上2pxの白ハイライト（全キャラ・全5表情で統一！）
      px(ctx, lx + 2, eyeY, 2, 1, '#ffffff');

      if (mood === 'happy') {
        // 笑顔：頬がキュッと上がった明るい下まぶた感
        px(ctx, lx, eyeY + 2, 1, 1, skinHi);
        px(ctx, lx + 1, eyeY + 3, 3, 1, skinHi);
      } else if (mood === 'sad') {
        // 悲しみ：目尻にうるんだ涙のハイライト1px
        px(ctx, lx, eyeY + 2, 1, 1, '#d8f3ff');
        px(ctx, lx + 1, eyeY + 3, 3, 1, skinSh);
      } else if (mood === 'angry') {
        // 怒り：目頭側を1px引き締めつつ右上2px白ハイライトは維持
        px(ctx, isRight ? lx : lx + 1, eyeY, 1, 1, O);
        px(ctx, lx + 1, eyeY + 3, 3, 1, skinSh);
      } else {
        px(ctx, lx + 1, eyeY + 3, 3, 1, skinSh);
      }
    };
    drawRefinedEye4x3(25, false);
    drawRefinedEye4x3(36, true);

    // 8. ゴランのあごひげ（口より先に描くことで5表情すべての口元変化を髭の上にも反映させる）
    if (cfg.beard) {
      const beardSpans = [
        [24, 26], [25, 39], [26, 38], [27, 37], [28, 36], [30, 35], [31, 34]
      ];
      for (let i = 0; i < beardSpans.length; i++) {
        const y = 35 + i;
        const [bx0, bx1] = beardSpans[i];
        if (i === 0) {
          px(ctx, bx0, y, 3, 1, cfg.hair);
          px(ctx, 38, y, 2, 1, cfg.hair);
        } else if (i === 1) {
          px(ctx, 25, y, 4, 1, cfg.hair);
          px(ctx, 36, y, 4, 1, cfg.hair);
        } else {
          px(ctx, bx0, y, bx1 - bx0 + 1, 1, i >= 5 ? cfg.hairSh : cfg.hair);
          if (i === 3 || i === 4) px(ctx, bx0 + 2, y, Math.max(2, bx1 - bx0 - 3), 1, cfg.hairHi);
        }
      }
      px(ctx, 29, 34, 7, 1, cfg.hair);
      px(ctx, 31, 34, 3, 1, cfg.hairHi);
    }

    // 9. タスクC-4: 鼻 ＆ 口元（normal は1px、happy/blush は口角を上げた2pxの曲線）
    px(ctx, 33, 32, 1, 1, skinDeep);
    px(ctx, 32, 33, 1, 1, skinSh);
    const mDark = cfg.beard ? '#6b3224' : '#9e4e3d';
    const mMid = cfg.beard ? '#8f4936' : '#c77460';
    if (mood === 'happy') {
      // 口角をキュッと上げた2px高の笑顔曲線
      px(ctx, 31, 35, 1, 1, mMid);
      px(ctx, 32, 36, 2, 1, mDark);
      px(ctx, 34, 35, 1, 1, mMid);
    } else if (mood === 'blush') {
      // 照れ笑い：控えめに口角を上げた2px曲線
      px(ctx, 32, 36, 2, 1, mDark);
      px(ctx, 34, 35, 1, 1, mMid);
    } else if (mood === 'angry') {
      px(ctx, 32, 36, 2, 1, mDark);
      px(ctx, 31, 37, 1, 1, mMid);
      px(ctx, 34, 37, 1, 1, mMid);
    } else if (mood === 'sad') {
      px(ctx, 32, 36, 2, 1, mMid);
      px(ctx, 31, 37, 1, 1, mMid);
    } else {
      // normal: 1pxの繊細な口元
      px(ctx, 32, 36, 1, 1, mDark);
    }

    // 10. チェンの細フレーム眼鏡（1px下げた眉がフレーム上に見え、4×3目がレンズ中央に収まる配置）
    if (cfg.glasses) {
      const drawLens = (lx, ly, lw, lh) => {
        px(ctx, lx, ly, lw, 1, '#5e3c24');
        px(ctx, lx, ly + lh - 1, lw, 1, '#5e3c24');
        px(ctx, lx, ly, 1, lh, '#5e3c24');
        px(ctx, lx + lw - 1, ly, 1, lh, '#5e3c24');
        px(ctx, lx + 1, ly + 1, 1, 1, 'rgba(255, 255, 255, 0.5)');
      };
      drawLens(23, 25, 7, 7);
      drawLens(35, 25, 7, 7);
      px(ctx, 30, 27, 5, 1, '#5e3c24');
      px(ctx, 20, 27, 3, 1, '#5e3c24');
    }

    // 11a. 帽子なし組（ミラベル・リリア・レン）の頭頂ベースを前髪より先に描き、下端輪郭線（帽子のような横線）を出さず前髪へシームレスに繋ぐ
    if (!cfg.hatStyle) {
      const hairTop = cfg.hairTopSpans;
      // 上端と左右外周のみ輪郭を描き、前髪と繋がる下端は閉じない
      ctx.fillStyle = O;
      for (let i = 0; i < hairTop.length; i++) {
        const [x0, x1] = hairTop[i];
        const y = 9 + i;
        ctx.fillRect(x0 - 1, y, 1, 1);
        ctx.fillRect(x1 + 1, y, 1, 1);
        if (i === 0) ctx.fillRect(x0, y - 1, x1 - x0 + 1, 1);
        if (i > 0) {
          const [px0, px1] = hairTop[i - 1];
          if (x0 < px0) ctx.fillRect(x0, y - 1, px0 - x0, 1);
          if (x1 > px1) ctx.fillRect(px1 + 1, y - 1, x1 - px1, 1);
        }
      }
      fillSpans(9, hairTop, cfg.hair);
      // 前髪束の隙間から頭頂下地が自然に見えるベース帯（y=16..18）
      if (cfg.hairKind === 'lilia_center_long') {
        px(ctx, 17, 16, 13, 2, cfg.hair);
        px(ctx, 34, 16, 13, 2, cfg.hair);
      } else {
        px(ctx, 18, 16, 28, 3, cfg.hair);
      }
    }

    // 11b. 前髪＆もみあげ（bangsSpans に基づく束分割・4階調・ベタ矩形ゼロ）
    const drawTaperedLock = (lx, topY, wTop, len, slant = 0, seamlessTop = false) => {
      for (let r = 0; r < len; r++) {
        const shrink = r >= len - 2 ? (r - (len - 3)) : 0;
        const w = Math.max(1, wTop - shrink);
        const x = lx + Math.round(slant * (r / Math.max(1, len - 1))) + Math.floor(shrink / 2);
        const y = topY + r;
        const col = r >= len - 2
          ? cfg.hairSh
          : (!seamlessTop && r <= 1)
            ? cfg.hairHi
            : cfg.hair;
        // 頭頂と繋がる上部2行は内側の縦輪郭を省略し、毛束が分かれる下部のみ輪郭を入れて滑らかに接続
        if (!seamlessTop || r >= 3) {
          px(ctx, x - 1, y, 1, 1, O);
          px(ctx, x + w, y, 1, 1, O);
        } else {
          if (lx <= 19) px(ctx, x - 1, y, 1, 1, O);
          if (lx + wTop >= 44) px(ctx, x + w, y, 1, 1, O);
        }
        if (r === len - 1) px(ctx, x, y + 1, w, 1, O);
        px(ctx, x, y, w, 1, col);
      }
    };

    if (cfg.hairKind === 'goran_short') {
      // ゴラン：額を大きく見せる短い前髪（キャップ下から短い3束のみ＋すっきりもみあげ）
      drawTaperedLock(19, 18, 3, 7, 0);
      drawTaperedLock(24, 18, 4, 3, 1);
      drawTaperedLock(31, 18, 3, 2, 0);
      drawTaperedLock(38, 18, 4, 3, 1);
      drawTaperedLock(42, 18, 2, 6, 0);
    } else if (cfg.hairKind === 'chen_spiky') {
      // チェン：キャップ下から斜めに跳ねるシャープな短髪前髪（1px下げた眉が隠れない長さ）
      drawTaperedLock(18, 18, 4, 6, -1);
      drawTaperedLock(24, 18, 4, 4, -1);
      drawTaperedLock(31, 18, 4, 3, 1);
      drawTaperedLock(38, 18, 5, 4, 2);
    } else if (cfg.hairKind === 'lilia_center_long') {
      // リリア：額の中央をハの字に開ける左右対称センター分けロング前髪＋顔横の流麗なサイドロック（眉が見える絶妙な長さ）
      drawTaperedLock(17, 16, 5, 16, -1, true);
      drawTaperedLock(21, 16, 6, 6, -2, true);
      drawTaperedLock(26, 16, 4, 4, -1, true);
      drawTaperedLock(34, 16, 4, 4, 1, true);
      drawTaperedLock(37, 16, 6, 6, 2, true);
      drawTaperedLock(42, 16, 5, 16, 1, true);
    } else if (cfg.hairKind === 'ren_braid') {
      // レン：左耳側は短くタイトに収め（オカッパ防止！）、右こめかみから片肩前の太い三つ編みへ繋げる前髪
      drawTaperedLock(18, 16, 4, 7, 0, true); // 左もみあげは耳上で短く止める！
      drawTaperedLock(23, 16, 5, 5, -1, true);
      drawTaperedLock(30, 16, 5, 4, 1, true);
      drawTaperedLock(36, 16, 5, 5, 1, true);
      drawTaperedLock(41, 16, 5, 11, 1, true); // 右側の束がそのまま右肩前の三つ編みへ合流！

      // 右肩の「前」に垂れる太い三つ編み束（5段の編み目段差＋顎ラインy=40より下で先細り！）
      cfg.backHairSpans.forEach((seg, sIdx) => {
        outlineSpans(seg.segY, seg.spans, O);
        if (seg.tie) {
          fillSpans(seg.segY, seg.spans, cfg.ribbon);
          px(ctx, 43, seg.segY, 2, 1, '#fff3a8');
        } else if (seg.tip) {
          fillSpans(seg.segY, seg.spans, cfg.hair);
          seg.spans.slice(-2).forEach(([x0, x1], idx) => {
            px(ctx, x0, seg.segY + seg.spans.length - 2 + idx, x1 - x0 + 1, 1, cfg.hairSh);
          });
        } else {
          fillSpans(seg.segY, seg.spans, cfg.hair);
          const [topX0, topX1] = seg.spans[0];
          const [botX0, botX1] = seg.spans[seg.spans.length - 1];
          // 編み目の立体ハイライト（各節の上部）と交差の段差影（下部＋斜め溝）
          px(ctx, topX0 + 1, seg.segY + 1, Math.max(2, topX1 - topX0 - 2), 1, cfg.hairHi);
          px(ctx, botX0, seg.segY + seg.spans.length - 1, botX1 - botX0 + 1, 1, cfg.hairSh);
          px(ctx, (sIdx % 2 === 0) ? topX0 : topX1 - 1, seg.segY + 2, 2, 1, cfg.hairSh);
        }
      });
    } else {
      // ミラベル・リリィ：軽やかに3束に割れたふんわり前髪＋頬横のサイド束
      const seamless = !cfg.hatStyle;
      drawTaperedLock(18, 16, 4, 11, 0, seamless);
      drawTaperedLock(23, 16, 5, 5, -1, seamless);
      drawTaperedLock(30, 16, 4, 4, 0, seamless);
      drawTaperedLock(36, 16, 5, 5, 1, seamless);
      drawTaperedLock(41, 16, 5, 10, 0, seamless);
    }

    // 12. 帽子 または 頭頂〜上1/3の光の横帯（2〜3px）仕上げ
    if (cfg.hatStyle === 'cap') {
      const capCrown = [
        [24, 39], [21, 42], [19, 44], [18, 45], [17, 45], [17, 45], [17, 46]
      ];
      outlineSpans(9, capCrown, O);
      fillSpans(9, capCrown, cfg.hat);
      px(ctx, 22, 11, 16, 2, cfg.hatHi);
      px(ctx, 25, 10, 10, 1, cfg.hatHi);
      px(ctx, 18, 14, 28, 2, cfg.ribbon);
      if (cfg.capGoldBuckle) {
        // ゴラン指定：キャップの縁に金のバックル（枠＋輝き核1px）
        px(ctx, 29, 13, 5, 3, O);
        px(ctx, 30, 14, 3, 1, '#d99b26');
        px(ctx, 31, 14, 1, 1, '#f7d259');
        px(ctx, 30, 13, 3, 1, '#f7d259');
      } else {
        px(ctx, 30, 13, 5, 3, '#f7d259');
      }
      const visor = [[16, 48], [17, 50], [20, 49]];
      outlineSpans(16, visor, O);
      fillSpans(16, visor, cfg.hat);
      px(ctx, 22, 16, 24, 1, cfg.hatHi);
      px(ctx, 18, 18, 30, 1, cfg.hatSh);
    } else if (cfg.hatStyle === 'straw') {
      // 麦わら帽子のつば直下の髪に光の横帯（つば輪郭を壊さないよう先に y=19..20 へ入れる）
      px(ctx, 19, 19, 8, 2, cfg.hairHi);
      px(ctx, 36, 19, 8, 2, cfg.hairHi);
      const strawCrown = [
        [24, 39], [22, 41], [20, 43], [19, 44], [19, 44], [18, 45]
      ];
      outlineSpans(8, strawCrown, O);
      fillSpans(8, strawCrown, cfg.hat);
      px(ctx, 23, 10, 14, 2, cfg.hatHi);
      px(ctx, 19, 13, 26, 2, cfg.ribbon);
      const brim = [[13, 50], [11, 52], [13, 51], [17, 48]];
      outlineSpans(15, brim, O);
      fillSpans(15, brim, cfg.hat);
      px(ctx, 14, 15, 34, 1, cfg.hatHi);
      px(ctx, 15, 17, 33, 1, cfg.hatSh);
    } else {
      // 頭頂暗部1px＋上1/3を横切る鮮やかな2〜3pxの光の横帯（天使の輪）
      px(ctx, 25, 9, 14, 1, cfg.hairSh);
      if (cfg.hairKind === 'lilia_center_long') {
        // センター分けの谷（x=31..32）を挟んで左右対称に走る光の横帯（透明抜きで背景後光を透過）
        px(ctx, 31, 9, 2, 7, cfg.hairSh);
        ctx.clearRect(31, 8, 2, 1);
        px(ctx, 30, 9, 1, 2, O); px(ctx, 33, 9, 1, 2, O);
        px(ctx, 20, 13, 10, 2, cfg.hairHi);
        px(ctx, 22, 12, 7, 1, cfg.hairHi);
        px(ctx, 34, 13, 10, 2, cfg.hairHi);
        px(ctx, 35, 12, 7, 1, cfg.hairHi);
      } else {
        px(ctx, 20, 13, 24, 2, cfg.hairHi);
        px(ctx, 23, 12, 18, 1, cfg.hairHi);
        px(ctx, 22, 15, 7, 1, cfg.hairHi);
        px(ctx, 35, 15, 7, 1, cfg.hairHi);
      }

      if (cfg.hairKind === 'mirabelle_ponytail') {
        // ミラベル指定：左耳上の可愛い髪飾りの花（ピンク花びら＋金芯）
        px(ctx, 15, 17, 7, 7, O);
        px(ctx, 17, 18, 3, 5, cfg.ribbon);
        px(ctx, 16, 19, 5, 3, cfg.ribbon);
        px(ctx, 17, 18, 2, 1, '#ffd1e0');
        px(ctx, 18, 20, 1, 1, '#f7d259');
      }
    }

    if (!noRim) {
      applyRimLight(charC);
    }
    bgCtx.drawImage(charC, 0, 0);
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
      hair: h.hair, hairHi: h.hairHi, hairSh: h.hairSh, longHair: hs.longHair, hairStyleId: hs.id,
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

  // オクトパストラベラー風 水彩ポートレート（外部PNG/JPG・未登録IDはプロシージャルへフォールバック）
  const WATERCOLOR_PORTRAITS = {
    goran: 'assets/portraits/goran.jpg',
    chen: 'assets/portraits/chen.jpg',
    mirabelle: 'assets/portraits/mirabelle.jpg',
    lily: 'assets/portraits/lily.jpg',
    lilia: 'assets/portraits/lilia.jpg',
    ren: 'assets/portraits/ren.jpg'
  };
  const portraitUrls = {};
  ['goran', 'chen', 'mirabelle', 'lily', 'lilia', 'ren'].forEach(id => {
    portraitUrls[id] = createPortrait(id).toDataURL();
  });

  // スタバレ風：温かみのある牧場グラウンド（季節別×3バリエーション）
  function createFarmGround(seasonIdx, variant) {
    const c = makeCanvas(16 * PIXEL_RATIO, 16 * PIXEL_RATIO);
    const ctx = c.getContext('2d');
    ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
    const pals = [
      { base: '#dcb46c', hi: '#e8c782', sh: '#c79952', speck: '#b5843f', grass: '#7ab648' },
      { base: '#e0b15e', hi: '#edc578', sh: '#ca9646', speck: '#b47f36', grass: '#66a83a' },
      { base: '#c98a4b', hi: '#db9f5e', sh: '#b07136', speck: '#945b28', grass: '#c87d2e' },
      { base: '#d6e3ec', hi: '#eaf3f9', sh: '#baccd9', speck: '#9eb4c4', grass: '#b6ccd8' }
    ];
    const p = pals[seasonIdx] || pals[0];
    px(ctx, 0, 0, 16, 16, p.base);
    [[2,3],[7,2],[12,4],[4,9],[10,8],[14,12],[2,13],[8,14]].forEach(([x, y], i) => {
      const ox = (x + variant * 5) % 15;
      const oy = (y + variant * 3) % 15;
      px(ctx, ox, oy, 1, 1, (i + variant) % 3 === 0 ? p.hi : p.sh);
    });
    if (variant === 0) { px(ctx, 3, 5, 2, 1, p.hi); px(ctx, 11, 11, 1, 1, p.speck); }
    else if (variant === 1) { px(ctx, 6, 10, 2, 1, p.sh); px(ctx, 12, 3, 1, 1, p.grass); }
    else { px(ctx, 9, 5, 1, 1, p.speck); px(ctx, 4, 12, 2, 1, p.hi); }
    return c;
  }

  // キミと育つ島風：南の砂浜タイル・岩山タイル・ヤシの木
  function createSandTile(variant) {
    const c = makeCanvas(16 * PIXEL_RATIO, 16 * PIXEL_RATIO);
    const ctx = c.getContext('2d');
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    r(0, 0, 32, 32, '#f2d99b');
    // やわらかな砂紋と小粒
    [[4,6],[14,4],[24,8],[8,16],[20,18],[6,26],[18,28],[28,24]].forEach(([x, y], i) => {
      const ox = (x + variant * 7) % 30;
      const oy = (y + variant * 5) % 30;
      r(ox, oy, 2, 1, (i + variant) % 2 === 0 ? '#fae8b8' : '#dfc07c');
    });
    if (variant === 0) {
      // 小さなピンクの貝殻
      r(10, 12, 3, 2, '#f4a4b4'); r(11, 11, 2, 1, '#ffd6df');
    } else if (variant === 2) {
      // 小さなヒトデ風アクセント
      r(20, 20, 3, 1, '#e8956b'); r(21, 19, 1, 3, '#e8956b');
    }
    return c;
  }

  function createMountainTile(variant) {
    const c = makeCanvas(16 * PIXEL_RATIO, 16 * PIXEL_RATIO);
    const ctx = c.getContext('2d');
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    r(0, 0, 32, 32, '#9a8f7e');
    [[3,5],[13,3],[23,7],[7,15],[19,17],[11,25],[25,23]].forEach(([x, y], i) => {
      const ox = (x + variant * 6) % 29;
      const oy = (y + variant * 4) % 29;
      r(ox, oy, 3, 2, (i + variant) % 2 === 0 ? '#b2a794' : '#7f7566');
    });
    return c;
  }

  function createPalmTree() {
    const c = makeCanvas(28 * PIXEL_RATIO, 32 * PIXEL_RATIO);
    const ctx = c.getContext('2d');
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    // 砂上のやわらかな影
    r(18, 56, 22, 5, 'rgba(54, 38, 18, 0.22)');
    r(21, 55, 16, 7, 'rgba(54, 38, 18, 0.14)');
    // しなる幹（緩やかにカーブ＋年輪節）
    for (let i = 0; i < 30; i++) {
      const yy = 28 + i;
      const curve = Math.round(Math.sin(i / 28 * Math.PI) * 2.2);
      const w = i > 22 ? 8 : i > 12 ? 7 : 6;
      const tx = 25 + curve;
      r(tx, yy, w, 1, '#6e3f1f');
      r(tx + 1, yy, w - 2, 1, '#9c6236');
      r(tx + 2, yy, Math.max(1, w - 4), 1, '#be814c');
      if (i % 5 === 3) r(tx, yy, w, 1, '#522c14');
    }
    // 弧を描くヤシの葉（6方向へ放射＋垂れ下がる先端）
    const drawFrond = (pts, dark, mid, hi) => {
      pts.forEach(([x, y, w, h], idx) => {
        r(x, y + 1, w, h, dark);
        r(x, y, w, Math.max(1, h - 1), mid);
        if (idx < pts.length - 1) r(x + 1, y, Math.max(1, w - 2), 1, hi);
      });
    };
    // 左下へ垂れる葉
    drawFrond([[22,19,8,4],[14,20,9,4],[7,22,8,4],[3,25,6,4],[1,29,4,3]], '#2e6622', '#4c9434', '#7ac74e');
    // 右下へ垂れる葉
    drawFrond([[27,19,8,4],[34,20,9,4],[42,22,8,4],[48,25,6,4],[51,29,4,3]], '#2e6622', '#4c9434', '#7ac74e');
    // 左上へ広がる葉
    drawFrond([[22,16,7,4],[15,13,8,4],[9,12,7,4],[5,14,5,3]], '#387828', '#5ca83d', '#8ed95b');
    // 右上へ広がる葉
    drawFrond([[28,16,7,4],[34,13,8,4],[41,12,7,4],[47,14,5,3]], '#387828', '#5ca83d', '#8ed95b');
    // 中央上に伸びる葉
    drawFrond([[24,13,8,4],[21,8,7,5],[29,8,7,5],[19,5,5,3],[33,5,5,3]], '#387828', '#68b846', '#9de368');
    // 中心クラウン
    r(24, 16, 8, 5, '#4c9434'); r(25, 17, 6, 3, '#7ac74e');
    // ココナッツ3粒
    r(22, 22, 5, 5, '#593017'); r(23, 22, 2, 2, '#8c532c');
    r(28, 23, 5, 5, '#66381c'); r(29, 23, 2, 2, '#9c6036');
    r(25, 25, 4, 4, '#4d2812');
    return c;
  }

  // 箱庭クラフト小物（Phase 3: 木の柵・石の柵・木の道・石畳・たいまつ）
  function createPlacedProp(kind, frame = 0) {
    const c = makeCanvas(16 * PIXEL_RATIO, 16 * PIXEL_RATIO);
    const ctx = c.getContext('2d');
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    if (kind === 'wood_fence') {
      r(8, 25, 16, 4, 'rgba(38, 22, 10, 0.25)');
      r(11, 7, 10, 20, '#5c341a');
      r(12, 8, 8, 18, '#965d33');
      r(13, 8, 4, 17, '#b87a4a');
      r(11, 6, 10, 2, '#d49b66');
    } else if (kind === 'stone_fence') {
      r(7, 25, 18, 4, 'rgba(32, 28, 36, 0.28)');
      r(8, 9, 16, 18, '#4a505c');
      r(9, 10, 14, 16, '#7a8494');
      r(10, 10, 6, 6, '#9ea8b8');
      r(17, 11, 5, 5, '#8f99a8');
      r(10, 17, 7, 7, '#6b7485');
      r(18, 18, 4, 6, '#8f99a8');
      r(9, 9, 14, 2, '#b8c2d1');
    } else if (kind === 'wood_path') {
      r(1, 2, 30, 28, '#6e4223');
      r(2, 3, 28, 8, '#a66b3c'); r(3, 4, 26, 2, '#c48652');
      r(2, 12, 28, 8, '#996033'); r(3, 13, 26, 2, '#b87a48');
      r(2, 21, 28, 8, '#a66b3c'); r(3, 22, 26, 2, '#c48652');
      r(15, 3, 1, 8, '#6e4223'); r(9, 12, 1, 8, '#6e4223'); r(21, 21, 1, 8, '#6e4223');
    } else if (kind === 'stone_path') {
      r(2, 2, 13, 12, '#626a78'); r(3, 3, 11, 10, '#9aa4b4'); r(4, 4, 8, 3, '#bcc6d6');
      r(17, 2, 13, 10, '#626a78'); r(18, 3, 11, 8, '#8d97a8'); r(19, 4, 7, 2, '#b0bac9');
      r(2, 16, 11, 14, '#626a78'); r(3, 17, 9, 12, '#8d97a8'); r(4, 18, 6, 3, '#b0bac9');
      r(15, 14, 15, 16, '#626a78'); r(16, 15, 13, 14, '#9aa4b4'); r(17, 16, 9, 3, '#bcc6d6');
    } else if (kind === 'torch') {
      r(11, 26, 10, 3, 'rgba(38, 22, 10, 0.25)');
      r(14, 14, 4, 14, '#5c341a');
      r(15, 14, 2, 13, '#8f5830');
      r(12, 11, 8, 4, '#3d281a');
      const fy = frame ? -1 : 0;
      r(12, 5 + fy, 8, 7, '#f97316');
      r(13, 4 + fy, 6, 6, '#facc15');
      r(14, 6 + fy, 4, 3, '#fef9c3');
    }
    return c;
  }

  // カカシ＆星のスプリンクラー（Phase 2）
  function createScarecrow() {
    const c = makeCanvas(16 * PIXEL_RATIO, 22 * PIXEL_RATIO);
    const ctx = c.getContext('2d');
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    r(9, 40, 14, 3, 'rgba(38, 22, 10, 0.28)');
    r(14, 24, 4, 17, '#6b3e1e');
    r(15, 24, 2, 17, '#8f5830');
    r(5, 21, 22, 3, '#6b3e1e');
    r(9, 20, 14, 11, '#b84232');
    r(11, 21, 10, 8, '#d95b43');
    r(14, 21, 4, 8, '#8f3024');
    r(10, 10, 12, 10, '#e8902c');
    r(11, 11, 10, 8, '#f5a638');
    r(12, 14, 2, 2, '#3d1e0c'); r(18, 14, 2, 2, '#3d1e0c');
    r(13, 17, 6, 1, '#3d1e0c');
    r(6, 8, 20, 3, '#c48d3b');
    r(10, 4, 12, 5, '#deb054');
    r(10, 7, 12, 2, '#9e3329');
    return c;
  }

  function createIridiumSprinkler() {
    const c = makeCanvas(16 * PIXEL_RATIO, 16 * PIXEL_RATIO);
    const ctx = c.getContext('2d');
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    r(8, 24, 16, 4, 'rgba(30, 18, 44, 0.30)');
    r(9, 12, 14, 13, '#4c2a7a');
    r(10, 13, 12, 10, '#7c4dff');
    r(12, 9, 8, 5, '#d9a441');
    r(14, 7, 4, 4, '#fde047');
    r(6, 16, 4, 3, '#d9a441');
    r(22, 16, 4, 3, '#d9a441');
    r(13, 16, 6, 4, '#b388ff');
    return c;
  }

  // スタバレ風：未開拓オブジェクト（32×32精細ドット・1マス内に余白を残すコンパクトサイズ）
  function createFarmDebris(kind) {
    const c = makeCanvas(16 * PIXEL_RATIO, 16 * PIXEL_RATIO);
    const ctx = c.getContext('2d');
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    if (kind === 'weed') {
      r(8, 24, 16, 3, 'rgba(42, 26, 14, 0.22)');
      r(9, 19, 14, 6, '#366928');
      r(8, 16, 5, 7, '#4c8c34');
      r(13, 13, 6, 10, '#64ad3f');
      r(19, 16, 5, 7, '#4c8c34');
      r(11, 15, 3, 4, '#8dd455');
      r(17, 17, 3, 3, '#8dd455');
      r(15, 11, 3, 3, '#a8e66e');
      r(10, 22, 12, 3, '#2d5721');
    } else if (kind === 'twig') {
      r(8, 23, 16, 3, 'rgba(42, 26, 14, 0.22)');
      r(8, 20, 15, 3, '#5c361c');
      r(9, 19, 13, 3, '#8f5a32');
      r(10, 19, 10, 1, '#b57b4a');
      r(17, 15, 3, 5, '#6e4223');
      r(18, 15, 1, 4, '#a66d3f');
      r(7, 20, 2, 2, '#452612');
    } else if (kind === 'stone') {
      r(9, 23, 14, 3, 'rgba(42, 26, 14, 0.26)');
      r(10, 15, 12, 9, '#4f5560');
      r(9, 17, 14, 6, '#5e6673');
      r(10, 16, 12, 5, '#8b95a6');
      r(11, 16, 7, 3, '#b4bece');
      r(12, 16, 3, 1, '#d8e0ec');
      r(10, 22, 12, 2, '#3d434d');
    } else {
      r(7, 24, 18, 3, 'rgba(42, 26, 14, 0.28)');
      r(9, 15, 14, 10, '#59341b');
      r(10, 16, 12, 8, '#7d4d2a');
      r(7, 22, 3, 3, '#59341b');
      r(22, 22, 3, 3, '#59341b');
      r(10, 13, 12, 4, '#d6aa72');
      r(11, 14, 10, 2, '#b8864f');
      r(13, 14, 6, 1, '#ebd0a2');
      r(9, 19, 3, 3, '#5c9e38');
    }
    return c;
  }

  const lib = {
    PIXEL_RATIO,
    APPEARANCE_PRESETS,
    palettes: SEASON_PALETTES,
    grassBySeason: [0, 1, 2, 3].map(s => [createGrass(s, 0), createGrass(s, 1), createGrass(s, 0), createGrass(s, 1), createGrass(s, 2)]),
    sandTiles: [0, 1, 2].map(v => createSandTile(v)),
    mountainTiles: [0, 1, 2].map(v => createMountainTile(v)),
    palmTree: createPalmTree(),
    farmGroundBySeason: [0, 1, 2, 3].map(s => [0, 1, 2].map(v => createFarmGround(s, v))),
    scarecrow: createScarecrow(),
    placedProps: {
      wood_fence: createPlacedProp('wood_fence'),
      stone_fence: createPlacedProp('stone_fence'),
      wood_path: createPlacedProp('wood_path'),
      stone_path: createPlacedProp('stone_path'),
      torch: [createPlacedProp('torch', 0), createPlacedProp('torch', 1)]
    },
    iridiumSprinkler: createIridiumSprinkler(),
    debris: {
      weed: createFarmDebris('weed'),
      twig: createFarmDebris('twig'),
      stone: createFarmDebris('stone'),
      stump: createFarmDebris('stump')
    },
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
      goran:     createPerson({ charId: 'goran',     outline: '#3e2a1a', skin: '#e5ae7d', skinSh: '#bd8355', skinHi: '#f8d7b0', skinO: '#734529', shirt: '#7a4a2e', shirtSh: '#4f2e1b', innerColor: '#e6d5b8', innerSh: '#bfa884', collar: '#fff7e8', collarSh: '#d4c3a8', beltColor: '#3b2212', pants: '#4f3e2e', pantsSh: '#33271d', pantsHem: '#755d47', bootColor: '#6b3e20', bootDark: '#3b200e', hair: '#6b4a2e', hairHi: '#a67953', hairSh: '#452b17', eyeColor: '#59361c', hat: '#5d753b', hatHi: '#8cb058', hatSh: '#3d4f25', ribbon: '#3b2416', hatStyle: 'cap', outfit: 'overalls', overalls: true, beard: true, prop: 'belt' }, 'down', 0),
      chen:      createPerson({ charId: 'chen',      outline: '#362418', skin: '#cf9363', skinSh: '#a36b41', skinHi: '#ebb98d', skinO: '#5e361e', shirt: '#c9a15e', shirtSh: '#8f6c34', innerColor: '#5e2b22', innerSh: '#3d1913', collar: '#3b2416', collarSh: '#6b472d', beltColor: '#331d10', pants: '#5e3b1f', pantsSh: '#3d2411', pantsHem: '#825634', bootColor: '#59331a', bootDark: '#361d0d', hair: '#362c25', hairHi: '#6b5b4f', hairSh: '#1f1814', eyeColor: '#473624', hat: '#a84a3e', hatHi: '#d46e60', hatSh: '#752d24', hatBand: '#f5cc53', ribbon: '#f5cc53', hatStyle: 'cap', outfit: 'tunic', glasses: true, prop: 'pack' }, 'down', 0),
      mirabelle: createPerson({ charId: 'mirabelle', outline: '#5a3a20', skin: '#f5c9a0', skinSh: '#d99e72', skinHi: '#ffe7cb', skinO: '#8a5536', shirt: '#3f6b5a', shirtSh: '#26473a', innerColor: '#f5ead6', innerSh: '#d4c3a6', collar: '#fff7e8', collarSh: '#dfd0b8', beltColor: '#52321b', pants: '#2c4d40', pantsSh: '#1b332a', bootColor: '#824127', bootDark: '#4f2413', hair: '#ad783e', hairHi: '#e6b273', hairSh: '#734b20', eyeColor: '#266140', hat: null, hatStyle: null, ribbon: '#f56e98', outfit: 'apron', longHair: true, prop: 'bucket' }, 'down', 0),
      lily:      createPerson({ charId: 'lily',      outline: '#5a4628', skin: '#e8b384', skinSh: '#c48a5c', skinHi: '#fae0c0', skinO: '#784b2c', shirt: '#3e5a7a', shirtSh: '#253952', innerColor: '#f4f7fb', innerSh: '#cbd5e1', collar: '#ffffff', collarSh: '#dce6f2', beltColor: '#472c18', pants: '#273852', pantsSh: '#182436', pantsHem: '#dce6f2', bootColor: '#6e472b', bootDark: '#422816', hair: '#c9a15e', hairHi: '#f2d99c', hairSh: '#8f692c', eyeColor: '#24588a', hat: '#f7f2e6', hatHi: '#ffffff', hatSh: '#cfc4ad', hatBand: '#3e5a7a', ribbon: '#d9483b', hatStyle: 'straw', outfit: 'sailor', longHair: false, prop: 'rod' }, 'down', 0),
      lilia:     createPerson({ charId: 'lilia',     outline: '#4a3860', skin: '#f5cb9f', skinSh: '#d69d72', skinHi: '#ffe9cf', skinO: '#825238', shirt: '#8a6ba0', shirtSh: '#593f6e', innerColor: '#f3edf9', innerSh: '#cfc0e3', collar: '#e8f7e4', collarSh: '#bdd9b6', beltColor: '#432d59', pants: '#523c66', pantsSh: '#342442', bootColor: '#6b4d7d', bootDark: '#3f2b4d', hair: '#7a6a9a', hairHi: '#b4a3d9', hairSh: '#4a3b69', eyeColor: '#4f367d', hat: null, hatStyle: null, ribbon: '#f2a2c4', outfit: 'apron', longHair: true, prop: 'staff' }, 'down', 0),
      ren:       createPerson({ charId: 'ren',       outline: '#4a1e16', skin: '#e3ab7b', skinSh: '#ba8052', skinHi: '#f7d4ae', skinO: '#704127', shirt: '#a84a3e', shirtSh: '#6e2a22', innerColor: '#2d313b', innerSh: '#1b1e26', apronColor: '#784421', apronSh: '#4f2a12', collar: '#e8dcc8', collarSh: '#bfa98a', beltColor: '#301a0e', pants: '#353945', pantsSh: '#20232b', pantsHem: '#575e70', bootColor: '#5c3322', bootDark: '#361b10', hair: '#8f3f2e', hairHi: '#c96a54', hairSh: '#541f15', eyeColor: '#7a4a2e', hat: null, hatStyle: null, ribbon: '#f5cc53', outfit: 'sailor', longHair: true, prop: 'forge' }, 'down', 0)
    },
    _previewNoRim(kind, id) {
      const vOpts = {
        goran:     { charId: 'goran',     outline: '#3e2a1a', skin: '#e5ae7d', skinSh: '#bd8355', skinHi: '#f8d7b0', skinO: '#734529', shirt: '#7a4a2e', shirtSh: '#4f2e1b', innerColor: '#e6d5b8', innerSh: '#bfa884', collar: '#fff7e8', collarSh: '#d4c3a8', beltColor: '#3b2212', pants: '#4f3e2e', pantsSh: '#33271d', pantsHem: '#755d47', bootColor: '#6b3e20', bootDark: '#3b200e', hair: '#6b4a2e', hairHi: '#a67953', hairSh: '#452b17', eyeColor: '#59361c', hat: '#5d753b', hatHi: '#8cb058', hatSh: '#3d4f25', ribbon: '#3b2416', hatStyle: 'cap', outfit: 'overalls', overalls: true, beard: true, prop: 'belt', _noRim: true },
        chen:      { charId: 'chen',      outline: '#362418', skin: '#cf9363', skinSh: '#a36b41', skinHi: '#ebb98d', skinO: '#5e361e', shirt: '#c9a15e', shirtSh: '#8f6c34', innerColor: '#5e2b22', innerSh: '#3d1913', collar: '#3b2416', collarSh: '#6b472d', beltColor: '#331d10', pants: '#5e3b1f', pantsSh: '#3d2411', pantsHem: '#825634', bootColor: '#59331a', bootDark: '#361d0d', hair: '#362c25', hairHi: '#6b5b4f', hairSh: '#1f1814', eyeColor: '#473624', hat: '#a84a3e', hatHi: '#d46e60', hatSh: '#752d24', hatBand: '#f5cc53', ribbon: '#f5cc53', hatStyle: 'cap', outfit: 'tunic', glasses: true, prop: 'pack', _noRim: true },
        mirabelle: { charId: 'mirabelle', outline: '#5a3a20', skin: '#f5c9a0', skinSh: '#d99e72', skinHi: '#ffe7cb', skinO: '#8a5536', shirt: '#3f6b5a', shirtSh: '#26473a', innerColor: '#f5ead6', innerSh: '#d4c3a6', collar: '#fff7e8', collarSh: '#dfd0b8', beltColor: '#52321b', pants: '#2c4d40', pantsSh: '#1b332a', bootColor: '#824127', bootDark: '#4f2413', hair: '#ad783e', hairHi: '#e6b273', hairSh: '#734b20', eyeColor: '#266140', hat: null, hatStyle: null, ribbon: '#f56e98', outfit: 'apron', longHair: true, prop: 'bucket', _noRim: true },
        lily:      { charId: 'lily',      outline: '#5a4628', skin: '#e8b384', skinSh: '#c48a5c', skinHi: '#fae0c0', skinO: '#784b2c', shirt: '#3e5a7a', shirtSh: '#253952', innerColor: '#f4f7fb', innerSh: '#cbd5e1', collar: '#ffffff', collarSh: '#dce6f2', beltColor: '#472c18', pants: '#273852', pantsSh: '#182436', pantsHem: '#dce6f2', bootColor: '#6e472b', bootDark: '#422816', hair: '#c9a15e', hairHi: '#f2d99c', hairSh: '#8f692c', eyeColor: '#24588a', hat: '#f7f2e6', hatHi: '#ffffff', hatSh: '#cfc4ad', hatBand: '#3e5a7a', ribbon: '#d9483b', hatStyle: 'straw', outfit: 'sailor', longHair: false, prop: 'rod', _noRim: true },
        lilia:     { charId: 'lilia',     outline: '#4a3860', skin: '#f5cb9f', skinSh: '#d69d72', skinHi: '#ffe9cf', skinO: '#825238', shirt: '#8a6ba0', shirtSh: '#593f6e', innerColor: '#f3edf9', innerSh: '#cfc0e3', collar: '#e8f7e4', collarSh: '#bdd9b6', beltColor: '#432d59', pants: '#523c66', pantsSh: '#342442', bootColor: '#6b4d7d', bootDark: '#3f2b4d', hair: '#7a6a9a', hairHi: '#b4a3d9', hairSh: '#4a3b69', eyeColor: '#4f367d', hat: null, hatStyle: null, ribbon: '#f2a2c4', outfit: 'apron', longHair: true, prop: 'staff', _noRim: true },
        ren:       { charId: 'ren',       outline: '#4a1e16', skin: '#e3ab7b', skinSh: '#ba8052', skinHi: '#f7d4ae', skinO: '#704127', shirt: '#a84a3e', shirtSh: '#6e2a22', innerColor: '#2d313b', innerSh: '#1b1e26', apronColor: '#784421', apronSh: '#4f2a12', collar: '#e8dcc8', collarSh: '#bfa98a', beltColor: '#301a0e', pants: '#353945', pantsSh: '#20232b', pantsHem: '#575e70', bootColor: '#5c3322', bootDark: '#361b10', hair: '#8f3f2e', hairHi: '#c96a54', hairSh: '#541f15', eyeColor: '#7a4a2e', hat: null, hatStyle: null, ribbon: '#f5cc53', outfit: 'sailor', longHair: true, prop: 'forge', _noRim: true }
      };
      if (kind === 'villager') return createPerson(vOpts[id] || vOpts.goran, 'down', 0);
      if (kind === 'portrait') return createPortrait(id, 'normal', true);
      if (kind === 'player') return createPerson(Object.assign({}, resolvePlayerStyle(), { _noRim: true }), id || 'down', 0);
      if (kind === 'chicken') return createChicken(0, true);
      if (kind === 'cow') return createCow(0, true);
      if (kind === 'dog') return createDog(0, true);
      if (kind === 'cat') return createCat(0, true);
      if (kind === 'turtle') return createTurtle(0, true);
      return null;
    },
    crops: {},
    uiIcons,
    uiIconUrl(id) { return uiIconUrls[id] || ''; },
    portraitUrl(id, mood = 'normal') {
      if (WATERCOLOR_PORTRAITS[id]) return WATERCOLOR_PORTRAITS[id];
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
      lib._lastAppearance = appearance;
      const isCustom = appearance && (
        (appearance.skin && appearance.skin !== 'light') ||
        (appearance.hair && appearance.hair !== 'chestnut') ||
        (appearance.shirt && appearance.shirt !== 'red') ||
        (appearance.hat && appearance.hat !== 'straw')
      );
      lib.player = (!isCustom && lib._extHeroWalk) ? lib._extHeroWalk : buildPlayerSet(appearance);
      return lib.player;
    },
    playerPreviewUrl(appearance) {
      const isCustom = appearance && (
        (appearance.skin && appearance.skin !== 'light') ||
        (appearance.hair && appearance.hair !== 'chestnut') ||
        (appearance.shirt && appearance.shirt !== 'red') ||
        (appearance.hat && appearance.hat !== 'straw')
      );
      if (!isCustom && lib._extHeroWalk) return lib._extHeroWalk.down[0].toDataURL();
      return createPerson(resolvePlayerStyle(appearance), 'down', 0).toDataURL();
    },
    applyHomeDecor(decor) {
      const d = decor || {};
      lib.house = (lib._extHouse && (!d.roof || d.roof === 'terracotta'))
        ? lib._extHouse
        : createHouse(d.roof || 'terracotta');
      lib.houseInterior.floor = createHouseFloor(d.floor || 'oak');
      lib.houseInterior.rug = createHouseRug(d.rug || 'terracotta');
      lib.houseInterior.wallTop = createHouseWall(false, d.wall || 'cream');
      lib.houseInterior.wallBot = createHouseWall(true, d.wall || 'cream');
    },
    portraitCanvas(id, mood = 'normal') {
      const m = mood || 'normal';
      const key = m === 'normal' ? id : `${id}_${m}`;
      if (!lib._portraitCache) lib._portraitCache = {};
      if (!lib._portraitCache[key]) lib._portraitCache[key] = createPortrait(id, m);
      return lib._portraitCache[key];
    }
  };

  const cropIds = (window.GameData && Array.isArray(window.GameData.CROP_IDS))
    ? window.GameData.CROP_IDS
    : ['turnip', 'potato', 'strawberry', 'tomato', 'corn', 'melon', 'pumpkin', 'yam', 'winterherb', 'daikon'];
  cropIds.forEach(id => {
    lib.crops[id] = [0, 1, 2, 3].map(st => createCropSprite(id, st));
  });

  const varietyCropCache = new Map();
  const varietyIconUrlCache = new Map();
  lib.getCropSprite = function (cropId, stage, variety = null) {
    if (isInitialVariety(cropId, variety) || !window.Varieties) {
      return lib.crops[cropId] ? lib.crops[cropId][stage] : null;
    }
    const key = `${cropId}:${stage}:${variety.id}`;
    if (!varietyCropCache.has(key)) {
      varietyCropCache.set(key, createVarietyCropSprite(cropId, stage, variety));
    }
    return varietyCropCache.get(key);
  };

  lib.varietyCropIconUrl = function (cropId, variety = null) {
    const spr = lib.getCropSprite(cropId, 3, variety);
    if (!spr) return '';
    const key = isInitialVariety(cropId, variety) ? `${cropId}:v0` : `${cropId}:${variety.id}`;
    if (!varietyIconUrlCache.has(key)) {
      varietyIconUrlCache.set(key, spr.toDataURL());
    }
    return varietyIconUrlCache.get(key);
  };

  // --- データ駆動 牧場装飾スプライト（ベース4種 × トップ5種 × 2色） ---
  const decorSpriteCache = new Map();
  function createDecorSprite(decor) {
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const base = (decor && decor.base) || 'post';
    const top = (decor && decor.top) || 'hat';
    const colA = (decor && decor.colorA) || '#c98e46';
    const colB = (decor && decor.colorB) || '#e03138';
    const out = '#2b1e16';

    // 地面の落ち影
    pixelEllipse(ctx, 16, 28, 10, 3, 'rgba(20, 22, 14, 0.28)');

    // ベース形4種: post / planter / pedestal / barrel
    if (base === 'planter') {
      px(ctx, 5, 19, 22, 10, out);
      px(ctx, 6, 20, 20, 8, colA);
      px(ctx, 6, 20, 20, 2, 'rgba(255,255,255,0.22)');
      px(ctx, 6, 26, 20, 2, 'rgba(0,0,0,0.20)');
      px(ctx, 8, 21, 16, 3, '#5c3c20');
      px(ctx, 11, 20, 1, 8, 'rgba(43,30,22,0.45)');
      px(ctx, 20, 20, 1, 8, 'rgba(43,30,22,0.45)');
    } else if (base === 'pedestal') {
      px(ctx, 7, 24, 18, 5, out);
      px(ctx, 8, 25, 16, 3, colA);
      px(ctx, 10, 17, 12, 8, out);
      px(ctx, 11, 18, 10, 6, colA);
      px(ctx, 11, 18, 10, 2, 'rgba(255,255,255,0.28)');
      px(ctx, 11, 22, 10, 2, 'rgba(0,0,0,0.18)');
    } else if (base === 'barrel') {
      drawBlobCluster(ctx, [[16, 22, 8, 6]], out, colA);
      px(ctx, 9, 19, 14, 2, '#5c6670');
      px(ctx, 9, 24, 14, 2, '#5c6670');
      px(ctx, 11, 18, 2, 8, 'rgba(255,255,255,0.22)');
    } else {
      // 'post'（木の支柱）
      px(ctx, 13, 15, 6, 14, out);
      px(ctx, 14, 16, 4, 12, colA);
      px(ctx, 14, 16, 1, 12, 'rgba(255,255,255,0.25)');
      px(ctx, 17, 16, 1, 12, 'rgba(0,0,0,0.18)');
    }

    // トップ5種: hat / flowers / sign / lantern / birdhouse
    if (top === 'flowers') {
      drawBlobCluster(ctx, [[16, 17, 10, 5], [10, 18, 5, 4], [22, 18, 5, 4]], '#1c4019', '#49a33b');
      pixelEllipse(ctx, 15, 15, 7, 3, '#7cd959');
      [[10, 16], [16, 14], [22, 16], [13, 19], [19, 19]].forEach(([fx, fy]) => {
        px(ctx, fx - 2, fy - 1, 4, 3, out);
        px(ctx, fx - 1, fy - 1, 3, 2, colB);
        px(ctx, fx, fy - 1, 1, 1, '#fff6cc');
      });
    } else if (top === 'sign') {
      px(ctx, 6, 8, 19, 10, out);
      px(ctx, 7, 9, 17, 8, colB);
      px(ctx, 25, 10, 2, 6, out);
      px(ctx, 24, 11, 2, 4, colB);
      px(ctx, 9, 11, 11, 1, colA);
      px(ctx, 9, 14, 8, 1, colA);
      px(ctx, 7, 9, 17, 1, 'rgba(255,255,255,0.35)');
    } else if (top === 'lantern') {
      px(ctx, 11, 7, 10, 3, out);
      px(ctx, 12, 8, 8, 2, colA);
      px(ctx, 12, 10, 8, 8, out);
      px(ctx, 13, 11, 6, 6, colB);
      px(ctx, 14, 12, 4, 4, '#fff8c4');
      px(ctx, 15, 5, 2, 2, out);
    } else if (top === 'birdhouse') {
      px(ctx, 9, 10, 14, 9, out);
      px(ctx, 10, 11, 12, 7, colB);
      // 三角屋根
      px(ctx, 7, 10, 18, 2, out);
      px(ctx, 9, 8, 14, 2, out);
      px(ctx, 12, 6, 8, 2, out);
      px(ctx, 10, 9, 12, 2, colA);
      px(ctx, 13, 7, 6, 2, colA);
      // 丸い入口
      px(ctx, 15, 13, 3, 3, out);
    } else {
      // 'hat'（かかし：横木＋顔＋麦わら帽子）
      px(ctx, 6, 17, 20, 3, out);
      px(ctx, 7, 18, 18, 1, colA);
      drawBlobCluster(ctx, [[16, 14, 5, 4]], out, '#f5e2c4');
      px(ctx, 14, 13, 1, 1, out);
      px(ctx, 18, 13, 1, 1, out);
      // 麦わら帽子＋リボン
      px(ctx, 7, 9, 18, 3, out);
      px(ctx, 8, 10, 16, 1, '#eda024');
      px(ctx, 11, 5, 10, 5, out);
      px(ctx, 12, 6, 8, 4, '#eda024');
      px(ctx, 12, 8, 8, 2, colB);
      px(ctx, 13, 6, 4, 1, '#fff3b0');
    }
    return c;
  }

  lib.getDecorSprite = function (decor) {
    if (!decor) return null;
    const key = `${decor.base || 'post'}:${decor.top || 'hat'}:${decor.colorA || ''}:${decor.colorB || ''}`;
    if (!decorSpriteCache.has(key)) {
      decorSpriteCache.set(key, createDecorSprite(decor));
    }
    return decorSpriteCache.get(key);
  };

  lib.getVarietyPalette = function (cropId, variety) {
    if (isInitialVariety(cropId, variety) || !window.Varieties || !window.Varieties.describeLook) {
      const f = EXISTING_FRUIT_PALETTES.find(p => p.id === cropId) || EXISTING_FRUIT_PALETTES[0];
      return { fruit: f, leaf: EXISTING_LEAF_PALETTES[1] };
    }
    const look = window.Varieties.describeLook(variety, cropId);
    return {
      fruit: pickBlendedPalette(EXISTING_FRUIT_PALETTES, look.fruitColor || { h: 288, s: 65, l: 55 }),
      leaf: pickBlendedPalette(EXISTING_LEAF_PALETTES, look.leafColor || { h: 112, s: 55, l: 42 })
    };
  };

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

  // 外部HD-2Dドット絵スプライトの非同期読み込み（未登録・読込前はプロシージャルで即表示）
  const EXTERNAL_VILLAGER_SPRITES = {
    goran: 'assets/sprites/villagers/goran.png',
    chen: 'assets/sprites/villagers/chen.png',
    mirabelle: 'assets/sprites/villagers/mirabelle.png',
    lily: 'assets/sprites/villagers/lily.png',
    lilia: 'assets/sprites/villagers/lilia.png',
    ren: 'assets/sprites/villagers/ren.png'
  };
  Object.entries(EXTERNAL_VILLAGER_SPRITES).forEach(([id, src]) => {
    const img = new Image();
    img.onload = () => {
      img._ext = true;
      img._lw = 16;
      img._lh = 22;
      lib.villagers[id] = img;
    };
    img.src = src;
  });

  // 動物・ペットの外部HD-2Dドット絵（2フレーム目は1pxぴょこんと跳ねるアニメを自動生成）
  const EXTERNAL_ANIMAL_SPRITES = {
    dog:     { src: 'assets/sprites/animals/dog.png',     lw: 14, lh: 14 },
    cat:     { src: 'assets/sprites/animals/cat.png',     lw: 13, lh: 13 },
    turtle:  { src: 'assets/sprites/animals/turtle.png',  lw: 13, lh: 10 },
    chicken: { src: 'assets/sprites/animals/chicken.png', lw: 12, lh: 12 },
    cow:     { src: 'assets/sprites/animals/cow.png',     lw: 22, lh: 18 }
  };
  Object.entries(EXTERNAL_ANIMAL_SPRITES).forEach(([id, cfg]) => {
    const img = new Image();
    img.onload = () => {
      img._ext = true;
      img._lw = cfg.lw;
      img._lh = cfg.lh;
      const hop = makeCanvas(img.naturalWidth, img.naturalHeight);
      const hctx = hop.getContext('2d');
      hctx.imageSmoothingEnabled = false;
      hctx.drawImage(img, 0, -2, img.naturalWidth, img.naturalHeight);
      hop._ext = true;
      hop._lw = cfg.lw;
      hop._lh = cfg.lh;
      lib.animals[id] = [img, hop];
    };
    img.src = cfg.src;
  });

  // 住人の3×3歩行スプライトシート（行0:下, 行1:上, 行2:右, 左は右を自動反転）
  lib.villagerWalk = {};
  const EXTERNAL_VILLAGER_WALK_SHEETS = {
    goran: 'assets/sprites/villagers/goran_walk.png',
    chen: 'assets/sprites/villagers/chen_walk.png',
    mirabelle: 'assets/sprites/villagers/mirabelle_walk.png',
    lily: 'assets/sprites/villagers/lily_walk.png',
    lilia: 'assets/sprites/villagers/lilia_walk.png',
    ren: 'assets/sprites/villagers/ren_walk.png'
  };
  Object.entries(EXTERNAL_VILLAGER_WALK_SHEETS).forEach(([id, src]) => {
    const img = new Image();
    img.onload = () => {
      const cw = Math.floor(img.naturalWidth / 3);
      const ch = Math.floor(img.naturalHeight / 3);
      const slice = (col, row, flipX = false) => {
        const c = makeCanvas(cw, ch);
        const cx = c.getContext('2d');
        cx.imageSmoothingEnabled = false;
        if (flipX) {
          cx.translate(cw, 0);
          cx.scale(-1, 1);
        }
        cx.drawImage(img, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
        c._ext = true;
        c._lw = 16;
        c._lh = 22;
        return c;
      };
      lib.villagerWalk[id] = {
        down:  [slice(0, 0), slice(1, 0), slice(2, 0)],
        up:    [slice(0, 1), slice(1, 1), slice(2, 1)],
        right: [slice(0, 2), slice(1, 2), slice(2, 2)],
        left:  [slice(0, 2, true), slice(1, 2, true), slice(2, 2, true)]
      };
    };
    img.src = src;
  });

  // 島のメイン建物＆住人の家・工房の外部HD-2Dドット絵（フットプリントに厳密フィット・はみ出し防止）
  lib.cottages = {};
  const EXTERNAL_BUILDINGS = [
    { target: 'house',     src: 'assets/sprites/buildings/house.png',       lw: 52, lh: 48 },
    { target: 'barn',      src: 'assets/sprites/buildings/barn.png',        lw: 52, lh: 46 },
    { target: 'shopStall', src: 'assets/sprites/buildings/shop.png',        lw: 38, lh: 35 },
    { target: 'shrine',    src: 'assets/sprites/buildings/shrine.png',      lw: 34, lh: 34, frames: 2 },
    { cottage: 'goran',    src: 'assets/sprites/buildings/goran_house.png', lw: 50, lh: 46 },
    { cottage: 'lily',     src: 'assets/sprites/buildings/lily_house.png',  lw: 50, lh: 46 },
    { cottage: 'lilia',    src: 'assets/sprites/buildings/lilia_house.png', lw: 50, lh: 46 },
    { cottage: 'ren',      src: 'assets/sprites/buildings/ren_house.png',   lw: 50, lh: 46 }
  ];
  EXTERNAL_BUILDINGS.forEach(cfg => {
    const img = new Image();
    img.onload = () => {
      img._ext = true;
      img._lw = cfg.lw;
      img._lh = cfg.lh;
      if (cfg.cottage) {
        lib.cottages[cfg.cottage] = img;
      } else if (cfg.frames === 2) {
        lib[cfg.target] = [img, img];
      } else {
        if (cfg.target === 'house') lib._extHouse = img;
        lib[cfg.target] = img;
      }
    };
    img.src = cfg.src;
  });

  // 主人公の外部HD-2D 3×3歩行シート
  {
    const himg = new Image();
    himg.onload = () => {
      const cw = Math.floor(himg.naturalWidth / 3);
      const ch = Math.floor(himg.naturalHeight / 3);
      const slice = (col, row, flipX = false) => {
        const c = makeCanvas(cw, ch);
        const cx = c.getContext('2d');
        cx.imageSmoothingEnabled = false;
        if (flipX) { cx.translate(cw, 0); cx.scale(-1, 1); }
        cx.drawImage(himg, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
        c._ext = true; c._lw = 16; c._lh = 22;
        return c;
      };
      lib._extHeroWalk = {
        down:  [slice(0, 0), slice(1, 0), slice(2, 0)],
        up:    [slice(0, 1), slice(1, 1), slice(2, 1)],
        right: [slice(0, 2), slice(1, 2), slice(2, 2)],
        left:  [slice(0, 2, true), slice(1, 2, true), slice(2, 2, true)]
      };
      lib.applyPlayerAppearance(lib._lastAppearance);
    };
    himg.src = 'assets/sprites/hero_walk.png';
  }

  // 季節の大樹4種（建物や祠にはみ出さない自然な28×32サイズ）
  ['spring', 'summer', 'autumn', 'winter'].forEach((seasonName, idx) => {
    const timg = new Image();
    timg.onload = () => {
      timg._ext = true;
      timg._lw = 28;
      timg._lh = 32;
      lib.treeBySeason[idx] = timg;
    };
    timg.src = `assets/sprites/trees/${seasonName}.png`;
  });

  // 島の主要小物4種（1マス内にすっきり収まるサイズ）
  [
    { targets: ['shippingBin', 'shippingBinOpen'], src: 'assets/sprites/props/bin.png',   lw: 16, lh: 14 },
    { targets: ['board'],                          src: 'assets/sprites/props/board.png', lw: 16, lh: 18 },
    { targets: ['well'],                           src: 'assets/sprites/props/well.png',  lw: 20, lh: 22 },
    { targets: ['lampDay', 'lampLit'],             src: 'assets/sprites/props/lamp.png',  lw: 12, lh: 22 }
  ].forEach(cfg => {
    const pimg = new Image();
    pimg.onload = () => {
      pimg._ext = true;
      pimg._lw = cfg.lw;
      pimg._lh = cfg.lh;
      cfg.targets.forEach(t => { lib[t] = pimg; });
    };
    pimg.src = cfg.src;
  });

  return lib;
})();
