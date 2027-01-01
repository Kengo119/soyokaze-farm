// そよかぜ島: マップ定義・セーブデータ管理・共通ランタイム状態 (js/state.js)
'use strict';

const D = window.GameData;
const APP_VERSION = 'v1.0.0';
const SAVE_KEY = 'soyokaze_island_v2';
const OLD_SAVE_KEY = 'soyokaze_farm_v1';
const SLOT_KEYS = [SAVE_KEY, 'soyokaze_island_slot2', 'soyokaze_island_slot3'];
const ACTIVE_SLOT_KEY = 'soyokaze_active_slot';
const SETTINGS_KEY = 'soyokaze_settings_v1';
const TILE = 16;
let MAP_W = 18;
let MAP_H = 23;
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

// --- Static & Dynamic Multi-Area Island Map（キミと育つ島準拠エリア構造） ---
const staticMap = [];
const grassVariants = [];
let TALL_GRASS_SPOTS = [];
let LAMP_SPOTS = [];
let VILLAGER_COTTAGES = [];

const VALID_AREAS = ['farm', 'meadow_hub', 'beach', 'town1', 'town2', 'grassland', 'forest', 'mountain', 'secret_woods', 'house'];
const AREA_META = {
  farm:         { name: '🌾 そよかぜ牧場',     w: 18, h: 23 },
  meadow_hub:   { name: '🌿 緑地帯',           w: 18, h: 16 },
  beach:        { name: '🏖️ はじまりの海岸',   w: 20, h: 16 },
  town1:        { name: '🏘️ 街1（大通り）',    w: 20, h: 18 },
  town2:        { name: '🏡 街2（住宅街）',    w: 20, h: 16 },
  grassland:    { name: '🌼 草原（お祭り広場）', w: 20, h: 16 },
  forest:       { name: '🌲 森林（女神の泉）', w: 20, h: 18 },
  mountain:     { name: '⛰️ 山（鉱山＆温泉）', w: 20, h: 16 },
  secret_woods: { name: '✨ 秘密の森',         w: 18, h: 16 },
  house:        { name: '🏠 わが家',           w: HOUSE_W, h: HOUSE_H }
};

function getCurrentArea() {
  const loc = typeof state !== 'undefined' && state && state.location ? state.location : 'farm';
  return AREA_META[loc] ? loc : 'farm';
}

function isIndoors() {
  return getCurrentArea() === 'house';
}

function isFarmArea() {
  return getCurrentArea() === 'farm';
}

function getAreaExits(area = getCurrentArea()) {
  if (area === 'farm') {
    return [
      { x1: 17, x2: 17, y1: 7, y2: 10, dir: 'right', to: 'meadow_hub', tx: 1.5, ty: 7.5, label: '緑地帯へ →' }
    ];
  }
  if (area === 'meadow_hub') {
    return [
      { x1: 0, x2: 0, y1: 6, y2: 9, dir: 'left',  to: 'farm',  tx: 15.5, ty: 8.5, label: '← 牧場へ' },
      { x1: 7, x2: 10, y1: 15, y2: 15, dir: 'down', to: 'beach', tx: 9.5,  ty: 1.5, label: '↓ 海岸へ' },
      { x1: 7, x2: 10, y1: 0, y2: 0, dir: 'up',    to: 'town1', tx: 10.5, ty: 15.5, label: '↑ 街1へ' }
    ];
  }
  if (area === 'beach') {
    return [
      { x1: 8, x2: 11, y1: 0, y2: 0, dir: 'up', to: 'meadow_hub', tx: 8.5, ty: 13.5, label: '↑ 緑地帯へ' }
    ];
  }
  if (area === 'town1') {
    return [
      { x1: 9, x2: 12, y1: 17, y2: 17, dir: 'down',  to: 'meadow_hub', tx: 8.5,  ty: 1.5, label: '↓ 緑地帯へ' },
      { x1: 9, x2: 11, y1: 0,  y2: 0,  dir: 'up',    to: 'town2',      tx: 10.0, ty: 13.5, label: '↑ 街2へ' },
      { x1: 19, x2: 19, y1: 6, y2: 7,  dir: 'right', to: 'forest',     tx: 1.5,  ty: 9.0, label: '森林へ →' }
    ];
  }
  if (area === 'town2') {
    return [
      { x1: 9, x2: 11, y1: 15, y2: 15, dir: 'down', to: 'town1',     tx: 10.0, ty: 1.5, label: '↓ 街1へ' },
      { x1: 0, x2: 0,  y1: 6,  y2: 8,  dir: 'left', to: 'grassland', tx: 17.5, ty: 7.0, label: '← 草原へ' }
    ];
  }
  if (area === 'grassland') {
    return [
      { x1: 19, x2: 19, y1: 6, y2: 8, dir: 'right', to: 'town2', tx: 1.5, ty: 7.0, label: '街2へ →' }
    ];
  }
  if (area === 'forest') {
    return [
      { x1: 0,  x2: 0,  y1: 8, y2: 10, dir: 'left',  to: 'town1',        tx: 17.5, ty: 6.5, label: '← 街1へ' },
      { x1: 9,  x2: 11, y1: 0, y2: 0,  dir: 'up',    to: 'mountain',     tx: 10.0, ty: 13.5, label: '↑ 山・鉱山へ' },
      { x1: 19, x2: 19, y1: 8, y2: 10, dir: 'right', to: 'secret_woods', tx: 1.5,  ty: 7.0, label: '秘密の森へ →' }
    ];
  }
  if (area === 'mountain') {
    return [
      { x1: 9, x2: 11, y1: 15, y2: 15, dir: 'down', to: 'forest', tx: 10.0, ty: 1.5, label: '↓ 森林へ' }
    ];
  }
  if (area === 'secret_woods') {
    return [
      { x1: 0, x2: 0, y1: 6, y2: 8, dir: 'left', to: 'forest', tx: 17.5, ty: 9.0, label: '← 森林へ' }
    ];
  }
  return [];
}

