(function () {
  'use strict';

  const D = window.GameData;
  const SAVE_KEY = 'soyokaze_island_v2';
  const OLD_SAVE_KEY = 'soyokaze_farm_v1';
  const TILE = 16;
  const MAP_W = 24;
  const MAP_H = 18;
  const MAX_STAMINA = 100;
  const MAX_FULLNESS = 100;

  function makeItemKey(id, quality = 1) { return `${id}_${quality}`; }
  function parseItemKey(key) {
    const idx = key.lastIndexOf('_');
    if (idx === -1) return { id: key, quality: 1 };
    const maybeQ = Number(key.slice(idx + 1));
    if (maybeQ >= 1 && maybeQ <= 3) {
      return { id: key.slice(0, idx), quality: maybeQ };
    }
    return { id: key, quality: 1 };
  }

  // --- Static & Dynamic Island Map ---
  const staticMap = [];
  const grassVariants = [];

  function rebuildMap(projects) {
    for (let y = 0; y < MAP_H; y++) {
      staticMap[y] = [];
      grassVariants[y] = [];
      for (let x = 0; x < MAP_W; x++) {
        grassVariants[y][x] = (x * 7 + y * 13) % 5;
        if (y === 0 || y === MAP_H - 1 || x === 0 || x === MAP_W - 1) {
          staticMap[y][x] = x === MAP_W - 1 ? 'water' : ((x + y) % 2 === 0 ? 'tree' : 'fence');
        } else {
          staticMap[y][x] = 'grass';
        }
      }
    }

    // River dividing West & East Island (x = 16)
    for (let y = 1; y < MAP_H - 1; y++) {
      staticMap[y][16] = 'water';
    }
    // Bridge tiles (x = 16, y = 8..9)
    staticMap[8][16] = projects.bridge ? 'bridge' : 'broken_bridge';
    staticMap[9][16] = projects.bridge ? 'bridge' : 'broken_bridge';

    // East Ocean Coast (x = 22) & Fishing Pier
    for (let y = 1; y < MAP_H - 1; y++) {
      staticMap[y][22] = 'water';
    }
    staticMap[9][21] = 'pier';
    staticMap[9][22] = 'pier';

    // Decorative corner trees
    [[1, 1], [15, 1], [1, 16], [15, 16], [17, 1], [21, 1], [17, 16], [21, 16]].forEach(([x, y]) => {
      staticMap[y][x] = 'tree';
    });

    // House (x = 2..4, y = 1..3, door at 3,3)
    for (let y = 1; y <= 3; y++) {
      for (let x = 2; x <= 4; x++) staticMap[y][x] = 'house';
    }
    staticMap[3][3] = 'door';

    // Shipping Bin
    staticMap[3][5] = 'bin';

    // Shop Stall (x = 9..10, y = 2)
    staticMap[2][9] = 'shop';
    staticMap[2][10] = 'shop';

    // Animal Barn (x = 12..14, y = 1..2)
    if (projects.barn) {
      for (let y = 1; y <= 2; y++) {
        for (let x = 12; x <= 14; x++) staticMap[y][x] = 'barn';
      }
    } else {
      staticMap[2][12] = 'rock';
      staticMap[2][13] = 'rock';
      staticMap[2][14] = 'tree';
    }

    // Well & Small Farm Pond
    staticMap[7][14] = 'well';
    staticMap[12][13] = 'water'; staticMap[12][14] = 'water';
    staticMap[13][13] = 'water'; staticMap[13][14] = 'water';

    // East Island Mine Cave (x = 19..20, y = 2..3)
    for (let y = 2; y <= 3; y++) {
      for (let x = 19; x <= 20; x++) staticMap[y][x] = 'mine';
    }

    // Unexpanded field boulders (cleared when projects.field is true)
    if (!projects.field) {
      [[3, 13], [5, 14], [7, 13], [9, 14], [11, 13], [4, 15], [8, 15], [10, 15]].forEach(([x, y]) => {
        staticMap[y][x] = 'rock';
      });
    }

    // Festival Plaza (x = 6..8, y = 4)
    if (projects.plaza) {
      staticMap[4][6] = 'plaza';
      staticMap[4][7] = 'plaza';
      staticMap[4][8] = 'plaza';
    }

    // Dirt Paths
    const paths = [
      [3, 4], [4, 4], [5, 4], [9, 4], [10, 4], [11, 4],
      [12, 6], [13, 6], [14, 6], [15, 8], [15, 9],
      [17, 8], [17, 9], [18, 8], [19, 8], [20, 8], [20, 9],
      [19, 4], [19, 5], [19, 7]
    ];
    paths.forEach(([x, y]) => {
      if (staticMap[y][x] === 'grass') staticMap[y][x] = 'path';
    });
  }

  function isFarmable(x, y) {
    if (!staticMap[y] || staticMap[y][x] !== 'grass') return false;
    if (state.projects.field) {
      return x >= 2 && x <= 12 && y >= 6 && y <= 15;
    }
    return x >= 3 && x <= 11 && y >= 6 && y <= 12;
  }

  function isSolid(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
    const t = staticMap[y][x];
    if (t !== 'grass' && t !== 'path' && t !== 'bridge' && t !== 'pier' && t !== 'plaza') return true;
    // Check villagers
    for (const v of getActiveVillagers()) {
      if (v.tx === x && v.ty === y) return true;
    }
    return false;
  }

  // --- Initial State ---
  function createInitialState() {
    const plots = {};
    for (let y = 7; y <= 8; y++) {
      for (let x = 5; x <= 7; x++) {
        plots[`${x},${y}`] = { tilled: true, watered: false, fertilized: false, crop: null };
      }
    }
    plots['5,7'].crop = { id: 'turnip', age: 1, sunPoints: 2, waterPoints: 1 };
    plots['6,7'].fertilized = true;
    plots['6,7'].crop = { id: 'turnip', age: 2, sunPoints: 4, waterPoints: 2 };

    return {
      year: 1,
      seasonIndex: 0,
      day: 1,
      timeMinutes: 360, // 06:00
      weather: 'sunny',
      gold: 300,
      stamina: MAX_STAMINA,
      fullness: MAX_FULLNESS,
      water: 12,
      tool: 'hoe',
      selectedSeed: 'turnip',
      fertilizer: 3,
      feed: 5,
      wonderfuls: { red: false, blue: false, green: false, yellow: false },
      projects: { bridge: false, barn: false, field: false, plaza: false },
      seeds: { turnip: 5, potato: 2, strawberry: 0, tomato: 0, corn: 0, melon: 0, pumpkin: 0, yam: 0, winterherb: 0 },
      bag: {},
      shippedToday: {},
      discovered: {},
      stats: { harvests: 0, star3: 0, cooked: 0, fishCaught: 0, mined: 0, totalEarned: 0 },
      claimedAchievements: {},
      spouse: null,
      dog: { x: 4.5 * TILE, y: 4.5 * TILE, petted: false },
      plots,
      herbs: [], // [{ tx, ty, id }]
      animals: [], // [{ uid, type, x, y, hearts, petted, fed, hasProduct }]
      hearts: { goran: 0, chen: 0, mirabelle: 0, lily: 0 },
      talkedToday: {},
      giftedToday: {},
      festivalDoneSeason: -1,
      player: {
        x: 6 * TILE + TILE / 2,
        y: 6 * TILE + TILE / 2,
        dir: 'down'
      }
    };
  }

  let state = createInitialState();

  function getMaxWater() {
    return state.wonderfuls.blue ? 30 : state.wonderfuls.red ? 20 : 12;
  }

  function getDevPercent() {
    const p = state.projects;
    let cnt = 0;
    if (p.bridge) cnt++;
    if (p.barn) cnt++;
    if (p.field) cnt++;
    if (p.plaza) cnt++;
    return cnt * 25;
  }

  function getActiveVillagers() {
    return Object.values(D.VILLAGERS).filter(v => !v.unlockedBy || state.projects[v.unlockedBy]);
  }

  function spawnDailyHerbs() {
    state.herbs = [];
    const herbTypes = ['blue_herb', 'blue_herb', 'red_herb', 'red_herb', 'heart_herb'];
    const candidates = [
      [2, 5], [14, 5], [2, 11], [12, 11], [2, 14], [12, 14], [15, 11], [15, 14],
      [18, 5], [20, 6], [18, 12], [20, 14]
    ];
    let spawned = 0;
    candidates.forEach(([tx, ty]) => {
      if (tx >= 17 && !state.projects.bridge) return;
      if (staticMap[ty] && staticMap[ty][tx] === 'grass' && !state.plots[`${tx},${ty}`] && Math.random() < 0.55 && spawned < 6) {
        const id = herbTypes[Math.floor(Math.random() * herbTypes.length)];
        state.herbs.push({ tx, ty, id });
        spawned++;
      }
    });
    if (state.herbs.length === 0) {
      state.herbs.push({ tx: 2, ty: 5, id: 'blue_herb' }, { tx: 14, ty: 5, id: 'red_herb' });
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(OLD_SAVE_KEY);
      if (!raw) {
        rebuildMap(state.projects);
        spawnDailyHerbs();
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && parsed.plots && parsed.player) {
        const init = createInitialState();
        state = Object.assign(init, parsed);
        state.wonderfuls = Object.assign(init.wonderfuls, parsed.wonderfuls || {});
        state.projects = Object.assign(init.projects, parsed.projects || {});
        state.seeds = Object.assign(init.seeds, parsed.seeds || {});
        state.hearts = Object.assign(init.hearts, parsed.hearts || {});
        state.stats = Object.assign(init.stats, parsed.stats || {});
        state.discovered = Object.assign({}, parsed.discovered || {});
        state.claimedAchievements = Object.assign({}, parsed.claimedAchievements || {});
        if (!state.dog) state.dog = init.dog;
        if (typeof state.timeMinutes !== 'number') state.timeMinutes = 360;
        if (!Array.isArray(state.herbs)) state.herbs = [];
        if (!Array.isArray(state.animals)) state.animals = [];
        if (typeof state.fullness !== 'number') state.fullness = MAX_FULLNESS;
        if (typeof state.feed !== 'number') state.feed = 5;
      }
    } catch (e) {
      console.warn('Load failed:', e);
    }
    rebuildMap(state.projects);
    if (state.herbs.length === 0) spawnDailyHerbs();
  }

  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  // --- Runtime State ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  let viewW = 360, viewH = 520, scale = 3, camX = 0, camY = 0;
  let walkTimer = 0, walkFrame = 0, actionSwing = 0, animTime = 0;
  const keys = {};
  const joy = { active: false, pointerId: null, dx: 0, dy: 0 };
  let tapTarget = null;
  let modalOpen = false;
  let isSleeping = false;
  let currentShopTab = 'seeds';
  let currentBookTab = 'achievements';
  let clockAccum = 0;

  // Fishing mini-game state
  let fishing = null; // { phase: 'wait' | 'bite', timer, wx, wy, isOcean }

  const particles = [];
  const floatTexts = [];
  const raindrops = Array.from({ length: 56 }, () => ({
    x: Math.random() * 600,
    y: Math.random() * 600,
    speed: 190 + Math.random() * 100
  }));

  // Stardew-style ambient seasonal particles (petals, fireflies, leaves, snow)
  const ambientParticles = Array.from({ length: 24 }, () => ({
    x: Math.random() * MAP_W * TILE,
    y: Math.random() * MAP_H * TILE,
    vx: 6 + Math.random() * 10,
    vy: 5 + Math.random() * 8,
    phase: Math.random() * Math.PI * 2,
    size: Math.random() < 0.5 ? 1.5 : 2
  }));

  // Gentle cottage chimney smoke puffs
  const chimneySmoke = [];
  let smokeTimer = 0;

  // --- DOM Elements ---
  const elDate = document.getElementById('dateText');
  const elClock = document.getElementById('clockText');
  const elWeather = document.getElementById('weatherIcon');
  const elDev = document.getElementById('devText');
  const elAchDot = document.getElementById('achDot');
  const elGold = document.getElementById('goldText');
  const elGoldBadge = document.getElementById('goldBadge');
  const elStaminaFill = document.getElementById('staminaFill');
  const elStaminaText = document.getElementById('staminaText');
  const elFullnessFill = document.getElementById('fullnessFill');
  const elFullnessText = document.getElementById('fullnessText');
  const elWaterFill = document.getElementById('waterFill');
  const elSeedSlotName = document.getElementById('seedSlotName');
  const elSeedSlotCount = document.getElementById('seedSlotCount');
  const elFertSlotCount = document.getElementById('fertSlotCount');
  const elHoeRangeBadge = document.getElementById('hoeRangeBadge');
  const elBagCountBadge = document.getElementById('bagCountBadge');
  const elContextPrompt = document.getElementById('contextPrompt');
  const elFishingBanner = document.getElementById('fishingBanner');
  const elToast = document.getElementById('toast');
  const elActionBtn = document.getElementById('actionBtn');
  const elActionIcon = document.getElementById('actionIcon');
  const elActionLabel = document.getElementById('actionLabel');
  const elFadeCurtain = document.getElementById('fadeCurtain');

  let toastTimer = null;
  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.add('hidden'), 2200);
  }

  function pulseGold() {
    elGoldBadge.classList.remove('pulse');
    void elGoldBadge.offsetWidth;
    elGoldBadge.classList.add('pulse');
  }

  function spawnParticles(wx, wy, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 18 + Math.random() * 38;
      particles.push({
        x: wx, y: wy,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 16,
        life: 0.45 + Math.random() * 0.25, maxLife: 0.7,
        size: 2 + Math.random() * 2, color
      });
    }
  }

  function spawnFloatText(wx, wy, text, color = '#fff8e7') {
    floatTexts.push({ x: wx, y: wy, text, color, life: 1.25 });
  }

  // --- Tool Range (Wonderfuls: Red = 3 tiles, Blue = 3x3) ---
  function getPlayerTile() {
    return { tx: Math.floor(state.player.x / TILE), ty: Math.floor(state.player.y / TILE) };
  }

  function getFacingTile() {
    const { tx, ty } = getPlayerTile();
    if (state.player.dir === 'up') return { tx, ty: ty - 1 };
    if (state.player.dir === 'down') return { tx, ty: ty + 1 };
    if (state.player.dir === 'left') return { tx: tx - 1, ty };
    return { tx: tx + 1, ty };
  }

  function getToolTargetTiles(centerTile) {
    const c = centerTile || getFacingTile();
    if (state.tool !== 'hoe' && state.tool !== 'water') return [c];
    if (state.wonderfuls.blue) {
      const tiles = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = c.tx + dx, ny = c.ty + dy;
          if (nx >= 0 && ny >= 0 && nx < MAP_W && ny < MAP_H) tiles.push({ tx: nx, ty: ny });
        }
      }
      return tiles;
    }
    if (state.wonderfuls.red) {
      const d = state.player.dir;
      const tiles = [c];
      if (d === 'up' || d === 'down') {
        tiles.push({ tx: c.tx - 1, ty: c.ty }, { tx: c.tx + 1, ty: c.ty });
      } else {
        tiles.push({ tx: c.tx, ty: c.ty - 1 }, { tx: c.tx, ty: c.ty + 1 });
      }
      return tiles.filter(t => t.tx >= 0 && t.ty >= 0 && t.tx < MAP_W && t.ty < MAP_H);
    }
    return [c];
  }

  // --- Energy Consumption (Stamina + Fullness) ---
  function consumeEnergy(staminaCost, fullCost = 1) {
    const sCost = state.wonderfuls.green ? Math.max(1, Math.floor(staminaCost / 2)) : staminaCost;
    const fCost = state.wonderfuls.green ? Math.max(0.5, fullCost * 0.5) : fullCost;
    if (state.stamina < sCost) {
      SoundFX.error();
      showToast('体力がたりない！野草を食べるか寝て回復しよう');
      return false;
    }
    state.stamina = Math.max(0, state.stamina - sCost);
    state.fullness = Math.max(0, Math.round((state.fullness - fCost) * 10) / 10);
    return true;
  }

  // --- Context Detection ---
  function recordDiscovery(id) {
    if (!id || id === 'blue_feather') return;
    if (!state.discovered[id]) state.discovered[id] = true;
  }

  function hasUnclaimedAchievement() {
    return D.ACHIEVEMENTS.some(a => !state.claimedAchievements[a.id] && a.check(state));
  }

  function countItemInBag(itemId) {
    let total = 0;
    Object.keys(state.bag).forEach(k => {
      const { id } = parseItemKey(k);
      if (id === itemId) total += state.bag[k] || 0;
    });
    return total;
  }

  function consumeItemFromBag(itemId, qtyNeeded) {
    // Consume lowest quality first
    let rem = qtyNeeded;
    for (let q = 1; q <= 3 && rem > 0; q++) {
      const k = makeItemKey(itemId, q);
      const have = state.bag[k] || 0;
      if (have > 0) {
        const take = Math.min(have, rem);
        state.bag[k] -= take;
        if (state.bag[k] <= 0) delete state.bag[k];
        rem -= take;
      }
    }
  }

  function findDogNear(tx, ty) {
    if (!state.dog) return false;
    return Math.hypot(state.dog.x - (tx * TILE + 8), state.dog.y - (ty * TILE + 8)) < 15;
  }

  function findAnimalNear(tx, ty) {
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    return state.animals.find(a => Math.hypot(a.x - cx, a.y - cy) < 16) || null;
  }

  function findVillagerAt(tx, ty) {
    return getActiveVillagers().find(v => v.tx === tx && v.ty === ty) || null;
  }

  function findHerbAt(tx, ty) {
    return state.herbs.find(h => h.tx === tx && h.ty === ty) || null;
  }

  function getTargetContext(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;

    // 1. Villager
    const villager = findVillagerAt(tx, ty);
    if (villager) return { type: 'villager', villager, icon: '💬', label: 'はなす', hint: `${villager.name}（${villager.role}）と話す・プレゼント` };

    // 2. Animal & Pet Dog
    const animal = findAnimalNear(tx, ty);
    if (animal) {
      const aDef = D.ANIMALS[animal.type];
      return {
        type: 'animal', animal,
        icon: animal.hasProduct ? (animal.type === 'chicken' ? '🥚' : '🥛') : '❤️',
        label: animal.hasProduct ? 'しゅうかく' : 'なでる',
        hint: `${aDef.name}（♥${animal.hearts}）${animal.hasProduct ? '：産物があるよ！' : '：なでる＆エサやり'}`
      };
    }
    if (findDogNear(tx, ty)) {
      return { type: 'dog', icon: '🐕', label: 'なでる', hint: '愛犬ポチ：なでて可愛がろう！' };
    }

    // 3. Wild Herb
    const herb = findHerbAt(tx, ty);
    if (herb) {
      return { type: 'herb', herb, icon: '🌿', label: 'ひろう', hint: `${D.ITEMS[herb.id].name}を拾う（食べて回復！）` };
    }

    // 4. Static Map Objects
    const t = staticMap[ty][tx];
    if (t === 'door' || t === 'house') return { type: 'sleep', icon: '🛏️', label: 'ねる', hint: '自宅：ねて翌日へすすむ' };
    if (t === 'bin') return { type: 'bin', icon: '📦', label: 'しゅっか', hint: '出荷箱：+10%ボーナスで出荷する' };
    if (t === 'shop') return { type: 'shop', icon: '🏪', label: 'ショップ', hint: '牧場ショップ：種・すてき・動物・売却' };
    if (t === 'broken_bridge') return { type: 'broken_bridge', icon: '🔨', label: 'かいたく', hint: '橋が壊れている！🔨開拓で直そう（400G）' };
    if (t === 'mine') return { type: 'mine', icon: '⛏️', label: '採掘する', hint: '東の鉱山：鉱石やダイヤを掘る！' };
    if (t === 'barn') return { type: 'shop_animals', icon: '🐄', label: '動物小屋', hint: '動物小屋：ショップでニワトリ・ウシを増やそう' };
    if (t === 'plaza' && state.day === 15 && state.festivalDoneSeason !== state.seasonIndex) {
      return { type: 'festival', icon: '🏆', label: '作物祭り', hint: '🏆 本日は季節の作物祭り！参加しよう！' };
    }
    if (t === 'well') return { type: 'water_src', icon: '💧', label: '水くみ', hint: '井戸：じょうろに水をくむ' };
    if (t === 'water' || t === 'pier') {
      if (state.tool === 'water') return { type: 'water_src', icon: '💧', label: '水くみ', hint: '水場：じょうろに水をくむ' };
      return { type: 'fish', isOcean: tx >= 20, icon: '🎣', label: 'つり', hint: tx >= 20 ? '東の海桟橋：大物を狙って釣りをする！' : '池：タイミングよく魚を釣る！' };
    }

    // 5. Ripe Crop
    const plot = state.plots[`${tx},${ty}`];
    if (plot && plot.crop) {
      const def = D.CROPS[plot.crop.id];
      if (def && plot.crop.age >= def.days) {
        return { type: 'harvest', icon: '🧺', label: 'しゅうかく', hint: `${def.name}が育った！収穫しよう` };
      }
    }
    return null;
  }

  function updateContextUI() {
    if (fishing) {
      elActionIcon.textContent = '🎣';
      elActionLabel.textContent = fishing.phase === 'bite' ? 'ひく！！' : 'まつ…';
      return;
    }
    const f = getFacingTile();
    const ctxInfo = getTargetContext(f.tx, f.ty);
    if (ctxInfo) {
      elActionIcon.textContent = ctxInfo.icon;
      elActionLabel.textContent = ctxInfo.label;
      elContextPrompt.textContent = ctxInfo.hint;
      elContextPrompt.classList.remove('hidden');
      return;
    }
    elContextPrompt.classList.add('hidden');
    if (state.tool === 'hoe') { elActionIcon.textContent = '⛏️'; elActionLabel.textContent = 'たがやす'; }
    else if (state.tool === 'water') { elActionIcon.textContent = '🚿'; elActionLabel.textContent = '水やり'; }
    else if (state.tool === 'seed') { elActionIcon.textContent = '🌱'; elActionLabel.textContent = '種まき'; }
    else if (state.tool === 'fertilizer') { elActionIcon.textContent = '✨'; elActionLabel.textContent = 'ひりょう'; }
  }

  // --- Fishing Mini-Game ---
  function startFishing(wx, wy, isOcean) {
    if (!consumeEnergy(4, 2)) return;
    SoundFX.water();
    spawnParticles(wx, wy, '#7dd3fc', 8);
    fishing = {
      phase: 'wait',
      timer: 1.3 + Math.random() * 1.6,
      wx, wy, isOcean
    };
    elFishingBanner.textContent = '🎣 ウキを見守ろう…「❗」が出たらタップ！';
    elFishingBanner.classList.remove('hidden', 'bite');
    updateHUD();
  }

  function handleFishingTap() {
    if (!fishing) return;
    if (fishing.phase === 'wait') {
      SoundFX.error();
      showToast('早すぎた！魚が逃げちゃった…');
      endFishing();
      return;
    }
    // Success catch!
    const pool = fishing.isOcean
      ? ['tai', 'tai', 'maguro', 'funa']
      : ['funa', 'funa', 'tai'];
    const fishId = pool[Math.floor(Math.random() * pool.length)];
    const qRoll = Math.random() + (state.wonderfuls.yellow ? 0.2 : 0);
    const quality = qRoll > 0.85 ? 3 : qRoll > 0.45 ? 2 : 1;
    const key = makeItemKey(fishId, quality);
    state.bag[key] = (state.bag[key] || 0) + 1;
    recordDiscovery(fishId);
    state.stats.fishCaught = (state.stats.fishCaught || 0) + 1;
    const def = D.ITEMS[fishId];
    const qInfo = D.QUALITIES[quality];
    SoundFX.harvest();
    spawnParticles(fishing.wx, fishing.wy, qInfo.color, 16);
    spawnFloatText(fishing.wx, fishing.wy - 8, `🎣 ${qInfo.stars} ${def.name}！`, qInfo.color);
    showToast(`${qInfo.stars} ${def.name} を釣り上げた！`);
    endFishing();
    updateHUD();
    saveState();
  }

  function endFishing() {
    fishing = null;
    elFishingBanner.classList.add('hidden', 'bite');
    updateContextUI();
  }

  // --- Mining ---
  function doMining(wx, wy) {
    if (!consumeEnergy(8, 3)) return;
    SoundFX.mine();
    spawnParticles(wx, wy, '#a8a29e', 12);
    const r = Math.random() + (state.wonderfuls.yellow ? 0.08 : 0);
    let oreId = 'copper_ore';
    if (r > 0.92) oreId = 'diamond';
    else if (r > 0.72) oreId = 'gold_ore';
    else if (r > 0.42) oreId = 'silver_ore';

    const quality = Math.random() > 0.7 ? 2 : 1;
    const key = makeItemKey(oreId, quality);
    state.bag[key] = (state.bag[key] || 0) + 1;
    recordDiscovery(oreId);
    state.stats.mined = (state.stats.mined || 0) + 1;
    const def = D.ITEMS[oreId];
    spawnFloatText(wx, wy - 8, `${def.emoji} ${def.name}！`, oreId === 'diamond' ? '#38bdf8' : '#fde047');
    if (oreId === 'diamond') {
      SoundFX.fanfare();
      showToast('💎 超レア！ダイヤを掘り当てた！！');
    }
    updateHUD();
    saveState();
  }

  // --- Quality Calculation (Sun + Water Balance + Fertilizer + Yellow Wonderful) ---
  function rollHarvestQuality(plot) {
    let score = Math.random() * 26;
    if (plot.fertilized) score += 42;
    if (state.wonderfuls.yellow) score += 22;
    const sun = (plot.crop && plot.crop.sunPoints) || 0;
    const wat = (plot.crop && plot.crop.waterPoints) || 0;
    // Balanced sun & water bonus (キミと育つ島 flavor!)
    score += Math.min(24, (sun + wat) * 3);
    if (sun > 0 && wat > 0 && Math.abs(sun - wat * 2) <= 3) score += 12;

    if (score >= 74) return 3;
    if (score >= 40) return 2;
    return 1;
  }

  // --- Main Action Handler ---
  function performAction(overrideTile = null) {
    if (modalOpen || isSleeping) return;
    if (fishing) {
      handleFishingTap();
      return;
    }

    const center = overrideTile || getFacingTile();
    const { tx, ty } = center;
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;

    actionSwing = 0.16;
    const wx = tx * TILE + TILE / 2;
    const wy = ty * TILE + TILE / 2;
    const ctxInfo = getTargetContext(tx, ty);

    // 1. Contextual World Interactions
    if (ctxInfo) {
      if (ctxInfo.type === 'villager') {
        SoundFX.click();
        openVillagerModal(ctxInfo.villager);
        return;
      }
      if (ctxInfo.type === 'dog') {
        SoundFX.bark();
        spawnParticles(state.dog.x, state.dog.y - 4, '#fb7185', 8);
        spawnFloatText(state.dog.x, state.dog.y - 10, 'ワン！❤️', '#fda4af');
        showToast('🐕 ポチはしっぽを振って大喜びしている！');
        state.dog.petted = true;
        return;
      }
      if (ctxInfo.type === 'animal') {
        const a = ctxInfo.animal;
        const aDef = D.ANIMALS[a.type];
        if (a.hasProduct) {
          const quality = a.hearts >= 4 ? 3 : a.hearts >= 2 ? 2 : 1;
          const key = makeItemKey(aDef.product, quality);
          state.bag[key] = (state.bag[key] || 0) + 1;
          recordDiscovery(aDef.product);
          a.hasProduct = false;
          SoundFX.harvest();
          spawnParticles(a.x, a.y, '#fde047', 12);
          spawnFloatText(a.x, a.y - 8, `${D.QUALITIES[quality].stars} ${D.ITEMS[aDef.product].name}`, '#fde047');
        } else {
          if (!a.petted) {
            a.petted = true;
            a.hearts = Math.min(5, a.hearts + 1);
            SoundFX.pet();
            spawnParticles(a.x, a.y - 4, '#fb7185', 8);
            spawnFloatText(a.x, a.y - 10, '❤️ なでた！', '#fda4af');
          }
          if (!a.fed) {
            if (state.feed > 0) {
              state.feed--;
              a.fed = true;
              showToast(`${aDef.name}にエサをあげた！（明日産物ができるよ）`);
            } else {
              showToast('動物のエサがないよ！ショップで買おう');
            }
          } else {
            showToast(`${aDef.name}は元気いっぱい！（♥${a.hearts}/5）`);
          }
        }
        updateHUD();
        saveState();
        return;
      }
      if (ctxInfo.type === 'herb') {
        const h = ctxInfo.herb;
        const key = makeItemKey(h.id, 1);
        state.bag[key] = (state.bag[key] || 0) + 1;
        recordDiscovery(h.id);
        state.herbs = state.herbs.filter(x => x !== h);
        SoundFX.harvest();
        spawnParticles(wx, wy, '#6ee7b7', 10);
        spawnFloatText(wx, wy - 6, `+1 ${D.ITEMS[h.id].name}`, '#6ee7b7');
        updateHUD();
        saveState();
        return;
      }
      if (ctxInfo.type === 'sleep') { SoundFX.click(); startSleepSequence(); return; }
      if (ctxInfo.type === 'shop') { SoundFX.click(); openShopModal('seeds'); return; }
      if (ctxInfo.type === 'shop_animals') { SoundFX.click(); openShopModal('animals'); return; }
      if (ctxInfo.type === 'broken_bridge') { SoundFX.click(); openDevModal(); return; }
      if (ctxInfo.type === 'festival') { SoundFX.click(); openFestivalModal(); return; }
      if (ctxInfo.type === 'mine') { doMining(wx, wy); return; }
      if (ctxInfo.type === 'fish') { startFishing(wx, wy, ctxInfo.isOcean); return; }
      if (ctxInfo.type === 'water_src') {
        state.water = getMaxWater();
        SoundFX.refill();
        spawnParticles(wx, wy, '#7dd3fc', 12);
        spawnFloatText(wx, wy - 6, `水がいっぱい(${state.water})`, '#7dd3fc');
        updateHUD();
        saveState();
        return;
      }
      if (ctxInfo.type === 'bin') {
        if (getBagTotalCount() > 0) shipAllFromBag(wx, wy);
        else openBagModal(true);
        return;
      }
      if (ctxInfo.type === 'harvest') {
        const key = `${tx},${ty}`;
        const plot = state.plots[key];
        const def = D.CROPS[plot.crop.id];
        const quality = rollHarvestQuality(plot);
        const qInfo = D.QUALITIES[quality];
        const val = D.getItemValue(def.id, quality, false, state.wonderfuls.yellow);
        const itemKey = makeItemKey(def.id, quality);
        state.bag[itemKey] = (state.bag[itemKey] || 0) + 1;
        recordDiscovery(def.id);
        state.stats.harvests = (state.stats.harvests || 0) + 1;
        if (quality === 3) state.stats.star3 = (state.stats.star3 || 0) + 1;
        if (def.regrow > 0) {
          plot.crop.age = def.days - def.regrow;
          plot.crop.sunPoints = 2;
          plot.crop.waterPoints = 1;
        } else {
          plot.crop = null;
          plot.fertilized = false;
        }
        SoundFX.harvest();
        spawnParticles(wx, wy, qInfo.color, quality === 3 ? 18 : 12);
        spawnFloatText(wx, wy - 6, `${qInfo.stars} ${def.name} (${val}G)`, qInfo.color);
        updateHUD();
        saveState();
        return;
      }
    }

    // 2. Equipped Tool Actions (with Wonderfuls multi-tile support!)
    const targetTiles = getToolTargetTiles(center);

    if (state.tool === 'hoe') {
      const valid = targetTiles.filter(t => isFarmable(t.tx, t.ty) && !(state.plots[`${t.tx},${t.ty}`] && state.plots[`${t.tx},${t.ty}`].tilled));
      if (valid.length === 0) {
        SoundFX.error();
        showToast('ここは耕せないか、もう耕してあるよ');
        return;
      }
      if (!consumeEnergy(3, 1)) return;
      valid.forEach(t => {
        state.plots[`${t.tx},${t.ty}`] = {
          tilled: true,
          watered: D.WEATHERS[state.weather].autoWater,
          fertilized: false,
          crop: null
        };
        spawnParticles(t.tx * TILE + 8, t.ty * TILE + 8, '#a87444', 7);
      });
      SoundFX.hoe();
      updateHUD();
      saveState();
      return;
    }

    if (state.tool === 'water') {
      if (state.water <= 0) {
        SoundFX.error();
        showToast('じょうろが空！井戸や池で水をくもう');
        return;
      }
      const valid = targetTiles.filter(t => {
        const p = state.plots[`${t.tx},${t.ty}`];
        return p && p.tilled;
      });
      if (valid.length === 0) {
        SoundFX.error();
        showToast('耕した畑に水をあげよう');
        return;
      }
      if (!consumeEnergy(2, 1)) return;
      state.water = Math.max(0, state.water - 1);
      valid.forEach(t => {
        state.plots[`${t.tx},${t.ty}`].watered = true;
        spawnParticles(t.tx * TILE + 8, t.ty * TILE + 8, '#60a5fa', 7);
      });
      SoundFX.water();
      updateHUD();
      saveState();
      return;
    }

    if (state.tool === 'seed') {
      const seedId = state.selectedSeed;
      const def = D.CROPS[seedId];
      if (!def || (state.seeds[seedId] || 0) <= 0) {
        SoundFX.error();
        showToast('種がないよ！🏪ショップで買おう');
        return;
      }
      if (!def.seasons.includes(state.seasonIndex)) {
        SoundFX.error();
        const seasonNames = def.seasons.map(i => D.SEASONS[i]).join('・');
        showToast(`${def.name}は「${seasonNames}」の作物だよ！`);
        return;
      }
      const plot = state.plots[`${tx},${ty}`];
      if (!plot || !plot.tilled) { SoundFX.error(); showToast('まずクワで地面を耕そう！'); return; }
      if (plot.crop) { showToast('ここにはもう種がまかれているよ'); return; }
      state.seeds[seedId]--;
      plot.crop = { id: seedId, age: 0, sunPoints: 0, waterPoints: 0 };
      SoundFX.seed();
      spawnParticles(wx, wy, '#86efac', 8);
      spawnFloatText(wx, wy - 6, `${def.name}の種`, '#bbf7d0');
      updateHUD();
      saveState();
      return;
    }

    if (state.tool === 'fertilizer') {
      if (state.fertilizer <= 0) { SoundFX.error(); showToast('ひりょうがないよ！🏪ショップで買おう'); return; }
      const plot = state.plots[`${tx},${ty}`];
      if (!plot || !plot.tilled) { SoundFX.error(); showToast('耕した畑にひりょうをまこう！'); return; }
      if (plot.fertilized) { showToast('この土にはもうひりょうが入っているよ✨'); return; }
      state.fertilizer--;
      plot.fertilized = true;
      SoundFX.seed();
      spawnParticles(wx, wy, '#fde047', 12);
      spawnFloatText(wx, wy - 6, '品質UP✨', '#fde047');
      updateHUD();
      saveState();
      return;
    }
  }

  // --- Inventory & Economy ---
  function getSortedItemEntries(mapObj) {
    const entries = [];
    Object.keys(mapObj).forEach(k => {
      const qty = mapObj[k] || 0;
      if (qty <= 0) return;
      const { id, quality } = parseItemKey(k);
      if (!D.getItemDef(id)) return;
      entries.push({ key: k, id, quality, qty });
    });
    entries.sort((a, b) => b.quality - a.quality || a.id.localeCompare(b.id));
    return entries;
  }

  function getBagTotalCount() {
    return Object.values(state.bag).reduce((s, n) => s + (n || 0), 0);
  }

  function getPendingShipGold() {
    return getSortedItemEntries(state.shippedToday).reduce(
      (sum, e) => sum + e.qty * D.getItemValue(e.id, e.quality, true, state.wonderfuls.yellow), 0
    );
  }

  function renderItemIconHtml(id) {
    if (D.CROPS[id]) return `<img class="item-pixel-icon" src="${Sprites.cropIconUrl(id)}" alt="${D.CROPS[id].name}" />`;
    const def = D.ITEMS[id];
    return `<div style="font-size:26px;width:34px;text-align:center;">${def ? def.emoji : '📦'}</div>`;
  }

  function shipAllFromBag(wx, wy) {
    const entries = getSortedItemEntries(state.bag);
    let count = 0, est = 0;
    entries.forEach(e => {
      state.shippedToday[e.key] = (state.shippedToday[e.key] || 0) + e.qty;
      delete state.bag[e.key];
      count += e.qty;
      est += e.qty * D.getItemValue(e.id, e.quality, true, state.wonderfuls.yellow);
    });
    if (count > 0) {
      SoundFX.ship();
      if (wx !== undefined) {
        spawnParticles(wx, wy, '#fbbf24', 12);
        spawnFloatText(wx, wy - 8, `出荷 +${est}G予定`, '#fde047');
      }
      showToast(`${count}個を出荷箱に入れた！（今夜 +${est}G）`);
      updateHUD();
      saveState();
    }
  }

  function eatItemFromBag(itemKey) {
    const owned = state.bag[itemKey] || 0;
    if (owned <= 0) return;
    const { id } = parseItemKey(itemKey);
    const def = D.getItemDef(id);
    if (!def || (!def.eatStamina && !def.eatFull)) return;
    state.bag[itemKey]--;
    if (state.bag[itemKey] <= 0) delete state.bag[itemKey];
    state.stamina = Math.min(MAX_STAMINA, state.stamina + (def.eatStamina || 0));
    state.fullness = Math.min(MAX_FULLNESS, state.fullness + (def.eatFull || 0));
    SoundFX.eat();
    showToast(`${def.name}を食べた！❤️+${def.eatStamina} 🍙+${def.eatFull}`);
    updateHUD();
    openBagModal(false);
    saveState();
  }

  // --- Sleep & Next Day ---
  function startSleepSequence() {
    isSleeping = true;
    tapTarget = null;
    endFishing();
    elFadeCurtain.classList.add('active');

    setTimeout(() => {
      const entries = getSortedItemEntries(state.shippedToday);
      const shippedRows = [];
      let totalEarned = 0;
      entries.forEach(e => {
        const val = e.qty * D.getItemValue(e.id, e.quality, true, state.wonderfuls.yellow);
        totalEarned += val;
        shippedRows.push({ name: `${D.QUALITIES[e.quality].stars} ${D.getItemDef(e.id).name}`, qty: e.qty, val });
      });
      state.shippedToday = {};
      state.gold += totalEarned;
      state.stats.totalEarned = (state.stats.totalEarned || 0) + totalEarned;

      const prevSeason = state.seasonIndex;
      const prevWeather = D.WEATHERS[state.weather];

      state.day++;
      state.timeMinutes = 360;
      if (state.day > 15) {
        state.day = 1;
        state.seasonIndex++;
        if (state.seasonIndex >= D.SEASONS.length) {
          state.seasonIndex = 0;
          state.year++;
        }
      }
      const seasonChanged = state.seasonIndex !== prevSeason;
      SoundFX.setSeason(state.seasonIndex);

      // Roll tomorrow's weather
      const wr = Math.random();
      if (wr < 0.52) state.weather = 'sunny';
      else if (wr < 0.74) state.weather = 'cloudy';
      else if (wr < 0.94) state.weather = 'rainy';
      else state.weather = 'storm';
      const newWeather = D.WEATHERS[state.weather];

      // Grow crops with Sun & Water points
      Object.keys(state.plots).forEach(k => {
        const p = state.plots[k];
        if (p.crop) {
          const def = D.CROPS[p.crop.id];
          if (seasonChanged && def && !def.seasons.includes(state.seasonIndex)) {
            p.crop = null;
            p.fertilized = false;
          } else if (def) {
            p.crop.sunPoints = (p.crop.sunPoints || 0) + prevWeather.sun;
            if (p.watered) {
              p.crop.waterPoints = (p.crop.waterPoints || 0) + 1;
              if (p.crop.age < def.days) p.crop.age++;
            }
          }
        }
        p.watered = newWeather.autoWater;
      });

      // Animals produce eggs/milk if fed
      state.animals.forEach(a => {
        if (a.fed) a.hasProduct = true;
        a.fed = false;
        a.petted = false;
      });

      // Respawn daily wild herbs & reset villager daily flags
      spawnDailyHerbs();
      state.talkedToday = {};
      state.giftedToday = {};
      if (state.dog) state.dog.petted = false;

      // Spouse morning love & homemade dish bonus!
      let spouseNote = '';
      if (state.spouse && D.VILLAGERS[state.spouse]) {
        const sp = D.VILLAGERS[state.spouse];
        if (Math.random() < 0.5) {
          const giftDish = Math.random() < 0.5 ? 'turnip_soup' : 'omelet';
          const k = makeItemKey(giftDish, 2);
          state.bag[k] = (state.bag[k] || 0) + 1;
          recordDiscovery(giftDish);
          spouseNote = `💖 ${sp.name}「おはよう！手作り${D.ITEMS[giftDish].name}をリュックに入れたよ♪」`;
        } else {
          spouseNote = `💖 ${sp.name}「おはよう！今日もいい一日にしようね♪」`;
        }
      }

      // Restore stamina based on fullness (キミと育つ島 flavor, gentle floor of 60)
      const recoverRate = state.fullness >= 30 ? 1.0 : 0.65;
      state.stamina = Math.round(MAX_STAMINA * recoverRate);
      state.fullness = Math.max(20, Math.round(state.fullness - 15));

      state.player.x = 3 * TILE + TILE / 2;
      state.player.y = 4 * TILE + TILE / 2;
      state.player.dir = 'down';

      saveState();
      updateHUD();
      if (totalEarned > 0) pulseGold();
      openSummaryModal(shippedRows, totalEarned, seasonChanged, spouseNote);
    }, 380);
  }

  function openSummaryModal(shippedRows, totalEarned, seasonChanged, spouseNote = '') {
    modalOpen = true;
    document.getElementById('summaryTitle').textContent = `🌅 ${state.year}年目 ${D.SEASONS[state.seasonIndex]} ${state.day}日`;
    let html = '';
    if (spouseNote) {
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fce7f3;border-color:#f472b6;">${spouseNote}</div>`;
    }
    if (seasonChanged) {
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fef3c7;border-color:#f59e0b;">🌸 季節が「${D.SEASONS[state.seasonIndex]}」に変わりました！ショップに新しい種が入荷したよ！</div>`;
    }
    if (state.day === 15) {
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fee2e2;border-color:#ef4444;">🏆 本日は「${D.SEASONS[state.seasonIndex]}の作物祭り」開催日！お祭り広場で参加しよう！</div>`;
    }
    if (shippedRows.length === 0) {
      html += `<p style="text-align:center;color:#6b4e35;margin:8px 0;">昨日の出荷はありませんでした。</p>`;
    } else {
      shippedRows.forEach(r => {
        html += `<div class="summary-row"><span>${r.name} × ${r.qty}</span><strong>+${r.val} G</strong></div>`;
      });
      html += `<div class="summary-total"><span>出荷売上</span><span>+${totalEarned.toLocaleString()} G</span></div>`;
    }
    const w = D.WEATHERS[state.weather];
    const wNote = w.autoWater ? '（畑に自動で水やりされました！）' : w.sun >= 2 ? '（太陽たっぷり！作物がよく育つよ）' : '（過ごしやすい天気）';
    html += `<div class="summary-weather">${w.icon} 今日の天気：${w.label}${wNote}</div>`;
    document.getElementById('summaryBody').innerHTML = html;
    document.getElementById('summaryModal').classList.remove('hidden');
    if (totalEarned > 0) SoundFX.coin();
    else SoundFX.morning();
  }

  // --- Modals ---
  function closeAllModals() {
    ['seedPickerModal', 'devModal', 'shopModal', 'bagModal', 'villagerModal', 'festivalModal', 'cookModal', 'bookModal', 'mapModal', 'weddingModal', 'summaryModal', 'helpModal'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
    modalOpen = false;
  }

  function openDevModal() {
    modalOpen = true;
    document.getElementById('devModalPct').textContent = `${getDevPercent()}%`;
    document.getElementById('devResidents').textContent = getActiveVillagers().length;
    document.getElementById('devGoldText').textContent = `${state.gold.toLocaleString()} G`;
    const list = document.getElementById('devList');
    list.innerHTML = '';

    Object.values(D.PROJECTS).forEach(proj => {
      const done = !!state.projects[proj.id];
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          <div style="font-size:28px;width:34px;text-align:center;">${proj.emoji}</div>
          <div>
            <div class="item-title">${proj.name}</div>
            <div class="item-meta">${proj.desc}</div>
          </div>
        </div>
        <div class="item-actions">
          ${done
            ? '<span class="upgrade-done">完成！</span>'
            : `<button class="mini-btn buildBtn" type="button" ${state.gold < proj.price ? 'disabled' : ''}>${proj.price}G</button>`
          }
        </div>
      `;
      if (!done) {
        row.querySelector('.buildBtn').addEventListener('click', () => {
          if (state.gold < proj.price) return;
          state.gold -= proj.price;
          state.projects[proj.id] = true;
          rebuildMap(state.projects);
          SoundFX.fanfare();
          pulseGold();
          showToast(`🎉 「${proj.name}」が完成した！島の発展度 ${getDevPercent()}%！`);
          updateHUD();
          openDevModal();
          saveState();
        });
      }
      list.appendChild(row);
    });
    document.getElementById('devModal').classList.remove('hidden');
  }

  function openSeedPicker() {
    modalOpen = true;
    const list = document.getElementById('seedPickerList');
    list.innerHTML = '';
    D.CROP_IDS.forEach(id => {
      const def = D.CROPS[id];
      const cnt = state.seeds[id] || 0;
      const inSeason = def.seasons.includes(state.seasonIndex);
      if (cnt === 0 && !inSeason) return;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `seed-card ${state.selectedSeed === id ? 'selected' : ''} ${cnt === 0 ? 'empty' : ''}`;
      card.innerHTML = `
        <img class="item-pixel-icon" src="${Sprites.cropIconUrl(id)}" alt="${def.name}" />
        <div class="item-title">${def.seedName}</div>
        <div class="item-meta">のこり ${cnt} こ ${inSeason ? '' : '(季節外)'}</div>
      `;
      card.addEventListener('click', () => {
        state.selectedSeed = id;
        state.tool = 'seed';
        SoundFX.click();
        updateHUD();
        closeAllModals();
        saveState();
      });
      list.appendChild(card);
    });
    document.getElementById('seedPickerModal').classList.remove('hidden');
  }

  function openShopModal(tab = 'seeds') {
    modalOpen = true;
    currentShopTab = tab;
    document.querySelectorAll('.shop-tab').forEach(b => b.classList.toggle('active', b.dataset.shopTab === tab));
    renderShopContent();
    document.getElementById('shopModal').classList.remove('hidden');
  }

  function renderShopContent() {
    document.getElementById('shopGoldText').textContent = `${state.gold.toLocaleString()} G`;
    const list = document.getElementById('shopList');
    list.innerHTML = '';

    if (currentShopTab === 'seeds') {
      // Sort in-season seeds first
      const sorted = [...D.CROP_IDS].sort((a, b) => {
        const aIn = D.CROPS[a].seasons.includes(state.seasonIndex) ? 0 : 1;
        const bIn = D.CROPS[b].seasons.includes(state.seasonIndex) ? 0 : 1;
        return aIn - bIn;
      });
      sorted.forEach(id => {
        const def = D.CROPS[id];
        const inSeason = def.seasons.includes(state.seasonIndex);
        const owned = state.seeds[id] || 0;
        const maxVal = D.getItemValue(id, 3, false, state.wonderfuls.yellow);
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            <img class="item-pixel-icon" src="${Sprites.cropIconUrl(id)}" alt="${def.name}" />
            <div>
              <div class="item-title">${def.seedName} <span class="season-tag ${inSeason ? '' : 'off'}">${inSeason ? '今まける' : '季節外'}</span></div>
              <div class="item-meta">${def.desc} (所持:${owned})</div>
              <div class="item-meta">価値: ★1 ${def.sellPrice}G 〜 ★3 ${maxVal}G</div>
            </div>
          </div>
          <div class="item-actions">
            <button class="mini-btn buy1" type="button" ${state.gold < def.seedPrice ? 'disabled' : ''}>1こ ${def.seedPrice}G</button>
            <button class="mini-btn buy5" type="button" ${state.gold < def.seedPrice * 5 ? 'disabled' : ''}>5こ</button>
          </div>
        `;
        row.querySelector('.buy1').addEventListener('click', () => buySeed(id, 1));
        row.querySelector('.buy5').addEventListener('click', () => buySeed(id, 5));
        list.appendChild(row);
      });

      // Blue Feather (Marriage proposal item - unlocked when any villager has ♥5!)
      const hasHeart5 = Object.values(state.hearts).some(h => h >= 5);
      const hasFeather = countItemInBag('blue_feather') > 0;
      if (hasHeart5 && !state.spouse) {
        const bfRow = document.createElement('div');
        bfRow.className = 'item-row';
        bfRow.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">🪶</div>
            <div>
              <div class="item-title">青い羽根</div>
              <div class="item-meta">♥5の住人に渡すとプロポーズできる伝説の羽根！</div>
            </div>
          </div>
          <div class="item-actions">
            ${hasFeather
              ? '<span class="upgrade-done">所持中</span>'
              : `<button class="mini-btn buyBF" type="button" ${state.gold < D.BLUE_FEATHER_PRICE ? 'disabled' : ''}>${D.BLUE_FEATHER_PRICE}G</button>`
            }
          </div>
        `;
        if (!hasFeather) {
          bfRow.querySelector('.buyBF').addEventListener('click', () => {
            if (state.gold < D.BLUE_FEATHER_PRICE) return;
            state.gold -= D.BLUE_FEATHER_PRICE;
            state.bag[makeItemKey('blue_feather', 1)] = 1;
            SoundFX.fanfare();
            pulseGold();
            showToast('🪶 青い羽根を手に入れた！♥5の住人に渡そう！');
            updateHUD();
            renderShopContent();
            saveState();
          });
        }
        list.appendChild(bfRow);
      }
      return;
    }

    if (currentShopTab === 'items') {
      // Fertilizer
      const fRow = document.createElement('div');
      fRow.className = 'item-row';
      fRow.innerHTML = `
        <div class="item-info">
          <div style="font-size:26px;width:34px;text-align:center;">✨</div>
          <div>
            <div class="item-title">ひりょう <small>(所持:${state.fertilizer})</small></div>
            <div class="item-meta">畑にまくと作物の出来栄え(★)が大幅UP！</div>
          </div>
        </div>
        <div class="item-actions">
          <button class="mini-btn b1" type="button" ${state.gold < D.FERTILIZER_PRICE ? 'disabled' : ''}>1こ ${D.FERTILIZER_PRICE}G</button>
          <button class="mini-btn b5" type="button" ${state.gold < D.FERTILIZER_PRICE * 5 ? 'disabled' : ''}>5こ</button>
        </div>
      `;
      fRow.querySelector('.b1').addEventListener('click', () => buySupply('fertilizer', 1, D.FERTILIZER_PRICE));
      fRow.querySelector('.b5').addEventListener('click', () => buySupply('fertilizer', 5, D.FERTILIZER_PRICE));
      list.appendChild(fRow);

      // Animal Feed
      const feedRow = document.createElement('div');
      feedRow.className = 'item-row';
      feedRow.innerHTML = `
        <div class="item-info">
          <div style="font-size:26px;width:34px;text-align:center;">🌾</div>
          <div>
            <div class="item-title">動物のエサ <small>(所持:${state.feed})</small></div>
            <div class="item-meta">ニワトリ・ウシにあげるエサ</div>
          </div>
        </div>
        <div class="item-actions">
          <button class="mini-btn f5" type="button" ${state.gold < D.FEED_PRICE * 5 ? 'disabled' : ''}>5こ ${D.FEED_PRICE * 5}G</button>
        </div>
      `;
      feedRow.querySelector('.f5').addEventListener('click', () => buySupply('feed', 5, D.FEED_PRICE));
      list.appendChild(feedRow);

      // Wonderfuls (すてき)
      Object.values(D.WONDERFULS).forEach(w => {
        const owned = !!state.wonderfuls[w.id];
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">${w.emoji}</div>
            <div>
              <div class="item-title">${w.name}</div>
              <div class="item-meta">${w.desc}</div>
            </div>
          </div>
          <div class="item-actions">
            ${owned
              ? '<span class="upgrade-done">装着中</span>'
              : `<button class="mini-btn buyW" type="button" ${state.gold < w.price ? 'disabled' : ''}>${w.price}G</button>`
            }
          </div>
        `;
        if (!owned) {
          row.querySelector('.buyW').addEventListener('click', () => {
            if (state.gold < w.price) return;
            state.gold -= w.price;
            state.wonderfuls[w.id] = true;
            if (w.id === 'red' || w.id === 'blue') state.water = getMaxWater();
            SoundFX.fanfare();
            pulseGold();
            showToast(`${w.emoji} ${w.name}を道具に装着した！`);
            updateHUD();
            renderShopContent();
            saveState();
          });
        }
        list.appendChild(row);
      });

      // Blue Feather (Marriage proposal item - unlocked when any villager has ♥5!)
      const hasHeart5 = Object.values(state.hearts).some(h => h >= 5);
      const hasFeather = countItemInBag('blue_feather') > 0;
      if (hasHeart5 && !state.spouse) {
        const bfRow = document.createElement('div');
        bfRow.className = 'item-row';
        bfRow.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">🪶</div>
            <div>
              <div class="item-title">青い羽根</div>
              <div class="item-meta">♥5の住人に渡すとプロポーズできる伝説の羽根！</div>
            </div>
          </div>
          <div class="item-actions">
            ${hasFeather
              ? '<span class="upgrade-done">所持中</span>'
              : `<button class="mini-btn buyBF" type="button" ${state.gold < D.BLUE_FEATHER_PRICE ? 'disabled' : ''}>${D.BLUE_FEATHER_PRICE}G</button>`
            }
          </div>
        `;
        if (!hasFeather) {
          bfRow.querySelector('.buyBF').addEventListener('click', () => {
            if (state.gold < D.BLUE_FEATHER_PRICE) return;
            state.gold -= D.BLUE_FEATHER_PRICE;
            state.bag[makeItemKey('blue_feather', 1)] = 1;
            SoundFX.fanfare();
            pulseGold();
            showToast('🪶 青い羽根を手に入れた！♥5の住人に渡そう！');
            updateHUD();
            renderShopContent();
            saveState();
          });
        }
        list.appendChild(bfRow);
      }
      return;
    }

    if (currentShopTab === 'animals') {
      if (!state.projects.barn) {
        list.innerHTML = `<p style="text-align:center;color:#6b4e35;margin:18px 0;">動物を飼うには、まず右上の<strong>🔨開拓</strong>から<br><strong>「動物小屋を建てる（600G）」</strong>を完成させよう！</p>`;
        return;
      }
      Object.values(D.ANIMALS).forEach(a => {
        const count = state.animals.filter(x => x.type === a.id).length;
        const maxReached = state.animals.length >= 6;
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            <div style="font-size:28px;width:34px;text-align:center;">${a.emoji}</div>
            <div>
              <div class="item-title">${a.name} <small>(飼育:${count}匹)</small></div>
              <div class="item-meta">${a.desc}</div>
            </div>
          </div>
          <div class="item-actions">
            <button class="mini-btn buyA" type="button" ${(state.gold < a.price || maxReached) ? 'disabled' : ''}>${maxReached ? '満員' : a.price + 'G'}</button>
          </div>
        `;
        if (!maxReached) {
          row.querySelector('.buyA').addEventListener('click', () => {
            if (state.gold < a.price) return;
            state.gold -= a.price;
            state.animals.push({
              uid: Date.now() + Math.random(),
              type: a.id,
              x: (12.5 + Math.random() * 2) * TILE,
              y: (4.2 + Math.random() * 1.2) * TILE,
              hearts: 1,
              petted: false,
              fed: false,
              hasProduct: false
            });
            SoundFX.pet();
            pulseGold();
            showToast(`${a.emoji} ${a.name}が牧場に仲間入りした！`);
            updateHUD();
            renderShopContent();
            saveState();
          });
        }
        list.appendChild(row);
      });

      // Blue Feather (Marriage proposal item - unlocked when any villager has ♥5!)
      const hasHeart5 = Object.values(state.hearts).some(h => h >= 5);
      const hasFeather = countItemInBag('blue_feather') > 0;
      if (hasHeart5 && !state.spouse) {
        const bfRow = document.createElement('div');
        bfRow.className = 'item-row';
        bfRow.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">🪶</div>
            <div>
              <div class="item-title">青い羽根</div>
              <div class="item-meta">♥5の住人に渡すとプロポーズできる伝説の羽根！</div>
            </div>
          </div>
          <div class="item-actions">
            ${hasFeather
              ? '<span class="upgrade-done">所持中</span>'
              : `<button class="mini-btn buyBF" type="button" ${state.gold < D.BLUE_FEATHER_PRICE ? 'disabled' : ''}>${D.BLUE_FEATHER_PRICE}G</button>`
            }
          </div>
        `;
        if (!hasFeather) {
          bfRow.querySelector('.buyBF').addEventListener('click', () => {
            if (state.gold < D.BLUE_FEATHER_PRICE) return;
            state.gold -= D.BLUE_FEATHER_PRICE;
            state.bag[makeItemKey('blue_feather', 1)] = 1;
            SoundFX.fanfare();
            pulseGold();
            showToast('🪶 青い羽根を手に入れた！♥5の住人に渡そう！');
            updateHUD();
            renderShopContent();
            saveState();
          });
        }
        list.appendChild(bfRow);
      }
      return;
    }

    // Sell Tab
    const entries = getSortedItemEntries(state.bag);
    if (entries.length === 0) {
      list.innerHTML = `<p style="text-align:center;color:#6b4e35;margin:18px 0;">売れるアイテムがリュックにありません。</p>`;
      return;
    }
    let grandTotal = 0;
    entries.forEach(e => {
      const def = D.getItemDef(e.id);
      const qInfo = D.QUALITIES[e.quality];
      const unitVal = D.getItemValue(e.id, e.quality, false, state.wonderfuls.yellow);
      grandTotal += unitVal * e.qty;
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          ${renderItemIconHtml(e.id)}
          <div>
            <div class="item-title">${def.name} × ${e.qty} <span class="quality-badge q-${e.quality}">${qInfo.stars}</span></div>
            <div class="item-meta">1こ ${unitVal}G（計 ${unitVal * e.qty}G）</div>
          </div>
        </div>
        <div class="item-actions">
          <button class="mini-btn sell-btn s1" type="button">1こ売る</button>
          ${e.qty > 1 ? '<button class="mini-btn sell-btn sAll" type="button">全部</button>' : ''}
        </div>
      `;
      row.querySelector('.s1').addEventListener('click', () => sellItem(e.key, 1));
      if (e.qty > 1) row.querySelector('.sAll').addEventListener('click', () => sellItem(e.key, e.qty));
      list.appendChild(row);
    });
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'primary-btn sell-btn';
    allBtn.textContent = `💰 すべて売る（+${grandTotal.toLocaleString()} G）`;
    allBtn.addEventListener('click', () => {
      entries.forEach(e => { delete state.bag[e.key]; });
      state.gold += grandTotal;
      state.stats.totalEarned = (state.stats.totalEarned || 0) + grandTotal;
      SoundFX.coin();
      pulseGold();
      showToast(`まとめて +${grandTotal.toLocaleString()}G で売却！`);
      updateHUD();
      renderShopContent();
      saveState();
    });
    list.appendChild(allBtn);
  }

  function buySeed(id, qty) {
    const cost = D.CROPS[id].seedPrice * qty;
    if (state.gold < cost) { SoundFX.error(); return; }
    state.gold -= cost;
    state.seeds[id] = (state.seeds[id] || 0) + qty;
    state.selectedSeed = id;
    SoundFX.coin();
    pulseGold();
    updateHUD();
    renderShopContent();
    saveState();
  }

  function buySupply(field, qty, unitPrice) {
    const cost = unitPrice * qty;
    if (state.gold < cost) { SoundFX.error(); return; }
    state.gold -= cost;
    state[field] += qty;
    SoundFX.coin();
    pulseGold();
    updateHUD();
    renderShopContent();
    saveState();
  }

  function sellItem(itemKey, qtyToSell) {
    const owned = state.bag[itemKey] || 0;
    const qty = Math.min(owned, qtyToSell);
    if (qty <= 0) return;
    const { id, quality } = parseItemKey(itemKey);
    const earned = qty * D.getItemValue(id, quality, false, state.wonderfuls.yellow);
    state.bag[itemKey] = owned - qty;
    if (state.bag[itemKey] <= 0) delete state.bag[itemKey];
    state.gold += earned;
    state.stats.totalEarned = (state.stats.totalEarned || 0) + earned;
    SoundFX.coin();
    pulseGold();
    updateHUD();
    renderShopContent();
    saveState();
  }

  function openBagModal(nearBin = false) {
    modalOpen = true;
    document.getElementById('pendingShipText').textContent = `${getPendingShipGold().toLocaleString()} G`;
    document.getElementById('bagFeedText').textContent = state.feed;
    const list = document.getElementById('bagList');
    list.innerHTML = '';

    const f = getFacingTile();
    const isNearBin = nearBin || (staticMap[f.ty] && staticMap[f.ty][f.tx] === 'bin');
    const entries = getSortedItemEntries(state.bag);

    if (entries.length === 0) {
      list.innerHTML = `<p style="text-align:center;color:#6b4e35;margin:16px 0;">リュックは空です。<br>作物・野草・魚・鉱石を集めよう！</p>`;
    } else {
      entries.forEach(e => {
        const def = D.getItemDef(e.id);
        const qInfo = D.QUALITIES[e.quality];
        const unitVal = D.getItemValue(e.id, e.quality, false, state.wonderfuls.yellow);
        const edible = (def.eatStamina || 0) > 0 || (def.eatFull || 0) > 0;
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(e.id)}
            <div>
              <div class="item-title">${def.name} × ${e.qty} <span class="quality-badge q-${e.quality}">${qInfo.stars}</span></div>
              <div class="item-meta">売値 ${unitVal}G ${edible ? `/ ❤️+${def.eatStamina} 🍙+${def.eatFull}` : ''}</div>
            </div>
          </div>
          <div class="item-actions">
            ${edible ? '<button class="mini-btn eat-btn eatBtn" type="button">食べる</button>' : ''}
          </div>
        `;
        if (edible) row.querySelector('.eatBtn').addEventListener('click', () => eatItemFromBag(e.key));
        list.appendChild(row);
      });
    }

    document.getElementById('shipAllBtn').classList.toggle('hidden', !(entries.length > 0 && isNearBin));
    document.getElementById('bagModal').classList.remove('hidden');
  }

  // --- Villager Modal ---
  function openVillagerModal(v) {
    modalOpen = true;
    if (!state.talkedToday[v.id]) {
      state.talkedToday[v.id] = true;
      state.hearts[v.id] = Math.min(5, (state.hearts[v.id] || 0) + 0.5);
      saveState();
    }
    const hearts = Math.floor(state.hearts[v.id] || 0);
    document.getElementById('villagerName').textContent = `💬 ${v.name}`;
    document.getElementById('villagerRole').textContent = v.role;
    document.getElementById('villagerHearts').textContent = `${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)} (${hearts}/5)`;

    const line = v.lines[(state.day + hearts) % v.lines.length];
    document.getElementById('villagerSpeech').textContent = `「${line}」`;

    const giftList = document.getElementById('villagerGiftList');
    giftList.innerHTML = '';

    // Marriage Proposal Button if ♥5 and holding Blue Feather!
    if (hearts >= 5 && !state.spouse && countItemInBag('blue_feather') > 0) {
      const propBtn = document.createElement('button');
      propBtn.type = 'button';
      propBtn.className = 'primary-btn';
      propBtn.style.background = 'linear-gradient(180deg, #f472b6, #db2777)';
      propBtn.style.boxShadow = '0 3px 0 #9d174d';
      propBtn.textContent = `💍 ${v.name}に「青い羽根」でプロポーズする！`;
      propBtn.addEventListener('click', () => {
        consumeItemFromBag('blue_feather', 1);
        state.spouse = v.id;
        closeAllModals();
        openWeddingModal(v);
        updateHUD();
        saveState();
      });
      giftList.appendChild(propBtn);
    }

    if (state.giftedToday[v.id]) {
      giftList.innerHTML = `<p style="font-size:12px;color:#6b4e35;text-align:center;">今日はもうプレゼントを渡したよ！</p>`;
    } else {
      const entries = getSortedItemEntries(state.bag);
      if (entries.length === 0) {
        giftList.innerHTML = `<p style="font-size:12px;color:#6b4e35;text-align:center;">渡せるアイテムがリュックにありません。</p>`;
      } else {
        entries.slice(0, 6).forEach(e => {
          const def = D.getItemDef(e.id);
          const row = document.createElement('div');
          row.className = 'item-row';
          row.innerHTML = `
            <div class="item-info">
              ${renderItemIconHtml(e.id)}
              <div class="item-title">${def.name} × ${e.qty}</div>
            </div>
            <button class="mini-btn giftBtn" type="button">渡す</button>
          `;
          row.querySelector('.giftBtn').addEventListener('click', () => {
            state.bag[e.key]--;
            if (state.bag[e.key] <= 0) delete state.bag[e.key];
            state.giftedToday[v.id] = true;
            const isFav = v.favorites.includes(e.id);
            state.hearts[v.id] = Math.min(5, (state.hearts[v.id] || 0) + (isFav ? 1.5 : 0.5));
            SoundFX.pet();
            showToast(isFav ? `💖 ${v.name}「うわっ、大好物だ！ありがとう！」` : `😊 ${v.name}「ありがとう！」`);
            updateHUD();
            saveState();
            openVillagerModal(v);
          });
          giftList.appendChild(row);
        });
      }
    }
    document.getElementById('villagerModal').classList.remove('hidden');
  }

  // --- Crop Festival Modal (Day 15) ---
  function openFestivalModal() {
    modalOpen = true;
    document.getElementById('festivalTitle').textContent = `🏆 ${D.SEASONS[state.seasonIndex]}の作物祭り`;
    const body = document.getElementById('festivalBody');
    body.innerHTML = '';

    const cropEntries = getSortedItemEntries(state.bag).filter(e => !!D.CROPS[e.id]);
    if (cropEntries.length === 0) {
      body.innerHTML = `<p style="text-align:center;color:#6b4e35;">出品できる作物がリュックにありません。<br>育てた作物を収穫して持ってこよう！</p>`;
    } else {
      const intro = document.createElement('p');
      intro.style.fontSize = '13px';
      intro.textContent = '自慢の作物を1つ出品しよう！★3の極上作物なら優勝間違いなし！';
      body.appendChild(intro);

      cropEntries.forEach(e => {
        const def = D.CROPS[e.id];
        const qInfo = D.QUALITIES[e.quality];
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(e.id)}
            <div class="item-title">${def.name} <span class="quality-badge q-${e.quality}">${qInfo.stars} ${qInfo.label}</span></div>
          </div>
          <button class="mini-btn subBtn" type="button">出品！</button>
        `;
        row.querySelector('.subBtn').addEventListener('click', () => {
          state.bag[e.key]--;
          if (state.bag[e.key] <= 0) delete state.bag[e.key];
          state.festivalDoneSeason = state.seasonIndex;
          const plazaBonus = state.projects.plaza ? 300 : 0;
          let prize = 100 + plazaBonus;
          let rankMsg = '3位入賞！';
          if (e.quality === 3) {
            prize = 500 + plazaBonus;
            rankMsg = '🥇 堂々の優勝！！';
            SoundFX.fanfare();
          } else if (e.quality === 2) {
            prize = 250 + plazaBonus;
            rankMsg = '🥈 準優勝！おしい！';
            SoundFX.coin();
          } else {
            SoundFX.morning();
          }
          state.gold += prize;
          pulseGold();
          updateHUD();
          saveState();
          body.innerHTML = `
            <div style="text-align:center;padding:12px 0;">
              <div style="font-size:22px;font-weight:800;margin-bottom:8px;">${rankMsg}</div>
              <p>賞金 <strong>+${prize.toLocaleString()} G</strong> を獲得しました！</p>
            </div>
          `;
        });
        body.appendChild(row);
      });
    }
    document.getElementById('festivalModal').classList.remove('hidden');
  }

  // --- Wedding Celebration Modal ---
  function openWeddingModal(v) {
    modalOpen = true;
    SoundFX.wedding();
    document.getElementById('weddingBody').innerHTML = `
      <div style="font-size:36px;margin-bottom:8px;">💐💍💖</div>
      <p style="font-size:16px;font-weight:800;margin:0 0 8px;">${v.name} と結婚しました！</p>
      <p style="font-size:13px;color:#6b4e35;">
        「青い羽根を受け取ってくれてありがとう！<br>
        これからもふたりで、そよかぜ島をもっと素敵な島にしようね！」
      </p>
      <p style="font-size:12px;color:#be185d;font-weight:700;">※毎朝パートナーが声をかけてくれ、時々手作り料理も作ってくれます♪</p>
    `;
    document.getElementById('weddingModal').classList.remove('hidden');
  }

  // --- Cooking Modal ---
  function openCookModal() {
    modalOpen = true;
    const list = document.getElementById('cookList');
    list.innerHTML = '';

    D.RECIPES.forEach(rec => {
      const dish = D.ITEMS[rec.id];
      const canCook = rec.ingredients.every(ing => countItemInBag(ing.id) >= ing.qty);
      const ingHtml = rec.ingredients.map(ing => {
        const have = countItemInBag(ing.id);
        const iDef = D.getItemDef(ing.id);
        return `<span class="${have >= ing.qty ? 'ing-ok' : 'ing-ng'}">${iDef ? iDef.name : ing.id} ${have}/${ing.qty}</span>`;
      }).join(' + ');

      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          <div style="font-size:28px;width:34px;text-align:center;">${dish.emoji}</div>
          <div>
            <div class="item-title">${dish.name} <small>(売値 ${dish.sellPrice}G)</small></div>
            <div class="item-meta">材料: ${ingHtml}</div>
            <div class="item-meta">効果: ❤️+${dish.eatStamina} 🍙+${dish.eatFull}</div>
          </div>
        </div>
        <div class="item-actions">
          <button class="mini-btn cookBtn" type="button" ${canCook ? '' : 'disabled'}>つくる</button>
        </div>
      `;
      if (canCook) {
        row.querySelector('.cookBtn').addEventListener('click', () => {
          rec.ingredients.forEach(ing => consumeItemFromBag(ing.id, ing.qty));
          const q = state.wonderfuls.yellow ? 3 : 2;
          const k = makeItemKey(rec.id, q);
          state.bag[k] = (state.bag[k] || 0) + 1;
          recordDiscovery(rec.id);
          state.stats.cooked = (state.stats.cooked || 0) + 1;
          SoundFX.cook();
          showToast(`🍳 ${dish.name} をつくった！`);
          updateHUD();
          openCookModal();
          saveState();
        });
      }
      list.appendChild(row);
    });
    document.getElementById('cookModal').classList.remove('hidden');
  }

  // --- Encyclopedia & Achievements Modal ---
  function openBookModal(tab = 'achievements') {
    modalOpen = true;
    currentBookTab = tab;
    document.querySelectorAll('[data-book-tab]').forEach(b => b.classList.toggle('active', b.dataset.bookTab === tab));
    renderBookContent();
    document.getElementById('bookModal').classList.remove('hidden');
  }

  function renderBookContent() {
    const subbar = document.getElementById('bookSubbar');
    const list = document.getElementById('bookList');
    list.innerHTML = '';

    if (currentBookTab === 'achievements') {
      const doneCount = D.ACHIEVEMENTS.filter(a => state.claimedAchievements[a.id]).length;
      subbar.innerHTML = `達成済み: <strong>${doneCount} / ${D.ACHIEVEMENTS.length}</strong>`;
      D.ACHIEVEMENTS.forEach(ach => {
        const claimed = !!state.claimedAchievements[ach.id];
        const unlocked = ach.check(state);
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">${ach.emoji}</div>
            <div>
              <div class="item-title">${ach.name}</div>
              <div class="item-meta">${ach.desc}</div>
            </div>
          </div>
          <div class="item-actions">
            ${claimed
              ? '<span class="upgrade-done">受取済</span>'
              : unlocked
                ? `<button class="mini-btn sell-btn claimBtn" type="button">+${ach.reward}G</button>`
                : `<span style="font-size:11px;color:#8c6e50;">報酬 ${ach.reward}G</span>`
            }
          </div>
        `;
        if (!claimed && unlocked) {
          row.querySelector('.claimBtn').addEventListener('click', () => {
            state.claimedAchievements[ach.id] = true;
            state.gold += ach.reward;
            state.stats.totalEarned = (state.stats.totalEarned || 0) + ach.reward;
            SoundFX.fanfare();
            pulseGold();
            showToast(`🏆 実績「${ach.name}」達成！ +${ach.reward}G`);
            updateHUD();
            renderBookContent();
            saveState();
          });
        }
        list.appendChild(row);
      });
      return;
    }

    // Encyclopedia tab
    const allIds = D.ALL_ENCYCLOPEDIA_IDS;
    const foundCount = allIds.filter(id => state.discovered[id]).length;
    const pct = Math.round((foundCount / allIds.length) * 100);
    subbar.innerHTML = `アイテム図鑑 発見率: <strong>${pct}%</strong>（${foundCount} / ${allIds.length}）`;

    const grid = document.createElement('div');
    grid.className = 'ency-grid';
    allIds.forEach(id => {
      const found = !!state.discovered[id];
      const def = D.getItemDef(id);
      const cell = document.createElement('div');
      cell.className = `ency-cell ${found ? '' : 'locked'}`;
      cell.innerHTML = found
        ? `${renderItemIconHtml(id)}<div class="ency-name">${def.name}</div>`
        : `<div style="font-size:22px;opacity:0.4;">❓</div><div class="ency-name">？？？</div>`;
      grid.appendChild(cell);
    });
    list.appendChild(grid);
  }

  // --- Minimap Modal ---
  function openMapModal() {
    modalOpen = true;
    const mc = document.getElementById('minimapCanvas');
    const mctx = mc.getContext('2d');
    const S = 10;
    mctx.clearRect(0, 0, mc.width, mc.height);

    const pal = (Sprites.palettes && Sprites.palettes[state.seasonIndex]) || { base: '#7cb548', waterMid: '#3a91c2', treeDark: '#357031' };
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const t = staticMap[y][x];
        let col = pal.base;
        if (t === 'water') col = pal.waterMid;
        else if (t === 'bridge' || t === 'pier') col = '#b57a44';
        else if (t === 'broken_bridge') col = '#c94132';
        else if (t === 'path') col = '#d4a66a';
        else if (t === 'plaza') col = '#dfd0b8';
        else if (t === 'house' || t === 'door') col = '#b84c2f';
        else if (t === 'bin') col = '#cf8f52';
        else if (t === 'shop') col = '#c94132';
        else if (t === 'barn') col = '#a12a22';
        else if (t === 'mine') col = '#615d5a';
        else if (t === 'tree' || t === 'fence') col = pal.treeDark;
        else if (t === 'rock') col = '#858e99';
        if (state.plots[`${x},${y}`] && state.plots[`${x},${y}`].tilled) col = '#89562b';
        mctx.fillStyle = col;
        mctx.fillRect(x * S, y * S, S, S);
      }
    }
    // Villagers (yellow)
    mctx.fillStyle = '#fde047';
    getActiveVillagers().forEach(v => mctx.fillRect(v.tx * S + 2, v.ty * S + 2, 6, 6));
    // Player (red with white border)
    const pt = getPlayerTile();
    mctx.fillStyle = '#fff';
    mctx.fillRect(pt.tx * S + 1, pt.ty * S + 1, 8, 8);
    mctx.fillStyle = '#ef4444';
    mctx.fillRect(pt.tx * S + 2, pt.ty * S + 2, 6, 6);

    document.getElementById('mapModal').classList.remove('hidden');
  }

  // --- HUD Update ---
  function formatClock(mins) {
    const h = Math.floor(mins / 60) % 24;
    const m = Math.floor((mins % 60) / 10) * 10;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function updateHUD() {
    elDate.textContent = `${state.year}年目 ${D.SEASONS[state.seasonIndex]} ${state.day}日`;
    if (elClock) elClock.textContent = formatClock(state.timeMinutes || 360);
    elWeather.textContent = D.WEATHERS[state.weather].icon;
    elDev.textContent = `${getDevPercent()}%`;
    if (elAchDot) elAchDot.classList.toggle('hidden', !hasUnclaimedAchievement());
    elGold.textContent = state.gold.toLocaleString();
    elStaminaFill.style.width = `${(state.stamina / MAX_STAMINA) * 100}%`;
    elStaminaText.textContent = Math.round(state.stamina);
    elFullnessFill.style.width = `${(state.fullness / MAX_FULLNESS) * 100}%`;
    elFullnessText.textContent = Math.round(state.fullness);
    elWaterFill.style.width = `${(state.water / getMaxWater()) * 100}%`;

    const curSeed = D.CROPS[state.selectedSeed] || D.CROPS.turnip;
    elSeedSlotName.textContent = curSeed.seedName;
    elSeedSlotCount.textContent = state.seeds[curSeed.id] || 0;
    elFertSlotCount.textContent = state.fertilizer;

    if (state.wonderfuls.blue) {
      elHoeRangeBadge.textContent = '9マス';
      elHoeRangeBadge.classList.remove('hidden');
    } else if (state.wonderfuls.red) {
      elHoeRangeBadge.textContent = '3マス';
      elHoeRangeBadge.classList.remove('hidden');
    } else {
      elHoeRangeBadge.classList.add('hidden');
    }

    const bagCount = getBagTotalCount();
    elBagCountBadge.textContent = bagCount;
    elBagCountBadge.classList.toggle('hidden', bagCount === 0);

    document.querySelectorAll('#hotbar .slot[data-tool]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === state.tool);
    });
    updateContextUI();
  }

  // --- Controls ---
  function setupControls() {
    document.querySelectorAll('#hotbar .slot').forEach(btn => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool;
        SoundFX.click();
        if (tool === 'bag') { openBagModal(false); return; }
        if (tool === 'seed' && state.tool === 'seed') { openSeedPicker(); return; }
        state.tool = tool;
        updateHUD();
        saveState();
      });
    });

    document.getElementById('devHudBtn').addEventListener('click', () => { SoundFX.click(); openDevModal(); });
    document.getElementById('shopHudBtn').addEventListener('click', () => { SoundFX.click(); openShopModal('seeds'); });
    document.getElementById('cookDockBtn').addEventListener('click', () => { SoundFX.click(); openCookModal(); });
    document.getElementById('bookDockBtn').addEventListener('click', () => { SoundFX.click(); openBookModal('achievements'); });
    document.getElementById('mapDockBtn').addEventListener('click', () => { SoundFX.click(); openMapModal(); });
    document.getElementById('bgmDockBtn').addEventListener('click', () => {
      const on = SoundFX.toggleBgm();
      const btn = document.getElementById('bgmDockBtn');
      btn.classList.toggle('off', !on);
      showToast(on ? '🎵 BGMオン' : '🎵 BGMオフ');
    });
    document.querySelectorAll('[data-book-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentBookTab = btn.dataset.bookTab;
        document.querySelectorAll('[data-book-tab]').forEach(b => b.classList.toggle('active', b === btn));
        renderBookContent();
      });
    });
    document.querySelectorAll('.shop-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentShopTab = btn.dataset.shopTab;
        document.querySelectorAll('.shop-tab').forEach(b => b.classList.toggle('active', b === btn));
        renderShopContent();
      });
    });

    elActionBtn.addEventListener('pointerdown', e => {
      e.preventDefault();
      elActionBtn.classList.add('pressed');
      performAction();
    });
    const rel = () => elActionBtn.classList.remove('pressed');
    elActionBtn.addEventListener('pointerup', rel);
    elActionBtn.addEventListener('pointercancel', rel);
    elActionBtn.addEventListener('pointerleave', rel);

    // Virtual Joystick
    const joyZone = document.getElementById('joystickZone');
    const joyKnob = document.getElementById('joystickKnob');
    const maxR = 34;
    function updateJoy(cx, cy) {
      const rect = joyZone.getBoundingClientRect();
      let dx = cx - (rect.left + rect.width / 2);
      let dy = cy - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      if (dist > 7) { joy.dx = dx / maxR; joy.dy = dy / maxR; tapTarget = null; }
      else { joy.dx = 0; joy.dy = 0; }
    }
    joyZone.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (fishing) endFishing();
      joy.active = true; joy.pointerId = e.pointerId;
      joyZone.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    joyZone.addEventListener('pointermove', e => {
      if (joy.active && e.pointerId === joy.pointerId) updateJoy(e.clientX, e.clientY);
    });
    const endJoy = e => {
      if (e.pointerId !== joy.pointerId) return;
      joy.active = false; joy.pointerId = null; joy.dx = 0; joy.dy = 0;
      joyKnob.style.transform = 'translate(0px, 0px)';
    };
    joyZone.addEventListener('pointerup', endJoy);
    joyZone.addEventListener('pointercancel', endJoy);

    // Tap-to-walk / Tap-to-act
    canvas.addEventListener('pointerdown', e => {
      if (modalOpen || isSleeping) return;
      if (fishing) { handleFishingTap(); return; }
      const rect = canvas.getBoundingClientRect();
      const wx = (e.clientX - rect.left) / scale + camX;
      const wy = (e.clientY - rect.top) / scale + camY;
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;

      const pTile = getPlayerTile();
      const distTiles = Math.abs(tx - pTile.tx) + Math.abs(ty - pTile.ty);
      if (tx !== pTile.tx || ty !== pTile.ty) {
        if (Math.abs(tx - pTile.tx) >= Math.abs(ty - pTile.ty)) state.player.dir = tx > pTile.tx ? 'right' : 'left';
        else state.player.dir = ty > pTile.ty ? 'down' : 'up';
      }
      if (distTiles <= 1) {
        tapTarget = null;
        performAction({ tx, ty });
        updateContextUI();
      } else {
        const stopAdj = isSolid(tx, ty) || isFarmable(tx, ty) || !!findHerbAt(tx, ty) || !!findAnimalNear(tx, ty);
        tapTarget = { x: tx * TILE + 8, y: ty * TILE + 8, tx, ty, stopDist: stopAdj ? TILE * 1.15 : 4, interact: stopAdj };
      }
    });

    window.addEventListener('keydown', e => {
      if (modalOpen) { if (e.key === 'Escape') closeAllModals(); return; }
      keys[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'z') { e.preventDefault(); performAction(); }
      else if (e.key === '1') { state.tool = 'hoe'; updateHUD(); }
      else if (e.key === '2') { state.tool = 'water'; updateHUD(); }
      else if (e.key === '3') { state.tool = 'seed'; updateHUD(); }
      else if (e.key === '4') { state.tool = 'fertilizer'; updateHUD(); }
    });
    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

    document.getElementById('muteBtn').addEventListener('click', () => {
      document.getElementById('muteBtn').textContent = SoundFX.toggleMute() ? '🔇' : '🔊';
    });
    document.getElementById('helpBtn').addEventListener('click', () => {
      SoundFX.click(); modalOpen = true;
      document.getElementById('helpModal').classList.remove('hidden');
    });
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => { SoundFX.click(); closeAllModals(); });
    });
    document.getElementById('shipAllBtn').addEventListener('click', () => {
      shipAllFromBag(state.player.x, state.player.y);
      closeAllModals();
    });
    document.getElementById('nextDayBtn').addEventListener('click', () => {
      SoundFX.click(); closeAllModals();
      elFadeCurtain.classList.remove('active');
      isSleeping = false;
    });
    document.getElementById('resetSaveBtn').addEventListener('click', () => {
      if (confirm('セーブデータを消して最初から遊びますか？')) {
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem(OLD_SAVE_KEY);
        state = createInitialState();
        rebuildMap(state.projects);
        spawnDailyHerbs();
        saveState();
        updateHUD();
        closeAllModals();
        showToast('データを初期化しました！');
      }
    });
  }

  // --- Update Loop ---
  function tryMove(dx, dy) {
    const r = 4.5;
    const canStand = (cx, cy) => [
      [cx - r, cy - r + 2], [cx + r, cy - r + 2], [cx - r, cy + r], [cx + r, cy + r]
    ].every(([px, py]) => !isSolid(Math.floor(px / TILE), Math.floor(py / TILE)));

    let moved = false;
    if (dx !== 0 && canStand(state.player.x + dx, state.player.y)) { state.player.x += dx; moved = true; }
    if (dy !== 0 && canStand(state.player.x, state.player.y + dy)) { state.player.y += dy; moved = true; }
    return moved;
  }

  function update(dt) {
    animTime += dt;
    if (actionSwing > 0) actionSwing = Math.max(0, actionSwing - dt);

    // Gentle animal & pet dog roaming
    state.animals.forEach((a, idx) => {
      if (Math.sin(animTime * 0.7 + idx * 2.1) > 0.6) {
        a.x = Math.max(12.2 * TILE, Math.min(14.7 * TILE, a.x + Math.cos(animTime + idx) * 6 * dt));
        a.y = Math.max(3.6 * TILE, Math.min(5.6 * TILE, a.y + Math.sin(animTime * 1.3 + idx) * 5 * dt));
      }
    });
    if (state.dog && Math.sin(animTime * 0.9) > 0.5) {
      state.dog.x = Math.max(2.2 * TILE, Math.min(5.4 * TILE, state.dog.x + Math.cos(animTime * 0.8) * 7 * dt));
      state.dog.y = Math.max(4.2 * TILE, Math.min(5.3 * TILE, state.dog.y + Math.sin(animTime * 1.1) * 4 * dt));
    }

    // In-game clock progression (+10 mins every 4.5s while playing)
    if (!modalOpen && !isSleeping) {
      clockAccum += dt;
      if (clockAccum >= 4.5) {
        clockAccum = 0;
        state.timeMinutes = (state.timeMinutes || 360) + 10;
        if (elClock) elClock.textContent = formatClock(state.timeMinutes);
        if (state.timeMinutes >= 1440) {
          showToast('🌙 もう深夜0時！おうちに戻って休みました');
          startSleepSequence();
        }
      }
    }

    // Fishing timer
    if (fishing) {
      fishing.timer -= dt;
      if (fishing.phase === 'wait' && fishing.timer <= 0) {
        fishing.phase = 'bite';
        fishing.timer = 1.65;
        SoundFX.bite();
        elFishingBanner.textContent = '❗ ヒット！！いまタップして引き上げろ！';
        elFishingBanner.classList.add('bite');
        updateContextUI();
      } else if (fishing.phase === 'bite' && fishing.timer <= 0) {
        SoundFX.error();
        showToast('逃げられてしまった…！');
        endFishing();
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 110 * dt; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const f = floatTexts[i];
      f.y -= 18 * dt; f.life -= dt;
      if (f.life <= 0) floatTexts.splice(i, 1);
    }

    if (state.weather === 'rainy' || state.weather === 'storm') {
      const wind = state.weather === 'storm' ? 0.6 : 0.2;
      raindrops.forEach(r => {
        r.x -= r.speed * wind * dt;
        r.y += r.speed * (state.weather === 'storm' ? 1.4 : 1) * dt;
        if (r.y > viewH) { r.y = -10; r.x = Math.random() * (viewW + 140); }
      });
    }

    // Update ambient seasonal particles (petals, fireflies, autumn leaves, snow)
    const worldWAll = MAP_W * TILE;
    const worldHAll = MAP_H * TILE;
    const isSummerNight = state.seasonIndex === 1 && (state.timeMinutes || 360) >= 1080;
    ambientParticles.forEach(ap => {
      ap.phase += dt * (isSummerNight ? 2.4 : 1.8);
      if (isSummerNight) {
        ap.x += Math.cos(ap.phase) * 5 * dt;
        ap.y += Math.sin(ap.phase * 1.3) * 4 * dt;
      } else {
        const sway = Math.sin(ap.phase) * 6;
        ap.x += (ap.vx + sway) * dt;
        ap.y += ap.vy * dt;
      }
      if (ap.x > worldWAll + 8) ap.x = -4;
      if (ap.x < -8) ap.x = worldWAll + 4;
      if (ap.y > worldHAll + 8) { ap.y = -4; ap.x = Math.random() * worldWAll; }
      if (ap.y < -8) ap.y = worldHAll + 4;
    });

    // Update cozy cottage chimney smoke
    smokeTimer += dt;
    if (smokeTimer >= 0.65) {
      smokeTimer = 0;
      chimneySmoke.push({
        x: 2 * TILE + 36.5 + (Math.random() - 0.5) * 2,
        y: 1 * TILE - 3,
        life: 2.2,
        maxLife: 2.2,
        r: 1.8
      });
    }
    for (let i = chimneySmoke.length - 1; i >= 0; i--) {
      const sm = chimneySmoke[i];
      sm.y -= 7 * dt;
      sm.x += (3.5 + Math.sin(animTime * 2 + i) * 2) * dt;
      sm.r += 1.4 * dt;
      sm.life -= dt;
      if (sm.life <= 0) chimneySmoke.splice(i, 1);
    }

    if (modalOpen || isSleeping || fishing) return;

    let vx = 0, vy = 0;
    if (keys['arrowup'] || keys['w']) vy -= 1;
    if (keys['arrowdown'] || keys['s']) vy += 1;
    if (keys['arrowleft'] || keys['a']) vx -= 1;
    if (keys['arrowright'] || keys['d']) vx += 1;
    if (joy.active && (joy.dx !== 0 || joy.dy !== 0)) { vx = joy.dx; vy = joy.dy; }

    if (vx !== 0 || vy !== 0) {
      tapTarget = null;
      const len = Math.hypot(vx, vy);
      if (len > 1) { vx /= len; vy /= len; }
    } else if (tapTarget) {
      const dx = tapTarget.x - state.player.x;
      const dy = tapTarget.y - state.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= tapTarget.stopDist) {
        const t = tapTarget; tapTarget = null;
        if (t.interact) {
          const pTile = getPlayerTile();
          if (Math.abs(t.tx - pTile.tx) >= Math.abs(t.ty - pTile.ty)) state.player.dir = t.tx > pTile.tx ? 'right' : 'left';
          else state.player.dir = t.ty > pTile.ty ? 'down' : 'up';
          performAction({ tx: t.tx, ty: t.ty });
        }
      } else { vx = dx / dist; vy = dy / dist; }
    }

    const speed = 66;
    if (vx !== 0 || vy !== 0) {
      if (Math.abs(vx) > Math.abs(vy)) state.player.dir = vx > 0 ? 'right' : 'left';
      else state.player.dir = vy > 0 ? 'down' : 'up';
      const moved = tryMove(vx * speed * dt, vy * speed * dt);
      if (!moved && tapTarget) tapTarget = null;
      walkTimer += dt;
      if (walkTimer >= 0.16) { walkTimer = 0; walkFrame = 1 - walkFrame; }
      updateContextUI();
    } else {
      walkFrame = 0;
    }

    const worldW = MAP_W * TILE, worldH = MAP_H * TILE;
    const visW = viewW / scale, visH = viewH / scale;
    camX = visW >= worldW ? -(visW - worldW) / 2 : Math.max(0, Math.min(worldW - visW, state.player.x - visW / 2));
    camY = visH >= worldH ? -(visH - worldH) / 2 : Math.max(0, Math.min(worldH - visH, state.player.y - visH / 2));
  }

  // --- Render ---
  function isWaterLike(t) {
    return t === 'water' || t === 'bridge' || t === 'broken_bridge' || t === 'pier';
  }

  function render() {
    ctx.imageSmoothingEnabled = false;
    const pal = (Sprites.palettes && Sprites.palettes[state.seasonIndex]) || {
      base: '#7cb548', dark: '#5b8f34', shore: '#c89e64', shoreDark: '#9e7544', waterFoam: '#d8f3ff'
    };
    ctx.fillStyle = state.seasonIndex === 3 ? '#7c9eb5' : state.seasonIndex === 2 ? '#755322' : '#2a5926';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-Math.floor(camX), -Math.floor(camY));

    const waterFrames = (Sprites.waterBySeason && Sprites.waterBySeason[state.seasonIndex]) || Sprites.water;
    const waterFrame = Math.abs(Math.floor(animTime * 2.2)) % waterFrames.length;
    const grassSet = Sprites.grassBySeason[state.seasonIndex];
    const treeSpr = Sprites.treeBySeason[state.seasonIndex];

    // 1. Ground & Static Floor with natural Stardew shorelines & soft path edges
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const px = x * TILE, py = y * TILE;
        const t = staticMap[y][x];
        if (t === 'path') {
          ctx.drawImage(Sprites.path, px, py);
          // Soft grass fringes where path meets grass
          ctx.fillStyle = pal.dark;
          if (y > 0 && staticMap[y - 1][x] === 'grass') {
            ctx.fillRect(px + 2, py, 3, 1); ctx.fillRect(px + 10, py, 4, 1);
          }
          if (y < MAP_H - 1 && staticMap[y + 1][x] === 'grass') {
            ctx.fillRect(px + 4, py + TILE - 1, 4, 1); ctx.fillRect(px + 12, py + TILE - 1, 3, 1);
          }
        } else if (t === 'plaza') {
          ctx.drawImage(Sprites.plaza, px, py);
        } else if (t === 'water') {
          ctx.drawImage(waterFrames[waterFrame], px, py);
          // Natural shoreline banks where water touches land
          const nLand = y > 0 && !isWaterLike(staticMap[y - 1][x]);
          const sLand = y < MAP_H - 1 && !isWaterLike(staticMap[y + 1][x]);
          const wLand = x > 0 && !isWaterLike(staticMap[y][x - 1]);
          const eLand = x < MAP_W - 1 && !isWaterLike(staticMap[y][x + 1]);
          const foamShift = Math.floor(animTime * 2 + x + y) % 2;
          if (nLand) {
            ctx.fillStyle = pal.shore; ctx.fillRect(px, py, TILE, 2);
            ctx.fillStyle = pal.shoreDark; ctx.fillRect(px, py + 2, TILE, 2);
            ctx.fillStyle = pal.waterFoam; ctx.fillRect(px + 1 + foamShift, py + 4, 5, 1); ctx.fillRect(px + 9 + foamShift, py + 4, 4, 1);
          }
          if (sLand) {
            ctx.fillStyle = pal.shore; ctx.fillRect(px, py + TILE - 2, TILE, 2);
            ctx.fillStyle = pal.shoreDark; ctx.fillRect(px, py + TILE - 3, TILE, 1);
          }
          if (wLand) {
            ctx.fillStyle = pal.shore; ctx.fillRect(px, py, 2, TILE);
            ctx.fillStyle = pal.shoreDark; ctx.fillRect(px + 2, py, 1, TILE);
            ctx.fillStyle = pal.waterFoam; ctx.fillRect(px + 3, py + 2 + foamShift * 2, 1, 5);
          }
          if (eLand) {
            ctx.fillStyle = pal.shore; ctx.fillRect(px + TILE - 2, py, 2, TILE);
            ctx.fillStyle = pal.shoreDark; ctx.fillRect(px + TILE - 3, py, 1, TILE);
          }
        } else if (t === 'bridge') {
          ctx.drawImage(Sprites.bridgeBuilt, px, py);
        } else if (t === 'broken_bridge') {
          ctx.drawImage(Sprites.bridgeBroken, px, py);
        } else if (t === 'pier') {
          ctx.drawImage(Sprites.pier, px, py);
        } else {
          ctx.drawImage(grassSet[grassVariants[y][x]], px, py);
        }

        const plot = state.plots[`${x},${y}`];
        if (plot && plot.tilled) {
          ctx.drawImage(plot.watered ? Sprites.soilWet : Sprites.soilDry, px, py);
          if (plot.fertilized) {
            ctx.fillStyle = '#f5cf5b';
            ctx.fillRect(px + 3, py + 4, 1, 1); ctx.fillRect(px + 11, py + 11, 1, 1);
            if (Math.floor(animTime * 3 + x + y) % 2 === 0) {
              ctx.fillStyle = '#fff9c4'; ctx.fillRect(px + 11, py + 4, 1, 1);
            }
          }
        }
        if (t === 'fence') ctx.drawImage(Sprites.fence, px, py);
        if (t === 'rock') ctx.drawImage(Sprites.rock, px, py);
        if (t === 'bin') ctx.drawImage(Sprites.shippingBin, px, py);
      }
    }

    // 2. Wild Herbs
    state.herbs.forEach(h => {
      const spr = Sprites.herbs[h.id];
      if (spr) ctx.drawImage(spr, h.tx * TILE, h.ty * TILE);
    });

    // 3. Stardew-style Tile Target Highlight (high-contrast corner brackets)
    const hlTiles = getToolTargetTiles();
    const pulse = 0.72 + Math.sin(animTime * 6) * 0.24;
    hlTiles.forEach(t => {
      const bx = t.tx * TILE;
      const by = t.ty * TILE;
      ctx.fillStyle = `rgba(255, 245, 180, ${0.16 * pulse})`;
      ctx.fillRect(bx + 1, by + 1, TILE - 2, TILE - 2);
      // Outer dark outline for contrast over grass & soil
      ctx.fillStyle = `rgba(58, 22, 10, ${0.85 * pulse})`;
      ctx.fillRect(bx, by, 5, 2); ctx.fillRect(bx, by, 2, 5);
      ctx.fillRect(bx + TILE - 5, by, 5, 2); ctx.fillRect(bx + TILE - 2, by, 2, 5);
      ctx.fillRect(bx, by + TILE - 2, 5, 2); ctx.fillRect(bx, by + TILE - 5, 2, 5);
      ctx.fillRect(bx + TILE - 5, by + TILE - 2, 5, 2); ctx.fillRect(bx + TILE - 2, by + TILE - 5, 2, 5);
      // Crisp Stardew red-gold inner corner brackets
      ctx.fillStyle = `rgba(235, 68, 46, ${pulse})`;
      ctx.fillRect(bx, by, 4, 1); ctx.fillRect(bx, by, 1, 4);
      ctx.fillRect(bx + TILE - 4, by, 4, 1); ctx.fillRect(bx + TILE - 1, by, 1, 4);
      ctx.fillRect(bx, by + TILE - 1, 4, 1); ctx.fillRect(bx, by + TILE - 4, 1, 4);
      ctx.fillRect(bx + TILE - 4, by + TILE - 1, 4, 1); ctx.fillRect(bx + TILE - 1, by + TILE - 4, 1, 4);
      ctx.fillStyle = `rgba(255, 238, 140, ${pulse})`;
      ctx.fillRect(bx + 1, by + 1, 2, 1);
      ctx.fillRect(bx + TILE - 3, by + 1, 2, 1);
      ctx.fillRect(bx + 1, by + TILE - 2, 2, 1);
      ctx.fillRect(bx + TILE - 3, by + TILE - 2, 2, 1);
    });

    // 4. Crops
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const plot = state.plots[`${x},${y}`];
        if (!plot || !plot.crop) continue;
        const def = D.CROPS[plot.crop.id];
        if (!def) continue;
        const ratio = plot.crop.age / def.days;
        const stage = ratio >= 1 ? 3 : ratio >= 0.55 ? 2 : ratio > 0 ? 1 : 0;
        const bob = stage === 3 ? Math.sin(animTime * 4.5 + x + y) * 0.7 : 0;
        ctx.drawImage(Sprites.crops[plot.crop.id][stage], x * TILE, y * TILE + bob);
        if (stage === 3 && Math.floor(animTime * 3 + x * 2 + y) % 3 === 0) {
          ctx.fillStyle = plot.fertilized ? '#fde047' : '#fff9c4';
          ctx.fillRect(x * TILE + 11, y * TILE + 2, 2, 2);
        }
      }
    }

    // 5. Y-Sorted Structures, Trees, Well, Villagers, Animals, Player
    const drawables = [];
    drawables.push({ sortY: 4 * TILE, draw: () => ctx.drawImage(Sprites.house, 2 * TILE, 1 * TILE - 4) });
    drawables.push({ sortY: 3 * TILE, draw: () => ctx.drawImage(Sprites.shopStall, 9 * TILE, 1.5 * TILE - 2) });
    drawables.push({ sortY: 4 * TILE, draw: () => ctx.drawImage(Sprites.mine, 19 * TILE - 2, 2 * TILE - 4) });
    drawables.push({ sortY: 8 * TILE, draw: () => ctx.drawImage(Sprites.well, 14 * TILE, 7 * TILE - 4) });
    if (state.projects.barn) {
      drawables.push({ sortY: 3 * TILE, draw: () => ctx.drawImage(Sprites.barn, 12 * TILE, 0.75 * TILE - 4) });
    }

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (staticMap[y][x] === 'tree') {
          drawables.push({
            sortY: (y + 1) * TILE,
            draw: () => ctx.drawImage(treeSpr, x * TILE - Math.floor((treeSpr.width - TILE) / 2), y * TILE - (treeSpr.height - TILE))
          });
        }
      }
    }

    // Villagers
    getActiveVillagers().forEach(v => {
      drawables.push({
        sortY: v.ty * TILE + 12,
        draw: () => {
          const spr = Sprites.villagers[v.id];
          ctx.drawImage(spr, v.tx * TILE, v.ty * TILE - (spr.height - TILE));
        }
      });
    });

    // Animals
    const aFrame = Math.floor(animTime * 2.5) % 2;
    state.animals.forEach(a => {
      drawables.push({
        sortY: a.y + 4,
        draw: () => {
          const spr = Sprites.animals[a.type][aFrame];
          ctx.drawImage(spr, Math.round(a.x - spr.width / 2), Math.round(a.y - spr.height / 2));
          if (a.hasProduct) {
            ctx.fillStyle = '#3b2212';
            ctx.fillRect(Math.round(a.x - 2), Math.round(a.y - 12 + Math.sin(animTime * 6)), 5, 5);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(Math.round(a.x - 1), Math.round(a.y - 11 + Math.sin(animTime * 6)), 3, 3);
          }
        }
      });
    });

    // Pet Dog (ポチ)
    if (state.dog) {
      drawables.push({
        sortY: state.dog.y + 4,
        draw: () => {
          const spr = Sprites.animals.dog[aFrame];
          ctx.drawImage(spr, Math.round(state.dog.x - spr.width / 2), Math.round(state.dog.y - spr.height / 2));
        }
      });
    }

    // Player
    drawables.push({
      sortY: state.player.y + 4,
      draw: () => {
        const spr = Sprites.player[state.player.dir][walkFrame];
        const swingOffset = actionSwing > 0 ? -1.5 : 0;
        ctx.drawImage(spr, Math.round(state.player.x - spr.width / 2), Math.round(state.player.y - (spr.height - 6) + swingOffset));
      }
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    drawables.forEach(d => d.draw());

    // Cozy Cottage Chimney Smoke
    chimneySmoke.forEach(sm => {
      const alpha = Math.max(0, (sm.life / sm.maxLife) * 0.55);
      ctx.fillStyle = `rgba(255, 250, 240, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Seasonal Ambient Particles (Sakura petals, Summer pollen/fireflies, Autumn leaves, Winter snow)
    const mins = state.timeMinutes || 360;
    const isSummerNight = state.seasonIndex === 1 && mins >= 1080;
    if (state.weather !== 'storm') {
      ambientParticles.forEach((ap, idx) => {
        if (state.seasonIndex === 0) {
          // Spring cherry blossom petals
          const pxp = Math.round(ap.x), pyp = Math.round(ap.y);
          ctx.fillStyle = idx % 3 === 0 ? 'rgba(255, 236, 242, 0.92)' : 'rgba(255, 176, 198, 0.92)';
          ctx.fillRect(pxp, pyp, 2, 2);
          ctx.fillStyle = 'rgba(255, 250, 252, 0.85)';
          ctx.fillRect(pxp, pyp, 1, 1);
        } else if (state.seasonIndex === 1) {
          if (isSummerNight) {
            // Glowing summer fireflies
            const glow = 0.35 + Math.max(0, Math.sin(ap.phase * 2)) * 0.65;
            ctx.fillStyle = `rgba(220, 255, 110, ${glow})`;
            ctx.fillRect(Math.round(ap.x), Math.round(ap.y), 2, 2);
          } else {
            // Soft sunlit pollen / dandelion fluff
            ctx.fillStyle = 'rgba(255, 250, 210, 0.55)';
            ctx.fillRect(Math.round(ap.x), Math.round(ap.y), 1, 1);
          }
        } else if (state.seasonIndex === 2) {
          // Autumn swirling maple leaves
          ctx.fillStyle = idx % 3 === 0 ? '#e8682c' : idx % 3 === 1 ? '#f5b83d' : '#b83524';
          ctx.fillRect(Math.round(ap.x), Math.round(ap.y), 2, 2);
        } else {
          // Winter gentle snowfall
          ctx.fillStyle = 'rgba(245, 252, 255, 0.85)';
          ctx.fillRect(Math.round(ap.x), Math.round(ap.y), ap.size > 1.7 ? 2 : 1, ap.size > 1.7 ? 2 : 1);
        }
      });
    }

    // Fishing Bobber
    if (fishing) {
      const bobY = fishing.wy + Math.sin(animTime * (fishing.phase === 'bite' ? 24 : 5)) * (fishing.phase === 'bite' ? 2.5 : 1);
      ctx.strokeStyle = '#f3ebd8';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(state.player.x, state.player.y - 6);
      ctx.lineTo(fishing.wx, bobY);
      ctx.stroke();
      ctx.fillStyle = '#3b2212';
      ctx.fillRect(Math.round(fishing.wx - 2.5), Math.round(bobY - 2.5), 5, 5);
      ctx.fillStyle = fishing.phase === 'bite' ? '#fde047' : '#d9382e';
      ctx.fillRect(Math.round(fishing.wx - 1.5), Math.round(bobY - 1.5), 3, 3);
    }

    // Action Particles & Floating Texts
    particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    ctx.globalAlpha = 1;

    ctx.font = 'bold 6px sans-serif';
    ctx.textAlign = 'center';
    floatTexts.forEach(ft => {
      ctx.globalAlpha = Math.min(1, ft.life * 1.4);
      ctx.fillStyle = 'rgba(42, 22, 10, 0.82)';
      ctx.fillText(ft.text, Math.round(ft.x) + 0.5, Math.round(ft.y) + 0.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // Weather Overlays
    if (state.weather === 'rainy' || state.weather === 'storm') {
      ctx.fillStyle = state.weather === 'storm' ? 'rgba(18, 28, 48, 0.30)' : 'rgba(28, 62, 102, 0.16)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.strokeStyle = 'rgba(198, 232, 255, 0.68)';
      ctx.lineWidth = state.weather === 'storm' ? 2 : 1.3;
      ctx.beginPath();
      raindrops.forEach(r => {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - (state.weather === 'storm' ? 8 : 3), r.y + 12);
      });
      ctx.stroke();
    } else if (state.weather === 'cloudy') {
      ctx.fillStyle = 'rgba(130, 148, 168, 0.12)';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Smooth Stardew-style Time-of-Day Lighting (Morning warmth -> Golden Sunset -> Deep Twilight + Warm Lantern Glows)
    if (mins < 480) {
      // Soft fresh morning sunlight (06:00 - 08:00)
      const t = 1 - Math.max(0, (mins - 360) / 120);
      ctx.fillStyle = `rgba(255, 224, 150, ${0.09 * t})`;
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (mins >= 960 && mins < 1140) {
      // Progressive golden-hour sunset (16:00 - 18:59)
      const p = (mins - 960) / 180;
      ctx.fillStyle = `rgba(${Math.round(235 - 55 * p)}, ${Math.round(115 - 50 * p)}, ${Math.round(35 + 45 * p)}, ${0.10 + p * 0.16})`;
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (mins >= 1140) {
      // Cozy deep blue Stardew night (19:00+)
      const nightDepth = Math.min(1, (mins - 1140) / 120);
      ctx.fillStyle = `rgba(14, 22, 58, ${0.30 + nightDepth * 0.16})`;
      ctx.fillRect(0, 0, viewW, viewH);

      // Warm glowing cottage windows, porch lantern, mine lantern & gentle player light
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(-Math.floor(camX), -Math.floor(camY));

      const drawGlow = (gx, gy, radius, alpha) => {
        const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, radius);
        grad.addColorStop(0, `rgba(255, 226, 128, ${alpha})`);
        grad.addColorStop(0.5, `rgba(255, 176, 68, ${alpha * 0.42})`);
        grad.addColorStop(1, 'rgba(255, 150, 40, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(gx, gy, radius, 0, Math.PI * 2);
        ctx.fill();
      };

      // Lit farmhouse windows
      ctx.fillStyle = 'rgba(255, 232, 130, 0.88)';
      ctx.fillRect(2 * TILE + 11, 1 * TILE + 26, 6, 6);
      ctx.fillRect(2 * TILE + 31, 1 * TILE + 26, 6, 6);

      // Warm radial halos
      drawGlow(2 * TILE + 14, 1 * TILE + 29, 18, 0.48);
      drawGlow(2 * TILE + 34, 1 * TILE + 29, 18, 0.48);
      drawGlow(2 * TILE + 17, 1 * TILE + 30, 14, 0.42); // Porch lantern
      drawGlow(19 * TILE + 16, 2 * TILE + 12, 16, 0.45); // Mine lantern
      drawGlow(state.player.x, state.player.y - 4, 22, 0.24); // Subtle player visibility aura
      ctx.restore();
    }
  }

  function handleResize() {
    const stage = document.getElementById('stage');
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(200, Math.floor(rect.width));
    viewH = Math.max(200, Math.floor(rect.height));
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.max(2.5, Math.min(4.5, viewW / 148));
  }

  // --- Boot ---
  loadState();
  SoundFX.setSeason(state.seasonIndex);
  setupControls();
  handleResize();
  updateHUD();
  window.addEventListener('resize', handleResize);

  // Register PWA Service Worker for offline mobile play
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
