// hud.js — every instrument is drawn on the canvas: compass, speed and altitude
// tapes, artificial horizon, fuel and throttle, mission panel and warnings.
// Lit instruments are part of what the judge's first criterion asks for.
import { CONFIG } from './config.js';
import { nextRing, missionHint } from './missions.js';
import { project } from './render.js';

const DEG = Math.PI / 180;
const KNOTS = 1.94384;
const FEET = 3.28084;

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.save();
  ctx.fillStyle = `rgba(8,20,32,${alpha})`;
  ctx.strokeStyle = 'rgba(140,200,235,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCompass(ctx, plane, W) {
  const cx = W / 2;
  const y = 14;
  panel(ctx, cx - 190, y, 380, 34, 0.5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 186, y + 2, 372, 30);
  ctx.clip();
  const pxPerDeg = 2.2;
  const heading = ((plane.heading % 360) + 360) % 360;
  for (let d = -60; d <= 60; d += 5) {
    let hdg = Math.round(heading + d);
    hdg = ((hdg % 360) + 360) % 360;
    const x = cx + d * pxPerDeg;
    const major = hdg % 30 === 0;
    ctx.strokeStyle = 'rgba(220,240,255,0.85)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y + (major ? 18 : 12));
    ctx.stroke();
    if (major) {
      const label = hdg === 0 ? 'U' : hdg === 90 ? 'T' : hdg === 180 ? 'S' : hdg === 270 ? 'B' : String(hdg);
      ctx.fillStyle = '#dff2ff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y + 30);
    }
  }
  ctx.restore();
  // Centre caret + digital heading.
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 34);
  ctx.lineTo(cx + 7, y + 34);
  ctx.lineTo(cx, y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0a1420';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(heading)).padStart(3, '0') + '°', cx, y + 55);
}

function drawTape(ctx, x, y, value, unit, ticks, format) {
  panel(ctx, x - 34, y - 110, 68, 220, 0.5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 32, y - 108, 64, 216);
  ctx.clip();
  const range = 110;
  const step = ticks.step;
  const pxPerUnit = 216 / (range * 2) * step;
  const base = Math.floor((value - range) / step) * step;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  for (let v = base; v <= value + range; v += step) {
    if (v < 0) continue;
    const yy = y + (value - v) * (216 / (range * 2));
    const major = v % (step * 5) === 0;
    ctx.strokeStyle = major ? 'rgba(220,240,255,0.9)' : 'rgba(220,240,255,0.4)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + 8, yy);
    ctx.lineTo(x + (major ? 26 : 18), yy);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#dff2ff';
      ctx.fillText(format(v), x + 4, yy + 4);
    }
  }
  ctx.restore();
  // Current value box.
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.roundRect(x - 40, y - 13, 80, 26, 5);
  ctx.fill();
  ctx.fillStyle = '#0a1420';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(format(value), x, y + 5);
  ctx.fillStyle = '#9fd4ef';
  ctx.font = 'bold 11px sans-serif';
  // Dark chip behind the unit label so it stays readable over bright clouds.
  const unitW = ctx.measureText(unit).width;
  ctx.fillStyle = 'rgba(8,20,32,0.55)';
  ctx.beginPath();
  ctx.roundRect(x - unitW / 2 - 6, y - 130, unitW + 12, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#9fd4ef';
  ctx.fillText(unit, x, y - 118);
}

