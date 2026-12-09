from __future__ import annotations

from fastapi.testclient import TestClient

from app.engine import GameEngine
from app.main import app
from app.scenes import PROFESSIONS, SCENES


def make_engine(profession: str = "riftblade", scene: str = "dusk_ruins") -> GameEngine:
    return GameEngine(profession, scene, "test-session")


def place_monster(engine: GameEngine, index: int, x: float, y: float = 580.0) -> None:
    monster = engine.state.monsters[index]
    monster.x = x
    monster.y = y
    monster.alive = True


def test_every_profession_and_scene_bootstraps() -> None:
    assert set(PROFESSIONS) == {"riftblade", "stringwalker", "flyshuttle", "crystalwarden"}
    assert set(SCENES) == {"dusk_ruins", "frost_spire", "ember_works"}
    for profession_id in PROFESSIONS:
        for scene_id in SCENES:
            engine = make_engine(profession_id, scene_id)
            state = engine.snapshot()
            assert state.time_ms == 0
            assert state.character.hp == 100
            assert len(state.monsters) >= 4
            assert all(monster.alive for monster in state.monsters)


def test_horizontal_movement_is_exactly_eight_units() -> None:
    engine = make_engine()
    start_x = engine.state.character.x
    assert engine.step(["right"]).character.x == start_x + 8
    assert engine.step(["left"]).character.x == start_x
    assert engine.step(["a"]).character.x == start_x - 8
    assert engine.step(["d"]).character.x == start_x


def test_jump_velocity_gravity_and_air_pose() -> None:
    engine = make_engine()
    start_y = engine.state.character.y
    state = engine.step(["jump"])
    assert state.character.y == start_y - 24
    assert state.character.vy == 22
    assert state.character.grounded is False
    assert state.character.pose == "air"
    state = engine.step([])
    assert state.character.y == start_y - 46
    assert state.character.vy == 20


def test_one_way_platform_lands_only_from_above() -> None:
    engine = make_engine()
    character = engine.state.character
    character.x = 820
    character.y = 450
    character.vy = -20
    character.grounded = False
    state = engine.step([])
    assert state.character.y == 462
    assert state.character.grounded is True

    character = engine.state.character
    character.x = 760
    character.y = 500
    character.vy = 0
    character.grounded = False
    start_x = character.x
    state = engine.step(["right"])
    assert state.character.x == start_x + 8


def test_ladder_snap_and_four_unit_climb() -> None:
    engine = make_engine()
    character = engine.state.character
    character.x = 898
    character.y = 566
    character.grounded = True
    state = engine.step(["up"])
    assert state.character.climbing is True
    assert state.character.active_ladder_id == "dusk_l2"
    assert state.character.pose == "climbing"
    assert state.character.y == 562
    state = engine.step(["up"])
    assert state.character.y == 558
    state = engine.step(["down"])
    assert state.character.y == 562


def test_ranged_attack_does_seven_damage_and_counts_stats() -> None:
    engine = make_engine("stringwalker")
    state = engine.step(["attack"])
    assert state.stats.attacks == 1
    assert state.stats.hits == 1
    assert state.stats.damage_dealt == 7
    assert state.monsters[0].hp == 25
    assert state.events[-1].category == "hit"
    assert state.events[-1].attack_mode == "ranged"


def test_ranged_profession_prefers_melee_target() -> None:
    engine = make_engine("stringwalker")
    place_monster(engine, 0, 132)
    state = engine.step(["attack"])
    assert state.monsters[0].hp == 22
    assert state.stats.damage_dealt == 10
    assert state.events[-1].attack_mode == "melee"


def test_melee_cooldown_is_250ms() -> None:
    engine = make_engine()
    place_monster(engine, 0, 132)
    engine.state.monsters[0].hp = 100
    engine.state.monsters[0].max_hp = 100

    state = engine.step(["attack"])
    assert state.stats.attacks == 1
    state = engine.step_many(["attack"], 4)
    assert state.stats.attacks == 1
    state = engine.step(["attack"])
    assert state.stats.attacks == 2
    assert state.stats.misses == 1
    assert state.monsters[0].hp == 90


def test_melee_recent_target_exclusion_and_reaquire() -> None:
    engine = make_engine()
    place_monster(engine, 0, 132)
    place_monster(engine, 1, 172)
    engine.state.monsters[0].hp = 100
    engine.state.monsters[1].hp = 100

    first = engine.step(["attack"])
    assert first.monsters[0].hp == 90
    assert first.monsters[1].hp == 100

    second = engine.step_many(["attack"], 5)
    assert second.stats.attacks == 2
    assert second.monsters[0].hp == 90
    assert second.monsters[1].hp == 90

    third = engine.step_many(["attack"], 8)
    assert third.stats.attacks >= 3
    assert third.stats.misses >= 1


def test_miss_event_has_no_damage() -> None:
    engine = make_engine()
    for monster in engine.state.monsters:
        monster.alive = False
    state = engine.step(["attack"])
    assert state.stats.attacks == 1
    assert state.stats.hits == 0
    assert state.stats.misses == 1
    assert state.events[-1].category == "miss"


