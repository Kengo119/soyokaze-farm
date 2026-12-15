(function () {
  'use strict';

  const SAVE_KEY = 'soyokaze_farm_v1';
  const TILE = 16;
  const MAP_W = 18;
  const MAP_H = 14;
  const MAX_STAMINA = 100;
  const SEASONS = ['はる', 'なつ', 'あき', 'ふゆ'];

  const QUALITIES = {
    1: { stars: '★1', label: 'ふつう', mult: 1.0, color: '#fff8e7' },
    2: { stars: '★2', label: '上物', mult: 1.5, color: '#93c5fd' },
    3: { stars: '★3', label: '極上', mult: 2.2, color: '#fde047' }
  };

  const FERTILIZER_PRICE = 30;
  const UPGRADES = {
    water: { name: '銅のじょうろ', price: 250, desc: '水容量 12→24、体力消費 2→1' },
    hoe: { name: '銅のクワ', price: 300, desc: '体力消費 3→1、作物の出来栄えUP！' }
  };

  const CROPS = {
    turnip: {
      id: 'turnip',
      name: 'カブ',
      seedName: 'カブの種',
      seedPrice: 20,
      sellPrice: 60,
      days: 2,
      regrow: 0,
      desc: '2日で育つ定番やさい'
    },
    potato: {
      id: 'potato',
      name: 'ジャガイモ',
      seedName: 'ジャガイモの種',
      seedPrice: 40,
      sellPrice: 130,
      days: 4,
      regrow: 0,
      desc: '4日で育つホクホク芋'
    },
    tomato: {
      id: 'tomato',
      name: 'トマト',
      seedName: 'トマトの種',
      seedPrice: 70,
      sellPrice: 165,
      days: 4,
      regrow: 2,
      desc: '収穫後も2日ごとに実る！'
    },
    strawberry: {
      id: 'strawberry',
      name: 'イチゴ',
      seedName: 'イチゴの種',
      seedPrice: 80,
      sellPrice: 190,
      days: 5,
      regrow: 3,
      desc: '甘くて人気！3日ごとに実る'
    },
    corn: {
      id: 'corn',
      name: 'トウモロコシ',
      seedName: 'トウモロコシの種',
      seedPrice: 100,
      sellPrice: 310,
      days: 6,
      regrow: 0,
      desc: '高く売れる黄金の恵み'
    },
    melon: {
      id: 'melon',
      name: 'メロン',
      seedName: 'メロンの種',
      seedPrice: 180,
      sellPrice: 520,
      days: 6,
      regrow: 0,
      desc: '極上(★3)なら1,144Gの高級品！'
    }
  };
  const CROP_IDS = Object.keys(CROPS);

  function getCropValue(cropId, quality = 1, isShippingBin = false) {
    const base = CROPS[cropId] ? CROPS[cropId].sellPrice : 50;
    const mult = (QUALITIES[quality] || QUALITIES[1]).mult;
    let val = Math.round(base * mult);
    if (isShippingBin) val = Math.round(val * 1.1); // +10% shipping bin bonus
    return val;
  }

  function makeItemKey(cropId, quality) {
    return `${cropId}_${quality}`;
  }

  function parseItemKey(key) {
    const parts = key.split('_');
    const cropId = parts[0];
    const quality = Number(parts[1]) || 1;
    return { cropId, quality };
  }

  // --- Static Map ---
  const staticMap = [];
  const grassVariants = [];

  function buildStaticMap() {
    for (let y = 0; y < MAP_H; y++) {
      staticMap[y] = [];
      grassVariants[y] = [];
      for (let x = 0; x < MAP_W; x++) {
        grassVariants[y][x] = (x * 7 + y * 13) % 3;
        if (y === 0 || y === MAP_H - 1 || x === 0 || x === MAP_W - 1) {
          staticMap[y][x] = (x + y) % 2 === 0 ? 'tree' : 'fence';
        } else {
          staticMap[y][x] = 'grass';
        }
      }
    }

    const extraTrees = [[1, 1], [16, 1], [16, 2], [1, 12], [16, 12]];
    extraTrees.forEach(([x, y]) => { staticMap[y][x] = 'tree'; });

    for (let y = 1; y <= 3; y++) {
      for (let x = 2; x <= 4; x++) {
        staticMap[y][x] = 'house';
      }
    }
    staticMap[3][3] = 'door';
    staticMap[3][5] = 'bin';
    staticMap[2][11] = 'shop';
    staticMap[2][12] = 'shop';
    staticMap[5][14] = 'well';

    staticMap[9][14] = 'water';
    staticMap[9][15] = 'water';
    staticMap[10][14] = 'water';
    staticMap[10][15] = 'water';

    const paths = [
      [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4], [12, 4], [13, 4],
      [11, 3], [12, 3],
      [13, 5], [13, 6], [13, 7],
      [7, 5]
    ];
    paths.forEach(([x, y]) => {
      if (staticMap[y][x] === 'grass') staticMap[y][x] = 'path';
    });
  }

  function isFarmable(x, y) {
    return x >= 2 && x <= 12 && y >= 5 && y <= 12 && staticMap[y] && staticMap[y][x] === 'grass';
  }

  function isSolid(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
    const t = staticMap[y][x];
    return t !== 'grass' && t !== 'path';
  }

  // --- Game State ---
  function createInitialState() {
    const plots = {};
    for (let y = 6; y <= 7; y++) {
      for (let x = 5; x <= 7; x++) {
        plots[`${x},${y}`] = { tilled: true, watered: false, fertilized: false, crop: null };
      }
    }
    plots['5,6'].crop = { id: 'turnip', age: 1, carePoints: 15 };
    plots['6,6'].fertilized = true;
    plots['6,6'].crop = { id: 'turnip', age: 2, carePoints: 30 }; // Ready to harvest with high quality!

    return {
      year: 1,
      seasonIndex: 0,
      day: 1,
      weather: 'sunny',
      gold: 300,
      stamina: MAX_STAMINA,
      water: 12,
      tool: 'hoe', // 'hoe' | 'water' | 'seed' | 'fertilizer'
      selectedSeed: 'turnip',
      fertilizer: 3,
      upgrades: { hoeLevel: 1, waterLevel: 1 },
      seeds: { turnip: 5, potato: 2, tomato: 0, strawberry: 0, corn: 0, melon: 0 },
      bag: {},          // key: `${cropId}_${quality}` -> count
      shippedToday: {}, // key: `${cropId}_${quality}` -> count
      plots,
      player: {
        x: 6 * TILE + TILE / 2,
        y: 5 * TILE + TILE / 2,
        dir: 'down'
      }
    };
  }

  let state = createInitialState();

  function getMaxWater() {
    return state.upgrades && state.upgrades.waterLevel >= 2 ? 24 : 12;
  }

  function migrateItemMap(obj) {
    const out = {};
    if (!obj || typeof obj !== 'object') return out;
    Object.keys(obj).forEach(k => {
      const qty = Number(obj[k]) || 0;
      if (qty <= 0) return;
      if (k.includes('_')) {
        const { cropId } = parseItemKey(k);
        if (CROPS[cropId]) out[k] = (out[k] || 0) + qty;
      } else if (CROPS[k]) {
        // Migrate old flat bag keys to quality 1
        const nk = makeItemKey(k, 1);
        out[nk] = (out[nk] || 0) + qty;
      }
    });
    return out;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.plots && parsed.player) {
        const init = createInitialState();
        state = Object.assign(init, parsed);
        state.upgrades = Object.assign({ hoeLevel: 1, waterLevel: 1 }, parsed.upgrades || {});
        state.seeds = Object.assign(init.seeds, parsed.seeds || {});
        if (typeof state.fertilizer !== 'number') state.fertilizer = 3;
        if (state.tool === 'hand') state.tool = 'hoe';
        state.bag = migrateItemMap(parsed.bag);
        state.shippedToday = migrateItemMap(parsed.shippedToday);
      }
    } catch (e) {
      console.warn('Failed to load save:', e);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  // --- Runtime Animation / Input State ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  let viewW = 360;
  let viewH = 520;
  let scale = 3;
  let camX = 0;
  let camY = 0;

  let walkTimer = 0;
  let walkFrame = 0;
  let actionSwing = 0;
  let animTime = 0;

  const keys = {};
  const joy = { active: false, pointerId: null, dx: 0, dy: 0 };
  let tapTarget = null;
  let modalOpen = false;
  let isSleeping = false;
  let currentShopTab = 'seeds';

  const particles = [];
  const floatTexts = [];
  const raindrops = Array.from({ length: 48 }, () => ({
    x: Math.random() * 600,
    y: Math.random() * 600,
    speed: 180 + Math.random() * 90
  }));

  // --- DOM Elements ---
  const elDate = document.getElementById('dateText');
  const elWeather = document.getElementById('weatherIcon');
  const elGold = document.getElementById('goldText');
  const elGoldBadge = document.getElementById('goldBadge');
  const elStaminaFill = document.getElementById('staminaFill');
  const elStaminaText = document.getElementById('staminaText');
  const elWaterFill = document.getElementById('waterFill');
  const elSeedSlotName = document.getElementById('seedSlotName');
  const elSeedSlotCount = document.getElementById('seedSlotCount');
  const elFertSlotCount = document.getElementById('fertSlotCount');
  const elBagCountBadge = document.getElementById('bagCountBadge');
  const elContextPrompt = document.getElementById('contextPrompt');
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
    toastTimer = setTimeout(() => {
      elToast.classList.add('hidden');
    }, 2000);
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
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 2 + Math.random() * 2,
        color
      });
    }
  }

  function spawnFloatText(wx, wy, text, color = '#fff8e7') {
    floatTexts.push({ x: wx, y: wy, text, color, life: 1.2 });
  }

  // --- Quality Calculation ---
  function rollHarvestQuality(plot) {
    let score = Math.random() * 36; // base luck 0..36
    if (plot.fertilized) score += 46;
    const care = (plot.crop && plot.crop.carePoints) || 0;
    score += Math.min(30, care);
    if (state.upgrades.hoeLevel >= 2) score += 15;

    if (score >= 72) return 3; // ★3 極上
    if (score >= 38) return 2; // ★2 上物
    return 1;                  // ★1 ふつう
  }

  // --- Facing Tile & Interaction Logic ---
  function getPlayerTile() {
    return {
      tx: Math.floor(state.player.x / TILE),
      ty: Math.floor(state.player.y / TILE)
    };
  }

  function getFacingTile() {
    const { tx, ty } = getPlayerTile();
    if (state.player.dir === 'up') return { tx, ty: ty - 1 };
    if (state.player.dir === 'down') return { tx, ty: ty + 1 };
    if (state.player.dir === 'left') return { tx: tx - 1, ty };
    return { tx: tx + 1, ty };
  }

  function getTargetContext(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;
    const t = staticMap[ty][tx];
    if (t === 'door' || t === 'house') return { type: 'sleep', icon: '🛏️', label: 'ねる', hint: '自宅：ねて翌日へすすむ' };
    if (t === 'bin') return { type: 'bin', icon: '📦', label: 'しゅっか', hint: '出荷箱：+10%ボーナスで出荷する' };
    if (t === 'shop') return { type: 'shop', icon: '🏪', label: 'ショップ', hint: '牧場ショップ：種・肥料・売却' };
    if (t === 'well' || t === 'water') return { type: 'water_src', icon: '💧', label: '水くみ', hint: '水場：じょうろに水をくむ' };

    const plot = state.plots[`${tx},${ty}`];
    if (plot && plot.crop) {
      const def = CROPS[plot.crop.id];
      if (plot.crop.age >= def.days) {
        return { type: 'harvest', icon: '🧺', label: 'しゅうかく', hint: `${def.name}が育った！収穫しよう` };
      }
    }
    return null;
  }

  function updateContextUI() {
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
    if (state.tool === 'hoe') {
      elActionIcon.textContent = '⛏️';
      elActionLabel.textContent = 'たがやす';
    } else if (state.tool === 'water') {
      elActionIcon.textContent = '🚿';
      elActionLabel.textContent = '水やり';
    } else if (state.tool === 'seed') {
      elActionIcon.textContent = '🌱';
      elActionLabel.textContent = '種まき';
    } else if (state.tool === 'fertilizer') {
      elActionIcon.textContent = '✨';
      elActionLabel.textContent = 'ひりょう';
    }
  }

  function consumeStamina(amount) {
    if (state.stamina < amount) {
      SoundFX.error();
      showToast('体力がたりない！おうちで寝て回復しよう');
      return false;
    }
    state.stamina = Math.max(0, state.stamina - amount);
    return true;
  }

  function performAction(overrideTile = null) {
    if (modalOpen || isSleeping) return;
    const { tx, ty } = overrideTile || getFacingTile();
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;

    actionSwing = 0.16;
    const wx = tx * TILE + TILE / 2;
    const wy = ty * TILE + TILE / 2;
    const ctxInfo = getTargetContext(tx, ty);

    // 1. Contextual World Interactions
    if (ctxInfo) {
      if (ctxInfo.type === 'sleep') {
        SoundFX.click();
        startSleepSequence();
        return;
      }
      if (ctxInfo.type === 'shop') {
        SoundFX.click();
        openShopModal('seeds');
        return;
      }
      if (ctxInfo.type === 'water_src') {
        state.water = getMaxWater();
        SoundFX.refill();
        spawnParticles(wx, wy, '#7dd3fc', 12);
        spawnFloatText(wx, wy - 6, '水がいっぱい！', '#7dd3fc');
        updateHUD();
        saveState();
        return;
      }
      if (ctxInfo.type === 'bin') {
        if (getBagTotalCount() > 0) {
          shipAllFromBag(wx, wy);
        } else {
          openBagModal(true);
        }
        return;
      }
      if (ctxInfo.type === 'harvest') {
        const key = `${tx},${ty}`;
        const plot = state.plots[key];
        const def = CROPS[plot.crop.id];
        const quality = rollHarvestQuality(plot);
        const qInfo = QUALITIES[quality];
        const val = getCropValue(def.id, quality, false);
        const itemKey = makeItemKey(def.id, quality);

        state.bag[itemKey] = (state.bag[itemKey] || 0) + 1;
        if (def.regrow > 0) {
          plot.crop.age = def.days - def.regrow;
          plot.crop.carePoints = 10;
        } else {
          plot.crop = null;
          plot.fertilized = false; // fertilizer consumed after harvest
        }

        SoundFX.harvest();
        spawnParticles(wx, wy, qInfo.color, quality === 3 ? 18 : 12);
        spawnFloatText(wx, wy - 6, `${qInfo.stars} ${def.name} (${val}G)`, qInfo.color);
        if (quality === 3) {
          showToast(`✨ 極上(★3)の${def.name}が採れた！（価値 ${val}G）`);
        }
        updateHUD();
        saveState();
        return;
      }
    }

    // 2. Equipped Tool Actions
    const key = `${tx},${ty}`;
    const plot = state.plots[key];

    if (state.tool === 'hoe') {
      if (!isFarmable(tx, ty)) {
        SoundFX.error();
        showToast('ここは耕せないみたい（草地の畑で試そう）');
        return;
      }
      if (plot && plot.tilled) {
        showToast('もう耕してあるよ！種やひりょうをまこう');
        return;
      }
      const cost = state.upgrades.hoeLevel >= 2 ? 1 : 3;
      if (!consumeStamina(cost)) return;
      state.plots[key] = {
        tilled: true,
        watered: state.weather === 'rainy',
        fertilized: false,
        crop: null
      };
      SoundFX.hoe();
      spawnParticles(wx, wy, '#a87444', 10);
      updateHUD();
      saveState();
      return;
    }

    if (state.tool === 'seed') {
      const seedId = state.selectedSeed;
      const count = state.seeds[seedId] || 0;
      if (count <= 0) {
        SoundFX.error();
        showToast('種がないよ！右上の🏪ショップで買おう');
        return;
      }
      if (!plot || !plot.tilled) {
        SoundFX.error();
        showToast('まずクワで地面を耕そう！');
        return;
      }
      if (plot.crop) {
        showToast('ここにはもう種がまかれているよ');
        return;
      }
      state.seeds[seedId]--;
      plot.crop = { id: seedId, age: 0, carePoints: 0 };
      SoundFX.seed();
      spawnParticles(wx, wy, '#86efac', 8);
      spawnFloatText(wx, wy - 6, `${CROPS[seedId].name}の種`, '#bbf7d0');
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
      if (!plot || !plot.tilled) {
        SoundFX.error();
        showToast('耕した畑に水をあげよう');
        return;
      }
      const cost = state.upgrades.waterLevel >= 2 ? 1 : 2;
      if (!consumeStamina(cost)) return;
      state.water = Math.max(0, state.water - 1);
      plot.watered = true;
      SoundFX.water();
      spawnParticles(wx, wy, '#60a5fa', 10);
      updateHUD();
      saveState();
      return;
    }

    if (state.tool === 'fertilizer') {
      if (state.fertilizer <= 0) {
        SoundFX.error();
        showToast('ひりょうがないよ！🏪ショップで買おう');
        return;
      }
      if (!plot || !plot.tilled) {
        SoundFX.error();
        showToast('耕した畑にひりょうをまこう！');
        return;
      }
      if (plot.fertilized) {
        showToast('この土にはもうひりょうが入っているよ✨');
        return;
      }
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

  // --- Inventory & Economy Helpers ---
  function getSortedItemEntries(mapObj) {
    const entries = [];
    Object.keys(mapObj).forEach(k => {
      const qty = mapObj[k] || 0;
      if (qty <= 0) return;
      const { cropId, quality } = parseItemKey(k);
      if (!CROPS[cropId]) return;
      entries.push({ key: k, cropId, quality, qty });
    });
    // Sort by quality desc, then crop order
    entries.sort((a, b) => b.quality - a.quality || CROP_IDS.indexOf(a.cropId) - CROP_IDS.indexOf(b.cropId));
    return entries;
  }

  function getBagTotalCount() {
    return Object.values(state.bag).reduce((s, n) => s + (n || 0), 0);
  }

  function getPendingShipGold() {
    return getSortedItemEntries(state.shippedToday).reduce(
      (sum, e) => sum + e.qty * getCropValue(e.cropId, e.quality, true),
      0
    );
  }

  function shipAllFromBag(wx, wy) {
    const entries = getSortedItemEntries(state.bag);
    let shippedCount = 0;
    let estGold = 0;
    entries.forEach(e => {
      state.shippedToday[e.key] = (state.shippedToday[e.key] || 0) + e.qty;
      delete state.bag[e.key];
      shippedCount += e.qty;
      estGold += e.qty * getCropValue(e.cropId, e.quality, true);
    });
    if (shippedCount > 0) {
      SoundFX.ship();
      if (wx !== undefined) {
        spawnParticles(wx, wy, '#fbbf24', 12);
        spawnFloatText(wx, wy - 8, `出荷 +${estGold}G予定`, '#fde047');
      }
      showToast(`${shippedCount}個を出荷箱に入れた！（+10%ボーナスで今夜 +${estGold}G）`);
      updateHUD();
      saveState();
    }
  }

  function sellItemFromBag(itemKey, qtyToSell) {
    const owned = state.bag[itemKey] || 0;
    const qty = Math.min(owned, qtyToSell);
    if (qty <= 0) return;
    const { cropId, quality } = parseItemKey(itemKey);
    const earned = qty * getCropValue(cropId, quality, false);
    state.bag[itemKey] = owned - qty;
    if (state.bag[itemKey] <= 0) delete state.bag[itemKey];
    state.gold += earned;
    SoundFX.coin();
    pulseGold();
    showToast(`${QUALITIES[quality].stars}${CROPS[cropId].name}×${qty} を +${earned}G で売却！`);
    updateHUD();
    renderShopContent();
    saveState();
  }

  function sellAllFromBagInstant() {
    const entries = getSortedItemEntries(state.bag);
    if (entries.length === 0) return;
    let total = 0;
    let count = 0;
    entries.forEach(e => {
      total += e.qty * getCropValue(e.cropId, e.quality, false);
      count += e.qty;
      delete state.bag[e.key];
    });
    state.gold += total;
    SoundFX.coin();
    pulseGold();
    showToast(`作物${count}個をまとめて +${total}G で売却！`);
    updateHUD();
    renderShopContent();
    saveState();
  }

  // --- Sleep & Next Day ---
  function startSleepSequence() {
    isSleeping = true;
    tapTarget = null;
    elFadeCurtain.classList.add('active');

    setTimeout(() => {
      const entries = getSortedItemEntries(state.shippedToday);
      const shippedRows = [];
      let totalEarned = 0;
      entries.forEach(e => {
        const val = e.qty * getCropValue(e.cropId, e.quality, true);
        totalEarned += val;
        shippedRows.push({
          name: `${QUALITIES[e.quality].stars} ${CROPS[e.cropId].name}`,
          qty: e.qty,
          val
        });
      });
      state.shippedToday = {};
      state.gold += totalEarned;

      state.day++;
      if (state.day > 15) {
        state.day = 1;
        state.seasonIndex++;
        if (state.seasonIndex >= SEASONS.length) {
          state.seasonIndex = 0;
          state.year++;
        }
      }

      state.weather = Math.random() < 0.24 ? 'rainy' : 'sunny';

      Object.keys(state.plots).forEach(k => {
        const p = state.plots[k];
        if (p.crop && p.watered) {
          const def = CROPS[p.crop.id];
          if (p.crop.age < def.days) {
            p.crop.age++;
            p.crop.carePoints = (p.crop.carePoints || 0) + 10;
          }
        }
        p.watered = state.weather === 'rainy';
      });

      state.stamina = MAX_STAMINA;
      state.player.x = 3 * TILE + TILE / 2;
      state.player.y = 4 * TILE + TILE / 2;
      state.player.dir = 'down';

      saveState();
      updateHUD();
      if (totalEarned > 0) pulseGold();
      openSummaryModal(shippedRows, totalEarned);
    }, 380);
  }

  function openSummaryModal(shippedRows, totalEarned) {
    modalOpen = true;
    const title = document.getElementById('summaryTitle');
    const body = document.getElementById('summaryBody');
    title.textContent = `🌅 ${state.year}年目 ${SEASONS[state.seasonIndex]} ${state.day}日`;

    let html = '';
    if (shippedRows.length === 0) {
      html += `<p style="text-align:center;color:#6b4e35;margin:8px 0;">昨日の出荷はありませんでした。</p>`;
    } else {
      shippedRows.forEach(r => {
        html += `<div class="summary-row"><span>${r.name} × ${r.qty}</span><strong>+${r.val} G</strong></div>`;
      });
      html += `<div class="summary-total"><span>出荷売上 (+10%ボーナス込)</span><span>+${totalEarned} G</span></div>`;
    }

    const weatherMsg = state.weather === 'rainy'
      ? '☔ 今日の天気：あめ（畑に自動で水やりされました！）'
      : '☀️ 今日の天気：はれ（気持ちのいい牧場びより！）';
    html += `<div class="summary-weather">${weatherMsg}</div>`;

    body.innerHTML = html;
    document.getElementById('summaryModal').classList.remove('hidden');
    if (totalEarned > 0) SoundFX.coin();
    else SoundFX.morning();
  }

  // --- UI Modals ---
  function closeAllModals() {
    ['seedPickerModal', 'shopModal', 'bagModal', 'summaryModal', 'helpModal'].forEach(id => {
      document.getElementById(id).classList.add('hidden');
    });
    modalOpen = false;
  }

  function openSeedPicker() {
    modalOpen = true;
    const list = document.getElementById('seedPickerList');
    list.innerHTML = '';
    CROP_IDS.forEach(id => {
      const def = CROPS[id];
      const cnt = state.seeds[id] || 0;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `seed-card ${state.selectedSeed === id ? 'selected' : ''} ${cnt === 0 ? 'empty' : ''}`;
      card.innerHTML = `
        <img class="item-pixel-icon" src="${Sprites.cropIconUrl(id)}" alt="${def.name}" />
        <div class="item-title">${def.seedName}</div>
        <div class="item-meta">のこり ${cnt} こ</div>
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
    document.querySelectorAll('.shop-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.shopTab === currentShopTab);
    });
    renderShopContent();
    document.getElementById('shopModal').classList.remove('hidden');
  }

  function renderShopContent() {
    document.getElementById('shopGoldText').textContent = `${state.gold.toLocaleString()} G`;
    const list = document.getElementById('shopList');
    list.innerHTML = '';

    if (currentShopTab === 'seeds') {
      CROP_IDS.forEach(id => {
        const def = CROPS[id];
        const owned = state.seeds[id] || 0;
        const maxVal = getCropValue(id, 3, false);
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            <img class="item-pixel-icon" src="${Sprites.cropIconUrl(id)}" alt="${def.name}" />
            <div>
              <div class="item-title">${def.seedName} <small>(所持:${owned})</small></div>
              <div class="item-meta">${def.desc}</div>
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
      return;
    }

    if (currentShopTab === 'items') {
      // Fertilizer
      const fRow = document.createElement('div');
      fRow.className = 'item-row';
      fRow.innerHTML = `
        <div class="item-info">
          <div style="font-size:28px;width:34px;text-align:center;">✨</div>
          <div>
            <div class="item-title">ひりょう <small>(所持:${state.fertilizer})</small></div>
            <div class="item-meta">畑にまくと作物の出来栄え(★2〜★3)が大幅UP！</div>
          </div>
        </div>
        <div class="item-actions">
          <button class="mini-btn buyF1" type="button" ${state.gold < FERTILIZER_PRICE ? 'disabled' : ''}>1こ ${FERTILIZER_PRICE}G</button>
          <button class="mini-btn buyF5" type="button" ${state.gold < FERTILIZER_PRICE * 5 ? 'disabled' : ''}>5こ</button>
        </div>
      `;
      fRow.querySelector('.buyF1').addEventListener('click', () => buyFertilizer(1));
      fRow.querySelector('.buyF5').addEventListener('click', () => buyFertilizer(5));
      list.appendChild(fRow);

      // Watering Can Upgrade
      const wDone = state.upgrades.waterLevel >= 2;
      const wRow = document.createElement('div');
      wRow.className = 'item-row';
      wRow.innerHTML = `
        <div class="item-info">
          <div style="font-size:28px;width:34px;text-align:center;">🚿</div>
          <div>
            <div class="item-title">${UPGRADES.water.name}</div>
            <div class="item-meta">${UPGRADES.water.desc}</div>
          </div>
        </div>
        <div class="item-actions">
          ${wDone
            ? '<span class="upgrade-done">購入済</span>'
            : `<button class="mini-btn buyW" type="button" ${state.gold < UPGRADES.water.price ? 'disabled' : ''}>${UPGRADES.water.price}G</button>`
          }
        </div>
      `;
      if (!wDone) wRow.querySelector('.buyW').addEventListener('click', () => buyUpgrade('water'));
      list.appendChild(wRow);

      // Hoe Upgrade
      const hDone = state.upgrades.hoeLevel >= 2;
      const hRow = document.createElement('div');
      hRow.className = 'item-row';
      hRow.innerHTML = `
        <div class="item-info">
          <div style="font-size:28px;width:34px;text-align:center;">⛏️</div>
          <div>
            <div class="item-title">${UPGRADES.hoe.name}</div>
            <div class="item-meta">${UPGRADES.hoe.desc}</div>
          </div>
        </div>
        <div class="item-actions">
          ${hDone
            ? '<span class="upgrade-done">購入済</span>'
            : `<button class="mini-btn buyH" type="button" ${state.gold < UPGRADES.hoe.price ? 'disabled' : ''}>${UPGRADES.hoe.price}G</button>`
          }
        </div>
      `;
      if (!hDone) hRow.querySelector('.buyH').addEventListener('click', () => buyUpgrade('hoe'));
      list.appendChild(hRow);
      return;
    }

    // Sell Tab
    const entries = getSortedItemEntries(state.bag);
    if (entries.length === 0) {
      list.innerHTML = `<p style="text-align:center;color:#6b4e35;margin:18px 0;">売れる作物がリュックにありません。<br>畑で育てて収穫しよう！</p>`;
      return;
    }

    let grandTotal = 0;
    entries.forEach(e => {
      const def = CROPS[e.cropId];
      const qInfo = QUALITIES[e.quality];
      const unitVal = getCropValue(e.cropId, e.quality, false);
      grandTotal += unitVal * e.qty;

      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          <img class="item-pixel-icon" src="${Sprites.cropIconUrl(e.cropId)}" alt="${def.name}" />
          <div>
            <div class="item-title">
              ${def.name} × ${e.qty}
              <span class="quality-badge q-${e.quality}">${qInfo.stars} ${qInfo.label}</span>
            </div>
            <div class="item-meta">1こ ${unitVal}G（計 ${unitVal * e.qty}G）</div>
          </div>
        </div>
        <div class="item-actions">
          <button class="mini-btn sell-btn sell1" type="button">1こ売る</button>
          ${e.qty > 1 ? '<button class="mini-btn sell-btn sellAll" type="button">全部</button>' : ''}
        </div>
      `;
      row.querySelector('.sell1').addEventListener('click', () => sellItemFromBag(e.key, 1));
      if (e.qty > 1) {
        row.querySelector('.sellAll').addEventListener('click', () => sellItemFromBag(e.key, e.qty));
      }
      list.appendChild(row);
    });

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'primary-btn sell-btn';
    allBtn.style.marginTop = '4px';
    allBtn.textContent = `💰 すべて売る（+${grandTotal.toLocaleString()} G）`;
    allBtn.addEventListener('click', sellAllFromBagInstant);
    list.appendChild(allBtn);
  }

  function buySeed(id, qty) {
    const cost = CROPS[id].seedPrice * qty;
    if (state.gold < cost) {
      SoundFX.error();
      return;
    }
    state.gold -= cost;
    state.seeds[id] = (state.seeds[id] || 0) + qty;
    state.selectedSeed = id;
    SoundFX.coin();
    pulseGold();
    updateHUD();
    renderShopContent();
    saveState();
  }

  function buyFertilizer(qty) {
    const cost = FERTILIZER_PRICE * qty;
    if (state.gold < cost) {
      SoundFX.error();
      return;
    }
    state.gold -= cost;
    state.fertilizer += qty;
    SoundFX.coin();
    pulseGold();
    updateHUD();
    renderShopContent();
    saveState();
  }

  function buyUpgrade(type) {
    const up = UPGRADES[type];
    if (state.gold < up.price) {
      SoundFX.error();
      return;
    }
    state.gold -= up.price;
    if (type === 'water') {
      state.upgrades.waterLevel = 2;
      state.water = getMaxWater();
    } else if (type === 'hoe') {
      state.upgrades.hoeLevel = 2;
    }
    SoundFX.morning();
    pulseGold();
    showToast(`${up.name}を手に入れた！`);
    updateHUD();
    renderShopContent();
    saveState();
  }

  function openBagModal(nearBin = false) {
    modalOpen = true;
    document.getElementById('pendingShipText').textContent = `${getPendingShipGold().toLocaleString()} G`;
    const list = document.getElementById('bagList');
    list.innerHTML = '';

    const f = getFacingTile();
    const isNearBin = nearBin || (staticMap[f.ty] && staticMap[f.ty][f.tx] === 'bin');
    const entries = getSortedItemEntries(state.bag);

    if (entries.length === 0) {
      list.innerHTML = `<p style="text-align:center;color:#6b4e35;margin:16px 0;">収穫した作物はまだありません。<br>畑で育てて収穫しよう！</p>`;
    } else {
      entries.forEach(e => {
        const def = CROPS[e.cropId];
        const qInfo = QUALITIES[e.quality];
        const unitVal = getCropValue(e.cropId, e.quality, false);
        const shipVal = getCropValue(e.cropId, e.quality, true);
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            <img class="item-pixel-icon" src="${Sprites.cropIconUrl(e.cropId)}" alt="${def.name}" />
            <div>
              <div class="item-title">
                ${def.name} × ${e.qty}
                <span class="quality-badge q-${e.quality}">${qInfo.stars} ${qInfo.label}</span>
              </div>
              <div class="item-meta">店売 ${unitVal}G / 出荷箱 ${shipVal}G</div>
            </div>
          </div>
        `;
        list.appendChild(row);
      });
    }

    const shipAllBtn = document.getElementById('shipAllBtn');
    if (entries.length > 0 && isNearBin) {
      shipAllBtn.classList.remove('hidden');
    } else {
      shipAllBtn.classList.add('hidden');
    }
    document.getElementById('bagModal').classList.remove('hidden');
  }

  // --- HUD Update ---
  function updateHUD() {
    elDate.textContent = `${state.year}年目 ${SEASONS[state.seasonIndex]} ${state.day}日`;
    elWeather.textContent = state.weather === 'rainy' ? '☔' : '☀️';
    elGold.textContent = state.gold.toLocaleString();
    elStaminaFill.style.width = `${(state.stamina / MAX_STAMINA) * 100}%`;
    elStaminaText.textContent = state.stamina;
    elWaterFill.style.width = `${(state.water / getMaxWater()) * 100}%`;

    const curSeed = CROPS[state.selectedSeed] || CROPS.turnip;
    elSeedSlotName.textContent = curSeed.seedName;
    elSeedSlotCount.textContent = state.seeds[curSeed.id] || 0;
    elFertSlotCount.textContent = state.fertilizer;

    const bagCount = getBagTotalCount();
    elBagCountBadge.textContent = bagCount;
    elBagCountBadge.classList.toggle('hidden', bagCount === 0);

    document.querySelectorAll('#hotbar .slot[data-tool]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === state.tool);
    });

    updateContextUI();
  }

  // --- Controls Setup ---
  function setupControls() {
    document.querySelectorAll('#hotbar .slot').forEach(btn => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool;
        SoundFX.click();
        if (tool === 'bag') {
          openBagModal(false);
          return;
        }
        if (tool === 'seed' && state.tool === 'seed') {
          openSeedPicker();
          return;
        }
        state.tool = tool;
        updateHUD();
        saveState();
      });
    });

    // Top HUD Shop Button
    document.getElementById('shopHudBtn').addEventListener('click', () => {
      SoundFX.click();
      openShopModal('seeds');
    });

    // Shop Tabs
    document.querySelectorAll('.shop-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentShopTab = btn.dataset.shopTab;
        document.querySelectorAll('.shop-tab').forEach(b => {
          b.classList.toggle('active', b === btn);
        });
        renderShopContent();
      });
    });

    elActionBtn.addEventListener('pointerdown', e => {
      e.preventDefault();
      elActionBtn.classList.add('pressed');
      performAction();
    });
    const releaseAction = () => elActionBtn.classList.remove('pressed');
    elActionBtn.addEventListener('pointerup', releaseAction);
    elActionBtn.addEventListener('pointercancel', releaseAction);
    elActionBtn.addEventListener('pointerleave', releaseAction);

    // Virtual Joystick
    const joyZone = document.getElementById('joystickZone');
    const joyKnob = document.getElementById('joystickKnob');
    const maxR = 34;

    function updateJoy(clientX, clientY) {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      if (dist > 7) {
        joy.dx = dx / maxR;
        joy.dy = dy / maxR;
        tapTarget = null;
      } else {
        joy.dx = 0;
        joy.dy = 0;
      }
    }

    joyZone.addEventListener('pointerdown', e => {
      e.preventDefault();
      joy.active = true;
      joy.pointerId = e.pointerId;
      joyZone.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    joyZone.addEventListener('pointermove', e => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      updateJoy(e.clientX, e.clientY);
    });
    const endJoy = e => {
      if (e.pointerId !== joy.pointerId) return;
      joy.active = false;
      joy.pointerId = null;
      joy.dx = 0;
      joy.dy = 0;
      joyKnob.style.transform = 'translate(0px, 0px)';
    };
    joyZone.addEventListener('pointerup', endJoy);
    joyZone.addEventListener('pointercancel', endJoy);

    // Tap-to-walk & Tap-to-interact
    canvas.addEventListener('pointerdown', e => {
      if (modalOpen || isSleeping) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wx = sx / scale + camX;
      const wy = sy / scale + camY;
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;

      const pTile = getPlayerTile();
      const distTiles = Math.abs(tx - pTile.tx) + Math.abs(ty - pTile.ty);

      if (tx !== pTile.tx || ty !== pTile.ty) {
        if (Math.abs(tx - pTile.tx) >= Math.abs(ty - pTile.ty)) {
          state.player.dir = tx > pTile.tx ? 'right' : 'left';
        } else {
          state.player.dir = ty > pTile.ty ? 'down' : 'up';
        }
      }

      if (distTiles <= 1) {
        tapTarget = null;
        performAction({ tx, ty });
        updateContextUI();
      } else {
        const shouldStopAdjacent = isSolid(tx, ty) || isFarmable(tx, ty);
        tapTarget = {
          x: tx * TILE + TILE / 2,
          y: ty * TILE + TILE / 2,
          tx,
          ty,
          stopDist: shouldStopAdjacent ? TILE * 1.15 : 4,
          interact: shouldStopAdjacent
        };
      }
    });

    // Keyboard support
    window.addEventListener('keydown', e => {
      if (modalOpen) {
        if (e.key === 'Escape') closeAllModals();
        return;
      }
      keys[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'z') {
        e.preventDefault();
        performAction();
      } else if (e.key === '1') { state.tool = 'hoe'; updateHUD(); }
      else if (e.key === '2') { state.tool = 'water'; updateHUD(); }
      else if (e.key === '3') { state.tool = 'seed'; updateHUD(); }
      else if (e.key === '4') { state.tool = 'fertilizer'; updateHUD(); }
      else if (e.key.toLowerCase() === 'b') { openBagModal(false); }
      else if (e.key.toLowerCase() === 'p') { openShopModal('seeds'); }
    });
    window.addEventListener('keyup', e => {
      keys[e.key.toLowerCase()] = false;
    });

    document.getElementById('muteBtn').addEventListener('click', () => {
      const m = SoundFX.toggleMute();
      document.getElementById('muteBtn').textContent = m ? '🔇' : '🔊';
    });
    document.getElementById('helpBtn').addEventListener('click', () => {
      SoundFX.click();
      modalOpen = true;
      document.getElementById('helpModal').classList.remove('hidden');
    });
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        closeAllModals();
      });
    });
    document.getElementById('shipAllBtn').addEventListener('click', () => {
      shipAllFromBag(state.player.x, state.player.y);
      closeAllModals();
    });
    document.getElementById('nextDayBtn').addEventListener('click', () => {
      SoundFX.click();
      closeAllModals();
      elFadeCurtain.classList.remove('active');
      isSleeping = false;
    });
    document.getElementById('resetSaveBtn').addEventListener('click', () => {
      if (confirm('セーブデータを消して最初から遊びますか？')) {
        localStorage.removeItem(SAVE_KEY);
        state = createInitialState();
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
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;

    const canStand = (cx, cy) => {
      const corners = [
        [cx - r, cy - r + 2],
        [cx + r, cy - r + 2],
        [cx - r, cy + r],
        [cx + r, cy + r]
      ];
      return corners.every(([px, py]) => !isSolid(Math.floor(px / TILE), Math.floor(py / TILE)));
    };

    let moved = false;
    if (dx !== 0 && canStand(nx, state.player.y)) {
      state.player.x = nx;
      moved = true;
    }
    if (dy !== 0 && canStand(state.player.x, ny)) {
      state.player.y = ny;
      moved = true;
    }
    return moved;
  }

  function update(dt) {
    animTime += dt;
    if (actionSwing > 0) actionSwing = Math.max(0, actionSwing - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 110 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const f = floatTexts[i];
      f.y -= 18 * dt;
      f.life -= dt;
      if (f.life <= 0) floatTexts.splice(i, 1);
    }

    if (state.weather === 'rainy') {
      raindrops.forEach(r => {
        r.x -= r.speed * 0.2 * dt;
        r.y += r.speed * dt;
        if (r.y > viewH) {
          r.y = -10;
          r.x = Math.random() * (viewW + 100);
        }
      });
    }

    if (modalOpen || isSleeping) return;

    let vx = 0;
    let vy = 0;
    if (keys['arrowup'] || keys['w']) vy -= 1;
    if (keys['arrowdown'] || keys['s']) vy += 1;
    if (keys['arrowleft'] || keys['a']) vx -= 1;
    if (keys['arrowright'] || keys['d']) vx += 1;

    if (joy.active && (joy.dx !== 0 || joy.dy !== 0)) {
      vx = joy.dx;
      vy = joy.dy;
    }

    if (vx !== 0 || vy !== 0) {
      tapTarget = null;
      const len = Math.hypot(vx, vy);
      if (len > 1) { vx /= len; vy /= len; }
    } else if (tapTarget) {
      const dx = tapTarget.x - state.player.x;
      const dy = tapTarget.y - state.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= tapTarget.stopDist) {
        const t = tapTarget;
        tapTarget = null;
        if (t.interact) {
          const pTile = getPlayerTile();
          if (Math.abs(t.tx - pTile.tx) >= Math.abs(t.ty - pTile.ty)) {
            state.player.dir = t.tx > pTile.tx ? 'right' : 'left';
          } else {
            state.player.dir = t.ty > pTile.ty ? 'down' : 'up';
          }
          performAction({ tx: t.tx, ty: t.ty });
        }
      } else {
        vx = dx / dist;
        vy = dy / dist;
      }
    }

    const speed = 64;
    if (vx !== 0 || vy !== 0) {
      if (Math.abs(vx) > Math.abs(vy)) {
        state.player.dir = vx > 0 ? 'right' : 'left';
      } else {
        state.player.dir = vy > 0 ? 'down' : 'up';
      }
      const moved = tryMove(vx * speed * dt, vy * speed * dt);
      if (!moved && tapTarget) tapTarget = null;
      walkTimer += dt;
      if (walkTimer >= 0.16) {
        walkTimer = 0;
        walkFrame = 1 - walkFrame;
      }
      updateContextUI();
    } else {
      walkFrame = 0;
    }

    const worldW = MAP_W * TILE;
    const worldH = MAP_H * TILE;
    const visW = viewW / scale;
    const visH = viewH / scale;

    camX = visW >= worldW ? -(visW - worldW) / 2 : Math.max(0, Math.min(worldW - visW, state.player.x - visW / 2));
    camY = visH >= worldH ? -(visH - worldH) / 2 : Math.max(0, Math.min(worldH - visH, state.player.y - visH / 2));
  }

  // --- Render ---
  function render() {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#3b6e2c';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-Math.floor(camX), -Math.floor(camY));

    const waterFrame = Math.floor(animTime * 2) % 2;

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const px = x * TILE;
        const py = y * TILE;
        const t = staticMap[y][x];

        if (t === 'path') ctx.drawImage(Sprites.path, px, py);
        else if (t === 'water') ctx.drawImage(Sprites.water[waterFrame], px, py);
        else ctx.drawImage(Sprites.grass[grassVariants[y][x]], px, py);

        const plot = state.plots[`${x},${y}`];
        if (plot && plot.tilled) {
          ctx.drawImage(plot.watered ? Sprites.soilWet : Sprites.soilDry, px, py);
          // Fertilizer golden sparkles on soil
          if (plot.fertilized) {
            ctx.fillStyle = '#fde047';
            ctx.fillRect(px + 3, py + 4, 1, 1);
            ctx.fillRect(px + 11, py + 11, 1, 1);
            if (Math.floor(animTime * 3 + x + y) % 2 === 0) {
              ctx.fillStyle = '#fef9c3';
              ctx.fillRect(px + 11, py + 4, 1, 1);
            }
          }
        }

        if (t === 'fence') ctx.drawImage(Sprites.fence, px, py);
        if (t === 'bin') ctx.drawImage(Sprites.shippingBin, px, py);
        if (t === 'well') ctx.drawImage(Sprites.well, px, py);
      }
    }

    const f = getFacingTile();
    if (f.tx >= 0 && f.ty >= 0 && f.tx < MAP_W && f.ty < MAP_H) {
      const pulse = 0.55 + Math.sin(animTime * 6) * 0.25;
      ctx.strokeStyle = `rgba(255, 248, 196, ${pulse})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(f.tx * TILE + 0.5, f.ty * TILE + 0.5, TILE - 1, TILE - 1);
    }

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const plot = state.plots[`${x},${y}`];
        if (!plot || !plot.crop) continue;
        const def = CROPS[plot.crop.id];
        if (!def) continue;
        const ratio = plot.crop.age / def.days;
        let stage = 0;
        if (ratio >= 1) stage = 3;
        else if (ratio >= 0.55) stage = 2;
        else if (ratio > 0) stage = 1;

        const bob = stage === 3 ? Math.sin(animTime * 5 + x + y) * 0.8 : 0;
        ctx.drawImage(Sprites.crops[plot.crop.id][stage], x * TILE, y * TILE + bob);

        if (stage === 3 && Math.floor(animTime * 3 + x * 2 + y) % 3 === 0) {
          ctx.fillStyle = plot.fertilized ? '#fde047' : '#fff9c4';
          ctx.fillRect(x * TILE + 11, y * TILE + 2, 2, 2);
        }
      }
    }

    const drawables = [];
    drawables.push({
      sortY: 4 * TILE,
      draw: () => ctx.drawImage(Sprites.house, 2 * TILE, 1 * TILE)
    });
    drawables.push({
      sortY: 3 * TILE,
      draw: () => ctx.drawImage(Sprites.shopStall, 11 * TILE, 1.5 * TILE)
    });
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (staticMap[y][x] === 'tree') {
          drawables.push({
            sortY: (y + 1) * TILE,
            draw: () => ctx.drawImage(Sprites.tree, x * TILE, y * TILE - 8)
          });
        }
      }
    }
    drawables.push({
      sortY: state.player.y + 4,
      draw: () => {
        const spr = Sprites.player[state.player.dir][walkFrame];
        const swingOffset = actionSwing > 0 ? -1.5 : 0;
        ctx.drawImage(
          spr,
          Math.round(state.player.x - 8),
          Math.round(state.player.y - 14 + swingOffset)
        );
      }
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    drawables.forEach(d => d.draw());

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
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(ft.text, Math.round(ft.x) + 0.5, Math.round(ft.y) + 0.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    });
    ctx.globalAlpha = 1;

    ctx.restore();

    if (state.weather === 'rainy') {
      ctx.fillStyle = 'rgba(30, 64, 110, 0.14)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      raindrops.forEach(r => {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 3, r.y + 12);
      });
      ctx.stroke();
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
  buildStaticMap();
  loadState();
  setupControls();
  handleResize();
  updateHUD();
  window.addEventListener('resize', handleResize);

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
