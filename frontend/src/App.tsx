import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createSession, fetchMeta, resetSession, sendStep } from "./api";
import { CanvasGame } from "./game/CanvasGame";
import type {
  ActionKey,
  GameEvent,
  GameState,
  MetaResponse,
  Pose,
  Profession,
  SceneSummary,
} from "./types";
import { useHeldKeys } from "./useHeldKeys";

const FALLBACK_PROFESSIONS: Profession[] = [
  {
    id: "riftblade",
    name: "裂锋者",
    epithet: "RIFTBLADE",
    specialty: "重刃近战",
    attack_kind: "melee",
    color: "#ffb15c",
    accent: "#ff6b4a",
    glyph: "刃",
    description: "以宽幅裂刃撕开近身防线。",
    attack_name: "裂空斩",
    might: 9,
    agility: 5,
    control: 6,
    melee_damage: 10,
    ranged_damage: 7,
    melee_range: 82,
    ranged_range: 470,
    attack_cooldown_ms: 250,
  },
  {
    id: "stringwalker",
    name: "游弦者",
    epithet: "STRINGWALKER",
    specialty: "长弓游射",
    attack_kind: "ranged",
    color: "#79e6c5",
    accent: "#55b7ff",
    glyph: "弦",
    description: "以灵弦贯穿远距目标。",
    attack_name: "流光箭",
    might: 6,
    agility: 9,
    control: 7,
    melee_damage: 10,
    ranged_damage: 7,
    melee_range: 82,
    ranged_range: 470,
    attack_cooldown_ms: 250,
  },
  {
    id: "flyshuttle",
    name: "飞梭者",
    epithet: "FLYSHUTTLE",
    specialty: "机括连射",
    attack_kind: "ranged",
    color: "#f5d86c",
    accent: "#ff9f43",
    glyph: "梭",
    description: "携带轻量机梭进行高速点射。",
    attack_name: "追星梭",
    might: 7,
    agility: 10,
    control: 5,
    melee_damage: 10,
    ranged_damage: 7,
    melee_range: 82,
    ranged_range: 470,
    attack_cooldown_ms: 250,
  },
  {
    id: "crystalwarden",
    name: "晶杖者",
    epithet: "CRYSTAL WARDEN",
    specialty: "晶术轰击",
    attack_kind: "ranged",
    color: "#b8a1ff",
    accent: "#69d6ff",
    glyph: "晶",
    description: "凝聚晶脉能量远程轰击。",
    attack_name: "棱光爆",
    might: 8,
    agility: 5,
    control: 10,
    melee_damage: 10,
    ranged_damage: 7,
    melee_range: 82,
    ranged_range: 470,
    attack_cooldown_ms: 250,
  },
];

const FALLBACK_SCENES: SceneSummary[] = [
  {
    id: "dusk_ruins",
    name: "暮色遗迹",
    index: "I",
    subtitle: "DUSK RUINS",
    description: "断墙与绳梯构成高低交错的追击路线。",
    difficulty: "探索",
    palette: {
      sky_top: "#080d20",
      sky_bottom: "#26354f",
      haze: "#d98f5a",
      terrain: "#151b2a",
      terrain_light: "#53617a",
      accent: "#ffad6b",
      ambient: "embers",
    },
  },
  {
    id: "frost_spire",
    name: "霜铸高塔",
    index: "II",
    subtitle: "FROST SPIRE",
    description: "层层单向平台由冰纹绳梯串联。",
    difficulty: "进阶",
    palette: {
      sky_top: "#06141f",
      sky_bottom: "#15364a",
      haze: "#8ed8e8",
      terrain: "#112533",
      terrain_light: "#7fa9b8",
      accent: "#7ee4ff",
      ambient: "snow",
    },
  },
  {
    id: "ember_works",
    name: "熔核工坊",
    index: "III",
    subtitle: "EMBER WORKS",
    description: "狭窄落脚点与巡逻守卫构成高压战场。",
    difficulty: "高压",
    palette: {
      sky_top: "#180b12",
      sky_bottom: "#432027",
      haze: "#ff8559",
      terrain: "#21151a",
      terrain_light: "#875044",
      accent: "#ffb05c",
      ambient: "ash",
    },
  },
];