def test_kill_event_and_dead_monster_exit_targeting() -> None:
    engine = make_engine()
    place_monster(engine, 0, 132)
    engine.state.monsters[0].hp = 10
    state = engine.step(["attack"])
    assert state.stats.hits == 1
    assert state.stats.kills == 1
    assert state.monsters[0].alive is False
    assert state.events[-1].category == "kill"
    assert any(item.kind == "kill" for item in state.floating_texts)

    dead_id = state.monsters[0].id
    next_state = engine.step_many(["attack"], 6)
    assert dead_id not in [event.target_id for event in next_state.events[-5:] if event.category == "hit"]


def test_attack_mirrors_hitbox_when_facing_left() -> None:
    engine = make_engine()
    character = engine.state.character
    character.x = 220
    place_monster(engine, 0, 130)
    state = engine.step(["left", "attack"])
    assert state.character.facing == -1
    assert state.monsters[0].hp < 32
    assert state.events[-1].attack_mode == "melee"


def test_patrol_bounds_are_clamped_to_standable_platform() -> None:
    engine = make_engine("stringwalker", "frost_spire")
    for monster in engine.state.monsters:
        floor = next(platform for platform in engine.state.platforms if platform.id == monster.floor_id)
        assert monster.patrol_left >= floor.x + 11
        assert monster.patrol_right + monster.width <= floor.x + floor.width - 11
        assert monster.x >= monster.patrol_left
        assert monster.x <= monster.patrol_right

def test_contact_damage_is_once_per_second_across_overlapping_monsters() -> None:
    engine = make_engine()
    place_monster(engine, 0, 116)
    place_monster(engine, 1, 112)
    state = engine.step([])
    assert state.character.hp == 90
    assert state.stats.contact_damage_events == 1
    assert state.stats.damage_taken == 10
    assert state.events[-1].category == "contact"
    assert state.floating_texts[-1].kind == "contact"

    state = engine.step_many([], 19)
    assert state.character.hp == 90
    assert state.stats.contact_damage_events == 1

    state = engine.step([])
    assert state.character.hp == 80
    assert state.stats.contact_damage_events == 2


def test_death_and_reset_restore_initial_state() -> None:
    engine = make_engine()
    place_monster(engine, 0, 116)
    engine.state.character.hp = 10
    state = engine.step([])
    assert state.character.hp == 0
    assert state.character.alive is False
    assert state.game_over is True
    frozen_tick = state.tick
    assert engine.step(["right"]).tick == frozen_tick

    reset = engine.reset()
    assert reset.tick == 0
    assert reset.time_ms == 0
    assert reset.character.hp == 100
    assert reset.character.alive is True
    assert reset.game_over is False
    assert reset.stats.attacks == 0


def test_monster_patrol_bounds_and_turnaround() -> None:
    engine = make_engine()
    monster = engine.state.monsters[0]
    assert monster.speed == 2.0
    first_x = monster.x
    state = engine.step([])
    assert state.monsters[0].x == first_x - 2

    monster = engine.state.monsters[0]
    monster.x = monster.patrol_left + 1
    monster.facing = -1
    state = engine.step([])
    assert state.monsters[0].facing == 1
    assert state.monsters[0].x > monster.patrol_left

    dead_monster = engine.state.monsters[1]
    dead_monster.alive = False
    dead_x = dead_monster.x
    state = engine.step([])
    assert state.monsters[1].x == dead_x


def test_monster_turns_before_wall() -> None:
    engine = make_engine()
    monster = engine.state.monsters[0]
    monster.x = 690
    monster.facing = 1
    monster.patrol_left = 600
    monster.patrol_right = 780
    state = engine.step([])
    moved = state.monsters[0]
    assert moved.facing == -1
    assert moved.x == 688
    assert not (moved.x + moved.width > 735 and moved.x < 767)

def test_same_inputs_are_fully_deterministic() -> None:
    sequence = [
        ["right"],
        ["right", "jump"],
        ["right", "attack"],
        ["attack"],
        [],
        ["left", "up"],
        ["down", "attack"],
    ]
    first = make_engine("crystalwarden", "frost_spire")
    second = make_engine("crystalwarden", "frost_spire")
    for keys in sequence:
        first.step(keys)
        second.step(keys)
    first_state = first.snapshot().model_dump()
    second_state = second.snapshot().model_dump()
    assert first_state == second_state


def test_api_session_lifecycle() -> None:
    client = TestClient(app)
    meta = client.get("/api/game/meta")
    assert meta.status_code == 200
    assert len(meta.json()["professions"]) == 4
    assert len(meta.json()["scenes"]) == 3

    created = client.post(
        "/api/game/sessions",
        json={"profession_id": "flyshuttle", "scene_id": "ember_works"},
    )
    assert created.status_code == 201
    body = created.json()
    session_id = body["session_id"]
    assert body["scene_id"] == "ember_works"

    stepped = client.post(
        f"/api/game/sessions/{session_id}/step",
        json={"keys": ["right", "attack"], "steps": 2},
    )
    assert stepped.status_code == 200
    assert stepped.json()["time_ms"] == 100
    assert stepped.json()["stats"]["attacks"] == 1

    reset = client.post(f"/api/game/sessions/{session_id}/reset")
    assert reset.status_code == 200
    assert reset.json()["tick"] == 0

    deleted = client.delete(f"/api/game/sessions/{session_id}")
    assert deleted.status_code == 204
    assert client.get(f"/api/game/sessions/{session_id}").status_code == 404