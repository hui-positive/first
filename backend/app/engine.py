from __future__ import annotations

from typing import Iterable

from .models import (
    AttackEffect,
    CharacterState,
    FloatingText,
    GameEvent,
    GameState,
    GameStats,
    MonsterState,
    Platform,
)
from .scenes import get_profession, get_scene


TICK_MS = 50
STEP_HORIZONTAL = 8.0
JUMP_VELOCITY = 24.0
GRAVITY_PER_STEP = -2.0
CLIMB_STEP = 4.0
MELEE_DAMAGE = 10.0
RANGED_DAMAGE = 7.0
MELEE_RECENT_LOCK_MS = 1000
CONTACT_DAMAGE = 10.0
CONTACT_INTERVAL_MS = 1000
ATTACK_COOLDOWN_MS = 250
MAX_EVENTS = 30

CANONICAL_KEYS = ("left", "right", "up", "down", "jump", "attack")
KEY_ALIASES = {
    "a": "left",
    "arrowleft": "left",
    "keya": "left",
    "d": "right",
    "arrowright": "right",
    "keyd": "right",
    "w": "up",
    "arrowup": "up",
    "keyw": "up",
    "s": "down",
    "arrowdown": "down",
    "keys": "down",
    " ": "jump",
    "space": "jump",
    "spacebar": "jump",
    "j": "attack",
    "f": "attack",
    "x": "attack",
    "keyj": "attack",
}


def normalize_keys(keys: Iterable[str]) -> list[str]:
    normalized: set[str] = set()
    for raw in keys:
        key = str(raw).strip().lower()
        if key in CANONICAL_KEYS:
            normalized.add(key)
        elif key in KEY_ALIASES:
            normalized.add(KEY_ALIASES[key])
    return [key for key in CANONICAL_KEYS if key in normalized]


def _overlap(ax: float, ay: float, aw: float, ah: float, bx: float, by: float, bw: float, bh: float) -> bool:
    return ax < bx + bw and ax + aw > bx and ay < by + bh and ay + ah > by


