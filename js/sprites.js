// Procedural Stardew Valley-inspired pixel-art sprite generator for Soyokaze Island
window.Sprites = (function () {
  const S = 16;

  function makeCanvas(w = S, h = S) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Helper for crisp pixel placement
  function px(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  }

  // Warm, earthy Stardew Valley-inspired seasonal palettes (0=Spring, 1=Summer, 2=Autumn, 3=Winter)
  const SEASON_PALETTES = [
    {
      // Spring: lush golden-warm green & cherry-blossom accents
      base: '#7cb548', mid: '#6ea73e', dark: '#5b8f34', hi: '#98cb5d',
      tuft: '#4a7a2c', flower1: '#ffe6ec', flower2: '#ffd966', flowerCenter: '#e07a38',
      treeOutline: '#1d3c1e', treeShadow: '#29572a', treeDark: '#357031', treeMid: '#51963c', treeHi: '#7cc04d', treeSpark: '#a5db68',
      trunkOutline: '#382112', trunkDark: '#5b361e', trunkMid: '#7d4d2c', trunkHi: '#9b643b',
      shore: '#c89e64', shoreDark: '#9e7544', waterDeep: '#2b77a8', waterMid: '#3a91c2', waterHi: '#7cc7e8', waterFoam: '#d8f3ff'
    },
    {
      // Summer: sun-drenched emerald & wildflowers
      base: '#64a842', mid: '#569838', dark: '#45802d', hi: '#82c256',
      tuft: '#366824', flower1: '#ff9671', flower2: '#ffe066', flowerCenter: '#c94a2b',
      treeOutline: '#16351c', treeShadow: '#1f4f27', treeDark: '#2a6830', treeMid: '#3e8a3b', treeHi: '#64b34f', treeSpark: '#8ed269',
      trunkOutline: '#351f11', trunkDark: '#56321b', trunkMid: '#764628', trunkHi: '#945d37',
      shore: '#cca366', shoreDark: '#9c7442', waterDeep: '#2175ab', waterMid: '#2e93c9', waterHi: '#6cc8ed', waterFoam: '#dff7ff'
    },
    {
      // Autumn: signature Stardew golden ochre & fiery maple foliage
      base: '#c99843', mid: '#b98737', dark: '#9e6f2a', hi: '#dfb35c',
      tuft: '#845921', flower1: '#e8683a', flower2: '#f4c852', flowerCenter: '#7d2f18',
      treeOutline: '#4a1c12', treeShadow: '#6d2818', treeDark: '#96381c', treeMid: '#c95724', treeHi: '#e8882c', treeSpark: '#f7ba4a',
      trunkOutline: '#331c10', trunkDark: '#522f1a', trunkMid: '#6e4226', trunkHi: '#8a5735',
      shore: '#b98d55', shoreDark: '#8c6538', waterDeep: '#2d688a', waterMid: '#3d81a6', waterHi: '#79b5d1', waterFoam: '#d7edf5'
    },
    {
      // Winter: soft crisp snow & frosted pines
      base: '#d8e9f2', mid: '#c6dce9', dark: '#aec9da', hi: '#f1f8fc',
      tuft: '#8eafc4', flower1: '#a5d8ff', flower2: '#e2f1ff', flowerCenter: '#5c93b8',
      treeOutline: '#263847', treeShadow: '#3a5366', treeDark: '#4d6f85', treeMid: '#6b91a8', treeHi: '#cbe2ef', treeSpark: '#f4fbff',
      trunkOutline: '#2e1f18', trunkDark: '#4a3327', trunkMid: '#664838', trunkHi: '#825e4b',
      shore: '#9bb4c4', shoreDark: '#738d9e', waterDeep: '#2b5e85', waterMid: '#3a75a1', waterHi: '#7cb1d4', waterFoam: '#e4f4fc'
    }
  ];

  function createGrass(season = 0, variant = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, S, S, p.base);

    // Subtle organic ground texture (dithered patches)
    const midPatches = variant === 0
      ? [[1, 2, 3, 2], [9, 6, 4, 2], [3, 11, 3, 2], [12, 13, 3, 2]]
      : variant === 1
        ? [[4, 1, 3, 2], [11, 4, 3, 3], [1, 9, 4, 2], [8, 12, 4, 2]]
        : [[2, 4, 3, 2], [10, 2, 4, 2], [6, 9, 3, 3], [12, 11, 3, 2]];
    midPatches.forEach(([x, y, w, h]) => px(ctx, x, y, w, h, p.mid));

    // Tiny grass blades (dark base + lighter tip)
    const blades = variant === 0
      ? [[2, 4], [11, 3], [7, 12], [13, 10]]
      : variant === 1
        ? [[4, 3], [12, 8], [3, 13], [9, 7]]
        : [[3, 8], [12, 4], [8, 13], [14, 11]];
    blades.forEach(([x, y]) => {
      px(ctx, x, y, 1, 2, p.dark);
      px(ctx, x + 1, y + 1, 1, 1, p.tuft);
      px(ctx, x, y - 1, 1, 1, p.hi);
    });

    // Soft highlight blades
    px(ctx, (variant * 5 + 5) % 14, (variant * 3 + 2) % 13, 1, 1, p.hi);
    px(ctx, (variant * 4 + 10) % 14, (variant * 7 + 8) % 13, 1, 1, p.hi);

    // Cozy tiny wildflowers / clover on variant 2
    if (variant === 2) {
      // Blossom 1
      px(ctx, 5, 6, 1, 1, p.flower1);
      px(ctx, 7, 6, 1, 1, p.flower1);
      px(ctx, 6, 5, 1, 1, p.flower1);
      px(ctx, 6, 7, 1, 1, p.flower1);
      px(ctx, 6, 6, 1, 1, p.flowerCenter);
      // Small secondary bud
      px(ctx, 11, 11, 1, 1, p.tuft);
      px(ctx, 11, 10, 1, 1, p.flower2);
      px(ctx, 12, 10, 1, 1, p.flower2);
    }
    return c;
  }

  function createPath() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    // Warm golden dirt path with packed pebbles (Stardew gravel/dirt feel)
    px(ctx, 0, 0, S, S, '#d4a66a');
    px(ctx, 0, 0, S, 1, '#c39154');
    px(ctx, 0, 15, S, 1, '#b88449');

    // Organic soil patches
    [[1, 2, 4, 2], [9, 4, 4, 2], [4, 9, 5, 2], [11, 12, 3, 2]].forEach(([x, y, w, h]) => {
      px(ctx, x, y, w, h, '#c79558');
    });
    // Lighter sunlit sand flecks
    [[3, 1], [11, 2], [6, 6], [13, 7], [2, 11], [9, 13], [14, 14]].forEach(([x, y]) => {
      px(ctx, x, y, 2, 1, '#e5bf86');
    });
    // Little flat stepping stones / pebbles
    [[2, 5], [10, 8], [5, 13]].forEach(([x, y]) => {
      px(ctx, x, y, 2, 1, '#a97743');
      px(ctx, x, y - 1, 2, 1, '#e9ca97');
    });
    return c;
  }

  function createPlazaTile() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    // Warm Pelican Town cobblestone plaza
    px(ctx, 0, 0, S, S, '#9a866f'); // mortar
    // Rounded cobble blocks with bevel highlights
    const stones = [
      [1, 1, 6, 6, '#dfd0b8', '#efe4cf', '#c4b197'],
      [8, 1, 7, 6, '#d6c5ab', '#e8dac2', '#baa68b'],
      [1, 8, 8, 7, '#d8c7ae', '#eadcc4', '#bca88e'],
      [10, 8, 5, 7, '#e2d3bc', '#f2e8d4', '#c7b59b']
    ];
    stones.forEach(([x, y, w, h, main, hi, sh]) => {
      px(ctx, x, y, w, h, main);
      px(ctx, x, y, w - 1, 1, hi);
      px(ctx, x, y, 1, h - 1, hi);
      px(ctx, x, y + h - 1, w, 1, sh);
      px(ctx, x + w - 1, y, 1, h, sh);
    });
    return c;
  }

  function createSoil(watered = false) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const rim = watered ? '#3c2112' : '#734824';
    const base = watered ? '#5b341d' : '#a86e3b';
    const furrow = watered ? '#452514' : '#89562b';
    const hi = watered ? '#73462a' : '#c68a50';
    const pebble = watered ? '#885838' : '#d8a269';

    // Slightly inset rounded tilled mound
    px(ctx, 1, 2, 14, 12, rim);
    px(ctx, 2, 1, 12, 14, rim);
    px(ctx, 2, 2, 12, 12, base);

    // Rich tilled furrows
    for (let y = 3; y <= 11; y += 3) {
      px(ctx, 2, y, 12, 1, hi);
      px(ctx, 2, y + 1, 12, 1, furrow);
    }
    // Organic soil clods
    px(ctx, 4, 3, 2, 1, pebble);
    px(ctx, 10, 6, 2, 1, pebble);
    px(ctx, 5, 9, 2, 1, pebble);
    px(ctx, 11, 12, 1, 1, pebble);
    return c;
  }

  function createWater(frame = 0, season = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    px(ctx, 0, 0, S, S, p.waterMid);

    // Subtle deep water bands
    px(ctx, 0, 0, S, 3, p.waterDeep);
    px(ctx, 0, 8, S, 3, p.waterDeep);

    const shift = frame * 3;
    // Gentle Stardew-style sparkling ripples
    const r1 = (2 + shift) % 13;
    const r2 = (9 - shift + 13) % 13;
    px(ctx, r1, 4, 5, 1, p.waterHi);
    px(ctx, r1 + 1, 4, 2, 1, p.waterFoam);
    px(ctx, r2, 11, 5, 1, p.waterHi);
    px(ctx, r2 + 1, 11, 2, 1, p.waterFoam);

    if (frame === 1) {
      px(ctx, 6, 7, 2, 1, p.waterHi);
    } else if (frame === 2) {
      px(ctx, 12, 2, 2, 1, p.waterHi);
    }
    return c;
  }

  function createBridge(built = true) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.drawImage(createWater(0, 0), 0, 0);
    if (!built) {
      // Broken wooden bridge ends with outline
      px(ctx, 0, 2, 4, 12, '#3b2212');
      px(ctx, 0, 3, 3, 10, '#8d5830');
      px(ctx, 1, 4, 2, 8, '#b57b47');
      px(ctx, 12, 2, 4, 12, '#3b2212');
      px(ctx, 13, 3, 3, 10, '#8d5830');
      px(ctx, 13, 4, 2, 8, '#b57b47');
      return c;
    }
    // Shadow in water below bridge
    px(ctx, 0, 13, 16, 2, 'rgba(18, 45, 72, 0.45)');
    // Bridge frame outline
    px(ctx, 0, 1, 16, 13, '#3b2212');
    // Planks
    for (let x = 0; x < 16; x += 4) {
      px(ctx, x, 3, 3, 9, '#b57a44');
      px(ctx, x, 3, 3, 1, '#d39a62');
      px(ctx, x, 11, 3, 1, '#8c562c');
      px(ctx, x + 3, 3, 1, 9, '#5e371b');
    }
    // Top & bottom wooden handrails
    px(ctx, 0, 1, 16, 2, '#7d4925');
    px(ctx, 0, 1, 16, 1, '#ba824d');
    px(ctx, 0, 12, 16, 2, '#693c1e');
    px(ctx, 0, 12, 16, 1, '#9c6335');
    // Posts
    [1, 13].forEach(x => {
      px(ctx, x, 0, 2, 3, '#3b2212');
      px(ctx, x, 1, 2, 1, '#d39a62');
      px(ctx, x, 11, 2, 3, '#3b2212');
      px(ctx, x, 12, 2, 1, '#b57a44');
    });
    return c;
  }

  function createPier() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.drawImage(createWater(0, 0), 0, 0);
    // Water shadow under pier
    px(ctx, 0, 13, 15, 2, 'rgba(15, 42, 68, 0.45)');
    // Pier outline & planks
    px(ctx, 0, 2, 15, 11, '#3b2212');
    for (let x = 0; x < 14; x += 3) {
      px(ctx, x, 3, 2, 9, '#bf854e');
      px(ctx, x, 3, 2, 1, '#dcb07a');
      px(ctx, x + 2, 3, 1, 9, '#6a3e1f');
    }
    // Mooring bollards with rope detail
    [[11, 1], [11, 11]].forEach(([x, y]) => {
      px(ctx, x, y, 4, 4, '#3b2212');
      px(ctx, x + 1, y + 1, 2, 2, '#8b542b');
      px(ctx, x + 1, y + 1, 2, 1, '#c8925c');
    });
    return c;
  }

  function createFence() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    // Soft ground shadow
    px(ctx, 1, 13, 14, 2, 'rgba(28, 18, 8, 0.28)');
    // Horizontal rails with dark outline
    px(ctx, 0, 5, 16, 3, '#3f2412');
    px(ctx, 0, 6, 16, 1, '#b67d47');
    px(ctx, 0, 10, 16, 3, '#3f2412');
    px(ctx, 0, 11, 16, 1, '#9e6837');
    // Vertical fence posts
    [2, 11].forEach(x => {
      px(ctx, x, 1, 4, 13, '#3f2412');
      px(ctx, x + 1, 2, 2, 11, '#a9703c');
      px(ctx, x + 1, 2, 2, 2, '#d59f67');
      px(ctx, x + 2, 4, 1, 9, '#7d4d26');
    });
    return c;
  }

  function createRock() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    // Ground shadow
    px(ctx, 2, 12, 12, 3, 'rgba(20, 20, 18, 0.28)');
    // Dark outline
    px(ctx, 3, 4, 10, 9, '#32353b');
    px(ctx, 2, 6, 12, 6, '#32353b');
    px(ctx, 4, 3, 8, 10, '#32353b');
    // Main rock body
    px(ctx, 3, 6, 10, 6, '#6e7681');
    px(ctx, 4, 4, 8, 8, '#858e99');
    // Faceted highlights
    px(ctx, 4, 4, 6, 4, '#a6afb8');
    px(ctx, 5, 4, 3, 2, '#cfd6de');
    // Subtle cracks & shadow facet
    px(ctx, 9, 7, 3, 4, '#565d66');
    px(ctx, 7, 8, 1, 3, '#444a52');
    // Tiny moss pixel
    px(ctx, 4, 10, 2, 1, '#5b8f34');
    return c;
  }

  function createTree(season = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    // Larger 24x32 lush Stardew Valley oak/maple/pine silhouette
    const c = makeCanvas(24, 32);
    const ctx = c.getContext('2d');

    // Broad dappled ground shadow
    px(ctx, 4, 26, 16, 4, 'rgba(20, 32, 16, 0.26)');
    px(ctx, 6, 25, 12, 6, 'rgba(20, 32, 16, 0.16)');

    // Rooted trunk with bark texture & outline
    px(ctx, 9, 17, 6, 11, p.trunkOutline);
    px(ctx, 8, 25, 8, 3, p.trunkOutline);
    px(ctx, 10, 18, 4, 9, p.trunkMid);
    px(ctx, 9, 26, 6, 1, p.trunkMid);
    px(ctx, 10, 18, 1, 9, p.trunkHi);
    px(ctx, 13, 19, 1, 8, p.trunkDark);
    px(ctx, 11, 21, 1, 3, p.trunkDark);

    // Leaf canopy silhouette outline
    px(ctx, 4, 7, 16, 12, p.treeOutline);
    px(ctx, 2, 10, 20, 8, p.treeOutline);
    px(ctx, 6, 3, 12, 17, p.treeOutline);
    px(ctx, 8, 2, 8, 18, p.treeOutline);

    // Deep lower shadow foliage
    px(ctx, 3, 11, 18, 6, p.treeShadow);
    px(ctx, 5, 15, 14, 4, p.treeShadow);
    px(ctx, 7, 17, 10, 2, p.treeShadow);

    // Dark mid foliage clusters
    px(ctx, 3, 10, 18, 5, p.treeDark);
    px(ctx, 5, 6, 14, 10, p.treeDark);
    px(ctx, 7, 4, 10, 12, p.treeDark);

    // Main sunlit foliage puffs
    px(ctx, 4, 9, 7, 5, p.treeMid);
    px(ctx, 12, 9, 8, 5, p.treeMid);
    px(ctx, 6, 4, 12, 8, p.treeMid);
    px(ctx, 8, 3, 8, 6, p.treeMid);

    // Upper-left bright highlights
    px(ctx, 5, 8, 5, 3, p.treeHi);
    px(ctx, 7, 4, 8, 4, p.treeHi);
    px(ctx, 13, 8, 5, 3, p.treeHi);
    px(ctx, 9, 3, 5, 2, p.treeSpark);
    px(ctx, 6, 8, 2, 2, p.treeSpark);
    px(ctx, 14, 8, 2, 1, p.treeSpark);

    // Dappled leaf pixel details
    px(ctx, 9, 11, 2, 1, p.treeDark);
    px(ctx, 13, 12, 2, 1, p.treeDark);
    px(ctx, 7, 14, 2, 1, p.treeShadow);
    px(ctx, 14, 14, 2, 1, p.treeShadow);
    return c;
  }

  function createShippingBin() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    // Ground shadow
    px(ctx, 1, 13, 14, 2, 'rgba(20, 14, 6, 0.3)');
    // Dark outline
    px(ctx, 1, 2, 14, 13, '#361e0f');
    // Wooden body planks
    px(ctx, 2, 6, 12, 8, '#9e6231');
    px(ctx, 2, 6, 12, 1, '#774520');
    px(ctx, 5, 7, 1, 7, '#6b3d1b');
    px(ctx, 10, 7, 1, 7, '#6b3d1b');
    px(ctx, 3, 8, 2, 5, '#b67841');
    px(ctx, 7, 8, 2, 5, '#b67841');
    // Overhanging wooden lid
    px(ctx, 1, 2, 14, 4, '#361e0f');
    px(ctx, 2, 2, 12, 3, '#cf8f52');
    px(ctx, 2, 2, 12, 1, '#e6b174');
    // Iron corner brackets & brass clasp (Stardew signature!)
    px(ctx, 2, 6, 2, 2, '#525866');
    px(ctx, 12, 6, 2, 2, '#525866');
    px(ctx, 2, 12, 2, 2, '#525866');
    px(ctx, 12, 12, 2, 2, '#525866');
    px(ctx, 7, 5, 2, 3, '#f0c243');
    px(ctx, 7, 5, 2, 1, '#fff09c');
    return c;
  }

  function createWell() {
    const c = makeCanvas(16, 20);
    const ctx = c.getContext('2d');
    // Ground shadow
    px(ctx, 1, 17, 14, 3, 'rgba(20, 18, 14, 0.28)');
    // Stone base outline
    px(ctx, 2, 10, 12, 8, '#383a40');
    // Cobblestone well ring
    px(ctx, 3, 11, 10, 6, '#878d96');
    px(ctx, 3, 11, 4, 2, '#a9b0b8');
    px(ctx, 8, 11, 5, 2, '#9ba2ab');
    px(ctx, 3, 14, 5, 2, '#737982');
    px(ctx, 9, 14, 4, 2, '#8b919b');
    px(ctx, 7, 11, 1, 6, '#575c63');
    px(ctx, 3, 13, 10, 1, '#575c63');
    // Water surface inside well
    px(ctx, 4, 10, 8, 2, '#2b77a8');
    px(ctx, 5, 10, 4, 1, '#7cc7e8');
    // Wooden roof posts & rope
    px(ctx, 3, 4, 2, 7, '#452713');
    px(ctx, 4, 4, 1, 6, '#9c6234');
    px(ctx, 11, 4, 2, 7, '#452713');
    px(ctx, 11, 4, 1, 6, '#9c6234');
    px(ctx, 7, 5, 2, 5, '#d6ba8a'); // rope
    // Shingled wooden roof
    px(ctx, 1, 2, 14, 4, '#3d1f14');
    px(ctx, 3, 0, 10, 3, '#3d1f14');
    px(ctx, 2, 3, 12, 2, '#a44332');
    px(ctx, 4, 1, 8, 2, '#c75a42');
    px(ctx, 5, 1, 6, 1, '#df785b');
    return c;
  }

  function createShopStall() {
    const c = makeCanvas(32, 26);
    const ctx = c.getContext('2d');
    // Ground shadow
    px(ctx, 2, 23, 28, 3, 'rgba(24, 18, 10, 0.26)');
    // Counter base with wood paneling & outline
    px(ctx, 2, 13, 28, 11, '#3a2111');
    px(ctx, 3, 15, 26, 8, '#9b6132');
    for (let x = 6; x < 28; x += 5) px(ctx, x, 15, 1, 8, '#6e401e');
    // Top counter slab
    px(ctx, 2, 13, 28, 3, '#3a2111');
    px(ctx, 3, 13, 26, 2, '#d49a5d');
    px(ctx, 3, 13, 26, 1, '#ecc086');

    // Crates & goods on display (apples, greens, seed bags)
    px(ctx, 5, 10, 6, 4, '#5e361a');
    px(ctx, 6, 11, 4, 2, '#e24a3b'); px(ctx, 7, 10, 2, 1, '#ff7b6b');
    px(ctx, 13, 10, 6, 4, '#5e361a');
    px(ctx, 14, 11, 4, 2, '#59a944'); px(ctx, 15, 10, 2, 1, '#8bd468');
    px(ctx, 21, 10, 6, 4, '#5e361a');
    px(ctx, 22, 10, 4, 3, '#f2dfb8'); px(ctx, 23, 11, 2, 1, '#e8a838');

    // Timber canopy posts
    px(ctx, 3, 6, 3, 8, '#3a2111'); px(ctx, 4, 7, 1, 7, '#a86b3a');
    px(ctx, 26, 6, 3, 8, '#3a2111'); px(ctx, 27, 7, 1, 7, '#a86b3a');

    // Striped market awning with scalloped edge
    px(ctx, 0, 1, 32, 8, '#3b1d14');
    for (let x = 1; x < 31; x += 4) {
      const red = ((x - 1) / 4) % 2 === 0;
      px(ctx, x, 2, 4, 5, red ? '#c94132' : '#f7ead2');
      px(ctx, x, 2, 4, 1, red ? '#e35c4b' : '#fffaf0');
      px(ctx, x, 6, 4, 1, red ? '#992d22' : '#d8c4a0');
      px(ctx, x + 1, 7, 2, 1, red ? '#992d22' : '#d8c4a0');
    }
    return c;
  }

  function createHouse() {
    // Rich Stardew Valley Farmhouse (48x52)
    const c = makeCanvas(48, 52);
    const ctx = c.getContext('2d');

    // Ground shadow
    px(ctx, 3, 47, 42, 5, 'rgba(20, 24, 14, 0.28)');

    // Stone foundation
    px(ctx, 5, 42, 38, 7, '#353438');
    px(ctx, 6, 43, 36, 5, '#8c8a85');
    for (let x = 6; x < 41; x += 5) {
      px(ctx, x, 43, 4, 2, '#aba8a0');
      px(ctx, x + 2, 46, 4, 2, '#73716c');
    }

    // Timber-framed cream & wood-planked walls
    px(ctx, 5, 22, 38, 21, '#3b2212');
    px(ctx, 7, 23, 34, 19, '#e7c99b');
    // Horizontal clapboard siding lines
    for (let y = 26; y <= 40; y += 3) {
      px(ctx, 7, y, 34, 1, '#cfa976');
    }
    // Under-eave shadow
    px(ctx, 7, 23, 34, 3, '#b88f5d');
    // Corner wooden beams
    px(ctx, 6, 23, 3, 20, '#6e4120'); px(ctx, 7, 23, 1, 20, '#995f34');
    px(ctx, 39, 23, 3, 20, '#6e4120'); px(ctx, 40, 23, 1, 20, '#995f34');

    // Stone Chimney (right side)
    px(ctx, 33, 2, 8, 15, '#353438');
    px(ctx, 34, 3, 6, 13, '#88837e');
    px(ctx, 34, 3, 3, 3, '#a8a29b');
    px(ctx, 37, 7, 3, 3, '#6e6a66');
    px(ctx, 34, 10, 3, 3, '#a8a29b');
    px(ctx, 32, 1, 10, 3, '#353438');
    px(ctx, 33, 2, 8, 1, '#b8b2aa');

    // Warm rustic shingled roof (layered terracotta / redwood)
    px(ctx, 1, 14, 46, 11, '#3c1b12');
    px(ctx, 4, 9, 40, 7, '#3c1b12');
    px(ctx, 8, 5, 32, 6, '#3c1b12');
    px(ctx, 13, 2, 22, 4, '#3c1b12');

    // Roof shingles rows
    const roofRows = [
      [14, 3, 20, '#c85b3a', '#df7a52'],
      [9, 6, 30, '#b84c2f', '#d46844'],
      [6, 10, 36, '#a94127', '#c75938'],
      [3, 14, 42, '#993821', '#b84c2f'],
      [2, 18, 44, '#872f1c', '#a84228']
    ];
    roofRows.forEach(([x, y, w, main, hi]) => {
      px(ctx, x, y, w, 4, main);
      px(ctx, x, y, w, 1, hi);
      for (let sx = x + 3; sx < x + w - 2; sx += 5) {
        px(ctx, sx, y + 1, 1, 3, '#692214');
      }
    });
    // Roof ridge beam & eave trim
    px(ctx, 13, 2, 22, 1, '#eb966c');
    px(ctx, 2, 22, 44, 2, '#5a3218');
    px(ctx, 3, 22, 42, 1, '#9c6234');

    // Wooden front door with porch step
    px(ctx, 19, 30, 10, 15, '#3b2212');
    px(ctx, 20, 31, 8, 13, '#8b5328');
    px(ctx, 21, 32, 6, 11, '#a96b3a');
    px(ctx, 22, 33, 4, 4, '#7d4a23'); // upper panel
    px(ctx, 22, 39, 4, 4, '#7d4a23'); // lower panel
    px(ctx, 26, 38, 2, 2, '#f5c84b'); // brass doorknob
    // Porch wooden step
    px(ctx, 17, 45, 14, 4, '#3b2212');
    px(ctx, 18, 46, 12, 2, '#c88e55');
    px(ctx, 18, 46, 12, 1, '#e5b57c');

    // Cozy porch lantern next to door
    px(ctx, 16, 32, 2, 3, '#3b2212');
    px(ctx, 16, 33, 2, 2, '#ffcf5c');

    // Cottage windows with shutters & flower boxes
    const drawWin = (wx, wy) => {
      // Shutters
      px(ctx, wx - 2, wy, 2, 8, '#3d6634');
      px(ctx, wx + 8, wy, 2, 8, '#3d6634');
      // Frame
      px(ctx, wx, wy, 8, 8, '#3b2212');
      px(ctx, wx + 1, wy + 1, 6, 6, '#79c2e0');
      px(ctx, wx + 1, wy + 1, 3, 3, '#b8e8fa');
      px(ctx, wx + 2, wy + 2, 1, 1, '#ffffff');
      // Mullions
      px(ctx, wx + 3, wy + 1, 1, 6, '#5c341a');
      px(ctx, wx + 1, wy + 4, 6, 1, '#5c341a');
      // Flower box under sill
      px(ctx, wx - 1, wy + 8, 10, 3, '#4a2914');
      px(ctx, wx, wy + 9, 8, 1, '#9c6234');
      px(ctx, wx, wy + 7, 8, 2, '#438a36');
      px(ctx, wx + 1, wy + 7, 2, 1, '#f05a5a');
      px(ctx, wx + 5, wy + 7, 2, 1, '#ffde59');
    };
    drawWin(10, 29);
    drawWin(30, 29);
    return c;
  }

  function createBarn() {
    // Classic Stardew Valley Red Barn with gambrel roof & white X-doors (48x40)
    const c = makeCanvas(48, 40);
    const ctx = c.getContext('2d');

    // Ground shadow
    px(ctx, 2, 35, 44, 5, 'rgba(20, 20, 12, 0.28)');

    // Stone base
    px(ctx, 3, 33, 42, 4, '#363438');
    px(ctx, 4, 34, 40, 2, '#8b8780');

    // Red vertical board walls
    px(ctx, 3, 15, 42, 19, '#3d1514');
    px(ctx, 4, 16, 40, 17, '#b5342a');
    for (let x = 7; x < 42; x += 4) {
      px(ctx, x, 16, 1, 17, '#8f251e');
    }
    // Under-eave shadow
    px(ctx, 4, 16, 40, 2, '#7d1e18');

    // White barn corner trims
    px(ctx, 4, 16, 2, 17, '#f2e8d5');
    px(ctx, 42, 16, 2, 17, '#f2e8d5');

    // Double sliding barn door with white cross-bracing
    px(ctx, 15, 20, 18, 15, '#3d1514');
    px(ctx, 16, 21, 16, 13, '#f2e8d5');
    px(ctx, 18, 23, 12, 11, '#8c241d');
    px(ctx, 23, 23, 2, 11, '#f2e8d5');
    // White X-brace pixels
    for (let i = 0; i < 5; i++) {
      px(ctx, 18 + i, 23 + i * 2, 1, 2, '#f2e8d5');
      px(ctx, 29 - i, 23 + i * 2, 1, 2, '#f2e8d5');
    }

    // Gambrel roof (2-pitch dark cedar shingles)
    px(ctx, 1, 10, 46, 7, '#2f1a0f');
    px(ctx, 5, 4, 38, 7, '#2f1a0f');
    px(ctx, 13, 0, 22, 5, '#2f1a0f');

    px(ctx, 2, 11, 44, 5, '#6e4425');
    px(ctx, 6, 5, 36, 6, '#845430');
    px(ctx, 14, 1, 20, 4, '#9b673c');
    px(ctx, 14, 1, 20, 1, '#be8757');
    // Shingle lines
    for (let x = 5; x < 43; x += 5) {
      px(ctx, x, 12, 1, 3, '#4f2f18');
      px(ctx, x, 6, 1, 4, '#5e391e');
    }

    // Hayloft window in gable
    px(ctx, 20, 7, 8, 7, '#3d1514');
    px(ctx, 21, 8, 6, 5, '#f2e8d5');
    px(ctx, 22, 9, 4, 3, '#452816');
    px(ctx, 22, 11, 4, 1, '#e0b34c'); // peeking hay
    return c;
  }

  function createMine() {
    // Stardew Mountain Mine Entrance with timber frame, tracks & lantern (36x36)
    const c = makeCanvas(36, 36);
    const ctx = c.getContext('2d');

    // Ground shadow
    px(ctx, 2, 31, 32, 4, 'rgba(18, 18, 18, 0.28)');

    // Layered rocky cliff silhouette
    px(ctx, 2, 10, 32, 23, '#2d2b2e');
    px(ctx, 5, 5, 26, 28, '#2d2b2e');
    px(ctx, 9, 2, 18, 31, '#2d2b2e');

    // Cliff strata tones
    px(ctx, 3, 11, 30, 21, '#615d5a');
    px(ctx, 6, 6, 24, 16, '#7a7570');
    px(ctx, 10, 3, 16, 10, '#969089');
    px(ctx, 12, 4, 10, 4, '#b5afa6');
    // Mossy top tufts
    px(ctx, 10, 3, 5, 2, '#5a8f36');
    px(ctx, 20, 5, 5, 2, '#4a7a2c');
    // Rock crevices
    px(ctx, 6, 16, 3, 6, '#484543');
    px(ctx, 27, 14, 3, 8, '#484543');

    // Deep dark cavern opening
    px(ctx, 11, 15, 14, 18, '#141214');
    px(ctx, 13, 12, 10, 4, '#141214');

    // Heavy timber support beams
    px(ctx, 9, 13, 3, 20, '#3a2111'); px(ctx, 10, 14, 1, 19, '#91592f');
    px(ctx, 24, 13, 3, 20, '#3a2111'); px(ctx, 25, 14, 1, 19, '#91592f');
    px(ctx, 8, 11, 20, 4, '#3a2111'); px(ctx, 9, 12, 18, 2, '#a86a3a');
    px(ctx, 9, 12, 18, 1, '#c98b54');

    // Minecart rails emerging
    px(ctx, 14, 28, 1, 6, '#7d8590');
    px(ctx, 21, 28, 1, 6, '#7d8590');
    px(ctx, 13, 30, 10, 1, '#6e4222');
    px(ctx, 13, 32, 10, 1, '#6e4222');

    // Warm hanging lantern + glowing crystal deeper inside
    px(ctx, 17, 15, 2, 3, '#ffb732');
    px(ctx, 17, 16, 2, 1, '#fff3b0');
    px(ctx, 14, 23, 2, 2, '#4cc9f0');
    px(ctx, 21, 21, 1, 2, '#c084fc');
    return c;
  }

  // --- Crops (Stardew-style outlined, plump, juicy produce) ---
  function createCropSprite(cropId, stage) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    if (stage === 0) {
      // Sown seeds on tilled soil
      [[4, 6], [10, 5], [7, 10], [11, 11], [4, 11]].forEach(([x, y]) => {
        px(ctx, x, y + 1, 2, 1, '#5a391e');
        px(ctx, x, y, 2, 1, '#f3d79b');
      });
      return c;
    }
    if (stage === 1) {
      // Cute outlined sprout
      px(ctx, 6, 8, 4, 6, '#234a1f');
      px(ctx, 4, 6, 8, 4, '#234a1f');
      px(ctx, 7, 9, 2, 4, '#4b9b3a');
      px(ctx, 5, 7, 3, 2, '#78c952');
      px(ctx, 8, 7, 3, 2, '#62b344');
      px(ctx, 5, 7, 2, 1, '#a5e677');
      return c;
    }
    if (stage === 2) {
      // Bushy growing leafy plant
      px(ctx, 3, 6, 10, 8, '#1e421b');
      px(ctx, 2, 8, 12, 5, '#1e421b');
      px(ctx, 5, 4, 6, 9, '#1e421b');
      px(ctx, 3, 8, 10, 5, '#347d2f');
      px(ctx, 4, 6, 8, 5, '#52a840');
      px(ctx, 5, 5, 6, 3, '#78cb54');
      px(ctx, 6, 5, 2, 1, '#a7e87b');
      return c;
    }

    // Stage 3: Ready to harvest (distinctive outlined crops)
    if (cropId === 'turnip') {
      // Plump purple-top turnip
      px(ctx, 4, 1, 8, 5, '#1d441b');
      px(ctx, 5, 2, 6, 3, '#4da83e');
      px(ctx, 5, 2, 2, 2, '#83d663');
      px(ctx, 3, 5, 10, 9, '#442640');
      px(ctx, 4, 6, 8, 3, '#c87ae6');
      px(ctx, 5, 6, 3, 2, '#e4b3f7');
      px(ctx, 4, 9, 8, 4, '#f8f2e4');
      px(ctx, 5, 13, 6, 1, '#dfd2bc');
    } else if (cropId === 'potato') {
      px(ctx, 2, 2, 12, 7, '#1d441b');
      px(ctx, 3, 3, 10, 5, '#4c9e3d');
      px(ctx, 4, 3, 4, 2, '#7fd15e');
      px(ctx, 2, 8, 12, 6, '#4a2e16');
      px(ctx, 3, 9, 5, 4, '#c78c47'); px(ctx, 4, 9, 3, 2, '#e8b66e');
      px(ctx, 8, 9, 5, 4, '#b87d3b'); px(ctx, 9, 10, 3, 2, '#dca65d');
    } else if (cropId === 'strawberry') {
      px(ctx, 2, 3, 12, 10, '#1c421a');
      px(ctx, 3, 4, 10, 8, '#3f9639');
      px(ctx, 4, 4, 5, 3, '#69bd4e');
      // Bright berries with seeds
      [[4, 7], [9, 8], [7, 4]].forEach(([x, y]) => {
        px(ctx, x - 1, y, 4, 4, '#5e1418');
        px(ctx, x, y, 3, 3, '#e0353b');
        px(ctx, x, y, 1, 1, '#ff8588');
        px(ctx, x + 1, y + 2, 1, 1, '#ffe899');
      });
    } else if (cropId === 'tomato') {
      px(ctx, 2, 2, 12, 11, '#1d421a');
      px(ctx, 3, 3, 10, 9, '#3d8f36');
      [[3, 7], [9, 8], [6, 4]].forEach(([x, y]) => {
        px(ctx, x, y, 4, 4, '#5c1414');
        px(ctx, x + 1, y + 1, 2, 2, '#e03128');
        px(ctx, x + 1, y + 1, 1, 1, '#ff8f82');
      });
    } else if (cropId === 'corn') {
      px(ctx, 5, 1, 6, 14, '#1f451c');
      px(ctx, 2, 6, 12, 5, '#1f451c');
      px(ctx, 6, 2, 4, 12, '#4ba13c');
      px(ctx, 3, 7, 3, 3, '#63b84b');
      px(ctx, 10, 7, 3, 3, '#63b84b');
      px(ctx, 6, 3, 4, 8, '#e89d22');
      px(ctx, 7, 3, 2, 7, '#ffe052');
      px(ctx, 7, 4, 1, 5, '#fff5a8');
    } else if (cropId === 'melon') {
      // Iconic pink/pastel-green Stardew melon!
      px(ctx, 2, 8, 12, 6, '#1f451c');
      px(ctx, 3, 9, 10, 4, '#479438');
      px(ctx, 3, 3, 10, 10, '#364d16');
      px(ctx, 2, 5, 12, 7, '#364d16');
      px(ctx, 4, 4, 8, 8, '#7ec242');
      px(ctx, 3, 5, 10, 6, '#9cd957');
      px(ctx, 5, 5, 6, 6, '#c4ee7d');
      px(ctx, 6, 5, 1, 6, '#7ec242');
      px(ctx, 9, 5, 1, 6, '#7ec242');
      px(ctx, 5, 5, 2, 2, '#edffc4');
      px(ctx, 7, 2, 2, 2, '#4f7a22');
    } else if (cropId === 'pumpkin') {
      px(ctx, 6, 1, 4, 4, '#243d12');
      px(ctx, 7, 2, 2, 2, '#5e8c28');
      px(ctx, 2, 4, 12, 10, '#4f200b');
      px(ctx, 1, 6, 14, 7, '#4f200b');
      px(ctx, 3, 5, 10, 8, '#d95b16');
      px(ctx, 2, 6, 12, 6, '#e87220');
      px(ctx, 4, 6, 2, 6, '#f79538');
      px(ctx, 7, 5, 2, 8, '#ffb357');
      px(ctx, 10, 6, 2, 6, '#f79538');
      px(ctx, 6, 6, 1, 6, '#b84610');
      px(ctx, 9, 6, 1, 6, '#b84610');
    } else if (cropId === 'yam') {
      px(ctx, 2, 2, 12, 7, '#22471d');
      px(ctx, 3, 3, 10, 5, '#4b9b3c');
      px(ctx, 2, 7, 12, 7, '#38154a');
      px(ctx, 3, 8, 5, 5, '#8b35a8'); px(ctx, 4, 9, 2, 2, '#c070db');
      px(ctx, 8, 9, 5, 4, '#74288f'); px(ctx, 9, 10, 2, 2, '#b05ec9');
    } else if (cropId === 'winterherb') {
      px(ctx, 3, 5, 10, 9, '#193b52');
      px(ctx, 4, 6, 8, 7, '#2d8cc4');
      px(ctx, 5, 4, 6, 6, '#6dc8f2');
      px(ctx, 7, 2, 2, 5, '#d8f4ff');
      px(ctx, 5, 6, 2, 2, '#e8f9ff');
      px(ctx, 9, 6, 2, 2, '#e8f9ff');
    }
    return c;
  }

  // --- Wild Herbs ---
  function createHerb(type) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const out = type === 'blue_herb' ? '#172e5c' : type === 'red_herb' ? '#5c1428' : '#144732';
    const col = type === 'blue_herb' ? '#3674d9' : type === 'red_herb' ? '#d9385a' : '#28a86b';
    const hi  = type === 'blue_herb' ? '#7cb6ff' : type === 'red_herb' ? '#ff859d' : '#7ae6b0';

    px(ctx, 4, 12, 8, 2, 'rgba(20, 26, 14, 0.25)');
    px(ctx, 5, 9, 6, 5, '#1e421b');
    px(ctx, 6, 10, 4, 3, '#3c8c35');
    px(ctx, 3, 4, 10, 8, out);
    px(ctx, 2, 6, 12, 5, out);
    px(ctx, 4, 5, 8, 6, col);
    px(ctx, 3, 7, 10, 3, col);
    px(ctx, 5, 5, 3, 3, hi);
    px(ctx, 9, 6, 2, 2, hi);
    if (type === 'heart_herb') {
      px(ctx, 7, 3, 2, 2, '#fff08a');
    }
    return c;
  }

  // --- Animals (Plump & outlined Stardew barn creatures) ---
  function createChicken(frame = 0) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const bob = frame ? -1 : 0;
    px(ctx, 3, 13, 10, 2, 'rgba(20, 20, 12, 0.28)');
    // Feet
    px(ctx, 6, 12, 1, 2, '#d97706');
    px(ctx, 9, 12, 1, 2, '#d97706');
    // Outlined plump body
    px(ctx, 3, 5 + bob, 10, 8, '#3b2e26');
    px(ctx, 4, 4 + bob, 8, 9, '#3b2e26');
    px(ctx, 4, 5 + bob, 8, 7, '#fdf8ee');
    px(ctx, 5, 10 + bob, 6, 2, '#dfd5c3'); // belly shade
    px(ctx, 5, 7 + bob, 4, 3, '#efe6d5'); // wing
    // Red comb & wattle
    px(ctx, 7, 2 + bob, 3, 3, '#3b1515');
    px(ctx, 7, 3 + bob, 2, 2, '#d9382e');
    // Beak & eye
    px(ctx, 12, 7 + bob, 2, 2, '#f59e0b');
    px(ctx, 10, 6 + bob, 1, 2, '#241c18');
    return c;
  }

  function createCow(frame = 0) {
    const c = makeCanvas(22, 18);
    const ctx = c.getContext('2d');
    const bob = frame ? -1 : 0;
    px(ctx, 3, 15, 16, 2, 'rgba(20, 20, 12, 0.28)');
    // Hooves & legs
    [4, 8, 13, 16].forEach(lx => {
      px(ctx, lx, 12, 2, 4, '#2f2926');
      px(ctx, lx, 12, 2, 2, '#f7f1e3');
    });
    // Outlined plump body
    px(ctx, 2, 4 + bob, 16, 10, '#2f2926');
    px(ctx, 3, 5 + bob, 14, 8, '#faf4e8');
    px(ctx, 3, 11 + bob, 14, 2, '#dfd5c3');
    // Spots
    px(ctx, 5, 6 + bob, 4, 4, '#363230');
    px(ctx, 11, 8 + bob, 4, 3, '#363230');
    // Cute head & pink snout
    px(ctx, 13, 3 + bob, 8, 8, '#2f2926');
    px(ctx, 14, 4 + bob, 6, 6, '#faf4e8');
    px(ctx, 15, 8 + bob, 5, 3, '#f7a1b0');
    px(ctx, 16, 9 + bob, 1, 1, '#b85c6c');
    px(ctx, 18, 9 + bob, 1, 1, '#b85c6c');
    // Eyes & little horns
    px(ctx, 15, 6 + bob, 1, 1, '#241c18');
    px(ctx, 18, 6 + bob, 1, 1, '#241c18');
    px(ctx, 14, 2 + bob, 1, 2, '#d4a373');
    px(ctx, 18, 2 + bob, 1, 2, '#d4a373');
    return c;
  }

  function createDog(frame = 0) {
    const c = makeCanvas(18, 16);
    const ctx = c.getContext('2d');
    const wag = frame ? 1 : 0;
    px(ctx, 3, 13, 12, 2, 'rgba(20, 20, 12, 0.28)');
    // Wagging tail
    px(ctx, 1, 6 - wag, 3, 4, '#3d220e');
    px(ctx, 2, 7 - wag, 2, 2, '#d9842b');
    // Body & legs
    px(ctx, 3, 6, 10, 8, '#3d220e');
    px(ctx, 4, 7, 8, 5, '#e09138');
    px(ctx, 4, 11, 8, 1, '#bd6f24');
    px(ctx, 4, 12, 2, 2, '#a35c1b');
    px(ctx, 10, 12, 2, 2, '#a35c1b');
    // Head & floppy ear
    px(ctx, 9, 3, 8, 7, '#3d220e');
    px(ctx, 10, 4, 6, 5, '#f0a646');
    px(ctx, 10, 5, 2, 4, '#96511a');
    // Red collar
    px(ctx, 9, 9, 5, 1, '#d63333');
    // Eye & nose
    px(ctx, 13, 5, 1, 1, '#241c18');
    px(ctx, 16, 7, 1, 1, '#241c18');
    return c;
  }

  // --- Characters (Stardew Valley-proportioned 16x22 outlined characters) ---
  function createPerson(opts, dir = 'down', frame = 0) {
    const c = makeCanvas(16, 22);
    const ctx = c.getContext('2d');
    const step = frame === 1 ? 1 : 0;
    const outline = '#2c1c14';
    const skin = '#f7cba0';
    const skinShade = '#dfa878';

    // Soft oval ground shadow
    px(ctx, 3, 19, 10, 2, 'rgba(20, 18, 12, 0.3)');

    // Boots & legs
    if (dir === 'left' || dir === 'right') {
      px(ctx, 5 - step, 16, 4, 4, outline);
      px(ctx, 6 - step, 17, 2, 2, '#693c20');
      px(ctx, 7 + step, 16, 4, 4, outline);
      px(ctx, 8 + step, 17, 2, 2, '#542f18');
    } else {
      px(ctx, 4, 16 - step, 4, 4, outline);
      px(ctx, 5, 17 - step, 2, 2, '#693c20');
      px(ctx, 8, 16 - (1 - step), 4, 4, outline);
      px(ctx, 9, 17 - (1 - step), 2, 2, '#693c20');
    }

    // Torso outline + shirt + overalls/pants
    px(ctx, 3, 10, 10, 7, outline);
    px(ctx, 4, 11, 8, 5, opts.shirt);
    px(ctx, 5, 12, 6, 5, opts.pants);
    // Overalls straps for rustic charm
    if (opts.overalls) {
      px(ctx, 5, 11, 1, 2, opts.pants);
      px(ctx, 10, 11, 1, 2, opts.pants);
      px(ctx, 5, 13, 1, 1, '#f5cf5b');
      px(ctx, 10, 13, 1, 1, '#f5cf5b');
    }

    // Arms with walking swing
    px(ctx, 2, 11 + step, 2, 4, outline);
    px(ctx, 3, 12 + step, 1, 2, skin);
    px(ctx, 12, 11 + (1 - step), 2, 4, outline);
    px(ctx, 12, 12 + (1 - step), 1, 2, skin);

    // Head outline & face
    px(ctx, 3, 3, 10, 8, outline);
    px(ctx, 4, 4, 8, 6, skin);
    px(ctx, 4, 9, 8, 1, skinShade);

    if (dir === 'down') {
      // Expressive dark eyes + white gleam + warm blush
      px(ctx, 5, 6, 2, 2, '#241812');
      px(ctx, 9, 6, 2, 2, '#241812');
      px(ctx, 5, 6, 1, 1, '#ffffff');
      px(ctx, 9, 6, 1, 1, '#ffffff');
      px(ctx, 4, 8, 1, 1, '#eda0a0');
      px(ctx, 11, 8, 1, 1, '#eda0a0');
      // Bangs
      px(ctx, 4, 4, 8, 2, opts.hair);
      px(ctx, 4, 5, 1, 2, opts.hair);
      px(ctx, 11, 5, 1, 2, opts.hair);
    } else if (dir === 'up') {
      px(ctx, 4, 4, 8, 6, opts.hair);
      px(ctx, 5, 5, 6, 2, opts.hairHi || opts.hair);
    } else if (dir === 'left') {
      px(ctx, 5, 6, 2, 2, '#241812');
      px(ctx, 5, 6, 1, 1, '#ffffff');
      px(ctx, 8, 4, 4, 6, opts.hair);
      px(ctx, 4, 4, 5, 2, opts.hair);
    } else {
      px(ctx, 9, 6, 2, 2, '#241812');
      px(ctx, 10, 6, 1, 1, '#ffffff');
      px(ctx, 4, 4, 4, 6, opts.hair);
      px(ctx, 7, 4, 5, 2, opts.hair);
    }

    // Hat or full sculpted hair
    if (opts.hat) {
      px(ctx, 1, 3, 14, 3, outline);
      px(ctx, 3, 0, 10, 4, outline);
      px(ctx, 2, 4, 12, 1, opts.hat);
      px(ctx, 4, 1, 8, 3, opts.hat);
      px(ctx, 5, 1, 5, 1, opts.hatHi || '#fae08c');
      px(ctx, 4, 3, 8, 1, opts.ribbon || opts.shirt);
    } else {
      px(ctx, 2, 2, 12, 4, outline);
      px(ctx, 4, 1, 8, 2, outline);
      px(ctx, 3, 3, 10, 2, opts.hair);
      px(ctx, 4, 2, 8, 2, opts.hair);
      px(ctx, 5, 2, 5, 1, opts.hairHi || opts.hair);
    }
    return c;
  }

  const playerStyle = {
    shirt: '#c94632',
    pants: '#3b649c',
    overalls: true,
    hair: '#693d20',
    hairHi: '#8f5932',
    hat: '#dfb354',
    hatHi: '#f7d87c',
    ribbon: '#b8352a'
  };

  const lib = {
    palettes: SEASON_PALETTES,
    grassBySeason: [0, 1, 2, 3].map(s => [createGrass(s, 0), createGrass(s, 1), createGrass(s, 0), createGrass(s, 1), createGrass(s, 2)]),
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
    shippingBin: createShippingBin(),
    well: createWell(),
    shopStall: createShopStall(),
    house: createHouse(),
    barn: createBarn(),
    mine: createMine(),
    herbs: {
      blue_herb: createHerb('blue_herb'),
      red_herb: createHerb('red_herb'),
      heart_herb: createHerb('heart_herb')
    },
    animals: {
      chicken: [createChicken(0), createChicken(1)],
      cow: [createCow(0), createCow(1)],
      dog: [createDog(0), createDog(1)]
    },
    villagers: {
      goran:     createPerson({ shirt: '#d97724', pants: '#4b3b2c', hair: '#3b2416', hairHi: '#5e3c26', hat: '#596b38', hatHi: '#7c944e', ribbon: '#3b2416' }, 'down', 0),
      chen:      createPerson({ shirt: '#2d7a46', pants: '#6e4020', hair: '#262930', hairHi: '#4a4f5c', hat: '#9e2a2b', hatHi: '#c44545', ribbon: '#f5cc53' }, 'down', 0),
      mirabelle: createPerson({ shirt: '#c73e6c', pants: '#7d2647', hair: '#8c4a20', hairHi: '#b56c3a', hat: null }, 'down', 0),
      lily:      createPerson({ shirt: '#2b80ad', pants: '#233044', hair: '#d9a42e', hairHi: '#f5cc62', hat: '#f2ebdc', hatHi: '#ffffff', ribbon: '#2b80ad' }, 'down', 0)
    },
    crops: {},
    player: {
      down:  [createPerson(playerStyle, 'down', 0),  createPerson(playerStyle, 'down', 1)],
      up:    [createPerson(playerStyle, 'up', 0),    createPerson(playerStyle, 'up', 1)],
      left:  [createPerson(playerStyle, 'left', 0),  createPerson(playerStyle, 'left', 1)],
      right: [createPerson(playerStyle, 'right', 0), createPerson(playerStyle, 'right', 1)]
    }
  };

  ['turnip', 'potato', 'strawberry', 'tomato', 'corn', 'melon', 'pumpkin', 'yam', 'winterherb'].forEach(id => {
    lib.crops[id] = [0, 1, 2, 3].map(st => createCropSprite(id, st));
  });

  lib.cropIconUrl = function (cropId) {
    return lib.crops[cropId] ? lib.crops[cropId][3].toDataURL() : '';
  };

  return lib;
})();
