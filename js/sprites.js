// Procedural 16x16 pixel-art sprite generator
window.Sprites = (function () {
  const S = 16;

  function makeCanvas(w = S, h = S) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function drawPixels(ctx, grid, palette, ox = 0, oy = 0) {
    for (let y = 0; y < grid.length; y++) {
      const row = grid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // --- Ground Tiles ---
  function createGrass(variant = 0) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6db852';
    ctx.fillRect(0, 0, S, S);
    // Subtle pixel texture
    ctx.fillStyle = '#63ac49';
    const spots = variant === 0
      ? [[2, 3], [11, 5], [6, 12], [13, 13]]
      : variant === 1
        ? [[4, 2], [9, 8], [2, 13], [12, 11]]
        : [[3, 6], [10, 3], [7, 11], [14, 8]];
    spots.forEach(([x, y]) => {
      ctx.fillRect(x, y, 2, 1);
      ctx.fillRect(x, y + 1, 1, 1);
    });
    ctx.fillStyle = '#7ec860';
    ctx.fillRect((variant * 5 + 3) % 14, (variant * 7 + 4) % 14, 1, 2);
    ctx.fillRect((variant * 3 + 10) % 14, (variant * 4 + 9) % 14, 1, 1);

    // Occasional tiny flower on variant 2
    if (variant === 2) {
      ctx.fillStyle = '#fff59d';
      ctx.fillRect(5, 6, 1, 1);
      ctx.fillRect(7, 6, 1, 1);
      ctx.fillRect(6, 5, 1, 1);
      ctx.fillRect(6, 7, 1, 1);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(6, 6, 1, 1);
    }
    return c;
  }

  function createPath() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d9b882';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#c8a36c';
    [[2, 2], [9, 4], [5, 10], [12, 12], [1, 13]].forEach(([x, y]) => ctx.fillRect(x, y, 2, 1));
    ctx.fillStyle = '#e7cb98';
    [[6, 3], [13, 6], [3, 8], [10, 14]].forEach(([x, y]) => ctx.fillRect(x, y, 1, 1));
    return c;
  }

  function createSoil(watered = false) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6db852';
    ctx.fillRect(0, 0, S, S);
    // Rounded soil patch inside tile
    const base = watered ? '#664026' : '#a87444';
    const furrow = watered ? '#4e2f1a' : '#8c5c32';
    const hi = watered ? '#7c5134' : '#be8a58';

    ctx.fillStyle = base;
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = furrow;
    for (let y = 3; y <= 12; y += 3) {
      ctx.fillRect(2, y, 12, 1);
    }
    ctx.fillStyle = hi;
    for (let y = 2; y <= 11; y += 3) {
      ctx.fillRect(2, y, 11, 1);
    }
    return c;
  }

  function createWater(frame = 0) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3b9be0';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#64b8f2';
    const shift = frame ? 2 : 0;
    ctx.fillRect((2 + shift) % 14, 4, 4, 1);
    ctx.fillRect((9 - shift + 14) % 14, 10, 4, 1);
    ctx.fillStyle = '#b3e3ff';
    ctx.fillRect((3 + shift) % 14, 4, 2, 1);
    ctx.fillRect((10 - shift + 14) % 14, 10, 2, 1);
    return c;
  }

  function createFence() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.drawImage(createGrass(0), 0, 0);
    // Wooden fence posts and rail
    ctx.fillStyle = '#6e4526';
    ctx.fillRect(0, 6, 16, 2);
    ctx.fillRect(0, 11, 16, 2);
    ctx.fillStyle = '#9c663b';
    ctx.fillRect(0, 5, 16, 1);
    ctx.fillRect(0, 10, 16, 1);
    // Posts
    ctx.fillStyle = '#7c4e2b';
    ctx.fillRect(2, 2, 3, 12);
    ctx.fillRect(11, 2, 3, 12);
    ctx.fillStyle = '#b47b49';
    ctx.fillRect(2, 2, 2, 11);
    ctx.fillRect(11, 2, 2, 11);
    return c;
  }

  function createTree() {
    const c = makeCanvas(16, 24);
    const ctx = c.getContext('2d');
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(3, 20, 10, 3);
    // Trunk
    ctx.fillStyle = '#6d4425';
    ctx.fillRect(6, 13, 4, 9);
    ctx.fillStyle = '#8b5a34';
    ctx.fillRect(7, 13, 2, 8);
    // Foliage
    ctx.fillStyle = '#2d6e32';
    ctx.fillRect(2, 6, 12, 9);
    ctx.fillRect(1, 8, 14, 6);
    ctx.fillStyle = '#3f8f41';
    ctx.fillRect(2, 3, 12, 9);
    ctx.fillRect(4, 1, 8, 12);
    ctx.fillStyle = '#5bb352';
    ctx.fillRect(4, 2, 7, 5);
    ctx.fillRect(3, 5, 4, 3);
    return c;
  }

  function createShippingBin() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5b361a';
    ctx.fillRect(1, 3, 14, 12);
    ctx.fillStyle = '#9e6233';
    ctx.fillRect(2, 4, 12, 10);
    // Lid
    ctx.fillStyle = '#c4834b';
    ctx.fillRect(1, 2, 14, 4);
    ctx.fillStyle = '#7a4923';
    ctx.fillRect(1, 6, 14, 1);
    // Gold clasp & plank lines
    ctx.fillStyle = '#7a4923';
    ctx.fillRect(5, 7, 1, 7);
    ctx.fillRect(10, 7, 1, 7);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(7, 5, 2, 3);
    return c;
  }

  function createWell() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    // Stone base
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(2, 7, 12, 8);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(3, 8, 10, 6);
    // Water inside
    ctx.fillStyle = '#2b88d8';
    ctx.fillRect(4, 7, 8, 3);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(5, 8, 4, 1);
    // Wooden roof poles
    ctx.fillStyle = '#784826';
    ctx.fillRect(3, 2, 2, 6);
    ctx.fillRect(11, 2, 2, 6);
    // Roof
    ctx.fillStyle = '#b84a39';
    ctx.fillRect(1, 0, 14, 3);
    ctx.fillStyle = '#d96652';
    ctx.fillRect(2, 0, 12, 1);
    return c;
  }

  function createShopStall() {
    const c = makeCanvas(32, 24);
    const ctx = c.getContext('2d');
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(2, 21, 28, 3);
    // Counter
    ctx.fillStyle = '#6e4222';
    ctx.fillRect(2, 13, 28, 9);
    ctx.fillStyle = '#a96d3c';
    ctx.fillRect(3, 14, 26, 7);
    ctx.fillStyle = '#d49a64';
    ctx.fillRect(2, 12, 28, 2);
    // Seed bags on counter
    ctx.fillStyle = '#f5e6c8';
    ctx.fillRect(6, 10, 4, 3);
    ctx.fillRect(14, 10, 4, 3);
    ctx.fillRect(22, 10, 4, 3);
    ctx.fillStyle = '#e53935';
    ctx.fillRect(7, 11, 2, 1);
    ctx.fillStyle = '#43a047';
    ctx.fillRect(15, 11, 2, 1);
    ctx.fillStyle = '#fbc02d';
    ctx.fillRect(23, 11, 2, 1);
    // Poles
    ctx.fillStyle = '#784826';
    ctx.fillRect(3, 5, 2, 8);
    ctx.fillRect(27, 5, 2, 8);
    // Striped Awning
    for (let x = 1; x < 31; x += 4) {
      ctx.fillStyle = ((x - 1) / 4) % 2 === 0 ? '#d9483b' : '#fff8e7';
      ctx.fillRect(x, 1, 4, 6);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(1, 6, 30, 1);
    return c;
  }

  function createHouse() {
    const c = makeCanvas(48, 48);
    const ctx = c.getContext('2d');
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(4, 44, 40, 4);
    // Walls
    ctx.fillStyle = '#e8d5b5';
    ctx.fillRect(6, 22, 36, 23);
    ctx.fillStyle = '#d4bc94';
    ctx.fillRect(6, 22, 36, 3);
    // Wood beams
    ctx.fillStyle = '#7c4c27';
    ctx.fillRect(6, 22, 3, 23);
    ctx.fillRect(39, 22, 3, 23);
    ctx.fillRect(6, 43, 36, 2);
    // Roof (red cozy cottage)
    ctx.fillStyle = '#a8362a';
    ctx.fillRect(2, 12, 44, 12);
    ctx.fillRect(6, 6, 36, 7);
    ctx.fillRect(12, 2, 24, 5);
    ctx.fillStyle = '#cf4a3c';
    ctx.fillRect(4, 12, 40, 9);
    ctx.fillRect(8, 7, 32, 5);
    ctx.fillRect(14, 3, 20, 4);
    // Chimney
    ctx.fillStyle = '#7d5a4f';
    ctx.fillRect(33, 2, 6, 10);
    ctx.fillStyle = '#5c3f36';
    ctx.fillRect(32, 1, 8, 2);
    // Door
    ctx.fillStyle = '#6b3e1f';
    ctx.fillRect(19, 30, 10, 15);
    ctx.fillStyle = '#995f34';
    ctx.fillRect(20, 31, 8, 13);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(26, 37, 2, 2);
    // Windows
    const drawWin = (wx, wy) => {
      ctx.fillStyle = '#6b3e1f';
      ctx.fillRect(wx, wy, 8, 8);
      ctx.fillStyle = '#9be2ff';
      ctx.fillRect(wx + 1, wy + 1, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wx + 2, wy + 2, 2, 2);
      ctx.fillStyle = '#6b3e1f';
      ctx.fillRect(wx + 3, wy + 1, 1, 6);
      ctx.fillRect(wx + 1, wy + 4, 6, 1);
    };
    drawWin(10, 29);
    drawWin(30, 29);
    return c;
  }

  // --- Crops (4 stages: 0=seeds, 1=sprout, 2=growing, 3=ripe) ---
  function createCropSprite(cropId, stage) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');

    if (stage === 0) {
      // Planted seeds
      ctx.fillStyle = '#f2dca6';
      [[4, 6], [10, 5], [7, 10], [11, 11], [4, 11]].forEach(([x, y]) => {
        ctx.fillRect(x, y, 2, 1);
      });
      return c;
    }
    if (stage === 1) {
      // Cute green sprout
      ctx.fillStyle = '#47a447';
      ctx.fillRect(7, 9, 2, 4);
      ctx.fillStyle = '#73d65d';
      ctx.fillRect(5, 7, 3, 2);
      ctx.fillRect(8, 7, 3, 2);
      return c;
    }
    if (stage === 2) {
      // Medium leafy plant
      ctx.fillStyle = '#2f8537';
      ctx.fillRect(4, 7, 8, 6);
      ctx.fillStyle = '#53b84c';
      ctx.fillRect(3, 5, 4, 4);
      ctx.fillRect(9, 5, 4, 4);
      ctx.fillRect(6, 4, 4, 5);
      return c;
    }

    // Stage 3: Ripe harvestable crops!
    if (cropId === 'turnip') {
      // Green leafy top
      ctx.fillStyle = '#2e8b3c';
      ctx.fillRect(5, 2, 6, 4);
      ctx.fillStyle = '#58c958';
      ctx.fillRect(4, 1, 3, 3);
      ctx.fillRect(9, 1, 3, 3);
      // Plump white & purple turnip body
      ctx.fillStyle = '#d48cff';
      ctx.fillRect(4, 6, 8, 3);
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(4, 8, 8, 5);
      ctx.fillRect(5, 13, 6, 1);
      ctx.fillStyle = '#e6dec8';
      ctx.fillRect(10, 9, 2, 4);
    } else if (cropId === 'potato') {
      // Bushy leaves
      ctx.fillStyle = '#2d7a36';
      ctx.fillRect(3, 3, 10, 6);
      ctx.fillStyle = '#52b84e';
      ctx.fillRect(4, 2, 8, 4);
      // Golden brown potatoes peeking out
      ctx.fillStyle = '#c98e46';
      ctx.fillRect(3, 9, 5, 4);
      ctx.fillRect(8, 10, 5, 4);
      ctx.fillStyle = '#e8b36b';
      ctx.fillRect(4, 10, 3, 2);
      ctx.fillRect(9, 11, 3, 2);
    } else if (cropId === 'strawberry') {
      // Lush bush
      ctx.fillStyle = '#257031';
      ctx.fillRect(2, 4, 12, 9);
      ctx.fillStyle = '#48ad49';
      ctx.fillRect(3, 3, 10, 7);
      // Bright red strawberries
      ctx.fillStyle = '#e53935';
      ctx.fillRect(4, 7, 3, 4);
      ctx.fillRect(9, 8, 3, 4);
      ctx.fillRect(7, 4, 3, 3);
      ctx.fillStyle = '#ffeb99';
      ctx.fillRect(5, 8, 1, 1);
      ctx.fillRect(10, 9, 1, 1);
    } else if (cropId === 'corn') {
      // Tall corn stalk & golden cob
      ctx.fillStyle = '#338a36';
      ctx.fillRect(6, 2, 4, 13);
      ctx.fillRect(3, 6, 3, 4);
      ctx.fillRect(10, 7, 3, 4);
      ctx.fillStyle = '#62c456';
      ctx.fillRect(4, 5, 2, 3);
      ctx.fillRect(10, 6, 2, 3);
      // Golden corn cob
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(6, 3, 4, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(7, 3, 2, 7);
    } else if (cropId === 'tomato') {
      // Lush tomato vine
      ctx.fillStyle = '#267330';
      ctx.fillRect(3, 3, 10, 10);
      ctx.fillStyle = '#4cb34c';
      ctx.fillRect(4, 2, 8, 7);
      // Plump glossy red tomatoes
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(3, 7, 4, 4);
      ctx.fillRect(9, 8, 4, 4);
      ctx.fillRect(6, 4, 4, 4);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(4, 8, 1, 1);
      ctx.fillRect(10, 9, 1, 1);
      ctx.fillRect(7, 5, 1, 1);
    } else if (cropId === 'melon') {
      // Spreading vine leaves
      ctx.fillStyle = '#2d7a36';
      ctx.fillRect(2, 9, 12, 5);
      ctx.fillStyle = '#52b84e';
      ctx.fillRect(1, 10, 4, 3);
      ctx.fillRect(11, 10, 4, 3);
      // Premium netted green melon
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(4, 4, 8, 9);
      ctx.fillRect(3, 5, 10, 7);
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(5, 5, 6, 7);
      // Netting highlight & T-stem
      ctx.fillStyle = '#ecfccb';
      ctx.fillRect(6, 6, 1, 5);
      ctx.fillRect(9, 6, 1, 5);
      ctx.fillRect(5, 8, 6, 1);
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(7, 2, 2, 3);
      ctx.fillRect(5, 2, 6, 1);
    }
    return c;
  }

  // --- Farmer Character (4 dirs x 2 walk frames) ---
  function createPlayer(dir, frame) {
    const c = makeCanvas(16, 20);
    const ctx = c.getContext('2d');
    const step = frame === 1 ? 1 : 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(4, 17, 8, 2);

    // Legs / Boots
    ctx.fillStyle = '#5c381e';
    if (dir === 'left' || dir === 'right') {
      ctx.fillRect(6 - step, 15, 3, 3);
      ctx.fillRect(8 + step, 15, 3, 3);
    } else {
      ctx.fillRect(5, 15 - step, 3, 3);
      ctx.fillRect(8, 15 - (1 - step), 3, 3);
    }

    // Blue overalls & red shirt
    ctx.fillStyle = '#d9483b';
    ctx.fillRect(4, 10, 8, 4);
    ctx.fillStyle = '#3668b8';
    ctx.fillRect(5, 11, 6, 5);
    ctx.fillStyle = '#4e84d9';
    ctx.fillRect(6, 11, 4, 4);

    // Arms
    ctx.fillStyle = '#f7cfa5';
    ctx.fillRect(3, 11 + step, 1, 3);
    ctx.fillRect(12, 11 + (1 - step), 1, 3);

    // Head
    ctx.fillStyle = '#f7cfa5';
    ctx.fillRect(4, 4, 8, 6);

    // Face / Hair based on direction
    if (dir === 'down') {
      ctx.fillStyle = '#2d1e17';
      ctx.fillRect(5, 7, 2, 2);
      ctx.fillRect(9, 7, 2, 2);
      ctx.fillStyle = '#f29cb0';
      ctx.fillRect(4, 8, 1, 1);
      ctx.fillRect(11, 8, 1, 1);
    } else if (dir === 'up') {
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(4, 5, 8, 5);
    } else if (dir === 'left') {
      ctx.fillStyle = '#2d1e17';
      ctx.fillRect(5, 7, 2, 2);
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(9, 5, 3, 5);
    } else if (dir === 'right') {
      ctx.fillStyle = '#2d1e17';
      ctx.fillRect(9, 7, 2, 2);
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(4, 5, 3, 5);
    }

    // Straw Hat (iconic Harvest Moon vibe!)
    ctx.fillStyle = '#e6b84c';
    ctx.fillRect(2, 3, 12, 2);
    ctx.fillRect(4, 1, 8, 3);
    ctx.fillStyle = '#fae08c';
    ctx.fillRect(5, 1, 6, 2);
    // Red hat ribbon
    ctx.fillStyle = '#d9483b';
    ctx.fillRect(4, 3, 8, 1);

    return c;
  }

  // Build sprite library
  const lib = {
    grass: [createGrass(0), createGrass(1), createGrass(2)],
    path: createPath(),
    soilDry: createSoil(false),
    soilWet: createSoil(true),
    water: [createWater(0), createWater(1)],
    fence: createFence(),
    tree: createTree(),
    shippingBin: createShippingBin(),
    well: createWell(),
    shopStall: createShopStall(),
    house: createHouse(),
    crops: {},
    player: {
      down: [createPlayer('down', 0), createPlayer('down', 1)],
      up: [createPlayer('up', 0), createPlayer('up', 1)],
      left: [createPlayer('left', 0), createPlayer('left', 1)],
      right: [createPlayer('right', 0), createPlayer('right', 1)]
    }
  };

  ['turnip', 'potato', 'strawberry', 'corn', 'tomato', 'melon'].forEach(id => {
    lib.crops[id] = [0, 1, 2, 3].map(st => createCropSprite(id, st));
  });

  // Helper to get data URL for crisp UI icons
  lib.cropIconUrl = function (cropId) {
    return lib.crops[cropId][3].toDataURL();
  };

  return lib;
})();
