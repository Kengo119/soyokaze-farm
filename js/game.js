// そよかぜ島: アクション制御・日送り・HUD更新・入力・メインループ (js/game.js)
'use strict';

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
  // 長押しチャージ：Lv2(0.85s)=3×3一括、Lv1(0.35s)=正面1×3直線
  if (toolCharge.active && toolCharge.level >= 2) {
    const tiles = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = c.tx + dx, ny = c.ty + dy;
        if (nx >= 0 && ny >= 0 && nx < MAP_W && ny < MAP_H) tiles.push({ tx: nx, ty: ny });
      }
    }
    return tiles;
  }
  if (toolCharge.active && toolCharge.level === 1) {
    const d = state.player.dir;
    const dx = d === 'right' ? 1 : d === 'left' ? -1 : 0;
    const dy = d === 'down' ? 1 : d === 'up' ? -1 : 0;
    return [0, 1, 2].map(i => ({ tx: c.tx + dx * i, ty: c.ty + dy * i }))
      .filter(t => t.tx >= 0 && t.ty >= 0 && t.tx < MAP_W && t.ty < MAP_H);
  }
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
  if (!isFarmArea() || !state.dog) return false;
  return Math.hypot(state.dog.x - (tx * TILE + 8), state.dog.y - (ty * TILE + 8)) < 15;
}

function findAnimalNear(tx, ty) {
  if (!isFarmArea()) return null;
  const cx = tx * TILE + TILE / 2;
  const cy = ty * TILE + TILE / 2;
  return state.animals.find(a => Math.hypot(a.x - cx, a.y - cy) < 16) || null;
}

function findVillagerAt(tx, ty) {
  const cx = tx * TILE + TILE / 2;
  const cy = ty * TILE + TILE / 2;
  return getVillagersInCurrentArea().find(v => {
    const vs = getVillagerState(v);
    if (vs.atHome) return false;
    return Math.hypot(vs.x - cx, vs.y - cy) < 15;
  }) || null;
}

function faceVillagerTowardPlayer(v) {
  const vs = getVillagerState(v);
  const dx = state.player.x - vs.x;
  const dy = state.player.y - vs.y;
  if (Math.abs(dx) > Math.abs(dy)) {
    vs.dir = dx >= 0 ? 'right' : 'left';
  } else {
    vs.dir = dy >= 0 ? 'down' : 'up';
  }
  vs.moving = false;
  vs.talkHold = 3.0;
}

function findHerbAt(tx, ty) {
  if (!isFarmArea()) return null;
  return state.herbs.find(h => h.tx === tx && h.ty === ty) || null;
}

// --- わが家 入室・退室・エリア移動フェード遷移（Fast Animations対応） ---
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
      rebuildMap(state.projects, !!(state.autoChest && state.autoChest.unlocked));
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

function travelToArea(areaId, spawnTx, spawnTy, dir = 'down') {
  if (isTransitioning || isSleeping || modalOpen) return;
  if (!AREA_META[areaId] || areaId === 'house') return;
  isTransitioning = true;
  tapTarget = null;
  endFishing();
  SoundFX.click();
  const dur = appSettings.fastAnim ? 55 : 150;
  elFadeCurtain.classList.add('active');
  setTimeout(() => {
    try {
      state.location = areaId;
      rebuildMap(state.projects, !!(state.autoChest && state.autoChest.unlocked));
      resetVillagerStates();
      state.player.x = spawnTx * TILE;
      state.player.y = spawnTy * TILE;
      state.player.dir = dir;
      saveState();
      updateHUD();
      updateContextUI();
      showToast(`${AREA_META[areaId].name} へ移動した！`);
    } finally {
      elFadeCurtain.classList.remove('active');
      setTimeout(() => { isTransitioning = false; }, appSettings.fastAnim ? 45 : 140);
    }
  }, dur);
}

