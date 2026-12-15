(function () {
  'use strict';

  const SAVE_KEY = 'soyokaze_farm_v1';
  const TILE = 16;
  const MAP_W = 18;
  const MAP_H = 14;
  const MAX_STAMINA = 100;
  const MAX_WATER = 12;
  const SEASONS = ['はる', 'なつ', 'あき', 'ふゆ'];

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
    strawberry: {
      id: 'strawberry',
      name: 'イチゴ',
      seedName: 'イチゴの種',
      seedPrice: 80,
      sellPrice: 180,
      days: 5,
      regrow: 3,
      desc: '収穫後も3日ごとに実る！'
    },
    corn: {
      id: 'corn',
      name: 'トウモロコシ',
      seedName: 'トウモロコシの種',
      seedPrice: 100,
      sellPrice: 300,
      days: 6,
      regrow: 0,
      desc: '高く売れる黄金の恵み'
    }
  };
  const CROP_IDS = Object.keys(CROPS);

  // Tile types:
  // 'grass', 'path', 'water', 'fence', 'tree', 'house', 'door', 'bin', 'shop', 'well'
  const staticMap = [];
  const grassVariants = [];

  function buildStaticMap() {
    for (let y = 0; y < MAP_H; y++) {
      staticMap[y] = [];
      grassVariants[y] = [];
      for (let x = 0; x < MAP_W; x++) {
        grassVariants[y][x] = (x * 7 + y * 13) % 3;
        // Perimeter border
        if (y === 0 || y === MAP_H - 1 || x === 0 || x === MAP_W - 1) {
          staticMap[y][x] = (x + y) % 2 === 0 ? 'tree' : 'fence';
        } else {
          staticMap[y][x] = 'grass';
        }
      }
    }

    // Extra decorative trees in corners
    const extraTrees = [[1, 1], [16, 1], [16, 2], [1, 12], [16, 12]];
    extraTrees.forEach(([x, y]) => { staticMap[y][x] = 'tree'; });

    // House footprint: x=2..4, y=1..3 (door at 3,3)
    for (let y = 1; y <= 3; y++) {
      for (let x = 2; x <= 4; x++) {
        staticMap[y][x] = 'house';
      }
    }
    staticMap[3][3] = 'door';

    // Shipping Bin right next to house
    staticMap[3][5] = 'bin';

    // Seed Shop Stall: x=11..12, y=2
    staticMap[2][11] = 'shop';
    staticMap[2][12] = 'shop';

    // Well
    staticMap[5][14] = 'well';

    // Small Pond
    staticMap[9][14] = 'water';
    staticMap[9][15] = 'water';
    staticMap[10][14] = 'water';
    staticMap[10][15] = 'water';

    // Dirt Paths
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
    // Starter tilled 3x2 patch with 2 growing turnips so the farm immediately feels alive
    for (let y = 6; y <= 7; y++) {
      for (let x = 5; x <= 7; x++) {
        plots[`${x},${y}`] = { tilled: true, watered: false, crop: null };
      }
    }
    plots['5,6'].crop = { id: 'turnip', age: 1 };
    plots['6,6'].crop = { id: 'turnip', age: 2 }; // Ready to harvest right away!

    return {
      year: 1,
      seasonIndex: 0,
      day: 1,
      weather: 'sunny', // 'sunny' | 'rainy'
      gold: 300,
      stamina: MAX_STAMINA,
      water: MAX_WATER,
      tool: 'hoe', // 'hoe' | 'water' | 'seed' | 'hand'
      selectedSeed: 'turnip',
      seeds: { turnip: 5, potato: 2, strawberry: 0, corn: 0 },
      bag: { turnip: 0, potato: 0, strawberry: 0, corn: 0 },
      shippedToday: { turnip: 0, potato: 0, strawberry: 0, corn: 0 },
      plots,
      player: {
        x: 6 * TILE + TILE / 2,
        y: 5 * TILE + TILE / 2,
        dir: 'down'
      }
    };
  }

  let state = createInitialState();

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.plots && parsed.player) {
        state = Object.assign(createInitialState(), parsed);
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
  let tapTarget = null; // { x, y, interactTile: { tx, ty } | null }
  let modalOpen = false;
  let isSleeping = false;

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
  const elStaminaFill = document.getElementById('staminaFill');
  const elStaminaText = document.getElementById('staminaText');
  const elWaterFill = document.getElementById('waterFill');
  const elSeedSlotName = document.getElementById('seedSlotName');
  const elSeedSlotCount = document.getElementById('seedSlotCount');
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
    }, 1800);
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
    floatTexts.push({ x: wx, y: wy, text, color, life: 1.05 });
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
    if (t === 'bin') return { type: 'bin', icon: '📦', label: 'しゅっか', hint: '出荷箱：収穫した作物を出荷する' };
    if (t === 'shop') return { type: 'shop', icon: '🏪', label: 'たね屋', hint: 'たね屋さん：種を買う' };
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
    } else {
      elActionIcon.textContent = '🧺';
      elActionLabel.textContent = 'しらべる';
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

    // 1. Contextual World Interactions (always prioritized!)
    if (ctxInfo) {
      if (ctxInfo.type === 'sleep') {
        SoundFX.click();
        startSleepSequence();
        return;
      }
      if (ctxInfo.type === 'shop') {
        SoundFX.click();
        openShopModal();
        return;
      }
      if (ctxInfo.type === 'water_src') {
        state.water = MAX_WATER;
        SoundFX.refill();
        spawnParticles(wx, wy, '#7dd3fc', 12);
        spawnFloatText(wx, wy - 6, '水がいっぱい！', '#7dd3fc');
        updateHUD();
        saveState();
        return;
      }
      if (ctxInfo.type === 'bin') {
        const totalBag = getBagTotalCount();
        if (totalBag > 0) {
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
        state.bag[def.id] = (state.bag[def.id] || 0) + 1;
        if (def.regrow > 0) {
          plot.crop.age = def.days - def.regrow;
        } else {
          plot.crop = null;
        }
        SoundFX.harvest();
        spawnParticles(wx, wy, '#fde047', 12);
        spawnFloatText(wx, wy - 6, `+1 ${def.name}`, '#fde047');
        updateHUD();
        saveState();
        return;
      }
    }

    // 2. Equipped Tool Actions on Farm Field
    const key = `${tx},${ty}`;
    const plot = state.plots[key];

    if (state.tool === 'hoe') {
      if (!isFarmable(tx, ty)) {
        SoundFX.error();
        showToast('ここは耕せないみたい（草地の畑で試そう）');
        return;
      }
      if (plot && plot.tilled) {
        showToast('もう耕してあるよ！種をまこう');
        return;
      }
      if (!consumeStamina(3)) return;
      state.plots[key] = {
        tilled: true,
        watered: state.weather === 'rainy',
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
        showToast('種がないよ！たね屋さんで買おう');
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
      plot.crop = { id: seedId, age: 0 };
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
      if (!consumeStamina(2)) return;
      state.water = Math.max(0, state.water - 1);
      plot.watered = true;
      SoundFX.water();
      spawnParticles(wx, wy, '#60a5fa', 10);
      updateHUD();
      saveState();
      return;
    }

    // Hand tool inspect
    if (plot && plot.crop) {
      const def = CROPS[plot.crop.id];
      const rem = Math.max(0, def.days - plot.crop.age);
      showToast(`${def.name}：あと${rem}日で収穫（${plot.watered ? '水やり済' : '水が必要'}）`);
    } else {
      showToast('クワで耕して、種をまいてみよう！');
    }
  }

  function getBagTotalCount() {
    return CROP_IDS.reduce((sum, id) => sum + (state.bag[id] || 0), 0);
  }

  function getPendingShipGold() {
    return CROP_IDS.reduce((sum, id) => sum + (state.shippedToday[id] || 0) * CROPS[id].sellPrice, 0);
  }

  function shipAllFromBag(wx, wy) {
    let shippedCount = 0;
    let estGold = 0;
    CROP_IDS.forEach(id => {
      const qty = state.bag[id] || 0;
      if (qty > 0) {
        state.shippedToday[id] = (state.shippedToday[id] || 0) + qty;
        state.bag[id] = 0;
        shippedCount += qty;
        estGold += qty * CROPS[id].sellPrice;
      }
    });
    if (shippedCount > 0) {
      SoundFX.ship();
      if (wx !== undefined) {
        spawnParticles(wx, wy, '#fbbf24', 12);
        spawnFloatText(wx, wy - 8, `出荷 +${estGold}G予定`, '#fde047');
      }
      showToast(`${shippedCount}個の作物を出荷箱に入れた！（今夜 +${estGold}G）`);
      updateHUD();
      saveState();
    }
  }

  // --- Sleep & Next Day ---
  function startSleepSequence() {
    isSleeping = true;
    tapTarget = null;
    elFadeCurtain.classList.add('active');

    setTimeout(() => {
      // Calculate shipping earnings
      const shippedRows = [];
      let totalEarned = 0;
      CROP_IDS.forEach(id => {
        const qty = state.shippedToday[id] || 0;
        if (qty > 0) {
          const val = qty * CROPS[id].sellPrice;
          totalEarned += val;
          shippedRows.push({ name: CROPS[id].name, qty, val });
          state.shippedToday[id] = 0;
        }
      });
      state.gold += totalEarned;

      // Advance calendar
      state.day++;
      if (state.day > 15) {
        state.day = 1;
        state.seasonIndex++;
        if (state.seasonIndex >= SEASONS.length) {
          state.seasonIndex = 0;
          state.year++;
        }
      }

      // Roll tomorrow's weather (~24% rain)
      state.weather = Math.random() < 0.24 ? 'rainy' : 'sunny';

      // Grow watered crops & reset watered state (or auto-water if rainy)
      Object.keys(state.plots).forEach(k => {
        const p = state.plots[k];
        if (p.crop && p.watered) {
          const def = CROPS[p.crop.id];
          if (p.crop.age < def.days) {
            p.crop.age++;
          }
        }
        p.watered = state.weather === 'rainy';
      });

      // Restore stamina & place player in front of house door
      state.stamina = MAX_STAMINA;
      state.player.x = 3 * TILE + TILE / 2;
      state.player.y = 4 * TILE + TILE / 2;
      state.player.dir = 'down';

      saveState();
      updateHUD();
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
      html += `<div class="summary-total"><span>出荷の売上</span><span>+${totalEarned} G</span></div>`;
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

  function openShopModal() {
    modalOpen = true;
    renderShopList();
    document.getElementById('shopModal').classList.remove('hidden');
  }

  function renderShopList() {
    document.getElementById('shopGoldText').textContent = `${state.gold} G`;
    const list = document.getElementById('shopList');
    list.innerHTML = '';
    CROP_IDS.forEach(id => {
      const def = CROPS[id];
      const owned = state.seeds[id] || 0;
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          <img class="item-pixel-icon" src="${Sprites.cropIconUrl(id)}" alt="${def.name}" />
          <div>
            <div class="item-title">${def.seedName} <small>(所持:${owned})</small></div>
            <div class="item-meta">${def.desc} / 売値 ${def.sellPrice}G</div>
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
    updateHUD();
    renderShopList();
    saveState();
  }

  function openBagModal(nearBin = false) {
    modalOpen = true;
    document.getElementById('pendingShipText').textContent = `${getPendingShipGold()} G`;
    const list = document.getElementById('bagList');
    list.innerHTML = '';

    // Check if near shipping bin
    const f = getFacingTile();
    const isNearBin = nearBin || (staticMap[f.ty] && staticMap[f.ty][f.tx] === 'bin');

    let hasAnyCrop = false;
    CROP_IDS.forEach(id => {
      const qty = state.bag[id] || 0;
      if (qty <= 0) return;
      hasAnyCrop = true;
      const def = CROPS[id];
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          <img class="item-pixel-icon" src="${Sprites.cropIconUrl(id)}" alt="${def.name}" />
          <div>
            <div class="item-title">${def.name} × ${qty}</div>
            <div class="item-meta">1個 ${def.sellPrice}G（合計 ${def.sellPrice * qty}G）</div>
          </div>
        </div>
      `;
      list.appendChild(row);
    });

    if (!hasAnyCrop) {
      list.innerHTML = `<p style="text-align:center;color:#6b4e35;margin:16px 0;">収穫した作物はまだありません。<br>畑で育てて収穫しよう！</p>`;
    }

    const shipAllBtn = document.getElementById('shipAllBtn');
    if (hasAnyCrop && isNearBin) {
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
    elWaterFill.style.width = `${(state.water / MAX_WATER) * 100}%`;

    const curSeed = CROPS[state.selectedSeed];
    elSeedSlotName.textContent = curSeed.seedName;
    elSeedSlotCount.textContent = state.seeds[state.selectedSeed] || 0;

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
    // Hotbar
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

    // Action button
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

    // Tap-to-walk & Tap-to-interact directly on canvas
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

      // Face tapped tile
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
        // Walk toward tapped tile (stop adjacent if solid or farmable interactive)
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

    // Keyboard support for PC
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
      else if (e.key === '4') { state.tool = 'hand'; updateHUD(); }
      else if (e.key.toLowerCase() === 'b') { openBagModal(false); }
    });
    window.addEventListener('keyup', e => {
      keys[e.key.toLowerCase()] = false;
    });

    // HUD & Modal Buttons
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
    const r = 4.5; // collision half-box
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

    // Particles & Floating Text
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

    // Raindrops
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

    // Movement input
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
          // Face target tile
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

    const speed = 64; // world pixels per second
    if (vx !== 0 || vy !== 0) {
      if (Math.abs(vx) > Math.abs(vy)) {
        state.player.dir = vx > 0 ? 'right' : 'left';
      } else {
        state.player.dir = vy > 0 ? 'down' : 'up';
      }
      const moved = tryMove(vx * speed * dt, vy * speed * dt);
      if (!moved && tapTarget) {
        tapTarget = null; // Avoid getting stuck on obstacles
      }
      walkTimer += dt;
      if (walkTimer >= 0.16) {
        walkTimer = 0;
        walkFrame = 1 - walkFrame;
      }
      updateContextUI();
    } else {
      walkFrame = 0;
    }

    // Smooth camera centered on player, clamped to map
    const worldW = MAP_W * TILE;
    const worldH = MAP_H * TILE;
    const visW = viewW / scale;
    const visH = viewH / scale;

    if (visW >= worldW) {
      camX = -(visW - worldW) / 2;
    } else {
      camX = Math.max(0, Math.min(worldW - visW, state.player.x - visW / 2));
    }
    if (visH >= worldH) {
      camY = -(visH - worldH) / 2;
    } else {
      camY = Math.max(0, Math.min(worldH - visH, state.player.y - visH / 2));
    }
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

    // 1. Ground & Soil Layer
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const px = x * TILE;
        const py = y * TILE;
        const t = staticMap[y][x];

        if (t === 'path') {
          ctx.drawImage(Sprites.path, px, py);
        } else if (t === 'water') {
          ctx.drawImage(Sprites.water[waterFrame], px, py);
        } else {
          ctx.drawImage(Sprites.grass[grassVariants[y][x]], px, py);
        }

        // Farm plot soil
        const plot = state.plots[`${x},${y}`];
        if (plot && plot.tilled) {
          ctx.drawImage(plot.watered ? Sprites.soilWet : Sprites.soilDry, px, py);
        }

        if (t === 'fence') ctx.drawImage(Sprites.fence, px, py);
        if (t === 'bin') ctx.drawImage(Sprites.shippingBin, px, py);
        if (t === 'well') ctx.drawImage(Sprites.well, px, py);
      }
    }

    // 2. Facing Tile Highlight Cursor
    const f = getFacingTile();
    if (f.tx >= 0 && f.ty >= 0 && f.tx < MAP_W && f.ty < MAP_H) {
      const pulse = 0.55 + Math.sin(animTime * 6) * 0.25;
      ctx.strokeStyle = `rgba(255, 248, 196, ${pulse})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(f.tx * TILE + 0.5, f.ty * TILE + 0.5, TILE - 1, TILE - 1);
    }

    // 3. Crops Layer
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const plot = state.plots[`${x},${y}`];
        if (!plot || !plot.crop) continue;
        const def = CROPS[plot.crop.id];
        const ratio = plot.crop.age / def.days;
        let stage = 0;
        if (ratio >= 1) stage = 3;
        else if (ratio >= 0.55) stage = 2;
        else if (ratio > 0) stage = 1;

        const bob = stage === 3 ? Math.sin(animTime * 5 + x + y) * 0.8 : 0;
        ctx.drawImage(Sprites.crops[plot.crop.id][stage], x * TILE, y * TILE + bob);

        // Sparkle indicator when ripe
        if (stage === 3 && Math.floor(animTime * 3 + x * 2 + y) % 3 === 0) {
          ctx.fillStyle = '#fff9c4';
          ctx.fillRect(x * TILE + 11, y * TILE + 2, 2, 2);
        }
      }
    }

    // 4. Structures & Y-sorted Entities (House, Shop, Trees, Player)
    const drawables = [];

    // House (top-left at tile 2,1, size 48x48)
    drawables.push({
      sortY: 4 * TILE,
      draw: () => ctx.drawImage(Sprites.house, 2 * TILE, 1 * TILE)
    });

    // Seed Shop Stall (at tile 11,2, size 32x24)
    drawables.push({
      sortY: 3 * TILE,
      draw: () => ctx.drawImage(Sprites.shopStall, 11 * TILE, 1.5 * TILE)
    });

    // Trees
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

    // Player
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

    // 5. Particles
    particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    ctx.globalAlpha = 1;

    // 6. Floating Texts
    ctx.font = 'bold 6px sans-serif';
    ctx.textAlign = 'center';
    floatTexts.forEach(ft => {
      ctx.globalAlpha = Math.min(1, ft.life * 1.4);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(ft.text, Math.round(ft.x) + 0.5, Math.round(ft.y) + 0.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    });
    ctx.globalAlpha = 1;

    ctx.restore();

    // 7. Rain Overlay (screen space)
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

  // --- Resize Handling ---
  function handleResize() {
    const stage = document.getElementById('stage');
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(200, Math.floor(rect.width));
    viewH = Math.max(200, Math.floor(rect.height));
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Choose crisp pixel scale so ~9-11 tiles fit horizontally on phones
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
