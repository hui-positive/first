from fastapi.testclient import TestClient

from backend.app.main import app


client = TestClient(app)


def test_bootstrap_and_health() -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    response = client.get("/api/bootstrap")
    assert response.status_code == 200
    body = response.json()
    assert len(body["professions"]) == 4
    assert len(body["scenes"]) >= 3
    assert body["step_ms"] == 50
    assert body["attack_cooldown_ms"] == 250


def test_session_step_reset_and_run() -> None:
    created = client.post(
        "/api/sessions",
        json={"profession_id": "crystal", "scene_id": "crystal-vein"},
    )
    assert created.status_code == 201
    body = created.json()
    session_id = body["session_id"]
    assert body["state"]["tick"] == 0

    stepped = client.post(
        f"/api/sessions/{session_id}/step", json={"held": ["right", "attack"]}
    )
    assert stepped.status_code == 200
    assert stepped.json()["state"]["tick"] == 1
    assert stepped.json()["state"]["held_keys"] == ["right", "attack"]

    batch = client.post(
        f"/api/sessions/{session_id}/run",
        json={"inputs": [{"held": ["left"]}, {"held": ["jump"]}]},
    )
    assert batch.status_code == 200
    assert batch.json()["state"]["tick"] == 3

    reset = client.post(f"/api/sessions/{session_id}/reset", json={})
    assert reset.status_code == 200
    assert reset.json()["state"]["tick"] == 0
    assert reset.json()["state"]["stats"]["attacks"] == 0


def test_unknown_session_returns_404() -> None:
    response = client.post("/api/sessions/not-real/step", json={"held": []})
    assert response.status_code == 404

def test_replay_endpoint_is_deterministic() -> None:
    payload = {
        "profession_id": "shuttle",
        "scene_id": "forgotten-gallery",
        "inputs": [
            {"held": ["right"]},
            {"held": ["right", "jump"]},
            {"held": ["attack"]},
            {"held": []},
            {"held": ["attack"]},
        ],
    }
    first = client.post("/api/simulate", json=payload)
    second = client.post("/api/simulate", json=payload)
    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["state"] == second.json()["state"]
    assert first.json()["state"]["tick"] == 5
