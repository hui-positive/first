import { useEffect, useRef, useState } from "react";
import { drawBackdrop, drawFrame, type AttackFx, type DamageFloat } from "./renderer";
import type { GameSnapshot, SceneDefinition } from "./types";

interface GameCanvasProps {
  snapshot: GameSnapshot | null;
  previewScene: SceneDefinition | null;
  running: boolean;
  onReset: () => void;
}

const POSE_LABELS: Record<string, string> = {
  standing: "站立",
  air: "空中",
  climbing: "攀爬",
};

function formatClock(ms: number): string {
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const centis = Math.floor((ms % 1000) / 10);
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}.${centis.toString().padStart(2, "0")}`;
}

export default function GameCanvas({ snapshot, previewScene, running, onReset }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapshotRef = useRef<GameSnapshot | null>(snapshot);
  const previewSceneRef = useRef<SceneDefinition | null>(previewScene);
  const effectsRef = useRef<AttackFx[]>([]);
  const floatsRef = useRef<DamageFloat[]>([]);
  const seenEventsRef = useRef<Set<number>>(new Set());
  const previousStepRef = useRef(-1);
  const previousSessionRef = useRef<string>("");
  const contactPendingRef = useRef(0);
  const lastContactFloatRef = useRef(0);
  const [canvasReady, setCanvasReady] = useState(false);

  snapshotRef.current = snapshot;
  previewSceneRef.current = previewScene;

  useEffect(() => {
    if (!snapshot) return;
    const sessionKey = `${snapshot.game_id}:${snapshot.scene.id}`;
    if (
      snapshot.step_index < previousStepRef.current ||
      sessionKey !== previousSessionRef.current
    ) {
      effectsRef.current = [];
      floatsRef.current = [];
      seenEventsRef.current.clear();
      contactPendingRef.current = 0;
      lastContactFloatRef.current = 0;
    }
    previousStepRef.current = snapshot.step_index;
    previousSessionRef.current = sessionKey;

    const now = performance.now();
    for (const event of snapshot.events) {
      if (seenEventsRef.current.has(event.id)) continue;
      seenEventsRef.current.add(event.id);
      if (event.type === "scene_reset") continue;
      if (
        event.type === "attack_hit" ||
        event.type === "attack_miss" ||
        event.type === "attack_kill"
      ) {
        const fallbackReach = event.mode === "ranged"
          ? Math.min(snapshot.player_class.ranged_reach, 260)
          : snapshot.player_class.melee_reach;
        effectsRef.current.push({
          id: event.id,
          startedAt: now,
          mode: event.mode ?? "melee",
          style: snapshot.player_class.attack_style,
          targetX: event.x ?? snapshot.player.x + snapshot.player.facing * fallbackReach,
          targetY: event.y ?? snapshot.player.y + snapshot.player_class.body_height * 0.45,
          miss: event.type === "attack_miss",
          kill: event.type === "attack_kill",
          accent: snapshot.player_class.accent,
        });
        if (effectsRef.current.length > 24) effectsRef.current.shift();
      }
      if (event.type === "contact_damage" && event.damage) {
        contactPendingRef.current += event.damage;
        if (now - lastContactFloatRef.current > 260) {
          floatsRef.current.push({
            id: event.id,
            startedAt: now,
            x: snapshot.player.x,
            y: snapshot.player.y + snapshot.player_class.body_height + 10,
            text: `-${contactPendingRef.current.toFixed(1)}`,
            color: "#ff695f",
          });
          contactPendingRef.current = 0;
          lastContactFloatRef.current = now;
          if (floatsRef.current.length > 14) floatsRef.current.shift();
        }
      }
      if (event.type === "player_down") {
        floatsRef.current.push({
          id: event.id + 100000,
          startedAt: now,
          x: snapshot.player.x,
          y: snapshot.player.y + snapshot.player_class.body_height + 20,
          text: "倒下",
          color: "#ffb0a7",
        });
      }
    }
  }, [snapshot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    setCanvasReady(true);

    let animationFrame = 0;
    let lastWidth = 0;
    let lastHeight = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(rect.width * dpr));
      const height = Math.max(1, Math.floor(rect.height * dpr));
      if (width !== lastWidth || height !== lastHeight) {
        canvas.width = width;
        canvas.height = height;
        lastWidth = width;
        lastHeight = height;
      }
    };

    const scrollResize = () => resize();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    window.addEventListener("resize", scrollResize);

    const render = (now: number) => {
      resize();
      const current = snapshotRef.current;
      const scene = current?.scene ?? previewSceneRef.current;
      const ox = context.canvas.width;
      const oy = context.canvas.height;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, ox, oy);
      if (scene) {
        context.setTransform(ox / scene.width, 0, 0, oy / scene.height, 0, 0);
        if (current) {
          effectsRef.current = effectsRef.current.filter((effect) => now - effect.startedAt < 360);
          floatsRef.current = floatsRef.current.filter((float) => now - float.startedAt < 1120);
          drawFrame(context, current, now, effectsRef.current, floatsRef.current);
        } else {
          drawBackdrop(context, scene, now);
        }
      }
      animationFrame = requestAnimationFrame(render);
    };
    animationFrame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrame);
      observer?.disconnect();
      window.removeEventListener("resize", scrollResize);
    };
  }, []);

  const healthPercent = snapshot ? Math.max(0, snapshot.player.hp / snapshot.player.max_hp) : 1;
  const cooldownProgress = snapshot
    ? Math.max(0, 1 - snapshot.player.attack_cooldown_remaining_ms / snapshot.player_class.attack_cooldown_ms)
    : 1;
  const poseLabel = snapshot ? POSE_LABELS[snapshot.player.pose] ?? snapshot.player.pose : "待机";
  const isDead = Boolean(snapshot && !snapshot.player.alive);

  return (
    <div className="canvas-frame">
      <canvas ref={canvasRef} className="game-canvas" aria-label="二维平台动作游戏场景" />
      <div className="canvas-grain" aria-hidden="true" />

      <div className="canvas-hud canvas-hud-top">
        <div className="canvas-sector">
          <span className="hud-kicker">ACTIVE SECTOR</span>
          <strong>{snapshot?.scene.chapter ?? previewScene?.chapter ?? "载入中"}</strong>
          <span>{snapshot?.scene.name ?? previewScene?.name ?? "等待模拟引擎"}</span>
        </div>
        <div className="canvas-telemetry">
          <div className={`live-pill ${running ? "is-live" : ""}`}>
            <span className="live-dot" />
            {running ? "SIMULATING" : "STANDBY"}
          </div>
          <div className="telemetry-block">
            <span>STEP</span>
            <strong>{(snapshot?.step_index ?? 0).toString().padStart(4, "0")}</strong>
          </div>
          <div className="telemetry-block">
            <span>ELAPSED</span>
            <strong>{formatClock(snapshot?.time_ms ?? 0)}</strong>
          </div>
        </div>
      </div>

      <div className="canvas-hud canvas-hud-bottom">
        <div className="vitals-card">
          <div className="vitals-emblem" style={{ color: snapshot?.player_class.accent ?? "#c6d0c8" }}>
            <span>{snapshot?.player_class.name.slice(0, 1) ?? "刃"}</span>
          </div>
          <div className="vitals-body">
            <div className="vitals-line">
              <strong>{snapshot?.player_class.name ?? "未选择职业"}</strong>
              <span className={`pose-tag pose-${snapshot?.player.pose ?? "standing"}`}>{poseLabel}</span>
              <span className="hp-number">
                {snapshot ? snapshot.player.hp.toFixed(snapshot.player.hp % 1 === 0 ? 0 : 1) : 100}
                <small> / 100</small>
              </span>
            </div>
            <div className="vitals-track">
              <span
                className={`vitals-fill ${healthPercent < 0.3 ? "is-critical" : ""}`}
                style={{ width: `${healthPercent * 100}%`, background: snapshot?.player_class.accent }}
              />
              <i style={{ left: "25%" }} />
              <i style={{ left: "50%" }} />
              <i style={{ left: "75%" }} />
            </div>
            <div className="vitals-meta">
              <span>FACING {snapshot?.player.facing === -1 ? "◀ LEFT" : "RIGHT ▶"}</span>
              <span>X {snapshot ? Math.round(snapshot.player.x) : 0} · Y {snapshot ? Math.round(snapshot.player.y) : 0}</span>
            </div>
          </div>
        </div>

        <div className="cooldown-card">
          {snapshot?.contact_active && <span className="hazard-alert">CONTACT · -10 / SEC</span>}
          <div className="cooldown-line">
            <span>ATK READY</span>
            <strong>{snapshot ? Math.ceil(snapshot.player.attack_cooldown_remaining_ms) : 0} MS</strong>
          </div>
          <div className="cooldown-track">
            <span style={{ width: `${cooldownProgress * 100}%`, background: snapshot?.player_class.accent }} />
          </div>
          <span className="determinism-tag">DETERMINISTIC · 50 MS</span>
        </div>
      </div>

      {!snapshot && (
        <div className="canvas-loading">
          <span className="loader-ring" />
          <strong>正在接入裂境模拟器</strong>
          <p>Python 固定步长引擎 · 画布同步中</p>
        </div>
      )}

      {isDead && (
        <div className="death-screen">
          <div className="death-glyph">断</div>
          <span>VITAL SIGNAL LOST</span>
          <strong>角色已倒下</strong>
          <p>接触伤害耗尽了生命值。重置场景可恢复全部状态。</p>
          <button type="button" onClick={onReset}>重置并复苏</button>
        </div>
      )}

      {!canvasReady && <div className="canvas-loading" />}
    </div>
  );
}