from __future__ import annotations

import copy

from fastapi.testclient import TestClient

from app.engine import (
    ATTACK_COOLDOWN_MS,
    CONTACT_DAMAGE_PER_STEP,
    FIXED_STEP_MS,
    GRAVITY_PER_STEP,
    MELEE_LOCKOUT_MS,
    GameEngine,
)
from app.main import app
from app.models import KeyState
from app.scenes import SCENES_BY_ID, build_monster_states, scene_surface


def make_engine(class_id: str = "riftblade", scene_id: str = "ember-frontier") -> GameEngine:
    return GameEngine("test-game", class_id, scene_id)


def monster(engine: GameEngine, monster_id: str):
    return next(item for item in engine.monsters if item.id == monster_id)


def attack_events(snapshot):
    return [event for event in snapshot.events if event.type.startswith("attack_")]


def test_catalog_has_four_classes_and_multiple_scenes():
    from app.scenes import PLAYER_CLASSES, SCENES

    assert [item.id for item in PLAYER_CLASSES] == [
        "riftblade",
        "stringwalker",
        "shuttler",
        "crystalist",
    ]
    assert {item.id for item in PLAYER_CLASSES} == {
        "riftblade",
        "stringwalker",
        "shuttler",
        "crystalist",
    }
    assert len(SCENES) >= 3
    assert all(scene.ladders and scene.surfaces and scene.monsters for scene in SCENES)


def test_fixed_step_and_horizontal_speed():
    engine = make_engine()
    start_x = engine.player.x
    snapshot = engine.step(KeyState(right=True))
    assert snapshot.step_index == 1
    assert snapshot.time_ms == FIXED_STEP_MS
    assert snapshot.player.x == start_x + 8
    snapshot = engine.step(KeyState(left=True))
    assert snapshot.player.x == start_x


def test_jump_velocity_and_gravity_order():
    engine = make_engine()
    ground_y = engine.player.y
    snapshot = engine.step(KeyState(jump=True))
    assert snapshot.player.y == ground_y + 24
    assert snapshot.player.vy == 24 - GRAVITY_PER_STEP
    assert snapshot.player.pose == "air"
    snapshot = engine.step(KeyState())
    assert snapshot.player.y == ground_y + 24 + 22


def test_one_way_platform_blocks_only_descending_body():
    engine = make_engine()
    for item in engine.monsters:
        item.alive = False
    engine.player.x = 700
    # Rising through the top edge must not collide.
    snapshot = engine.step(KeyState(jump=True))
    for _ in range(6):
        snapshot = engine.step(KeyState())
    assert snapshot.player.y > 215
    assert snapshot.player.grounded is False
    # Descending eventually lands on the platform top.
    for _ in range(20):
        snapshot = engine.step(KeyState())
        if snapshot.player.grounded:
            break
    assert snapshot.player.grounded is True
    assert snapshot.player.y == 215


def test_ladder_snap_climb_speed_and_pose():
    engine = make_engine()
    engine.player.x = 330
    snapshot = engine.step(KeyState(up=True))
    assert snapshot.player.climbing is True
    assert snapshot.player.ladder_id == "ash-l1"
    assert snapshot.player.x == 330
    assert snapshot.player.y == 96
    assert snapshot.player.pose == "climbing"
    snapshot = engine.step(KeyState(up=True))
    assert snapshot.player.y == 100
    assert snapshot.player.pose == "climbing"


def test_melee_damage_and_attack_cooldown_while_held():
    engine = make_engine()
    engine.player.x = 430
    target = monster(engine, "cinder-hound")
    start_hp = target.hp
    snapshot = engine.step(KeyState(attack=True))
    assert target.hp == start_hp - 10
    assert snapshot.stats.attacks == 1
    assert snapshot.stats.hits == 1
    snapshot = engine.step(KeyState(attack=True))
    assert target.hp == start_hp - 10
    assert snapshot.stats.attacks == 1
    for _ in range(4):
        snapshot = engine.step(KeyState(attack=True))
    assert snapshot.stats.attacks == 2
    assert snapshot.time_ms - FIXED_STEP_MS == ATTACK_COOLDOWN_MS