const KEY_FALLBACK = [
  { action: "left" as const, keys: ["A", "←"], label: "向左" },
  { action: "right" as const, keys: ["D", "→"], label: "向右" },
  { action: "up" as const, keys: ["W", "↑"], label: "攀上" },
  { action: "down" as const, keys: ["S", "↓"], label: "攀下" },
  { action: "jump" as const, keys: ["SPACE"], label: "跳跃" },
  { action: "attack" as const, keys: ["J"], label: "攻击" },
];

const ACTION_CHINESE: Record<ActionKey, string> = {
  left: "左移",
  right: "右移",
  up: "上攀",
  down: "下攀",
  jump: "跳跃",
  attack: "攻击",
};

const POSE_LABEL: Record<Pose, string> = {
  standing: "站立",
  air: "空中",
  climbing: "攀爬",
};

const EVENT_LABEL: Record<GameEvent["category"], string> = {
  hit: "HIT",
  miss: "MISS",
  kill: "KILL",
  contact: "DMG",
  system: "SYS",
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M6.5 4.2 15 10l-8.5 5.8V4.2Z" fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 4h3.4v12H5V4Zm6.6 0H15v12h-3.4V4Z" fill="currentColor" />
    </svg>
  );
}

function StepIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 4.5 12 10l-7 5.5v-11Zm8 0h2v11h-2v-11Z" fill="currentColor" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M15.6 7.2A6 6 0 1 0 16 12h-2a4 4 0 1 1-.6-2.1L11 12.3V5.6l4.6 1.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M11.6 2 4.8 11h4.1L8.2 18l6.9-9.4h-4.2L11.6 2Z" fill="currentColor" />
    </svg>
  );
}

