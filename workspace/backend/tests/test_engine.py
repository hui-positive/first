from __future__ import annotations

import pytest

from backend.app.engine import (
    ATTACK_COOLDOWN_MS,
    CLIMB_SPEED,
    GRAVITY,
    JUMP_VELOCITY,
    MELEE_DAMAGE,
    MOVE_SPEED,
    RANGED_DAMAGE,
    GameEngine,
)


def make_engine(profession_id: str = "riftblade") -> GameEngine:
    engine = GameEngine(profession_id, "forgotten-gallery")
    for monster in engine.state.monsters:
        monster.alive = False
    return engine


def place_monster(engine: GameEngine, monster_id: str, x: float, y: float = 90) -> None:
    monster = next(m for m in engine.state.monsters if m.id == monster_id)
    monster.x = x
    monster.y = y
    monster.health = monster.max_health
    monster.alive = True


def test_initial_state_and_fixed_step_clock() -> None:
    engine = GameEngine("riftblade", "forgotten-gallery")
    assert engine.state.tick == 0
    assert engine.state.time_ms == 0
    state = engine.step([])
    assert state.tick == 1
    assert state.time_ms == 50
    assert state.pose == "standing"


def test_horizontal_speed_is_eight_per_step_and_facing_changes() -> None:
    engine = make_engine()
    start_x = engine.state.x
    state = engine.step(["right"])
    assert state.x == pytest.approx(start_x + MOVE_SPEED)
    assert state.facing == 1
    state = engine.step(["left", "right"])
    assert state.x == pytest.approx(start_x + MOVE_SPEED)
    state = engine.step(["left"])
    assert state.x == pytest.approx(start_x)
    assert state.facing == -1


def test_jump_velocity_and_gravity() -> None:
    engine = make_engine()
    initial_y = engine.state.y
    state = engine.step(["jump"])
    assert state.y == pytest.approx(initial_y + JUMP_VELOCITY)
    assert state.vy == pytest.approx(JUMP_VELOCITY - GRAVITY)
    assert state.pose == "airborne"
    state = engine.step([])
    assert state.y == pytest.approx(initial_y + JUMP_VELOCITY * 2 - GRAVITY)
    assert state.grounded is False


def test_platform_only_blocks_descending_from_above() -> None:
    engine = make_engine()
    engine.state.x = 200
    engine.state.y = 270
    engine.state.vy = -20
    engine.state.grounded = False
    state = engine.step([])
    assert state.y == 258
    assert state.vy == 0
    assert state.grounded is True

    engine.state.x = 200
    engine.state.y = 250
    engine.state.vy = 24
    engine.state.grounded = False
    state = engine.step([])
    assert state.y > 258


def test_ladder_snap_and_four_units_per_step() -> None:
    engine = make_engine()
    engine.state.x = 226
    engine.state.y = 90
    state = engine.step(["up"])
    assert state.climbing is True
    assert state.x == 230
    assert state.y == pytest.approx(90 + CLIMB_SPEED)
    assert state.pose == "climbing"
    state = engine.step(["up"])
    assert state.y == pytest.approx(90 + CLIMB_SPEED * 2)


def test_melee_attack_cooldown_damage_and_lockout() -> None:
    engine = make_engine()
    place_monster(engine, "gallery-1", 178)
    states = [engine.step(["attack"]) for _ in range(21)]
    assert states[0].stats.attacks == 1
    assert states[0].stats.hits == 1
    assert states[0].monsters[0].health == 20 - MELEE_DAMAGE
    assert states[0].attack_events[-1].result == "hit"
    assert states[5].stats.attacks == 2
    assert states[5].attack_events[-1].result == "miss"
    assert states[5].monsters[0].health == 10
    assert states[20].time_ms == 1050
    assert states[20].attack_events[-1].result == "kill"
    assert states[20].stats.kills == 1


def test_ranged_damage_and_hybrid_prefers_melee_target() -> None:
    ranged = make_engine("stringrunner")
    place_monster(ranged, "gallery-1", 300)
    state = ranged.step(["attack"])
    assert state.attack_events[-1].attack_type == "ranged"
    assert state.attack_events[-1].damage == RANGED_DAMAGE
    assert state.monsters[0].health == 20 - RANGED_DAMAGE

    close = make_engine("stringrunner")
    place_monster(close, "gallery-1", 140)
    place_monster(close, "gallery-2", 330)
    state = close.step(["attack"])
    assert state.attack_events[-1].attack_type == "melee"
    assert state.attack_events[-1].damage == MELEE_DAMAGE
    assert state.monsters[0].health == 20 - MELEE_DAMAGE
    assert state.monsters[1].health == 30


def test_targets_must_be_forward_and_nearest_is_selected() -> None:
    engine = make_engine("stringrunner")
    place_monster(engine, "gallery-1", 45)
    state = engine.step(["attack"])
    assert state.attack_events[-1].result == "miss"
    assert state.stats.hits == 0

    engine.reset()
    for monster in engine.state.monsters:
        monster.alive = False
    place_monster(engine, "gallery-1", 330)
    place_monster(engine, "gallery-2", 240)
    state = engine.step(["attack"])
    assert state.attack_events[-1].monster_id == "gallery-2"


def test_dead_monsters_are_never_targeted_again() -> None:
    engine = make_engine()
    first = next(m for m in engine.state.monsters if m.id == "gallery-1")
    first.health = 1
    first.alive = True
    first.x = 178
    state = engine.step(["attack"])
    assert state.attack_events[-1].result == "kill"
    assert first.alive is False
    for _ in range(5):
        state = engine.step(["attack"])
    assert state.time_ms == 300
    assert state.attack_events[-1].result == "miss"


def test_same_inputs_produce_identical_state() -> None:
    sequence = [
        ["right"],
        ["right", "jump"],
        ["attack"],
        ["right", "attack"],
        [],
        ["left", "attack"],
    ] * 8
    first = GameEngine("shuttle", "crystal-vein").run(sequence)
    second = GameEngine("shuttle", "crystal-vein").run(sequence)
    assert first.model_dump() == second.model_dump()
    assert first.tick == len(sequence)
    assert first.time_ms == len(sequence) * 50

def test_consecutive_melee_rotates_targets_with_per_target_lockout() -> None:
    engine = make_engine()
    place_monster(engine, "gallery-1", 160)
    place_monster(engine, "gallery-2", 180)
    states = [engine.step(["attack"]) for _ in range(21)]
    assert states[0].attack_events[-1].monster_id == "gallery-1"
    assert states[5].attack_events[-1].monster_id == "gallery-2"
    assert states[10].attack_events[-1].result == "miss"
    assert states[20].time_ms == 1050
    assert states[20].attack_events[-1].monster_id == "gallery-1"
    assert states[20].stats.hits == 3