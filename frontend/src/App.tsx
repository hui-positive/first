import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ApiError, createGame, fetchCatalog, resetGame, stepGame, switchGame } from "./api";
import GameCanvas from "./GameCanvas";
import {
  EMPTY_KEYS,
  type CatalogResponse,
  type GameEvent,
  type GameSnapshot,
  type KeyState,
  type PlayerClass,
  type SceneDefinition,
} from "./types";

const CLASS_GLYPHS: Record<string, string> = {
  riftblade: "刃",
  stringwalker: "弦",
  shuttler: "梭",
  crystalist: "晶",
};

const EVENT_LABELS: Record<string, string> = {
  attack_hit: "命中",
  attack_miss: "落空",
  attack_kill: "击杀",
  contact_damage: "接触",
  player_down: "倒下",
  scene_reset: "重置",
  class_switch: "切换",
};

const KEY_ITEMS: Array<{ field: keyof KeyState; cap: string; label: string; code: string }> = [
  { field: "left", cap: "←", label: "左移", code: "A" },
  { field: "right", cap: "→", label: "右移", code: "D" },
  { field: "up", cap: "↑", label: "攀上", code: "W" },
  { field: "down", cap: "↓", label: "攀下", code: "S" },
  { field: "jump", cap: "␣", label: "跳跃", code: "SPACE" },
  { field: "attack", cap: "J", label: "攻击", code: "J" },
];

function describeError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "发生未知错误。";
}

function formatEventTime(ms: number): string {
  const minutes = Math.floor(ms / 60000).toString().padStart(2, "0");
  const seconds = Math.floor((ms % 60000) / 1000).toString().padStart(2, "0");
  const centis = Math.floor((ms % 1000) / 10).toString().padStart(2, "0");
  return `${minutes}:${seconds}.${centis}`;
}

interface FeedGroup {
  event: GameEvent;
  count: number;
  damage: number;
}

function groupEventFeed(events: GameEvent[]): FeedGroup[] {
  const groups: FeedGroup[] = [];
  for (const event of events) {
    const last = groups[groups.length - 1];
    if (event.type === "contact_damage" && last?.event.type === "contact_damage") {
      last.count += 1;
      last.damage += event.damage ?? 0;
      last.event = event;
    } else {
      groups.push({ event, count: 1, damage: event.damage ?? 0 });
    }
  }
  return groups.slice(-20).reverse();
}

function IconPlay({ running }: { running: boolean }) {
  return running ? (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5 19 12 8 18.5z" />
    </svg>
  );
}

function IconStep() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 5.5 15 12l-9 6.5zM17 5h2v14h-2z" />
    </svg>
  );
}

function IconReset() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18.4 7.2A8 8 0 1 0 20 14h-2.2a5.8 5.8 0 1 1-1-6.2L13 11h8V3z" />
    </svg>
  );
}

function IconBolt() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13.5 2 5 13h5l-1.2 9L19 10h-5z" />
    </svg>
  );
}

interface ClassCardProps {
  item: PlayerClass;
  active: boolean;
  disabled: boolean;
  onSelect: () => void;
}

function ClassCard({ item, active, disabled, onSelect }: ClassCardProps) {
  return (
    <button
      type="button"
      className={`class-card ${active ? "is-active" : ""}`}
      style={{ "--card-accent": item.accent, "--card-glow": item.glow } as CSSProperties}
      aria-pressed={active}
      disabled={disabled}
      onClick={onSelect}
    >
      <span className="class-glyph">{CLASS_GLYPHS[item.id] ?? item.name.slice(0, 1)}</span>
      <span className="class-copy">
        <span className="class-name">{item.name}</span>
        <span className="class-epithet">{item.epithet}</span>
      </span>
      <span className="class-role">{item.archetype === "melee" ? "近战" : "远近双式"}</span>
    </button>
  );
}

interface SceneRowProps {
  scene: SceneDefinition;
  index: number;
  active: boolean;
  disabled: boolean;
  onSelect: () => void;
}

