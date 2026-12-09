import type {
  AttackMode,
  AttackStyle,
  GameSnapshot,
  MonsterState,
  Palette,
  SceneDefinition,
} from "./types";

export interface AttackFx {
  id: number;
  startedAt: number;
  mode: AttackMode;
  style: AttackStyle;
  targetX: number;
  targetY: number;
  miss: boolean;
  kill: boolean;
  accent: string;
}

export interface DamageFloat {
  id: number;
  startedAt: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

const SCENE_INDEX: Record<string, number> = {
  "ember-frontier": 0,
  "mirror-tide": 1,
  "frost-spire": 2,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hexAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(255,255,255,${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function sceneIndex(scene: SceneDefinition): number {
  return SCENE_INDEX[scene.id] ?? 0;
}

function screenY(scene: SceneDefinition, worldY: number): number {
  return scene.height - worldY;
}

function drawSky(ctx: CanvasRenderingContext2D, scene: SceneDefinition, now: number): void {
  const { palette } = scene;
  const index = sceneIndex(scene);
  const width = scene.width;
  const height = scene.height;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, palette.sky_top);
  sky.addColorStop(0.54, palette.haze);
  sky.addColorStop(1, palette.sky_bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const horizonGlow = ctx.createRadialGradient(
    width * (index === 1 ? 0.74 : 0.63),
    height * 0.54,
    10,
    width * (index === 1 ? 0.74 : 0.63),
    height * 0.54,
    width * 0.48,
  );
  horizonGlow.addColorStop(0, hexAlpha(palette.horizon, 0.36));
  horizonGlow.addColorStop(0.45, hexAlpha(palette.horizon, 0.1));
  horizonGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, width, height);

  if (index === 1) {
    const moonX = width * 0.73;
    const moonY = height * 0.29;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 130);
    moonGlow.addColorStop(0, hexAlpha(palette.accent, 0.55));
    moonGlow.addColorStop(0.38, hexAlpha(palette.accent, 0.12));
    moonGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = moonGlow;
    ctx.fillRect(moonX - 150, moonY - 150, 300, 300);
    ctx.beginPath();
    ctx.arc(moonX, moonY, 39 + Math.sin(now * 0.00035) * 1.4, 0, Math.PI * 2);
    ctx.strokeStyle = hexAlpha(palette.accent, 0.38);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
    ctx.fillStyle = hexAlpha(palette.accent, 0.06);
    ctx.fill();
  }

  if (index === 2) {
    const moonX = width * 0.27;
    const moonY = height * 0.22;
    const glow = ctx.createRadialGradient(moonX, moonY, 2, moonX, moonY, 100);
    glow.addColorStop(0, hexAlpha(palette.accent, 0.5));
    glow.addColorStop(0.3, hexAlpha(palette.accent, 0.08));
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(moonX - 120, moonY - 120, 240, 240);
  }

  for (let i = 0; i < 54; i += 1) {
    const seedX = (i * 197.3 + index * 73.1) % width;
    const baseY = (i * 89.7 + index * 41.2) % (height * 0.72);
    const drift = index === 0 ? -((now * (0.006 + (i % 5) * 0.0014) + i * 12) % 160) : Math.sin(now * 0.0003 + i) * 12;
    const x = (seedX + drift + width) % width;
    const y = index === 2 ? (baseY + now * (0.004 + (i % 4) * 0.0014)) % (height * 0.74) : baseY;
    const flicker = 0.2 + 0.45 * (0.5 + Math.sin(now * 0.0017 + i * 1.7) * 0.5);
    ctx.beginPath();
    ctx.arc(x, y, index === 0 ? 1.1 + (i % 3) * 0.55 : 0.7 + (i % 3) * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = hexAlpha(palette.particle, flicker * (index === 0 ? 0.9 : 0.55));
    ctx.fill();
  }
}

function ridge(
  ctx: CanvasRenderingContext2D,
  width: number,
  baseline: number,
  amplitude: number,
  color: string,
  phase: number,
): void {
  ctx.beginPath();
  ctx.moveTo(-20, baseline + amplitude);
  for (let x = -20; x <= width + 20; x += 22) {
    const y = baseline + Math.sin(x * 0.008 + phase) * amplitude * 0.45 + Math.sin(x * 0.019 + phase * 1.7) * amplitude * 0.22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width + 20, baseline + 280);
  ctx.lineTo(-20, baseline + 280);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawFarCity(ctx: CanvasRenderingContext2D, scene: SceneDefinition, now: number): void {
  const { palette } = scene;
  const index = sceneIndex(scene);
  const width = scene.width;
  const height = scene.height;
  ridge(ctx, width, height * 0.6, 64, hexAlpha(palette.far, 0.82), 1.2 + index);
  ridge(ctx, width, height * 0.69, 42, hexAlpha(palette.mid, 0.8), 3.7 + index);

  ctx.save();
  ctx.translate(0, height * 0.58);
  const towerCount = index === 1 ? 5 : 7;
  for (let i = 0; i < towerCount; i += 1) {
    const x = 70 + i * 174 + (i % 2) * 35;
    const towerHeight = 90 + ((i * 53 + index * 31) % 130);
    const towerWidth = 34 + ((i * 17) % 26);
    ctx.fillStyle = hexAlpha(palette.far, 0.54);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + towerWidth, 0);
    ctx.lineTo(x + towerWidth * 0.72, -towerHeight);
    ctx.lineTo(x + towerWidth * 0.22, -towerHeight);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexAlpha(palette.accent, 0.22 + Math.sin(now * 0.0008 + i) * 0.04);
    ctx.fillRect(x + towerWidth * 0.42, -towerHeight * 0.66, 2, 8);
  }
  ctx.restore();

  if (index === 0) {
    for (let i = 0; i < 3; i += 1) {
      const x = 120 + i * 430;
      ctx.beginPath();
      ctx.moveTo(x, height * 0.66);
      ctx.lineTo(x, height * 0.43);
      ctx.quadraticCurveTo(x + 75, height * 0.31, x + 150, height * 0.43);
      ctx.lineTo(x + 150, height * 0.66);
      ctx.strokeStyle = hexAlpha(palette.far, 0.76);
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.strokeStyle = hexAlpha(palette.accent, 0.12);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.strokeStyle = hexAlpha(palette.accent_soft, 0.6);
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const x = 225 + i * 250;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 50, height * 0.18, x - 40, height * 0.31, x + 15, height * 0.47);
      ctx.stroke();
    }
  } else if (index === 1) {
    ctx.strokeStyle = hexAlpha(palette.accent, 0.18);
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 105 - 20, height * 0.76);
      ctx.lineTo(i * 105 + 65, height * 0.64);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i += 1) {
      const x = 175 + i * 280;
      ctx.fillStyle = hexAlpha(palette.far, 0.7);
      ctx.fillRect(x, height * 0.55, 22, height * 0.15);
      ctx.beginPath();
      ctx.arc(x + 11, height * 0.55, 11, Math.PI, 0);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      const x = 95 + i * 205;
      const top = height * (0.28 + (i % 3) * 0.055);
      ctx.fillStyle = hexAlpha(palette.far, 0.54);
      ctx.beginPath();
      ctx.moveTo(x, height * 0.68);
      ctx.lineTo(x + 20, top);
      ctx.lineTo(x + 35, top + 28);
      ctx.lineTo(x + 48, top - 24);
      ctx.lineTo(x + 65, height * 0.68);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = hexAlpha(palette.accent, 0.14);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i += 1) {
      const x = 130 + i * 320;
      ctx.beginPath();
      ctx.moveTo(x, height * 0.53);
      ctx.lineTo(x + 22, height * 0.71);
      ctx.moveTo(x + 22, height * 0.53);
      ctx.lineTo(x, height * 0.71);
      ctx.stroke();
    }
  }
}

