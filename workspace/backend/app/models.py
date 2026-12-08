from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


InputKey = Literal["left", "right", "up", "down", "jump", "attack"]
AttackType = Literal["melee", "ranged"]
AttackResult = Literal["hit", "miss", "kill"]
Pose = Literal["standing", "airborne", "climbing"]


class PlatformDefinition(BaseModel):
    id: str
    x: float
    y: float
    width: float
    height: float = 24.0
    kind: Literal["ground", "one_way"] = "one_way"
    label: str | None = None


class LadderDefinition(BaseModel):
    id: str
    x: float
    bottom: float
    top: float
    width: float = 32.0


class SpawnPoint(BaseModel):
    x: float
    y: float
    facing: Literal[-1, 1] = 1


class MonsterDefinition(BaseModel):
    id: str
    name: str
    kind: str
    x: float
    y: float
    width: float = 42.0
    height: float = 48.0
    max_health: int = 30


class SceneTheme(BaseModel):
    sky_top: str
    sky_bottom: str
    horizon: str
    accent: str
    particle: str


class SceneDefinition(BaseModel):
    id: str
    name: str
    subtitle: str
    description: str
    difficulty: int = Field(ge=1, le=5)
    world_width: float = 1280.0
    world_height: float = 720.0
    spawn: SpawnPoint
    platforms: list[PlatformDefinition]
    ladders: list[LadderDefinition]
    monsters: list[MonsterDefinition]
    theme: SceneTheme


class ProfessionDefinition(BaseModel):
    id: str
    name: str
    code: str
    role: str
    description: str
    attack_style: Literal["melee", "hybrid"]
    melee_name: str
    ranged_name: str | None = None
    accent: str
    secondary: str
    melee_reach: float
    ranged_reach: float
    portrait_mark: str


class MonsterState(BaseModel):
    id: str
    name: str
    kind: str
    x: float
    y: float
    width: float
    height: float
    health: int
    max_health: int
    alive: bool = True


class AttackEvent(BaseModel):
    seq: int
    tick: int
    time_ms: int
    attack_type: AttackType
    attack_name: str
    result: AttackResult
    monster_id: str | None = None
    monster_name: str | None = None
    damage: int = 0
    target_x: float | None = None
    target_y: float | None = None
    distance: float | None = None
    facing: Literal[-1, 1]
    detail: str


class CombatStats(BaseModel):
    attacks: int = 0
    hits: int = 0
    misses: int = 0
    kills: int = 0
    melee_hits: int = 0
    ranged_hits: int = 0
    damage_dealt: int = 0


class GameState(BaseModel):
    tick: int
    time_ms: int
    profession_id: str
    scene_id: str
    x: float
    y: float
    vx: float = 0.0
    vy: float = 0.0
    facing: Literal[-1, 1]
    pose: Pose
    grounded: bool
    climbing: bool
    health: int
    max_health: int = 100
    held_keys: list[InputKey]
    monsters: list[MonsterState]
    stats: CombatStats
    attack_events: list[AttackEvent]


class BootstrapResponse(BaseModel):
    professions: list[ProfessionDefinition]
    scenes: list[SceneDefinition]
    step_ms: int = 50
    attack_cooldown_ms: int = 250
    melee_damage: int = 10
    ranged_damage: int = 7


class CreateSessionRequest(BaseModel):
    profession_id: str = "riftblade"
    scene_id: str = "forgotten-gallery"


class StepRequest(BaseModel):
    held: list[str] = Field(default_factory=list)


class BatchStepRequest(BaseModel):
    inputs: list[StepRequest]


class ReplayRequest(BaseModel):
    profession_id: str = "riftblade"
    scene_id: str = "forgotten-gallery"
    inputs: list[StepRequest]


class SessionResponse(BaseModel):
    session_id: str
    profession: ProfessionDefinition
    scene: SceneDefinition
    state: GameState


class StepResponse(BaseModel):
    session_id: str
    state: GameState


class ResetSessionRequest(BaseModel):
    profession_id: str | None = None
    scene_id: str | None = None


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str