function rebuildMap(projects = (typeof state !== 'undefined' && state && state.projects) || {}, autoChestUnlocked = false, forceArea = null) {
  const rawArea = forceArea || getCurrentArea();
  const area = rawArea === 'house' ? 'farm' : (AREA_META[rawArea] ? rawArea : 'farm');
  const meta = AREA_META[area];
  MAP_W = meta.w;
  MAP_H = meta.h;

  staticMap.length = 0;
  grassVariants.length = 0;
  for (let y = 0; y < MAP_H; y++) {
    staticMap[y] = [];
    grassVariants[y] = [];
    for (let x = 0; x < MAP_W; x++) {
      grassVariants[y][x] = (x * 7 + y * 13) % 5;
      if (y === 0 || y === MAP_H - 1 || x === 0 || x === MAP_W - 1) {
        staticMap[y][x] = (x + y) % 2 === 0 ? 'tree' : 'fence';
      } else {
        staticMap[y][x] = 'grass';
      }
    }
  }

  TALL_GRASS_SPOTS = [];
  LAMP_SPOTS = [];
  VILLAGER_COTTAGES = [];

  if (area === 'farm') {
    // 牧場エリア（専用マップ・既存セーブの畑・建物座標と100%互換）
    [[1, 1], [15, 1], [1, 16], [15, 16], [1, 21], [16, 21]].forEach(([x, y]) => {
      staticMap[y][x] = 'tree';
    });
    // 自宅（2..4, 1..3）・郵便受け（1,3）・出荷箱（5,3）・自動出荷チェスト（6,3）
    for (let y = 1; y <= 3; y++) {
      for (let x = 2; x <= 4; x++) staticMap[y][x] = 'house';
    }
    staticMap[3][3] = 'door';
    staticMap[3][1] = 'mailbox';
    staticMap[3][5] = 'bin';
    if (autoChestUnlocked) staticMap[3][6] = 'auto_chest';

    // 動物小屋（12..14, 1..2）
    if (projects.barn) {
      for (let y = 1; y <= 2; y++) {
        for (let x = 12; x <= 14; x++) staticMap[y][x] = 'barn';
      }
    } else {
      staticMap[2][12] = 'rock';
      staticMap[2][13] = 'rock';
      staticMap[2][14] = 'tree';
    }

    // 井戸（14,7）・牧場の池（13..14, 12..13）
    staticMap[7][14] = 'well';
    staticMap[12][13] = 'water'; staticMap[12][14] = 'water';
    staticMap[13][13] = 'water'; staticMap[13][14] = 'water';

    // 西の精霊の祠（1,7..8）＆ 精霊の泉（1,9）
    staticMap[7][1] = 'shrine';
    staticMap[8][1] = 'shrine';
    staticMap[9][1] = 'water';

    // 未拡張の畑エリアの岩（projects.field で撤去）
    if (!projects.field) {
      [[3, 17], [5, 18], [7, 17], [9, 18], [11, 17], [4, 19], [8, 19], [10, 19]].forEach(([x, y]) => {
        staticMap[y][x] = 'rock';
      });
    }

    // 自宅前の石畳＆牧場入口の柵・4マスゲート
    for (let x = 2; x <= 14; x++) {
      if (staticMap[4][x] === 'grass') staticMap[4][x] = 'plaza';
    }
    [2, 3, 4, 9, 10, 11, 12].forEach(fx => {
      if (staticMap[5][fx] === 'grass') staticMap[5][fx] = 'fence';
    });
    for (let x = 5; x <= 8; x++) staticMap[5][x] = 'path';

    // 東の出口（緑地帯へ続く道：x=15..17, y=7..10）
    for (let y = 7; y <= 10; y++) {
      for (let x = 15; x <= 17; x++) staticMap[y][x] = 'path';
    }
    staticMap[4][15] = 'path'; staticMap[5][15] = 'path'; staticMap[6][15] = 'path';

    LAMP_SPOTS = [[1, 4], [15, 6]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });
    TALL_GRASS_SPOTS = [[2, 10], [13, 5], [14, 10], [15, 13], [12, 16], [15, 19]];
  } else if (area === 'meadow_hub') {
    // 緑地帯（牧場の東・島の中央ハブ：西＝牧場、南＝海岸、北＝街1）
    // 東側に清流
    for (let y = 2; y <= 13; y++) staticMap[y][15] = 'water';
    // 中央の石畳十字路広場
    for (let y = 6; y <= 9; y++) {
      for (let x = 7; x <= 10; x++) staticMap[y][x] = 'plaza';
    }
    // 西の出口（牧場へ）
    for (let y = 6; y <= 9; y++) {
      for (let x = 0; x <= 6; x++) staticMap[y][x] = 'path';
    }
    // 北の出口（街1へ）
    for (let y = 0; y <= 5; y++) {
      for (let x = 7; x <= 10; x++) staticMap[y][x] = 'path';
    }
    // 南の出口（海岸へ）
    for (let y = 10; y <= 15; y++) {
      for (let x = 7; x <= 10; x++) staticMap[y][x] = 'path';
    }
    [[2, 2], [4, 3], [12, 3], [3, 12], [12, 12], [13, 11]].forEach(([tx, ty]) => {
      staticMap[ty][tx] = 'tree';
    });
    LAMP_SPOTS = [[6, 5], [11, 5], [6, 10], [11, 10]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });
    TALL_GRASS_SPOTS = [[2, 4], [4, 11], [12, 5], [13, 9], [5, 13], [11, 13]];
  } else if (area === 'beach') {
    // はじまりの海岸（緑地帯の南・砂浜・ヤシの木・南の海＆釣り桟橋）
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (y >= 11) {
          staticMap[y][x] = 'water';
        } else if (y >= 5 && x > 0 && x < MAP_W - 1) {
          staticMap[y][x] = 'sand';
        }
      }
    }
    // 北の出口（緑地帯へ）＆ 海岸への降り口
    for (let y = 0; y <= 4; y++) {
      for (let x = 8; x <= 11; x++) staticMap[y][x] = 'path';
    }
    // 崖上の木の柵（海岸を見下ろす柵）
    for (let x = 1; x <= 18; x++) {
      if (x < 8 || x > 11) staticMap[4][x] = 'fence';
    }
    // 南国のヤシの木（砂浜の上）
    [[2, 5], [6, 5], [13, 5], [17, 5], [16, 8]].forEach(([px, py]) => {
      staticMap[py][px] = 'tree';
    });
    // 中央の釣り桟橋＆東の船着き桟橋
    [[9, 11], [10, 11], [9, 12], [10, 12], [9, 13], [10, 13], [15, 11], [16, 11], [15, 12], [16, 12]].forEach(([px, py]) => {
      staticMap[py][px] = 'pier';
    });
    LAMP_SPOTS = [[7, 3], [12, 3]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });
    TALL_GRASS_SPOTS = [[2, 2], [5, 2], [14, 2], [17, 2]];
  } else if (area === 'town1') {
    // 街1（大通り・商店街：南＝緑地帯、北＝街2、東の橋1＝森林）
    for (let y = 1; y < MAP_H - 1; y++) {
      staticMap[y][16] = 'water';
    }
    staticMap[6][16] = projects.bridge ? 'bridge' : 'broken_bridge';
    staticMap[7][16] = projects.bridge ? 'bridge' : 'broken_bridge';

    // 石畳のメインストリート（東西 y=6..7 ＋ 南北 x=9..12）
    for (let x = 2; x <= 15; x++) {
      staticMap[6][x] = 'plaza';
      staticMap[7][x] = 'plaza';
    }
    for (let y = 0; y <= 17; y++) {
      for (let x = 9; x <= 11; x++) staticMap[y][x] = 'plaza';
    }
    staticMap[17][12] = 'plaza';
    // 東の橋1を渡って森林へ抜ける道
    for (let x = 17; x <= 19; x++) {
      staticMap[6][x] = 'path';
      staticMap[7][x] = 'path';
    }

    // 掲示板（6,4）＆ お店（7..8, 4）
    staticMap[4][6] = 'board';
    staticMap[4][7] = 'shop';
    staticMap[4][8] = 'shop';

    // 街1沿いの工房・家（ゴラン工房・リリーの家：自宅と釣り合う3x2敷地）
    VILLAGER_COTTAGES = [
      { id: 'goran', spriteKey: 'goran', tx: 2,  ty: 3,  w: 3, h: 2, lightX: 3.5 * TILE,  lightY: 4.3 * TILE },
      { id: 'lily',  spriteKey: 'lily',  tx: 13, ty: 3,  w: 3, h: 2, lightX: 14.5 * TILE, lightY: 4.3 * TILE }
    ];
    VILLAGER_COTTAGES.forEach(c => {
      for (let dy = 0; dy < c.h; dy++) {
        for (let dx = 0; dx < c.w; dx++) {
          if (staticMap[c.ty + dy] && staticMap[c.ty + dy][c.tx + dx] !== undefined) {
            staticMap[c.ty + dy][c.tx + dx] = 'cottage';
          }
        }
      }
    });
    [[3, 11], [6, 12], [13, 11], [14, 14], [18, 3], [18, 12]].forEach(([tx, ty]) => {
      staticMap[ty][tx] = 'tree';
    });

    LAMP_SPOTS = [[1, 5], [12, 5], [8, 12], [15, 5]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });
    TALL_GRASS_SPOTS = [[2, 14], [6, 14], [14, 14], [17, 10]];
  } else if (area === 'town2') {
    // 街2（住宅街：南＝街1、西の橋2＝草原）
    for (let y = 1; y < MAP_H - 1; y++) {
      staticMap[y][2] = 'water';
      staticMap[y][18] = 'water';
    }
    // 西の草原へ渡る橋2（x=2, y=6..8）
    staticMap[6][2] = 'bridge';
    staticMap[7][2] = 'bridge';
    staticMap[8][2] = 'bridge';

    // 石畳の住宅通り（南北 x=9..11 ＋ 東西 y=6..8）
    for (let y = 4; y <= 15; y++) {
      for (let x = 9; x <= 11; x++) staticMap[y][x] = 'plaza';
    }
    for (let x = 3; x <= 16; x++) {
      staticMap[6][x] = 'plaza';
      staticMap[7][x] = 'plaza';
      staticMap[8][x] = 'plaza';
    }
    for (let y = 6; y <= 8; y++) {
      staticMap[y][0] = 'path';
      staticMap[y][1] = 'path';
    }

    // 街2の住人コテージ（リリアの家・レンの鍛冶工房：3x2敷地）
    VILLAGER_COTTAGES = [
      { id: 'lilia', spriteKey: 'lilia', tx: 4,  ty: 3, w: 3, h: 2, lightX: 5.5 * TILE,  lightY: 4.3 * TILE },
      { id: 'ren',   spriteKey: 'ren',   tx: 13, ty: 3, w: 3, h: 2, lightX: 14.5 * TILE, lightY: 4.3 * TILE, forge: true }
    ];
    VILLAGER_COTTAGES.forEach(c => {
      for (let dy = 0; dy < c.h; dy++) {
        for (let dx = 0; dx < c.w; dx++) {
          if (staticMap[c.ty + dy] && staticMap[c.ty + dy][c.tx + dx] !== undefined) {
            staticMap[c.ty + dy][c.tx + dx] = 'cottage';
          }
        }
      }
    });
    [[4, 11], [6, 12], [13, 11], [15, 12], [16, 3]].forEach(([tx, ty]) => {
      staticMap[ty][tx] = 'tree';
    });
    LAMP_SPOTS = [[3, 5], [12, 5], [8, 10], [12, 10]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });
    TALL_GRASS_SPOTS = [[4, 13], [7, 13], [14, 13], [16, 10]];
  } else if (area === 'grassland') {
    // 草原（お祭り広場：東＝街2）
    // 中央の大きな石畳お祭り広場（x=6..13, y=5..10）
    for (let y = 5; y <= 10; y++) {
      for (let x = 6; x <= 13; x++) staticMap[y][x] = 'plaza';
    }
    // 東の街2へ続く道
    for (let y = 6; y <= 8; y++) {
      for (let x = 14; x <= 19; x++) staticMap[y][x] = 'path';
    }
    // 南西の小さな池
    [[2, 11], [3, 11], [2, 12], [3, 12]].forEach(([wx, wy]) => {
      staticMap[wy][wx] = 'water';
    });
    // 草原の木陰と装飾柵
    [[2, 2], [4, 2], [15, 2], [17, 3], [2, 6], [16, 12], [6, 13], [13, 13]].forEach(([tx, ty]) => {
      staticMap[ty][tx] = 'tree';
    });
    for (let x = 6; x <= 13; x++) staticMap[3][x] = 'fence';
    LAMP_SPOTS = [[5, 4], [14, 4], [5, 11], [14, 11]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });
    TALL_GRASS_SPOTS = [[3, 4], [4, 8], [15, 4], [16, 10], [8, 12], [11, 13]];
  } else if (area === 'forest') {
    // 森林（女神の泉＆祠：西＝街1、北＝山・鉱山、東＝秘密の森）
    // 東西を貫く森の小道（西＝街1、東＝秘密の森）
    for (let y = 8; y <= 10; y++) {
      for (let x = 0; x <= 19; x++) staticMap[y][x] = 'path';
    }
    // 北出口（山・鉱山へ）
    for (let y = 0; y <= 9; y++) {
      for (let x = 9; x <= 11; x++) staticMap[y][x] = 'path';
    }
    // 秘密の森への倒木（projects.secret_woods 未達成時は通れない）
    if (!projects.secret_woods) {
      staticMap[8][17] = 'big_log';
      staticMap[9][17] = 'big_log';
      staticMap[10][17] = 'big_log';
    }
    // 神秘的な精霊（女神）の祠（x=5, y=3..4）＆ 大きな女神の泉（x=4..6, y=5..6）
    staticMap[3][5] = 'shrine';
    staticMap[4][5] = 'shrine';
    for (let y = 5; y <= 6; y++) {
      for (let x = 4; x <= 6; x++) staticMap[y][x] = 'water';
    }
    // 鬱蒼とした森の木々
    [[2, 2], [3, 3], [7, 2], [13, 2], [15, 3], [17, 2], [14, 5], [16, 6],
     [2, 12], [4, 14], [7, 13], [10, 14], [13, 13], [16, 14], [18, 13]].forEach(([tx, ty]) => {
      staticMap[ty][tx] = 'tree';
    });
    LAMP_SPOTS = [[8, 7], [12, 7], [3, 7]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });
    TALL_GRASS_SPOTS = [[2, 5], [7, 4], [13, 4], [5, 12], [12, 12], [15, 12]];
  } else if (area === 'mountain') {
    // 山（鉱山＆温泉：南＝森林）
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        staticMap[y][x] = 'mountain';
      }
    }
    // 南出口（森林へ）から鉱山・温泉へ登る山道
    for (let y = 5; y <= 15; y++) {
      for (let x = 9; x <= 11; x++) staticMap[y][x] = 'path';
    }
    for (let x = 6; x <= 13; x++) {
      staticMap[6][x] = 'path';
      staticMap[7][x] = 'path';
    }
    // 鉱山洞窟（x=11..12, y=3..4）＆ そよかぜ温泉（x=6..7, y=3..4）
    for (let y = 3; y <= 4; y++) {
      for (let x = 11; x <= 12; x++) staticMap[y][x] = 'mine';
    }
    if (projects.hotspring) {
      for (let y = 3; y <= 4; y++) {
        for (let x = 6; x <= 7; x++) staticMap[y][x] = 'hotspring';
      }
    } else {
      staticMap[4][6] = 'rock';
      staticMap[4][7] = 'rock';
    }
    // 岩山の岩と高山樹
    [[2, 2], [4, 3], [15, 2], [17, 4], [3, 9], [16, 9], [4, 12], [15, 12]].forEach(([rx, ry]) => {
      staticMap[ry][rx] = 'rock';
    });
    [[2, 6], [17, 6], [2, 13], [17, 13]].forEach(([tx, ty]) => {
      staticMap[ty][tx] = 'tree';
    });
    LAMP_SPOTS = [[8, 5], [13, 5], [8, 12], [12, 12]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'mountain') staticMap[ly][lx] = 'lamp';
    });
  } else if (area === 'secret_woods') {
    // 秘密の森（未開の秘境：西＝森林）
    for (let y = 6; y <= 8; y++) {
      for (let x = 0; x <= 6; x++) staticMap[y][x] = 'path';
    }
    // 中央の神秘の湖（x=8..12, y=5..9）
    for (let y = 5; y <= 9; y++) {
      for (let x = 8; x <= 12; x++) staticMap[y][x] = 'water';
    }
    staticMap[7][7] = 'pier';
    staticMap[7][8] = 'pier';
    // 秘境の古木と巨岩
    [[2, 2], [4, 2], [6, 3], [13, 2], [15, 3], [14, 6], [15, 9],
     [2, 11], [4, 13], [7, 12], [11, 13], [14, 12], [15, 13]].forEach(([tx, ty]) => {
      staticMap[ty][tx] = 'tree';
    });
    [[5, 10], [13, 10], [6, 4]].forEach(([rx, ry]) => {
      staticMap[ry][rx] = 'rock';
    });
    LAMP_SPOTS = [[6, 5], [6, 9]];
    LAMP_SPOTS.forEach(([lx, ly]) => {
      if (staticMap[ly] && staticMap[ly][lx] === 'grass') staticMap[ly][lx] = 'lamp';
    });
    TALL_GRASS_SPOTS = [[3, 4], [4, 10], [9, 3], [13, 4], [9, 11], [13, 11]];
  }
}