def test_ranged_damage_and_melee_priority_for_ranged_classes():
    engine = make_engine("stringwalker")
    target = monster(engine, "cinder-hound")
    engine.player.x = 100
    snapshot = engine.step(KeyState(attack=True))
    assert target.hp == 23
    ranged_event = attack_events(snapshot)[-1]
    assert ranged_event.type == "attack_hit"
    assert ranged_event.mode == "ranged"
    assert ranged_event.damage == 7

    engine = make_engine("stringwalker")
    target = monster(engine, "cinder-hound")
    engine.player.x = 430
    snapshot = engine.step(KeyState(attack=True))
    # Player overlaps the hound; melee is selected before ranged fallback.
    assert target.hp == 20
    melee_event = attack_events(snapshot)[-1]
    assert melee_event.mode == "melee"
    assert melee_event.damage == 10


def test_attack_only_hits_front_rectangle_and_nearest_target():
    engine = make_engine()
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    hound.alive, hound.x, hound.hp = True, 470, 30
    engine.player.x = 520
    snapshot = engine.step(KeyState(attack=True))
    assert attack_events(snapshot)[-1].type == "attack_miss"
    assert hound.hp == 30

    engine.reset()
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    brute = monster(engine, "iron-brute")
    hound.alive, hound.x, hound.hp = True, 450, 30
    brute.alive, brute.x, brute.hp = True, 492, 50
    engine.player.x = 414
    snapshot = engine.step(KeyState(attack=True))
    assert attack_events(snapshot)[-1].target_id == "cinder-hound"
    assert hound.hp == 20


def test_consecutive_melee_excludes_recent_target_for_1000ms():
    engine = make_engine()
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    brute = monster(engine, "iron-brute")
    hound.alive, hound.x, hound.hp = True, 450, 60
    brute.alive, brute.x, brute.hp = True, 500, 60
    brute.patrol_left, brute.patrol_right = 430, 560
    engine.player.x = 414
    engine.step(KeyState(attack=True))
    assert hound.hp == 50
    assert engine.last_melee_target_id == "cinder-hound"
    for _ in range(5):
        snapshot = engine.step(KeyState(attack=True))
    assert attack_events(snapshot)[-1].target_id == "iron-brute"
    assert brute.hp < 60
    assert engine.time_ms == 300
    # Reach the exact 1000 ms boundary and verify the lock releases.
    while engine.time_ms < 1300:
        engine.step(KeyState())
    assert engine.time_ms - engine.last_melee_hit_at_ms >= MELEE_LOCKOUT_MS
    assert engine._active_melee_exclusion() is None


def test_contact_damage_is_applied_once_per_step_and_events_are_red_damage():
    engine = make_engine()
    hound = monster(engine, "cinder-hound")
    brute = monster(engine, "iron-brute")
    engine.player.x = 470
    hound.x = 470
    brute.x = 470
    snapshot = engine.step(KeyState())
    assert snapshot.player.hp == 100 - CONTACT_DAMAGE_PER_STEP
    assert snapshot.stats.contact_ticks == 1
    contact_events = [event for event in snapshot.events if event.type == "contact_damage"]
    assert len(contact_events) == 1
    assert contact_events[-1].damage == CONTACT_DAMAGE_PER_STEP
    assert contact_events[-1].tone == "danger"


def test_attack_resolves_before_contact_and_kill_prevents_same_step_damage():
    engine = make_engine()
    hound = monster(engine, "cinder-hound")
    hound.hp = 10
    hound.x = 470
    engine.player.x = 470
    snapshot = engine.step(KeyState(attack=True))
    assert hound.alive is False
    assert snapshot.stats.kills == 1
    assert snapshot.player.hp == 100
    assert any(event.type == "attack_kill" for event in snapshot.events)
    assert not any(event.type == "contact_damage" for event in snapshot.events)


