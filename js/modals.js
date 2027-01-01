// そよかぜ島: 各種モーダルUI・タイトル画面・キャラメイク・設定管理 (js/modals.js)
'use strict';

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
    'fishPondModal', 'caskModal', 'storyModal'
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
      <button id="houseBreedBtn" class="mini-btn" type="button" style="padding:10px 8px;background:#ecfdf5;border-color:#10b981;color:#065f46;">🧬 品種改良ラボ</button>
    </div>
    <div class="house-btn-row">
      <button id="houseSleepBtn" class="primary-btn" type="button" style="padding:10px 8px;grid-column:1 / -1;">🛏️ ベッドで休む</button>
    </div>
  `;
  body.querySelector('#houseCookBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); openCookModal(); });
  body.querySelector('#houseDecorBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); openHomeDecorModal('roof'); });
  body.querySelector('#houseCraftBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); openCraftModal('craft'); });
  body.querySelector('#houseBreedBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); openCraftModal('breed'); });
  body.querySelector('#houseSleepBtn').addEventListener('click', () => { SoundFX.click(); closeAllModals(); startSleepSequence(); });
  document.getElementById('houseModal').classList.remove('hidden');
  saveState();
}

// --- Better Shipping Bin Modal (選んで出荷＆取り戻し＆中身確認！) ---
// 立ち絵フレームに金色のキラキラを 3〜5 個ふわっと浮かべる（登場・出荷演出）
function spawnPortraitSparkles(frameEl) {
  if (!frameEl) return;
  frameEl.querySelectorAll('.sparkle').forEach(n => n.remove());
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const sp = document.createElement('span');
    sp.className = 'sparkle';
    sp.style.left = `${8 + Math.random() * 78}%`;
    sp.style.top = `${15 + Math.random() * 65}%`;
    sp.style.animationDelay = `${(i * 0.14 + Math.random() * 0.12).toFixed(2)}s`;
    if (i % 2) sp.style.background = '#fffbeb';
    sp.addEventListener('animationend', () => sp.remove());
    frameEl.appendChild(sp);
  }
}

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
          spawnPortraitSparkles(document.getElementById('shippingSparkleFrame'));
          updateHUD();
          saveState();
          renderShippingBinContent();
        });
        row.querySelector('.shipStackBtn').addEventListener('click', () => {
          state.shippedToday[e.key] = (state.shippedToday[e.key] || 0) + e.qty;
          delete state.bag[e.key];
          binOpenTimer = 0.45;
          SoundFX.ship();
          spawnPortraitSparkles(document.getElementById('shippingSparkleFrame'));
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

function placeScarecrowInFront() {
  if ((state.scarecrowBag || 0) <= 0) return;
  const f = getFacingTile();
  const p = getPlayerTile();
  const target = isFarmable(f.tx, f.ty) ? f : isFarmable(p.tx, p.ty) ? p : null;
  if (!target) {
    SoundFX.error();
    showToast('空いている畑エリアに立って設置しよう！');
    return;
  }
  const key = `${target.tx},${target.ty}`;
  if ((state.scarecrows && state.scarecrows[key]) || (state.sprinklers && state.sprinklers[key])) {
    SoundFX.error();
    showToast('ここにはすでに設置物があるよ');
    return;
  }
  if (state.plots[key] && state.plots[key].crop) {
    SoundFX.error();
    showToast('作物が植わっていないマスに置こう！');
    return;
  }
  state.scarecrowBag--;
  if (!state.scarecrows) state.scarecrows = {};
  state.scarecrows[key] = true;
  SoundFX.fanfare();
  spawnParticles(target.tx * TILE + 8, target.ty * TILE + 8, '#fde047', 14);
  showToast('🎃 カカシを設置！半径6マスの作物をカラスから守るよ！');
  closeAllModals();
  updateHUD();
  saveState();
}

function placePropInFront(propId) {
  if (!state.propBag || (state.propBag[propId] || 0) <= 0) return;
  const f = getFacingTile();
  const p = getPlayerTile();
  const canPut = (tx, ty) => {
    if (isIndoors() || !staticMap[ty] || staticMap[ty][tx] !== 'grass') return false;
    const k = `${tx},${ty}`;
    if ((state.placedProps && state.placedProps[k]) || (state.sprinklers && state.sprinklers[k]) || (state.scarecrows && state.scarecrows[k]) || (state.debris && state.debris[k])) return false;
    if (state.plots[k] && state.plots[k].crop) return false;
    return true;
  };
  const target = canPut(f.tx, f.ty) ? f : canPut(p.tx, p.ty) ? p : null;
  if (!target) {
    SoundFX.error();
    showToast('空いている草地・牧場マスに立って設置しよう！');
    return;
  }
  const key = `${target.tx},${target.ty}`;
  state.propBag[propId]--;
  if (!state.placedProps) state.placedProps = {};
  state.placedProps[key] = propId;
  SoundFX.click();
  spawnParticles(target.tx * TILE + 8, target.ty * TILE + 8, propId === 'torch' ? '#facc15' : '#d6a16c', 10);
  showToast(`${D.CRAFTS[propId].emoji} ${D.CRAFTS[propId].name.replace(/\s*\(.*\)/, '')}を設置したよ！（残り ${state.propBag[propId]}）`);
  closeAllModals();
  updateHUD();
  saveState();
}

const breedLabState = { cropId: 'turnip', parentA: '', parentB: '', lastChildId: null };

function renderVarietySwatchHtml(v) {
  if (!v || !window.Varieties) return '<div style="width:32px;height:32px;">🌱</div>';
  if (window.Sprites && typeof window.Sprites.varietyCropIconUrl === 'function') {
    const url = window.Sprites.varietyCropIconUrl(v.cropId, v);
    if (url) {
      return `
        <div style="width:34px;height:34px;border-radius:8px;background:#f3f8e8;border:1.5px solid #a3c27a;flex-shrink:0;display:flex;align-items:center;justify-content:center;overflow:hidden;">
          <img src="${url}" alt="${v.name || v.cropId}" style="width:32px;height:32px;image-rendering:pixelated;display:block;" />
        </div>
      `;
    }
  }
  const look = window.Varieties.describeLook(v);
  const hPx = Math.max(10, Math.min(22, Math.round(look.stemHeight * 14)));
  const dots = [];
  const positions = [[15, 11], [9, 13], [21, 13], [12, 7], [19, 18]];
  for (let i = 0; i < look.fruitCount && i < positions.length; i++) {
    const [cx, cy] = positions[i];
    dots.push(`<span style="position:absolute;left:${cx - 3}px;top:${cy - 3}px;width:6px;height:6px;border-radius:50%;background:${look.fruitColor.css};border:1px solid rgba(40,20,10,0.55);box-shadow:inset 1px 1px 0 rgba(255,255,255,0.6);"></span>`);
  }
  return `
    <div style="position:relative;width:32px;height:32px;border-radius:8px;background:#f3f8e8;border:1.5px solid #a3c27a;flex-shrink:0;overflow:hidden;">
      <span style="position:absolute;left:14px;bottom:3px;width:4px;height:${hPx}px;background:#4d8b31;border-radius:2px;"></span>
      ${dots.join('')}
    </div>
  `;
}

function renderBreedingLab(sub, list) {
  if (!window.Varieties) {
    sub.textContent = '品種データ読み込み中…';
    return;
  }
  if (!state.varietySeeds) state.varietySeeds = {};
  const totalVars = Object.keys(state.varieties || {}).length;
  const totalSeeds = Object.values(state.varietySeeds).reduce((s, n) => s + (n || 0), 0);
  sub.innerHTML = `<span>登録品種: <strong>${totalVars}種</strong></span><span>所持品種の種: <strong>🌱${totalSeeds}個</strong></span>`;

  const cropId = D.CROPS[breedLabState.cropId] ? breedLabState.cropId : D.CROP_IDS[0];
  breedLabState.cropId = cropId;
  const cropVars = Object.values(state.varieties || {}).filter(v => v.cropId === cropId)
    .sort((a, b) => (b.generation - a.generation) || a.id.localeCompare(b.id));
  if (!cropVars.length) return;

  if (!cropVars.some(v => v.id === breedLabState.parentA)) breedLabState.parentA = cropVars[0].id;
  if (!cropVars.some(v => v.id === breedLabState.parentB)) breedLabState.parentB = (cropVars[1] || cropVars[0]).id;

  const maxPerCrop = window.Varieties.MAX_VARIETIES_PER_CROP || 12;
  const atCap = cropVars.length >= maxPerCrop;
  const pA = state.varieties[breedLabState.parentA] || cropVars[0];
  const pB = state.varieties[breedLabState.parentB] || cropVars[0];
  const seedA = state.varietySeeds[pA.id] || 0;
  const seedB = state.varietySeeds[pB.id] || 0;
  const sameParent = pA.id === pB.id;
  const hasSeeds = sameParent ? seedA >= 2 : (seedA >= 1 && seedB >= 1);
  const canBreed = !atCap && hasSeeds;

  // 1. 交配パネル（作物＆親2品種選択＋期待値の目安表示）
  const est = window.Varieties.estimateBreedRange(pA, pB);
  const ranges = window.Varieties.getTraitRanges();
  const estPills = window.Varieties.TRAIT_KEYS.map(k => {
    const r = ranges[k];
    const e = est[k];
    const valTxt = e.min === e.max ? `${e.min}${r.unit}` : `${e.min}〜${e.max}${r.unit}`;
    return `<span style="background:#fff;border:1px solid #d1d5db;border-radius:6px;padding:2px 6px;font-size:10.5px;">${r.label}: <strong>${valTxt}</strong></span>`;
  }).join('');

  const card = document.createElement('div');
  card.style.cssText = 'background:#ecfdf5;border:2px solid #10b981;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px;';
  card.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
      <strong style="font-size:13px;color:#065f46;">🧬 交配ラボ（${cropVars.length}/${maxPerCrop}品種）</strong>
      <select id="breedCropSel" style="padding:4px 8px;border-radius:6px;border:1.5px solid #10b981;background:#fff;font-weight:700;font-size:12px;">
        ${D.CROP_IDS.map(cid => `<option value="${cid}" ${cid === cropId ? 'selected' : ''}>${D.CROPS[cid].name}</option>`).join('')}
      </select>
    </div>
    ${atCap ? `<div style="background:#fee2e2;border:1.5px solid #ef4444;border-radius:8px;padding:6px 8px;font-size:11px;color:#991b1b;font-weight:700;">⚠️ ${D.CROPS[cropId].name}の品種が上限（${maxPerCrop}品種）です！下の品種一覧から不要な品種を「手放す」と新しく交配できます。</div>` : ''}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
      <div>
        <div style="font-size:10.5px;font-weight:700;color:#047857;margin-bottom:2px;">親品種 A（🌱${seedA}）</div>
        <select id="breedParentA" style="width:100%;padding:5px;border-radius:6px;border:1.5px solid #6ee7b7;background:#fff;font-size:11.5px;">
          ${cropVars.map(v => `<option value="${v.id}" ${v.id === pA.id ? 'selected' : ''}>${v.name} (🌱${state.varietySeeds[v.id] || 0})</option>`).join('')}
        </select>
      </div>
      <div>
        <div style="font-size:10.5px;font-weight:700;color:#047857;margin-bottom:2px;">親品種 B（🌱${seedB}）</div>
        <select id="breedParentB" style="width:100%;padding:5px;border-radius:6px;border:1.5px solid #6ee7b7;background:#fff;font-size:11.5px;">
          ${cropVars.map(v => `<option value="${v.id}" ${v.id === pB.id ? 'selected' : ''}>${v.name} (🌱${state.varietySeeds[v.id] || 0})</option>`).join('')}
        </select>
      </div>
    </div>
    <div style="background:#f0fdf4;border:1px dashed #34d399;border-radius:8px;padding:7px;">
      <div style="font-size:11px;font-weight:700;color:#065f46;margin-bottom:4px;">📊 交配の期待値目安（実際の結果は交配してからのお楽しみ！）</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;">${estPills}</div>
    </div>
    <button id="doBreedBtn" class="primary-btn" type="button" ${canBreed ? '' : 'disabled style="opacity:0.55;"'}>
      ${atCap ? `⚠️ 上限（${maxPerCrop}品種）のため不要な品種を手放そう` : hasSeeds ? '🧬 交配する（親の種 各1個 → 新品種誕生！）' : '🌱 親の種が足りないよ（畑で収穫すると種が手に入る！）'}
    </button>
  `;
  card.querySelector('#breedCropSel').addEventListener('change', e => {
    breedLabState.cropId = e.target.value;
    breedLabState.parentA = '';
    breedLabState.parentB = '';
    breedLabState.lastChildId = null;
    renderCraftContent();
  });
  card.querySelector('#breedParentA').addEventListener('change', e => {
    breedLabState.parentA = e.target.value;
    renderCraftContent();
  });
  card.querySelector('#breedParentB').addEventListener('change', e => {
    breedLabState.parentB = e.target.value;
    renderCraftContent();
  });
  const doBtn = card.querySelector('#doBreedBtn');
  if (doBtn && canBreed) {
    doBtn.addEventListener('click', () => {
      if (cropVars.length >= maxPerCrop) return;
      if (sameParent) {
        if ((state.varietySeeds[pA.id] || 0) < 2) return;
        state.varietySeeds[pA.id] -= 2;
      } else {
        if ((state.varietySeeds[pA.id] || 0) < 1 || (state.varietySeeds[pB.id] || 0) < 1) return;
        state.varietySeeds[pA.id] -= 1;
        state.varietySeeds[pB.id] -= 1;
      }
      const child = window.Varieties.breed(pA, pB, { bornYear: state.year || 1 });
      state.varieties[child.id] = child;
      state.varietySeeds[child.id] = (state.varietySeeds[child.id] || 0) + 1;
      breedLabState.lastChildId = child.id;
      SoundFX.fanfare();
      saveState();
      updateHUD();
      showToast(`🧬 第${child.bornYear}年・新品種「${child.name}」が誕生！図鑑に登録されたよ！`);
      renderCraftContent();
    });
  }
  list.appendChild(card);

  // 2. 直前に誕生した新品種のお披露目カード
  if (breedLabState.lastChildId && state.varieties[breedLabState.lastChildId]) {
    const ch = state.varieties[breedLabState.lastChildId];
    const ct = ch.traits;
    const isAct = state.activeVariety[ch.cropId] === ch.id;
    const yrTag = ch.bornYear ? `（第${ch.bornYear}年誕生）` : '';
    const resCard = document.createElement('div');
    resCard.className = 'item-row';
    resCard.style.cssText = 'background:#fef3c7;border-color:#f59e0b;';
    resCard.innerHTML = `
      <div class="item-info">
        ${renderVarietySwatchHtml(ch)}
        <div>
          <div class="item-title">✨ 誕生！${ch.name} <span style="font-size:10px;color:#b45309;">${yrTag}</span></div>
          <div class="item-meta">日数:${ct.days}日 収量:${ct.yield}個 甘味:${ct.sweetness} 耐寒:${ct.coldRes} 耐暑:${ct.heatRes} 耐病:${ct.pestRes} 日持:${ct.shelfLife}日</div>
        </div>
      </div>
      <div class="item-actions">
        ${isAct ? '<span class="upgrade-done">植付中</span>' : '<button id="equipNewVarBtn" class="mini-btn" type="button">★使う</button>'}
      </div>
    `;
    const eqBtn = resCard.querySelector('#equipNewVarBtn');
    if (eqBtn) {
      eqBtn.addEventListener('click', () => {
        state.activeVariety[ch.cropId] = ch.id;
        SoundFX.click(); saveState();
        showToast(`🌱 ${D.CROPS[ch.cropId].name}の植付品種を「${ch.name}」に変更！`);
        renderCraftContent();
      });
    }
    list.appendChild(resCard);
  }

  // 3. この作物の登録品種一覧＆植付品種（activeVariety）の切替・不要品種の手放し
  const head = document.createElement('div');
  head.style.cssText = 'font-size:11.5px;font-weight:800;color:#5a3317;margin-top:4px;';
  head.textContent = `🌾 ${D.CROPS[cropId].name}の品種一覧（${cropVars.length}/${maxPerCrop}品種・種まき品種を選択／不要品種を手放す）`;
  list.appendChild(head);

  cropVars.forEach(v => {
    const t = v.traits;
    const isAct = state.activeVariety[cropId] === v.id;
    const canRelease = v.generation > 0 && !isAct;
    const yrTxt = v.bornYear ? `第${v.bornYear}年・` : (v.generation === 0 ? '在来・' : '');
    const row = document.createElement('div');
    row.className = 'item-row';
    if (isAct) row.style.cssText = 'background:#fffbeb;border-color:#d97706;';
    row.innerHTML = `
      <div class="item-info">
        ${renderVarietySwatchHtml(v)}
        <div>
          <div class="item-title">${v.name} <span style="font-size:10px;color:#78441e;">(${yrTxt}G${v.generation}・🌱${state.varietySeeds[v.id] || 0})</span></div>
          <div class="item-meta">日数:${t.days}日 / 収量:${t.yield} / 甘:${t.sweetness} / 寒:${t.coldRes} / 暑:${t.heatRes} / 病:${t.pestRes} / 持:${t.shelfLife}日</div>
        </div>
      </div>
      <div class="item-actions" style="display:flex;gap:4px;align-items:center;">
        ${isAct ? '<span class="upgrade-done">植付中</span>' : '<button class="mini-btn useVarBtn" type="button">選択</button>'}
        ${canRelease ? '<button class="mini-btn releaseVarBtn" type="button" style="background:#fee2e2;color:#991b1b;border-color:#f87171;">手放す</button>' : ''}
      </div>
    `;
    const uBtn = row.querySelector('.useVarBtn');
    if (uBtn) {
      uBtn.addEventListener('click', () => {
        state.activeVariety[cropId] = v.id;
        SoundFX.click(); saveState();
        showToast(`🌱 ${D.CROPS[cropId].name}の植付品種を「${v.name}」に変更！`);
        renderCraftContent();
      });
    }
    const rBtn = row.querySelector('.releaseVarBtn');
    if (rBtn) {
      rBtn.addEventListener('click', () => {
        delete state.varieties[v.id];
        if (state.varietySeeds) delete state.varietySeeds[v.id];
        if (breedLabState.lastChildId === v.id) breedLabState.lastChildId = null;
        if (breedLabState.parentA === v.id) breedLabState.parentA = '';
        if (breedLabState.parentB === v.id) breedLabState.parentB = '';
        SoundFX.click(); saveState(); updateHUD();
        showToast(`🌿 品種「${v.name}」を手放しました`);
        renderCraftContent();
      });
    }
    list.appendChild(row);
  });
}