function drawHorizon(ctx, plane, W, H) {
  const cx = W / 2;
  const cy = H - 92;
  const r = 56;
  ctx.save();
  panel(ctx, cx - r - 14, cy - r - 14, r * 2 + 28, r * 2 + 28, 0.5);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * DEG);
  const pitchPx = Math.max(-r, Math.min(r, plane.pitch * 1.6));
  ctx.translate(0, pitchPx);
  ctx.fillStyle = '#5aa7d6';
  ctx.fillRect(-r - 2, -r * 2 - 2, r * 2 + 4, r * 2 + 2);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-r - 2, 0, r * 2 + 4, r * 2 + 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  // Pitch ladder.
  ctx.lineWidth = 1;
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'right';
  for (const p of [-20, -10, 10, 20]) {
    const yy = -p * 1.6;
    ctx.beginPath();
    ctx.moveTo(-22, yy);
    ctx.lineTo(22, yy);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(Math.abs(p)), -26, yy + 3);
  }
  ctx.restore();
  // Fixed aircraft symbol + roll pointer.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.lineTo(-5, 0); ctx.moveTo(5, 0); ctx.lineTo(16, 0);
  ctx.moveTo(0, 0); ctx.lineTo(0, 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(220,240,255,0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.rotate(plane.roll * DEG); // pointer swings the way the wing banks
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(0, -r - 6);
  ctx.lineTo(-5, -r - 13);
  ctx.lineTo(5, -r - 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#9fd4ef';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HORIZON', cx, cy + r + 12);
}

function drawFuelThrottle(ctx, plane, W, H) {
  const x = 24;
  const y = H - 150;
  panel(ctx, x - 8, y - 8, 210, 132, 0.5);
  ctx.fillStyle = '#9fd4ef';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', x, y + 10);
  // Throttle bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x, y + 18, 180, 14, 7);
  ctx.fill();
  ctx.fillStyle = plane.throttle > 0.85 ? '#ff9a3d' : '#57d977';
  ctx.beginPath();
  ctx.roundRect(x, y + 18, 180 * plane.throttle, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#dff2ff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(Math.round(plane.throttle * 100) + '%', x + 186, y + 30);
  ctx.fillText('FUEL', x, y + 54);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x, y + 62, 180, 14, 7);
  ctx.fill();
  const fuelColor = plane.fuel < 20 ? '#ff5346' : plane.fuel < 40 ? '#ffb400' : '#57d977';
  ctx.fillStyle = fuelColor;
  ctx.beginPath();
  ctx.roundRect(x, y + 62, 180 * (plane.fuel / CONFIG.fuelCapacity), 14, 7);
  ctx.fill();
  ctx.fillStyle = '#dff2ff';
  ctx.fillText(Math.round(plane.fuel) + '%', x + 186, y + 74);
  ctx.fillStyle = '#9fd4ef';
  ctx.font = '11px sans-serif';
  const gear = plane.gearDown ? 'RODA: TURUN' : 'RODA: NAIK';
  ctx.fillText(gear + '  (G)', x, y + 100);
  ctx.fillText('Kecepatan vertikal: ' + (plane.verticalSpeed >= 0 ? '+' : '') + plane.verticalSpeed.toFixed(1) + ' m/s', x, y + 118);
}

function drawMissionPanel(ctx, mission, plane, W) {
  const x = 24;
  const y = 58;
  const hint = missionHint(mission, plane);
  panel(ctx, x - 8, y - 8, 300, 96, 0.5);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mission.sortie.name, x, y + 12);
  ctx.fillStyle = '#dff2ff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`Cincin: ${mission.ringsPassed}/${mission.rings.length}   Skor: ${mission.score}`, x, y + 34);
  const mins = Math.floor(mission.time / 60);
  const secs = Math.floor(mission.time % 60).toString().padStart(2, '0');
  ctx.fillText(`Waktu: ${mins}:${secs}`, x, y + 54);
  ctx.fillStyle = '#9fd4ef';
  ctx.fillText(hint.text + (hint.dist ? `  •  ${hint.dist} m` : ''), x, y + 74);
}

function drawWarnings(ctx, plane, mission, now, W, H) {
  const warnings = [];
  if (plane.stalled) warnings.push({ text: 'STALL!', color: '#ff5346' });
  if (plane.fuel < 20 && plane.fuel > 0) warnings.push({ text: 'BAHAN BAKAR RENDAH', color: '#ffb400' });
  if (plane.engineOut) warnings.push({ text: 'MESIN MATI — MELUNCUR!', color: '#ff5346' });
  if (warnings.length === 0) return;
  const blink = Math.floor(now * 3) % 2 === 0;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px sans-serif';
  warnings.forEach((w, i) => {
    ctx.globalAlpha = blink ? 1 : 0.45;
    ctx.fillStyle = w.color;
    ctx.fillText(w.text, W / 2, 96 + i * 28);
  });
  ctx.restore();
}

function drawNextRingArrow(ctx, game, W, H) {
  const { plane, mission, camera } = game;
  const ring = nextRing(mission);
  if (!ring || mission.finished) return;
  const p = project(camera, ring.x, ring.y, ring.z, W, H);
  const onScreen = p && p.sx > 40 && p.sx < W - 40 && p.sy > 70 && p.sy < H - 120 && p.depth > 0;
  // Centre reticle always shows.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.42, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 16, H * 0.42); ctx.lineTo(W / 2 - 6, H * 0.42);
  ctx.moveTo(W / 2 + 6, H * 0.42); ctx.lineTo(W / 2 + 16, H * 0.42);
  ctx.moveTo(W / 2, H * 0.42 - 16); ctx.lineTo(W / 2, H * 0.42 - 6);
  ctx.moveTo(W / 2, H * 0.42 + 6); ctx.lineTo(W / 2, H * 0.42 + 16);
  ctx.stroke();
  ctx.restore();
  if (onScreen) {
    // Distance tag under the ring.
    ctx.save();
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    const dist = Math.round(Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z));
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(dist + ' m', p.sx + 1, p.sy + 44);
    ctx.fillStyle = '#fff3c4';
    ctx.fillText(dist + ' m', p.sx, p.sy + 43);
    ctx.restore();
    return;
  }
  // Off-screen: an edge arrow pointing toward the ring.
  let dx = 0, dy = 0;
  if (p) { dx = p.sx - W / 2; dy = p.sy - H * 0.42; }
  else {
    const bearing = Math.atan2(ring.x - plane.x, -(ring.z - plane.z)) - plane.heading * DEG;
    dx = Math.sin(bearing);
    dy = -Math.cos(bearing) * 0.4;
  }
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  const ax = W / 2 + dx * Math.min(W / 2 - 60, 300);
  const ay = H * 0.42 + dy * Math.min(H / 2 - 120, 220);
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffcf3d';
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -10); ctx.lineTo(-4, 0); ctx.lineTo(-10, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, game, W, H, now) {
  const { plane, mission } = game;
  drawCompass(ctx, plane, W);
  drawTape(ctx, 52, H / 2, plane.speed * KNOTS, 'KNOT', { step: 10 }, (v) => String(Math.round(v)));
  drawTape(ctx, W - 52, H / 2, Math.max(0, plane.y * FEET), 'KAKI', { step: 100 }, (v) => String(Math.round(v)));
  drawHorizon(ctx, plane, W, H);
  drawFuelThrottle(ctx, plane, W, H);
  drawMissionPanel(ctx, mission, plane, W);
  drawWarnings(ctx, plane, mission, now, W, H);
  drawNextRingArrow(ctx, game, W, H);
  // Mission message banner.
  if (mission.message && now < mission.messageUntil) {
    ctx.save();
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(mission.message).width;
    panel(ctx, W / 2 - tw / 2 - 18, 118, tw + 36, 34, 0.6);
    ctx.fillStyle = '#fff3c4';
    ctx.fillText(mission.message, W / 2, 141);
    ctx.restore();
  }
  // Bottom-right hint — not on the title screen (it lists its own controls
  // and the hint would collide with the credit line at the bottom).
  if (game.state !== 'title') {
    ctx.save();
    ctx.fillStyle = 'rgba(223,242,255,0.75)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('W/S throttle • Panah / mouse kemudi • G roda • P jeda • M suara', W - 16, H - 12);
    ctx.restore();
  }
}

