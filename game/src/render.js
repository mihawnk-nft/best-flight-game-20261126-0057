// render.js — the chase-view renderer: sky, sea, terrain heightfield, runway,
// rings, clouds, the plane itself and its shadow. Canvas 2D only, no assets.
import { CONFIG } from './config.js';
import { terrainHeight, RUNWAY, SUN, buildClouds } from './world.js';
import { forwardVector } from './physics.js';

const DEG = Math.PI / 180;
const CLOUDS = buildClouds();
const HORIZON_COLOR = [191, 217, 232];

function mixColor(hex, fog) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const m = (a, c) => Math.round(a + (c - a) * fog);
  return `rgb(${m(r, HORIZON_COLOR[0])},${m(g, HORIZON_COLOR[1])},${m(b, HORIZON_COLOR[2])})`;
}

function normalize(v) {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}
function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

export function createCamera() {
  return {
    pos: { x: 0, y: 0, z: 0 },
    right: { x: 1, y: 0, z: 0 },
    up: { x: 0, y: 1, z: 0 },
    fwd: { x: 0, y: 0, z: -1 },
    focal: 600,
    horizonY: 300,
  };
}

export function updateCamera(camera, plane, W, H, titleView = false) {
  const fwd = forwardVector(plane);
  const back = { x: -fwd.x, y: -fwd.y, z: -fwd.z };
  // The title screen gets a higher, further establishing shot.
  const camDist = titleView ? 30 : CONFIG.cameraDistance;
  const camHeight = titleView ? 11 : CONFIG.cameraHeight;
  camera.pos.x = plane.x + back.x * camDist;
  camera.pos.y = Math.max(plane.y + back.y * camDist + camHeight, 2.5);
  camera.pos.z = plane.z + back.z * camDist;
  const look = {
    x: plane.x + fwd.x * 42,
    y: plane.y + fwd.y * 42 + 1.5,
    z: plane.z + fwd.z * 42,
  };
  const f = normalize({ x: look.x - camera.pos.x, y: look.y - camera.pos.y, z: look.z - camera.pos.z });
  // Camera banks with the plane, but only halfway — the horizon stays readable.
  // Negative: when the plane banks right, the camera's up tilts right too, so
  // the world horizon appears to tilt the other way, as it does in flight.
  const rollA = -plane.roll * 0.45 * DEG;
  let right = normalize(cross(f, { x: 0, y: 1, z: 0 }));
  let up = cross(right, f);
  const cos = Math.cos(rollA), sin = Math.sin(rollA);
  const right2 = {
    x: right.x * cos + up.x * sin,
    y: right.y * cos + up.y * sin,
    z: right.z * cos + up.z * sin,
  };
  const up2 = {
    x: up.x * cos - right.x * sin,
    y: up.y * cos - right.y * sin,
    z: up.z * cos - right.z * sin,
  };
  camera.right = right2;
  camera.up = up2;
  camera.fwd = f;
  camera.focal = (H / 2) / Math.tan((CONFIG.fovDeg / 2) * DEG);
  const far = project(camera, camera.pos.x + f.x * 4000, 0, camera.pos.z + f.z * 4000, W, H);
  camera.horizonY = far ? far.sy : H * 0.5;
}

export function project(camera, x, y, z, W, H) {
  const dx = x - camera.pos.x;
  const dy = y - camera.pos.y;
  const dz = z - camera.pos.z;
  const cx = dx * camera.right.x + dy * camera.right.y + dz * camera.right.z;
  const cy = dx * camera.up.x + dy * camera.up.y + dz * camera.up.z;
  const cz = dx * camera.fwd.x + dy * camera.fwd.y + dz * camera.fwd.z;
  if (cz < 2) return null;
  const s = camera.focal / cz;
  return { sx: W / 2 + cx * s, sy: H * 0.58 - cy * s, depth: cz };
}

