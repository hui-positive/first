from __future__ import annotations

from pathlib import Path
from threading import RLock
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .engine import (
    ATTACK_COOLDOWN_MS,
    MELEE_DAMAGE,
    RANGED_DAMAGE,
    STEP_MS,
    GameEngine,
)
from .models import (
    BatchStepRequest,
    BootstrapResponse,
    CreateSessionRequest,
    HealthResponse,
    ReplayRequest,
    ResetSessionRequest,
    SessionResponse,
    StepRequest,
    StepResponse,
)
from .scenes import PROFESSIONS, SCENES, get_profession, get_scene
from . import __version__


app = FastAPI(
    title="Rift Protocol API",
    description="Deterministic 2D platform action simulator",
    version=__version__,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Session:
    def __init__(self, profession_id: str, scene_id: str) -> None:
        self.engine = GameEngine(profession_id, scene_id)


SESSIONS: dict[str, Session] = {}
SESSION_LOCK = RLock()


def _get_session(session_id: str) -> Session:
    try:
        return SESSIONS[session_id]
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Session not found") from exc


def _session_response(session_id: str, session: Session) -> SessionResponse:
    return SessionResponse(
        session_id=session_id,
        profession=session.engine.profession,
        scene=session.engine.scene,
        state=session.engine.snapshot(),
    )


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok", version=__version__)


@app.get("/api/bootstrap", response_model=BootstrapResponse)
def bootstrap() -> BootstrapResponse:
    return BootstrapResponse(
        professions=PROFESSIONS,
        scenes=SCENES,
        step_ms=STEP_MS,
        attack_cooldown_ms=ATTACK_COOLDOWN_MS,
        melee_damage=MELEE_DAMAGE,
        ranged_damage=RANGED_DAMAGE,
    )


@app.post("/api/sessions", response_model=SessionResponse, status_code=201)
def create_session(request: CreateSessionRequest) -> SessionResponse:
    try:
        get_profession(request.profession_id)
        get_scene(request.scene_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    session_id = uuid4().hex
    session = Session(request.profession_id, request.scene_id)
    with SESSION_LOCK:
        SESSIONS[session_id] = session
    return _session_response(session_id, session)


@app.get("/api/sessions/{session_id}", response_model=SessionResponse)
def get_session(session_id: str) -> SessionResponse:
    with SESSION_LOCK:
        return _session_response(session_id, _get_session(session_id))


@app.post("/api/sessions/{session_id}/step", response_model=StepResponse)
def step_session(session_id: str, request: StepRequest) -> StepResponse:
    with SESSION_LOCK:
        session = _get_session(session_id)
        state = session.engine.step(request.held)
        return StepResponse(session_id=session_id, state=state)


@app.post("/api/sessions/{session_id}/run", response_model=StepResponse)
def run_session(session_id: str, request: BatchStepRequest) -> StepResponse:
    with SESSION_LOCK:
        session = _get_session(session_id)
        state = session.engine.run([item.held for item in request.inputs])
        return StepResponse(session_id=session_id, state=state)


@app.post("/api/sessions/{session_id}/reset", response_model=SessionResponse)
def reset_session(
    session_id: str, request: ResetSessionRequest | None = None
) -> SessionResponse:
    with SESSION_LOCK:
        session = _get_session(session_id)
        if request and request.profession_id:
            try:
                get_profession(request.profession_id)
            except ValueError as exc:
                raise HTTPException(status_code=422, detail=str(exc)) from exc
            session.engine.profession = get_profession(request.profession_id)
        if request and request.scene_id:
            try:
                get_scene(request.scene_id)
            except ValueError as exc:
                raise HTTPException(status_code=422, detail=str(exc)) from exc
            session.engine.scene = get_scene(request.scene_id)
        state = session.engine.reset()
        return SessionResponse(
            session_id=session_id,
            profession=session.engine.profession,
            scene=session.engine.scene,
            state=state,
        )


@app.delete("/api/sessions/{session_id}", status_code=204)
def delete_session(session_id: str) -> None:
    with SESSION_LOCK:
        if session_id not in SESSIONS:
            raise HTTPException(status_code=404, detail="Session not found")
        del SESSIONS[session_id]


# A stateless replay entry point is useful for deterministic verification.
@app.post("/api/simulate", response_model=StepResponse)
def simulate_replay(request: ReplayRequest) -> StepResponse:
    try:
        engine = GameEngine(request.profession_id, request.scene_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    state = engine.run([item.held for item in request.inputs])
    return StepResponse(session_id="replay", state=state)

# Serve the production Vite bundle from the same process when it is available.
FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if FRONTEND_DIST.is_dir():
    from fastapi.staticfiles import StaticFiles

    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")