function getMapBounds() {
  return isIndoors() ? { w: HOUSE_W, h: HOUSE_H } : { w: MAP_W, h: MAP_H };
}

function getVarietyById(vid, fallbackCropId = null) {
  if (typeof state !== 'undefined' && state && state.varieties && vid && state.varieties[vid]) {
    return state.varieties[vid];
  }
  if (fallbackCropId) {
    const activeId = typeof state !== 'undefined' && state && state.activeVariety && state.activeVariety[fallbackCropId];
    if (activeId && state.varieties && state.varieties[activeId]) return state.varieties[activeId];
    if (D.INITIAL_VARIETIES && D.INITIAL_VARIETIES[fallbackCropId]) return D.INITIAL_VARIETIES[fallbackCropId];
  }
  return null;
}

function getActiveVarietyForCrop(cropId) {
  const activeId = typeof state !== 'undefined' && state && state.activeVariety && state.activeVariety[cropId];
  return getVarietyById(activeId, cropId);
}

function getPlotVariety(plot) {
  if (!plot || !plot.crop) return null;
  return getVarietyById(plot.crop.varietyId, plot.crop.id);
}

function getPlotCropDays(plot) {
  if (!plot || !plot.crop) return 1;
  const v = getPlotVariety(plot);
  if (v && v.traits && Number.isFinite(v.traits.days)) return Math.max(1, v.traits.days);
  const def = D.CROPS && D.CROPS[plot.crop.id];
  return def ? def.days : 1;
}