class GameEngine:
    """Authoritative, deterministic fixed-step platform game simulation."""

    def __init__(self, profession_id: str, scene_id: str, session_id: str) -> None:
        self.profession = get_profession(profession_id)
        self.scene = get_scene(scene_id)
        self.session_id = session_id
        self._recent_melee_hits: dict[str, int] = {}
        self._jump_held = False
        self._last_contact_damage_ms: int | None = None
        self._event_id = 0
        self._float_id = 0
        self._effect_id = 0
        self.state = self._build_initial_state()

    def _build_initial_state(self) -> GameState:
        spawn_floor = next(
            (platform for platform in self.scene.platforms if platform.id == self.scene.spawn_floor_id),
            self.scene.platforms[0],
        )
        character = CharacterState(
            profession_id=self.profession.id,
            name=self.profession.name,
            x=self.scene.spawn_x,
            y=spawn_floor.y - 58,
            width=36,
            height=58,
            hp=100,
            max_hp=100,
            facing=1,
            vy=0,
            grounded=True,
            climbing=False,
            pose="standing",
            attack_mode=self.profession.attack_kind,
        )
        monsters = [self._spawn_monster(monster) for monster in self.scene.monsters]
        return GameState(
            session_id=self.session_id,
            scene_id=self.scene.id,
            scene_name=self.scene.name,
            scene_index=self.scene.index,
            scene_subtitle=self.scene.subtitle,
            scene_description=self.scene.description,
            difficulty=self.scene.difficulty,
            palette=self.scene.palette.model_copy(deep=True),
            world_width=self.scene.width,
            world_height=self.scene.height,
            tick=0,
            time_ms=0,
            character=character,
            monsters=monsters,
            platforms=[platform.model_copy(deep=True) for platform in self.scene.platforms],
            ladders=[ladder.model_copy(deep=True) for ladder in self.scene.ladders],
            walls=[wall.model_copy(deep=True) for wall in self.scene.walls],
            stats=GameStats(),
        )

    def _spawn_monster(self, seed) -> MonsterState:
        floor = next(
            (platform for platform in self.scene.platforms if platform.id == seed.floor_id),
            None,
        )
        if floor is None:
            raise ValueError(f"Monster {seed.id} references unknown floor {seed.floor_id}")

        inner_left = floor.x + 12
        inner_right = floor.x + floor.width - 12 - seed.width
        target_left = seed.center_x - seed.patrol_radius - seed.width / 2
        target_right = seed.center_x + seed.patrol_radius - seed.width / 2
        patrol_left = max(inner_left, target_left)
        patrol_right = min(inner_right, target_right)
        if patrol_right < patrol_left:
            patrol_left = inner_left
            patrol_right = max(inner_left, inner_right)
        x = min(max(seed.center_x - seed.width / 2, patrol_left), patrol_right)
        return MonsterState(
            id=seed.id,
            name=seed.name,
            kind=seed.kind,
            x=x,
            y=floor.y - seed.height,
            width=seed.width,
            height=seed.height,
            hp=float(seed.hp),
            max_hp=float(seed.hp),
            alive=True,
            facing=seed.facing,
            speed=seed.speed,
            spawn_x=x,
            floor_id=seed.floor_id,
            patrol_left=patrol_left,
            patrol_right=patrol_right,
        )

    def reset(self) -> GameState:
        self._recent_melee_hits.clear()
        self._jump_held = False
        self._last_contact_damage_ms = None
        self._event_id = 0
        self._float_id = 0
        self._effect_id = 0
        self.state = self._build_initial_state()
        return self.snapshot()

    def snapshot(self) -> GameState:
        return self.state.model_copy(deep=True)

    def step(self, keys: Iterable[str]) -> GameState:
        normalized = normalize_keys(keys)
        self.state.held_keys = normalized

        if self.state.game_over:
            return self.snapshot()

        # 1. Advance the fixed clock and remove expired presentation objects.
        self.state.tick += 1
        self.state.time_ms += TICK_MS
        self._cleanup_transients()
        self._prune_recent_melee_hits()

        character = self.state.character
        held = set(normalized)
        jump_pressed = "jump" in held
        jump_started = jump_pressed and not self._jump_held
        self._jump_held = jump_pressed

        # 2. Resolve jump intent and ladder transition before movement.
        self._process_jump_and_ladder_input(held, jump_started)

        # 3. Move the character with one-way platform collision, then patrol monsters.
        self._move_character(held)
        self._update_monsters()

        # 4. Resolve the held attack on its 250 ms cadence.
        if "attack" in held:
            self._resolve_attack()

        # 5. Resolve contact damage after movement and attack outcomes.
        self._resolve_contact_damage()
        self._update_pose()
        return self.snapshot()

    def step_many(self, keys: Iterable[str], steps: int) -> GameState:
        for _ in range(steps):
            self.step(keys)
        return self.snapshot()

    def _cleanup_transients(self) -> None:
        now = self.state.time_ms
        self.state.floating_texts = [item for item in self.state.floating_texts if item.expires_ms > now]
        self.state.attack_effects = [effect for effect in self.state.attack_effects if effect.expires_ms > now]

    def _prune_recent_melee_hits(self) -> None:
        now = self.state.time_ms
        self._recent_melee_hits = {
            monster_id: hit_at
            for monster_id, hit_at in self._recent_melee_hits.items()
            if now - hit_at < MELEE_RECENT_LOCK_MS
        }

    def _process_jump_and_ladder_input(self, held: set[str], jump_started: bool) -> None:
        character = self.state.character
        if not character.alive:
            return
        directional = ("left" in held) != ("right" in held)

        if jump_started:
            if character.grounded or character.climbing:
                character.vy = JUMP_VELOCITY
                character.grounded = False
                character.climbing = False
                character.active_ladder_id = None

        if character.climbing and directional:
            character.climbing = False
            character.active_ladder_id = None
            character.vy = 0

        if not character.climbing and not jump_started and ("up" in held or "down" in held):
            ladder = self._nearby_ladder()
            if ladder is not None:
                character.climbing = True
                character.grounded = False
                character.vy = 0
                character.active_ladder_id = ladder.id
                character.x = ladder.x + ladder.width / 2 - character.width / 2

    def _nearby_ladder(self):
        character = self.state.character
        center_x = character.x + character.width / 2
        bottom = character.y + character.height
        for ladder in self.state.ladders:
            horizontal_distance = abs(center_x - (ladder.x + ladder.width / 2))
            if horizontal_distance > 28:
                continue
            if bottom < ladder.y - 14 or character.y > ladder.y + ladder.height + 14:
                continue
            return ladder
        return None

    def _move_character(self, held: set[str]) -> None:
        character = self.state.character
        if not character.alive:
            return

        move_left = "left" in held
        move_right = "right" in held
        horizontal = 0.0
        if move_left != move_right:
            horizontal = -STEP_HORIZONTAL if move_left else STEP_HORIZONTAL
            character.facing = -1 if move_left else 1

        if character.climbing and horizontal != 0:
            character.climbing = False
            character.active_ladder_id = None
            character.vy = 0

        if horizontal:
            character.x = min(max(character.x + horizontal, 0), self.state.world_width - character.width)
            if character.grounded and not self._support_platform_at(character.x + character.width / 2, character.y + character.height):
                character.grounded = False

        if character.climbing:
            ladder = next(
                (item for item in self.state.ladders if item.id == character.active_ladder_id),
                None,
            )
            if ladder is None:
                character.climbing = False
                character.active_ladder_id = None
            else:
                vertical = 0.0
                if ("up" in held) != ("down" in held):
                    vertical = -CLIMB_STEP if "up" in held else CLIMB_STEP
                character.x = ladder.x + ladder.width / 2 - character.width / 2
                character.y += vertical
                top_limit = ladder.y - character.height
                bottom_limit = ladder.y + ladder.height - character.height
                character.y = min(max(character.y, top_limit), bottom_limit)
                character.vy = 0
                character.grounded = False
                return

        if character.grounded and character.vy <= 0:
            character.vy = 0
            if not self._support_platform_at(character.x + character.width / 2, character.y + character.height):
                character.grounded = False
                return

        if character.grounded:
            return

        old_bottom = character.y + character.height
        vertical_speed = character.vy
        character.y -= vertical_speed
        character.vy += GRAVITY_PER_STEP

        if vertical_speed <= 0:
            new_bottom = character.y + character.height
            landing = self._landing_platform(
                character.x + character.width / 2,
                old_bottom,
                new_bottom,
            )
            if landing is not None:
                character.y = landing.y - character.height
                character.vy = 0
                character.grounded = True
                return

        if character.y > self.state.world_height + 100:
            spawn_floor = next(
                (item for item in self.state.platforms if item.id == self.scene.spawn_floor_id),
                self.state.platforms[0],
            )
            character.x = self.scene.spawn_x
            character.y = spawn_floor.y - character.height
            character.vy = 0
            character.grounded = True

    def _support_platform_at(self, center_x: float, foot_y: float) -> bool:
        return any(
            platform.x <= center_x <= platform.x + platform.width
            and abs(platform.y - foot_y) <= 1.5
            for platform in self.state.platforms
        )

    def _landing_platform(self, center_x: float, old_bottom: float, new_bottom: float) -> Platform | None:
        candidates = [
            platform
            for platform in self.state.platforms
            if platform.x <= center_x <= platform.x + platform.width
            and old_bottom <= platform.y + 0.75
            and new_bottom >= platform.y
        ]
        if not candidates:
            return None
        return min(candidates, key=lambda item: item.y)

    def _update_monsters(self) -> None:
        for monster in self.state.monsters:
            if not monster.alive:
                continue
            direction = monster.facing
            next_x = monster.x + direction * monster.speed
            if not self._monster_can_occupy(monster, next_x):
                monster.facing = -1 if direction == 1 else 1
                next_x = monster.x + monster.facing * monster.speed
                if not self._monster_can_occupy(monster, next_x):
                    continue
            monster.x = next_x

    def _monster_can_occupy(self, monster: MonsterState, x: float) -> bool:
        if x < monster.patrol_left - 0.001 or x > monster.patrol_right + 0.001:
            return False
        if x < 0 or x + monster.width > self.state.world_width:
            return False
        for wall in self.state.walls:
            if _overlap(
                x,
                monster.y,
                monster.width,
                monster.height,
                wall.x,
                wall.y,
                wall.width,
                wall.height,
            ):
                return False
        floor = next((platform for platform in self.state.platforms if platform.id == monster.floor_id), None)
        if floor is None:
            return False
        center_x = x + monster.width / 2
        if center_x < floor.x + 2 or center_x > floor.x + floor.width - 2:
            return False
        if abs((monster.y + monster.height) - floor.y) > 1.5:
            return False
        return True

    def _resolve_attack(self) -> None:
        character = self.state.character
        if not character.alive or self.state.time_ms < self.state.next_attack_at_ms:
            return
        self.state.next_attack_at_ms = self.state.time_ms + ATTACK_COOLDOWN_MS
        self.state.stats.attacks += 1

        melee_candidates = self._targets_in_front("melee")
        if self.profession.attack_kind == "ranged" and melee_candidates:
            mode = "melee"
            candidates = melee_candidates
        elif self.profession.attack_kind == "ranged":
            mode = "ranged"
            candidates = self._targets_in_front("ranged")
        else:
            mode = "melee"
            candidates = melee_candidates

        eligible = [monster for monster in candidates if monster.id not in self._recent_melee_hits] if mode == "melee" else candidates
        target = self._nearest(eligible) if eligible else None
        mode_damage = MELEE_DAMAGE if mode == "melee" else RANGED_DAMAGE
        attack_rect = self._attack_rect(mode)
        character.attack_mode = mode
        self._add_attack_effect(mode, attack_rect, hit=target is not None)

        if target is None:
            self.state.stats.misses += 1
            if candidates:
                detail = f"{self.profession.name}的{mode_damage:.0f}点攻击未找到可结算目标，最近目标仍在冷却排除中"
            else:
                detail = f"{self.profession.name}向前挥出{self.profession.attack_name}，前方没有目标"
            self._add_event(
                category="miss",
                title="落空",
                detail=detail,
                attack_mode=mode,
            )
            return

        target.hp = max(0.0, target.hp - mode_damage)
        self.state.stats.hits += 1
        self.state.stats.damage_dealt += mode_damage
        if mode == "melee":
            self._recent_melee_hits[target.id] = self.state.time_ms

        target_center_x = target.x + target.width / 2
        self._add_float(
            text=f"-{mode_damage:.0f}",
            kind="damage",
            x=target_center_x,
            y=target.y - 4,
            color=self.profession.color,
        )

        if target.hp <= 0:
            target.alive = False
            self.state.stats.kills += 1
            self._add_float("击破", "kill", target_center_x, target.y - 30, "#ffd27a", 1150)
            self._add_event(
                category="kill",
                title=f"击杀 · {target.name}",
                detail=f"{self.profession.name}以{self.profession.attack_name}完成击破",
                damage=mode_damage,
                attack_mode=mode,
                target_id=target.id,
            )
        else:
            self._add_event(
                category="hit",
                title=f"命中 · {self.profession.attack_name}",
                detail=f"{target.name}受到 {mode_damage:.0f} 点伤害，剩余 {target.hp:.0f} HP",
                damage=mode_damage,
                attack_mode=mode,
                target_id=target.id,
            )

    def _targets_in_front(self, mode: str) -> list[MonsterState]:
        rect = self._attack_rect(mode)
        return [
            monster
            for monster in self.state.monsters
            if monster.alive
            and _overlap(rect[0], rect[1], rect[2], rect[3], monster.x, monster.y, monster.width, monster.height)
        ]

    def _attack_rect(self, mode: str) -> tuple[float, float, float, float]:
        character = self.state.character
        if mode == "melee":
            width = self.profession.melee_range
            y = character.y - 6
            height = character.height + 12
        else:
            width = self.profession.ranged_range
            y = character.y + 5
            height = character.height - 10
        if character.facing == 1:
            x = character.x + character.width - 2
        else:
            x = character.x - width + 2
        return (x, y, width, height)

    @staticmethod
    def _distance_to(character: CharacterState, monster: MonsterState) -> float:
        dx = (character.x + character.width / 2) - (monster.x + monster.width / 2)
        dy = (character.y + character.height / 2) - (monster.y + monster.height / 2)
        return dx * dx + dy * dy

    def _nearest(self, monsters: list[MonsterState]) -> MonsterState | None:
        if not monsters:
            return None
        character = self.state.character
        return min(monsters, key=lambda monster: (self._distance_to(character, monster), monster.id))

    def _resolve_contact_damage(self) -> None:
        character = self.state.character
        if not character.alive:
            return
        overlapping = [
            monster
            for monster in self.state.monsters
            if monster.alive
            and _overlap(
                character.x,
                character.y,
                character.width,
                character.height,
                monster.x,
                monster.y,
                monster.width,
                monster.height,
            )
        ]
        character.in_contact = bool(overlapping)
        self.state.contact_active = bool(overlapping)
        if not overlapping:
            self._last_contact_damage_ms = None
            return

        now = self.state.time_ms
        if self._last_contact_damage_ms is None or now - self._last_contact_damage_ms >= CONTACT_INTERVAL_MS:
            self._last_contact_damage_ms = now
            character.hp = max(0.0, character.hp - CONTACT_DAMAGE)
            self.state.stats.contact_damage_events += 1
            self.state.stats.damage_taken += CONTACT_DAMAGE
            contact_names = "、".join(monster.name for monster in overlapping)
            self._add_event(
                category="contact",
                title="接触伤害 -10",
                detail=f"与{contact_names}接触；多个目标重叠时仍只结算一次",
                damage=CONTACT_DAMAGE,
            )
            self._add_float(
                text="-10",
                kind="contact",
                x=character.x + character.width / 2,
                y=character.y - 10,
                color="#ff4d5e",
                lifetime=1000,
            )
            if character.hp <= 0:
                character.alive = False
                character.climbing = False
                character.active_ladder_id = None
                self.state.game_over = True
                self._add_event(
                    category="system",
                    title="角色倒下",
                    detail="生命值归零，重置场景即可重新部署",
                )

    def _update_pose(self) -> None:
        character = self.state.character
        if not character.alive:
            character.pose = "air"
        elif character.climbing:
            character.pose = "climbing"
        elif character.grounded:
            character.pose = "standing"
        else:
            character.pose = "air"

    def _add_event(
        self,
        category: str,
        title: str,
        detail: str,
        damage: float = 0,
        attack_mode: str | None = None,
        target_id: str | None = None,
    ) -> None:
        self._event_id += 1
        self.state.events.append(
            GameEvent(
                id=self._event_id,
                time_ms=self.state.time_ms,
                category=category,
                title=title,
                detail=detail,
                damage=damage,
                attack_mode=attack_mode,
                target_id=target_id,
            )
        )
        if len(self.state.events) > MAX_EVENTS:
            self.state.events = self.state.events[-MAX_EVENTS:]

    def _add_float(
        self,
        text: str,
        kind: str,
        x: float,
        y: float,
        color: str,
        lifetime: int = 900,
    ) -> None:
        self._float_id += 1
        self.state.floating_texts.append(
            FloatingText(
                id=self._float_id,
                text=text,
                kind=kind,
                x=x,
                y=y,
                created_ms=self.state.time_ms,
                expires_ms=self.state.time_ms + lifetime,
                color=color,
            )
        )

    def _add_attack_effect(self, mode: str, rect: tuple[float, float, float, float], hit: bool) -> None:
        self._effect_id += 1
        self.state.attack_effects.append(
            AttackEffect(
                id=self._effect_id,
                mode=mode,
                x=rect[0],
                y=rect[1],
                width=rect[2],
                height=rect[3],
                facing=self.state.character.facing,
                profession_id=self.profession.id,
                color=self.profession.color,
                created_ms=self.state.time_ms,
                expires_ms=self.state.time_ms + 180,
                hit=hit,
            )
        )