function formatSeconds(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(2)}s`;
}

function hpColor(value: number): string {
  if (value <= 25) return "#ff5361";
  if (value <= 55) return "#ffad61";
  return "#74e7c4";
}

interface MetricProps {
  label: string;
  value: number | string;
  accent: string;
  note: string;
}

function Metric({ label, value, accent, note }: MetricProps) {
  return (
    <div className="metric">
      <span className="metric-label">{label}</span>
      <strong style={{ color: accent }}>{value}</strong>
      <span className="metric-note">{note}</span>
    </div>
  );
}

export default function App() {
  const { held, heldRef } = useHeldKeys();
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [professionId, setProfessionId] = useState("riftblade");
  const [sceneId, setSceneId] = useState("dusk_ruins");
  const [state, setState] = useState<GameState | null>(null);
  const [running, setRunning] = useState(true);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const sessionRef = useRef<GameState | null>(null);
  const stepBusyRef = useRef(false);
  const sessionSequenceRef = useRef(0);
  const operationVersionRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);

  const profession =
    (meta?.professions ?? FALLBACK_PROFESSIONS).find((item) => item.id === professionId) ??
    FALLBACK_PROFESSIONS[0];
  const scene =
    (meta?.scenes ?? FALLBACK_SCENES).find((item) => item.id === sceneId) ?? FALLBACK_SCENES[0];

  const commitState = useCallback((next: GameState) => {
    sessionRef.current = next;
    setState(next);
    if (next.game_over) setRunning(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetchMeta()
      .then((next) => {
        if (active) setMeta(next);
      })
      .catch(() => {
        if (active) setMeta((current) => current ?? null);
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  useEffect(() => {
    const sequence = sessionSequenceRef.current + 1;
    sessionSequenceRef.current = sequence;
    const operationVersion = operationVersionRef.current + 1;
    operationVersionRef.current = operationVersion;
    let active = true;
    setLoading(true);
    setError(null);
    createSession(professionId, sceneId)
      .then((next) => {
        if (!active || sequence !== sessionSequenceRef.current || operationVersion !== operationVersionRef.current) return;
        commitState(next);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (!active || sequence !== sessionSequenceRef.current || operationVersion !== operationVersionRef.current) return;
        setError(reason instanceof Error ? reason.message : "无法创建对局");
        setLoading(false);
        setRunning(false);
      });
    return () => {
      active = false;
    };
  }, [commitState, professionId, reloadToken, sceneId]);

  const performStep = useCallback(
    async (steps = 1) => {
      const current = sessionRef.current;
      if (!current || current.game_over || stepBusyRef.current) return;
      stepBusyRef.current = true;
      const operationVersion = operationVersionRef.current;
      try {
        const next = await sendStep(current.session_id, [...heldRef.current], steps);
        if (operationVersion !== operationVersionRef.current) return;
        commitState(next);
        setError(null);
      } catch (reason: unknown) {
        if (operationVersion !== operationVersionRef.current) return;
        setError(reason instanceof Error ? reason.message : "推进模拟失败");
        setRunning(false);
      } finally {
        stepBusyRef.current = false;
      }
    },
    [commitState, heldRef],
  );

  const sessionId = state?.session_id;
  useEffect(() => {
    if (!running || !sessionId) return;
    let lastTick = performance.now();
    const timer = window.setInterval(() => {
      if (stepBusyRef.current) return;
      const now = performance.now();
      const elapsed = now - lastTick;
      if (elapsed < 44) return;
      const steps = Math.min(4, Math.max(1, Math.floor(elapsed / 50)));
      lastTick = now;
      void performStep(steps);
    }, 25);
    return () => window.clearInterval(timer);
  }, [performStep, running, sessionId]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const showNotice = (message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2100);
  };

  const handleReset = async () => {
    const current = sessionRef.current;
    if (!current || resetting) return;
    const operationVersion = operationVersionRef.current + 1;
    operationVersionRef.current = operationVersion;
    setResetting(true);
    setRunning(false);
    try {
      const next = await resetSession(current.session_id);
      if (operationVersion !== operationVersionRef.current) return;
      commitState(next);
      setError(null);
      showNotice("场景已恢复到初始帧");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "重置失败");
    } finally {
      setResetting(false);
    }
  };

  const handleSingleStep = () => {
    if (!state || state.game_over) return;
    setRunning(false);
    void performStep(1);
  };

  const handleToggleRun = () => {
    if (!state || state.game_over || loading) return;
    setRunning((current) => !current);
  };

  const handleProfession = (next: string) => {
    if (next === professionId) return;
    setProfessionId(next);
    setRunning(true);
  };

  const handleScene = (next: string) => {
    if (next === sceneId) return;
    setSceneId(next);
    setRunning(true);
  };

  const handleRetry = () => {
    setRunning(false);
    setError(null);
    setReloadToken((value) => value + 1);
  };

  const stats = state?.stats ?? {
    attacks: 0,
    hits: 0,
    misses: 0,
    kills: 0,
    damage_dealt: 0,
    contact_damage_events: 0,
    damage_taken: 0,
  };
  const hp = state?.character.hp ?? 100;
  const maxHp = state?.character.max_hp ?? 100;
  const hpPercent = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const cooldownRemaining = state ? Math.max(0, state.next_attack_at_ms - state.time_ms) : 0;
  const cooldownPercent = Math.max(0, Math.min(100, 100 - (cooldownRemaining / 250) * 100));
  const recentEvents = useMemo(() => (state ? state.events.slice(-6).reverse() : []), [state]);
  const heldLabels = held.map((key) => ACTION_CHINESE[key]);
  const keyGuides: { action: ActionKey; keys: string[]; label: string }[] = meta?.key_guides ?? KEY_FALLBACK;
  const statusText = error
    ? "引擎离线"
    : state
      ? running
        ? "实时演算"
        : "模拟暂停"
      : loading
        ? "链路握手中"
        : "待命";
  const statusClass = error ? "is-offline" : state ? "is-online" : "is-pending";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
          </div>
          <div className="brand-copy">
            <div className="brand-line">
              <h1>裂界行者</h1>
              <span className="brand-code">RIFT RUNNER</span>
            </div>
            <p>二维平台动作游戏模拟器 / COMBAT SIMULATION</p>
          </div>
        </div>
        <div className="topbar-center" aria-hidden="true">
          <span>SCENARIO // {scene.index.padStart(2, "0")}</span>
          <i />
          <span>DETERMINISTIC CORE</span>
          <i />
          <span>CANVAS 2D</span>
        </div>
        <div className="topbar-status">
          <span className={`status-pill ${statusClass}`}>
            <i />
            {statusText}
          </span>
          <div className="tick-readout">
            <span>STEP INTERVAL</span>
            <strong>50<span>MS</span></strong>
          </div>
        </div>
      </header>

      <main className="app-main">
        <section className="stage-column">
          <div className="stage-card">
            <div className="canvas-wrap">
              <CanvasGame state={state} profession={profession} heldKeys={held} />
              <div className="canvas-grain" aria-hidden="true" />

              <div className="canvas-hud canvas-hud-top">
                <div className="scene-chip">
                  <span className="scene-index">{scene.index}</span>
                  <div>
                    <strong>{state?.scene_name ?? scene.name}</strong>
                    <span>{state?.scene_subtitle ?? scene.subtitle}</span>
                  </div>
                </div>
                <div className="live-frame">
                  <span className={running ? "live-dot" : "live-dot is-paused"} />
                  <div>
                    <strong>{running ? "SIMULATION LIVE" : "SIMULATION PAUSED"}</strong>
                    <span>FRAME {String(state?.tick ?? 0).padStart(5, "0")}</span>
                  </div>
                </div>
              </div>

              <div className="canvas-hud canvas-hud-bottom">
                <div className="held-display">
                  <span className="hud-caption">CURRENT INPUT</span>
                  <div className="held-chips">
                    {heldLabels.length > 0 ? (
                      heldLabels.map((label) => (
                        <span key={label} className="held-chip">
                          {label}
                        </span>
                      ))
                    ) : (
                      <span className="held-empty">NO INPUT</span>
                    )}
                  </div>
                </div>
                <div className="cooldown-display">
                  <div>
                    <span className="hud-caption">ATTACK CYCLE</span>
                    <strong>{cooldownRemaining > 0 ? `${Math.ceil(cooldownRemaining)}ms` : "READY"}</strong>
                  </div>
                  <div className="mini-track">
                    <span style={{ width: `${cooldownPercent}%`, background: profession.color }} />
                  </div>
                </div>
              </div>

              {loading && (
                <div className="stage-overlay loading-overlay">
                  <div className="loader-ring" />
                  <span>正在接入作战区域</span>
                  <strong>SYNCING SECTOR DATA</strong>
                </div>
              )}

              {!loading && error && (
                <div className="stage-overlay error-overlay">
                  <span className="overlay-kicker">CONNECTION LOST</span>
                  <h2>规则引擎未响应</h2>
                  <p>{error}</p>
                  <button type="button" className="primary-button" onClick={handleRetry}>
                    重新连接
                  </button>
                </div>
              )}

              {!loading && !error && state?.game_over && (
                <div className="stage-overlay gameover-overlay">
                  <span className="overlay-kicker">OPERATOR DOWN</span>
                  <h2>作战单元离线</h2>
                  <p>接触伤害耗尽了生命值。重新部署将恢复全部生命与场景初始状态。</p>
                  <button type="button" className="primary-button" onClick={() => void handleReset()}>
                    重新部署
                  </button>
                </div>
              )}
            </div>

            <div className="stage-toolbar">
              <div className="mission-copy">
                <span className="section-code">SECTOR {scene.index} // {scene.subtitle}</span>
                <p>{state?.scene_description ?? scene.description}</p>
              </div>
              <div className="action-row">
                <button
                  type="button"
                  className="tool-button"
                  onClick={() => void handleReset()}
                  disabled={!state || resetting || loading}
                >
                  <ResetIcon />
                  <span>{resetting ? "重置中" : "重置"}</span>
                </button>
                <button
                  type="button"
                  className="tool-button"
                  onClick={handleSingleStep}
                  disabled={!state || running || loading || state.game_over}
                >
                  <StepIcon />
                  <span>单步 +50ms</span>
                </button>
                <button
                  type="button"
                  className={`tool-button run-button ${running ? "is-active" : ""}`}
                  onClick={handleToggleRun}
                  disabled={!state || loading || state.game_over}
                >
                  {running ? <PauseIcon /> : <PlayIcon />}
                  <span>{running ? "暂停模拟" : "连续运行"}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="telemetry-panel">
            <div className="telemetry-stats">
              <div className="telemetry-title">
                <span>战斗遥测</span>
                <strong>COMBAT TELEMETRY</strong>
              </div>
              <div className="metrics-grid">
                <Metric label="攻击次数" value={stats.attacks} accent="#e8eef5" note="ATTACKS" />
                <Metric label="命中次数" value={stats.hits} accent="#77e5c4" note="HITS" />
                <Metric label="击杀次数" value={stats.kills} accent="#ffb15c" note="KILLS" />
                <Metric label="落空次数" value={stats.misses} accent="#ff7d7d" note="MISSES" />
              </div>
            </div>
            <div className="event-feed">
              <div className="event-feed-head">
                <span>攻击事件</span>
                <strong>LIVE COMBAT LOG</strong>
                <span className="event-count">{state?.events.length ?? 0} EVENTS</span>
              </div>
              <div className="event-list">
                {recentEvents.length > 0 ? (
                  recentEvents.map((event) => (
                    <div key={event.id} className={`event-row event-${event.category}`}>
                      <span className="event-code">{EVENT_LABEL[event.category]}</span>
                      <div className="event-copy">
                        <strong>{event.title}</strong>
                        <span>{event.detail}</span>
                      </div>
                      <div className="event-time">
                        {event.damage > 0 && <b>-{Math.round(event.damage)}</b>}
                        <time>{formatSeconds(event.time_ms)}</time>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="event-empty">
                    <BoltIcon />
                    <div>
                      <strong>等待首次攻击事件</strong>
                      <span>按住 J 持续攻击，事件将按固定步长写入战斗记录。</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <aside className="sidebar">
          <section className="panel operator-panel">
            <div className="panel-head">
              <span>01 // OPERATOR</span>
              <strong className={state?.character.alive ? "synced" : "offline"}>
                {state?.character.alive ? "SYNCED" : "OFFLINE"}
              </strong>
            </div>
            <div className="operator-main">
              <div
                className="operator-sigil"
                style={{
                  borderColor: `${profession.color}66`,
                  background: `radial-gradient(circle at 50% 35%, ${profession.color}2b, #0b1118 68%)`,
                }}
              >
                <i style={{ borderColor: `${profession.accent}33` }} />
                <span style={{ color: profession.color }}>{profession.glyph}</span>
              </div>
              <div className="operator-name">
                <span>{profession.epithet}</span>
                <h2>{profession.name}</h2>
                <p>{profession.specialty}</p>
              </div>
            </div>

            <div className="hp-row">
              <span>生命值 / VITAL</span>
              <strong style={{ color: hpColor(hpPercent) }}>
                {Math.ceil(hp)}<em>/{maxHp}</em>
              </strong>
            </div>
            <div className="hp-track">
              <span style={{ width: `${hpPercent}%`, background: hpColor(hpPercent) }} />
              <i style={{ left: "25%" }} />
              <i style={{ left: "50%" }} />
              <i style={{ left: "75%" }} />
            </div>

            <div className="operator-grid">
              <div>
                <span>姿态</span>
                <strong>{state ? POSE_LABEL[state.character.pose] : "站立"}</strong>
              </div>
              <div>
                <span>朝向</span>
                <strong>{state?.character.facing === -1 ? "← 左" : "右 →"}</strong>
              </div>
              <div>
                <span>坐标</span>
                <strong>
                  X{Math.round(state?.character.x ?? 88)} Y{Math.round(state?.character.y ?? 566)}
                </strong>
              </div>
              <div>
                <span>状态</span>
                <strong>{state?.character.in_contact ? "接触伤害" : state?.character.grounded ? "接地" : "腾空"}</strong>
              </div>
            </div>
            <p className="operator-description">{profession.description}</p>
            <div className="attribute-row">
              <span>力量 {profession.might}</span>
              <span>敏捷 {profession.agility}</span>
              <span>掌控 {profession.control}</span>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <span>02 // LOADOUT</span>
              <strong>{profession.attack_kind === "melee" ? "MELEE CORE" : "RANGED CORE"}</strong>
            </div>
            <div className="class-grid">
              {(meta?.professions ?? FALLBACK_PROFESSIONS).map((item) => {
                const active = item.id === professionId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`class-card ${active ? "is-selected" : ""}`}
                    style={{
                      borderColor: active ? `${item.color}99` : undefined,
                      background: active
                        ? `linear-gradient(135deg, ${item.color}18, rgba(11,16,24,.94) 70%)`
                        : undefined,
                    }}
                    onClick={() => handleProfession(item.id)}
                    aria-pressed={active}
                  >
                    <span
                      className="class-glyph"
                      style={{ color: item.color, borderColor: `${item.color}55` }}
                    >
                      {item.glyph}
                    </span>
                    <span className="class-name">{item.name}</span>
                    <span className="class-role">{item.specialty}</span>
                    <span className="class-kind" style={{ color: item.accent }}>
                      {item.attack_kind === "melee" ? "近战" : "远程"}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <span>03 // SECTOR</span>
              <strong>3 PRESETS</strong>
            </div>
            <div className="scene-list">
              {(meta?.scenes ?? FALLBACK_SCENES).map((item) => {
                const active = item.id === sceneId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`scene-row ${active ? "is-selected" : ""}`}
                    style={{ borderColor: active ? `${item.palette.accent}66` : undefined }}
                    onClick={() => handleScene(item.id)}
                    aria-pressed={active}
                  >
                    <span className="scene-num">{item.index}</span>
                    <span className="scene-copy">
                      <strong>{item.name}</strong>
                      <span>{item.subtitle}</span>
                    </span>
                    <span className="scene-difficulty" style={{ color: item.palette.accent }}>
                      {item.difficulty}
                    </span>
                    <i
                      className="scene-swatch"
                      style={{
                        background: `linear-gradient(135deg, ${item.palette.haze}, ${item.palette.terrain})`,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <span>04 // INPUT</span>
              <strong>{held.length > 0 ? held.map((key) => ACTION_CHINESE[key]).join(" + ") : "IDLE"}</strong>
            </div>
            <div className="key-grid">
              {keyGuides.map((guide) => (
                <div
                  key={guide.action}
                  className={`key-unit ${held.includes(guide.action) ? "is-held" : ""}`}
                >
                  <div className="key-caps">
                    {guide.keys.map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </div>
                  <span>{ACTION_CHINESE[guide.action] ?? guide.label}</span>
                </div>
              ))}
            </div>
            <div className="attack-cadence">
              <div>
                <span>攻击循环 / 250MS</span>
                <strong>{cooldownRemaining > 0 ? "CHARGING" : "READY"}</strong>
              </div>
              <div className="cadence-track">
                <span style={{ width: `${cooldownPercent}%`, background: profession.color }} />
              </div>
            </div>
          </section>

          <div className="sidebar-foot">
            <span><i /> DETERMINISTIC / 50MS</span>
            <span>SID {state?.session_id?.toUpperCase() ?? "STANDBY"}</span>
          </div>
        </aside>
      </main>

      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}