// そよかぜ島: 作物の品種・形質・交配・見た目記述エンジン (js/varieties.js)
// ブラウザ（window.Varieties）および Node.js（module.exports）の両対応
(function (root, factory) {
  const GD = (typeof root !== 'undefined' && root && root.GameData)
    ? root.GameData
    : (typeof require === 'function' ? require('./data.js') : null);
  const api = factory(GD);
  if (typeof root !== 'undefined' && root) {
    root.Varieties = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (GameData) {
  'use strict';

  const FALLBACK_RANGES = {
    days:      { key: 'days',      label: '成長日数',   min: 1, max: 10,  step: 1, unit: '日', lowerIsBetter: true  },
    yield:     { key: 'yield',     label: '収量',       min: 1, max: 5,   step: 1, unit: '個', lowerIsBetter: false },
    sweetness: { key: 'sweetness', label: '甘味',       min: 0, max: 100, step: 1, unit: '',   lowerIsBetter: false },
    coldRes:   { key: 'coldRes',   label: '耐寒',       min: 0, max: 100, step: 1, unit: '',   lowerIsBetter: false },
    heatRes:   { key: 'heatRes',   label: '耐暑',       min: 0, max: 100, step: 1, unit: '',   lowerIsBetter: false },
    pestRes:   { key: 'pestRes',   label: '病害虫耐性', min: 0, max: 100, step: 1, unit: '',   lowerIsBetter: false },
    shelfLife: { key: 'shelfLife', label: '日持ち',     min: 1, max: 14,  step: 1, unit: '日', lowerIsBetter: false }
  };

  const TRAIT_KEYS = ['days', 'yield', 'sweetness', 'coldRes', 'heatRes', 'pestRes', 'shelfLife'];
  const MAX_VARIETIES_PER_CROP = 12;

  function getTraitRanges() {
    return (GameData && GameData.TRAIT_RANGES) ? GameData.TRAIT_RANGES : FALLBACK_RANGES;
  }

  function clampNumber(val, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  // 単一形質を定義範囲内かつ step 単位へ厳密に丸める
  function clampTrait(key, value) {
    const ranges = getTraitRanges();
    const r = ranges[key] || FALLBACK_RANGES[key];
    if (!r) return Number(value) || 0;
    const step = r.step || 1;
    const snapped = Math.round((Number(value) - r.min) / step) * step + r.min;
    return clampNumber(snapped, r.min, r.max);
  }

  // 全7形質を範囲内へ正規化
  function clampTraits(traits, fallbackTraits = null) {
    const src = traits && typeof traits === 'object' ? traits : {};
    const fb = fallbackTraits && typeof fallbackTraits === 'object' ? fallbackTraits : {};
    const ranges = getTraitRanges();
    const out = {};
    TRAIT_KEYS.forEach(k => {
      const r = ranges[k] || FALLBACK_RANGES[k];
      const defVal = fb[k] !== undefined ? fb[k] : Math.round((r.min + r.max) / 2);
      const raw = src[k] !== undefined && Number.isFinite(Number(src[k])) ? Number(src[k]) : defVal;
      out[k] = clampTrait(k, raw);
    });
    return out;
  }

  function cloneVariety(v) {
    if (!v || typeof v !== 'object') return null;
    const by = Number(v.bornYear);
    return {
      id: String(v.id),
      cropId: String(v.cropId),
      name: String(v.name || v.id),
      generation: Math.max(0, Math.floor(Number(v.generation) || 0)),
      bornYear: (Number.isFinite(by) && by >= 1) ? Math.floor(by) : null,
      parents: Array.isArray(v.parents) && v.parents.length === 2 ? [String(v.parents[0]), String(v.parents[1])] : null,
      baseHue: Number.isFinite(Number(v.baseHue)) ? ((Number(v.baseHue) % 360) + 360) % 360 : 120,
      traits: clampTraits(v.traits)
    };
  }

  // 全作物の初期品種マップ（{ [varietyId]: variety }）を生成
  function createInitialVarieties() {
    const initDefs = (GameData && GameData.INITIAL_VARIETIES) ? GameData.INITIAL_VARIETIES : {};
    const map = {};
    Object.keys(initDefs).forEach(cropId => {
      const cloned = cloneVariety(initDefs[cropId]);
      if (cloned) map[cloned.id] = cloned;
    });
    return map;
  }

  // 作物ごとの初期使用品種マップ（{ [cropId]: varietyId }）を生成
  function createInitialActiveMap() {
    const initDefs = (GameData && GameData.INITIAL_VARIETIES) ? GameData.INITIAL_VARIETIES : {};
    const map = {};
    Object.keys(initDefs).forEach(cropId => {
      map[cropId] = initDefs[cropId].id;
    });
    return map;
  }

  // セーブ復元時の個別品種サニタイズ
  function sanitizeVariety(raw, fallbackCropId = 'turnip') {
    if (!raw || typeof raw !== 'object' || !raw.id) return null;
    const initDefs = (GameData && GameData.INITIAL_VARIETIES) ? GameData.INITIAL_VARIETIES : {};
    const cropId = (raw.cropId && initDefs[raw.cropId]) ? raw.cropId : fallbackCropId;
    const base = initDefs[cropId] || null;
    const by = Number(raw.bornYear);
    return {
      id: String(raw.id),
      cropId,
      name: String(raw.name || (base ? base.name : raw.id)),
      generation: Math.max(0, Math.floor(Number(raw.generation) || 0)),
      bornYear: (Number.isFinite(by) && by >= 1) ? Math.floor(by) : null,
      parents: Array.isArray(raw.parents) && raw.parents.length === 2 ? [String(raw.parents[0]), String(raw.parents[1])] : null,
      baseHue: Number.isFinite(Number(raw.baseHue)) ? ((Number(raw.baseHue) % 360) + 360) % 360 : (base ? base.baseHue : 120),
      traits: clampTraits(raw.traits, base ? base.traits : null)
    };
  }

  // 優位な形質から自然な日本語の品種名を自動生成
  function generateVarietyName(cropId, traits, generation) {
    const cropDef = GameData && GameData.CROPS && GameData.CROPS[cropId];
    const baseName = cropDef ? cropDef.name : cropId;
    let prefix = '改良';
    if (traits.sweetness >= 85) prefix = '極甘';
    else if (traits.yield >= 4) prefix = '豊作';
    else if (traits.days <= 2) prefix = '早生';
    else if (traits.coldRes >= 85) prefix = '雪国';
    else if (traits.heatRes >= 85) prefix = '太陽';
    else if (traits.pestRes >= 85) prefix = '鉄壁';
    else if (traits.shelfLife >= 12) prefix = '長持ち';
    return `${prefix}${baseName} G${generation}`;
  }

  // 交配：親2つ → 子1つ（形質を混合＋小さな突然変異。全形質を必ず範囲内に収める）
  function breed(parentA, parentB, options = {}) {
    if (!parentA || !parentB || !parentA.traits || !parentB.traits) {
      throw new Error('breed(parentA, parentB) には有効な親品種2つが必要です');
    }
    const rng = typeof options.rng === 'function' ? options.rng : Math.random;
    const mutationRate = options.mutationRate !== undefined ? options.mutationRate : 0.45;
    const mutationScale = options.mutationScale !== undefined ? options.mutationScale : 1.0;
    const ranges = getTraitRanges();

    const cropId = options.cropId || parentA.cropId;
    const gen = Math.max(Number(parentA.generation) || 0, Number(parentB.generation) || 0) + 1;
    const childTraits = {};

    TRAIT_KEYS.forEach(k => {
      const r = ranges[k] || FALLBACK_RANGES[k];
      const a = clampTrait(k, parentA.traits[k]);
      const b = clampTrait(k, parentB.traits[k]);
      // 親A・親Bを 0.25〜0.75 の重みで混合
      const w = 0.25 + rng() * 0.5;
      let val = a * w + b * (1 - w);

      // 小さな突然変異（三角分布で0付近に寄りつつ、たまに±幅が乗る）
      if (rng() < mutationRate) {
        const span = r.max - r.min;
        const tri = (rng() + rng()) - 1; // -1.0 .. +1.0
        let delta;
        if (span <= 10) {
          // 成長日数(1..10)・収量(1..5)は小さな整数変異（-1 / 0 / +1）
          delta = tri >= 0.25 ? 1 : tri <= -0.25 ? -1 : 0;
        } else if (span <= 20) {
          // 日持ち(1..14)は -2..+2 程度
          delta = Math.round(tri * 2 * mutationScale);
        } else {
          // 0..100 形質は -9..+9 程度の小さな変異
          delta = Math.round(tri * 9 * mutationScale);
        }
        val += delta;
      }
      childTraits[k] = clampTrait(k, val);
    });

    // 色相ベースも両親の中間＋わずかな揺らぎ
    const hueA = Number.isFinite(Number(parentA.baseHue)) ? Number(parentA.baseHue) : 120;
    const hueB = Number.isFinite(Number(parentB.baseHue)) ? Number(parentB.baseHue) : hueA;
    let hueDiff = ((hueB - hueA + 540) % 360) - 180;
    const baseHue = (((hueA + hueDiff * 0.5 + (rng() - 0.5) * 10) % 360) + 360) % 360;

    const seq = options.id || `${cropId}_g${gen}_${Math.floor(rng() * 1e6).toString(36)}`;
    const name = options.name || generateVarietyName(cropId, childTraits, gen);

    const bornYear = (Number.isFinite(Number(options.bornYear)) && Number(options.bornYear) >= 1)
      ? Math.floor(Number(options.bornYear))
      : null;

    return {
      id: String(seq),
      cropId: String(cropId),
      name: String(name),
      generation: gen,
      bornYear,
      parents: [String(parentA.id), String(parentB.id)],
      baseHue: Math.round(baseHue),
      traits: childTraits
    };
  }

  // 見た目記述：形質 → 実の色（色相/彩度/明度）・実の数・茎の高さ
  function describeLook(varietyOrTraits, cropIdOpt = null) {
    const isVar = varietyOrTraits && typeof varietyOrTraits === 'object' && varietyOrTraits.traits;
    const cropId = cropIdOpt || (isVar ? varietyOrTraits.cropId : 'turnip');
    const initDef = GameData && GameData.INITIAL_VARIETIES && GameData.INITIAL_VARIETIES[cropId];
    const baseHue = isVar && Number.isFinite(Number(varietyOrTraits.baseHue))
      ? Number(varietyOrTraits.baseHue)
      : (initDef ? initDef.baseHue : 120);
    const t = clampTraits(isVar ? varietyOrTraits.traits : varietyOrTraits, initDef ? initDef.traits : null);

    // 実の色（HSL）：甘味・耐暑・耐寒・日持ち・病害虫耐性から色相/彩度/明度を算出
    const hueShift = (t.heatRes - t.coldRes) * 0.28 + (t.sweetness - 50) * 0.22 + (t.shelfLife - 7) * 1.4;
    const h = Math.round(((baseHue + hueShift) % 360 + 360) % 360);
    const s = Math.round(clampNumber(42 + t.sweetness * 0.42 + t.pestRes * 0.10, 25, 96));
    const l = Math.round(clampNumber(48 + (t.coldRes - t.heatRes) * 0.14 + (t.shelfLife - 7) * 0.55, 32, 82));

    // 葉の色（HSL）：耐寒で青緑寄り、耐暑で明るい黄緑寄り、病害虫耐性で濃く力強い緑に
    const lh = Math.round(clampNumber(116 + (t.coldRes - 50) * 0.34 - (t.heatRes - 50) * 0.26, 82, 168));
    const ls = Math.round(clampNumber(46 + t.pestRes * 0.32 + t.sweetness * 0.06, 30, 86));
    const ll = Math.round(clampNumber(40 + (100 - t.pestRes) * 0.07 + (t.coldRes - t.heatRes) * 0.05, 28, 56));

    // 実の数：収量（1〜5）をそのまま反映
    const fruitCount = clampTrait('yield', t.yield);

    // 茎の高さ：成長日数・収量・病害虫耐性から決定（倍率 0.65〜1.45 / ピクセル目安 7〜15px）
    const stemNorm = 0.72 + (t.days - 1) * 0.04 + (t.yield - 1) * 0.06 + (t.pestRes / 100) * 0.15;
    const stemHeight = Math.round(clampNumber(stemNorm, 0.65, 1.45) * 100) / 100;
    const stemPx = Math.round(clampNumber(stemHeight * 10, 6, 15));

    return {
      fruitColor: {
        h,
        s,
        l,
        css: `hsl(${h}, ${s}%, ${l}%)`
      },
      leafColor: {
        h: lh,
        s: ls,
        l: ll,
        css: `hsl(${lh}, ${ls}%, ${ll}%)`
      },
      fruitCount,
      stemHeight,
      stemPx
    };
  }

  // 交配前の期待値目安（確定値ではなく、両親と小さな突然変異から見込まれるレンジのみ返す）
  function estimateBreedRange(parentA, parentB) {
    const ranges = getTraitRanges();
    const out = {};
    TRAIT_KEYS.forEach(k => {
      const r = ranges[k] || FALLBACK_RANGES[k];
      const a = clampTrait(k, parentA && parentA.traits ? parentA.traits[k] : r.min);
      const b = clampTrait(k, parentB && parentB.traits ? parentB.traits[k] : r.min);
      const span = r.max - r.min;
      const mutPad = span <= 10 ? 1 : span <= 20 ? 2 : 6;
      const lo = clampTrait(k, Math.min(a, b) - mutPad);
      const hi = clampTrait(k, Math.max(a, b) + mutPad);
      const mid = clampTrait(k, (a + b) / 2);
      out[k] = { min: lo, max: hi, mid };
    });
    return out;
  }

  return {
    TRAIT_KEYS,
    MAX_VARIETIES_PER_CROP,
    getTraitRanges,
    clampTrait,
    clampTraits,
    cloneVariety,
    createInitialVarieties,
    createInitialActiveMap,
    sanitizeVariety,
    generateVarietyName,
    breed,
    estimateBreedRange,
    describeLook
  };
});
