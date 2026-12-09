from __future__ import annotations

from dataclasses import dataclass

from .models import (
    GameEvent,
    GameSnapshot,
    GameStats,
    KeyState,
    MonsterState,
    PlayerClass,
    PlayerSnapshot,
    PlayerState,
    SceneDefinition,
    Surface,
    WorldSnapshot,
)
from .scenes import CLASSES_BY_ID, SCENES_BY_ID, build_monster_states, scene_surface

FIXED_STEP_MS = 50
CONTACT_DAMAGE_PER_SECOND = 10.0
CONTACT_DAMAGE_PER_STEP = CONTACT_DAMAGE_PER_SECOND * FIXED_STEP_MS / 1000.0
MOVE_PER_STEP = 8.0
JUMP_VELOCITY = 24.0
GRAVITY_PER_STEP = 2.0
CLIMB_PER_STEP = 4.0
MELEE_DAMAGE = 10.0
RANGED_DAMAGE = 7.0
ATTACK_COOLDOWN_MS = 250
MELEE_LOCKOUT_MS = 1000
LADDER_SNAP_DISTANCE = 34.0
MAX_EVENTS = 90
TERMINAL_VELOCITY = -30.0
WORLD_FLOOR = 8.0

KEY_LABELS = {
    "left": "← 左",
    "right": "→ 右",
    "up": "↑ 上",
    "down": "↓ 下",
    "jump": "SPACE 跳",
    "attack": "J 攻击",
}


@dataclass(slots=True)
class ActiveAttack:
    mode: str
    target_id: str | None
    target_name: str | None
    damage: float
    x: float
    y: float


