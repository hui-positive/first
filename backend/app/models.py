from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


Pose = Literal["standing", "air", "climbing"]
AttackMode = Literal["melee", "ranged"]
EventCategory = Literal["hit", "miss", "kill", "contact", "system"]


class ProfessionSkill(BaseModel):
    name: str
    damage: int
    range: int
    cadence_ms: int


class Profession(BaseModel):
    id: str
    name: str
    epithet: str
    specialty: str
    attack_kind: Literal["melee", "ranged"]
    color: str
    accent: str
    glyph: str
    description: str
    attack_name: str
    might: int
    agility: int
    control: int
    melee_damage: int = 10
    ranged_damage: int = 7
    melee_range: int = 82
    ranged_range: int = 470
    attack_cooldown_ms: int = 250


class ScenePalette(BaseModel):
    sky_top: str
    sky_bottom: str
    haze: str
    terrain: str
    terrain_light: str
    accent: str
    ambient: str


class SceneSummary(BaseModel):
    id: str
    name: str
    index: str
    subtitle: str
    description: str
    difficulty: str
    palette: ScenePalette


class Platform(BaseModel):
    id: str
    x: float
    y: float
    width: float
    height: float
    kind: Literal["ground", "one_way"] = "one_way"
    label: str = ""


class Ladder(BaseModel):
    id: str
    x: float
    y: float
    width: float
    height: float


class Wall(BaseModel):
    id: str
    x: float
    y: float
    width: float
    height: float


class MonsterSpawnConfig(BaseModel):
    id: str
    name: str
    kind: str
    floor_id: str
    center_x: float
    width: float = 44
    height: float = 44
    hp: int = 30
    speed: float = 2.0
    patrol_radius: float = 64
    facing: Literal[-1, 1] = -1


class SceneConfig(BaseModel):
    id: str
    name: str
    index: str
    subtitle: str
    description: str
    difficulty: str
    width: int = 1280
    height: int = 720
    spawn_x: float = 88
    spawn_floor_id: str = "ground"
    palette: ScenePalette
    platforms: list[Platform]
    ladders: list[Ladder]
    walls: list[Wall] = Field(default_factory=list)
    monsters: list[MonsterSpawnConfig]


class CharacterState(BaseModel):
    profession_id: str
    name: str
    x: float
    y: float
    width: float = 36
    height: float = 58
    hp: float = 100
    max_hp: float = 100
    facing: Literal[-1, 1] = 1
    vy: float = 0
    grounded: bool = True
    climbing: bool = False
    active_ladder_id: str | None = None
    pose: Pose = "standing"
    attack_mode: AttackMode = "melee"
    alive: bool = True
    in_contact: bool = False


class MonsterState(BaseModel):
    id: str
    name: str
    kind: str
    x: float
    y: float
    width: float
    height: float
    hp: float
    max_hp: float
    alive: bool = True
    facing: Literal[-1, 1] = -1
    speed: float = 2.0
    spawn_x: float
    floor_id: str
    patrol_left: float
    patrol_right: float


class GameStats(BaseModel):
    attacks: int = 0
    hits: int = 0
    misses: int = 0
    kills: int = 0
    damage_dealt: float = 0
    contact_damage_events: int = 0
    damage_taken: float = 0


class GameEvent(BaseModel):
    id: int
    time_ms: int
    category: EventCategory
    title: str
    detail: str
    damage: float = 0
    attack_mode: AttackMode | None = None
    target_id: str | None = None


class FloatingText(BaseModel):
    id: int
    text: str
    kind: Literal["damage", "contact", "kill", "heal"]
    x: float
    y: float
    created_ms: int
    expires_ms: int
    color: str


class AttackEffect(BaseModel):
    id: int
    mode: AttackMode
    x: float
    y: float
    width: float
    height: float
    facing: Literal[-1, 1]
    profession_id: str
    color: str
    created_ms: int
    expires_ms: int
    hit: bool = False


class GameState(BaseModel):
    session_id: str
    scene_id: str
    scene_name: str
    scene_index: str
    scene_subtitle: str
    scene_description: str
    difficulty: str
    palette: ScenePalette
    world_width: int
    world_height: int
    tick: int = 0
    time_ms: int = 0
    character: CharacterState
    monsters: list[MonsterState]
    platforms: list[Platform]
    ladders: list[Ladder]
    walls: list[Wall]
    stats: GameStats = Field(default_factory=GameStats)
    events: list[GameEvent] = Field(default_factory=list)
    floating_texts: list[FloatingText] = Field(default_factory=list)
    attack_effects: list[AttackEffect] = Field(default_factory=list)
    held_keys: list[str] = Field(default_factory=list)
    game_over: bool = False
    contact_active: bool = False
    next_attack_at_ms: int = 0


class SessionCreateRequest(BaseModel):
    profession_id: str = "riftblade"
    scene_id: str = "dusk_ruins"


class StepRequest(BaseModel):
    keys: list[str] = Field(default_factory=list)
    steps: int = Field(default=1, ge=1, le=120)


class KeyGuide(BaseModel):
    keys: list[str]
    label: str
    action: str


class MetaResponse(BaseModel):
    title: str
    tick_ms: int
    world_width: int
    world_height: int
    professions: list[Profession]
    scenes: list[SceneSummary]
    key_guides: list[KeyGuide]


class HealthResponse(BaseModel):
    status: str
    version: str
    tick_ms: int