function isFarmZone(x, y) {
  if (!isFarmArea()) return false;
  if (!staticMap[y] || staticMap[y][x] !== 'grass') return false;
  if (state.projects.field) {
    return x >= 2 && x <= 14 && y >= 6 && y <= 21;
  }
  return x >= 2 && x <= 12 && y >= 6 && y <= 15;
}

function isFarmable(x, y) {
  if (!isFarmZone(x, y)) return false;
  if (state.debris && state.debris[`${x},${y}`]) return false;
  if (state.placedProps && state.placedProps[`${x},${y}`]) return false;
  return true;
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
  if (t !== 'grass' && t !== 'path' && t !== 'bridge' && t !== 'pier' && t !== 'plaza' && t !== 'sand' && t !== 'mountain') return true;
  if (isFarmArea()) {
    const deb = state.debris && state.debris[`${x},${y}`];
    if (deb && deb !== 'weed') return true;
    const pp = state.placedProps && state.placedProps[`${x},${y}`];
    if (pp === 'wood_fence' || pp === 'stone_fence') return true;
  }
  // Check villagers in the current area (skip if indoors at night)
  for (const v of getVillagersInCurrentArea()) {
    const vs = getVillagerState(v);
    if (vs.atHome) continue;
    if (Math.floor(vs.x / TILE) === x && Math.floor(vs.y / TILE) === y) return true;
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
  plots['6,7'].crop = { id: 'turnip', age: 2, sunPoints: 2, waterPoints: 2 };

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
    seeds: Object.fromEntries(D.CROP_IDS.map(id => [id, id === 'turnip' ? 5 : id === 'potato' ? 2 : 0])),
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
    debris: null, // null=未初期化、オブジェクトで開拓状況を保存
    scarecrows: {}, // { 'x,y': true }
    scarecrowBag: 0,
    placedProps: {}, // { 'x,y': 'wood_fence'|'stone_fence'|'wood_path'|'stone_path'|'torch' }
    propBag: { wood_fence: 0, stone_fence: 0, wood_path: 0, stone_path: 0, torch: 0 },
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
    dailyServices: {},
    fishingBuff: false,
    varieties: window.Varieties ? window.Varieties.createInitialVarieties() : {},
    activeVariety: window.Varieties ? window.Varieties.createInitialActiveMap() : {},
    varietySeeds: {},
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
    story: {
      openingSeen: false,
      chapter: 1,
      completedChapters: {},
      metVillagers: {},
      revealedFavorites: {},
      bannerDismissed: false
    },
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
  showInfoSuite: true,
  hd2d: true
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
      if (typeof p.hd2d === 'boolean') appSettings.hd2d = p.hd2d;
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

// エリア別の住人配置（仕事時間 09:00〜17:00 とプライベート時間 06:00〜09:00 / 17:00〜20:00）
const AREA_VILLAGER_SPOTS = {
  goran:     { work: { area: 'town1',      tx: 3,  ty: 6, dir: 'down' }, off: { area: 'meadow_hub', tx: 7,  ty: 7,  dir: 'down' } },
  chen:      { work: { area: 'town1',      tx: 8,  ty: 6, dir: 'down' }, off: { area: 'town1',      tx: 10, ty: 10, dir: 'down' } },
  mirabelle: { work: { area: 'meadow_hub', tx: 9,  ty: 7, dir: 'down' }, off: { area: 'grassland',  tx: 9,  ty: 7,  dir: 'down' } },
  lily:      { work: { area: 'beach',      tx: 11, ty: 7, dir: 'down' }, off: { area: 'town1',      tx: 13, ty: 6,  dir: 'down' } },
  lilia:     { work: { area: 'town2',      tx: 5,  ty: 6, dir: 'down' }, off: { area: 'forest',     tx: 7,  ty: 8,  dir: 'down', req: 'bridge' } },
  ren:       { work: { area: 'town2',      tx: 14, ty: 6, dir: 'down' }, off: { area: 'mountain',   tx: 10, ty: 7,  dir: 'down', req: 'bridge' } }
};

function isVillagerWorking(v, mins = (typeof state !== 'undefined' && state ? state.timeMinutes : 600)) {
  if (typeof state !== 'undefined' && state && state.weather === 'storm') return false;
  return mins >= 540 && mins < 1020; // 09:00〜17:00
}

function getVillagerSpot(v, mins = (typeof state !== 'undefined' && state ? state.timeMinutes : 600)) {
  const entry = AREA_VILLAGER_SPOTS[v.id];
  if (!entry) return { area: 'town1', tx: v.tx || 8, ty: v.ty || 6, dir: 'down' };
  const working = isVillagerWorking(v, mins);
  const target = working ? entry.work : entry.off;
  if (target.req && !(typeof state !== 'undefined' && state && state.projects && state.projects[target.req])) {
    return entry.work;
  }
  return target;
}

function getVillagerArea(v) {
  return getVillagerSpot(v).area;
}

function getVillagersInCurrentArea() {
  const area = getCurrentArea();
  if (area === 'house') return [];
  return getActiveVillagers().filter(v => getVillagerArea(v) === area);
}

// 住人のランタイム位置・向き・歩行アニメ状態（セーブ形式は変更しない）
const villagerStates = {};
function getVillagerTargetSpot(v, mins) {
  const sp = getVillagerSpot(v, mins);
  const shift = (mins >= 660 && mins < 960) ? 1 : 0;
  return { tx: sp.tx + shift, ty: sp.ty, dir: sp.dir || 'down' };
}
function getVillagerState(v) {
  let vs = villagerStates[v.id];
  if (!vs) {
    const mins = state.timeMinutes || 360;
    const spot = getVillagerTargetSpot(v, mins);
    vs = {
      x: spot.tx * TILE + TILE / 2,
      y: spot.ty * TILE + TILE / 2,
      dir: spot.dir || 'down',
      walkTime: 0,
      moving: false,
      talkHold: 0,
      atHome: mins >= 1200
    };
    villagerStates[v.id] = vs;
  }
  return vs;
}
function resetVillagerStates() {
  Object.keys(villagerStates).forEach(k => delete villagerStates[k]);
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
    let offsets;
    if (kind === 'iridium_sprinkler') {
      offsets = [];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx !== 0 || dy !== 0) offsets.push([dx, dy]);
        }
      }
    } else if (kind === 'quality_sprinkler') {
      offsets = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
    } else {
      offsets = [[0,-1],[-1,0],[1,0],[0,1]];
    }
    offsets.forEach(([dx, dy]) => {
      const pk = `${sx + dx},${sy + dy}`;
      if (state.plots[pk] && state.plots[pk].tilled) {
        state.plots[pk].watered = true;
      }
    });
  });
}