function drawGroundTexture(ctx: CanvasRenderingContext2D, color: string, alpha: number, width: number, top: number, height: number): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  for (let x = 18; x < width; x += 62) {
    ctx.beginPath();
    ctx.moveTo(x, top + 4);
    ctx.lineTo(x + 22, top + 26);
    ctx.lineTo(x + 22, top + Math.min(height, 58));
    ctx.stroke();
  }
  for (let y = top + 42; y < top + height; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSurfaces(ctx: CanvasRenderingContext2D, scene: SceneDefinition, now: number): void {
  const { palette } = scene;
  const height = scene.height;
  for (const surface of scene.surfaces) {
    const top = screenY(scene, surface.y);
    const isSump = surface.id.includes("sump");
    if (surface.kind === "ground") {
      const groundGradient = ctx.createLinearGradient(0, top, 0, height);
      groundGradient.addColorStop(0, isSump ? hexAlpha(palette.horizon, 0.42) : palette.ground);
      groundGradient.addColorStop(1, isSump ? hexAlpha(palette.far, 0.74) : hexAlpha(palette.ground, 0.98));
      ctx.fillStyle = groundGradient;
      ctx.fillRect(surface.x, top, surface.width, height - top);
      drawGroundTexture(ctx, palette.ground_edge, isSump ? 0.06 : 0.1, surface.width, top, height - top);
    } else {
      ctx.save();
      ctx.shadowColor = hexAlpha(palette.accent, 0.3);
      ctx.shadowBlur = 20;
      roundedRect(ctx, surface.x, top, surface.width, 19, 5);
      const platformGradient = ctx.createLinearGradient(0, top, 0, top + 24);
      platformGradient.addColorStop(0, palette.platform);
      platformGradient.addColorStop(1, hexAlpha(palette.ground, 0.98));
      ctx.fillStyle = platformGradient;
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = hexAlpha(palette.accent, 0.04);
      ctx.fillRect(surface.x + 12, top + 20, surface.width - 24, 3);
      ctx.strokeStyle = hexAlpha(palette.platform_edge, 0.18);
      ctx.lineWidth = 1;
      for (let x = surface.x + 34; x < surface.x + surface.width - 12; x += 58) {
        ctx.beginPath();
        ctx.moveTo(x, top + 23);
        ctx.lineTo(x + 17, top + 48);
        ctx.stroke();
      }
      ctx.fillStyle = hexAlpha(palette.platform_edge, 0.45);
      for (let x = surface.x + 22; x < surface.x + surface.width - 16; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, top - 4);
        ctx.lineTo(x + 5, top - 1);
        ctx.lineTo(x + 10, top - 4);
        ctx.closePath();
        ctx.fill();
      }
    }

    const edgeGlow = ctx.createLinearGradient(surface.x, top, surface.x + surface.width, top);
    edgeGlow.addColorStop(0, hexAlpha(palette.ground_edge, 0.08));
    edgeGlow.addColorStop(0.5, hexAlpha(palette.ground_edge, 0.72));
    edgeGlow.addColorStop(1, hexAlpha(palette.ground_edge, 0.08));
    ctx.strokeStyle = edgeGlow;
    ctx.lineWidth = surface.kind === "ground" ? 2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(surface.x, top);
    ctx.lineTo(surface.x + surface.width, top);
    ctx.stroke();

    if (isSump) {
      ctx.strokeStyle = hexAlpha(palette.particle, 0.24);
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        const y = top + 12 + i * 9;
        ctx.beginPath();
        for (let x = surface.x; x <= surface.x + surface.width; x += 8) {
          const wave = Math.sin(x * 0.022 + now * 0.002 + i) * 2.4;
          if (x === surface.x) ctx.moveTo(x, y + wave);
          else ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
      }
    }
  }
}

