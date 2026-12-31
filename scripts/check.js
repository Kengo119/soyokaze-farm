#!/usr/bin/env node
// そよかぜ島 整合性チェッカー（外部依存ゼロ・Node標準機能のみ）
// 1. 全JSファイルおよび sw.js の構文チェック
// 2. index.html 読み込み順での結合スコープチェック（let/const 重複宣言の検出）
// 3. index.html / manifest.json の参照ファイル実在チェック
// 4. sw.js の ASSETS キャッシュ漏れ・リンク切れチェック
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const errors = [];

function checkExists(relPath, sourceLabel) {
  const clean = relPath.replace(/^\.\//, '');
  if (!clean) return;
  const full = path.join(ROOT, clean);
  if (!fs.existsSync(full)) {
    errors.push(`[Missing File] ${sourceLabel} が参照する "${relPath}" が存在しません`);
  }
}

// 1. sw.js 構文＆ASSETS抽出
const swPath = path.join(ROOT, 'sw.js');
const swCode = fs.readFileSync(swPath, 'utf8');
try {
  new vm.Script(swCode, { filename: 'sw.js' });
} catch (err) {
  errors.push(`[Syntax Error] sw.js: ${err.message}`);
}

const cacheMatch = swCode.match(/CACHE_NAME\s*=\s*['"]([^'"]+)['"]/);
if (!cacheMatch) {
  errors.push('[SW] sw.js に CACHE_NAME が見つかりません');
}

const assetsMatch = swCode.match(/ASSETS\s*=\s*\[([\s\S]*?)\]/);
const swAssets = new Set();
if (!assetsMatch) {
  errors.push('[SW] sw.js に ASSETS 配列が見つかりません');
} else {
  for (const m of assetsMatch[1].matchAll(/['"]([^'"]+)['"]/g)) {
    const asset = m[1];
    swAssets.add(asset.replace(/^\.\//, ''));
    if (asset !== './') checkExists(asset, 'sw.js ASSETS');
  }
}

// 2. manifest.json 検証
const manifestPath = path.join(ROOT, 'manifest.json');
try {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  (manifest.icons || []).forEach(ic => {
    if (ic.src) {
      checkExists(ic.src, 'manifest.json icons');
      const norm = ic.src.replace(/^\.\//, '');
      if (!swAssets.has(norm)) {
        errors.push(`[SW Cache Miss] manifest.json のアイコン "${norm}" が sw.js の ASSETS に含まれていません`);
      }
    }
  });
} catch (err) {
  errors.push(`[JSON Error] manifest.json: ${err.message}`);
}

// 3. index.html の参照ファイル＆<script>順序を検証
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scriptFiles = [];
for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
  const src = m[1];
  if (/^https?:/i.test(src)) {
    errors.push(`[External Dependency] index.html に外部スクリプト "${src}" が含まれています（AGENTS.md 違反）`);
    continue;
  }
  const norm = src.replace(/^\.\//, '');
  checkExists(norm, 'index.html <script>');
  scriptFiles.push(norm);
  if (!swAssets.has(norm)) {
    errors.push(`[SW Cache Miss] index.html のスクリプト "${norm}" が sw.js の ASSETS に含まれていません`);
  }
}

for (const m of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)) {
  const href = m[1];
  if (/^(https?:|data:)/i.test(href)) {
    errors.push(`[External Dependency] index.html に外部リンク "${href}" が含まれています（AGENTS.md 違反）`);
    continue;
  }
  const norm = href.replace(/^\.\//, '');
  checkExists(norm, 'index.html <link>');
  if (!swAssets.has(norm)) {
    errors.push(`[SW Cache Miss] index.html のリンク "${norm}" が sw.js の ASSETS に含まれていません`);
  }
}

// 4. 各JSファイルの個別構文チェック＋結合スコープ（重複宣言）チェック
const combinedChunks = ["'use strict';"];
for (const rel of scriptFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const code = fs.readFileSync(full, 'utf8');
  try {
    new vm.Script(code, { filename: rel });
  } catch (err) {
    errors.push(`[Syntax Error] ${rel}: ${err.message}`);
  }
  combinedChunks.push(`// --- ${rel} ---\n` + code.replace(/^'use strict';\s*/m, ''));
}

try {
  new vm.Script(combinedChunks.join('\n\n'), { filename: 'combined-browser-scope.js' });
} catch (err) {
  errors.push(`[Combined Scope Error] 複数スクリプト間で構文または let/const 重複宣言エラーがあります: ${err.message}`);
}

// 5. js/ ディレクトリ内の未登録ファイル検出
for (const entry of fs.readdirSync(path.join(ROOT, 'js'))) {
  if (!entry.endsWith('.js')) continue;
  const rel = `js/${entry}`;
  if (!scriptFiles.includes(rel)) {
    errors.push(`[Orphan JS] "${rel}" が index.html で読み込まれていません`);
  }
  if (!swAssets.has(rel)) {
    errors.push(`[SW Cache Miss] "${rel}" が sw.js の ASSETS に含まれていません`);
  }
}

// 6. scripts/ 配下のツールJS（sim.js 等）構文チェック＆ js/varieties.js の Node 動作検証
const scriptsDir = path.join(ROOT, 'scripts');
for (const entry of fs.readdirSync(scriptsDir)) {
  if (!entry.endsWith('.js')) continue;
  const rel = `scripts/${entry}`;
  const code = fs.readFileSync(path.join(scriptsDir, entry), 'utf8').replace(/^#!.*\n/, '');
  try {
    new vm.Script(code, { filename: rel });
  } catch (err) {
    errors.push(`[Syntax Error] ${rel}: ${err.message}`);
  }
}

try {
  const GD = require(path.join(ROOT, 'js', 'data.js'));
  const V = require(path.join(ROOT, 'js', 'varieties.js'));
  const initV = V.createInitialVarieties();
  const initA = V.createInitialActiveMap();
  for (const cid of GD.CROP_IDS) {
    if (!initA[cid] || !initV[initA[cid]]) {
      errors.push(`[Varieties] 作物 "${cid}" の初期品種が不足しています`);
    }
  }
  const sampleA = initV[initA[GD.CROP_IDS[0]]];
  const sampleB = initV[initA[GD.CROP_IDS[1]]];
  const child = V.breed(sampleA, sampleB, { rng: () => 0.75 });
  const ranges = V.getTraitRanges();
  for (const k of V.TRAIT_KEYS) {
    const val = child.traits[k];
    if (val < ranges[k].min || val > ranges[k].max) {
      errors.push(`[Varieties] 交配後の形質 "${k}" (${val}) が範囲 [${ranges[k].min}, ${ranges[k].max}] を逸脱しています`);
    }
  }
  const look = V.describeLook(child);
  if (!look || !look.fruitColor || typeof look.fruitCount !== 'number' || typeof look.stemHeight !== 'number') {
    errors.push('[Varieties] describeLook() の戻り値が不正です');
  }
} catch (err) {
  errors.push(`[Varieties Node Test] ${err.message}`);
}

if (errors.length > 0) {
  console.error('❌ 整合性チェックで問題が見つかりました:');
  errors.forEach(e => console.error('  - ' + e));
  process.exit(1);
}

console.log(`✅ 整合性チェック合格！ (CACHE_NAME=${cacheMatch[1]}, scripts=${scriptFiles.length}本, swAssets=${swAssets.size}件)`);
