import type {
  AttackEvent,
  GameState,
  MonsterState,
  ProfessionDefinition,
  SceneDefinition,
} from "../types";

type Ctx = CanvasRenderingContext2D;

interface Viewport {
  scale: number;
  ox: number;
  oy: number;
}

const particleCache = new Map<string, Array<{ x: number; y: number; r: number; speed: number; phase: number }>>();

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getParticles(scene: SceneDefinition) {
  const cached = particleCache.get(scene.id);
  if (cached) return cached;
  const random = mulberry32(hashString(scene.id));
  const particles = Array.from({ length: 54 }, () => ({
    x: random(),
    y: random(),
    r: 0.5 + random() * 2.1,
    speed: 0.12 + random() * 0.5,
    phase: random() * Math.PI * 2,
  }));
  particleCache.set(scene.id, particles);
  return particles;
}

function roundedRect(ctx: Ctx, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function screenY(viewport: Viewport, worldHeight: number, y: number) {
  return viewport.oy + (worldHeight - y) * viewport.scale;
}

function hexToRgba(hex: string, alpha: number): string {
  const normalized = hex.replace("#", "");
  const value = Number.parseInt(normalized.length === 3 ? normalized.split("").map((c) => c + c).join("") : normalized, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawBackdrop(
  ctx: Ctx,
  scene: SceneDefinition,
  width: number,
  height: number,
  now: number,
) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, scene.theme.sky_top);
  sky.addColorStop(0.6, scene.theme.sky_bottom);
  sky.addColorStop(1, "#05080d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const halo = ctx.createRadialGradient(width * 0.72, height * 0.34, 0, width * 0.72, height * 0.34, width * 0.52);
  halo.addColorStop(0, hexToRgba(scene.theme.accent, 0.14));
  halo.addColorStop(0.45, hexToRgba(scene.theme.horizon, 0.1));
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  const random = mulberry32(hashString(scene.id));
  ctx.save();
  for (let layer = 0; layer < 2; layer += 1) {
    const baseY = height * (0.61 + layer * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, baseY);
    let x = 0;
    while (x < width + 80) {
      const step = 60 + random() * 120;
      const peak = 36 + random() * 96;
      ctx.lineTo(x + step * 0.45, baseY - peak * (layer === 0 ? 1 : 0.6));
      ctx.lineTo(x + step, baseY - random() * 24);
      x += step;
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = layer === 0 ? hexToRgba(scene.theme.horizon, 0.18) : hexToRgba(scene.theme.horizon, 0.33);
    ctx.fill();
  }
  ctx.restore();

  const ruinRng = mulberry32(hashString(scene.id + "ruins"));
  ctx.save();
  for (let i = 0; i < 13; i += 1) {
    const x = (i / 12) * width + (ruinRng() - 0.5) * 50;
    const towerH = 50 + ruinRng() * 155;
    const towerW = 12 + ruinRng() * 34;
    ctx.fillStyle = hexToRgba(scene.theme.horizon, 0.22 + (i % 3) * 0.05);
    ctx.fillRect(x - towerW / 2, height * 0.63 - towerH, towerW, towerH);
    ctx.fillStyle = hexToRgba(scene.theme.particle, 0.13);
    ctx.fillRect(x - 1, height * 0.63 - towerH + 14, 2, 9 + (i % 4) * 6);
  }
  ctx.restore();

  const particles = getParticles(scene);
  ctx.save();
  for (const particle of particles) {
    const py = (particle.y - (now * 0.00002 * particle.speed)) % 1;
    const px = particle.x + Math.sin(now * 0.00035 + particle.phase) * 0.018;
    ctx.globalAlpha = 0.16 + (particle.r / 2.8) * 0.33;
    ctx.fillStyle = scene.theme.particle;
    ctx.beginPath();
    ctx.arc(px * width, py * height, particle.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const lowerFog = ctx.createLinearGradient(0, height * 0.58, 0, height);
  lowerFog.addColorStop(0, "rgba(2, 4, 9, 0)");
  lowerFog.addColorStop(1, "rgba(2, 4, 9, 0.86)");
  ctx.fillStyle = lowerFog;
  ctx.fillRect(0, height * 0.55, width, height * 0.45);
}

function drawPlatform(
  ctx: Ctx,
  scene: SceneDefinition,
  platform: SceneDefinition["platforms"][number],
  viewport: Viewport,
  now: number,
) {
  const x = viewport.ox + platform.x * viewport.scale;
  const y = screenY(viewport, scene.world_height, platform.y);
  const width = platform.width * viewport.scale;
  const height = Math.max(4, platform.height * viewport.scale);
  const accent = scene.theme.accent;

  ctx.save();
  ctx.shadowColor = hexToRgba(accent, 0.42);
  ctx.shadowBlur = 18;
  ctx.fillStyle = platform.kind === "ground" ? "rgba(9, 14, 18, 0.96)" : "rgba(12, 19, 24, 0.94)";
  ctx.fillRect(x, y, width, height);

  const face = ctx.createLinearGradient(0, y, 0, y + height);
  face.addColorStop(0, "rgba(255,255,255,0.12)");
  face.addColorStop(1, "rgba(0,0,0,0.24)");
  ctx.fillStyle = face;
  ctx.fillRect(x, y, width, height);

  ctx.shadowBlur = 10;
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(x, y - 1.5, width, 2.5);
  ctx.globalAlpha = 0.24;
  ctx.fillRect(x, y + 3, width, 1);

  const seamCount = Math.max(1, Math.floor(platform.width / 88));
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = "#d9f4f0";
  ctx.lineWidth = 1;
  for (let seam = 1; seam < seamCount; seam += 1) {
    const sx = x + (seam / seamCount) * width;
    ctx.beginPath();
    ctx.moveTo(sx, y + 3);
    ctx.lineTo(sx - 7, y + height);
    ctx.stroke();
  }

  if (platform.kind === "one_way" && width > 80) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = accent;
    for (let i = 0; i < Math.floor(width / 32); i += 1) {
      const spark = (Math.sin(now * 0.0018 + i * 2.7) + 1) / 2;
      ctx.globalAlpha = 0.12 + spark * 0.22;
      ctx.fillRect(x + 12 + i * 32, y + height + 2, 7, 1);
    }
  }

  if (platform.label && width > 170) {
    ctx.globalAlpha = 0.44;
    ctx.fillStyle = "#cfeae7";
    ctx.font = '500 9px "Bahnschrift", "Microsoft YaHei", sans-serif';
    ctx.fillText(platform.label.toUpperCase(), x + 12, y + height + 13);
  }
  ctx.restore();
}

function drawLadder(
  ctx: Ctx,
  scene: SceneDefinition,
  ladder: SceneDefinition["ladders"][number],
  viewport: Viewport,
) {
  const centerX = viewport.ox + ladder.x * viewport.scale;
  const bottom = screenY(viewport, scene.world_height, ladder.bottom);
  const top = screenY(viewport, scene.world_height, ladder.top);
  const railGap = Math.max(5, (ladder.width / 2) * viewport.scale);

  ctx.save();
  ctx.strokeStyle = hexToRgba(scene.theme.particle, 0.5);
  ctx.shadowColor = hexToRgba(scene.theme.accent, 0.45);
  ctx.shadowBlur = 7;
  ctx.lineWidth = Math.max(1.2, viewport.scale * 2.4);
  ctx.beginPath();
  ctx.moveTo(centerX - railGap, top);
  ctx.lineTo(centerX - railGap, bottom);
  ctx.moveTo(centerX + railGap, top);
  ctx.lineTo(centerX + railGap, bottom);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, viewport.scale * 1.5);
  ctx.globalAlpha = 0.74;
  for (let y = top + 10; y < bottom; y += 13) {
    ctx.beginPath();
    ctx.moveTo(centerX - railGap, y);
    ctx.lineTo(centerX + railGap, y);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.28;
  ctx.fillStyle = scene.theme.accent;
  ctx.fillRect(centerX - railGap - 2, top, railGap * 2 + 4, 2);
  ctx.restore();
}

function drawMonster(
  ctx: Ctx,
  scene: SceneDefinition,
  monster: MonsterState,
  viewport: Viewport,
  playerX: number,
  now: number,
) {
  if (!monster.alive) return;
  const x = viewport.ox + monster.x * viewport.scale;
  const feet = screenY(viewport, scene.world_height, monster.y);
  const w = monster.width * viewport.scale;
  const h = monster.height * viewport.scale;
  const centerY = feet - h / 2;
  const direction = monster.x >= playerX ? -1 : 1;
  const bob = Math.sin(now * 0.0024 + hashString(monster.id) % 100) * 1.8;
  const healthRatio = monster.health / monster.max_health;

  ctx.save();
  ctx.translate(x, centerY + bob);
  ctx.scale(direction, 1);

  ctx.globalAlpha = 0.18;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(0, feet - centerY - bob + 3, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.shadowColor = hexToRgba(scene.theme.accent, 0.5);
  ctx.shadowBlur = monster.kind === "boss" ? 22 : 11;

  const bodyGradient = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  bodyGradient.addColorStop(0, monster.kind === "boss" ? "#a64232" : "#4c2730");
  bodyGradient.addColorStop(0.55, monster.kind === "boss" ? "#772c25" : "#2b2631");
  bodyGradient.addColorStop(1, "#10161d");
  ctx.fillStyle = bodyGradient;

  if (monster.kind === "brute" || monster.kind === "golem" || monster.kind === "boss") {
    roundedRect(ctx, -w * 0.48, -h * 0.42, w * 0.96, h * 0.72, w * 0.16);
    ctx.fill();
    ctx.fillStyle = "#141b20";
    ctx.fillRect(-w * 0.38, h * 0.24, w * 0.22, h * 0.18);
    ctx.fillRect(w * 0.16, h * 0.24, w * 0.22, h * 0.18);
    ctx.fillStyle = hexToRgba(scene.theme.accent, 0.68);
    ctx.fillRect(-w * 0.3, -h * 0.05, w * 0.6, 2);
    ctx.beginPath();
    ctx.arc(w * 0.2, -h * 0.18, Math.max(2, w * 0.055), 0, Math.PI * 2);
    ctx.fill();
  } else if (monster.kind === "shade" || monster.kind === "wisp") {
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, h * 0.28);
    ctx.quadraticCurveTo(-w * 0.56, -h * 0.38, 0, -h * 0.5);
    ctx.quadraticCurveTo(w * 0.56, -h * 0.38, w * 0.42, h * 0.28);
    ctx.quadraticCurveTo(0, h * 0.1, -w * 0.42, h * 0.28);
    ctx.fill();
    ctx.fillStyle = hexToRgba(scene.theme.accent, 0.9);
    ctx.beginPath();
    ctx.arc(w * 0.13, -h * 0.18, Math.max(1.5, w * 0.045), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.42, h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#151b20";
    ctx.fillRect(-w * 0.32, h * 0.2, w * 0.2, h * 0.22);
    ctx.fillRect(w * 0.12, h * 0.2, w * 0.2, h * 0.22);
    ctx.fillStyle = hexToRgba(scene.theme.accent, 0.78);
    ctx.beginPath();
    ctx.arc(w * 0.18, -h * 0.1, Math.max(1.5, w * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
  ctx.restore();

  const barW = Math.max(58, w);
  const barX = x - barW / 2;
  const barY = centerY - h * 0.62 - 22;
  ctx.save();
  ctx.font = '600 10px "Bahnschrift", "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(225, 240, 240, 0.76)";
  ctx.fillText(monster.name, x, barY - 5);
  ctx.fillStyle = "rgba(5, 9, 12, 0.88)";
  ctx.fillRect(barX, barY, barW, 5);
  ctx.fillStyle = healthRatio > 0.5 ? scene.theme.accent : healthRatio > 0.22 ? "#ffb15c" : "#ff5f69";
  ctx.fillRect(barX, barY, barW * healthRatio, 5);
  ctx.fillStyle = "rgba(255,255,255,0.32)";
  ctx.fillRect(barX, barY, barW * healthRatio, 1);
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(190, 214, 215, 0.58)";
  ctx.font = '500 8px "Bahnschrift", sans-serif';
  ctx.fillText(`${monster.health}/${monster.max_health}`, barX + barW, barY + 14);
  ctx.restore();
}

function drawPlayer(
  ctx: Ctx,
  profession: ProfessionDefinition,
  state: GameState,
  scene: SceneDefinition,
  viewport: Viewport,
  now: number,
) {
  const x = viewport.ox + state.x * viewport.scale;
  const feet = screenY(viewport, scene.world_height, state.y);
  const scale = viewport.scale;
  const direction = state.facing;
  const bob = state.pose === "standing" ? Math.sin(now * 0.0042) * 1.2 : 0;
  const airborne = state.pose === "airborne";

  ctx.save();
  ctx.translate(x, feet + bob);

  ctx.globalAlpha = 0.34;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(0, 2, 23 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.scale(direction * scale, scale);
  ctx.shadowColor = hexToRgba(profession.accent, 0.85);
  ctx.shadowBlur = 17;

  const legSpread = airborne ? 10 : state.pose === "climbing" ? 8 : 6;
  const kneeY = airborne ? -17 : -20;
  ctx.strokeStyle = "#d4e1df";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -24);
  ctx.lineTo(-legSpread, kneeY);
  ctx.lineTo(airborne ? -12 : -7, airborne ? -8 : -1);
  ctx.moveTo(5, -24);
  ctx.lineTo(legSpread, kneeY + 2);
  ctx.lineTo(airborne ? 4 : 8, airborne ? -14 : -1);
  ctx.stroke();

  ctx.shadowBlur = 8;
  const suit = ctx.createLinearGradient(-11, -56, 12, -22);
  suit.addColorStop(0, "#eef4f1");
  suit.addColorStop(0.28, profession.accent);
  suit.addColorStop(0.72, "#172a31");
  suit.addColorStop(1, "#0a1116");
  ctx.fillStyle = suit;
  roundedRect(ctx, -10, -57, 20, 34, 6);
  ctx.fill();

  ctx.fillStyle = "#0d171d";
  roundedRect(ctx, -11, -38, 22, 13, 4);
  ctx.fill();
  ctx.fillStyle = profession.secondary;
  ctx.globalAlpha = 0.82;
  ctx.fillRect(-7, -35, 14, 2);
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#e5d9c9";
  ctx.beginPath();
  ctx.arc(1, -64, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#101b21";
  ctx.beginPath();
  ctx.arc(-1, -66, 8.7, Math.PI * 0.7, Math.PI * 1.82);
  ctx.lineTo(8, -62);
  ctx.lineTo(7, -72);
  ctx.fill();
  ctx.fillStyle = profession.secondary;
  ctx.fillRect(4, -65, 3.5, 2);

  if (state.pose === "climbing") {
    const gripShift = Math.sin(now * 0.008) * 2;
    ctx.strokeStyle = "#d4e1df";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-6, -50);
    ctx.lineTo(-13, -58 + gripShift);
    ctx.moveTo(6, -50);
    ctx.lineTo(13, -43 - gripShift);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#d4e1df";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-6, -50);
    ctx.lineTo(-11, airborne ? -39 : -31);
    ctx.moveTo(6, -50);
    ctx.lineTo(11, airborne ? -43 : -31);
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  drawWeapon(ctx, profession, state, now);
  ctx.restore();
}

function drawWeapon(ctx: Ctx, profession: ProfessionDefinition, state: GameState, now: number) {
  ctx.save();
  ctx.lineCap = "round";
  if (profession.id === "riftblade") {
    ctx.strokeStyle = profession.secondary;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(9, -31);
    ctx.lineTo(30, -59);
    ctx.stroke();
    ctx.strokeStyle = profession.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(25, -51);
    ctx.lineTo(32, -62);
    ctx.stroke();
  } else if (profession.id === "stringrunner") {
    const pulse = Math.sin(now * 0.004) * 2;
    ctx.strokeStyle = profession.secondary;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(27, -43, 17, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(profession.accent, 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(27, -60);
    ctx.lineTo(23 + pulse, -43);
    ctx.lineTo(27, -26);
    ctx.stroke();
  } else if (profession.id === "shuttle") {
    ctx.strokeStyle = profession.secondary;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(7, -29);
    ctx.lineTo(30, -38);
    ctx.moveTo(7, -28);
    ctx.lineTo(26, -18);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#d8c7a8";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(9, -33);
    ctx.lineTo(24, -61);
    ctx.stroke();
    ctx.fillStyle = profession.secondary;
    ctx.shadowColor = profession.accent;
    ctx.shadowBlur = 11;
    ctx.beginPath();
    ctx.moveTo(24, -68);
    ctx.lineTo(30, -59);
    ctx.lineTo(23, -54);
    ctx.lineTo(17, -61);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawAttackEffect(
  ctx: Ctx,
  event: AttackEvent | undefined,
  state: GameState,
  scene: SceneDefinition,
  profession: ProfessionDefinition,
  viewport: Viewport,
) {
  if (!event) return;
  const age = state.time_ms - event.time_ms;
  if (age < 0 || age > 300) return;
  const alpha = Math.max(0, 1 - age / 300);
  const x = viewport.ox + state.x * viewport.scale;
  const y = screenY(viewport, scene.world_height, state.y + 31);
  const dir = event.facing;

  ctx.save();
  ctx.globalAlpha = alpha;
  if (event.attack_type === "melee") {
    ctx.strokeStyle = profession.secondary;
    ctx.shadowColor = profession.accent;
    ctx.shadowBlur = 18;
    ctx.lineWidth = Math.max(2, 6 * viewport.scale) * (0.6 + alpha);
    ctx.beginPath();
    if (dir > 0) {
      ctx.arc(x, y, (profession.melee_reach + 14) * viewport.scale, -1.05, 1.02);
    } else {
      ctx.arc(x, y, (profession.melee_reach + 14) * viewport.scale, Math.PI - 1.02, Math.PI + 1.05);
    }
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, (profession.melee_reach + 2) * viewport.scale, dir > 0 ? -0.8 : Math.PI - 0.7, dir > 0 ? 0.8 : Math.PI + 0.7);
    ctx.stroke();
  } else {
    const targetX = event.target_x == null
      ? x + dir * profession.ranged_reach * viewport.scale
      : viewport.ox + event.target_x * viewport.scale;
    const targetY = event.target_y == null
      ? y
      : screenY(viewport, scene.world_height, event.target_y);
    const travel = Math.min(1, age / 95);
    const endX = x + (targetX - x) * travel;
    const endY = y + (targetY - y) * travel;
    const beam = ctx.createLinearGradient(x, y, endX, endY);
    beam.addColorStop(0, hexToRgba(profession.secondary, 0.15));
    beam.addColorStop(0.7, hexToRgba(profession.accent, 0.82));
    beam.addColorStop(1, "#ffffff");
    ctx.strokeStyle = beam;
    ctx.shadowColor = profession.accent;
    ctx.shadowBlur = 14;
    ctx.lineWidth = profession.id === "crystal" ? Math.max(2, 6 * viewport.scale) : Math.max(1.2, 2.4 * viewport.scale);
    ctx.beginPath();
    ctx.moveTo(x + dir * 20 * viewport.scale, y - 5);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.fillStyle = profession.secondary;
    ctx.beginPath();
    ctx.arc(endX, endY, Math.max(2.5, 5 * viewport.scale) * (0.5 + alpha), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHitFeedback(
  ctx: Ctx,
  event: AttackEvent | undefined,
  state: GameState,
  scene: SceneDefinition,
  viewport: Viewport,
) {
  if (!event || event.target_x == null || event.target_y == null) return;
  const age = state.time_ms - event.time_ms;
  if (age < 0 || age > 450) return;
  const x = viewport.ox + event.target_x * viewport.scale;
  const y = screenY(viewport, scene.world_height, event.target_y) - age * 0.045;
  const alpha = Math.max(0, 1 - age / 450);
  const color = event.result === "kill" ? "#ffd369" : event.result === "hit" ? "#dffcf7" : "#9ca8b3";
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.font = '700 13px "Bahnschrift", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 9;
  const label = event.result === "kill" ? `击杀 +${event.damage}` : event.result === "hit" ? `-${event.damage}` : "MISS";
  ctx.fillText(label, x, y);
  ctx.restore();
}

function drawSpawnBeacon(
  ctx: Ctx,
  scene: SceneDefinition,
  viewport: Viewport,
  now: number,
) {
  const x = viewport.ox + scene.spawn.x * viewport.scale;
  const y = screenY(viewport, scene.world_height, scene.spawn.y);
  const pulse = (Math.sin(now * 0.002) + 1) / 2;
  ctx.save();
  ctx.globalAlpha = 0.12 + pulse * 0.12;
  ctx.strokeStyle = scene.theme.accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 22 + pulse * 8, 5 + pulse * 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function renderGame(
  ctx: Ctx,
  scene: SceneDefinition,
  profession: ProfessionDefinition,
  state: GameState,
  width: number,
  height: number,
  now: number,
) {
  const scale = Math.min(width / scene.world_width, height / scene.world_height);
  const viewport: Viewport = {
    scale,
    ox: (width - scene.world_width * scale) / 2,
    oy: (height - scene.world_height * scale) / 2,
  };

  ctx.clearRect(0, 0, width, height);
  drawBackdrop(ctx, scene, width, height, now);

  const lastEvent = state.attack_events.at(-1);

  ctx.save();
  for (const platform of scene.platforms) drawPlatform(ctx, scene, platform, viewport, now);
  for (const ladder of scene.ladders) drawLadder(ctx, scene, ladder, viewport);
  drawSpawnBeacon(ctx, scene, viewport, now);

  drawAttackEffect(ctx, lastEvent, state, scene, profession, viewport);
  for (const monster of state.monsters) drawMonster(ctx, scene, monster, viewport, state.x, now);
  drawPlayer(ctx, profession, state, scene, viewport, now);
  drawHitFeedback(ctx, lastEvent, state, scene, viewport);
  ctx.restore();

  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.2,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.58)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = "rgba(193, 233, 228, 0.15)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
  ctx.restore();
}