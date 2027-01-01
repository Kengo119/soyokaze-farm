// そよかぜ島: 屋外マップ・自宅室内・天候・光源Canvasレンダリング (js/render.js)
'use strict';

// --- Render ---
function isWaterLike(t) {
  return t === 'water' || t === 'bridge' || t === 'broken_bridge' || t === 'pier';
}

const SPR = (Sprites && Sprites.PIXEL_RATIO) || 1;

function isHd2dEnabled() {
  return !appSettings || appSettings.hd2d !== false;
}

function drawSpr(spr, wx, wy) {
  if (!spr) return;
  if (spr._ext) {
    ctx.drawImage(spr, wx, wy, spr._lw, spr._lh);
    return;
  }
  const hd = isHd2dEnabled();
  const src = (hd && Sprites.getClearSprite) ? Sprites.getClearSprite(spr) : spr;
  ctx.drawImage(src, wx, wy, spr.width / SPR, spr.height / SPR);
}

// Reusable 1/4-res offscreen buffer for 60fps iOS-safe GPU Tilt-Shift Depth-of-Field
let tiltBuf = null;
let tiltCtx = null;

function applyHd2dPostProcess(mins, indoors) {
  if (!isHd2dEnabled()) {
    // Classic lightweight vignette when HD-2D is turned OFF
    if (!indoors) {
      const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.38, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.78);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(18, 12, 8, 0.16)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    return;
  }

  // 1. Volumetric Diagonal God Rays (Sunbeams / Moonbeams / Window Light)
  const isStormOrRain = !indoors && (state.weather === 'rainy' || state.weather === 'storm');
  if (!isStormOrRain) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    let rayR = 255, rayG = 244, rayB = 198, rayAlpha = 0.068, fromRight = false;
    if (indoors) {
      if (mins >= 1140) { rayR = 150; rayG = 190; rayB = 255; rayAlpha = 0.045; }
      else if (mins >= 960) { rayR = 255; rayG = 182; rayB = 98; rayAlpha = 0.085; }
      else { rayR = 255; rayG = 242; rayB = 192; rayAlpha = 0.072; }
    } else if (mins >= 1140) {
      rayR = 145; rayG = 192; rayB = 255; rayAlpha = 0.052;
    } else if (mins >= 930) {
      rayR = 255; rayG = 176; rayB = 88; rayAlpha = state.weather === 'cloudy' ? 0.05 : 0.105;
      fromRight = true;
    } else if (mins < 560) {
      rayR = 255; rayG = 238; rayB = 186; rayAlpha = state.weather === 'cloudy' ? 0.04 : 0.088;
    } else {
      rayAlpha = state.weather === 'cloudy' ? 0.032 : 0.062;
    }

    const rayCount = indoors ? 2 : 4;
    for (let i = 0; i < rayCount; i++) {
      const shimmer = 0.72 + 0.28 * Math.sin(animTime * 0.85 + i * 1.9);
      const a = rayAlpha * shimmer;
      const baseX = fromRight
        ? viewW * (0.95 - i * 0.22) + Math.sin(animTime * 0.4 + i) * 12
        : viewW * (0.06 + i * 0.24) + Math.sin(animTime * 0.4 + i) * 12;
      const tiltDx = fromRight ? -viewW * 0.36 : viewW * 0.36;
      const wTop = viewW * (0.09 + (i % 2) * 0.04);
      const wBot = wTop * 2.15;
      const reachY = viewH * (indoors ? 0.68 : 0.82);

      const g = ctx.createLinearGradient(baseX, 0, baseX + tiltDx, reachY);
      g.addColorStop(0, `rgba(${rayR}, ${rayG}, ${rayB}, ${a})`);
      g.addColorStop(0.55, `rgba(${rayR}, ${rayG}, ${rayB}, ${a * 0.42})`);
      g.addColorStop(1, `rgba(${rayR}, ${rayG}, ${rayB}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(baseX - wTop * 0.5, -10);
      ctx.lineTo(baseX + wTop * 0.5, -10);
      ctx.lineTo(baseX + tiltDx + wBot * 0.5, reachY);
      ctx.lineTo(baseX + tiltDx - wBot * 0.5, reachY);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Floating HD-2D Bokeh Light Motes (airborne sunlit dust / night spirit motes)
    const moteCount = indoors ? 8 : 14;
    for (let i = 0; i < moteCount; i++) {
      const mx = ((i * 89 + animTime * (5 + (i % 4) * 2.2) + Math.sin(animTime * 0.9 + i) * 18) % (viewW + 24)) - 12;
      const my = ((viewH - ((i * 67 + animTime * (4 + (i % 3) * 1.8)) % (viewH + 24))) + viewH) % viewH;
      const mr = 2.6 + (i % 4) * 1.6;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 1.3 + i * 1.7));
      const ma = (mins >= 1140 ? 0.13 : 0.11) * pulse;
      const mg = ctx.createRadialGradient(mx, my, 0.4, mx, my, mr);
      if (mins >= 1140 && !indoors) {
        mg.addColorStop(0, `rgba(210, 240, 255, ${ma})`);
        mg.addColorStop(1, 'rgba(140, 190, 255, 0)');
      } else {
        mg.addColorStop(0, `rgba(255, 246, 205, ${ma})`);
        mg.addColorStop(1, `rgba(${rayR}, ${rayG}, ${rayB}, 0)`);
      }
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. GPU Downsampled Micro Tilt-Shift Diorama Blur (top 11% & bottom 11% edges only; center 78% stays 100% razor-sharp!)
  const bw = Math.max(48, Math.floor(viewW * 0.24));
  const bh = Math.max(48, Math.floor(viewH * 0.24));
  if (!tiltBuf) {
    tiltBuf = document.createElement('canvas');
    tiltCtx = tiltBuf.getContext('2d');
  }
  if (tiltBuf.width !== bw || tiltBuf.height !== bh) {
    tiltBuf.width = bw;
    tiltBuf.height = bh;
  }
  tiltCtx.imageSmoothingEnabled = true;
  tiltCtx.clearRect(0, 0, bw, bh);
  tiltCtx.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, bw, bh);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const bands = 4;
  const bandPx = Math.max(6, Math.floor(viewH * 0.11 / bands));
  for (let b = 0; b < bands; b++) {
    const tAlpha = (1 - b / bands) * 0.34;
    const syTop = b * bandPx;
    const srcYTop = (syTop / viewH) * bh;
    const srcH = (bandPx / viewH) * bh;
    ctx.globalAlpha = tAlpha;
    ctx.drawImage(tiltBuf, 0, srcYTop, bw, srcH, 0, syTop, viewW, bandPx + 1);

    const syBot = viewH - (b + 1) * bandPx;
    const srcYBot = (syBot / viewH) * bh;
    ctx.drawImage(tiltBuf, 0, srcYBot, bw, srcH, 0, syBot, viewW, bandPx + 1);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.imageSmoothingEnabled = false;

  // 4. Atmospheric Horizon Haze + Octopath Cinema Color-Graded Vignette
  if (!indoors) {
    const haze = ctx.createLinearGradient(0, 0, 0, viewH * 0.16);
    const hazeCol = mins >= 1140 ? '28, 44, 92' : mins >= 960 ? '255, 190, 128' : '238, 250, 255';
    haze.addColorStop(0, `rgba(${hazeCol}, 0.13)`);
    haze.addColorStop(1, `rgba(${hazeCol}, 0)`);
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, viewW, viewH * 0.16);
  }

  const vig = ctx.createRadialGradient(
    viewW / 2, viewH * 0.48, Math.min(viewW, viewH) * 0.34,
    viewW / 2, viewH * 0.5, Math.max(viewW, viewH) * 0.76
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.68, 'rgba(16, 14, 28, 0.06)');
  vig.addColorStop(1, indoors ? 'rgba(16, 10, 18, 0.30)' : 'rgba(14, 16, 36, 0.26)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}

// Compute directional shadow offset & alpha from time of day & weather
function getSunShadowParams(mins) {
  if (mins >= 1140) {
    return { skewX: -0.22, scaleY: 0.30, alpha: 0.12 };
  }
  const sunT = Math.max(0, Math.min(1, (mins - 360) / 780));
  const skewX = (sunT - 0.46) * 0.88;
  const scaleY = 0.27 + Math.abs(sunT - 0.46) * 0.26;
  const baseAlpha = state.weather === 'sunny' ? 0.21 : state.weather === 'cloudy' ? 0.12 : 0.07;
  return { skewX, scaleY, alpha: baseAlpha };
}

function drawGroundCastShadow(cx, baseY, rx, heightPx, sh) {
  const offX = sh.skewX * heightPx * 0.52;
  const ry = Math.max(2.2, rx * sh.scaleY + Math.abs(offX) * 0.12);
  ctx.fillStyle = `rgba(16, 20, 44, ${sh.alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx + offX, baseY, rx + Math.abs(offX) * 0.24, ry, sh.skewX * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

// --- わが家（室内）のあたたかいドット絵レンダリング ---
function renderHouse() {
  const hi = Sprites.houseInterior;
  const mins = state.timeMinutes || 360;
  const hd = isHd2dEnabled();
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

  // HD-2D: 窓から床へ落ちる斜めの陽だまり／月明かりパッチ
  if (hd && state.weather !== 'storm') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const patchCol = mins >= 1140 ? 'rgba(150, 195, 255, 0.11)'
      : mins >= 960 ? 'rgba(255, 182, 95, 0.18)'
      : 'rgba(255, 244, 190, 0.16)';
    ctx.fillStyle = patchCol;
    ctx.beginPath();
    ctx.moveTo(3 * TILE + 4, 2.1 * TILE);
    ctx.lineTo(4.8 * TILE, 2.1 * TILE);
    ctx.lineTo(5.5 * TILE, 4.3 * TILE);
    ctx.lineTo(3.4 * TILE, 4.3 * TILE);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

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

  // HD-2D: 家具・人物の足元アンビエントオクルージョン接地影
  if (hd) {
    ctx.fillStyle = 'rgba(22, 12, 10, 0.22)';
    const ao = (cx, cy, rx, ry) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    ao(2.5 * TILE, 2.85 * TILE, 8, 3);
    ao(5 * TILE, 4.75 * TILE, 15, 4);
    ao(10 * TILE, 6.85 * TILE, 15, 4.5);
    ao(state.player.x, state.player.y + 4, 6.5, 2.6);
    if (state.spouse && Sprites.villagers[state.spouse]) ao(7.5 * TILE, 3.15 * TILE, 6.5, 2.6);
  }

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
        const lh = spr._ext ? spr._lh : spr.height / SPR;
        const lw = spr._ext ? spr._lw : spr.width / SPR;
        drawSpr(spr, 7 * TILE - (lw - TILE) / 2, 3 * TILE - (lh - TILE));
      }
    });
  }

  drawables.push({
    sortY: state.player.y + 4,
    draw: () => {
      const spr = Sprites.player[state.player.dir][walkFrame];
      const lw = spr._ext ? spr._lw : spr.width / SPR;
      const lh = spr._ext ? spr._lh : spr.height / SPR;
      drawSpr(spr, Math.round(state.player.x - lw / 2), Math.round(state.player.y - (lh - 6)));
    }
  });

  drawables.sort((a, b) => a.sortY - b.sortY);
  drawables.forEach(d => d.draw());

  // 7. 暖炉＆卓上ランプのぽかぽか光（HD-2D時は加算スクリーン発光でリッチなブルームに！）
  ctx.save();
  if (hd) ctx.globalCompositeOperation = 'lighter';
  const glowAlpha = mins >= 1020 ? (hd ? 0.34 : 0.34) : (hd ? 0.20 : 0.16);
  const drawIndoorGlow = (gx, gy, r, a) => {
    const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
    grad.addColorStop(0, `rgba(255, 212, 125, ${a})`);
    grad.addColorStop(0.55, `rgba(255, 148, 58, ${a * 0.45})`);
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawIndoorGlow(6 * TILE, 2.7 * TILE, 46 + Math.sin(animTime * 6) * 2.5, glowAlpha);
  drawIndoorGlow(1.7 * TILE, 4.1 * TILE, 24 + Math.sin(animTime * 7.7 + 2) * 1.5, glowAlpha * 0.72);
  ctx.restore();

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
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgb(150, 158, 190)'; // #1a2340 を 45% 混ぜた藍の multiply
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }

  applyHd2dPostProcess(mins, true);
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

  // 台風時＋アクション手応え（ヒットストップ連動）の微小カメラシェイク
  const impactMag = (cameraShake && cameraShake.time > 0)
    ? cameraShake.power * (cameraShake.time / Math.max(0.01, cameraShake.maxTime))
    : 0;
  const impX = impactMag > 0 ? Math.sin(animTime * 95 + 0.5) * impactMag : 0;
  const impY = impactMag > 0 ? Math.cos(animTime * 83) * impactMag * 0.75 : 0;
  const shakeX = (state.weather === 'storm' ? Math.sin(animTime * 37) * 1.2 : 0) + impX;
  const shakeY = (state.weather === 'storm' ? Math.sin(animTime * 29 + 1.7) * 0.9 : 0) + impY;

  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-Math.floor(camX) + shakeX, -Math.floor(camY) + shakeY);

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
      } else if ((t === 'sand' || (t === 'tree' && getCurrentArea() === 'beach' && y >= 5 && y <= 10)) && Sprites.sandTiles) {
        drawSpr(Sprites.sandTiles[grassVariants[y][x] % Sprites.sandTiles.length], px, py);
        // 北側の草地から砂浜へなだらかにつながる縁
        if (y > 0 && staticMap[y - 1][x] === 'grass') {
          ctx.fillStyle = pal.dark || '#4f822b'; ctx.fillRect(px, py + 1.5, TILE, 1);
          ctx.fillStyle = pal.base || '#7bb544'; ctx.fillRect(px, py, TILE, 1.5);
          ctx.fillRect(px + 2, py + 1.5, 4, 1); ctx.fillRect(px + 10, py + 1.5, 4, 1);
        }
        // 南の波打ち際（ゆらぐ白い波ライン）
        if (y < MAP_H - 1 && staticMap[y + 1][x] === 'water') {
          const wave = Math.sin(animTime * 2.4 + x * 0.8) * 1.1;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.fillRect(px, py + TILE - 2 + wave, TILE, 1.4);
          ctx.fillStyle = 'rgba(186, 234, 255, 0.45)';
          ctx.fillRect(px, py + TILE - 3.2 + wave, TILE, 1.2);
        }
      } else if ((t === 'mountain' || (getCurrentArea() === 'mountain' && t !== 'path' && t !== 'water' && t !== 'plaza')) && Sprites.mountainTiles) {
        drawSpr(Sprites.mountainTiles[grassVariants[y][x] % Sprites.mountainTiles.length], px, py);
      } else if (t === 'water') {
        drawSpr(waterFrames[waterFrame], px, py);
        const nLand = y > 0 && !isWaterLike(staticMap[y - 1][x]);
        const sLand = y < MAP_H - 1 && !isWaterLike(staticMap[y + 1][x]);
        const wLand = x > 0 && !isWaterLike(staticMap[y][x - 1]);
        const eLand = x < MAP_W - 1 && !isWaterLike(staticMap[y][x + 1]);
        const foamShift = Math.floor(animTime * 2 + x + y) % 2;
        if (isHd2dEnabled()) {
          if (nLand) {
            ctx.fillStyle = 'rgba(10, 34, 64, 0.18)';
            ctx.fillRect(px, py + 3, TILE, 3.5);
          }
          if (wLand) {
            ctx.fillStyle = 'rgba(10, 34, 64, 0.14)';
            ctx.fillRect(px + 2.5, py, 3, TILE);
          }
          // HD-2D 水面スペキュラ（太陽光・月光のきらめき反射）
          if (state.weather !== 'storm' && state.weather !== 'rainy' && ((x * 11 + y * 5) % 3 === 0)) {
            const sp = Math.sin(animTime * 3.3 + x * 2.1 + y * 1.7);
            if (sp > 0.25) {
              const sa = (sp - 0.25) / 0.75;
              const sx = px + 4 + ((x * 5 + y * 3) % 8);
              const sy = py + 5 + ((x * 3 + y * 7) % 7);
              const isNightSp = (state.timeMinutes || 360) >= 1140;
              ctx.fillStyle = isNightSp ? `rgba(205, 240, 255, ${sa * 0.78})` : `rgba(255, 250, 215, ${sa * 0.88})`;
              ctx.fillRect(sx - 1.2, sy - 0.4, 2.4, 0.8);
              ctx.fillRect(sx - 0.4, sy - 1.2, 0.8, 2.4);
            }
          }
        }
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
      } else if (isFarmZone(x, y) && Sprites.farmGroundBySeason) {
        const fgSet = Sprites.farmGroundBySeason[state.seasonIndex] || Sprites.farmGroundBySeason[0];
        drawSpr(fgSet[grassVariants[y][x] % fgSet.length], px, py);
        // 周囲の緑の草地が牧場土へやわらかくかぶさるスタバレ風フチ取り
        const gEdge = pal.base || '#7bb544';
        const gDark = pal.dark || '#4f822b';
        if (!isFarmZone(x, y - 1)) {
          ctx.fillStyle = gDark; ctx.fillRect(px, py + 1.5, TILE, 1);
          ctx.fillStyle = gEdge; ctx.fillRect(px, py, TILE, 1.5);
          ctx.fillRect(px + 2, py + 1.5, 4, 1); ctx.fillRect(px + 10, py + 1.5, 4, 1);
        }
        if (!isFarmZone(x, y + 1)) {
          ctx.fillStyle = gDark; ctx.fillRect(px, py + TILE - 2.5, TILE, 1);
          ctx.fillStyle = gEdge; ctx.fillRect(px, py + TILE - 1.5, TILE, 1.5);
        }
        if (!isFarmZone(x - 1, y)) {
          ctx.fillStyle = gDark; ctx.fillRect(px + 1.5, py, 1, TILE);
          ctx.fillStyle = gEdge; ctx.fillRect(px, py, 1.5, TILE);
        }
        if (!isFarmZone(x + 1, y)) {
          ctx.fillStyle = gDark; ctx.fillRect(px + TILE - 2.5, py, 1, TILE);
          ctx.fillStyle = gEdge; ctx.fillRect(px + TILE - 1.5, py, 1.5, TILE);
        }
      } else {
        drawSpr(grassSet[grassVariants[y][x]], px, py);
      }

      const plot = isFarmArea() ? state.plots[`${x},${y}`] : null;
      if (plot && plot.tilled) {
        drawSpr(plot.watered ? Sprites.soilWet : Sprites.soilDry, px, py);
        // Seamless HD Stardew autotile connection between adjacent tilled plots
        const fillCol = plot.watered ? '#4a2612' : '#a86b35';
        const furCol = plot.watered ? '#34180a' : '#804b20';
        const ridgeCol = plot.watered ? '#66381e' : '#cc8f52';
        const rimCol = plot.watered ? '#2c1308' : '#6e3f1b';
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
        // 未接続の辺にだけ濃い土フチを描いてスタバレ風オートタイル畑に
        ctx.fillStyle = rimCol;
        if (!(pN && pN.tilled)) ctx.fillRect(px + 1, py + 1, TILE - 2, 1);
        if (!(pS && pS.tilled)) ctx.fillRect(px + 1, py + TILE - 2, TILE - 2, 1);
        if (!(pW && pW.tilled)) ctx.fillRect(px + 1, py + 1, 1, TILE - 2);
        if (!(pE && pE.tilled)) ctx.fillRect(px + TILE - 2, py + 1, 1, TILE - 2);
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

  const curArea = getCurrentArea();
  const inFarm = curArea === 'farm';

  // 1b2. Placed Farm Paths (wood_path / stone_path — drawn cleanly under crops/entities)
  if (inFarm && state.placedProps && Sprites.placedProps) {
    Object.entries(state.placedProps).forEach(([k, kind]) => {
      if (kind !== 'wood_path' && kind !== 'stone_path') return;
      const [pxt, pyt] = k.split(',').map(Number);
      if (pxt < startX || pxt > endX || pyt < startY || pyt > endY) return;
      const spr = Sprites.placedProps[kind];
      if (spr) drawSpr(spr, pxt * TILE, pyt * TILE);
    });
  }

  // 1c. Farm Clearing Debris (weed, twig, stone, stump)
  if (inFarm && state.debris && Sprites.debris) {
    Object.entries(state.debris).forEach(([k, kind]) => {
      const [dx, dy] = k.split(',').map(Number);
      if (dx < startX || dx > endX || dy < startY || dy > endY) return;
      const spr = Sprites.debris[kind];
      if (spr) drawSpr(spr, dx * TILE, dy * TILE);
    });
  }

  // 2. Wild Herbs & Placed Sprinklers
  if (inFarm) {
    state.herbs.forEach(h => {
      const spr = Sprites.herbs[h.id];
      if (spr) drawSpr(spr, h.tx * TILE, h.ty * TILE);
    });
    Object.entries(state.sprinklers || {}).forEach(([k, kind]) => {
      const [sx, sy] = k.split(',').map(Number);
      const spr = kind === 'iridium_sprinkler' ? Sprites.iridiumSprinkler : kind === 'quality_sprinkler' ? Sprites.qualitySprinkler : Sprites.sprinkler;
      if (spr) drawSpr(spr, sx * TILE, sy * TILE);
    });
  }

  // 2a. Placed Fences (with auto-connecting rails) & Flickering Torches
  if (inFarm && state.placedProps && Sprites.placedProps) {
    const torchFrame = Math.abs(Math.floor(animTime * 6)) % 2;
    Object.entries(state.placedProps).forEach(([k, kind]) => {
      if (kind === 'wood_path' || kind === 'stone_path') return;
      const [fx, fy] = k.split(',').map(Number);
      if (fx < startX || fx > endX || fy < startY || fy > endY) return;
      const wx = fx * TILE, wy = fy * TILE;
      if (kind === 'wood_fence' || kind === 'stone_fence') {
        const rightSame = state.placedProps[`${fx + 1},${fy}`] === kind;
        const downSame = state.placedProps[`${fx},${fy + 1}`] === kind;
        if (rightSame) {
          ctx.fillStyle = kind === 'wood_fence' ? '#7d4a26' : '#6c7585';
          ctx.fillRect(wx + 8, wy + 5, TILE, 2.5);
          ctx.fillRect(wx + 8, wy + 10, TILE, 2.5);
        }
        if (downSame) {
          ctx.fillStyle = kind === 'wood_fence' ? '#7d4a26' : '#6c7585';
          ctx.fillRect(wx + 6.5, wy + 8, 3, TILE);
        }
        drawSpr(Sprites.placedProps[kind], wx, wy);
      } else if (kind === 'torch') {
        drawSpr(Sprites.placedProps.torch[torchFrame], wx, wy);
      }
    });
  }

  // 2b. Placed Scarecrows
  if (inFarm && state.scarecrows && Sprites.scarecrow) {
    Object.keys(state.scarecrows).forEach(k => {
      const [sx, sy] = k.split(',').map(Number);
      drawSpr(Sprites.scarecrow, sx * TILE, sy * TILE - 6);
    });
  }

  // 2b-2. Data-driven Farm Decors (GameData.DECORS — 装飾描画のみ・当たり判定/収穫には非干渉)
  if (inFarm && Array.isArray(D.DECORS) && Sprites.getDecorSprite) {
    D.DECORS.forEach(dec => {
      if (!dec || typeof dec.x !== 'number' || typeof dec.y !== 'number') return;
      if (dec.x < startX - 1 || dec.x > endX + 1 || dec.y < startY - 1 || dec.y > endY + 1) return;
      const spr = Sprites.getDecorSprite(dec);
      if (spr) drawSpr(spr, dec.x * TILE, dec.y * TILE - 4);
    });
  }

  // 2c. Area Exit Markers（キミと育つ島風：隣接エリアへの道案内矢印）
  getAreaExits(curArea).forEach(ex => {
    const cx = ((ex.x1 + ex.x2) / 2 + 0.5) * TILE;
    const cy = ((ex.y1 + ex.y2) / 2 + 0.5) * TILE;
    const bounce = Math.sin(animTime * 4.2) * 2;
    const ox = ex.dir === 'right' ? -4 + bounce : ex.dir === 'left' ? 4 - bounce : 0;
    const oy = ex.dir === 'down' ? -4 + bounce : ex.dir === 'up' ? 4 - bounce : 0;
    ctx.save();
    ctx.fillStyle = 'rgba(56, 30, 12, 0.72)';
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    const ax = cx + ox, ay = cy + oy;
    if (ex.dir === 'right') { ctx.moveTo(ax + 3.5, ay); ctx.lineTo(ax - 2, ay - 3); ctx.lineTo(ax - 2, ay + 3); }
    else if (ex.dir === 'left') { ctx.moveTo(ax - 3.5, ay); ctx.lineTo(ax + 2, ay - 3); ctx.lineTo(ax + 2, ay + 3); }
    else if (ex.dir === 'down') { ctx.moveTo(ax, ay + 3.5); ctx.lineTo(ax - 3, ay - 2); ctx.lineTo(ax + 3, ay - 2); }
    else { ctx.moveTo(ax, ay - 3.5); ctx.lineTo(ax - 3, ay + 2); ctx.lineTo(ax + 3, ay + 2); }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // 3. Stardew-style Tile Target Highlight (high-contrast corner brackets)
  const hlTiles = getToolTargetTiles();
  const pulse = 0.72 + Math.sin(animTime * 6) * 0.24;
  hlTiles.forEach(t => {
    const bx = t.tx * TILE;
    const by = t.ty * TILE;
    const chg = toolCharge && toolCharge.active && toolCharge.level > 0;
    ctx.fillStyle = chg ? `rgba(253, 224, 71, ${0.30 * pulse})` : `rgba(255, 245, 180, ${0.15 * pulse})`;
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

  // 4. Crops (viewport culled, farm area only, HD-2D variety sprites!)
  if (inFarm) {
    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const plot = state.plots[`${x},${y}`];
        if (!plot || !plot.crop) continue;
        const def = D.CROPS[plot.crop.id];
        if (!def) continue;
        const cropDays = getPlotCropDays(plot);
        const ratio = plot.crop.age / Math.max(1, cropDays);
        const stage = ratio >= 1 ? 3 : ratio >= 0.55 ? 2 : ratio > 0 ? 1 : 0;
        const bob = stage === 3 ? (Math.sin(animTime * 4.5 + x + y) > 0 ? -1 : 0) : 0; // 熟した作物は1pxぴょこぴょこ
        const variety = getPlotVariety(plot);
        const cropSpr = (Sprites.getCropSprite && variety)
          ? Sprites.getCropSprite(plot.crop.id, stage, variety)
          : Sprites.crops[plot.crop.id][stage];
        if (cropSpr) ctx.drawImage(cropSpr, x * TILE + 1.5, y * TILE + 1.5 + bob, 13, 13);
        if (stage === 3 && Math.floor(animTime * 3 + x * 2 + y) % 3 === 0) {
          ctx.fillStyle = (variety && variety.generation > 0) ? '#f9a8d4' : (plot.fertilized ? '#fde047' : '#fff9c4');
          ctx.fillRect(x * TILE + 11, y * TILE + 2, 1.5, 1.5);
        }
      }
    }
  }

  // 5. Y-Sorted Structures, Trees, Board, Shrine, Lamps, Artisan Machines, Villagers, Animals, Player
  const mins = state.timeMinutes || 360;
  const lampsLit = mins >= 1050;
  const shrineFrame = Math.abs(Math.floor(animTime * 2.2)) % 2;

  // HD-2D: 太陽・月の角度に連動する立体シルエット落ち影パス（地面レイヤー上に描画するため手前のキャラに被らない）
  if (isHd2dEnabled()) {
    const sh = getSunShadowParams(mins);
    // 建物・施設の落ち影（現在エリアのものだけ）
    if (inFarm) {
      drawGroundCastShadow(3.5 * TILE, 3.85 * TILE, 21, 34, sh);
      drawGroundCastShadow(1.5 * TILE, 3.85 * TILE, 5.5, 14, sh);
      drawGroundCastShadow(14.5 * TILE, 7.85 * TILE, 7.5, 16, sh);
      drawGroundCastShadow(1.5 * TILE, 8.85 * TILE, 11, 22, sh);
      if (state.projects.barn) drawGroundCastShadow(13.5 * TILE, 2.85 * TILE, 20, 30, sh);
    } else if (curArea === 'town1') {
      drawGroundCastShadow(8 * TILE, 4.85 * TILE, 14, 22, sh);
      drawGroundCastShadow(6.5 * TILE, 4.75 * TILE, 7, 15, sh);
    } else if (curArea === 'forest') {
      drawGroundCastShadow(5.5 * TILE, 4.85 * TILE, 11, 22, sh);
    } else if (curArea === 'mountain') {
      drawGroundCastShadow(11.9 * TILE, 4.8 * TILE, 15, 24, sh);
    }
    VILLAGER_COTTAGES.forEach(c => drawGroundCastShadow((c.tx + c.w / 2) * TILE, (c.ty + c.h - 0.15) * TILE, 19, 30, sh));
    LAMP_SPOTS.forEach(([lx, ly]) => drawGroundCastShadow(lx * TILE + 8, (ly + 0.85) * TILE, 4.5, 18, sh));
    // 可視範囲の木の落ち影
    for (let y = Math.max(0, startY - 1); y <= Math.min(MAP_H - 1, endY + 1); y++) {
      for (let x = Math.max(0, startX - 1); x <= Math.min(MAP_W - 1, endX + 1); x++) {
        if (staticMap[y][x] === 'tree') {
          drawGroundCastShadow(x * TILE + 8, (y + 0.88) * TILE, 9.5, 26, sh);
        }
      }
    }
    // 住人・動物・ペット・主人公の落ち影
    getVillagersInCurrentArea().forEach(v => {
      const vs = getVillagerState(v);
      if (vs.atHome) return;
      drawGroundCastShadow(vs.x, vs.y + 6.4, 6.2, 18, sh);
    });
    if (inFarm) {
      state.animals.forEach(a => drawGroundCastShadow(a.x, a.y + 4.5, a.type === 'cow' ? 8.5 : 5.2, a.type === 'cow' ? 14 : 9, sh));
      if (state.dog) drawGroundCastShadow(state.dog.x, state.dog.y + 4.5, 5.5, 10, sh);
    }
    drawGroundCastShadow(state.player.x, state.player.y + 4.5, 6.4, 18, sh);
  }

  const drawables = [];
  if (inFarm) {
    drawables.push({
      sortY: 4 * TILE,
      draw: () => {
        const spr = Sprites.house;
        if (spr && spr._ext) drawSpr(spr, 3.5 * TILE - spr._lw / 2, 4 * TILE - spr._lh);
        else drawSpr(spr, 2 * TILE, 1 * TILE - 4);
      }
    });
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
    drawables.push({ sortY: 8 * TILE, draw: () => drawSpr(Sprites.well, 14 * TILE, 7 * TILE - 4) });
    // Mystical Forest Spirit Shrine (x=1, y=7..8)
    drawables.push({
      sortY: 9 * TILE,
      draw: () => {
        const spr = Sprites.shrine[shrineFrame];
        if (spr && spr._ext) drawSpr(spr, 1.5 * TILE - spr._lw / 2, 9 * TILE - spr._lh);
        else drawSpr(spr, 0.5 * TILE, 7 * TILE);
      }
    });
    // Display owned Artisan Machines beside Shipping Bin (x=5, y=2)
    const ownedMachineTypes = ['mayo', 'cheese', 'jar'].filter(m => (state.machines && state.machines[m] > 0));
    ownedMachineTypes.forEach((mType, idx) => {
      const mx = 5 * TILE + idx * 10 - 4;
      const my = 2 * TILE - 2;
      const jobsForType = (state.machineJobs || []).filter(j => j.machine === mType);
      const isWorking = jobsForType.length > 0;
      const readyJob = jobsForType.find(j => mins >= j.readyAtMin);
      const isReady = !!readyJob;
      const mFrame = isWorking ? (Math.abs(Math.floor(animTime * 6)) % 2) : 0;
      drawables.push({
        sortY: 3 * TILE - 2,
        draw: () => {
          const spr = Sprites.machines[mType][mFrame];
          if (isWorking && !isReady) {
            // スタバレ風：稼働中のポコポコ伸縮アニメーション
            const w = Math.sin(animTime * 10.5 + idx * 1.4);
            const sx = 1 + w * 0.08;
            const sy = 1 - w * 0.09;
            ctx.save();
            ctx.translate(mx + 8, my + 16);
            ctx.scale(sx, sy);
            drawSpr(spr, -8, -16);
            ctx.restore();
          } else {
            drawSpr(spr, mx, my);
          }
          if (isReady) {
            // スタバレ風：頭上に完成品アイコン入り吹き出しバブル
            const b = Math.round(Math.sin(animTime * 5.5 + idx) * 1.4);
            const bx = mx + 2;
            const by = my - 13 + b;
            ctx.fillStyle = '#3b2110';
            ctx.fillRect(bx, by, 12, 11);
            ctx.fillRect(bx + 4, by + 11, 4, 2);
            ctx.fillStyle = '#fffdf5';
            ctx.fillRect(bx + 1, by + 1, 10, 9);
            ctx.fillRect(bx + 5, by + 10, 2, 2);
            const outDef = readyJob && readyJob.outputId ? D.getItemDef(readyJob.outputId) : null;
            const iconTxt = (outDef && outDef.emoji) || (mType === 'mayo' ? '🫙' : mType === 'cheese' ? '🧀' : '🍓');
            ctx.font = '7px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(iconTxt, bx + 6, by + 6);
          }
        }
      });
    });
    if (state.projects.barn) {
      drawables.push({
        sortY: 3 * TILE,
        draw: () => {
          const spr = Sprites.barn;
          if (spr && spr._ext) drawSpr(spr, 13.5 * TILE - spr._lw / 2, 3 * TILE - spr._lh);
          else drawSpr(spr, 12 * TILE, 0.75 * TILE - 4);
        }
      });
    }
  } else if (curArea === 'town1') {
    // 街1のショップ・掲示板
    drawables.push({
      sortY: 5 * TILE,
      draw: () => {
        const spr = Sprites.shopStall;
        if (spr && spr._ext) drawSpr(spr, 8 * TILE - spr._lw / 2, 5 * TILE - spr._lh);
        else drawSpr(spr, 7 * TILE, 3.5 * TILE - 2);
      }
    });
    drawables.push({
      sortY: 5 * TILE,
      draw: () => {
        drawSpr(Sprites.board, 6 * TILE, 4 * TILE - 6);
        if (state.dailyQuest && !state.dailyQuest.completed) {
          const bounce = Math.round(Math.sin(animTime * 6) * 1.5);
          ctx.fillStyle = '#3b2110'; ctx.fillRect(6 * TILE + 5, 4 * TILE - 13 + bounce, 6, 7);
          ctx.fillStyle = '#ffe066'; ctx.fillRect(6 * TILE + 6, 4 * TILE - 12 + bounce, 4, 5);
          ctx.fillStyle = '#c92a1d'; ctx.fillRect(6 * TILE + 7, 4 * TILE - 11 + bounce, 2, 2); ctx.fillRect(6 * TILE + 7, 4 * TILE - 8 + bounce, 2, 1);
        }
      }
    });
  } else if (curArea === 'forest') {
    // 森林の精霊（女神）の祠（x=5, y=3..4）
    drawables.push({
      sortY: 5 * TILE,
      draw: () => {
        const spr = Sprites.shrine[shrineFrame];
        if (spr && spr._ext) drawSpr(spr, 5.5 * TILE - spr._lw / 2, 5 * TILE - spr._lh);
        else drawSpr(spr, 4.5 * TILE, 3 * TILE);
      }
    });
  } else if (curArea === 'mountain') {
    // 山の鉱山洞窟（x=11..12, y=3..4）＆ そよかぜ温泉（x=6..7, y=3..4）
    drawables.push({ sortY: 5 * TILE, draw: () => drawSpr(Sprites.mine, 11 * TILE - 2, 3 * TILE - 4) });
    if (state.projects.hotspring && Sprites.hotSpring) {
      drawables.push({
        sortY: 5 * TILE,
        draw: () => drawSpr(Sprites.hotSpring[shrineFrame], 6 * TILE, 3 * TILE - 2)
      });
    }
  }

  // Villager Cottages & Workshops (populated per active area)
  if (Sprites.cottages) {
    VILLAGER_COTTAGES.forEach(c => {
      const spr = Sprites.cottages[c.spriteKey];
      if (!spr) return;
      drawables.push({
        sortY: (c.ty + c.h) * TILE,
        draw: () => drawSpr(spr, (c.tx + c.w / 2) * TILE - spr._lw / 2, (c.ty + c.h) * TILE - spr._lh)
      });
    });
  }

  // Wooden Lampposts (populated per active area)
  LAMP_SPOTS.forEach(([lx, ly]) => {
    drawables.push({
      sortY: (ly + 1) * TILE,
      draw: () => drawSpr(lampsLit ? Sprites.lampLit : Sprites.lampDay, lx * TILE, ly * TILE - 10)
    });
  });

  const treeLogW = treeSpr._ext ? treeSpr._lw : treeSpr.width / SPR;
  const treeLogH = treeSpr._ext ? treeSpr._lh : treeSpr.height / SPR;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (staticMap[y][x] === 'tree') {
        const tap = inFarm && state.tappers && state.tappers[`${x},${y}`];
        const isBeachTree = curArea === 'beach' && y >= 5 && y <= 10 && Sprites.palmTree;
        const tSpr = isBeachTree ? Sprites.palmTree : treeSpr;
        const tW = isBeachTree ? 28 : treeLogW;
        const tH = isBeachTree ? 32 : treeLogH;
        drawables.push({
          sortY: (y + 1) * TILE,
          draw: () => {
            if (isBeachTree) ctx.drawImage(tSpr, x * TILE - Math.floor((tW - TILE) / 2), y * TILE - (tH - TILE), tW, tH);
            else drawSpr(tSpr, x * TILE - Math.floor((tW - TILE) / 2), y * TILE - (tH - TILE));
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

  // Villagers in the current area (live scheduled position + 3x3 walk cycle + idle breathing)
  const walkSeq = [0, 1, 0, 2];
  getVillagersInCurrentArea().forEach(v => {
    const vs = getVillagerState(v);
    if (vs.atHome) return;
    drawables.push({
      sortY: vs.y + 4,
      draw: () => {
        const walkSet = Sprites.villagerWalk && Sprites.villagerWalk[v.id];
        let spr;
        let bob = 0;
        if (walkSet && walkSet[vs.dir]) {
          const frame = vs.moving ? walkSeq[Math.floor(vs.walkTime * 6.5) % 4] : 0;
          spr = walkSet[vs.dir][frame];
        } else {
          spr = Sprites.villagers[v.id];
          bob = Math.sin(animTime * 2.2 + v.tx) > 0.65 ? -0.5 : 0;
        }
        const logH = spr._ext ? spr._lh : spr.height / SPR;
        const logW = spr._ext ? spr._lw : spr.width / SPR;
        drawSpr(spr, Math.round(vs.x - logW / 2), Math.round(vs.y + 8 - logH + bob));
      }
    });
  });

  // Helper to draw sprite optionally flipped horizontally around center
  const drawSprFlipped = (spr, wx, wy, lw, flipX) => {
    if (!flipX) { drawSpr(spr, wx, wy); return; }
    ctx.save();
    ctx.translate(wx + lw / 2, 0);
    ctx.scale(-1, 1);
    drawSpr(spr, -lw / 2, wy);
    ctx.restore();
  };

  // Animals & Active Partner Pet (farm area only)
  const aFrame = Math.abs(Math.floor(animTime * 2.5)) % 2;
  if (inFarm) {
    state.animals.forEach(a => {
      drawables.push({
        sortY: a.y + 4,
        draw: () => {
          const spr = Sprites.animals[a.type][aFrame];
          const lw = spr._ext ? spr._lw : spr.width / SPR;
          const lh = spr._ext ? spr._lh : spr.height / SPR;
          drawSprFlipped(spr, Math.round(a.x - lw / 2), Math.round(a.y - lh / 2), lw, a._facing === 'right');
          if (a.hasProduct) {
            ctx.fillStyle = '#3b2212';
            ctx.fillRect(Math.round(a.x - 2), Math.round(a.y - 12 + Math.sin(animTime * 6)), 5, 5);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(Math.round(a.x - 1), Math.round(a.y - 11 + Math.sin(animTime * 6)), 3, 3);
          }
        }
      });
    });

    if (state.dog) {
      drawables.push({
        sortY: state.dog.y + 4,
        draw: () => {
          const petFrames = Sprites.animals[state.activePet || 'dog'] || Sprites.animals.dog;
          const spr = petFrames[aFrame];
          const lw = spr._ext ? spr._lw : spr.width / SPR;
          const lh = spr._ext ? spr._lh : spr.height / SPR;
          drawSprFlipped(spr, Math.round(state.dog.x - lw / 2), Math.round(state.dog.y - lh / 2), lw, state.dog._facing === 'right');
        }
      });
    }
  }

  // Player + Tool Swing Animation + Dynamic Reflections!
  drawables.push({
    sortY: state.player.y + 4,
    draw: () => {
      const spr = Sprites.player[state.player.dir][walkFrame];
      const lw = spr._ext ? spr._lw : spr.width / SPR;
      const lh = spr._ext ? spr._lh : spr.height / SPR;
      const swingOffset = actionSwing > 0 ? -1.5 : 0;
      const ptx = Math.floor(state.player.x / TILE);
      const pty = Math.floor(state.player.y / TILE);
      if (staticMap[pty + 1] && staticMap[pty + 1][ptx] === 'water') {
        ctx.save();
        ctx.globalAlpha = 0.26;
        const waveX = Math.sin(animTime * 4) * 0.6;
        ctx.translate(Math.round(state.player.x - lw / 2 + waveX), Math.round(state.player.y + 8 + lh));
        ctx.scale(1, -0.72);
        const rSrc = (isHd2dEnabled() && Sprites.getClearSprite) ? Sprites.getClearSprite(spr) : spr;
        ctx.drawImage(rSrc, 0, 0, lw, lh);
        ctx.restore();
      }
      drawSpr(spr, Math.round(state.player.x - lw / 2), Math.round(state.player.y - (lh - 6) + swingOffset));
      // スタバレ風：種・肥料を装備中は頭上にふわっと掲げて表示
      if (!actionSwing && !(toolCharge && toolCharge.active && toolCharge.time > 0.12)) {
        const holdBob = Math.round(Math.sin(animTime * 4.2) * 0.8);
        if (state.tool === 'seed' && state.selectedSeed && (state.seeds[state.selectedSeed] || 0) > 0) {
          const activeVar = (typeof getActiveVarietyForCrop === 'function') ? getActiveVarietyForCrop(state.selectedSeed) : null;
          const holdSpr = (Sprites.getCropSprite && activeVar)
            ? Sprites.getCropSprite(state.selectedSeed, 3, activeVar)
            : (Sprites.crops && Sprites.crops[state.selectedSeed] ? Sprites.crops[state.selectedSeed][3] : null);
          if (holdSpr) {
            const hx = Math.round(state.player.x - 5.5);
            const hy = Math.round(state.player.y - lh - 2 + holdBob);
            ctx.drawImage(holdSpr, hx, hy, 11, 11);
          }
        } else if (state.tool === 'fertilizer' && (state.fertilizer || 0) > 0) {
          const hx = Math.round(state.player.x - 3.5);
          const hy = Math.round(state.player.y - lh + 1 + holdBob);
          ctx.fillStyle = '#3b2110';
          ctx.fillRect(hx - 1, hy - 1, 9, 8);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(hx, hy, 7, 6);
          ctx.fillStyle = '#a16207';
          ctx.fillRect(hx + 2, hy + 2, 3, 2);
        }
      }
      if (toolCharge && toolCharge.active && toolCharge.time > 0.12) {
        const pct = Math.min(1, toolCharge.time / 0.85);
        const bx = Math.round(state.player.x - 9);
        const by = Math.round(state.player.y - lh + 1);
        ctx.fillStyle = '#3b1e0a';
        ctx.fillRect(bx, by, 18, 3.5);
        ctx.fillStyle = toolCharge.level >= 2 ? '#fb923c' : toolCharge.level >= 1 ? '#fde047' : '#a3e635';
        ctx.fillRect(bx + 1, by + 0.8, Math.round(16 * pct), 1.9);
      }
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

  // スタバレ風：ポンッと跳ねて吸い込まれるドロップアイテム描画
  if (typeof droppedItems !== 'undefined' && droppedItems.length > 0) {
    droppedItems.forEach(d => {
      drawables.push({
        sortY: d.y + 5,
        draw: () => {
          const shScale = Math.max(0.45, 1 - d.z / 28);
          ctx.fillStyle = 'rgba(20, 14, 8, 0.34)';
          ctx.beginPath();
          ctx.ellipse(Math.round(d.x), Math.round(d.y + 3), 3.6 * shScale, 1.5 * shScale, 0, 0, Math.PI * 2);
          ctx.fill();
          const drawY = Math.round(d.y - d.z);
          const cropSpr = (d.variety && Sprites.getCropSprite)
            ? Sprites.getCropSprite(d.itemId, 3, d.variety)
            : (Sprites.crops && Sprites.crops[d.itemId] ? Sprites.crops[d.itemId][3] : null);
          if (cropSpr) {
            ctx.drawImage(cropSpr, Math.round(d.x - 5.5), drawY - 7, 11, 11);
          } else {
            ctx.fillStyle = '#3b2110';
            ctx.fillRect(Math.round(d.x - 4), drawY - 5, 8, 8);
            ctx.fillStyle = d.color || '#fde047';
            ctx.fillRect(Math.round(d.x - 3), drawY - 4, 6, 6);
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.fillRect(Math.round(d.x - 2), drawY - 3, 2, 2);
          }
        }
      });
    });
  }

  drawables.sort((a, b) => a.sortY - b.sortY);
  drawables.forEach(d => d.draw());

  // HD-2D: 昼〜夕方の精霊の祠エメラルド微発光＆温泉湯気ブルーム
  if (isHd2dEnabled() && mins < 1140) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const pulseA = 0.16 + 0.06 * Math.sin(animTime * 2.6);
    const sg = ctx.createRadialGradient(1.5 * TILE, 8 * TILE, 1, 1.5 * TILE, 8 * TILE, 20);
    sg.addColorStop(0, `rgba(155, 255, 175, ${pulseA})`);
    sg.addColorStop(1, 'rgba(120, 240, 150, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(1.5 * TILE, 8 * TILE, 20, 0, Math.PI * 2);
    ctx.fill();
    if (state.projects.hotspring) {
      const hg = ctx.createRadialGradient(18 * TILE, 2.8 * TILE, 2, 18 * TILE, 2.8 * TILE, 22);
      hg.addColorStop(0, 'rgba(215, 245, 255, 0.18)');
      hg.addColorStop(1, 'rgba(215, 245, 255, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(18 * TILE, 2.8 * TILE, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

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
    // 雨: 水色の multiply オーバーレイ（暗くなりすぎず青みだけ乗せる）
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = state.weather === 'storm' ? '#8fa6c8' : '#bcd8f2';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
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
      for (let i = 0; i < 9; i++) {
        const lx = (viewW - ((animTime * 190 + i * 97) % (viewW + 40))) + 20;
        const ly = ((i * 131 + Math.sin(animTime * 4 + i) * 30) % viewH + viewH) % viewH;
        ctx.fillRect(lx, ly, 5, 3);
      }
    }
    // 画面端に付く水滴（ゆっくり伸びて消える）
    for (let i = 0; i < 12; i++) {
      const ph = (animTime * 0.55 + i * 0.37) % 1;
      const left = i % 2 === 0;
      const dx = left ? 4 + (i * 7) % 14 : viewW - 5 - (i * 11) % 14;
      const dy = ((i * 97) % Math.max(100, viewH - 40)) + 12;
      const al = Math.sin(ph * Math.PI);
      ctx.fillStyle = `rgba(214, 238, 255, ${0.55 * al})`;
      ctx.beginPath();
      ctx.ellipse(dx, dy + ph * 10, 2, 3 + ph * 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.7 * al})`;
      ctx.fillRect(dx - 0.5, dy + ph * 10 - 1, 1, 1);
    }
  } else if (state.weather === 'cloudy') {
    ctx.fillStyle = 'rgba(130, 148, 168, 0.12)';
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Smooth Stardew-style Time-of-Day Lighting (G3: Indigo Night + Twinkling Stars + Flickering Additive Glow)
  // 時間帯ライティングは multiply で統一（夜は黒ではなく藍 #1a2340 へ沈む）
  const mulFill = (r, g, b, k) => {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${Math.round(255 - (255 - r) * k)}, ${Math.round(255 - (255 - g) * k)}, ${Math.round(255 - (255 - b) * k)})`;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  };
  if (mins < 480) {
    const t = 1 - Math.max(0, (mins - 360) / 120);
    mulFill(255, 214, 150, 0.35 * t);
  } else if (mins >= 960 && mins < 1140) {
    const p = (mins - 960) / 180;
    mulFill(255 - 20 * p, 170 - 40 * p, 110 + 30 * p, 0.25 + p * 0.45);
  } else if (mins >= 1140) {
    const nightDepth = Math.min(1, (mins - 1140) / 120);
    mulFill(0x1a, 0x23, 0x40, 0.55 + nightDepth * 0.40);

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

    // Lit farmhouse windows (only needed for procedural fallback)
    if (!Sprites.house || !Sprites.house._ext) {
      ctx.fillStyle = 'rgba(255, 232, 130, 0.90)';
      ctx.fillRect(2 * TILE + 11, 1 * TILE + 26, 6, 6);
      ctx.fillRect(2 * TILE + 31, 1 * TILE + 26, 6, 6);
    }

    ctx.globalCompositeOperation = 'lighter';
    const drawGlow = (gx, gy, radius, alpha, inner = 'rgba(255, 226, 128, ') => {
      // 光源ごとに位相をずらした Math.sin のゆらぎ
      const flicker = 1 + Math.sin(animTime * 5.2 + gx * 0.31 + gy * 0.17) * 0.06 + Math.sin(animTime * 11.3 + gx) * 0.02;
      const r = radius * flicker * (isHd2dEnabled() ? 1.18 : 1);
      const a = alpha * (isHd2dEnabled() ? 1.15 : 1);
      const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
      grad.addColorStop(0, `${inner}${Math.min(1, a)})`);
      grad.addColorStop(0.48, `rgba(255, 176, 68, ${Math.min(1, a * 0.44)})`);
      grad.addColorStop(1, 'rgba(255, 150, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    };

    // Warm radial halos for current area structures, lampposts & player
    if (inFarm) {
      drawGlow(2 * TILE + 14, 1 * TILE + 29, 18, 0.48);
      drawGlow(2 * TILE + 34, 1 * TILE + 29, 18, 0.48);
      Object.entries(state.placedProps || {}).forEach(([k, kind]) => {
        if (kind !== 'torch') return;
        const [tx, ty] = k.split(',').map(Number);
        drawGlow(tx * TILE + 8, ty * TILE + 4, 22, 0.52, 'rgba(255, 200, 96, ');
      });
      drawGlow(1.5 * TILE, 8 * TILE, 22, 0.44, 'rgba(155, 255, 165, ');
    } else if (curArea === 'forest') {
      drawGlow(5.5 * TILE, 4.5 * TILE, 26, 0.50, 'rgba(155, 255, 175, ');
    } else if (curArea === 'mountain') {
      drawGlow(11 * TILE + 16, 3 * TILE + 12, 18, 0.48);
    }
    VILLAGER_COTTAGES.forEach(c => {
      drawGlow(c.lightX, c.lightY, c.forge ? 24 : 20, c.forge ? 0.54 : 0.46, c.forge ? 'rgba(255, 168, 86, ' : 'rgba(255, 226, 128, ');
    });
    LAMP_SPOTS.forEach(([lx, ly]) => drawGlow(lx * TILE + 8, ly * TILE - 3, 24, 0.54));
    drawGlow(state.player.x, state.player.y - 4, 24, 0.28);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  // HD-2D × Clear Glasses ポストプロセス（ゴッドレイ・光のボケ粒子・マイクロチルトシフト・ジオラマビネット）
  applyHd2dPostProcess(mins, false);

  // 現在エリア名バッジ（下部中央・ジョイスティックとアクションボタンの間の空きスペース）
  const areaMeta = AREA_META[curArea];
  if (areaMeta) {
    ctx.save();
    ctx.font = '700 11px "Hiragino Sans", "Yu Gothic", sans-serif';
    const text = areaMeta.name;
    const tw = ctx.measureText(text).width;
    const bw = tw + 18, bh = 22;
    const bx = Math.round((viewW - bw) / 2);
    const by = Math.round(viewH - bh - 12);
    ctx.fillStyle = 'rgba(62, 34, 16, 0.84)';
    ctx.strokeStyle = '#e7c27d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff8e1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.restore();
  }

  // スタバレ風：縦型釣りゲージミニゲームUI（phase === 'reel'）
  if (fishing && fishing.phase === 'reel') {
    ctx.save();
    const boxW = 54;
    const boxH = Math.min(240, Math.max(176, Math.round(viewH * 0.42)));
    const boxX = Math.min(viewW - boxW - 14, Math.round(viewW / 2 + 44));
    const boxY = Math.round((viewH - boxH) / 2 - 14);
    const pad = 6;
    const trackX = boxX + pad;
    const trackY = boxY + pad;
    const trackW = 24;
    const trackH = boxH - pad * 2;
    const progX = trackX + trackW + 6;
    const progW = 11;

    // 外枠（木目調フレーム＋影）
    ctx.fillStyle = 'rgba(20, 12, 6, 0.48)';
    ctx.beginPath();
    ctx.roundRect(boxX + 3, boxY + 4, boxW, boxH, 9);
    ctx.fill();
    ctx.fillStyle = '#c68b52';
    ctx.strokeStyle = '#4a2610';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    // 水柱背景（上ほど明るいグラデーション＋泡）
    const wg = ctx.createLinearGradient(0, trackY, 0, trackY + trackH);
    wg.addColorStop(0, '#5bb5e8');
    wg.addColorStop(0.55, '#2b7bb0');
    wg.addColorStop(1, '#18446b');
    ctx.fillStyle = wg;
    ctx.fillRect(trackX, trackY, trackW, trackH);
    ctx.strokeStyle = '#2d1a0b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(trackX, trackY, trackW, trackH);
    ctx.fillStyle = 'rgba(220, 246, 255, 0.32)';
    for (let i = 0; i < 6; i++) {
      const by = trackY + trackH - (((animTime * 28 + i * 39) % (trackH - 6)) + 3);
      const bx = trackX + 4 + ((i * 7) % (trackW - 8));
      ctx.fillRect(Math.round(bx), Math.round(by), 2, 2);
    }

    // 緑キャッチバー（0=下, 1=上）
    const barPxH = Math.round(fishing.barH * trackH);
    const barTopY = Math.round(trackY + (1 - (fishing.barPos + fishing.barH)) * trackH);
    ctx.fillStyle = fishing.onFish ? 'rgba(74, 222, 128, 0.88)' : 'rgba(250, 204, 21, 0.58)';
    ctx.fillRect(trackX + 1.5, barTopY, trackW - 3, barPxH);
    ctx.strokeStyle = fishing.onFish ? '#dcfce7' : '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(trackX + 2, barTopY + 0.5, trackW - 4, barPxH - 1);

    // 宝箱アイコン（出現時）
    if (fishing.treasure && !fishing.treasure.caught) {
      const ty = Math.round(trackY + (1 - fishing.treasure.pos) * trackH);
      ctx.fillStyle = '#4a2610';
      ctx.fillRect(trackX + 5, ty - 6, 14, 11);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(trackX + 6, ty - 5, 12, 9);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(trackX + 10, ty - 2, 4, 3);
      // 宝箱ミニ進捗バー
      if (fishing.treasure.progress > 0) {
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(trackX + 4, ty + 7, 16, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(trackX + 4, ty + 7, Math.round(16 * Math.min(1, fishing.treasure.progress)), 3);
      }
    }

    // 魚アイコン（枠内を上下に泳ぐ）
    const fy = Math.round(trackY + (1 - fishing.fishPos) * trackH);
    const fishWob = fishing.onFish ? Math.sin(animTime * 28) * 1.2 : 0;
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fishing.fishId === 'maguro' ? '🦈' : fishing.fishId === 'tai' ? '🐠' : '🐟', trackX + trackW / 2 + fishWob, fy);

    // 右側・釣り上げ進捗ゲージ
    ctx.fillStyle = '#24140a';
    ctx.fillRect(progX, trackY, progW, trackH);
    const pRatio = Math.max(0, Math.min(1, fishing.progress || 0));
    const fillH = Math.round(pRatio * (trackH - 2));
    const pColor = pRatio > 0.65 ? '#22c55e' : pRatio > 0.3 ? '#facc15' : '#ef4444';
    ctx.fillStyle = pColor;
    ctx.fillRect(progX + 1, trackY + trackH - 1 - fillH, progW - 2, fillH);
    ctx.strokeStyle = '#3b2110';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(progX, trackY, progW, trackH);

    // 操作ヒントラベル
    ctx.fillStyle = 'rgba(58, 32, 14, 0.9)';
    ctx.beginPath();
    ctx.roundRect(boxX - 8, boxY + boxH + 6, boxW + 16, 20, 7);
    ctx.fill();
    ctx.fillStyle = fishing.holding ? '#fde047' : '#fff8e7';
    ctx.font = 'bold 10px "Hiragino Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fishing.holding ? '▲ 上昇中' : '長押しで▲', boxX + boxW / 2, boxY + boxH + 16);
    ctx.restore();
  }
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
  const baseScale = Math.max(1.45, Math.min(3.2, viewW / 252));
  const zoomMult = appSettings.zoom === 'wide' ? 0.86 : appSettings.zoom === 'close' ? 1.30 : 1.0;
  scale = Math.max(1.25, Math.min(4.0, baseScale * zoomMult));
}