function renderCraftContent() {
  const sub = document.getElementById('craftSubbar');
  const list = document.getElementById('craftList');
  list.innerHTML = '';

  if (currentCraftTab === 'breed') {
    renderBreedingLab(sub, list);
    return;
  }

  if (currentCraftTab === 'craft') {
    sub.innerHTML = `
      <span>木:${countItemInBag('wood')} 石:${countItemInBag('stone')} 繊維:${countItemInBag('fiber')} / 銅:${countItemInBag('copper_ore')} 銀:${countItemInBag('silver_ore')} 金:${countItemInBag('gold_ore')}</span>
      <span>所持金: <strong>${state.gold.toLocaleString()} G</strong></span>
    `;
    // Placed / bagged sprinklers quick-place section
    if ((state.scarecrowBag || 0) > 0) {
      const scRow = document.createElement('div');
      scRow.className = 'item-row';
      scRow.style.background = '#fef3c7';
      scRow.style.borderColor = '#d97706';
      scRow.innerHTML = `<div class="item-info"><div style="font-size:26px;width:34px;text-align:center;">🎃</div><div><div class="item-title">カカシ（所持 ${state.scarecrowBag}体）</div><div class="item-meta">畑に設置すると半径6マスの作物をカラスから守る！</div></div></div><button class="mini-btn eat-btn placeScBtn" type="button">📍 設置</button>`;
      scRow.querySelector('.placeScBtn').addEventListener('click', () => placeScarecrowInFront());
      list.appendChild(scRow);
    }
    ['wood_fence', 'stone_fence', 'wood_path', 'stone_path', 'torch'].forEach(pid => {
      const held = (state.propBag && state.propBag[pid]) || 0;
      if (held > 0) {
        const cDef = D.CRAFTS[pid];
        const pRow = document.createElement('div');
        pRow.className = 'item-row';
        pRow.style.background = '#f7efe2';
        pRow.style.borderColor = '#a67542';
        pRow.innerHTML = `<div class="item-info"><div style="font-size:24px;width:34px;text-align:center;">${cDef.emoji}</div><div><div class="item-title">${cDef.name.replace(/\s*\(.*\)/, '')}（所持 ${held}個）</div><div class="item-meta">好きなマスの前で押すと設置！タップで回収できます</div></div></div><button class="mini-btn eat-btn placePropBtn" type="button">📍 設置</button>`;
        pRow.querySelector('.placePropBtn').addEventListener('click', () => placePropInFront(pid));
        list.appendChild(pRow);
      }
    });
    ['sprinkler', 'quality_sprinkler', 'iridium_sprinkler'].forEach(spId => {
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
                : c.kind === 'prop'
                  ? ((state.propBag && state.propBag[c.id]) || 0) + Object.values(state.placedProps || {}).filter(x => x === c.id).length
                : c.kind === 'scarecrow'
                  ? ((state.scarecrowBag || 0) + Object.keys(state.scarecrows || {}).length)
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
          } else if (c.kind === 'prop') {
            if (!state.propBag) state.propBag = {};
            state.propBag[c.id] = (state.propBag[c.id] || 0) + (c.batchQty || 1);
          } else if (c.kind === 'scarecrow') {
            state.scarecrowBag = (state.scarecrowBag || 0) + 1;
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
  // スタバレ風：今季の15日カレンダー（誕生日・お祭り・珍品商）
  const calWrap = document.createElement('div');
  calWrap.style.cssText = 'margin-top:12px;padding-top:10px;border-top:2px dashed #d6b68a;';
  const sIdx = state.seasonIndex || 0;
  const sName = D.SEASONS[sIdx] || 'はる';
  const fest = (D.FESTIVALS_BY_SEASON && D.FESTIVALS_BY_SEASON[sIdx]) || { emoji: '🏆', name: `${sName}のお祭り` };
  const collectorDays = D.COLLECTOR_DAYS || [5, 12];
  const bdayByDay = {};
  Object.values(D.VILLAGERS || {}).forEach(vil => {
    if (vil.birthday && vil.birthday.season === sIdx) {
      bdayByDay[vil.birthday.day] = vil;
    }
  });
  let calCells = '';
  for (let d = 1; d <= 15; d++) {
    const isToday = d === state.day;
    const bv = bdayByDay[d];
    const isCol = collectorDays.includes(d);
    const isFest = d === 15;
    const bg = isToday ? '#fef3c7' : isFest ? '#fee2e2' : bv ? '#fce7f3' : isCol ? '#e0f2fe' : '#fffaf0';
    const border = isToday ? '2px solid #d97706' : '1px solid #d6b68a';
    let badge = '';
    if (isFest) badge += `<div style="font-size:10px;line-height:1.15;color:#b91c1c;font-weight:800;">${fest.emoji}祭</div>`;
    if (bv) badge += `<div style="font-size:10px;line-height:1.15;color:#9d174d;font-weight:800;">🎂${bv.name.slice(0, 3)}</div>`;
    if (isCol) badge += `<div style="font-size:10px;line-height:1.15;color:#0369a1;font-weight:700;">🧳商</div>`;
    calCells += `<div style="background:${bg};border:${border};border-radius:6px;padding:4px 2px;min-height:42px;text-align:center;box-sizing:border-box;">
      <div style="font-size:10px;font-weight:900;color:${isToday ? '#b45309' : '#6b4e35'};">${d}日${isToday ? '★' : ''}</div>
      ${badge}
    </div>`;
  }
  calWrap.innerHTML = `
    <div style="font-size:12px;font-weight:900;color:#5c3416;margin-bottom:6px;">📅 ${sName}のカレンダー（15日お祭り：${fest.emoji}${fest.name}）</div>
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;">${calCells}</div>
    <div style="font-size:10px;color:#78441e;margin-top:5px;text-align:center;">🎂誕生日（贈物♥3倍） ／ 🧳珍品商（5・12日） ／ 🏆お祭り（15日）</div>
  `;
  body.appendChild(calWrap);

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
  // B2F以降はスタバレ風にスライム／コウモリが1〜2体出現
  const monsterIndices = new Set();
  if (floor >= 2) {
    const mCount = floor >= 6 ? 2 : 1;
    while (monsterIndices.size < mCount) {
      monsterIndices.add(Math.floor(Math.random() * 12));
    }
  }
  const monsterKind = floor >= 8
    ? { name: 'シャドースライム', emoji: '🟣', maxHp: 4, loot: 'gold_ore' }
    : floor >= 5
      ? { name: '洞窟コウモリ', emoji: '🦇', maxHp: 3, loot: 'silver_ore' }
      : { name: 'みどりスライム', emoji: '🟢', maxHp: 2, loot: 'copper_ore' };

  const rocks = Array.from({ length: 12 }, (_, i) => {
    const r = Math.random() + floor * 0.04 + luck * 0.35;
    let ore = 'copper_ore';
    if (floor >= 6 && r > 1.08) ore = 'diamond';
    else if (floor >= 4 && r > 0.85) ore = 'gold_ore';
    else if (floor >= 2 && r > 0.52) ore = 'silver_ore';
    else if (r < 0.28) ore = null; // empty stone
    const monster = monsterIndices.has(i) ? { ...monsterKind, hp: monsterKind.maxHp } : null;
    return {
      ore,
      isGemVisual: !monster && (ore === 'diamond' || ore === 'gold_ore'),
      monster,
      broken: false,
      isLadder: i === ladderIdx
    };
  });
  return {
    floor,
    rocks,
    ladderFound: false,
    log: floor >= 2
      ? `B${floor}F に到着！岩を砕いて鉱石を探し、魔物はタップで剣撃しよう！`
      : `B${floor}F に到着！岩をタップして鉱石やはしごを探そう！`
  };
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
    } else if (rk.monster && rk.monster.hp > 0) {
      const m = rk.monster;
      const pips = '●'.repeat(m.hp) + '○'.repeat(Math.max(0, m.maxHp - m.hp));
      cell.className = 'mine-cell gem-rock';
      cell.style.background = 'linear-gradient(180deg,#581c87,#3b0764)';
      cell.style.borderColor = '#e879f9';
      cell.innerHTML = `<span style="font-size:18px;line-height:1;">${m.emoji}</span><span style="font-size:8px;color:#fde047;letter-spacing:1px;">${pips}</span>`;
      cell.addEventListener('click', () => {
        if (!consumeEnergy(2, 1)) {
          ms.log = '体力が足りない！リュックで食べて回復しよう';
          renderMineModal();
          return;
        }
        m.hp -= 1;
        SoundFX.mine();
        if (m.hp > 0) {
          ms.log = `⚔️ ${m.name}に剣でヒット！（残りHP ${m.hp}/${m.maxHp}）`;
        } else {
          rk.broken = true;
          state.stats.mined = (state.stats.mined || 0) + 1;
          addSkillXp('mining', 15);
          const lootId = (ms.floor >= 7 && Math.random() < 0.22) ? 'diamond' : m.loot;
          const lKey = makeItemKey(lootId, 1);
          state.bag[lKey] = (state.bag[lKey] || 0) + 1;
          recordDiscovery(lootId);
          const lDef = D.getItemDef(lootId);
          SoundFX.harvest();
          let msg = `⚔️ ${m.name}を撃破！${lDef ? lDef.emoji + lDef.name : lootId}をドロップ！`;
          if (rk.isLadder) {
            ms.ladderFound = true;
            msg += ' 🪜 下の階へのはしごが出現！';
          }
          ms.log = msg;
        }
        updateHUD();
        saveState();
        renderMineModal();
      });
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
          <div class="portrait-frame" data-mood="${evMood}">
            <img class="portrait-img" src="${Sprites.portraitUrl(v.id, evMood)}" alt="${v.name}" />
            <div class="portrait-name">${v.name}</div>
          </div>
          <div class="speech-box" style="margin:0;flex:1;">${ev.text}</div>
        </div>
        ${rewardText ? `<div class="summary-weather" style="margin-top:10px;background:#fef3c7;border-color:#f59e0b;color:#78350f;">✨ 記念ギフトを受け取った：${rewardText}</div>` : ''}
      `;
      document.getElementById('heartEventModal').classList.remove('hidden');
      spawnPortraitSparkles(document.querySelector('#heartEventBody .portrait-frame'));
      SoundFX.fanfare();
      if (ev.rewardGold > 0) pulseGold();
      updateHUD();
      saveState();
      return true;
    }
  }
  return false;
}

// --- Villager Work-Time Role Services (09:00-17:00) ---
const VILLAGER_WORK_LINES = {
  goran:     '「いらっしゃい！大工のゴランだ。島の開拓や資材の調達なら任せな！」',
  chen:      '「いらっしゃい！行商のチェンだよ。今日の掘り出し物も見ていってね！」',
  mirabelle: '「いらっしゃい♪ 動物たちのお迎えも健康ケアも私に任せてね！」',
  lily:      '「やっほー！釣った魚、いい値で買い取るよ！今日の潮も読んであげる♪」',
  lilia:     '「ようこそ。森の薬草で、疲れた心と体を癒やしていきませんか？」',
  ren:       '「おう、鍛冶工房へようこそ。クラフトも鉱石の精錬も腕が鳴るぜ！」'
};

function renderVillagerWorkPanel(v, hearts, container) {
  state.dailyServices = state.dailyServices || {};
  const disc = Math.max(0.70, 1 - hearts * 0.06); // ♥5で最大30%割引
  const addServiceRow = (emoji, title, meta, btnLabel, disabled, onClick) => {
    const row = document.createElement('div');
    row.className = 'item-row';
    row.style.cssText = 'background:#fffbeb;border-color:#f59e0b;';
    row.innerHTML = `
      <div class="item-info">
        <div style="font-size:22px;width:28px;text-align:center;">${emoji}</div>
        <div>
          <div class="item-title">${title}</div>
          <div class="item-meta">${meta}</div>
        </div>
      </div>
      <div class="item-actions">
        <button class="mini-btn" type="button" ${disabled ? 'disabled style="opacity:0.55;"' : ''}>${btnLabel}</button>
      </div>
    `;
    const btn = row.querySelector('button');
    if (btn && !disabled) btn.addEventListener('click', onClick);
    container.appendChild(row);
  };

  if (v.id === 'goran') {
    addServiceRow('🔨', '島の開拓・建築を頼む', '橋・動物小屋・畑拡張・温泉などの建設', '開拓メニュー', false, () => {
      SoundFX.click(); closeAllModals(); openDevModal();
    });
    const matCost = Math.round(40 * disc);
    addServiceRow('🪵', '木材 ×5 を購入', `大工特価 ${matCost}G${hearts > 0 ? `（♥${hearts}割引）` : ''}`, `${matCost}G`, state.gold < matCost, () => {
      if (state.gold < matCost) return;
      state.gold -= matCost;
      const k = makeItemKey('wood', 1);
      state.bag[k] = (state.bag[k] || 0) + 5;
      SoundFX.coin(); saveState(); updateHUD();
      showToast('🪵 木材×5 を購入したよ！');
      openVillagerModal(v, 'happy', 'work');
    });
    addServiceRow('🪨', '石材 ×5 を購入', `大工特価 ${matCost}G${hearts > 0 ? `（♥${hearts}割引）` : ''}`, `${matCost}G`, state.gold < matCost, () => {
      if (state.gold < matCost) return;
      state.gold -= matCost;
      const k = makeItemKey('stone', 1);
      state.bag[k] = (state.bag[k] || 0) + 5;
      SoundFX.coin(); saveState(); updateHUD();
      showToast('🪨 石材×5 を購入したよ！');
      openVillagerModal(v, 'happy', 'work');
    });
  } else if (v.id === 'chen') {
    addServiceRow('🏪', 'チェンの行商ショップ', '種・肥料・すてき・アイテム売却', 'お店を開く', false, () => {
      SoundFX.click(); closeAllModals(); openShopModal('seeds');
    });
    const bargains = [
      { id: 'heart_herb', qty: 2, base: 90 },
      { id: 'copper_ore', qty: 2, base: 100 },
      { id: 'cheese',     qty: 2, base: 160 },
      { id: 'relax_tea',  qty: 2, base: 180 },
      { id: 'silver_ore', qty: 1, base: 110 }
    ];
    const b = bargains[(state.day + state.seasonIndex * 7) % bargains.length];
    const bDef = D.ITEMS[b.id] || { name: b.id, emoji: '🎁' };
    const price = Math.round(b.base * disc);
    const bought = !!state.dailyServices.chenBargain;
    addServiceRow('✨', `今日の掘り出し物：${bDef.name}×${b.qty}`, bought ? '本日は売切れ（また明日！）' : `1日1回限定特価 ${price}G${hearts > 0 ? `（♥${hearts}割引）` : ''}`, bought ? '売切れ' : `${price}G`, bought || state.gold < price, () => {
      if (bought || state.gold < price) return;
      state.gold -= price;
      state.dailyServices.chenBargain = true;
      const k = makeItemKey(b.id, 2);
      state.bag[k] = (state.bag[k] || 0) + b.qty;
      SoundFX.coin(); saveState(); updateHUD();
      showToast(`✨ ${bDef.name}×${b.qty} をお得に手に入れた！`);
      openVillagerModal(v, 'happy', 'work');
    });
  } else if (v.id === 'mirabelle') {
    addServiceRow('🐄', '動物・エサの販売', 'ニワトリ・ウシ・動物エサの購入', '動物屋へ', false, () => {
      SoundFX.click(); closeAllModals(); openShopModal('animals');
    });
    const cared = !!state.dailyServices.miraCare;
    const hasAnimals = state.animals && state.animals.length > 0;
    addServiceRow('❤️', '全動物の健康ケア（1日1回）', !hasAnimals ? 'まだ牧場に動物がいないよ' : cared ? '今日はケア済み！みんな元気だよ♪' : `全${state.animals.length}匹の愛情UP＋エサやり（無料）`, cared ? 'ケア済み' : 'お願いする', cared || !hasAnimals, () => {
      if (cared || !hasAnimals) return;
      state.dailyServices.miraCare = true;
      state.animals.forEach(a => {
        a.hearts = Math.min(5, (a.hearts || 0) + 0.5);
        a.fedToday = true;
      });
      SoundFX.heart(); saveState(); updateHUD();
      showToast(`❤️ 牧場の動物${state.animals.length}匹がピカピカ元気になった！`);
      openVillagerModal(v, 'happy', 'work');
    });
  } else if (v.id === 'lily') {
    const bonusPct = 25 + hearts * 5;
    let fishCount = 0, fishTotal = 0;
    const fishKeys = [];
    Object.entries(state.bag || {}).forEach(([k, qty]) => {
      if (!qty || qty <= 0) return;
      const { id, quality, shiny } = parseItemKey(k);
      const def = D.ITEMS[id];
      if (def && def.category === 'fish') {
        fishCount += qty;
        const unit = D.getSellPrice ? D.getSellPrice(id, quality, state.professions, shiny) : (def.sellPrice || 50);
        fishTotal += Math.round(unit * (1 + bonusPct / 100)) * qty;
        fishKeys.push(k);
      }
    });
    addServiceRow('🐟', `魚の一括高価買取（+${bonusPct}%）`, fishCount > 0 ? `手持ちの魚 ${fishCount}匹 → 合計 ${fishTotal.toLocaleString()}G` : '手持ちに魚がないよ（海岸で釣ろう！）', fishCount > 0 ? `${fishTotal}Gで売る` : '魚なし', fishCount === 0, () => {
      if (fishCount === 0) return;
      fishKeys.forEach(k => delete state.bag[k]);
      state.gold += fishTotal;
      if (state.stats) state.stats.totalEarned = (state.stats.totalEarned || 0) + fishTotal;
      SoundFX.coin(); saveState(); updateHUD();
      showToast(`🐟 魚${fishCount}匹を ${fishTotal.toLocaleString()}G で買い取ってもらった！`);
      openVillagerModal(v, 'happy', 'work');
    });
    const buffed = !!state.dailyServices.lilyTide;
    addServiceRow('🌊', '今日の潮読み（1日1回）', buffed ? '今日は大物運UP中！海や川で釣ろう♪' : '大物＆高品質魚のヒット率アップ！（無料）', buffed ? '発動中' : '教えてもらう', buffed, () => {
      state.dailyServices.lilyTide = true;
      state.fishingBuff = true;
      SoundFX.success(); saveState(); updateHUD();
      showToast('🌊 リリィの潮読み発動！今日は大物が釣れやすいよ！');
      openVillagerModal(v, 'happy', 'work');
    });
  } else if (v.id === 'lilia') {
    const healed = !!state.dailyServices.liliaHeal;
    const healCost = hearts >= 3 ? 0 : 50;
    addServiceRow('🍵', '森の薬草ケア（1日1回）', healed ? '本日はケア済みです（また明日♪）' : `体力＆満腹度を全回復（${healCost === 0 ? '♥3以上・無料！' : `${healCost}G`}）`, healed ? 'ケア済み' : (healCost === 0 ? '無料で受ける' : `${healCost}G`), healed || state.gold < healCost, () => {
      if (healed || state.gold < healCost) return;
      state.gold -= healCost;
      state.dailyServices.liliaHeal = true;
      state.stamina = MAX_STAMINA;
      state.fullness = MAX_FULLNESS;
      SoundFX.heart(); saveState(); updateHUD();
      showToast('🍵 薬草の香りで体力＆おなかが全回復した！');
      openVillagerModal(v, 'happy', 'work');
    });
    const herbSource = countItemInBag('wild_herb') >= 2 ? 'wild_herb'
      : countItemInBag('heart_herb') >= 2 ? 'heart_herb'
      : countItemInBag('forest_berry') >= 2 ? 'forest_berry' : null;
    const hName = herbSource && D.ITEMS[herbSource] ? D.ITEMS[herbSource].name : '野草/ベリー';
    addServiceRow('🌿', 'ハーブティー調合', herbSource ? `${hName}×2 → リラックスティー×1` : '野草・ハート草・森のベリーいずれか×2が必要', '調合する', !herbSource, () => {
      if (!herbSource) return;
      consumeItemFromBag(herbSource, 2);
      const tk = makeItemKey('relax_tea', hearts >= 3 ? 3 : 2);
      state.bag[tk] = (state.bag[tk] || 0) + 1;
      SoundFX.success(); saveState(); updateHUD();
      showToast('🍵 リラックスティーを調合してもらった！');
      openVillagerModal(v, 'happy', 'work');
    });
  } else if (v.id === 'ren') {
    addServiceRow('⚒️', 'クラフト＆道具強化', 'スプリンクラー・加工機・柵の製作', '工房を開く', false, () => {
      SoundFX.click(); closeAllModals(); openCraftModal('craft');
    });
    const refineSteps = [
      { from: 'copper_ore', to: 'silver_ore', label: '銅鉱石×3 → 銀鉱石×1' },
      { from: 'silver_ore', to: 'gold_ore',   label: '銀鉱石×3 → 金鉱石×1' },
      { from: 'gold_ore',   to: 'diamond',    label: '金鉱石×3 → ダイヤ×1' }
    ];
    refineSteps.forEach(rf => {
      const have = countItemInBag(rf.from);
      addServiceRow('💎', `鉱石精錬：${rf.label}`, `所持：${have}個`, '精錬する', have < 3, () => {
        if (countItemInBag(rf.from) < 3) return;
        consumeItemFromBag(rf.from, 3);
        const tk = makeItemKey(rf.to, 1);
        state.bag[tk] = (state.bag[tk] || 0) + 1;
        recordDiscovery(rf.to);
        SoundFX.success(); saveState(); updateHUD();
        showToast(`💎 ${D.ITEMS[rf.to].name} を精錬してもらった！`);
        openVillagerModal(v, 'happy', 'work');
      });
    });
  }

  // 仕事中でも雑談・プレゼントへ切り替えられる補助ボタン
  const switchBtn = document.createElement('button');
  switchBtn.type = 'button';
  switchBtn.className = 'mini-btn';
  switchBtn.style.cssText = 'width:100%;margin-top:4px;padding:7px;background:#fef3c7;color:#78350f;border:1.5px solid #d97706;';
  switchBtn.textContent = '💬 雑談・プレゼント画面へ切り替える';
  switchBtn.addEventListener('click', () => { SoundFX.click(); openVillagerModal(v, null, 'private'); });
  container.appendChild(switchBtn);
}

// --- Villager Modal (Stardew Framed Portrait + 5-Expression Mood + Typewriter Speech!) ---
function openVillagerModal(v, moodOverride = null, modeOverride = null) {
  modalOpen = true;
  if (!state.story) state.story = { openingSeen: true, chapter: 1, completedChapters: {}, metVillagers: {}, revealedFavorites: {}, bannerDismissed: false };
  const isFirstMeet = !state.story.metVillagers[v.id];
  if (isFirstMeet) {
    state.story.metVillagers[v.id] = true;
  }
  if (!state.talkedToday[v.id]) {
    state.talkedToday[v.id] = true;
    state.hearts[v.id] = Math.min(5, (state.hearts[v.id] || 0) + 0.5);
    saveState();
    if (checkAndTriggerHeartEvent(v.id)) return;
  } else if (isFirstMeet) {
    saveState();
  }
  const hearts = Math.floor(state.hearts[v.id] || 0);
  const isBday = !!(v.birthday && v.birthday.season === state.seasonIndex && v.birthday.day === state.day);
  const workingNow = isVillagerWorking(v);
  const mode = modeOverride || (isFirstMeet ? 'private' : (workingNow ? 'work' : 'private'));

  document.getElementById('villagerName').textContent = isBday ? `🎂 ${v.name}（誕生日！）` : `💬 ${v.name}`;
  document.getElementById('villagerRole').textContent = mode === 'work'
    ? `🟢 ${v.role}・営業中 (9:00-17:00)`
    : workingNow
      ? `💬 ${v.role}（雑談モード）`
      : `🌅 ${v.role}・プライベート (営業 9:00-17:00)`;
  document.getElementById('villagerHearts').textContent = `${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)} (${hearts}/5)`;

  const portraitEl = document.getElementById('villagerPortrait');
  const portraitNameEl = document.getElementById('villagerPortraitName');
  const mood = moodOverride || (isFirstMeet || isBday ? 'happy' : hearts >= 4 ? 'blush' : 'normal');
  if (portraitEl) {
    portraitEl.src = Sprites.portraitUrl(v.id, mood);
    const frame = portraitEl.closest('.portrait-frame');
    if (frame) {
      frame.dataset.mood = mood;
      spawnPortraitSparkles(frame);
    }
  }
  if (portraitNameEl) portraitNameEl.textContent = v.name;

  const line = (isFirstMeet && v.firstMeetLine)
    ? `「${v.firstMeetLine}」`
    : (mode === 'work' && VILLAGER_WORK_LINES[v.id]
      ? VILLAGER_WORK_LINES[v.id]
      : `「${D.getVillagerDialogue ? D.getVillagerDialogue(v, state) : v.lines[(state.day + hearts) % v.lines.length]}」`);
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
  const secTitle = document.querySelector('#villagerModal .gift-section-title');
  if (secTitle) secTitle.textContent = mode === 'work' ? `💼 ${v.role}のサービス` : '🎁 プレゼントをわたす';

  // 仕事時間モード：専用役割サービスパネルを表示
  if (mode === 'work') {
    renderVillagerWorkPanel(v, hearts, giftList);
    document.getElementById('villagerModal').classList.remove('hidden');
    return;
  }

  // プライベートモード：仕事中なら仕事画面へ戻すボタン、営業時間外なら案内バーを表示
  if (workingNow) {
    const backWork = document.createElement('button');
    backWork.type = 'button';
    backWork.className = 'mini-btn';
    backWork.style.cssText = 'width:100%;margin-bottom:6px;padding:7px;background:#dcfce7;color:#166534;border:1.5px solid #22c55e;';
    backWork.textContent = `🔨 ${v.role}の営業メニューへ戻る`;
    backWork.addEventListener('click', () => { SoundFX.click(); openVillagerModal(v, null, 'work'); });
    giftList.appendChild(backWork);
  } else {
    const offNote = document.createElement('div');
    offNote.style.cssText = 'font-size:11px;color:#78350f;background:#fef3c7;border:1.5px solid #f59e0b;border-radius:6px;padding:5px 8px;font-weight:700;margin-bottom:6px;';
    offNote.textContent = `🌅 いまはプライベート時間（${v.role}の営業は 09:00〜17:00）`;
    giftList.appendChild(offNote);
  }

  // 好物の段階開示：贈って判明した品＋♥数に応じて1つずつ公開（最初は「？？？」）
  const revList = (state.story && state.story.revealedFavorites && state.story.revealedFavorites[v.id]) || [];
  const favNames = (v.favorites || []).map((fid, idx) => {
    const revealed = idx < hearts || revList.includes(fid);
    if (!revealed) return '？？？';
    const fd = D.getItemDef(fid);
    return fd ? fd.name : fid;
  }).join('・');
  const bdayLabel = v.birthday ? ` ・ 🎂 ${D.SEASONS[v.birthday.season]}${v.birthday.day}日` : '';
  if (favNames) {
    const favNote = document.createElement('div');
    favNote.style.cssText = 'font-size:11px;color:#9d174d;background:#fdf2f8;border:1.5px solid #f9a8d4;border-radius:6px;padding:5px 8px;font-weight:800;';
    const bondId = hearts >= 2 && D.VILLAGER_BONDS && D.VILLAGER_BONDS[v.id];
    const bondName = bondId && D.VILLAGERS[bondId] ? ` ・ 仲良し: ${D.VILLAGERS[bondId].name}` : '';
    favNote.textContent = `💖 好物メモ：${favNames}${bdayLabel}${isBday ? '（今日3倍！）' : ''}${bondName}`;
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
          if (isFav) {
            if (!state.story) state.story = { openingSeen: true, chapter: 1, completedChapters: {}, metVillagers: {}, revealedFavorites: {}, bannerDismissed: false };
            if (!state.story.revealedFavorites) state.story.revealedFavorites = {};
            if (!Array.isArray(state.story.revealedFavorites[v.id])) state.story.revealedFavorites[v.id] = [];
            if (!state.story.revealedFavorites[v.id].includes(e.id)) state.story.revealedFavorites[v.id].push(e.id);
          }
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

  if (currentBookTab === 'story') {
    const st = state.story || { openingSeen: false, chapter: 1, completedChapters: {}, metVillagers: {} };
    const chapters = D.STORY_CHAPTERS || [];
    const doneCh = chapters.filter(c => st.completedChapters && st.completedChapters[c.id]).length;
    subbar.innerHTML = `メイン物語: <strong>${doneCh} / ${chapters.length}章</strong>${doneCh >= chapters.length ? ' ✨ 復興達成！' : ''}`;

    // オープニング回想カード
    const opRow = document.createElement('div');
    opRow.className = 'item-row';
    opRow.style.cssText = 'background:#fffbeb;border-color:#f59e0b;';
    opRow.innerHTML = `
      <div class="item-info">
        <div style="font-size:20px;width:28px;text-align:center;">🌅</div>
        <div>
          <div class="item-title">プロローグ：そよかぜ島へようこそ</div>
          <div class="item-meta">先代から牧場を受け継ぎ、ゴラン＆チェンに迎えられた始まりの朝</div>
        </div>
      </div>
      <div class="item-actions">
        <button class="mini-btn storyReplayBtn" type="button">回想</button>
      </div>
    `;
    opRow.querySelector('.storyReplayBtn').addEventListener('click', () => {
      SoundFX.click();
      openStorySceneModal('🌅 プロローグ：そよかぜ島へようこそ', D.OPENING_SCENES || [], null, () => openBookModal('story'));
    });
    list.appendChild(opRow);

    // 全5章リスト
    chapters.forEach(ch => {
      const done = !!(st.completedChapters && st.completedChapters[ch.id]);
      const isCurrent = !done && (st.chapter || 1) === ch.id;
      const locked = !done && ch.id > (st.chapter || 1);
      const row = document.createElement('div');
      row.className = 'item-row';
      if (isCurrent) row.style.cssText = 'background:#f0fdf4;border-color:#22c55e;';
      else if (locked) row.style.cssText = 'opacity:0.62;';
      const rewardLabel = ch.rewardItem && D.getItemDef(ch.rewardItem)
        ? `${ch.rewardGold}G ＋ ${D.getItemDef(ch.rewardItem).name}×${ch.rewardQty}`
        : `${ch.rewardGold}G`;
      row.innerHTML = `
        <div class="item-info">
          <div style="font-size:20px;width:28px;text-align:center;">${done ? '✅' : isCurrent ? '📖' : '🔒'}</div>
          <div>
            <div class="item-title">${ch.title}</div>
            <div class="item-meta">${locked ? '前の章を進めると解放されます' : `${ch.summary}<br><strong>目標：${ch.goalText}</strong>（報酬: ${rewardLabel}）`}</div>
          </div>
        </div>
        <div class="item-actions">
          ${done
            ? '<button class="mini-btn storyChReplayBtn" type="button">回想</button>'
            : isCurrent
              ? '<span class="upgrade-done" style="background:#dcfce7;color:#166534;">進行中</span>'
              : '<span class="item-meta">未解放</span>'
          }
        </div>
      `;
      const repBtn = row.querySelector('.storyChReplayBtn');
      if (repBtn) {
        repBtn.addEventListener('click', () => {
          SoundFX.click();
          openStorySceneModal(`📖 ${ch.title}`, ch.scenes || [], null, () => openBookModal('story'));
        });
      }
      list.appendChild(row);
    });

    // 手紙ストーリーチェーン（既存の4段階サイドストーリー）進捗
    const mailChain = D.MAIL_STORY_CHAIN || [];
    if (mailChain.length > 0) {
      const mHead = document.createElement('div');
      mHead.style.cssText = 'font-size:12px;font-weight:900;color:#6e3616;margin:8px 0 2px;padding-left:2px;';
      mHead.textContent = `✉️ 手紙のサイドストーリー（${Math.min(state.mailChainStage || 0, mailChain.length)}/${mailChain.length}）`;
      list.appendChild(mHead);
      mailChain.forEach(mc => {
        const unlocked = (state.mailChainStage || 0) >= mc.stage;
        const mRow = document.createElement('div');
        mRow.className = 'item-row';
        if (!unlocked) mRow.style.opacity = '0.58';
        mRow.innerHTML = `
          <div class="item-info">
            <div style="font-size:18px;width:26px;text-align:center;">${unlocked ? '✉️' : '🔒'}</div>
            <div>
              <div class="item-title">${unlocked ? mc.title : `【島物語 ${mc.stage}/${mailChain.length}】？？？`}</div>
              <div class="item-meta">${unlocked ? mc.body : '島暮らしを進めるとポストに届きます'}</div>
            </div>
          </div>
        `;
        list.appendChild(mRow);
      });
    }
    return;
  }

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

  if (currentBookTab === 'varieties') {
    const allVars = Object.values(state.varieties || {}).sort((a, b) => {
      if (a.cropId !== b.cropId) return D.CROP_IDS.indexOf(a.cropId) - D.CROP_IDS.indexOf(b.cropId);
      return (b.generation - a.generation) || a.id.localeCompare(b.id);
    });
    const bredCount = allVars.filter(v => v.generation > 0).length;
    subbar.innerHTML = `登録品種: <strong>${allVars.length}種</strong>（新品種 <strong>${bredCount}種</strong>）`;
    allVars.forEach(v => {
      const t = v.traits;
      const cropDef = D.CROPS[v.cropId] || { name: v.cropId };
      const isAct = state.activeVariety && state.activeVariety[v.cropId] === v.id;
      const seedCnt = (state.varietySeeds && state.varietySeeds[v.id]) || 0;
      let parentNote = '在来種（初期品種）';
      if (Array.isArray(v.parents) && v.parents.length === 2) {
        const p1 = state.varieties[v.parents[0]];
        const p2 = state.varieties[v.parents[1]];
        const yrPrefix = v.bornYear ? `第${v.bornYear}年誕生・` : '交配誕生・';
        parentNote = `${yrPrefix}親: ${(p1 ? p1.name : v.parents[0])} × ${(p2 ? p2.name : v.parents[1])}`;
      }
      const canRelease = v.generation > 0 && !isAct;
      const row = document.createElement('div');
      row.className = 'item-row';
      if (v.generation > 0) row.style.cssText = 'background:#f0fdf4;border-color:#34d399;';
      row.innerHTML = `
        <div class="item-info">
          ${renderVarietySwatchHtml(v)}
          <div>
            <div class="item-title">${v.name} <span style="font-size:10px;color:#047857;">[${cropDef.name} / ${v.bornYear ? `第${v.bornYear}年・` : ''}G${v.generation}]</span></div>
            <div class="item-meta">日数:${t.days}日 収量:${t.yield} 甘:${t.sweetness} 寒:${t.coldRes} 暑:${t.heatRes} 病:${t.pestRes} 持:${t.shelfLife}日</div>
            <div class="item-meta" style="font-size:10px;color:#78441e;">${parentNote} ・ 種:🌱${seedCnt}</div>
          </div>
        </div>
        <div class="item-actions" style="display:flex;gap:4px;align-items:center;">
          ${isAct ? '<span class="upgrade-done">植付中</span>' : '<button class="mini-btn setBookVarBtn" type="button">使う</button>'}
          ${canRelease ? '<button class="mini-btn relBookVarBtn" type="button" style="background:#fee2e2;color:#991b1b;border-color:#f87171;">手放す</button>' : ''}
        </div>
      `;
      const btn = row.querySelector('.setBookVarBtn');
      if (btn) {
        btn.addEventListener('click', () => {
          state.activeVariety[v.cropId] = v.id;
          SoundFX.click(); saveState();
          showToast(`🌱 ${cropDef.name}の植付品種を「${v.name}」に変更！`);
          renderBookContent();
        });
      }
      const rBtn = row.querySelector('.relBookVarBtn');
      if (rBtn) {
        rBtn.addEventListener('click', () => {
          delete state.varieties[v.id];
          if (state.varietySeeds) delete state.varietySeeds[v.id];
          SoundFX.click(); saveState(); updateHUD();
          showToast(`🌿 品種「${v.name}」を手放しました`);
          renderBookContent();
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
      const cropDays = getPlotCropDays(p);
      if (def && p.crop.age >= cropDays) {
        const variety = getPlotVariety(p);
        const yieldQty = (variety && variety.traits && Number.isFinite(variety.traits.yield)) ? Math.max(1, variety.traits.yield) : 1;
        const q = rollHarvestQuality(p);
        const ik = makeItemKey(def.id, q);
        state.bag[ik] = (state.bag[ik] || 0) + yieldQty;
        if (variety && variety.id) {
          if (!state.varietySeeds) state.varietySeeds = {};
          state.varietySeeds[variety.id] = (state.varietySeeds[variety.id] || 0) + 1;
        }
        recordDiscovery(def.id);
        state.stats.harvests = (state.stats.harvests || 0) + yieldQty;
        if (q === 3) state.stats.star3 = (state.stats.star3 || 0) + 1;
        if (def.regrow > 0) {
          p.crop.age = Math.max(0, cropDays - def.regrow);
          p.crop.sunPoints = 2;
          p.crop.waterPoints = 1;
        } else {
          p.crop = null;
          p.fertilized = false;
        }
        harvested += yieldQty;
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
  const curArea = getCurrentArea();
  const displayArea = curArea === 'house' ? 'farm' : curArea;

  // 1. 島全体エリア接続マップ（キミと育つ島準拠・9エリア構成）
  const grid = document.getElementById('worldMapGrid');
  if (grid) {
    const nodes = [
      { id: 'mountain',     col: 4, row: 1, icon: '⛰️', label: '山・鉱山', req: 'bridge',       sx: 10, sy: 13 },
      { id: 'grassland',    col: 2, row: 2, icon: '🌼', label: '草原',     req: null,           sx: 10, sy: 8 },
      { id: 'town2',        col: 3, row: 2, icon: '🏡', label: '街2',      req: null,           sx: 10, sy: 7 },
      { id: 'farm',         col: 1, row: 3, icon: '🌾', label: '牧場',     req: null,           sx: 8,  sy: 8 },
      { id: 'meadow_hub',   col: 2, row: 3, icon: '🌿', label: '緑地帯',   req: null,           sx: 8,  sy: 7 },
      { id: 'town1',        col: 3, row: 3, icon: '🏘️', label: '街1',      req: null,           sx: 10, sy: 7 },
      { id: 'forest',       col: 4, row: 3, icon: '🌲', label: '森林',     req: 'bridge',       sx: 9,  sy: 9 },
      { id: 'secret_woods', col: 5, row: 3, icon: '✨', label: '秘密の森', req: 'secret_woods', sx: 4,  sy: 7 },
      { id: 'beach',        col: 2, row: 4, icon: '🏖️', label: '海岸',     req: null,           sx: 9,  sy: 7 }
    ];
    grid.innerHTML = '';
    nodes.forEach(n => {
      const locked = n.req && !(state.projects && state.projects[n.req]);
      const active = displayArea === n.id;
      const vHere = getActiveVillagers().filter(v => getVillagerArea(v) === n.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.gridColumn = String(n.col);
      btn.style.gridRow = String(n.row);
      btn.style.padding = '5px 2px';
      btn.style.borderRadius = '8px';
      btn.style.border = active ? '2px solid #d97706' : '1.5px solid #9c7244';
      btn.style.background = active ? '#fef3c7' : locked ? '#d6cfc2' : '#fff8e7';
      btn.style.color = locked ? '#6b645c' : '#4a2a12';
      btn.style.fontWeight = '700';
      btn.style.fontSize = '10px';
      btn.style.lineHeight = '1.2';
      btn.style.cursor = locked ? 'not-allowed' : 'pointer';
      btn.innerHTML = `${locked ? '🔒' : (active ? '📍' : n.icon)}<br>${n.label}${vHere.length ? `<div style="font-size:8px;color:#92400e;">👤${vHere.length}</div>` : ''}`;
      btn.addEventListener('click', () => {
        if (locked) {
          showToast(n.req === 'bridge' ? '🔨 開拓で「東の橋」を直すと行けるよ！' : '🔨 開拓で「秘密の森の倒木撤去」をすると行けるよ！');
          return;
        }
        if (displayArea === n.id && !isIndoors()) { closeAllModals(); return; }
        closeAllModals();
        travelToArea(n.id, n.sx, n.sy, 'down');
      });
      grid.appendChild(btn);
    });
  }
  const titleEl = document.getElementById('minimapAreaTitle');
  if (titleEl && AREA_META[displayArea]) {
    titleEl.textContent = `現在エリア：${AREA_META[displayArea].name}（タップで移動可）`;
  }

  // 2. 現在エリアのミニマップ描画
  const mc = document.getElementById('minimapCanvas');
  const mctx = mc.getContext('2d');
  const S = Math.max(6, Math.floor(Math.min(mc.width / MAP_W, mc.height / MAP_H)));
  const ox = Math.floor((mc.width - MAP_W * S) / 2);
  const oy = Math.floor((mc.height - MAP_H * S) / 2);
  mctx.clearRect(0, 0, mc.width, mc.height);
  mctx.fillStyle = '#3b2514';
  mctx.fillRect(0, 0, mc.width, mc.height);

  const pal = (Sprites.palettes && Sprites.palettes[state.seasonIndex]) || { base: '#7cb548', waterMid: '#3a91c2', treeDark: '#357031' };
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const t = staticMap[y][x];
      let col = pal.base;
      if (t === 'water') col = pal.waterMid;
      else if (t === 'sand') col = '#f2d99b';
      else if (t === 'mountain') col = '#9a8f7e';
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
      else if (t === 'cottage') col = '#a46b3e';
      else if (t === 'mine') col = '#615d5a';
      else if (t === 'hotspring') col = '#38bdf8';
      else if (t === 'minecart') col = '#fbbf24';
      else if (t === 'big_log') col = '#78350f';
      else if (t === 'tree' || t === 'fence') col = pal.treeDark;
      else if (t === 'rock') col = '#858e99';
      if (isFarmArea() && state.plots[`${x},${y}`] && state.plots[`${x},${y}`].tilled) col = '#89562b';
      mctx.fillStyle = col;
      mctx.fillRect(ox + x * S, oy + y * S, S, S);
    }
  }
  // 現在エリアの住人アイコン
  mctx.imageSmoothingEnabled = false;
  getVillagersInCurrentArea().forEach(v => {
    const vs = getVillagerState(v);
    if (vs.atHome) return;
    const iconSize = 13;
    const vtx = Math.floor(vs.x / TILE), vty = Math.floor(vs.y / TILE);
    const cx = Math.max(1, Math.min(mc.width - iconSize - 1, Math.round(ox + vtx * S + S / 2 - iconSize / 2)));
    const cy = Math.max(1, Math.min(mc.height - iconSize - 1, Math.round(oy + vty * S + S / 2 - iconSize / 2)));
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
  mctx.fillRect(ox + pt.tx * S + 1, oy + pt.ty * S + 1, Math.max(5, S - 2), Math.max(5, S - 2));
  mctx.fillStyle = '#ef4444';
  mctx.fillRect(ox + pt.tx * S + 2, oy + pt.ty * S + 2, Math.max(3, S - 4), Math.max(3, S - 4));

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

// --- メインシナリオ＆オープニング演出 ---
let storyQueueState = null;

function formatStoryText(raw) {
  const name = (state && state.profile && state.profile.name) || 'そら';
  const farm = (state && state.profile && state.profile.farmName) || 'そよかぜ牧場';
  return String(raw || '').replace(/\{name\}/g, name).replace(/\{farm\}/g, farm);
}

function renderStoryStep() {
  if (!storyQueueState) return;
  const { title, scenes, index, reward } = storyQueueState;
  const beat = scenes[index];
  if (!beat) {
    finishStoryScene();
    return;
  }
  const v = D.VILLAGERS[beat.speaker] || D.VILLAGERS.goran;
  const titleEl = document.getElementById('storyModalTitle');
  const portEl = document.getElementById('storyPortrait');
  const nameEl = document.getElementById('storySpeakerName');
  const speechEl = document.getElementById('storySpeech');
  const stepEl = document.getElementById('storyStepText');
  const nextBtn = document.getElementById('storyNextBtn');
  const rewEl = document.getElementById('storyRewardBox');

  if (titleEl) titleEl.textContent = title;
  if (portEl) {
    portEl.src = Sprites.portraitUrl(v.id, beat.mood || 'normal');
    const frame = portEl.closest('.portrait-frame');
    if (frame) frame.dataset.mood = beat.mood || 'normal';
  }
  if (nameEl) nameEl.textContent = v.name;
  if (stepEl) stepEl.textContent = `${index + 1} / ${scenes.length}`;
  const isLast = index >= scenes.length - 1;
  if (nextBtn) nextBtn.textContent = isLast ? '✨ 物語を閉じる' : 'つぎへ ▶';

  if (rewEl) {
    if (isLast && reward && (reward.gold > 0 || reward.itemName)) {
      const parts = [];
      if (reward.gold > 0) parts.push(`+${reward.gold}G`);
      if (reward.itemName) parts.push(`${reward.itemName}×${reward.qty || 1}`);
      rewEl.textContent = `🎁 章クリア報酬：${parts.join(' ／ ')}`;
      rewEl.classList.remove('hidden');
    } else {
      rewEl.classList.add('hidden');
    }
  }

  const line = `「${formatStoryText(beat.text)}」`;
  if (dialogueTimer) { clearInterval(dialogueTimer); dialogueTimer = null; }
  if (appSettings.fastAnim) {
    if (speechEl) speechEl.textContent = line;
  } else if (speechEl) {
    speechEl.textContent = '';
    let charIdx = 0;
    dialogueTimer = setInterval(() => {
      charIdx += 2;
      speechEl.textContent = line.slice(0, charIdx);
      if (charIdx >= line.length) {
        clearInterval(dialogueTimer);
        dialogueTimer = null;
      }
    }, 20);
  }
}

function finishStoryScene() {
  if (dialogueTimer) { clearInterval(dialogueTimer); dialogueTimer = null; }
  const doneCb = storyQueueState && storyQueueState.onDone;
  storyQueueState = null;
  const el = document.getElementById('storyModal');
  if (el) el.classList.add('hidden');
  modalOpen = false;
  if (typeof doneCb === 'function') doneCb();
}

function openStorySceneModal(title, scenes, reward = null, onDone = null) {
  if (!Array.isArray(scenes) || scenes.length === 0) {
    if (typeof onDone === 'function') onDone();
    return;
  }
  closeAllModals();
  modalOpen = true;
  storyQueueState = { title, scenes, index: 0, reward, onDone };
  const el = document.getElementById('storyModal');
  if (el) el.classList.remove('hidden');
  renderStoryStep();
}

function maybeTriggerOpeningStory() {
  if (!state || onTitleScreen || modalOpen) return false;
  if (!state.story) state.story = { openingSeen: false, chapter: 1, completedChapters: {}, metVillagers: {}, revealedFavorites: {}, bannerDismissed: false };
  if (state.story.openingSeen) return false;
  state.story.openingSeen = true;
  saveState();
  openStorySceneModal('🌅 島の物語：プロローグ', D.OPENING_SCENES || [], null, () => {
    updateTutorialGuide();
  });
  return true;
}

function isStoryChapterConditionMet(chId) {
  if (!state) return false;
  const st = state.story || {};
  const metCount = Object.keys(st.metVillagers || {}).length;
  const devDone = Object.values(state.projects || {}).filter(Boolean).length;
  const bundleDone = Object.values(state.bundleCompleted || {}).filter(Boolean).length;
  const maxHeart = Math.max(0, ...Object.values(state.hearts || {}).map(h => Math.floor(h || 0)));
  if (chId === 1) {
    const shippedOrEarned = getPendingShipGold() > 0 || (state.stats && state.stats.totalEarned > 0);
    return (state.stats && state.stats.harvests > 0) && shippedOrEarned && metCount >= 1;
  }
  if (chId === 2) return !!(state.projects && state.projects.bridge);
  if (chId === 3) return bundleDone >= 1 || !!(state.projects && state.projects.secret_woods);
  if (chId === 4) return maxHeart >= 3 || (state.festivalDoneSeason != null && state.festivalDoneSeason >= 0);
  if (chId === 5) return devDone >= 5;
  return false;
}

function checkStoryProgress() {
  if (!state || onTitleScreen || modalOpen) return false;
  if (!state.story) state.story = { openingSeen: true, chapter: 1, completedChapters: {}, metVillagers: {}, revealedFavorites: {}, bannerDismissed: false };
  if (!state.story.openingSeen) return false;
  const chapters = D.STORY_CHAPTERS || [];
  const curId = state.story.chapter || 1;
  const ch = chapters.find(c => c.id === curId);
  if (!ch || (state.story.completedChapters && state.story.completedChapters[ch.id])) return false;
  if (!isStoryChapterConditionMet(ch.id)) return false;

  if (!state.story.completedChapters) state.story.completedChapters = {};
  state.story.completedChapters[ch.id] = true;
  state.story.chapter = Math.min(chapters.length + 1, ch.id + 1);
  if (ch.rewardGold > 0) {
    state.gold += ch.rewardGold;
    state.stats.totalEarned = (state.stats.totalEarned || 0) + ch.rewardGold;
    pulseGold();
  }
  let rewardItemName = '';
  if (ch.rewardItem && ch.rewardQty > 0) {
    addItemToBag(ch.rewardItem, 1, ch.rewardQty);
    const def = D.getItemDef(ch.rewardItem);
    rewardItemName = def ? def.name : ch.rewardItem;
  }
  SoundFX.fanfare();
  saveState();
  openStorySceneModal(
    ch.isEnding ? `🎉 ${ch.title}（復興達成！）` : `📖 ${ch.title} クリア！`,
    ch.scenes || [],
    { gold: ch.rewardGold, itemName: rewardItemName, qty: ch.rewardQty },
    () => {
      updateHUD();
      updateTutorialGuide();
    }
  );
  return true;
}

// --- 初回3ステップ初心者ガイド ＋ メイン物語バナー ---
function updateTutorialGuide() {
  const elBanner = document.getElementById('tutorialBanner');
  const elBadge = document.getElementById('tutorialStepBadge');
  const elText = document.getElementById('tutorialText');
  if (!elBanner || !state.tutorial) return;
  if (onTitleScreen) {
    elBanner.classList.add('hidden');
    return;
  }
  if ((state.stats.harvests || 0) > 0 && (getPendingShipGold() > 0 || state.day >= 2 || (state.stats.totalEarned || 0) > 0)) {
    state.tutorial.step1 = true;
  }
  if (state.day >= 2 || state.seasonIndex > 0 || state.year > 1) {
    state.tutorial.step3 = true;
  }
  if (!state.tutorial.rewarded && state.tutorial.step1 && state.tutorial.step2 && state.tutorial.step3) {
    state.tutorial.rewarded = true;
    state.gold += 100;
    SoundFX.fanfare();
    pulseGold();
    showToast('🎉 牧場ガイド完了！お祝い 100G を受け取ったよ！');
    saveState();
    elGold.textContent = state.gold.toLocaleString();
  }

  // 初心者3ステップが未完了かつ閉じていない場合はそれを優先表示
  if (!state.tutorial.dismissed && !state.tutorial.rewarded) {
    elBanner.classList.remove('hidden');
    elBanner.dataset.mode = 'tutorial';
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
    return;
  }

  // チュートリアル終了後は、メイン物語の現在章目標を表示（タップで物語ノートへ）
  const st = state.story;
  const chapters = D.STORY_CHAPTERS || [];
  const curCh = st && !st.bannerDismissed ? chapters.find(c => c.id === (st.chapter || 1)) : null;
  if (curCh && !(st.completedChapters && st.completedChapters[curCh.id])) {
    elBanner.classList.remove('hidden');
    elBanner.dataset.mode = 'story';
    elBadge.textContent = `第${curCh.id}章`;
    elText.textContent = `📖 ${curCh.goalText}`;
  } else {
    elBanner.classList.add('hidden');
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
        <div class="setting-row">
          <span>✨ HD-2D高画質描画</span>
          <button id="toggleHd2dBtn" class="toggle-btn ${appSettings.hd2d !== false ? 'on' : ''}" type="button">${appSettings.hd2d !== false ? 'ON' : 'OFF'}</button>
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
    body.querySelector('#toggleHd2dBtn').addEventListener('click', () => {
      appSettings.hd2d = appSettings.hd2d === false;
      saveAppSettings();
      SoundFX.click();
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
