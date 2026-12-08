import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { api } from "./api";
import { GameCanvas } from "./components/GameCanvas";
import type {
  BootstrapResponse,
  GameState,
  InputKey,
  ProfessionDefinition,
  SceneDefinition,
  SessionResponse,
} from "./types";

const KEY_BINDINGS: Array<{ id: InputKey; label: string; hint: string }> = [
  { id: "left", label: "A", hint: "←" },
  { id: "right", label: "D", hint: "→" },
  { id: "up", label: "W", hint: "↑" },
  { id: "down", label: "S", hint: "↓" },
  { id: "jump", label: "SPACE", hint: "跳跃" },
  { id: "attack", label: "J", hint: "攻击" },
];

const KEY_MAP: Record<string, InputKey> = {
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  Space: "jump",
  KeyJ: "attack",
  KeyK: "attack",
};

const POSE_LABELS: Record<GameState["pose"], string> = {
  standing: "站立",
  airborne: "空中",
  climbing: "攀爬",
};

function formatClock(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = ms % 1000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

function classVars(profession: ProfessionDefinition): CSSProperties {
  return {
    "--accent": profession.accent,
    "--secondary": profession.secondary,
  } as CSSProperties;
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 54 54" aria-hidden="true">
      <path d="M27 3 49 16.5v21L27 51 5 37.5v-21L27 3Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="m15 35 12-20 6 11 7-5-7 15-6-10-12 9Z" fill="currentColor" opacity=".92" />
      <circle cx="41" cy="13" r="2" fill="currentColor" />
    </svg>
  );
}

function StatTile({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="stat-tile">
      <span className="stat-label">{label}</span>
      <strong className={tone ? `stat-value ${tone}` : "stat-value"}>{value}</strong>
    </div>
  );
}