class GameEngine:
    """Deterministic fixed-step platform fighter.

    Update order is deliberately fixed: clock, jump, movement/collision,
    attacks, then contact damage. No random values are used anywhere.
    """

    def __init__(self, game_id: str, class_id: str, scene_id: str) -> None:
        self.game_id = game_id
        self.class_id = class_id
        self.scene_id = scene_id
        self._validate_selection()
        self.player_class: PlayerClass = CLASSES_BY_ID[class_id]
        self.scene: SceneDefinition = SCENES_BY_ID[scene_id]
        self.player: PlayerState
        self.monsters: list[MonsterState]
        self.stats: GameStats
        self.events: list[GameEvent]
        self.step_index: int
        self.time_ms: int
        self.keys: KeyState
        self.previous_keys: KeyState
        self.last_attack_at_ms: int | None
        self.last_melee_target_id: str | None
        self.last_melee_hit_at_ms: int | None
        self.contact_active: bool
        self._event_serial: int
        self._last_attack: ActiveAttack | None
        self.reset(class_id, scene_id)

    def _validate_selection(self) -> None:
        if self.class_id not in CLASSES_BY_ID:
            raise KeyError(f"Unknown class: {self.class_id}")
        if self.scene_id not in SCENES_BY_ID:
            raise KeyError(f"Unknown scene: {self.scene_id}")

    def reset(self, class_id: str | None = None, scene_id: str | None = None) -> GameSnapshot:
        if class_id is not None:
            self.class_id = class_id
        if scene_id is not None:
            self.scene_id = scene_id
        self._validate_selection()
        self.player_class = CLASSES_BY_ID[self.class_id]
        self.scene = SCENES_BY_ID[self.scene_id]
        spawn_surface = scene_surface(self.scene, self.scene.spawn_surface_id)
        self.player = PlayerState(
            x=self.scene.spawn_x,
            y=spawn_surface.y,
            vy=0.0,
            facing=1,
            hp=self.player_class.max_hp,
            max_hp=self.player_class.max_hp,
            alive=True,
            grounded=True,
            climbing=False,
            ladder_id=None,
            pose="standing",
            surface_id=spawn_surface.id,
            attack_flash=0.0,
            hurt_flash=0.0,
        )
        self.monsters = build_monster_states(self.scene)
        self.stats = GameStats()
        self.events = []
        self.step_index = 0
        self.time_ms = 0
        self.keys = KeyState()
        self.previous_keys = KeyState()
        self.last_attack_at_ms = None
        self.last_melee_target_id = None
        self.last_melee_hit_at_ms = None
        self.contact_active = False
        self._event_serial = 0
        self._last_attack = None
        self._add_event(
            "scene_reset",
            f"载入 {self.scene.name} · {self.player_class.name}",
            tone="system",
        )
        return self.snapshot()

    def switch(self, class_id: str | None, scene_id: str | None) -> GameSnapshot:
        if class_id is not None and class_id not in CLASSES_BY_ID:
            raise KeyError(f"Unknown class: {class_id}")
        if scene_id is not None and scene_id not in SCENES_BY_ID:
            raise KeyError(f"Unknown scene: {scene_id}")
        return self.reset(class_id=class_id, scene_id=scene_id)

    # ------------------------------------------------------------------
    # geometry helpers
    # ------------------------------------------------------------------
    def _player_rect(self) -> tuple[float, float, float, float]:
        width = self.player_class.body_width
        height = self.player_class.body_height
        return (
            self.player.x - width / 2.0,
            self.player.y,
            self.player.x + width / 2.0,
            self.player.y + height,
        )

    @staticmethod
    def _monster_rect(monster: MonsterState) -> tuple[float, float, float, float]:
        return (
            monster.x - monster.width / 2.0,
            monster.y,
            monster.x + monster.width / 2.0,
            monster.y + monster.height,
        )

    @staticmethod
    def _overlap(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> bool:
        return a[0] <= b[2] and a[2] >= b[0] and a[1] <= b[3] and a[3] >= b[1]

    def _attack_rect(self, mode: str) -> tuple[float, float, float, float]:
        reach = (
            self.player_class.melee_reach
            if mode == "melee"
            else self.player_class.ranged_reach
        )
        attack_height = (
            self.player_class.melee_height
            if mode == "melee"
            else self.player_class.ranged_height
        )
        if self.player.facing > 0:
            left = self.player.x
            right = self.player.x + reach
        else:
            left = self.player.x - reach
            right = self.player.x
        return (left, self.player.y + 3.0, right, self.player.y + attack_height)

    def _surface_at(self, x: float, y: float) -> Surface | None:
        candidates: list[Surface] = []
        for surface in self.scene.surfaces:
            if surface.x <= x <= surface.x + surface.width and abs(y - surface.y) <= 2.5:
                candidates.append(surface)
        if not candidates:
            return None
        return max(candidates, key=lambda surface: surface.y)

    def _support_surface(self, x: float, y: float) -> Surface | None:
        for surface in self.scene.surfaces:
            if surface.x <= x <= surface.x + surface.width and abs(y - surface.y) <= 4.5:
                return surface
        return None

    def _monster_surface(self, monster: MonsterState) -> Surface:
        return scene_surface(self.scene, monster.surface_id)

    def _nearest_monster(
        self,
        mode: str,
        excluded_id: str | None = None,
    ) -> MonsterState | None:
        attack_rect = self._attack_rect(mode)
        candidates: list[MonsterState] = []
        for monster in self.monsters:
            if not monster.alive or monster.id == excluded_id:
                continue
            if self._overlap(attack_rect, self._monster_rect(monster)):
                candidates.append(monster)
        if not candidates:
            return None
        origin_x = self.player.x
        origin_y = self.player.y + self.player_class.body_height / 2.0
        return min(
            candidates,
            key=lambda monster: (
                (monster.x - origin_x) ** 2
                + (monster.y + monster.height / 2.0 - origin_y) ** 2,
                monster.id,
            ),
        )

    def _active_melee_exclusion(self) -> str | None:
        if self.last_melee_target_id is None or self.last_melee_hit_at_ms is None:
            return None
        if self.time_ms - self.last_melee_hit_at_ms < MELEE_LOCKOUT_MS:
            return self.last_melee_target_id
        return None

    # ------------------------------------------------------------------
    # events
    # ------------------------------------------------------------------
    def _add_event(
        self,
        event_type: str,
        message: str,
        *,
        damage: float | None = None,
        target_id: str | None = None,
        target_name: str | None = None,
        mode: str | None = None,
        x: float | None = None,
        y: float | None = None,
        tone: str = "system",
    ) -> None:
        self._event_serial += 1
        self.events.append(
            GameEvent(
                id=self._event_serial,
                time_ms=self.time_ms,
                type=event_type,
                message=message,
                damage=damage,
                target_id=target_id,
                target_name=target_name,
                mode=mode,
                x=x,
                y=y,
                tone=tone,
            )
        )
        if len(self.events) > MAX_EVENTS:
            del self.events[: len(self.events) - MAX_EVENTS]

    # ------------------------------------------------------------------
    # stepping phases
    # ------------------------------------------------------------------
    def step(self, keys: KeyState) -> GameSnapshot:
        self.keys = keys
        self.step_index += 1
        self.time_ms += FIXED_STEP_MS
        self.player.attack_flash = max(0.0, self.player.attack_flash - 0.22)
        self.player.hurt_flash = max(0.0, self.player.hurt_flash - 0.18)

        if not self.player.alive:
            self.previous_keys = keys.model_copy()
            return self.snapshot()

        # 1. clock already advanced above.
        # 2. jump.
        self._phase_jump(keys)

        # 3. movement and collision, including monsters.
        self._phase_player_movement(keys)
        self._phase_monster_movement()

        # 4. attacks.
        self._phase_attack(keys)

        # 5. contact damage after both movement and attack resolution.
        self._phase_contact_damage()

        self._update_pose()
        self.previous_keys = keys.model_copy()
        return self.snapshot()

    def _phase_jump(self, keys: KeyState) -> None:
        jump_pressed = keys.jump and not self.previous_keys.jump
        if not jump_pressed:
            return
        if self.player.grounded or self.player.climbing:
            self.player.vy = JUMP_VELOCITY
            self.player.grounded = False
            self.player.climbing = False
            self.player.ladder_id = None
            self.player.pose = "air"

    def _phase_player_movement(self, keys: KeyState) -> None:
        player = self.player
        horizontal = int(keys.right) - int(keys.left)
        if horizontal > 0:
            player.facing = 1
        elif horizontal < 0:
            player.facing = -1

        if player.climbing and horizontal != 0:
            player.climbing = False
            player.ladder_id = None
            player.vy = 0.0

        if horizontal != 0:
            player.x += horizontal * MOVE_PER_STEP
            half_width = self.player_class.body_width / 2.0
            player.x = min(max(player.x, half_width), self.scene.width - half_width)

        if not player.climbing and (keys.up or keys.down) and not (keys.up and keys.down):
            if horizontal == 0:
                ladder = self._nearby_ladder()
                if ladder is not None:
                    player.climbing = True
                    player.ladder_id = ladder.id
                    player.x = ladder.x
                    player.y = min(max(player.y, ladder.bottom), ladder.top)
                    player.vy = 0.0
                    player.grounded = False

        if player.climbing:
            ladder = next(
                (item for item in self.scene.ladders if item.id == player.ladder_id),
                None,
            )
            if ladder is None:
                player.climbing = False
                player.ladder_id = None
            else:
                if abs(player.x - ladder.x) > LADDER_SNAP_DISTANCE:
                    player.climbing = False
                    player.ladder_id = None
                else:
                    if keys.up:
                        player.y += CLIMB_PER_STEP
                        if player.y >= ladder.top:
                            player.y = ladder.top
                            supported = self._support_surface(player.x, ladder.top)
                            if supported is not None:
                                player.surface_id = supported.id
                                player.grounded = True
                                player.climbing = False
                                player.ladder_id = None
                                player.vy = 0.0
                    elif keys.down:
                        player.y -= CLIMB_PER_STEP
                        if player.y <= ladder.bottom:
                            player.y = ladder.bottom
                            supported = self._support_surface(player.x, ladder.bottom)
                            player.grounded = supported is not None
                            player.surface_id = supported.id if supported else None
                            player.climbing = False
                            player.ladder_id = None
                            player.vy = 0.0
                    player.x = ladder.x

        if player.climbing:
            player.grounded = False
            player.vy = 0.0
            self._update_pose()
            return

        if player.grounded and self._support_surface(player.x, player.y) is None:
            player.grounded = False
            player.vy = 0.0

        if player.grounded:
            player.vy = 0.0
            support = self._support_surface(player.x, player.y)
            player.surface_id = support.id if support else None
            if support is not None:
                player.y = support.y
            return

        previous_y = player.y
        player.y += player.vy
        if player.vy < 0:
            landing = self._find_landing_surface(previous_y, player.y)
            if landing is not None:
                player.y = landing.y
                player.vy = 0.0
                player.grounded = True
                player.surface_id = landing.id
        player.vy = max(player.vy - GRAVITY_PER_STEP, TERMINAL_VELOCITY)
        if player.y < WORLD_FLOOR:
            player.y = WORLD_FLOOR
            player.vy = 0.0

    def _nearby_ladder(self):
        for ladder in self.scene.ladders:
            if abs(self.player.x - ladder.x) > LADDER_SNAP_DISTANCE:
                continue
            if ladder.bottom - 10.0 <= self.player.y <= ladder.top + 12.0:
                return ladder
        return None

    def _find_landing_surface(self, previous_y: float, new_y: float) -> Surface | None:
        candidates: list[Surface] = []
        for surface in self.scene.surfaces:
            if not (surface.x <= self.player.x <= surface.x + surface.width):
                continue
            # One-way surfaces only catch a body that crossed the top while descending.
            if previous_y >= surface.y - 0.01 and new_y <= surface.y + 0.01:
                candidates.append(surface)
        if not candidates:
            return None
        return max(candidates, key=lambda surface: surface.y)

    def _phase_monster_movement(self) -> None:
        for monster in self.monsters:
            if not monster.alive:
                continue
            surface = self._monster_surface(monster)
            left = max(monster.patrol_left, surface.x + monster.width / 2.0)
            right = min(monster.patrol_right, surface.x + surface.width - monster.width / 2.0)
            if left > right:
                left = right = min(max(monster.x, surface.x + monster.width / 2.0), surface.x + surface.width - monster.width / 2.0)

            travel = max(0.0, monster.speed)
            intended = monster.x + monster.dir * travel
            turned = False
            if intended < left:
                monster.dir = 1
                monster.facing = 1
                intended = monster.x + monster.dir * travel
                turned = True
            elif intended > right:
                monster.dir = -1
                monster.facing = -1
                intended = monster.x + monster.dir * travel
                turned = True

            # Blocked at both sides: turn in place and avoid any platform edge.
            if intended < left or intended > right or not self._monster_has_support(monster, intended, surface):
                monster.dir = -monster.dir
                monster.facing = monster.dir
                intended = monster.x + monster.dir * travel
                turned = True
                intended = min(max(intended, left), right)
                if not self._monster_has_support(monster, intended, surface):
                    intended = monster.x

            monster.x = intended
            monster.y = surface.y
            monster.facing = monster.dir
            if turned:
                monster.facing = monster.dir

    def _monster_has_support(self, monster: MonsterState, x: float, surface: Surface) -> bool:
        half = monster.width / 2.0
        return (
            x - half >= surface.x - 0.01
            and x + half <= surface.x + surface.width + 0.01
            and surface.x <= x <= surface.x + surface.width
        )

    def _phase_attack(self, keys: KeyState) -> None:
        if not keys.attack:
            return
        if self.last_attack_at_ms is not None:
            elapsed = self.time_ms - self.last_attack_at_ms
            if elapsed < ATTACK_COOLDOWN_MS:
                return
        self.last_attack_at_ms = self.time_ms
        self.stats.attacks += 1

        exclusion = self._active_melee_exclusion()
        target = self._nearest_monster("melee", excluded_id=exclusion)
        mode = "melee"
        if target is None and self.player_class.ranged_reach > 0:
            target = self._nearest_monster("ranged")
            mode = "ranged"

        if target is None:
            self.stats.misses += 1
            self.player.attack_flash = 1.0
            self._add_event(
                "attack_miss",
                "攻击落空",
                mode=mode,
                x=self.player.x + self.player.facing * min(72.0, self.player_class.melee_reach or 52.0),
                y=self.player.y + 38.0,
                tone="miss",
            )
            return

        damage = MELEE_DAMAGE if mode == "melee" else RANGED_DAMAGE
        target.hp = max(0.0, round(target.hp - damage, 2))
        target.last_hit_at_ms = self.time_ms
        self.stats.hits += 1
        self.stats.damage_dealt = round(self.stats.damage_dealt + damage, 2)
        self.player.attack_flash = 1.0
        if mode == "melee":
            self.last_melee_target_id = target.id
            self.last_melee_hit_at_ms = self.time_ms

        if target.hp <= 0.0:
            target.alive = False
            self.stats.kills += 1
            self._add_event(
                "attack_kill",
                f"击杀 · {target.name}",
                damage=damage,
                target_id=target.id,
                target_name=target.name,
                mode=mode,
                x=target.x,
                y=target.y + target.height * 0.65,
                tone="kill",
            )
            if self.last_melee_target_id == target.id:
                self.last_melee_target_id = None
                self.last_melee_hit_at_ms = None
        else:
            self._add_event(
                "attack_hit",
                f"命中 · {target.name}",
                damage=damage,
                target_id=target.id,
                target_name=target.name,
                mode=mode,
                x=target.x,
                y=target.y + target.height * 0.55,
                tone="hit",
            )

    def _phase_contact_damage(self) -> None:
        self.contact_active = False
        if not self.player.alive:
            return
        player_rect = self._player_rect()
        touching = False
        first_touching: MonsterState | None = None
        for monster in self.monsters:
            if not monster.alive:
                continue
            if self._overlap(player_rect, self._monster_rect(monster)):
                touching = True
                first_touching = monster
                break
        self.contact_active = touching
        if not touching:
            return
        self.stats.contact_ticks += 1
        self.stats.damage_taken = round(self.stats.damage_taken + CONTACT_DAMAGE_PER_STEP, 2)
        self.player.hp = max(0.0, round(self.player.hp - CONTACT_DAMAGE_PER_STEP, 2))
        self.player.hurt_flash = 1.0
        self._add_event(
            "contact_damage",
            f"接触灼伤 · {first_touching.name}" if first_touching else "接触灼伤",
            damage=CONTACT_DAMAGE_PER_STEP,
            target_id=first_touching.id if first_touching else None,
            target_name=first_touching.name if first_touching else None,
            x=self.player.x,
            y=self.player.y + self.player_class.body_height + 12.0,
            tone="danger",
        )
        if self.player.hp <= 0.0:
            self.player.hp = 0.0
            self.player.alive = False
            self.player.grounded = False
            self.player.climbing = False
            self.player.vy = 0.0
            self._add_event(
                "player_down",
                "角色倒下 · 重置场景以复苏",
                x=self.player.x,
                y=self.player.y + self.player_class.body_height * 0.65,
                tone="danger",
            )

    def _update_pose(self) -> None:
        if not self.player.alive:
            self.player.pose = "air"
        elif self.player.climbing:
            self.player.pose = "climbing"
        elif self.player.grounded:
            self.player.pose = "standing"
        else:
            self.player.pose = "air"

    # ------------------------------------------------------------------
    # serialization
    # ------------------------------------------------------------------
    def snapshot(self) -> GameSnapshot:
        cooldown_remaining = 0
        if self.last_attack_at_ms is not None:
            elapsed = self.time_ms - self.last_attack_at_ms
            cooldown_remaining = max(0, ATTACK_COOLDOWN_MS - elapsed)
        player_snapshot = PlayerSnapshot(
            **self.player.model_dump(),
            attack_cooldown_remaining_ms=cooldown_remaining,
        )
        pressed_labels = [KEY_LABELS[name] for name in self.keys.held] if self.keys.held else ["待机"]
        return GameSnapshot(
            game_id=self.game_id,
            scene=self.scene,
            player_class=self.player_class,
            player=player_snapshot,
            monsters=[monster.model_copy(deep=True) for monster in self.monsters],
            stats=self.stats.model_copy(deep=True),
            events=[event.model_copy(deep=True) for event in self.events],
            step_index=self.step_index,
            time_ms=self.time_ms,
            keys=self.keys.model_copy(deep=True),
            pressed_labels=pressed_labels,
            world=WorldSnapshot(),
            attack_ready=self.player.alive
            and (self.last_attack_at_ms is None or cooldown_remaining == 0),
            contact_active=self.contact_active,
            deterministic_seed=0,
        )