// AutoToolSelect（目の前のマスに応じて最適な道具を判定）
function resolveAutoTool(tx, ty) {
  if (!appSettings.autoTool || !isFarmArea()) return state.tool;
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
  if (villager) {
    const working = isVillagerWorking(villager);
    return {
      type: 'villager',
      villager,
      icon: working ? '💼' : '💬',
      label: working ? villager.role : 'はなす',
      hint: working
        ? `${villager.name}（${villager.role}・営業中）：役割サービスを利用する`
        : `${villager.name}（${villager.role}・プライベート）：話す・プレゼント`
    };
  }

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
  if (t === 'door') return { type: 'enter_house', icon: '🚪', label: '家に入る', hint: 'わが家：中に入ってテレビ・料理・模様替え・ベッド！' };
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
    if (isFarmArea() && state.projects.fish_pond && tx >= 13 && tx <= 14 && ty >= 12 && ty <= 13) {
      const fp = state.fishPond || {};
      return {
        type: 'fish_pond', icon: '🐟', label: '養殖池',
        hint: fp.fishId ? `🐟 養殖池（${D.ITEMS[fp.fishId].name}×${fp.count}）${fp.productQty > 0 ? '：副産物あり！' : ''}` : '🐟 魚の養殖池：釣った魚を入れて増殖＆副産物を生産！'
      };
    }
    const oceanSpot = getCurrentArea() === 'beach' || tx >= 20 || ty >= MAP_H - 3;
    return { type: 'fish', isOcean: oceanSpot, icon: '🎣', label: 'つり', hint: oceanSpot ? '海辺の桟橋：大物を狙って釣りをする！' : '池・川：タイミングよく魚を釣る！' };
  }

  if (!isFarmArea()) return null;

  // 4a. Farm Debris (weed, twig, stone, stump — Stardew clearing!)
  const debKind = state.debris && state.debris[`${tx},${ty}`];
  if (debKind) {
    const info = {
      weed:  { icon: '🌿', label: '刈る', hint: '雑草：カマで刈って「せんい」を手に入れよう（体力消費なし）' },
      twig:  { icon: '🪵', label: '割る', hint: '小枝：オノで割って「木材」を手に入れよう（体力-1）' },
      stone: { icon: '🪨', label: '砕く', hint: '小石：ツルハシで砕いて「石材」を手に入れよう（体力-1）' },
      stump: { icon: '🪓', label: '伐る', hint: '切り株：オノで伐って「木材×3」を手に入れよう（体力-2）' }
    }[debKind];
    if (info) return { type: 'debris', kind: debKind, icon: info.icon, label: info.label, hint: info.hint };
  }

  // 4b-00. Placed Farm Prop (fence / path / torch — tap to pick up)
  if (state.placedProps && state.placedProps[`${tx},${ty}`]) {
    const pk = state.placedProps[`${tx},${ty}`];
    const pDef = D.CRAFTS[pk];
    return { type: 'pickup_prop', propKind: pk, icon: pDef ? pDef.emoji : '🪵', label: '回収', hint: `${pDef ? pDef.name.replace(/\s*\(.*\)/, '') : '設置物'}：タップで回収できます` };
  }

  // 4b-0. Placed Scarecrow (tap to pick up back to bag)
  if (state.scarecrows && state.scarecrows[`${tx},${ty}`]) {
    return { type: 'pickup_scarecrow', icon: '🎃', label: '回収', hint: 'カカシ：半径6マスの作物をカラスから守る（タップで回収）' };
  }

  // 4b. Placed Sprinkler (tap to pick up back to bag, farm area only)
  if (isFarmArea() && state.sprinklers && state.sprinklers[`${tx},${ty}`]) {
    const spKind = state.sprinklers[`${tx},${ty}`];
    const spDef = D.CRAFTS[spKind];
    return { type: 'pickup_sprinkler', spKind, icon: spDef ? spDef.emoji : '💦', label: '回収', hint: `${spDef ? spDef.name : 'スプリンクラー'}：毎朝周囲を自動水やり（タップで回収）` };
  }

  // 5. Ripe Crop (farm area only)
  const plot = isFarmArea() ? state.plots[`${tx},${ty}`] : null;
  if (plot && plot.crop) {
    const def = D.CROPS[plot.crop.id];
    const cropDays = getPlotCropDays(plot);
    if (def && plot.crop.age >= cropDays) {
      const v = getPlotVariety(plot);
      const vName = v ? v.name : def.name;
      return { type: 'harvest', icon: '🧺', label: 'しゅうかく', hint: `${vName}が育った！収穫しよう（品種の種も入手）` };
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
    elActionLabel.textContent = fishing.phase === 'bite' ? 'ひく！！' : fishing.phase === 'reel' ? '長押し▲' : 'まつ…';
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

  // UI Info Suite 2: 未成熟作物の残り日数＆水やり状況をさりげなく表示（牧場のみ）
  const plot = isFarmArea() ? state.plots[`${f.tx},${f.ty}`] : null;
  if (plot && plot.crop) {
    const def = D.CROPS[plot.crop.id];
    if (def) {
      const v = getPlotVariety(plot);
      const vName = v ? v.name : def.name;
      const rem = Math.max(1, getPlotCropDays(plot) - plot.crop.age);
      elContextPrompt.textContent = `🌱 ${vName}：収穫まであと${rem}日（${plot.watered ? '💧水やり済' : '乾き'}）`;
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

function startFishingReel() {
  if (!fishing) return;
  const luck = getLuckBonus();
  const isAngler = state.professions && state.professions.fishing === 'angler';
  const anglerBonus = (isAngler ? 0.18 : 0) + (state.companionId === 'lily' ? 0.15 : 0) + (state.fishingBuff ? 0.20 : 0);
  const pool = fishing.isOcean
    ? (Math.random() < 0.28 + luck + anglerBonus ? ['maguro', 'tai'] : ['tai', 'tai', 'maguro', 'funa'])
    : (Math.random() < 0.25 + luck + anglerBonus ? ['tai', 'funa'] : ['funa', 'funa', 'tai']);
  const fishId = pool[Math.floor(Math.random() * pool.length)];
  const diffMap = {
    funa:   { speed: 0.42, intervalMin: 1.05, intervalMax: 1.75, jitter: 0.28 },
    tai:    { speed: 0.68, intervalMin: 0.72, intervalMax: 1.35, jitter: 0.45 },
    maguro: { speed: 0.94, intervalMin: 0.55, intervalMax: 1.05, jitter: 0.62 }
  };
  const diff = diffMap[fishId] || diffMap.funa;
  const fishLv = (typeof getSkillLevel === 'function') ? getSkillLevel('fishing') : 0;
  const barH = Math.min(0.40, 0.27 + fishLv * 0.015 + (isAngler ? 0.04 : 0) + (state.fishingBuff ? 0.04 : 0));
  const hasTreasure = Math.random() < (0.28 + Math.max(0, luck) * 0.35);

  fishing.phase = 'reel';
  fishing.fishId = fishId;
  fishing.diff = diff;
  fishing.barPos = 0.22;
  fishing.barVel = 0;
  fishing.barH = barH;
  fishing.fishPos = 0.35;
  fishing.fishTarget = 0.2 + Math.random() * 0.6;
  fishing.fishMoveTimer = 0.65;
  fishing.progress = 0.28;
  fishing.holding = false;
  fishing.onFish = true;
  fishing.offTime = 0;
  fishing.reelSfxTimer = 0;
  fishing.treasure = hasTreasure ? { pos: 0.18 + Math.random() * 0.64, progress: 0, caught: false } : null;

  SoundFX.click();
  elFishingBanner.textContent = hasTreasure
    ? '🎣 長押しで上昇！魚を枠内にキープ（🎁宝箱あり）'
    : '🎣 長押しで上昇！魚を緑枠内にキープしよう！';
  elFishingBanner.classList.remove('bite');
  updateContextUI();
}

function completeFishingCatch() {
  if (!fishing) return;
  const luck = getLuckBonus();
  const isAngler = state.professions && state.professions.fishing === 'angler';
  const anglerBonus = (isAngler ? 0.18 : 0) + (state.companionId === 'lily' ? 0.15 : 0) + (state.fishingBuff ? 0.20 : 0);
  const fishId = fishing.fishId || 'funa';
  const isPerfect = (fishing.offTime || 0) < 0.22;
  const qRoll = Math.random() + (state.wonderfuls.yellow ? 0.2 : 0) + luck * 0.5 + anglerBonus;
  let quality = qRoll > 0.85 ? 3 : qRoll > 0.45 ? 2 : 1;
  if (isPerfect && quality < 3) quality++;
  const isShiny = Math.random() < (0.05 + Math.max(0, luck) * 0.12);
  const key = makeItemKey(fishId, quality, isShiny);
  state.bag[key] = (state.bag[key] || 0) + 1;
  recordDiscovery(fishId);
  if (isShiny) {
    if (!state.shinyDiscovered) state.shinyDiscovered = {};
    state.shinyDiscovered[fishId] = true;
  }
  state.stats.fishCaught = (state.stats.fishCaught || 0) + 1;
  addSkillXp('fishing', isPerfect ? 20 : 12);

  // 宝箱ボーナス回収！
  let treasureMsg = '';
  if (fishing.treasure && fishing.treasure.caught) {
    const tPool = ['copper_ore', 'silver_ore', 'gold_ore', 'pearl', 'diamond'];
    const tId = Math.random() < 0.14 ? 'diamond' : Math.random() < 0.28 ? 'pearl' : tPool[Math.floor(Math.random() * 3)];
    const tk = makeItemKey(tId, 1);
    state.bag[tk] = (state.bag[tk] || 0) + 1;
    recordDiscovery(tId);
    const tDef = D.getItemDef(tId);
    treasureMsg = ` ＋ 🎁宝箱から「${tDef ? tDef.name : tId}」！`;
    spawnDroppedItem(fishing.wx, fishing.wy, tId, { count: 1, color: '#fbbf24' });
  }

  const def = D.ITEMS[fishId];
  const qInfo = D.QUALITIES[quality];
  if (isShiny || isPerfect || treasureMsg) SoundFX.fanfare();
  else SoundFX.harvest();
  triggerImpact(isPerfect ? 2.0 : 1.4, 0.12, 0.025);
  spawnDroppedItem(fishing.wx, fishing.wy, fishId, { count: 1, color: isShiny ? '#f472b6' : qInfo.color });
  spawnParticles(fishing.wx, fishing.wy, isShiny ? '#f472b6' : qInfo.color, isShiny ? 24 : 16);
  const perfTag = isPerfect ? '✨パーフェクト！' : '';
  spawnFloatText(fishing.wx, fishing.wy - 8, isShiny ? `🌈 色違い${def.name}！！` : `${perfTag}🎣 ${qInfo.stars} ${def.name}！`, isShiny ? '#f472b6' : qInfo.color);
  showToast((isShiny ? `🌈 超レア！虹色の「${def.name}」を釣り上げた！` : `${perfTag}${qInfo.stars} ${def.name} を釣り上げた！`) + treasureMsg);
  endFishing();
  updateHUD();
  saveState();
}

function handleFishingTap() {
  if (!fishing) return;
  if (fishing.phase === 'wait') {
    SoundFX.error();
    showToast('早すぎた！魚が逃げちゃった…');
    endFishing();
    return;
  }
  if (fishing.phase === 'bite') {
    startFishingReel();
    return;
  }
  // reel 中のタップ開始は holding=true で処理される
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
  const v = getPlotVariety(plot);
  if (v && v.traits && Number.isFinite(v.traits.sweetness)) {
    score += (v.traits.sweetness - 50) * 0.25;
  }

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
      faceVillagerTowardPlayer(ctxInfo.villager);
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
        triggerImpact(1.1, 0.09, 0.018);
        spawnDroppedItem(a.x, a.y, aDef.product, { color: '#fde047', count: 1 });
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
      triggerImpact(isShiny ? 2.0 : 1.1, 0.10, 0.02);
      spawnDroppedItem(wx, wy, h.id, { count: qty, color: isShiny ? '#f472b6' : '#6ee7b7' });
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
    if (ctxInfo.type === 'debris') {
      const kind = ctxInfo.kind;
      const cost = kind === 'weed' ? 0 : kind === 'stump' ? 2 : 1;
      if (cost > 0 && state.stamina < cost) {
        SoundFX.error();
        showToast('体力が足りないよ！何か食べよう');
        return;
      }
      if (cost > 0) state.stamina = Math.max(0, state.stamina - cost);
      delete state.debris[`${tx},${ty}`];
      actionSwing = 0.22;
      actionSwingTool = 'hoe';
      SoundFX.hoe();
      triggerImpact(kind === 'stump' ? 2.6 : kind === 'stone' ? 2.0 : 0.9, kind === 'stump' ? 0.16 : 0.11, kind === 'stump' ? 0.038 : 0.022);
      const dropMap = {
        weed:  { id: 'fiber', qty: 1, col: '#86efac', label: 'せんい' },
        twig:  { id: 'wood',  qty: 1, col: '#d6a16c', label: '木材' },
        stone: { id: 'stone', qty: 1, col: '#cbd5e1', label: '石材' },
        stump: { id: 'wood',  qty: 3, col: '#b87b44', label: '木材' }
      }[kind];
      if (dropMap) {
        const bKey = makeItemKey(dropMap.id, 1);
        state.bag[bKey] = (state.bag[bKey] || 0) + dropMap.qty;
        spawnDroppedItem(wx, wy, dropMap.id, { count: dropMap.qty, color: dropMap.col });
        spawnParticles(wx, wy, dropMap.col, kind === 'stump' ? 14 : 9);
        spawnFloatText(wx, wy - 6, `+${dropMap.qty} ${dropMap.label}`, dropMap.col);
      }
      if (kind === 'weed' && Math.random() < 0.18) {
        const sIds = Object.values(D.CROPS).filter(c => c.seasons.includes(state.seasonIndex)).map(c => c.id);
        const sid = sIds[Math.floor(Math.random() * sIds.length)] || 'turnip';
        state.seeds[sid] = (state.seeds[sid] || 0) + 1;
        showToast(`🌿 雑草から「${D.CROPS[sid].name}の種」を見つけた！`);
      }
      if (typeof gainSkillXp === 'function') gainSkillXp('foraging', kind === 'stump' ? 8 : 3);
      updateHUD();
      saveState();
      return;
    }
    if (ctxInfo.type === 'pickup_prop') {
      const pk = ctxInfo.propKind;
      delete state.placedProps[`${tx},${ty}`];
      if (!state.propBag) state.propBag = {};
      state.propBag[pk] = (state.propBag[pk] || 0) + 1;
      SoundFX.click();
      spawnParticles(wx, wy, '#d6a16c', 8);
      showToast('📦 設置物を回収したよ！（🛠️クラフトから再設置できます）');
      updateHUD();
      saveState();
      return;
    }
    if (ctxInfo.type === 'pickup_scarecrow') {
      delete state.scarecrows[`${tx},${ty}`];
      state.scarecrowBag = (state.scarecrowBag || 0) + 1;
      SoundFX.click();
      spawnParticles(wx, wy, '#fde047', 8);
      showToast('🎃 カカシを回収したよ！（🛠️クラフトから再設置できます）');
      updateHUD();
      saveState();
      return;
    }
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
      const variety = getPlotVariety(plot);
      const cropDays = getPlotCropDays(plot);
      const yieldQty = (variety && variety.traits && Number.isFinite(variety.traits.yield)) ? Math.max(1, variety.traits.yield) : 1;
      const quality = rollHarvestQuality(plot);
      const qInfo = D.QUALITIES[quality];
      const val = D.getItemValue(def.id, quality, false, state.wonderfuls.yellow, state.professions);
      const itemKey = makeItemKey(def.id, quality);
      state.bag[itemKey] = (state.bag[itemKey] || 0) + yieldQty;
      if (variety && variety.id) {
        if (!state.varietySeeds) state.varietySeeds = {};
        state.varietySeeds[variety.id] = (state.varietySeeds[variety.id] || 0) + 1;
      }
      recordDiscovery(def.id);
      state.stats.harvests = (state.stats.harvests || 0) + yieldQty;
      if (quality === 3) state.stats.star3 = (state.stats.star3 || 0) + 1;
      addSkillXp('farming', 10);
      if (def.regrow > 0) {
        plot.crop.age = Math.max(0, cropDays - def.regrow);
        plot.crop.sunPoints = 2;
        plot.crop.waterPoints = 1;
      } else {
        plot.crop = null;
        plot.fertilized = false;
      }
      SoundFX.harvest();
      triggerImpact(quality >= 3 ? 1.8 : 1.3, 0.11, 0.024);
      spawnDroppedItem(wx, wy, def.id, { count: Math.min(5, yieldQty), color: qInfo.color, variety });
      spawnParticles(wx, wy, qInfo.color, quality === 3 ? 18 : 12);
      const vLabel = variety ? variety.name : def.name;
      const qtyTxt = yieldQty > 1 ? `×${yieldQty}` : '';
      spawnFloatText(wx, wy - 6, `${qInfo.stars} ${vLabel}${qtyTxt} (${val * yieldQty}G) +🌱種`, qInfo.color);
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
    triggerImpact(valid.length > 1 ? 1.9 : 1.2, 0.10, 0.02);
    updateHUD();
    saveState();
    return;
  }

  if (state.tool === 'water') {
    if (!isFarmArea()) { SoundFX.error(); showToast('水やりは牧場の畑でしよう！'); return; }
    if (state.water <= 0) {
      SoundFX.error();
      showToast('じょうろが空！牧場の井戸で水をくもう');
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
    if (!isFarmArea()) { SoundFX.error(); showToast('種まきは牧場の畑でしよう！'); return; }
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
    const activeVar = getActiveVarietyForCrop(seedId);
    state.seeds[seedId]--;
    plot.crop = { id: seedId, varietyId: activeVar ? activeVar.id : null, age: 0, sunPoints: 0, waterPoints: 0 };
    if (state.tutorial) state.tutorial.step2 = true;
    SoundFX.seed();
    spawnParticles(wx, wy, '#86efac', 8);
    spawnFloatText(wx, wy - 6, `${activeVar ? activeVar.name : def.name}の種`, '#bbf7d0');
    updateHUD();
    saveState();
    return;
  }

  if (state.tool === 'fertilizer') {
    if (!isFarmArea()) { SoundFX.error(); showToast('ひりょうは牧場の畑で使おう！'); return; }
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
      spawnParticles(wx, wy, '#fbbf24', 10);
      spawnParticles(wx, wy - 4, '#fffbeb', 4);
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
function getShipCategory(itemId) {
  if (D.CROPS && D.CROPS[itemId]) return 'farming';
  const def = D.getItemDef(itemId);
  const cat = def && def.category;
  if (cat === 'animal' || cat === 'artisan' || cat === 'dish') return 'ranching';
  if (cat === 'fish') return 'fishing';
  if (cat === 'ore') return 'mining';
  return 'foraging';
}

function startSleepSequence(passOut = false) {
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
        shippedRows.push({
          cat: getShipCategory(e.id),
          name: `${e.shiny ? '🌈' : ''}${D.QUALITIES[e.quality].stars} ${D.getItemDef(e.id).name}`,
          qty: e.qty,
          val
        });
      });
      if (totalEarned > 0 && state.companionId === 'chen') {
        const bonus = Math.round(totalEarned * 0.08);
        totalEarned += bonus;
        shippedRows.push({ cat: 'foraging', name: '🏮 チェン同行ボーナス(+8%)', qty: 1, val: bonus });
      } else if (totalEarned > 0 && state.companionId === 'mirabelle') {
        const bonus = Math.round(totalEarned * 0.05);
        totalEarned += bonus;
        shippedRows.push({ cat: 'ranching', name: '🐄 ミラベル同行ボーナス(+5%)', qty: 1, val: bonus });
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
      resetVillagerStates();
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
              const cropDays = getPlotCropDays(p);
              p.crop.waterPoints = (p.crop.waterPoints || 0) + 1;
              if (p.crop.age < cropDays) p.crop.age++;
            }
          }
        }
        p.watered = newWeather.autoWater;
      });

      // Automatic Morning Sprinklers & Tree Tappers!
      applySprinklers();
      // スタバレ風：カラス襲来チェック（植わっている作物が6株以上で、カカシ範囲外の作物を1株狙う）
      const plantedKeys = Object.keys(state.plots).filter(k => state.plots[k] && state.plots[k].crop);
      if (plantedKeys.length >= 6 && Math.random() < 0.35) {
        const vulnerable = plantedKeys.filter(k => {
          const [cx, cy] = k.split(',').map(Number);
          return !isProtectedByScarecrow(cx, cy);
        });
        if (vulnerable.length > 0) {
          const pick = vulnerable[Math.floor(Math.random() * vulnerable.length)];
          state.plots[pick].crop = null;
          setTimeout(() => showToast('🐦 夜中にカラスが作物を1つ食べてしまった！カカシを置いて守ろう'), 900);
        }
      }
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
      spawnFarmDebris(state.day === 1 ? 8 : 3, state.day === 1);
      state.dailyQuest = generateDailyQuest(state);
      state.talkedToday = {};
      state.giftedToday = {};
      state.mailSentToday = 0;
      state.hotSpringUsedToday = false;
      state.dailyServices = {};
      state.fishingBuff = false;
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

      // Restore stamina based on fullness (26:00 pass-out drops recovery to 50% + rescue fee!)
      let passOutNote = '';
      if (passOut) {
        const rescueFee = Math.min(300, Math.floor((state.gold || 0) * 0.1));
        state.gold = Math.max(0, (state.gold || 0) - rescueFee);
        state.stamina = Math.round(MAX_STAMINA * 0.5);
        passOutNote = `💫 昨夜は深夜2時に力尽きてしまいました…島のみんなが自宅へ運んでくれたよ（救護費 -${rescueFee}G ／ 体力50%で起床）`;
      } else {
        const recoverRate = (state.spiritBlessing || state.fullness >= 30) ? 1.0 : 0.65;
        state.stamina = Math.round(MAX_STAMINA * recoverRate);
      }
      state.fullness = Math.max(20, Math.round(state.fullness - 15));

      state.location = 'house';
      state.player.x = 8.4 * TILE;
      state.player.y = 5.6 * TILE;
      state.player.dir = 'left';

      saveState();
      updateHUD();
      if (totalEarned > 0) pulseGold();
      openSummaryModal(shippedRows, totalEarned, seasonChanged, spouseNote, meteorNote, yearChanged, passOutNote);
    } catch (err) {
      console.error('Sleep sequence error:', err);
      elFadeCurtain.classList.remove('active');
      isSleeping = false;
      modalOpen = false;
      showToast('翌日の処理中にエラーが発生しました');
    }
  }, appSettings.fastAnim ? 140 : 360);
}

