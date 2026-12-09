from __future__ import annotations

from app.engine import GameEngine
from app.models import KeyState
from app.scenes import CLASSES_BY_ID, PLAYER_CLASSES, SCENES_BY_ID


def make_engine(class_id: str = "riftblade", scene_id: str = "ember-frontier") -> GameEngine:
    return GameEngine("extended-rules", class_id, scene_id)


def monster(engine: GameEngine, monster_id: str):
    return next(item for item in engine.monsters if item.id == monster_id)


def test_all_classes_have_distinct_attack_profiles_and_valid_scene_reset():
    assert len(PLAYER_CLASSES) == 4
    styles = {player.attack_style for player in PLAYER_CLASSES}
    assert styles == {"blade", "bow", "shuriken", "crystal"}
    assert CLASSES_BY_ID["riftblade"].archetype == "melee"
    assert CLASSES_BY_ID["riftblade"].ranged_reach == 0
    for class_id in CLASSES_BY_ID:
        for scene_id in SCENES_BY_ID:
            engine = make_engine(class_id, scene_id)
            snapshot = engine.reset()
            assert snapshot.player_class.id == class_id
            assert snapshot.scene.id == scene_id
            assert snapshot.player.alive is True
            assert snapshot.player.hp == snapshot.player.max_hp
            assert snapshot.stats.attacks == 0
            assert snapshot.step_index == 0


def test_attack_rectangle_respects_facing_and_chooses_nearest_euclidean_target():
    engine = make_engine()
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    brute = monster(engine, "iron-brute")
    engine.player.x = 420
    hound.alive, hound.x, hound.y, hound.hp = True, 466, engine.player.y + 2, 40
    brute.alive, brute.x, brute.y, brute.hp = True, 466, engine.player.y + 45, 40

    snapshot = engine.step(KeyState(attack=True))
    assert hound.hp == 30
    assert brute.hp == 40
    assert snapshot.events[-1].target_id == hound.id

    engine = make_engine()
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    hound.alive, hound.hp = True, 40
    engine.player.x = 500
    engine.player.facing = -1
    hound.x = 455
    snapshot = engine.step(KeyState(attack=True))
    assert hound.hp == 30
    assert snapshot.events[-1].type == "attack_hit"


def test_ranged_fallback_and_melee_priority():
    engine = make_engine("stringwalker")
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    hound.alive, hound.x, hound.hp = True, 510, 40
    engine.player.x = 420
    snapshot = engine.step(KeyState(attack=True))
    assert snapshot.events[-1].mode == "ranged"
    assert snapshot.events[-1].damage == 7
    assert hound.hp == 33

    engine.reset()
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    hound.alive, hound.x, hound.hp = True, 460, 40
    engine.player.x = 420
    snapshot = engine.step(KeyState(attack=True))
    attacks = [event for event in snapshot.events if event.type.startswith("attack_")]
    assert attacks[-1].mode == "melee"
    assert attacks[-1].damage == 10
    assert hound.hp == 30


def test_miss_hit_kill_events_and_dead_monster_stops_moving_and_hurting():
    engine = make_engine()
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    hound.alive, hound.hp = True, 10
    engine.player.x = 200
    snapshot = engine.step(KeyState(attack=True))
    assert snapshot.events[-1].type == "attack_miss"
    assert snapshot.stats.misses == 1

    engine = make_engine()
    for item in engine.monsters:
        item.alive = False
    hound = monster(engine, "cinder-hound")
    hound.alive, hound.x, hound.hp = True, 248, 10
    hound.patrol_left, hound.patrol_right = 220, 300
    engine.player.x = 200
    snapshot = engine.step(KeyState(attack=True))
    assert snapshot.events[-1].type == "attack_kill"
    assert snapshot.stats.hits == 1
    assert snapshot.stats.kills == 1
    assert hound.alive is False
    dead_x = hound.x
    for _ in range(30):
        snapshot = engine.step(KeyState(attack=False))
    assert hound.x == dead_x
    assert all(event.type != "contact_damage" for event in snapshot.events)


def test_contact_damage_is_reduced_to_pause_after_death_and_reset_restores():
    engine = make_engine()
    hound = monster(engine, "cinder-hound")
    brute = monster(engine, "iron-brute")
    engine.player.x = 470
    hound.x, brute.x = 470, 470
    engine.player.hp = 0.5
    snapshot = engine.step(KeyState())
    assert snapshot.player.hp == 0
    assert snapshot.player.alive is False
    assert snapshot.stats.contact_ticks == 1
    assert len([event for event in snapshot.events if event.type == "contact_damage"]) == 1
    stopped_time = snapshot.time_ms
    snapshot = engine.step(KeyState(right=True, attack=True))
    assert snapshot.time_ms == stopped_time + 50
    assert snapshot.player.x == 470
    snapshot = engine.reset()
    assert snapshot.player.alive is True
    assert snapshot.player.hp == 100
    assert all(item.alive for item in snapshot.monsters)


def test_ladder_snap_requires_proximity_and_climb_pose_is_reported():
    engine = make_engine()
    engine.player.x = 330 + 35
    snapshot = engine.step(KeyState(up=True))
    assert snapshot.player.climbing is False
    assert snapshot.player.pose in {"standing", "air"}

    engine = make_engine()
    engine.player.x = 330
    snapshot = engine.step(KeyState(up=True))
    assert snapshot.player.climbing is True
    assert snapshot.player.pose == "climbing"
    assert snapshot.player.y == 96
def test_api_delete_and_empty_reset_are_supported():
    from fastapi.testclient import TestClient

    from app.main import app

    client = TestClient(app)
    created = client.post("/api/games", json={})
    assert created.status_code == 201
    game_id = created.json()["game_id"]
    reset = client.post(f"/api/games/{game_id}/reset")
    assert reset.status_code == 200
    assert reset.json()["step_index"] == 0
    deleted = client.delete(f"/api/games/{game_id}")
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True, "game_id": game_id}
    assert client.get(f"/api/games/{game_id}").status_code == 404