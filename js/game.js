(function () {
  'use strict';

  const D = window.GameData;
  const APP_VERSION = 'v1.0.0';
  const SAVE_KEY = 'soyokaze_island_v2';
  const OLD_SAVE_KEY = 'soyokaze_farm_v1';
  const SLOT_KEYS = [SAVE_KEY, 'soyokaze_island_slot2', 'soyokaze_island_slot3'];
  const ACTIVE_SLOT_KEY = 'soyokaze_active_slot';
  const SETTINGS_KEY = 'soyokaze_settings_v1';
  const TILE = 16;
  const MAP_W = 24;
  const MAP_H = 18;
  const HOUSE_W = 12;
  const HOUSE_H = 9;
  const MAX_STAMINA = 100;
  const MAX_FULLNESS = 100;

  // わが家（室内）マップレイアウト（12x9）
  const HOUSE_MAP = [
    ['wall_top','wall_top','wall_top','wall_top','wall_top','wall_top','wall_top','wall_top','wall_top','wall_top','wall_top','wall_top'],
    ['wall_bot','wall_bot','wall_bot','wall_bot','wall_bot','wall_bot','wall_bot','wall_bot','wall_bot','wall_bot','wall_bot','wall_bot'],
    ['wall','floor','tv','floor','floor','fireplace','fireplace','floor','kitchen','kitchen','kitchen','wall'],
    ['wall','floor','floor','floor','floor','floor','floor','floor','floor','floor','floor','wall'],
    ['wall','diary','floor','floor','table','table','floor','floor','floor','floor','floor','wall'],
    ['wall','floor','floor','floor','floor','floor','floor','floor','floor','bed','bed','wall'],
    ['wall','floor','floor','floor','floor','floor','floor','floor','floor','bed','bed','wall'],
    ['wall','plant','floor','floor','floor','floor','floor','floor','floor','floor','plant','wall'],
    ['wall','wall','wall','wall','wall','exit','exit','wall','wall','wall','wall','wall']
  ];

  function makeItemKey(id, quality = 1, shiny = false) { return shiny ? `${id}_${quality}_shiny` : `${id}_${quality}`; }
  function parseItemKey(key) {
    let raw = String(key || '');
    let shiny = false;
    if (raw.endsWith('_shiny')) {
      shiny = true;
      raw = raw.slice(0, -6);
    }
    const idx = raw.lastIndexOf('_');
    if (idx === -1) return { id: raw, quality: 1, shiny };
    const maybeQ = Number(raw.slice(idx + 1));
    if (maybeQ >= 1 && maybeQ <= 5) {
      return { id: raw.slice(0, idx), quality: maybeQ, shiny };
    }
    return { id: raw, quality: 1, shiny };
  }

  // --- Static & Dynamic Island Map ---
  const staticMap = [];
  const grassVariants = [];

  function rebuildMap(projects, autoChestUnlocked = false) {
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

    // House (x = 2..4, y = 1..3, door at 3,3) + Mailbox (1,3) + Shipping Bin (5,3) + Auto-Chest (6,3)
    for (let y = 1; y <= 3; y++) {
      for (let x = 2; x <= 4; x++) staticMap[y][x] = 'house';
    }
    staticMap[3][3] = 'door';
    staticMap[3][1] = 'mailbox';
    staticMap[3][5] = 'bin';
    if (autoChestUnlocked) {
      staticMap[3][6] = 'auto_chest';
    }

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

    // Help Wanted Bulletin Board (next to Shop Stall)
    staticMap[2][8] = 'board';

    // Mystical Forest Spirit Shrine (Western grove, x=1, y=7..8)
    staticMap[7][1] = 'shrine';
    staticMap[8][1] = 'shrine';

    // Wooden Lampposts (auto-lit at dusk & night!)
    [[6, 2], [11, 2], [15, 7], [18, 7]].forEach(([lx, ly]) => {
      if (staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });

    // East Island Mine Cave (x = 19..20, y = 2..3) & Hot Spring (x = 17..18, y = 2..3)
    for (let y = 2; y <= 3; y++) {
      for (let x = 19; x <= 20; x++) staticMap[y][x] = 'mine';
    }
    if (projects.hotspring) {
      for (let y = 2; y <= 3; y++) {
        for (let x = 17; x <= 18; x++) staticMap[y][x] = 'hotspring';
      }
    }

    // Secret Woods Entrance (x = 17..21, y = 12): blocked by big logs until secret_woods project
    if (!projects.secret_woods) {
      for (let x = 17; x <= 21; x++) {
        staticMap[12][x] = 'big_log';
      }
    } else {
      staticMap[12][17] = 'tree';
      staticMap[12][21] = 'tree';
    }

    // Integrated Minecarts Stations (4 stops across the island)
    if (projects.minecart && D.MINECART_STOPS) {
      D.MINECART_STOPS.forEach(st => {
        if (!st.requires || projects[st.requires]) {
          staticMap[st.ty][st.tx] = 'minecart';
        }
      });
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
      [19, 4], [19, 5], [19, 7], [19, 10], [19, 11]
    ];
    if (projects.secret_woods) {
      paths.push([19, 12], [19, 13], [19, 14]);
    }
    paths.forEach(([x, y]) => {
      if (staticMap[y][x] === 'grass') staticMap[y][x] = 'path';
    });
  }

  // Swaying decorative tall-grass tufts (non-blocking ambient meadow details)
  const TALL_GRASS_SPOTS = [
    [2, 5], [13, 5], [14, 10], [15, 12], [2, 10], [12, 16], [17, 5], [18, 11], [20, 13], [21, 5]
  ];

  // Lamp coordinates for warm night glows
  const LAMP_SPOTS = [[6, 2], [11, 2], [15, 7], [18, 7]];

  function isIndoors() {
    return state && state.location === 'house';
  }

  function getMapBounds() {
    return isIndoors() ? { w: HOUSE_W, h: HOUSE_H } : { w: MAP_W, h: MAP_H };
  }

  function isFarmable(x, y) {
    if (isIndoors()) return false;
    if (!staticMap[y] || staticMap[y][x] !== 'grass') return false;
    if (state.projects.field) {
      return x >= 2 && x <= 12 && y >= 6 && y <= 15;
    }
    return x >= 3 && x <= 11 && y >= 6 && y <= 12;
  }

  function isSolid(x, y) {
    if (isIndoors()) {
      if (x < 0 || y < 0 || x >= HOUSE_W || y >= HOUSE_H) return true;
      const t = HOUSE_MAP[y][x];
      if (t !== 'floor' && t !== 'exit') return true;
      if (state.spouse && D.VILLAGERS[state.spouse] && x === 7 && y === 3) return true;
      return false;
    }
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
    const t = staticMap[y][x];
    if (t !== 'grass' && t !== 'path' && t !== 'bridge' && t !== 'pier' && t !== 'plaza') return true;
    // Check villagers
    for (const v of getActiveVillagers()) {
      if (v.tx === x && v.ty === y) return true;
    }
    return false;
  }

  function rollWeatherId() {
    const wr = Math.random();
    if (wr < 0.52) return 'sunny';
    if (wr < 0.75) return 'cloudy';
    if (wr < 0.94) return 'rainy';
    return 'storm';
  }

  function generateDailyQuest(curState) {
    const s = curState || state;
    const active = Object.values(D.VILLAGERS).filter(v => !v.unlockedBy || s.projects[v.unlockedBy]);
    const v = active[Math.floor(Math.random() * active.length)] || D.VILLAGERS.goran;
    const seasonCrops = D.CROP_IDS.filter(id => D.CROPS[id].seasons.includes(s.seasonIndex));
    const pool = [
      ...seasonCrops.map(id => ({ itemId: id, qty: 2 })),
      { itemId: 'blue_herb', qty: 2 },
      { itemId: 'red_herb', qty: 2 },
      { itemId: 'funa', qty: 1 }
    ];
    if (s.projects.bridge) pool.push({ itemId: 'copper_ore', qty: 2 }, { itemId: 'tai', qty: 1 });
    if (s.projects.barn) pool.push({ itemId: 'egg', qty: 1 }, { itemId: 'milk', qty: 1 });
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const def = D.getItemDef(pick.itemId);
    const rewardGold = Math.max(90, Math.round((def ? def.sellPrice : 50) * pick.qty * 2.2));
    return {
      villagerId: v.id,
      itemId: pick.itemId,
      qty: pick.qty,
      rewardGold,
      completed: false
    };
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

    const init = {
      year: 1,
      seasonIndex: 0,
      day: 1,
      timeMinutes: 360, // 06:00
      weather: 'sunny',
      tomorrowWeather: 'sunny',
      dailyLuck: 1,
      tvWatchedToday: false,
      gold: 300,
      stamina: MAX_STAMINA,
      fullness: MAX_FULLNESS,
      water: 12,
      tool: 'hoe',
      selectedSeed: 'turnip',
      fertilizer: 3,
      feed: 5,
      wonderfuls: { red: false, blue: false, green: false, yellow: false },
      projects: { bridge: false, barn: false, field: false, plaza: false, secret_woods: false, hotspring: false, minecart: false, fish_pond: false, tractor: false },
      seeds: { turnip: 5, potato: 2, strawberry: 0, tomato: 0, corn: 0, melon: 0, pumpkin: 0, yam: 0, winterherb: 0 },
      bag: {},
      shippedToday: {},
      discovered: {},
      stats: { harvests: 0, star3: 0, cooked: 0, fishCaught: 0, mined: 0, totalEarned: 0, crafted: 0, questsDone: 0 },
      claimedAchievements: {},
      sprinklers: {},       // { "tx,ty": "sprinkler" | "quality_sprinkler" }
      sprinklerBag: { sprinkler: 0, quality_sprinkler: 0 },
      machines: { mayo: 0, cheese: 0, jar: 0 },
      machineJobs: [],      // [{ machine, outputId, quality, readyAtMin }]
      dailyQuest: null,
      bundles: {},          // { bundleId: { itemId: true } }
      bundleCompleted: {},  // { bundleId: true }
      greenhouseUnlocked: false,
      spiritBlessing: false,
      mineMaxFloor: 1,
      spouse: null,
      dog: { x: 4.5 * TILE, y: 4.5 * TILE, petted: false },
      plots,
      herbs: [], // [{ tx, ty, id }]
      animals: [], // [{ uid, type, x, y, hearts, petted, fed, hasProduct }]
      hearts: { goran: 0, chen: 0, mirabelle: 0, lily: 0, lilia: 0, ren: 0 },
      heartEventsSeen: {},
      skills: { farming: 0, mining: 0, foraging: 0, fishing: 0, ranching: 0 },
      professions: { farming: null, mining: null, foraging: null, fishing: null, ranching: null },
      autoChest: { unlocked: false, enabled: true, input: {}, output: {} },
      mailbox: [
        {
          id: 'welcome_day1',
          from: 'ゴラン＆チェン',
          title: 'そよかぜ島へようこそ！',
          body: '移住ありがとう！ポストからは届いた手紙を受け取ったり、遠くの住人にプレゼントを郵送できるぞ。応援に少しばかりお祝い金を入れておいたから使ってくれ！',
          rewardGold: 50,
          rewardItem: null,
          rewardQty: 0,
          read: false,
          claimed: false
        }
      ],
      mailSentToday: 0,
      hotSpringUsedToday: false,
      shinyDiscovered: {},
      museumDonated: {},
      museumClaimed: {},
      tapperBag: 0,
      tappers: {},
      fishPond: { fishId: null, count: 0, product: null, productQty: 0 },
      casks: 0,
      caskJobs: [],
      seedMakerUnlocked: false,
      autoGrabberUnlocked: false,
      companionId: null,
      mailChainStage: 0,
      petsOwned: { dog: true },
      activePet: 'dog',
      weeklyWantDoneWeek: '',
      talkedToday: {},
      giftedToday: {},
      festivalDoneSeason: -1,
      location: 'farm',
      profile: {
        name: 'そら',
        farmName: 'そよかぜ牧場',
        appearance: { hair: 'chestnut', shirt: 'red', eye: 'blue', hat: 'straw' }
      },
      tutorial: {
        step1: false,
        step2: false,
        step3: false,
        rewarded: false,
        dismissed: false
      },
      homeDecor: {
        roof: 'terracotta',
        wall: 'cream',
        floor: 'oak',
        rug: 'terracotta',
        owned: {
          roof: ['terracotta'],
          wall: ['cream'],
          floor: ['oak'],
          rug: ['terracotta']
        }
      },
      player: {
        x: 6 * TILE + TILE / 2,
        y: 6 * TILE + TILE / 2,
        dir: 'down'
      }
    };
    init.dailyQuest = generateDailyQuest(init);
    return init;
  }

  let activeSlot = 0;
  try {
    const savedSlot = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
    if (savedSlot >= 0 && savedSlot < SLOT_KEYS.length) activeSlot = savedSlot;
  } catch (e) {}

  let appSettings = {
    bgmVolume: 0.7,
    sfxVolume: 0.85,
    ambientVolume: 0.65,
    muted: false,
    leftyMode: false,
    tapToWalk: true,
    autoTool: true,
    fastAnim: false,
    zoom: 'normal',
    colorTheme: 'standard',
    showInfoSuite: true
  };

  let state = createInitialState();

  function loadAppSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.bgmVolume === 'number') appSettings.bgmVolume = Math.max(0, Math.min(1, p.bgmVolume));
        if (typeof p.sfxVolume === 'number') appSettings.sfxVolume = Math.max(0, Math.min(1, p.sfxVolume));
        if (typeof p.ambientVolume === 'number') appSettings.ambientVolume = Math.max(0, Math.min(1, p.ambientVolume));
        if (typeof p.muted === 'boolean') appSettings.muted = p.muted;
        if (typeof p.leftyMode === 'boolean') appSettings.leftyMode = p.leftyMode;
        if (typeof p.tapToWalk === 'boolean') appSettings.tapToWalk = p.tapToWalk;
        if (typeof p.autoTool === 'boolean') appSettings.autoTool = p.autoTool;
        if (typeof p.fastAnim === 'boolean') appSettings.fastAnim = p.fastAnim;
        if (['wide', 'normal', 'close'].includes(p.zoom)) appSettings.zoom = p.zoom;
        if (['standard', 'earthy', 'pastel'].includes(p.colorTheme)) appSettings.colorTheme = p.colorTheme;
        if (typeof p.showInfoSuite === 'boolean') appSettings.showInfoSuite = p.showInfoSuite;
      }
    } catch (e) {}
    applyAppSettings();
  }

  function saveAppSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(appSettings)); } catch (e) {}
  }

  function applyAppSettings() {
    if (SoundFX.setBgmVolume) SoundFX.setBgmVolume(appSettings.bgmVolume);
    if (SoundFX.setSfxVolume) SoundFX.setSfxVolume(appSettings.sfxVolume);
    if (SoundFX.setAmbientVolume) SoundFX.setAmbientVolume(appSettings.ambientVolume);
    if (SoundFX.setMuted) SoundFX.setMuted(appSettings.muted);
    const muteBtn = document.getElementById('muteBtn');
    if (muteBtn) muteBtn.textContent = appSettings.muted ? '🔇' : '🔊';
    const bgmBtn = document.getElementById('bgmDockBtn');
    if (bgmBtn) bgmBtn.classList.toggle('off', appSettings.bgmVolume <= 0 || !SoundFX.isBgmEnabled());
    const touchLayer = document.getElementById('touchLayer');
    if (touchLayer) touchLayer.classList.toggle('lefty-mode', !!appSettings.leftyMode);
    const cvs = document.getElementById('gameCanvas');
    if (cvs) {
      cvs.classList.toggle('theme-earthy', appSettings.colorTheme === 'earthy');
      cvs.classList.toggle('theme-pastel', appSettings.colorTheme === 'pastel');
    }
    if (typeof handleResize === 'function') handleResize();
    if (typeof updateInfoSuiteBar === 'function') updateInfoSuiteBar();
  }

  function getMaxWater() {
    return state.wonderfuls.blue ? 30 : state.wonderfuls.red ? 20 : 12;
  }

  function getLuckBonus() {
    const f = D.FORTUNES[state.dailyLuck] || D.FORTUNES[2];
    return (f ? f.bonus : 0) + (state.spiritBlessing ? 0.12 : 0);
  }

  function getDevPercent() {
    const p = state.projects;
    const keys = Object.keys(D.PROJECTS);
    let cnt = 0;
    keys.forEach(k => { if (p[k]) cnt++; });
    return Math.round((cnt / keys.length) * 100);
  }

  function getActiveVillagers() {
    return Object.values(D.VILLAGERS).filter(v => !v.unlockedBy || state.projects[v.unlockedBy]);
  }

  // --- Phase 2 Helpers: 5 Skills, Birthdays, Mail, Automate ---
  function getSkillLevel(skillId) {
    const xp = (state.skills && state.skills[skillId]) || 0;
    const th = D.SKILL_XP_THRESHOLDS || [0, 40, 110, 220, 380];
    let lv = 1;
    for (let i = 1; i < th.length; i++) {
      if (xp >= th[i]) lv = i + 1;
    }
    return lv;
  }

  function addSkillXp(skillId, amount) {
    if (!state.skills || !D.SKILLS[skillId] || amount <= 0) return;
    const prevLv = getSkillLevel(skillId);
    state.skills[skillId] = (state.skills[skillId] || 0) + amount;
    const nextLv = getSkillLevel(skillId);
    if (nextLv > prevLv) {
      const sk = D.SKILLS[skillId];
      SoundFX.fanfare();
      if (nextLv === 3 && !(state.professions && state.professions[skillId])) {
        showToast(`⭐ ${sk.emoji}${sk.name}スキル Lv.3！島民ノートで専門職業を選べるよ！`);
      } else {
        showToast(`⭐ ${sk.emoji}${sk.name}スキルが Lv.${nextLv} にアップ！`);
      }
    }
  }

  function hasUnchosenProfession() {
    if (!state.skills || !D.SKILLS) return false;
    return Object.keys(D.SKILLS).some(id => getSkillLevel(id) >= 3 && !(state.professions && state.professions[id]));
  }

  function getTodayBirthdayVillager() {
    return getActiveVillagers().find(v => v.birthday && v.birthday.season === state.seasonIndex && v.birthday.day === state.day) || null;
  }

  // --- C3 Helpers: Meteor Shower, Traveling Collector, Weekly Market ---
  function isMeteorNight() {
    if (!state) return false;
    return ((state.seasonIndex === 1 || state.seasonIndex === 3) && state.day === 7)
      || (((state.year * 31 + state.seasonIndex * 11 + state.day * 7) % 13) === 0);
  }

  function isCollectorDay() {
    return !!(D.COLLECTOR_DAYS && D.COLLECTOR_DAYS.includes(state.day));
  }

  function getItemMarketMult(id, isShiny = false) {
    const m = D.getWeeklyMarket ? D.getWeeklyMarket(state.year, state.seasonIndex, state.day) : null;
    let mult = 1.0;
    if (m) {
      if (id === m.hotId) mult = m.hotMult;
      else if (id === m.dipId) mult = m.dipMult;
    }
    if (isCollectorDay() && (isShiny || ['star_shard', 'prism_shard', 'truffle', 'pearl', 'diamond'].includes(id))) {
      mult *= 1.5;
    }
    return mult;
  }

  function hasUnreadMail() {
    return (state.mailbox || []).some(m => !m.read || ((m.rewardGold > 0 || m.rewardItem) && !m.claimed));
  }

  function pushMail(letter) {
    if (!state.mailbox) state.mailbox = [];
    if (letter.id && state.mailbox.some(m => m.id === letter.id)) return;
    state.mailbox.unshift(Object.assign({
      id: `mail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from: 'そよかぜ島役場',
      title: 'おしらせ',
      body: '',
      rewardGold: 0,
      rewardItem: null,
      rewardQty: 0,
      read: false,
      claimed: false
    }, letter));
    if (state.mailbox.length > 20) state.mailbox.length = 20;
  }

  // C4: 4段階の手紙ストーリーチェーン（進行度に応じて自動配信）
  function checkMailStoryChain() {
    if (!D.MAIL_STORY_CHAIN) return;
    const stage = state.mailChainStage || 0;
    const next = D.MAIL_STORY_CHAIN.find(c => c.stage === stage + 1);
    if (!next) return;
    const totalDays = ((state.year - 1) * 60) + (state.seasonIndex * 15) + state.day;
    const devKeys = Object.keys(D.PROJECTS || {});
    const devPct = devKeys.length ? Math.round((devKeys.filter(k => state.projects && state.projects[k]).length / devKeys.length) * 100) : 0;
    const musCount = Object.keys(state.museumDonated || {}).filter(k => state.museumDonated[k]).length;
    const maxHeart = Math.max(0, ...Object.values(state.hearts || {}));
    let met = false;
    if (next.stage === 1) met = totalDays >= 2 || (state.stats && state.stats.harvests >= 5);
    else if (next.stage === 2) met = devPct >= 30 || musCount >= 2 || totalDays >= 6;
    else if (next.stage === 3) met = maxHeart >= 3 || (state.stats && state.stats.totalEarned >= 2500);
    else if (next.stage === 4) met = devPct >= 65 || musCount >= 6 || maxHeart >= 5;
    if (!met) return;
    const sender = D.VILLAGERS[next.from];
    pushMail({
      id: next.id,
      from: sender ? `${sender.name}（${sender.role}）` : 'そよかぜ島',
      title: next.title,
      body: next.body,
      rewardItem: next.rewardItem,
      rewardQty: next.rewardQty
    });
    state.mailChainStage = next.stage;
  }

  // C4: 住人の人間関係ネットワーク波及（大好物プレゼント時に仲良し相手も+0.25♥）
  function applyVillagerBondRipple(vId) {
    if (!D.VILLAGER_BONDS || !D.VILLAGER_BONDS[vId]) return null;
    const friendId = D.VILLAGER_BONDS[vId];
    const friend = D.VILLAGERS[friendId];
    if (!friend) return null;
    state.hearts[friendId] = Math.min(5, (state.hearts[friendId] || 0) + 0.25);
    return friend;
  }

  function getAutoChestTotalCount(mapObj) {
    return Object.values(mapObj || {}).reduce((s, n) => s + n, 0);
  }

  function runAutoChestTick() {
    if (!state.autoChest || !state.autoChest.unlocked || !state.autoChest.enabled) return 0;
    const nowMin = state.timeMinutes || 360;
    let moved = 0;

    // 1. 完成済み加工ジョブを自動で自動加工チェストの完成品スロットへ回収
    const remaining = [];
    (state.machineJobs || []).forEach(job => {
      if (nowMin >= job.readyAtMin) {
        const k = makeItemKey(job.outputId, job.quality || 1);
        state.autoChest.output[k] = (state.autoChest.output[k] || 0) + 1;
        recordDiscovery(job.outputId);
        moved++;
      } else {
        remaining.push(job);
      }
    });
    state.machineJobs = remaining;

    // 2. 空き加工マシンがあればチェストの原料スロットから自動投入
    D.ARTISAN_RECIPES.forEach(rec => {
      const owned = (state.machines && state.machines[rec.machine]) || 0;
      if (owned <= 0) return;
      while (true) {
        const busy = (state.machineJobs || []).filter(j => j.machine === rec.machine).length;
        if (busy >= owned) break;
        const matchKey = Object.keys(state.autoChest.input || {}).find(k => parseItemKey(k).id === rec.inputId && state.autoChest.input[k] > 0);
        if (!matchKey) break;
        const { quality } = parseItemKey(matchKey);
        state.autoChest.input[matchKey]--;
        if (state.autoChest.input[matchKey] <= 0) delete state.autoChest.input[matchKey];
        state.machineJobs.push({
          machine: rec.machine,
          outputId: rec.outputId,
          quality,
          readyAtMin: nowMin + rec.hours * 60
        });
        moved++;
      }
    });
    return moved;
  }

  function hasReadyMachineJob() {
    const nowMin = state.timeMinutes || 360;
    const readyJobs = (state.machineJobs || []).some(j => nowMin >= j.readyAtMin);
    const chestOut = state.autoChest && state.autoChest.unlocked && getAutoChestTotalCount(state.autoChest.output) > 0;
    return readyJobs || chestOut;
  }

  function applySprinklers() {
    const entries = Object.entries(state.sprinklers || {});
    entries.forEach(([key, kind]) => {
      const [sx, sy] = key.split(',').map(Number);
      const offsets = kind === 'quality_sprinkler'
        ? [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]
        : [[0,-1],[-1,0],[1,0],[0,1]];
      offsets.forEach(([dx, dy]) => {
        const pk = `${sx + dx},${sy + dy}`;
        if (state.plots[pk] && state.plots[pk].tilled) {
          state.plots[pk].watered = true;
        }
      });
    });
  }

  function spawnDailyHerbs() {
    state.herbs = [];
    const herbTypes = ['blue_herb', 'blue_herb', 'red_herb', 'red_herb', 'heart_herb'];
    const candidates = [
      [2, 5], [14, 5], [2, 11], [12, 11], [2, 14], [12, 14], [15, 11], [15, 14],
      [18, 5], [20, 6], [18, 10], [20, 10]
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
    // Secret Woods: 毎日レア採取物（森のベリー・トリュフ）が芽吹く！
    if (state.projects.secret_woods) {
      const secretSpots = [[17, 13], [21, 13], [17, 15], [19, 15], [21, 15]];
      let secretCount = 0;
      secretSpots.forEach(([tx, ty]) => {
        if (staticMap[ty] && staticMap[ty][tx] === 'grass' && secretCount < 3 && Math.random() < 0.72) {
          const id = Math.random() < 0.42 ? 'truffle' : 'forest_berry';
          state.herbs.push({ tx, ty, id });
          secretCount++;
        }
      });
      if (secretCount === 0) {
        state.herbs.push({ tx: 17, ty: 15, id: 'forest_berry' }, { tx: 21, ty: 15, id: 'truffle' });
      }
    }
    if (state.herbs.length === 0) {
      state.herbs.push({ tx: 2, ty: 5, id: 'blue_herb' }, { tx: 14, ty: 5, id: 'red_herb' });
    }
  }

  // セーブデータ破損時の安全補完・後方互換マージ
  function sanitizeState(parsed) {
    const init = createInitialState();
    if (!parsed || typeof parsed !== 'object' || !parsed.plots || !parsed.player) {
      return init;
    }
    const merged = Object.assign(init, parsed);
    merged.wonderfuls = Object.assign(init.wonderfuls, parsed.wonderfuls || {});
    merged.projects = Object.assign(init.projects, parsed.projects || {});
    merged.seeds = Object.assign(init.seeds, parsed.seeds || {});
    merged.hearts = Object.assign(init.hearts, parsed.hearts || {});
    merged.heartEventsSeen = Object.assign({}, parsed.heartEventsSeen || {});
    merged.skills = Object.assign(init.skills, parsed.skills || {});
    merged.professions = Object.assign(init.professions, parsed.professions || {});
    const ac = (parsed.autoChest && typeof parsed.autoChest === 'object') ? parsed.autoChest : {};
    merged.autoChest = {
      unlocked: !!ac.unlocked,
      enabled: ac.enabled !== false,
      input: Object.assign({}, ac.input || {}),
      output: Object.assign({}, ac.output || {})
    };
    merged.mailbox = Array.isArray(parsed.mailbox) ? parsed.mailbox : init.mailbox;
    merged.mailSentToday = typeof parsed.mailSentToday === 'number' ? parsed.mailSentToday : 0;
    merged.hotSpringUsedToday = !!parsed.hotSpringUsedToday;
    merged.shinyDiscovered = Object.assign({}, parsed.shinyDiscovered || {});
    merged.museumDonated = Object.assign({}, parsed.museumDonated || {});
    merged.museumClaimed = Object.assign({}, parsed.museumClaimed || {});
    merged.tapperBag = typeof parsed.tapperBag === 'number' ? parsed.tapperBag : 0;
    merged.tappers = Object.assign({}, parsed.tappers || {});
    const fp = (parsed.fishPond && typeof parsed.fishPond === 'object') ? parsed.fishPond : {};
    merged.fishPond = { fishId: fp.fishId || null, count: Number(fp.count) || 0, product: fp.product || null, productQty: Number(fp.productQty) || 0 };
    merged.casks = typeof parsed.casks === 'number' ? parsed.casks : 0;
    merged.caskJobs = Array.isArray(parsed.caskJobs) ? parsed.caskJobs : [];
    merged.seedMakerUnlocked = !!parsed.seedMakerUnlocked;
    merged.autoGrabberUnlocked = !!parsed.autoGrabberUnlocked;
    merged.stats = Object.assign(init.stats, parsed.stats || {});
    merged.discovered = Object.assign({}, parsed.discovered || {});
    merged.claimedAchievements = Object.assign({}, parsed.claimedAchievements || {});
    merged.sprinklers = Object.assign({}, parsed.sprinklers || {});
    merged.sprinklerBag = Object.assign(init.sprinklerBag, parsed.sprinklerBag || {});
    merged.machines = Object.assign(init.machines, parsed.machines || {});
    merged.machineJobs = Array.isArray(parsed.machineJobs) ? parsed.machineJobs : [];
    merged.bundles = Object.assign({}, parsed.bundles || {});
    merged.bundleCompleted = Object.assign({}, parsed.bundleCompleted || {});
    merged.profile = {
      name: String((parsed.profile && parsed.profile.name) || init.profile.name).slice(0, 10) || 'そら',
      farmName: String((parsed.profile && parsed.profile.farmName) || init.profile.farmName).slice(0, 12) || 'そよかぜ牧場',
      appearance: Object.assign({}, init.profile.appearance, (parsed.profile && parsed.profile.appearance) || {})
    };
    merged.tutorial = Object.assign({}, init.tutorial, parsed.tutorial || {});
    if (merged.day >= 2 || merged.seasonIndex > 0 || merged.year > 1) {
      merged.tutorial.step3 = true;
    }
    const hd = (parsed.homeDecor && typeof parsed.homeDecor === 'object') ? parsed.homeDecor : {};
    merged.homeDecor = {
      roof: hd.roof || 'terracotta',
      wall: hd.wall || 'cream',
      floor: hd.floor || 'oak',
      rug: hd.rug || 'terracotta',
      owned: {
        roof: Array.isArray(hd.owned && hd.owned.roof) ? [...new Set(['terracotta', ...hd.owned.roof])] : ['terracotta'],
        wall: Array.isArray(hd.owned && hd.owned.wall) ? [...new Set(['cream', ...hd.owned.wall])] : ['cream'],
        floor: Array.isArray(hd.owned && hd.owned.floor) ? [...new Set(['oak', ...hd.owned.floor])] : ['oak'],
        rug: Array.isArray(hd.owned && hd.owned.rug) ? [...new Set(['terracotta', ...hd.owned.rug])] : ['terracotta']
      }
    };
    if (!merged.tomorrowWeather || !D.WEATHERS[merged.tomorrowWeather]) merged.tomorrowWeather = rollWeatherId();
    if (!merged.weather || !D.WEATHERS[merged.weather]) merged.weather = 'sunny';
    if (typeof merged.dailyLuck !== 'number') merged.dailyLuck = 1;
    if (typeof merged.mineMaxFloor !== 'number') merged.mineMaxFloor = 1;
    if (!merged.dailyQuest) merged.dailyQuest = generateDailyQuest(merged);
    if (!merged.dog) merged.dog = init.dog;
    if (typeof merged.companionId !== 'string') merged.companionId = null;
    if (typeof merged.mailChainStage !== 'number') merged.mailChainStage = 0;
    if (!merged.petsOwned || typeof merged.petsOwned !== 'object') merged.petsOwned = { dog: true };
    merged.petsOwned.dog = true;
    if (!merged.activePet || !merged.petsOwned[merged.activePet]) merged.activePet = 'dog';
    if (typeof merged.weeklyWantDoneWeek !== 'string') merged.weeklyWantDoneWeek = '';
    if (typeof merged.timeMinutes !== 'number' || Number.isNaN(merged.timeMinutes)) merged.timeMinutes = 360;
    if (!Array.isArray(merged.herbs)) merged.herbs = [];
    if (!Array.isArray(merged.animals)) merged.animals = [];
    if (typeof merged.fullness !== 'number' || Number.isNaN(merged.fullness)) merged.fullness = MAX_FULLNESS;
    if (typeof merged.stamina !== 'number' || Number.isNaN(merged.stamina)) merged.stamina = MAX_STAMINA;
    if (typeof merged.gold !== 'number' || Number.isNaN(merged.gold)) merged.gold = 300;
    if (typeof merged.feed !== 'number') merged.feed = 5;
    if (merged.location !== 'house') merged.location = 'farm';
    if (typeof merged.player.x !== 'number' || typeof merged.player.y !== 'number') {
      merged.player = init.player;
    }
    if (merged.location === 'house') {
      merged.player.x = Math.max(1.5 * TILE, Math.min((HOUSE_W - 1.5) * TILE, merged.player.x));
      merged.player.y = Math.max(2.5 * TILE, Math.min((HOUSE_H - 1.2) * TILE, merged.player.y));
    } else {
      merged.player.x = Math.max(1.2 * TILE, Math.min((MAP_W - 1.5) * TILE, merged.player.x));
      merged.player.y = Math.max(1.2 * TILE, Math.min((MAP_H - 1.5) * TILE, merged.player.y));
    }
    if (!['down', 'up', 'left', 'right'].includes(merged.player.dir)) merged.player.dir = 'down';
    return merged;
  }

  function getSlotRaw(slotIdx) {
    try {
      const key = SLOT_KEYS[slotIdx] || SAVE_KEY;
      const raw = localStorage.getItem(key);
      if (raw) return raw;
      if (slotIdx === 0) return localStorage.getItem(OLD_SAVE_KEY);
    } catch (e) {}
    return null;
  }

  function readSlotSummary(slotIdx) {
    const raw = getSlotRaw(slotIdx);
    if (!raw) return null;
    try {
      const p = JSON.parse(raw);
      if (!p || !p.plots || !p.player) return null;
      const proj = p.projects || {};
      const keys = Object.keys(D.PROJECTS);
      const dev = Math.round((keys.filter(k => proj[k]).length / keys.length) * 100);
      return {
        slotIdx,
        name: (p.profile && p.profile.name) || 'そら',
        farmName: (p.profile && p.profile.farmName) || 'そよかぜ牧場',
        appearance: (p.profile && p.profile.appearance) || { hair: 'chestnut', shirt: 'red', eye: 'blue', hat: 'straw' },
        year: p.year || 1,
        season: D.SEASONS[p.seasonIndex || 0] || 'はる',
        day: p.day || 1,
        gold: p.gold || 0,
        dev
      };
    } catch (e) {
      return null;
    }
  }

  function setActiveSlot(slotIdx) {
    activeSlot = Math.max(0, Math.min(SLOT_KEYS.length - 1, slotIdx));
    try { localStorage.setItem(ACTIVE_SLOT_KEY, String(activeSlot)); } catch (e) {}
  }

  function loadState(slotIdx = activeSlot) {
    setActiveSlot(slotIdx);
    try {
      const raw = getSlotRaw(activeSlot);
      if (!raw) {
        state = createInitialState();
        rebuildMap(state.projects, !!(state.autoChest && state.autoChest.unlocked));
        spawnDailyHerbs();
        if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
        if (Sprites.applyHomeDecor) Sprites.applyHomeDecor(state.homeDecor);
        return false;
      }
      const parsed = JSON.parse(raw);
      state = sanitizeState(parsed);
    } catch (e) {
      console.warn('Load failed, falling back safely:', e);
      state = createInitialState();
    }
    rebuildMap(state.projects, !!(state.autoChest && state.autoChest.unlocked));
    if (state.herbs.length === 0) spawnDailyHerbs();
    if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
    if (Sprites.applyHomeDecor) Sprites.applyHomeDecor(state.homeDecor);
    return true;
  }

  function saveState() {
    try {
      const key = SLOT_KEYS[activeSlot] || SAVE_KEY;
      localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {}
  }

  // セーブ引き継ぎコードのエンコード／デコード（UTF-8安全Base64）
  function encodeSaveCode(st) {
    const json = JSON.stringify(st);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return 'SOYOKAZE2:' + btoa(bin);
  }

  function decodeSaveCode(code) {
    const trimmed = String(code || '').trim();
    const payload = trimmed.startsWith('SOYOKAZE2:') ? trimmed.slice('SOYOKAZE2:'.length) : trimmed;
    const bin = atob(payload);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || !parsed.plots || !parsed.player) {
      throw new Error('invalid save schema');
    }
    return sanitizeState(parsed);
  }

  // --- Runtime State ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  let viewW = 360, viewH = 520, scale = 3, camX = 0, camY = 0;
  let walkTimer = 0, walkFrame = 0, actionSwing = 0, actionSwingTool = 'hoe', binOpenTimer = 0, animTime = 0;
  const keys = {};
  const joy = { active: false, pointerId: null, dx: 0, dy: 0 };
  let tapTarget = null;
  let modalOpen = false;
  let isSleeping = false;
  let isTransitioning = false;
  let onTitleScreen = true;
  let currentShopTab = 'seeds';
  let currentBookTab = 'achievements';
  let currentCraftTab = 'craft';
  let currentSettingsTab = 'general';
  let currentBinTab = 'ship';
  let currentDecorTab = 'roof';
  let charCreateMode = 'new';
  let charCreateSlot = 0;
  let charDraft = { name: 'そら', farmName: 'そよかぜ牧場', appearance: { hair: 'chestnut', shirt: 'red', eye: 'blue', hat: 'straw' } };
  let pendingSwWorker = null;
  let clockAccum = 0;
  let dialogueTimer = null;
  let mineSession = null; // { floor, rocks: [{ type, broken, isLadder }], log }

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

  // --- わが家 入室・退室フェード遷移（Fast Animations対応） ---
  function enterHouse() {
    if (isTransitioning || isSleeping || modalOpen) return;
    isTransitioning = true;
    tapTarget = null;
    endFishing();
    SoundFX.click();
    const dur = appSettings.fastAnim ? 55 : 170;
    elFadeCurtain.classList.add('active');
    setTimeout(() => {
      try {
        state.location = 'house';
        state.player.x = 5.5 * TILE;
        state.player.y = 7.2 * TILE;
        state.player.dir = 'up';
        saveState();
        updateHUD();
        showToast('🏠 わが家に入ったよ！');
      } finally {
        elFadeCurtain.classList.remove('active');
        setTimeout(() => { isTransitioning = false; }, appSettings.fastAnim ? 45 : 160);
      }
    }, dur);
  }

  function exitHouse() {
    if (isTransitioning || isSleeping || modalOpen) return;
    isTransitioning = true;
    tapTarget = null;
    SoundFX.click();
    const dur = appSettings.fastAnim ? 55 : 170;
    elFadeCurtain.classList.add('active');
    setTimeout(() => {
      try {
        state.location = 'farm';
        state.player.x = 3.5 * TILE;
        state.player.y = 4.3 * TILE;
        state.player.dir = 'down';
        saveState();
        updateHUD();
      } finally {
        elFadeCurtain.classList.remove('active');
        setTimeout(() => { isTransitioning = false; }, appSettings.fastAnim ? 45 : 160);
      }
    }, dur);
  }

  // AutoToolSelect（目の前のマスに応じて最適な道具を判定）
  function resolveAutoTool(tx, ty) {
    if (!appSettings.autoTool || isIndoors()) return state.tool;
    if (state.tool === 'fertilizer') return 'fertilizer';
    const plot = state.plots[`${tx},${ty}`];
    if (plot && plot.tilled) {
      if (!plot.crop) {
        const sDef = D.CROPS[state.selectedSeed];
        const canPlant = sDef && (state.seeds[state.selectedSeed] || 0) > 0 && (state.greenhouseUnlocked || sDef.seasons.includes(state.seasonIndex));
        if (canPlant) return 'seed';
      }
      if (!plot.watered && state.water > 0) return 'water';
      return state.tool;
    }
    if (isFarmable(tx, ty)) return 'hoe';
    return state.tool;
  }

  function getTargetContext(tx, ty) {
    if (isIndoors()) {
      const pTile = getPlayerTile();
      // 玄関マット上に立って下を向いている場合は外へ出る案内を表示
      if (HOUSE_MAP[pTile.ty] && HOUSE_MAP[pTile.ty][pTile.tx] === 'exit' && state.player.dir === 'down') {
        return { type: 'exit_house', icon: '🚪', label: '外へ出る', hint: '玄関マット：外の牧場へ出る' };
      }
      if (tx < 0 || ty < 0 || tx >= HOUSE_W || ty >= HOUSE_H) return null;
      if (state.spouse && D.VILLAGERS[state.spouse] && tx === 7 && ty === 3) {
        const sp = D.VILLAGERS[state.spouse];
        return { type: 'villager', villager: sp, icon: '💬', label: 'はなす', hint: `${sp.name}（パートナー）と話す・プレゼント` };
      }
      const t = HOUSE_MAP[ty][tx];
      if (t === 'tv') return { type: 'house_tv', pxIcon: 'tv', icon: '📺', label: 'テレビ', hint: 'そよかぜテレビ：天気＆運勢・模様替え・クラフト' };
      if (t === 'kitchen') return { type: 'house_kitchen', pxIcon: 'cook', icon: '🍳', label: '料理する', hint: 'キッチン：採れた作物でおいしい料理を作ろう！' };
      if (t === 'bed') return { type: 'house_bed', icon: '🛏️', label: 'ねる', hint: 'ふかふかベッド：ぐっすり眠って翌日へすすむ' };
      if (t === 'diary') return { type: 'house_diary', pxIcon: 'book', icon: '📖', label: '日記', hint: '日記デスク：これまでの記録をセーブする' };
      if (t === 'fireplace') return { type: 'house_fireplace', icon: '🔥', label: 'あたたまる', hint: 'レンガの暖炉：パチパチ燃える炎でぽかぽか' };
      if (t === 'table') return { type: 'house_decor', icon: '🎨', label: '模様替え', hint: '模様替えカタログ：屋根・壁紙・床・ラグをカスタム！' };
      if (t === 'exit') return { type: 'exit_house', icon: '🚪', label: '外へ出る', hint: '玄関マット：外の牧場へ出る' };
      return null;
    }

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

    // 4. Static Map Objects & Placed Sprinklers
    const t = staticMap[ty][tx];
    if (t === 'door' || t === 'house') return { type: 'enter_house', icon: '🚪', label: '家に入る', hint: 'わが家：中に入ってテレビ・料理・模様替え・ベッド！' };
    if (t === 'mailbox') {
      const unread = hasUnreadMail();
      return { type: 'mailbox', icon: unread ? '✉️' : '📮', label: 'ポスト', hint: unread ? '📮 そよかぜポスト：新しい手紙が届いているよ！' : '📮 そよかぜポスト：手紙を読む・住人へ郵便で贈る' };
    }
    if (t === 'auto_chest') {
      const outN = getAutoChestTotalCount(state.autoChest && state.autoChest.output);
      return { type: 'auto_chest', icon: '📦', label: '自動箱', hint: outN > 0 ? `📦 自動加工チェスト：完成品 ${outN}個を回収しよう！` : '📦 自動加工チェスト（Automate）：原料を預けて自動加工！' };
    }
    if (t === 'minecart') {
      return { type: 'minecart', icon: '🚃', label: 'トロッコ', hint: '🚃 島内トロッコ駅：10分で島の各拠点へワープ移動！' };
    }
    if (t === 'hotspring') {
      return { type: 'hotspring', icon: '♨️', label: '温泉', hint: state.hotSpringUsedToday ? '♨️ そよかぜ温泉（本日は入浴済み・また明日！）' : '♨️ そよかぜ温泉：60分浸かって体力＆おなか全回復！（1日1回）' };
    }
    if (t === 'big_log') {
      return { type: 'big_log', pxIcon: 'dev', icon: '🪵', label: '倒木', hint: '秘密の森への倒木！🔨開拓「秘密の森の倒木撤去」で通れるよ' };
    }
    if (t === 'tree') {
      const tk = `${tx},${ty}`;
      const tap = state.tappers && state.tappers[tk];
      if (tap && tap.ready) {
        const sDef = D.ITEMS[tap.product] || { name: '樹液', emoji: '🍁' };
        return { type: 'tapper_harvest', tapKey: tk, icon: sDef.emoji, label: '樹液収穫', hint: `${sDef.emoji} ${sDef.name}が採取できるよ！` };
      }
      if (tap) {
        return { type: 'tapper_wait', icon: '🍁', label: '樹液待ち', hint: `🍁 樹液タップ稼働中（収穫まであと${tap.daysLeft}日）` };
      }
      if ((state.tapperBag || 0) > 0) {
        return { type: 'tapper_place', tapKey: tk, icon: '🍁', label: 'タップ装着', hint: `🍁 木に樹液タップを取り付ける（残り${state.tapperBag}個）` };
      }
    }
    if (t === 'bin') {
      const pend = getPendingShipGold();
      return { type: 'bin', icon: '📦', label: '出荷箱', hint: pend > 0 ? `出荷箱（今夜 +${pend.toLocaleString()}G 予定・出し入れOK）` : '出荷箱：+10%ボーナスで出荷（取り戻しOK）' };
    }
    if (t === 'board') return { type: 'board', pxIcon: 'board', icon: '📋', label: '掲示板', hint: '島の掲示板：今日のお手伝いクエストを確認！' };
    if (t === 'shrine') return { type: 'shrine', pxIcon: 'shrine', icon: '🌿', label: '精霊の祠', hint: '精霊の祠：バンドル奉納で温室や加護を解放！' };
    if (t === 'shop') return { type: 'shop', pxIcon: 'shop', icon: '🏪', label: 'ショップ', hint: '牧場ショップ：種・すてき・動物・売却' };
    if (t === 'broken_bridge') return { type: 'broken_bridge', pxIcon: 'dev', icon: '🔨', label: 'かいたく', hint: '橋が壊れている！🔨開拓で直そう（400G）' };
    if (t === 'mine') return { type: 'mine', pxIcon: 'pickaxe', icon: '⛏️', label: '鉱山へ', hint: `東の鉱山（到達 B${state.mineMaxFloor || 1}F）：地下10階を目指して採掘！` };
    if (t === 'barn') return { type: 'shop_animals', icon: '🐄', label: '動物小屋', hint: '動物小屋：ショップでニワトリ・ウシを増やそう' };
    if (t === 'plaza' && state.day === 15 && state.festivalDoneSeason !== state.seasonIndex) {
      return { type: 'festival', icon: '🏆', label: '作物祭り', hint: '🏆 本日は季節の作物祭り！参加しよう！' };
    }
    if (t === 'well') return { type: 'water_src', pxIcon: 'water', icon: '💧', label: '水くみ', hint: '井戸：じょうろに水をくむ' };
    if (t === 'water' || t === 'pier') {
      if (state.projects.fish_pond && tx >= 13 && tx <= 14 && ty >= 12 && ty <= 13 && state.tool !== 'water') {
        const fp = state.fishPond || {};
        return {
          type: 'fish_pond', icon: '🐟', label: '養殖池',
          hint: fp.fishId ? `🐟 養殖池（${D.ITEMS[fp.fishId].name}×${fp.count}）${fp.productQty > 0 ? '：副産物あり！' : ''}` : '🐟 魚の養殖池：釣った魚を入れて増殖＆副産物を生産！'
        };
      }
      if (state.tool === 'water') return { type: 'water_src', pxIcon: 'water', icon: '💧', label: '水くみ', hint: '水場：じょうろに水をくむ' };
      return { type: 'fish', isOcean: tx >= 20, icon: '🎣', label: 'つり', hint: tx >= 20 ? '東の海桟橋：大物を狙って釣りをする！' : '池：タイミングよく魚を釣る！' };
    }

    // 4b. Placed Sprinkler (tap to pick up back to bag)
    if (state.sprinklers && state.sprinklers[`${tx},${ty}`]) {
      const spKind = state.sprinklers[`${tx},${ty}`];
      const spDef = D.CRAFTS[spKind];
      return { type: 'pickup_sprinkler', spKind, icon: spDef ? spDef.emoji : '💦', label: '回収', hint: `${spDef ? spDef.name : 'スプリンクラー'}：毎朝周囲を自動水やり（タップで回収）` };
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

  function setActionIcon(pxId, fallbackEmoji) {
    const url = pxId && Sprites.uiIconUrl ? Sprites.uiIconUrl(pxId) : '';
    if (url) {
      elActionIcon.innerHTML = `<img class="px-ui-img" src="${url}" alt="" />`;
    } else {
      elActionIcon.textContent = fallbackEmoji || '✨';
    }
  }

  function updateContextUI() {
    if (fishing) {
      setActionIcon(null, '🎣');
      elActionLabel.textContent = fishing.phase === 'bite' ? 'ひく！！' : 'まつ…';
      return;
    }
    const f = getFacingTile();
    const ctxInfo = getTargetContext(f.tx, f.ty);
    if (ctxInfo) {
      setActionIcon(ctxInfo.pxIcon, ctxInfo.icon);
      elActionLabel.textContent = ctxInfo.label;
      elContextPrompt.textContent = ctxInfo.hint;
      elContextPrompt.classList.remove('hidden');
      return;
    }

    // UI Info Suite 2: 未成熟作物の残り日数＆水やり状況をさりげなく表示
    const plot = !isIndoors() ? state.plots[`${f.tx},${f.ty}`] : null;
    if (plot && plot.crop) {
      const def = D.CROPS[plot.crop.id];
      if (def) {
        const rem = Math.max(1, def.days - plot.crop.age);
        elContextPrompt.textContent = `🌱 ${def.name}：収穫まであと${rem}日（${plot.watered ? '💧水やり済' : '乾き'}）`;
        elContextPrompt.classList.remove('hidden');
      } else {
        elContextPrompt.classList.add('hidden');
      }
    } else {
      elContextPrompt.classList.add('hidden');
    }

    if (isIndoors()) {
      setActionIcon(null, '🏠');
      elActionLabel.textContent = 'しらべる';
      return;
    }
    const activeTool = resolveAutoTool(f.tx, f.ty);
    if (activeTool === 'hoe') { setActionIcon('hoe', '⛏️'); elActionLabel.textContent = 'たがやす'; }
    else if (activeTool === 'water') { setActionIcon('water', '🚿'); elActionLabel.textContent = '水やり'; }
    else if (activeTool === 'seed') { setActionIcon('seed', '🌱'); elActionLabel.textContent = '種まき'; }
    else if (activeTool === 'fertilizer') { setActionIcon('fertilizer', '✨'); elActionLabel.textContent = 'ひりょう'; }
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
    // Success catch! (TV Luck + Spirit Blessing + Angler profession increases rare big fish chance)
    const luck = getLuckBonus();
    const isAngler = state.professions && state.professions.fishing === 'angler';
    const anglerBonus = (isAngler ? 0.18 : 0) + (state.companionId === 'lily' ? 0.15 : 0);
    const pool = fishing.isOcean
      ? (Math.random() < 0.28 + luck + anglerBonus ? ['maguro', 'tai'] : ['tai', 'tai', 'maguro', 'funa'])
      : (Math.random() < 0.25 + luck + anglerBonus ? ['tai', 'funa'] : ['funa', 'funa', 'tai']);
    const fishId = pool[Math.floor(Math.random() * pool.length)];
    const qRoll = Math.random() + (state.wonderfuls.yellow ? 0.2 : 0) + luck * 0.5 + anglerBonus;
    const quality = qRoll > 0.85 ? 3 : qRoll > 0.45 ? 2 : 1;
    const isShiny = Math.random() < (0.05 + Math.max(0, luck) * 0.12);
    const key = makeItemKey(fishId, quality, isShiny);
    state.bag[key] = (state.bag[key] || 0) + 1;
    recordDiscovery(fishId);
    if (isShiny) {
      if (!state.shinyDiscovered) state.shinyDiscovered = {};
      state.shinyDiscovered[fishId] = true;
    }
    state.stats.fishCaught = (state.stats.fishCaught || 0) + 1;
    addSkillXp('fishing', 12);
    const def = D.ITEMS[fishId];
    const qInfo = D.QUALITIES[quality];
    if (isShiny) SoundFX.fanfare();
    else SoundFX.harvest();
    spawnParticles(fishing.wx, fishing.wy, isShiny ? '#f472b6' : qInfo.color, isShiny ? 24 : 16);
    spawnFloatText(fishing.wx, fishing.wy - 8, isShiny ? `🌈 色違い${def.name}！！` : `🎣 ${qInfo.stars} ${def.name}！`, isShiny ? '#f472b6' : qInfo.color);
    showToast(isShiny ? `🌈 超レア！虹色の「${def.name}」を釣り上げた！（売値2倍！）` : `${qInfo.stars} ${def.name} を釣り上げた！`);
    endFishing();
    updateHUD();
    saveState();
  }

  function endFishing() {
    fishing = null;
    elFishingBanner.classList.add('hidden', 'bite');
    updateContextUI();
  }

  // --- Quality Calculation (Sun + Water Balance + Fertilizer + Yellow Wonderful + Luck) ---
  function rollHarvestQuality(plot) {
    let score = Math.random() * 26 + getLuckBonus() * 25;
    if (plot.fertilized) score += 42;
    if (state.wonderfuls.yellow) score += 22;
    const sun = (plot.crop && plot.crop.sunPoints) || 0;
    const wat = (plot.crop && plot.crop.waterPoints) || 0;
    score += Math.min(24, (sun + wat) * 3);
    if (sun > 0 && wat > 0 && Math.abs(sun - wat * 2) <= 3) score += 12;

    if (score >= 74) return 3;
    if (score >= 40) return 2;
    return 1;
  }

  // --- Main Action Handler ---
  function performAction(overrideTile = null) {
    if (modalOpen || isSleeping || isTransitioning) return;
    if (fishing) {
      handleFishingTap();
      return;
    }

    const center = overrideTile || getFacingTile();
    const { tx, ty } = center;
    const bounds = getMapBounds();
    const wx = tx * TILE + TILE / 2;
    const wy = ty * TILE + TILE / 2;
    const ctxInfo = getTargetContext(tx, ty);

    // 1. Contextual World / Indoor Interactions
    if (ctxInfo) {
      if (ctxInfo.type === 'enter_house') { enterHouse(); return; }
      if (ctxInfo.type === 'exit_house') { exitHouse(); return; }
      if (ctxInfo.type === 'house_tv') { SoundFX.click(); openHouseModal(); return; }
      if (ctxInfo.type === 'house_kitchen') { SoundFX.click(); openCookModal(); return; }
      if (ctxInfo.type === 'house_bed') { SoundFX.click(); startSleepSequence(); return; }
      if (ctxInfo.type === 'house_diary') {
        saveState();
        SoundFX.coin();
        spawnParticles(wx, wy, '#fde047', 10);
        spawnFloatText(wx, wy - 6, 'セーブ完了📖', '#fde047');
        showToast('📖 今日の日記を書いてセーブしたよ！');
        return;
      }
      if (ctxInfo.type === 'house_fireplace') {
        SoundFX.pet();
        spawnParticles(wx, wy - 4, '#fb923c', 10);
        spawnFloatText(wx, wy - 8, 'ぽかぽか🔥', '#fed7aa');
        showToast('🔥 パチパチと暖炉の火が燃えていて気持ちいい…！');
        return;
      }
      if (ctxInfo.type === 'house_decor') { SoundFX.click(); openHomeDecorModal('wall'); return; }
      if (ctxInfo.type === 'mailbox') { SoundFX.click(); openMailModal('inbox'); return; }
      if (ctxInfo.type === 'auto_chest') { SoundFX.click(); openAutoChestModal(); return; }
      if (ctxInfo.type === 'minecart') { SoundFX.click(); openMinecartModal(); return; }
      if (ctxInfo.type === 'hotspring') { useHotSpring(wx, wy); return; }
      if (ctxInfo.type === 'big_log') { SoundFX.click(); openDevModal(); return; }
      if (ctxInfo.type === 'tapper_place') {
        state.tapperBag = Math.max(0, (state.tapperBag || 0) - 1);
        const isSecret = tx >= 17 && ty >= 12;
        const product = isSecret ? 'secret_nectar' : ((tx + ty) % 2 === 0 ? 'maple_syrup' : 'oak_resin');
        state.tappers[ctxInfo.tapKey] = { product, daysLeft: 2, ready: false };
        SoundFX.hoe();
        spawnParticles(wx, wy, '#fbbf24', 12);
        showToast(`🍁 樹液タップを取り付けた！（2日後に${D.ITEMS[product].name}が採れるよ）`);
        updateHUD();
        saveState();
        return;
      }
      if (ctxInfo.type === 'tapper_harvest') {
        const tap = state.tappers[ctxInfo.tapKey];
        if (tap && tap.ready) {
          const k = makeItemKey(tap.product, 2);
          const tapQty = state.companionId === 'lilia' ? 2 : 1;
          state.bag[k] = (state.bag[k] || 0) + tapQty;
          recordDiscovery(tap.product);
          addSkillXp('foraging', 10);
          tap.ready = false;
          tap.daysLeft = 2;
          SoundFX.harvest();
          spawnParticles(wx, wy, '#fde047', 14);
          spawnFloatText(wx, wy - 6, `+${tapQty} ${D.ITEMS[tap.product].name}`, '#fde047');
          showToast(`🍁 ${D.ITEMS[tap.product].name}を採取した！`);
          updateHUD();
          saveState();
        }
        return;
      }
      if (ctxInfo.type === 'tapper_wait') {
        SoundFX.click();
        showToast(ctxInfo.hint);
        return;
      }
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
          addSkillXp('ranching', 10);
          SoundFX.harvest();
          spawnParticles(a.x, a.y, '#fde047', 12);
          spawnFloatText(a.x, a.y - 8, `${D.QUALITIES[quality].stars} ${D.ITEMS[aDef.product].name}`, '#fde047');
        } else {
          if (!a.petted) {
            a.petted = true;
            const heartGain = (state.professions && state.professions.ranching === 'shepherd') ? 2 : 1;
            a.hearts = Math.min(5, a.hearts + heartGain);
            addSkillXp('ranching', 6);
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
        const isGatherer = state.professions && state.professions.foraging === 'gatherer';
        const isForester = state.professions && state.professions.foraging === 'forester';
        const quality = isGatherer ? (Math.random() < 0.45 ? 3 : 2) : (Math.random() < 0.2 ? 2 : 1);
        const qty = (isForester && Math.random() < 0.35) ? 2 : 1;
        const isShiny = Math.random() < (0.05 + Math.max(0, getLuckBonus()) * 0.12);
        const key = makeItemKey(h.id, quality, isShiny);
        state.bag[key] = (state.bag[key] || 0) + qty;
        recordDiscovery(h.id);
        if (isShiny) {
          if (!state.shinyDiscovered) state.shinyDiscovered = {};
          state.shinyDiscovered[h.id] = true;
        }
        addSkillXp('foraging', 10);
        state.herbs = state.herbs.filter(x => x !== h);
        if (isShiny) SoundFX.fanfare();
        else SoundFX.harvest();
        spawnParticles(wx, wy, isShiny ? '#f472b6' : '#6ee7b7', isShiny ? 20 : 10);
        spawnFloatText(wx, wy - 6, isShiny ? `🌈 色違い${D.ITEMS[h.id].name}！` : `+${qty} ${D.QUALITIES[quality].stars}${D.ITEMS[h.id].name}`, isShiny ? '#f472b6' : '#6ee7b7');
        if (isShiny) showToast(`🌈 レア光沢！虹色の「${D.ITEMS[h.id].name}」を発見！（売値2倍！）`);
        updateHUD();
        saveState();
        return;
      }
      if (ctxInfo.type === 'board') { SoundFX.click(); openBoardModal(); return; }
      if (ctxInfo.type === 'shrine') { SoundFX.click(); openShrineModal(); return; }
      if (ctxInfo.type === 'shop') { SoundFX.click(); openShopModal('seeds'); return; }
      if (ctxInfo.type === 'shop_animals') { SoundFX.click(); openShopModal('animals'); return; }
      if (ctxInfo.type === 'broken_bridge') { SoundFX.click(); openDevModal(); return; }
      if (ctxInfo.type === 'festival') { SoundFX.click(); openFestivalModal(); return; }
      if (ctxInfo.type === 'mine') { SoundFX.click(); openMineModal(); return; }
      if (ctxInfo.type === 'fish_pond') { SoundFX.click(); openFishPondModal(); return; }
      if (ctxInfo.type === 'fish') { startFishing(wx, wy, ctxInfo.isOcean); return; }
      if (ctxInfo.type === 'pickup_sprinkler') {
        delete state.sprinklers[`${tx},${ty}`];
        state.sprinklerBag[ctxInfo.spKind] = (state.sprinklerBag[ctxInfo.spKind] || 0) + 1;
        SoundFX.click();
        spawnParticles(wx, wy, '#7dd3fc', 8);
        showToast('スプリンクラーを回収したよ！（🛠️クラフトから再設置できます）');
        updateHUD();
        saveState();
        return;
      }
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
        binOpenTimer = 0.45;
        SoundFX.click();
        openShippingBinModal(getBagTotalCount() > 0 ? 'ship' : 'retrieve');
        return;
      }
      if (ctxInfo.type === 'harvest') {
        const key = `${tx},${ty}`;
        const plot = state.plots[key];
        const def = D.CROPS[plot.crop.id];
        const quality = rollHarvestQuality(plot);
        const qInfo = D.QUALITIES[quality];
        const val = D.getItemValue(def.id, quality, false, state.wonderfuls.yellow, state.professions);
        const itemKey = makeItemKey(def.id, quality);
        state.bag[itemKey] = (state.bag[itemKey] || 0) + 1;
        recordDiscovery(def.id);
        state.stats.harvests = (state.stats.harvests || 0) + 1;
        if (quality === 3) state.stats.star3 = (state.stats.star3 || 0) + 1;
        addSkillXp('farming', 10);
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

    if (isIndoors()) {
      showToast('🏠 ベッド・テレビ・キッチン・日記机・テーブル（模様替え）や玄関マットを調べてみよう！');
      return;
    }

    if (tx < 0 || ty < 0 || tx >= bounds.w || ty >= bounds.h) return;
    const autoPicked = resolveAutoTool(tx, ty);
    if (autoPicked !== state.tool) {
      state.tool = autoPicked;
    }
    actionSwing = appSettings.fastAnim ? 0.09 : 0.18;
    actionSwingTool = state.tool;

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
      addSkillXp('farming', 2 * valid.length);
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
      if (state.activePet === 'turtle' && Math.random() < 0.30) {
        spawnFloatText(wx, wy - 8, '🐢 節水！', '#7dd3fc');
      } else {
        state.water = Math.max(0, state.water - 1);
      }
      valid.forEach(t => {
        state.plots[`${t.tx},${t.ty}`].watered = true;
        spawnParticles(t.tx * TILE + 8, t.ty * TILE + 8, '#60a5fa', 7);
      });
      addSkillXp('farming', 2);
      if (state.tutorial) state.tutorial.step2 = true;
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
      if (!state.greenhouseUnlocked && !def.seasons.includes(state.seasonIndex)) {
        SoundFX.error();
        const seasonNames = def.seasons.map(i => D.SEASONS[i]).join('・');
        showToast(`${def.name}は「${seasonNames}」の作物だよ！（温室解放で全季節OK）`);
        return;
      }
      const plot = state.plots[`${tx},${ty}`];
      if (!plot || !plot.tilled) { SoundFX.error(); showToast('まずクワで地面を耕そう！'); return; }
      if (plot.crop) { showToast('ここにはもう種がまかれているよ'); return; }
      if (state.sprinklers && state.sprinklers[`${tx},${ty}`]) { showToast('スプリンクラーの上にはまけないよ'); return; }
      state.seeds[seedId]--;
      plot.crop = { id: seedId, age: 0, sunPoints: 0, waterPoints: 0 };
      if (state.tutorial) state.tutorial.step2 = true;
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
      binOpenTimer = 0.55;
      SoundFX.ship();
      if (wx !== undefined) {
        spawnParticles(wx, wy, '#fbbf24', 14);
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
    if (isSleeping) return;
    isSleeping = true;
    tapTarget = null;
    endFishing();
    elFadeCurtain.classList.add('active');

    setTimeout(() => {
      try {
        const wasMeteor = isMeteorNight();
        const sleptLate = (state.timeMinutes || 360) >= 1260;
        const prevYear = state.year;
        const entries = getSortedItemEntries(state.shippedToday);
        const shippedRows = [];
        let totalEarned = 0;
        entries.forEach(e => {
          const val = e.qty * D.getItemValue(e.id, e.quality, true, state.wonderfuls.yellow, state.professions, e.shiny, getItemMarketMult(e.id, e.shiny));
          totalEarned += val;
          shippedRows.push({ name: `${e.shiny ? '🌈' : ''}${D.QUALITIES[e.quality].stars} ${D.getItemDef(e.id).name}`, qty: e.qty, val });
        });
        if (totalEarned > 0 && state.companionId === 'chen') {
          const bonus = Math.round(totalEarned * 0.08);
          totalEarned += bonus;
          shippedRows.push({ name: '🏮 チェン同行ボーナス(+8%)', qty: 1, val: bonus });
        } else if (totalEarned > 0 && state.companionId === 'mirabelle') {
          const bonus = Math.round(totalEarned * 0.05);
          totalEarned += bonus;
          shippedRows.push({ name: '🐄 ミラベル同行ボーナス(+5%)', qty: 1, val: bonus });
        }
        state.shippedToday = {};
        state.gold += totalEarned;
        state.stats.totalEarned = (state.stats.totalEarned || 0) + totalEarned;

        let meteorNote = '';
        if (wasMeteor) {
          const shardQty = sleptLate ? 2 : 1;
          const sk = makeItemKey('star_shard', 2);
          state.bag[sk] = (state.bag[sk] || 0) + shardQty;
          recordDiscovery('star_shard');
          meteorNote = `🌠 昨夜の流星群で「星の欠片 × ${shardQty}」が畑に降り注いだ！`;
        }

        const prevSeason = state.seasonIndex;
        const prevWeather = D.WEATHERS[state.weather] || D.WEATHERS.sunny;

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
        const yearChanged = state.year > prevYear;
        const seasonChanged = state.seasonIndex !== prevSeason;
        SoundFX.setSeason(state.seasonIndex);

        // Apply forecasted weather & roll next day's forecast + daily TV luck!
        state.weather = (state.tomorrowWeather && D.WEATHERS[state.tomorrowWeather]) ? state.tomorrowWeather : rollWeatherId();
        state.tomorrowWeather = rollWeatherId();
        state.dailyLuck = Math.floor(Math.random() * D.FORTUNES.length);
        state.tvWatchedToday = false;
        const newWeather = D.WEATHERS[state.weather];

        // Grow crops with Sun & Water points (Greenhouse protects out-of-season crops!)
        Object.keys(state.plots).forEach(k => {
          const p = state.plots[k];
          if (p.crop) {
            const def = D.CROPS[p.crop.id];
            if (seasonChanged && !state.greenhouseUnlocked && def && !def.seasons.includes(state.seasonIndex)) {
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

        // Automatic Morning Sprinklers & Tree Tappers!
        applySprinklers();
        Object.values(state.tappers || {}).forEach(tap => {
          if (!tap.ready) {
            tap.daysLeft = Math.max(0, (tap.daysLeft || 1) - 1);
            if (tap.daysLeft <= 0) tap.ready = true;
          }
        });

        // Complete overnight artisan machine jobs & run Automate Auto-Chest
        (state.machineJobs || []).forEach(j => { j.readyAtMin = 360; });
        runAutoChestTick();

        // C2: 魚の養殖池（増殖＆副産物生成）
        if (state.projects.fish_pond && state.fishPond && state.fishPond.fishId && state.fishPond.count > 0) {
          const fp = state.fishPond;
          if (fp.count < 5 && Math.random() < 0.55) fp.count++;
          if (Math.random() < 0.72) {
            let prod = 'fish_roe';
            if (fp.fishId === 'tai' && Math.random() < 0.35) prod = 'pearl';
            else if (fp.fishId === 'maguro' && Math.random() < 0.30) prod = 'prism_shard';
            fp.product = prod;
            fp.productQty = Math.min(5, (fp.productQty || 0) + 1);
          }
        }

        // C2: 熟成ダル（1日進行）
        (state.caskJobs || []).forEach(cj => {
          if (cj.daysLeft > 0) cj.daysLeft--;
        });

        // Animals produce eggs/milk if fed (+ C2 Auto Grabber automatic harvest!)
        state.animals.forEach(a => {
          if (a.fed) a.hasProduct = true;
          if (state.autoGrabberUnlocked && a.hasProduct) {
            const aDef = D.ANIMALS[a.type];
            const q = a.hearts >= 4 ? 3 : a.hearts >= 2 ? 2 : 1;
            const k = makeItemKey(aDef.product, q);
            state.bag[k] = (state.bag[k] || 0) + 1;
            recordDiscovery(aDef.product);
            a.hasProduct = false;
          }
          a.fed = false;
          a.petted = false;
        });

        // Respawn daily wild herbs, bulletin quest & reset villager/mail/hotspring daily flags
        spawnDailyHerbs();
        state.dailyQuest = generateDailyQuest(state);
        state.talkedToday = {};
        state.giftedToday = {};
        state.mailSentToday = 0;
        state.hotSpringUsedToday = false;
        state.companionId = null;
        if (state.dog) state.dog.petted = false;
        checkMailStoryChain();

        // 季節変わり＆誕生日にポストへお手紙を届ける
        if (seasonChanged) {
          pushMail({
            id: `season_${state.year}_${state.seasonIndex}`,
            from: 'チェン（行商人）',
            title: `${D.SEASONS[state.seasonIndex]}のごあいさつ`,
            body: `新しい季節「${D.SEASONS[state.seasonIndex]}」になったね！ショップに今シーズン向けの種を入荷したよ。応援に少しばかり仕入れボーナスをどうぞ！`,
            rewardGold: 100
          });
        }
        const bdayV = getTodayBirthdayVillager();
        if (bdayV) {
          pushMail({
            id: `bday_${state.year}_${state.seasonIndex}_${bdayV.id}`,
            from: 'そよかぜ島役場',
            title: `🎂 今日は${bdayV.name}の誕生日！`,
            body: `本日 ${D.SEASONS[state.seasonIndex]} ${state.day}日は「${bdayV.name}」の誕生日です！プレゼント（ポスト郵送もOK）を渡すと好感度がいつもの3倍アップしますよ♪`
          });
        }

        // Spouse morning love & homemade dish bonus (+ Cat pet morning gift!)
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
        if (state.activePet === 'cat' && Math.random() < 0.35) {
          const catGifts = ['blue_herb', 'forest_berry', 'copper_ore', 'star_shard'];
          const cg = Math.random() < 0.12 ? 'star_shard' : catGifts[Math.floor(Math.random() * 3)];
          const ck = makeItemKey(cg, 2);
          state.bag[ck] = (state.bag[ck] || 0) + 1;
          recordDiscovery(cg);
          const cgDef = D.getItemDef(cg);
          const catMsg = `🐱 ミケが朝のお土産に「${cgDef ? cgDef.name : cg}」を拾ってきてくれた！`;
          spouseNote = spouseNote ? `${spouseNote}<br>${catMsg}` : catMsg;
        }

        // Restore stamina based on fullness (Spirit Blessing guarantees 100% recovery!)
        const recoverRate = (state.spiritBlessing || state.fullness >= 30) ? 1.0 : 0.65;
        state.stamina = Math.round(MAX_STAMINA * recoverRate);
        state.fullness = Math.max(20, Math.round(state.fullness - 15));

        state.location = 'house';
        state.player.x = 8.4 * TILE;
        state.player.y = 5.6 * TILE;
        state.player.dir = 'left';

        saveState();
        updateHUD();
        if (totalEarned > 0) pulseGold();
        openSummaryModal(shippedRows, totalEarned, seasonChanged, spouseNote, meteorNote, yearChanged);
      } catch (err) {
        console.error('Sleep sequence error:', err);
        elFadeCurtain.classList.remove('active');
        isSleeping = false;
        modalOpen = false;
        showToast('翌日の処理中にエラーが発生しました');
      }
    }, appSettings.fastAnim ? 140 : 360);
  }

  function openSummaryModal(shippedRows, totalEarned, seasonChanged, spouseNote = '', meteorNote = '', yearChanged = false) {
    modalOpen = true;
    elFadeCurtain.classList.remove('active');
    document.getElementById('summaryTitle').textContent = `🌅 ${state.year}年目 ${D.SEASONS[state.seasonIndex]} ${state.day}日`;
    let html = '';
    if (yearChanged) {
      const mCnt = (D.MUSEUM_ITEMS || []).filter(id => state.museumDonated && state.museumDonated[id]).length;
      html += `
        <div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fef3c7;border-color:#d97706;color:#78350f;text-align:left;line-height:1.6;">
          <div style="text-align:center;font-size:14px;font-weight:900;">🎊 ${state.year - 1}年目 年間牧場レポート 🎊</div>
          ・累計売上：${(state.stats.totalEarned || 0).toLocaleString()} G<br>
          ・収穫数：${state.stats.harvests || 0}個 ／ 釣果：${state.stats.fishCaught || 0}匹 ／ 採掘：${state.stats.mined || 0}回<br>
          ・島の発展度：${getDevPercent()}% ／ 博物館寄贈：${mCnt}種
        </div>`;
    }
    if (meteorNote) {
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#ede9fe;border-color:#7c3aed;color:#4c1d95;">${meteorNote}</div>`;
    }
    if (spouseNote) {
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fce7f3;border-color:#f472b6;">${spouseNote}</div>`;
    }
    if (seasonChanged) {
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fef3c7;border-color:#f59e0b;">🌸 季節が「${D.SEASONS[state.seasonIndex]}」に変わりました！ショップに新しい種が入荷したよ！</div>`;
    }
    const bdayV = getTodayBirthdayVillager();
    if (bdayV) {
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fce7f3;border-color:#ec4899;color:#9d174d;">🎂 本日は「${bdayV.name}」の誕生日！プレゼントで好感度3倍！</div>`;
    }
    if (isCollectorDay()) {
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#e0f2fe;border-color:#0284c7;color:#0c4a6e;">🧳 本日は珍品コレクター来訪日！色違い・星の欠片・真珠・トリュフが1.5倍高価買取！</div>`;
    }
    if (state.day === 15) {
      const fest = (D.FESTIVALS_BY_SEASON && D.FESTIVALS_BY_SEASON[state.seasonIndex]) || { emoji: '🏆', name: `${D.SEASONS[state.seasonIndex]}の作物祭り` };
      html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fee2e2;border-color:#ef4444;">${fest.emoji} 本日は「${fest.name}」開催日！お祭り広場で参加しよう！</div>`;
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
    const spCount = Object.keys(state.sprinklers || {}).length;
    const wNote = w.autoWater ? '（雨で畑が潤ったよ！）' : spCount > 0 ? `（スプリンクラー${spCount}台が自動水やり！）` : w.sun >= 2 ? '（太陽たっぷり！作物がよく育つよ）' : '（過ごしやすい天気）';
    html += `<div class="summary-weather">${w.icon} 今日の天気：${w.label}${wNote}</div>`;
    document.getElementById('summaryBody').innerHTML = html;
    document.getElementById('summaryModal').classList.remove('hidden');
    if (totalEarned > 0) SoundFX.coin();
    else SoundFX.morning();
  }

  // --- Modals ---
  function closeAllModals() {
    if (dialogueTimer) { clearInterval(dialogueTimer); dialogueTimer = null; }
    [
      'seedPickerModal', 'devModal', 'shopModal', 'bagModal', 'villagerModal',
      'houseModal', 'craftModal', 'boardModal', 'shrineModal', 'mineModal',
      'festivalModal', 'cookModal', 'bookModal', 'mapModal', 'weddingModal',
      'summaryModal', 'helpModal', 'charCreateModal', 'settingsModal',
      'shippingBinModal', 'homeDecorModal',
      'mailModal', 'minecartModal', 'autoChestModal', 'heartEventModal', 'museumModal',
      'fishPondModal', 'caskModal'
    ].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
    elFadeCurtain.classList.remove('active');
    isSleeping = false;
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
          rebuildMap(state.projects, !!(state.autoChest && state.autoChest.unlocked));
          if (proj.id === 'secret_woods') spawnDailyHerbs();
          pushMail({
            id: `proj_done_${proj.id}`,
            from: 'ゴラン（大工）',
            title: `祝！「${proj.name}」完成！`,
            body: `やったな！「${proj.name}」が無事に完成したぜ！島がどんどん立派になって俺も嬉しいよ。お祝いを受け取ってくれ！`,
            rewardGold: 80
          });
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
        const notice = document.createElement('p');
        notice.style.cssText = 'text-align:center;color:#6b4e35;margin:10px 0 12px;font-size:12px;';
        notice.innerHTML = `ニワトリやウシを飼うには、右上の<strong>🔨開拓</strong>から<strong>「動物小屋を建てる（600G）」</strong>を完成させよう！`;
        list.appendChild(notice);
      } else {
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
      }

      // C4: 2匹目のペットお迎え＆切替セクション
      if (D.PETS) {
        const petHead = document.createElement('div');
        petHead.style.cssText = 'font-size:12px;font-weight:900;color:#78441e;margin:10px 0 4px;padding-top:8px;border-top:2px dashed #d6b68a;';
        petHead.textContent = '🐾 パートナーペットのお迎え・切替';
        list.appendChild(petHead);

        Object.values(D.PETS).forEach(pet => {
          const owned = !!(state.petsOwned && state.petsOwned[pet.id]);
          const active = (state.activePet || 'dog') === pet.id;
          const row = document.createElement('div');
          row.className = 'item-row';
          row.innerHTML = `
            <div class="item-info">
              <div style="font-size:26px;width:34px;text-align:center;">${pet.emoji}</div>
              <div>
                <div class="item-title">${pet.name} ${active ? '<span class="fav-tag">お散歩中</span>' : ''}</div>
                <div class="item-meta">${pet.perk}</div>
              </div>
            </div>
            <div class="item-actions">
              ${active
                ? '<span class="upgrade-done">一緒！</span>'
                : owned
                  ? '<button class="mini-btn switchPetBtn" type="button">呼ぶ</button>'
                  : `<button class="mini-btn buyPetBtn" type="button" ${state.gold < pet.price ? 'disabled' : ''}>${pet.price}G</button>`
              }
            </div>
          `;
          const swBtn = row.querySelector('.switchPetBtn');
          if (swBtn) {
            swBtn.addEventListener('click', () => {
              state.activePet = pet.id;
              SoundFX.pet();
              showToast(`${pet.emoji} ${pet.name}と牧場を過ごすことにした！`);
              renderShopContent();
              saveState();
            });
          }
          const buyBtn = row.querySelector('.buyPetBtn');
          if (buyBtn) {
            buyBtn.addEventListener('click', () => {
              if (state.gold < pet.price) return;
              state.gold -= pet.price;
              if (!state.petsOwned) state.petsOwned = { dog: true };
              state.petsOwned[pet.id] = true;
              state.activePet = pet.id;
              SoundFX.fanfare();
              pulseGold();
              showToast(`${pet.emoji} ${pet.name}をお迎えした！`);
              updateHUD();
              renderShopContent();
              saveState();
            });
          }
          list.appendChild(row);
        });
      }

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

  // --- House Menu & TV Modal ---
  function openHouseModal() {
    modalOpen = true;
    state.tvWatchedToday = true;
    const tom = D.WEATHERS[state.tomorrowWeather] || D.WEATHERS.sunny;
    const luck = D.FORTUNES[state.dailyLuck] || D.FORTUNES[2];
    const body = document.getElementById('houseBody');
    body.innerHTML = `
      <div class="tv-card">
        <div class="tv-screen-title">
          <span>📺 そよかぜテレビ放送中</span>
          <span>CH.1 天気＆うらない</span>
        </div>
        <div class="tv-row"><strong>明日の天気予報：</strong>${tom.icon} ${tom.label}${tom.autoWater ? '（明日は水やりいらず！）' : tom.id === 'storm' ? '（台風注意！）' : '（お出かけ日和♪）'}</div>
        <div class="tv-row"><strong>今日の精霊の運勢：</strong>${luck.emoji} ${luck.label}</div>
        <div class="tv-row" style="font-size:11px;color:#bae6fd;">${luck.desc}${state.spiritBlessing ? ' ＋🌿精霊の加護発動中！' : ''}</div>
      </div>
      ${state.greenhouseUnlocked ? '<div class="summary-weather" style="margin:0;background:#dcfce7;border-color:#529c3a;color:#1f5916;">🏡 精霊の温室が稼働中！全季節の作物が元気に育ちます</div>' : ''}
      <div class="house-btn-row">
        <button id="houseCookBtn" class="mini-btn" type="button" style="padding:11px 8px;">🍳 キッチン料理</button>
        <button id="houseDecorBtn" class="mini-btn sell-btn" type="button" style="padding:11px 8px;">🎨 模様替え</button>
      </div>
      <div class="house-btn-row">
        <button id="houseCraftBtn" class="mini-btn" type="button" style="padding:10px 8px;">🛠️ クラフト＆加工</button>
        <button id="houseSleepBtn" class="primary-btn" type="button" style="padding:10px 8px;">🛏️ ベッドで休む</button>
      </div>
    `;
    body.querySelector('#houseCookBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); openCookModal(); });
    body.querySelector('#houseDecorBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); openHomeDecorModal('roof'); });
    body.querySelector('#houseCraftBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); openCraftModal('craft'); });
    body.querySelector('#houseSleepBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); startSleepSequence(); });
    document.getElementById('houseModal').classList.remove('hidden');
    saveState();
  }

  // --- Better Shipping Bin Modal (選んで出荷＆取り戻し＆中身確認！) ---
  function openShippingBinModal(tab = 'ship') {
    modalOpen = true;
    currentBinTab = tab;
    document.querySelectorAll('[data-bin-tab]').forEach(b => b.classList.toggle('active', b.dataset.binTab === tab));
    renderShippingBinContent();
    document.getElementById('shippingBinModal').classList.remove('hidden');
  }

  function renderShippingBinContent() {
    const sub = document.getElementById('shippingBinSubbar');
    const list = document.getElementById('shippingBinList');
    const footer = document.getElementById('shippingBinFooter');
    if (!sub || !list || !footer) return;
    list.innerHTML = '';
    footer.innerHTML = '';

    const pendingGold = getPendingShipGold();
    const shippedEntries = getSortedItemEntries(state.shippedToday);
    const bagEntries = getSortedItemEntries(state.bag);
    sub.textContent = `今夜の出荷予定：+${pendingGold.toLocaleString()} G（${shippedEntries.reduce((s, e) => s + e.qty, 0)}個）`;

    if (currentBinTab === 'ship') {
      if (bagEntries.length === 0) {
        list.innerHTML = `<p style="text-align:center;color:#6b4e35;margin:16px 0;">リュックに出荷できるアイテムがありません。</p>`;
      } else {
        bagEntries.forEach(e => {
          const def = D.getItemDef(e.id);
          const qInfo = D.QUALITIES[e.quality];
          const unitVal = D.getItemValue(e.id, e.quality, true, state.wonderfuls.yellow);
          const row = document.createElement('div');
          row.className = 'item-row';
          row.innerHTML = `
            <div class="item-info">
              ${renderItemIconHtml(e.id)}
              <div>
                <div class="item-title">${def.name} × ${e.qty} <span class="quality-badge q-${e.quality}">${qInfo.stars}</span></div>
                <div class="item-meta">出荷額 ${unitVal}G / 個（+10%込）</div>
              </div>
            </div>
            <div class="item-actions">
              <button class="mini-btn shipOneBtn" type="button">1個</button>
              <button class="mini-btn sell-btn shipStackBtn" type="button">全部</button>
            </div>
          `;
          row.querySelector('.shipOneBtn').addEventListener('click', () => {
            state.bag[e.key]--;
            if (state.bag[e.key] <= 0) delete state.bag[e.key];
            state.shippedToday[e.key] = (state.shippedToday[e.key] || 0) + 1;
            binOpenTimer = 0.45;
            SoundFX.ship();
            updateHUD();
            saveState();
            renderShippingBinContent();
          });
          row.querySelector('.shipStackBtn').addEventListener('click', () => {
            state.shippedToday[e.key] = (state.shippedToday[e.key] || 0) + e.qty;
            delete state.bag[e.key];
            binOpenTimer = 0.45;
            SoundFX.ship();
            updateHUD();
            saveState();
            renderShippingBinContent();
          });
          list.appendChild(row);
        });
        const allBtn = document.createElement('button');
        allBtn.type = 'button';
        allBtn.className = 'primary-btn';
        allBtn.textContent = `📦 リュックの品をすべて出荷する`;
        allBtn.addEventListener('click', () => {
          shipAllFromBag(state.player.x, state.player.y);
          renderShippingBinContent();
        });
        footer.appendChild(allBtn);
      }
      return;
    }

    // 📥 取り戻すタブ（Better Shipping Bin の神機能！）
    if (shippedEntries.length === 0) {
      list.innerHTML = `<p style="text-align:center;color:#6b4e35;margin:16px 0;">今夜出荷予定のアイテムはまだありません。</p>`;
    } else {
      shippedEntries.forEach(e => {
        const def = D.getItemDef(e.id);
        const qInfo = D.QUALITIES[e.quality];
        const unitVal = D.getItemValue(e.id, e.quality, true, state.wonderfuls.yellow);
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(e.id)}
            <div>
              <div class="item-title">${def.name} × ${e.qty} <span class="quality-badge q-${e.quality}">${qInfo.stars}</span></div>
              <div class="item-meta">計 +${(unitVal * e.qty).toLocaleString()}G 予定</div>
            </div>
          </div>
          <div class="item-actions">
            <button class="mini-btn takeOneBtn" type="button">1個戻す</button>
            <button class="mini-btn sell-btn takeAllBtn" type="button">全部戻す</button>
          </div>
        `;
        row.querySelector('.takeOneBtn').addEventListener('click', () => {
          state.shippedToday[e.key]--;
          if (state.shippedToday[e.key] <= 0) delete state.shippedToday[e.key];
          state.bag[e.key] = (state.bag[e.key] || 0) + 1;
          SoundFX.click();
          showToast(`📥 ${def.name}をリュックに戻したよ！`);
          updateHUD();
          saveState();
          renderShippingBinContent();
        });
        row.querySelector('.takeAllBtn').addEventListener('click', () => {
          state.bag[e.key] = (state.bag[e.key] || 0) + e.qty;
          delete state.shippedToday[e.key];
          SoundFX.click();
          showToast(`📥 ${def.name} × ${e.qty} をリュックに戻したよ！`);
          updateHUD();
          saveState();
          renderShippingBinContent();
        });
        list.appendChild(row);
      });
      const takeAll = document.createElement('button');
      takeAll.type = 'button';
      takeAll.className = 'primary-btn';
      takeAll.textContent = '📥 出荷箱の中身をすべてリュックへ戻す';
      takeAll.addEventListener('click', () => {
        shippedEntries.forEach(e => {
          state.bag[e.key] = (state.bag[e.key] || 0) + e.qty;
          delete state.shippedToday[e.key];
        });
        SoundFX.click();
        showToast('📥 出荷箱のアイテムをすべてリュックへ戻したよ！');
        updateHUD();
        saveState();
        renderShippingBinContent();
      });
      footer.appendChild(takeAll);
    }
  }

  // --- Happy Home Designer (自宅の屋根・壁紙・床・ラグ模様替えカタログ) ---
  function openHomeDecorModal(tab = 'roof') {
    modalOpen = true;
    currentDecorTab = tab;
    document.querySelectorAll('[data-decor-tab]').forEach(b => b.classList.toggle('active', b.dataset.decorTab === tab));
    renderHomeDecorContent();
    document.getElementById('homeDecorModal').classList.remove('hidden');
  }

  function renderHomeDecorContent() {
    const sub = document.getElementById('homeDecorSubbar');
    const list = document.getElementById('homeDecorList');
    if (!sub || !list || !D.HOME_DECOR) return;
    sub.textContent = `所持金：${state.gold.toLocaleString()} G（購入したデザインはいつでも着せ替えOK！）`;
    list.innerHTML = '';

    const items = D.HOME_DECOR[currentDecorTab] || [];
    const ownedList = (state.homeDecor && state.homeDecor.owned && state.homeDecor.owned[currentDecorTab]) || [];
    const equippedId = state.homeDecor && state.homeDecor[currentDecorTab];

    items.forEach(item => {
      const isOwned = item.price === 0 || ownedList.includes(item.id);
      const isEq = equippedId === item.id;
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          <div class="decor-swatch" style="background:${item.color};"></div>
          <div>
            <div class="item-title">${item.name}</div>
            <div class="item-meta">${isEq ? '✨ いま適用中' : isOwned ? '購入済み（着せ替え無料）' : `${item.price} G`}</div>
          </div>
        </div>
        <button class="mini-btn ${isOwned && !isEq ? 'sell-btn' : ''} decorActBtn" type="button" ${isEq || (!isOwned && state.gold < item.price) ? 'disabled' : ''}>
          ${isEq ? '適用中' : isOwned ? '適用' : `買う ${item.price}G`}
        </button>
      `;
      row.querySelector('.decorActBtn').addEventListener('click', () => {
        if (!isOwned) {
          if (state.gold < item.price) { SoundFX.error(); return; }
          state.gold -= item.price;
          state.homeDecor.owned[currentDecorTab].push(item.id);
          SoundFX.coin();
          pulseGold();
        } else {
          SoundFX.click();
        }
        state.homeDecor[currentDecorTab] = item.id;
        if (Sprites.applyHomeDecor) Sprites.applyHomeDecor(state.homeDecor);
        showToast(`🎨「${item.name}」に着せ替えたよ！`);
        updateHUD();
        saveState();
        renderHomeDecorContent();
      });
      list.appendChild(row);
    });
  }

  // --- Craft & Artisan Machines Modal ---
  function openCraftModal(tab = 'craft') {
    modalOpen = true;
    currentCraftTab = tab;
    document.querySelectorAll('[data-craft-tab]').forEach(b => b.classList.toggle('active', b.dataset.craftTab === tab));
    renderCraftContent();
    document.getElementById('craftModal').classList.remove('hidden');
  }

  function placeSprinklerInFront(kind) {
    if ((state.sprinklerBag[kind] || 0) <= 0) return;
    const f = getFacingTile();
    const p = getPlayerTile();
    const target = isFarmable(f.tx, f.ty) ? f : isFarmable(p.tx, p.ty) ? p : null;
    if (!target) {
      SoundFX.error();
      showToast('畑エリアに立って設置しよう！');
      return;
    }
    const key = `${target.tx},${target.ty}`;
    if (state.sprinklers[key]) {
      SoundFX.error();
      showToast('ここにはすでにスプリンクラーがあるよ');
      return;
    }
    if (state.plots[key] && state.plots[key].crop) {
      SoundFX.error();
      showToast('作物が植わっていない畑マスに置こう！');
      return;
    }
    state.sprinklerBag[kind]--;
    state.sprinklers[key] = kind;
    applySprinklers();
    SoundFX.fanfare();
    spawnParticles(target.tx * TILE + 8, target.ty * TILE + 8, '#7dd3fc', 14);
    showToast(`${D.CRAFTS[kind].name}を設置！周囲を自動水やりするよ！`);
    closeAllModals();
    updateHUD();
    saveState();
  }

  function renderCraftContent() {
    const sub = document.getElementById('craftSubbar');
    const list = document.getElementById('craftList');
    list.innerHTML = '';

    if (currentCraftTab === 'craft') {
      sub.innerHTML = `
        <span>銅:${countItemInBag('copper_ore')} / 銀:${countItemInBag('silver_ore')} / 金:${countItemInBag('gold_ore')}</span>
        <span>所持金: <strong>${state.gold.toLocaleString()} G</strong></span>
      `;
      // Placed / bagged sprinklers quick-place section
      ['sprinkler', 'quality_sprinkler'].forEach(spId => {
        const held = (state.sprinklerBag && state.sprinklerBag[spId]) || 0;
        if (held > 0) {
          const cDef = D.CRAFTS[spId];
          const pRow = document.createElement('div');
          pRow.className = 'item-row';
          pRow.style.background = '#e1f1fb';
          pRow.style.borderColor = '#4b93c9';
          pRow.innerHTML = `
            <div class="item-info">
              <div style="font-size:26px;width:34px;text-align:center;">${cDef.emoji}</div>
              <div>
                <div class="item-title">${cDef.name}（所持 ${held}台）</div>
                <div class="item-meta">畑の前で押すと設置して毎朝自動水やり！</div>
              </div>
            </div>
            <button class="mini-btn eat-btn placeBtn" type="button">📍 設置</button>
          `;
          pRow.querySelector('.placeBtn').addEventListener('click', () => placeSprinklerInFront(spId));
          list.appendChild(pRow);
        }
      });

      Object.values(D.CRAFTS).forEach(c => {
        const ingOk = c.ingredients.every(i => countItemInBag(i.id) >= i.qty);
        const alreadyAuto = (c.kind === 'automate' && state.autoChest && state.autoChest.unlocked)
          || (c.kind === 'seed_maker' && state.seedMakerUnlocked)
          || (c.kind === 'auto_grabber' && state.autoGrabberUnlocked);
        const canCraft = !alreadyAuto && ingOk && state.gold >= c.gold;
        const ingText = c.ingredients.map(i => {
          const has = countItemInBag(i.id);
          const def = D.getItemDef(i.id);
          return `<span class="${has >= i.qty ? 'ing-ok' : 'ing-ng'}">${def.name}${has}/${i.qty}</span>`;
        }).join(' + ');
        const owned = c.kind === 'automate'
          ? (state.autoChest && state.autoChest.unlocked ? 1 : 0)
          : c.kind === 'seed_maker'
            ? (state.seedMakerUnlocked ? 1 : 0)
            : c.kind === 'auto_grabber'
              ? (state.autoGrabberUnlocked ? 1 : 0)
              : c.kind === 'cask'
                ? (state.casks || 0)
                : c.kind === 'tapper'
                  ? ((state.tapperBag || 0) + Object.keys(state.tappers || {}).length)
                  : c.kind === 'machine'
                    ? (state.machines[c.id] || 0)
                    : ((state.sprinklerBag[c.id] || 0) + Object.values(state.sprinklers || {}).filter(x => x === c.id).length);

        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">${c.emoji}</div>
            <div>
              <div class="item-title">${c.name} <span style="font-size:11px;color:#78441e;">(計${owned}台)</span></div>
              <div class="item-meta">${ingText} + ${c.gold}G</div>
              <div class="item-meta">${c.desc}</div>
            </div>
          </div>
          <div class="item-actions">
            ${alreadyAuto
              ? (c.kind === 'auto_grabber'
                ? '<span class="upgrade-done">稼働中</span>'
                : '<button class="mini-btn eat-btn openAutoBtn" type="button">開く</button>')
              : `<button class="mini-btn craftBtn" type="button" ${canCraft ? '' : 'disabled'}>作る</button>`}
          </div>
        `;
        if (alreadyAuto && c.kind !== 'auto_grabber') {
          row.querySelector('.openAutoBtn').addEventListener('click', () => {
            SoundFX.click();
            closeAllModals();
            if (c.kind === 'seed_maker') openCaskModal();
            else openAutoChestModal();
          });
        } else if (!alreadyAuto) {
          row.querySelector('.craftBtn').addEventListener('click', () => {
            if (!canCraft) return;
            c.ingredients.forEach(i => consumeItemFromBag(i.id, i.qty));
            state.gold -= c.gold;
            if (c.kind === 'automate') {
              state.autoChest.unlocked = true;
              state.autoChest.enabled = true;
              rebuildMap(state.projects, true);
            } else if (c.kind === 'cask') {
              state.casks = (state.casks || 0) + 1;
            } else if (c.kind === 'seed_maker') {
              state.seedMakerUnlocked = true;
            } else if (c.kind === 'auto_grabber') {
              state.autoGrabberUnlocked = true;
            } else if (c.kind === 'tapper') {
              state.tapperBag = (state.tapperBag || 0) + 1;
            } else if (c.kind === 'machine') {
              state.machines[c.id] = (state.machines[c.id] || 0) + 1;
            } else {
              state.sprinklerBag[c.id] = (state.sprinklerBag[c.id] || 0) + 1;
            }
            state.stats.crafted = (state.stats.crafted || 0) + 1;
            SoundFX.fanfare();
            showToast(`🛠️ ${c.name}をクラフトした！`);
            updateHUD();
            saveState();
            renderCraftContent();
          });
        }
        list.appendChild(row);
      });
    } else {
      // Artisan Processing Tab
      const nowMin = state.timeMinutes || 360;
      const totalMachines = (state.machines.mayo || 0) + (state.machines.cheese || 0) + (state.machines.jar || 0);
      sub.innerHTML = `
        <span>稼働中: ${(state.machineJobs || []).length} / ${totalMachines}台</span>
        <span>${hasReadyMachineJob() ? '✨ 完成品あり！' : '材料を入れて熟成！'}</span>
      `;
      if (state.projects.tractor) {
        const trRow = document.createElement('div');
        trRow.className = 'item-row';
        trRow.style.background = '#fef3c7';
        trRow.style.borderColor = '#d97706';
        trRow.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">🚜</div>
            <div>
              <div class="item-title">トラクター一括農作業</div>
              <div class="item-meta">畑を一括収穫＆水やり！（体力25・30分経過）</div>
            </div>
          </div>
          <button class="mini-btn sell-btn runTractorBtn" type="button">出動！</button>
        `;
        trRow.querySelector('.runTractorBtn').addEventListener('click', () => {
          closeAllModals();
          runTractorSweep();
        });
        list.appendChild(trRow);
      }
      if ((state.casks || 0) > 0 || state.seedMakerUnlocked) {
        const ckRow = document.createElement('div');
        ckRow.className = 'item-row';
        ckRow.style.background = '#f3e8ff';
        ckRow.style.borderColor = '#9333ea';
        ckRow.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">🛢️</div>
            <div>
              <div class="item-title">熟成ダル(${state.casks || 0}台) ＆ 種メーカー</div>
              <div class="item-meta">加工品を★4〜★5へ熟成／作物を種へ変換</div>
            </div>
          </div>
          <button class="mini-btn eat-btn openCaskBtn" type="button">開く</button>
        `;
        ckRow.querySelector('.openCaskBtn').addEventListener('click', () => {
          SoundFX.click();
          closeAllModals();
          openCaskModal();
        });
        list.appendChild(ckRow);
      }
      if (state.projects.fish_pond) {
        const fpRow = document.createElement('div');
        fpRow.className = 'item-row';
        fpRow.style.background = '#e0f2fe';
        fpRow.style.borderColor = '#0284c7';
        fpRow.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">🐟</div>
            <div>
              <div class="item-title">魚の養殖池（${state.fishPond && state.fishPond.fishId ? `${D.ITEMS[state.fishPond.fishId].name}×${state.fishPond.count}` : '空き'}）</div>
              <div class="item-meta">${state.fishPond && state.fishPond.productQty > 0 ? '✨ 副産物が採れるよ！' : '魚を入れて増殖＆副産物生産'}</div>
            </div>
          </div>
          <button class="mini-btn eat-btn openPondBtn" type="button">開く</button>
        `;
        fpRow.querySelector('.openPondBtn').addEventListener('click', () => {
          SoundFX.click();
          closeAllModals();
          openFishPondModal();
        });
        list.appendChild(fpRow);
      }
      if (state.autoChest && state.autoChest.unlocked) {
        const outN = getAutoChestTotalCount(state.autoChest.output);
        const inN = getAutoChestTotalCount(state.autoChest.input);
        const autoRow = document.createElement('div');
        autoRow.className = 'item-row';
        autoRow.style.background = '#dcfce7';
        autoRow.style.borderColor = '#469c40';
        autoRow.innerHTML = `
          <div class="item-info">
            <div style="font-size:26px;width:34px;text-align:center;">📦</div>
            <div>
              <div class="item-title">自動加工チェスト（${state.autoChest.enabled ? '稼働中' : '停止中'}）</div>
              <div class="item-meta">原料 ${inN}個 / 完成品 ${outN}個</div>
            </div>
          </div>
          <button class="mini-btn eat-btn openAutoFromArtisanBtn" type="button">開く</button>
        `;
        autoRow.querySelector('.openAutoFromArtisanBtn').addEventListener('click', () => {
          SoundFX.click();
          closeAllModals();
          openAutoChestModal();
        });
        list.appendChild(autoRow);
      }
      if (totalMachines === 0) {
        list.innerHTML += `<p style="text-align:center;color:#78441e;padding:16px 6px;">まだ加工マシンがありません。<br>「🛠️ クラフト」タブでマヨネーズ機やチーズメーカーを作ろう！</p>`;
        return;
      }

      // Active / Ready jobs
      (state.machineJobs || []).forEach((job, idx) => {
        const outDef = D.ITEMS[job.outputId];
        const ready = nowMin >= job.readyAtMin;
        const remMins = Math.max(0, job.readyAtMin - nowMin);
        const row = document.createElement('div');
        row.className = 'item-row';
        if (ready) { row.style.background = '#e5f5d8'; row.style.borderColor = '#529c3a'; }
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(job.outputId)}
            <div>
              <div class="item-title">${outDef.name} ${ready ? '✨完成！' : '(加工中)'}</div>
              <div class="item-meta">${ready ? `売値 ${D.getItemValue(job.outputId, job.quality, true, state.wonderfuls.yellow)}G` : `あと約${Math.ceil(remMins / 60)}時間（または翌朝完成）`}</div>
            </div>
          </div>
          <div class="item-actions">
            ${ready ? '<button class="mini-btn collectBtn" type="button">受け取る</button>' : '<span style="font-size:11px;font-weight:800;color:#78441e;">熟成中…</span>'}
          </div>
        `;
        if (ready) {
          row.querySelector('.collectBtn').addEventListener('click', () => {
            const key = makeItemKey(job.outputId, job.quality || 2);
            state.bag[key] = (state.bag[key] || 0) + 1;
            recordDiscovery(job.outputId);
            state.machineJobs.splice(idx, 1);
            SoundFX.harvest();
            showToast(`✨ ${outDef.name}を受け取った！`);
            updateHUD();
            saveState();
            renderCraftContent();
          });
        }
        list.appendChild(row);
      });

      // Start new processing jobs
      D.ARTISAN_RECIPES.forEach(r => {
        const cap = state.machines[r.machine] || 0;
        if (cap <= 0) return;
        const busy = (state.machineJobs || []).filter(j => j.machine === r.machine).length;
        const free = cap - busy;
        const hasMat = countItemInBag(r.inputId);
        const outDef = D.ITEMS[r.outputId];
        const canRun = free > 0 && hasMat > 0;
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(r.outputId)}
            <div>
              <div class="item-title">${r.label}</div>
              <div class="item-meta">空き${free}/${cap}台 ・ 所持${hasMat}個 ・ 約${r.hours}時間 (${outDef.sellPrice}G〜)</div>
            </div>
          </div>
          <button class="mini-btn sell-btn runBtn" type="button" ${canRun ? '' : 'disabled'}>投入</button>
        `;
        row.querySelector('.runBtn').addEventListener('click', () => {
          if (!canRun) return;
          consumeItemFromBag(r.inputId, 1);
          state.machineJobs.push({
            machine: r.machine,
            outputId: r.outputId,
            quality: state.wonderfuls.yellow ? 3 : 2,
            readyAtMin: (state.timeMinutes || 360) + r.hours * 60
          });
          SoundFX.cook();
          showToast(`${outDef.name}の加工をスタート！（約${r.hours}時間で完成）`);
          updateHUD();
          saveState();
          renderCraftContent();
        });
        list.appendChild(row);
      });
    }
  }

  // --- Help Wanted Bulletin Board Modal ---
  function openBoardModal() {
    modalOpen = true;
    if (!state.dailyQuest) state.dailyQuest = generateDailyQuest(state);
    const q = state.dailyQuest;
    const v = D.VILLAGERS[q.villagerId] || D.VILLAGERS.goran;
    const def = D.getItemDef(q.itemId);
    const has = countItemInBag(q.itemId);
    const canTurnIn = !q.completed && has >= q.qty;

    const body = document.getElementById('boardBody');
    body.innerHTML = `
      <div class="dialogue-stage">
        <div class="portrait-frame">
          <img class="portrait-img" src="${Sprites.portraitUrl(v.id)}" alt="${v.name}" />
          <div class="portrait-name">${v.name}</div>
        </div>
        <div class="speech-box dialogue-bubble">
          ${q.completed
            ? `「今日は助かったよ！本当にありがとう！また明日も掲示板を見てね♪」`
            : `「こんにちは！<strong>${def.name}を${q.qty}個</strong>届けてくれると助かるんだ！お礼に<strong>${q.rewardGold}G</strong>と感謝の気持ちを贈るよ！」`
          }
        </div>
      </div>
      <div class="item-row">
        <div class="item-info">
          ${renderItemIconHtml(q.itemId)}
          <div>
            <div class="item-title">依頼：${def.name} × ${q.qty}</div>
            <div class="item-meta">所持数: ${has}個 ／ 報酬: ${q.rewardGold}G ＋ ${v.name}の♥UP！</div>
          </div>
        </div>
        <div class="item-actions">
          ${q.completed
            ? '<span class="upgrade-done">達成済！</span>'
            : `<button id="turnInQuestBtn" class="mini-btn" type="button" ${canTurnIn ? '' : 'disabled'}>納品する</button>`
          }
        </div>
      </div>
      <div style="font-size:11px;color:#78441e;text-align:center;">累計お手伝い達成数：${state.stats.questsDone || 0}回</div>
    `;

    // C4: 週替わり住人リクエスト（2倍報酬＆♥ボーナス）
    if (D.getWeeklyWant) {
      const want = D.getWeeklyWant(state.year, state.seasonIndex, state.day);
      const wv = D.VILLAGERS[want.villagerId] || D.VILLAGERS.goran;
      const wDef = D.getItemDef(want.itemId);
      const wHas = countItemInBag(want.itemId);
      const wDone = state.weeklyWantDoneWeek === want.weekKey;
      const canWant = !wDone && wHas >= want.qty;
      const wantWrap = document.createElement('div');
      wantWrap.style.cssText = 'margin-top:10px;padding-top:10px;border-top:2px dashed #d6b68a;';
      wantWrap.innerHTML = `
        <div style="font-size:12px;font-weight:900;color:#9d174d;margin-bottom:6px;">🌟 今週の特別リクエスト（第${want.week}週・高報酬！）</div>
        <div class="item-row">
          <div class="item-info">
            ${renderItemIconHtml(want.itemId)}
            <div>
              <div class="item-title">${wv.name}の欲しい品：${wDef ? wDef.name : want.itemId} × ${want.qty}</div>
              <div class="item-meta">所持数: ${wHas}個 ／ 報酬: <strong>${want.bonusGold}G</strong> ＋ ${wv.name}♥大幅UP！</div>
            </div>
          </div>
          <div class="item-actions">
            ${wDone
              ? '<span class="upgrade-done">達成済！</span>'
              : `<button id="turnInWeeklyWantBtn" class="mini-btn sell-btn" type="button" ${canWant ? '' : 'disabled'}>届ける</button>`
            }
          </div>
        </div>
      `;
      const wBtn = wantWrap.querySelector('#turnInWeeklyWantBtn');
      if (wBtn) {
        wBtn.addEventListener('click', () => {
          if (!canWant) return;
          consumeItemFromBag(want.itemId, want.qty);
          state.weeklyWantDoneWeek = want.weekKey;
          state.gold += want.bonusGold;
          state.stats.totalEarned = (state.stats.totalEarned || 0) + want.bonusGold;
          state.stats.questsDone = (state.stats.questsDone || 0) + 1;
          state.hearts[wv.id] = Math.min(5, (state.hearts[wv.id] || 0) + want.bonusHearts);
          const friend = applyVillagerBondRipple(wv.id);
          SoundFX.fanfare();
          pulseGold();
          showToast(`🌟 週間リクエスト達成！+${want.bonusGold}G${friend ? `（${friend.name}とも少し仲良く！）` : ''}`);
          updateHUD();
          saveState();
          openBoardModal();
        });
      }
      body.appendChild(wantWrap);
    }

    const btn = body.querySelector('#turnInQuestBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        if (!canTurnIn) return;
        consumeItemFromBag(q.itemId, q.qty);
        q.completed = true;
        state.gold += q.rewardGold;
        state.stats.totalEarned = (state.stats.totalEarned || 0) + q.rewardGold;
        state.stats.questsDone = (state.stats.questsDone || 0) + 1;
        state.hearts[v.id] = Math.min(5, (state.hearts[v.id] || 0) + 1);
        SoundFX.fanfare();
        pulseGold();
        showToast(`📋 お手伝い達成！+${q.rewardGold}G & ${v.name}と仲良くなった！`);
        updateHUD();
        saveState();
        openBoardModal();
      });
    }
    document.getElementById('boardModal').classList.remove('hidden');
  }

  // --- Forest Spirit Shrine (Bundles) Modal ---
  function openShrineModal() {
    modalOpen = true;
    const completedCount = Object.values(state.bundleCompleted || {}).filter(Boolean).length;
    document.getElementById('shrineSubbar').innerHTML = `
      <span>完成バンドル: <strong>${completedCount} / ${D.BUNDLES.length}</strong></span>
      <span>${state.greenhouseUnlocked ? '🏡 温室解放済！' : '🌿 精霊に奉納しよう'}</span>
    `;
    const list = document.getElementById('shrineList');
    list.innerHTML = '';

    D.BUNDLES.forEach(b => {
      if (!state.bundles[b.id]) state.bundles[b.id] = {};
      const donatedMap = state.bundles[b.id];
      const done = !!state.bundleCompleted[b.id];

      const card = document.createElement('div');
      card.className = `bundle-card${done ? ' done' : ''}`;
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <div class="item-title">${b.emoji} ${b.name}</div>
          ${done ? '<span class="upgrade-done">完成！</span>' : ''}
        </div>
        <div class="item-meta">報酬：${b.rewardText}</div>
        <div class="bundle-items"></div>
      `;
      const chipsWrap = card.querySelector('.bundle-items');
      b.items.forEach(req => {
        const isDonated = !!donatedMap[req.id];
        const has = countItemInBag(req.id);
        const canDonate = !isDonated && !done && has >= req.qty;
        const def = D.getItemDef(req.id);
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `bundle-chip${isDonated ? ' donated' : canDonate ? ' can-donate' : ''}`;
        chip.disabled = !canDonate;
        chip.textContent = isDonated ? `✓ ${def.name}` : `${def.name} ${has}/${req.qty}`;
        if (canDonate) {
          chip.addEventListener('click', () => {
            consumeItemFromBag(req.id, req.qty);
            donatedMap[req.id] = true;
            SoundFX.pet();
            // Check bundle completion
            if (b.items.every(r => donatedMap[r.id])) {
              state.bundleCompleted[b.id] = true;
              state.gold += b.rewardGold || 0;
              state.stats.totalEarned = (state.stats.totalEarned || 0) + (b.rewardGold || 0);
              if (b.rewardSprinkler) {
                state.sprinklerBag[b.rewardSprinkler] = (state.sprinklerBag[b.rewardSprinkler] || 0) + 1;
              }
              if (b.unlocksGreenhouse) state.greenhouseUnlocked = true;
              if (b.unlocksBlessing) state.spiritBlessing = true;
              SoundFX.fanfare();
              pulseGold();
              showToast(`🌿 「${b.name}」完成！${b.rewardText}`);
            } else {
              showToast(`🌿 ${def.name}を精霊に奉納した！`);
            }
            updateHUD();
            saveState();
            openShrineModal();
          });
        }
        chipsWrap.appendChild(chip);
      });
      list.appendChild(card);
    });
    document.getElementById('shrineModal').classList.remove('hidden');
  }

  // --- Mountain Mine Floors (B1F - B10F) Modal ---
  function generateMineFloor(floor) {
    const ladderIdx = floor < D.MINE_MAX_FLOOR ? Math.floor(Math.random() * 12) : -1;
    const luck = getLuckBonus();
    const rocks = Array.from({ length: 12 }, (_, i) => {
      const r = Math.random() + floor * 0.04 + luck * 0.35;
      let ore = 'copper_ore';
      if (floor >= 6 && r > 1.08) ore = 'diamond';
      else if (floor >= 4 && r > 0.85) ore = 'gold_ore';
      else if (floor >= 2 && r > 0.52) ore = 'silver_ore';
      else if (r < 0.28) ore = null; // empty stone
      return {
        ore,
        isGemVisual: ore === 'diamond' || ore === 'gold_ore',
        broken: false,
        isLadder: i === ladderIdx
      };
    });
    return { floor, rocks, ladderFound: false, log: `B${floor}F に到着！岩をタップして鉱石やはしごを探そう！` };
  }

  function openMineModal(startFloor = null) {
    modalOpen = true;
    const f = startFloor || (mineSession ? mineSession.floor : 1);
    mineSession = generateMineFloor(f);
    if (f > (state.mineMaxFloor || 1)) state.mineMaxFloor = f;
    renderMineModal();
    document.getElementById('mineModal').classList.remove('hidden');
    saveState();
  }

  function renderMineModal() {
    if (!mineSession) return;
    const ms = mineSession;
    const maxF = state.mineMaxFloor || 1;
    document.getElementById('mineTitle').textContent = `⛏️ そよかぜ鉱山 B${ms.floor}F`;
    document.getElementById('mineSubbar').innerHTML = `
      <span>❤️ 体力: <strong>${Math.round(state.stamina)}</strong> / 🍙 満腹: <strong>${Math.round(state.fullness)}</strong></span>
      <span>最深到達: <strong>B${maxF}F</strong></span>
    `;
    const body = document.getElementById('mineBody');
    body.innerHTML = `
      <div class="mine-elevators">
        <button class="mini-btn elevBtn" data-f="1" type="button" ${ms.floor === 1 ? 'disabled' : ''}>B1F</button>
        <button class="mini-btn elevBtn" data-f="5" type="button" ${maxF < 5 || ms.floor === 5 ? 'disabled' : ''}>${maxF >= 5 ? '🛗 B5F' : '🔒 B5F'}</button>
        <button class="mini-btn elevBtn" data-f="10" type="button" ${maxF < 10 || ms.floor === 10 ? 'disabled' : ''}>${maxF >= 10 ? '🛗 B10F' : '🔒 B10F'}</button>
      </div>
      <div class="mine-grid"></div>
      <div class="mine-log">${ms.log}</div>
    `;
    body.querySelectorAll('.elevBtn').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        openMineModal(Number(btn.dataset.f));
      });
    });
    const grid = body.querySelector('.mine-grid');
    ms.rocks.forEach((rk, idx) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      if (rk.broken && rk.isLadder) {
        cell.className = 'mine-cell ladder';
        cell.innerHTML = `🪜<span style="font-size:9px;">B${ms.floor + 1}Fへ</span>`;
        cell.addEventListener('click', () => {
          SoundFX.morning();
          openMineModal(ms.floor + 1);
          if (ms.floor + 1 === D.MINE_MAX_FLOOR) {
            SoundFX.fanfare();
            showToast('⛏️ 鉱山最深部 B10F に到達！ダイヤ鉱脈だ！！');
          }
        });
      } else if (rk.broken) {
        cell.className = 'mine-cell cleared';
        cell.textContent = '・';
        cell.disabled = true;
      } else {
        cell.className = `mine-cell${rk.isGemVisual ? ' gem-rock' : ''}`;
        cell.textContent = rk.isGemVisual ? '✨🪨' : '🪨';
        cell.addEventListener('click', () => {
          if (!consumeEnergy(5, 2)) {
            ms.log = '体力が足りない！リュックで食べて回復しよう';
            renderMineModal();
            return;
          }
          rk.broken = true;
          SoundFX.mine();
          state.stats.mined = (state.stats.mined || 0) + 1;
          addSkillXp('mining', 10);
          let msg = '';
          const isMiner = state.professions && state.professions.mining === 'miner';
          const isGeo = state.professions && state.professions.mining === 'geologist';
          let foundOre = rk.ore;
          if (!foundOre && (isGeo || state.companionId === 'ren') && Math.random() < 0.22) {
            foundOre = ms.floor >= 5 ? 'gold_ore' : 'silver_ore';
          }
          if (foundOre) {
            const q = (Math.random() + getLuckBonus() > 0.68) ? 2 : 1;
            const qty = ((isMiner && Math.random() < 0.35) ? 2 : 1) + (state.companionId === 'goran' ? 1 : 0);
            const key = makeItemKey(foundOre, q);
            state.bag[key] = (state.bag[key] || 0) + qty;
            recordDiscovery(foundOre);
            const def = D.ITEMS[foundOre];
            msg = `${def.emoji} ${def.name}×${qty}を掘り当てた！`;
            if (foundOre === 'diamond') SoundFX.fanfare();
          } else {
            msg = 'ただの石ころだった…';
          }
          if (rk.isLadder) {
            ms.ladderFound = true;
            msg += ' 🪜 下の階へのはしごを発見！';
            SoundFX.harvest();
          }
          ms.log = msg;
          updateHUD();
          saveState();
          renderMineModal();
        });
      }
      grid.appendChild(cell);
    });
  }

  // --- Villager Heart Event Trigger (♥3 / ♥5) ---
  function checkAndTriggerHeartEvent(vId) {
    const v = D.VILLAGERS[vId];
    if (!v || !v.heartEvents) return false;
    const hearts = Math.floor((state.hearts && state.hearts[vId]) || 0);
    const milestones = [3, 5];
    for (const m of milestones) {
      const ev = v.heartEvents[m];
      const seenKey = `${vId}_${m}`;
      if (ev && hearts >= m && !(state.heartEventsSeen && state.heartEventsSeen[seenKey])) {
        if (!state.heartEventsSeen) state.heartEventsSeen = {};
        state.heartEventsSeen[seenKey] = true;
        let rewardText = '';
        if (ev.rewardGold > 0) {
          state.gold += ev.rewardGold;
          rewardText += `🪙 +${ev.rewardGold}G `;
        }
        if (ev.rewardItem && ev.rewardQty > 0) {
          const rk = makeItemKey(ev.rewardItem, 2);
          state.bag[rk] = (state.bag[rk] || 0) + ev.rewardQty;
          recordDiscovery(ev.rewardItem);
          const def = D.getItemDef(ev.rewardItem);
          rewardText += `🎁 ${def ? def.name : ev.rewardItem}×${ev.rewardQty}`;
        }
        closeAllModals();
        modalOpen = true;
        document.getElementById('heartEventTitle').textContent = `💖 ${v.name} ♥${m}「${ev.title}」`;
        const evMood = m >= 5 ? 'blush' : 'happy';
        document.getElementById('heartEventBody').innerHTML = `
          <div class="dialogue-stage">
            <div class="portrait-frame">
              <img class="portrait-img" src="${Sprites.portraitUrl(v.id, evMood)}" alt="${v.name}" />
              <div class="portrait-name">${v.name}</div>
            </div>
            <div class="speech-box" style="margin:0;flex:1;">${ev.text}</div>
          </div>
          ${rewardText ? `<div class="summary-weather" style="margin-top:10px;background:#fef3c7;border-color:#f59e0b;color:#78350f;">✨ 記念ギフトを受け取った：${rewardText}</div>` : ''}
        `;
        document.getElementById('heartEventModal').classList.remove('hidden');
        SoundFX.fanfare();
        if (ev.rewardGold > 0) pulseGold();
        updateHUD();
        saveState();
        return true;
      }
    }
    return false;
  }

  // --- Villager Modal (Stardew Framed Portrait + 5-Expression Mood + Typewriter Speech!) ---
  function openVillagerModal(v, moodOverride = null) {
    modalOpen = true;
    if (!state.talkedToday[v.id]) {
      state.talkedToday[v.id] = true;
      state.hearts[v.id] = Math.min(5, (state.hearts[v.id] || 0) + 0.5);
      saveState();
      if (checkAndTriggerHeartEvent(v.id)) return;
    }
    const hearts = Math.floor(state.hearts[v.id] || 0);
    const isBday = !!(v.birthday && v.birthday.season === state.seasonIndex && v.birthday.day === state.day);
    document.getElementById('villagerName').textContent = isBday ? `🎂 ${v.name}（誕生日！）` : `💬 ${v.name}`;
    document.getElementById('villagerRole').textContent = v.role;
    document.getElementById('villagerHearts').textContent = `${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)} (${hearts}/5)`;

    const portraitEl = document.getElementById('villagerPortrait');
    const portraitNameEl = document.getElementById('villagerPortraitName');
    const mood = moodOverride || (isBday ? 'happy' : hearts >= 4 ? 'blush' : 'normal');
    if (portraitEl) portraitEl.src = Sprites.portraitUrl(v.id, mood);
    if (portraitNameEl) portraitNameEl.textContent = v.name;

    const line = `「${D.getVillagerDialogue ? D.getVillagerDialogue(v, state) : v.lines[(state.day + hearts) % v.lines.length]}」`;
    const speechEl = document.getElementById('villagerSpeech');
    if (dialogueTimer) { clearInterval(dialogueTimer); dialogueTimer = null; }
    if (appSettings.fastAnim) {
      speechEl.textContent = line;
    } else {
      speechEl.textContent = '';
      let charIdx = 0;
      dialogueTimer = setInterval(() => {
        charIdx += 2;
        speechEl.textContent = line.slice(0, charIdx);
        if (charIdx >= line.length) {
          clearInterval(dialogueTimer);
          dialogueTimer = null;
        }
      }, 22);
    }

    const giftList = document.getElementById('villagerGiftList');
    giftList.innerHTML = '';

    // Gift Taste Helper: 住人の大好物メモ＆誕生日表示
    const favNames = (v.favorites || []).map(fid => {
      const fd = D.getItemDef(fid);
      return fd ? fd.name : fid;
    }).join('・');
    const bdayLabel = v.birthday ? ` ・ 🎂 ${D.SEASONS[v.birthday.season]}${v.birthday.day}日` : '';
    if (favNames) {
      const favNote = document.createElement('div');
      favNote.style.cssText = 'font-size:11px;color:#9d174d;background:#fdf2f8;border:1.5px solid #f9a8d4;border-radius:6px;padding:5px 8px;font-weight:800;';
      const bondId = D.VILLAGER_BONDS && D.VILLAGER_BONDS[v.id];
      const bondName = bondId && D.VILLAGERS[bondId] ? ` ・ 仲良し: ${D.VILLAGERS[bondId].name}` : '';
      favNote.textContent = `💖 大好物：${favNames}${bdayLabel}${isBday ? '（今日3倍！）' : ''}${bondName}`;
      giftList.appendChild(favNote);
    }

    // C4: 住人同行（コンパニオン）カード（♥3以上で1日1人同行可能）
    const compPerk = D.COMPANION_PERKS && D.COMPANION_PERKS[v.id];
    if (compPerk) {
      const isMe = state.companionId === v.id;
      const compRow = document.createElement('div');
      compRow.className = 'item-row';
      compRow.style.cssText = 'background:#f0fdf4;border-color:#86efac;';
      compRow.innerHTML = `
        <div class="item-info">
          <div style="font-size:22px;width:28px;text-align:center;">${compPerk.emoji}</div>
          <div>
            <div class="item-title">同行効果：${compPerk.label}</div>
            <div class="item-meta">${compPerk.desc}</div>
          </div>
        </div>
        <div class="item-actions">
          ${isMe
            ? '<span class="upgrade-done">同行中！</span>'
            : hearts >= 3
              ? `<button id="inviteCompanionBtn" class="mini-btn" type="button">${state.companionId ? '交代する' : '一緒に過ごす'}</button>`
              : '<span style="font-size:10.5px;color:#6b4e35;">♥3で解放</span>'
          }
        </div>
      `;
      const invBtn = compRow.querySelector('#inviteCompanionBtn');
      if (invBtn) {
        invBtn.addEventListener('click', () => {
          state.companionId = v.id;
          SoundFX.fanfare();
          showToast(`🤝 ${v.name}と今日一日一緒に過ごすことにした！（${compPerk.label}）`);
          updateHUD();
          saveState();
          openVillagerModal(v, 'happy');
        });
      }
      giftList.appendChild(compRow);
    }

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
      const doneMsg = document.createElement('p');
      doneMsg.style.cssText = 'font-size:12px;color:#6b4e35;text-align:center;';
      doneMsg.textContent = '今日はもうプレゼントを渡したよ！';
      giftList.appendChild(doneMsg);
    } else {
      const entries = getSortedItemEntries(state.bag);
      if (entries.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.style.cssText = 'font-size:12px;color:#6b4e35;text-align:center;';
        emptyMsg.textContent = '渡せるアイテムがリュックにありません。';
        giftList.appendChild(emptyMsg);
      } else {
        // 大好物を上にソートして渡しやすくする
        entries.sort((a, b) => (v.favorites.includes(b.id) ? 1 : 0) - (v.favorites.includes(a.id) ? 1 : 0));
        entries.slice(0, 6).forEach(e => {
          const def = D.getItemDef(e.id);
          const isFav = v.favorites.includes(e.id);
          const row = document.createElement('div');
          row.className = 'item-row';
          row.innerHTML = `
            <div class="item-info">
              ${renderItemIconHtml(e.id)}
              <div class="item-title">${def.name} × ${e.qty}${isFav ? '<span class="fav-tag">💖 大好物</span>' : ''}</div>
            </div>
            <button class="mini-btn ${isFav ? 'sell-btn' : ''} giftBtn" type="button">${isBday ? '🎂 贈る' : '渡す'}</button>
          `;
          row.querySelector('.giftBtn').addEventListener('click', () => {
            state.bag[e.key]--;
            if (state.bag[e.key] <= 0) delete state.bag[e.key];
            state.giftedToday[v.id] = true;
            const mult = isBday ? 3 : 1;
            const gain = (isFav ? 1.5 : 0.5) * mult;
            state.hearts[v.id] = Math.min(5, (state.hearts[v.id] || 0) + gain);
            const bondFriend = isFav ? applyVillagerBondRipple(v.id) : null;
            SoundFX.pet();
            if (isBday) {
              showToast(`🎂 ${v.name}「誕生日プレゼント！？ありがとう！！」（好感度3倍！）`);
            } else {
              showToast(isFav
                ? `💖 ${v.name}「うわっ、大好物だ！ありがとう！」${bondFriend ? `（${bondFriend.name}の♥も少しUP！）` : ''}`
                : `😊 ${v.name}「ありがとう！」`);
            }
            updateHUD();
            saveState();
            if (!checkAndTriggerHeartEvent(v.id)) {
              openVillagerModal(v, isFav ? 'blush' : 'happy');
            }
          });
          giftList.appendChild(row);
        });
      }
    }
    document.getElementById('villagerModal').classList.remove('hidden');
  }

  // --- Mail Services Modal (Inbox & Remote Gift Delivery) ---
  let currentMailTab = 'inbox';
  let selectedMailVillager = 'goran';

  function openMailModal(tab = 'inbox') {
    modalOpen = true;
    currentMailTab = tab;
    document.querySelectorAll('[data-mail-tab]').forEach(b => b.classList.toggle('active', b.dataset.mailTab === tab));
    renderMailContent();
    document.getElementById('mailModal').classList.remove('hidden');
  }

  function renderMailContent() {
    const sub = document.getElementById('mailSubbar');
    const body = document.getElementById('mailBody');
    body.innerHTML = '';

    if (currentMailTab === 'inbox') {
      const mails = state.mailbox || [];
      const unread = mails.filter(m => !m.read).length;
      sub.innerHTML = `<span>受信ボックス: <strong>${mails.length}通</strong></span><span>未読: <strong>${unread}通</strong></span>`;
      if (mails.length === 0) {
        body.innerHTML = `<p style="text-align:center;color:#6b4e35;padding:18px 0;">まだ手紙は届いていません。</p>`;
        return;
      }
      mails.forEach(m => {
        const hasReward = (m.rewardGold > 0 || (m.rewardItem && m.rewardQty > 0)) && !m.claimed;
        const card = document.createElement('div');
        card.className = 'mail-card' + (!m.read || hasReward ? ' mail-unread' : '');
        const rewardLabel = [
          m.rewardGold > 0 ? `🪙 ${m.rewardGold}G` : '',
          m.rewardItem && m.rewardQty > 0 ? `🎁 ${(D.getItemDef(m.rewardItem) || { name: m.rewardItem }).name}×${m.rewardQty}` : ''
        ].filter(Boolean).join(' ＋ ');
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:13px;">${!m.read ? '🆕 ' : '✉️ '}${m.title}</strong>
            <span style="font-size:10.5px;color:#78441e;">${m.from}</span>
          </div>
          <div style="font-size:12px;color:#4a2b15;line-height:1.5;">${m.body}</div>
          ${hasReward ? `<button class="mini-btn sell-btn claimMailBtn" type="button" style="align-self:flex-end;">🎁 ${rewardLabel} を受け取る</button>` : (m.claimed && rewardLabel ? `<div style="font-size:11px;color:#2f6b29;font-weight:800;text-align:right;">✅ 受取済（${rewardLabel}）</div>` : '')}
        `;
        if (!m.read) { m.read = true; saveState(); }
        const btn = card.querySelector('.claimMailBtn');
        if (btn) {
          btn.addEventListener('click', () => {
            if (m.claimed) return;
            m.claimed = true;
            if (m.rewardGold > 0) { state.gold += m.rewardGold; pulseGold(); }
            if (m.rewardItem && m.rewardQty > 0) {
              const rk = makeItemKey(m.rewardItem, 1);
              state.bag[rk] = (state.bag[rk] || 0) + m.rewardQty;
              recordDiscovery(m.rewardItem);
            }
            SoundFX.coin();
            showToast(`🎁 郵便のプレゼント（${rewardLabel}）を受け取った！`);
            updateHUD();
            saveState();
            renderMailContent();
          });
        }
        body.appendChild(card);
      });
    } else {
      // Remote Gift Delivery (max 3/day, 20G postage)
      const POSTAGE = 20;
      const rem = Math.max(0, 3 - (state.mailSentToday || 0));
      sub.innerHTML = `<span>本日の残り郵送: <strong>${rem}/3回</strong></span><span>送料: <strong>${POSTAGE}G</strong></span>`;
      const active = getActiveVillagers();
      if (!active.some(v => v.id === selectedMailVillager)) {
        selectedMailVillager = active[0] ? active[0].id : 'goran';
      }
      const vRow = document.createElement('div');
      vRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
      active.forEach(v => {
        const isBday = !!(v.birthday && v.birthday.season === state.seasonIndex && v.birthday.day === state.day);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'toggle-btn' + (selectedMailVillager === v.id ? ' on' : '');
        b.textContent = `${isBday ? '🎂' : ''}${v.name}`;
        b.addEventListener('click', () => {
          SoundFX.click();
          selectedMailVillager = v.id;
          renderMailContent();
        });
        vRow.appendChild(b);
      });
      body.appendChild(vRow);

      const targetV = D.VILLAGERS[selectedMailVillager];
      if (!targetV) return;
      const isBday = !!(targetV.birthday && targetV.birthday.season === state.seasonIndex && targetV.birthday.day === state.day);
      if (state.giftedToday[targetV.id]) {
        body.innerHTML += `<p style="text-align:center;color:#6b4e35;padding:12px 0;">${targetV.name}には今日すでにプレゼントを渡したよ！</p>`;
        return;
      }
      if (rem <= 0) {
        body.innerHTML += `<p style="text-align:center;color:#6b4e35;padding:12px 0;">本日の郵送上限（3回）に達しました。また明日送ろう！</p>`;
        return;
      }
      const entries = getSortedItemEntries(state.bag);
      if (entries.length === 0) {
        body.innerHTML += `<p style="text-align:center;color:#6b4e35;padding:12px 0;">送れるアイテムがリュックにありません。</p>`;
        return;
      }
      entries.sort((a, b) => (targetV.favorites.includes(b.id) ? 1 : 0) - (targetV.favorites.includes(a.id) ? 1 : 0));
      entries.slice(0, 8).forEach(e => {
        const def = D.getItemDef(e.id);
        const isFav = targetV.favorites.includes(e.id);
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(e.id)}
            <div class="item-title">${def.name} × ${e.qty}${isFav ? '<span class="fav-tag">💖 大好物</span>' : ''}</div>
          </div>
          <button class="mini-btn ${isFav ? 'sell-btn' : ''} sendMailBtn" type="button" ${state.gold < POSTAGE ? 'disabled' : ''}>📮 郵送 (${POSTAGE}G)</button>
        `;
        row.querySelector('.sendMailBtn').addEventListener('click', () => {
          if (state.gold < POSTAGE) return;
          state.gold -= POSTAGE;
          state.bag[e.key]--;
          if (state.bag[e.key] <= 0) delete state.bag[e.key];
          state.giftedToday[targetV.id] = true;
          state.mailSentToday = (state.mailSentToday || 0) + 1;
          const gain = (isFav ? 1.5 : 0.5) * (isBday ? 3 : 1);
          state.hearts[targetV.id] = Math.min(5, (state.hearts[targetV.id] || 0) + gain);
          SoundFX.coin();
          showToast(`📮 ${targetV.name}へ${def.name}を郵送した！${isBday ? '（🎂誕生日3倍！）' : isFav ? '（💖大好物！）' : ''}`);
          updateHUD();
          saveState();
          if (!checkAndTriggerHeartEvent(targetV.id)) {
            renderMailContent();
          }
        });
        body.appendChild(row);
      });
    }
  }

  // --- Integrated Minecarts Modal (4-Stop Fast Travel) ---
  function openMinecartModal() {
    modalOpen = true;
    const list = document.getElementById('minecartList');
    list.innerHTML = '';
    const pt = getPlayerTile();
    (D.MINECART_STOPS || []).forEach(st => {
      const unlocked = !st.requires || !!state.projects[st.requires];
      const isHere = Math.abs(pt.tx - st.tx) <= 2 && Math.abs(pt.ty - st.ty) <= 2;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'minecart-btn';
      btn.disabled = !unlocked || isHere;
      btn.innerHTML = `
        <span>${st.name}</span>
        <span style="font-size:11px;color:#78441e;">${!unlocked ? '🔒 東の橋が必要' : isHere ? '現在地' : '🚃 移動する'}</span>
      `;
      if (unlocked && !isHere) {
        btn.addEventListener('click', () => {
          state.location = 'farm';
          state.player.x = st.arriveTx * TILE + TILE / 2;
          state.player.y = st.arriveTy * TILE + TILE / 2;
          state.player.dir = 'down';
          state.timeMinutes = Math.min(1430, (state.timeMinutes || 360) + 10);
          SoundFX.mine();
          closeAllModals();
          spawnParticles(state.player.x, state.player.y, '#fde047', 16);
          showToast(`🚃 トロッコで「${st.name}」に到着！（+10分）`);
          updateHUD();
          saveState();
        });
      }
      list.appendChild(btn);
    });
    document.getElementById('minecartModal').classList.remove('hidden');
  }

  // --- Automate Auto-Chest Modal ---
  function openAutoChestModal() {
    modalOpen = true;
    runAutoChestTick();
    renderAutoChestContent();
    document.getElementById('autoChestModal').classList.remove('hidden');
  }

  function renderAutoChestContent() {
    const sub = document.getElementById('autoChestSubbar');
    const body = document.getElementById('autoChestBody');
    body.innerHTML = '';
    const ac = state.autoChest;
    const inN = getAutoChestTotalCount(ac.input);
    const outN = getAutoChestTotalCount(ac.output);
    sub.innerHTML = `
      <span>預け原料: <strong>${inN}個</strong> / 完成品: <strong>${outN}個</strong></span>
      <button id="toggleAutoChestBtn" class="toggle-btn ${ac.enabled ? 'on' : ''}" type="button">${ac.enabled ? '⚡ 自動ON' : '停止中'}</button>
    `;
    sub.querySelector('#toggleAutoChestBtn').addEventListener('click', () => {
      ac.enabled = !ac.enabled;
      if (ac.enabled) runAutoChestTick();
      SoundFX.click();
      saveState();
      renderAutoChestContent();
    });

    // 1. 完成品の一括回収
    const outEntries = getSortedItemEntries(ac.output);
    if (outEntries.length > 0) {
      const collectBtn = document.createElement('button');
      collectBtn.type = 'button';
      collectBtn.className = 'primary-btn';
      collectBtn.textContent = `✨ 完成品をすべて回収する（${outN}個）`;
      collectBtn.addEventListener('click', () => {
        outEntries.forEach(e => {
          state.bag[e.key] = (state.bag[e.key] || 0) + e.qty;
          delete ac.output[e.key];
        });
        SoundFX.harvest();
        showToast(`✨ 自動加工の完成品 ${outN}個をリュックに回収した！`);
        updateHUD();
        saveState();
        renderAutoChestContent();
      });
      body.appendChild(collectBtn);
    }

    // 2. リュックから加工可能な原料を預け入れ
    const validInputIds = new Set(D.ARTISAN_RECIPES.map(r => r.inputId));
    const bagInputs = getSortedItemEntries(state.bag).filter(e => validInputIds.has(e.id));
    const head1 = document.createElement('div');
    head1.className = 'cc-label';
    head1.textContent = '📤 リュックから原料を預ける（空き加工機へ自動投入）';
    body.appendChild(head1);

    if (bagInputs.length === 0) {
      const p = document.createElement('p');
      p.style.cssText = 'font-size:12px;color:#6b4e35;text-align:center;margin:4px 0;';
      p.textContent = '預けられる加工原料（たまご・ミルク・イチゴ等）がリュックにありません。';
      body.appendChild(p);
    } else {
      bagInputs.forEach(e => {
        const def = D.getItemDef(e.id);
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(e.id)}
            <div class="item-title">${def.name} × ${e.qty} <span class="quality-badge q-${e.quality}">${D.QUALITIES[e.quality].stars}</span></div>
          </div>
          <button class="mini-btn depBtn" type="button">全部預ける</button>
        `;
        row.querySelector('.depBtn').addEventListener('click', () => {
          ac.input[e.key] = (ac.input[e.key] || 0) + e.qty;
          delete state.bag[e.key];
          runAutoChestTick();
          SoundFX.click();
          showToast(`📦 ${def.name}×${e.qty}を自動加工チェストに預けた！`);
          updateHUD();
          saveState();
          renderAutoChestContent();
        });
        body.appendChild(row);
      });
    }

    // 3. チェスト内の待機中原料
    const inEntries = getSortedItemEntries(ac.input);
    if (inEntries.length > 0) {
      const head2 = document.createElement('div');
      head2.className = 'cc-label';
      head2.textContent = '📥 チェスト内で加工待ちの原料';
      body.appendChild(head2);
      inEntries.forEach(e => {
        const def = D.getItemDef(e.id);
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(e.id)}
            <div class="item-title">${def.name} × ${e.qty}</div>
          </div>
          <button class="mini-btn backBtn" type="button">戻す</button>
        `;
        row.querySelector('.backBtn').addEventListener('click', () => {
          state.bag[e.key] = (state.bag[e.key] || 0) + e.qty;
          delete ac.input[e.key];
          SoundFX.click();
          updateHUD();
          saveState();
          renderAutoChestContent();
        });
        body.appendChild(row);
      });
    }
  }

  // --- Hot Spring Stamina Recovery (1/day, +60 mins) ---
  function useHotSpring(wx, wy) {
    if (state.hotSpringUsedToday) {
      SoundFX.click();
      showToast('♨️ 今日はもう温泉に浸かったよ！（また明日入ろう）');
      return;
    }
    state.hotSpringUsedToday = true;
    state.stamina = MAX_STAMINA;
    state.fullness = MAX_FULLNESS;
    state.timeMinutes = Math.min(1430, (state.timeMinutes || 360) + 60);
    SoundFX.fanfare();
    spawnParticles(wx, wy - 4, '#a5f3fc', 18);
    spawnFloatText(wx, wy - 10, '♨️ 体力＆満腹 全回復！', '#67e8f9');
    showToast('♨️ そよかぜ温泉でぽかぽか癒やされた！（体力＆満腹100%・+60分）');
    updateHUD();
    saveState();
  }

  // --- Seasonal Festival Modal (Day 15: Crop / Fishing / Harvest Buffet / Snow Festival) ---
  function openFestivalModal() {
    modalOpen = true;
    const fest = (D.FESTIVALS_BY_SEASON && D.FESTIVALS_BY_SEASON[state.seasonIndex]) || { name: `${D.SEASONS[state.seasonIndex]}の作物祭り`, emoji: '🏆', category: 'crop', desc: '自慢の作物を1つ出品しよう！' };
    document.getElementById('festivalTitle').textContent = `${fest.emoji} ${fest.name}`;
    const body = document.getElementById('festivalBody');
    body.innerHTML = '';

    const entries = getSortedItemEntries(state.bag).filter(e => {
      if (fest.category === 'crop') return !!D.CROPS[e.id];
      if (fest.category === 'fish') return D.ITEMS[e.id] && D.ITEMS[e.id].category === 'fish';
      if (fest.category === 'dish') return D.ITEMS[e.id] && D.ITEMS[e.id].category === 'dish';
      return true;
    });
    if (entries.length === 0) {
      const needLabel = fest.category === 'fish' ? '魚' : fest.category === 'dish' ? '手作り料理' : fest.category === 'crop' ? '作物' : 'アイテム';
      body.innerHTML = `<p style="text-align:center;color:#6b4e35;">出品できる${needLabel}がリュックにありません。<br>用意して広場へ持ってこよう！</p>`;
    } else {
      const intro = document.createElement('p');
      intro.style.fontSize = '13px';
      intro.textContent = `${fest.desc}（★3以上や虹色レアなら優勝間違いなし！）`;
      body.appendChild(intro);

      entries.slice(0, 8).forEach(e => {
        const def = D.getItemDef(e.id);
        const qInfo = D.QUALITIES[e.quality] || D.QUALITIES[1];
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(e.id)}
            <div class="item-title">${e.shiny ? '🌈' : ''}${def.name} <span class="quality-badge q-${e.quality}">${qInfo.stars} ${qInfo.label}</span></div>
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
          if (e.quality >= 3 || e.shiny) {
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

    if (currentBookTab === 'skills') {
      const th = D.SKILL_XP_THRESHOLDS || [0, 40, 110, 220, 380];
      const totalLv = Object.keys(D.SKILLS).reduce((s, id) => s + getSkillLevel(id), 0);
      subbar.innerHTML = `5スキル総合レベル: <strong>Lv.${totalLv} / 25</strong>（Lv.3で専門職業！）`;
      Object.values(D.SKILLS).forEach(sk => {
        const xp = (state.skills && state.skills[sk.id]) || 0;
        const lv = getSkillLevel(sk.id);
        const curTh = th[lv - 1] || 0;
        const nextTh = th[lv] || th[th.length - 1];
        const pct = lv >= 5 ? 100 : Math.min(100, Math.round(((xp - curTh) / Math.max(1, nextTh - curTh)) * 100));
        const chosenId = state.professions && state.professions[sk.id];
        const chosenProf = chosenId ? sk.professions.find(p => p.id === chosenId) : null;

        const card = document.createElement('div');
        card.className = 'skill-card';
        card.innerHTML = `
          <div class="skill-head">
            <span>${sk.emoji} ${sk.name}スキル</span>
            <span>Lv.${lv}${lv >= 5 ? ' (MAX)' : ` (${xp}/${nextTh} XP)`}</span>
          </div>
          <div class="skill-bar"><div class="skill-bar-fill" style="width:${pct}%"></div></div>
          <div style="font-size:11px;color:#6b4e35;">${sk.desc}</div>
        `;
        if (chosenProf) {
          const pBadge = document.createElement('div');
          pBadge.innerHTML = `<span class="prof-badge">⭐ 職業：${chosenProf.emoji} ${chosenProf.name}（${chosenProf.desc}）</span>`;
          card.appendChild(pBadge);
        } else if (lv >= 3) {
          const pPrompt = document.createElement('div');
          pPrompt.style.cssText = 'font-size:11px;color:#b45309;font-weight:900;';
          pPrompt.textContent = '✨ Lv.3達成！専門職業を1つ選ぼう：';
          card.appendChild(pPrompt);
          const pRow = document.createElement('div');
          pRow.className = 'prof-btn-row';
          sk.professions.forEach(prof => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mini-btn sell-btn';
            btn.style.cssText = 'padding:7px 6px;line-height:1.35;text-align:left;';
            btn.innerHTML = `<strong>${prof.emoji} ${prof.name}</strong><br><span style="font-size:10px;font-weight:700;">${prof.desc}</span>`;
            btn.addEventListener('click', () => {
              if (!state.professions) state.professions = {};
              state.professions[sk.id] = prof.id;
              SoundFX.fanfare();
              showToast(`⭐ ${sk.name}の専門職業「${prof.name}」になった！`);
              updateHUD();
              saveState();
              renderBookContent();
            });
            pRow.appendChild(btn);
          });
          card.appendChild(pRow);
        } else {
          const locked = document.createElement('div');
          locked.style.cssText = 'font-size:10.5px;color:#8c6e50;';
          locked.textContent = `🔒 Lv.3で「${sk.professions[0].name}」or「${sk.professions[1].name}」を解放`;
          card.appendChild(locked);
        }
        list.appendChild(card);
      });
      return;
    }

    if (currentBookTab === 'calendar') {
      subbar.innerHTML = `現在: <strong>${state.year}年目 ${D.SEASONS[state.seasonIndex]} ${state.day}日</strong>（誕生日はプレゼント3倍！）`;

      // 今週の市場相場カード
      if (D.getWeeklyMarket) {
        const mkt = D.getWeeklyMarket(state.year, state.seasonIndex, state.day);
        const hotDef = D.getItemDef(mkt.hot);
        const dipDef = D.getItemDef(mkt.dip);
        const mktCard = document.createElement('div');
        mktCard.className = 'cal-row cal-today';
        mktCard.style.cssText = 'flex-direction:column;align-items:flex-start;gap:4px;margin-bottom:8px;';
        mktCard.innerHTML = `
          <div><strong>📈 今週の市場相場（第${mkt.week}週）</strong></div>
          <div style="font-size:11px;color:#3d2410;">
            🔥 高騰(+25%): <strong>${hotDef ? `${hotDef.emoji ? hotDef.emoji + ' ' : ''}${hotDef.name}` : mkt.hot}</strong> ／
            📉 安値(-20%): <strong>${dipDef ? `${dipDef.emoji ? dipDef.emoji + ' ' : ''}${dipDef.name}` : mkt.dip}</strong>
          </div>
          <div style="font-size:10.5px;color:#78441e;">🧳 珍品商の来島日: 毎月 <strong>5日・12日</strong>（宝石・色違い・熟成酒など 1.5倍買取！）</div>
        `;
        list.appendChild(mktCard);
      }

      D.SEASONS.forEach((sName, sIdx) => {
        const head = document.createElement('div');
        head.className = 'cal-season-head';
        head.textContent = `${['🌸', '☀️', '🍁', '❄️'][sIdx]} ${sName}の予定（1日〜15日）`;
        list.appendChild(head);

        const events = [];
        Object.values(D.VILLAGERS).forEach(v => {
          if (v.birthday && v.birthday.season === sIdx) {
            const unlocked = !v.unlockedBy || !!state.projects[v.unlockedBy];
            events.push({
              day: v.birthday.day,
              label: `🎂 ${v.name}の誕生日${unlocked ? '' : '（未移住）'}`,
              sub: `大好物: ${(D.getItemDef(v.favorites[0]) || { name: '' }).name} など`
            });
          }
        });
        events.push({ day: 5, label: '🧳 旅の珍品商', sub: 'レア・色違い・加工品 1.5倍買取' });
        if (sIdx === 1 || sIdx === 3) {
          events.push({ day: 7, label: '🌠 流星群の夜', sub: '夜に流れ星！翌朝ほしのかけら' });
        }
        events.push({ day: 12, label: '🧳 旅の珍品商', sub: 'レア・色違い・加工品 1.5倍買取' });
        const fest = (D.FESTIVALS_BY_SEASON && D.FESTIVALS_BY_SEASON[sIdx])
          || { emoji: '🏆', name: `${sName}の作物祭り`, desc: 'お祭り広場で自慢の作物を出品！' };
        events.push({ day: 15, label: `${fest.emoji} ${fest.name}`, sub: fest.desc });
        events.sort((a, b) => a.day - b.day);

        events.forEach(ev => {
          const isToday = state.seasonIndex === sIdx && state.day === ev.day;
          const row = document.createElement('div');
          row.className = 'cal-row' + (isToday ? ' cal-today' : '');
          row.innerHTML = `
            <div><strong>${ev.day}日</strong> ${ev.label}</div>
            <span style="font-size:10.5px;color:#78441e;">${isToday ? '★今日！' : ev.sub}</span>
          `;
          list.appendChild(row);
        });
      });
      return;
    }

    // Encyclopedia tab (with Shiny rainbow badges & Museum shortcut!)
    const allIds = D.ALL_ENCYCLOPEDIA_IDS;
    const foundCount = allIds.filter(id => state.discovered[id]).length;
    const shinyCount = Object.keys(state.shinyDiscovered || {}).filter(k => state.shinyDiscovered[k]).length;
    const museumCount = (D.MUSEUM_ITEMS || []).filter(id => state.museumDonated && state.museumDonated[id]).length;
    const pct = Math.round((foundCount / allIds.length) * 100);
    subbar.innerHTML = `発見率: <strong>${pct}%</strong>（${foundCount}/${allIds.length}） 🌈色違い:<strong>${shinyCount}</strong>`;

    const musBtn = document.createElement('button');
    musBtn.type = 'button';
    musBtn.className = 'primary-btn';
    musBtn.style.marginBottom = '6px';
    musBtn.textContent = `🏛️ そよかぜ博物館・寄贈（展示 ${museumCount}/${(D.MUSEUM_ITEMS || []).length}）`;
    musBtn.addEventListener('click', () => {
      SoundFX.click();
      closeAllModals();
      openMuseumModal();
    });
    list.appendChild(musBtn);

    const grid = document.createElement('div');
    grid.className = 'ency-grid';
    allIds.forEach(id => {
      const found = !!state.discovered[id];
      const shiny = !!(state.shinyDiscovered && state.shinyDiscovered[id]);
      const def = D.getItemDef(id);
      const cell = document.createElement('div');
      cell.className = `ency-cell ${found ? '' : 'locked'}`;
      cell.innerHTML = found
        ? `${renderItemIconHtml(id)}<div class="ency-name">${shiny ? '🌈' : ''}${def.name}</div>`
        : `<div style="font-size:22px;opacity:0.4;">❓</div><div class="ency-name">？？？</div>`;
      grid.appendChild(cell);
    });
    list.appendChild(grid);
  }

  // --- C1: Museum Donation & Rewards Modal ---
  function openMuseumModal() {
    modalOpen = true;
    renderMuseumContent();
    document.getElementById('museumModal').classList.remove('hidden');
  }

  function renderMuseumContent() {
    const sub = document.getElementById('museumSubbar');
    const body = document.getElementById('museumBody');
    body.innerHTML = '';
    const mItems = D.MUSEUM_ITEMS || [];
    const donatedCount = mItems.filter(id => state.museumDonated && state.museumDonated[id]).length;
    sub.innerHTML = `<span>展示数: <strong>${donatedCount} / ${mItems.length}</strong></span><span>寄贈で豪華マイルストーン報酬！</span>`;

    // マイルストーン報酬バー
    const rwBox = document.createElement('div');
    rwBox.className = 'setting-card';
    rwBox.innerHTML = `<div class="cc-label">🏆 展示数マイルストーン報酬</div>`;
    (D.MUSEUM_REWARDS || []).forEach(rw => {
      const claimed = !!(state.museumClaimed && state.museumClaimed[rw.count]);
      const ready = donatedCount >= rw.count && !claimed;
      const row = document.createElement('div');
      row.className = 'setting-row';
      row.innerHTML = `
        <span>${rw.count}種：${rw.desc}</span>
        ${claimed
          ? '<span class="upgrade-done">受取済</span>'
          : ready
            ? `<button class="mini-btn sell-btn claimMusBtn" type="button">🎁 受取る</button>`
            : `<span style="font-size:11px;color:#8c6e50;">あと${Math.max(0, rw.count - donatedCount)}種</span>`}
      `;
      const btn = row.querySelector('.claimMusBtn');
      if (btn) {
        btn.addEventListener('click', () => {
          if (!state.museumClaimed) state.museumClaimed = {};
          state.museumClaimed[rw.count] = true;
          if (rw.rewardGold > 0) { state.gold += rw.rewardGold; pulseGold(); }
          if (rw.rewardItem === 'sprinkler') {
            state.sprinklerBag.sprinkler = (state.sprinklerBag.sprinkler || 0) + rw.rewardQty;
          } else if (rw.rewardItem && rw.rewardQty > 0) {
            const k = makeItemKey(rw.rewardItem, 2);
            state.bag[k] = (state.bag[k] || 0) + rw.rewardQty;
            recordDiscovery(rw.rewardItem);
          }
          SoundFX.fanfare();
          showToast(`🏛️ ${rw.label} ${rw.desc}を受け取った！`);
          updateHUD();
          saveState();
          renderMuseumContent();
        });
      }
      rwBox.appendChild(row);
    });
    body.appendChild(rwBox);

    // 寄贈アイテム一覧
    mItems.forEach(id => {
      const def = D.getItemDef(id);
      if (!def) return;
      const donated = !!(state.museumDonated && state.museumDonated[id]);
      const hasQty = countItemInBag(id);
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          ${renderItemIconHtml(id)}
          <div>
            <div class="item-title">${def.name}</div>
            <div class="item-meta">${donated ? '🏛️ 博物館に展示中！' : hasQty > 0 ? `リュックに ${hasQty}個あり` : '未発見／リュックになし'}</div>
          </div>
        </div>
        <div class="item-actions">
          ${donated
            ? '<span class="upgrade-done">寄贈済</span>'
            : `<button class="mini-btn donateBtn" type="button" ${hasQty > 0 ? '' : 'disabled'}>寄贈する</button>`}
        </div>
      `;
      const btn = row.querySelector('.donateBtn');
      if (btn && !donated && hasQty > 0) {
        btn.addEventListener('click', () => {
          consumeItemFromBag(id, 1);
          if (!state.museumDonated) state.museumDonated = {};
          state.museumDonated[id] = true;
          SoundFX.fanfare();
          showToast(`🏛️ 「${def.name}」を博物館に寄贈した！`);
          updateHUD();
          saveState();
          renderMuseumContent();
        });
      }
      body.appendChild(row);
    });
  }

  // --- C2: Fish Pond Modal ---
  function openFishPondModal() {
    modalOpen = true;
    renderFishPondContent();
    document.getElementById('fishPondModal').classList.remove('hidden');
  }

  function renderFishPondContent() {
    const sub = document.getElementById('fishPondSubbar');
    const body = document.getElementById('fishPondBody');
    body.innerHTML = '';
    const fp = state.fishPond || { fishId: null, count: 0, product: null, productQty: 0 };
    if (fp.fishId && fp.count > 0) {
      const fDef = D.ITEMS[fp.fishId];
      sub.innerHTML = `<span>養殖中: <strong>${fDef.emoji} ${fDef.name} × ${fp.count}/5匹</strong></span><span>毎朝増殖＆副産物！</span>`;
      if (fp.product && fp.productQty > 0) {
        const pDef = D.ITEMS[fp.product];
        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'primary-btn';
        cBtn.textContent = `✨ 副産物を回収：${pDef.emoji} ${pDef.name} × ${fp.productQty}`;
        cBtn.addEventListener('click', () => {
          const k = makeItemKey(fp.product, 2);
          state.bag[k] = (state.bag[k] || 0) + fp.productQty;
          recordDiscovery(fp.product);
          addSkillXp('fishing', 8);
          SoundFX.harvest();
          showToast(`🐟 養殖池から${pDef.name}×${fp.productQty}を回収した！`);
          fp.productQty = 0;
          updateHUD();
          saveState();
          renderFishPondContent();
        });
        body.appendChild(cBtn);
      }
      if (fp.count > 1) {
        const takeBtn = document.createElement('button');
        takeBtn.type = 'button';
        takeBtn.className = 'mini-btn sell-btn';
        takeBtn.style.padding = '10px';
        takeBtn.textContent = `🎣 増えた${fDef.name}を1匹すくう（残り${fp.count - 1}匹）`;
        takeBtn.addEventListener('click', () => {
          fp.count--;
          const k = makeItemKey(fp.fishId, 2);
          state.bag[k] = (state.bag[k] || 0) + 1;
          SoundFX.harvest();
          showToast(`🎣 養殖池から★2 ${fDef.name}を1匹すくった！`);
          updateHUD();
          saveState();
          renderFishPondContent();
        });
        body.appendChild(takeBtn);
      }
      const emptyBtn = document.createElement('button');
      emptyBtn.type = 'button';
      emptyBtn.className = 'mini-btn';
      emptyBtn.style.padding = '8px';
      emptyBtn.textContent = '🔄 池を空にして別の魚を入れる';
      emptyBtn.addEventListener('click', () => {
        const k = makeItemKey(fp.fishId, 1);
        state.bag[k] = (state.bag[k] || 0) + fp.count;
        fp.fishId = null; fp.count = 0; fp.product = null; fp.productQty = 0;
        SoundFX.click();
        updateHUD();
        saveState();
        renderFishPondContent();
      });
      body.appendChild(emptyBtn);
    } else {
      sub.innerHTML = `<span>養殖池は空です</span><span>リュックの魚を1匹入れて養殖スタート！</span>`;
      const fishes = getSortedItemEntries(state.bag).filter(e => ['funa', 'tai', 'maguro'].includes(e.id));
      if (fishes.length === 0) {
        body.innerHTML = `<p style="text-align:center;color:#6b4e35;padding:14px 0;">養殖できる魚（フナ・マダイ・マグロ）がリュックにありません。<br>池や海桟橋で釣ってこよう！</p>`;
      } else {
        fishes.forEach(e => {
          const def = D.ITEMS[e.id];
          const prodHint = e.id === 'maguro' ? '副産物：魚卵 / 🌈にじいろの欠片' : e.id === 'tai' ? '副産物：魚卵 / 🦪真珠' : '副産物：🟠熟成魚卵';
          const row = document.createElement('div');
          row.className = 'item-row';
          row.innerHTML = `
            <div class="item-info">
              ${renderItemIconHtml(e.id)}
              <div>
                <div class="item-title">${def.name} × ${e.qty}</div>
                <div class="item-meta">${prodHint}</div>
              </div>
            </div>
            <button class="mini-btn sell-btn putFishBtn" type="button">放流する</button>
          `;
          row.querySelector('.putFishBtn').addEventListener('click', () => {
            state.bag[e.key]--;
            if (state.bag[e.key] <= 0) delete state.bag[e.key];
            state.fishPond = { fishId: e.id, count: 1, product: null, productQty: 0 };
            SoundFX.water();
            showToast(`🐟 ${def.name}を養殖池に放流した！毎朝増殖＆副産物が採れるよ！`);
            updateHUD();
            saveState();
            renderFishPondContent();
          });
          body.appendChild(row);
        });
      }
    }
  }

  // --- C2: Cask (★4/★5 Aging) & Seed Maker Modal ---
  function openCaskModal() {
    modalOpen = true;
    renderCaskContent();
    document.getElementById('caskModal').classList.remove('hidden');
  }

  function renderCaskContent() {
    const sub = document.getElementById('caskSubbar');
    const body = document.getElementById('caskBody');
    body.innerHTML = '';
    const caskCap = state.casks || 0;
    const jobs = state.caskJobs || [];
    sub.innerHTML = `<span>熟成ダル: <strong>${jobs.length}/${caskCap}台</strong></span><span>種メーカー: <strong>${state.seedMakerUnlocked ? '解放済' : '未作成'}</strong></span>`;

    // 1. 熟成ダルセクション
    const h1 = document.createElement('div');
    h1.className = 'cc-label';
    h1.textContent = '🛢️ 熟成ダル（2日寝かせて ★4至高 → ★5伝説 へ昇格！）';
    body.appendChild(h1);

    jobs.forEach((cj, idx) => {
      const def = D.getItemDef(cj.itemId);
      const nextQ = Math.min(5, Math.max(4, (cj.quality || 1) + 1));
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-info">
          ${renderItemIconHtml(cj.itemId)}
          <div>
            <div class="item-title">${def.name} → ${D.QUALITIES[nextQ].stars}</div>
            <div class="item-meta">${cj.daysLeft <= 0 ? '✨ 熟成完了！' : `熟成中（あと${cj.daysLeft}日）`}</div>
          </div>
        </div>
        ${cj.daysLeft <= 0 ? '<button class="mini-btn sell-btn takeCaskBtn" type="button">取り出す</button>' : '<span style="font-size:11px;color:#78441e;">熟成中…</span>'}
      `;
      const btn = row.querySelector('.takeCaskBtn');
      if (btn) {
        btn.addEventListener('click', () => {
          const k = makeItemKey(cj.itemId, nextQ);
          state.bag[k] = (state.bag[k] || 0) + 1;
          state.caskJobs.splice(idx, 1);
          SoundFX.fanfare();
          showToast(`🛢️ ${D.QUALITIES[nextQ].stars} ${def.name} が熟成完了！`);
          updateHUD();
          saveState();
          renderCaskContent();
        });
      }
      body.appendChild(row);
    });

    if (caskCap > jobs.length) {
      const ageables = getSortedItemEntries(state.bag).filter(e => ['cheese', 'jam', 'star_wine', 'mayo'].includes(e.id) && e.quality < 5);
      ageables.slice(0, 5).forEach(e => {
        const def = D.ITEMS[e.id];
        const nextQ = Math.min(5, Math.max(4, e.quality + 1));
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-info">
            ${renderItemIconHtml(e.id)}
            <div class="item-title">${def.name} ${D.QUALITIES[e.quality].stars} × ${e.qty}</div>
          </div>
          <button class="mini-btn putCaskBtn" type="button">${D.QUALITIES[nextQ].stars}へ熟成</button>
        `;
        row.querySelector('.putCaskBtn').addEventListener('click', () => {
          state.bag[e.key]--;
          if (state.bag[e.key] <= 0) delete state.bag[e.key];
          state.caskJobs.push({ itemId: e.id, quality: e.quality, daysLeft: 2 });
          SoundFX.click();
          showToast(`🛢️ ${def.name}を熟成ダルに仕込んだ！（2日後に${D.QUALITIES[nextQ].stars}）`);
          updateHUD();
          saveState();
          renderCaskContent();
        });
        body.appendChild(row);
      });
    }

    // 2. 種メーカーセクション
    if (state.seedMakerUnlocked) {
      const h2 = document.createElement('div');
      h2.className = 'cc-label';
      h2.textContent = '🌱 種メーカー（作物1個 → 種2〜3個へ変換！）';
      body.appendChild(h2);
      const cropsInBag = getSortedItemEntries(state.bag).filter(e => !!D.CROPS[e.id]);
      if (cropsInBag.length === 0) {
        const p = document.createElement('p');
        p.style.cssText = 'font-size:12px;color:#6b4e35;text-align:center;';
        p.textContent = '種に変換できる作物がリュックにありません。';
        body.appendChild(p);
      } else {
        cropsInBag.slice(0, 6).forEach(e => {
          const def = D.CROPS[e.id];
          const row = document.createElement('div');
          row.className = 'item-row';
          row.innerHTML = `
            <div class="item-info">
              ${renderItemIconHtml(e.id)}
              <div class="item-title">${def.name} ${D.QUALITIES[e.quality].stars} × ${e.qty}</div>
            </div>
            <button class="mini-btn eat-btn makeSeedBtn" type="button">種にする</button>
          `;
          row.querySelector('.makeSeedBtn').addEventListener('click', () => {
            state.bag[e.key]--;
            if (state.bag[e.key] <= 0) delete state.bag[e.key];
            const outQty = e.quality >= 3 ? (Math.random() < 0.5 ? 4 : 3) : (Math.random() < 0.45 ? 3 : 2);
            state.seeds[e.id] = (state.seeds[e.id] || 0) + outQty;
            SoundFX.harvest();
            showToast(`🌱 ${def.seedName} を ${outQty}個 作った！`);
            updateHUD();
            saveState();
            renderCaskContent();
          });
          body.appendChild(row);
        });
      }
    }
  }

  // --- C2: Tractor Full-Farm Sweep ---
  function runTractorSweep() {
    if (!state.projects.tractor) return;
    if (!consumeEnergy(25, 10)) return;
    let harvested = 0, watered = 0;
    Object.entries(state.plots || {}).forEach(([k, p]) => {
      if (!p || !p.tilled) return;
      if (p.crop) {
        const def = D.CROPS[p.crop.id];
        if (def && p.crop.age >= def.days) {
          const q = rollHarvestQuality(p);
          const ik = makeItemKey(def.id, q);
          state.bag[ik] = (state.bag[ik] || 0) + 1;
          recordDiscovery(def.id);
          state.stats.harvests = (state.stats.harvests || 0) + 1;
          if (q === 3) state.stats.star3 = (state.stats.star3 || 0) + 1;
          if (def.regrow > 0) {
            p.crop.age = def.days - def.regrow;
            p.crop.sunPoints = 2;
            p.crop.waterPoints = 1;
          } else {
            p.crop = null;
            p.fertilized = false;
          }
          harvested++;
        }
      }
      if (!p.watered) {
        p.watered = true;
        watered++;
      }
    });
    state.timeMinutes = Math.min(1430, (state.timeMinutes || 360) + 30);
    if (harvested > 0) addSkillXp('farming', Math.min(40, harvested * 6));
    SoundFX.fanfare();
    spawnParticles(state.player.x, state.player.y, '#fde047', 20);
    showToast(`🚜 トラクター出動！収穫 ${harvested}個・水やり ${watered}マスを一括完了！（+30分）`);
    updateHUD();
    saveState();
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
        else if (t === 'mailbox') col = '#e11d48';
        else if (t === 'bin' || t === 'auto_chest') col = '#cf8f52';
        else if (t === 'board') col = '#f5c84b';
        else if (t === 'shrine') col = '#52c44d';
        else if (t === 'lamp') col = '#ffe08a';
        else if (t === 'shop') col = '#c94132';
        else if (t === 'barn') col = '#a12a22';
        else if (t === 'mine') col = '#615d5a';
        else if (t === 'hotspring') col = '#38bdf8';
        else if (t === 'minecart') col = '#fbbf24';
        else if (t === 'big_log') col = '#78350f';
        else if (t === 'tree' || t === 'fence') col = pal.treeDark;
        else if (t === 'rock') col = '#858e99';
        if (state.plots[`${x},${y}`] && state.plots[`${x},${y}`].tilled) col = '#89562b';
        mctx.fillStyle = col;
        mctx.fillRect(x * S, y * S, S, S);
      }
    }
    // NPC Map Locations: 住人のミニ顔アイコンをミニマップ上に表示
    mctx.imageSmoothingEnabled = false;
    getActiveVillagers().forEach(v => {
      const iconSize = 14;
      const cx = Math.max(1, Math.min(mc.width - iconSize - 1, Math.round(v.tx * S + S / 2 - iconSize / 2)));
      const cy = Math.max(1, Math.min(mc.height - iconSize - 1, Math.round(v.ty * S + S / 2 - iconSize / 2)));
      mctx.fillStyle = '#3b2110';
      mctx.fillRect(cx - 1, cy - 1, iconSize + 2, iconSize + 2);
      mctx.fillStyle = '#fef6e4';
      mctx.fillRect(cx, cy, iconSize, iconSize);
      const pCanvas = Sprites.portraitCanvas ? Sprites.portraitCanvas(v.id) : null;
      if (pCanvas) {
        mctx.drawImage(pCanvas, cx, cy, iconSize, iconSize);
      } else {
        mctx.fillStyle = '#fde047';
        mctx.fillRect(cx + 2, cy + 2, iconSize - 4, iconSize - 4);
      }
    });
    // Player (red with white border)
    const pt = isIndoors() ? { tx: 3, ty: 3 } : getPlayerTile();
    mctx.fillStyle = '#fff';
    mctx.fillRect(pt.tx * S + 1, pt.ty * S + 1, 8, 8);
    mctx.fillStyle = '#ef4444';
    mctx.fillRect(pt.tx * S + 2, pt.ty * S + 2, 6, 6);

    document.getElementById('mapModal').classList.remove('hidden');
  }

  // --- Pixel-Art UI Icon Hydrator ---
  function hydratePixelIcons() {
    if (!Sprites || !Sprites.uiIconUrl) return;
    document.querySelectorAll('[data-px-icon]').forEach(el => {
      const id = el.dataset.pxIcon;
      const url = Sprites.uiIconUrl(id);
      if (url) {
        el.innerHTML = `<img class="px-ui-img" src="${url}" alt="" />`;
      }
    });
  }

  // --- 初回3ステップ初心者ガイド ---
  function updateTutorialGuide() {
    const elBanner = document.getElementById('tutorialBanner');
    const elBadge = document.getElementById('tutorialStepBadge');
    const elText = document.getElementById('tutorialText');
    if (!elBanner || !state.tutorial) return;
    if (onTitleScreen || state.tutorial.dismissed || state.tutorial.rewarded) {
      elBanner.classList.add('hidden');
      return;
    }
    if ((state.stats.harvests || 0) > 0 && (getPendingShipGold() > 0 || state.day >= 2 || (state.stats.totalEarned || 0) > 0)) {
      state.tutorial.step1 = true;
    }
    if (state.day >= 2 || state.seasonIndex > 0 || state.year > 1) {
      state.tutorial.step3 = true;
    }
    if (state.tutorial.step1 && state.tutorial.step2 && state.tutorial.step3) {
      state.tutorial.rewarded = true;
      state.gold += 100;
      elBanner.classList.add('hidden');
      SoundFX.fanfare();
      pulseGold();
      showToast('🎉 牧場ガイド完了！お祝い 100G を受け取ったよ！');
      saveState();
      elGold.textContent = state.gold.toLocaleString();
      return;
    }
    elBanner.classList.remove('hidden');
    if (!state.tutorial.step1) {
      elBadge.textContent = '1/3';
      elText.textContent = '🌾 育ったカブを収穫して、家の右の出荷箱に入れよう';
    } else if (!state.tutorial.step2) {
      elBadge.textContent = '2/3';
      elText.textContent = '🌱 畑に種をまいて、じょうろで水やりしよう';
    } else {
      elBadge.textContent = '3/3';
      elText.textContent = '🏠 自宅のドアから中に入り、ベッドで休もう';
    }
  }

  // --- タイトル画面 ---
  function openTitleScreen() {
    closeAllModals();
    onTitleScreen = true;
    tapTarget = null;
    endFishing();

    const screen = document.getElementById('titleScreen');
    const summaryEl = document.getElementById('titleSaveSummary');
    const contBtn = document.getElementById('titleContinueBtn');
    const previewImg = document.getElementById('titlePreviewImg');

    // アクティブスロットが空なら他スロットを探す
    let summary = readSlotSummary(activeSlot);
    if (!summary) {
      for (let i = 0; i < SLOT_KEYS.length; i++) {
        const s = readSlotSummary(i);
        if (s) {
          setActiveSlot(i);
          loadState(i);
          summary = s;
          break;
        }
      }
    }

    if (summary) {
      if (previewImg && Sprites.playerPreviewUrl) previewImg.src = Sprites.playerPreviewUrl(summary.appearance);
      summaryEl.innerHTML = `<strong>🏡 ${summary.farmName}（${summary.name}）</strong>スロット${summary.slotIdx + 1}：${summary.year}年目 ${summary.season} ${summary.day}日<br>🪙 ${summary.gold.toLocaleString()}G ・ 🏝️ 発展度 ${summary.dev}%`;
      contBtn.classList.remove('hidden');
    } else {
      if (previewImg && Sprites.playerPreviewUrl) previewImg.src = Sprites.playerPreviewUrl(state.profile.appearance);
      summaryEl.innerHTML = `<strong>🌿 ようこそ、そよかぜ島へ！</strong>あなただけの主人公と牧場を作って、<br>のんびり無人島ライフをはじめよう♪`;
      contBtn.classList.add('hidden');
    }
    if (screen) screen.classList.remove('hidden');
    updateTutorialGuide();
  }

  function enterGameFromTitle() {
    onTitleScreen = false;
    const screen = document.getElementById('titleScreen');
    if (screen) screen.classList.add('hidden');
    if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
    SoundFX.setSeason(state.seasonIndex);
    updateHUD();
    SoundFX.morning();
  }

  // --- キャラクター＆牧場メイクモーダル（全パーツ対応） ---
  function renderCharCreatorUI() {
    const presets = Sprites.APPEARANCE_PRESETS;
    const preview = document.getElementById('ccPreviewImg');
    if (preview && Sprites.playerPreviewUrl) {
      preview.src = Sprites.playerPreviewUrl(charDraft.appearance);
    }

    const renderSwatches = (containerId, list, key, colorProp) => {
      const el = document.getElementById(containerId);
      if (!el || !list) return;
      el.innerHTML = '';
      list.forEach(item => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'color-swatch' + (charDraft.appearance[key] === item.id ? ' active' : '');
        b.style.background = item[colorProp];
        b.title = item.label;
        b.setAttribute('aria-label', item.label);
        b.addEventListener('click', () => {
          SoundFX.click();
          charDraft.appearance[key] = item.id;
          renderCharCreatorUI();
        });
        el.appendChild(b);
      });
    };

    const renderPills = (containerId, list, key) => {
      const el = document.getElementById(containerId);
      if (!el || !list) return;
      el.innerHTML = '';
      list.forEach(item => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hat-pill' + (charDraft.appearance[key] === item.id ? ' active' : '');
        b.textContent = item.label;
        b.addEventListener('click', () => {
          SoundFX.click();
          charDraft.appearance[key] = item.id;
          renderCharCreatorUI();
        });
        el.appendChild(b);
      });
    };

    renderSwatches('ccSkinRow', presets.skin, 'skin', 'skin');
    renderPills('ccHairStyleRow', presets.hairStyle, 'hairStyle');
    renderSwatches('ccHairRow', presets.hair, 'hair', 'hair');
    renderPills('ccOutfitRow', presets.outfit, 'outfit');
    renderSwatches('ccShirtRow', presets.shirt, 'shirt', 'shirt');
    renderSwatches('ccEyeRow', presets.eye, 'eye', 'eyeColor');
    renderPills('ccHatRow', presets.hat, 'hat');
  }

  function openCharCreateModal(mode = 'new', targetSlot = activeSlot) {
    modalOpen = true;
    charCreateMode = mode;
    charCreateSlot = targetSlot;
    const baseProfile = mode === 'edit' && state.profile
      ? state.profile
      : { name: 'そら', farmName: 'そよかぜ牧場', appearance: { skin: 'light', hairStyle: 'h1', hair: 'chestnut', outfit: 'overalls', shirt: 'red', eye: 'blue', hat: 'straw' } };
    charDraft = {
      name: baseProfile.name,
      farmName: baseProfile.farmName,
      appearance: Object.assign({ skin: 'light', hairStyle: 'h1', outfit: 'overalls' }, baseProfile.appearance)
    };
    document.getElementById('ccModalTitle').textContent = mode === 'edit' ? '🎨 主人公の見た目変更' : `🌱 キャラクター作成（スロット${targetSlot + 1}）`;
    document.getElementById('ccConfirmBtn').textContent = mode === 'edit' ? '✨ 見た目を保存する' : '🌱 この姿でスタート！';
    document.getElementById('ccNameInput').value = charDraft.name;
    document.getElementById('ccFarmInput').value = charDraft.farmName;
    renderCharCreatorUI();
    document.getElementById('charCreateModal').classList.remove('hidden');
  }

  // --- 牧場の記念撮影（ビネット＋フィルム粒＋木目ウォーターマーク付きPNG保存） ---
  function takeFarmSnapshot() {
    try {
      const snap = document.createElement('canvas');
      snap.width = canvas.width;
      snap.height = canvas.height;
      const sctx = snap.getContext('2d');
      sctx.drawImage(canvas, 0, 0);
      // 記念写真仕上げ：柔らかなビネット＋さりげないフィルム粒
      const vg = sctx.createRadialGradient(snap.width / 2, snap.height / 2, snap.width * 0.3, snap.width / 2, snap.height / 2, snap.width * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(20,12,8,0.28)');
      sctx.fillStyle = vg;
      sctx.fillRect(0, 0, snap.width, snap.height);
      sctx.fillStyle = 'rgba(255,248,230,0.06)';
      for (let i = 0; i < 180; i++) {
        sctx.fillRect(Math.random() * snap.width, Math.random() * snap.height, 2, 2);
      }
      // 左下に可愛い木目ウォーターマーク帯
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const pad = Math.round(10 * dpr);
      const barH = Math.round(28 * dpr);
      const barW = Math.min(snap.width - pad * 2, Math.round(260 * dpr));
      const bx = pad, by = snap.height - barH - pad;
      sctx.fillStyle = 'rgba(58, 28, 12, 0.85)';
      sctx.fillRect(bx, by, barW, barH);
      sctx.strokeStyle = '#f5d28b';
      sctx.lineWidth = Math.max(2, Math.round(2 * dpr));
      sctx.strokeRect(bx, by, barW, barH);
      sctx.fillStyle = '#fff8dc';
      sctx.font = `bold ${Math.round(12 * dpr)}px sans-serif`;
      sctx.textAlign = 'left';
      sctx.textBaseline = 'middle';
      const label = `🌿 ${state.profile.farmName} ・ ${state.year}年目 ${D.SEASONS[state.seasonIndex]} ${state.day}日`;
      sctx.fillText(label, bx + Math.round(10 * dpr), by + barH / 2);

      const fileName = `soyokaze-farm-y${state.year}d${state.day}.png`;
      if (snap.toBlob) {
        snap.toBlob(blob => {
          if (!blob) return;
          const file = typeof File !== 'undefined' ? new File([blob], fileName, { type: 'image/png' }) : null;
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: 'そよかぜ島', text: `${state.profile.farmName}の思い出！` }).catch(() => {});
          } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
          }
          showToast('📸 牧場の記念写真を保存したよ！');
        }, 'image/png');
      }
    } catch (e) {
      showToast('写真の保存に失敗しました');
    }
  }

  // --- 設定・3スロットセーブ管理・引き継ぎモーダル ---
  function openSettingsModal(tab = 'general') {
    modalOpen = true;
    currentSettingsTab = tab;
    document.querySelectorAll('[data-settings-tab]').forEach(b => b.classList.toggle('active', b.dataset.settingsTab === tab));
    renderSettingsContent();
    document.getElementById('settingsModal').classList.remove('hidden');
  }

  function renderSettingsContent() {
    const body = document.getElementById('settingsBody');
    if (!body) return;
    body.innerHTML = '';

    if (currentSettingsTab === 'general') {
      const bgmPct = Math.round(appSettings.bgmVolume * 100);
      const sfxPct = Math.round(appSettings.sfxVolume * 100);
      const ambPct = Math.round((typeof appSettings.ambientVolume === 'number' ? appSettings.ambientVolume : 0.65) * 100);
      body.innerHTML = `
        <div class="setting-card">
          <div class="setting-row">
            <span>🎵 BGM音量 (<span id="bgmValText">${bgmPct}%</span>)</span>
            <input id="bgmVolSlider" class="setting-slider" type="range" min="0" max="100" step="5" value="${bgmPct}" />
          </div>
          <div class="setting-row">
            <span>🔊 効果音音量 (<span id="sfxValText">${sfxPct}%</span>)</span>
            <input id="sfxVolSlider" class="setting-slider" type="range" min="0" max="100" step="5" value="${sfxPct}" />
          </div>
          <div class="setting-row">
            <span>🌿 環境音音量 (<span id="ambValText">${ambPct}%</span>)</span>
            <input id="ambVolSlider" class="setting-slider" type="range" min="0" max="100" step="5" value="${ambPct}" />
          </div>
        </div>
        <div class="setting-card">
          <div class="setting-row">
            <span>🕹️ 操作パッド位置</span>
            <button id="toggleLeftyBtn" class="toggle-btn ${appSettings.leftyMode ? 'on' : ''}" type="button">${appSettings.leftyMode ? '左手モード' : '右手モード'}</button>
          </div>
          <div class="setting-row">
            <span>👆 地面タップで移動</span>
            <button id="toggleTapWalkBtn" class="toggle-btn ${appSettings.tapToWalk ? 'on' : ''}" type="button">${appSettings.tapToWalk ? 'ON' : 'OFF'}</button>
          </div>
        </div>
        <div class="setting-card">
          <div class="cc-label">✨ 快適・カスタム設定</div>
          <div class="setting-row">
            <span>⚡ ツール自動切替</span>
            <button id="toggleAutoToolBtn" class="toggle-btn ${appSettings.autoTool ? 'on' : ''}" type="button">${appSettings.autoTool ? 'ON' : 'OFF'}</button>
          </div>
          <div class="setting-row">
            <span>💨 高速アニメーション</span>
            <button id="toggleFastAnimBtn" class="toggle-btn ${appSettings.fastAnim ? 'on' : ''}" type="button">${appSettings.fastAnim ? 'ON' : 'OFF'}</button>
          </div>
          <div class="setting-row">
            <span>📊 情報バー表示</span>
            <button id="toggleInfoSuiteBtn" class="toggle-btn ${appSettings.showInfoSuite ? 'on' : ''}" type="button">${appSettings.showInfoSuite ? 'ON' : 'OFF'}</button>
          </div>
          <div class="setting-row-stack">
            <span>🔍 ズーム倍率</span>
            <div class="theme-pill-row">
              <button class="toggle-btn zoomPill ${appSettings.zoom === 'wide' ? 'on' : ''}" data-zoom="wide" type="button">広角</button>
              <button class="toggle-btn zoomPill ${appSettings.zoom === 'normal' ? 'on' : ''}" data-zoom="normal" type="button">標準</button>
              <button class="toggle-btn zoomPill ${appSettings.zoom === 'close' ? 'on' : ''}" data-zoom="close" type="button">拡大</button>
            </div>
          </div>
          <div class="setting-row-stack">
            <span>🎨 画面カラー</span>
            <div class="theme-pill-row">
              <button class="toggle-btn themePill ${appSettings.colorTheme === 'standard' ? 'on' : ''}" data-theme="standard" type="button">標準</button>
              <button class="toggle-btn themePill ${appSettings.colorTheme === 'earthy' ? 'on' : ''}" data-theme="earthy" type="button">アース</button>
              <button class="toggle-btn themePill ${appSettings.colorTheme === 'pastel' ? 'on' : ''}" data-theme="pastel" type="button">パステル</button>
            </div>
          </div>
        </div>
        <div class="settings-btn-grid">
          <button id="openEditLookBtn" class="mini-btn" type="button" style="padding:10px 6px;">🎨 見た目変更</button>
          <button id="openHomeDecorFromSettingsBtn" class="mini-btn" type="button" style="padding:10px 6px;">🏡 自宅模様替え</button>
          <button id="snapFarmBtn" class="mini-btn sell-btn" type="button" style="padding:10px 6px;">📸 記念撮影</button>
          <button id="openHelpFromSettingsBtn" class="mini-btn" type="button" style="padding:10px 6px;">📖 あそびかた</button>
          <button id="returnTitleBtn" class="mini-btn" type="button" style="padding:10px 6px;grid-column:1/-1;">🏠 タイトルへ</button>
        </div>
      `;
      body.querySelector('#bgmVolSlider').addEventListener('input', e => {
        appSettings.bgmVolume = Number(e.target.value) / 100;
        body.querySelector('#bgmValText').textContent = `${e.target.value}%`;
        applyAppSettings();
        saveAppSettings();
      });
      body.querySelector('#sfxVolSlider').addEventListener('input', e => {
        appSettings.sfxVolume = Number(e.target.value) / 100;
        body.querySelector('#sfxValText').textContent = `${e.target.value}%`;
        applyAppSettings();
        saveAppSettings();
        SoundFX.click();
      });
      body.querySelector('#ambVolSlider').addEventListener('input', e => {
        appSettings.ambientVolume = Number(e.target.value) / 100;
        body.querySelector('#ambValText').textContent = `${e.target.value}%`;
        applyAppSettings();
        saveAppSettings();
      });
      body.querySelector('#toggleLeftyBtn').addEventListener('click', () => {
        appSettings.leftyMode = !appSettings.leftyMode;
        applyAppSettings();
        saveAppSettings();
        SoundFX.click();
        renderSettingsContent();
      });
      body.querySelector('#toggleTapWalkBtn').addEventListener('click', () => {
        appSettings.tapToWalk = !appSettings.tapToWalk;
        saveAppSettings();
        SoundFX.click();
        renderSettingsContent();
      });
      body.querySelector('#toggleAutoToolBtn').addEventListener('click', () => {
        appSettings.autoTool = !appSettings.autoTool;
        saveAppSettings();
        SoundFX.click();
        updateContextUI();
        renderSettingsContent();
      });
      body.querySelector('#toggleFastAnimBtn').addEventListener('click', () => {
        appSettings.fastAnim = !appSettings.fastAnim;
        saveAppSettings();
        SoundFX.click();
        renderSettingsContent();
      });
      body.querySelector('#toggleInfoSuiteBtn').addEventListener('click', () => {
        appSettings.showInfoSuite = !appSettings.showInfoSuite;
        saveAppSettings();
        SoundFX.click();
        updateInfoSuiteBar();
        renderSettingsContent();
      });
      body.querySelectorAll('.zoomPill').forEach(btn => {
        btn.addEventListener('click', () => {
          appSettings.zoom = btn.dataset.zoom;
          saveAppSettings();
          handleResize();
          SoundFX.click();
          renderSettingsContent();
        });
      });
      body.querySelectorAll('.themePill').forEach(btn => {
        btn.addEventListener('click', () => {
          appSettings.colorTheme = btn.dataset.theme;
          applyAppSettings();
          saveAppSettings();
          SoundFX.click();
          renderSettingsContent();
        });
      });
      body.querySelector('#openEditLookBtn').addEventListener('click', () => {
        SoundFX.click();
        closeAllModals();
        openCharCreateModal('edit', activeSlot);
      });
      body.querySelector('#openHomeDecorFromSettingsBtn').addEventListener('click', () => {
        SoundFX.click();
        closeAllModals();
        openHomeDecorModal('roof');
      });
      body.querySelector('#snapFarmBtn').addEventListener('click', () => {
        SoundFX.click();
        closeAllModals();
        setTimeout(() => takeFarmSnapshot(), 80);
      });
      body.querySelector('#openHelpFromSettingsBtn').addEventListener('click', () => {
        SoundFX.click();
        closeAllModals();
        modalOpen = true;
        document.getElementById('helpModal').classList.remove('hidden');
      });
      body.querySelector('#returnTitleBtn').addEventListener('click', () => {
        SoundFX.click();
        saveState();
        openTitleScreen();
      });
      return;
    }

    if (currentSettingsTab === 'save') {
      // 3セーブスロット一覧
      for (let i = 0; i < SLOT_KEYS.length; i++) {
        const s = readSlotSummary(i);
        const isCurrent = i === activeSlot;
        const card = document.createElement('div');
        card.className = 'slot-card' + (isCurrent ? ' active-slot' : '');
        card.innerHTML = `
          <div class="slot-meta">
            <strong>スロット ${i + 1}${isCurrent ? '（選択中）' : ''}</strong>
            ${s ? `🏡 ${s.farmName}（${s.name}）<br>${s.year}年目 ${s.season} ${s.day}日 ・ 🪙 ${s.gold.toLocaleString()}G` : '（あきスロット）'}
          </div>
          <div style="display:flex;gap:5px;">
            ${s ? `<button class="mini-btn loadSlotBtn" type="button">${isCurrent && !onTitleScreen ? '保存' : 'あそぶ'}</button>` : ''}
            <button class="mini-btn sell-btn newSlotBtn" type="button">新規</button>
          </div>
        `;
        const loadBtn = card.querySelector('.loadSlotBtn');
        if (loadBtn) {
          loadBtn.addEventListener('click', () => {
            SoundFX.click();
            if (isCurrent && !onTitleScreen) {
              saveState();
              showToast(`💾 スロット${i + 1}にセーブしたよ！`);
              renderSettingsContent();
            } else {
              loadState(i);
              closeAllModals();
              enterGameFromTitle();
              showToast(`📂 スロット${i + 1}を読み込んだよ！`);
            }
          });
        }
        card.querySelector('.newSlotBtn').addEventListener('click', () => {
          SoundFX.click();
          if (s && !confirm(`スロット${i + 1}（${s.farmName}）を上書きして新しく始めますか？`)) return;
          closeAllModals();
          openCharCreateModal('new', i);
        });
        body.appendChild(card);
      }

      // セーブデータ引き継ぎ（エクスポート／インポート）
      const backupCard = document.createElement('div');
      backupCard.className = 'setting-card';
      backupCard.innerHTML = `
        <div class="cc-label">📤 機種変更・バックアップ用 引き継ぎコード</div>
        <div style="font-size:11px;color:#6b4e35;line-height:1.4;">現在のスロット（スロット${activeSlot + 1}）のデータを文字コードで書き出したり、別の端末から復元できます。</div>
        <button id="exportCodeBtn" class="mini-btn" type="button" style="padding:9px;">📋 引き継ぎコードをコピー＆表示</button>
        <textarea id="backupCodeBox" class="backup-textarea" placeholder="ここに引き継ぎコード（SOYOKAZE2:...）が表示されます／復元時は貼り付けてください"></textarea>
        <button id="importCodeBtn" class="mini-btn sell-btn" type="button" style="padding:9px;">📥 貼り付けたコードから復元</button>
      `;
      backupCard.querySelector('#exportCodeBtn').addEventListener('click', () => {
        saveState();
        const code = encodeSaveCode(state);
        const box = backupCard.querySelector('#backupCodeBox');
        box.value = code;
        box.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(() => showToast('📋 引き継ぎコードをコピーしたよ！')).catch(() => showToast('📋 下の欄からコードをコピーしてね！'));
        } else {
          showToast('📋 下の欄からコードをコピーしてね！');
        }
        SoundFX.coin();
      });
      backupCard.querySelector('#importCodeBtn').addEventListener('click', () => {
        const rawCode = backupCard.querySelector('#backupCodeBox').value;
        if (!rawCode.trim()) {
          SoundFX.error();
          showToast('復元する引き継ぎコードを貼り付けてね');
          return;
        }
        try {
          const restored = decodeSaveCode(rawCode);
          if (!confirm(`「${restored.profile.farmName}（${restored.year}年目 ${D.SEASONS[restored.seasonIndex]} ${restored.day}日）」をスロット${activeSlot + 1}へ復元しますか？`)) return;
          state = restored;
          rebuildMap(state.projects);
          if (state.herbs.length === 0) spawnDailyHerbs();
          if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
          saveState();
          SoundFX.fanfare();
          closeAllModals();
          enterGameFromTitle();
          showToast('📥 引き継ぎデータから復元したよ！');
        } catch (err) {
          SoundFX.error();
          showToast('引き継ぎコードの形式が正しくありません');
        }
      });
      body.appendChild(backupCard);

      const danger = document.createElement('div');
      danger.className = 'danger-zone';
      danger.innerHTML = `<button id="settingsResetBtn" class="danger-btn" type="button">🗑️ スロット${activeSlot + 1}を初期化</button>`;
      danger.querySelector('#settingsResetBtn').addEventListener('click', () => {
        if (!confirm(`スロット${activeSlot + 1}のセーブデータを消去して最初から遊びますか？`)) return;
        localStorage.removeItem(SLOT_KEYS[activeSlot]);
        if (activeSlot === 0) localStorage.removeItem(OLD_SAVE_KEY);
        state = createInitialState();
        rebuildMap(state.projects);
        spawnDailyHerbs();
        if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
        updateHUD();
        closeAllModals();
        openTitleScreen();
        showToast('データを初期化しました');
      });
      body.appendChild(danger);
      return;
    }

    // ℹ️ 情報タブ（バージョン・プライバシー・操作説明）
    body.innerHTML = `
      <div class="setting-card">
        <div class="setting-row"><span>🌿 ゲーム名</span><strong>そよかぜ島</strong></div>
        <div class="setting-row"><span>🏷️ バージョン</span><strong>${APP_VERSION}</strong></div>
        <div class="setting-row"><span>🏡 現在の牧場</span><strong>${state.profile.farmName}（${state.profile.name}）</strong></div>
      </div>
      <div class="setting-card" style="font-size:12px;line-height:1.55;color:#4a2b14;">
        <strong>🔒 プライバシー＆オフライン動作</strong>
        <p>・セーブデータや設定はお使いの端末内（localStorage）のみに保存され、外部サーバーへの送信・収集は一切行いません。</p>
        <p>・ホーム画面に追加（PWA）することで、オフライン環境でもアプリのように快適に遊べます。</p>
      </div>
      <div class="setting-card" style="font-size:12px;line-height:1.55;color:#4a2b14;">
        <strong>⌨️ PCキーボード操作</strong>
        <p>・移動：WASD / 矢印キー<br>・アクション：Space / Enter / Z<br>・道具切替：1〜4キー / 閉じる：Esc</p>
      </div>
    `;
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
    if (elAchDot) elAchDot.classList.toggle('hidden', !(hasUnclaimedAchievement() || hasUnchosenProfession()));
    const elCraftDot = document.getElementById('craftDot');
    if (elCraftDot) {
      const hasSp = ((state.sprinklerBag && state.sprinklerBag.sprinkler) || 0) + ((state.sprinklerBag && state.sprinklerBag.quality_sprinkler) || 0) > 0;
      elCraftDot.classList.toggle('hidden', !(hasReadyMachineJob() || hasSp));
    }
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
    updateTutorialGuide();
    updateInfoSuiteBar();
  }

  // --- UI Info Suite 2 風 ステータス情報バー ---
  function updateInfoSuiteBar() {
    const bar = document.getElementById('infoSuiteBar');
    if (!bar) return;
    if (onTitleScreen || !appSettings.showInfoSuite) {
      bar.classList.add('hidden');
      return;
    }
    const chips = [];
    const luck = D.FORTUNES[state.dailyLuck] || D.FORTUNES[2];
    const luckShort = ['運:凶', '運:小凶', '運:普通', '運:吉', '運:大吉'][state.dailyLuck] || '運:普通';
    chips.push(`<span class="info-chip">${luck.emoji} ${luckShort}</span>`);

    // 今日の誕生日住人
    const bdayV = getTodayBirthdayVillager();
    if (bdayV) {
      chips.push(`<span class="info-chip highlight">🎂 ${bdayV.name}</span>`);
    }

    // 流星群の夜・旅の珍品商・住人同行
    if (isMeteorNight()) {
      chips.push(`<span class="info-chip highlight">🌠 流星群</span>`);
    }
    if (isCollectorDay()) {
      chips.push(`<span class="info-chip highlight">🧳 珍品商</span>`);
    }
    if (state.companionId && D.VILLAGERS[state.companionId]) {
      chips.push(`<span class="info-chip highlight">🤝 ${D.VILLAGERS[state.companionId].name}</span>`);
    }

    // 未読の手紙・未受取ギフト
    if (hasUnreadMail()) {
      chips.push(`<span class="info-chip highlight">✉️ 手紙</span>`);
    }

    // 収穫可能な作物数
    let ripeCount = 0;
    Object.values(state.plots || {}).forEach(p => {
      if (p && p.crop) {
        const def = D.CROPS[p.crop.id];
        if (def && p.crop.age >= def.days) ripeCount++;
      }
    });
    if (ripeCount > 0) {
      chips.push(`<span class="info-chip highlight">🌾 収穫 ${ripeCount}</span>`);
    }

    // 未なで動物・収穫物あり動物
    const animals = state.animals || [];
    const needPet = animals.filter(a => !a.petted).length;
    const hasProd = animals.filter(a => a.hasProduct).length;
    if (hasProd > 0) {
      chips.push(`<span class="info-chip highlight">🥚 牧場 ${hasProd}</span>`);
    } else if (needPet > 0) {
      chips.push(`<span class="info-chip">🐾 なで ${needPet}</span>`);
    }

    // 完成した加工マシン／自動チェスト完成品
    const mins = state.timeMinutes || 360;
    const readyJobs = (state.machineJobs || []).filter(j => mins >= j.readyAtMin).length
      + (state.autoChest && state.autoChest.unlocked ? getAutoChestTotalCount(state.autoChest.output) : 0);
    if (readyJobs > 0) {
      chips.push(`<span class="info-chip highlight">⚙️ 加工済 ${readyJobs}</span>`);
    }

    bar.innerHTML = chips.join('');
    bar.classList.remove('hidden');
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
    const craftBtn = document.getElementById('craftDockBtn');
    if (craftBtn) craftBtn.addEventListener('click', () => { SoundFX.click(); openCraftModal(hasReadyMachineJob() ? 'artisan' : 'craft'); });
    document.getElementById('cookDockBtn').addEventListener('click', () => { SoundFX.click(); openCookModal(); });
    document.getElementById('bookDockBtn').addEventListener('click', () => { SoundFX.click(); openBookModal(hasUnchosenProfession() ? 'skills' : 'achievements'); });
    document.getElementById('mapDockBtn').addEventListener('click', () => { SoundFX.click(); openMapModal(); });
    document.getElementById('bgmDockBtn').addEventListener('click', () => {
      const on = SoundFX.toggleBgm();
      appSettings.bgmVolume = on ? Math.max(0.5, appSettings.bgmVolume || 0.7) : 0;
      applyAppSettings();
      saveAppSettings();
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
    document.querySelectorAll('[data-mail-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentMailTab = btn.dataset.mailTab;
        document.querySelectorAll('[data-mail-tab]').forEach(b => b.classList.toggle('active', b === btn));
        renderMailContent();
      });
    });
    document.querySelectorAll('[data-craft-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentCraftTab = btn.dataset.craftTab;
        document.querySelectorAll('[data-craft-tab]').forEach(b => b.classList.toggle('active', b === btn));
        renderCraftContent();
      });
    });
    document.querySelectorAll('[data-shop-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentShopTab = btn.dataset.shopTab;
        document.querySelectorAll('[data-shop-tab]').forEach(b => b.classList.toggle('active', b === btn));
        renderShopContent();
      });
    });
    document.querySelectorAll('[data-settings-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentSettingsTab = btn.dataset.settingsTab;
        document.querySelectorAll('[data-settings-tab]').forEach(b => b.classList.toggle('active', b === btn));
        renderSettingsContent();
      });
    });
    document.querySelectorAll('[data-bin-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentBinTab = btn.dataset.binTab;
        document.querySelectorAll('[data-bin-tab]').forEach(b => b.classList.toggle('active', b === btn));
        renderShippingBinContent();
      });
    });
    document.querySelectorAll('[data-decor-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentDecorTab = btn.dataset.decorTab;
        document.querySelectorAll('[data-decor-tab]').forEach(b => b.classList.toggle('active', b === btn));
        renderHomeDecorContent();
      });
    });

    // Title Screen & Character Creator Controls
    document.getElementById('titleContinueBtn').addEventListener('click', () => {
      SoundFX.click();
      loadState(activeSlot);
      enterGameFromTitle();
    });
    document.getElementById('titleNewBtn').addEventListener('click', () => {
      SoundFX.click();
      // 空きスロットがあればそこを優先提案、なければ現在のスロット
      let target = activeSlot;
      if (readSlotSummary(activeSlot)) {
        const emptyIdx = SLOT_KEYS.findIndex((_, i) => !readSlotSummary(i));
        if (emptyIdx !== -1) target = emptyIdx;
      }
      openCharCreateModal('new', target);
    });
    document.getElementById('titleSlotsBtn').addEventListener('click', () => {
      SoundFX.click();
      openSettingsModal('save');
    });
    document.getElementById('titleHelpBtn').addEventListener('click', () => {
      SoundFX.click();
      modalOpen = true;
      document.getElementById('helpModal').classList.remove('hidden');
    });
    document.getElementById('ccConfirmBtn').addEventListener('click', () => {
      const nameVal = (document.getElementById('ccNameInput').value || '').trim().slice(0, 10) || 'そら';
      const farmVal = (document.getElementById('ccFarmInput').value || '').trim().slice(0, 12) || 'そよかぜ牧場';
      SoundFX.click();
      if (charCreateMode === 'new') {
        setActiveSlot(charCreateSlot);
        state = createInitialState();
        state.profile = { name: nameVal, farmName: farmVal, appearance: Object.assign({}, charDraft.appearance) };
        rebuildMap(state.projects);
        spawnDailyHerbs();
        if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
        saveState();
        closeAllModals();
        enterGameFromTitle();
        showToast(`🌿 ${farmVal}へようこそ、${nameVal}！`);
      } else {
        state.profile = { name: nameVal, farmName: farmVal, appearance: Object.assign({}, charDraft.appearance) };
        if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
        saveState();
        closeAllModals();
        updateHUD();
        showToast('✨ 主人公の見た目を更新したよ！');
      }
    });

    // Beginner Guide dismiss & PWA Update apply
    document.getElementById('dismissTutorialBtn').addEventListener('click', () => {
      SoundFX.click();
      if (state.tutorial) state.tutorial.dismissed = true;
      saveState();
      updateTutorialGuide();
    });
    document.getElementById('applyUpdateBtn').addEventListener('click', () => {
      if (pendingSwWorker) {
        pendingSwWorker.postMessage({ type: 'SKIP_WAITING' });
      } else {
        location.reload();
      }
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

    // Tap-to-walk / Tap-to-act + Lookup Anything 風 長押し詳細ポップアップ
    let lookupTimer = null;
    const cancelLookup = () => { if (lookupTimer) { clearTimeout(lookupTimer); lookupTimer = null; } };
    canvas.addEventListener('pointerup', cancelLookup);
    canvas.addEventListener('pointercancel', cancelLookup);
    canvas.addEventListener('pointerdown', e => {
      if (modalOpen || isSleeping || isTransitioning || onTitleScreen) return;
      if (fishing) { handleFishingTap(); return; }
      const rect = canvas.getBoundingClientRect();
      const wx = (e.clientX - rect.left) / scale + camX;
      const wy = (e.clientY - rect.top) / scale + camY;
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      const bounds = getMapBounds();
      if (tx < 0 || ty < 0 || tx >= bounds.w || ty >= bounds.h) return;

      cancelLookup();
      lookupTimer = setTimeout(() => {
        lookupTimer = null;
        tapTarget = null;
        if (isIndoors()) return;
        const v = findVillagerAt(tx, ty);
        if (v) {
          const h = Math.floor((state.hearts && state.hearts[v.id]) || 0);
          const b = v.birthday ? `${D.SEASONS[v.birthday.season]}${v.birthday.day}日` : '';
          showToast(`🔍 ${v.name}(${v.role}) ♥${h}/5 ・ 🎂${b}`);
          return;
        }
        const plot = state.plots[`${tx},${ty}`];
        if (plot && plot.crop) {
          const def = D.CROPS[plot.crop.id];
          const rem = Math.max(0, def.days - plot.crop.age);
          const est = D.getItemValue(def.id, plot.fertilized ? 2 : 1, true, state.wonderfuls.yellow, state.professions);
          showToast(`🔍 ${def.name}：${rem === 0 ? '収穫OK！' : `あと${rem}日`}・${plot.watered ? '💧潤い' : '乾き'}・予想出荷${est}G`);
          return;
        }
        const cInfo = getTargetContext(tx, ty);
        if (cInfo && cInfo.hint) showToast(`🔍 ${cInfo.hint}`);
      }, 450);

      if (!appSettings.tapToWalk) return;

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
        const stopAdj = isIndoors()
          ? (isSolid(tx, ty) || (HOUSE_MAP[ty] && HOUSE_MAP[ty][tx] === 'exit'))
          : (isSolid(tx, ty) || isFarmable(tx, ty) || !!findHerbAt(tx, ty) || !!findAnimalNear(tx, ty));
        tapTarget = { x: tx * TILE + 8, y: ty * TILE + 8, tx, ty, stopDist: stopAdj ? TILE * 1.15 : 4, interact: stopAdj };
      }
    });

    window.addEventListener('keydown', e => {
      if (modalOpen) { if (e.key === 'Escape') closeAllModals(); return; }
      if (onTitleScreen) return;
      keys[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'z') { e.preventDefault(); performAction(); }
      else if (e.key === '1') { state.tool = 'hoe'; updateHUD(); }
      else if (e.key === '2') { state.tool = 'water'; updateHUD(); }
      else if (e.key === '3') { state.tool = 'seed'; updateHUD(); }
      else if (e.key === '4') { state.tool = 'fertilizer'; updateHUD(); }
    });
    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

    document.getElementById('muteBtn').addEventListener('click', () => {
      appSettings.muted = SoundFX.toggleMute();
      applyAppSettings();
      saveAppSettings();
    });
    document.getElementById('settingsBtn').addEventListener('click', () => {
      SoundFX.click();
      openSettingsModal('general');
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
      if (confirm(`スロット${activeSlot + 1}のセーブデータを消して最初から遊びますか？`)) {
        localStorage.removeItem(SLOT_KEYS[activeSlot]);
        if (activeSlot === 0) localStorage.removeItem(OLD_SAVE_KEY);
        state = createInitialState();
        rebuildMap(state.projects);
        spawnDailyHerbs();
        if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
        updateHUD();
        closeAllModals();
        openTitleScreen();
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
    if (binOpenTimer > 0) binOpenTimer = Math.max(0, binOpenTimer - dt);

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
    if (!modalOpen && !isSleeping && !onTitleScreen) {
      clockAccum += dt;
      if (clockAccum >= 4.5) {
        clockAccum = 0;
        state.timeMinutes = (state.timeMinutes || 360) + 10;
        if (elClock) elClock.textContent = formatClock(state.timeMinutes);
        if (runAutoChestTick() > 0) updateHUD();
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

    // Scene-aware BGM & procedural ambient soundscapes (rain, wind, water waves, hearth, birds, crickets)
    const mineEl = document.getElementById('mineModal');
    const mineOpen = !!(mineEl && !mineEl.classList.contains('hidden'));
    const indoors = isIndoors();
    if (SoundFX.setScene) {
      const targetScene = onTitleScreen ? 'farm'
        : mineOpen ? 'mine'
        : indoors ? 'house'
        : state.day === 15 ? 'festival'
        : 'farm';
      SoundFX.setScene(targetScene);
    }
    if (SoundFX.updateAmbient) {
      let waterProx = 0;
      if (!indoors && !mineOpen && !onTitleScreen) {
        const ptx = Math.floor(state.player.x / TILE);
        const pty = Math.floor(state.player.y / TILE);
        let minDist = 99;
        for (let wy = Math.max(0, pty - 4); wy <= Math.min(MAP_H - 1, pty + 4); wy++) {
          for (let wx = Math.max(0, ptx - 4); wx <= Math.min(MAP_W - 1, ptx + 4); wx++) {
            const tile = staticMap[wy] && staticMap[wy][wx];
            if (tile === 'water' || tile === 'pier') {
              const d = Math.hypot(wx - ptx, wy - pty);
              if (d < minDist) minDist = d;
            }
          }
        }
        if (minDist <= 4) waterProx = Math.max(0, Math.min(1, (4.2 - minDist) / 3.5));
      }
      SoundFX.updateAmbient({
        active: !onTitleScreen && !isSleeping,
        indoors,
        mineOpen,
        season: state.seasonIndex,
        weather: state.weather,
        timeMinutes: state.timeMinutes || 360,
        waterProximity: waterProx
      });
    }

    if (modalOpen || isSleeping || isTransitioning || fishing || onTitleScreen) return;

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
      if (walkTimer >= 0.16) {
        walkTimer = 0;
        walkFrame = 1 - walkFrame;
        // 歩行時の足音SE＆足元土埃パーティクル
        if (moved) {
          if (SoundFX.step) {
            let surface = 'grass';
            if (isIndoors()) {
              surface = 'wood';
            } else {
              const stx = Math.floor(state.player.x / TILE);
              const sty = Math.floor(state.player.y / TILE);
              const plot = state.plots && state.plots[`${stx},${sty}`];
              const stTile = staticMap[sty] && staticMap[sty][stx];
              if (stTile === 'bridge' || stTile === 'pier' || stTile === 'path') surface = 'stone';
              else if (plot && plot.tilled) surface = 'soil';
              else if (state.seasonIndex === 3) surface = 'snow';
            }
            SoundFX.step(surface);
          }
          if (!isIndoors()) {
            particles.push({
              x: state.player.x + (Math.random() - 0.5) * 4,
              y: state.player.y + 4,
              vx: -vx * 8 + (Math.random() - 0.5) * 8,
              vy: -12 - Math.random() * 8,
              size: 1.5,
              color: state.seasonIndex === 3 ? '#e2f1fa' : '#d9c29c',
              life: 0.28,
              maxLife: 0.28
            });
          }
        }
      }
      updateContextUI();

      // 屋内の玄関マットで下方向に歩くと自然に外へ出る
      if (isIndoors() && vy > 0.25 && state.player.x >= 4.9 * TILE && state.player.x <= 7.1 * TILE && state.player.y >= 7.9 * TILE) {
        exitHouse();
      }
    } else {
      walkFrame = 0;
    }

    // 小鳥・蝶（ランダム出現し、プレイヤー接近で飛び立つ）
    if (!isIndoors() && (state.timeMinutes || 360) < 1100 && state.weather !== 'storm' && state.weather !== 'rainy') {
      if (!window._soyokazeCritters) window._soyokazeCritters = [];
      const critters = window._soyokazeCritters;
      if (critters.length < 4 && Math.random() < dt * 0.45) {
        critters.push({
          kind: state.seasonIndex === 3 ? 'bird' : (Math.random() < 0.55 ? 'butterfly' : 'bird'),
          x: (2 + Math.random() * (MAP_W - 5)) * TILE,
          y: (4 + Math.random() * (MAP_H - 6)) * TILE,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 10,
          fleeing: false,
          color: ['#fde047', '#f9a8d4', '#93c5fd', '#fed7aa'][Math.floor(Math.random() * 4)],
          life: 14 + Math.random() * 10
        });
      }
      for (let i = critters.length - 1; i >= 0; i--) {
        const cr = critters[i];
        const d = Math.hypot(cr.x - state.player.x, cr.y - state.player.y);
        if (!cr.fleeing && d < 36) {
          cr.fleeing = true;
          const ang = Math.atan2(cr.y - state.player.y, cr.x - state.player.x);
          cr.vx = Math.cos(ang) * 48;
          cr.vy = Math.sin(ang) * 32 - 22;
        }
        cr.x += cr.vx * dt;
        cr.y += (cr.vy + Math.sin(animTime * 8 + i) * 6) * dt;
        cr.life -= dt;
        if (cr.life <= 0 || cr.x < -10 || cr.x > MAP_W * TILE + 10 || cr.y < -10 || cr.y > MAP_H * TILE + 10) {
          critters.splice(i, 1);
        }
      }
    }

    const bounds = getMapBounds();
    const worldW = bounds.w * TILE, worldH = bounds.h * TILE;
    const visW = viewW / scale, visH = viewH / scale;
    camX = visW >= worldW ? -(visW - worldW) / 2 : Math.max(0, Math.min(worldW - visW, state.player.x - visW / 2));
    camY = visH >= worldH ? -(visH - worldH) / 2 : Math.max(0, Math.min(worldH - visH, state.player.y - visH / 2));
  }

  // --- Render ---
  function isWaterLike(t) {
    return t === 'water' || t === 'bridge' || t === 'broken_bridge' || t === 'pier';
  }

  const SPR = (Sprites && Sprites.PIXEL_RATIO) || 1;
  function drawSpr(spr, wx, wy) {
    if (!spr) return;
    ctx.drawImage(spr, wx, wy, spr.width / SPR, spr.height / SPR);
  }

  // --- わが家（室内）のあたたかいドット絵レンダリング ---
  function renderHouse() {
    const hi = Sprites.houseInterior;
    const mins = state.timeMinutes || 360;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#1b110c';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-Math.floor(camX), -Math.floor(camY));

    // 外枠の丸太フレーム
    ctx.fillStyle = '#3b2111';
    ctx.fillRect(-3, -3, HOUSE_W * TILE + 6, HOUSE_H * TILE + 6);

    // 1. 壁と床タイル
    for (let y = 0; y < HOUSE_H; y++) {
      for (let x = 0; x < HOUSE_W; x++) {
        const px = x * TILE, py = y * TILE;
        const t = HOUSE_MAP[y][x];
        if (y === 0) {
          drawSpr(hi.wallTop, px, py);
        } else if (y === 1) {
          drawSpr(hi.wallBot, px, py);
        } else if (t === 'wall') {
          ctx.fillStyle = '#4a2813';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#6e4022';
          ctx.fillRect(px + 2, py, TILE - 4, TILE);
          ctx.fillStyle = '#8f5732';
          ctx.fillRect(px + 4, py, 2, TILE);
        } else {
          drawSpr(hi.floor, px, py);
        }
      }
    }

    // 2. 部屋中央の大きなフリンジ付き織りラグ（x=4..7, y=3..6）
    drawSpr(hi.rug, 4 * TILE, 3 * TILE);

    // 3. 玄関マット（x=5..6, y=8）
    drawSpr(hi.exitMat, 5 * TILE, 8 * TILE);

    // 4. 窓（外の天気・時間帯・雨をリアルタイムに反映！）
    const winX = 3 * TILE, winY = 4;
    let skyCol = '#7fd0f7';
    if (mins >= 1140) skyCol = '#1b2654';
    else if (mins >= 960) skyCol = '#eb9354';
    else if (state.weather === 'rainy' || state.weather === 'storm') skyCol = '#6f8ea8';
    else if (state.weather === 'cloudy') skyCol = '#a5bfd1';
    ctx.fillStyle = skyCol;
    ctx.fillRect(winX + 5, winY + 5, 22, 14);
    if (mins >= 1140) {
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(winX + 9, winY + 7, 1.5, 1.5);
      ctx.fillRect(winX + 21, winY + 9, 1.5, 1.5);
      ctx.fillRect(winX + 16, winY + 13, 1, 1);
    } else if (state.weather === 'rainy' || state.weather === 'storm') {
      ctx.fillStyle = 'rgba(210, 238, 255, 0.8)';
      const rOff = Math.floor(animTime * 28) % 6;
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(winX + 7 + i * 5, winY + 6 + ((rOff + i * 2) % 10), 1, 3);
      }
    } else {
      ctx.fillStyle = 'rgba(255, 252, 240, 0.85)';
      ctx.fillRect(winX + 8, winY + 8, 6, 2);
      ctx.fillRect(winX + 18, winY + 11, 5, 2);
    }
    drawSpr(hi.window, winX, winY);

    // 5. 壁の風景画
    drawSpr(hi.painting, 7 * TILE, 5);

    // 6. Yソート描画（家具・配偶者・主人公）
    const fireFrame = Math.abs(Math.floor(animTime * 4.5)) % 2;
    const drawables = [
      { sortY: 2.9 * TILE, draw: () => drawSpr(hi.tv, 2 * TILE, 1.62 * TILE) },
      { sortY: 2.95 * TILE, draw: () => drawSpr(hi.fireplace[fireFrame], 5 * TILE, 1.25 * TILE) },
      { sortY: 2.95 * TILE, draw: () => drawSpr(hi.kitchen, 8 * TILE, 1.5 * TILE) },
      { sortY: 4.9 * TILE, draw: () => drawSpr(hi.diary, 1 * TILE, 3.62 * TILE) },
      { sortY: 4.95 * TILE, draw: () => drawSpr(hi.table, 4 * TILE, 3.75 * TILE) },
      { sortY: 6.9 * TILE, draw: () => drawSpr(hi.bed, 9 * TILE, 5 * TILE) },
      { sortY: 7.9 * TILE, draw: () => drawSpr(hi.plant, 1 * TILE, 6.62 * TILE) },
      { sortY: 7.9 * TILE, draw: () => drawSpr(hi.plant, 10 * TILE, 6.62 * TILE) }
    ];

    if (state.spouse && Sprites.villagers[state.spouse]) {
      drawables.push({
        sortY: 3.8 * TILE,
        draw: () => {
          const spr = Sprites.villagers[state.spouse];
          const lh = spr.height / SPR;
          drawSpr(spr, 7 * TILE, 3 * TILE - (lh - TILE));
        }
      });
    }

    drawables.push({
      sortY: state.player.y + 4,
      draw: () => {
        const spr = Sprites.player[state.player.dir][walkFrame];
        const lw = spr.width / SPR, lh = spr.height / SPR;
        drawSpr(spr, Math.round(state.player.x - lw / 2), Math.round(state.player.y - (lh - 6)));
      }
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    drawables.forEach(d => d.draw());

    // 7. 暖炉＆卓上ランプのぽかぽか光（夕方・夜はさらに温かく！）
    const glowAlpha = mins >= 1020 ? 0.34 : 0.16;
    const drawIndoorGlow = (gx, gy, r, a) => {
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
      grad.addColorStop(0, `rgba(255, 200, 105, ${a})`);
      grad.addColorStop(0.55, `rgba(255, 145, 55, ${a * 0.45})`);
      grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    drawIndoorGlow(6 * TILE, 2.7 * TILE, 42 + Math.sin(animTime * 6) * 2, glowAlpha);
    drawIndoorGlow(1.7 * TILE, 4.1 * TILE, 22, glowAlpha * 0.7);

    // パーティクル＆フロートテキスト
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

    // 夜は室内も落ち着いた温かい夜トーンに
    if (mins >= 1140) {
      ctx.fillStyle = 'rgba(28, 18, 42, 0.18)';
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  function render() {
    if (isIndoors()) {
      renderHouse();
      return;
    }
    ctx.imageSmoothingEnabled = false;
    const pal = (Sprites.palettes && Sprites.palettes[state.seasonIndex]) || {
      base: '#7bb544', dark: '#4f822b', shore: '#d4a66a', shoreDark: '#8f6336', waterFoam: '#e4f7ff'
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

    // Clear Glasses: 画面内の可視タイル範囲のみを描画（軽量化）
    const startX = Math.max(0, Math.floor(camX / TILE) - 1);
    const endX = Math.min(MAP_W - 1, Math.ceil((camX + viewW / scale) / TILE) + 1);
    const startY = Math.max(0, Math.floor(camY / TILE) - 1);
    const endY = Math.min(MAP_H - 1, Math.ceil((camY + viewH / scale) / TILE) + 1);

    // 1. Ground & Static Floor with natural Stardew shorelines & soft path edges
    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const px = x * TILE, py = y * TILE;
        const t = staticMap[y][x];
        if (t === 'path') {
          drawSpr(Sprites.path, px, py);
          ctx.fillStyle = pal.dark;
          if (y > 0 && staticMap[y - 1][x] === 'grass') {
            ctx.fillRect(px + 2, py, 2.5, 0.5); ctx.fillRect(px + 10, py, 3, 0.5);
          }
          if (y < MAP_H - 1 && staticMap[y + 1][x] === 'grass') {
            ctx.fillRect(px + 4, py + TILE - 0.5, 3, 0.5); ctx.fillRect(px + 12, py + TILE - 0.5, 2.5, 0.5);
          }
        } else if (t === 'plaza') {
          drawSpr(Sprites.plaza, px, py);
        } else if (t === 'water') {
          drawSpr(waterFrames[waterFrame], px, py);
          const nLand = y > 0 && !isWaterLike(staticMap[y - 1][x]);
          const sLand = y < MAP_H - 1 && !isWaterLike(staticMap[y + 1][x]);
          const wLand = x > 0 && !isWaterLike(staticMap[y][x - 1]);
          const eLand = x < MAP_W - 1 && !isWaterLike(staticMap[y][x + 1]);
          const foamShift = Math.floor(animTime * 2 + x + y) % 2;
          if (nLand) {
            ctx.fillStyle = pal.shore; ctx.fillRect(px, py, TILE, 1.5);
            ctx.fillStyle = pal.shoreDark; ctx.fillRect(px, py + 1.5, TILE, 1.5);
            ctx.fillStyle = pal.waterFoam; ctx.fillRect(px + 1 + foamShift, py + 3.5, 5, 0.7); ctx.fillRect(px + 9 + foamShift, py + 3.5, 4, 0.7);
          }
          if (sLand) {
            ctx.fillStyle = pal.shore; ctx.fillRect(px, py + TILE - 1.5, TILE, 1.5);
            ctx.fillStyle = pal.shoreDark; ctx.fillRect(px, py + TILE - 2.5, TILE, 1);
          }
          if (wLand) {
            ctx.fillStyle = pal.shore; ctx.fillRect(px, py, 1.5, TILE);
            ctx.fillStyle = pal.shoreDark; ctx.fillRect(px + 1.5, py, 1, TILE);
            ctx.fillStyle = pal.waterFoam; ctx.fillRect(px + 3, py + 2 + foamShift * 2, 0.7, 5);
          }
          if (eLand) {
            ctx.fillStyle = pal.shore; ctx.fillRect(px + TILE - 1.5, py, 1.5, TILE);
            ctx.fillStyle = pal.shoreDark; ctx.fillRect(px + TILE - 2.5, py, 1, TILE);
          }
          // Visible Fish: 水面に泳ぐ魚影シルエット
          if (!nLand && !sLand && ((x * 7 + y * 13) % 5 === 0)) {
            const phase = animTime * 0.9 + x * 1.7 + y * 2.3;
            const swimX = px + 8 + Math.sin(phase) * 3.8;
            const swimY = py + 8 + Math.cos(phase * 0.7) * 2.2;
            const dir = Math.cos(phase) >= 0 ? 1 : -1;
            ctx.fillStyle = 'rgba(14, 48, 72, 0.36)';
            ctx.fillRect(swimX - 2, swimY - 0.8, 4, 1.6);
            ctx.fillRect(swimX - dir * 3, swimY - 1.3, 1.4, 2.6);
          }
        } else if (t === 'bridge') {
          drawSpr(Sprites.bridgeBuilt, px, py);
        } else if (t === 'broken_bridge') {
          drawSpr(Sprites.bridgeBroken, px, py);
        } else if (t === 'pier') {
          drawSpr(Sprites.pier, px, py);
        } else {
          drawSpr(grassSet[grassVariants[y][x]], px, py);
        }

        const plot = state.plots[`${x},${y}`];
        if (plot && plot.tilled) {
          drawSpr(plot.watered ? Sprites.soilWet : Sprites.soilDry, px, py);
          // Seamless HD Stardew autotile connection between adjacent tilled plots
          const fillCol = plot.watered ? '#542f19' : '#a46936';
          const furCol = plot.watered ? '#3d1f10' : '#804d24';
          const ridgeCol = plot.watered ? '#6d4127' : '#c4884d';
          const pN = state.plots[`${x},${y - 1}`];
          const pS = state.plots[`${x},${y + 1}`];
          const pW = state.plots[`${x - 1},${y}`];
          const pE = state.plots[`${x + 1},${y}`];
          if (pN && pN.tilled) { ctx.fillStyle = fillCol; ctx.fillRect(px + 2, py, 12, 2); }
          if (pS && pS.tilled) { ctx.fillStyle = fillCol; ctx.fillRect(px + 2, py + 14, 12, 2); }
          if (pW && pW.tilled) {
            ctx.fillStyle = fillCol; ctx.fillRect(px, py + 2, 2, 12);
            for (let fy = 3.5; fy <= 12.5; fy += 3) {
              ctx.fillStyle = ridgeCol; ctx.fillRect(px, py + fy - 0.5, 2, 1);
              ctx.fillStyle = furCol; ctx.fillRect(px, py + fy + 0.5, 2, 1);
            }
          }
          if (pE && pE.tilled) {
            ctx.fillStyle = fillCol; ctx.fillRect(px + 14, py + 2, 2, 12);
            for (let fy = 3.5; fy <= 12.5; fy += 3) {
              ctx.fillStyle = ridgeCol; ctx.fillRect(px + 14, py + fy - 0.5, 2, 1);
              ctx.fillStyle = furCol; ctx.fillRect(px + 14, py + fy + 0.5, 2, 1);
            }
          }
          // Fill inner 2x2 corners for seamless farm blocks
          ctx.fillStyle = fillCol;
          if (pN && pN.tilled && pW && pW.tilled && state.plots[`${x - 1},${y - 1}`] && state.plots[`${x - 1},${y - 1}`].tilled) ctx.fillRect(px, py, 2, 2);
          if (pN && pN.tilled && pE && pE.tilled && state.plots[`${x + 1},${y - 1}`] && state.plots[`${x + 1},${y - 1}`].tilled) ctx.fillRect(px + 14, py, 2, 2);
          if (pS && pS.tilled && pW && pW.tilled && state.plots[`${x - 1},${y + 1}`] && state.plots[`${x - 1},${y + 1}`].tilled) ctx.fillRect(px, py + 14, 2, 2);
          if (pS && pS.tilled && pE && pE.tilled && state.plots[`${x + 1},${y + 1}`] && state.plots[`${x + 1},${y + 1}`].tilled) ctx.fillRect(px + 14, py + 14, 2, 2);
          if (plot.fertilized) {
            ctx.fillStyle = '#f5cf5b';
            ctx.fillRect(px + 3, py + 4, 1, 1); ctx.fillRect(px + 11, py + 11, 1, 1);
            if (Math.floor(animTime * 3 + x + y) % 2 === 0) {
              ctx.fillStyle = '#fff9c4'; ctx.fillRect(px + 11, py + 4, 1, 1);
            }
          }
        }
        if (t === 'fence') drawSpr(Sprites.fence, px, py);
        if (t === 'rock') drawSpr(Sprites.rock, px, py);
        if (t === 'bin') drawSpr(binOpenTimer > 0 ? Sprites.shippingBinOpen : Sprites.shippingBin, px, py);
        if (t === 'auto_chest') {
          drawSpr(Sprites.autoChest, px, py);
          if (getAutoChestTotalCount(state.autoChest && state.autoChest.output) > 0) {
            const b = Math.round(Math.sin(animTime * 6) * 1.2);
            ctx.fillStyle = '#3b2110'; ctx.fillRect(px + 5, py - 6 + b, 6, 6);
            ctx.fillStyle = '#86efac'; ctx.fillRect(px + 6, py - 5 + b, 4, 4);
          }
        }
        if (t === 'minecart') drawSpr(Sprites.minecart, px, py);
        if (t === 'big_log') drawSpr(Sprites.bigLog, px, py);
      }
    }

    // 1b. Swaying Meadow Tall Grass Tufts
    const grassSway = Math.abs(Math.floor(animTime * 1.4)) % 2;
    const tallGrassSet = Sprites.tallGrassBySeason && Sprites.tallGrassBySeason[state.seasonIndex];
    if (tallGrassSet) {
      TALL_GRASS_SPOTS.forEach(([gx, gy]) => {
        if (staticMap[gy] && staticMap[gy][gx] === 'grass' && !state.plots[`${gx},${gy}`] && !findHerbAt(gx, gy)) {
          drawSpr(tallGrassSet[(grassSway + gx + gy) % 2], gx * TILE, gy * TILE);
        }
      });
    }

    // 2. Wild Herbs & Placed Sprinklers
    state.herbs.forEach(h => {
      const spr = Sprites.herbs[h.id];
      if (spr) drawSpr(spr, h.tx * TILE, h.ty * TILE);
    });
    Object.entries(state.sprinklers || {}).forEach(([k, kind]) => {
      const [sx, sy] = k.split(',').map(Number);
      const spr = kind === 'quality_sprinkler' ? Sprites.qualitySprinkler : Sprites.sprinkler;
      if (spr) drawSpr(spr, sx * TILE, sy * TILE);
    });

    // 3. Stardew-style Tile Target Highlight (high-contrast corner brackets)
    const hlTiles = getToolTargetTiles();
    const pulse = 0.72 + Math.sin(animTime * 6) * 0.24;
    hlTiles.forEach(t => {
      const bx = t.tx * TILE;
      const by = t.ty * TILE;
      ctx.fillStyle = `rgba(255, 245, 180, ${0.15 * pulse})`;
      ctx.fillRect(bx + 1, by + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = `rgba(58, 22, 10, ${0.85 * pulse})`;
      ctx.fillRect(bx, by, 4.5, 1.5); ctx.fillRect(bx, by, 1.5, 4.5);
      ctx.fillRect(bx + TILE - 4.5, by, 4.5, 1.5); ctx.fillRect(bx + TILE - 1.5, by, 1.5, 4.5);
      ctx.fillRect(bx, by + TILE - 1.5, 4.5, 1.5); ctx.fillRect(bx, by + TILE - 4.5, 1.5, 4.5);
      ctx.fillRect(bx + TILE - 4.5, by + TILE - 1.5, 4.5, 1.5); ctx.fillRect(bx + TILE - 1.5, by + TILE - 4.5, 1.5, 4.5);
      ctx.fillStyle = `rgba(235, 68, 46, ${pulse})`;
      ctx.fillRect(bx, by, 3.5, 1); ctx.fillRect(bx, by, 1, 3.5);
      ctx.fillRect(bx + TILE - 3.5, by, 3.5, 1); ctx.fillRect(bx + TILE - 1, by, 1, 3.5);
      ctx.fillRect(bx, by + TILE - 1, 3.5, 1); ctx.fillRect(bx, by + TILE - 3.5, 1, 3.5);
      ctx.fillRect(bx + TILE - 3.5, by + TILE - 1, 3.5, 1); ctx.fillRect(bx + TILE - 1, by + TILE - 3.5, 1, 3.5);
      ctx.fillStyle = `rgba(255, 238, 140, ${pulse})`;
      ctx.fillRect(bx + 0.5, by + 0.5, 2, 0.5);
      ctx.fillRect(bx + TILE - 2.5, by + 0.5, 2, 0.5);
      ctx.fillRect(bx + 0.5, by + TILE - 1, 2, 0.5);
      ctx.fillRect(bx + TILE - 2.5, by + TILE - 1, 2, 0.5);
    });

    // 4. Crops (viewport culled)
    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const plot = state.plots[`${x},${y}`];
        if (!plot || !plot.crop) continue;
        const def = D.CROPS[plot.crop.id];
        if (!def) continue;
        const ratio = plot.crop.age / def.days;
        const stage = ratio >= 1 ? 3 : ratio >= 0.55 ? 2 : ratio > 0 ? 1 : 0;
        const bob = stage === 3 ? Math.sin(animTime * 4.5 + x + y) * 0.6 : 0;
        drawSpr(Sprites.crops[plot.crop.id][stage], x * TILE, y * TILE + bob);
        if (stage === 3 && Math.floor(animTime * 3 + x * 2 + y) % 3 === 0) {
          ctx.fillStyle = plot.fertilized ? '#fde047' : '#fff9c4';
          ctx.fillRect(x * TILE + 11, y * TILE + 2, 1.5, 1.5);
        }
      }
    }

    // 5. Y-Sorted Structures, Trees, Board, Shrine, Lamps, Artisan Machines, Villagers, Animals, Player
    const mins = state.timeMinutes || 360;
    const lampsLit = mins >= 1050;
    const shrineFrame = Math.abs(Math.floor(animTime * 2.2)) % 2;
    const drawables = [];
    drawables.push({ sortY: 4 * TILE, draw: () => drawSpr(Sprites.house, 2 * TILE, 1 * TILE - 4) });
    // Red Mailbox beside farmhouse (1,3) with bouncing unread mail icon
    drawables.push({
      sortY: 4 * TILE,
      draw: () => {
        drawSpr(Sprites.mailbox, 1 * TILE, 3 * TILE - 4);
        if (hasUnreadMail()) {
          const mb = Math.round(Math.sin(animTime * 5.5) * 1.4);
          ctx.fillStyle = '#3b2110'; ctx.fillRect(1 * TILE + 4, 3 * TILE - 11 + mb, 8, 6);
          ctx.fillStyle = '#fffdf5'; ctx.fillRect(1 * TILE + 5, 3 * TILE - 10 + mb, 6, 4);
          ctx.fillStyle = '#e11d48'; ctx.fillRect(1 * TILE + 7, 3 * TILE - 9 + mb, 2, 2);
        }
      }
    });
    drawables.push({ sortY: 3 * TILE, draw: () => drawSpr(Sprites.shopStall, 9 * TILE, 1.5 * TILE - 2) });
    drawables.push({ sortY: 4 * TILE, draw: () => drawSpr(Sprites.mine, 19 * TILE - 2, 2 * TILE - 4) });
    if (state.projects.hotspring && Sprites.hotSpring) {
      drawables.push({
        sortY: 4 * TILE,
        draw: () => drawSpr(Sprites.hotSpring[shrineFrame], 17 * TILE, 2 * TILE - 2)
      });
    }
    drawables.push({ sortY: 8 * TILE, draw: () => drawSpr(Sprites.well, 14 * TILE, 7 * TILE - 4) });
    // Bulletin Board with bouncing "!" badge if today's quest is unclaimed
    drawables.push({
      sortY: 3 * TILE,
      draw: () => {
        drawSpr(Sprites.board, 8 * TILE, 2 * TILE - 6);
        if (state.dailyQuest && !state.dailyQuest.completed) {
          const bounce = Math.round(Math.sin(animTime * 6) * 1.5);
          ctx.fillStyle = '#3b2110'; ctx.fillRect(8 * TILE + 5, 2 * TILE - 13 + bounce, 6, 7);
          ctx.fillStyle = '#ffe066'; ctx.fillRect(8 * TILE + 6, 2 * TILE - 12 + bounce, 4, 5);
          ctx.fillStyle = '#c92a1d'; ctx.fillRect(8 * TILE + 7, 2 * TILE - 11 + bounce, 2, 2); ctx.fillRect(8 * TILE + 7, 2 * TILE - 8 + bounce, 2, 1);
        }
      }
    });
    // Mystical Forest Spirit Shrine (x=1, y=7..8)
    drawables.push({
      sortY: 9 * TILE,
      draw: () => drawSpr(Sprites.shrine[shrineFrame], 0.5 * TILE, 7 * TILE)
    });
    // Wooden Lampposts
    LAMP_SPOTS.forEach(([lx, ly]) => {
      drawables.push({
        sortY: (ly + 1) * TILE,
        draw: () => drawSpr(lampsLit ? Sprites.lampLit : Sprites.lampDay, lx * TILE, ly * TILE - 10)
      });
    });
    // Display owned Artisan Machines beside Shipping Bin (x=5, y=2)
    const ownedMachineTypes = ['mayo', 'cheese', 'jar'].filter(m => (state.machines && state.machines[m] > 0));
    ownedMachineTypes.forEach((mType, idx) => {
      const mx = 5 * TILE + idx * 10 - 4;
      const my = 2 * TILE - 2;
      const jobsForType = (state.machineJobs || []).filter(j => j.machine === mType);
      const isWorking = jobsForType.length > 0;
      const isReady = jobsForType.some(j => mins >= j.readyAtMin);
      const mFrame = isWorking ? (Math.abs(Math.floor(animTime * 6)) % 2) : 0;
      drawables.push({
        sortY: 3 * TILE - 2,
        draw: () => {
          drawSpr(Sprites.machines[mType][mFrame], mx, my);
          if (isReady) {
            const b = Math.round(Math.sin(animTime * 7) * 1.5);
            ctx.fillStyle = '#3b2110'; ctx.fillRect(mx + 5, my - 7 + b, 6, 6);
            ctx.fillStyle = '#86efac'; ctx.fillRect(mx + 6, my - 6 + b, 4, 4);
          }
        }
      });
    });

    if (state.projects.barn) {
      drawables.push({ sortY: 3 * TILE, draw: () => drawSpr(Sprites.barn, 12 * TILE, 0.75 * TILE - 4) });
    }

    const treeLogW = treeSpr.width / SPR;
    const treeLogH = treeSpr.height / SPR;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (staticMap[y][x] === 'tree') {
          const tap = state.tappers && state.tappers[`${x},${y}`];
          drawables.push({
            sortY: (y + 1) * TILE,
            draw: () => {
              drawSpr(treeSpr, x * TILE - Math.floor((treeLogW - TILE) / 2), y * TILE - (treeLogH - TILE));
              if (tap) {
                ctx.fillStyle = '#3b2110'; ctx.fillRect(x * TILE + 6, y * TILE + 7, 5, 5);
                ctx.fillStyle = '#d9a438'; ctx.fillRect(x * TILE + 7, y * TILE + 8, 3, 3);
                if (tap.ready) {
                  const tb = Math.round(Math.sin(animTime * 6) * 1.4);
                  ctx.fillStyle = '#3b2110'; ctx.fillRect(x * TILE + 5, y * TILE - 12 + tb, 6, 6);
                  ctx.fillStyle = '#fbbf24'; ctx.fillRect(x * TILE + 6, y * TILE - 11 + tb, 4, 4);
                }
              }
            }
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
          const logH = spr.height / SPR;
          drawSpr(spr, v.tx * TILE, v.ty * TILE - (logH - TILE));
        }
      });
    });

    // Animals
    const aFrame = Math.abs(Math.floor(animTime * 2.5)) % 2;
    state.animals.forEach(a => {
      drawables.push({
        sortY: a.y + 4,
        draw: () => {
          const spr = Sprites.animals[a.type][aFrame];
          const lw = spr.width / SPR, lh = spr.height / SPR;
          drawSpr(spr, Math.round(a.x - lw / 2), Math.round(a.y - lh / 2));
          if (a.hasProduct) {
            ctx.fillStyle = '#3b2212';
            ctx.fillRect(Math.round(a.x - 2), Math.round(a.y - 12 + Math.sin(animTime * 6)), 5, 5);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(Math.round(a.x - 1), Math.round(a.y - 11 + Math.sin(animTime * 6)), 3, 3);
          }
        }
      });
    });

    // Active Partner Pet (ポチ / ミケ / カメ吉)
    if (state.dog) {
      drawables.push({
        sortY: state.dog.y + 4,
        draw: () => {
          const petFrames = Sprites.animals[state.activePet || 'dog'] || Sprites.animals.dog;
          const spr = petFrames[aFrame];
          const lw = spr.width / SPR, lh = spr.height / SPR;
          drawSpr(spr, Math.round(state.dog.x - lw / 2), Math.round(state.dog.y - lh / 2));
        }
      });
    }

    // Player + Tool Swing Animation + Dynamic Reflections!
    drawables.push({
      sortY: state.player.y + 4,
      draw: () => {
        const spr = Sprites.player[state.player.dir][walkFrame];
        const lw = spr.width / SPR, lh = spr.height / SPR;
        const swingOffset = actionSwing > 0 ? -1.5 : 0;
        const ptx = Math.floor(state.player.x / TILE);
        const pty = Math.floor(state.player.y / TILE);
        if (staticMap[pty + 1] && staticMap[pty + 1][ptx] === 'water') {
          ctx.save();
          ctx.globalAlpha = 0.24;
          const waveX = Math.sin(animTime * 4) * 0.6;
          ctx.translate(Math.round(state.player.x - lw / 2 + waveX), Math.round(state.player.y + 8 + lh));
          ctx.scale(1, -0.72);
          ctx.drawImage(spr, 0, 0, lw, lh);
          ctx.restore();
        }
        drawSpr(spr, Math.round(state.player.x - lw / 2), Math.round(state.player.y - (lh - 6) + swingOffset));
        if (actionSwing > 0 && (actionSwingTool === 'hoe' || actionSwingTool === 'water')) {
          const tSpr = Sprites.toolSwing[actionSwingTool];
          if (tSpr) {
            const ox = state.player.dir === 'left' ? -11 : state.player.dir === 'right' ? 9 : 0;
            const oy = state.player.dir === 'up' ? -12 : state.player.dir === 'down' ? 6 : -2;
            drawSpr(tSpr, Math.round(state.player.x + ox - 8), Math.round(state.player.y + oy - 8));
          }
        }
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

    // Soft Drifting Cloud Shadows across the Island
    if ((state.weather === 'sunny' || state.weather === 'cloudy') && mins < 1140) {
      const span = MAP_W * TILE + 180;
      const c1x = ((animTime * 7) % span) - 90;
      const c2x = ((animTime * 5 + 210) % span) - 90;
      ctx.fillStyle = state.weather === 'cloudy' ? 'rgba(22, 42, 34, 0.11)' : 'rgba(20, 46, 26, 0.065)';
      ctx.beginPath();
      ctx.ellipse(c1x, 110, 56, 22, 0, 0, Math.PI * 2);
      ctx.ellipse(c2x, 215, 72, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Seasonal Ambient Particles
    const isSummerNight = state.seasonIndex === 1 && mins >= 1080;
    if (state.weather !== 'storm') {
      ambientParticles.forEach((ap, idx) => {
        if (state.seasonIndex === 0) {
          const pxp = Math.round(ap.x), pyp = Math.round(ap.y);
          ctx.fillStyle = idx % 3 === 0 ? 'rgba(255, 236, 242, 0.92)' : 'rgba(255, 176, 198, 0.92)';
          ctx.fillRect(pxp, pyp, 1.5, 1.5);
          ctx.fillStyle = 'rgba(255, 250, 252, 0.85)';
          ctx.fillRect(pxp, pyp, 0.8, 0.8);
        } else if (state.seasonIndex === 1) {
          if (isSummerNight) {
            const glow = 0.35 + Math.max(0, Math.sin(ap.phase * 2)) * 0.65;
            ctx.fillStyle = `rgba(220, 255, 110, ${glow})`;
            ctx.fillRect(Math.round(ap.x), Math.round(ap.y), 1.5, 1.5);
          } else {
            ctx.fillStyle = 'rgba(255, 250, 210, 0.55)';
            ctx.fillRect(Math.round(ap.x), Math.round(ap.y), 1, 1);
          }
        } else if (state.seasonIndex === 2) {
          ctx.fillStyle = idx % 3 === 0 ? '#e8682c' : idx % 3 === 1 ? '#f5b83d' : '#b83524';
          ctx.fillRect(Math.round(ap.x), Math.round(ap.y), 1.5, 1.5);
        } else {
          ctx.fillStyle = 'rgba(245, 252, 255, 0.85)';
          ctx.fillRect(Math.round(ap.x), Math.round(ap.y), ap.size > 1.7 ? 1.5 : 1, ap.size > 1.7 ? 1.5 : 1);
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

    // Ambient Birds & Butterflies (G5 生きている感演出)
    if (window._soyokazeCritters && window._soyokazeCritters.length > 0) {
      const wingUp = Math.floor(animTime * 10) % 2 === 0;
      window._soyokazeCritters.forEach(cr => {
        const cx = Math.round(cr.x), cy = Math.round(cr.y);
        if (cr.kind === 'butterfly') {
          ctx.fillStyle = cr.color;
          ctx.fillRect(cx - (wingUp ? 2 : 1), cy - 1, wingUp ? 2 : 1, 2);
          ctx.fillRect(cx + 1, cy - 1, wingUp ? 2 : 1, 2);
          ctx.fillStyle = '#3b2110';
          ctx.fillRect(cx, cy - 1, 1, 2);
        } else {
          ctx.fillStyle = '#472816';
          ctx.fillRect(cx - 2, cy - 1, 4, 2);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(cx - 1, cy - 1, 2, 2);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(cx - 3, cy + (wingUp ? -2 : 0), 2, 1);
          ctx.fillRect(cx + 2, cy + (wingUp ? -2 : 0), 2, 1);
        }
      });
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

    // Weather Overlays (Rain + Storm wind leaves & micro shake)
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
      if (state.weather === 'storm') {
        // 台風時の飛ぶ葉っぱ
        ctx.fillStyle = 'rgba(82, 148, 64, 0.78)';
        for (let i = 0; i < 6; i++) {
          const lx = (viewW - ((animTime * 190 + i * 97) % (viewW + 40))) + 20;
          const ly = ((i * 131 + Math.sin(animTime * 4 + i) * 30) % viewH + viewH) % viewH;
          ctx.fillRect(lx, ly, 5, 3);
        }
      }
    } else if (state.weather === 'cloudy') {
      ctx.fillStyle = 'rgba(130, 148, 168, 0.12)';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Smooth Stardew-style Time-of-Day Lighting (G3: Indigo Night + Twinkling Stars + Flickering Additive Glow)
    if (mins < 480) {
      const t = 1 - Math.max(0, (mins - 360) / 120);
      ctx.fillStyle = `rgba(255, 224, 150, ${0.09 * t})`;
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (mins >= 960 && mins < 1140) {
      const p = (mins - 960) / 180;
      ctx.fillStyle = `rgba(${Math.round(235 - 55 * p)}, ${Math.round(115 - 50 * p)}, ${Math.round(35 + 45 * p)}, ${0.10 + p * 0.16})`;
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (mins >= 1140) {
      const nightDepth = Math.min(1, (mins - 1140) / 120);
      ctx.fillStyle = `rgba(14, 22, 58, ${0.30 + nightDepth * 0.16})`;
      ctx.fillRect(0, 0, viewW, viewH);

      // 深い夜の瞬く星（画面上部）
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 73 + 19) % Math.max(100, viewW));
        const sy = ((i * 41 + 11) % Math.max(60, Math.floor(viewH * 0.42)));
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(animTime * 2.1 + i * 1.3));
        ctx.fillStyle = `rgba(255, 252, 220, ${tw * nightDepth * 0.85})`;
        ctx.fillRect(sx, sy, 2, 2);
      }

      // 流星群の夜: 画面上部を斜めに流れる流れ星
      if (isMeteorNight()) {
        ctx.save();
        for (let m = 0; m < 3; m++) {
          const cycle = (animTime * 0.75 + m * 1.37) % 3.2;
          if (cycle < 0.75) {
            const p = cycle / 0.75;
            const startX = ((m * 157 + 90) % Math.max(120, viewW - 60)) + 40;
            const startY = 14 + (m * 29) % Math.max(40, Math.floor(viewH * 0.22));
            const mx = startX - p * 120;
            const my = startY + p * 68;
            const alpha = Math.sin(p * Math.PI) * 0.92;
            const grad = ctx.createLinearGradient(mx, my, mx + 28, my - 16);
            grad.addColorStop(0, `rgba(255, 252, 210, ${alpha})`);
            grad.addColorStop(1, 'rgba(180, 220, 255, 0)');
            ctx.strokeStyle = grad;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(mx, my);
            ctx.lineTo(mx + 28, my - 16);
            ctx.stroke();
            ctx.fillStyle = `rgba(255, 255, 235, ${alpha})`;
            ctx.fillRect(mx - 1, my - 1, 3, 3);
          }
        }
        ctx.restore();
      }

      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(-Math.floor(camX), -Math.floor(camY));

      const flicker = 1 + Math.sin(animTime * 5.2) * 0.05;
      const drawGlow = (gx, gy, radius, alpha, inner = 'rgba(255, 226, 128, ') => {
        const r = radius * flicker;
        const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
        grad.addColorStop(0, `${inner}${alpha})`);
        grad.addColorStop(0.5, `rgba(255, 176, 68, ${alpha * 0.42})`);
        grad.addColorStop(1, 'rgba(255, 150, 40, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.fill();
      };

      // Lit farmhouse windows
      ctx.fillStyle = 'rgba(255, 232, 130, 0.88)';
      ctx.fillRect(2 * TILE + 11, 1 * TILE + 26, 6, 6);
      ctx.fillRect(2 * TILE + 31, 1 * TILE + 26, 6, 6);

      // Warm radial halos for house, mine, lampposts, Spirit Shrine & player
      drawGlow(2 * TILE + 14, 1 * TILE + 29, 18, 0.48);
      drawGlow(2 * TILE + 34, 1 * TILE + 29, 18, 0.48);
      drawGlow(2 * TILE + 17, 1 * TILE + 30, 14, 0.42);
      drawGlow(19 * TILE + 16, 2 * TILE + 12, 16, 0.45);
      LAMP_SPOTS.forEach(([lx, ly]) => drawGlow(lx * TILE + 8, ly * TILE - 3, 24, 0.52));
      drawGlow(1.5 * TILE, 8 * TILE, 20, 0.40, 'rgba(155, 255, 150, ');
      drawGlow(state.player.x, state.player.y - 4, 22, 0.24);
      ctx.restore();
    }

    // G5 ポストプロセス：四隅の薄いビネット
    const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.36, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.78);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(18, 12, 8, 0.16)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  function handleResize() {
    const stage = document.getElementById('stage');
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    viewW = Math.max(200, Math.floor(rect.width));
    viewH = Math.max(200, Math.floor(rect.height));
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const baseScale = Math.max(2.5, Math.min(4.5, viewW / 148));
    const zoomMult = appSettings.zoom === 'wide' ? 0.84 : appSettings.zoom === 'close' ? 1.22 : 1.0;
    scale = Math.max(2.0, Math.min(5.2, baseScale * zoomMult));
  }

  // --- Boot ---
  loadAppSettings();
  loadState();
  hydratePixelIcons();
  SoundFX.setSeason(state.seasonIndex);
  setupControls();
  handleResize();
  updateHUD();
  openTitleScreen();
  window.addEventListener('resize', handleResize);

  // Register PWA Service Worker with live update notification banner
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const showUpdateBanner = (worker) => {
      pendingSwWorker = worker;
      const banner = document.getElementById('updateBanner');
      if (banner) banner.classList.remove('hidden');
    };
    navigator.serviceWorker.register('./sw.js').then(reg => {
      if (reg.waiting) showUpdateBanner(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(nw);
          }
        });
      });
    }).catch(() => {});
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!refreshing) {
        refreshing = true;
        location.reload();
      }
    });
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
