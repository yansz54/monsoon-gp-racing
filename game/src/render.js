// MONSOON GP — everything the eye sees, drawn on one canvas.
// World: wet asphalt ribbon with kerbs, market stalls, a ferris wheel, a
// volcano, a pier — all drawn in code, no image files. Cars: four distinct
// silhouettes so rivals are told apart at a glance. HUD: lap, speed,
// position tower, minimap, boost meter and a message feed — dense, but kept
// off the road. Menus: title, car select, track select, results.

import { CAR_LEN, CAR_WID } from './physics.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

// --- tiny deterministic RNG so screenshots are repeatable ------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmtTime(t) {
  if (!t || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function fmtGap(seconds) {
  if (seconds == null) return '';
  return `+${seconds.toFixed(1)}`;
}

// --- car drawing -----------------------------------------------------------
export function drawCarShape(ctx, body, color, accent, opts = {}) {
  const L = CAR_LEN;
  const W = CAR_WID;
  ctx.save();
  ctx.translate(0, 0);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L * 0.55, W * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body silhouette by type.
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (body === 'f1') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L * 0.28, -W * 0.32);
    ctx.lineTo(-L * 0.32, -W * 0.42);
    ctx.lineTo(-L / 2, -W * 0.30);
    ctx.lineTo(-L / 2, W * 0.30);
    ctx.lineTo(-L * 0.32, W * 0.42);
    ctx.lineTo(L * 0.28, W * 0.32);
    ctx.closePath();
  } else if (body === 'muscle') {
    ctx.moveTo(L / 2, -W * 0.28);
    ctx.lineTo(L * 0.30, -W * 0.5);
    ctx.lineTo(-L * 0.28, -W * 0.5);
    ctx.lineTo(-L / 2, -W * 0.34);
    ctx.lineTo(-L / 2, W * 0.34);
    ctx.lineTo(-L * 0.28, W * 0.5);
    ctx.lineTo(L * 0.30, W * 0.5);
    ctx.lineTo(L / 2, W * 0.28);
    ctx.closePath();
  } else if (body === 'dart') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L * 0.30, -W * 0.44);
    ctx.lineTo(-L * 0.30, -W * 0.46);
    ctx.lineTo(-L / 2, -W * 0.26);
    ctx.lineTo(-L / 2, W * 0.26);
    ctx.lineTo(-L * 0.30, W * 0.46);
    ctx.lineTo(L * 0.30, W * 0.44);
    ctx.closePath();
  } else { // gt
    ctx.moveTo(L / 2, -W * 0.30);
    ctx.quadraticCurveTo(L * 0.32, -W * 0.52, L * 0.05, -W * 0.5);
    ctx.lineTo(-L * 0.30, -W * 0.46);
    ctx.lineTo(-L / 2, -W * 0.30);
    ctx.lineTo(-L / 2, W * 0.30);
    ctx.lineTo(-L * 0.30, W * 0.46);
    ctx.lineTo(L * 0.05, W * 0.5);
    ctx.quadraticCurveTo(L * 0.32, W * 0.52, L / 2, W * 0.30);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  // Cabin + windshield.
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(-L * 0.05, 0, L * 0.20, W * 0.30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,30,40,0.85)';
  ctx.beginPath();
  ctx.ellipse(L * 0.16, 0, L * 0.10, W * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Racing stripe.
  ctx.fillStyle = accent;
  ctx.fillRect(-L * 0.42, -W * 0.10, L * 0.84, W * 0.20);
  // Headlights.
  ctx.fillStyle = '#fff8c8';
  ctx.fillRect(L / 2 - 3, -W * 0.34, 3, 5);
  ctx.fillRect(L / 2 - 3, W * 0.34 - 5, 3, 5);
  // Brake lights glow when braking.
  if (opts.braking) {
    ctx.fillStyle = '#ff2a1a';
    ctx.shadowColor = '#ff2a1a';
    ctx.shadowBlur = 10;
    ctx.fillRect(-L / 2, -W * 0.36, 3, 6);
    ctx.fillRect(-L / 2, W * 0.36 - 6, 3, 6);
    ctx.shadowBlur = 0;
  }
  // Boost flame.
  if (opts.boosting) {
    ctx.fillStyle = '#ff9d00';
    ctx.beginPath();
    ctx.moveTo(-L / 2, -6);
    ctx.lineTo(-L / 2 - 14 - Math.random() * 10, 0);
    ctx.lineTo(-L / 2, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// --- track drawing ---------------------------------------------------------
function trackPath(ctx, track) {
  const s = track.samples;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
}

function drawLandmark(ctx, lm, time, camAngle = 0) {
  ctx.save();
  ctx.translate(lm.x, lm.y);
  // Labels are counter-rotated so they always read upright on screen,
  // whatever way the camera is facing.
  const label = (text, x, y, font, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(camAngle);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };
  if (lm.kind === 'stalls') {
    // Striped awning + warm light + neon sign.
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(-70, -46, 140, 92);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#e33f2e' : '#f5f0e6';
      ctx.fillRect(-70 + i * 20, -46, 20, 26);
    }
    ctx.fillStyle = 'rgba(255, 190, 80, 0.25)';
    ctx.fillRect(-70, -20, 140, 66);
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 14;
    label(lm.label, 0, 8, 'bold 22px monospace', '#ffe27a');
    ctx.shadowBlur = 0;
  } else if (lm.kind === 'ferris') {
    ctx.strokeStyle = '#7ad7ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 90, 0, Math.PI * 2);
    ctx.stroke();
    const rot = time * 0.15;
    for (let i = 0; i < 8; i++) {
      const a = rot + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 90, Math.sin(a) * 90);
      ctx.stroke();
      ctx.fillStyle = i % 2 ? '#ff5c8a' : '#ffe27a';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 90, Math.sin(a) * 90, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#223';
    ctx.fillRect(-8, 0, 16, 110);
  } else if (lm.kind === 'volcano') {
    ctx.fillStyle = '#4a2c3a';
    ctx.beginPath();
    ctx.moveTo(-260, 200);
    ctx.lineTo(0, -190);
    ctx.lineTo(260, 200);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5f0e6';
    ctx.beginPath();
    ctx.moveTo(-70, -60);
    ctx.lineTo(0, -190);
    ctx.lineTo(70, -60);
    ctx.lineTo(28, -44);
    ctx.lineTo(0, -84);
    ctx.lineTo(-28, -44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,120,40,0.8)';
    ctx.beginPath();
    ctx.ellipse(0, -185, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    label(lm.label, 0, 240, 'bold 30px monospace', 'rgba(245,240,230,0.75)');
  } else if (lm.kind === 'shrine') {
    ctx.fillStyle = '#8a6a3a';
    ctx.fillRect(-46, -10, 92, 60);
    ctx.fillStyle = '#c81e3a';
    ctx.beginPath();
    ctx.moveTo(-60, -10);
    ctx.lineTo(0, -64);
    ctx.lineTo(60, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(-10, 14, 20, 36);
  } else if (lm.kind === 'pier') {
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(-14, -40, 28, 260);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(-40, -30 + i * 30, 80, 14);
    }
  } else if (lm.kind === 'sea') {
    ctx.fillStyle = '#123a52';
    ctx.beginPath();
    ctx.ellipse(0, 0, 420, 320, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,220,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 90 + i * 70, 0.3 + time * 0.1, 1.8 + time * 0.1);
      ctx.stroke();
    }
  } else if (lm.kind === 'trees' || lm.kind === 'palms') {
    const rng = mulberry32(1234);
    for (let i = 0; i < 26; i++) {
      const x = (rng() - 0.5) * 520;
      const y = (rng() - 0.5) * 340;
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(x - 3, y, 6, 18);
      ctx.fillStyle = lm.kind === 'palms' ? '#2e7d4f' : '#1d5c33';
      ctx.beginPath();
      ctx.arc(x, y - 8, 20 + rng() * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawTrack(ctx, game, time) {
  const track = game.track;
  const def = track.def;
  // Ground.
  ctx.fillStyle = def.ground;
  ctx.fillRect(game.cam.x - 1400, game.cam.y - 1000, 2800, 2000);
  // Faint city streets under the circuit so the ground never reads empty.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 26;
  const gx0 = Math.floor((game.cam.x - 1400) / 260) * 260;
  const gy0 = Math.floor((game.cam.y - 1000) / 260) * 260;
  ctx.beginPath();
  for (let gx = gx0; gx < game.cam.x + 1400; gx += 260) {
    ctx.moveTo(gx, game.cam.y - 1000);
    ctx.lineTo(gx, game.cam.y + 1000);
  }
  for (let gy = gy0; gy < game.cam.y + 1000; gy += 260) {
    ctx.moveTo(game.cam.x - 1400, gy);
    ctx.lineTo(game.cam.x + 1400, gy);
  }
  ctx.stroke();
  // Grass patches / runoff texture: soft blobs off the road.
  ctx.fillStyle = def.grass;
  const rng = mulberry32(77);
  for (let i = 0; i < 40; i++) {
    const x = game.cam.x + (rng() - 0.5) * 2600;
    const y = game.cam.y + (rng() - 0.5) * 1900;
    ctx.beginPath();
    ctx.ellipse(x, y, 90 + rng() * 160, 60 + rng() * 110, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Landmarks sit under the road.
  for (const lm of def.landmarks) drawLandmark(ctx, lm, time, game.cam.angle || 0);
  // Kerb halo, then asphalt ribbon.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx, track);
  ctx.strokeStyle = '#14161c';
  ctx.lineWidth = def.width + 22;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = def.asphalt;
  ctx.lineWidth = def.width;
  ctx.stroke();
  // Kerb dashes on the sharp corners (inside edge, alternating red/white).
  const s = track.samples;
  for (let i = 0; i < s.length; i += 1) {
    if (Math.abs(s[i].curv) < 0.0011) continue;
    const p = s[i];
    const side = s[i].curv > 0 ? 1 : -1;
    const nx = Math.cos(p.angle + Math.PI / 2) * side;
    const ny = Math.sin(p.angle + Math.PI / 2) * side;
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? def.kerbA : def.kerbB;
    ctx.beginPath();
    ctx.arc(p.x + nx * (def.width / 2 - 4), p.y + ny * (def.width / 2 - 4), 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tyre stacks guarding the outside of every sharp corner.
  for (let i = 0; i < s.length; i += 6) {
    if (Math.abs(s[i].curv) < 0.0011) continue;
    const p = s[i];
    const side = s[i].curv > 0 ? -1 : 1;
    const nx = Math.cos(p.angle + Math.PI / 2) * side;
    const ny = Math.sin(p.angle + Math.PI / 2) * side;
    const bx = p.x + nx * (def.width / 2 + 34);
    const by = p.y + ny * (def.width / 2 + 34);
    for (let k = -1; k <= 1; k++) {
      const tx = bx + Math.cos(p.angle) * k * 26;
      const ty = by + Math.sin(p.angle) * k * 26;
      ctx.fillStyle = '#16181d';
      ctx.beginPath();
      ctx.arc(tx, ty, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3a3f4a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Lamp posts along both sides of the road, alternating.
  for (let i = 0; i < s.length; i += 14) {
    const p = s[i];
    const side = (Math.floor(i / 14) % 2 === 0) ? 1 : -1;
    const nx = Math.cos(p.angle + Math.PI / 2) * side;
    const ny = Math.sin(p.angle + Math.PI / 2) * side;
    const bx = p.x + nx * (def.width / 2 + 46);
    const by = p.y + ny * (def.width / 2 + 46);
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - nx * 20, by - ny * 20);
    ctx.stroke();
    ctx.fillStyle = '#ffe27a';
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(bx - nx * 20, by - ny * 20, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Centre dashed line.
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(240,240,220,0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([34, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Edge lines.
  trackPath(ctx, track);
  ctx.strokeStyle = def.edge;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.7;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Start / finish: checkered band across the road at sample 0.
  const p0 = s[0];
  ctx.save();
  ctx.translate(p0.x, p0.y);
  ctx.rotate(p0.angle);
  const halfW = def.width / 2;
  const cell = 14;
  for (let r = -2; r < 2; r++) {
    for (let c = 0; c < Math.floor(def.width / cell); c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f0e6';
      ctx.fillRect(r * cell * 2 + 7, -halfW + c * cell, cell * 2, cell);
    }
  }
  ctx.restore();
  // Boost pads: glowing chevrons on the straight.
  for (const b of def.boosts) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = 'rgba(0,229,255,0.55)';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 8;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 46 - 12, -halfW + 70);
      ctx.lineTo(k * 46 + 12, 0);
      ctx.lineTo(k * 46 - 12, halfW - 70);
      ctx.lineTo(k * 46 + 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.restore();
  }
  // Puddles: standing water with a sky glint.
  for (const p of def.puddles) {
    ctx.fillStyle = 'rgba(90,140,200,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,230,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x - p.r * 0.2, p.y - p.r * 0.16, p.r * 0.45, p.r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- particles, skid marks, rain -------------------------------------------
function drawSkids(ctx, game) {
  ctx.strokeStyle = 'rgba(5,5,8,0.7)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const m of game.skids) {
    ctx.globalAlpha = Math.min(0.55, m.life);
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.max), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, game, time) {
  if (game.track.def.weather !== 'rain') return;
  const rng = mulberry32(999);
  ctx.strokeStyle = 'rgba(180,210,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const bx = game.cam.x + (rng() - 0.5) * 1500;
    const by = game.cam.y + (rng() - 0.5) * 1100;
    const fall = ((time * 900 + i * 137) % 1100);
    const x = bx + fall * 0.18;
    const y = by - 550 + fall;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 9, y + 22);
  }
  ctx.stroke();
  // Wet-road sheen.
  ctx.fillStyle = 'rgba(120,160,255,0.05)';
  ctx.fillRect(game.cam.x - 1400, game.cam.y - 1000, 2800, 2000);
}

// --- HUD --------------------------------------------------------------------
function drawMinimap(ctx, game) {
  const x0 = VIEW_W - 230;
  const y0 = VIEW_H - 170;
  const w = 200;
  const h = 140;
  ctx.fillStyle = 'rgba(8,10,18,0.78)';
  ctx.fillRect(x0 - 8, y0 - 8, w + 16, h + 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x0 - 8, y0 - 8, w + 16, h + 16);
  // Fit the track bounds into the box.
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of game.track.def.points) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const sc = Math.min(w / (maxX - minX), h / (maxY - minY)) * 0.92;
  const ox = x0 + (w - (maxX - minX) * sc) / 2;
  const oy = y0 + (h - (maxY - minY) * sc) / 2;
  const map = (x, y) => [ox + (x - minX) * sc, oy + (y - minY) * sc];
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const s = game.track.samples;
  const [fx, fy] = map(s[0].x, s[0].y);
  ctx.moveTo(fx, fy);
  for (let i = 4; i < s.length; i += 4) {
    const [px, py] = map(s[i].x, s[i].y);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  // Start line tick.
  const [sx, sy] = map(s[0].x, s[0].y);
  ctx.fillStyle = '#fff';
  ctx.fillRect(sx - 4, sy - 4, 8, 8);
  // Cars as dots; the player is bigger and white-ringed.
  for (const c of game.cars) {
    const [cx, cy] = map(c.x, c.y);
    ctx.fillStyle = c.def.color;
    ctx.beginPath();
    ctx.arc(cx, cy, c.isPlayer ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (c.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(game.track.def.short, x0, y0 - 14);
}

function drawPositionTower(ctx, game) {
  const ranked = [...game.cars].sort((a, b) => b.progress - a.progress);
  const x0 = VIEW_W - 250;
  let y = 16;
  ctx.fillStyle = 'rgba(8,10,18,0.78)';
  ctx.fillRect(x0 - 10, y - 4, 240, ranked.length * 24 + 22);
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe27a';
  ctx.fillText('POSISI', x0, y + 12);
  y += 22;
  const leader = ranked[0];
  for (let i = 0; i < ranked.length; i++) {
    const c = ranked[i];
    const gap = c === leader ? 'LEADER' : (c.finished ? fmtTime(c.finishTime) : fmtGap((leader.progress - c.progress) / Math.max(400, leader.speed || 400)));
    ctx.fillStyle = c.def.color;
    ctx.fillRect(x0, y, 12, 12);
    ctx.fillStyle = c.isPlayer ? '#ffffff' : 'rgba(255,255,255,0.85)';
    ctx.font = (c.isPlayer ? 'bold ' : '') + '13px monospace';
    ctx.fillText(`${i + 1}  ${c.name || c.def.name}`, x0 + 18, y + 11);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText(gap, x0 + 228, y + 11);
    ctx.textAlign = 'left';
    y += 24;
  }
}

export function drawHUD(ctx, game) {
  const p = game.player;
  const speedKmh = Math.round(p.speed * 0.1);
  // Top-left: lap + times.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,10,18,0.78)';
  ctx.fillRect(14, 14, 250, 96);
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(`LAP ${Math.min(p.lap, game.track.def.laps)}/${game.track.def.laps}`, 26, 48);
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';
  ctx.fillText(`WAKTU ${fmtTime(game.raceTime)}`, 26, 72);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '13px monospace';
  ctx.fillText(`TERBAIK ${fmtTime(p.bestLap)}   TERAKHIR ${fmtTime(p.lapTimes[p.lapTimes.length - 1])}`, 26, 94);
  // Bottom-left: speed + boost + drift.
  ctx.fillStyle = 'rgba(8,10,18,0.78)';
  ctx.fillRect(14, VIEW_H - 118, 300, 104);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(`${speedKmh}`, 26, VIEW_H - 72);
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('KM/H', 136, VIEW_H - 72);
  // Boost meter.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(26, VIEW_H - 44, 220, 12);
  ctx.fillStyle = p.boost >= 100 ? '#00e5ff' : '#ff9d00';
  ctx.fillRect(26, VIEW_H - 44, 220 * (p.boost / 100), 12);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(p.boost >= 100 ? 'BOOST SIAP!' : `BOOST ${Math.floor(p.boost)}%`, 26, VIEW_H - 52);
  if (p.driftScore > 0) {
    ctx.fillStyle = '#7ad7ff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`DRIFT +${Math.floor(p.driftScore)}`, 26, VIEW_H - 22);
  }
  // Bottom-centre: track + weather.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,10,18,0.78)';
  const label = `${game.track.def.name}  ·  ${game.track.def.weather.toUpperCase()}  ·  ${game.modeLabel}`;
  ctx.font = 'bold 13px monospace';
  const lw = ctx.measureText(label).width + 28;
  ctx.fillRect((VIEW_W - lw) / 2, VIEW_H - 34, lw, 24);
  ctx.fillStyle = '#ffe27a';
  ctx.fillText(label, VIEW_W / 2, VIEW_H - 17);
  // Messages feed (drift, best lap, final lap...).
  ctx.textAlign = 'left';
  let my = 130;
  ctx.font = 'bold 16px monospace';
  for (const m of game.messages.slice(-4)) {
    ctx.globalAlpha = Math.max(0, m.life);
    ctx.fillStyle = m.color;
    ctx.fillText(m.text, 26, my);
    my += 24;
  }
  ctx.globalAlpha = 1;
  drawPositionTower(ctx, game);
  drawMinimap(ctx, game);
  // Countdown lights.
  if (game.phase === 'countdown') {
    const n = Math.floor(game.countdownT);
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const lit = game.countdownT > 0 && (2 - i) >= n;
      ctx.fillStyle = lit ? '#ff2a1a' : 'rgba(255,255,255,0.25)';
      ctx.shadowColor = lit ? '#ff2a1a' : 'transparent';
      ctx.shadowBlur = lit ? 24 : 0;
      ctx.beginPath();
      ctx.arc(VIEW_W / 2 - 70 + i * 70, 130, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px monospace';
    ctx.fillText(game.countdownT > 0 ? `${Math.ceil(game.countdownT)}` : 'GO!', VIEW_W / 2, 220);
  }
  // Big centre banner (FINAL LAP / FINISH / GO).
  if (game.banner && game.banner.life > 0) {
    ctx.globalAlpha = Math.min(1, game.banner.life);
    ctx.textAlign = 'center';
    ctx.font = 'bold 58px monospace';
    ctx.fillStyle = game.banner.color;
    ctx.shadowColor = game.banner.color;
    ctx.shadowBlur = 30;
    ctx.fillText(game.banner.text, VIEW_W / 2, VIEW_H / 2 - 40);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

// --- menus ------------------------------------------------------------------
function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(8,10,18,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,226,122,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  if (title) {
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 18, y + 32);
  }
}

function statBar(ctx, x, y, w, label, v) {
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 10);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 74, y, w - 74, 10);
  ctx.fillStyle = '#00e5ff';
  ctx.fillRect(x + 74, y, (w - 74) * v, 10);
}

export function carCardRect(i) {
  return { x: 60 + (i % 3) * 400, y: 150 + Math.floor(i / 3) * 210, w: 380, h: 190 };
}
export function trackCardRect(i) {
  return { x: 60 + i * 400, y: 150, w: 380, h: 330 };
}
export function modeButtonRect(i) {
  return { x: 340 + i * 210, y: 560, w: 190, h: 54 };
}

export function drawMenu(ctx, game) {
  const W = VIEW_W;
  const H = VIEW_H;
  // Night backdrop: gradient + rain streaks + city glow.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1026');
  g.addColorStop(0.6, '#131a33');
  g.addColorStop(1, '#241a2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const rng = mulberry32(42);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255,${180 + Math.floor(rng() * 60)},80,${0.05 + rng() * 0.12})`;
    ctx.fillRect(rng() * W, H - rng() * 120, 2 + rng() * 3, 2 + rng() * 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 64px monospace';
  ctx.shadowColor = '#ff9d00';
  ctx.shadowBlur = 26;
  ctx.fillText('MONSOON GP', W / 2, 92);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('BALAP JALANAN PASAR MALAM — HUJAN, DRIFT, DAN BOOST', W / 2, 124);

  if (game.menuStep === 'car') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('PILIH MOBILMU  ·  klik kartu, lalu ENTER', W / 2, 142);
    game.carDefs.forEach((def, i) => {
      const r = carCardRect(i);
      const sel = game.carIndex === i;
      ctx.fillStyle = sel ? 'rgba(255,226,122,0.16)' : 'rgba(8,10,18,0.88)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = sel ? '#ffe27a' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = sel ? 3 : 1;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.save();
      ctx.translate(r.x + 190, r.y + 62);
      ctx.scale(1.6, 1.6);
      drawCarShape(ctx, def.body, def.color, def.accent, {});
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(def.name, r.x + 18, r.y + 122);
      statBar(ctx, r.x + 18, r.y + 134, r.w - 36, 'TOP SPEED', def.top / 1850);
      statBar(ctx, r.x + 18, r.y + 152, r.w - 36, 'AKSELERASI', def.accel / 1050);
      statBar(ctx, r.x + 18, r.y + 170, r.w - 36, 'GRIP / DRIFT', (def.grip + def.drift) / 2);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('← → ganti mobil   ·   ENTER lanjut pilih trek', W / 2, 600);
  } else if (game.menuStep === 'track') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('PILIH TREK  ·  klik kartu, lalu ENTER untuk balapan', W / 2, 142);
    game.trackDefs.forEach((def, i) => {
      const r = trackCardRect(i);
      const sel = game.trackIndex === i;
      ctx.fillStyle = sel ? 'rgba(255,226,122,0.16)' : 'rgba(8,10,18,0.88)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = sel ? '#ffe27a' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = sel ? 3 : 1;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      // Mini track map.
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const p of def.points) {
        minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
        minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
      }
      const sc = Math.min(300 / (maxX - minX), 170 / (maxY - minY));
      const ox = r.x + (r.w - (maxX - minX) * sc) / 2;
      const oy = r.y + 56 + (170 - (maxY - minY) * sc) / 2;
      ctx.strokeStyle = '#e8e8e8';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      def.points.forEach((p, k) => {
        const px = ox + (p[0] - minX) * sc;
        const py = oy + (p[1] - minY) * sc;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 19px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(def.name, r.x + 18, r.y + 262);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '14px monospace';
      ctx.fillText(def.subtitle, r.x + 18, r.y + 288);
      ctx.fillText(`${def.laps} LAP  ·  8 LAWAN  ·  ${def.puddles.length} GENANGAN`, r.x + 18, r.y + 312);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('← → ganti trek   ·   ENTER mulai balapan   ·   BACKSPACE kembali', W / 2, 540);
  } else if (game.menuStep === 'mode') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('PILIH MODE', W / 2, 142);
    const modes = [
      { name: 'KEJUARAAN', desc: '3 trek · poin 10-8-6-5-4-3-2-1' },
      { name: 'BALAPAN TUNGGAL', desc: '1 trek · 3 lap · 8 lawan' },
      { name: 'TIME TRIAL', desc: 'Sendirian · kejar best lap' },
    ];
    modes.forEach((m, i) => {
      const r = modeButtonRect(i);
      const sel = game.modeIndex === i;
      ctx.fillStyle = sel ? '#ffe27a' : 'rgba(8,10,18,0.88)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = sel ? '#fff' : 'rgba(255,255,255,0.3)';
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = sel ? '#111' : '#fff';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(m.name, r.x + r.w / 2, r.y + 22);
      ctx.font = '11px monospace';
      ctx.fillText(m.desc, r.x + r.w / 2, r.y + 40);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '14px monospace';
    ctx.fillText('← → pilih mode   ·   ENTER lanjut', W / 2, 640);
  }
  // Controls footer.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('↑↓ gas/rem   ← → belok   SPACE drift   SHIFT boost   P jeda   M suara', W / 2, H - 22);
}

export function drawResults(ctx, game) {
  const W = VIEW_W;
  const H = VIEW_H;
  ctx.fillStyle = 'rgba(6,8,16,0.92)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 52px monospace';
  ctx.fillText(game.champDone ? 'KLASEMEN AKHIR' : 'HASIL BALAPAN', W / 2, 84);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`${game.track.def.name}  ·  ${game.modeLabel}`, W / 2, 116);
  // Results table.
  const ranked = [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  panel(ctx, 240, 140, 800, 330, 'POSISI AKHIR');
  let y = 196;
  ctx.font = '16px monospace';
  ranked.forEach((c, i) => {
    ctx.fillStyle = c.def.color;
    ctx.fillRect(262, y - 12, 14, 14);
    ctx.fillStyle = c.isPlayer ? '#ffe27a' : '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}`, 292, y);
    ctx.fillText(c.name || c.def.name, 340, y);
    ctx.textAlign = 'right';
    const pts = game.pointsFor(i);
    ctx.fillText(c.finished ? fmtTime(c.finishTime) : `LAP ${c.lap}/${game.track.def.laps}`, 900, y);
    if (pts > 0) ctx.fillText(`+${pts} POIN`, 1010, y);
    ctx.textAlign = 'center';
    y += 32;
  });
  // Championship standings.
  if (game.mode === 'championship') {
    panel(ctx, 240, 490, 800, 130, 'KLASEMEN KEJUARAAN');
    const order = [...game.standings].sort((a, b) => b.pts - a.pts);
    ctx.font = '15px monospace';
    ctx.textAlign = 'left';
    order.slice(0, 6).forEach((s, i) => {
      const col = i < 3 ? 0 : 1;
      const row = i % 3;
      ctx.fillStyle = s.isPlayer ? '#ffe27a' : '#fff';
      ctx.fillText(`${i + 1}. ${s.name} — ${s.pts} pts`, 268 + col * 380, 536 + row * 28);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ENTER: balapan berikut  ·  ESC: menu utama', W / 2, 660);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ENTER: balapan lagi  ·  ESC: menu utama', W / 2, 520);
    if (game.player.bestLap) {
      ctx.fillStyle = '#7ad7ff';
      ctx.fillText(`BEST LAP: ${fmtTime(game.player.bestLap)}`, W / 2, 556);
    }
  }
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,8,16,0.75)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 48px monospace';
  ctx.fillText('JEDA', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '18px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('P lanjut  ·  R ulang balapan  ·  ESC menu', VIEW_W / 2, VIEW_H / 2 + 34);
}

// --- main world render -------------------------------------------------------
export function drawWorld(ctx, game, time) {
  const p = game.player;
  const speed = p.speed;
  const zoom = 1.15 - Math.min(0.15, speed / 12000);
  const camX = p.x;
  const camY = p.y;
  // The camera turns so the player's nose points up-screen.
  const camAngle = p.angle + Math.PI / 2;
  game.cam.x = camX;
  game.cam.y = camY;
  game.cam.angle = camAngle;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.rotate(-camAngle);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawTrack(ctx, game, time);
  drawSkids(ctx, game);
  // Cars, sorted so the player draws on top.
  const order = [...game.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const c of order) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    drawCarShape(ctx, c.def.body, c.def.color, c.def.accent, {
      braking: c.braking || false,
      boosting: c.boosting,
    });
    ctx.restore();
    // Player marker: a small white ring + name tag.
    if (c.isPlayer) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, CAR_LEN * 0.75, CAR_WID * 0.95, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  drawParticles(ctx, game);
  drawRain(ctx, game, time);
  // Fog vignette for the night/dusk mood.
  ctx.fillStyle = game.track.def.fog;
  ctx.fillRect(camX - 1400, camY - 1000, 2800, 2000);
  ctx.restore();
}