def test_player_death_and_reset_restore():
    engine = make_engine()
    hound = monster(engine, "cinder-hound")
    hound.x = 470
    engine.player.x = 470
    engine.player.hp = 0.5
    snapshot = engine.step(KeyState())
    assert snapshot.player.hp == 0
    assert snapshot.player.alive is False
    assert any(event.type == "player_down" for event in snapshot.events)
    snapshot = engine.reset()
    assert snapshot.player.alive is True
    assert snapshot.player.hp == 100
    assert snapshot.step_index == 0
    assert snapshot.player.x == SCENES_BY_ID["ember-frontier"].spawn_x


def test_patrol_is_clamped_to_surface_and_never_falls():
    engine = make_engine()
    engine.player.x = 20
    for _ in range(300):
        snapshot = engine.step(KeyState())
    for state in snapshot.monsters:
        surface = scene_surface(engine.scene, state.surface_id)
        assert state.x >= state.patrol_left - 0.01
        assert state.x <= state.patrol_right + 0.01
        assert state.x - state.width / 2 >= surface.x - 0.01
        assert state.x + state.width / 2 <= surface.x + surface.width + 0.01
        assert state.y == surface.y
        if not state.alive:
            continue


def test_custom_monster_speed_and_patrol_override_are_built_from_scene():
    scene = SCENES_BY_ID["ember-frontier"]
    monsters = build_monster_states(scene)
    hound = next(item for item in monsters if item.id == "cinder-hound")
    assert hound.speed == 2.4
    assert hound.patrol_radius == 125
    default_speed = next(item for item in monsters if item.id == "ember-wisp")
    assert default_speed.speed == 2.0
    assert default_speed.patrol_radius == 64


def test_deterministic_script_produces_identical_snapshots():
    script = [
        (KeyState(right=True, jump=True), 12),
        (KeyState(right=True, attack=True), 24),
        (KeyState(right=True), 18),
        (KeyState(left=True, attack=True), 24),
        (KeyState(up=True), 30),
        (KeyState(down=True, attack=True), 20),
    ]
    first = make_engine("crystalist", "mirror-tide")
    second = make_engine("crystalist", "mirror-tide")
    for keys, count in script:
        for _ in range(count):
            first.step(keys)
            second.step(keys)
    left = first.snapshot().model_dump()
    right = second.snapshot().model_dump()
    assert left == right
    assert left["step_index"] == sum(count for _, count in script)


def test_api_create_step_reset_switch_and_simulate_are_deterministic():
    client = TestClient(app)
    assert client.get("/api/health").status_code == 200
    catalog = client.get("/api/catalog")
    assert catalog.status_code == 200
    assert len(catalog.json()["classes"]) == 4
    created = client.post(
        "/api/games",
        json={"class_id": "shuttler", "scene_id": "frost-spire"},
    )
    assert created.status_code == 201
    game_id = created.json()["game_id"]
    stepped = client.post(
        f"/api/games/{game_id}/step",
        json={"keys": {"right": True, "attack": True}},
    )
    assert stepped.status_code == 200
    assert stepped.json()["step_index"] == 1
    reset = client.post(
        f"/api/games/{game_id}/reset",
        json={"class_id": "crystalist", "scene_id": "mirror-tide"},
    )
    assert reset.status_code == 200
    assert reset.json()["scene"]["id"] == "mirror-tide"
    assert reset.json()["player_class"]["id"] == "crystalist"

    payload = {
        "class_id": "stringwalker",
        "scene_id": "ember-frontier",
        "script": [
            {"steps": 10, "keys": {"right": True}},
            {"steps": 6, "keys": {"attack": True}},
        ],
    }
    one = client.post("/api/simulate", json=payload)
    two = client.post("/api/simulate", json=payload)
    assert one.status_code == 200
    assert one.json()["digest"] == two.json()["digest"]
    assert one.json()["snapshot"] == two.json()["snapshot"]
