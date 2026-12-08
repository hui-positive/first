from __future__ import annotations

import math
from collections.abc import Iterable, Sequence

from .models import (
    AttackEvent,
    CombatStats,
    GameState,
    InputKey,
    MonsterState,
    ProfessionDefinition,
    SceneDefinition,
)
from .scenes import get_profession, get_scene


STEP_MS = 50
MOVE_SPEED = 8.0
JUMP_VELOCITY = 24.0
GRAVITY = 2.0
CLIMB_SPEED = 4.0
ATTACK_COOLDOWN_MS = 250
MELEE_DAMAGE = 10
RANGED_DAMAGE = 7
MELEE_LOCKOUT_MS = 1000
PLAYER_WIDTH = 30.0
PLAYER_HEIGHT = 58.0
LADDER_ATTACH_RADIUS = 24.0
MAX_FALL_SPEED = -32.0
FALL_RESET_Y = -180.0
MAX_EVENTS = 80

INPUT_ORDER: tuple[InputKey, ...] = ("left", "right", "up", "down", "jump", "attack")
INPUT_SET = set(INPUT_ORDER)


class GameEngine:
    """Authoritative deterministic simulation for one player and one scene.

    World coordinates use a bottom-left origin: positive y points upward. The
    player's (x, y) is the bottom-center of their collision box. Every call to
    step() advances exactly 50 ms in the required order: clock, jump/climb,
    movement collision, then attack.
    """

    def __init__(self, profession_id: str, scene_id: str) -> None:
        self.profession: ProfessionDefinition = get_profession(profession_id)
        self.scene: SceneDefinition = get_scene(scene_id)
        self._previous_held: set[InputKey] = set()
        self._next_attack_ms = 0
        self._event_seq = 0
        self._melee_lockouts: dict[str, int] = {}
        self._ladder_id: str | None = None
        self.state = self._fresh_state()

    def _fresh_state(self) -> GameState:
        monsters = [
            MonsterState(
                id=monster.id,
                name=monster.name,
                kind=monster.kind,
                x=monster.x,
                y=monster.y,
                width=monster.width,
                height=monster.height,
                health=monster.max_health,
                max_health=monster.max_health,
                alive=True,
            )
            for monster in self.scene.monsters
        ]
        return GameState(
            tick=0,
            time_ms=0,
            profession_id=self.profession.id,
            scene_id=self.scene.id,
            x=self.scene.spawn.x,
            y=self.scene.spawn.y,
            vx=0.0,
            vy=0.0,
            facing=self.scene.spawn.facing,
            pose="standing",
            grounded=True,
            climbing=False,
            health=100,
            max_health=100,
            held_keys=[],
            monsters=monsters,
            stats=CombatStats(),
            attack_events=[],
        )

    def reset(self) -> GameState:
        self._previous_held = set()
        self._next_attack_ms = 0
        self._event_seq = 0
        self._melee_lockouts = {}
        self._ladder_id = None
        self.state = self._fresh_state()
        return self.snapshot()

    def snapshot(self) -> GameState:
        return self.state.model_copy(deep=True)

    @staticmethod
    def normalize_held(held: Iterable[str]) -> set[InputKey]:
        raw = set(held)
        return {key for key in INPUT_ORDER if key in INPUT_SET and key in raw}

    def step(self, held: Iterable[str]) -> GameState:
        keys = self.normalize_held(held)
        jump_pressed = "jump" in keys and "jump" not in self._previous_held
        axis = (1 if "right" in keys else 0) - (1 if "left" in keys else 0)

        # 1. Advance the deterministic clock.
        self.state.tick += 1
        self.state.time_ms += STEP_MS

        # 2. Jump and ladder control.
        self._process_jump_and_ladder(keys, axis, jump_pressed)

        # 3. Horizontal and vertical movement plus one-way platform collision.
        self._process_movement(axis)

        # 4. Attack only after the resulting position is known.
        if "attack" in keys and self.state.time_ms >= self._next_attack_ms:
            self._perform_attack()
            self._next_attack_ms = self.state.time_ms + ATTACK_COOLDOWN_MS

        self.state.held_keys = [key for key in INPUT_ORDER if key in keys]
        self.state.pose = (
            "climbing"
            if self.state.climbing
            else ("standing" if self.state.grounded else "airborne")
        )
        self._previous_held = keys
        return self.snapshot()

    def run(self, inputs: Sequence[Iterable[str]]) -> GameState:
        for held in inputs:
            self.step(held)
        return self.snapshot()

    def _nearest_ladder(self):
        nearest = None
        nearest_distance = float("inf")
        for ladder in self.scene.ladders:
            if not (ladder.bottom - 14 <= self.state.y <= ladder.top + 14):
                continue
            distance = abs(self.state.x - ladder.x)
            if distance <= LADDER_ATTACH_RADIUS and distance < nearest_distance:
                nearest = ladder
                nearest_distance = distance
        return nearest

    def _active_ladder(self):
        if self._ladder_id is None:
            return None
        return next(
            (ladder for ladder in self.scene.ladders if ladder.id == self._ladder_id),
            None,
        )

    def _detach_ladder(self) -> None:
        self.state.climbing = False
        self._ladder_id = None

    def _process_jump_and_ladder(
        self, keys: set[InputKey], axis: int, jump_pressed: bool
    ) -> None:
        near_ladder = self._nearest_ladder()
        if (
            not self.state.climbing
            and near_ladder is not None
            and ("up" in keys or "down" in keys)
        ):
            self.state.climbing = True
            self._ladder_id = near_ladder.id
            self.state.x = near_ladder.x
            self.state.vy = 0.0
            self.state.grounded = False

        if not self.state.climbing:
            if jump_pressed and self.state.grounded:
                self.state.vy = JUMP_VELOCITY
                self.state.grounded = False
            return

        ladder = self._active_ladder()
        if ladder is None:
            self._detach_ladder()
            return

        if jump_pressed:
            self._detach_ladder()
            self.state.vy = JUMP_VELOCITY
            self.state.grounded = False
            return

        if axis != 0:
            self._detach_ladder()
            return

        climb_direction = (1 if "up" in keys else 0) - (1 if "down" in keys else 0)
        self.state.x = ladder.x
        self.state.vy = 0.0
        self.state.vx = 0.0
        next_y = self.state.y + climb_direction * CLIMB_SPEED
        next_y = max(ladder.bottom, min(ladder.top, next_y))
        self.state.y = next_y

        if climb_direction > 0 and next_y >= ladder.top:
            self._detach_ladder()
            self.state.grounded = True
        elif climb_direction < 0 and next_y <= ladder.bottom:
            self._detach_ladder()
            self.state.grounded = True

    def _process_movement(self, axis: int) -> None:
        if self.state.climbing:
            return

        horizontal_speed = axis * MOVE_SPEED
        self.state.vx = horizontal_speed
        if horizontal_speed != 0:
            self.state.facing = 1 if horizontal_speed > 0 else -1
            self.state.x += horizontal_speed
            half_width = PLAYER_WIDTH / 2
            self.state.x = max(
                half_width, min(self.scene.world_width - half_width, self.state.x)
            )

        previous_y = self.state.y
        vertical_velocity = self.state.vy
        self.state.y += vertical_velocity
        self.state.vy = max(MAX_FALL_SPEED, self.state.vy - GRAVITY)

        landing = None
        if vertical_velocity <= 0:
            for platform in self.scene.platforms:
                overlaps_x = (
                    self.state.x + PLAYER_WIDTH / 2 > platform.x
                    and self.state.x - PLAYER_WIDTH / 2 < platform.x + platform.width
                )
                crossed_top = (
                    previous_y >= platform.y - 0.01
                    and self.state.y <= platform.y + 0.01
                )
                if overlaps_x and crossed_top:
                    if landing is None or platform.y > landing.y:
                        landing = platform

        if landing is not None:
            self.state.y = landing.y
            self.state.vy = 0.0
            self.state.grounded = True
        else:
            self.state.grounded = False

        if self.state.y < FALL_RESET_Y:
            self.state.x = self.scene.spawn.x
            self.state.y = self.scene.spawn.y
            self.state.vy = 0.0
            self.state.facing = self.scene.spawn.facing

    def _monsters_in_attack_rect(
        self, reach: float, vertical_pad: float
    ) -> list[MonsterState]:
        direction = self.state.facing
        if direction > 0:
            min_x = self.state.x + 2
            max_x = self.state.x + reach
        else:
            min_x = self.state.x - reach
            max_x = self.state.x - 2
        min_y = self.state.y - vertical_pad
        max_y = self.state.y + PLAYER_HEIGHT + vertical_pad

        candidates: list[MonsterState] = []
        for monster in self.state.monsters:
            if not monster.alive:
                continue
            monster_left = monster.x - monster.width / 2
            monster_right = monster.x + monster.width / 2
            overlaps = (
                monster_right >= min_x
                and monster_left <= max_x
                and monster.y + monster.height >= min_y
                and monster.y <= max_y
            )
            if overlaps:
                candidates.append(monster)
        return candidates

    def _nearest_monster(self, candidates: list[MonsterState]) -> MonsterState | None:
        if not candidates:
            return None

        def sort_key(monster: MonsterState) -> tuple[float, str]:
            dx = monster.x - self.state.x
            dy = monster.y + monster.height / 2 - (self.state.y + PLAYER_HEIGHT / 2)
            return (dx * dx + dy * dy, monster.id)

        return min(candidates, key=sort_key)

    def _perform_attack(self) -> None:
        self.state.stats.attacks += 1
        melee_targets = self._monsters_in_attack_rect(
            self.profession.melee_reach, vertical_pad=12
        )

        if melee_targets:
            self._perform_melee_attack(melee_targets)
            return

        if self.profession.attack_style == "hybrid":
            ranged_targets = self._monsters_in_attack_rect(
                self.profession.ranged_reach, vertical_pad=32
            )
            self._perform_ranged_attack(self._nearest_monster(ranged_targets))
            return

        self._record_miss("melee", self.profession.melee_name, "攻击范围内没有目标")

    def _perform_melee_attack(self, targets: list[MonsterState]) -> None:
        now = self.state.time_ms
        for monster_id, until in list(self._melee_lockouts.items()):
            if until <= now:
                del self._melee_lockouts[monster_id]

        eligible = [
            monster for monster in targets if monster.id not in self._melee_lockouts
        ]
        if not eligible:
            excluded = max(
                targets,
                key=lambda monster: (self._melee_lockouts.get(monster.id, 0), monster.id),
            )
            remaining = max(0, self._melee_lockouts.get(excluded.id, now) - now)
            self._record_miss(
                "melee",
                self.profession.melee_name,
                f"{excluded.name} 处于连续近战锁定中（{remaining}ms）",
                monster=excluded,
            )
            return

        target = self._nearest_monster(eligible)
        assert target is not None
        self._resolve_hit("melee", self.profession.melee_name, target, MELEE_DAMAGE)
        self._melee_lockouts[target.id] = now + MELEE_LOCKOUT_MS

    def _perform_ranged_attack(self, target: MonsterState | None) -> None:
        attack_name = self.profession.ranged_name or "远程攻击"
        if target is None:
            self._record_miss("ranged", attack_name, "前方远程弹道内没有目标")
            return
        self._resolve_hit("ranged", attack_name, target, RANGED_DAMAGE)

    def _resolve_hit(
        self, attack_type: str, attack_name: str, monster: MonsterState, damage: int
    ) -> None:
        monster.health = max(0, monster.health - damage)
        killed = monster.health == 0
        if killed:
            monster.alive = False
            self.state.stats.kills += 1
        self.state.stats.hits += 1
        self.state.stats.damage_dealt += damage
        if attack_type == "melee":
            self.state.stats.melee_hits += 1
        else:
            self.state.stats.ranged_hits += 1

        detail = f"命中 {monster.name}，造成 {damage} 点伤害"
        if killed:
            detail = f"击杀 {monster.name}，造成 {damage} 点伤害"
        self._append_event(
            attack_type=attack_type,
            attack_name=attack_name,
            result="kill" if killed else "hit",
            monster=monster,
            damage=damage,
            detail=detail,
        )

    def _record_miss(
        self,
        attack_type: str,
        attack_name: str,
        detail: str,
        monster: MonsterState | None = None,
    ) -> None:
        self.state.stats.misses += 1
        self._append_event(
            attack_type=attack_type,
            attack_name=attack_name,
            result="miss",
            monster=monster,
            damage=0,
            detail=detail,
        )

    def _append_event(
        self,
        attack_type: str,
        attack_name: str,
        result: str,
        monster: MonsterState | None,
        damage: int,
        detail: str,
    ) -> None:
        self._event_seq += 1
        target_x = monster.x if monster is not None else None
        target_y = monster.y + monster.height / 2 if monster is not None else None
        distance = None
        if monster is not None:
            dx = monster.x - self.state.x
            dy = (monster.y + monster.height / 2) - (
                self.state.y + PLAYER_HEIGHT / 2
            )
            distance = round(math.hypot(dx, dy), 1)
        event = AttackEvent(
            seq=self._event_seq,
            tick=self.state.tick,
            time_ms=self.state.time_ms,
            attack_type=attack_type,
            attack_name=attack_name,
            result=result,
            monster_id=monster.id if monster is not None else None,
            monster_name=monster.name if monster is not None else None,
            damage=damage,
            target_x=target_x,
            target_y=target_y,
            distance=distance,
            facing=self.state.facing,
            detail=detail,
        )
        self.state.attack_events.append(event)
        if len(self.state.attack_events) > MAX_EVENTS:
            del self.state.attack_events[: len(self.state.attack_events) - MAX_EVENTS]


def simulate(
    profession_id: str, scene_id: str, inputs: Sequence[Iterable[str]]
) -> GameState:
    """Pure helper used by tests and replay tooling."""
    return GameEngine(profession_id, scene_id).run(inputs)