function SceneRow({ scene, index, active, disabled, onSelect }: SceneRowProps) {
  const palette = scene.palette;
  return (
    <button
      type="button"
      className={`scene-row ${active ? "is-active" : ""}`}
      style={{
        "--scene-accent": palette.accent,
        "--scene-swatch": `linear-gradient(140deg, ${palette.sky_top} 2%, ${palette.haze} 58%, ${palette.ground_edge} 100%)`,
      } as CSSProperties}
      aria-pressed={active}
      disabled={disabled}
      onClick={onSelect}
    >
      <span className="scene-index">{String(index + 1).padStart(2, "0")}</span>
      <span className="scene-swatch" />
      <span className="scene-copy">
        <strong>{scene.name}</strong>
        <span>{scene.subtitle}</span>
      </span>
      <span className="scene-count">{scene.monsters.length} HOSTILES</span>
    </button>
  );
}

function StatCell({ value, label, detail, accent }: { value: ReactNode; label: string; detail?: string; accent?: string }) {
  return (
    <div className="stat-cell" style={{ "--stat-accent": accent } as CSSProperties}>
      <strong>{value}</strong>
      <span>{label}</span>
      {detail && <small>{detail}</small>}
    </div>
  );
}

export default function App() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [gameId, setGameId] = useState<string | null>(null);
  const [classId, setClassId] = useState("riftblade");
  const [sceneId, setSceneId] = useState("ember-frontier");
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heldKeys, setHeldKeys] = useState<KeyState>({ ...EMPTY_KEYS });

  const keysRef = useRef<KeyState>({ ...EMPTY_KEYS });
  const gameIdRef = useRef<string | null>(null);
  const actionRef = useRef({
    reset: () => undefined as void,
    singleStep: () => undefined as void,
    toggleRun: () => undefined as void,
    scene: (_id: string) => undefined as void,
    class: (_id: string) => undefined as void,
  });

  const scene = useMemo(
    () => catalog?.scenes.find((item) => item.id === sceneId) ?? catalog?.scenes[0] ?? null,
    [catalog, sceneId],
  );
  const playerClass = useMemo(
    () => catalog?.classes.find((item) => item.id === classId) ?? snapshot?.player_class ?? null,
    [catalog, classId, snapshot],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextCatalog = await fetchCatalog();
      setCatalog(nextCatalog);
      const initialClass = nextCatalog.classes[0]?.id ?? "riftblade";
      const initialScene = nextCatalog.scenes[0]?.id ?? "ember-frontier";
      setClassId(initialClass);
      setSceneId(initialScene);
      const created = await createGame(initialClass, initialScene);
      setSnapshot(created);
      setGameId(created.game_id);
      gameIdRef.current = created.game_id;
    } catch (loadError) {
      setError(describeError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReset = useCallback(async () => {
    setRunning(false);
    setBusy(true);
    setError(null);
    try {
      if (!gameIdRef.current) {
        const created = await createGame(classId, sceneId);
        setSnapshot(created);
        setGameId(created.game_id);
        gameIdRef.current = created.game_id;
      } else {
        const next = await resetGame(gameIdRef.current, classId, sceneId);
        setSnapshot(next);
      }
    } catch (resetError) {
      setError(describeError(resetError));
    } finally {
      setBusy(false);
    }
  }, [classId, sceneId]);

  const handleSingleStep = useCallback(async () => {
    if (!gameIdRef.current || busy || running) return;
    setBusy(true);
    setError(null);
    try {
      const next = await stepGame(gameIdRef.current, keysRef.current);
      setSnapshot(next);
    } catch (stepError) {
      setError(describeError(stepError));
    } finally {
      setBusy(false);
    }
  }, [busy, running]);

  const toggleRun = useCallback(() => {
    if (snapshot && !snapshot.player.alive) return;
    setRunning((current) => !current);
  }, [snapshot]);

  const handleScene = useCallback(async (nextSceneId: string) => {
    if (!gameIdRef.current || nextSceneId === sceneId) return;
    setRunning(false);
    setBusy(true);
    setSceneId(nextSceneId);
    setError(null);
    try {
      const next = await switchGame(gameIdRef.current, classId, nextSceneId);
      setSnapshot(next);
    } catch (switchError) {
      setError(describeError(switchError));
    } finally {
      setBusy(false);
    }
  }, [classId, sceneId]);

  const handleClass = useCallback(async (nextClassId: string) => {
    if (!gameIdRef.current || nextClassId === classId) return;
    setRunning(false);
    setBusy(true);
    setClassId(nextClassId);
    setError(null);
    try {
      const next = await switchGame(gameIdRef.current, nextClassId, sceneId);
      setSnapshot(next);
    } catch (switchError) {
      setError(describeError(switchError));
    } finally {
      setBusy(false);
    }
  }, [classId, sceneId]);

  actionRef.current = {
    reset: () => { void handleReset(); },
    singleStep: () => { void handleSingleStep(); },
    toggleRun,
    scene: (id: string) => { void handleScene(id); },
    class: (id: string) => { void handleClass(id); },
  };

  useEffect(() => {
    const pressed = new Set<string>();
    const fieldCodes: Record<keyof KeyState, string[]> = {
      left: ["ArrowLeft", "KeyA"],
      right: ["ArrowRight", "KeyD"],
      up: ["ArrowUp", "KeyW"],
      down: ["ArrowDown", "KeyS"],
      jump: ["Space", "KeyC"],
      attack: ["KeyJ", "KeyX"],
    };

    const sync = () => {
      const next: KeyState = { ...EMPTY_KEYS };
      for (const field of Object.keys(fieldCodes) as Array<keyof KeyState>) {
        next[field] = fieldCodes[field].some((code) => pressed.has(code));
      }
      keysRef.current = next;
      setHeldKeys(next);
    };

    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditable(event.target)) return;
      const controlCodes = new Set([
        "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space",
        "KeyA", "KeyD", "KeyW", "KeyS", "KeyC", "KeyJ", "KeyX",
      ]);
      if (controlCodes.has(event.code)) event.preventDefault();
      if (event.code === "KeyR") {
        if (!event.repeat) actionRef.current.reset();
        return;
      }
      if (event.code === "KeyN") {
        if (!event.repeat) actionRef.current.singleStep();
        return;
      }
      if (event.code === "KeyP") {
        if (!event.repeat) actionRef.current.toggleRun();
        return;
      }
      pressed.add(event.code);
      sync();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      pressed.delete(event.code);
      sync();
    };

    const clear = () => {
      pressed.clear();
      sync();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clear);
    };
  }, []);

  useEffect(() => {
    if (!running || !gameId) return;
    let cancelled = false;
    let frame = 0;
    let previous = performance.now();
    let accumulated = 0;
    let inFlight = false;

    const tick = (now: number) => {
      if (cancelled) return;
      accumulated += Math.min(now - previous, 100);
      previous = now;
      if (accumulated >= 50 && !inFlight) {
        accumulated -= 50;
        inFlight = true;
        void stepGame(gameId, keysRef.current)
          .then((next) => {
            if (cancelled) return;
            setSnapshot(next);
            if (!next.player.alive) setRunning(false);
          })
          .catch((runError) => {
            if (cancelled) return;
            setError(describeError(runError));
            setRunning(false);
          })
          .finally(() => {
            inFlight = false;
          });
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [running, gameId]);

  const eventFeed = useMemo(() => groupEventFeed(snapshot?.events ?? []), [snapshot?.events]);
  const stats = snapshot?.stats;
  const accuracy = stats && stats.attacks > 0 ? Math.round((stats.hits / stats.attacks) * 100) : 0;
  const healthPercent = snapshot ? Math.max(0, Math.min(1, snapshot.player.hp / snapshot.player.max_hp)) : 1;
  const interfaceStyle = {
    "--class-accent": playerClass?.accent ?? "#e7a65c",
    "--class-glow": playerClass?.glow ?? "#d87840",
    "--scene-accent": scene?.palette.accent ?? "#e7a65c",
    "--scene-soft": scene?.palette.accent_soft ?? "#754233",
  } as CSSProperties;

  return (
    <div className="app-shell" style={interfaceStyle}>
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />
      <div className="scan-overlay" aria-hidden="true" />

      <header className="topbar">
        <div className="brand-block">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="brand-copy">
            <div className="brand-name">RIFTSTEP <em>ARENA</em></div>
            <div className="brand-cn">裂境演武 <span>//</span> 二维平台动作模拟器</div>
          </div>
        </div>

        <div className="system-strip">
          <span><i>PY</i> PYTHON 3.15</span>
          <span className="strip-separator">/</span>
          <span><i>FA</i> FASTAPI</span>
          <span className="strip-separator">/</span>
          <span><i>50</i> MS FIXED STEP</span>
        </div>

        <div className="header-right">
          <span className={`connection ${catalog ? "is-online" : ""}`}>
            <i />
            {catalog ? "ENGINE ONLINE" : "LINKING ENGINE"}
          </span>
          <a className="docs-link" href="/docs" target="_blank" rel="noreferrer">API DOCS ↗</a>
        </div>
      </header>

      <main className="arena-layout">
        <section className="battle-column">
          <div className="stage-heading">
            <div>
              <span className="eyebrow">ACTIVE OPERATION</span>
              <h1>{scene?.name ?? "裂境演武"} <small>{scene?.subtitle ?? "RIFTSTEP"}</small></h1>
            </div>
            <p>{scene?.description ?? "选择场景并开始固定步长模拟。"}</p>
            <div className="scene-lore">
              {(scene?.lore ?? []).map((item) => <span key={item}>{item}</span>)}
            </div>
          </div>

          <GameCanvas
            snapshot={snapshot}
            previewScene={scene}
            running={running}
            onReset={() => { void handleReset(); }}
          />

          <div className="control-deck">
            <div className="control-actions">
              <button
                type="button"
                className={`control-button control-primary ${running ? "is-running" : ""}`}
                onClick={toggleRun}
                disabled={!snapshot || Boolean(snapshot && !snapshot.player.alive)}
              >
                <IconPlay running={running} />
                <span>{running ? "暂停模拟" : "开始模拟"}</span>
                <kbd>P</kbd>
              </button>
              <button
                type="button"
                className="control-button"
                onClick={() => { void handleSingleStep(); }}
                disabled={!snapshot || running || busy}
              >
                <IconStep />
                <span>单步推进</span>
                <kbd>N</kbd>
              </button>
              <button
                type="button"
                className="control-button"
                onClick={() => { void handleReset(); }}
                disabled={busy}
              >
                <IconReset />
                <span>重置场景</span>
                <kbd>R</kbd>
              </button>
            </div>

            <div className="held-keys" aria-live="polite">
              <div className="held-label">
                <span>INPUT TRACE</span>
                <strong>当前按住</strong>
              </div>
              <div className="keycap-row">
                {KEY_ITEMS.map((item) => (
                  <span key={item.field} className={`keycap ${heldKeys[item.field] ? "is-held" : ""}`}>
                    <kbd>{item.cap}</kbd>
                    <span>{item.label}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="command-hint">
            <span><b>A / D</b> 移动</span>
            <span><b>W / S</b> 攀爬</span>
            <span><b>SPACE</b> 跳跃</span>
            <span><b>J</b> 按住攻击</span>
            <span><b>R</b> 重置</span>
            <span className="hint-spacer" />
            <span>每步 <b>50ms</b></span>
            <span>水平 <b>8u</b></span>
            <span>跳跃 <b>24u</b></span>
          </div>

          {error && (
            <div className="error-banner" role="alert">
              <div><strong>模拟链路异常</strong><span>{error}</span></div>
              <button type="button" onClick={() => { void load(); }}>重新连接</button>
            </div>
          )}
        </section>

        <aside className="side-rail">
          <section className="panel class-panel">
            <div className="panel-heading">
              <div>
                <span className="panel-index">01</span>
                <div>
                  <span className="eyebrow">OPERATOR LOADOUT</span>
                  <h2>职业切换</h2>
                </div>
              </div>
              <span className="panel-meta">4 CLASSES</span>
            </div>
            <div className="class-grid">
              {(catalog?.classes ?? []).map((item) => (
                <ClassCard
                  key={item.id}
                  item={item}
                  active={item.id === classId}
                  disabled={busy}
                  onSelect={() => { void handleClass(item.id); }}
                />
              ))}
              {!catalog && [0, 1, 2, 3].map((item) => <div className="skeleton-card" key={item} />)}
            </div>
            {playerClass && (
              <div className="class-brief">
                <span className="brief-line" />
                <div>
                  <strong>{playerClass.signature}</strong>
                  <p>{playerClass.description}</p>
                </div>
                <span className="range-tag">
                  {playerClass.ranged_reach > 0 ? `RNG ${playerClass.ranged_reach}u` : `MELEE ${playerClass.melee_reach}u`}
                </span>
              </div>
            )}
          </section>

          <section className="panel scene-panel">
            <div className="panel-heading">
              <div>
                <span className="panel-index">02</span>
                <div>
                  <span className="eyebrow">SECTOR SELECT</span>
                  <h2>场景切换</h2>
                </div>
              </div>
              <span className="panel-meta">RESET ON ENTRY</span>
            </div>
            <div className="scene-list">
              {(catalog?.scenes ?? []).map((item, index) => (
                <SceneRow
                  key={item.id}
                  scene={item}
                  index={index}
                  active={item.id === sceneId}
                  disabled={busy}
                  onSelect={() => { void handleScene(item.id); }}
                />
              ))}
            </div>
          </section>

          <section className="panel telemetry-panel">
            <div className="panel-heading compact">
              <div>
                <span className="panel-index">03</span>
                <div>
                  <span className="eyebrow">COMBAT TELEMETRY</span>
                  <h2>战斗统计</h2>
                </div>
              </div>
              <span className="telemetry-live"><i /> LIVE</span>
            </div>
            <div className="stat-grid">
              <StatCell value={stats?.attacks ?? 0} label="攻击次数" detail="ATTACKS" accent={playerClass?.accent} />
              <StatCell value={stats?.hits ?? 0} label="命中次数" detail="HITS" accent="#70decf" />
              <StatCell value={stats?.kills ?? 0} label="击杀次数" detail="KILLS" accent="#ffcf72" />
              <StatCell value={`${accuracy}%`} label="命中率" detail="ACCURACY" accent="#c7a8ff" />
            </div>
            <div className="stat-extra">
              <span><i>DMG</i> 造成伤害 <b>{(stats?.damage_dealt ?? 0).toFixed(0)}</b></span>
              <span><i>DMG</i> 承受伤害 <b className={(stats?.damage_taken ?? 0) > 0 ? "danger-text" : ""}>{(stats?.damage_taken ?? 0).toFixed(1)}</b></span>
              <span><i>HP</i> 生存率 <b>{Math.round(healthPercent * 100)}%</b></span>
            </div>
            <div className="resource-strip">
              <span><IconBolt /> ATK {snapshot ? Math.ceil(snapshot.player.attack_cooldown_remaining_ms) : 0}ms</span>
              <span>360° REC {snapshot ? snapshot.monsters.filter((item) => item.alive).length : 0} HOSTILES</span>
            </div>
          </section>

          <section className="panel feed-panel">
            <div className="panel-heading compact">
              <div>
                <span className="panel-index">04</span>
                <div>
                  <span className="eyebrow">EVENT STREAM</span>
                  <h2>攻击事件</h2>
                </div>
              </div>
              <span className="panel-meta">{snapshot?.events.length ?? 0} LOGS</span>
            </div>
            <div className="event-feed">
              {eventFeed.length === 0 && (
                <div className="empty-feed">
                  <span className="empty-crosshair" />
                  <strong>等待战斗事件</strong>
                  <p>按住 J 攻击，事件将实时写入此处。</p>
                </div>
              )}
              {eventFeed.map(({ event, count, damage }) => (
                <div className={`event-row tone-${event.tone}`} key={`${event.id}-${event.type}`}>
                  <span className="event-node" />
                  <span className="event-time">{formatEventTime(event.time_ms)}</span>
                  <span className="event-copy">
                    <strong>{event.message}</strong>
                    <small>
                      {EVENT_LABELS[event.type] ?? event.type}
                      {event.mode && ` · ${event.mode === "melee" ? "近战" : "远程"}`}
                      {event.damage !== null && ` · ${damage.toFixed(1)} DMG`}
                      {count > 1 && ` · ×${count}`}
                    </small>
                  </span>
                  <span className="event-badge">{EVENT_LABELS[event.type] ?? "EVT"}</span>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </main>

      {loading && (
        <div className="boot-overlay">
          <div className="boot-panel">
            <span className="loader-ring large" />
            <span className="eyebrow">INITIALIZING RIFT CORE</span>
            <strong>正在接入裂境模拟器</strong>
            <p>加载职业、场景与确定性游戏状态…</p>
          </div>
        </div>
      )}
    </div>
  );
}