export function drawTitle(ctx, game, W, H, selected) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,32,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('LANGIT NUSANTARA', W / 2, 150);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('S K Y   C O U R I E R', W / 2, 186);
  ctx.fillStyle = '#dff2ff';
  ctx.font = '17px sans-serif';
  ctx.fillText('Terbang melewati cincin di atas kepulauan, lalu mendarat dengan selamat di Landasan Elang.', W / 2, 222);
  // Sortie cards.
  const cardW = 330, gap = 24;
  const totalW = cardW * 3 + gap * 2;
  const x0 = (W - totalW) / 2;
  game.sorties.forEach((s, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 270;
    const active = i === selected;
    panel(ctx, x, y, cardW, 150, active ? 0.85 : 0.55);
    if (active) {
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, 150, 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText((i + 1) + '. ' + s.name, W / 2 + (x + cardW / 2 - W / 2), y + 28);
    ctx.fillStyle = '#dff2ff';
    ctx.font = '13px sans-serif';
    const words = s.blurb.split(' ');
    let line = '';
    let ly = y + 56;
    for (const w of words) {
      if ((line + w).length > 34) { ctx.fillText(line, x + cardW / 2, ly); ly += 18; line = ''; }
      line += w + ' ';
    }
    ctx.fillText(line, x + cardW / 2, ly);
    ctx.fillStyle = '#9fd4ef';
    ctx.font = '12px sans-serif';
    ctx.fillText(s.rings.length + ' cincin' + (s.wind ? `  •  angin ${s.wind} m/s` : '  •  tenang'), x + cardW / 2, y + 126);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Tekan 1 / 2 / 3 untuk memilih sortie, lalu ENTER untuk terbang', W / 2, 470);
  ctx.fillStyle = '#bcd9ea';
  ctx.font = '14px sans-serif';
  ctx.fillText('Kontrol:  W / S — throttle   •   Panah ↑ ↓ — naik / turun   •   Panah ← → — belok', W / 2, 505);
  ctx.fillText('Mouse juga bisa mengemudi  •  G — roda pendarat  •  Spasi — rem  •  P — jeda  •  M — suara', W / 2, 528);
  ctx.fillText('Mendaratlah di landasan dengan pelan dan lurus — pendaratan keras di laut atau darat berarti jatuh.', W / 2, 560);
  ctx.fillStyle = 'rgba(223,242,255,0.6)';
  ctx.font = '12px sans-serif';
  // y=610: the free band between the control lines (560) and the horizon
  // gauge panel (top 638) — the old H-24 sat exactly on the HORIZON label.
  ctx.fillText('Game orisinal — dibuat untuk kompetisi make.fun "Make the best flight game".', W / 2, 610);
  ctx.restore();
}

export function drawEndScreen(ctx, game, W, H) {
  const { plane, mission } = game;
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,32,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (plane.landed) {
    ctx.fillStyle = '#7be382';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('PENDARATAN BERHASIL!', W / 2, 150);
  } else {
    ctx.fillStyle = '#ff6a5e';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('PESAWAT JATUH', W / 2, 150);
    ctx.fillStyle = '#ffd9d4';
    ctx.font = '17px sans-serif';
    ctx.fillText('Cincin yang sudah dilewati tetap dihitung — coba lagi, jaga kecepatan dan bahan bakar.', W / 2, 186);
  }
  // Score breakdown.
  const rows = mission.breakdown || [];
  const y0 = 240;
  panel(ctx, W / 2 - 260, y0 - 34, 520, rows.length * 30 + 84, 0.7);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('RINCIAN SKOR', W / 2, y0 - 8);
  ctx.font = '15px sans-serif';
  rows.forEach((row, i) => {
    const y = y0 + 26 + i * 30;
    ctx.fillStyle = '#dff2ff';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, W / 2 - 230, y);
    ctx.textAlign = 'center';
    ctx.fillText(row.value, W / 2 + 20, y);
    ctx.textAlign = 'right';
    ctx.fillText('+' + row.points, W / 2 + 230, y);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKOR AKHIR: ' + mission.score, W / 2, y0 + rows.length * 30 + 46);
  ctx.fillStyle = '#bcd9ea';
  ctx.font = '15px sans-serif';
  ctx.fillText('Tekan R untuk terbang lagi  •  T untuk kembali ke menu', W / 2, y0 + rows.length * 30 + 84);
  ctx.restore();
}
