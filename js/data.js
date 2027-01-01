// Game Data Definitions for Soyokaze Island (Stardew Valley & Harvest Moon inspired)
(typeof window !== 'undefined' ? window : globalThis).GameData = (function () {
  const SEASONS = ['はる', 'なつ', 'あき', 'ふゆ'];

  const WEATHERS = {
    sunny:  { id: 'sunny',  icon: '☀️', label: 'はれ',     sun: 2, autoWater: false },
    cloudy: { id: 'cloudy', icon: '☁️', label: 'くもり',   sun: 1, autoWater: false },
    rainy:  { id: 'rainy',  icon: '☔', label: 'あめ',     sun: 0, autoWater: true  },
    storm:  { id: 'storm',  icon: '🌀', label: 'たいふう', sun: 0, autoWater: true  }
  };

  // Daily TV Fortune (Stardew-style Luck!)
  const FORTUNES = [
    { id: 'best',  label: '精霊が最高にごきげん！', emoji: '🌟', bonus: 0.25, desc: '鉱山のレア鉱石・釣り大物・★3確率が大幅UP！' },
    { id: 'good',  label: '精霊はいい気分♪',       emoji: '✨', bonus: 0.12, desc: 'ちょっと良いことが起きやすい日！' },
    { id: 'norm',  label: 'おだやかな一日',         emoji: '☁️', bonus: 0.0,  desc: 'いつも通りのそよかぜ島。コツコツ楽しもう。' },
    { id: 'low',   label: '精霊は少しお疲れ気味',   emoji: '🌧️', bonus: -0.05, desc: '無理せず畑や動物のお世話をしよう。' },
    { id: 'lucky', label: '黄金のそよかぜ日和！',   emoji: '🍀', bonus: 0.18, desc: '掘り出し物や大物に出会える予感！' }
  ];

  const QUALITIES = {
    1: { stars: '★1', label: 'ふつう', mult: 1.0, color: '#fff8e7' },
    2: { stars: '★2', label: '上物',   mult: 1.5, color: '#93c5fd' },
    3: { stars: '★3', label: '極上',   mult: 2.2, color: '#fde047' },
    4: { stars: '★4', label: '至高',   mult: 2.8, color: '#f472b6' },
    5: { stars: '★5', label: '伝説',   mult: 3.5, color: '#c084fc' }
  };

  // Crops (season: 0=春, 1=夏, 2=秋, 3=冬)
  const CROPS = {
    turnip:     { id: 'turnip',     name: 'カブ',         seedName: 'カブの種',         seasons: [0, 3], seedPrice: 20,  sellPrice: 60,  days: 2, regrow: 0, eatStamina: 12, eatFull: 12, desc: '2日で育つ定番やさい（春・冬）' },
    potato:     { id: 'potato',     name: 'ジャガイモ',   seedName: 'ジャガイモの種',   seasons: [0],    seedPrice: 40,  sellPrice: 130, days: 4, regrow: 0, eatStamina: 16, eatFull: 20, desc: '4日で育つホクホク芋（春）' },
    strawberry: { id: 'strawberry', name: 'イチゴ',       seedName: 'イチゴの種',       seasons: [0],    seedPrice: 80,  sellPrice: 190, days: 5, regrow: 3, eatStamina: 20, eatFull: 18, desc: '3日ごとに実る人気果物（春）' },
    tomato:     { id: 'tomato',     name: 'トマト',       seedName: 'トマトの種',       seasons: [1],    seedPrice: 70,  sellPrice: 170, days: 4, regrow: 2, eatStamina: 18, eatFull: 16, desc: '2日ごとに実る夏野菜（夏）' },
    corn:       { id: 'corn',       name: 'トウモロコシ', seedName: 'トウモロコシの種', seasons: [1, 2], seedPrice: 100, sellPrice: 280, days: 6, regrow: 3, eatStamina: 24, eatFull: 28, desc: '夏〜秋にまたがり3日ごとに実る黄金の恵み！' },
    melon:      { id: 'melon',      name: 'メロン',       seedName: 'メロンの種',       seasons: [1],    seedPrice: 180, sellPrice: 520, days: 6, regrow: 0, eatStamina: 35, eatFull: 30, desc: '極上なら1,144Gの高級品！（夏）' },
    pumpkin:    { id: 'pumpkin',    name: 'カボチャ',     seedName: 'カボチャの種',     seasons: [2],    seedPrice: 90,  sellPrice: 290, days: 5, regrow: 0, eatStamina: 25, eatFull: 32, desc: '秋の味覚！ずっしり高値（秋）' },
    yam:        { id: 'yam',        name: 'サツマイモ',   seedName: 'サツマイモの種',   seasons: [2],    seedPrice: 60,  sellPrice: 160, days: 3, regrow: 2, eatStamina: 22, eatFull: 30, desc: '2日ごとに採れる秋の稼ぎ頭（秋）' },
    winterherb: { id: 'winterherb', name: 'ふゆのハーブ', seedName: '冬ハーブの種',     seasons: [3],    seedPrice: 75,  sellPrice: 240, days: 3, regrow: 0, eatStamina: 30, eatFull: 22, desc: '雪の中でも育つ香り豊かな草（冬）' },
    daikon:     { id: 'daikon',     name: 'ダイコン',     seedName: 'ダイコンの種',     seasons: [3],    seedPrice: 100, sellPrice: 340, days: 5, regrow: 0, eatStamina: 26, eatFull: 34, desc: '5日でずっしり育つ冬の名物根菜（冬）' }
  };

  // Non-crop items (herbs, animal products, artisan goods, fish, ores, dishes)
  const ITEMS = {
    // Wild herbs & Secret Woods forage
    blue_herb:    { id: 'blue_herb',    name: '青い草',       category: 'herb',   sellPrice: 25,  eatStamina: 18, eatFull: 15, emoji: '🌿', desc: '島に生える野草。食べると体力回復' },
    red_herb:     { id: 'red_herb',     name: '赤い草',       category: 'herb',   sellPrice: 35,  eatStamina: 10, eatFull: 28, emoji: '🌺', desc: 'おなかがいっぱいになる野草' },
    heart_herb:   { id: 'heart_herb',   name: 'ハート草',     category: 'herb',   sellPrice: 65,  eatStamina: 38, eatFull: 35, emoji: '🍀', desc: '体力もおなかも大回復するレア草！' },
    forest_berry: { id: 'forest_berry', name: '森のベリー',   category: 'herb',   sellPrice: 120, eatStamina: 40, eatFull: 38, emoji: '🫐', desc: '秘密の森で採れる甘酸っぱいレア果実！' },
    truffle:      { id: 'truffle',      name: '森のトリュフ', category: 'herb',   sellPrice: 340, eatStamina: 45, eatFull: 40, emoji: '🍄', desc: '秘密の森の奥で見つかる高級キノコ！' },
    // Animal products
    egg:        { id: 'egg',        name: 'たまご',     category: 'animal', sellPrice: 80,  eatStamina: 20, eatFull: 22, emoji: '🥚', desc: 'ニワトリが産んだ新鮮たまご' },
    milk:       { id: 'milk',       name: 'ミルク',     category: 'animal', sellPrice: 150, eatStamina: 30, eatFull: 28, emoji: '🥛', desc: 'ウシから搾った濃厚ミルク' },
    // Artisan Goods (Stardew-style processed high-value products!)
    mayo:       { id: 'mayo',       name: '特製マヨネーズ', category: 'artisan', sellPrice: 210, eatStamina: 32, eatFull: 35, emoji: '🫙', desc: 'マヨネーズ機で作った濃厚まろやか加工品！' },
    cheese:     { id: 'cheese',     name: '熟成チーズ',     category: 'artisan', sellPrice: 360, eatStamina: 65, eatFull: 55, emoji: '🧀', desc: 'チーズメーカー熟成！鉱山探検の回復にも最高' },
    jam:        { id: 'jam',        name: '手作りジャム',   category: 'artisan', sellPrice: 440, eatStamina: 50, eatFull: 50, emoji: '🍓', desc: 'ジャム樽でコトコト煮詰めた甘い瓶詰め！' },
    star_wine:  { id: 'star_wine',  name: '島の果実酒',     category: 'artisan', sellPrice: 780, eatStamina: 60, eatFull: 45, emoji: '🍷', desc: 'メロンを熟成させた極上の高級クラフト品！' },
    // Fish
    funa:       { id: 'funa',       name: 'フナ',       category: 'fish',   sellPrice: 55,  eatStamina: 15, eatFull: 18, emoji: '🐟', desc: '池や川でよく釣れる魚' },
    tai:        { id: 'tai',        name: 'マダイ',     category: 'fish',   sellPrice: 170, eatStamina: 28, eatFull: 32, emoji: '🐠', desc: '海辺で釣れるおめでたい魚！' },
    maguro:     { id: 'maguro',     name: 'マグロ',     category: 'fish',   sellPrice: 380, eatStamina: 45, eatFull: 50, emoji: '🦈', desc: '東の桟橋で釣れる大物！' },
    // Farm clearing & craft materials (Stardew Phase 1)
    wood:       { id: 'wood',       name: '木材',       category: 'ore',    sellPrice: 5,   eatStamina: 0,  eatFull: 0,  emoji: '🪵', desc: '牧場の小枝や切り株から採れる木材。開拓やクラフトの基本素材！' },
    stone:      { id: 'stone',      name: '石材',       category: 'ore',    sellPrice: 5,   eatStamina: 0,  eatFull: 0,  emoji: '🪨', desc: '牧場の小石を砕いて採れる石材。柵や道のクラフト素材になる！' },
    fiber:      { id: 'fiber',      name: 'せんい',     category: 'ore',    sellPrice: 3,   eatStamina: 0,  eatFull: 0,  emoji: '🌿', desc: '雑草を刈ると手に入る丈夫な繊維。カカシやロープ作りに大活躍！' },
    // Mine ores
    copper_ore: { id: 'copper_ore', name: '銅鉱石',     category: 'ore',    sellPrice: 70,  eatStamina: 0,  eatFull: 0,  emoji: '🪨', desc: '鉱山で採れる鉱石。クラフト素材になる！' },
    silver_ore: { id: 'silver_ore', name: '銀鉱石',     category: 'ore',    sellPrice: 150, eatStamina: 0,  eatFull: 0,  emoji: '🥈', desc: 'キラキラ光る銀の鉱石。高性能クラフトに！' },
    gold_ore:   { id: 'gold_ore',   name: '金鉱石',     category: 'ore',    sellPrice: 280, eatStamina: 0,  eatFull: 0,  emoji: '🥇', desc: '高値で売れる黄金の鉱石！' },
    diamond:    { id: 'diamond',    name: 'ダイヤ',     category: 'ore',    sellPrice: 650, eatStamina: 0,  eatFull: 0,  emoji: '💎', desc: '鉱山の奥で見つかる超レア宝石！' },
    // Cooked Dishes
    turnip_soup:     { id: 'turnip_soup',     name: 'かぶのスープ',     category: 'dish', sellPrice: 120, eatStamina: 45, eatFull: 40, emoji: '🍲', desc: '体がぽかぽか温まる手作りスープ' },
    fried_potato:    { id: 'fried_potato',    name: 'ホクホクポテト',   category: 'dish', sellPrice: 210, eatStamina: 42, eatFull: 58, emoji: '🍟', desc: 'おなか大満足の揚げたてポテト' },
    strawberry_milk: { id: 'strawberry_milk', name: 'いちごミルク',     category: 'dish', sellPrice: 440, eatStamina: 75, eatFull: 65, emoji: '🍓', desc: '甘くて贅沢！住人にも大人気' },
    omelet:          { id: 'omelet',          name: 'ふわとろオムレツ', category: 'dish', sellPrice: 320, eatStamina: 65, eatFull: 62, emoji: '🍳', desc: '新鮮たまごとミルクの定番料理' },
    grilled_fish:    { id: 'grilled_fish',    name: 'こんがり焼き魚',   category: 'dish', sellPrice: 240, eatStamina: 60, eatFull: 65, emoji: '🐟', desc: '香ばしく焼いた島のごちそう' },
    relax_tea:       { id: 'relax_tea',       name: 'リラックスティー', category: 'dish', sellPrice: 150, eatStamina: 65, eatFull: 45, emoji: '🍵', desc: '野草をブレンドした癒やしの香り' },
    pumpkin_pudding: { id: 'pumpkin_pudding', name: 'かぼちゃプリン',   category: 'dish', sellPrice: 680, eatStamina: 100, eatFull: 100, emoji: '🍮', desc: '体力＆おなか全回復！究極スイーツ' },
    // Tree Tapper Saps & Fish Pond Byproducts (C1/C2)
    oak_resin:     { id: 'oak_resin',     name: 'オーク樹脂',       category: 'sap',    sellPrice: 140, eatStamina: 0,  eatFull: 0,  emoji: '🍯', desc: '樹液タップで採取できる香り高い天然樹脂' },
    maple_syrup:   { id: 'maple_syrup',   name: 'メープルシロップ', category: 'sap',    sellPrice: 220, eatStamina: 35, eatFull: 30, emoji: '🍁', desc: '甘い黄金色の樹液！料理や贈り物にも大人気' },
    secret_nectar: { id: 'secret_nectar', name: '秘密の蜜',         category: 'sap',    sellPrice: 380, eatStamina: 55, eatFull: 45, emoji: '✨', desc: '秘密の森の古木からのみ採れる希少な樹液！' },
    fish_roe:      { id: 'fish_roe',      name: '熟成魚卵',         category: 'artisan', sellPrice: 190, eatStamina: 30, eatFull: 35, emoji: '🟠', desc: '魚の養殖池で採れるぷちぷち高級魚卵！' },
    pearl:         { id: 'pearl',         name: 'そよかぜ真珠',     category: 'ore',    sellPrice: 480, eatStamina: 0,  eatFull: 0,  emoji: '🦪', desc: 'マダイ養殖池で見つかる美しい真珠！' },
    prism_shard:   { id: 'prism_shard',   name: 'にじいろの欠片',   category: 'ore',    sellPrice: 900, eatStamina: 0,  eatFull: 0,  emoji: '🌈', desc: 'マグロ養殖池で稀に採れる伝説の虹色結晶！' },
    star_shard:    { id: 'star_shard',    name: '星の欠片',         category: 'ore',    sellPrice: 600, eatStamina: 0,  eatFull: 0,  emoji: '🌠', desc: '流星群の夜に島へ降り注ぐ神秘的な欠片！珍品商が高値買取' },
    // Special Marriage Item
    blue_feather:    { id: 'blue_feather',    name: '青い羽根',         category: 'special', sellPrice: 0, eatStamina: 0, eatFull: 0, emoji: '🪶', desc: '♥5の住人に渡すとプロポーズできる伝説の羽根！' }
  };

  // Cooking Recipes
  const RECIPES = [
    { id: 'turnip_soup',     ingredients: [{ id: 'turnip', qty: 1 }] },
    { id: 'fried_potato',    ingredients: [{ id: 'potato', qty: 1 }] },
    { id: 'relax_tea',       ingredients: [{ id: 'blue_herb', qty: 1 }, { id: 'red_herb', qty: 1 }] },
    { id: 'grilled_fish',    ingredients: [{ id: 'funa', qty: 1 }] },
    { id: 'omelet',          ingredients: [{ id: 'egg', qty: 1 }, { id: 'milk', qty: 1 }] },
    { id: 'strawberry_milk', ingredients: [{ id: 'strawberry', qty: 1 }, { id: 'milk', qty: 1 }] },
    { id: 'pumpkin_pudding', ingredients: [{ id: 'pumpkin', qty: 1 }, { id: 'egg', qty: 1 }, { id: 'milk', qty: 1 }] }
  ];

  // Crafting Recipes (Sprinklers, Artisan Machines, Automate Chest, Tapper, Cask, Seed Maker, Auto Grabber)
  const CRAFTS = {
    sprinkler: {
      id: 'sprinkler',
      name: 'スプリンクラー',
      kind: 'sprinkler',
      emoji: '💦',
      gold: 80,
      ingredients: [{ id: 'copper_ore', qty: 2 }],
      desc: '畑に置くと毎朝、上下左右4マスを自動水やり！'
    },
    quality_sprinkler: {
      id: 'quality_sprinkler',
      name: '高性能スプリンクラー',
      kind: 'sprinkler',
      emoji: '🌊',
      gold: 200,
      ingredients: [{ id: 'silver_ore', qty: 2 }, { id: 'gold_ore', qty: 1 }],
      desc: '畑に置くと毎朝、周囲8マスを自動水やり！'
    },
    iridium_sprinkler: {
      id: 'iridium_sprinkler',
      name: '星のスプリンクラー',
      kind: 'sprinkler',
      emoji: '🌌',
      gold: 350,
      ingredients: [{ id: 'gold_ore', qty: 2 }, { id: 'stone', qty: 6 }],
      desc: '畑に置くと毎朝、周囲24マス（5×5）を自動水やり！'
    },
    scarecrow: {
      id: 'scarecrow',
      name: 'カカシ',
      kind: 'scarecrow',
      emoji: '🎃',
      gold: 0,
      ingredients: [{ id: 'wood', qty: 6 }, { id: 'fiber', qty: 4 }],
      desc: '半径6マスの作物を夜中のカラスから守る！（設置型）'
    },
    wood_fence: {
      id: 'wood_fence',
      name: '木の柵 (×4)',
      kind: 'prop',
      batchQty: 4,
      emoji: '🪵',
      gold: 0,
      ingredients: [{ id: 'wood', qty: 2 }],
      desc: '牧場に自由に並べて畑や動物を囲える木の柵（4個）'
    },
    stone_fence: {
      id: 'stone_fence',
      name: '石の柵 (×4)',
      kind: 'prop',
      batchQty: 4,
      emoji: '🧱',
      gold: 0,
      ingredients: [{ id: 'stone', qty: 2 }],
      desc: '丈夫で見栄えのいい石積みの柵（4個）'
    },
    wood_path: {
      id: 'wood_path',
      name: '木の道 (×4)',
      kind: 'prop',
      batchQty: 4,
      emoji: '🟫',
      gold: 0,
      ingredients: [{ id: 'wood', qty: 1 }],
      desc: '上を歩くと移動が少し速くなる木の板道（4枚）'
    },
    stone_path: {
      id: 'stone_path',
      name: '石畳 (×4)',
      kind: 'prop',
      batchQty: 4,
      emoji: '⬜',
      gold: 0,
      ingredients: [{ id: 'stone', qty: 1 }],
      desc: '上を歩くと移動が少し速くなるおしゃれな石畳（4枚）'
    },
    torch: {
      id: 'torch',
      name: 'たいまつ (×2)',
      kind: 'prop',
      batchQty: 2,
      emoji: '🔥',
      gold: 0,
      ingredients: [{ id: 'wood', qty: 1 }, { id: 'fiber', qty: 1 }],
      desc: '夜の牧場を暖かく照らす設置型たいまつ（2本）'
    },
    tapper: {
      id: 'tapper',
      name: '樹液タップ',
      kind: 'tapper',
      emoji: '🍁',
      gold: 100,
      ingredients: [{ id: 'copper_ore', qty: 2 }],
      desc: '島の木に取り付けると2日ごとにメープルシロップ等を自動採取！秘密の森の木なら希少な蜜！'
    },
    mayo: {
      id: 'mayo',
      name: 'マヨネーズマシン',
      kind: 'machine',
      emoji: '🫙',
      gold: 120,
      ingredients: [{ id: 'copper_ore', qty: 2 }],
      desc: '🥚たまご → 特製マヨネーズ（210G〜）に加工！'
    },
    cheese: {
      id: 'cheese',
      name: 'チーズメーカー',
      kind: 'machine',
      emoji: '🧀',
      gold: 200,
      ingredients: [{ id: 'silver_ore', qty: 2 }],
      desc: '🥛ミルク → 熟成チーズ（360G〜）に加工！'
    },
    jar: {
      id: 'jar',
      name: 'ジャム＆醸造ダル',
      kind: 'machine',
      emoji: '🍷',
      gold: 250,
      ingredients: [{ id: 'copper_ore', qty: 2 }, { id: 'silver_ore', qty: 1 }],
      desc: 'イチゴ/トマト/カボチャ→ジャム、メロン→果実酒に！'
    },
    cask: {
      id: 'cask',
      name: '熟成ダル（Cask）',
      kind: 'cask',
      emoji: '🛢️',
      gold: 350,
      ingredients: [{ id: 'silver_ore', qty: 2 }, { id: 'gold_ore', qty: 1 }],
      desc: 'チーズ・ジャム・果実酒を2日寝かせて★4(至高)→★5(伝説・3.5倍)に昇格！'
    },
    seed_maker: {
      id: 'seed_maker',
      name: '種メーカー',
      kind: 'seed_maker',
      emoji: '🌱',
      gold: 280,
      ingredients: [{ id: 'copper_ore', qty: 2 }, { id: 'silver_ore', qty: 1 }],
      desc: '作物を2〜3個の種に変換！★3作物ならさらに多めにレア種生成！'
    },
    auto_grabber: {
      id: 'auto_grabber',
      name: '自動収集機（牧畜）',
      kind: 'auto_grabber',
      emoji: '🤖',
      gold: 600,
      ingredients: [{ id: 'silver_ore', qty: 2 }, { id: 'gold_ore', qty: 1 }],
      desc: '毎朝、動物小屋のたまご・ミルクを自動収穫してリュックへ届ける！（1台限定）'
    },
    auto_chest: {
      id: 'auto_chest',
      name: '自動加工チェスト',
      kind: 'automate',
      emoji: '📦',
      gold: 500,
      ingredients: [{ id: 'copper_ore', qty: 3 }, { id: 'silver_ore', qty: 2 }],
      desc: 'Automate！預けた原料を空き加工機へ自動投入＆完成品を自動回収！（1台限定）'
    }
  };

  // Artisan Processing Rules
  const ARTISAN_RECIPES = [
    { machine: 'mayo',   inputId: 'egg',        outputId: 'mayo',      hours: 2, label: 'たまご → 特製マヨネーズ' },
    { machine: 'cheese', inputId: 'milk',       outputId: 'cheese',    hours: 2, label: 'ミルク → 熟成チーズ' },
    { machine: 'jar',    inputId: 'strawberry', outputId: 'jam',       hours: 3, label: 'イチゴ → 手作りジャム' },
    { machine: 'jar',    inputId: 'tomato',     outputId: 'jam',       hours: 3, label: 'トマト → 手作りジャム' },
    { machine: 'jar',    inputId: 'pumpkin',    outputId: 'jam',       hours: 3, label: 'カボチャ → 手作りジャム' },
    { machine: 'jar',    inputId: 'melon',      outputId: 'star_wine', hours: 4, label: 'メロン → 島の果実酒' }
  ];

  // Forest Spirit Shrine Bundles (Stardew Community Center style!)
  const BUNDLES = [
    {
      id: 'pioneer',
      name: 'はじまりの恵みバンドル',
      emoji: '🌱',
      items: [
        { id: 'turnip', qty: 1 },
        { id: 'blue_herb', qty: 1 },
        { id: 'funa', qty: 1 }
      ],
      rewardText: 'スプリンクラー×1 ＆ 300G',
      rewardGold: 300,
      rewardSprinkler: 'sprinkler'
    },
    {
      id: 'greenhouse',
      name: '四季のめぐみバンドル',
      emoji: '🏡',
      items: [
        { id: 'strawberry', qty: 1 },
        { id: 'corn', qty: 1 },
        { id: 'pumpkin', qty: 1 },
        { id: 'winterherb', qty: 1 }
      ],
      rewardText: '「精霊の温室」解放（季節を問わず全作物が育つ！）',
      rewardGold: 500,
      unlocksGreenhouse: true
    },
    {
      id: 'artisan',
      name: '牧場クラフトバンドル',
      emoji: '🧀',
      items: [
        { id: 'egg', qty: 1 },
        { id: 'milk', qty: 1 },
        { id: 'mayo', qty: 1 },
        { id: 'cheese', qty: 1 }
      ],
      rewardText: '高性能スプリンクラー×1 ＆ 600G',
      rewardGold: 600,
      rewardSprinkler: 'quality_sprinkler'
    },
    {
      id: 'treasure',
      name: '海と鉱山の秘宝バンドル',
      emoji: '💎',
      items: [
        { id: 'tai', qty: 1 },
        { id: 'copper_ore', qty: 2 },
        { id: 'silver_ore', qty: 2 },
        { id: 'gold_ore', qty: 1 }
      ],
      rewardText: '精霊の加護（毎朝スタミナ全快＆レア率UP）＆ 800G',
      rewardGold: 800,
      unlocksBlessing: true
    }
  ];

  // Mine Floors (B1F - B10F)
  const MINE_MAX_FLOOR = 10;

  // Achievements / Trophies
  const ACHIEVEMENTS = [
    { id: 'first_harvest', name: 'はじめての収穫',   reward: 80,   emoji: '🌱', desc: '作物を1回収穫する',                 check: s => (s.stats.harvests || 0) >= 1 },
    { id: 'star3_crop',    name: '極上の匠',         reward: 200,  emoji: '⭐', desc: '★3（極上）の作物を収穫する',       check: s => (s.stats.star3 || 0) >= 1 },
    { id: 'first_cook',    name: '島の名シェフ',     reward: 150,  emoji: '🍳', desc: '料理を1回つくる',                   check: s => (s.stats.cooked || 0) >= 1 },
    { id: 'first_craft',   name: '牧場クラフト職人', reward: 200,  emoji: '🛠️', desc: 'スプリンクラーや加工機を1回クラフト', check: s => (s.stats.crafted || 0) >= 1 },
    { id: 'quest_3',       name: '島の頼れる隣人',   reward: 250,  emoji: '📋', desc: '掲示板のお手伝いを3回達成する',     check: s => (s.stats.questsDone || 0) >= 3 },
    { id: 'fisher_5',      name: 'そよかぜ釣り師',   reward: 200,  emoji: '🎣', desc: '魚を5匹釣り上げる',                 check: s => (s.stats.fishCaught || 0) >= 5 },
    { id: 'mine_10',       name: '鉱山最深部制覇',   reward: 500,  emoji: '⛏️', desc: '鉱山の地下10階（B10F）に到達する',  check: s => (s.mineMaxFloor || 1) >= 10 },
    { id: 'animal_friend', name: '動物と大親友',     reward: 300,  emoji: '🐄', desc: '動物のハートを5にする',             check: s => (s.animals || []).some(a => a.hearts >= 5) },
    { id: 'bundle_clear',  name: '精霊のともだち',   reward: 600,  emoji: '🌿', desc: '精霊の祠バンドルを2つ以上完成する', check: s => Object.values(s.bundleCompleted || {}).filter(Boolean).length >= 2 },
    { id: 'island_100',    name: '島の発展100%',     reward: 1000, emoji: '🏝️', desc: 'すべての開拓プロジェクトを完成！',  check: s => s.projects.bridge && s.projects.barn && s.projects.field && s.projects.plaza },
    { id: 'married',       name: '幸せな家庭',       reward: 500,  emoji: '💍', desc: '青い羽根でパートナーと結婚する',    check: s => !!s.spouse },
    { id: 'rich_5000',     name: '牧場大富豪',       reward: 500,  emoji: '👑', desc: '累計で5,000G以上稼ぐ',              check: s => (s.stats.totalEarned || 0) >= 5000 }
  ];

  const BLUE_FEATHER_PRICE = 1000;

  // Wonderfuls (すてき)
  const WONDERFULS = {
    red:    { id: 'red',    name: '赤のすてき', emoji: '🔴', price: 350, desc: 'クワ・じょうろが前方3マス同時になる！' },
    blue:   { id: 'blue',   name: '青のすてき', emoji: '🔵', price: 550, desc: 'クワ・じょうろが3×3（9マス）一括になる！' },
    green:  { id: 'green',  name: '緑のすてき', emoji: '🟢', price: 300, desc: '道具の体力消費を大幅カット！' },
    yellow: { id: 'yellow', name: '黄のすてき', emoji: '🟡', price: 450, desc: '作物の出来栄え(★)＆売値ボーナスUP！' }
  };

  // Island Development Projects (島の発展)
  const PROJECTS = {
    bridge: {
      id: 'bridge',
      name: '東の橋をかける',
      price: 400,
      emoji: '🌉',
      desc: '東の島へ行けるようになり、海釣り桟橋と鉱山（B1F〜B10F）が解放！住人「リリィ」が移住します。'
    },
    barn: {
      id: 'barn',
      name: '動物小屋を建てる',
      price: 600,
      emoji: '🐄',
      desc: 'ニワトリ・ウシを飼える牧草地が完成！住人「ミラ」が移住します。'
    },
    field: {
      id: 'field',
      name: '畑の開拓・拡張',
      price: 500,
      emoji: '🌾',
      desc: '畑の岩や木を片付けて、耕せる畑エリアがさらに広くなります！'
    },
    plaza: {
      id: 'plaza',
      name: 'お祭り広場を整備',
      price: 800,
      emoji: '🎪',
      desc: '季節の「作物祭り」がさらに豪華に！優勝賞金UP！'
    },
    secret_woods: {
      id: 'secret_woods',
      name: '秘密の森の倒木撤去',
      price: 650,
      emoji: '🌲',
      desc: '東の島南部の倒木を片付け、レア野草が採れる「秘密の森」解放！新住人リリア＆レンが登場！'
    },
    hotspring: {
      id: 'hotspring',
      name: 'そよかぜ温泉の掘削',
      price: 750,
      emoji: '♨️',
      desc: '鉱山の隣に天然温泉をオープン！1日1回（60分）体力＆満腹度を全回復できるよ！'
    },
    minecart: {
      id: 'minecart',
      name: '島内トロッコ網の整備',
      price: 900,
      emoji: '🚃',
      desc: '牧場・広場・鉱山温泉・秘密の森の4拠点を10分でひとっ飛びできるトロッコ駅を設置！'
    },
    fish_pond: {
      id: 'fish_pond',
      name: '魚の養殖池を整備',
      price: 800,
      emoji: '🐟',
      desc: '牧場の池で釣った魚を養殖！毎朝増殖＆高級副産物（魚卵・真珠・にじいろの欠片）を生産！'
    },
    tractor: {
      id: 'tractor',
      name: 'トラクターを導入',
      price: 1800,
      emoji: '🚜',
      desc: '牧場の最終形態！畑全体を一括耕し・一括水やり・一括収穫できる最強農機を解放！'
    }
  };

  // Integrated Minecarts: 4拠点ファストトラベル駅
  const MINECART_STOPS = [
    { id: 'farm',   name: '🏡 牧場前',       tx: 1,  ty: 5,  arriveTx: 2,  arriveTy: 5,  requires: null },
    { id: 'plaza',  name: '🏪 広場・ショップ', tx: 11, ty: 3,  arriveTx: 11, arriveTy: 4,  requires: null },
    { id: 'mine',   name: '⛏️ 鉱山・温泉',    tx: 18, ty: 4,  arriveTx: 18, arriveTy: 5,  requires: 'bridge' },
    { id: 'woods',  name: '🌲 秘密の森・海辺', tx: 18, ty: 11, arriveTx: 18, arriveTy: 10, requires: 'bridge' }
  ];

  // 5 Skills & Lv.3 Profession Choices
  const SKILL_XP_THRESHOLDS = [0, 40, 110, 220, 380]; // Lv1..Lv5
  const SKILLS = {
    farming: {
      id: 'farming', name: '農業', emoji: '🌾',
      desc: '耕す・水やり・収穫でアップ',
      professions: [
        { id: 'tiller',  name: '耕作者', emoji: '🌱', desc: 'すべての作物の売値 +10%' },
        { id: 'artisan', name: '職人',   emoji: '🍯', desc: 'すべての加工品の売値 +20%' }
      ]
    },
    mining: {
      id: 'mining', name: '採掘', emoji: '⛏️',
      desc: '鉱山での採掘でアップ',
      professions: [
        { id: 'miner',     name: '鉱夫',     emoji: '🪨', desc: '鉱石の発見数が+1されやすくなる' },
        { id: 'geologist', name: '地質学者', emoji: '💎', desc: '金鉱石・ダイヤの出現率アップ' }
      ]
    },
    foraging: {
      id: 'foraging', name: '採取', emoji: '🌿',
      desc: '野草・秘密の森の採取でアップ',
      professions: [
        { id: 'gatherer',  name: '採集家',   emoji: '🍀', desc: '採取アイテムの品質★ランクUP' },
        { id: 'forester',  name: '森の守り人', emoji: '🌲', desc: '採取時に確率で追加もう1個ゲット' }
      ]
    },
    fishing: {
      id: 'fishing', name: '釣り', emoji: '🎣',
      desc: '川・池・海での釣りでアップ',
      professions: [
        { id: 'fisher', name: '釣り師',   emoji: '🐟', desc: 'すべての魚の売値 +20%' },
        { id: 'angler', name: '大物狙い', emoji: '🦈', desc: 'レア魚＆★3魚の釣り上げ率UP' }
      ]
    },
    ranching: {
      id: 'ranching', name: '牧畜', emoji: '🐄',
      desc: '動物のお世話・収穫でアップ',
      professions: [
        { id: 'rancher',   name: '牧場主',   emoji: '🥚', desc: 'たまご・ミルクの売値 +15%' },
        { id: 'shepherd',  name: '動物好き', emoji: '💖', desc: '動物の愛情アップ速度 2倍' }
      ]
    }
  };

  // Villagers (with Birthdays & Heart Events!)
  const VILLAGERS = {
    goran: {
      id: 'goran', name: 'ゴラン', role: '大工',
      unlockedBy: null,
      tx: 7, ty: 3,
      schedule: [
        { min: 360,  tx: 7,  ty: 3, dir: 'down' },
        { min: 480,  tx: 9,  ty: 4, dir: 'down' },
        { min: 660,  tx: 11, ty: 5, dir: 'right' },
        { min: 840,  tx: 7,  ty: 5, dir: 'down' },
        { min: 1020, tx: 7,  ty: 3, dir: 'down' }
      ],
      birthday: { season: 0, day: 10 },
      favorites: ['copper_ore', 'silver_ore', 'gold_ore', 'corn', 'cheese'],
      firstMeetLine: 'ようこそそよかぜ島へ！大工のゴランだ。先代からこの牧場を受け継いでくれて本当に嬉しいぜ。橋や施設のことならいつでも俺に任せな！',
      lines: [
        'おう！この島をみんなで立派な島にしようぜ！',
        '鉱石が貯まったら「クラフト」でスプリンクラーや加工機を作るといいぞ！',
        'ショップ横の掲示板に毎日お手伝いが貼ってあるから見てみな！'
      ],
      heartEvents: {
        3: { title: '大工の誇り', text: '「お前の牧場、見違えるほど立派になったな！お礼に余った木材と銅鉱石を分けてやるよ！」', rewardItem: 'copper_ore', rewardQty: 3, rewardGold: 120 },
        5: { title: 'そよかぜ島の未来', text: '「お前となら、この島を世界一の楽園にできる気がするぜ！これからもよろしくな！」', rewardItem: 'gold_ore', rewardQty: 2, rewardGold: 300 }
      }
    },
    chen: {
      id: 'chen', name: 'チェン', role: '行商人',
      unlockedBy: null,
      tx: 10, ty: 3,
      schedule: [
        { min: 360,  tx: 10, ty: 3, dir: 'down' },
        { min: 540,  tx: 8,  ty: 4, dir: 'down' },
        { min: 720,  tx: 10, ty: 3, dir: 'down' },
        { min: 900,  tx: 12, ty: 4, dir: 'right' },
        { min: 1050, tx: 10, ty: 3, dir: 'down' }
      ],
      birthday: { season: 1, day: 8 },
      favorites: ['turnip', 'strawberry', 'melon', 'diamond', 'star_wine'],
      firstMeetLine: 'はじめまして！行商人のチェンだよ。新しい牧場主さんが来るのを心待ちにしてたんだ。種やひりょうが必要になったら、いつでも僕の店に寄ってね！',
      lines: [
        'いらっしゃい！季節に合った種をそろえてるよ！',
        '西の森にある「精霊の祠」にバンドルを奉納すると、すごい奇跡が起きるらしいよ！',
        '毎朝おうちのテレビで明日の天気と運勢をチェックするのがコツさ！'
      ],
      heartEvents: {
        3: { title: '行商人の秘蔵品', text: '「いつもひいきにしてくれてありがとう！特別な肥料代としてお小遣いとハート草を贈るよ！」', rewardItem: 'heart_herb', rewardQty: 2, rewardGold: 150 },
        5: { title: '一番のビジネスパートナー', text: '「君の牧場の作物は本土でも評判なんだよ！これからも最高の品を楽しみにしてるね！」', rewardItem: 'star_wine', rewardQty: 1, rewardGold: 300 }
      }
    },
    mirabelle: {
      id: 'mirabelle', name: 'ミラ', role: '動物屋',
      unlockedBy: 'barn',
      tx: 13, ty: 3,
      schedule: [
        { min: 360,  tx: 13, ty: 3, dir: 'down' },
        { min: 510,  tx: 12, ty: 5, dir: 'down' },
        { min: 720,  tx: 10, ty: 4, dir: 'up' },
        { min: 900,  tx: 13, ty: 5, dir: 'left' },
        { min: 1050, tx: 13, ty: 3, dir: 'down' }
      ],
      birthday: { season: 2, day: 12 },
      favorites: ['egg', 'milk', 'mayo', 'cheese', 'heart_herb'],
      firstMeetLine: 'こんにちは、あなたが新しい牧場主さんね！動物屋のミラよ。動物小屋ができたと聞いて飛んできたの♪ これから仲良くしてね！',
      lines: [
        'すてきな動物小屋ね！私もこの島に移住してきたわ♪',
        'たまごはマヨネーズ機、ミルクはチーズメーカーで加工すると高く売れるわよ！',
        '動物は毎日なでてエサをあげると、★3の極上品をくれるわ！'
      ],
      heartEvents: {
        3: { title: '動物たちの歌声', text: '「牧場の動物たちがすごく幸せそうよ♪ あなたへの感謝に特製チーズをおすそわけするわ！」', rewardItem: 'cheese', rewardQty: 2, rewardGold: 150 },
        5: { title: 'あたたかい牧場家族', text: '「あなたの優しさが島じゅうに広がっているわ。ずっとそばで見守っていたいな♪」', rewardItem: 'pumpkin_pudding', rewardQty: 1, rewardGold: 300 }
      }
    },
    lily: {
      id: 'lily', name: 'リリィ', role: '釣り名人',
      unlockedBy: 'bridge',
      tx: 19, ty: 6,
      schedule: [
        { min: 360,  tx: 19, ty: 6, dir: 'down' },
        { min: 510,  tx: 20, ty: 9, dir: 'right' },
        { min: 750,  tx: 18, ty: 8, dir: 'left' },
        { min: 900,  tx: 20, ty: 9, dir: 'right' },
        { min: 1080, tx: 19, ty: 6, dir: 'down' }
      ],
      birthday: { season: 1, day: 13 },
      favorites: ['tai', 'maguro', 'gold_ore', 'tomato', 'jam'],
      firstMeetLine: 'やっほー！はじめまして、釣り名人のリリィだよ！東の橋をかけてくれたんだって？おかげで最高の釣り場に渡れるようになったよ、ありがとう！',
      lines: [
        '橋をかけてくれてありがとう！東の海は最高の釣りスポットだよ！',
        '北の鉱山は地下10階まであるんだって！運勢がいい日に潜るとダイヤが見つかるかも！？',
        '桟橋で「❗」が出たらすぐタップすると大物が釣れるよ！'
      ],
      heartEvents: {
        3: { title: '海辺の秘密スポット', text: '「さっき釣れた新鮮なマダイをおすそわけ！君と釣りのお話するの、すごく楽しいんだ♪」', rewardItem: 'tai', rewardQty: 2, rewardGold: 150 },
        5: { title: '潮風の約束', text: '「世界中の海を旅してきたけど、君がいるそよかぜ島の海が一番好きだよ！」', rewardItem: 'maguro', rewardQty: 1, rewardGold: 300 }
      }
    },
    lilia: {
      id: 'lilia', name: 'リリア', role: '森の薬草師',
      unlockedBy: 'secret_woods',
      tx: 18, ty: 14,
      schedule: [
        { min: 360,  tx: 18, ty: 14, dir: 'down' },
        { min: 510,  tx: 19, ty: 12, dir: 'up' },
        { min: 720,  tx: 18, ty: 10, dir: 'left' },
        { min: 900,  tx: 19, ty: 14, dir: 'right' },
        { min: 1080, tx: 18, ty: 14, dir: 'down' }
      ],
      birthday: { season: 0, day: 6 },
      favorites: ['forest_berry', 'truffle', 'heart_herb', 'relax_tea', 'strawberry'],
      firstMeetLine: 'はじめまして…森の薬草師のリリアと申します。倒木を片づけてくださったのですね。静かだった森に、また優しい風が戻ってきた気がしますわ♪',
      lines: [
        '秘密の森を開いてくれてありがとう。ここは精霊の息吹が満ちる場所なの。',
        '森のベリーやトリュフは毎日少しずつ芽吹くのよ。そっと摘んでいってね♪',
        '疲れたときはハーブティーや温泉で体を休めるのが一番よ。'
      ],
      heartEvents: {
        3: { title: '森の雫ブレンド', text: '「あなたには森の草花も心を開いているわ。手作りのリラックスティーをどうぞ♪」', rewardItem: 'relax_tea', rewardQty: 2, rewardGold: 150 },
        5: { title: '精霊と歩む日々', text: '「静かな森でひとり暮らしていたけれど、あなたに出会えて毎日が色づいたの。」', rewardItem: 'truffle', rewardQty: 2, rewardGold: 320 }
      }
    },
    ren: {
      id: 'ren', name: 'レン', role: '鍛冶職人',
      unlockedBy: 'secret_woods',
      tx: 20, ty: 14,
      schedule: [
        { min: 360,  tx: 20, ty: 14, dir: 'down' },
        { min: 510,  tx: 19, ty: 5,  dir: 'up' },
        { min: 780,  tx: 18, ty: 9,  dir: 'left' },
        { min: 930,  tx: 20, ty: 12, dir: 'down' },
        { min: 1080, tx: 20, ty: 14, dir: 'down' }
      ],
      birthday: { season: 3, day: 9 },
      favorites: ['gold_ore', 'diamond', 'silver_ore', 'truffle', 'grilled_fish'],
      firstMeetLine: 'あんたが噂の牧場主か。俺は鍛冶職人のレンだ。この島がまた活気を取り戻しつつあると聞いてな、腕を振るいに来たぜ。よろしくな。',
      lines: [
        'いい鉱石を求めてこの島に辿り着いたんだ。鉱山の質はなかなかだな。',
        '自動加工チェストを作れば、牧場の加工仕事がぐっと楽になるぞ。',
        '道具もスキルも、毎日コツコツ磨けば必ず応えてくれるさ。'
      ],
      heartEvents: {
        3: { title: '職人の目利き', text: '「お前の仕事ぶり、気に入ったぜ。とっておきの銀鉱石を分けてやろう。」', rewardItem: 'silver_ore', rewardQty: 3, rewardGold: 180 },
        5: { title: '魂の一振り', text: '「旅を続けるつもりだったが…この島とお前のそばに根を下ろすのも悪くないな。」', rewardItem: 'diamond', rewardQty: 1, rewardGold: 350 }
      }
    }
  };

  const ANIMALS = {
    chicken: { id: 'chicken', name: 'ニワトリ', price: 300, product: 'egg',  emoji: '🐔', desc: '毎日たまごを産むよ！' },
    cow:     { id: 'cow',     name: 'ウシ',     price: 700, product: 'milk', emoji: '🐄', desc: '毎日濃厚ミルクが搾れるよ！' }
  };

  // Happy Home Designer 風：自宅の屋根・壁紙・床・ラグ模様替えカタログ
  const HOME_DECOR = {
    roof: [
      { id: 'terracotta', name: 'レンガ屋根（標準）', price: 0,   color: '#c25434' },
      { id: 'forest',     name: 'もりの緑屋根',       price: 180, color: '#3b7a44' },
      { id: 'ocean',      name: 'うみの青屋根',       price: 180, color: '#356ea8' },
      { id: 'lavender',   name: 'ラベンダー屋根',     price: 240, color: '#7a549e' }
    ],
    wall: [
      { id: 'cream',   name: 'しっくい壁（標準）', price: 0,   color: '#f5e3be' },
      { id: 'sky',     name: 'そらいろ壁紙',       price: 150, color: '#d6eefc' },
      { id: 'sakura',  name: 'さくらピンク壁紙',   price: 150, color: '#fce3ec' },
      { id: 'mint',    name: 'ハーブミント壁紙',   price: 180, color: '#dcf5e4' }
    ],
    floor: [
      { id: 'oak',     name: 'オークの床（標準）', price: 0,   color: '#c89158' },
      { id: 'walnut',  name: 'ダークウッド床',     price: 160, color: '#825434' },
      { id: 'birch',   name: 'しらき白木床',       price: 160, color: '#e3c496' },
      { id: 'stone',   name: 'タイル石畳床',       price: 220, color: '#b8b2a6' }
    ],
    rug: [
      { id: 'terracotta', name: 'あったか織りラグ（標準）', price: 0,   color: '#c75a38' },
      { id: 'forest',     name: 'ボタニカル緑ラグ',         price: 140, color: '#3f8a4c' },
      { id: 'ocean',      name: 'マリンブルーラグ',         price: 140, color: '#3b7fb5' },
      { id: 'rose',       name: 'ローズピンクラグ',         price: 180, color: '#c9577c' }
    ]
  };

  // 日本語ブラッシュアップ：季節・天気・時間帯・好感度で変わる自然な住人会話
  function getVillagerDialogue(v, state) {
    if (!v) return 'こんにちは！';
    const hearts = Math.floor((state.hearts && state.hearts[v.id]) || 0);
    const mins = (state && state.timeMinutes) || 360;
    const weather = (state && state.weather) || 'sunny';
    const season = (state && state.seasonIndex) || 0;
    const pool = [...(v.lines || [])];

    if (v.birthday && v.birthday.season === season && v.birthday.day === state.day) {
      return `わぁ、今日は私の誕生日なんだ！覚えていてくれて嬉しいな♪`;
    }

    if (weather === 'rainy' || weather === 'storm') {
      const rainLines = {
        goran: '雨の日は畑の水やりがいらなくて助かるな！こういう日は鉱山やクラフト日和だぞ。',
        chen: '雨の日はお客さんが少ないから、ゆっくり品揃えを見直してるんだ。',
        mirabelle: '雨の音を聞きながら飲むミルクティーって、なんだか落ち着くわね♪',
        lily: '雨の日の海や池は、普段なかなか出会えない大物が掛かりやすいんだよ！',
        lilia: '雨に濡れた秘密の森は、薬草の香りがひときわ濃くなるのよ。',
        ren: '雨の日は炉の火がよく映えるんだ。鉱石を鍛えるには悪くない天気だな。'
      };
      if (rainLines[v.id]) pool.push(rainLines[v.id]);
    } else if (mins < 540) {
      const morningLines = {
        goran: 'おはよう！朝のそよ風は気持ちいいな。今日も一日、いい汗かこうぜ！',
        chen: 'おはよう！今日も新鮮な種を仕入れてあるから、いつでも寄ってくれよな。',
        mirabelle: 'おはようございます♪ 朝早くから牧場のお世話、えらいわね！',
        lily: 'おはよー！朝イチの海ってキラキラしてて最高に気持ちいいよね！',
        lilia: 'おはよう。朝露をまとった森のベリー、今日は甘く実っていそうよ♪',
        ren: 'おはよう。朝イチで鉱山へ潜るなら、回復料理を忘れずにな。'
      };
      if (morningLines[v.id]) pool.push(morningLines[v.id]);
    } else if (mins >= 1080) {
      const nightLines = {
        goran: 'もうこんな時間か。無理しすぎず、暖炉であたたまって休むんだぞ！',
        chen: '今日も一日おつかれさま。出荷箱に入れた品は、夜のうちにきちんと精算されるからね。',
        mirabelle: '夜の島は星がきれいで素敵ね…。風邪をひかないうちに帰って休んでね。',
        lily: '夜の波音を聞いていると落ち着くんだぁ。また明日も島で会おうね！',
        lilia: '夜の森はホタルや星明かりがきれいで、心がすっと静まるのよ。',
        ren: '遅くまでお疲れだな。無理は禁物だ、ゆっくり休めよ。'
      };
      if (nightLines[v.id]) pool.push(nightLines[v.id]);
    }

    const seasonLines = {
      0: '春はカブやイチゴがよく育つ季節だね。そよかぜ島が一番華やぐ時期だよ！',
      1: '夏は太陽たっぷり！メロンやトマトを育てれば一気に大儲けできるかも？',
      2: '秋は収穫の季節！カボチャやサツマイモで秋の味覚を楽しもうね。',
      3: '冬は雪景色がきれいだね。ふゆのハーブや鉱山・加工品でのんびり稼ぐのもおすすめだよ！'
    };
    if (seasonLines[season]) pool.push(seasonLines[season]);

    if (hearts >= 4) {
      const closeLines = {
        goran: 'お前がこの島に来てくれて、本当に良かったよ。これからもずっと頼りにしてるぜ！',
        chen: '君のおかげで島がどんどん賑やかになったよ。いつも本当にありがとうな！',
        mirabelle: 'あなたとお話ししていると、なんだか心がぽかぽかしてくるわ♪',
        lily: '君と一緒に過ごす島での毎日が、私の一番の宝物だよ！',
        lilia: 'あなたと一緒に森を歩く時間が、私にとって何よりの癒やしなの♪',
        ren: 'お前と出会ってから、この島で鍛冶を続ける意味が見つかった気がするよ。'
      };
      if (closeLines[v.id]) pool.push(closeLines[v.id]);
    }

    return pool[(state.day + hearts + Math.floor(mins / 180)) % pool.length];
  }

  // C1: 博物館寄贈カタログ＆展示数マイルストーン報酬
  const MUSEUM_ITEMS = [
    'copper_ore', 'silver_ore', 'gold_ore', 'diamond',
    'funa', 'tai', 'maguro',
    'blue_herb', 'red_herb', 'heart_herb', 'forest_berry', 'truffle',
    'maple_syrup', 'secret_nectar'
  ];
  const MUSEUM_REWARDS = [
    { count: 3,  label: '寄贈3種達成！',   rewardGold: 300,  rewardItem: null,        rewardQty: 0, desc: 'お祝い金 300G' },
    { count: 6,  label: '寄贈6種達成！',   rewardGold: 600,  rewardItem: 'sprinkler', rewardQty: 1, desc: '600G ＋ スプリンクラー×1' },
    { count: 10, label: '寄贈10種達成！',  rewardGold: 1200, rewardItem: 'diamond',   rewardQty: 1, desc: '1,200G ＋ ダイヤ×1' },
    { count: 14, label: '博物館コンプ！！', rewardGold: 2500, rewardItem: 'star_wine', rewardQty: 2, desc: '2,500G ＋ 島の果実酒×2' }
  ];

  // C3: 季節ごとの祭りバリエーション（15日開催）＆珍品コレクター来訪日＆週替わり相場
  const FESTIVALS_BY_SEASON = [
    { name: '春の作物祭り',       emoji: '🌸', category: 'crop', desc: '自慢の作物を出品して品評会で優勝を目指そう！' },
    { name: '夏の釣り大会',       emoji: '🎣', category: 'fish', desc: '釣り上げた自慢の魚でサイズ＆品質を競おう！' },
    { name: '秋の収穫ビュッフェ', emoji: '🍲', category: 'dish', desc: '手作り料理を出品して島のグルメ王を決めよう！' },
    { name: '冬の雪まつり',       emoji: '⛄', category: 'any',  desc: '冬の恵みや鉱石でかまくらを飾ってお祝いしよう！' }
  ];
  const COLLECTOR_DAYS = [5, 12];

  function getWeeklyMarket(year = 1, seasonIndex = 0, day = 1) {
    const week = day >= 8 ? 2 : 1;
    const weekSeed = (year * 17 + seasonIndex * 5 + (week - 1));
    const ids = Object.keys(CROPS);
    const hotId = ids[weekSeed % ids.length];
    const dipId = ids[(weekSeed + 4) % ids.length];
    return { week, hot: hotId, hotId, hotMult: 1.25, dip: dipId, dipId, dipMult: 0.8 };
  }

  // C4: 住人の人間関係ネットワーク（大好物を贈ると仲良し相手にも+0.25ハート波及）
  const VILLAGER_BONDS = {
    goran: 'ren',
    ren: 'goran',
    chen: 'lily',
    lily: 'chen',
    mirabelle: 'lilia',
    lilia: 'mirabelle'
  };

  // C4: 住人同行（コンパニオン）パッシブ効果（♥3以上で1日1人同行可能）
  const COMPANION_PERKS = {
    goran:     { emoji: '🔨', label: '採掘の達人', desc: '鉱山での鉱石ドロップ量 +1' },
    ren:       { emoji: '⚒️', label: '鍛冶師の眼', desc: '鉱山でレア鉱石・宝石が出やすい' },
    lily:      { emoji: '🎣', label: '海辺の釣り師', desc: '釣りで高品質・レア魚が掛かりやすい' },
    lilia:     { emoji: '🌿', label: '森の案内人', desc: '採取・木こりの入手量ボーナス' },
    mirabelle: { emoji: '🐄', label: '動物好き',   desc: '動物のなで効果アップ＆出荷額+5%' },
    chen:      { emoji: '🏮', label: '商人の目利き', desc: 'その日の出荷額 +8% ボーナス' }
  };

  // C4: 4段階の手紙ストーリーチェーン（島の古い地図と伝説の果実）
  const MAIL_STORY_CHAIN = [
    {
      stage: 1,
      id: 'story_chain_1',
      from: 'goran',
      title: '【島物語 1/4】古い木箱から出た地図',
      body: 'おーい！島を開拓していたら古い木箱から「そよかぜ島の古い地図」が出てきたぜ。島のどこかに昔の先住民が残した宝のヒントがあるらしい。まずは島暮らしをどんどん進めてみよう！',
      rewardItem: 'copper_ore',
      rewardQty: 3
    },
    {
      stage: 2,
      id: 'story_chain_2',
      from: 'lilia',
      title: '【島物語 2/4】森の精霊が残した詩',
      body: 'ゴランさんから古い地図を見せてもらったわ。そこには「星降る夜に、島の恵みを知る者へ道が開く」と書かれていたの。お礼に森の恵みを少し分けてあげるね♪',
      rewardItem: 'forest_berry',
      rewardQty: 2
    },
    {
      stage: 3,
      id: 'story_chain_3',
      from: 'chen',
      title: '【島物語 3/4】先代島主の記録帳',
      body: '店の奥から先代島主の記録帳が見つかったよ！「住人たちの笑顔と豊かな畑が揃うとき、そよかぜ島は本当の輝きを取り戻す」と書いてあった。君ならきっと成し遂げられるよ！',
      rewardItem: 'gold_ore',
      rewardQty: 2
    },
    {
      stage: 4,
      id: 'story_chain_4',
      from: 'mirabelle',
      title: '【島物語 4/4】そよかぜ島の伝説の贈り物',
      body: '島のみんなで話し合って、開拓と交流を頑張ってくれたあなたへ「伝説の果実酒」と「ほしのかけら」を贈ることにしたわ！これからもずっとそよかぜ島をよろしくね♪',
      rewardItem: 'star_wine',
      rewardQty: 2
    }
  ];

  // C4: 2匹目のペットカタログ（購入＆切替でパッシブ効果）
  const PETS = {
    dog:    { id: 'dog',    name: 'ポチ（柴犬）',   emoji: '🐶', price: 0,   perk: '毎朝げんきにお出迎え＆なでて癒やし効果' },
    cat:    { id: 'cat',    name: 'ミケ（三毛猫）', emoji: '🐱', price: 450, perk: '毎朝35%の確率で島のお土産を拾ってくる' },
    turtle: { id: 'turtle', name: 'カメ吉（リクガメ）', emoji: '🐢', price: 450, perk: '水やり時30%の確率でジョウロの水を消費しない' }
  };

  // C4: 週替わり住人のお願い（掲示板に毎週1件表示・達成で2倍報酬＆♥ボーナス）
  function getWeeklyWant(year = 1, seasonIndex = 0, day = 1) {
    const week = day >= 8 ? 2 : 1;
    const weekKey = `${year}-${seasonIndex}-${week}`;
    const vIds = Object.keys(VILLAGERS);
    const seed = year * 31 + seasonIndex * 7 + week;
    const villagerId = vIds[seed % vIds.length];
    const v = VILLAGERS[villagerId];
    const pool = (v && v.favorites && v.favorites.length) ? v.favorites : ['turnip'];
    const itemId = pool[seed % pool.length];
    const def = getItemDef(itemId);
    const basePrice = def ? def.sellPrice : 80;
    return {
      weekKey,
      week,
      villagerId,
      itemId,
      qty: 1,
      bonusGold: Math.max(120, Math.round(basePrice * 2.2)),
      bonusHearts: 0.8
    };
  }

  function getItemDef(id) {
    return CROPS[id] || ITEMS[id] || null;
  }

  function getItemValue(id, quality = 1, isShippingBin = false, hasYellowWonderful = false, professions = null, isShiny = false, marketMult = 1.0) {
    const def = getItemDef(id);
    if (!def) return 10;
    const mult = (QUALITIES[quality] || QUALITIES[1]).mult;
    let val = Math.round(def.sellPrice * mult * (marketMult || 1.0));
    if (isShiny) val = Math.round(val * 2.0);
    if (hasYellowWonderful) val = Math.round(val * 1.15);
    if (professions) {
      if (CROPS[id] && professions.farming === 'tiller') val = Math.round(val * 1.10);
      if (def.category === 'artisan' && professions.farming === 'artisan') val = Math.round(val * 1.20);
      if (def.category === 'fish' && professions.fishing === 'fisher') val = Math.round(val * 1.20);
      if (def.category === 'animal' && professions.ranching === 'rancher') val = Math.round(val * 1.15);
    }
    if (isShippingBin) val = Math.round(val * 1.1);
    return val;
  }

  // 作物品種の形質範囲（成長日数・収量・甘味・耐寒・耐暑・病害虫耐性・日持ち）
  const TRAIT_RANGES = {
    days:      { key: 'days',      label: '成長日数',   min: 1, max: 10,  step: 1, unit: '日', lowerIsBetter: true  },
    yield:     { key: 'yield',     label: '収量',       min: 1, max: 6,   step: 1, unit: '個', lowerIsBetter: false },
    sweetness: { key: 'sweetness', label: '甘味',       min: 0, max: 100, step: 1, unit: '',   lowerIsBetter: false },
    coldRes:   { key: 'coldRes',   label: '耐寒',       min: 0, max: 100, step: 1, unit: '',   lowerIsBetter: false },
    heatRes:   { key: 'heatRes',   label: '耐暑',       min: 0, max: 100, step: 1, unit: '',   lowerIsBetter: false },
    pestRes:   { key: 'pestRes',   label: '病害虫耐性', min: 0, max: 100, step: 1, unit: '',   lowerIsBetter: false },
    shelfLife: { key: 'shelfLife', label: '日持ち',     min: 1, max: 14,  step: 1, unit: '日', lowerIsBetter: false }
  };

  // 既存9作物の初期品種（第0世代・在来種）
  const INITIAL_VARIETIES = {
    turnip: {
      id: 'turnip_v0', cropId: 'turnip', name: '在来カブ', generation: 0, parents: null, baseHue: 315,
      traits: { days: 2, yield: 1, sweetness: 42, coldRes: 68, heatRes: 35, pestRes: 50, shelfLife: 6 }
    },
    potato: {
      id: 'potato_v0', cropId: 'potato', name: '在来ジャガイモ', generation: 0, parents: null, baseHue: 36,
      traits: { days: 4, yield: 2, sweetness: 35, coldRes: 55, heatRes: 48, pestRes: 58, shelfLife: 10 }
    },
    strawberry: {
      id: 'strawberry_v0', cropId: 'strawberry', name: '在来イチゴ', generation: 0, parents: null, baseHue: 350,
      traits: { days: 5, yield: 2, sweetness: 68, coldRes: 52, heatRes: 38, pestRes: 40, shelfLife: 3 }
    },
    tomato: {
      id: 'tomato_v0', cropId: 'tomato', name: '在来トマト', generation: 0, parents: null, baseHue: 8,
      traits: { days: 4, yield: 2, sweetness: 54, coldRes: 28, heatRes: 70, pestRes: 46, shelfLife: 5 }
    },
    corn: {
      id: 'corn_v0', cropId: 'corn', name: '在来トウモロコシ', generation: 0, parents: null, baseHue: 48,
      traits: { days: 6, yield: 2, sweetness: 60, coldRes: 38, heatRes: 72, pestRes: 54, shelfLife: 6 }
    },
    melon: {
      id: 'melon_v0', cropId: 'melon', name: '在来メロン', generation: 0, parents: null, baseHue: 98,
      traits: { days: 6, yield: 1, sweetness: 75, coldRes: 20, heatRes: 76, pestRes: 35, shelfLife: 5 }
    },
    pumpkin: {
      id: 'pumpkin_v0', cropId: 'pumpkin', name: '在来カボチャ', generation: 0, parents: null, baseHue: 28,
      traits: { days: 5, yield: 1, sweetness: 58, coldRes: 58, heatRes: 50, pestRes: 60, shelfLife: 12 }
    },
    yam: {
      id: 'yam_v0', cropId: 'yam', name: '在来サツマイモ', generation: 0, parents: null, baseHue: 325,
      traits: { days: 3, yield: 2, sweetness: 64, coldRes: 45, heatRes: 62, pestRes: 56, shelfLife: 9 }
    },
    winterherb: {
      id: 'winterherb_v0', cropId: 'winterherb', name: '在来ふゆハーブ', generation: 0, parents: null, baseHue: 188,
      traits: { days: 3, yield: 1, sweetness: 32, coldRes: 85, heatRes: 20, pestRes: 65, shelfLife: 7 }
    },
    daikon: {
      id: 'daikon_v0', cropId: 'daikon', name: '在来ダイコン', generation: 0, parents: null, baseHue: 95,
      traits: { days: 5, yield: 1, sweetness: 68, coldRes: 90, heatRes: 22, pestRes: 62, shelfLife: 14 }
    }
  };

  // オープニング導入シナリオ（1日目・朝、新規開始時に再生）
  const OPENING_SCENES = [
    {
      speaker: 'goran',
      mood: 'happy',
      text: 'ようこそ、{name}！俺は大工のゴランだ。先代からこの「{farm}」を受け継いでくれて、本当にありがとうな！'
    },
    {
      speaker: 'chen',
      mood: 'normal',
      text: 'はじめまして、行商人のチェンだよ。かつて賑わっていたそよかぜ島も、橋が壊れて森の道がふさがってから、少し静かになってしまってね…。'
    },
    {
      speaker: 'goran',
      mood: 'normal',
      text: 'でもな、{name}が来てくれた今なら、もう一度この島をひらけるはずだ！橋をかけたり、小屋を建てたり、島をどんどん開拓していこうぜ！'
    },
    {
      speaker: 'chen',
      mood: 'happy',
      text: 'まずは目の前で育ったカブを収穫して、家の横の出荷箱に入れてみてね。ポストにもお祝いの手紙が届いてるよ！準備ができたら街にも遊びに来てね♪'
    }
  ];

  // メインシナリオ「そよかぜ島の物語」（全5章：開拓・住人・祠・お祭りと連動）
  const STORY_CHAPTERS = [
    {
      id: 1,
      title: '第1章：そよかぜの始まり',
      summary: '先代から受け継いだ牧場で最初の一歩を踏み出し、島の住人と顔を合わせよう。やわらかな春の風がわたる朝、土をたがやす音が島にひろがっていく。はじまりの海岸で貝をひろう島の子ども・こはるも、新しい牧場のうわさに耳をすませている。',
      goalText: '作物を収穫・出荷して、住人1人に挨拶しよう',
      rewardGold: 120,
      rewardItem: null,
      rewardQty: 0,
      scenes: [
        { speaker: 'goran', mood: 'happy', text: 'おおっ、もう牧場の仕事が板についてきたな！最初の収穫と出荷、見事だったぜ、{name}！春のあたたかい風がふくたび、畑からいい土のにおいがしてくるな。さっき緑地帯のほうで、島の子ども・こはるが牧場をのぞいていたぜ。先代のころを思いだして、うれしそうにわらっていたな。' },
        { speaker: 'chen', mood: 'happy', text: '街のみんなも新しい牧場主さんの話で持ちきりだよ。次は東の川に「橋」をかければ、海辺の桟橋や山の鉱山へ行けるようになるよ！こはるもね、はじまりの海岸でひろった白い貝がらをにぎって、また島がにぎやかになるのをたのしみにしていたよ。やさしい春のひざしみたいに、君の畑がみんなの心をあたためているんだね。' }
      ]
    },
    {
      id: 2,
      title: '第2章：東の橋の向こうへ',
      summary: '壊れた東の橋を直し、海の釣り場と山の鉱山、そして新たな仲間との出会いを開こう。',
      goalText: '開拓メニューから「東の橋をかける」を達成しよう',
      rewardGold: 150,
      rewardItem: 'copper_ore',
      rewardQty: 3,
      scenes: [
        { speaker: 'lily', mood: 'happy', text: 'やっほー！橋をかけてくれてありがとう、{name}！これで東の桟橋も山の鉱山も自由に行き来できるね♪' },
        { speaker: 'goran', mood: 'normal', text: '島が少しずつ昔のにぎわいを取り戻してきたぞ。次は西の森の「精霊の祠」や、倒木の奥にある秘密の森を調べてみるといいぜ！' }
      ]
    },
    {
      id: 3,
      title: '第3章：森の精霊のささやき',
      summary: '島に古くから伝わる森の精霊の祠へ奉納するか、倒木を片づけて秘密の森をひらこう。',
      goalText: '精霊の祠バンドル1つ達成、または「秘密の森」を開拓しよう',
      rewardGold: 200,
      rewardItem: 'forest_berry',
      rewardQty: 3,
      scenes: [
        { speaker: 'lilia', mood: 'happy', text: '素晴らしいわ、{name}さん…。森の精霊たちが、あなたの優しさに呼応して目を覚ましたのを感じます。' },
        { speaker: 'ren', mood: 'normal', text: 'なるほど、あんたが島の風向きを変えた張本人か。いい腕してるな。島の仲間たちともっと絆を深めていくといいぜ。' }
      ]
    },
    {
      id: 4,
      title: '第4章：島の絆とお祭り',
      summary: '住人と仲良くなって心を近づけるか、季節のお祭りに参加して島の一員になろう。',
      goalText: '住人誰かと♥3以上になる、またはお祭りに参加しよう',
      rewardGold: 300,
      rewardItem: 'heart_herb',
      rewardQty: 2,
      scenes: [
        { speaker: 'mirabelle', mood: 'happy', text: 'みんながあなたのことを本当に頼りにしているわ♪ そよかぜ島がこんなに温かい場所になったのは、{name}さんのおかげよ！' },
        { speaker: 'chen', mood: 'happy', text: '島全体の開拓もあと少しだね！開拓プロジェクトを5つ以上達成したら、みんなで盛大にお祝いしようよ！' }
      ]
    },
    {
      id: 5,
      title: '最終章：よみがえるそよかぜ島',
      summary: '島の開拓をさらに進め、かつての輝きを取り戻したそよかぜ島の復興を成し遂げよう。',
      goalText: '開拓プロジェクトを5つ以上達成しよう',
      rewardGold: 500,
      rewardItem: 'star_wine',
      rewardQty: 2,
      isEnding: true,
      scenes: [
        { speaker: 'goran', mood: 'happy', text: 'やったな、{name}！！橋も、広場も、牧場も…そよかぜ島は俺が夢見た以上に立派な島になったぜ！' },
        { speaker: 'chen', mood: 'happy', text: '先代島主の記録帳に書いてあった通りだよ。「住人たちの笑顔と豊かな畑が揃うとき、島は本当の輝きを取り戻す」——君が叶えてくれたんだ！' },
        { speaker: 'mirabelle', mood: 'happy', text: '動物たちも、島のみんなも、今がいちばん幸せよ♪ ありがとう、{name}さん！' },
        { speaker: 'lilia', mood: 'happy', text: '精霊の風が、これからもずっと「{farm}」を祝福してくれますように。あなたの島暮らしは、ここからさらに自由に続いていきますわ♪' }
      ]
    }
  ];

  // 牧場のデータ駆動装飾（ベース4種: post/planter/pedestal/barrel × トップ5種: hat/flowers/sign/lantern/birdhouse × 2色）
  const DECORS = [
    { id: 'scarecrow', name: 'かかし', base: 'post',    top: 'hat',     colorA: '#c98e46', colorB: '#e03138', x: 4, y: 7 },
    { id: 'flowerbed', name: '花壇',   base: 'planter', top: 'flowers', colorA: '#b8763e', colorB: '#e03138', x: 8, y: 7 },
    { id: 'signpost',  name: '道標',   base: 'post',    top: 'sign',    colorA: '#8b5a2b', colorB: '#f5f2e6', x: 8, y: 4 }
  ];

  return {
    SEASONS,
    WEATHERS,
    FORTUNES,
    QUALITIES,
    CROPS,
    CROP_IDS: Object.keys(CROPS),
    TRAIT_RANGES,
    INITIAL_VARIETIES,
    OPENING_SCENES,
    STORY_CHAPTERS,
    DECORS,
    ITEMS,
    CRAFTS,
    ARTISAN_RECIPES,
    BUNDLES,
    MINE_MAX_FLOOR,
    WONDERFULS,
    PROJECTS,
    MINECART_STOPS,
    SKILLS,
    SKILL_XP_THRESHOLDS,
    VILLAGERS,
    ANIMALS,
    RECIPES,
    ACHIEVEMENTS,
    HOME_DECOR,
    MUSEUM_ITEMS,
    MUSEUM_REWARDS,
    FESTIVALS_BY_SEASON,
    COLLECTOR_DAYS,
    VILLAGER_BONDS,
    COMPANION_PERKS,
    MAIL_STORY_CHAIN,
    PETS,
    BLUE_FEATHER_PRICE,
    FERTILIZER_PRICE: 30,
    FEED_PRICE: 15,
    getItemDef,
    getItemValue,
    getWeeklyMarket,
    getWeeklyWant,
    getVillagerDialogue,
    ALL_ENCYCLOPEDIA_IDS: [...Object.keys(CROPS), ...Object.keys(ITEMS).filter(k => k !== 'blue_feather')]
  };
})();
if (typeof module !== 'undefined' && module.exports) {
  module.exports = (typeof window !== 'undefined' ? window : globalThis).GameData;
}