function drawSky(ctx, camera, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2f6fb8');
  g.addColorStop(0.42, '#7fb2dd');
  g.addColorStop(0.55, '#cfe4ef');
  g.addColorStop(0.56, '#9fc6dd');
  g.addColorStop(1, '#1d5c8a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Sun: projected disc with a soft halo.
  const sunPos = project(camera,
    camera.pos.x + SUN.x * 3000, camera.pos.y + SUN.y * 3000, camera.pos.z + SUN.z * 3000, W, H);
  if (sunPos) {
    const halo = ctx.createRadialGradient(sunPos.sx, sunPos.sy, 4, sunPos.sx, sunPos.sy, 120);
    halo.addColorStop(0, 'rgba(255,244,200,0.95)');
    halo.addColorStop(0.25, 'rgba(255,236,170,0.55)');
    halo.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunPos.sx - 130, sunPos.sy - 130, 260, 260);
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(sunPos.sx, sunPos.sy, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawClouds(ctx, camera, W, H, time) {
  ctx.save();
  for (const c of CLOUDS) {
    const cx = c.x + time * c.drift;
    const p = project(camera, cx, c.y, c.z, W, H);
    if (!p || p.depth > 2600) continue;
    const scale = camera.focal / p.depth;
    const r = c.r * scale;
    if (r < 2) continue;
    const alpha = Math.max(0.12, Math.min(0.85, 900 / p.depth));
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    // Three separate puffs: one path per ellipse, so overlaps never cut holes.
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, r, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.sx - r * 0.55, p.sy + r * 0.08, r * 0.62, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.sx + r * 0.55, p.sy + r * 0.08, r * 0.62, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSea(ctx, camera, W, H, time) {
  const g = ctx.createLinearGradient(0, camera.horizonY, 0, H);
  g.addColorStop(0, '#7fb6d9');
  g.addColorStop(0.25, '#3f8ab8');
  g.addColorStop(1, '#14507e');
  ctx.fillStyle = g;
  ctx.fillRect(0, Math.max(0, camera.horizonY), W, H - Math.max(0, camera.horizonY));
  // Sun glitter: a shimmering path on the water toward the sun.
  const sunX = W * 0.22;
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#ffeec4';
  for (let i = 0; i < 26; i++) {
    const y = camera.horizonY + 8 + i * ((H - camera.horizonY) / 26);
    const w = 14 + i * 5 + Math.sin(time * 2 + i * 1.7) * 6;
    ctx.fillRect(sunX - w / 2, y, w, 2.5);
  }
  ctx.restore();
}

function drawTerrain(ctx, camera, W, H) {
  const rows = CONFIG.terrainRows;
  const cols = CONFIG.terrainCols;
  const halfAngle = Math.tan(58 * DEG);
  // Logarithmic distance rows: dense near, sparse far.
  const dists = [];
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    dists.push(CONFIG.terrainNear * Math.pow(CONFIG.terrainFar / CONFIG.terrainNear, t));
  }
  const f = camera.fwd, r = camera.right;
  // Projected grid, row-major: pts[i][j] = {sx, sy, depth, h} | null
  const pts = [];
  for (let i = 0; i < rows; i++) {
    const d = dists[i];
    const row = [];
    for (let j = 0; j <= cols; j++) {
      const lat = (j / cols * 2 - 1) * halfAngle * d;
      const wx = camera.pos.x + f.x * d + r.x * lat;
      const wz = camera.pos.z + f.z * d + r.z * lat;
      const h = terrainHeight(wx, wz);
      const p = project(camera, wx, Math.max(h, 0.02), wz, W, H);
      row.push(p ? { sx: p.sx, sy: p.sy, depth: p.depth, h } : null);
    }
    pts.push(row);
  }
  // Far to near so near quads overpaint far ones.
  for (let i = rows - 2; i >= 0; i--) {
    for (let j = 0; j < cols; j++) {
      const a = pts[i + 1][j], b = pts[i + 1][j + 1], c = pts[i][j + 1], d2 = pts[i][j];
      if (!a || !b || !c || !d2) continue;
      if (Math.max(a.sx, b.sx, c.sx, d2.sx) < -40 || Math.min(a.sx, b.sx, c.sx, d2.sx) > W + 40) continue;
      if (Math.max(a.sy, b.sy, c.sy, d2.sy) < -40 || Math.min(a.sy, b.sy, c.sy, d2.sy) > H + 40) continue;
      const avgH = (a.h + b.h + c.h + d2.h) / 4;
      const avgDepth = (a.depth + b.depth + c.depth + d2.depth) / 4;
      const fog = Math.max(0, Math.min(1, (avgDepth - CONFIG.fogStart) / (CONFIG.fogEnd - CONFIG.fogStart)));
      // Colour by height band; snow only on the tall peaks (>= 210 m).
      let color;
      if (avgH < 1.5) color = '#d9c48f';
      else if (avgH < 35) color = '#5d8a48';
      else if (avgH < 90) color = '#3f6b34';
      else if (avgH < 160) color = '#6d6a63';
      else if (avgH >= 210) color = '#eef2f5';
      else color = '#7d7a72';
      ctx.fillStyle = mixColor(color, fog);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(c.sx, c.sy);
      ctx.lineTo(d2.sx, d2.sy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawRunwayStrip(ctx, camera, W, H, strip, color, widthScale = 1) {
  // A flat strip along the runway: sample points, project, draw as quads.
  const half = (RUNWAY.width / 2) * widthScale;
  const steps = 16;
  ctx.fillStyle = color;
  for (let i = 0; i < steps; i++) {
    const z0 = RUNWAY.centerZ - RUNWAY.length / 2 + (i * RUNWAY.length) / steps;
    const z1 = RUNWAY.centerZ - RUNWAY.length / 2 + ((i + 1) * RUNWAY.length) / steps;
    const p1 = project(camera, RUNWAY.centerX - half, RUNWAY.elevation + 0.4, z0, W, H);
    const p2 = project(camera, RUNWAY.centerX + half, RUNWAY.elevation + 0.4, z0, W, H);
    const p3 = project(camera, RUNWAY.centerX + half, RUNWAY.elevation + 0.4, z1, W, H);
    const p4 = project(camera, RUNWAY.centerX - half, RUNWAY.elevation + 0.4, z1, W, H);
    if (!p1 || !p2 || !p3 || !p4) continue;
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.lineTo(p4.sx, p4.sy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRunway(ctx, camera, W, H) {
  const center = project(camera, RUNWAY.centerX, RUNWAY.elevation, RUNWAY.centerZ, W, H);
  if (!center || center.depth > 1400) return;
  // Asphalt, then white edge lines and centreline dashes.
  drawRunwayStrip(ctx, camera, W, H, null, '#3a3d42', 1);
  // Centreline dashes.
  ctx.fillStyle = '#f5f2e8';
  const dashes = 12;
  for (let i = 0; i < dashes; i++) {
    const z0 = RUNWAY.centerZ - RUNWAY.length / 2 + 20 + (i * (RUNWAY.length - 40)) / dashes;
    const z1 = z0 + 14;
    const p1 = project(camera, -1.2, RUNWAY.elevation + 0.5, z0, W, H);
    const p2 = project(camera, 1.2, RUNWAY.elevation + 0.5, z0, W, H);
    const p3 = project(camera, 1.2, RUNWAY.elevation + 0.5, z1, W, H);
    const p4 = project(camera, -1.2, RUNWAY.elevation + 0.5, z1, W, H);
    if (!p1 || !p2 || !p3 || !p4) continue;
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy); ctx.lineTo(p4.sx, p4.sy);
    ctx.closePath(); ctx.fill();
  }
  // Threshold bars at both ends.
  ctx.fillStyle = '#f5f2e8';
  for (const zend of [RUNWAY.centerZ - RUNWAY.length / 2 + 8, RUNWAY.centerZ + RUNWAY.length / 2 - 8]) {
    for (let k = -2; k <= 2; k++) {
      const x0 = k * 6 - 2.2, x1 = k * 6 + 2.2;
      const p1 = project(camera, x0, RUNWAY.elevation + 0.5, zend - 9, W, H);
      const p2 = project(camera, x1, RUNWAY.elevation + 0.5, zend - 9, W, H);
      const p3 = project(camera, x1, RUNWAY.elevation + 0.5, zend + 9, W, H);
      const p4 = project(camera, x0, RUNWAY.elevation + 0.5, zend + 9, W, H);
      if (!p1 || !p2 || !p3 || !p4) continue;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy);
      ctx.lineTo(p3.sx, p3.sy); ctx.lineTo(p4.sx, p4.sy);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawRings(ctx, camera, W, H, mission, time) {
  const next = mission.rings[mission.ringIndex];
  for (const ring of mission.rings) {
    const center = project(camera, ring.x, ring.y, ring.z, W, H);
    if (!center || center.depth < 3) continue;
    const isNext = ring === next;
    const scale = camera.focal / center.depth;
    if (CONFIG.ringRadius * scale < 2) continue;
    // Circle points in the plane facing the incoming pilot.
    const ux = ring.nz, uz = -ring.nx; // horizontal, perpendicular to travel
    const points = [];
    const N = 26;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const px = ring.x + (Math.cos(a) * ux) * CONFIG.ringRadius;
      const py = ring.y + Math.sin(a) * CONFIG.ringRadius;
      const pz = ring.z + (Math.cos(a) * uz) * CONFIG.ringRadius;
      const p = project(camera, px, py, pz, W, H);
      points.push(p);
    }
    ctx.save();
    ctx.lineJoin = 'round';
    if (ring.passed) {
      ctx.strokeStyle = 'rgba(120,220,130,0.35)';
      ctx.lineWidth = Math.max(1, 5 * scale * 0.12);
    } else if (isNext) {
      ctx.shadowColor = '#ffb400';
      ctx.shadowBlur = 28;
      ctx.strokeStyle = '#ffcf3d';
      // Distant rings must stay readable: a 3px stroke at 350 m is a hairline.
      ctx.lineWidth = Math.max(5, 12 * scale * 0.16);
    } else {
      ctx.strokeStyle = 'rgba(87,230,255,0.9)';
      ctx.lineWidth = Math.max(2, 7 * scale * 0.15);
    }
    ctx.beginPath();
    let started = false;
    for (const p of points) {
      if (!p) continue;
      if (!started) { ctx.moveTo(p.sx, p.sy); started = true; }
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    // Faint guide line from the next ring down to the ground.
    if (isNext) {
      const groundY = terrainHeight(ring.x, ring.z);
      const g = project(camera, ring.x, Math.max(groundY, 0.5), ring.z, W, H);
      if (g) {
        ctx.save();
        ctx.setLineDash([6, 8]);
        ctx.strokeStyle = 'rgba(255,207,61,0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(center.sx, center.sy);
        ctx.lineTo(g.sx, g.sy);
        ctx.stroke();
        ctx.restore();
        // Number label above the ring.
        ctx.save();
        ctx.font = `bold ${Math.max(13, Math.min(26, 340 / center.depth * 14))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillText(String(ring.index + 1), center.sx + 2, center.sy - CONFIG.ringRadius * scale - 8 + 2);
        ctx.fillStyle = '#fff3c4';
        ctx.fillText(String(ring.index + 1), center.sx, center.sy - CONFIG.ringRadius * scale - 8);
        ctx.restore();
      }
    }
  }
}

function drawPlaneShadow(ctx, camera, plane, W, H) {
  const ground = terrainHeight(plane.x, plane.z);
  const alt = plane.y - ground;
  if (alt > 320 || plane.onGround) return;
  const p = project(camera, plane.x, ground + 0.6, plane.z, W, H);
  if (!p) return;
  const scale = camera.focal / p.depth;
  const alpha = Math.max(0.05, 0.34 * (1 - alt / 320));
  ctx.save();
  ctx.fillStyle = `rgba(10,25,35,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy, 9 * scale * 0.16, 2.6 * scale * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The plane itself, drawn in screen space: a prop plane seen from behind and
// above, banking with the roll, prop spinning. `paint` is the garage paint
// ({main, body}); the default red-white is the stock Cendrawasih-1 look.
export function drawPlane(ctx, plane, W, H, time, blink, paint) {
  const p = paint || { main: '#d23b2e', body: '#f7f4ea' };
  const cx = W * 0.5;
  const cy = H * 0.60 - plane.pitch * 1.4;
  const scale = 1 + Math.min(0.12, plane.speed * 0.001);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * DEG); // bank right = right wing down (clockwise)
  ctx.scale(scale, scale);
  // Propeller disc + spinning blades (nose is up-screen, away from camera).
  const propSpeed = 6 + plane.throttle * 26;
  const propAngle = time * propSpeed;
  ctx.save();
  ctx.translate(0, -96);
  ctx.fillStyle = 'rgba(220,230,235,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(propAngle);
  ctx.fillStyle = 'rgba(40,45,50,0.75)';
  ctx.beginPath();
  ctx.ellipse(0, -26, 5, 26, 0, 0, Math.PI * 2);
  ctx.ellipse(0, 26, 5, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Main wing (seen from behind: spans the screen).
  ctx.fillStyle = p.main;
  ctx.beginPath();
  ctx.moveTo(-150, 6); ctx.lineTo(-34, -6); ctx.lineTo(34, -6); ctx.lineTo(150, 6);
  ctx.lineTo(138, 20); ctx.lineTo(30, 12); ctx.lineTo(-30, 12); ctx.lineTo(-138, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.moveTo(-34, -6); ctx.lineTo(34, -6); ctx.lineTo(30, 12); ctx.lineTo(-30, 12);
  ctx.closePath(); ctx.fill();
  // Fuselage: wide at the tail (near camera, bottom) tapering to the nose.
  const fus = ctx.createLinearGradient(0, 70, 0, -96);
  fus.addColorStop(0, '#e8e4d8');
  fus.addColorStop(0.55, p.body);
  fus.addColorStop(1, '#d8d2c2');
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(-16, 74);
  ctx.quadraticCurveTo(-26, 20, -13, -58);
  ctx.quadraticCurveTo(-9, -92, 0, -96);
  ctx.quadraticCurveTo(9, -92, 13, -58);
  ctx.quadraticCurveTo(26, 20, 16, 74);
  ctx.quadraticCurveTo(0, 82, -16, 74);
  ctx.closePath(); ctx.fill();
  // Red cheatline along the fuselage.
  ctx.fillStyle = p.main;
  ctx.beginPath();
  ctx.moveTo(-15, 62); ctx.lineTo(-11, -30); ctx.lineTo(-8, -30); ctx.lineTo(-11, 62);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(15, 62); ctx.lineTo(11, -30); ctx.lineTo(8, -30); ctx.lineTo(11, 62);
  ctx.closePath(); ctx.fill();
  // Canopy: the pilot's window, lit.
  const canopy = ctx.createLinearGradient(0, -58, 0, -30);
  canopy.addColorStop(0, '#bfe6f2');
  canopy.addColorStop(1, '#3d7ea6');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -44, 10, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail fin + stabilizers.
  ctx.fillStyle = p.main;
  ctx.beginPath();
  ctx.moveTo(-4, 66); ctx.lineTo(-6, 34); ctx.lineTo(-2, 30); ctx.lineTo(2, 30);
  ctx.lineTo(6, 34); ctx.lineTo(4, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = p.main;
  ctx.beginPath();
  ctx.moveTo(-52, 58); ctx.lineTo(-14, 50); ctx.lineTo(14, 50); ctx.lineTo(52, 58);
  ctx.lineTo(46, 66); ctx.lineTo(-46, 66); ctx.closePath(); ctx.fill();
  // Navigation lights: red left, green right, blinking white tail strobe.
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath(); ctx.arc(-148, 12, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2eff5e';
  ctx.beginPath(); ctx.arc(148, 12, 4, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 76, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Arcade entities: enemy planes, player bullets/missiles, enemy bullets and
// the lock marker on the auto-locked target. All positions are projected
// through the same camera as the world, so they sit correctly in the scene.
export function drawArcade(ctx, game, W, H, time) {
  const { camera, arcade } = game;
  if (!arcade) return;
  // Enemy bullets: red-orange glowing dots.
  for (const b of arcade.ebullets) {
    const p = project(camera, b.x, b.y, b.z, W, H);
    if (!p) continue;
    ctx.save();
    ctx.fillStyle = '#ff5346';
    ctx.shadowColor = '#ff5346';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Player shots: bullets are yellow dots, lasers cyan streaks, missiles
  // orange dots with a smoke trail.
  for (const b of arcade.bullets) {
    const p = project(camera, b.x, b.y, b.z, W, H);
    if (!p) continue;
    ctx.save();
    if (b.kind === 'laser') {
      const tail = project(camera, b.x - b.vx * 0.06, b.y - b.vy * 0.06, b.z - b.vz * 0.06, W, H);
      ctx.strokeStyle = '#57e6ff';
      ctx.shadowColor = '#57e6ff';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tail ? tail.sx : p.sx, tail ? tail.sy : p.sy);
      ctx.lineTo(p.sx, p.sy);
      ctx.stroke();
    } else if (b.kind === 'missile') {
      const tail = project(camera, b.x - b.vx * 0.05, b.y - b.vy * 0.05, b.z - b.vz * 0.05, W, H);
      ctx.strokeStyle = '#ff9a3d';
      ctx.shadowColor = '#ff9a3d';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tail ? tail.sx : p.sx, tail ? tail.sy : p.sy);
      ctx.lineTo(p.sx, p.sy);
      ctx.stroke();
      ctx.fillStyle = '#ff9a3d';
      ctx.shadowColor = '#ff9a3d';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tracer streak so a bullet stream reads as shooting, not dots.
      const tail = project(camera, b.x - b.vx * 0.05, b.y - b.vy * 0.05, b.z - b.vz * 0.05, W, H);
      ctx.strokeStyle = '#ffe14d';
      ctx.shadowColor = '#ffe14d';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tail ? tail.sx : p.sx, tail ? tail.sy : p.sy);
      ctx.lineTo(p.sx, p.sy);
      ctx.stroke();
      ctx.fillStyle = '#ffe14d';
      ctx.shadowColor = '#ffe14d';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Enemies: small dark planes with red markings, oriented by heading.
  for (const e of arcade.enemies) {
    if (!e.alive) continue;
    const p = project(camera, e.x, e.y, e.z, W, H);
    if (!p || p.depth < 3) continue;
    const scale = Math.max(0.25, Math.min(2.2, camera.focal / p.depth * 0.16));
    const fwd = {
      x: Math.sin(e.heading * DEG),
      y: 0,
      z: -Math.cos(e.heading * DEG),
    };
    const p2 = project(camera, e.x + fwd.x * 12, e.y, e.z + fwd.z * 12, W, H);
    const ang = p2 ? Math.atan2(p2.sy - p.sy, p2.sx - p.sx) : 0;
    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.rotate(ang);
    ctx.scale(scale, scale);
    // Flash white for a moment when hit.
    const body = e.hitFlash > 0 ? '#ffffff' : (e.type === 'fighter' ? '#3a3f46' : '#5a4632');
    const mark = e.type === 'fighter' ? '#ff5346' : '#ff9a3d';
    ctx.fillStyle = body;
    ctx.beginPath(); // fuselage
    ctx.moveTo(16, 0); ctx.lineTo(-10, -4); ctx.lineTo(-14, 0); ctx.lineTo(-10, 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = mark;
    ctx.beginPath(); // wings
    ctx.moveTo(2, -14); ctx.lineTo(6, 0); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, 14); ctx.lineTo(6, 0); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
    // HP ticks above fighters.
    if (e.type === 'fighter' && e.hp < e.maxHp) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.sx - 16, p.sy - 26 * scale - 8, 32, 5);
      ctx.fillStyle = '#ff5346';
      ctx.fillRect(p.sx - 16, p.sy - 26 * scale - 8, 32 * (e.hp / e.maxHp), 5);
      ctx.restore();
    }
    // Lock marker: gold diamond + LOCK label on the auto-locked enemy.
    if (arcade.lock === e) {
      ctx.save();
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#ffd34d';
      ctx.shadowBlur = 10;
      const r = 26 * scale + 10;
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy - r); ctx.lineTo(p.sx + r, p.sy);
      ctx.lineTo(p.sx, p.sy + r); ctx.lineTo(p.sx - r, p.sy);
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOCK', p.sx, p.sy - r - 8);
      ctx.restore();
    }
  }
  // Explosions: a kill's fireball. The flash blooms then fades with age;
  // fire parts glow, smoke puffs grow grey, debris flies out dark. Screen
  // size scales with depth like everything else, so a close kill reads big.
  for (const ex of arcade.explosions) {
    const ageF = Math.min(1, ex.age / ex.life);
    const fade = 1 - ageF;
    // Draw order matters: smoke first (thin, so the fire stays on top),
    // then the flash core, then fire, then debris last.
    const drawPart = (p) => {
      const pr = project(camera, p.x, p.y, p.z, W, H);
      if (!pr) return;
      const s = camera.focal / pr.depth;
      ctx.save();
      if (p.kind === 'smoke') {
        ctx.globalAlpha = 0.32 * (1 - ageF * 0.5);
        ctx.fillStyle = p.tone === 0 ? '#a8adb4' : '#7d828a';
        ctx.beginPath(); ctx.arc(pr.sx, pr.sy, Math.max(1, p.size * s * (1 + ageF)), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'fire') {
        ctx.globalAlpha = Math.max(0, fade);
        ctx.fillStyle = p.tone === 0 ? '#ffe14d' : p.tone === 1 ? '#ff9a3d' : '#ff5346';
        ctx.shadowColor = '#ff9a3d';
        ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(pr.sx, pr.sy, Math.max(1, p.size * s * (1 + ageF)), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = Math.max(0, fade);
        ctx.fillStyle = '#22262d';
        ctx.beginPath(); ctx.arc(pr.sx, pr.sy, Math.max(1, p.size * s), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };
    for (const p of ex.parts) if (p.kind === 'smoke') drawPart(p);
    const c = project(camera, ex.x, ex.y, ex.z, W, H);
    if (c) {
      const s = camera.focal / c.depth;
      const grow = 0.7 + ageF * 0.8;
      ctx.save();
      ctx.globalAlpha = 0.55 * fade;
      ctx.fillStyle = '#ff7a1a';
      ctx.shadowColor = '#ff9a3d';
      ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.arc(c.sx, c.sy, 26 * s * grow, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9 * fade;
      ctx.fillStyle = '#ffe14d';
      ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(c.sx, c.sy, 13 * s * grow, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const p of ex.parts) if (p.kind === 'fire') drawPart(p);
    for (const p of ex.parts) if (p.kind === 'debris') drawPart(p);
  }
}

// Full frame: world + plane. HUD is drawn separately on top.
export function drawWorld(ctx, game, W, H, time) {
  const { plane, mission, camera } = game;
  updateCamera(camera, plane, W, H, game.state === 'title');
  drawSky(ctx, camera, W, H);
  drawClouds(ctx, camera, W, H, time);
  drawSea(ctx, camera, W, H, time);
  drawTerrain(ctx, camera, W, H);
  drawRunway(ctx, camera, W, H);
  if (game.mode !== 'arcade') drawRings(ctx, camera, W, H, mission, time);
  if (game.mode === 'arcade') drawArcade(ctx, game, W, H, time);
  drawPlaneShadow(ctx, camera, plane, W, H);
  const blink = Math.floor(time * 1.4) % 2 === 0;
  drawPlane(ctx, plane, W, H, time, blink, game.paint);
  // Speed streaks at high speed.
  if (plane.speed > 72 && !plane.onGround) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.35, (plane.speed - 72) * 0.012);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      const y = (i * 97 + 40) % H;
      const x = i % 2 === 0 ? 14 : W - 14;
      const len = 30 + (i % 4) * 14;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (i % 2 === 0 ? len : -len), y + 6);
      ctx.stroke();
    }
    ctx.restore();
  }
}
