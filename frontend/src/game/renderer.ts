import type {
  AttackEffect,
  CharacterState,
  FloatingText,
  GameState,
  MonsterState,
  Profession,
} from "../types";

const CLASS_COLORS: Record<string, { color: string; accent: string; glyph: string }> = {
  riftblade: { color: "#ffb15c", accent: "#ff6b4a", glyph: "刃" },
  stringwalker: { color: "#79e6c5", accent: "#55b7ff", glyph: "弦" },
  flyshuttle: { color: "#f5d86c", accent: "#ff9f43", glyph: "梭" },
  crystalwarden: { color: "#b8a1ff", accent: "#69d6ff", glyph: "晶" },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx: CanvasRenderingContext2D, state: GameState, now: number) {
  const { palette } = state;
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, palette.sky_top);
  sky.addColorStop(0.62, palette.sky_bottom);
  sky.addColorStop(1, palette.terrain);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);

  ctx.save();
  for (let index = 0; index < 52; index += 1) {
    const x = (index * 197 + 83) % 1280;
    const y = (index * 73 + 31) % 410;
    const pulse = 0.18 + 0.25 * (0.5 + Math.sin(now * 0.0012 + index) * 0.5);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = "#d6e8ff";
    ctx.fillRect(x, y, index % 7 === 0 ? 2 : 1, index % 7 === 0 ? 2 : 1);
  }
  ctx.restore();

  if (state.scene_id === "dusk_ruins") {
    drawDuskBackdrop(ctx, now);
  } else if (state.scene_id === "frost_spire") {
    drawFrostBackdrop(ctx, now);
  } else {
    drawEmberBackdrop(ctx, now);
  }
}