function isProtectedByScarecrow(tx, ty) {
  return Object.keys(state.scarecrows || {}).some(k => {
    const [sx, sy] = k.split(',').map(Number);
    return Math.hypot(tx - sx, ty - sy) <= 6.2;
  });
}

// 長押しチャージのランタイム状態（セーブ不要）
const toolCharge = { active: false, time: 0, level: 0 };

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

// スタバレ風：牧場の未開拓オブジェクト（雑草・小枝・小石・切り株）の初期配置＆毎朝の自然発生
function spawnFarmDebris(count, includeStumps = false) {
  if (!state.debris || typeof state.debris !== 'object') state.debris = {};
  const existing = Object.keys(state.debris).length;
  const maxDebris = state.projects.field ? 48 : 30;
  let toAdd = Math.min(count, Math.max(0, maxDebris - existing));
  if (toAdd <= 0) return;
  const candidates = [];
  const minX = 2;
  const maxX = state.projects.field ? 14 : 12;
  const maxY = state.projects.field ? 21 : 15;
  for (let y = 6; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      // 主人公の初期位置と初期カブ畑の周りは空けておく
      if (x >= 5 && x <= 7 && y >= 6 && y <= 9) continue;
      const key = `${x},${y}`;
      if (staticMap[y] && staticMap[y][x] === 'grass' && !state.plots[key] && !state.debris[key] && !(state.sprinklers && state.sprinklers[key])) {
        candidates.push(key);
      }
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  let stumpsLeft = includeStumps ? 3 : 0;
  for (let i = 0; i < Math.min(toAdd, candidates.length); i++) {
    const r = Math.random();
    let kind;
    if (stumpsLeft > 0 && r < 0.16) { kind = 'stump'; stumpsLeft--; }
    else if (r < 0.48) kind = 'weed';
    else if (r < 0.76) kind = 'twig';
    else kind = 'stone';
    state.debris[candidates[i]] = kind;
  }
}

// メインシナリオ各章の達成判定（sanitizeState の既存セーブ引き継ぎと checkStoryProgress で共用）
function isStoryChapterConditionMet(chId, targetState) {
  const s = targetState || state;
  if (!s) return false;
  const st = s.story || {};
  const metCount = Object.keys(st.metVillagers || {}).length;
  const devDone = Object.values(s.projects || {}).filter(Boolean).length;
  const bundleDone = Object.values(s.bundleCompleted || {}).filter(Boolean).length;
  const maxHeart = Math.max(0, ...Object.values(s.hearts || {}).map(h => Math.floor(h || 0)));
  if (chId === 1) {
    const hasPendingShip = Object.values(s.shippedToday || {}).some(q => (Number(q) || 0) > 0);
    const shippedOrEarned = hasPendingShip || (s.stats && s.stats.totalEarned > 0);
    return (s.stats && s.stats.harvests > 0) && shippedOrEarned && metCount >= 1;
  }
  if (chId === 2) return !!(s.projects && s.projects.bridge);
  if (chId === 3) return bundleDone >= 1 || !!(s.projects && s.projects.secret_woods);
  if (chId === 4) return maxHeart >= 3 || (s.festivalDoneSeason != null && s.festivalDoneSeason >= 0);
  if (chId === 5) return devDone >= 5;
  return false;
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
  merged.dailyServices = (parsed.dailyServices && typeof parsed.dailyServices === 'object' && !Array.isArray(parsed.dailyServices)) ? Object.assign({}, parsed.dailyServices) : {};
  merged.fishingBuff = !!parsed.fishingBuff;
  // 品種データ（既存セーブには全9作物の初期品種を補完し、保存済み品種も形質範囲内へ正規化）
  const baseVarieties = window.Varieties ? window.Varieties.createInitialVarieties() : {};
  const mergedVarieties = Object.assign({}, baseVarieties);
  if (parsed.varieties && typeof parsed.varieties === 'object' && !Array.isArray(parsed.varieties)) {
    Object.keys(parsed.varieties).forEach(vid => {
      const rawV = parsed.varieties[vid];
      if (!rawV || typeof rawV !== 'object') return;
      const cleanV = window.Varieties ? window.Varieties.sanitizeVariety(Object.assign({ id: vid }, rawV), rawV.cropId) : rawV;
      if (cleanV && cleanV.id) mergedVarieties[cleanV.id] = cleanV;
    });
  }
  merged.varieties = mergedVarieties;
  const baseActive = window.Varieties ? window.Varieties.createInitialActiveMap() : {};
  const parsedActive = (parsed.activeVariety && typeof parsed.activeVariety === 'object' && !Array.isArray(parsed.activeVariety)) ? parsed.activeVariety : {};
  const mergedActive = Object.assign({}, baseActive);
  Object.keys(baseActive).forEach(cropId => {
    const candidateId = parsedActive[cropId];
    if (candidateId && mergedVarieties[candidateId] && mergedVarieties[candidateId].cropId === cropId) {
      mergedActive[cropId] = candidateId;
    }
  });
  merged.activeVariety = mergedActive;
  const mergedVarSeeds = {};
  if (parsed.varietySeeds && typeof parsed.varietySeeds === 'object' && !Array.isArray(parsed.varietySeeds)) {
    Object.keys(parsed.varietySeeds).forEach(vid => {
      const cnt = Math.floor(Number(parsed.varietySeeds[vid]) || 0);
      if (cnt > 0 && mergedVarieties[vid]) mergedVarSeeds[vid] = cnt;
    });
  }
  merged.varietySeeds = mergedVarSeeds;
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
  const ps = (parsed.story && typeof parsed.story === 'object') ? parsed.story : null;
  if (ps) {
    merged.story = {
      openingSeen: !!ps.openingSeen,
      chapter: typeof ps.chapter === 'number' ? Math.max(1, Math.min(6, Math.floor(ps.chapter))) : 1,
      completedChapters: Object.assign({}, ps.completedChapters || {}),
      metVillagers: Object.assign({}, ps.metVillagers || {}),
      revealedFavorites: Object.assign({}, ps.revealedFavorites || {}),
      bannerDismissed: !!ps.bannerDismissed
    };
  } else {
    // 既存セーブ（story未定義）からの後方互換マイグレーション
    const metVillagers = {};
    const revealedFavorites = {};
    Object.keys(merged.hearts || {}).forEach(vid => {
      const hv = Number(merged.hearts[vid]) || 0;
      if (hv > 0) metVillagers[vid] = true;
      const hFloor = Math.floor(hv);
      const vDef = D.VILLAGERS && D.VILLAGERS[vid];
      if (hFloor > 0 && vDef && Array.isArray(vDef.favorites)) {
        revealedFavorites[vid] = vDef.favorites.slice(0, hFloor);
      }
    });
    const hasProgress = (merged.day || 1) > 1
      || (merged.seasonIndex || 0) > 0
      || (merged.year || 1) > 1
      || (merged.stats && merged.stats.harvests > 0)
      || Object.keys(metVillagers).length > 0
      || Object.values(merged.projects || {}).some(Boolean);
    merged.story = {
      openingSeen: hasProgress,
      chapter: 1,
      completedChapters: {},
      metVillagers,
      revealedFavorites,
      bannerDismissed: false
    };
    const totalChapters = Array.isArray(D.STORY_CHAPTERS) ? D.STORY_CHAPTERS.length : 5;
    for (let chId = 1; chId <= totalChapters; chId++) {
      if (isStoryChapterConditionMet(chId, merged)) {
        merged.story.completedChapters[chId] = true;
        merged.story.chapter = chId + 1;
      } else {
        break;
      }
    }
  }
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
  if (!merged.scarecrows || typeof merged.scarecrows !== 'object') merged.scarecrows = {};
  if (typeof merged.scarecrowBag !== 'number') merged.scarecrowBag = 0;
  if (!merged.placedProps || typeof merged.placedProps !== 'object') merged.placedProps = {};
  merged.propBag = Object.assign({ wood_fence: 0, stone_fence: 0, wood_path: 0, stone_path: 0, torch: 0 }, merged.propBag || {});
  if (merged.sprinklerBag && typeof merged.sprinklerBag.iridium_sprinkler !== 'number') merged.sprinklerBag.iridium_sprinkler = 0;
  if (merged.debris !== null && (typeof merged.debris !== 'object' || Array.isArray(merged.debris))) merged.debris = null;
  if (!Array.isArray(merged.animals)) merged.animals = [];
  if (typeof merged.fullness !== 'number' || Number.isNaN(merged.fullness)) merged.fullness = MAX_FULLNESS;
  if (typeof merged.stamina !== 'number' || Number.isNaN(merged.stamina)) merged.stamina = MAX_STAMINA;
  if (typeof merged.gold !== 'number' || Number.isNaN(merged.gold)) merged.gold = 300;
  if (typeof merged.feed !== 'number') merged.feed = 5;
  if (!AREA_META[merged.location]) merged.location = 'farm';
  if (typeof merged.player.x !== 'number' || typeof merged.player.y !== 'number') {
    merged.player = init.player;
  }
  if (merged.location === 'house') {
    merged.player.x = Math.max(1.5 * TILE, Math.min((HOUSE_W - 1.5) * TILE, merged.player.x));
    merged.player.y = Math.max(2.5 * TILE, Math.min((HOUSE_H - 1.2) * TILE, merged.player.y));
  } else {
    const am = AREA_META[merged.location] || AREA_META.farm;
    merged.player.x = Math.max(1.2 * TILE, Math.min((am.w - 1.5) * TILE, merged.player.x));
    merged.player.y = Math.max(1.2 * TILE, Math.min((am.h - 1.5) * TILE, merged.player.y));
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
  resetVillagerStates();
  setActiveSlot(slotIdx);
  try {
    const raw = getSlotRaw(activeSlot);
    if (!raw) {
      state = createInitialState();
      rebuildMap(state.projects, !!(state.autoChest && state.autoChest.unlocked));
      spawnDailyHerbs();
      state.debris = {};
      spawnFarmDebris(18, true);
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
  if (state.debris === null) { state.debris = {}; spawnFarmDebris(18, true); }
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
const droppedItems = [];
const cameraShake = { time: 0, maxTime: 0.14, power: 0 };
let hitStopTimer = 0;
const raindrops = Array.from({ length: 56 }, () => ({
  x: Math.random() * 600,
  y: Math.random() * 600,
  speed: 190 + Math.random() * 100
}));

// Stardew-style ambient seasonal particles (petals, fireflies, leaves, snow)
const ambientParticles = Array.from({ length: 16 }, () => ({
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

// スタバレ風のヒットストップ＆カメラ微振動（fastAnim時は控えめに）
function triggerImpact(power = 1.6, shakeDur = 0.12, hitStop = 0.026) {
  const fast = typeof appSettings !== 'undefined' && appSettings && appSettings.fastAnim;
  const p = fast ? power * 0.6 : power;
  if (p >= cameraShake.power || cameraShake.time <= 0) {
    cameraShake.power = p;
    cameraShake.time = shakeDur;
    cameraShake.maxTime = shakeDur;
  }
  if (!fast && hitStop > hitStopTimer) {
    hitStopTimer = hitStop;
  }
}

// スタバレ風の「ポンッと跳ねて主人公へ吸い込まれる」ドロップ演出
function spawnDroppedItem(wx, wy, itemId, opts = {}) {
  const count = Math.max(1, Math.min(5, opts.count || 1));
  const def = (window.GameData && window.GameData.getItemDef) ? window.GameData.getItemDef(itemId) : null;
  const emoji = opts.emoji || (def && def.emoji) || '✨';
  const color = opts.color || '#fde047';
  const variety = opts.variety || null;
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const spd = 16 + Math.random() * 22;
    droppedItems.push({
      x: wx + (Math.random() - 0.5) * 4,
      y: wy + (Math.random() - 0.5) * 3,
      z: 3 + Math.random() * 3,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.45,
      vz: 48 + Math.random() * 24,
      bounced: false,
      age: 0,
      magnetDelay: 0.24 + i * 0.055,
      itemId,
      variety,
      emoji,
      color
    });
  }
}
