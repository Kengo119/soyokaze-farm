#!/usr/bin/env node
// そよかぜ島: 品質ルーブリック計測ツール (scripts/rubric.js)
// 使い方:
//   node scripts/rubric.js         # 全軸の表とサマリーを表示
//   node scripts/rubric.js --json  # JSON 形式で出力
'use strict';

const fs = require('fs');
const path = require('path');

// ブラウザAPIなしで js/data.js を読み込むための最小シム
globalThis.window = globalThis;

const ROOT = path.resolve(__dirname, '..');
const RUBRIC_PATH = path.join(ROOT, 'data', 'rubric.json');
const GameData = require(path.join(ROOT, 'js', 'data.js'));

function loadRubric() {
  const raw = fs.readFileSync(RUBRIC_PATH, 'utf8');
  return JSON.parse(raw);
}

// metric.id ごとに GameData から現在値を計測する
function measureMetric(metricId, GD) {
  const items = Object.values(GD.ITEMS || {});
  const crops = Object.values(GD.CROPS || {});
  const villagers = Object.values(GD.VILLAGERS || {});

  switch (metricId) {
    case 'daily_quests': {
      // 1日に掲示板で受けられるデイリークエスト数を実装から計測する
      // （js/state.js の generateDailyQuest() が単一オブジェクト state.dailyQuest を生成し、
      //   js/modals.js の openBoardModal() がそれを表示・納品する設計 = 1日1件。
      //   ゲーム本体が参照していない GameData.DAILY_QUESTS 等は数えない）
      const statePath = path.join(ROOT, 'js', 'state.js');
      const modalsPath = path.join(ROOT, 'js', 'modals.js');
      if (!fs.existsSync(statePath) || !fs.existsSync(modalsPath)) return 0;
      const stateCode = fs.readFileSync(statePath, 'utf8');
      const modalsCode = fs.readFileSync(modalsPath, 'utf8');
      const hasGenerator = /function\s+generateDailyQuest\s*\(/.test(stateCode);
      const boardReadsDailyQuest = /function\s+openBoardModal\s*\([\s\S]*?state\.dailyQuest\b/.test(modalsCode);
      return (hasGenerator && boardReadsDailyQuest) ? 1 : 0;
    }

    case 'daily_services': {
      // js/modals.js の renderVillagerWorkPanel 内で state.dailyServices.<flag> = true を持つ
      // 「1日1回限定の住人サービス」の実装件数を数える（同行パッシブ COMPANION_PERKS とは別）
      const modalsPath = path.join(ROOT, 'js', 'modals.js');
      if (!fs.existsSync(modalsPath)) return 0;
      const modalsCode = fs.readFileSync(modalsPath, 'utf8');
      const flags = new Set();
      for (const m of modalsCode.matchAll(/state\.dailyServices\.([a-zA-Z0-9_]+)\s*=\s*true/g)) {
        flags.add(m[1]);
      }
      return flags.size;
    }

    case 'unlock_total': {
      // 条件・コストを満たすと使えるようになる解放要素の合計（開拓 + クラフト + 料理レシピ + すてき強化）
      // ※実績(ACHIEVEMENTS)は機能解放ではなく達成バッジのため除外
      const projects = Object.keys(GD.PROJECTS || {}).length;
      const crafts = Object.keys(GD.CRAFTS || {}).length;
      const recipes = Array.isArray(GD.RECIPES) ? GD.RECIPES.length : 0;
      const wonderfuls = Object.keys(GD.WONDERFULS || {}).length;
      return projects + crafts + recipes + wonderfuls;
    }

    case 'festival_seasons': {
      // 春夏秋冬のお祭り登録数
      return Array.isArray(GD.FESTIVALS_BY_SEASON)
        ? GD.FESTIVALS_BY_SEASON.filter(Boolean).length
        : 0;
    }

    case 'season_exclusive_min': {
      // お祭りを除き、その季節限定の作物・魚/アイテム（seasons.length === 1）の数を季節ごとに数え、その最小値
      const seasonCount = Array.isArray(GD.SEASONS) ? GD.SEASONS.length : 4;
      const counts = [];
      for (let s = 0; s < seasonCount; s++) {
        const exclusiveCrops = crops.filter(
          c => Array.isArray(c.seasons) && c.seasons.length === 1 && c.seasons[0] === s
        ).length;
        const exclusiveItems = items.filter(
          it => Array.isArray(it.seasons) && it.seasons.length === 1 && it.seasons[0] === s
        ).length;
        counts.push(exclusiveCrops + exclusiveItems);
      }
      return counts.length > 0 ? Math.min(...counts) : 0;
    }

    case 'resident_count': {
      return villagers.length;
    }

    case 'dialog_lines_min': {
      // 住人ごとの固有セリフ登録数の最小値（前後「」除去で重複排除・全住人共通文は除外）
      // 対象: js/data.js (v.lines + getVillagerDialogue の住人固有分 + v.heartEvents) + js/modals.js (VILLAGER_WORK_LINES)
      if (villagers.length === 0) return 0;
      const norm = s => String(s || '').trim().replace(/^「|」$/g, '').trim();

      // js/modals.js の VILLAGER_WORK_LINES から住人ごとの仕事中あいさつを抽出
      const workLines = {};
      const modalsPath = path.join(ROOT, 'js', 'modals.js');
      if (fs.existsSync(modalsPath)) {
        const modalsCode = fs.readFileSync(modalsPath, 'utf8');
        const blockMatch = modalsCode.match(/const\s+VILLAGER_WORK_LINES\s*=\s*\{([\s\S]*?)\};/);
        if (blockMatch) {
          for (const m of blockMatch[1].matchAll(/([a-zA-Z0-9_]+)\s*:\s*['"]([^'"]+)['"]/g)) {
            workLines[m[1]] = norm(m[2]);
          }
        }
      }

      // getVillagerDialogue から各条件で出現するセリフを収集し、全住人共通文（季節・誕生日など）を除外
      const dialogueByVillager = {};
      const lineOwners = new Map();
      const scenarios = [
        { weather: 'sunny', timeMinutes: 420, hearts: 0, seasonIndex: 0 },  // 朝
        { weather: 'sunny', timeMinutes: 720, hearts: 0, seasonIndex: 0 },  // 昼
        { weather: 'sunny', timeMinutes: 1140, hearts: 0, seasonIndex: 0 }, // 夜
        { weather: 'rainy', timeMinutes: 720, hearts: 0, seasonIndex: 0 },  // 雨
        { weather: 'sunny', timeMinutes: 720, hearts: 4, seasonIndex: 0 }   // 親密(♥4)
      ];
      villagers.forEach(v => {
        const set = new Set();
        (v.lines || []).forEach(l => { const n = norm(l); if (n) set.add(n); });
        if (typeof GD.getVillagerDialogue === 'function') {
          scenarios.forEach(sc => {
            for (let day = 1; day <= 12; day++) {
              // 誕生日共通文を避けつつプール全要素を網羅
              if (v.birthday && v.birthday.season === sc.seasonIndex && v.birthday.day === day) continue;
              const mockState = {
                day,
                seasonIndex: sc.seasonIndex,
                weather: sc.weather,
                timeMinutes: sc.timeMinutes,
                hearts: { [v.id]: sc.hearts }
              };
              const n = norm(GD.getVillagerDialogue(v, mockState));
              if (n) set.add(n);
            }
          });
        }
        dialogueByVillager[v.id] = set;
        set.forEach(line => {
          if (!lineOwners.has(line)) lineOwners.set(line, new Set());
          lineOwners.get(line).add(v.id);
        });
      });

      const counts = villagers.map(v => {
        const uniqueOwn = new Set();
        // 住人固有セリフのみ採用（複数住人で同一文面の共通セリフは除外）
        dialogueByVillager[v.id].forEach(line => {
          if (lineOwners.get(line).size === 1) uniqueOwn.add(line);
        });
        // ハートイベント固有セリフ（js/data.js v.heartEvents）
        if (v.heartEvents && typeof v.heartEvents === 'object') {
          Object.values(v.heartEvents).forEach(ev => {
            const n = norm(ev && ev.text);
            if (n) uniqueOwn.add(n);
          });
        }
        // 仕事中あいさつ（js/modals.js VILLAGER_WORK_LINES）
        if (workLines[v.id]) uniqueOwn.add(workLines[v.id]);
        return uniqueOwn.size;
      });

      return Math.min(...counts);
    }

    case 'reachable_hours': {
      // 06:00〜20:00（360分〜1140分、14時間枠）のうち、誰か1人以上に会える時間帯を合算
      let hours = 0;
      for (let h = 6; h < 20; h++) {
        const min = h * 60;
        const someoneOut = villagers.some(v =>
          Array.isArray(v.schedule) && v.schedule.some(slot => Number(slot.min) <= min)
        );
        if (someoneOut) hours++;
      }
      return hours;
    }

    case 'income_sources': {
      // 作物・釣り・動物・料理・クラフト（加工品）・鉱石のうち、
      // GameData に sellPrice > 0 の定義があり、かつ js/game.js・js/modals.js に取得＋売却/出荷処理が実装済みの数
      const gamePath = path.join(ROOT, 'js', 'game.js');
      const modalsPath = path.join(ROOT, 'js', 'modals.js');
      const gameCode = fs.existsSync(gamePath) ? fs.readFileSync(gamePath, 'utf8') : '';
      const modalsCode = fs.existsSync(modalsPath) ? fs.readFileSync(modalsPath, 'utf8') : '';
      const hasSellPath = /function\s+sellItem\s*\(/.test(modalsCode) || /function\s+shipAllFromBag\s*\(/.test(gameCode);
      if (!hasSellPath) return 0;

      let count = 0;
      if (crops.some(c => (c.sellPrice || 0) > 0) && /ctxInfo\.type\s*===\s*['"]harvest['"]/.test(gameCode)) count++;
      if (items.some(i => i.category === 'fish' && (i.sellPrice || 0) > 0) && /function\s+completeFishingCatch\s*\(/.test(gameCode)) count++;
      if (items.some(i => i.category === 'animal' && (i.sellPrice || 0) > 0) && /aDef\.product/.test(gameCode)) count++;
      if (items.some(i => i.category === 'dish' && (i.sellPrice || 0) > 0) && /function\s+openCookModal\s*\(/.test(modalsCode)) count++;
      if (items.some(i => i.category === 'artisan' && (i.sellPrice || 0) > 0) && /function\s+openCraftModal\s*\(/.test(modalsCode)) count++;
      if (items.some(i => i.category === 'ore' && (i.sellPrice || 0) > 0) && /function\s+openMineModal\s*\(/.test(modalsCode)) count++;
      return count;
    }

    case 'expense_sinks': {
      // 開拓・動物・エサ・クラフト・強化（すてき）のうち、
      // GameData にコスト > 0 の定義があり、かつ js/modals.js に購入・消費処理が実装済みの数
      const modalsPath = path.join(ROOT, 'js', 'modals.js');
      const modalsCode = fs.existsSync(modalsPath) ? fs.readFileSync(modalsPath, 'utf8') : '';
      let count = 0;
      if (Object.values(GD.PROJECTS || {}).some(p => (p.cost || p.gold || p.price || 0) > 0) && /function\s+openDevModal\s*\(/.test(modalsCode)) count++;
      if (Object.values(GD.ANIMALS || {}).some(a => (a.cost || a.gold || a.price || 0) > 0) && /Object\.values\(\s*D\.ANIMALS\s*\)/.test(modalsCode)) count++;
      if ((GD.FEED_PRICE || 0) > 0 && /buySupply\(\s*['"]feed['"]/.test(modalsCode)) count++;
      if (Object.values(GD.CRAFTS || {}).some(c => (c.gold || c.cost || c.price || 0) > 0) && /Object\.values\(\s*D\.CRAFTS\s*\)/.test(modalsCode)) count++;
      if (Object.values(GD.WONDERFULS || {}).some(w => (w.cost || w.gold || w.price || 0) > 0) && /Object\.values\(\s*D\.WONDERFULS\s*\)/.test(modalsCode)) count++;
      return count;
    }

    case 'collection_total': {
      // 図鑑・博物館に登録できる要素の和集合（実績 ACHIEVEMENTS は除外）
      const ids = new Set();
      if (Array.isArray(GD.ALL_ENCYCLOPEDIA_IDS)) {
        GD.ALL_ENCYCLOPEDIA_IDS.forEach(id => ids.add(id));
      } else {
        Object.keys(GD.CROPS || {}).forEach(id => ids.add(id));
        Object.keys(GD.ITEMS || {}).forEach(id => { if (id !== 'blue_feather') ids.add(id); });
      }
      if (Array.isArray(GD.MUSEUM_ITEMS)) {
        GD.MUSEUM_ITEMS.forEach(id => ids.add(id));
      }
      return ids.size;
    }

    case 'secret_places': {
      // 条件付きで開く場所・要素（秘密の森・温泉・鉱山B10F・精霊の祠バンドル）
      let count = 0;
      if (GD.PROJECTS && GD.PROJECTS.secret_woods) count++;
      if (GD.PROJECTS && GD.PROJECTS.hotspring) count++;
      if ((GD.MINE_MAX_FLOOR || 0) >= 10) count++;
      if (GD.BUNDLES && Object.keys(GD.BUNDLES).length > 0) count++;
      return count;
    }

    case 'prose_slots': {
      // 手紙ストーリーチェーン等の文章枠が実装されているか（1/0）
      return (Array.isArray(GD.MAIL_STORY_CHAIN) && GD.MAIL_STORY_CHAIN.length > 0) ? 1 : 0;
    }

    case 'opening_present': {
      // js/data.js の OPENING_SCENES（オープニング導入会話）が定義されているか（1/0）
      return (Array.isArray(GD.OPENING_SCENES) && GD.OPENING_SCENES.length > 0) ? 1 : 0;
    }

    case 'main_chapters': {
      // js/data.js の STORY_CHAPTERS（メインシナリオの章配列）の件数
      return Array.isArray(GD.STORY_CHAPTERS) ? GD.STORY_CHAPTERS.length : 0;
    }

    case 'first_meet_residents': {
      // js/data.js の VILLAGERS のうち firstMeetLine を持つ住人の数
      return villagers.filter(v => typeof v.firstMeetLine === 'string' && v.firstMeetLine.trim().length > 0).length;
    }

    case 'favorite_reveal_residents': {
      // js/modals.js で好物の段階開示（revealedFavorites）が実装されていることを確認したうえで、
      // js/data.js の VILLAGERS のうち favorites を持つ住人の数を数える
      const modalsPath = path.join(ROOT, 'js', 'modals.js');
      if (!fs.existsSync(modalsPath)) return 0;
      const modalsCode = fs.readFileSync(modalsPath, 'utf8');
      const hasRevealLogic = /revealedFavorites/.test(modalsCode);
      if (!hasRevealLogic) return 0;
      return villagers.filter(v => Array.isArray(v.favorites) && v.favorites.length > 0).length;
    }

    case 'mail_story_steps': {
      // js/data.js の MAIL_STORY_CHAIN（手紙ストーリーチェーン）の段数
      return Array.isArray(GD.MAIL_STORY_CHAIN) ? GD.MAIL_STORY_CHAIN.length : 0;
    }

    case 'story_chars': {
      // js/data.js の STORY_CHAPTERS の本文（summary）とセリフ（scenes[].text）の文字数合計
      if (!Array.isArray(GD.STORY_CHAPTERS)) return 0;
      let total = 0;
      GD.STORY_CHAPTERS.forEach(ch => {
        if (!ch) return;
        total += String(ch.summary || '').length;
        if (Array.isArray(ch.scenes)) {
          ch.scenes.forEach(sc => { total += String((sc && sc.text) || '').length; });
        }
      });
      return total;
    }

    case 'cast_count': {
      // data/story-cast.json の cast 配列の件数
      const castPath = path.join(ROOT, 'data', 'story-cast.json');
      if (!fs.existsSync(castPath)) return 0;
      try {
        const parsed = JSON.parse(fs.readFileSync(castPath, 'utf8'));
        return Array.isArray(parsed && parsed.cast) ? parsed.cast.length : 0;
      } catch (_) {
        return 0;
      }
    }

    case 'crop_variety_sprite_coverage': {
      // js/sprites.js に品種別スプライト生成（createVarietyCropSprite / getCropSprite）があり、
      // GameData.CROP_IDS のうち INITIAL_VARIETIES に初期品種が定義されている作物数
      const spritesPath = path.join(ROOT, 'js', 'sprites.js');
      if (!fs.existsSync(spritesPath)) return 0;
      const spritesCode = fs.readFileSync(spritesPath, 'utf8');
      if (!/function\s+createVarietyCropSprite\s*\(/.test(spritesCode) || !/lib\.getCropSprite\s*=/.test(spritesCode)) {
        return 0;
      }
      const cropIds = Array.isArray(GD.CROP_IDS) ? GD.CROP_IDS : Object.keys(GD.CROPS || {});
      const initVars = GD.INITIAL_VARIETIES || {};
      return cropIds.filter(id => !!initVars[id]).length;
    }

    case 'villager_portraits': {
      // assets/portraits に画像ファイルが存在し、VILLAGERS の ID から参照されている人数
      const portraitDir = path.join(ROOT, 'assets', 'portraits');
      if (!fs.existsSync(portraitDir)) return 0;
      const files = fs.readdirSync(portraitDir);
      return villagers.filter(v => files.some(f => f.startsWith(`${v.id}.`))).length;
    }

    case 'weather_fx_kinds': {
      // GameData.WEATHERS の天候定義のうち js/render.js に描画演出分岐がある種類数
      const renderPath = path.join(ROOT, 'js', 'render.js');
      if (!fs.existsSync(renderPath)) return 0;
      const renderCode = fs.readFileSync(renderPath, 'utf8');
      const weatherIds = Object.keys(GD.WEATHERS || {});
      return weatherIds.filter(w => new RegExp(`state\\.weather\\s*===\\s*['"]${w}['"]`).test(renderCode)).length;
    }

    case 'decor_kinds': {
      // js/data.js の GameData.DECORS の件数
      return Array.isArray(GD.DECORS) ? GD.DECORS.length : 0;
    }

    case 'generated_art': {
      // data/art-assets.json の entries のうち assets/gen/<id>.png が実在する件数
      const assetsJsonPath = path.join(ROOT, 'data', 'art-assets.json');
      if (!fs.existsSync(assetsJsonPath)) return 0;
      try {
        const parsed = JSON.parse(fs.readFileSync(assetsJsonPath, 'utf8'));
        const entries = Array.isArray(parsed && parsed.entries) ? parsed.entries : [];
        return entries.filter(e => {
          const id = e && typeof e.id === 'string' ? e.id.trim() : '';
          if (!id) return false;
          return fs.existsSync(path.join(ROOT, 'assets', 'gen', `${id}.png`));
        }).length;
      } catch (_) {
        return 0;
      }
    }

    case 'one_tap_features': {
      // index.html のヘッダー（.icon-btn）と右端メニュー（.dock-btn）の1タップボタン合計数
      const htmlPath = path.join(ROOT, 'index.html');
      if (!fs.existsSync(htmlPath)) return 0;
      const html = fs.readFileSync(htmlPath, 'utf8');
      const ids = new Set();
      for (const m of html.matchAll(/<button[^>]*\bid="([^"]+)"[^>]*\bclass="[^"]*\b(?:icon-btn|dock-btn)\b[^"]*"/g)) {
        ids.add(m[1]);
      }
      for (const m of html.matchAll(/<button[^>]*\bclass="[^"]*\b(?:icon-btn|dock-btn)\b[^"]*"[^>]*\bid="([^"]+)"/g)) {
        ids.add(m[1]);
      }
      return ids.size;
    }

    case 'toast_fit': {
      // style.css の .toast に折り返し（white-space: normal）と最大幅（max-width）指定があるか（1/0）
      const cssPath = path.join(ROOT, 'style.css');
      if (!fs.existsSync(cssPath)) return 0;
      const css = fs.readFileSync(cssPath, 'utf8');
      const m = css.match(/\.toast\s*\{([\s\S]*?)\}/);
      if (!m) return 0;
      const block = m[1];
      return (/white-space\s*:\s*normal/.test(block) && /max-width\s*:/.test(block)) ? 1 : 0;
    }

    case 'area_signs': {
      // js/state.js の getAreaExits() で出口案内（label）が定義されているエリア数
      // （かつ js/render.js で getAreaExits が描画に参照されていること）
      const statePath = path.join(ROOT, 'js', 'state.js');
      const renderPath = path.join(ROOT, 'js', 'render.js');
      if (!fs.existsSync(statePath) || !fs.existsSync(renderPath)) return 0;
      const stateCode = fs.readFileSync(statePath, 'utf8');
      const renderCode = fs.readFileSync(renderPath, 'utf8');
      if (!/getAreaExits\s*\(/.test(renderCode)) return 0;
      const fnMatch = stateCode.match(/function\s+getAreaExits\s*\([\s\S]*?\n\}/);
      if (!fnMatch) return 0;
      const areas = new Set();
      for (const m of fnMatch[0].matchAll(/if\s*\(\s*area\s*===\s*['"]([a-z0-9_]+)['"]\s*\)/g)) {
        areas.add(m[1]);
      }
      return areas.size;
    }

    case 'evolving_creatures': {
      // 交配・形質継承が実装されている生き物の種類（作物: js/varieties.js / 動物: ANIMAL_TRAIT_RANGES等）
      let count = 0;
      const varPath = path.join(ROOT, 'js', 'varieties.js');
      if (fs.existsSync(varPath) && GD.TRAIT_RANGES && Object.keys(GD.TRAIT_RANGES).length > 0) {
        const varCode = fs.readFileSync(varPath, 'utf8');
        if (/function\s+breed\s*\(/.test(varCode)) count++;
      }
      if (GD.ANIMAL_TRAIT_RANGES && Object.keys(GD.ANIMAL_TRAIT_RANGES).length > 0) {
        count++;
      } else if (Object.values(GD.ANIMALS || {}).some(a => a && a.traits && Object.keys(a.traits).length > 0)) {
        count++;
      }
      return count;
    }

    case 'animal_traits': {
      // GameData.ANIMAL_TRAIT_RANGES または ANIMALS[*].traits の項目数（未実装なら 0）
      if (GD.ANIMAL_TRAIT_RANGES && typeof GD.ANIMAL_TRAIT_RANGES === 'object') {
        return Object.keys(GD.ANIMAL_TRAIT_RANGES).length;
      }
      const traitKeys = new Set();
      Object.values(GD.ANIMALS || {}).forEach(a => {
        if (a && a.traits && typeof a.traits === 'object') {
          Object.keys(a.traits).forEach(k => traitKeys.add(k));
        }
      });
      return traitKeys.size;
    }

    case 'facility_kinds': {
      // 鉱山・温泉・養殖池・釣り・料理・クラフト・開拓・お祭りの実装済み数（最大8種）
      let count = 0;
      if ((GD.MINE_MAX_FLOOR || 0) > 0) count++;                                         // 鉱山
      if (GD.PROJECTS && GD.PROJECTS.hotspring) count++;                                 // 温泉
      if (GD.PROJECTS && GD.PROJECTS.fish_pond) count++;                                 // 養殖池
      if (items.some(it => it && it.category === 'fish')) count++;                       // 釣り
      if (Array.isArray(GD.RECIPES) && GD.RECIPES.length > 0) count++;                   // 料理
      if (GD.CRAFTS && Object.keys(GD.CRAFTS).length > 0) count++;                       // クラフト
      if (GD.PROJECTS && Object.keys(GD.PROJECTS).length > 0) count++;                   // 開拓
      if (Array.isArray(GD.FESTIVALS_BY_SEASON) && GD.FESTIVALS_BY_SEASON.length > 0) count++; // お祭り
      return count;
    }

    default:
      throw new Error(`未対応のメトリクスIDです: "${metricId}"`);
  }
}

function calcRate(current, target, direction) {
  if (typeof current !== 'number' || !Number.isFinite(current)) return 0;
  if (typeof target !== 'number' || !Number.isFinite(target) || target <= 0) return 0;
  let ratio;
  if (direction === 'lte') {
    ratio = current <= 0 ? 1 : target / current;
  } else {
    ratio = current / target;
  }
  return Math.round(Math.max(0, Math.min(100, ratio * 100)));
}

function judgeStatus(rate, scoring) {
  if (rate >= scoring.ok) return 'OK';
  if (rate >= scoring.warn) return '要改善';
  return '手薄';
}

function evaluateRubric(rubric, GD) {
  const scoring = rubric.scoring || { ok: 70, warn: 50 };
  const axesResults = (rubric.axes || []).map(axis => {
    const metrics = (axis.metrics || []).map(m => {
      if (m.check === 'manual') {
        return {
          id: m.id,
          label: m.label,
          check: m.check,
          direction: m.direction,
          target: m.target,
          unit: m.unit || '',
          current: null,
          rate: null,
          status: 'MANUAL'
        };
      }
      const current = measureMetric(m.id, GD);
      const rate = calcRate(current, m.target, m.direction);
      const status = judgeStatus(rate, scoring);
      return {
        id: m.id,
        label: m.label,
        check: m.check,
        direction: m.direction,
        target: m.target,
        unit: m.unit || '',
        current,
        rate,
        status
      };
    });

    const scored = metrics.filter(m => m.rate !== null);
    const average = scored.length > 0
      ? Math.round(scored.reduce((sum, m) => sum + m.rate, 0) / scored.length)
      : null;
    const status = average === null ? 'MANUAL' : judgeStatus(average, scoring);

    return {
      id: axis.id,
      name: axis.name,
      question: axis.question,
      average,
      status,
      metrics
    };
  });

  // いちばん薄い軸（平均スコアが最小の軸）を特定
  const scoredAxes = axesResults.filter(a => a.average !== null);
  let weakest = null;
  if (scoredAxes.length > 0) {
    const minAxis = scoredAxes.reduce((best, cur) => (cur.average < best.average ? cur : best), scoredAxes[0]);
    const sorted = minAxis.metrics
      .filter(m => m.rate !== null)
      .sort((a, b) => a.rate - b.rate);
    const underOk = sorted.filter(m => m.rate < scoring.ok);
    const picked = (underOk.length > 0 ? underOk : sorted.slice(0, 1))
      .map(m => `${m.label}(${m.current}/${m.target}${m.unit === '—' ? '' : m.unit}, ${m.rate}%)`);
    weakest = {
      id: minAxis.id,
      name: minAxis.name,
      average: minAxis.average,
      status: minAxis.status,
      reason: picked.join('・')
    };
  }

  return {
    version: rubric.version,
    title: rubric.title,
    scoring,
    axes: axesResults,
    weakest
  };
}

// 全角文字を幅2・半角を幅1として揃えるパディング
function displayWidth(str) {
  let w = 0;
  for (const ch of String(str)) {
    const code = ch.codePointAt(0);
    w += (code > 0x7f) ? 2 : 1;
  }
  return w;
}

function padEndW(str, width) {
  const s = String(str);
  const diff = width - displayWidth(s);
  return diff > 0 ? s + ' '.repeat(diff) : s;
}

function padStartW(str, width) {
  const s = String(str);
  const diff = width - displayWidth(s);
  return diff > 0 ? ' '.repeat(diff) + s : s;
}

function printTable(result) {
  console.log(`=== ${result.title} ===`);
  console.log(`判定基準: OK >= ${result.scoring.ok}% / 要改善 >= ${result.scoring.warn}% / 手薄 < ${result.scoring.warn}%（MANUALは採点除外）`);
  console.log('');

  const rows = [];
  result.axes.forEach(axis => {
    axis.metrics.forEach(m => {
      const unitDisp = m.unit === '—' ? '' : m.unit;
      const curStr = m.check === 'manual' ? 'MANUAL' : `${m.current}${unitDisp}`;
      const dirMark = m.direction === 'lte' ? '<=' : '>=';
      const tgtStr = `${dirMark}${m.target}${unitDisp}`;
      const rateStr = m.rate === null ? 'MANUAL' : `${m.rate}%`;
      rows.push([axis.name, m.label, curStr, tgtStr, rateStr, m.status]);
    });
  });

  const headers = ['軸', '指標', '現在値', '目標', '達成率', '判定'];
  const widths = headers.map((h, i) =>
    Math.max(displayWidth(h), ...rows.map(r => displayWidth(r[i])))
  );

  const sep = widths.map(w => '-'.repeat(w)).join('-+-');
  console.log(headers.map((h, i) => padEndW(h, widths[i])).join(' | '));
  console.log(sep);
  rows.forEach(r => {
    console.log([
      padEndW(r[0], widths[0]),
      padEndW(r[1], widths[1]),
      padStartW(r[2], widths[2]),
      padStartW(r[3], widths[3]),
      padStartW(r[4], widths[4]),
      padEndW(r[5], widths[5])
    ].join(' | '));
  });

  console.log('');
  console.log('--- 軸ごとの平均 ---');
  result.axes.forEach(axis => {
    const avgStr = axis.average === null ? 'MANUAL' : `${axis.average}%`;
    console.log(`・${padEndW(axis.name, 16)} : ${padStartW(avgStr, 6)} [${axis.status}]`);
  });

  if (result.weakest) {
    console.log('');
    console.log(
      `いちばん薄い軸: ${result.weakest.name}（平均 ${result.weakest.average}% / ${result.weakest.status}）— 理由: ${result.weakest.reason}`
    );
  }
}

function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const rubric = loadRubric();
  const result = evaluateRubric(rubric, GameData);
  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    printTable(result);
  }
}

if (require.main === module) {
  main();
}

module.exports = { loadRubric, measureMetric, calcRate, judgeStatus, evaluateRubric };
