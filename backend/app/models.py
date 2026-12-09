from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Pose = Literal["standing", "air", "climbing"]
AttackMode = Literal["melee", "ranged"]
AttackStyle = Literal["blade", "bow", "shuriken", "crystal"]
EventType = Literal[
    "attack_hit",
    "attack_miss",
    "attack_kill",
    "contact_damage",
    "player_down",
    "scene_reset",
    "class_switch",
]


class KeyState(BaseModel):
    left: bool = False
    right: bool = False
    up: bool = False
    down: bool = False
    jump: bool = False
    attack: bool = False

    @property
    def held(self) -> list[str]:
        names: list[str] = []
        for field in ("left", "right", "up", "down", "jump", "attack"):
            if getattr(self, field):
                names.append(field)
        return names


class PlayerClass(BaseModel):
    id: str
    name: str
    romanized: str
    epithet: str
    description: str
    archetype: Literal["melee", "ranged"]
    attack_style: AttackStyle
    accent: str
    glow: str
    melee_reach: float
    ranged_reach: float
    melee_height: float = 70.0
    ranged_height: float = 72.0
    max_hp: float = 100.0
    move_speed: float = 8.0
    jump_velocity: float = 24.0
    gravity: float = 2.0
    climb_speed: float = 4.0
    melee_damage: float = 10.0
    ranged_damage: float = 7.0
    attack_cooldown_ms: int = 250
    body_width: float = 32.0
    body_height: float = 56.0
    signature: str


class Palette(BaseModel):
    sky_top: str
    sky_bottom: str
    horizon: str
    haze: str
    ground: str
    ground_edge: str
    platform: str
    platform_edge: str
    accent: str
    accent_soft: str
    ink: str
    far: str
    mid: str
    particle: str


class Surface(BaseModel):
    id: str
    name: str
    x: float
    y: float
    width: float
    height: float = 26.0
    kind: Literal["ground", "platform"] = "ground"


class Ladder(BaseModel):
    id: str
    name: str
    x: float
    top: float
    bottom: float
    width: float = 40.0


class MonsterSpawn(BaseModel):
    id: str
    name: str
    archetype: Literal["hound", "brute", "wisp", "sentinel"]
    x: float
    surface_id: str
    max_hp: float = 24.0
    speed: float = 2.0
    patrol_radius: float = 64.0
    facing: Literal[-1, 1] = -1
    tint: str = "#d26d5f"


class SceneDefinition(BaseModel):
    id: str
    chapter: str
    name: str
    subtitle: str
    description: str
    width: float = 1200.0
    height: float = 680.0
    spawn_x: float
    spawn_surface_id: str
    palette: Palette
    surfaces: list[Surface]
    ladders: list[Ladder]
    monsters: list[MonsterSpawn]
    lore: list[str] = Field(default_factory=list)


class MonsterState(BaseModel):
    id: str
    name: str
    archetype: Literal["hound", "brute", "wisp", "sentinel"]
    x: float
    y: float
    facing: Literal[-1, 1]
    dir: Literal[-1, 1]
    hp: float
    max_hp: float
    alive: bool = True
    speed: float
    patrol_radius: float
    patrol_left: float
    patrol_right: float
    surface_id: str
    home_x: float
    width: float = 40.0
    height: float = 38.0
    tint: str
    last_hit_at_ms: int | None = None


class PlayerState(BaseModel):
    x: float
    y: float
    vy: float = 0.0
    facing: Literal[-1, 1] = 1
    hp: float = 100.0
    max_hp: float = 100.0
    alive: bool = True
    grounded: bool = False
    climbing: bool = False
    ladder_id: str | None = None
    pose: Pose = "standing"
    surface_id: str | None = None
    attack_flash: float = 0.0
    hurt_flash: float = 0.0


class GameStats(BaseModel):
    attacks: int = 0
    hits: int = 0
    misses: int = 0
    kills: int = 0
    contact_ticks: int = 0
    damage_dealt: float = 0.0
    damage_taken: float = 0.0


class GameEvent(BaseModel):
    id: int
    time_ms: int
    type: EventType
    message: str
    damage: float | None = None
    target_id: str | None = None
    target_name: str | None = None
    mode: AttackMode | None = None
    x: float | None = None
    y: float | None = None
    tone: Literal["hit", "miss", "kill", "danger", "system"] = "system"


class PlayerSnapshot(PlayerState):
    attack_cooldown_remaining_ms: int = 0


class WorldSnapshot(BaseModel):
    fixed_step_ms: int = 50
    contact_damage_per_second: float = 10.0
    gravity_per_step: float = 2.0
    move_per_step: float = 8.0
    jump_velocity: float = 24.0
    climb_per_step: float = 4.0
    melee_damage: float = 10.0
    ranged_damage: float = 7.0
    melee_lockout_ms: int = 1000


class GameSnapshot(BaseModel):
    game_id: str
    scene: SceneDefinition
    player_class: PlayerClass
    player: PlayerSnapshot
    monsters: list[MonsterState]
    stats: GameStats
    events: list[GameEvent]
    step_index: int
    time_ms: int
    keys: KeyState
    pressed_labels: list[str]
    world: WorldSnapshot
    attack_ready: bool
    contact_active: bool
    deterministic_seed: int = 0


class CreateGameRequest(BaseModel):
    class_id: str = "riftblade"
    scene_id: str = "ember-frontier"


class StepRequest(BaseModel):
    keys: KeyState = Field(default_factory=KeyState)


class ResetRequest(BaseModel):
    class_id: str | None = None
    scene_id: str | None = None


class SimulateStep(BaseModel):
    steps: int = Field(default=1, ge=1, le=5000)
    keys: KeyState = Field(default_factory=KeyState)


class SimulateRequest(BaseModel):
    class_id: str = "riftblade"
    scene_id: str = "ember-frontier"
    script: list[SimulateStep]


class CatalogResponse(BaseModel):
    classes: list[PlayerClass]
    scenes: list[SceneDefinition]


class HealthResponse(BaseModel):
    status: str
    version: str
    engine: str
