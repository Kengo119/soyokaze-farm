# そよかぜ島（soyokaze-farm）開発ガイドライン

このリポジトリは、PC（ローカル）と iPhone（Remote Agents）の両方から開発するスマホ向け牧場物語ライクゲーム「そよかぜ島」のプロジェクトです。

## 1. プロジェクト概要・技術方針
- **技術スタック**: 外部ライブラリ・ビルドツールなしの純粋な HTML / CSS / JavaScript（Canvas 2D + Web Audio API + PWA）。
- **外部依存の禁止**: 外部ライブラリ、CDN スクリプト、不要な外部通信を勝手に追加しない。
- **対象端末**: スマートフォン縦画面（特に iPhone Safari / PWA ホーム画面起動）を最優先とし、PC ブラウザでも操作できること。

## 2. ファイル構成
- `index.html`: 画面レイアウト（HUD・Canvas・バーチャルジョイスティック・アクションボタン・ホットバー・各種モーダル）
- `style.css`: 木目調 UI・`100dvh` / `safe-area-inset` 対応のモバイルスタイル
- `js/data.js`: 季節・天気・品質・作物・アイテム・レシピ・実績・すてき・開拓プロジェクト・住人・動物の定義（`window.GameData`）
- `js/sprites.js`: プロシージャルドット絵・ポートレート生成（`window.Sprites`）
- `js/sound.js`: Web Audio API による効果音・シーン/季節別 BGM・環境音アンビエント合成（`window.SoundFX`）
- `js/state.js`: マップ生成、セーブ初期値・後方互換マイグレーション（`sanitizeState`）、3スロット管理、共通ランタイム状態・DOM参照
- `js/modals.js`: ショップ・クラフト・図鑑/博物館・住人会話・鉱山・養殖池・タイトル・キャラメイク・設定などの各種モーダルUI
- `js/render.js`: 屋外マップ・自宅室内・天候・夜空/光源などの Canvas 描画一式
- `js/game.js`: アクション判定、日送り・睡眠処理、HUD/情報バー更新、入力制御、メインループ、起動処理
- `manifest.json` / `sw.js` / `icon.svg`: PWA 設定・Service Worker キャッシュ
- `scripts/check.js`: Node 標準ライブラリのみによる構文・グローバル重複・PWA キャッシュ整合性チェッカー（`node scripts/check.js`）

## 3. 開発時の必須ルール
1. **セキュリティ・プライバシー（Public リポジトリ）**
   - パスワード、API キー、トークン、個人情報（本名・メールアドレス等）をコードやドキュメントに絶対に含めない。
2. **セーブデータの後方互換性を必ず維持する**
   - `localStorage` の保存キーは `soyokaze_island_v2`（旧 `soyokaze_farm_v1`）。
   - `state` に新しいプロパティを追加する場合は、既存のセーブデータから読み込んでも壊れないよう `loadState()` で必ずデフォルト値を補完する。
3. **PWA キャッシュの整合性**
   - 新しいファイルを追加した場合や大幅な更新を行った場合は、`sw.js` の `ASSETS` 配列と `CACHE_NAME` を更新する。
4. **スマホ操作性・UI の維持**
   - タップ領域の大きさ、`100dvh`、`safe-area-inset`、`touch-action: none`、誤タップ防止を崩さない。
5. **作業の進め方**
   - 応答・コメント・UI 文言は日本語で行う。
   - 大きな機能追加や仕様変更を行う場合は、実装前に簡潔な方針を提示する。
   - Remote Agents 等から大きな改修を行う場合は、可能な限り別ブランチ・Pull Request で変更をまとめ、確認後に `main` へマージする。
