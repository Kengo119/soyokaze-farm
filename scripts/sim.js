#!/usr/bin/env node
// そよかぜ島: 作物品種改良ヘッドレスシミュレータ (scripts/sim.js)
// 使い方: node scripts/sim.js --years 20 --seed 1
'use strict';

const GameData = require('../js/data.js');
const Varieties = require('../js/varieties.js');

// --- CLI引数パース ---
function parseArgs(argv) {
  const opts = { years: 20, seed: 1 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--years' && argv[i + 1] !== undefined) {
      opts.years = Math.max(1, Math.floor(Number(argv[++i]) || 20));
    } else if (arg === '--seed' && argv[i + 1] !== undefined) {
      opts.seed = Math.floor(Number(argv[++i]) || 1);
    }
  }
  return opts;
}

// --- 再現性のある擬似乱数（Mulberry32） ---
function createRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- 1シーズンの収穫量と品種評価スコアを算出 ---
const DAYS_PER_SEASON = 15;
const PLOTS_PER_CROP = 6;

function simulateSeasonHarvest(variety, cropDef, seasonIndex, env, rng) {
  const t = variety.traits;
  const growDays = Math.max(1, t.days);
  let cycles = 0;
  if (cropDef.regrow && cropDef.regrow > 0) {
    if (growDays <= DAYS_PER_SEASON) {
      cycles = 1 + Math.floor((DAYS_PER_SEASON - growDays) / Math.max(1, cropDef.regrow));
    }
  } else {
    cycles = Math.floor(DAYS_PER_SEASON / growDays);
  }
  cycles = Math.max(1, cycles);

  // 季節ストレス（冬は耐寒、夏は耐暑、全季節で病害虫耐性が影響）
  let envFactor = 1.0;
  if (seasonIndex === 3 && env.coldStress > t.coldRes) {
    envFactor -= Math.min(0.45, (env.coldStress - t.coldRes) / 140);
  }
  if (seasonIndex === 1 && env.heatStress > t.heatRes) {
    envFactor -= Math.min(0.45, (env.heatStress - t.heatRes) / 140);
  }
  if (env.pestStress > t.pestRes) {
    envFactor -= Math.min(0.35, (env.pestStress - t.pestRes) / 160);
  }
  // 日持ちによる出荷ロス軽減（日持ちが長いほどロスが少ない）
  const keepFactor = 0.85 + Math.min(0.15, (t.shelfLife / 14) * 0.15);
  const jitter = 0.92 + rng() * 0.16;

  const rawHarvest = PLOTS_PER_CROP * cycles * t.yield * envFactor * keepFactor * jitter;
  return Math.max(1, Math.round(rawHarvest));
}

function scoreVariety(variety, cropDef) {
  const t = variety.traits;
  const speedBonus = (11 - t.days) * 6;
  const yieldBonus = t.yield * 26;
  const sweetBonus = t.sweetness * 0.75;
  const resBonus = (t.coldRes + t.heatRes + t.pestRes) * 0.25;
  const shelfBonus = t.shelfLife * 1.4;
  // 季節適性（冬作物なら耐寒、夏作物なら耐暑を少し重視）
  let seasonFit = 0;
  if (cropDef.seasons.includes(3)) seasonFit += t.coldRes * 0.25;
  if (cropDef.seasons.includes(1)) seasonFit += t.heatRes * 0.25;
  return speedBonus + yieldBonus + sweetBonus + resBonus + shelfBonus + seasonFit;
}

function runSimulation({ years, seed }) {
  const rng = createRng(seed);
  const varieties = Varieties.createInitialVarieties();
  const activeVariety = Varieties.createInitialActiveMap();
  const cropIds = GameData.CROP_IDS;

  // 各作物ごとの品種プール（交配候補）
  const poolByCrop = {};
  cropIds.forEach(cid => {
    poolByCrop[cid] = [varieties[activeVariety[cid]]];
  });

  console.log(`=== そよかぜ島 品種改良シミュレーション（${years}年間 / seed=${seed}） ===`);
  console.log('年   | 年間収穫量 | 新品種採用数 | 累計品種数');
  console.log('-----+------------+--------------+-----------');

  let totalHarvestAllYears = 0;
  let totalAdoptedAllYears = 0;

  for (let year = 1; year <= years; year++) {
    let yearHarvest = 0;
    let yearAdopted = 0;

    for (let season = 0; season < 4; season++) {
      const env = {
        coldStress: season === 3 ? 55 + rng() * 45 : 20 + rng() * 25,
        heatStress: season === 1 ? 55 + rng() * 45 : 20 + rng() * 25,
        pestStress: 30 + rng() * 55
      };

      for (const cid of cropIds) {
        const cropDef = GameData.CROPS[cid];
        if (!cropDef.seasons.includes(season)) continue;

        const curVar = varieties[activeVariety[cid]];
        yearHarvest += simulateSeasonHarvest(curVar, cropDef, season, env, rng);

        // 収穫後に交配を試行（現主力品種 × プール内別品種 or 自家交配）
        const pool = poolByCrop[cid];
        const partner = pool.length > 1
          ? pool[Math.floor(rng() * pool.length)]
          : curVar;

        const child = Varieties.breed(curVar, partner, {
          rng,
          mutationRate: 0.55,
          mutationScale: 1.0,
          id: `${cid}_y${year}_s${season}_${Math.floor(rng() * 10000)}`
        });

        // 現主力より総合評価が高ければ新品種として採用
        if (scoreVariety(child, cropDef) > scoreVariety(curVar, cropDef) + 0.5) {
          varieties[child.id] = child;
          activeVariety[cid] = child.id;
          pool.push(child);
          if (pool.length > 8) pool.shift();
          yearAdopted += 1;
        }
      }
    }

    totalHarvestAllYears += yearHarvest;
    totalAdoptedAllYears += yearAdopted;
    const totalKinds = Object.keys(varieties).length;
    console.log(
      `${String(year).padStart(2, ' ')}年 | ${String(yearHarvest).padStart(8, ' ')}個 | ${String(yearAdopted).padStart(10, ' ')}種 | ${String(totalKinds).padStart(7, ' ')}種`
    );
  }

  console.log('-----+------------+--------------+-----------');
  console.log(`合計 | ${String(totalHarvestAllYears).padStart(8, ' ')}個 | ${String(totalAdoptedAllYears).padStart(10, ' ')}種 | ${String(Object.keys(varieties).length).padStart(7, ' ')}種`);
  console.log('');
  console.log('--- 最終採用品種（20年後の主力ラインナップ） ---');
  cropIds.forEach(cid => {
    const v = varieties[activeVariety[cid]];
    const t = v.traits;
    const look = Varieties.describeLook(v);
    console.log(
      `・${v.name} (G${v.generation}) | 日数:${t.days} 収量:${t.yield} 甘味:${t.sweetness} 耐寒:${t.coldRes} 耐暑:${t.heatRes} 耐病:${t.pestRes} 日持:${t.shelfLife} | 見た目: ${look.fruitColor.css} 実${look.fruitCount}個 茎x${look.stemHeight}`
    );
  });
}

if (require.main === module) {
  runSimulation(parseArgs(process.argv.slice(2)));
}

module.exports = { parseArgs, createRng, runSimulation };