function openSummaryModal(shippedRows, totalEarned, seasonChanged, spouseNote = '', meteorNote = '', yearChanged = false, passOutNote = '') {
  modalOpen = true;
  elFadeCurtain.classList.remove('active');
  document.getElementById('summaryTitle').textContent = `🌅 ${state.year}年目 ${D.SEASONS[state.seasonIndex]} ${state.day}日`;
  let html = '';
  if (passOutNote) {
    html += `<div class="summary-weather" style="margin-top:0;margin-bottom:8px;background:#fee2e2;border-color:#dc2626;color:#7f1d1d;">${passOutNote}</div>`;
  }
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
  const catDefs = [
    { key: 'farming',  label: '🌾 農業' },
    { key: 'ranching', label: '🥚 牧畜・加工' },
    { key: 'fishing',  label: '🐟 釣り' },
    { key: 'mining',   label: '⛏️ 採掘' },
    { key: 'foraging', label: '🌿 採取・その他' }
  ];
  const catTotals = { farming: 0, ranching: 0, fishing: 0, mining: 0, foraging: 0 };
  if (shippedRows.length === 0) {
    html += `<p style="text-align:center;color:#6b4e35;margin:8px 0;">昨日の出荷はありませんでした。</p>`;
  } else {
    shippedRows.forEach(r => {
      const ck = (r.cat && catTotals[r.cat] !== undefined) ? r.cat : 'foraging';
      catTotals[ck] += r.val;
    });
    // スタバレ風：カテゴリ別集計ボード（金額カウントアップ対象）
    html += `<div class="summary-cat-board" style="background:#f8ecd3;border:2px solid #b58652;border-radius:10px;padding:8px 10px;margin:6px 0;">`;
    catDefs.forEach(cd => {
      const v = catTotals[cd.key];
      const muted = v === 0 ? 'opacity:0.45;' : '';
      html += `<div class="summary-row" style="padding:3px 0;${muted}"><span>${cd.label}</span><strong class="summary-tally-num" data-target="${v}">${v > 0 ? '+0 G' : '0 G'}</strong></div>`;
    });
    html += `<div class="summary-total" style="margin-top:6px;padding-top:6px;"><span>💰 合計出荷売上</span><span class="summary-tally-num" data-target="${totalEarned}" data-is-total="1">+0 G</span></div>`;
    html += `</div>`;
    // 内訳（詳細）
    html += `<details style="margin:6px 0 2px;font-size:12px;"><summary style="cursor:pointer;color:#78441e;font-weight:700;">📋 出荷アイテム内訳（${shippedRows.length}件）</summary><div style="margin-top:4px;">`;
    shippedRows.forEach(r => {
      html += `<div class="summary-row"><span>${r.name} × ${r.qty}</span><strong>+${r.val.toLocaleString()} G</strong></div>`;
    });
    html += `</div></details>`;
  }
  const w = D.WEATHERS[state.weather];
  const spCount = Object.keys(state.sprinklers || {}).length;
  const wNote = w.autoWater ? '（雨で畑が潤ったよ！）' : spCount > 0 ? `（スプリンクラー${spCount}台が自動水やり！）` : w.sun >= 2 ? '（太陽たっぷり！作物がよく育つよ）' : '（過ごしやすい天気）';
  html += `<div class="summary-weather">${w.icon} 今日の天気：${w.label}${wNote}</div>`;
  const bodyEl = document.getElementById('summaryBody');
  bodyEl.innerHTML = html;
  document.getElementById('summaryModal').classList.remove('hidden');

  // カウントアップアニメーション＋SE（fastAnim時は即表示）
  if (totalEarned > 0) {
    const nums = Array.from(bodyEl.querySelectorAll('.summary-tally-num'));
    const dur = (appSettings && appSettings.fastAnim) ? 180 : 680;
    const startAt = performance.now();
    let lastTick = 0;
    const stepTally = (now) => {
      const p = Math.min(1, (now - startAt) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      nums.forEach(el => {
        const target = Number(el.dataset.target) || 0;
        if (target <= 0) return;
        const cur = p >= 1 ? target : Math.round(target * eased);
        el.textContent = `+${cur.toLocaleString()} G`;
      });
      if (p < 1) {
        if (now - lastTick >= 72) {
          lastTick = now;
          if (SoundFX.countTick) SoundFX.countTick();
        }
        requestAnimationFrame(stepTally);
      } else {
        SoundFX.coin();
      }
    };
    requestAnimationFrame(stepTally);
  } else {
    SoundFX.morning();
  }
}


// --- HUD Update ---
function formatClock(mins) {
  const rawH = Math.floor(mins / 60);
  const h = rawH >= 24 ? rawH : (rawH % 24);
  const m = Math.floor((mins % 60) / 10) * 10;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function updateHUD() {
  elDate.textContent = `${state.year}年目 ${D.SEASONS[state.seasonIndex]} ${state.day}日`;
  if (elClock) {
    elClock.textContent = formatClock(state.timeMinutes || 360);
    elClock.style.color = (state.timeMinutes || 360) >= 1440 ? '#dc2626' : '';
  }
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
  if (typeof checkStoryProgress === 'function') checkStoryProgress();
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
  const luckShort = ['運:凶', '運:小凶', '運:普通', '運:吉', '運:大吉'][state.dailyLuck] || '運:普通';
  chips.push(`<span class="info-chip">🔮 ${luckShort}</span>`);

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

  // 未読の手紙・未受取ギフト（タップでそのままポストを開ける）
  if (hasUnreadMail()) {
    chips.push(`<button type="button" class="info-chip highlight info-chip-btn" onclick="openMailModal('inbox')">✉️ 手紙</button>`);
  }

  // 収穫可能な作物数
  let ripeCount = 0;
  Object.values(state.plots || {}).forEach(p => {
    if (p && p.crop) {
      const def = D.CROPS[p.crop.id];
      const cropDays = getPlotCropDays(p);
      if (def && p.crop.age >= cropDays) ripeCount++;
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
      if (typeof maybeTriggerOpeningStory === 'function' && maybeTriggerOpeningStory()) {
        // オープニング演出中はトーストを重ねない
      } else {
        showToast(`🌿 ${farmVal}へようこそ、${nameVal}！`);
      }
    } else {
      state.profile = { name: nameVal, farmName: farmVal, appearance: Object.assign({}, charDraft.appearance) };
      if (Sprites.applyPlayerAppearance) Sprites.applyPlayerAppearance(state.profile.appearance);
      saveState();
      closeAllModals();
      updateHUD();
      showToast('✨ 主人公の見た目を更新したよ！');
    }
  });

  // Story Modal Next / Skip controls
  const storyNextBtn = document.getElementById('storyNextBtn');
  if (storyNextBtn) {
    storyNextBtn.addEventListener('click', () => {
      SoundFX.click();
      if (!storyQueueState) { finishStoryScene(); return; }
      if (dialogueTimer) {
        clearInterval(dialogueTimer);
        dialogueTimer = null;
        const beat = storyQueueState.scenes[storyQueueState.index];
        const speechEl = document.getElementById('storySpeech');
        if (beat && speechEl) speechEl.textContent = `「${formatStoryText(beat.text)}」`;
        return;
      }
      storyQueueState.index++;
      if (storyQueueState.index >= storyQueueState.scenes.length) {
        finishStoryScene();
      } else {
        renderStoryStep();
      }
    });
  }
  const storySkipBtn = document.getElementById('storySkipBtn');
  if (storySkipBtn) {
    storySkipBtn.addEventListener('click', () => {
      SoundFX.click();
      finishStoryScene();
    });
  }

  // Beginner Guide / Story Banner click & dismiss
  const tutorialBannerEl = document.getElementById('tutorialBanner');
  if (tutorialBannerEl) {
    tutorialBannerEl.addEventListener('click', () => {
      if (tutorialBannerEl.dataset.mode === 'story' && !modalOpen) {
        SoundFX.click();
        openBookModal('story');
      }
    });
  }
  document.getElementById('dismissTutorialBtn').addEventListener('click', e => {
    e.stopPropagation();
    SoundFX.click();
    const banner = document.getElementById('tutorialBanner');
    if (banner && banner.dataset.mode === 'story') {
      if (state.story) state.story.bannerDismissed = true;
    } else if (state.tutorial) {
      state.tutorial.dismissed = true;
    }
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

  const actionHold = { active: false, timer: 0 };
  window._actionHold = actionHold;
  elActionBtn.addEventListener('pointerdown', e => {
    e.preventDefault();
    elActionBtn.classList.add('pressed');
    if (fishing && fishing.phase === 'reel') {
      fishing.holding = true;
      return;
    }
    const f = getFacingTile();
    const canCharge = !isIndoors() && !modalOpen && !isSleeping && !fishing && (state.tool === 'hoe' || state.tool === 'water') && !getTargetContext(f.tx, f.ty);
    if (canCharge) {
      toolCharge.active = true;
      toolCharge.time = 0;
      toolCharge.level = 0;
    } else {
      performAction();
      actionHold.active = true;
      actionHold.timer = 0.28;
    }
  });
  const rel = (fire) => {
    elActionBtn.classList.remove('pressed');
    actionHold.active = false;
    if (fishing && fishing.phase === 'reel') {
      fishing.holding = false;
      return;
    }
    if (toolCharge.active) {
      const lv = toolCharge.level;
      if (fire) {
        performAction();
        if (lv === 1) spawnFloatText(state.player.x, state.player.y - 16, '⚡ チャージ3マス！', '#fde047');
        else if (lv >= 2) spawnFloatText(state.player.x, state.player.y - 16, '⚡ チャージ3×3！', '#fb923c');
      }
      toolCharge.active = false;
      toolCharge.time = 0;
      toolCharge.level = 0;
    }
  };
  elActionBtn.addEventListener('pointerup', () => rel(true));
  elActionBtn.addEventListener('pointercancel', () => rel(false));
  elActionBtn.addEventListener('pointerleave', () => rel(false));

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
  const cancelLookup = () => {
    if (lookupTimer) { clearTimeout(lookupTimer); lookupTimer = null; }
    if (fishing && fishing.phase === 'reel') fishing.holding = false;
  };
  canvas.addEventListener('pointerup', cancelLookup);
  canvas.addEventListener('pointercancel', cancelLookup);
  canvas.addEventListener('pointerdown', e => {
    if (modalOpen || isSleeping || isTransitioning || onTitleScreen) return;
    if (fishing) {
      if (fishing.phase === 'reel') { fishing.holding = true; return; }
      handleFishingTap();
      return;
    }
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
        const pv = getPlotVariety(plot);
        const rem = Math.max(0, getPlotCropDays(plot) - plot.crop.age);
        const est = D.getItemValue(def.id, plot.fertilized ? 2 : 1, true, state.wonderfuls.yellow, state.professions);
        showToast(`🔍 ${pv ? pv.name : def.name}：${rem === 0 ? '収穫OK！' : `あと${rem}日`}・${plot.watered ? '💧潤い' : '乾き'}・予想出荷${est}G`);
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
    if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (fishing && fishing.phase === 'reel') { fishing.holding = true; return; }
      performAction();
    }
    else if (e.key === '1') { state.tool = 'hoe'; updateHUD(); }
    else if (e.key === '2') { state.tool = 'water'; updateHUD(); }
    else if (e.key === '3') { state.tool = 'seed'; updateHUD(); }
    else if (e.key === '4') { state.tool = 'fertilizer'; updateHUD(); }
  });
  window.addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
    if (fishing && fishing.phase === 'reel' && (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'z')) {
      fishing.holding = false;
    }
  });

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
  if (cameraShake.time > 0) {
    cameraShake.time = Math.max(0, cameraShake.time - dt);
    if (cameraShake.time === 0) cameraShake.power = 0;
  }
  if (hitStopTimer > 0) {
    hitStopTimer = Math.max(0, hitStopTimer - dt);
    return;
  }
  animTime += dt;
  if (actionSwing > 0) actionSwing = Math.max(0, actionSwing - dt);
  if (toolCharge.active) {
    toolCharge.time += dt;
    const prevLv = toolCharge.level;
    toolCharge.level = toolCharge.time >= 0.85 ? 2 : toolCharge.time >= 0.35 ? 1 : 0;
    if (toolCharge.level > prevLv) {
      SoundFX.click();
      spawnParticles(state.player.x, state.player.y - 6, toolCharge.level >= 2 ? '#fb923c' : '#fde047', 6);
    }
  }
  // スタバレ風：アクションボタン長押しによる歩きながら連続作業
  if (window._actionHold && window._actionHold.active && !modalOpen && !isSleeping && !fishing && !onTitleScreen && !isIndoors()) {
    window._actionHold.timer -= dt;
    if (window._actionHold.timer <= 0) {
      window._actionHold.timer = 0.21;
      const ft = getFacingTile();
      const ci = getTargetContext(ft.tx, ft.ty);
      const repeatableCtx = ci && (ci.type === 'harvest' || ci.type === 'debris' || ci.type === 'herb');
      const plot = state.plots && state.plots[`${ft.tx},${ft.ty}`];
      const repeatableTool = !ci && plot && plot.tilled && (
        (state.tool === 'seed' && !plot.crop && (state.seeds[state.selectedSeed] || 0) > 0) ||
        (state.tool === 'fertilizer' && !plot.fertilized && (state.fertilizer || 0) > 0)
      );
      if (repeatableCtx || repeatableTool) {
        performAction();
      }
    }
  }
  if (binOpenTimer > 0) binOpenTimer = Math.max(0, binOpenTimer - dt);

  // Gentle animal & pet dog roaming (track horizontal facing for sprite flip)
  state.animals.forEach((a, idx) => {
    if (Math.sin(animTime * 0.7 + idx * 2.1) > 0.6) {
      const oldX = a.x;
      a.x = Math.max(12.2 * TILE, Math.min(14.7 * TILE, a.x + Math.cos(animTime + idx) * 6 * dt));
      a.y = Math.max(3.6 * TILE, Math.min(5.6 * TILE, a.y + Math.sin(animTime * 1.3 + idx) * 5 * dt));
      const dx = a.x - oldX;
      if (Math.abs(dx) > 0.01) a._facing = dx > 0 ? 'right' : 'left';
    }
  });
  if (state.dog && Math.sin(animTime * 0.9) > 0.5) {
    const oldX = state.dog.x;
    state.dog.x = Math.max(2.2 * TILE, Math.min(5.4 * TILE, state.dog.x + Math.cos(animTime * 0.8) * 7 * dt));
    state.dog.y = Math.max(4.2 * TILE, Math.min(5.3 * TILE, state.dog.y + Math.sin(animTime * 1.1) * 4 * dt));
    const dx = state.dog.x - oldX;
    if (Math.abs(dx) > 0.01) state.dog._facing = dx > 0 ? 'right' : 'left';
  }

  // 住人のスケジュール歩行（時間帯ごとの目的地へゆっくり移動）
  if (!isIndoors() && !modalOpen && !isSleeping && !onTitleScreen) {
    const curMins = state.timeMinutes || 360;
    const speed = 20;
    getVillagersInCurrentArea().forEach(v => {
      const vs = getVillagerState(v);
      if (vs.talkHold > 0) {
        vs.talkHold = Math.max(0, vs.talkHold - dt);
        vs.moving = false;
        return;
      }
      if (!v.schedule || !v.schedule.length) {
        vs.moving = false;
        return;
      }
      if (curMins < 1200 && vs.atHome) vs.atHome = false;
      const spot = getVillagerTargetSpot(v, curMins);
      const tx = spot.tx * TILE + TILE / 2;
      const ty = spot.ty * TILE + TILE / 2;
      const dx = tx - vs.x;
      const dy = ty - vs.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.2) {
        vs.x = tx;
        vs.y = ty;
        vs.dir = curMins >= 1200 ? 'up' : (spot.dir || 'down');
        vs.moving = false;
        if (curMins >= 1200) vs.atHome = true;
        return;
      }
      const step = Math.min(dist, speed * dt);
      let mx = 0, my = 0;
      if (Math.abs(dx) >= Math.abs(dy)) {
        mx = Math.sign(dx) * step;
        vs.dir = dx >= 0 ? 'right' : 'left';
      } else {
        my = Math.sign(dy) * step;
        vs.dir = dy >= 0 ? 'down' : 'up';
      }
      const nx = vs.x + mx, ny = vs.y + my;
      const ntx = Math.floor(nx / TILE), nty = Math.floor(ny / TILE);
      const tileType = staticMap[nty] && staticMap[nty][ntx];
      const walkable = tileType === 'grass' || tileType === 'path' || tileType === 'bridge' || tileType === 'pier' || tileType === 'plaza' || tileType === 'sand' || tileType === 'mountain';
      if (walkable) {
        vs.x = nx;
        vs.y = ny;
        vs.moving = true;
        vs.walkTime += dt;
      } else {
        // 障害物があればもう一方の軸を試す
        const ax = mx === 0 ? Math.sign(dx) * step : 0;
        const ay = my === 0 ? Math.sign(dy) * step : 0;
        const atx = Math.floor((vs.x + ax) / TILE), aty = Math.floor((vs.y + ay) / TILE);
        const aType = staticMap[aty] && staticMap[aty][atx];
        if (aType === 'grass' || aType === 'path' || aType === 'bridge' || aType === 'pier' || aType === 'plaza') {
          vs.x += ax;
          vs.y += ay;
          if (ax !== 0) vs.dir = ax > 0 ? 'right' : 'left';
          else if (ay !== 0) vs.dir = ay > 0 ? 'down' : 'up';
          vs.moving = true;
          vs.walkTime += dt;
        } else {
          vs.moving = false;
        }
      }
    });
  }

  // In-game clock progression (+10 mins every 6.5s while playing — Stardew風のゆとりある1日)
  if (!modalOpen && !isSleeping && !onTitleScreen) {
    clockAccum += dt;
    if (clockAccum >= 6.5) {
      clockAccum = 0;
      state.timeMinutes = (state.timeMinutes || 360) + 10;
      if (elClock) {
        elClock.textContent = formatClock(state.timeMinutes);
        elClock.style.color = state.timeMinutes >= 1440 ? '#dc2626' : '';
      }
      if (runAutoChestTick() > 0) updateHUD();
      if (state.timeMinutes === 1440) {
        showToast('🌙 もう深夜0時…そろそろ眠くなってきた');
      } else if (state.timeMinutes === 1500) {
        showToast('🥱 深夜1時！2時を過ぎると行き倒れてしまうよ！');
      } else if (state.timeMinutes >= 1560) {
        showToast('💫 深夜2時！力尽きて眠ってしまった…');
        startSleepSequence(true);
      }
    }
  }

  // Fishing timer & Stardew-style reel bar physics
  if (fishing) {
    if (fishing.phase === 'reel') {
      const accel = fishing.holding ? 2.45 : -2.05;
      fishing.barVel = Math.max(-1.6, Math.min(1.6, fishing.barVel + accel * dt));
      fishing.barPos += fishing.barVel * dt;
      if (fishing.barPos < 0) {
        fishing.barPos = 0;
        fishing.barVel = fishing.barVel < -0.25 ? -fishing.barVel * 0.32 : 0;
      } else if (fishing.barPos + fishing.barH > 1) {
        fishing.barPos = 1 - fishing.barH;
        fishing.barVel = 0;
      }

      // 魚AI（滑らかな上下移動＋ターゲット再抽選）
      fishing.fishMoveTimer -= dt;
      if (fishing.fishMoveTimer <= 0) {
        const df = fishing.diff || { speed: 0.5, intervalMin: 0.8, intervalMax: 1.5, jitter: 0.35 };
        fishing.fishMoveTimer = df.intervalMin + Math.random() * (df.intervalMax - df.intervalMin);
        const delta = (Math.random() - 0.5) * 2 * df.jitter;
        fishing.fishTarget = Math.max(0.08, Math.min(0.92, fishing.fishPos + delta));
      }
      const fDiff = fishing.fishTarget - fishing.fishPos;
      const maxStep = ((fishing.diff && fishing.diff.speed) || 0.5) * dt;
      if (Math.abs(fDiff) <= maxStep) fishing.fishPos = fishing.fishTarget;
      else fishing.fishPos += Math.sign(fDiff) * maxStep;

      // 緑バーと魚の重なり判定
      const onFish = fishing.fishPos >= fishing.barPos - 0.03 && fishing.fishPos <= fishing.barPos + fishing.barH + 0.03;
      fishing.onFish = onFish;
      if (onFish) {
        fishing.progress = Math.min(1, fishing.progress + 0.29 * dt);
        fishing.reelSfxTimer = (fishing.reelSfxTimer || 0) - dt;
        if (fishing.reelSfxTimer <= 0) {
          fishing.reelSfxTimer = 0.17;
          if (SoundFX.reelTick) SoundFX.reelTick();
        }
      } else {
        fishing.progress = Math.max(0, fishing.progress - 0.16 * dt);
        fishing.offTime = (fishing.offTime || 0) + dt;
      }

      // 宝箱の重なり判定
      if (fishing.treasure && !fishing.treasure.caught) {
        const onTr = fishing.treasure.pos >= fishing.barPos - 0.03 && fishing.treasure.pos <= fishing.barPos + fishing.barH + 0.03;
        if (onTr) {
          fishing.treasure.progress += 0.48 * dt;
          if (fishing.treasure.progress >= 1) {
            fishing.treasure.caught = true;
            SoundFX.coin();
            spawnFloatText(fishing.wx, fishing.wy - 14, '🎁 宝箱ゲット！', '#fde047');
          }
        }
      }

      if (fishing.progress >= 1) {
        completeFishingCatch();
      } else if (fishing.progress <= 0) {
        SoundFX.error();
        showToast('魚に逃げられてしまった…！');
        endFishing();
      }
    } else {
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

  // スタバレ風：ドロップアイテムの放物線バウンス＆マグネット吸い込み
  for (let i = droppedItems.length - 1; i >= 0; i--) {
    const d = droppedItems[i];
    d.age += dt;
    if (d.age < d.magnetDelay) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.vz -= 240 * dt;
      if (d.z <= 0) {
        d.z = 0;
        if (!d.bounced) {
          d.bounced = true;
          d.vz = 26;
          d.vx *= 0.45;
          d.vy *= 0.45;
        } else {
          d.vz = 0;
          d.vx *= 0.7;
          d.vy *= 0.7;
        }
      }
    } else {
      const tx = state.player.x;
      const ty = state.player.y - 4;
      const dx = tx - d.x;
      const dy = ty - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6 || d.age > 1.8) {
        if (SoundFX.pickup) SoundFX.pickup();
        spawnParticles(tx, ty - 2, d.color || '#fde047', 4);
        droppedItems.splice(i, 1);
        continue;
      }
      const pull = Math.min(260, 115 + (d.age - d.magnetDelay) * 320);
      d.x += (dx / dist) * pull * dt;
      d.y += (dy / dist) * pull * dt;
      d.z += (4 - d.z) * Math.min(1, dt * 10);
    }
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
            const pKey = `${stx},${sty}`;
            const placedProp = state.placedProps && state.placedProps[pKey];
            const plot = state.plots && state.plots[pKey];
            const stTile = staticMap[sty] && staticMap[sty][stx];
            if (placedProp === 'wood_path' || stTile === 'bridge' || stTile === 'pier') surface = 'wood';
            else if (placedProp === 'stone_path' || stTile === 'path' || stTile === 'plaza' || stTile === 'mountain') surface = 'stone';
            else if (stTile === 'sand') surface = 'sand';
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
    } else if (!isIndoors() && !isTransitioning) {
      // 屋外エリアの端の道・出口を歩くと隣接エリアへ自動遷移（キミと育つ島方式）
      const ptx = Math.floor(state.player.x / TILE);
      const pty = Math.floor(state.player.y / TILE);
      const exits = getAreaExits(getCurrentArea());
      for (const ex of exits) {
        if (ptx >= ex.x1 && ptx <= ex.x2 && pty >= ex.y1 && pty <= ex.y2) {
          const hitDir =
            (ex.dir === 'right' && vx > 0.15) ||
            (ex.dir === 'left'  && vx < -0.15) ||
            (ex.dir === 'down'  && vy > 0.15) ||
            (ex.dir === 'up'    && vy < -0.15);
          if (hitDir) {
            travelToArea(ex.to, ex.tx, ex.ty, ex.dir);
            break;
          }
        }
      }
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