export default function App() {
  const [bootstrap, setBootstrap] = useState<BootstrapResponse | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [profession, setProfession] = useState<ProfessionDefinition | null>(null);
  const [scene, setScene] = useState<SceneDefinition | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [selectedProfession, setSelectedProfession] = useState("riftblade");
  const [selectedScene, setSelectedScene] = useState("forgotten-gallery");
  const [activeKeys, setActiveKeys] = useState<InputKey[]>([]);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const heldRef = useRef<Set<InputKey>>(new Set());
  const mutationVersion = useRef(0);
  const stepBusyRef = useRef(false);

  const applySession = useCallback((payload: SessionResponse) => {
    setSessionId(payload.session_id);
    setProfession(payload.profession);
    setScene(payload.scene);
    setState(payload.state);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      setBusy(true);
      try {
        const config = await api.bootstrap();
        if (cancelled) return;
        setBootstrap(config);
        const payload = await api.createSession("riftblade", "forgotten-gallery");
        if (cancelled) return;
        applySession(payload);
        setError(null);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "连接模拟引擎失败");
      } finally {
        if (!cancelled) setBusy(false);
      }
    };
    void start();
    return () => {
      cancelled = true;
    };
  }, [applySession]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = KEY_MAP[event.code];
      if (!key) return;
      event.preventDefault();
      if (event.repeat) return;
      heldRef.current.add(key);
      setActiveKeys([...heldRef.current]);
    };
    const up = (event: KeyboardEvent) => {
      const key = KEY_MAP[event.code];
      if (!key) return;
      event.preventDefault();
      heldRef.current.delete(key);
      setActiveKeys([...heldRef.current]);
    };
    const clear = () => {
      heldRef.current.clear();
      setActiveKeys([]);
    };
    window.addEventListener("keydown", down, { passive: false });
    window.addEventListener("keyup", up, { passive: false });
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);

  useEffect(() => {
    if (!running || !sessionId || !state) return;
    let stopped = false;
    let inFlight = false;
    const interval = window.setInterval(async () => {
      if (stopped || inFlight || stepBusyRef.current) return;
      inFlight = true;
      const version = mutationVersion.current;
      try {
        const payload = await api.step(sessionId, [...heldRef.current]);
        if (!stopped && version === mutationVersion.current) {
          setState(payload.state);
        }
      } catch (cause) {
        if (!stopped) {
          setRunning(false);
          setError(cause instanceof Error ? cause.message : "连续推进中断");
        }
      } finally {
        inFlight = false;
      }
    }, 50);
    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [running, sessionId, state !== null]);

  const changeConfiguration = useCallback(
    async (nextProfession: string, nextScene: string) => {
      if (!sessionId) return;
      mutationVersion.current += 1;
      stepBusyRef.current = false;
      setRunning(false);
      heldRef.current.clear();
      setActiveKeys([]);
      setSelectedProfession(nextProfession);
      setSelectedScene(nextScene);
      setBusy(true);
      try {
        const payload = await api.reset(sessionId, nextProfession, nextScene);
        applySession(payload);
        setError(null);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "切换场景失败");
      } finally {
        setBusy(false);
      }
    },
    [applySession, sessionId],
  );

  const resetSimulation = useCallback(async () => {
    if (!sessionId) return;
    mutationVersion.current += 1;
    setRunning(false);
    heldRef.current.clear();
    setActiveKeys([]);
    setBusy(true);
    try {
      const payload = await api.reset(sessionId, selectedProfession, selectedScene);
      applySession(payload);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "重置失败");
    } finally {
      setBusy(false);
    }
  }, [applySession, selectedProfession, selectedScene, sessionId]);

  const stepOnce = useCallback(async () => {
    if (!sessionId || stepBusyRef.current) return;
    setRunning(false);
    mutationVersion.current += 1;
    stepBusyRef.current = true;
    const version = mutationVersion.current;
    try {
      const payload = await api.step(sessionId, [...heldRef.current]);
      if (version === mutationVersion.current) setState(payload.state);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "单步推进失败");
    } finally {
      stepBusyRef.current = false;
    }
  }, [sessionId]);

  if (!bootstrap || !profession || !scene || !state) {
    return (
      <div className="boot-screen">
        <div className="boot-grid" />
        <div className="boot-core">
          <BrandMark />
          <span className="eyebrow">RIFT PROTOCOL // SIMULATION CORE</span>
          <h1>裂境协议</h1>
          <div className="boot-line"><span /></div>
          <p>{error ?? "正在建立确定性模拟链路..."}</p>
          {error && <button onClick={() => window.location.reload()}>重新连接</button>}
        </div>
      </div>
    );
  }

  const hitRate = state.stats.attacks === 0 ? "0%" : `${Math.round((state.stats.hits / state.stats.attacks) * 100)}%`;
  const aliveMonsters = state.monsters.filter((monster) => monster.alive).length;
  const hpPercent = (state.health / state.max_health) * 100;
  const recentEvents = state.attack_events.slice(-8).reverse();

  return (
    <div className="app-shell" style={classVars(profession)}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <div className="brand-block">
          <BrandMark />
          <div>
            <div className="brand-name">RIFT<span>//</span>PROTOCOL</div>
            <div className="brand-sub">裂境协议 · 二维动作模拟终端</div>
          </div>
        </div>
        <div className="topbar-metrics">
          <div className="signal"><span className="signal-dot" />SIM LINK / STABLE</div>
          <div className="top-clock">
            <span>T+</span>{formatClock(state.time_ms)}
          </div>
          <div className="step-badge">Δ 50MS</div>
        </div>
      </header>

      <main className="workspace">
        <section className="stage-column">
          <div className="stage-frame" aria-busy={busy}>
            <GameCanvas scene={scene} profession={profession} state={state} />

            <div className="stage-topline">
              <div className="scene-stamp">
                <span className="scene-index">SECTOR 0{scene.difficulty}</span>
                <strong>{scene.name}</strong>
                <span>{scene.subtitle}</span>
              </div>
              <div className={`run-status ${running ? "is-running" : ""}`}>
                <i />
                {running ? "LIVE SIMULATION" : "STANDBY"}
              </div>
            </div>

            <div className="player-hud">
              <div className="class-emblem" aria-hidden="true">{profession.portrait_mark}</div>
              <div className="player-meta">
                <div className="player-name-row">
                  <strong>{profession.name}</strong>
                  <span>{profession.role}</span>
                </div>
                <div className="health-track">
                  <span style={{ width: `${hpPercent}%` }} />
                  <i style={{ left: `${hpPercent}%` }} />
                </div>
                <div className="health-caption">
                  <span>VITAL</span>
                  <b>{state.health}<em> / {state.max_health}</em></b>
                </div>
              </div>
            </div>

            <div className="position-readout">
              <span>X {state.x.toFixed(1).padStart(5, "0")}</span>
              <span>Y {state.y.toFixed(1).padStart(5, "0")}</span>
              <span>VY {state.vy.toFixed(1)}</span>
            </div>

            <div className="state-ribbon">
              <div><span>姿态</span><b>{POSE_LABELS[state.pose]}</b></div>
              <div><span>朝向</span><b>{state.facing === 1 ? "右 ›" : "‹ 左"}</b></div>
              <div><span>目标</span><b>{aliveMonsters}</b></div>
            </div>

            <div className="keycast">
              <span className="keycast-label">HELD INPUT</span>
              {KEY_BINDINGS.map((binding) => (
                <span
                  key={binding.id}
                  className={`keycap ${activeKeys.includes(binding.id) ? "is-active" : ""}`}
                  title={binding.hint}
                >
                  {binding.label}
                </span>
              ))}
            </div>

            <div className="combat-flash">
              <div><span>ATK</span><b>{state.stats.attacks}</b></div>
              <div><span>HIT</span><b>{state.stats.hits}</b></div>
              <div><span>KILL</span><b>{state.stats.kills}</b></div>
            </div>

            {busy && (
              <div className="stage-loader">
                <span />
                SYNCING
              </div>
            )}
          </div>

          <div className="stage-footer">
            <div className="rule-strip">
              <span><i>01</i> 8u / STEP</span>
              <span><i>02</i> JUMP 24 · G −2</span>
              <span><i>03</i> ATTACK CD 250MS</span>
              <span><i>04</i> MELEE 10 · RANGED 7</span>
            </div>
            <div className="keyboard-note">
              <kbd>A</kbd><kbd>D</kbd> 移动
              <kbd>W</kbd><kbd>S</kbd> 攀爬
              <kbd>SPACE</kbd> 跳跃
              <kbd>J</kbd> 攻击
            </div>
          </div>
        </section>

        <aside className="console">
          {error && (
            <div className="error-banner">
              <span>ERR</span>
              <p>{error}</p>
              <button onClick={() => setError(null)} aria-label="关闭错误">×</button>
            </div>
          )}

          <section className="panel control-panel">
            <div className="panel-heading">
              <div><span>01</span><h2>作战配置</h2></div>
              <small>LOADOUT</small>
            </div>
            <div className="profession-grid">
              {bootstrap.professions.map((item) => (
                <button
                  key={item.id}
                  className={`profession-card ${selectedProfession === item.id ? "is-selected" : ""}`}
                  style={classVars(item)}
                  onClick={() => void changeConfiguration(item.id, selectedScene)}
                  disabled={busy}
                >
                  <span className="profession-glyph">{item.portrait_mark}</span>
                  <span className="profession-copy">
                    <b>{item.name}</b>
                    <small>{item.role}</small>
                  </span>
                  <i>{item.code.split(" / ")[1]}</i>
                </button>
              ))}
            </div>

            <div className="section-label">
              <span>SCENE SELECT</span>
              <b>场景切换</b>
            </div>
            <div className="scene-list">
              {bootstrap.scenes.map((item) => (
                <button
                  key={item.id}
                  className={`scene-option ${selectedScene === item.id ? "is-selected" : ""}`}
                  onClick={() => void changeConfiguration(selectedProfession, item.id)}
                  disabled={busy}
                  style={{
                    "--scene-accent": item.theme.accent,
                    background: `linear-gradient(100deg, ${item.theme.sky_bottom}, rgba(7, 12, 17, .82) 64%)`,
                  } as CSSProperties}
                >
                  <span className="scene-dot" />
                  <span>
                    <b>{item.name}</b>
                    <small>{item.subtitle}</small>
                  </span>
                  <i>{"◆".repeat(item.difficulty)}</i>
                </button>
              ))}
            </div>

            <div className="action-row">
              <button className="action primary" onClick={() => setRunning((value) => !value)} disabled={busy}>
                {running ? <span className="pause-icon">Ⅱ</span> : <span className="play-icon">▶</span>}
                {running ? "暂停推演" : "连续运行"}
              </button>
              <button className="action" onClick={() => void stepOnce()} disabled={busy}>
                <span className="step-icon">+1</span>
                单步
              </button>
              <button className="action ghost" onClick={() => void resetSimulation()} disabled={busy}>
                <span className="reset-icon">↺</span>
                重置
              </button>
            </div>
          </section>

          <section className="panel telemetry-panel">
            <div className="panel-heading">
              <div><span>02</span><h2>战斗遥测</h2></div>
              <small>TELEMETRY</small>
            </div>
            <div className="class-brief">
              <div className="brief-mark" aria-hidden="true">{profession.portrait_mark}</div>
              <div>
                <span>{profession.code}</span>
                <strong>{profession.name}</strong>
                <p>{profession.description}</p>
              </div>
            </div>
            <div className="stat-grid">
              <StatTile label="攻击次数" value={state.stats.attacks} />
              <StatTile label="命中次数" value={state.stats.hits} tone="accent" />
              <StatTile label="击杀次数" value={state.stats.kills} tone="gold" />
              <StatTile label="命中率" value={hitRate} />
            </div>
            <div className="damage-breakdown">
              <span>累计伤害 <b>{state.stats.damage_dealt}</b></span>
              <span>近战命中 <b>{state.stats.melee_hits}</b></span>
              <span>远程命中 <b>{state.stats.ranged_hits}</b></span>
            </div>
          </section>

          <section className="panel event-panel">
            <div className="panel-heading">
              <div><span>03</span><h2>攻击事件</h2></div>
              <small>EVENT FEED</small>
            </div>
            <div className="event-feed">
              {recentEvents.length === 0 && (
                <div className="event-empty">
                  <span>NO COMBAT DATA</span>
                  <p>按住 <kbd>J</kbd> 开始攻击。命中、落空与击杀记录将在此显示。</p>
                </div>
              )}
              {recentEvents.map((event) => (
                <div key={event.seq} className={`event-row result-${event.result}`}>
                  <div className="event-key">
                    <span>{String(event.seq).padStart(2, "0")}</span>
                    <i>{formatClock(event.time_ms)}</i>
                  </div>
                  <div className="event-body">
                    <div>
                      <b>{event.attack_name}</b>
                      <em>{event.attack_type === "melee" ? "近战" : "远程"}</em>
                      <strong>{event.result === "hit" ? "命中" : event.result === "kill" ? "击杀" : "落空"}</strong>
                    </div>
                    <p>{event.detail}{event.distance != null ? ` · ${event.distance}u` : ""}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </main>
    </div>
  );
}