function drawLadders(ctx: CanvasRenderingContext2D, scene: SceneDefinition, now: number): void {
  const { palette } = scene;
  for (const ladder of scene.ladders) {
    const top = screenY(scene, ladder.top);
    const bottom = screenY(scene, ladder.bottom);
    const half = ladder.width / 2;
    ctx.save();
    ctx.shadowColor = hexAlpha(palette.accent, 0.35);
    ctx.shadowBlur = 8;
    ctx.strokeStyle = hexAlpha(palette.accent, 0.38);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ladder.x - half, top);
    ctx.lineTo(ladder.x - half, bottom);
    ctx.moveTo(ladder.x + half, top);
    ctx.lineTo(ladder.x + half, bottom);
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (let y = bottom - 12, i = 0; y >= top; y -= 18, i += 1) {
      const sway = Math.sin(now * 0.0007 + i) * 0.8;
      ctx.strokeStyle = hexAlpha(palette.platform_edge, i % 4 === 0 ? 0.55 : 0.28);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(ladder.x - half + 1, y + sway);
      ctx.lineTo(ladder.x + half - 1, y + sway);
      ctx.stroke();
    }
    ctx.fillStyle = hexAlpha(palette.accent, 0.2);
    ctx.beginPath();
    ctx.arc(ladder.x, top + 6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSpawnRune(ctx: CanvasRenderingContext2D, scene: SceneDefinition, now: number): void {
  const surface = scene.surfaces.find((item) => item.id === scene.spawn_surface_id);
  if (!surface) return;
  const y = screenY(scene, surface.y) - 3;
  const pulse = 0.55 + Math.sin(now * 0.0022) * 0.15;
  ctx.save();
  ctx.translate(scene.spawn_x, y);
  ctx.scale(1, 0.3);
  ctx.strokeStyle = hexAlpha(scene.palette.accent, pulse * 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 34 + Math.sin(now * 0.0016) * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([5, 11]);
  ctx.lineDashOffset = -now * 0.012;
  ctx.beginPath();
  ctx.arc(0, 0, 23, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function monsterTop(monster: MonsterState): number {
  if (monster.archetype === "wisp") return monster.y + monster.height + 14;
  return monster.y + monster.height;
}

function drawMonster(ctx: CanvasRenderingContext2D, scene: SceneDefinition, monster: MonsterState, now: number, timeMs: number): void {
  const x = monster.x;
  const footY = screenY(scene, monster.y);
  const bob = monster.archetype === "wisp" || monster.archetype === "sentinel"
    ? Math.sin(now * 0.003 + x * 0.03) * 2.4
    : Math.sin(now * 0.011 + x) * 0.8;

  if (!monster.alive) {
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = hexAlpha(monster.tint, 0.4);
    ctx.beginPath();
    ctx.ellipse(x, footY - 6, monster.width * 0.55, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = monster.tint;
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const drift = (now * 0.025 + i * 17) % 40;
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 2.2 + now * 0.003) * 18, footY - 10 - drift, 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(x, footY + 1, monster.width * 0.48, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, footY + bob);
  ctx.scale(monster.facing, 1);
  const hitPulse = monster.last_hit_at_ms !== null && timeMs - monster.last_hit_at_ms >= 0 && timeMs - monster.last_hit_at_ms < 100 ? 1 : 0;
  if (hitPulse) {
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 18;
  } else {
    ctx.shadowColor = hexAlpha(monster.tint, 0.45);
    ctx.shadowBlur = 12;
  }

  if (monster.archetype === "hound") {
    ctx.fillStyle = hexAlpha(monster.tint, 0.9);
    ctx.beginPath();
    ctx.ellipse(0, -17, 25, 12, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(15, -25);
    ctx.lineTo(31, -29);
    ctx.lineTo(27, -16);
    ctx.lineTo(14, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexAlpha("#111820", 0.9);
    ctx.beginPath();
    ctx.moveTo(27, -28);
    ctx.lineTo(32, -37);
    ctx.lineTo(20, -27);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hexAlpha(monster.tint, 0.8);
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-16 + i * 10, -12);
      ctx.lineTo(-18 + i * 10, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = hexAlpha(monster.tint, 0.52);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -22);
    ctx.quadraticCurveTo(-37, -31, -34, -13);
    ctx.stroke();
    ctx.fillStyle = "#ffe8bc";
    ctx.beginPath();
    ctx.arc(22, -22, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (monster.archetype === "brute") {
    ctx.fillStyle = hexAlpha(monster.tint, 0.92);
    ctx.beginPath();
    ctx.moveTo(-22, -46);
    ctx.lineTo(-11, -54);
    ctx.lineTo(13, -54);
    ctx.lineTo(23, -45);
    ctx.lineTo(18, -17);
    ctx.lineTo(7, -10);
    ctx.lineTo(-13, -11);
    ctx.lineTo(-21, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexAlpha("#12171d", 0.76);
    ctx.fillRect(-19, -43, 38, 8);
    ctx.fillStyle = hexAlpha(monster.tint, 0.7);
    ctx.beginPath();
    ctx.arc(-13, -39, 9, 0, Math.PI * 2);
    ctx.arc(14, -38, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hexAlpha(monster.tint, 0.58);
    ctx.fillRect(-25, -39, 8, 32);
    ctx.fillRect(18, -39, 8, 32);
    ctx.fillStyle = "#ffe2b5";
    ctx.fillRect(3, -36, 8, 2);
  } else if (monster.archetype === "sentinel") {
    ctx.fillStyle = hexAlpha(monster.tint, 0.8);
    ctx.beginPath();
    ctx.moveTo(-16, -48);
    ctx.lineTo(0, -55);
    ctx.lineTo(17, -48);
    ctx.lineTo(12, -12);
    ctx.lineTo(-13, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexAlpha("#111820", 0.84);
    ctx.beginPath();
    ctx.arc(1, -48, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe3b1";
    ctx.fillRect(-3, -46, 8, 2);
    ctx.strokeStyle = hexAlpha(monster.tint, 0.75);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(19, -57);
    ctx.lineTo(23, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(13, -54);
    ctx.lineTo(31, -54);
    ctx.lineTo(23, -66);
    ctx.closePath();
    ctx.fillStyle = hexAlpha(monster.tint, 0.82);
    ctx.fill();
  } else {
    const floatY = -31 + Math.sin(now * 0.004 + x * 0.02) * 3;
    const orb = ctx.createRadialGradient(0, floatY, 2, 0, floatY, 25);
    orb.addColorStop(0, "#fff8e9");
    orb.addColorStop(0.22, hexAlpha(monster.tint, 0.95));
    orb.addColorStop(0.58, hexAlpha(monster.tint, 0.34));
    orb.addColorStop(1, hexAlpha(monster.tint, 0));
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(0, floatY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexAlpha(monster.tint, 0.6);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i += 1) {
      const angle = now * 0.0015 + i * 2.1;
      ctx.beginPath();
      ctx.arc(0, floatY, 19 + i * 5, angle, angle + 1.2);
      ctx.stroke();
    }
    ctx.fillStyle = hexAlpha(monster.tint, 0.28);
    ctx.beginPath();
    ctx.moveTo(-6, floatY + 14);
    ctx.lineTo(0, floatY + 30);
    ctx.lineTo(7, floatY + 15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  if (monster.alive) {
    const top = screenY(scene, monsterTop(monster)) - 25;
    const barWidth = Math.max(48, monster.width + 12);
    const ratio = clamp(monster.hp / monster.max_hp, 0, 1);
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = '500 9px "Microsoft YaHei UI", "Segoe UI", sans-serif';
    ctx.fillStyle = hexAlpha(scene.palette.ink, 0.72);
    ctx.fillText(`${monster.name}  ${Math.ceil(monster.hp)}/${Math.ceil(monster.max_hp)}`, x, top - 5);
    ctx.fillStyle = "rgba(2,6,9,0.72)";
    roundedRect(ctx, x - barWidth / 2, top, barWidth, 5, 2);
    ctx.fill();
    const hpColor = ratio > 0.55 ? monster.tint : ratio > 0.25 ? "#f0a052" : "#ef635a";
    ctx.fillStyle = hpColor;
    roundedRect(ctx, x - barWidth / 2 + 1, top + 1, (barWidth - 2) * ratio, 3, 1.5);
    ctx.fill();
    ctx.strokeStyle = hexAlpha(monster.tint, 0.32);
    ctx.lineWidth = 0.6;
    roundedRect(ctx, x - barWidth / 2, top, barWidth, 5, 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, snapshot: GameSnapshot, now: number): void {
  const { player, player_class: playerClass, scene } = snapshot;
  const footY = screenY(scene, player.y);
  const x = player.x;
  const accent = playerClass.accent;
  const glow = playerClass.glow;
  const flash = player.attack_flash;
  const hurt = player.hurt_flash;
  const direction = player.facing;

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(x, footY + 2, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const aura = ctx.createRadialGradient(x, footY - 2, 2, x, footY - 2, 42);
  aura.addColorStop(0, hexAlpha(accent, 0.25));
  aura.addColorStop(1, hexAlpha(accent, 0));
  ctx.fillStyle = aura;
  ctx.fillRect(x - 46, footY - 44, 92, 52);
  ctx.restore();

  ctx.save();
  ctx.translate(x, footY);
  ctx.scale(direction, 1);
  ctx.shadowColor = hexAlpha(glow, 0.65);
  ctx.shadowBlur = 15;

  ctx.fillStyle = hexAlpha(glow, 0.65);
  ctx.beginPath();
  const scarfWave = Math.sin(now * 0.008) * 5;
  if (player.pose === "air") {
    ctx.moveTo(-5, -47);
    ctx.quadraticCurveTo(-28, -56 + scarfWave, -38, -36 + scarfWave);
    ctx.lineTo(-21, -41);
    ctx.lineTo(-7, -38);
  } else if (player.pose === "climbing") {
    ctx.moveTo(-4, -46);
    ctx.quadraticCurveTo(-21, -39, -18, -21);
    ctx.lineTo(-4, -28);
  } else {
    ctx.moveTo(-5, -45);
    ctx.quadraticCurveTo(-22, -42 + scarfWave * 0.4, -28, -29 + scarfWave * 0.3);
    ctx.lineTo(-12, -31);
    ctx.lineTo(-5, -27);
  }
  ctx.closePath();
  ctx.fill();

  const hitTint = hurt > 0.25 ? "#fff4ef" : null;

  ctx.lineCap = "round";
  ctx.lineWidth = 8;
  if (player.pose === "air") {
    ctx.strokeStyle = hexAlpha("#d7e0de", 0.84);
    ctx.beginPath();
    ctx.moveTo(-1, -27);
    ctx.lineTo(13, -24);
    ctx.lineTo(17, -12);
    ctx.moveTo(-5, -27);
    ctx.lineTo(-15, -19);
    ctx.lineTo(-9, -9);
    ctx.stroke();
    ctx.strokeStyle = hexAlpha(accent, 0.9);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(12, -15);
    ctx.lineTo(20, -10);
    ctx.moveTo(-11, -12);
    ctx.lineTo(-13, -6);
    ctx.stroke();
  } else if (player.pose === "climbing") {
    ctx.strokeStyle = hexAlpha("#cbd9d5", 0.84);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-4, -28);
    ctx.lineTo(-11, -15);
    ctx.lineTo(-5, -5);
    ctx.moveTo(4, -28);
    ctx.lineTo(10, -17);
    ctx.lineTo(7, -8);
    ctx.stroke();
    ctx.fillStyle = hexAlpha(accent, 0.92);
    ctx.beginPath();
    ctx.arc(-4, -5, 3.5, 0, Math.PI * 2);
    ctx.arc(8, -8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = hexAlpha("#d6dfdc", 0.88);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-5, -27);
    ctx.lineTo(-8, -13);
    ctx.lineTo(-7, -1);
    ctx.moveTo(5, -27);
    ctx.lineTo(9, -13);
    ctx.lineTo(8, -1);
    ctx.stroke();
    ctx.strokeStyle = hexAlpha(accent, 0.95);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(-3, -2);
    ctx.moveTo(4, -2);
    ctx.lineTo(11, -2);
    ctx.stroke();
  }

  ctx.fillStyle = hitTint ?? hexAlpha("#151f25", 0.98);
  ctx.beginPath();
  ctx.moveTo(-11, -45);
  ctx.lineTo(8, -48);
  ctx.lineTo(14, -36);
  ctx.lineTo(10, -23);
  ctx.lineTo(-9, -23);
  ctx.lineTo(-14, -35);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = hexAlpha(accent, 0.85);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = hexAlpha(accent, 0.55);
  ctx.fillRect(-3, -42, 9, 2);
  ctx.fillRect(-8, -28, 18, 2.2);
  ctx.fillStyle = hexAlpha(glow, 0.9);
  ctx.beginPath();
  ctx.moveTo(0, -41);
  ctx.lineTo(5, -36);
  ctx.lineTo(0, -30);
  ctx.lineTo(-5, -36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hitTint ?? hexAlpha("#0f181d", 1);
  ctx.beginPath();
  ctx.arc(1, -55, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hexAlpha(accent, 0.9);
  ctx.beginPath();
  ctx.moveTo(-8, -58);
  ctx.lineTo(9, -59);
  ctx.lineTo(11, -53);
  ctx.lineTo(-8, -52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff7df";
  ctx.fillRect(1, -56, 8, 2.2);
  ctx.strokeStyle = hexAlpha(glow, 0.64);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(1, -55, 12.5, -2.6, 0.7);
  ctx.stroke();

  ctx.strokeStyle = hexAlpha(accent, 0.55);
  ctx.lineWidth = 4;
  const armSwing = player.pose === "air" ? 0.4 : 0;
  if (player.pose === "climbing") {
    ctx.beginPath();
    ctx.moveTo(-5, -42);
    ctx.lineTo(-14, -56);
    ctx.moveTo(6, -42);
    ctx.lineTo(14, -35);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(8, -41);
    ctx.lineTo(17, -31 - armSwing * 12);
    ctx.stroke();
  }

  const swing = Math.sin(flash * Math.PI) * 0.8;
  if (playerClass.attack_style === "blade") {
    ctx.save();
    ctx.rotate(-0.38 - swing * 0.7);
    const bladeGradient = ctx.createLinearGradient(10, -35, 48, -62);
    bladeGradient.addColorStop(0, hexAlpha(accent, 0.38));
    bladeGradient.addColorStop(0.6, accent);
    bladeGradient.addColorStop(1, "#f7fff9");
    ctx.fillStyle = bladeGradient;
    ctx.beginPath();
    ctx.moveTo(15, -35);
    ctx.lineTo(21, -39);
    ctx.lineTo(49, -72);
    ctx.lineTo(45, -62);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hexAlpha(glow, 0.8);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(17, -37);
    ctx.lineTo(16, -26);
    ctx.stroke();
    ctx.restore();
  } else if (playerClass.attack_style === "bow") {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(24, -36, 17, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = hexAlpha("#efffff", 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(31, -51);
    ctx.lineTo(31, -21);
    ctx.stroke();
    ctx.strokeStyle = hexAlpha(glow, 0.75);
    ctx.beginPath();
    ctx.moveTo(31, -36);
    ctx.lineTo(44, -36);
    ctx.stroke();
  } else if (playerClass.attack_style === "shuriken") {
    ctx.save();
    ctx.translate(22, -35);
    ctx.rotate(now * 0.012 + flash * 2);
    ctx.fillStyle = accent;
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else {
    const staffGlow = ctx.createRadialGradient(23, -62, 1, 23, -62, 16);
    staffGlow.addColorStop(0, "#fff");
    staffGlow.addColorStop(0.35, hexAlpha(accent, 0.86));
    staffGlow.addColorStop(1, hexAlpha(glow, 0));
    ctx.fillStyle = staffGlow;
    ctx.fillRect(7, -79, 32, 32);
    ctx.strokeStyle = hexAlpha(accent, 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, -68);
    ctx.lineTo(21, -20);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(21, -74);
    ctx.lineTo(27, -64);
    ctx.lineTo(21, -56);
    ctx.lineTo(15, -64);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
function drawAttackFx(
  ctx: CanvasRenderingContext2D,
  snapshot: GameSnapshot,
  effect: AttackFx,
  now: number,
): void {
  const age = now - effect.startedAt;
  const duration = effect.mode === "melee" ? 300 : 260;
  if (age < 0 || age > duration) return;
  const progress = clamp(age / duration, 0, 1);
  const scene = snapshot.scene;
  const player = snapshot.player;
  const px = player.x;
  const py = screenY(scene, player.y) - 38;
  const targetX = effect.targetX;
  const targetY = screenY(scene, effect.targetY);
  const accent = effect.accent;

  ctx.save();
  if (effect.mode === "melee") {
    const radius = snapshot.player_class.melee_reach;
    const startAngle = player.facing > 0 ? -1.15 : Math.PI - 0.85;
    const travel = player.facing > 0 ? 1.45 : -1.45;
    const current = startAngle + travel * progress;
    ctx.globalAlpha = (1 - progress) * 0.9;
    ctx.strokeStyle = accent;
    ctx.lineWidth = effect.style === "blade" ? 7 : 4;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(px, py, radius * (0.82 + progress * 0.18), startAngle, current, player.facing < 0);
    ctx.stroke();
    ctx.globalAlpha = (1 - progress) * 0.35;
    ctx.lineWidth = effect.style === "blade" ? 20 : 12;
    ctx.beginPath();
    ctx.arc(px, py, radius * 0.78, startAngle, current, player.facing < 0);
    ctx.stroke();
    if (!effect.miss) {
      const ringRadius = 8 + progress * 24;
      ctx.globalAlpha = (1 - progress) * 0.85;
      ctx.strokeStyle = effect.kill ? "#fff6d8" : accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(targetX, targetY, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    const chestX = px + player.facing * 18;
    const chestY = py - 2;
    const ease = 1 - Math.pow(1 - progress, 3);
    const x = chestX + (targetX - chestX) * ease;
    const y = chestY + (targetY - chestY) * ease;
    const trail = 0.45 + progress * 0.35;
    ctx.globalAlpha = 1 - progress * 0.75;
    ctx.strokeStyle = hexAlpha(accent, trail);
    ctx.lineWidth = 2;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(chestX + (targetX - chestX) * Math.max(0, ease - 0.25), chestY + (targetY - chestY) * Math.max(0, ease - 0.25));
    ctx.lineTo(x, y);
    ctx.stroke();

    if (effect.style === "bow") {
      ctx.strokeStyle = "#f9ffec";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - player.facing * 16, y);
      ctx.lineTo(x + player.facing * 6, y);
      ctx.stroke();
    } else if (effect.style === "shuriken") {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(progress * Math.PI * 5);
      ctx.fillStyle = accent;
      for (let i = 0; i < 4; i += 1) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(progress * 3);
      ctx.fillStyle = "#f9f4ff";
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (!effect.miss && progress > 0.65) {
      const impact = (progress - 0.65) / 0.35;
      ctx.globalAlpha = (1 - impact) * 0.9;
      ctx.strokeStyle = effect.kill ? "#fff9df" : accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(targetX, targetY, 6 + impact * 23, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawDamageFloats(
  ctx: CanvasRenderingContext2D,
  scene: SceneDefinition,
  floats: DamageFloat[],
  now: number,
): void {
  for (const float of floats) {
    const age = now - float.startedAt;
    if (age < 0 || age > 1050) continue;
    const progress = age / 1050;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress * 1.1);
    ctx.textAlign = "center";
    ctx.font = '700 16px "Bahnschrift", "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = float.color;
    ctx.shadowColor = hexAlpha(float.color, 0.85);
    ctx.shadowBlur = 10;
    ctx.fillText(float.text, float.x, screenY(scene, float.y) - progress * 42);
    ctx.restore();
  }
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, scene: SceneDefinition, now: number): void {
  ctx.clearRect(0, 0, scene.width, scene.height);
  drawSky(ctx, scene, now);
  drawFarCity(ctx, scene, now);
  drawSurfaces(ctx, scene, now);
  drawLadders(ctx, scene, now);
  drawSpawnRune(ctx, scene, now);

  const vignette = ctx.createRadialGradient(
    scene.width / 2,
    scene.height / 2,
    scene.width * 0.22,
    scene.width / 2,
    scene.height / 2,
    scene.width * 0.67,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(0.75, "rgba(1,4,6,0.18)");
  vignette.addColorStop(1, "rgba(1,4,6,0.62)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, scene.width, scene.height);

  const scan = ctx.createLinearGradient(0, 0, 0, scene.height);
  scan.addColorStop(0, "rgba(255,255,255,0.025)");
  scan.addColorStop(0.5, "rgba(255,255,255,0)");
  scan.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.fillStyle = scan;
  ctx.fillRect(0, 0, scene.width, scene.height);
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  snapshot: GameSnapshot,
  now: number,
  effects: AttackFx[],
  floats: DamageFloat[],
): void {
  drawBackdrop(ctx, snapshot.scene, now);

  for (const monster of snapshot.monsters) {
    drawMonster(ctx, snapshot.scene, monster, now, snapshot.time_ms);
  }

  drawPlayer(ctx, snapshot, now);

  for (const effect of effects) {
    drawAttackFx(ctx, snapshot, effect, now);
  }

  drawDamageFloats(ctx, snapshot.scene, floats, now);

  const front = snapshot.player.x + snapshot.player.facing * 18;
  ctx.save();
  ctx.globalAlpha = snapshot.attack_ready ? 0.26 : 0.1;
  ctx.fillStyle = snapshot.player_class.accent;
  ctx.beginPath();
  ctx.arc(front, screenY(snapshot.scene, snapshot.player.y) - 38, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paletteFor(scene: SceneDefinition): Palette {
  return scene.palette;
}
