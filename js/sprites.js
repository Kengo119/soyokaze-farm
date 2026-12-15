// Procedural 16x16 pixel-art sprite generator for Soyokaze Island
window.Sprites = (function () {
  const S = 16;

  function makeCanvas(w = S, h = S) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Seasonal palettes: 0=Spring, 1=Summer, 2=Autumn, 3=Winter
  const SEASON_PALETTES = [
    { base: '#6db852', dark: '#61aa47', hi: '#82cc65', flower: '#fff59d', treeDark: '#2d6e32', treeMid: '#3f8f41', treeHi: '#5bb352' },
    { base: '#58b347', dark: '#4ca13d', hi: '#71c95b', flower: '#ffab91', treeDark: '#1f6329', treeMid: '#2e8238', treeHi: '#4aad4e' },
    { base: '#b89f48', dark: '#a68d3b', hi: '#ccb45a', flower: '#ff8a65', treeDark: '#8c3b1f', treeMid: '#c45b29', treeHi: '#e88b3a' },
    { base: '#dcecf5', dark: '#c5dceb', hi: '#f2f9ff', flower: '#93c5fd', treeDark: '#4e6b7a', treeMid: '#7fa1b5', treeHi: '#e2f1fa' }
  ];

  function createGrass(season = 0, variant = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = p.base;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = p.dark;
    const spots = variant === 0
      ? [[2, 3], [11, 5], [6, 12], [13, 13]]
      : variant === 1
        ? [[4, 2], [9, 8], [2, 13], [12, 11]]
        : [[3, 6], [10, 3], [7, 11], [14, 8]];
    spots.forEach(([x, y]) => {
      ctx.fillRect(x, y, 2, 1);
      ctx.fillRect(x, y + 1, 1, 1);
    });
    ctx.fillStyle = p.hi;
    ctx.fillRect((variant * 5 + 3) % 14, (variant * 7 + 4) % 14, 1, 2);
    ctx.fillRect((variant * 3 + 10) % 14, (variant * 4 + 9) % 14, 1, 1);
    if (variant === 2) {
      ctx.fillStyle = p.flower;
      ctx.fillRect(5, 6, 1, 1); ctx.fillRect(7, 6, 1, 1);
      ctx.fillRect(6, 5, 1, 1); ctx.fillRect(6, 7, 1, 1);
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

  function createPlazaTile() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e6dcc8';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#c7bba3';
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(7, 0, 1, 8);
    ctx.fillRect(15, 8, 1, 8);
    ctx.fillStyle = '#f5efe2';
    ctx.fillRect(1, 1, 5, 5);
    ctx.fillRect(9, 9, 5, 5);
    return c;
  }

  function createSoil(watered = false) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const base = watered ? '#664026' : '#a87444';
    const furrow = watered ? '#4e2f1a' : '#8c5c32';
    const hi = watered ? '#7c5134' : '#be8a58';
    ctx.fillStyle = base;
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = furrow;
    for (let y = 3; y <= 12; y += 3) ctx.fillRect(2, y, 12, 1);
    ctx.fillStyle = hi;
    for (let y = 2; y <= 11; y += 3) ctx.fillRect(2, y, 11, 1);
    return c;
  }

  function createWater(frame = 0) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3694db';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#60b6f2';
    const shift = frame ? 2 : 0;
    ctx.fillRect((2 + shift) % 14, 4, 4, 1);
    ctx.fillRect((9 - shift + 14) % 14, 10, 4, 1);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect((3 + shift) % 14, 4, 2, 1);
    ctx.fillRect((10 - shift + 14) % 14, 10, 2, 1);
    return c;
  }

  function createBridge(built = true) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.drawImage(createWater(0), 0, 0);
    if (!built) {
      // Broken wooden stubs
      ctx.fillStyle = '#6e4526';
      ctx.fillRect(0, 3, 3, 10);
      ctx.fillRect(13, 3, 3, 10);
      return c;
    }
    ctx.fillStyle = '#6e4526';
    ctx.fillRect(0, 2, 16, 12);
    ctx.fillStyle = '#b47b49';
    for (let x = 1; x < 16; x += 4) ctx.fillRect(x, 3, 3, 10);
    ctx.fillStyle = '#7c4e2b';
    ctx.fillRect(0, 2, 16, 2);
    ctx.fillRect(0, 12, 16, 2);
    return c;
  }

  function createPier() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.drawImage(createWater(0), 0, 0);
    ctx.fillStyle = '#6e4526';
    ctx.fillRect(0, 3, 15, 10);
    ctx.fillStyle = '#c48d5a';
    for (let x = 1; x < 14; x += 3) ctx.fillRect(x, 4, 2, 8);
    ctx.fillStyle = '#5c361a';
    ctx.fillRect(12, 2, 2, 3);
    ctx.fillRect(12, 11, 2, 3);
    return c;
  }

  function createFence() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6e4526';
    ctx.fillRect(0, 6, 16, 2);
    ctx.fillRect(0, 11, 16, 2);
    ctx.fillStyle = '#9c663b';
    ctx.fillRect(0, 5, 16, 1);
    ctx.fillRect(0, 10, 16, 1);
    ctx.fillStyle = '#7c4e2b';
    ctx.fillRect(2, 2, 3, 12);
    ctx.fillRect(11, 2, 3, 12);
    ctx.fillStyle = '#b47b49';
    ctx.fillRect(2, 2, 2, 11);
    ctx.fillRect(11, 2, 2, 11);
    return c;
  }

  function createRock() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(3, 12, 10, 3);
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(3, 5, 10, 8);
    ctx.fillRect(4, 4, 8, 9);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(4, 5, 7, 5);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(5, 5, 3, 2);
    return c;
  }

  function createTree(season = 0) {
    const p = SEASON_PALETTES[season] || SEASON_PALETTES[0];
    const c = makeCanvas(16, 24);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(3, 20, 10, 3);
    ctx.fillStyle = '#6d4425';
    ctx.fillRect(6, 13, 4, 9);
    ctx.fillStyle = '#8b5a34';
    ctx.fillRect(7, 13, 2, 8);
    ctx.fillStyle = p.treeDark;
    ctx.fillRect(2, 6, 12, 9);
    ctx.fillRect(1, 8, 14, 6);
    ctx.fillStyle = p.treeMid;
    ctx.fillRect(2, 3, 12, 9);
    ctx.fillRect(4, 1, 8, 12);
    ctx.fillStyle = p.treeHi;
    ctx.fillRect(4, 2, 7, 5);
    ctx.fillRect(3, 5, 4, 3);
    return c;
  }

  function createShippingBin() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5b361a'; ctx.fillRect(1, 3, 14, 12);
    ctx.fillStyle = '#9e6233'; ctx.fillRect(2, 4, 12, 10);
    ctx.fillStyle = '#c4834b'; ctx.fillRect(1, 2, 14, 4);
    ctx.fillStyle = '#7a4923'; ctx.fillRect(1, 6, 14, 1);
    ctx.fillRect(5, 7, 1, 7); ctx.fillRect(10, 7, 1, 7);
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(7, 5, 2, 3);
    return c;
  }

  function createWell() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6b7280'; ctx.fillRect(2, 7, 12, 8);
    ctx.fillStyle = '#9ca3af'; ctx.fillRect(3, 8, 10, 6);
    ctx.fillStyle = '#2b88d8'; ctx.fillRect(4, 7, 8, 3);
    ctx.fillStyle = '#7dd3fc'; ctx.fillRect(5, 8, 4, 1);
    ctx.fillStyle = '#784826'; ctx.fillRect(3, 2, 2, 6); ctx.fillRect(11, 2, 2, 6);
    ctx.fillStyle = '#b84a39'; ctx.fillRect(1, 0, 14, 3);
    ctx.fillStyle = '#d96652'; ctx.fillRect(2, 0, 12, 1);
    return c;
  }

  function createShopStall() {
    const c = makeCanvas(32, 24);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(2, 21, 28, 3);
    ctx.fillStyle = '#6e4222'; ctx.fillRect(2, 13, 28, 9);
    ctx.fillStyle = '#a96d3c'; ctx.fillRect(3, 14, 26, 7);
    ctx.fillStyle = '#d49a64'; ctx.fillRect(2, 12, 28, 2);
    ctx.fillStyle = '#f5e6c8'; ctx.fillRect(6, 10, 4, 3); ctx.fillRect(14, 10, 4, 3); ctx.fillRect(22, 10, 4, 3);
    ctx.fillStyle = '#e53935'; ctx.fillRect(7, 11, 2, 1);
    ctx.fillStyle = '#43a047'; ctx.fillRect(15, 11, 2, 1);
    ctx.fillStyle = '#fbc02d'; ctx.fillRect(23, 11, 2, 1);
    ctx.fillStyle = '#784826'; ctx.fillRect(3, 5, 2, 8); ctx.fillRect(27, 5, 2, 8);
    for (let x = 1; x < 31; x += 4) {
      ctx.fillStyle = ((x - 1) / 4) % 2 === 0 ? '#d9483b' : '#fff8e7';
      ctx.fillRect(x, 1, 4, 6);
    }
    return c;
  }

  function createHouse() {
    const c = makeCanvas(48, 48);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(4, 44, 40, 4);
    ctx.fillStyle = '#e8d5b5'; ctx.fillRect(6, 22, 36, 23);
    ctx.fillStyle = '#d4bc94'; ctx.fillRect(6, 22, 36, 3);
    ctx.fillStyle = '#7c4c27'; ctx.fillRect(6, 22, 3, 23); ctx.fillRect(39, 22, 3, 23); ctx.fillRect(6, 43, 36, 2);
    ctx.fillStyle = '#a8362a'; ctx.fillRect(2, 12, 44, 12); ctx.fillRect(6, 6, 36, 7); ctx.fillRect(12, 2, 24, 5);
    ctx.fillStyle = '#cf4a3c'; ctx.fillRect(4, 12, 40, 9); ctx.fillRect(8, 7, 32, 5); ctx.fillRect(14, 3, 20, 4);
    ctx.fillStyle = '#7d5a4f'; ctx.fillRect(33, 2, 6, 10);
    ctx.fillStyle = '#5c3f36'; ctx.fillRect(32, 1, 8, 2);
    ctx.fillStyle = '#6b3e1f'; ctx.fillRect(19, 30, 10, 15);
    ctx.fillStyle = '#995f34'; ctx.fillRect(20, 31, 8, 13);
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(26, 37, 2, 2);
    const drawWin = (wx, wy) => {
      ctx.fillStyle = '#6b3e1f'; ctx.fillRect(wx, wy, 8, 8);
      ctx.fillStyle = '#9be2ff'; ctx.fillRect(wx + 1, wy + 1, 6, 6);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(wx + 2, wy + 2, 2, 2);
      ctx.fillStyle = '#6b3e1f'; ctx.fillRect(wx + 3, wy + 1, 1, 6); ctx.fillRect(wx + 1, wy + 4, 6, 1);
    };
    drawWin(10, 29); drawWin(30, 29);
    return c;
  }

  function createBarn() {
    const c = makeCanvas(48, 36);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(3, 32, 42, 4);
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(4, 14, 40, 20);
    ctx.fillStyle = '#991b1b'; ctx.fillRect(4, 14, 40, 2);
    // White barn trim
    ctx.fillStyle = '#fff8e7';
    ctx.fillRect(4, 14, 2, 20); ctx.fillRect(42, 14, 2, 20);
    ctx.fillRect(16, 20, 16, 14);
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(18, 22, 12, 12);
    ctx.fillStyle = '#fff8e7';
    ctx.fillRect(23, 22, 2, 12); ctx.fillRect(18, 27, 12, 2);
    // Barn gambrel roof
    ctx.fillStyle = '#5c381c';
    ctx.fillRect(2, 8, 44, 7); ctx.fillRect(6, 3, 36, 6); ctx.fillRect(14, 0, 20, 4);
    ctx.fillStyle = '#8a562d';
    ctx.fillRect(4, 8, 40, 5); ctx.fillRect(8, 4, 32, 4);
    return c;
  }

  function createMine() {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d');
    // Rocky hill
    ctx.fillStyle = '#57534e';
    ctx.fillRect(2, 8, 28, 22);
    ctx.fillRect(5, 3, 22, 27);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(4, 8, 24, 12);
    ctx.fillRect(7, 4, 18, 8);
    // Dark cave opening
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(9, 14, 14, 16);
    ctx.fillRect(11, 11, 10, 4);
    // Wooden mine frame
    ctx.fillStyle = '#854d0e';
    ctx.fillRect(8, 13, 2, 17);
    ctx.fillRect(22, 13, 2, 17);
    ctx.fillRect(8, 12, 16, 3);
    // Little glowing gem sparkle inside
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(13, 20, 2, 2);
    return c;
  }

  // --- Crops ---
  function createCropSprite(cropId, stage) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    if (stage === 0) {
      ctx.fillStyle = '#f2dca6';
      [[4, 6], [10, 5], [7, 10], [11, 11], [4, 11]].forEach(([x, y]) => ctx.fillRect(x, y, 2, 1));
      return c;
    }
    if (stage === 1) {
      ctx.fillStyle = '#47a447'; ctx.fillRect(7, 9, 2, 4);
      ctx.fillStyle = '#73d65d'; ctx.fillRect(5, 7, 3, 2); ctx.fillRect(8, 7, 3, 2);
      return c;
    }
    if (stage === 2) {
      ctx.fillStyle = '#2f8537'; ctx.fillRect(4, 7, 8, 6);
      ctx.fillStyle = '#53b84c'; ctx.fillRect(3, 5, 4, 4); ctx.fillRect(9, 5, 4, 4); ctx.fillRect(6, 4, 4, 5);
      return c;
    }

    if (cropId === 'turnip') {
      ctx.fillStyle = '#2e8b3c'; ctx.fillRect(5, 2, 6, 4);
      ctx.fillStyle = '#58c958'; ctx.fillRect(4, 1, 3, 3); ctx.fillRect(9, 1, 3, 3);
      ctx.fillStyle = '#d48cff'; ctx.fillRect(4, 6, 8, 3);
      ctx.fillStyle = '#fffdf7'; ctx.fillRect(4, 8, 8, 5); ctx.fillRect(5, 13, 6, 1);
    } else if (cropId === 'potato') {
      ctx.fillStyle = '#2d7a36'; ctx.fillRect(3, 3, 10, 6);
      ctx.fillStyle = '#52b84e'; ctx.fillRect(4, 2, 8, 4);
      ctx.fillStyle = '#c98e46'; ctx.fillRect(3, 9, 5, 4); ctx.fillRect(8, 10, 5, 4);
      ctx.fillStyle = '#e8b36b'; ctx.fillRect(4, 10, 3, 2); ctx.fillRect(9, 11, 3, 2);
    } else if (cropId === 'strawberry') {
      ctx.fillStyle = '#257031'; ctx.fillRect(2, 4, 12, 9);
      ctx.fillStyle = '#48ad49'; ctx.fillRect(3, 3, 10, 7);
      ctx.fillStyle = '#e53935'; ctx.fillRect(4, 7, 3, 4); ctx.fillRect(9, 8, 3, 4); ctx.fillRect(7, 4, 3, 3);
      ctx.fillStyle = '#ffeb99'; ctx.fillRect(5, 8, 1, 1); ctx.fillRect(10, 9, 1, 1);
    } else if (cropId === 'tomato') {
      ctx.fillStyle = '#267330'; ctx.fillRect(3, 3, 10, 10);
      ctx.fillStyle = '#4cb34c'; ctx.fillRect(4, 2, 8, 7);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(3, 7, 4, 4); ctx.fillRect(9, 8, 4, 4); ctx.fillRect(6, 4, 4, 4);
      ctx.fillStyle = '#fca5a5'; ctx.fillRect(4, 8, 1, 1); ctx.fillRect(10, 9, 1, 1);
    } else if (cropId === 'corn') {
      ctx.fillStyle = '#338a36'; ctx.fillRect(6, 2, 4, 13); ctx.fillRect(3, 6, 3, 4); ctx.fillRect(10, 7, 3, 4);
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(6, 3, 4, 8);
      ctx.fillStyle = '#fde047'; ctx.fillRect(7, 3, 2, 7);
    } else if (cropId === 'melon') {
      ctx.fillStyle = '#2d7a36'; ctx.fillRect(2, 9, 12, 5);
      ctx.fillStyle = '#65a30d'; ctx.fillRect(4, 4, 8, 9); ctx.fillRect(3, 5, 10, 7);
      ctx.fillStyle = '#a3e635'; ctx.fillRect(5, 5, 6, 7);
      ctx.fillStyle = '#ecfccb'; ctx.fillRect(6, 6, 1, 5); ctx.fillRect(9, 6, 1, 5);
      ctx.fillStyle = '#4d7c0f'; ctx.fillRect(7, 2, 2, 3); ctx.fillRect(5, 2, 6, 1);
    } else if (cropId === 'pumpkin') {
      ctx.fillStyle = '#3f6212'; ctx.fillRect(7, 2, 2, 3);
      ctx.fillStyle = '#ea580c'; ctx.fillRect(3, 5, 10, 9); ctx.fillRect(2, 6, 12, 7);
      ctx.fillStyle = '#fb923c'; ctx.fillRect(4, 6, 3, 7); ctx.fillRect(9, 6, 3, 7);
      ctx.fillStyle = '#fdba74'; ctx.fillRect(7, 6, 2, 7);
    } else if (cropId === 'yam') {
      ctx.fillStyle = '#3b823c'; ctx.fillRect(3, 2, 10, 6);
      ctx.fillStyle = '#7e22ce'; ctx.fillRect(3, 8, 5, 5); ctx.fillRect(8, 9, 5, 4);
      ctx.fillStyle = '#a855f7'; ctx.fillRect(4, 9, 3, 2); ctx.fillRect(9, 10, 3, 2);
    } else if (cropId === 'winterherb') {
      ctx.fillStyle = '#0ea5e9'; ctx.fillRect(4, 6, 8, 7);
      ctx.fillStyle = '#7dd3fc'; ctx.fillRect(5, 4, 6, 5);
      ctx.fillStyle = '#f0f9ff'; ctx.fillRect(7, 2, 2, 4); ctx.fillRect(5, 5, 2, 2); ctx.fillRect(9, 5, 2, 2);
    }
    return c;
  }

  // --- Wild Herbs ---
  function createHerb(type) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const col = type === 'blue_herb' ? '#2563eb' : type === 'red_herb' ? '#e11d48' : '#10b981';
    const hi  = type === 'blue_herb' ? '#60a5fa' : type === 'red_herb' ? '#fb7185' : '#6ee7b7';
    ctx.fillStyle = '#2d6e32'; ctx.fillRect(6, 10, 4, 4);
    ctx.fillStyle = col;
    ctx.fillRect(4, 5, 8, 6);
    ctx.fillRect(3, 7, 10, 4);
    ctx.fillStyle = hi;
    ctx.fillRect(5, 5, 3, 3);
    ctx.fillRect(9, 6, 2, 2);
    if (type === 'heart_herb') {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(7, 4, 2, 2);
    }
    return c;
  }

  // --- Animals ---
  function createChicken(frame = 0) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const bob = frame ? -1 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(4, 13, 8, 2);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(6, 12, 1, 2); ctx.fillRect(9, 12, 1, 2);
    ctx.fillStyle = '#fffdf7'; ctx.fillRect(4, 6 + bob, 8, 6); ctx.fillRect(5, 5 + bob, 6, 7);
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(5, 10 + bob, 6, 2);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(7, 3 + bob, 2, 2); // comb
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(11, 7 + bob, 2, 2); // beak
    ctx.fillStyle = '#1f2937'; ctx.fillRect(9, 7 + bob, 1, 1); // eye
    return c;
  }

  function createCow(frame = 0) {
    const c = makeCanvas(20, 18);
    const ctx = c.getContext('2d');
    const bob = frame ? -1 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(3, 15, 14, 2);
    ctx.fillStyle = '#374151'; ctx.fillRect(4, 13, 2, 3); ctx.fillRect(8, 13, 2, 3); ctx.fillRect(13, 13, 2, 3);
    ctx.fillStyle = '#fffdf7'; ctx.fillRect(3, 5 + bob, 14, 9);
    // Cute black spots
    ctx.fillStyle = '#1f2937'; ctx.fillRect(5, 6 + bob, 4, 4); ctx.fillRect(11, 9 + bob, 4, 3);
    // Head & pink snout
    ctx.fillStyle = '#fffdf7'; ctx.fillRect(13, 4 + bob, 6, 6);
    ctx.fillStyle = '#fda4af'; ctx.fillRect(15, 8 + bob, 4, 3);
    ctx.fillStyle = '#1f2937'; ctx.fillRect(15, 6 + bob, 1, 1); ctx.fillRect(17, 6 + bob, 1, 1);
    ctx.fillStyle = '#d4a373'; ctx.fillRect(14, 3 + bob, 1, 2); ctx.fillRect(17, 3 + bob, 1, 2);
    return c;
  }

  function createDog(frame = 0) {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const wag = frame ? 1 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(3, 13, 10, 2);
    // Tail wagging
    ctx.fillStyle = '#b45309'; ctx.fillRect(2, 7 - wag, 2, 3);
    // Body & legs
    ctx.fillStyle = '#d97706'; ctx.fillRect(4, 7, 8, 6);
    ctx.fillStyle = '#b45309'; ctx.fillRect(4, 12, 2, 2); ctx.fillRect(10, 12, 2, 2);
    // Cute head & floppy ear
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(9, 4, 6, 5);
    ctx.fillStyle = '#92400e'; ctx.fillRect(9, 5, 2, 3);
    // Red collar
    ctx.fillStyle = '#dc2626'; ctx.fillRect(9, 8, 4, 1);
    // Eye & nose
    ctx.fillStyle = '#1f2937'; ctx.fillRect(12, 5, 1, 1); ctx.fillRect(14, 7, 1, 1);
    return c;
  }

  // --- Characters (Player & NPCs) ---
  function createPerson(opts, dir = 'down', frame = 0) {
    const c = makeCanvas(16, 20);
    const ctx = c.getContext('2d');
    const step = frame === 1 ? 1 : 0;

    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(4, 17, 8, 2);
    ctx.fillStyle = '#5c381e';
    if (dir === 'left' || dir === 'right') {
      ctx.fillRect(6 - step, 15, 3, 3); ctx.fillRect(8 + step, 15, 3, 3);
    } else {
      ctx.fillRect(5, 15 - step, 3, 3); ctx.fillRect(8, 15 - (1 - step), 3, 3);
    }

    ctx.fillStyle = opts.shirt; ctx.fillRect(4, 10, 8, 4);
    ctx.fillStyle = opts.pants; ctx.fillRect(5, 11, 6, 5);
    ctx.fillStyle = '#f7cfa5'; ctx.fillRect(3, 11 + step, 1, 3); ctx.fillRect(12, 11 + (1 - step), 1, 3);
    ctx.fillStyle = '#f7cfa5'; ctx.fillRect(4, 4, 8, 6);

    if (dir === 'down') {
      ctx.fillStyle = '#2d1e17'; ctx.fillRect(5, 7, 2, 2); ctx.fillRect(9, 7, 2, 2);
      ctx.fillStyle = '#f29cb0'; ctx.fillRect(4, 8, 1, 1); ctx.fillRect(11, 8, 1, 1);
    } else if (dir === 'up') {
      ctx.fillStyle = opts.hair; ctx.fillRect(4, 5, 8, 5);
    } else if (dir === 'left') {
      ctx.fillStyle = '#2d1e17'; ctx.fillRect(5, 7, 2, 2);
      ctx.fillStyle = opts.hair; ctx.fillRect(9, 5, 3, 5);
    } else {
      ctx.fillStyle = '#2d1e17'; ctx.fillRect(9, 7, 2, 2);
      ctx.fillStyle = opts.hair; ctx.fillRect(4, 5, 3, 5);
    }

    if (opts.hat) {
      ctx.fillStyle = opts.hat;
      ctx.fillRect(2, 3, 12, 2); ctx.fillRect(4, 1, 8, 3);
      ctx.fillStyle = opts.ribbon || opts.shirt;
      ctx.fillRect(4, 3, 8, 1);
    } else {
      ctx.fillStyle = opts.hair;
      ctx.fillRect(3, 2, 10, 4);
      ctx.fillRect(4, 1, 8, 2);
    }
    return c;
  }

  const playerStyle = { shirt: '#d9483b', pants: '#3668b8', hair: '#6b4226', hat: '#e6b84c', ribbon: '#d9483b' };

  const lib = {
    grassBySeason: [0, 1, 2, 3].map(s => [createGrass(s, 0), createGrass(s, 1), createGrass(s, 2)]),
    treeBySeason: [0, 1, 2, 3].map(s => createTree(s)),
    path: createPath(),
    plaza: createPlazaTile(),
    soilDry: createSoil(false),
    soilWet: createSoil(true),
    water: [createWater(0), createWater(1)],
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
      goran:     createPerson({ shirt: '#1d4ed8', pants: '#374151', hair: '#451a03', hat: '#f59e0b', ribbon: '#1d4ed8' }, 'down', 0),
      chen:      createPerson({ shirt: '#15803d', pants: '#78350f', hair: '#1f2937', hat: '#991b1b', ribbon: '#fde047' }, 'down', 0),
      mirabelle: createPerson({ shirt: '#db2777', pants: '#9d174d', hair: '#92400e', hat: null }, 'down', 0),
      lily:      createPerson({ shirt: '#0284c7', pants: '#0f172a', hair: '#eab308', hat: '#f8fafc', ribbon: '#0284c7' }, 'down', 0)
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