function drawDuskBackdrop(ctx: CanvasRenderingContext2D, now: number) {
  ctx.save();
  const glow = ctx.createRadialGradient(1012, 166, 12, 1012, 166, 180);
  glow.addColorStop(0, "rgba(255,193,123,.64)");
  glow.addColorStop(0.3, "rgba(235,133,92,.22)");
  glow.addColorStop(1, "rgba(222,111,77,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(800, 0, 430, 370);
  ctx.fillStyle = "rgba(255,188,119,.54)";
  ctx.beginPath();
  ctx.arc(1012, 166, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,212,162,.16)";
  ctx.lineWidth = 1.5;
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.beginPath();
    ctx.arc(1012, 166, 112 + ring * 20 + Math.sin(now * 0.0004 + ring) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(10,14,28,.46)";
  for (let index = 0; index < 13; index += 1) {
    const width = 35 + ((index * 47) % 74);
    const height = 120 + ((index * 67) % 190);
    const x = index * 105 - 28;
    ctx.fillRect(x, 454 - height, width, height);
    if (index % 3 === 0) {
      ctx.fillRect(x + width * 0.36, 454 - height - 38, 8, 38);
    }
  }

  ctx.fillStyle = "rgba(23,29,46,.76)";
  ctx.beginPath();
  ctx.moveTo(0, 506);
  ctx.lineTo(112, 436);
  ctx.lineTo(232, 500);
  ctx.lineTo(372, 404);
  ctx.lineTo(514, 496);
  ctx.lineTo(676, 430);
  ctx.lineTo(830, 510);
  ctx.lineTo(992, 418);
  ctx.lineTo(1150, 488);
  ctx.lineTo(1280, 448);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.13;
  ctx.fillStyle = "#f5b987";
  ctx.beginPath();
  ctx.ellipse(410, 236, 210, 13, -0.1, 0, Math.PI * 2);
  ctx.ellipse(770, 304, 260, 9, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFrostBackdrop(ctx: CanvasRenderingContext2D, now: number) {
  ctx.save();
  const moon = ctx.createRadialGradient(196, 138, 4, 196, 138, 120);
  moon.addColorStop(0, "rgba(214,249,255,.72)");
  moon.addColorStop(0.26, "rgba(127,226,246,.28)");
  moon.addColorStop(1, "rgba(107,201,228,0)");
  ctx.fillStyle = moon;
  ctx.fillRect(30, 0, 340, 310);
  ctx.fillStyle = "rgba(213,247,255,.52)";
  ctx.beginPath();
  ctx.arc(196, 138, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = "screen";
  for (let band = 0; band < 4; band += 1) {
    const drift = Math.sin(now * 0.00035 + band * 1.7) * 28;
    const gradient = ctx.createLinearGradient(480 + drift, 20, 900 + drift, 340);
    gradient.addColorStop(0, "rgba(96,229,207,0)");
    gradient.addColorStop(0.45, band % 2 ? "rgba(92,210,255,.11)" : "rgba(118,255,213,.12)");
    gradient.addColorStop(1, "rgba(85,160,255,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(420 + band * 120 + drift, -20);
    ctx.bezierCurveTo(640 + band * 60, 100, 510 + band * 85, 220, 850 + band * 70, 410);
    ctx.lineTo(1040 + band * 50, 410);
    ctx.bezierCurveTo(760 + band * 50, 190, 890 + band * 55, 80, 720 + band * 110, -20);
    ctx.closePath();
    ctx.fill();
  }

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(11,32,47,.64)";
  ctx.beginPath();
  ctx.moveTo(0, 438);
  ctx.lineTo(164, 292);
  ctx.lineTo(320, 438);
  ctx.lineTo(472, 214);
  ctx.lineTo(640, 428);
  ctx.lineTo(802, 304);
  ctx.lineTo(1014, 452);
  ctx.lineTo(1192, 260);
  ctx.lineTo(1280, 360);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(151,223,235,.16)";
  ctx.beginPath();
  ctx.moveTo(472, 214);
  ctx.lineTo(544, 302);
  ctx.lineTo(490, 286);
  ctx.lineTo(450, 354);
  ctx.lineTo(390, 390);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEmberBackdrop(ctx: CanvasRenderingContext2D, now: number) {
  ctx.save();
  const furnace = ctx.createRadialGradient(1018, 288, 16, 1018, 288, 310);
  furnace.addColorStop(0, "rgba(255,146,78,.48)");
  furnace.addColorStop(0.32, "rgba(255,91,45,.18)");
  furnace.addColorStop(1, "rgba(174,44,31,0)");
  ctx.fillStyle = furnace;
  ctx.fillRect(670, 0, 610, 620);

  ctx.fillStyle = "rgba(11,8,15,.66)";
  for (let index = 0; index < 8; index += 1) {
    const x = index * 162 - 24;
    const width = 58 + ((index * 31) % 48);
    const height = 180 + ((index * 83) % 180);
    ctx.fillRect(x, 510 - height, width, height);
    ctx.fillRect(x + width * 0.42, 510 - height - 42, 13, 42);
  }

  ctx.strokeStyle = "rgba(255,157,94,.12)";
  ctx.lineWidth = 2;
  for (let pipe = 0; pipe < 6; pipe += 1) {
    const y = 320 + pipe * 48;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(330 + pipe * 28, y);
    ctx.lineTo(370 + pipe * 28, y - 20);
    ctx.lineTo(620, y - 20);
    ctx.stroke();
  }

  const beat = 0.06 + Math.sin(now * 0.0022) * 0.018;
  ctx.globalAlpha = beat;
  ctx.fillStyle = "#ffb066";
  ctx.fillRect(938, 196, 156, 194);
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = "#ffd39b";
  ctx.fillRect(960, 226, 112, 106);
  ctx.restore();
}

function drawPlatforms(ctx: CanvasRenderingContext2D, state: GameState, now: number) {
  const { palette } = state;
  const platforms = [...state.platforms].sort((a, b) => a.y - b.y);
  for (const platform of platforms) {
    ctx.save();
    if (platform.kind === "ground") {
      const body = ctx.createLinearGradient(0, platform.y, 0, 720);
      body.addColorStop(0, palette.terrain_light);
      body.addColorStop(0.08, palette.terrain);
      body.addColorStop(1, "#06090e");
      ctx.fillStyle = body;
      ctx.fillRect(platform.x, platform.y, platform.width, platform.height);

      ctx.fillStyle = "rgba(255,255,255,.10)";
      ctx.fillRect(platform.x, platform.y, platform.width, 2);
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = 0.22 + Math.sin(now * 0.0013) * 0.04;
      ctx.fillRect(platform.x, platform.y + 2, platform.width, 1);
      ctx.globalAlpha = 1;

      ctx.strokeStyle = "rgba(255,255,255,.045)";
      ctx.lineWidth = 1;
      for (let y = platform.y + 24; y < 720; y += 25) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(1280, y);
        ctx.stroke();
      }
      for (let x = 18; x < 1280; x += 86) {
        ctx.beginPath();
        ctx.moveTo(x, platform.y + 3);
        ctx.lineTo(x - 14, 720);
        ctx.stroke();
      }
    } else {
      ctx.shadowColor = "rgba(0,0,0,.5)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      const body = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.height + 20);
      body.addColorStop(0, palette.terrain_light);
      body.addColorStop(0.18, palette.terrain);
      body.addColorStop(1, "rgba(5,8,12,.25)");
      ctx.fillStyle = body;
      roundedRect(ctx, platform.x, platform.y, platform.width, platform.height + 10, 3);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.fillStyle = palette.terrain_light;
      ctx.fillRect(platform.x + 2, platform.y, platform.width - 4, 3);
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = 0.62;
      ctx.fillRect(platform.x + 2, platform.y + 3, platform.width - 4, 1);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = `${palette.terrain_light}55`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(platform.x + 2, platform.y + platform.height - 1);
      ctx.lineTo(platform.x + platform.width - 2, platform.y + platform.height - 1);
      ctx.stroke();

      ctx.fillStyle = "rgba(4,7,11,.36)";
      for (let x = platform.x + 18; x < platform.x + platform.width - 10; x += 34) {
        ctx.fillRect(x, platform.y + platform.height + 4, 3, 12);
      }
    }
    ctx.restore();
  }
}

function drawLadders(ctx: CanvasRenderingContext2D, state: GameState, now: number) {
  for (const ladder of state.ladders) {
    ctx.save();
    const glow = 0.12 + Math.sin(now * 0.0018 + ladder.x) * 0.03;
    ctx.globalAlpha = glow;
    ctx.strokeStyle = state.palette.accent;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(ladder.x + 5, ladder.y);
    ctx.lineTo(ladder.x + 5, ladder.y + ladder.height);
    ctx.moveTo(ladder.x + ladder.width - 5, ladder.y);
    ctx.lineTo(ladder.x + ladder.width - 5, ladder.y + ladder.height);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(182,203,220,.48)";
    ctx.lineWidth = 2.5;
    for (const railX of [ladder.x + 5, ladder.x + ladder.width - 5]) {
      ctx.beginPath();
      ctx.moveTo(railX, ladder.y);
      ctx.lineTo(railX, ladder.y + ladder.height);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(174,196,215,.36)";
    ctx.lineWidth = 1.5;
    for (let y = ladder.y + 9; y < ladder.y + ladder.height; y += 14) {
      ctx.beginPath();
      ctx.moveTo(ladder.x + 6, y);
      ctx.lineTo(ladder.x + ladder.width - 6, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawWalls(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const wall of state.walls) {
    ctx.save();
    const gradient = ctx.createLinearGradient(wall.x, 0, wall.x + wall.width, 0);
    gradient.addColorStop(0, "#0c1118");
    gradient.addColorStop(0.5, state.palette.terrain_light);
    gradient.addColorStop(1, "#0a0d13");
    ctx.fillStyle = gradient;
    ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
    ctx.fillStyle = "rgba(255,255,255,.12)";
    ctx.fillRect(wall.x + 2, wall.y, wall.width - 4, 2);
    ctx.fillStyle = "rgba(0,0,0,.22)";
    for (let y = wall.y + 12; y < wall.y + wall.height - 8; y += 17) {
      ctx.fillRect(wall.x + 4, y, wall.width - 8, 2);
    }
    ctx.strokeStyle = "rgba(255,168,92,.18)";
    ctx.lineWidth = 1;
    ctx.strokeRect(wall.x + 0.5, wall.y + 0.5, wall.width - 1, wall.height - 1);
    ctx.restore();
  }
}

function drawAmbient(ctx: CanvasRenderingContext2D, state: GameState, now: number) {
  const isFrost = state.palette.ambient === "snow";
  const isEmber = state.palette.ambient === "embers";
  ctx.save();
  for (let index = 0; index < 42; index += 1) {
    let x: number;
    let y: number;
    let size: number;
    if (isFrost) {
      x = (index * 173 + now * 0.006 * (12 + (index % 4))) % 1280;
      y = (index * 117 + now * 0.018 * (16 + (index % 5))) % 700;
      size = 1 + (index % 3);
      ctx.fillStyle = `rgba(209,243,255,${0.14 + (index % 5) * 0.035})`;
    } else if (isEmber) {
      x = (index * 199 + Math.sin(now * 0.0007 + index) * 34) % 1280;
      y = 706 - ((index * 79 + now * 0.033 * (8 + (index % 6))) % 700);
      size = 1 + (index % 3);
      ctx.fillStyle = index % 3 === 0 ? "rgba(255,197,115,.48)" : "rgba(255,111,66,.28)";
    } else {
      x = (index * 181 + Math.sin(now * 0.0004 + index * 2) * 40) % 1280;
      y = 680 - ((index * 101 + now * 0.012 * (7 + (index % 5))) % 650);
      size = 0.8 + (index % 3) * 0.45;
      ctx.fillStyle = `rgba(255,176,109,${0.1 + (index % 4) * 0.035})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMonster(ctx: CanvasRenderingContext2D, monster: MonsterState, now: number) {
  const cx = monster.x + monster.width / 2;
  const feet = monster.y + monster.height;
  const bob = monster.alive ? Math.sin(now * 0.003 + monster.x * 0.03) * 1.2 : 0;

  ctx.save();
  if (!monster.alive) {
    ctx.globalAlpha = 0.26;
  }
  ctx.translate(cx, feet + bob);
  ctx.scale(monster.facing, 1);

  ctx.save();
  ctx.scale(1, 0.24);
  const shadow = ctx.createRadialGradient(0, 0, 1, 0, 0, monster.width * 0.72);
  shadow.addColorStop(0, "rgba(0,0,0,.58)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(0, 0, monster.width * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const w = monster.width;
  const h = monster.height;
  if (monster.kind === "hound") {
    ctx.fillStyle = "#2b2f3c";
    ctx.strokeStyle = "#ff765d";
    ctx.lineWidth = 1.5;
    roundedRect(ctx, -w * 0.35, -h * 0.54, w * 0.7, h * 0.36, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#353a48";
    for (const legX of [-w * 0.22, w * 0.17]) {
      ctx.fillRect(legX, -h * 0.22, 5, h * 0.24);
    }
    ctx.fillStyle = "#272932";
    ctx.beginPath();
    ctx.moveTo(w * 0.22, -h * 0.62);
    ctx.lineTo(w * 0.5, -h * 0.78);
    ctx.lineTo(w * 0.45, -h * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ff7e62";
    ctx.beginPath();
    ctx.arc(w * 0.39, -h * 0.58, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#3b3030";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, -h * 0.5);
    ctx.quadraticCurveTo(-w * 0.55, -h * 0.78, -w * 0.48, -h * 0.36);
    ctx.stroke();
  } else if (monster.kind === "stalker") {
    const float = monster.alive ? Math.sin(now * 0.004 + monster.x) * 3 : 0;
    ctx.translate(0, float);
    ctx.fillStyle = "rgba(52,48,76,.96)";
    ctx.strokeStyle = "rgba(255,105,88,.54)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.quadraticCurveTo(w * 0.65, -h * 0.82, w * 0.45, -h * 0.12);
    ctx.lineTo(w * 0.26, -h * 0.24);
    ctx.lineTo(w * 0.14, -h * 0.04);
    ctx.lineTo(-w * 0.03, -h * 0.22);
    ctx.lineTo(-w * 0.21, -h * 0.02);
    ctx.lineTo(-w * 0.38, -h * 0.18);
    ctx.quadraticCurveTo(-w * 0.58, -h * 0.56, 0, -h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ff725e";
    ctx.shadowColor = "#ff5e54";
    ctx.shadowBlur = 8;
    ctx.fillRect(-8, -h * 0.72, 4, 2);
    ctx.fillRect(5, -h * 0.72, 4, 2);
    ctx.shadowBlur = 0;
  } else if (monster.kind === "sentinel" || monster.kind === "warden") {
    ctx.fillStyle = "#2c3441";
    ctx.strokeStyle = monster.kind === "warden" ? "#8bb5ff" : "#d77a59";
    ctx.lineWidth = 1.5;
    roundedRect(ctx, -w * 0.34, -h * 0.9, w * 0.68, h * 0.74, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#262b33";
    ctx.fillRect(-w * 0.34, -h * 0.2, w * 0.68, h * 0.16);
    ctx.fillStyle = monster.kind === "warden" ? "#72d9ff" : "#ff805b";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, -h * 0.62, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(207,226,239,.32)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, -h * 0.32);
    ctx.lineTo(w * 0.22, -h * 0.32);
    ctx.stroke();
    ctx.fillStyle = "#11151b";
    ctx.fillRect(-w * 0.27, -h * 0.04, w * 0.18, h * 0.1);
    ctx.fillRect(w * 0.09, -h * 0.04, w * 0.18, h * 0.1);
  } else {
    ctx.fillStyle = "#3a3543";
    ctx.strokeStyle = "#d36d4f";
    ctx.lineWidth = 1.5;
    roundedRect(ctx, -w * 0.44, -h * 0.78, w * 0.88, h * 0.66, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#15181e";
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ff835d";
    ctx.fillRect(-8, -h * 0.84, 16, 3);
    ctx.fillStyle = "#15181e";
    ctx.fillRect(-w * 0.37, -h * 0.1, w * 0.24, h * 0.1);
    ctx.fillRect(w * 0.13, -h * 0.1, w * 0.24, h * 0.1);
    ctx.strokeStyle = "rgba(255,164,107,.35)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.25, -h * 0.54);
    ctx.lineTo(w * 0.25, -h * 0.54);
    ctx.stroke();
  }
  ctx.restore();

  if (!monster.alive) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = "#ff8871";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 7, monster.y + 6);
    ctx.lineTo(cx + 7, monster.y + 20);
    ctx.moveTo(cx + 7, monster.y + 6);
    ctx.lineTo(cx - 7, monster.y + 20);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const ratio = clamp(monster.hp / monster.max_hp, 0, 1);
  const barWidth = Math.max(48, monster.width + 12);
  const barX = cx - barWidth / 2;
  const barY = monster.y - 22;
  ctx.save();
  ctx.fillStyle = "rgba(4,7,11,.84)";
  roundedRect(ctx, barX - 1, barY - 1, barWidth + 2, 7, 2);
  ctx.fill();
  const health = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  health.addColorStop(0, "#ff9c63");
  health.addColorStop(1, "#ff5361");
  ctx.fillStyle = health;
  roundedRect(ctx, barX, barY, barWidth * ratio, 5, 1.5);
  ctx.fill();
  ctx.fillStyle = "rgba(227,237,246,.64)";
  ctx.font = '600 9px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(monster.name, barX, barY - 4);
  ctx.fillStyle = "rgba(255,255,255,.68)";
  ctx.textAlign = "right";
  ctx.fillText(`${Math.ceil(monster.hp)}`, barX + barWidth, barY - 4);
  ctx.restore();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  character: CharacterState,
  state: GameState,
  profession: Profession | undefined,
  heldKeys: readonly string[],
  now: number,
) {
  const visual = CLASS_COLORS[character.profession_id] ?? CLASS_COLORS.riftblade;
  const color = profession?.color ?? visual.color;
  const accent = profession?.accent ?? visual.accent;
  const cx = character.x + character.width / 2;
  const feet = character.y + character.height;
  const moving = heldKeys.includes("left") || heldKeys.includes("right");
  const walkPhase = Math.sin(now * 0.016);
  const idleBob = character.pose === "standing" ? Math.sin(now * 0.0035) * 1.1 : 0;
  const climbPhase = Math.sin(now * 0.011);

  ctx.save();
  const shadow = ctx.createRadialGradient(cx, feet, 2, cx, feet, 27);
  shadow.addColorStop(0, "rgba(0,0,0,.52)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(cx, feet + 2, 25, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = character.alive ? 1 : 0.56;
  ctx.translate(cx, feet + idleBob + (character.pose === "climbing" ? climbPhase * 1.5 : 0));
  ctx.scale(character.facing * 1.12, 1.12);
  ctx.strokeStyle = `${accent}77`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 1, 22, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.lineTo(20, -4);
  ctx.lineTo(20, 4);
  ctx.closePath();
  ctx.fill();

  const glow = ctx.createRadialGradient(0, -30, 2, 0, -30, 42);
  glow.addColorStop(0, `${color}66`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(-46, -75, 92, 90);

  if (character.pose === "climbing") {
    ctx.strokeStyle = "#131820";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7, -21);
    ctx.lineTo(-8, -4);
    ctx.lineTo(-12, 1);
    ctx.moveTo(7, -21);
    ctx.lineTo(9, -8);
    ctx.lineTo(5, 1);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, -42);
    ctx.lineTo(-17, -55);
    ctx.moveTo(10, -42);
    ctx.lineTo(17, -56);
    ctx.stroke();
    ctx.strokeStyle = `${accent}88`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -31, 19, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const legLift = moving ? walkPhase * 4 : 0;
    ctx.strokeStyle = "#10151c";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    if (character.pose === "air") {
      ctx.beginPath();
      ctx.moveTo(-6, -20);
      ctx.lineTo(-13, -8);
      ctx.lineTo(-5, -2);
      ctx.moveTo(6, -20);
      ctx.lineTo(13, -12);
      ctx.lineTo(18, -4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-6, -21);
      ctx.lineTo(-7 + legLift, -2);
      ctx.moveTo(6, -21);
      ctx.lineTo(7 - legLift, -2);
      ctx.stroke();
    }
  }

  ctx.fillStyle = `${accent}34`;
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.bezierCurveTo(-18, -38, -27, -25, -34 - (moving ? walkPhase * 3 : 0), -12);
  ctx.lineTo(-20, -18);
  ctx.bezierCurveTo(-13, -25, -8, -33, 0, -45);
  ctx.fill();

  ctx.fillStyle = "#202b39";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, -45);
  ctx.lineTo(10, -45);
  ctx.lineTo(14, -27);
  ctx.lineTo(8, -18);
  ctx.lineTo(-8, -18);
  ctx.lineTo(-14, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-9, -41);
  ctx.lineTo(5, -41);
  ctx.lineTo(9, -35);
  ctx.lineTo(-8, -35);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#0f151d";
  ctx.strokeStyle = `${color}aa`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(1, -52, 8.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.fillRect(3, -54, 6, 2.4);
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#11171f";
  ctx.fillRect(-13, -39, 5, 13);
  ctx.fillRect(8, -39, 5, 13);

  drawWeapon(ctx, character.profession_id, color, accent, character.pose, moving ? walkPhase : 0, character.attack_mode);
  ctx.fillStyle = `${color}cc`;
  ctx.font = '700 7px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(visual.glyph, 0, -25);
  ctx.restore();

  const barWidth = 52;
  const barX = cx - barWidth / 2;
  const barY = character.y - 13;
  ctx.save();
  ctx.fillStyle = "rgba(4,8,12,.72)";
  roundedRect(ctx, barX - 1, barY - 1, barWidth + 2, 5, 2);
  ctx.fill();
  ctx.fillStyle = character.hp > 35 ? color : "#ff5965";
  roundedRect(ctx, barX, barY, barWidth * clamp(character.hp / character.max_hp, 0, 1), 3, 1.5);
  ctx.fill();
  ctx.restore();

  if (state.contact_active && character.alive) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,66,82,${0.34 + Math.sin(now * 0.018) * 0.22})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(0.5, 0.5, 1279, 719);
    ctx.restore();
  }
}

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  professionId: string,
  color: string,
  accent: string,
  pose: CharacterState["pose"],
  walkPhase: number,
  attackMode: "melee" | "ranged",
) {
  ctx.save();
  ctx.lineCap = "round";
  const armY = pose === "climbing" ? -46 : -37;
  if (professionId === "riftblade") {
    ctx.strokeStyle = "#dbe5ee";
    ctx.lineWidth = 4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(9, armY);
    ctx.lineTo(35, -54);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(11, armY);
    ctx.lineTo(37, -55);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#111820";
    ctx.beginPath();
    ctx.moveTo(21, -47);
    ctx.lineTo(26, -51);
    ctx.lineTo(25, -43);
    ctx.closePath();
    ctx.fill();
  } else if (professionId === "stringwalker") {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(21, -36, 14, -Math.PI * 0.52, Math.PI * 0.52);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(221,245,240,.82)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(20, -49);
    ctx.lineTo(18 + walkPhase, -23);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-6, armY, 12, 3);
  } else if (professionId === "flyshuttle") {
    ctx.fillStyle = "#111820";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    roundedRect(ctx, 6, -47, 23, 8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(12, -45, 13, 2);
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8;
    ctx.fillRect(28, -45, 5, 4);
    ctx.shadowBlur = 0;
  } else {
    ctx.strokeStyle = "#d8cbff";
    ctx.lineWidth = 2.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(17, -22);
    ctx.lineTo(24, -57);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(24, -57);
    ctx.lineTo(31, -68);
    ctx.lineTo(27, -55);
    ctx.lineTo(20, -57);
    ctx.closePath();
    ctx.fill();
  }

  if (attackMode === "ranged" && professionId !== "riftblade") {
    ctx.fillStyle = `${color}66`;
    ctx.fillRect(19, armY + 1, 2, 2);
  }
  ctx.restore();
}

function drawAttackEffect(ctx: CanvasRenderingContext2D, effect: AttackEffect, state: GameState, now: number) {
  const duration = Math.max(1, effect.expires_ms - effect.created_ms);
  const progress = clamp((state.time_ms - effect.created_ms) / duration, 0, 1);
  const fade = 1 - progress;
  const pulse = 0.78 + Math.sin(now * 0.03) * 0.22;
  const character = state.character;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (effect.mode === "melee") {
    const startX = character.x + character.width / 2;
    const sweep = effect.width * (0.48 + progress * 0.52);
    const direction = effect.facing;
    const top = effect.y + 3;
    const bottom = effect.y + effect.height - 3;
    const gradient = ctx.createLinearGradient(startX, effect.y, startX + effect.width * direction, effect.y);
    gradient.addColorStop(0, "rgba(255,255,255,0)");
    gradient.addColorStop(0.55, `${effect.color}5c`);
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.globalAlpha = fade * 0.8;
    ctx.beginPath();
    ctx.moveTo(startX, (top + bottom) / 2);
    ctx.lineTo(startX + sweep * direction, top);
    ctx.quadraticCurveTo(startX + effect.width * direction * 0.88, (top + bottom) / 2, startX + sweep * direction, bottom);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = effect.color;
    ctx.globalAlpha = fade * pulse;
    ctx.lineWidth = 7 - progress * 5;
    ctx.beginPath();
    ctx.moveTo(startX + 4 * direction, top + 10);
    ctx.quadraticCurveTo(startX + sweep * direction * 0.88, top - 12, startX + effect.width * direction * 0.82, (top + bottom) / 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.8)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    const originX = effect.facing === 1 ? character.x + character.width : character.x;
    const endX = effect.facing === 1 ? effect.x + effect.width : effect.x;
    const y = effect.y + effect.height / 2;
    const beam = ctx.createLinearGradient(originX, 0, endX, 0);
    beam.addColorStop(0, `${effect.color}00`);
    beam.addColorStop(0.2, `${effect.color}8f`);
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = fade;
    ctx.fillStyle = beam;
    ctx.fillRect(Math.min(originX, endX), y - 2.5, Math.abs(endX - originX), 5);
    ctx.fillStyle = `${effect.color}44`;
    ctx.fillRect(Math.min(originX, endX), y - 8, Math.abs(endX - originX), 16);
    ctx.strokeStyle = "rgba(255,255,255,.74)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(originX, y);
    ctx.lineTo(endX, y);
    ctx.stroke();
    if (effect.hit) {
      ctx.fillStyle = effect.color;
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(endX, y, 7 + progress * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFloatingText(ctx: CanvasRenderingContext2D, item: FloatingText, state: GameState) {
  const duration = Math.max(1, item.expires_ms - item.created_ms);
  const progress = clamp((state.time_ms - item.created_ms) / duration, 0, 1);
  const y = item.y - progress * 34;
  ctx.save();
  ctx.globalAlpha = 1 - progress;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = item.kind === "kill" ? '800 19px "Microsoft YaHei", sans-serif' : '800 17px "Bahnschrift", "Microsoft YaHei", sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(5,7,11,.88)";
  ctx.strokeText(item.text, item.x, y);
  ctx.fillStyle = item.color;
  ctx.shadowColor = item.color;
  ctx.shadowBlur = item.kind === "contact" ? 16 : 8;
  ctx.fillText(item.text, item.x, y);
  ctx.restore();
}

function drawFilmTreatment(ctx: CanvasRenderingContext2D, state: GameState) {
  ctx.save();
  const vignette = ctx.createRadialGradient(640, 350, 260, 640, 350, 760);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(0.72, "rgba(0,0,0,.08)");
  vignette.addColorStop(1, "rgba(0,0,0,.58)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 1280, 720);

  const lower = ctx.createLinearGradient(0, 610, 0, 720);
  lower.addColorStop(0, "rgba(0,0,0,0)");
  lower.addColorStop(1, "rgba(0,0,0,.28)");
  ctx.fillStyle = lower;
  ctx.fillRect(0, 600, 1280, 120);

  ctx.strokeStyle = `${state.palette.accent}24`;
  ctx.lineWidth = 1;
  ctx.strokeRect(18.5, 18.5, 1243, 683);
  ctx.fillStyle = `${state.palette.accent}88`;
  ctx.fillRect(18, 18, 56, 2);
  ctx.fillRect(18, 18, 2, 56);
  ctx.fillRect(1206, 700, 56, 2);
  ctx.fillRect(1262, 646, 2, 56);
  ctx.restore();
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  profession: Profession | undefined,
  heldKeys: readonly string[],
  now: number,
) {
  ctx.clearRect(0, 0, 1280, 720);
  drawBackdrop(ctx, state, now);
  drawAmbient(ctx, state, now);
  drawLadders(ctx, state, now);
  drawPlatforms(ctx, state, now);
  drawWalls(ctx, state);

  for (const monster of [...state.monsters].sort((a, b) => a.y - b.y)) {
    drawMonster(ctx, monster, now);
  }

  drawCharacter(ctx, state.character, state, profession, heldKeys, now);
  for (const effect of state.attack_effects) {
    drawAttackEffect(ctx, effect, state, now);
  }
  for (const item of state.floating_texts) {
    drawFloatingText(ctx, item, state);
  }
  drawFilmTreatment(ctx, state);
}